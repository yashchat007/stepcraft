export interface SignatureParam {
  name: string;
  type: string;
  normalizedType: string;
}

export interface SolutionSignature {
  methodName: string;
  params: SignatureParam[];
}

function normalizeType(raw: string): string {
  return raw
    .replace(/\bconst\b/g, '')
    .replace(/&/g, '')
    .replace(/\bstd::/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*\*\s*/g, '*')
    .replace(/\s*<\s*/g, '<')
    .replace(/\s*>\s*/g, '>')
    .trim();
}

/**
 * Lightweight client/server parser to extract the primary public method's
 * parameter list from a LeetCode-style `class Solution { ... };`.
 */
export function extractSolutionSignature(code: string): SolutionSignature | null {
  // Strip comments
  const cleaned = code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');

  if (/\bint\s+main\s*\(/.test(cleaned)) {
    return null;
  }

  const classMatch = cleaned.match(/\b(?:class|struct)\s+Solution\s*\{/);
  if (!classMatch || classMatch.index === undefined) return null;

  const bodyStart = classMatch.index + classMatch[0].length;
  const body = cleaned.slice(bodyStart);

  // Find public method declarations of form: RetType methodName(params) {
  const methodRegex =
    /([A-Za-z_][\w:<>\s*&]*?)\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*(?:const\s*)?\{/g;

  const candidates: SolutionSignature[] = [];
  let m: RegExpExecArray | null;
  while ((m = methodRegex.exec(body)) !== null) {
    const ret = m[1].trim();
    const methodName = m[2].trim();
    if (
      methodName === 'Solution' ||
      methodName === 'if' ||
      methodName === 'for' ||
      methodName === 'while' ||
      methodName === 'switch' ||
      ret === 'return'
    ) {
      continue;
    }
    const rawParams = m[3].trim();
    const params: SignatureParam[] = [];
    if (rawParams && rawParams !== 'void') {
      // Split by top-level commas
      const parts: string[] = [];
      let cur = '';
      let angle = 0;
      for (const ch of rawParams) {
        if (ch === '<') angle++;
        else if (ch === '>' && angle > 0) angle--;
        if (ch === ',' && angle === 0) {
          parts.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      if (cur.trim()) parts.push(cur.trim());

      for (const part of parts) {
        const noDefault = part.split('=')[0].trim();
        const nameMatch = noDefault.match(/([A-Za-z_]\w*)\s*$/);
        if (!nameMatch) continue;
        const name = nameMatch[1];
        const rawType = noDefault.slice(0, nameMatch.index).trim();
        if (!rawType) continue;
        params.push({
          name,
          type: rawType,
          normalizedType: normalizeType(rawType),
        });
      }
    }
    candidates.push({ methodName, params });
  }

  if (candidates.length === 0) return null;
  return candidates[candidates.length - 1];
}

export function generateDefaultInput(params: SignatureParam[]): string {
  const lines: string[] = [];
  let listIdx = 0;
  for (const p of params) {
    const t = p.normalizedType;
    const lower = p.name.toLowerCase();

    if (t === 'string') {
      if (lower === 't' || lower === 'p' || lower === 'pattern') {
        lines.push(`${p.name} = "abc"`);
      } else {
        lines.push(`${p.name} = "abcabcbb"`);
      }
    } else if (t === 'int' || t === 'long long' || t === 'long') {
      if (lower === 'x' || lower === 'num' || lower === 'val') {
        lines.push(`${p.name} = 121`);
      } else if (lower === 'target') {
        lines.push(`${p.name} = 9`);
      } else if (lower === 'k') {
        lines.push(`${p.name} = 3`);
      } else if (lower === 'n' || lower === 'm') {
        lines.push(`${p.name} = 5`);
      } else {
        lines.push(`${p.name} = 7`);
      }
    } else if (t === 'bool') {
      lines.push(`${p.name} = true`);
    } else if (t === 'double' || t === 'float') {
      lines.push(`${p.name} = 2.5`);
    } else if (t === 'vector<int>' || t === 'vector<long long>') {
      lines.push(`${p.name} = [2, 7, 11, 15]`);
    } else if (t === 'vector<string>') {
      lines.push(`${p.name} = ["eat", "tea", "tan", "ate"]`);
    } else if (t === 'vector<vector<int>>' || t === 'vector<vector<long long>>') {
      lines.push(`${p.name} = [[1, 3, 1], [1, 5, 1], [4, 2, 1]]`);
    } else if (t === 'ListNode*') {
      const sample = listIdx === 0 ? '[2, 4, 3]' : '[5, 6, 4]';
      listIdx++;
      lines.push(`${p.name} = ${sample}`);
    } else if (t === 'TreeNode*') {
      lines.push(`${p.name} = [3, 9, 20, null, null, 15, 7]`);
    } else {
      lines.push(`${p.name} = 0`);
    }
  }
  return lines.join('\n');
}

function valueLooksCompatible(val: string, normalizedType: string): boolean {
  const v = val.trim();
  if (!v) return false;
  if (normalizedType === 'int' || normalizedType === 'long long' || normalizedType === 'long') {
    return /^[+-]?\d+$/.test(v);
  }
  if (normalizedType === 'double' || normalizedType === 'float') {
    return /^[+-]?\d+(\.\d+)?$/.test(v);
  }
  if (normalizedType === 'bool') {
    return /^(true|false|0|1)$/i.test(v);
  }
  if (normalizedType === 'string') {
    // Reject array/grid literals like [2, 5, 7]
    return !v.startsWith('[');
  }
  if (normalizedType === 'vector<vector<int>>' || normalizedType === 'vector<vector<long long>>') {
    return v.startsWith('[[');
  }
  if (
    normalizedType === 'vector<int>' ||
    normalizedType === 'vector<long long>' ||
    normalizedType === 'vector<string>' ||
    normalizedType === 'ListNode*' ||
    normalizedType === 'TreeNode*'
  ) {
    return v.startsWith('[') && !v.startsWith('[[');
  }
  return true;
}

export function doesInputMatchSignature(input: string, params: SignatureParam[]): boolean {
  if (params.length === 0) return true;
  const lines = input
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return false;

  const named = new Map<string, string>();
  const positional: string[] = [];

  for (const line of lines) {
    const eq = line.indexOf('=');
    if (eq > 0) {
      const key = line.slice(0, eq).trim();
      const val = line.slice(eq + 1).trim();
      if (/^[A-Za-z_]\w*$/.test(key)) {
        named.set(key, val);
        positional.push(val);
        continue;
      }
    }
    positional.push(line);
  }

  for (let i = 0; i < params.length; i++) {
    const p = params[i];
    // If input uses named keys, require either the param name to exist or positional match
    const val = named.has(p.name) ? named.get(p.name)! : named.size === 0 ? positional[i] : undefined;
    if (val === undefined) return false;
    if (!valueLooksCompatible(val, p.normalizedType)) return false;
  }

  return true;
}
