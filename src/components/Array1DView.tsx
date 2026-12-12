import type { BoundPointer, WindowRange } from '../lib/heuristics.js';

interface Array1DViewProps {
  name: string;
  values: unknown[];
  isString?: boolean;
  pointers: BoundPointer[];
  windowRange: WindowRange | null;
  reads: number[];
  writes: number[];
  activeLineSnippet?: string;
}

function renderCompactLookupTable(name: string, values: unknown[], reads: number[], writes: number[]) {
  let zeroCount = 0;
  let negOneCount = 0;
  for (const v of values) {
    if (v === 0) zeroCount++;
    else if (v === -1) negOneCount++;
  }
  const defaultVal = negOneCount > zeroCount ? -1 : 0;
  const isAsciiTable = values.length === 128 || values.length === 256;
  const CELL_WIDTH = values.length > 10 ? 44 : 56;
  const CELL_GAP = values.length > 10 ? 4 : 6;
  const STRIDE = CELL_WIDTH + CELL_GAP;

  const readSet = new Set(reads);
  const writeSet = new Set(writes);

  const activeEntries: Array<{ idx: number; val: unknown }> = [];
  for (let i = 0; i < values.length; i++) {
    if (values[i] !== defaultVal || readSet.has(i) || writeSet.has(i)) {
      activeEntries.push({ idx: i, val: values[i] });
    }
  }

  return (
    <div className="py-2 border-t border-white/[0.06]">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <span className="tabular-mono text-[12px] font-medium text-[#A1A1AA]">{name}</span>
          <span className="tabular-mono text-[10.5px] text-[#52525B]">
            lookup[{values.length}] · default {defaultVal}
          </span>
        </div>
        <span className="tabular-mono text-[10.5px] text-[#52525B]">
          {activeEntries.length} active
        </span>
      </div>
      {activeEntries.length === 0 ? (
        <div className="text-[11.5px] text-[#52525B] tabular-mono">
          all {values.length} entries = {defaultVal}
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
              ? 'bg-[#0F1F18] border-[#34D399]/50 text-[#A7F3D0]'
              : isRead
                ? 'bg-[#18181B] border-white/30 text-white'
                : 'bg-[#121214] border-white/[0.08] text-[#A1A1AA]';
            return (
              <span
                key={idx}
                className={`tabular-mono text-[11px] px-2 py-0.5 rounded border ${pillClass}`}
              >
                {label}: <strong className="font-semibold text-white">{String(val)}</strong>
              </span>
            );
          })}
          {activeEntries.length > 24 && (
            <span className="tabular-mono text-[11px] text-[#52525B] self-center">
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
  activeLineSnippet = '',
}: Array1DViewProps) {
  if (!isString && values.length > 32) {
    return renderCompactLookupTable(name, values, reads, writes);
  }

  const CELL_WIDTH = values.length > 10 ? 44 : 56;
  const CELL_GAP = values.length > 10 ? 4 : 6;
  const STRIDE = CELL_WIDTH + CELL_GAP;

  const readSet = new Set(reads);
  const writeSet = new Set(writes);

  const inBoundsPointers = pointers.filter((p) => p.inBounds);
  const outOfBoundsPointers = pointers.filter((p) => !p.inBounds);

  const stackLevelByName = new Map<string, number>();
  const countAtIndex = new Map<number, number>();
  for (const p of inBoundsPointers) {
    const level = countAtIndex.get(p.value) ?? 0;
    stackLevelByName.set(p.name, level);
    countAtIndex.set(p.value, level + 1);
  }
  const maxStack = Math.max(1, ...Array.from(countAtIndex.values()));
  const trackHeight = inBoundsPointers.length > 0 ? maxStack * 28 + 12 : 12;

  const totalWidth =
    values.length > 0 ? values.length * CELL_WIDTH + (values.length - 1) * CELL_GAP : 0;

  // Thin neutral comparison bracket when exactly 2 distinct indices are read on this step
  const sortedReads = [...reads].filter((i) => i >= 0 && i < values.length).sort((a, b) => a - b);
  const showBracket = sortedReads.length === 2 && sortedReads[0] !== sortedReads[1];
  const bracketLeftX = showBracket ? sortedReads[0] * STRIDE + CELL_WIDTH / 2 : 0;
  const bracketRightX = showBracket ? sortedReads[1] * STRIDE + CELL_WIDTH / 2 : 0;
  const bracketLabel = showBracket
    ? isString
      ? `'${String(values[sortedReads[0]])}' · '${String(values[sortedReads[1]])}'`
      : `${String(values[sortedReads[0]])} · ${String(values[sortedReads[1]])}`
    : '';

  return (
    <div className="py-2">
      {/* Minimal Open Header */}
      <div className="flex items-center justify-between mb-4 gap-3">
        <div className="flex items-center gap-2.5">
          <span className="tabular-mono text-[13px] font-semibold text-white">{name}</span>
          <span className="tabular-mono text-[11px] text-[#71717A]">
            {isString ? `string · ${values.length}` : `len ${values.length}`}
          </span>
          {windowRange && (
            <span className="tabular-mono text-[11px] text-[#A1A1AA] bg-[#121214] border border-white/[0.08] px-2 py-0.5 rounded">
              window [{windowRange.start}..{windowRange.end}]
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-[11px] text-[#71717A]">
          {reads.length > 0 && (
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-white/70" />
              read
            </span>
          )}
          {writes.length > 0 && (
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#34D399]" />
              write
            </span>
          )}
        </div>
      </div>

      {/* Horizontal Scrollable Cells + Comparison Bracket + Animated Pointer Track */}
      <div className="overflow-x-auto pb-1">
        {values.length === 0 ? (
          <div className="py-4 text-center text-[12px] text-[#52525B] tabular-mono">[ empty ]</div>
        ) : (
          <div className="inline-block min-w-full">
            <div className="relative mx-auto" style={{ width: `${totalWidth}px` }}>
              {/* Thin Neutral Comparison Bracket */}
              {showBracket && (
                <div className="relative h-7 mb-1 pointer-events-none">
                  <div
                    className="absolute bottom-0 border-t border-l border-r border-white/25 rounded-t-sm h-2.5"
                    style={{
                      left: `${bracketLeftX}px`,
                      width: `${bracketRightX - bracketLeftX}px`,
                    }}
                  />
                  <span
                    className="absolute top-0 -translate-x-1/2 tabular-mono text-[10.5px] text-[#A1A1AA] bg-black px-1.5 whitespace-nowrap"
                    style={{ left: `${(bracketLeftX + bracketRightX) / 2}px` }}
                  >
                    {bracketLabel}
                  </span>
                </div>
              )}

              {/* Indexed Cells Row */}
              <div className="flex items-start" style={{ gap: `${CELL_GAP}px` }}>
                {values.map((val, idx) => {
                  const isWrite = writeSet.has(idx);
                  const isRead = readSet.has(idx);
                  const inWindow =
                    windowRange !== null && idx >= windowRange.start && idx <= windowRange.end;

                  let cellClasses = 'bg-[#121214] border-white/[0.08] text-[#E4E4E7]';
                  if (isWrite) {
                    cellClasses = 'bg-[#0F1F18] border-[#34D399]/70 text-[#A7F3D0]';
                  } else if (isRead) {
                    cellClasses = 'bg-[#1A1A1E] border-white/45 text-white';
                  } else if (inWindow) {
                    cellClasses = 'bg-[#16161A] border-white/[0.16] text-white';
                  }

                  return (
                    <div
                      key={idx}
                      className="flex flex-col items-center shrink-0"
                      style={{ width: `${CELL_WIDTH}px` }}
                    >
                      <span
                        className={`tabular-mono text-[10.5px] leading-none mb-1.5 select-none ${
                          isRead || isWrite ? 'text-white font-semibold' : 'text-[#52525B]'
                        }`}
                      >
                        {idx}
                      </span>
                      <div
                        className={`w-full h-[46px] rounded-md border flex items-center justify-center tabular-mono text-[14px] font-semibold transition-colors duration-150 ${cellClasses}`}
                      >
                        {String(val)}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Smooth Animated Solid-White Pointer Track */}
              <div
                className="relative mt-2 transition-[height] duration-200"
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
                          <div className="w-0 h-0 border-l-[4px] border-r-[4px] border-b-[5px] border-l-transparent border-r-transparent border-b-white -mb-px" />
                        )}
                        <span className="tabular-mono text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white text-black whitespace-nowrap leading-tight">
                          {p.name}={p.value}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Clean Thin Horizontal Bracket Below Endpoint Pointers with Descriptive Caption */}
              {windowRange && windowRange.end > windowRange.start && (() => {
                const sIdx = windowRange.start;
                const eIdx = windowRange.end;
                const leftX = sIdx * STRIDE + CELL_WIDTH / 2;
                const widthPx = (eIdx - sIdx) * STRIDE;
                const span = eIdx - sIdx + 1;
                const vStart = values[sIdx];
                const vEnd = values[eIdx];
                const bothRead = readSet.has(sIdx) && readSet.has(eIdx);

                let caption = `span = ${span}`;
                if (bothRead && typeof vStart === 'number' && typeof vEnd === 'number') {
                  if (activeLineSnippet.includes('+')) {
                    caption = `${name}[${sIdx}] (${vStart}) + ${name}[${eIdx}] (${vEnd}) = ${vStart + vEnd}`;
                  } else {
                    caption = `${name}[${sIdx}] (${vStart}) vs ${name}[${eIdx}] (${vEnd})`;
                  }
                }

                return (
                  <div className="relative h-6 pointer-events-none">
                    <div
                      className="absolute top-0 border-b border-l border-r border-white/25 rounded-b-sm h-2.5 transition-all duration-200"
                      style={{
                        left: `${leftX}px`,
                        width: `${widthPx}px`,
                      }}
                    />
                    <span
                      className="absolute top-0.5 -translate-x-1/2 tabular-mono text-[10.5px] text-[#71717A] bg-black px-1.5 whitespace-nowrap transition-all duration-200"
                      style={{ left: `${leftX + widthPx / 2}px` }}
                    >
                      {caption}
                    </span>
                  </div>
                );
              })()}
            </div>

            {/* Out-of-bounds docked pointer badges */}
            {outOfBoundsPointers.length > 0 && (
              <div className="mt-2 pt-2 border-t border-white/[0.06] flex flex-wrap items-center gap-1.5">
                <span className="text-[10.5px] uppercase tracking-wider text-[#52525B] mr-1">
                  Out of bounds:
                </span>
                {outOfBoundsPointers.map((p) => (
                  <span
                    key={p.name}
                    className="tabular-mono text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#121214] border border-white/[0.12] text-[#A1A1AA]"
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
