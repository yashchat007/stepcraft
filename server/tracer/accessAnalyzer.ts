import type { GridCoord, StepAccess, TraceStep, TrackedVar } from '../../shared/types.js';

export interface RawTraceStep {
  step: number;
  line: number;
  fn: string;
  vars: TrackedVar[];
}

function isScalarType(type: string): boolean {
  return type === 'int' || type === 'long long' || type === 'bool' || type === 'string' || type === 'char' || type === 'double';
}

function is1DArrayType(type: string): boolean {
  return type === 'vector<int>' || type === 'vector<long long>' || type === 'vector<bool>' || type === 'vector<string>';
}

function is2DGridType(type: string): boolean {
  return type === 'vector<vector<int>>' || type === 'vector<vector<long long>>';
}

function evalSimpleIntExpr(expr: string, env: Record<string, number>): number | null {
  const s = expr.trim();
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
      if (op === '*') left = left * right;
      else if (op === '/') {
        if (right === 0) return null;
        left = Math.trunc(left / right);
      } else {
        if (right === 0) return null;
        left = left % right;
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
      const val = parseFactor();
      return val === null ? null : sign * val;
    }
    if (s[pos] === '(') {
      pos++;
      const val = parseExpr();
      skipWs();
      if (pos >= s.length || s[pos] !== ')') return null;
      pos++;
      return val;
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
      if (Object.prototype.hasOwnProperty.call(env, name)) {
        return env[name];
      }
      return null;
    }
    return null;
  };

  const result = parseExpr();
  skipWs();
  if (pos !== s.length || result === null || !Number.isFinite(result)) return null;
  return result;
}

function extractBracketed(line: string, openIdx: number): { content: string; closeIdx: number } | null {
  if (line[openIdx] !== '[') return null;
  let depth = 0;
  for (let i = openIdx; i < line.length; i++) {
    if (line[i] === '[') depth++;
    else if (line[i] === ']') {
      depth--;
      if (depth === 0) {
        return { content: line.slice(openIdx + 1, i), closeIdx: i };
      }
    }
  }
  return null;
}

function parseLineSubscripts(
  lineText: string,
  known1D: Map<string, number>,
  known2D: Map<string, number[]>,
  env: Record<string, number>
): {
  reads1D: Record<string, number[]>;
  writes1D: Record<string, number[]>;
  reads2D: Record<string, GridCoord[]>;
  writes2D: Record<string, GridCoord[]>;
} {
  const reads1D: Record<string, number[]> = {};
  const writes1D: Record<string, number[]> = {};
  const reads2D: Record<string, GridCoord[]> = {};
  const writes2D: Record<string, GridCoord[]> = {};

  // Strip trailing single-line comment
  const commentIdx = lineText.indexOf('//');
  const cleanLine = commentIdx >= 0 ? lineText.slice(0, commentIdx) : lineText;

  const pushUnique1D = (map: Record<string, number[]>, name: string, idx: number) => {
    if (!map[name]) map[name] = [];
    if (!map[name].includes(idx)) map[name].push(idx);
  };

  const pushUnique2D = (map: Record<string, GridCoord[]>, name: string, r: number, c: number) => {
    if (!map[name]) map[name] = [];
    if (!map[name].some((pt) => pt.r === r && pt.c === c)) {
      map[name].push({ r, c });
    }
  };

  let i = 0;
  while (i < cleanLine.length) {
    if (/[A-Za-z_]/.test(cleanLine[i])) {
      const start = i;
      while (i < cleanLine.length && /[A-Za-z0-9_]/.test(cleanLine[i])) i++;
      const ident = cleanLine.slice(start, i);

      let j = i;
      while (j < cleanLine.length && /\s/.test(cleanLine[j])) j++;

      if (cleanLine[j] === '[') {
        const first = extractBracketed(cleanLine, j);
        if (first) {
          let afterFirst = first.closeIdx + 1;
          while (afterFirst < cleanLine.length && /\s/.test(cleanLine[afterFirst])) afterFirst++;

          if (known2D.has(ident) && cleanLine[afterFirst] === '[') {
            const second = extractBracketed(cleanLine, afterFirst);
            if (second) {
              const r = evalSimpleIntExpr(first.content, env);
              const c = evalSimpleIntExpr(second.content, env);
              const rowLens = known2D.get(ident)!;
              if (r !== null && c !== null && r >= 0 && r < rowLens.length && c >= 0 && c < rowLens[r]) {
                let afterSecond = second.closeIdx + 1;
                while (afterSecond < cleanLine.length && /\s/.test(cleanLine[afterSecond])) afterSecond++;
                const isAssign =
                  (cleanLine[afterSecond] === '=' && cleanLine[afterSecond + 1] !== '=') ||
                  ['+=', '-=', '*=', '/=', '%=', '++', '--'].some((op) => cleanLine.startsWith(op, afterSecond));
                if (isAssign) {
                  pushUnique2D(writes2D, ident, r, c);
                } else {
                  pushUnique2D(reads2D, ident, r, c);
                }
              }
              i = j + 1;
              continue;
            }
          } else if (known1D.has(ident)) {
            const idx = evalSimpleIntExpr(first.content, env);
            const len = known1D.get(ident)!;
            if (idx !== null && idx >= 0 && idx < len) {
              const isAssign =
                (cleanLine[afterFirst] === '=' && cleanLine[afterFirst + 1] !== '=') ||
                ['+=', '-=', '*=', '/=', '%=', '++', '--'].some((op) => cleanLine.startsWith(op, afterFirst));
              if (isAssign) {
                pushUnique1D(writes1D, ident, idx);
              } else {
                pushUnique1D(reads1D, ident, idx);
              }
            }
            i = j + 1;
            continue;
          }
        }
      }
      continue;
    }
    i++;
  }

  return { reads1D, writes1D, reads2D, writes2D };
}

export function analyzeTraceSteps(rawSteps: RawTraceStep[], userCode: string): TraceStep[] {
  const userLines = userCode.split(/\r?\n/);
  const result: TraceStep[] = [];

  for (let sIdx = 0; sIdx < rawSteps.length; sIdx++) {
    const cur = rawSteps[sIdx];
    const prev = sIdx > 0 ? rawSteps[sIdx - 1] : null;

    const prevVarMap = new Map<string, TrackedVar>();
    if (prev) {
      for (const pv of prev.vars) {
        prevVarMap.set(pv.name, pv);
      }
    }

    const changedVars: string[] = [];
    const prevScalars: Record<string, string | number | boolean> = {};
    const scalarEnv: Record<string, number> = {};
    const known1D = new Map<string, number>();
    const known2D = new Map<string, number[]>();

    const access: StepAccess = {
      reads1D: {},
      writes1D: {},
      reads2D: {},
      writes2D: {},
    };

    for (const v of cur.vars) {
      if ((v.type === 'int' || v.type === 'long long') && typeof v.value === 'number') {
        scalarEnv[v.name] = v.value;
      } else if (v.type === 'string' && typeof v.value === 'string') {
        known1D.set(v.name, v.value.length);
      } else if (is1DArrayType(v.type) && Array.isArray(v.value)) {
        known1D.set(v.name, v.value.length);
      } else if (is2DGridType(v.type) && Array.isArray(v.value)) {
        const grid = v.value as unknown[][];
        known2D.set(
          v.name,
          grid.map((row) => (Array.isArray(row) ? row.length : 0))
        );
      }

      const pv = prevVarMap.get(v.name);
      if (!pv) {
        if (prev !== null) {
          changedVars.push(v.name);
        }
        continue;
      }

      if (isScalarType(v.type)) {
        if (pv.value !== v.value) {
          changedVars.push(v.name);
          if (typeof pv.value === 'string' || typeof pv.value === 'number' || typeof pv.value === 'boolean') {
            prevScalars[v.name] = pv.value;
          }
        }
      } else if (is1DArrayType(v.type) && Array.isArray(v.value) && Array.isArray(pv.value)) {
        const arr = v.value as unknown[];
        const parr = pv.value as unknown[];
        const diffIndices: number[] = [];
        for (let k = 0; k < arr.length; k++) {
          if (k >= parr.length || arr[k] !== parr[k]) {
            diffIndices.push(k);
          }
        }
        if (diffIndices.length > 0 || arr.length !== parr.length) {
          changedVars.push(v.name);
        }
        if (diffIndices.length > 0) {
          access.writes1D[v.name] = diffIndices;
        }
      } else if (is2DGridType(v.type) && Array.isArray(v.value) && Array.isArray(pv.value)) {
        const g = v.value as unknown[][];
        const pg = pv.value as unknown[][];
        const diffCells: GridCoord[] = [];
        for (let r = 0; r < g.length; r++) {
          const row = g[r];
          const prow = pg[r];
          if (!Array.isArray(row)) continue;
          for (let c = 0; c < row.length; c++) {
            if (!Array.isArray(prow) || c >= prow.length || row[c] !== prow[c]) {
              diffCells.push({ r, c });
            }
          }
        }
        if (diffCells.length > 0 || g.length !== pg.length) {
          changedVars.push(v.name);
        }
        if (diffCells.length > 0) {
          access.writes2D[v.name] = diffCells;
        }
      } else {
        if (JSON.stringify(pv.value) !== JSON.stringify(v.value)) {
          changedVars.push(v.name);
        }
      }
    }

    // Parse active source line for reads & explicit assignment writes
    const lineText = cur.line >= 1 && cur.line <= userLines.length ? userLines[cur.line - 1] : '';
    if (lineText) {
      const parsed = parseLineSubscripts(lineText, known1D, known2D, scalarEnv);
      access.reads1D = parsed.reads1D;
      access.reads2D = parsed.reads2D;

      for (const [name, idxs] of Object.entries(parsed.writes1D)) {
        if (!access.writes1D[name]) access.writes1D[name] = [];
        for (const idx of idxs) {
          if (!access.writes1D[name].includes(idx)) access.writes1D[name].push(idx);
        }
      }
      for (const [name, coords] of Object.entries(parsed.writes2D)) {
        if (!access.writes2D[name]) access.writes2D[name] = [];
        for (const pt of coords) {
          if (!access.writes2D[name].some((x) => x.r === pt.r && x.c === pt.c)) {
            access.writes2D[name].push(pt);
          }
        }
      }
    }

    result.push({
      step: cur.step,
      line: cur.line,
      fn: cur.fn,
      vars: cur.vars,
      changedVars,
      prevScalars,
      access,
    });
  }

  return result;
}
