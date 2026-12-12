export interface ParamInfo {
  type: string;
  baseType: string;
  name: string;
}

export interface SolutionMethodInfo {
  name: string;
  returnType: string;
  params: ParamInfo[];
}

export interface InstrumentResult {
  code: string;
  mode: 'solution' | 'main';
  entryPoint: string;
  lineMap: number[]; // 0-indexed array: generated 1-based line `g` maps to `lineMap[g - 1]` (1-based user line)
  userLineOffset: number;
}

type TokenKind = 'ident' | 'number' | 'string' | 'char' | 'op' | 'punct' | 'preproc';

interface Token {
  kind: TokenKind;
  text: string;
  line: number; // 1-based line in userCode
  wsBefore: string; // whitespace / comments immediately before this token
}

const TYPE_KEYWORDS = new Set([
  'int',
  'long',
  'short',
  'char',
  'bool',
  'float',
  'double',
  'unsigned',
  'signed',
  'void',
  'auto',
  'const',
  'constexpr',
  'static',
  'size_t',
  'int64_t',
  'uint64_t',
  'int32_t',
  'uint32_t',
  'string',
  'vector',
  'map',
  'unordered_map',
  'set',
  'unordered_set',
  'pair',
  'deque',
  'queue',
  'stack',
  'priority_queue',
  'array',
  'list',
  'tuple',
  'std',
  'ListNode',
  'TreeNode',
]);

const NON_DECL_KEYWORDS = new Set([
  'return',
  'if',
  'else',
  'for',
  'while',
  'do',
  'switch',
  'case',
  'default',
  'break',
  'continue',
  'goto',
  'throw',
  'try',
  'catch',
  'using',
  'typedef',
  'namespace',
  'public',
  'private',
  'protected',
  'friend',
  'virtual',
  'inline',
  'template',
  'typename',
  'class',
  'struct',
  'enum',
  'cout',
  'cin',
  'cerr',
  'endl',
  'delete',
  'new',
]);

const THREE_CHAR_OPS = new Set(['<<=', '>>=', '<=>', '...']);
const TWO_CHAR_OPS = new Set([
  '==',
  '!=',
  '<=',
  '>=',
  '&&',
  '||',
  '++',
  '--',
  '+=',
  '-=',
  '*=',
  '/=',
  '%=',
  '&=',
  '|=',
  '^=',
  '<<',
  '>>',
  '::',
  '->',
]);

export function tokenizeCpp(source: string): { tokens: Token[]; trailingWs: string } {
  const tokens: Token[] = [];
  let i = 0;
  let line = 1;
  let wsBuffer = '';
  const n = source.length;

  const isIdentStart = (ch: string) => /[A-Za-z_]/.test(ch);
  const isIdentCont = (ch: string) => /[A-Za-z0-9_]/.test(ch);

  while (i < n) {
    const ch = source[i];

    // Whitespace
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
      if (ch === '\n') line++;
      wsBuffer += ch;
      i++;
      continue;
    }

    // Single-line comment
    if (ch === '/' && i + 1 < n && source[i + 1] === '/') {
      const start = i;
      i += 2;
      while (i < n && source[i] !== '\n') i++;
      wsBuffer += source.slice(start, i);
      continue;
    }

    // Block comment
    if (ch === '/' && i + 1 < n && source[i + 1] === '*') {
      const start = i;
      i += 2;
      while (i < n && !(source[i] === '*' && i + 1 < n && source[i + 1] === '/')) {
        if (source[i] === '\n') line++;
        i++;
      }
      if (i + 1 < n) i += 2;
      wsBuffer += source.slice(start, i);
      continue;
    }

    // Preprocessor directive (at start of line or after only horizontal whitespace on line)
    if (ch === '#') {
      const lastNl = wsBuffer.lastIndexOf('\n');
      const sinceNl = lastNl === -1 ? wsBuffer : wsBuffer.slice(lastNl + 1);
      if (tokens.length === 0 || /^\s*$/.test(sinceNl)) {
        const startLine = line;
        const start = i;
        while (i < n) {
          if (source[i] === '\\' && i + 1 < n && source[i + 1] === '\n') {
            line++;
            i += 2;
            continue;
          }
          if (source[i] === '\\' && i + 2 < n && source[i + 1] === '\r' && source[i + 2] === '\n') {
            line++;
            i += 3;
            continue;
          }
          if (source[i] === '\n') break;
          i++;
        }
        tokens.push({
          kind: 'preproc',
          text: source.slice(start, i),
          line: startLine,
          wsBefore: wsBuffer,
        });
        wsBuffer = '';
        continue;
      }
    }

    // Raw string or normal string literal
    if (ch === '"' || (ch === 'R' && i + 1 < n && source[i + 1] === '"')) {
      const startLine = line;
      const start = i;
      if (ch === 'R' && source[i + 1] === '"') {
        i += 2;
        const delimStart = i;
        while (i < n && source[i] !== '(') i++;
        const delim = source.slice(delimStart, i);
        if (i < n) i++; // skip '('
        const endSeq = ')' + delim + '"';
        while (i < n && !source.startsWith(endSeq, i)) {
          if (source[i] === '\n') line++;
          i++;
        }
        if (i < n) i += endSeq.length;
      } else {
        i++;
        while (i < n) {
          if (source[i] === '\\' && i + 1 < n) {
            if (source[i + 1] === '\n') line++;
            i += 2;
            continue;
          }
          if (source[i] === '\n') line++;
          if (source[i] === '"') {
            i++;
            break;
          }
          i++;
        }
      }
      tokens.push({
        kind: 'string',
        text: source.slice(start, i),
        line: startLine,
        wsBefore: wsBuffer,
      });
      wsBuffer = '';
      continue;
    }

    // Char literal
    if (ch === '\'') {
      const startLine = line;
      const start = i;
      i++;
      while (i < n) {
        if (source[i] === '\\' && i + 1 < n) {
          i += 2;
          continue;
        }
        if (source[i] === '\'') {
          i++;
          break;
        }
        if (source[i] === '\n') {
          line++;
          break;
        }
        i++;
      }
      tokens.push({
        kind: 'char',
        text: source.slice(start, i),
        line: startLine,
        wsBefore: wsBuffer,
      });
      wsBuffer = '';
      continue;
    }

    // Identifier / keyword
    if (isIdentStart(ch)) {
      const start = i;
      i++;
      while (i < n && isIdentCont(source[i])) i++;
      tokens.push({
        kind: 'ident',
        text: source.slice(start, i),
        line,
        wsBefore: wsBuffer,
      });
      wsBuffer = '';
      continue;
    }

    // Number literal
    if (/[0-9]/.test(ch)) {
      const start = i;
      i++;
      while (i < n && /[A-Za-z0-9_.\']/.test(source[i])) {
        if ((source[i] === 'e' || source[i] === 'E') && i + 1 < n && (source[i + 1] === '+' || source[i + 1] === '-')) {
          i += 2;
          continue;
        }
        i++;
      }
      tokens.push({
        kind: 'number',
        text: source.slice(start, i),
        line,
        wsBefore: wsBuffer,
      });
      wsBuffer = '';
      continue;
    }

    // Punctuation
    if ('{}()[];,:?~'.includes(ch)) {
      tokens.push({
        kind: 'punct',
        text: ch,
        line,
        wsBefore: wsBuffer,
      });
      wsBuffer = '';
      i++;
      continue;
    }

    // Multi-char operators
    const three = source.slice(i, i + 3);
    if (THREE_CHAR_OPS.has(three)) {
      tokens.push({ kind: 'op', text: three, line, wsBefore: wsBuffer });
      wsBuffer = '';
      i += 3;
      continue;
    }
    const two = source.slice(i, i + 2);
    if (TWO_CHAR_OPS.has(two)) {
      tokens.push({ kind: 'op', text: two, line, wsBefore: wsBuffer });
      wsBuffer = '';
      i += 2;
      continue;
    }

    tokens.push({ kind: 'op', text: ch, line, wsBefore: wsBuffer });
    wsBuffer = '';
    i++;
  }

  return { tokens, trailingWs: wsBuffer };
}

function joinTokens(tokens: Token[], stripLeadingWs = false): string {
  let out = '';
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (!(i === 0 && stripLeadingWs)) {
      out += t.wsBefore;
    }
    out += t.text;
  }
  return out;
}

function joinTokensCompact(tokens: Token[]): string {
  return joinTokens(tokens, true).trim();
}

function findMatching(tokens: Token[], openIdx: number, openCh: string, closeCh: string): number {
  let depth = 0;
  for (let i = openIdx; i < tokens.length; i++) {
    if (tokens[i].text === openCh) depth++;
    else if (tokens[i].text === closeCh) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function splitTopLevel(tokens: Token[], sep: string): Token[][] {
  const parts: Token[][] = [];
  let cur: Token[] = [];
  let paren = 0;
  let brace = 0;
  let bracket = 0;
  let angle = 0;
  const trackAngles = sep === ',';

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const txt = t.text;
    if (txt === '(') paren++;
    else if (txt === ')') paren = Math.max(0, paren - 1);
    else if (txt === '{') brace++;
    else if (txt === '}') brace = Math.max(0, brace - 1);
    else if (txt === '[') bracket++;
    else if (txt === ']') bracket = Math.max(0, bracket - 1);
    else if (trackAngles && paren === 0 && brace === 0 && bracket === 0) {
      if (txt === '<') {
        const prev = i > 0 ? tokens[i - 1] : null;
        if (prev && prev.kind === 'ident' && (TYPE_KEYWORDS.has(prev.text) || /^[A-Z]/.test(prev.text))) {
          angle++;
        }
      } else if (txt === '>' && angle > 0) angle--;
      else if (txt === '>>' && angle >= 2) angle -= 2;
      else if (txt === '=' && angle > 0) angle = 0;
    }

    if (txt === sep && paren === 0 && brace === 0 && bracket === 0 && angle === 0) {
      parts.push(cur);
      cur = [];
    } else {
      cur.push(t);
    }
  }
  parts.push(cur);
  return parts;
}

function parseParamList(paramTokens: Token[]): ParamInfo[] {
  if (paramTokens.length === 0) return [];
  const clean = paramTokens.filter((t) => t.kind !== 'preproc');
  const rawParams = splitTopLevel(clean, ',');
  const params: ParamInfo[] = [];

  for (const part of rawParams) {
    if (part.length === 0) continue;
    // Strip default value (= ...)
    let eqIdx = -1;
    let p = 0;
    let a = 0;
    for (let i = 0; i < part.length; i++) {
      if (part[i].text === '(') p++;
      else if (part[i].text === ')') p--;
      else if (part[i].text === '<') a++;
      else if (part[i].text === '>' && a > 0) a--;
      else if (part[i].text === '>>' && a >= 2) a -= 2;
      else if (part[i].text === '=' && p === 0 && a === 0) {
        eqIdx = i;
        break;
      }
    }
    const declPart = eqIdx >= 0 ? part.slice(0, eqIdx) : part;
    if (declPart.length === 1 && declPart[0].text === 'void') continue;

    // Last identifier (before any trailing []) is param name
    let nameIdx = -1;
    for (let i = declPart.length - 1; i >= 0; i--) {
      if (declPart[i].kind === 'ident' && !TYPE_KEYWORDS.has(declPart[i].text)) {
        nameIdx = i;
        break;
      }
    }
    if (nameIdx <= 0) continue;
    const name = declPart[nameIdx].text;
    const typeTokens = declPart.slice(0, nameIdx);
    const fullType = joinTokensCompact(typeTokens);
    const baseTokens = typeTokens.filter((t) => t.text !== '&' && t.text !== 'const');
    const baseType = joinTokensCompact(baseTokens);
    params.push({ type: fullType, baseType, name });
  }
  return params;
}

/**
 * Checks if a statement's tokens represent a variable declaration (as opposed to an expression).
 * Returns { varNames, typeStr } if it is a declaration, or null otherwise.
 */
function parseVarDeclaration(stmtTokens: Token[]): { varNames: string[]; typeStr: string } | null {
  if (stmtTokens.length < 2) return null;
  const first = stmtTokens[0];
  if (first.kind !== 'ident') return null;
  if (NON_DECL_KEYWORDS.has(first.text)) return null;

  // Walk past type qualifiers, base type, template args, scope ::, pointers/refs
  let i = 0;
  let sawTypeIndicator = TYPE_KEYWORDS.has(first.text);
  let angleDepth = 0;
  const typeEndTokens: number[] = [];

  // Heuristic: scan until we hit the first declarator name or an assignment/call that proves it's NOT a declaration.
  while (i < stmtTokens.length) {
    const t = stmtTokens[i];
    if (angleDepth > 0) {
      if (t.text === '<') angleDepth++;
      else if (t.text === '>') angleDepth--;
      else if (t.text === '>>') angleDepth = Math.max(0, angleDepth - 2);
      i++;
      continue;
    }

    if (t.text === '<') {
      // Could be template args if previous token was ident, or less-than comparison
      if (i > 0 && stmtTokens[i - 1].kind === 'ident' && !sawTypeIndicator) {
        // e.g. `a < b` is an expression, not a type!
        return null;
      }
      angleDepth++;
      sawTypeIndicator = true;
      i++;
      continue;
    }

    if (t.kind === 'ident') {
      if (TYPE_KEYWORDS.has(t.text)) {
        sawTypeIndicator = true;
        i++;
        continue;
      }
      // Check for qualified type like std::vector or ClassName
      if (i + 1 < stmtTokens.length && stmtTokens[i + 1].text === '::') {
        sawTypeIndicator = true;
        i += 2;
        continue;
      }
      if (i + 1 < stmtTokens.length && stmtTokens[i + 1].text === '<') {
        // Template type like MyVec<int>
        sawTypeIndicator = true;
        i++;
        continue;
      }
      // If we already saw a type keyword (e.g. `int` or `vector<int>`), this ident is the variable name!
      if (sawTypeIndicator) {
        typeEndTokens.push(i);
        break;
      }
      // Two adjacent identifiers like `Node cur` -> custom type + var name
      if (i === 0 && i + 1 < stmtTokens.length && stmtTokens[i + 1].kind === 'ident') {
        sawTypeIndicator = true;
        i++;
        continue;
      }
      return null;
    }

    if (t.text === '*' || t.text === '&' || t.text === '&&') {
      i++;
      continue;
    }

    // Anything else (like `(`, `[`, `=`, `+`, `;`, etc.) before seeing a variable name means it's an expression (e.g., `sort(...)`, `dp[i] = ...`)
    return null;
  }

  if (typeEndTokens.length === 0) return null;
  const declStartIdx = typeEndTokens[0];
  // Structured binding: `auto [a, b] = ...` -> skip registration cleanly
  if (stmtTokens[declStartIdx]?.text === '[') return null;

  const typeStr = joinTokensCompact(stmtTokens.slice(0, declStartIdx));
  const rest = stmtTokens.slice(declStartIdx);
  // Strip trailing `;` if present
  const cleanRest = rest[rest.length - 1]?.text === ';' ? rest.slice(0, -1) : rest;
  const declarators = splitTopLevel(cleanRest, ',');
  const varNames: string[] = [];

  for (const decl of declarators) {
    // Skip leading `*` or `&`
    let k = 0;
    while (k < decl.length && (decl[k].text === '*' || decl[k].text === '&')) k++;
    if (k < decl.length && decl[k].kind === 'ident') {
      const varName = decl[k].text;
      // Ensure next token (if any) is `=`, `(`, `[`, `{`, or end — otherwise not a var decl (e.g., `return x + 1`)
      const next = decl[k + 1]?.text;
      if (!next || next === '=' || next === '(' || next === '[' || next === '{') {
        varNames.push(varName);
      }
    }
  }

  if (varNames.length === 0) return null;
  return { varNames, typeStr };
}

class CodeEmitter {
  private chunks: string[] = [];
  private lineMap: number[] = [1]; // index = 0-based generated line
  private currentUserLine = 1;

  emit(text: string, userLine?: number): void {
    if (!text) return;
    if (userLine !== undefined && userLine > 0) {
      this.currentUserLine = userLine;
    }
    this.chunks.push(text);
    for (let i = 0; i < text.length; i++) {
      if (text[i] === '\n') {
        this.lineMap.push(this.currentUserLine);
      }
    }
  }

  emitTokens(tokens: Token[], stripFirstWs = false): void {
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (!(i === 0 && stripFirstWs)) {
        this.emit(t.wsBefore, t.line);
      }
      this.emit(t.text, t.line);
    }
  }

  getCode(): string {
    return this.chunks.join('');
  }

  getLineMap(): number[] {
    return this.lineMap;
  }
}

function isFunctionDefinitionHeader(tokens: Token[], braceIdx: number): {
  fnName: string;
  retType: string;
  params: ParamInfo[];
  headerStart: number;
} | null {
  // Look backward from `{` at braceIdx.
  // Skip `const`, `override`, `final`, `noexcept`, `-> ...` before `{`
  let pClose = braceIdx - 1;
  while (pClose >= 0 && tokens[pClose].kind === 'ident' && ['const', 'override', 'final', 'noexcept'].includes(tokens[pClose].text)) {
    pClose--;
  }
  if (pClose < 0 || tokens[pClose].text !== ')') return null;

  // Find matching '('
  let depth = 0;
  let pOpen = -1;
  for (let i = pClose; i >= 0; i--) {
    if (tokens[i].text === ')') depth++;
    else if (tokens[i].text === '(') {
      depth--;
      if (depth === 0) {
        pOpen = i;
        break;
      }
    }
  }
  if (pOpen <= 0) return null;

  const fnNameTok = tokens[pOpen - 1];
  if (fnNameTok.kind !== 'ident') return null;
  if (['if', 'for', 'while', 'switch', 'catch'].includes(fnNameTok.text)) return null;

  // Find start of this declaration (after previous `;`, `{`, `}`, `:`, or preproc)
  let headerStart = 0;
  for (let i = pOpen - 2; i >= 0; i--) {
    const txt = tokens[i].text;
    if (txt === ';' || txt === '{' || txt === '}' || tokens[i].kind === 'preproc' || (txt === ':' && i > 0 && tokens[i - 1].kind === 'ident' && ['public', 'private', 'protected'].includes(tokens[i - 1].text))) {
      headerStart = i + 1;
      break;
    }
  }

  const retTokens = tokens.slice(headerStart, pOpen - 1).filter((t) => !['inline', 'static', 'virtual', 'explicit'].includes(t.text));
  const retType = joinTokensCompact(retTokens) || 'void';
  const params = parseParamList(tokens.slice(pOpen + 1, pClose));
  return {
    fnName: fnNameTok.text,
    retType,
    params,
    headerStart,
  };
}

function instrumentBlockStatements(
  tokens: Token[],
  startIdx: number,
  endIdx: number,
  emitter: CodeEmitter,
  retType: string,
  fnName: string,
  allowReturnCapture: boolean
): void {
  let i = startIdx;

  const emitSingleStatement = (idx: number): number => {
    const t = tokens[idx];
    if (t.text === '{') {
      const close = findMatching(tokens, idx, '{', '}');
      if (close === -1) {
        emitter.emitTokens(tokens.slice(idx, endIdx));
        return endIdx;
      }
      emitter.emit(t.wsBefore + '{', t.line);
      emitter.emit(` __SC_Scope __sc_blk_${t.line};`, t.line);
      instrumentBlockStatements(tokens, idx + 1, close, emitter, retType, fnName, allowReturnCapture);
      emitter.emit(tokens[close].wsBefore + '}', tokens[close].line);
      return close + 1;
    }

    if (t.kind === 'preproc') {
      emitter.emit(t.wsBefore + t.text, t.line);
      return idx + 1;
    }

    // Empty statement `;`
    if (t.text === ';') {
      emitter.emit(t.wsBefore + ';', t.line);
      return idx + 1;
    }

    // `if` / `else`
    if (t.text === 'if') {
      const condOpen = idx + 1;
      if (condOpen < endIdx && tokens[condOpen].text === '(') {
        const condClose = findMatching(tokens, condOpen, '(', ')');
        if (condClose !== -1) {
          const condTokens = tokens.slice(condOpen + 1, condClose);
          const condText = joinTokens(condTokens, true);
          emitter.emit(t.wsBefore, t.line);
          emitter.emit(`if ((__sc_step(${t.line}), (${condText})))`, t.line);
          let nextIdx = condClose + 1;
          if (nextIdx < endIdx) {
            if (tokens[nextIdx].text === '{') {
              nextIdx = emitSingleStatement(nextIdx);
            } else {
              emitter.emit(' { __SC_Scope __sc_ifblk;', t.line);
              nextIdx = emitSingleStatement(nextIdx);
              emitter.emit(' }', t.line);
            }
          }
          if (nextIdx < endIdx && tokens[nextIdx].text === 'else') {
            const elseTok = tokens[nextIdx];
            emitter.emit(elseTok.wsBefore + 'else', elseTok.line);
            nextIdx++;
            if (nextIdx < endIdx) {
              if (tokens[nextIdx].text === 'if' || tokens[nextIdx].text === '{') {
                nextIdx = emitSingleStatement(nextIdx);
              } else {
                emitter.emit(' { __SC_Scope __sc_elseblk;', elseTok.line);
                nextIdx = emitSingleStatement(nextIdx);
                emitter.emit(' }', elseTok.line);
              }
            }
          }
          return nextIdx;
        }
      }
    }

    // `while`
    if (t.text === 'while') {
      const condOpen = idx + 1;
      if (condOpen < endIdx && tokens[condOpen].text === '(') {
        const condClose = findMatching(tokens, condOpen, '(', ')');
        if (condClose !== -1) {
          const condText = joinTokens(tokens.slice(condOpen + 1, condClose), true);
          emitter.emit(t.wsBefore, t.line);
          emitter.emit(`while ((__sc_step(${t.line}), (${condText})))`, t.line);
          let nextIdx = condClose + 1;
          if (nextIdx < endIdx) {
            if (tokens[nextIdx].text === '{') {
              nextIdx = emitSingleStatement(nextIdx);
            } else {
              emitter.emit(' { __SC_Scope __sc_wblk;', t.line);
              nextIdx = emitSingleStatement(nextIdx);
              emitter.emit(' }', t.line);
            }
          }
          return nextIdx;
        }
      }
    }

    // `do { ... } while (...);`
    if (t.text === 'do') {
      emitter.emit(t.wsBefore + 'do', t.line);
      let nextIdx = idx + 1;
      if (nextIdx < endIdx) {
        if (tokens[nextIdx].text === '{') {
          nextIdx = emitSingleStatement(nextIdx);
        } else {
          emitter.emit(' { __SC_Scope __sc_dblk;', t.line);
          nextIdx = emitSingleStatement(nextIdx);
          emitter.emit(' }', t.line);
        }
      }
      if (nextIdx < endIdx && tokens[nextIdx].text === 'while') {
        const wTok = tokens[nextIdx];
        const condOpen = nextIdx + 1;
        const condClose = condOpen < endIdx && tokens[condOpen].text === '(' ? findMatching(tokens, condOpen, '(', ')') : -1;
        if (condClose !== -1) {
          const condText = joinTokens(tokens.slice(condOpen + 1, condClose), true);
          emitter.emit(wTok.wsBefore + `while ((__sc_step(${wTok.line}), (${condText})))`, wTok.line);
          nextIdx = condClose + 1;
          if (nextIdx < endIdx && tokens[nextIdx].text === ';') {
            emitter.emit(';', tokens[nextIdx].line);
            nextIdx++;
          }
        }
      }
      return nextIdx;
    }

    // `for`
    if (t.text === 'for') {
      const hOpen = idx + 1;
      if (hOpen < endIdx && tokens[hOpen].text === '(') {
        const hClose = findMatching(tokens, hOpen, '(', ')');
        if (hClose !== -1) {
          const headerTokens = tokens.slice(hOpen + 1, hClose);
          const semiParts = splitTopLevel(headerTokens, ';');

          emitter.emit(t.wsBefore, t.line);

          if (semiParts.length === 3) {
            // Classic for(init; cond; inc)
            const [initToks, condToks, incToks] = semiParts;
            const initText = joinTokens(initToks, true).trim();
            const condText = joinTokens(condToks, true).trim() || 'true';
            const incText = joinTokens(incToks, true).trim();
            const initDecl = parseVarDeclaration(initToks);

            emitter.emit(`{ __SC_Scope __sc_fs_${t.line}; `, t.line);
            if (initText) {
              emitter.emit(`${initText}; `, t.line);
              if (initDecl) {
                for (const v of initDecl.varNames) {
                  emitter.emit(`__sc_reg("${v}", ${v}); `, t.line);
                }
              }
            }
            emitter.emit(`for (; (__sc_step(${t.line}), (${condText})); ${incText})`, t.line);

            let nextIdx = hClose + 1;
            if (nextIdx < endIdx && tokens[nextIdx].text === '{') {
              const bClose = findMatching(tokens, nextIdx, '{', '}');
              if (bClose !== -1) {
                emitter.emit(tokens[nextIdx].wsBefore + '{', tokens[nextIdx].line);
                emitter.emit(` __SC_Scope __sc_fb_${t.line};`, tokens[nextIdx].line);
                instrumentBlockStatements(tokens, nextIdx + 1, bClose, emitter, retType, fnName, allowReturnCapture);
                emitter.emit(tokens[bClose].wsBefore + '}', tokens[bClose].line);
                nextIdx = bClose + 1;
              }
            } else if (nextIdx < endIdx) {
              emitter.emit(` { __SC_Scope __sc_fb_${t.line};`, t.line);
              nextIdx = emitSingleStatement(nextIdx);
              emitter.emit(' }', t.line);
            }
            emitter.emit(' }', t.line);
            return nextIdx;
          } else {
            // Range-based for(decl : range)
            const colonParts = splitTopLevel(headerTokens, ':');
            if (colonParts.length === 2) {
              const declToks = colonParts[0];
              const rangeToks = colonParts[1];
              let loopVar = '';
              // Extract last identifier not `[` structured binding
              const hasBracket = declToks.some((dt) => dt.text === '[');
              if (!hasBracket) {
                for (let k = declToks.length - 1; k >= 0; k--) {
                  if (declToks[k].kind === 'ident' && !TYPE_KEYWORDS.has(declToks[k].text)) {
                    loopVar = declToks[k].text;
                    break;
                  }
                }
              }
              const headerText = joinTokens(headerTokens, true);
              emitter.emit(`{ __sc_step(${t.line}); for (${headerText})`, t.line);
              let nextIdx = hClose + 1;
              const regCode = loopVar ? ` __sc_reg("${loopVar}", ${loopVar});` : '';
              if (nextIdx < endIdx && tokens[nextIdx].text === '{') {
                const bClose = findMatching(tokens, nextIdx, '{', '}');
                if (bClose !== -1) {
                  emitter.emit(tokens[nextIdx].wsBefore + '{', tokens[nextIdx].line);
                  emitter.emit(` __SC_Scope __sc_rfb_${t.line};${regCode} __sc_step(${t.line});`, tokens[nextIdx].line);
                  instrumentBlockStatements(tokens, nextIdx + 1, bClose, emitter, retType, fnName, allowReturnCapture);
                  emitter.emit(tokens[bClose].wsBefore + '}', tokens[bClose].line);
                  nextIdx = bClose + 1;
                }
              } else if (nextIdx < endIdx) {
                emitter.emit(` { __SC_Scope __sc_rfb_${t.line};${regCode} __sc_step(${t.line});`, t.line);
                nextIdx = emitSingleStatement(nextIdx);
                emitter.emit(' }', t.line);
              }
              emitter.emit(' }', t.line);
              return nextIdx;
            }
          }
        }
      }
    }

    // Collect regular statement up to `;` at top paren/brace/bracket level
    let j = idx;
    let p = 0;
    let b = 0;
    let br = 0;
    while (j < endIdx) {
      const txt = tokens[j].text;
      if (txt === '(') p++;
      else if (txt === ')') p = Math.max(0, p - 1);
      else if (txt === '{') b++;
      else if (txt === '}') {
        if (b === 0) break;
        b--;
      } else if (txt === '[') br++;
      else if (txt === ']') br = Math.max(0, br - 1);
      else if (txt === ';' && p === 0 && b === 0 && br === 0) {
        j++;
        break;
      }
      j++;
    }

    const stmtTokens = tokens.slice(idx, j);
    if (stmtTokens.length === 0) return j;
    const stmtLine = stmtTokens[0].line;
    const endLine = stmtTokens[stmtTokens.length - 1].line;

    // `return ...;`
    if (t.text === 'return') {
      const hasSemi = stmtTokens[stmtTokens.length - 1]?.text === ';';
      if (!hasSemi) {
        // Preserve syntax error cleanly so g++ reports the missing semicolon
        emitter.emitTokens(stmtTokens);
        return j;
      }
      const exprToks = stmtTokens.slice(1, -1);
      const exprText = joinTokens(exprToks, true).trim();
      emitter.emit(t.wsBefore, stmtLine);
      if (!exprText) {
        emitter.emit(`{ __sc_step(${stmtLine}); return; }`, stmtLine);
      } else if (allowReturnCapture && retType && retType !== 'void' && !retType.endsWith('&')) {
        emitter.emit(
          `{ ${retType} __sc_ret_${stmtLine} = ${exprText}; __sc_step(${stmtLine}); return __sc_record_return(__sc_ret_${stmtLine}); }`,
          stmtLine
        );
      } else {
        emitter.emit(`{ __sc_step(${stmtLine}); return ${exprText}; }`, stmtLine);
      }
      return j;
    }

    // `break;` or `continue;`
    if (t.text === 'break' || t.text === 'continue') {
      emitter.emit(t.wsBefore, stmtLine);
      emitter.emit(`{ __sc_step(${stmtLine}); ${t.text}; }`, stmtLine);
      return j;
    }

    // Variable declaration?
    const decl = parseVarDeclaration(stmtTokens);
    if (decl) {
      emitter.emitTokens(stmtTokens);
      for (const v of decl.varNames) {
        emitter.emit(` __sc_reg("${v}", ${v});`, endLine);
      }
      emitter.emit(` __sc_step(${endLine});`, endLine);
      return j;
    }

    // `using ...;` / `typedef ...;` -> don't step
    if (t.text === 'using' || t.text === 'typedef') {
      emitter.emitTokens(stmtTokens);
      return j;
    }

    // Regular expression statement
    emitter.emitTokens(stmtTokens);
    emitter.emit(` __sc_step(${endLine});`, endLine);
    return j;
  };

  while (i < endIdx) {
    i = emitSingleStatement(i);
  }
}

function findSolutionClass(tokens: Token[]): {
  classOpenIdx: number;
  classCloseIdx: number;
  primaryMethod: SolutionMethodInfo | null;
} | null {
  for (let i = 0; i < tokens.length; i++) {
    if ((tokens[i].text === 'class' || tokens[i].text === 'struct') && tokens[i + 1]?.text === 'Solution') {
      let openBrace = i + 2;
      while (openBrace < tokens.length && tokens[openBrace].text !== '{' && tokens[openBrace].text !== ';') {
        openBrace++;
      }
      if (openBrace >= tokens.length || tokens[openBrace].text !== '{') continue;
      const closeBrace = findMatching(tokens, openBrace, '{', '}');
      if (closeBrace === -1) continue;

      // Scan top-level methods inside Solution
      let depth = 0;
      let access = tokens[i].text === 'struct' ? 'public' : 'private';
      const publicMethods: SolutionMethodInfo[] = [];

      for (let k = openBrace + 1; k < closeBrace; k++) {
        const tk = tokens[k];
        if (depth === 0 && tk.kind === 'ident' && (tk.text === 'public' || tk.text === 'private' || tk.text === 'protected') && tokens[k + 1]?.text === ':') {
          access = tk.text;
          k++;
          continue;
        }
        if (tk.text === '{') {
          if (depth === 0) {
            const info = isFunctionDefinitionHeader(tokens, k);
            if (info && access === 'public' && info.fnName !== 'Solution' && !info.fnName.startsWith('~')) {
              publicMethods.push({
                name: info.fnName,
                returnType: info.retType,
                params: info.params,
              });
            }
          }
          depth++;
        } else if (tk.text === '}') {
          depth = Math.max(0, depth - 1);
        }
      }

      // Prefer the last public method (or first non-helper)
      const primaryMethod = publicMethods.length > 0 ? publicMethods[publicMethods.length - 1] : null;
      return { classOpenIdx: openBrace, classCloseIdx: closeBrace, primaryMethod };
    }
  }
  return null;
}

function buildParseExprForType(baseType: string, rawVar: string, paramName: string): string {
  const norm = baseType.replace(/\s+/g, '');
  if (norm === 'int' || norm === 'int32_t' || norm === 'size_t') return `__sc_parse_int(${rawVar}, "${paramName}")`;
  if (norm === 'longlong' || norm === 'long' || norm === 'int64_t') return `__sc_parse_ll(${rawVar}, "${paramName}")`;
  if (norm === 'double' || norm === 'float') return `__sc_parse_double(${rawVar}, "${paramName}")`;
  if (norm === 'bool') return `__sc_parse_bool(${rawVar}, "${paramName}")`;
  if (norm === 'string' || norm === 'std::string') return `__sc_parse_string(${rawVar}, "${paramName}")`;
  if (norm === 'vector<int>' || norm === 'std::vector<int>') return `__sc_parse_vec_int(${rawVar}, "${paramName}")`;
  if (norm === 'vector<longlong>' || norm === 'std::vector<longlong>') return `__sc_parse_vec_ll(${rawVar}, "${paramName}")`;
  if (norm === 'vector<string>' || norm === 'std::vector<string>') return `__sc_parse_vec_str(${rawVar})`;
  if (norm === 'vector<vector<int>>' || norm === 'std::vector<vector<int>>') return `__sc_parse_vec2d_int(${rawVar})`;
  if (norm === 'vector<vector<longlong>>' || norm === 'std::vector<vector<longlong>>') return `__sc_parse_vec2d_ll(${rawVar})`;
  if (norm === 'ListNode*') return `__sc_parse_listnode(${rawVar}, "${paramName}")`;
  if (norm === 'TreeNode*') return `__sc_parse_treenode(${rawVar}, "${paramName}")`;
  return `${baseType}{}`;
}

export function instrumentCpp(userCode: string): InstrumentResult {
  const { tokens, trailingWs } = tokenizeCpp(userCode);
  const emitter = new CodeEmitter();

  const definesListNode = tokens.some(
    (t, idx) => (t.text === 'struct' || t.text === 'class') && tokens[idx + 1]?.text === 'ListNode'
  );
  const definesTreeNode = tokens.some(
    (t, idx) => (t.text === 'struct' || t.text === 'class') && tokens[idx + 1]?.text === 'TreeNode'
  );

  // Emit include of generated runtime header on line 1
  if (definesListNode) emitter.emit('#define STEPCRAFT_USER_LISTNODE\n', 1);
  if (definesTreeNode) emitter.emit('#define STEPCRAFT_USER_TREENODE\n', 1);
  emitter.emit('#include "stepcraft_runtime.hpp"\n', 1);

  const hasMain = tokens.some((t, idx) => t.kind === 'ident' && t.text === 'main' && tokens[idx + 1]?.text === '(');
  const solInfo = !hasMain ? findSolutionClass(tokens) : null;

  if (!hasMain && (!solInfo || !solInfo.primaryMethod)) {
    throw new Error('Could not find `int main()` or a `class Solution` with a public method.');
  }

  // Instrument all top-level function definitions and methods inside classes/structs
  const fnOpenBraces = new Map<number, { fnName: string; retType: string; params: ParamInfo[] }>();

  let braceDepth = 0;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.text === '{') {
      // Check if this `{` is preceded by `class Name` or `struct Name` or `namespace Name` or `enum Name`
      let isAggregate = false;
      for (let k = i - 1; k >= Math.max(0, i - 6); k--) {
        if (['class', 'struct', 'namespace', 'enum', 'union'].includes(tokens[k].text)) {
          isAggregate = true;
          break;
        }
        if ([';', '{', '}', ')'].includes(tokens[k].text)) break;
      }

      if (!isAggregate && (braceDepth === 0 || (solInfo && i > solInfo.classOpenIdx && i < solInfo.classCloseIdx && braceDepth === 1))) {
        const info = isFunctionDefinitionHeader(tokens, i);
        if (info) {
          fnOpenBraces.set(i, {
            fnName: info.fnName,
            retType: info.retType,
            params: info.params,
          });
        }
      }
      braceDepth++;
    } else if (t.text === '}') {
      braceDepth = Math.max(0, braceDepth - 1);
    }
  }

  // Emit user tokens, instrumenting matched function bodies
  let idx = 0;
  while (idx < tokens.length) {
    const fnInfo = fnOpenBraces.get(idx);
    if (fnInfo) {
      const openTok = tokens[idx];
      const closeIdx = findMatching(tokens, idx, '{', '}');
      if (closeIdx !== -1) {
        const isMainFn = fnInfo.fnName === 'main';
        emitter.emit(openTok.wsBefore + '{', openTok.line);
        emitter.emit(` __SC_Scope __sc_fn_${openTok.line}("${fnInfo.fnName}");`, openTok.line);
        for (const p of fnInfo.params) {
          emitter.emit(` __sc_reg("${p.name}", ${p.name});`, openTok.line);
        }
        emitter.emit(` __sc_step(${openTok.line});`, openTok.line);
        instrumentBlockStatements(
          tokens,
          idx + 1,
          closeIdx,
          emitter,
          fnInfo.retType,
          fnInfo.fnName,
          !isMainFn
        );
        const closeTok = tokens[closeIdx];
        emitter.emit(closeTok.wsBefore + '}', closeTok.line);
        idx = closeIdx + 1;
        continue;
      }
    }

    const tok = tokens[idx];
    emitter.emit(tok.wsBefore + tok.text, tok.line);
    idx++;
  }
  emitter.emit(trailingWs, tokens.length > 0 ? tokens[tokens.length - 1].line : 1);

  let mode: 'solution' | 'main' = 'main';
  let entryPoint = 'main';

  if (!hasMain && solInfo && solInfo.primaryMethod) {
    mode = 'solution';
    const m = solInfo.primaryMethod;
    entryPoint = `Solution::${m.name}`;

    const harnessLines: string[] = [
      '\nint main() {',
      '    ios::sync_with_stdio(false);',
      '    cin.tie(nullptr);',
      '    try {',
      '        __SC_InputStore __sc_in;',
      '        __sc_in.load();',
    ];

    const callArgs: string[] = [];
    m.params.forEach((p, argIdx) => {
      const rawVar = `__sc_raw_${argIdx}`;
      const argVar = `__sc_arg_${argIdx}`;
      const localType = p.baseType || 'int';
      harnessLines.push(`        string ${rawVar} = __sc_in.get("${p.name}", ${argIdx});`);
      harnessLines.push(`        ${localType} ${argVar} = ${buildParseExprForType(localType, rawVar, p.name)};`);
      callArgs.push(argVar);
    });

    harnessLines.push('        Solution __sc_sol;');
    if (m.returnType === 'void') {
      harnessLines.push(`        __sc_sol.${m.name}(${callArgs.join(', ')});`);
    } else {
      harnessLines.push(`        auto __sc_ans = __sc_sol.${m.name}(${callArgs.join(', ')});`);
      harnessLines.push('        __sc_record_return(__sc_ans);');
    }
    harnessLines.push('    } catch (const __SC_InputError& __sc_e) {');
    harnessLines.push('        __sc_record_input_error(__sc_e.msg);');
    harnessLines.push('    }');
    harnessLines.push('    return 0;');
    harnessLines.push('}\n');

    emitter.emit(harnessLines.join('\n'), 1);
  }

  return {
    code: emitter.getCode(),
    mode,
    entryPoint,
    lineMap: emitter.getLineMap(),
    userLineOffset: 1,
  };
}
