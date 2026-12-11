import type { BoundPointer, WindowRange } from '../lib/heuristics.js';

interface Array1DViewProps {
  name: string;
  values: unknown[];
  isString?: boolean;
  pointers: BoundPointer[];
  windowRange: WindowRange | null;
  reads: number[];
  writes: number[];
}

const CELL_WIDTH = 56;
const CELL_GAP = 6;
const STRIDE = CELL_WIDTH + CELL_GAP;

function renderCompactLookupTable(name: string, values: unknown[], reads: number[], writes: number[]) {
  // Detect dominant default value (usually 0 or -1)
  let zeroCount = 0;
  let negOneCount = 0;
  for (const v of values) {
    if (v === 0) zeroCount++;
    else if (v === -1) negOneCount++;
  }
  const defaultVal = negOneCount > zeroCount ? -1 : 0;
  const isAsciiTable = values.length === 128 || values.length === 256;
  const readSet = new Set(reads);
  const writeSet = new Set(writes);

  const activeEntries: Array<{ idx: number; val: unknown }> = [];
  for (let i = 0; i < values.length; i++) {
    if (values[i] !== defaultVal || readSet.has(i) || writeSet.has(i)) {
      activeEntries.push({ idx: i, val: values[i] });
    }
  }

  return (
    <div className="bg-white border border-[#E4E7EC] rounded-xl px-4 py-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <span className="tabular-mono text-[12.5px] font-semibold text-[#111827]">{name}</span>
          <span className="tabular-mono text-[11px] text-[#667085] bg-[#F7F8FA] border border-[#E4E7EC] px-1.5 py-0.5 rounded">
            lookup[{values.length}] · default {defaultVal}
          </span>
        </div>
        <span className="tabular-mono text-[11px] text-[#98A2B3]">
          {activeEntries.length} active
        </span>
      </div>
      {activeEntries.length === 0 ? (
        <div className="text-[12px] text-[#98A2B3] tabular-mono">
          All {values.length} entries are {defaultVal}
        </div>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {activeEntries.slice(0, 24).map(({ idx, val }) => {
            const isWrite = writeSet.has(idx);
            const isRead = readSet.has(idx);
            const label =
              isAsciiTable && idx >= 32 && idx <= 126
                ? `'${String.fromCharCode(idx)}'`
                : `[${idx}]`;
            const pillClass = isWrite
              ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
              : isRead
                ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1E40AF]'
                : 'bg-[#F7F8FA] border-[#E4E7EC] text-[#344054]';
            return (
              <span
                key={idx}
                className={`tabular-mono text-[11.5px] px-2 py-0.5 rounded-md border font-medium ${pillClass}`}
              >
                {label}: <strong className="font-semibold">{String(val)}</strong>
              </span>
            );
          })}
          {activeEntries.length > 24 && (
            <span className="tabular-mono text-[11px] text-[#98A2B3] self-center">
              +{activeEntries.length - 24} more
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function Array1DView({
  name,
  values,
  isString = false,
  pointers,
  windowRange,
  reads,
  writes,
}: Array1DViewProps) {
  // Collapse large helper lookup tables (e.g. hash[256]) into compact active-entries view
  if (!isString && values.length > 32) {
    return renderCompactLookupTable(name, values, reads, writes);
  }
  const readSet = new Set(reads);
  const writeSet = new Set(writes);

  const inBoundsPointers = pointers.filter((p) => p.inBounds);
  const outOfBoundsPointers = pointers.filter((p) => !p.inBounds);

  // Compute collision stacking levels per index so badges never overlap
  const stackLevelByName = new Map<string, number>();
  const countAtIndex = new Map<number, number>();
  for (const p of inBoundsPointers) {
    const level = countAtIndex.get(p.value) ?? 0;
    stackLevelByName.set(p.name, level);
    countAtIndex.set(p.value, level + 1);
  }
  const maxStack = Math.max(1, ...Array.from(countAtIndex.values()));
  const trackHeight = inBoundsPointers.length > 0 ? maxStack * 28 + 10 : 12;

  const totalWidth = values.length > 0 ? values.length * CELL_WIDTH + (values.length - 1) * CELL_GAP : 0;

  return (
    <div className="bg-white border border-[#E4E7EC] rounded-xl p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      {/* Array Header */}
      <div className="flex items-center justify-between mb-3 gap-3">
        <div className="flex items-center gap-2">
          <span className="tabular-mono text-[13px] font-semibold text-[#111827]">{name}</span>
          <span className="tabular-mono text-[11px] text-[#667085] bg-[#F7F8FA] border border-[#E4E7EC] px-1.5 py-0.5 rounded">
            {isString ? `string · len ${values.length}` : `len ${values.length}`}
          </span>
          {windowRange && (
            <span className="tabular-mono text-[11px] font-medium text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 rounded">
              window [{windowRange.start}..{windowRange.end}]
            </span>
          )}
        </div>

        {/* Legend for reads / writes */}
        <div className="flex items-center gap-3 text-[11px] text-[#667085]">
          {reads.length > 0 && (
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
              read
            </span>
          )}
          {writes.length > 0 && (
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#059669]" />
              write
            </span>
          )}
        </div>
      </div>

      {/* Horizontal Scrollable Cells + Animated Pointer Track */}
      <div className="overflow-x-auto pb-1">
        {values.length === 0 ? (
          <div className="py-4 text-center text-[12.5px] text-[#98A2B3] tabular-mono">
            [ empty ]
          </div>
        ) : (
          <div className="inline-block min-w-full">
            <div className="relative mx-auto" style={{ width: `${totalWidth}px` }}>
              {/* Active Window Subtle Highlight Bar */}
              {windowRange && (
                <div
                  className="absolute top-[20px] h-[52px] rounded-lg bg-[#2563EB]/[0.04] border border-[#2563EB]/20 pointer-events-none transition-all duration-200"
                  style={{
                    left: `${windowRange.start * STRIDE - 3}px`,
                    width: `${(windowRange.end - windowRange.start + 1) * CELL_WIDTH + (windowRange.end - windowRange.start) * CELL_GAP + 6}px`,
                  }}
                />
              )}

              {/* Indexed Cells Row */}
              <div className="flex items-start" style={{ gap: `${CELL_GAP}px` }}>
                {values.map((val, idx) => {
                  const isWrite = writeSet.has(idx);
                  const isRead = readSet.has(idx);
                  const inWindow =
                    windowRange !== null && idx >= windowRange.start && idx <= windowRange.end;

                  let cellClasses =
                    'bg-white border-[#D0D5DD] text-[#111827]';
                  if (isWrite) {
                    cellClasses =
                      'bg-[#ECFDF5] border-[#059669] text-[#065F46] ring-2 ring-[#059669]/15';
                  } else if (isRead) {
                    cellClasses =
                      'bg-[#EFF6FF] border-[#2563EB] text-[#1E40AF] ring-2 ring-[#2563EB]/15';
                  } else if (inWindow) {
                    cellClasses = 'bg-[#F8FAFC] border-[#93C5FD] text-[#111827]';
                  }

                  return (
                    <div
                      key={idx}
                      className="flex flex-col items-center shrink-0"
                      style={{ width: `${CELL_WIDTH}px` }}
                    >
                      <span
                        className={`tabular-mono text-[10.5px] leading-none mb-1.5 select-none ${
                          isRead || isWrite ? 'text-[#2563EB] font-semibold' : 'text-[#98A2B3]'
                        }`}
                      >
                        {idx}
                      </span>
                      <div
                        className={`w-full h-[46px] rounded-lg border flex items-center justify-center tabular-mono text-[14px] font-semibold transition-colors duration-150 ${cellClasses}`}
                      >
                        {String(val)}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Smooth Animated Pointer Track */}
              <div
                className="relative mt-1.5 transition-[height] duration-200"
                style={{ height: `${trackHeight}px` }}
              >
                {inBoundsPointers.map((p) => {
                  const level = stackLevelByName.get(p.name) ?? 0;
                  const translateX = p.value * STRIDE + CELL_WIDTH / 2;
                  const topY = level * 28 + 2;

                  return (
                    <div
                      key={p.name}
                      className="absolute left-0 top-0 pointer-events-none"
                      style={{
                        transform: `translate3d(${translateX}px, ${topY}px, 0) translateX(-50%)`,
                        transition: 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    >
                      <div className="flex flex-col items-center">
                        {level === 0 && (
                          <div
                            className="w-0 h-0 border-l-[4px] border-r-[4px] border-b-[5px] border-l-transparent border-r-transparent -mb-px"
                            style={{ borderBottomColor: p.style.bg }}
                          />
                        )}
                        <span
                          className="tabular-mono text-[11px] font-semibold px-2 py-0.5 rounded-full shadow-xs whitespace-nowrap leading-tight"
                          style={{
                            backgroundColor: p.style.bg,
                            color: p.style.text,
                          }}
                        >
                          {p.name}={p.value}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Out-of-bounds docked pointer badges */}
            {outOfBoundsPointers.length > 0 && (
              <div className="mt-2 pt-2 border-t border-dashed border-[#E4E7EC] flex flex-wrap items-center gap-1.5">
                <span className="text-[10.5px] uppercase tracking-wider text-[#98A2B3] mr-1">
                  Out of bounds:
                </span>
                {outOfBoundsPointers.map((p) => (
                  <span
                    key={p.name}
                    className="tabular-mono text-[11px] font-medium px-2 py-0.5 rounded-full border"
                    style={{
                      backgroundColor: p.style.softBg,
                      color: p.style.bg,
                      borderColor: p.style.border + '40',
                    }}
                  >
                    {p.name} = {p.value}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
