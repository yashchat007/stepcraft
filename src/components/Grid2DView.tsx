import type { GridCoord } from '../../shared/types.js';

interface Grid2DViewProps {
  name: string;
  grid: unknown[][];
  reads: GridCoord[];
  writes: GridCoord[];
  activeRow: number | null;
  activeCol: number | null;
}

export function Grid2DView({
  name,
  grid,
  reads,
  writes,
  activeRow,
  activeCol,
}: Grid2DViewProps) {
  const rows = grid.length;
  const cols = grid.reduce((max, row) => Math.max(max, Array.isArray(row) ? row.length : 0), 0);

  const readKeys = new Set(reads.map((pt) => `${pt.r}:${pt.c}`));
  const writeKeys = new Set(writes.map((pt) => `${pt.r}:${pt.c}`));

  return (
    <div className="bg-white border border-[#E4E7EC] rounded-xl p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] inline-block max-w-full">
      <div className="flex items-center justify-between gap-4 mb-3">
        <div className="flex items-center gap-2">
          <span className="tabular-mono text-[13px] font-semibold text-[#111827]">{name}</span>
          <span className="tabular-mono text-[11px] text-[#667085] bg-[#F7F8FA] border border-[#E4E7EC] px-1.5 py-0.5 rounded">
            {rows}×{cols}
          </span>
        </div>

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

      <div className="overflow-x-auto">
        {rows === 0 ? (
          <div className="py-4 text-center text-[12.5px] text-[#98A2B3] tabular-mono">
            [ empty matrix ]
          </div>
        ) : (
          <table className="border-separate border-spacing-[4px]">
            <thead>
              <tr>
                <th className="w-6" />
                {Array.from({ length: cols }).map((_, c) => {
                  const isColActive = activeCol === c;
                  return (
                    <th
                      key={c}
                      className={`tabular-mono text-[10.5px] font-medium pb-0.5 select-none ${
                        isColActive ? 'text-[#2563EB] font-semibold' : 'text-[#98A2B3]'
                      }`}
                    >
                      {c}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {grid.map((row, r) => {
                const isRowActive = activeRow === r;
                return (
                  <tr key={r}>
                    <td
                      className={`tabular-mono text-[10.5px] pr-1.5 text-right select-none ${
                        isRowActive ? 'text-[#2563EB] font-semibold' : 'text-[#98A2B3]'
                      }`}
                    >
                      {r}
                    </td>
                    {Array.from({ length: cols }).map((_, c) => {
                      const val = Array.isArray(row) && c < row.length ? row[c] : '';
                      const key = `${r}:${c}`;
                      const isWrite = writeKeys.has(key);
                      const isRead = readKeys.has(key);
                      const isCrosshair = isRowActive && activeCol === c;

                      let cellClass = 'bg-[#FCFCFD] border-[#E4E7EC] text-[#111827]';
                      if (isWrite) {
                        cellClass =
                          'bg-[#ECFDF5] border-[#059669] text-[#065F46] ring-2 ring-[#059669]/15';
                      } else if (isRead) {
                        cellClass =
                          'bg-[#EFF6FF] border-[#2563EB] text-[#1E40AF] ring-2 ring-[#2563EB]/15';
                      } else if (isCrosshair) {
                        cellClass = 'bg-[#F8FAFC] border-[#93C5FD] text-[#111827]';
                      }

                      return (
                        <td key={c}>
                          <div
                            className={`w-[44px] h-[38px] rounded-md border flex items-center justify-center tabular-mono text-[13px] font-semibold transition-colors duration-150 ${cellClass}`}
                          >
                            {String(val)}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
