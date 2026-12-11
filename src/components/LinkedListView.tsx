import { ArrowRight } from 'lucide-react';

interface LinkedListViewProps {
  name: string;
  nodes: number[];
  changed: boolean;
}

export function LinkedListView({ name, nodes, changed }: LinkedListViewProps) {
  return (
    <div className="py-1.5">
      <div className="flex items-center justify-between mb-2.5 gap-3">
        <div className="flex items-center gap-2">
          <span className="tabular-mono text-[13px] font-semibold text-white">{name}</span>
          <span className="tabular-mono text-[11px] text-[#71717A]">
            ListNode* · {nodes.length} {nodes.length === 1 ? 'node' : 'nodes'}
          </span>
        </div>
        {changed && (
          <span className="tabular-mono text-[10.5px] font-medium text-white bg-[#18181B] border border-white/20 px-2 py-0.5 rounded">
            updated
          </span>
        )}
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="flex items-center gap-1.5 min-w-max">
          {nodes.length === 0 ? (
            <span className="tabular-mono text-[12px] text-[#52525B] bg-[#121214] border border-dashed border-white/[0.1] px-2.5 py-1.5 rounded-md">
              nullptr
            </span>
          ) : (
            <>
              {nodes.map((val, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <div className="flex flex-col items-center">
                    <span className="tabular-mono text-[10px] text-[#52525B] mb-1 select-none">
                      {idx}
                    </span>
                    <div
                      className={`flex items-stretch rounded-md border bg-[#121214] overflow-hidden ${
                        changed ? 'border-white/30' : 'border-white/[0.08]'
                      }`}
                    >
                      <div className="min-w-[40px] h-[36px] px-2.5 flex items-center justify-center tabular-mono text-[13.5px] font-semibold text-white">
                        {val}
                      </div>
                      <div className="w-[14px] bg-[#18181B] border-l border-white/[0.08] flex items-center justify-center">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#71717A]" />
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[#52525B] mt-3.5 shrink-0" />
                </div>
              ))}
              <span className="mt-3.5 tabular-mono text-[11px] text-[#52525B] bg-[#121214] border border-dashed border-white/[0.1] px-2 py-1 rounded-md">
                null
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
