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
import { TreeView, type TreeSnapshot } from './TreeView.js';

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

function isTreeNodeVar(v: TrackedVar): v is TrackedVar & { value: TreeSnapshot } {
  return (
    v.type === 'TreeNode*' &&
    typeof v.value === 'object' &&
    v.value !== null &&
    Array.isArray((v.value as TreeSnapshot).nodes)
  );
}

/**
 * Determines which 1D array a pointer variable most likely indexes by scanning
 * subscript usages (`arrName[...ptrName...]`) in the C++ source.
 */
function inferPointerTargetArray(
  ptrName: string,
  arrayNames: string[],
  code: string
): string {
  if (arrayNames.length <= 1) return arrayNames[0] ?? '';
  let bestName = arrayNames[0];
  let bestScore = -1;
  for (const arrName of arrayNames) {
    const directRe = new RegExp(`\\b${arrName}\\s*\\[\\s*${ptrName}\\s*\\]`, 'g');
    const exprRe = new RegExp(`\\b${arrName}\\s*\\[[^\\]]*\\b${ptrName}\\b[^\\]]*\\]`, 'g');
    const directMatches = (code.match(directRe) ?? []).length;
    const exprMatches = (code.match(exprRe) ?? []).length;
    const score = directMatches * 3 + exprMatches;
    if (score > bestScore) {
      bestScore = score;
      bestName = arrName;
    }
  }
  return bestScore > 0 ? bestName : arrayNames[0];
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
  const trees = vars.filter(isTreeNodeVar);

  const primaryArrayNames = primary1DItems.map((a) => a.name);
  const primary1DLen = primary1DItems.length > 0 ? Math.max(...primary1DItems.map((a) => a.values.length)) : 0;
  const has2DGridOnly = primary1DItems.length === 0 && grids2D.length > 0;

  const { pointers, isEffectivePointer } = classifyPointers(
    vars,
    primary1DLen,
    has2DGridOnly,
    pointerOverrides
  );
  const pointersByArray = new Map<string, typeof pointers>();
  for (const name of primaryArrayNames) pointersByArray.set(name, []);
  for (const p of pointers) {
    const targetName = inferPointerTargetArray(p.name, primaryArrayNames, code);
    const targetArr = primary1DItems.find((a) => a.name === targetName);
    if (targetArr) {
      const bound = {
        ...p,
        inBounds: p.value >= 0 && p.value < targetArr.values.length,
      };
      pointersByArray.get(targetName)!.push(bound);
    }
  }
  const { rowIdx, colIdx } = detectGridCursors(vars);

  const codeLines = code.split(/\r?\n/);
  const activeLineSnippet =
    currentStep && currentStep.line >= 1 && currentStep.line <= codeLines.length
      ? codeLines[currentStep.line - 1].trim()
      : '';
  const narration = narrateStep(currentStep, activeLineSnippet);

  return (
    <div className="h-full flex flex-col bg-black overflow-hidden">
      {/* Quiet Single-Line Narration Header */}
      <div className="h-9 shrink-0 px-5 border-b border-white/[0.07] bg-black flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#71717A] shrink-0">
            Visual Stage
          </span>
          {currentStep && narration && (
            <>
              <span className="text-white/15">·</span>
              <span className="text-[12px] text-[#E4E4E7] truncate">
                <span className="tabular-mono text-[#71717A] mr-1.5">
                  Step {currentStep.step}
                </span>
                {narration}
              </span>
            </>
          )}
        </div>

        {trace?.entryPoint && (
          <span className="hidden lg:inline-block tabular-mono text-[11px] text-[#52525B] shrink-0">
            {trace.entryPoint}
          </span>
        )}
      </div>

      {/* Open Floating #000000 Canvas (generous bottom padding for PlaybackDock) */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-6 pb-28">
        {isRunning && !currentStep ? (
          <div className="h-full flex flex-col items-center justify-center text-[#71717A] gap-2.5">
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            <span className="text-[12.5px] font-medium">Compiling & tracing C++…</span>
          </div>
        ) : !trace ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-sm mx-auto gap-2">
            <Terminal className="w-6 h-6 text-[#52525B]" />
            <p className="text-[13px] font-medium text-[#A1A1AA]">
              Ready to trace C++ execution
            </p>
            <p className="text-[12px] text-[#52525B]">
              Pick a preset or paste LeetCode-style C++ code and press Run.
            </p>
          </div>
        ) : !trace.ok && steps.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto gap-2">
            <div className="border border-red-500/25 bg-[#120A0B] rounded-lg px-5 py-4">
              <p className="text-[13px] font-semibold text-red-300">
                {trace.error?.stage === 'input'
                  ? 'Invalid Test Input'
                  : 'Execution halted before first step'}
              </p>
              <p className="text-[12px] text-[#A1A1AA] mt-1">
                {trace.error?.stage === 'input'
                  ? trace.error.message
                  : 'Inspect the diagnostic message in the C++ Source panel on the left.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-6">
            {/* Execution Summary Banner (on final step or truncated) */}
            {(isLastStep || trace.truncated) && (
              <div
                className={`rounded-md border px-3.5 py-2 flex items-center gap-2 text-[12px] ${
                  trace.truncated
                    ? 'bg-[#17130A] border-amber-500/30 text-amber-200'
                    : 'bg-[#0C1712] border-[#34D399]/30 text-[#A7F3D0]'
                }`}
              >
                {trace.truncated ? (
                  <Info className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#34D399]" />
                )}
                <span>
                  {trace.truncated
                    ? `Analyzed ${steps.length} steps (safety cap reached). Shorten your input or scrub steps 1–${steps.length} below.`
                    : `Completed in ${steps.length} steps.`}
                </span>
              </div>
            )}

            {/* Primary 1D Arrays & Strings */}
            {primary1DItems.map((arr) => {
              const arrPointers = pointersByArray.get(arr.name) ?? [];
              const arrWindow = detectActiveWindow(arrPointers, arr.values.length);
              return (
                <Array1DView
                  key={arr.name}
                  name={arr.name}
                  values={arr.values}
                  isString={arr.isString}
                  pointers={arrPointers}
                  windowRange={arrWindow}
                  reads={currentStep?.access.reads1D[arr.name] ?? []}
                  writes={currentStep?.access.writes1D[arr.name] ?? []}
                  activeLineSnippet={activeLineSnippet}
                />
              );
            })}

            {/* Linked Lists (ListNode*) */}
            {linkedLists.map((ll) => (
              <LinkedListView
                key={ll.name}
                name={ll.name}
                nodes={ll.value}
                changed={changedSet.has(ll.name)}
              />
            ))}

            {/* Binary Trees (TreeNode*) — merge secondary pointers into their parent tree */}
            {(() => {
              const renderedTrees: Array<{
                name: string;
                snapshot: TreeSnapshot;
                nodeIds: Set<string>;
                extraPointers: Array<{ name: string; nodeId: string | null }>;
              }> = [];

              for (const tr of trees) {
                const activeId = tr.value.activeId;
                const owner = renderedTrees.find(
                  (rt) => (activeId && rt.nodeIds.has(activeId)) || (!activeId && tr.value.nodes.length === 0)
                );
                if (owner) {
                  owner.extraPointers.push({ name: tr.name, nodeId: activeId });
                } else {
                  renderedTrees.push({
                    name: tr.name,
                    snapshot: tr.value,
                    nodeIds: new Set(tr.value.nodes.map((n) => n.id)),
                    extraPointers: [],
                  });
                }
              }

              return renderedTrees.map((rt) => (
                <TreeView
                  key={rt.name}
                  name={rt.name}
                  snapshot={rt.snapshot}
                  changed={changedSet.has(rt.name)}
                  extraPointers={rt.extraPointers}
                />
              ));
            })()}

            {/* 2D Grids */}
            {grids2D.length > 0 && (
              <div className="flex flex-wrap items-start gap-6">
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

            {/* Borderless Horizontal Inline Telemetry Strip */}
            <StateInspector
              step={currentStep}
              has1DArray={primary1DItems.length > 0}
              isEffectivePointer={isEffectivePointer}
              onTogglePointer={onTogglePointer}
              returnValue={trace.returnValue}
              stdout={trace.stdout}
              isLastStep={isLastStep}
            />
          </div>
        )}
      </div>
    </div>
  );
}
