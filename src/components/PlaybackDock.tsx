import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
} from 'lucide-react';

interface PlaybackDockProps {
  stepIndex: number;
  totalSteps: number;
  activeLine: number | null;
  isPlaying: boolean;
  speedMs: number;
  onStepIndexChange: (idx: number) => void;
  onTogglePlay: () => void;
  onStepBack: () => void;
  onStepForward: () => void;
  onReset: () => void;
  onJumpEnd: () => void;
  onCycleSpeed: () => void;
}

const SPEED_LABELS: Record<number, string> = {
  4400: '0.25×',
  2200: '0.5×',
  1100: '1×',
  550: '2×',
};

export function PlaybackDock({
  stepIndex,
  totalSteps,
  activeLine,
  isPlaying,
  speedMs,
  onStepIndexChange,
  onTogglePlay,
  onStepBack,
  onStepForward,
  onReset,
  onJumpEnd,
  onCycleSpeed,
}: PlaybackDockProps) {
  const disabled = totalSteps <= 0;
  const maxIdx = Math.max(0, totalSteps - 1);
  const progressPct = maxIdx > 0 ? (stepIndex / maxIdx) * 100 : 0;

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 max-w-[94vw]">
      <div className="bg-white/95 backdrop-blur-md border border-[#E4E7EC] rounded-full shadow-[0_8px_28px_rgba(15,23,42,0.10)] px-3.5 py-2 flex items-center gap-3">
        {/* Transport Controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onReset}
            disabled={disabled || stepIndex === 0}
            title="Reset to start (Home)"
            className="p-1.5 rounded-full text-[#475467] hover:bg-[#F2F4F7] hover:text-[#111827] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onStepBack}
            disabled={disabled || stepIndex <= 0}
            title="Step Back (←)"
            aria-label="Step Back"
            className="p-1.5 rounded-full text-[#344054] hover:bg-[#F2F4F7] hover:text-[#111827] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            disabled={disabled}
            title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-8 h-8 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-[#93C5FD] text-white flex items-center justify-center shadow-xs transition-colors cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onStepForward}
            disabled={disabled || stepIndex >= maxIdx}
            title="Step Forward (→)"
            aria-label="Step Forward"
            className="p-1.5 rounded-full text-[#344054] hover:bg-[#F2F4F7] hover:text-[#111827] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onJumpEnd}
            disabled={disabled || stepIndex >= maxIdx}
            title="Jump to end (End)"
            className="p-1.5 rounded-full text-[#475467] hover:bg-[#F2F4F7] hover:text-[#111827] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Scrubber Slider */}
        <div className="w-[150px] sm:w-[220px] md:w-[260px] flex items-center">
          <input
            type="range"
            aria-label="Execution Timeline"
            min={0}
            max={maxIdx}
            value={Math.min(stepIndex, maxIdx)}
            disabled={disabled}
            onChange={(e) => onStepIndexChange(Number(e.target.value))}
            className="sc-slider w-full"
            style={{
              background: `linear-gradient(to right, #2563EB ${progressPct}%, #E4E7EC ${progressPct}%)`,
            }}
          />
        </div>

        {/* Step & Line Readout */}
        <div className="flex items-center gap-2 shrink-0 tabular-mono text-[12px]">
          <span className="font-semibold text-[#111827]">
            {totalSteps > 0 ? stepIndex + 1 : 0}
            <span className="text-[#98A2B3] font-normal">/{totalSteps}</span>
          </span>
          {activeLine !== null && (
            <span className="hidden sm:inline-block text-[11px] text-[#667085] bg-[#F7F8FA] border border-[#E4E7EC] px-1.5 py-0.5 rounded-full">
              Ln {activeLine}
            </span>
          )}
        </div>

        <div className="h-4 w-px bg-[#E4E7EC] hidden sm:block" />

        {/* Speed + Keyboard Hints */}
        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onCycleSpeed}
            title="Cycle playback speed"
            className="tabular-mono text-[11px] font-medium text-[#344054] bg-[#F7F8FA] hover:bg-[#F2F4F7] border border-[#E4E7EC] px-2 py-0.5 rounded-full transition-colors cursor-pointer"
          >
            {SPEED_LABELS[speedMs] ?? '1×'}
          </button>

          <div className="hidden md:flex items-center gap-1 text-[10px] text-[#98A2B3] select-none">
            <kbd className="px-1 py-0.5 rounded border border-[#E4E7EC] bg-[#F7F8FA] font-mono">
              ←
            </kbd>
            <kbd className="px-1 py-0.5 rounded border border-[#E4E7EC] bg-[#F7F8FA] font-mono">
              →
            </kbd>
            <kbd className="px-1.5 py-0.5 rounded border border-[#E4E7EC] bg-[#F7F8FA] font-mono">
              Space
            </kbd>
          </div>
        </div>
      </div>
    </div>
  );
}
