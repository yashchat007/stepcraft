import { ArrowRight } from 'lucide-react';

interface LinkedListViewProps {
  name: string;
  nodes: number[];
  changed: boolean;
}

export function LinkedListView({ name, nodes, changed }: LinkedListViewProps) {
  return (
    <div
      className={`bg-white border rounded-xl p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors ${
        changed ? 'border-[#93C5FD]' : 'border-[#E4E7EC]'
      }`}
    >
      <div className="flex items-center justify-between mb-3 gap-3">
        <div className="flex items-center gap-2">
          <span className="tabular-mono text-[13px] font-semibold text-[#111827]">{name}</span>
          <span className="tabular-mono text-[11px] text-[#667085] bg-[#F7F8FA] border border-[#E4E7EC] px-1.5 py-0.5 rounded">
            ListNode* · {nodes.length} {nodes.length === 1 ? 'node' : 'nodes'}
          </span>
        </div>
        {changed && (
          <span className="text-[11px] font-medium text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 rounded">
            updated
          </span>
        )}
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="flex items-center gap-1.5 min-w-max">
          {nodes.length === 0 ? (
            <span className="tabular-mono text-[12px] text-[#98A2B3] bg-[#F7F8FA] border border-dashed border-[#D0D5DD] px-2.5 py-1.5 rounded-md">
              nullptr
            </span>
          ) : (
            <>
              {nodes.map((val, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <div className="flex flex-col items-center">
                    <span className="tabular-mono text-[10px] text-[#98A2B3] mb-1 select-none">
                      {idx}
                    </span>
                    <div className="flex items-stretch rounded-lg border border-[#D0D5DD] bg-white overflow-hidden shadow-2xs">
                      <div className="min-w-[40px] h-[38px] px-2.5 flex items-center justify-center tabular-mono text-[13.5px] font-semibold text-[#111827]">
                        {val}
                      </div>
                      <div className="w-[14px] bg-[#F7F8FA] border-l border-[#E4E7EC] flex items-center justify-center">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#98A2B3]" />
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[#98A2B3] mt-3.5 shrink-0" />
                </div>
              ))}
              <span className="mt-3.5 tabular-mono text-[11.5px] text-[#98A2B3] bg-[#F7F8FA] border border-dashed border-[#D0D5DD] px-2 py-1 rounded-md">
                null
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
