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
      <div className="bg-[#141416]/95 backdrop-blur-md border border-white/[0.08] rounded-full shadow-[0_12px_40px_rgba(0,0,0,0.85)] px-3.5 py-2 flex items-center gap-3">
        {/* Minimal White Transport Controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onReset}
            disabled={disabled || stepIndex === 0}
            title="Reset to start (Home)"
            className="p-1.5 rounded-full text-[#A1A1AA] hover:bg-white/[0.08] hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onStepBack}
            disabled={disabled || stepIndex <= 0}
            title="Step Back (←)"
            aria-label="Step Back"
            className="p-1.5 rounded-full text-[#E4E4E7] hover:bg-white/[0.08] hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            disabled={disabled}
            title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer disabled:opacity-30 ${
              isPlaying
                ? 'bg-[#27272A] hover:bg-[#3F3F46] border border-white/[0.12] text-white'
                : 'bg-white hover:bg-[#E4E4E7] text-black'
            }`}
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
            className="p-1.5 rounded-full text-[#E4E4E7] hover:bg-white/[0.08] hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onJumpEnd}
            disabled={disabled || stepIndex >= maxIdx}
            title="Jump to end (End)"
            className="p-1.5 rounded-full text-[#A1A1AA] hover:bg-white/[0.08] hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Scrubber Slider */}
        <div className="w-[150px] sm:w-[210px] md:w-[250px] flex items-center">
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
              background: `linear-gradient(to right, #FFFFFF ${progressPct}%, rgba(255,255,255,0.14) ${progressPct}%)`,
            }}
          />
        </div>

        {/* Step & Line Readout */}
        <div className="flex items-center gap-2 shrink-0 tabular-mono text-[12px]">
          <span className="font-semibold text-white">
            {totalSteps > 0 ? stepIndex + 1 : 0}
            <span className="text-[#52525B] font-normal">/{totalSteps}</span>
          </span>
          {activeLine !== null && (
            <span className="hidden sm:inline-block text-[11px] text-[#71717A]">
              Ln {activeLine}
            </span>
          )}
        </div>

        <div className="h-3.5 w-px bg-white/[0.08] hidden sm:block" />

        {/* Speed + Keyboard Hints */}
        <div className="hidden sm:flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onCycleSpeed}
            title="Cycle playback speed"
            className="tabular-mono text-[11px] font-medium text-[#E4E4E7] bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] px-2 py-0.5 rounded-full transition-colors cursor-pointer"
          >
            {SPEED_LABELS[speedMs] ?? '1×'}
          </button>

          <span className="hidden md:inline-block text-[10.5px] text-[#52525B] select-none whitespace-nowrap">
            ← / → to step · Space to play
          </span>
        </div>
      </div>
    </div>
  );
}
