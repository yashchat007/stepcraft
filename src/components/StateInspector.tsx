import { Pin, PinOff } from 'lucide-react';
import type { TraceStep, TrackedVar } from '../../shared/types.js';
import { isIntegerVar } from '../lib/heuristics.js';

interface StateInspectorProps {
  step: TraceStep | null;
  has1DArray: boolean;
  isEffectivePointer: Record<string, boolean>;
  onTogglePointer: (name: string, currentlyPinned: boolean) => void;
  returnValue: { type: string; value: unknown } | null;
  stdout: string;
  isLastStep: boolean;
}

function formatNestedItem(item: { type?: string; value?: unknown } | undefined): string {
  if (!item) return 'null';
  if (item.type === 'TreeNode*' && typeof item.value === 'object' && item.value !== null) {
    const snap = item.value as { activeId?: string | null; nodes?: Array<{ id: string; val: number }> };
    if (!snap.activeId) return 'null';
    const found = snap.nodes?.find((n) => n.id === snap.activeId);
    return found ? `node(${found.val})` : 'node';
  }
  if (item.type === 'ListNode*' && Array.isArray(item.value)) {
    const arr = item.value as number[];
    return arr.length > 0 ? `node(${arr[0]})` : 'null';
  }
  if (item.type === 'string') return `"${String(item.value)}"`;
  return String(item.value);
}

function formatScalarValue(v: TrackedVar): string {
  if (v.type === 'bool') return v.value ? 'true' : 'false';
  if (v.type === 'string') return `"${String(v.value)}"`;
  if (v.type === 'char') return `'${String(v.value)}'`;
  if (v.type === 'map' && Array.isArray(v.value)) {
    const entries = v.value as Array<[{ type?: string; value: unknown }, { type?: string; value: unknown }]>;
    return `{ ${entries.map(([k, val]) => `${formatNestedItem(k)}: ${formatNestedItem(val)}`).join(', ')} }`;
  }
  if (v.type === 'set' && Array.isArray(v.value)) {
    const items = v.value as Array<{ type?: string; value: unknown }>;
    return `{ ${items.map((x) => formatNestedItem(x)).join(', ')} }`;
  }
  if (v.type === 'pair' && Array.isArray(v.value)) {
    const [a, b] = v.value as Array<{ type?: string; value: unknown }>;
    return `(${formatNestedItem(a)}, ${formatNestedItem(b)})`;
  }
  return String(v.value);
}

function formatReturnVal(ret: { type: string; value: unknown }): string {
  if (ret.type === 'ListNode*' && Array.isArray(ret.value)) {
    return ret.value.length > 0 ? ret.value.join(' → ') : 'nullptr';
  }
  if (ret.type === 'TreeNode*' && typeof ret.value === 'object' && ret.value !== null) {
    const snap = ret.value as { nodes?: Array<{ val: number }> };
    if (Array.isArray(snap.nodes)) {
      return snap.nodes.length > 0 ? `[${snap.nodes.map((n) => n.val).join(', ')}]` : 'nullptr';
    }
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
    <div className="border-t border-white/[0.07] pt-4 space-y-3">
      {/* Borderless Horizontal Inline Typographic Telemetry Strip */}
      {scalarVars.length === 0 ? (
        <div className="text-[12px] text-[#52525B] tabular-mono">
          No scalar variables in active scope yet.
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-y-2">
          {scalarVars.map((v, idx) => {
            const changed = changedSet.has(v.name);
            const prev = step?.prevScalars[v.name];
            const canPin = has1DArray && isIntegerVar(v);
            const pinned = Boolean(isEffectivePointer[v.name]);

            return (
              <div key={v.name} className="flex items-center">
                {idx > 0 && (
                  <span className="mx-3 h-3.5 w-px bg-white/[0.1] select-none" aria-hidden="true" />
                )}
                <div className="flex items-center gap-1.5 tabular-mono text-[12.5px]">
                  <span className="text-[#71717A]">{v.name}</span>
                  <span className="text-[#52525B]">=</span>
                  {changed && prev !== undefined && (
                    <>
                      <span className="text-[#52525B] line-through">{String(prev)}</span>
                      <span className="text-[#71717A]">→</span>
                    </>
                  )}
                  <span
                    className={`font-semibold ${
                      changed ? 'text-white underline decoration-white/30 underline-offset-4' : 'text-[#E4E4E7]'
                    }`}
                  >
                    {formatScalarValue(v)}
                  </span>
                  {canPin && (
                    <button
                      type="button"
                      onClick={() => onTogglePointer(v.name, pinned)}
                      title={pinned ? `Unpin ${v.name} from array` : `Pin ${v.name} as array pointer`}
                      className={`ml-0.5 p-0.5 rounded transition-colors cursor-pointer ${
                        pinned
                          ? 'text-white hover:text-[#A1A1AA]'
                          : 'text-[#52525B] hover:text-[#A1A1AA]'
                      }`}
                    >
                      {pinned ? <Pin className="w-3 h-3" /> : <PinOff className="w-3 h-3" />}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Return Value & Stdout inline readout */}
      {((isLastStep && returnValue) || stdout.trim()) && (
        <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-white/[0.06] text-[12px]">
          {isLastStep && returnValue && (
            <div className="flex items-center gap-2 tabular-mono">
              <span className="text-[#71717A]">return</span>
              <span className="font-semibold text-[#A7F3D0] bg-[#0F1F18] border border-[#34D399]/40 px-2 py-0.5 rounded">
                {formatReturnVal(returnValue)}
              </span>
            </div>
          )}

          {stdout.trim() && (
            <div className="flex items-center gap-2 tabular-mono">
              <span className="text-[#71717A]">stdout</span>
              <span className="text-[#E4E4E7] bg-[#121214] border border-white/[0.08] px-2 py-0.5 rounded">
                {stdout.trimEnd()}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
