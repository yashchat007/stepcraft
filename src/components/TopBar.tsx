import { ChevronDown, Play, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Preset, TraceResponse } from '../../shared/types.js';

interface TopBarProps {
  presets: Preset[];
  selectedPresetId: string;
  onSelectPreset: (presetId: string) => void;
  input: string;
  onInputChange: (val: string) => void;
  inputHint?: string;
  onRun: () => void;
  isRunning: boolean;
  trace: TraceResponse | null;
}

export function TopBar({
  presets,
  selectedPresetId,
  onSelectPreset,
  input,
  onInputChange,
  inputHint,
  onRun,
  isRunning,
  trace,
}: TopBarProps) {
  const [inputOpen, setInputOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!inputOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setInputOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInputOpen(false);
    };
    window.addEventListener('mousedown', handleClick);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleClick);
      window.removeEventListener('keydown', handleKey);
    };
  }, [inputOpen]);

  const inputSummary =
    input
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .join(' · ') || 'No input';

  return (
    <header className="h-12 shrink-0 bg-black border-b border-white/[0.07] px-4 flex items-center justify-between gap-2.5 z-30">
      {/* Brand + Preset Selector */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect x="2" y="3" width="6" height="6" rx="1.2" fill="#FFFFFF" />
            <rect x="9" y="3" width="6" height="6" rx="1.2" fill="#27272A" />
            <rect x="16" y="3" width="6" height="6" rx="1.2" fill="#27272A" />
            <rect x="9" y="10.5" width="6" height="6" rx="1.2" fill="#FFFFFF" />
            <path d="M12 18.5L9.5 21.5H14.5L12 18.5Z" fill="#FFFFFF" />
          </svg>
          <span className="text-[14px] font-semibold tracking-[-0.02em] text-white">
            Stepcraft
          </span>
          <span className="hidden lg:inline-block text-[10px] font-medium uppercase tracking-wider text-[#71717A] bg-[#121214] border border-white/[0.08] px-1.5 py-0.5 rounded">
            C++20
          </span>
        </div>

        <div className="h-3.5 w-px bg-white/[0.08] shrink-0" />

        {/* Preset Selector */}
        <div className="relative flex items-center min-w-0">
          <select
            aria-label="Algorithm Preset"
            value={selectedPresetId}
            onChange={(e) => onSelectPreset(e.target.value)}
            className="sc-select bg-[#121214] hover:bg-[#18181B] border border-white/[0.08] rounded-md pl-2.5 pr-7 py-1 text-[12.5px] font-medium text-[#E4E4E7] max-w-full min-w-0 truncate focus:outline-none focus:border-white/30 transition-colors cursor-pointer"
          >
            {presets.map((p) => (
              <option key={p.id} value={p.id} className="bg-[#121214] text-[#E4E4E7]">
                {p.name}
              </option>
            ))}
            {selectedPresetId === 'custom' && (
              <option value="custom" className="bg-[#121214] text-[#E4E4E7]">
                Custom Snippet
              </option>
            )}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-[#71717A] pointer-events-none absolute right-2" />
        </div>
      </div>

      {/* Right Controls: Test Input Pill + Step Counter + Solid White Run Pill */}
      <div className="flex items-center gap-2.5 min-w-0 shrink">
        {/* Test Input Pill + Popover */}
        <div className="relative flex-1 min-w-0 max-w-[260px]" ref={popoverRef}>
          <button
            type="button"
            onClick={() => setInputOpen((o) => !o)}
            className={`w-full flex items-center gap-2 px-2.5 py-1 rounded-md border text-[12px] transition-colors min-w-0 cursor-pointer ${
              inputOpen
                ? 'bg-[#18181B] border-white/25 text-white'
                : 'bg-[#121214] hover:bg-[#18181B] border-white/[0.08] text-[#A1A1AA]'
            }`}
            title="Edit test input"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0 text-[#71717A]" />
            <span className="font-medium text-[#E4E4E7] shrink-0">Input</span>
            <span className="tabular-mono text-[11.5px] text-[#71717A] truncate">
              {inputSummary}
            </span>
          </button>

          {inputOpen && (
            <div className="absolute right-0 mt-2 w-[380px] bg-[#0C0C0E] border border-white/[0.12] rounded-lg shadow-[0_16px_48px_rgba(0,0,0,0.85)] p-3.5 z-50">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[12px] font-semibold text-white">
                  Test Input
                </span>
                <button
                  type="button"
                  onClick={() => setInputOpen(false)}
                  className="p-0.5 text-[#71717A] hover:text-white rounded cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {inputHint && (
                <p className="text-[11px] text-[#71717A] mb-2">
                  Expected: <span className="tabular-mono text-[#A1A1AA]">{inputHint}</span>
                </p>
              )}
              <textarea
                aria-label="Test Input Editor"
                value={input}
                onChange={(e) => onInputChange(e.target.value)}
                rows={4}
                spellCheck={false}
                placeholder='nums = [2, 7, 11, 15]&#10;target = 9'
                className="w-full tabular-mono text-[12px] leading-relaxed bg-black border border-white/[0.1] rounded-md p-2.5 text-[#E4E4E7] focus:outline-none focus:border-white/30 resize-y"
              />
              <div className="mt-2.5 flex items-center justify-between">
                <span className="text-[11px] text-[#52525B]">
                  Supports `name = val` or stdin lines
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setInputOpen(false);
                    onRun();
                  }}
                  className="px-3 py-1 rounded-full bg-white hover:bg-[#E4E4E7] text-black text-[12px] font-medium transition-colors cursor-pointer"
                >
                  Apply & Run
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Execution stats pill */}
        {trace && trace.ok && (
          <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#121214] border border-white/[0.08] text-[11.5px] tabular-mono text-[#71717A]">
            <span className="text-[#E4E4E7] font-medium">{trace.steps.length}</span>
            <span>steps</span>
            <span className="text-white/15">·</span>
            <span>{trace.compileTimeMs + trace.runTimeMs}ms</span>
          </div>
        )}

        {/* Single Solid White Run & Trace CTA */}
        <button
          type="button"
          onClick={onRun}
          disabled={isRunning}
          className="flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white hover:bg-[#E4E4E7] disabled:bg-white/40 text-black text-[12.5px] font-semibold transition-colors cursor-pointer"
          title="Compile & trace C++ (Ctrl+Enter)"
        >
          <Play className={`w-3 h-3 fill-current ${isRunning ? 'animate-pulse' : ''}`} />
          <span>{isRunning ? 'Tracing…' : 'Run'}</span>
        </button>
      </div>
    </header>
  );
}
