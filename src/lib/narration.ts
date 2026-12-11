import type { TraceStep, TrackedVar } from '../../shared/types.js';

function formatVal(v: TrackedVar): string {
  if (v.type === 'string') return `"${String(v.value)}"`;
  if (v.type === 'char') return `'${String(v.value)}'`;
  if (v.type === 'bool') return v.value ? 'true' : 'false';
  if (v.type === 'ListNode*' && Array.isArray(v.value)) {
    const arr = v.value as number[];
    return arr.length > 0 ? arr.join(' → ') : 'null';
  }
  return String(v.value);
}

/**
 * Produces a concise, plain-English dry-run narration for the current step.
 */
export function narrateStep(step: TraceStep | null, codeLine: string): string {
  if (!step) return '';
  const trimmed = codeLine.trim();
  const varMap = new Map<string, TrackedVar>();
  for (const v of step.vars) varMap.set(v.name, v);

  const parts: string[] = [];

  // 1. Describe reads on 1D arrays / strings
  const readSnippets: string[] = [];
  for (const [name, idxs] of Object.entries(step.access.reads1D)) {
    const v = varMap.get(name);
    if (!v) continue;
    for (const idx of idxs.slice(0, 2)) {
      if (v.type === 'string' && typeof v.value === 'string' && idx >= 0 && idx < v.value.length) {
        readSnippets.push(`${name}[${idx}] = '${v.value[idx]}'`);
      } else if (Array.isArray(v.value) && idx >= 0 && idx < v.value.length) {
        readSnippets.push(`${name}[${idx}] = ${String(v.value[idx])}`);
      }
    }
  }

  // 2. Describe reads on 2D grids
  for (const [name, coords] of Object.entries(step.access.reads2D)) {
    const v = varMap.get(name);
    if (!v || !Array.isArray(v.value)) continue;
    const grid = v.value as unknown[][];
    for (const pt of coords.slice(0, 2)) {
      const val = grid[pt.r]?.[pt.c];
      if (val !== undefined) {
        readSnippets.push(`${name}[${pt.r}][${pt.c}] = ${String(val)}`);
      }
    }
  }

  if (readSnippets.length > 0) {
    parts.push(`Checked ${readSnippets.join(', ')}`);
  }

  // 3. Describe 1D / 2D writes
  const writeSnippets: string[] = [];
  for (const [name, idxs] of Object.entries(step.access.writes1D)) {
    const v = varMap.get(name);
    if (!v || !Array.isArray(v.value)) continue;
    for (const idx of idxs.slice(0, 2)) {
      writeSnippets.push(`${name}[${idx}] = ${String(v.value[idx])}`);
    }
  }
  for (const [name, coords] of Object.entries(step.access.writes2D)) {
    const v = varMap.get(name);
    if (!v || !Array.isArray(v.value)) continue;
    const grid = v.value as unknown[][];
    for (const pt of coords.slice(0, 2)) {
      const val = grid[pt.r]?.[pt.c];
      if (val !== undefined) {
        writeSnippets.push(`${name}[${pt.r}][${pt.c}] = ${String(val)}`);
      }
    }
  }
  if (writeSnippets.length > 0) {
    parts.push(`Wrote ${writeSnippets.join(', ')}`);
  }

  // 4. Describe scalar variable updates
  const scalarChanges: string[] = [];
  for (const name of step.changedVars) {
    const v = varMap.get(name);
    if (!v) continue;
    if (
      v.type === 'int' ||
      v.type === 'long long' ||
      v.type === 'bool' ||
      v.type === 'char' ||
      v.type === 'double'
    ) {
      const prev = step.prevScalars[name];
      if (prev !== undefined) {
        scalarChanges.push(`${name}: ${String(prev)} → ${formatVal(v)}`);
      } else {
        scalarChanges.push(`${name} = ${formatVal(v)}`);
      }
    } else if (v.type === 'ListNode*') {
      scalarChanges.push(`${name} → [${formatVal(v)}]`);
    }
  }
  if (scalarChanges.length > 0) {
    parts.push(`Updated ${scalarChanges.slice(0, 3).join(', ')}`);
  }

  // 5. Fallback for control-flow or entry/return lines
  if (parts.length === 0) {
    if (trimmed.startsWith('return')) {
      return `Returning from ${step.fn}()`;
    }
    if (trimmed.startsWith('while') || trimmed.startsWith('for')) {
      return `Evaluating loop condition on line ${step.line}`;
    }
    if (trimmed.startsWith('if') || trimmed.startsWith('else if')) {
      return `Evaluating branch condition on line ${step.line}`;
    }
    if (step.step === 1) {
      return `Entered ${step.fn}() with initial arguments`;
    }
    return `Executed line ${step.line}`;
  }

  return parts.join(' · ');
}
