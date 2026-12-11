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

function buildNumberEnv(vars: TrackedVar[]): Record<string, number> {
  const env: Record<string, number> = {};
  for (const v of vars) {
    if ((v.type === 'int' || v.type === 'long long' || v.type === 'double') && typeof v.value === 'number') {
      env[v.name] = v.value;
    } else if (v.type === 'bool' && typeof v.value === 'boolean') {
      env[v.name] = v.value ? 1 : 0;
    }
  }
  return env;
}

/**
 * Evaluates simple C++ arithmetic/comparison/logical expressions against live values.
 * Returns number | boolean | null.
 */
function evalSimpleExpr(expr: string, env: Record<string, number>, varMap: Map<string, TrackedVar>): number | boolean | null {
  // First resolve 1D array/string subscripts like arr[right - 1] -> numeric/char value
  const resolved = expr.replace(
    /\b([A-Za-z_]\w*)\s*\[([^\[\]]+)\]/g,
    (full, name: string, idxExpr: string) => {
      const v = varMap.get(name);
      if (!v) return full;
      const idx = evalArith(idxExpr, env);
      if (idx === null) return full;
      if (v.type === 'string' && typeof v.value === 'string' && idx >= 0 && idx < v.value.length) {
        return String(v.value.charCodeAt(idx));
      }
      if (Array.isArray(v.value) && idx >= 0 && idx < v.value.length && typeof v.value[idx] === 'number') {
        return String(v.value[idx]);
      }
      return full;
    }
  );

  // Split by ||
  const orParts = splitTopLevelOp(resolved, '||');
  if (orParts.length > 1) {
    let anyTrue = false;
    for (const p of orParts) {
      const r = evalSimpleExpr(p, env, varMap);
      if (r === null) return null;
      if (Boolean(r)) anyTrue = true;
    }
    return anyTrue;
  }

  // Split by &&
  const andParts = splitTopLevelOp(resolved, '&&');
  if (andParts.length > 1) {
    let allTrue = true;
    for (const p of andParts) {
      const r = evalSimpleExpr(p, env, varMap);
      if (r === null) return null;
      if (!Boolean(r)) allTrue = false;
    }
    return allTrue;
  }

  // Comparison operators
  for (const op of ['==', '!=', '<=', '>=', '<', '>'] as const) {
    const parts = splitTopLevelOp(resolved, op);
    if (parts.length === 2) {
      const l = evalArith(parts[0], env);
      const r = evalArith(parts[1], env);
      if (l === null || r === null) return null;
      if (op === '==') return l === r;
      if (op === '!=') return l !== r;
      if (op === '<=') return l <= r;
      if (op === '>=') return l >= r;
      if (op === '<') return l < r;
      if (op === '>') return l > r;
    }
  }

  return evalArith(resolved, env);
}

function splitTopLevelOp(s: string, op: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    else if (depth === 0 && s.startsWith(op, i)) {
      // Avoid matching `=` inside `==`/`!=`/`<=`/`>=` or `<` inside `<=`
      if (op === '<' && (s[i + 1] === '=' || s[i + 1] === '<')) continue;
      if (op === '>' && (s[i + 1] === '=' || s[i + 1] === '>')) continue;
      parts.push(s.slice(start, i).trim());
      i += op.length - 1;
      start = i + 1;
    }
  }
  parts.push(s.slice(start).trim());
  return parts;
}

function evalArith(expr: string, env: Record<string, number>): number | null {
  const s = expr.trim().replace(/^\(int\)\s*/, '');
  if (!s) return null;
  let pos = 0;
  const skipWs = () => {
    while (pos < s.length && /\s/.test(s[pos])) pos++;
  };
  const parseExpr = (): number | null => {
    let left = parseTerm();
    if (left === null) return null;
    while (true) {
      skipWs();
      if (pos >= s.length) break;
      const op = s[pos];
      if (op !== '+' && op !== '-') break;
      pos++;
      const right = parseTerm();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };
  const parseTerm = (): number | null => {
    let left = parseFactor();
    if (left === null) return null;
    while (true) {
      skipWs();
      if (pos >= s.length) break;
      const op = s[pos];
      if (op !== '*' && op !== '/' && op !== '%') break;
      pos++;
      const right = parseFactor();
      if (right === null) return null;
      if (op === '*') left *= right;
      else if (op === '/') {
        if (right === 0) return null;
        left = Math.trunc(left / right);
      } else {
        if (right === 0) return null;
        left %= right;
      }
    }
    return left;
  };
  const parseFactor = (): number | null => {
    skipWs();
    if (pos >= s.length) return null;
    if (s[pos] === '+' || s[pos] === '-') {
      const sign = s[pos] === '-' ? -1 : 1;
      pos++;
      const v = parseFactor();
      return v === null ? null : sign * v;
    }
    if (s[pos] === '(') {
      pos++;
      const v = parseExpr();
      skipWs();
      if (pos >= s.length || s[pos] !== ')') return null;
      pos++;
      return v;
    }
    if (/[0-9]/.test(s[pos])) {
      const start = pos;
      while (pos < s.length && /[0-9]/.test(s[pos])) pos++;
      return Number.parseInt(s.slice(start, pos), 10);
    }
    if (/[A-Za-z_]/.test(s[pos])) {
      const start = pos;
      while (pos < s.length && /[A-Za-z0-9_]/.test(s[pos])) pos++;
      const name = s.slice(start, pos);
      if (name === 'true') return 1;
      if (name === 'false') return 0;
      if (Object.prototype.hasOwnProperty.call(env, name)) return env[name];
      return null;
    }
    return null;
  };
  const val = parseExpr();
  skipWs();
  return pos === s.length && val !== null && Number.isFinite(val) ? val : null;
}

/**
 * Replaces variables and array/string subscripts in an expression with live runtime values
 * for readable display (e.g. `arr[right - 1] < arr[right]` -> `7 < 8`).
 */
function substituteForDisplay(
  expr: string,
  env: Record<string, number>,
  varMap: Map<string, TrackedVar>
): string {
  // 1. Replace 1D subscripts `name[idxExpr]` with actual element value
  let out = expr.replace(
    /\b([A-Za-z_]\w*)\s*\[([^\[\]]+)\]/g,
    (full, name: string, idxExpr: string) => {
      const v = varMap.get(name);
      if (!v) return full;
      const idx = evalArith(idxExpr, env);
      if (idx === null) return full;
      if (v.type === 'string' && typeof v.value === 'string' && idx >= 0 && idx < v.value.length) {
        return `'${v.value[idx]}'`;
      }
      if (Array.isArray(v.value) && idx >= 0 && idx < v.value.length) {
        return String(v.value[idx]);
      }
      return full;
    }
  );

  // 2. Replace scalar identifiers with their live values
  out = out.replace(/\b([A-Za-z_]\w*)\b/g, (ident) => {
    const v = varMap.get(ident);
    if (!v) return ident;
    if (v.type === 'int' || v.type === 'long long' || v.type === 'double' || v.type === 'bool') {
      const valStr = String(v.value);
      return valStr.startsWith('-') ? `(${valStr})` : valStr;
    }
    return ident;
  });

  return out;
}

function extractParenContent(line: string, keyword: string): string | null {
  const re = new RegExp(`\\b${keyword}\\s*\\(`);
  const m = re.exec(line);
  if (!m) return null;
  const openIdx = m.index + m[0].length - 1;
  let depth = 0;
  for (let i = openIdx; i < line.length; i++) {
    if (line[i] === '(') depth++;
    else if (line[i] === ')') {
      depth--;
      if (depth === 0) return line.slice(openIdx + 1, i).trim();
    }
  }
  return null;
}

/**
 * Produces a value-aware, plain-English dry-run narration for the current step.
 */
export function narrateStep(step: TraceStep | null, codeLine: string): string {
  if (!step) return '';
  const trimmed = codeLine.trim().replace(/\/\/.*$/, '').trim();
  const varMap = new Map<string, TrackedVar>();
  for (const v of step.vars) varMap.set(v.name, v);
  const env = buildNumberEnv(step.vars);

  // 1. Entry step
  if (step.step === 1 && step.changedVars.length === 0) {
    return `Entered ${step.fn}() with initial arguments`;
  }

  // 2. Branch (`if` / `else if` / `} else if`) with live substituted condition & boolean outcome
  if (/^(?:\}\s*)?(?:else\s+)?if\s*\(/.test(trimmed)) {
    const cond = extractParenContent(trimmed, 'if');
    if (cond) {
      const sub = substituteForDisplay(cond, env, varMap);
      const outcome = evalSimpleExpr(cond, env, varMap);
      const suffix = typeof outcome === 'boolean' ? ` (${outcome ? 'true' : 'false'})` : '';
      return `Checking ${cond} → ${sub}${suffix}`;
    }
  }

  // 3. `while` loop condition with live values
  if (/^while\s*\(/.test(trimmed)) {
    const cond = extractParenContent(trimmed, 'while');
    if (cond) {
      const sub = substituteForDisplay(cond, env, varMap);
      const outcome = evalSimpleExpr(cond, env, varMap);
      const suffix = typeof outcome === 'boolean' ? ` (${outcome ? 'true' : 'false'})` : '';
      return `While ${cond} → ${sub}${suffix}`;
    }
  }

  // 4. `for` loop header condition with live values
  if (/^for\s*\(/.test(trimmed)) {
    const header = extractParenContent(trimmed, 'for');
    if (header) {
      const parts = header.split(';').map((p) => p.trim());
      if (parts.length === 3 && parts[1]) {
        const cond = parts[1];
        const sub = substituteForDisplay(cond, env, varMap);
        const outcome = evalSimpleExpr(cond, env, varMap);
        const suffix = typeof outcome === 'boolean' ? ` (${outcome ? 'true' : 'false'})` : '';
        return `Loop ${cond} → ${sub}${suffix}`;
      }
    }
  }

  // 5. `return` statement with resolved value
  if (/^return\b/.test(trimmed)) {
    const expr = trimmed.replace(/^return\s*/, '').replace(/;$/, '').trim();
    if (expr) {
      const sub = substituteForDisplay(expr, env, varMap);
      return sub !== expr ? `Returning ${expr} → ${sub}` : `Returning ${expr}`;
    }
    return `Returning from ${step.fn}()`;
  }

  const parts: string[] = [];

  // 6. Element reads with actual values (e.g. `arr[4] (7), arr[5] (8)`)
  const readSnippets: string[] = [];
  for (const [name, idxs] of Object.entries(step.access.reads1D)) {
    const v = varMap.get(name);
    if (!v) continue;
    for (const idx of idxs.slice(0, 2)) {
      if (v.type === 'string' && typeof v.value === 'string' && idx >= 0 && idx < v.value.length) {
        readSnippets.push(`${name}[${idx}] ('${v.value[idx]}')`);
      } else if (Array.isArray(v.value) && idx >= 0 && idx < v.value.length) {
        readSnippets.push(`${name}[${idx}] (${String(v.value[idx])})`);
      }
    }
  }
  for (const [name, coords] of Object.entries(step.access.reads2D)) {
    const v = varMap.get(name);
    if (!v || !Array.isArray(v.value)) continue;
    const grid = v.value as unknown[][];
    for (const pt of coords.slice(0, 2)) {
      const val = grid[pt.r]?.[pt.c];
      if (val !== undefined) {
        readSnippets.push(`${name}[${pt.r}][${pt.c}] (${String(val)})`);
      }
    }
  }

  // 7. 1D / 2D writes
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

  // 8. Scalar updates with deltas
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

  if (readSnippets.length > 0) {
    parts.push(`Read ${readSnippets.join(', ')}`);
  }
  if (writeSnippets.length > 0) {
    parts.push(`Set ${writeSnippets.join(', ')}`);
  }
  if (scalarChanges.length > 0) {
    parts.push(scalarChanges.slice(0, 3).join(', '));
  }

  if (parts.length > 0) {
    return parts.join(' · ');
  }

  return trimmed || `Executed line ${step.line}`;
}
