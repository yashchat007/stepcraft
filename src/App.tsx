import { useCallback, useEffect, useRef, useState } from 'react';
import { PRESETS } from '../shared/presets.js';
import {
  doesInputMatchSignature,
  extractSolutionSignature,
  generateDefaultInput,
} from '../shared/signature.js';
import type { TraceResponse } from '../shared/types.js';
import { CodeEditor } from './components/CodeEditor.tsx';
import { PlaybackDock } from './components/PlaybackDock.tsx';
import { SplashIntro } from './components/SplashIntro.tsx';
import { TopBar } from './components/TopBar.tsx';
import { VisualStage } from './components/VisualStage.tsx';
import { runTrace } from './lib/api.ts';
import type { PinOverrideMap } from './lib/heuristics.ts';

const SPEED_OPTIONS = [4400, 2200, 1100, 550];

export function App() {
  const initialPreset = PRESETS[0];
  const [selectedPresetId, setSelectedPresetId] = useState<string>(initialPreset.id);
  const [code, setCode] = useState<string>(initialPreset.code);
  const [input, setInput] = useState<string>(initialPreset.input);

  const [trace, setTrace] = useState<TraceResponse | null>(null);
  const [tracedCodeSnapshot, setTracedCodeSnapshot] = useState<string>(initialPreset.code);
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMs, setSpeedMs] = useState<number>(1100);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [pointerOverrides, setPointerOverrides] = useState<PinOverrideMap>({});
  const [showSplash, setShowSplash] = useState<boolean>(true);

  // Draggable 50/50 split pane percentage (left editor width)
  const [splitPct, setSplitPct] = useState<number>(50);
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef<boolean>(false);

  const executeCode = useCallback(async (targetCode: string, targetInput: string) => {
    setIsPlaying(false);
    setIsRunning(true);
    try {
      const res = await runTrace({ code: targetCode, input: targetInput, maxSteps: 300 });
      setTrace(res);
      setTracedCodeSnapshot(targetCode);
      setStepIndex(0);
    } catch (err) {
      setTrace({
        ok: false,
        steps: [],
        stdout: '',
        returnValue: null,
        truncated: false,
        maxSteps: 300,
        mode: 'solution',
        compileTimeMs: 0,
        runTimeMs: 0,
        error: {
          stage: 'runtime',
          message: err instanceof Error ? err.message : 'Failed to connect to Stepcraft backend.',
        },
      });
      setStepIndex(0);
    } finally {
      setIsRunning(false);
    }
  }, []);

  // Auto-run initial preset on mount
  useEffect(() => {
    void executeCode(initialPreset.code, initialPreset.input);
  }, [executeCode, initialPreset.code, initialPreset.input]);

  const handleSelectPreset = useCallback(
    (presetId: string) => {
      const found = PRESETS.find((p) => p.id === presetId);
      if (!found) return;
      setSelectedPresetId(found.id);
      setCode(found.code);
      setInput(found.input);
      setPointerOverrides({});
      void executeCode(found.code, found.input);
    },
    [executeCode]
  );

  const handleCodeChange = useCallback(
    (nextCode: string) => {
      setCode(nextCode);
      setSelectedPresetId((prev) => {
        const match = PRESETS.find((p) => p.id === prev);
        return match && match.code === nextCode ? prev : 'custom';
      });

      // Auto-sync test input when user pastes a Solution with a different signature
      const sig = extractSolutionSignature(nextCode);
      if (sig && sig.params.length > 0 && !doesInputMatchSignature(input, sig.params)) {
        setInput(generateDefaultInput(sig.params));
        setPointerOverrides({});
      }
    },
    [input]
  );

  const handleTogglePointer = useCallback((name: string, currentlyPinned: boolean) => {
    setPointerOverrides((prev) => ({
      ...prev,
      [name]: currentlyPinned ? 'unpinned' : 'pinned',
    }));
  }, []);

  // Playback timer
  const totalSteps = trace?.steps.length ?? 0;
  useEffect(() => {
    if (!isPlaying || totalSteps <= 1) return;
    const timer = window.setInterval(() => {
      setStepIndex((prev) => {
        if (prev >= totalSteps - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, speedMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, speedMs, totalSteps]);

  // Global keyboard shortcuts (ignored when typing inside editor/input/textarea)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        void executeCode(code, input);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          Boolean(target.closest('.cm-editor')));

      // Allow range slider to handle its own arrows or handle globally when not editing text
      if (isEditing && target?.getAttribute('type') !== 'range') return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIsPlaying(false);
        setStepIndex((prev) => Math.min(Math.max(0, totalSteps - 1), prev + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIsPlaying(false);
        setStepIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === ' ') {
        e.preventDefault();
        if (totalSteps > 0) {
          setIsPlaying((p) => {
            if (!p && stepIndex >= totalSteps - 1) {
              setStepIndex(0);
            }
            return !p;
          });
        }
      } else if (e.key === 'Home') {
        e.preventDefault();
        setIsPlaying(false);
        setStepIndex(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setIsPlaying(false);
        setStepIndex(Math.max(0, totalSteps - 1));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [code, input, executeCode, totalSteps, stepIndex]);

  // Split-pane drag listeners
  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!draggingRef.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPct(Math.min(68, Math.max(28, pct)));
    };
    const onMouseUp = () => {
      draggingRef.current = false;
      document.body.style.cursor = '';
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  const currentStep = trace?.steps[stepIndex] ?? null;
  const activeLine = currentStep ? currentStep.line : null;
  const currentPreset = PRESETS.find((p) => p.id === selectedPresetId);
  const isStale = trace !== null && code !== tracedCodeSnapshot;

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-black text-[#E4E4E7]">
      {showSplash && <SplashIntro onDone={() => setShowSplash(false)} />}
      <TopBar
        presets={PRESETS}
        selectedPresetId={selectedPresetId}
        onSelectPreset={handleSelectPreset}
        input={input}
        onInputChange={setInput}
        inputHint={currentPreset?.inputHint}
        onRun={() => void executeCode(code, input)}
        isRunning={isRunning}
        trace={trace}
      />

      {/* Split Workspace */}
      <main ref={containerRef} className="flex-1 min-h-0 flex overflow-hidden relative">
        {/* Left: Code Editor */}
        <section
          className="h-full min-w-0 shrink-0"
          style={{ width: `${splitPct}%` }}
        >
          <CodeEditor
            code={code}
            onChange={handleCodeChange}
            activeLine={activeLine}
            errorLine={trace?.error?.line ?? null}
            error={trace?.error}
            isStale={isStale}
            onRunShortcut={() => void executeCode(code, input)}
          />
        </section>

        {/* Subtle 1px Hairline Divider */}
        <div
          role="separator"
          aria-orientation="vertical"
          onMouseDown={() => {
            draggingRef.current = true;
            document.body.style.cursor = 'col-resize';
          }}
          className="w-[5px] -mx-[2px] z-20 cursor-col-resize flex items-center justify-center group select-none shrink-0"
        >
          <div className="w-px h-full bg-white/[0.07] group-hover:w-[2px] group-hover:bg-white/30 transition-colors" />
        </div>

        {/* Right: Visual Stage + State Inspector */}
        <section className="flex-1 h-full min-w-0">
          <VisualStage
            code={tracedCodeSnapshot}
            trace={trace}
            stepIndex={stepIndex}
            isRunning={isRunning}
            pointerOverrides={pointerOverrides}
            onTogglePointer={handleTogglePointer}
          />
        </section>
      </main>

      {/* Floating Bottom Playback Scrubber Dock */}
      <PlaybackDock
        stepIndex={stepIndex}
        totalSteps={totalSteps}
        activeLine={activeLine}
        isPlaying={isPlaying}
        speedMs={speedMs}
        onStepIndexChange={(idx) => {
          setIsPlaying(false);
          setStepIndex(idx);
        }}
        onTogglePlay={() => {
          if (totalSteps <= 0) return;
          setIsPlaying((p) => {
            if (!p && stepIndex >= totalSteps - 1) setStepIndex(0);
            return !p;
          });
        }}
        onStepBack={() => {
          setIsPlaying(false);
          setStepIndex((prev) => Math.max(0, prev - 1));
        }}
        onStepForward={() => {
          setIsPlaying(false);
          setStepIndex((prev) => Math.min(Math.max(0, totalSteps - 1), prev + 1));
        }}
        onReset={() => {
          setIsPlaying(false);
          setStepIndex(0);
        }}
        onJumpEnd={() => {
          setIsPlaying(false);
          setStepIndex(Math.max(0, totalSteps - 1));
        }}
        onCycleSpeed={() => {
          setSpeedMs((cur) => {
            const idx = SPEED_OPTIONS.indexOf(cur);
            return SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
          });
        }}
      />
    </div>
  );
}

export default App;
