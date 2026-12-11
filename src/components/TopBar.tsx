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
    <header className="h-[52px] shrink-0 bg-white border-b border-[#E4E7EC] px-4 flex items-center justify-between gap-4 z-30">
      {/* Brand + Preset Selector */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect x="2" y="3" width="6" height="6" rx="1.5" fill="#111827" />
            <rect x="9" y="3" width="6" height="6" rx="1.5" fill="#E4E7EC" />
            <rect x="16" y="3" width="6" height="6" rx="1.5" fill="#E4E7EC" />
            <rect x="9" y="10.5" width="6" height="6" rx="1.5" fill="#2563EB" />
            <path
              d="M12 18.5L9.5 21.5H14.5L12 18.5Z"
              fill="#2563EB"
            />
          </svg>
          <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#111827]">
            Stepcraft
          </span>
          <span className="hidden sm:inline-block text-[10px] font-medium uppercase tracking-wider text-[#667085] bg-[#F7F8FA] border border-[#E4E7EC] px-1.5 py-0.5 rounded">
            C++20
          </span>
        </div>

        <div className="h-4 w-px bg-[#E4E7EC]" />

        {/* Preset Selector */}
        <div className="relative flex items-center min-w-0">
          <select
            aria-label="Algorithm Preset"
            value={selectedPresetId}
            onChange={(e) => onSelectPreset(e.target.value)}
            className="sc-select appearance-none bg-[#F7F8FA] hover:bg-[#F2F4F7] border border-[#E4E7EC] rounded-md pl-2.5 pr-7 py-1 text-[13px] font-medium text-[#111827] whitespace-nowrap max-w-[160px] md:max-w-none truncate focus:outline-none focus:border-[#2563EB] transition-colors cursor-pointer"
          >
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
            {selectedPresetId === 'custom' && (
              <option value="custom">Custom Snippet</option>
            )}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-[#667085] pointer-events-none absolute right-2" />
        </div>
      </div>

      {/* Right Controls: Test Input Popover + Metrics + Run */}
      <div className="flex items-center gap-2.5 shrink-0">
        {/* Test Input Pill + Popover */}
        <div className="relative" ref={popoverRef}>
          <button
            type="button"
            onClick={() => setInputOpen((o) => !o)}
            className={`flex items-center gap-2 px-2.5 py-1 rounded-md border text-[12.5px] transition-colors max-w-[280px] ${
              inputOpen
                ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1D4ED8]'
                : 'bg-[#F7F8FA] hover:bg-[#F2F4F7] border-[#E4E7EC] text-[#344054]'
            }`}
            title="Edit test input"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0 text-[#667085]" />
            <span className="font-medium shrink-0">Input</span>
            <span className="tabular-mono text-[11.5px] text-[#667085] truncate">
              {inputSummary}
            </span>
          </button>

          {inputOpen && (
            <div className="absolute right-0 mt-2 w-[380px] bg-white border border-[#E4E7EC] rounded-lg shadow-[0_12px_32px_rgba(15,23,42,0.10)] p-3.5 z-50">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[12.5px] font-semibold text-[#111827]">
                  Test Input
                </span>
                <button
                  type="button"
                  onClick={() => setInputOpen(false)}
                  className="p-0.5 text-[#667085] hover:text-[#111827] rounded"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {inputHint && (
                <p className="text-[11px] text-[#667085] mb-2">
                  Expected: <span className="tabular-mono text-[#344054]">{inputHint}</span>
                </p>
              )}
              <textarea
                aria-label="Test Input Editor"
                value={input}
                onChange={(e) => onInputChange(e.target.value)}
                rows={4}
                spellCheck={false}
                placeholder="nums = [2, 7, 11, 15]&#10;target = 9"
                className="w-full tabular-mono text-[12px] leading-relaxed bg-[#F7F8FA] border border-[#E4E7EC] rounded-md p-2.5 text-[#111827] focus:outline-none focus:border-[#2563EB] resize-y"
              />
              <div className="mt-2.5 flex items-center justify-between">
                <span className="text-[11px] text-[#98A2B3]">
                  Supports `name = val` or stdin lines
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setInputOpen(false);
                    onRun();
                  }}
                  className="px-3 py-1 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12px] font-medium transition-colors"
                >
                  Apply & Run
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Execution stats pill */}
        {trace && trace.ok && (
          <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F7F8FA] border border-[#E4E7EC] text-[11.5px] tabular-mono text-[#667085]">
            <span className="text-[#111827] font-medium">{trace.steps.length}</span>
            <span>steps</span>
            <span className="text-[#D0D5DD]">·</span>
            <span>{trace.compileTimeMs + trace.runTimeMs}ms</span>
          </div>
        )}

        {/* Primary Run CTA */}
        <button
          type="button"
          onClick={onRun}
          disabled={isRunning}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-[#93C5FD] text-white text-[13px] font-medium shadow-xs transition-colors cursor-pointer"
          title="Compile & trace C++ (Ctrl+Enter)"
        >
          <Play className={`w-3.5 h-3.5 fill-current ${isRunning ? 'animate-pulse' : ''}`} />
          <span>{isRunning ? 'Tracing…' : 'Run'}</span>
        </button>
      </div>
    </header>
  );
}
