import { Pin, PinOff } from 'lucide-react';
import type { TraceStep, TrackedVar } from '../../shared/types.js';
import { getPointerStyle, isIntegerVar } from '../lib/heuristics.js';

interface StateInspectorProps {
  step: TraceStep | null;
  has1DArray: boolean;
  isEffectivePointer: Record<string, boolean>;
  onTogglePointer: (name: string, currentlyPinned: boolean) => void;
  returnValue: { type: string; value: unknown } | null;
  stdout: string;
  isLastStep: boolean;
  truncated: boolean;
  truncatedReason?: 'step_limit' | 'timeout';
  maxSteps: number;
}

function formatScalarValue(v: TrackedVar): string {
  if (v.type === 'bool') return v.value ? 'true' : 'false';
  if (v.type === 'string') return `"${String(v.value)}"`;
  if (v.type === 'char') return `'${String(v.value)}'`;
  if (v.type === 'map' && Array.isArray(v.value)) {
    const entries = v.value as Array<[{ value: unknown }, { value: unknown }]>;
    return `{ ${entries.map(([k, val]) => `${k.value}: ${val.value}`).join(', ')} }`;
  }
  if (v.type === 'set' && Array.isArray(v.value)) {
    const items = v.value as Array<{ value: unknown }>;
    return `{ ${items.map((x) => String(x.value)).join(', ')} }`;
  }
  if (v.type === 'pair' && Array.isArray(v.value)) {
    const [a, b] = v.value as Array<{ value: unknown }>;
    return `(${a?.value}, ${b?.value})`;
  }
  return String(v.value);
}

function formatReturnVal(ret: { type: string; value: unknown }): string {
  if (ret.type === 'ListNode*' && Array.isArray(ret.value)) {
    return ret.value.length > 0 ? ret.value.join(' → ') : 'nullptr';
  }
  if (Array.isArray(ret.value)) {
    return `[${ret.value.map((x) => (Array.isArray(x) ? `[${x.join(', ')}]` : String(x))).join(', ')}]`;
  }
  if (ret.type === 'string') return `"${String(ret.value)}"`;
  return String(ret.value);
}

export function StateInspector({
  step,
  has1DArray,
  isEffectivePointer,
  onTogglePointer,
  returnValue,
  stdout,
  isLastStep,
  truncated,
  truncatedReason,
  maxSteps,
}: StateInspectorProps) {
  const scalarVars = (step?.vars ?? []).filter(
    (v) =>
      v.type !== 'vector<int>' &&
      v.type !== 'vector<long long>' &&
      v.type !== 'vector<bool>' &&
      v.type !== 'vector<string>' &&
      v.type !== 'vector<vector<int>>' &&
      v.type !== 'vector<vector<long long>>' &&
      v.type !== 'ListNode*' &&
      v.type !== 'TreeNode*'
  );

  const changedSet = new Set(step?.changedVars ?? []);

  return (
    <div className="bg-white border border-[#E4E7EC] rounded-xl shadow-[0_1px_2px_rgba(16,24,40,0.04)] overflow-hidden">
      <div className="px-4 py-2.5 border-b border-[#F2F4F7] flex items-center justify-between bg-[#FCFCFD]">
        <span className="text-[11.5px] font-semibold uppercase tracking-wider text-[#667085]">
          State Inspector
        </span>
        <span className="tabular-mono text-[11px] text-[#98A2B3]">
          {scalarVars.length} {scalarVars.length === 1 ? 'variable' : 'variables'}
        </span>
      </div>

      {scalarVars.length === 0 ? (
        <div className="px-4 py-5 text-center text-[12.5px] text-[#98A2B3]">
          No scalar variables in active scope yet.
        </div>
      ) : (
        <div className="divide-y divide-[#F2F4F7]">
          {scalarVars.map((v, idx) => {
            const changed = changedSet.has(v.name);
            const prev = step?.prevScalars[v.name];
            const canPin = has1DArray && isIntegerVar(v);
            const pinned = Boolean(isEffectivePointer[v.name]);
            const ptrStyle = getPointerStyle(v.name, idx);

            return (
              <div
                key={v.name}
                className={`px-4 py-2 flex items-center justify-between gap-3 transition-colors ${
                  changed ? 'bg-[#EFF6FF]/60' : 'hover:bg-[#F9FAFB]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {pinned ? (
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: ptrStyle.dot }}
                      title="Attached as array pointer"
                    />
                  ) : (
                    <span className="w-2 h-2 rounded-full shrink-0 bg-[#E4E7EC]" />
                  )}
                  <span className="tabular-mono text-[12.5px] font-semibold text-[#111827] truncate">
                    {v.name}
                  </span>
                  <span className="tabular-mono text-[10.5px] text-[#98A2B3] shrink-0">
                    {v.type}
                  </span>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {changed && prev !== undefined && (
                    <span className="tabular-mono text-[11px] text-[#98A2B3] line-through">
                      {String(prev)}
                    </span>
                  )}
                  <span
                    className={`tabular-mono text-[13px] font-semibold px-2 py-0.5 rounded ${
                      changed
                        ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                        : 'bg-[#F7F8FA] text-[#111827]'
                    }`}
                  >
                    {formatScalarValue(v)}
                  </span>

                  {canPin && (
                    <button
                      type="button"
                      onClick={() => onTogglePointer(v.name, pinned)}
                      title={pinned ? `Unpin ${v.name} from array` : `Pin ${v.name} as array pointer`}
                      className={`p-1 rounded-md border text-[11px] flex items-center gap-1 transition-colors cursor-pointer ${
                        pinned
                          ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8] hover:bg-[#DBEAFE]'
                          : 'bg-white border-[#E4E7EC] text-[#667085] hover:text-[#111827] hover:border-[#D0D5DD]'
                      }`}
                    >
                      {pinned ? (
                        <Pin className="w-3 h-3" />
                      ) : (
                        <PinOff className="w-3 h-3" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Return value / Stdout / Truncation footer */}
      {(isLastStep && returnValue) || stdout.trim() || truncated ? (
        <div className="border-t border-[#E4E7EC] bg-[#FCFCFD] px-4 py-2.5 space-y-1.5">
          {isLastStep && returnValue && (
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-medium text-[#047857]">Return Value</span>
              <span className="tabular-mono font-semibold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 rounded">
                {formatReturnVal(returnValue)}
              </span>
            </div>
          )}

          {stdout.trim() && (
            <div className="text-[11.5px]">
              <span className="font-medium text-[#667085] block mb-1">Stdout</span>
              <pre className="tabular-mono text-[11.5px] bg-[#F7F8FA] border border-[#E4E7EC] rounded px-2.5 py-1.5 text-[#111827] whitespace-pre-wrap max-h-20 overflow-y-auto">
                {stdout.trimEnd()}
              </pre>
            </div>
          )}

          {truncated && (
            <div className="text-[11px] text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] rounded px-2.5 py-1">
              {truncatedReason === 'step_limit'
                ? `Execution stopped at ${maxSteps}-step safety cap.`
                : 'Execution hit safety timeout.'}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
