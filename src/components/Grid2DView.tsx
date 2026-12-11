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
    <div className="inline-block max-w-full py-1">
      <div className="flex items-center justify-between gap-4 mb-3">
        <div className="flex items-center gap-2">
          <span className="tabular-mono text-[13px] font-semibold text-white">{name}</span>
          <span className="tabular-mono text-[11px] text-[#71717A]">
            {rows}×{cols}
          </span>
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

      <div className="overflow-x-auto">
        {rows === 0 ? (
          <div className="py-4 text-center text-[12px] text-[#52525B] tabular-mono">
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
                        isColActive ? 'text-white font-semibold' : 'text-[#52525B]'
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
                        isRowActive ? 'text-white font-semibold' : 'text-[#52525B]'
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

                      let cellClass = 'bg-[#121214] border-white/[0.08] text-[#E4E4E7]';
                      if (isWrite) {
                        cellClass = 'bg-[#0F1F18] border-[#34D399]/70 text-[#A7F3D0]';
                      } else if (isRead) {
                        cellClass = 'bg-[#1A1A1E] border-white/45 text-white';
                      } else if (isCrosshair) {
                        cellClass = 'bg-[#16161A] border-white/25 text-white';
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
