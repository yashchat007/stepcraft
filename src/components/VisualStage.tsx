import { CheckCircle2, Info, Terminal } from 'lucide-react';
import type { TraceResponse, TraceStep, TrackedVar } from '../../shared/types.js';
import {
  classifyPointers,
  detectActiveWindow,
  detectGridCursors,
  type PinOverrideMap,
} from '../lib/heuristics.js';
import { narrateStep } from '../lib/narration.js';
import { Array1DView } from './Array1DView.js';
import { Grid2DView } from './Grid2DView.js';
import { LinkedListView } from './LinkedListView.js';
import { StateInspector } from './StateInspector.js';

interface VisualStageProps {
  code: string;
  trace: TraceResponse | null;
  stepIndex: number;
  isRunning: boolean;
  pointerOverrides: PinOverrideMap;
  onTogglePointer: (name: string, currentlyPinned: boolean) => void;
}

function is1DVectorVar(v: TrackedVar): v is TrackedVar & { value: unknown[] } {
  return (
    (v.type === 'vector<int>' ||
      v.type === 'vector<long long>' ||
      v.type === 'vector<bool>' ||
      v.type === 'vector<string>') &&
    Array.isArray(v.value)
  );
}

function isStringArrayVar(v: TrackedVar): v is TrackedVar & { value: string } {
  return v.type === 'string' && typeof v.value === 'string' && v.value.length > 0 && v.value.length <= 64;
}

function is2DVar(v: TrackedVar): v is TrackedVar & { value: unknown[][] } {
  return (
    (v.type === 'vector<vector<int>>' || v.type === 'vector<vector<long long>>') &&
    Array.isArray(v.value)
  );
}

function isListNodeVar(v: TrackedVar): v is TrackedVar & { value: number[] } {
  return v.type === 'ListNode*' && Array.isArray(v.value);
}

export function VisualStage({
  code,
  trace,
  stepIndex,
  isRunning,
  pointerOverrides,
  onTogglePointer,
}: VisualStageProps) {
  const steps = trace?.steps ?? [];
  const currentStep: TraceStep | null = steps[stepIndex] ?? null;
  const isLastStep = steps.length > 0 && stepIndex === steps.length - 1;

  const vars = currentStep?.vars ?? [];
  const changedSet = new Set(currentStep?.changedVars ?? []);

  // Build ordered 1D stage items: primary strings & normal vectors (<=32) first, large lookup tables after
  const stringVars = vars.filter(isStringArrayVar);
  const vectorVars = vars.filter(is1DVectorVar);
  const primaryVectors = vectorVars.filter((v) => v.value.length <= 32);
  const lookupVectors = vectorVars.filter((v) => v.value.length > 32);

  const primary1DItems: Array<{ name: string; values: unknown[]; isString: boolean }> = [
    ...primaryVectors.map((v) => ({ name: v.name, values: v.value, isString: false })),
    ...stringVars.map((v) => ({ name: v.name, values: Array.from(v.value), isString: true })),
  ];
  const lookup1DItems: Array<{ name: string; values: unknown[]; isString: boolean }> =
    lookupVectors.map((v) => ({ name: v.name, values: v.value, isString: false }));

  const grids2D = vars.filter(is2DVar);
  const linkedLists = vars.filter(isListNodeVar);

  const primary1DLen = primary1DItems.length > 0 ? primary1DItems[0].values.length : 0;
  const has2DGridOnly = primary1DItems.length === 0 && grids2D.length > 0;

  const { pointers, isEffectivePointer } = classifyPointers(
    vars,
    primary1DLen,
    has2DGridOnly,
    pointerOverrides
  );
  const windowRange = detectActiveWindow(pointers, primary1DLen);
  const { rowIdx, colIdx } = detectGridCursors(vars);

  const codeLines = code.split(/\r?\n/);
  const activeLineSnippet =
    currentStep && currentStep.line >= 1 && currentStep.line <= codeLines.length
      ? codeLines[currentStep.line - 1].trim()
      : '';
  const narration = narrateStep(currentStep, activeLineSnippet);

  return (
    <div className="h-full flex flex-col bg-[#F7F8FA] overflow-hidden">
      {/* Stage Top Status Strip */}
      <div className="h-9 shrink-0 px-4 border-b border-[#E4E7EC] bg-white/80 backdrop-blur-xs flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11.5px] font-semibold uppercase tracking-wider text-[#667085] shrink-0">
            Visual Stage
          </span>
          {currentStep && (
            <>
              <span className="text-[#D0D5DD]">·</span>
              <span className="tabular-mono text-[11.5px] font-medium text-[#111827] shrink-0">
                {currentStep.fn}()
              </span>
              {activeLineSnippet && (
                <code className="tabular-mono text-[11.5px] text-[#667085] bg-[#F7F8FA] border border-[#E4E7EC] px-2 py-0.5 rounded truncate max-w-[380px]">
                  {activeLineSnippet}
                </code>
              )}
            </>
          )}
        </div>

        {trace?.entryPoint && (
          <span className="hidden lg:inline-block tabular-mono text-[11px] text-[#98A2B3] shrink-0">
            {trace.entryPoint}
          </span>
        )}
      </div>

      {/* Plain-English Step Narration Strip */}
      {narration && (
        <div className="shrink-0 px-4 py-2 border-b border-[#E4E7EC] bg-[#FFFFFF] flex items-center gap-2 text-[12.5px] text-[#344054]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB] shrink-0" />
          <span className="font-medium truncate">{narration}</span>
        </div>
      )}

      {/* Main Scrollable Canvas (padded at bottom for floating PlaybackDock) */}
      <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5 pb-24">
        {isRunning && !currentStep ? (
          <div className="h-full flex flex-col items-center justify-center text-[#667085] gap-2">
            <div className="w-5 h-5 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin" />
            <span className="text-[13px] font-medium">Compiling & tracing C++…</span>
          </div>
        ) : !trace ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-sm mx-auto gap-2">
            <Terminal className="w-7 h-7 text-[#98A2B3]" />
            <p className="text-[13.5px] font-medium text-[#344054]">
              Ready to trace C++ execution
            </p>
            <p className="text-[12px] text-[#667085]">
              Pick a preset or paste LeetCode-style C++ code and press Run.
            </p>
          </div>
        ) : !trace.ok && steps.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto gap-2">
            <div className="bg-white border border-[#FECACA] rounded-xl p-5 shadow-xs">
              <p className="text-[13px] font-semibold text-[#B91C1C]">
                Execution halted before first step
              </p>
              <p className="text-[12px] text-[#667085] mt-1">
                Inspect the diagnostic message in the C++ Source panel on the left.
              </p>
            </div>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto space-y-4">
            {/* Execution Summary Banner (on final step or truncated) */}
            {(isLastStep || trace.truncated) && (
              <div
                className={`rounded-xl border px-4 py-2.5 flex items-center gap-2.5 text-[12.5px] ${
                  trace.truncated
                    ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                    : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                }`}
              >
                {trace.truncated ? (
                  <Info className="w-4 h-4 shrink-0 text-[#D97706]" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-[#059669]" />
                )}
                <span>
                  {trace.truncated
                    ? `Analyzed ${steps.length} steps (safety cap reached). Use a shorter input or scrub steps 1–${steps.length} below.`
                    : `Execution completed cleanly in ${steps.length} steps.`}
                </span>
              </div>
            )}

            {/* Primary 1D Arrays & Strings */}
            {primary1DItems.map((arr, idx) => (
              <Array1DView
                key={arr.name}
                name={arr.name}
                values={arr.values}
                isString={arr.isString}
                pointers={idx === 0 ? pointers : []}
                windowRange={idx === 0 ? windowRange : null}
                reads={currentStep?.access.reads1D[arr.name] ?? []}
                writes={currentStep?.access.writes1D[arr.name] ?? []}
              />
            ))}

            {/* Linked Lists (ListNode*) */}
            {linkedLists.map((ll) => (
              <LinkedListView
                key={ll.name}
                name={ll.name}
                nodes={ll.value}
                changed={changedSet.has(ll.name)}
              />
            ))}

            {/* 2D Grids */}
            {grids2D.length > 0 && (
              <div className="flex flex-wrap items-start gap-4">
                {grids2D.map((g) => (
                  <Grid2DView
                    key={g.name}
                    name={g.name}
                    grid={g.value}
                    reads={currentStep?.access.reads2D[g.name] ?? []}
                    writes={currentStep?.access.writes2D[g.name] ?? []}
                    activeRow={rowIdx}
                    activeCol={colIdx}
                  />
                ))}
              </div>
            )}

            {/* Compact Lookup Tables (>32 elements) */}
            {lookup1DItems.map((arr) => (
              <Array1DView
                key={arr.name}
                name={arr.name}
                values={arr.values}
                pointers={[]}
                windowRange={null}
                reads={currentStep?.access.reads1D[arr.name] ?? []}
                writes={currentStep?.access.writes1D[arr.name] ?? []}
              />
            ))}

            {/* State Inspector Table */}
            <StateInspector
              step={currentStep}
              has1DArray={primary1DItems.length > 0}
              isEffectivePointer={isEffectivePointer}
              onTogglePointer={onTogglePointer}
              returnValue={trace.returnValue}
              stdout={trace.stdout}
              isLastStep={isLastStep}
              truncated={trace.truncated}
              truncatedReason={trace.truncatedReason}
              maxSteps={trace.maxSteps}
            />
          </div>
        )}
      </div>
    </div>
  );
}
