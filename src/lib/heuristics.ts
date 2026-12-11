import type { TrackedVar } from '../../shared/types.js';

export interface PointerStyle {
  bg: string;
  text: string;
  border: string;
  dot: string;
  softBg: string;
}

const POINTER_PALETTE: PointerStyle[] = [
  {
    bg: '#2563EB',
    text: '#FFFFFF',
    border: '#1D4ED8',
    dot: '#2563EB',
    softBg: 'rgba(37, 99, 235, 0.08)',
  },
  {
    bg: '#E11D48',
    text: '#FFFFFF',
    border: '#BE123C',
    dot: '#E11D48',
    softBg: 'rgba(225, 29, 72, 0.08)',
  },
  {
    bg: '#D97706',
    text: '#FFFFFF',
    border: '#B45309',
    dot: '#D97706',
    softBg: 'rgba(217, 119, 6, 0.09)',
  },
  {
    bg: '#059669',
    text: '#FFFFFF',
    border: '#047857',
    dot: '#059669',
    softBg: 'rgba(5, 150, 105, 0.08)',
  },
  {
    bg: '#7C3AED',
    text: '#FFFFFF',
    border: '#6D28D9',
    dot: '#7C3AED',
    softBg: 'rgba(124, 58, 237, 0.08)',
  },
  {
    bg: '#0D9488',
    text: '#FFFFFF',
    border: '#0F766E',
    dot: '#0D9488',
    softBg: 'rgba(13, 148, 136, 0.08)',
  },
];

const PREFERRED_COLORS: Record<string, number> = {
  left: 0,
  low: 0,
  l: 0,
  start: 0,
  i: 0,
  slow: 0,
  lo: 0,
  right: 1,
  high: 1,
  r: 1,
  end: 1,
  j: 1,
  fast: 1,
  hi: 1,
  mid: 2,
  k: 2,
  idx: 3,
  pos: 4,
  ptr: 5,
};

export const POINTER_NAME_SET = new Set([
  'i',
  'j',
  'k',
  'l',
  'r',
  'left',
  'right',
  'low',
  'high',
  'mid',
  'start',
  'end',
  'slow',
  'fast',
  'lo',
  'hi',
  'idx',
  'pos',
  'ptr',
  'p',
  'q',
]);

export const NON_POINTER_NAME_SET = new Set([
  'ans',
  'res',
  'result',
  'sum',
  'target',
  'maxlen',
  'minlen',
  'best',
  'total',
  'diff',
  'n',
  'm',
  'len',
  'size',
  'winlen',
  'curlen',
  'prevcmp',
  'curcmp',
  'count',
  'cnt',
  'val',
  'cur',
  'temp',
  'tmp',
  'ret',
]);

export type PinOverrideMap = Record<string, 'pinned' | 'unpinned'>;

export interface BoundPointer {
  name: string;
  value: number;
  inBounds: boolean;
  style: PointerStyle;
  isAuto: boolean;
  isManualPinned: boolean;
}

export interface WindowRange {
  leftName: string;
  rightName: string;
  start: number;
  end: number;
}

export function getPointerStyle(name: string, fallbackIndex = 0): PointerStyle {
  const lower = name.toLowerCase();
  if (lower in PREFERRED_COLORS) {
    return POINTER_PALETTE[PREFERRED_COLORS[lower] % POINTER_PALETTE.length];
  }
  let hash = fallbackIndex;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return POINTER_PALETTE[hash % POINTER_PALETTE.length];
}

export function isIntegerVar(v: TrackedVar): v is TrackedVar & { value: number } {
  return (v.type === 'int' || v.type === 'long long') && typeof v.value === 'number' && Number.isInteger(v.value);
}

export function classifyPointers(
  vars: TrackedVar[],
  primaryArrayLength: number,
  has2DGridOnly: boolean,
  overrides: PinOverrideMap
): {
  pointers: BoundPointer[];
  isAutoCandidate: Record<string, boolean>;
  isEffectivePointer: Record<string, boolean>;
} {
  const pointers: BoundPointer[] = [];
  const isAutoCandidate: Record<string, boolean> = {};
  const isEffectivePointer: Record<string, boolean> = {};

  let idxCounter = 0;
  for (const v of vars) {
    if (!isIntegerVar(v)) continue;

    const lower = v.name.toLowerCase();
    const inBounds = primaryArrayLength > 0 && v.value >= 0 && v.value < primaryArrayLength;
    const isKnownPointerName = POINTER_NAME_SET.has(lower);
    const isKnownScalarName = NON_POINTER_NAME_SET.has(lower);

    let autoAttach = false;
    if (primaryArrayLength > 0 && !has2DGridOnly) {
      if (isKnownPointerName) {
        autoAttach = true;
      } else if (!isKnownScalarName && inBounds) {
        autoAttach = true;
      }
    }

    isAutoCandidate[v.name] = autoAttach;

    const override = overrides[v.name];
    const effective =
      override === 'pinned' ? true : override === 'unpinned' ? false : autoAttach;

    isEffectivePointer[v.name] = effective;

    if (effective) {
      pointers.push({
        name: v.name,
        value: v.value,
        inBounds,
        style: getPointerStyle(v.name, idxCounter++),
        isAuto: autoAttach,
        isManualPinned: override === 'pinned',
      });
    }
  }

  return { pointers, isAutoCandidate, isEffectivePointer };
}

const WINDOW_PAIRS: Array<[string, string]> = [
  ['left', 'right'],
  ['low', 'high'],
  ['l', 'r'],
  ['lo', 'hi'],
  ['start', 'end'],
];

export function detectActiveWindow(pointers: BoundPointer[], arrayLength: number): WindowRange | null {
  if (arrayLength <= 0) return null;
  const byName = new Map<string, BoundPointer>();
  for (const p of pointers) {
    byName.set(p.name.toLowerCase(), p);
  }

  for (const [lKey, rKey] of WINDOW_PAIRS) {
    const lp = byName.get(lKey);
    const rp = byName.get(rKey);
    if (lp && rp) {
      const start = Math.max(0, Math.min(lp.value, arrayLength - 1));
      const end = Math.max(-1, Math.min(rp.value, arrayLength - 1));
      if (lp.value <= rp.value && start <= end) {
        return {
          leftName: lp.name,
          rightName: rp.name,
          start,
          end,
        };
      }
    }
  }
  return null;
}

export function detectGridCursors(vars: TrackedVar[]): { rowIdx: number | null; colIdx: number | null } {
  let rowIdx: number | null = null;
  let colIdx: number | null = null;

  for (const v of vars) {
    if (!isIntegerVar(v)) continue;
    const lower = v.name.toLowerCase();
    if (rowIdx === null && (lower === 'i' || lower === 'r' || lower === 'row')) {
      rowIdx = v.value;
    } else if (colIdx === null && (lower === 'j' || lower === 'c' || lower === 'col')) {
      colIdx = v.value;
    }
  }

  return { rowIdx, colIdx };
}
