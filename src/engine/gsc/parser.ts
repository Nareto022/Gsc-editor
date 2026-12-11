import type { GscToken, GscTokenType } from './lexer';

export interface GscInclude {
  path: string;
  line: number;
  column: number;
  usesForwardSlash: boolean;
}

export interface GscAnimtree {
  name: string;
  line: number;
  column: number;
}

export type GscCallKind = 'FUNCTION' | 'METHOD' | 'THREAD' | 'POINTER' | 'NAMESPACE';

export interface GscFunctionCall {
  name: string;
  namespace: string | null;
  callKind: GscCallKind;
  isThreaded: boolean;
  isPointerReference: boolean;
  line: number;
  column: number;
}

export interface GscFunctionDecl {
  name: string;
  params: string[];
  line: number;
  endLine: number;
  column: number;
  calls: GscFunctionCall[];
}

export interface GscSyntaxIssue {
  code: string;
  message: string;
  line: number;
  column: number;
  suggestion?: string;
  isError: boolean;
}

export interface GscParseResult {
  includes: GscInclude[];
  animtrees: GscAnimtree[];
  functions: GscFunctionDecl[];
  topLevelCalls: GscFunctionCall[];
  syntaxIssues: GscSyntaxIssue[];
}

interface DelimiterEntry {
  type: GscTokenType;
  symbol: string;
  line: number;
  column: number;
}

const CONTROL_KEYWORDS = new Set(['if', 'for', 'foreach', 'while', 'switch']);
const ENTITY_KEYWORDS = new Set(['self', 'level', 'game', 'anim', 'world']);

export function parseGsc(rawTokens: GscToken[]): GscParseResult {
  const tokens = rawTokens.filter(
    (t) => t.type !== 'COMMENT_LINE' && t.type !== 'COMMENT_BLOCK' && t.type !== 'COMMENT_DEV'
  );

  const includes: GscInclude[] = [];
  const animtrees: GscAnimtree[] = [];
  const functions: GscFunctionDecl[] = [];
  const topLevelCalls: GscFunctionCall[] = [];
  const syntaxIssues: GscSyntaxIssue[] = [];

  checkBalancedDelimiters(tokens, syntaxIssues);

  let i = 0;
  while (i < tokens.length) {
    const token = tokens[i];
    if (token.type === 'NEWLINE' || token.type === 'EOF') {
      i++;
      continue;
    }

    if (token.type === 'DIRECTIVE') {
      const lowerDir = token.lexeme.toLowerCase();
      if (lowerDir === '#include') {
        i = parseIncludeDirective(tokens, i, includes, syntaxIssues);
      } else if (lowerDir === '#using_animtree') {
        i = parseUsingAnimtreeDirective(tokens, i, animtrees, syntaxIssues);
      } else {
        i = skipUntilSemicolonOrNewline(tokens, i + 1);
      }
      continue;
    }

    if (token.type === 'IDENTIFIER') {
      const next = nextSignificantIndex(tokens, i + 1);
      if (next < tokens.length && tokens[next].type === 'LPAREN') {
        const closeParen = findMatchingParen(tokens, next);
        if (closeParen !== -1) {
          const afterParen = nextSignificantIndex(tokens, closeParen + 1);
          if (afterParen < tokens.length && tokens[afterParen].type === 'LBRACE') {
            const params = extractParamNames(tokens, next + 1, closeParen);
            const closeBrace = findMatchingBrace(tokens, afterParen);
            const bodyEnd = closeBrace !== -1 ? closeBrace : tokens.length - 1;
            const bodyTokens = tokens.slice(afterParen + 1, bodyEnd);
            const endLine =
              closeBrace !== -1
                ? tokens[closeBrace].line
                : tokens[Math.max(afterParen, bodyEnd - 1)]?.line ?? token.line;

            const calls = extractCallsInBody(bodyTokens);
            checkMissingSemicolons(bodyTokens, syntaxIssues);

            functions.push({
              name: token.lexeme,
              params,
              line: token.line,
              endLine,
              column: token.column,
              calls,
            });

            i = closeBrace !== -1 ? closeBrace + 1 : tokens.length;
            continue;
          }
        }
      }

      if (next < tokens.length && tokens[next].type === 'LPAREN') {
        topLevelCalls.push({
          name: token.lexeme,
          namespace: null,
          callKind: 'FUNCTION',
          isThreaded: false,
          isPointerReference: false,
          line: token.line,
          column: token.column,
        });
      }
    }

    i++;
  }

  return { includes, animtrees, functions, topLevelCalls, syntaxIssues };
}

function checkBalancedDelimiters(tokens: GscToken[], issues: GscSyntaxIssue[]): void {
  const stack: DelimiterEntry[] = [];

  for (const t of tokens) {
    if (t.type === 'LBRACE') stack.push({ type: 'LBRACE', symbol: '{', line: t.line, column: t.column });
    else if (t.type === 'LPAREN') stack.push({ type: 'LPAREN', symbol: '(', line: t.line, column: t.column });
    else if (t.type === 'LBRACKET') stack.push({ type: 'LBRACKET', symbol: '[', line: t.line, column: t.column });
    else if (t.type === 'RBRACE') matchClosing(stack, 'LBRACE', '}', t, issues);
    else if (t.type === 'RPAREN') matchClosing(stack, 'LPAREN', ')', t, issues);
    else if (t.type === 'RBRACKET') matchClosing(stack, 'LBRACKET', ']', t, issues);
  }

  while (stack.length > 0) {
    const unclosed = stack.pop()!;
    const expected = unclosed.type === 'LBRACE' ? '}' : unclosed.type === 'LPAREN' ? ')' : ']';
    issues.push({
      code: 'UNCLOSED_DELIMITER',
      message: `Delimitador '${unclosed.symbol}' sin cerrar.`,
      line: unclosed.line,
      column: unclosed.column,
      suggestion: `Agrega '${expected}' para cerrar el bloque iniciado aquí.`,
      isError: true,
    });
  }
}

function matchClosing(
  stack: DelimiterEntry[],
  expectedOpen: GscTokenType,
  closingSymbol: string,
  token: GscToken,
  issues: GscSyntaxIssue[]
): void {
  if (stack.length === 0) {
    issues.push({
      code: 'UNEXPECTED_CLOSING',
      message: `Delimitador '${closingSymbol}' inesperado sin apertura previa.`,
      line: token.line,
      column: token.column,
      suggestion: `Elimina '${closingSymbol}' o agrega su apertura correspondiente.`,
      isError: true,
    });
    return;
  }
  const top = stack[stack.length - 1];
  if (top.type === expectedOpen) {
    stack.pop();
  } else {
    issues.push({
      code: 'MISMATCHED_DELIMITER',
      message: `Se encontró '${closingSymbol}' pero estaba abierto '${top.symbol}' en línea ${top.line}.`,
      line: token.line,
      column: token.column,
      suggestion: `Revisa el cierre de '${top.symbol}' en línea ${top.line}, columna ${top.column}.`,
      isError: true,
    });
  }
}

function parseIncludeDirective(
  tokens: GscToken[],
  startIndex: number,
  includes: GscInclude[],
  issues: GscSyntaxIssue[]
): number {
  const directive = tokens[startIndex];
  let path = '';
  let usesForwardSlash = false;
  let i = startIndex + 1;
  let lastPathToken = directive;
  let foundSemicolon = false;

  while (i < tokens.length) {
    const t = tokens[i];
    if (t.type === 'SEMICOLON') {
      foundSemicolon = true;
      i++;
      break;
    }
    if (t.type === 'NEWLINE' || t.type === 'EOF') {
      break;
    }
    if (t.type === 'OPERATOR' && t.lexeme === '/') {
      usesForwardSlash = true;
    }
    path += t.lexeme;
    lastPathToken = t;
    i++;
  }

  path = path.trim();
  if (!path) {
    issues.push({
      code: 'EMPTY_INCLUDE',
      message: 'Directiva #include sin ruta de archivo.',
      line: directive.line,
      column: directive.column,
      suggestion: 'Ejemplo: #include maps\\mp\\_utility;',
      isError: true,
    });
  } else {
    includes.push({ path, line: directive.line, column: directive.column, usesForwardSlash });
    if (usesForwardSlash) {
      issues.push({
        code: 'INCLUDE_FORWARD_SLASH',
        message: `La ruta '#include ${path}' usa '/' en lugar de '\\'.`,
        line: directive.line,
        column: directive.column,
        suggestion: `En T6 GSC se recomienda usar barra invertida: ${path.replace(/\//g, '\\')}`,
        isError: false,
      });
    }
  }

  if (!foundSemicolon) {
    issues.push({
      code: 'MISSING_SEMICOLON',
      message: "Falta ';' al final de la directiva #include.",
      line: lastPathToken.line,
      column: lastPathToken.column + lastPathToken.lexeme.length,
      suggestion: "Agrega ';' al final de la línea.",
      isError: true,
    });
  }

  return i;
}

function parseUsingAnimtreeDirective(
  tokens: GscToken[],
  startIndex: number,
  animtrees: GscAnimtree[],
  issues: GscSyntaxIssue[]
): number {
  const directive = tokens[startIndex];
  let i = startIndex + 1;
  let animtreeName = '';
  let lastToken = directive;
  let foundSemicolon = false;

  while (i < tokens.length) {
    const t = tokens[i];
    if (t.type === 'SEMICOLON') {
      foundSemicolon = true;
      i++;
      break;
    }
    if (t.type === 'NEWLINE' || t.type === 'EOF') {
      break;
    }
    if (t.type === 'STRING' && !animtreeName) {
      animtreeName = t.lexeme.replace(/^"|"$/g, '');
    }
    lastToken = t;
    i++;
  }

  if (animtreeName) {
    animtrees.push({
      name: animtreeName,
      line: directive.line,
      column: directive.column,
    });
  }

  if (!foundSemicolon) {
    issues.push({
      code: 'MISSING_SEMICOLON',
      message: "Falta ';' al final de la directiva #using_animtree.",
      line: lastToken.line,
      column: lastToken.column + lastToken.lexeme.length,
      suggestion: 'Ejemplo: #using_animtree("generic_human");',
      isError: true,
    });
  }

  return i;
}

function checkMissingSemicolons(bodyTokens: GscToken[], issues: GscSyntaxIssue[]): void {
  const significant = bodyTokens.filter((t) => t.type !== 'EOF');
  let parenDepth = 0;
  let bracketDepth = 0;
  let pendingControlHeader = false;
  let controlHeaderParenDepth = -1;

  for (let idx = 0; idx < significant.length; idx++) {
    const current = significant[idx];
    if (current.type === 'NEWLINE') continue;

    if (current.type === 'LPAREN') {
      parenDepth++;
    } else if (current.type === 'RPAREN') {
      parenDepth = Math.max(0, parenDepth - 1);
      if (pendingControlHeader && parenDepth === controlHeaderParenDepth) {
        pendingControlHeader = false;
        controlHeaderParenDepth = -1;
        continue;
      }
    } else if (current.type === 'LBRACKET') {
      bracketDepth++;
    } else if (current.type === 'RBRACKET') {
      bracketDepth = Math.max(0, bracketDepth - 1);
    } else if (current.type === 'KEYWORD' && CONTROL_KEYWORDS.has(current.lexeme.toLowerCase())) {
      pendingControlHeader = true;
      controlHeaderParenDepth = parenDepth;
    }

    let nextIdx = idx + 1;
    let sawNewline = false;
    while (nextIdx < significant.length && significant[nextIdx].type === 'NEWLINE') {
      sawNewline = true;
      nextIdx++;
    }
    const next = nextIdx < significant.length ? significant[nextIdx] : null;

    if (parenDepth !== 0 || bracketDepth !== 0 || pendingControlHeader) continue;
    if (!isStatementTerminable(current)) continue;

    if (next && next.type === 'OPERATOR' && next.lexeme === ':') {
      continue;
    }

    if (!next || next.type === 'RBRACE') {
      if (!wasJustControlHeader(significant, idx) && current.lexeme.toLowerCase() !== 'else') {
        issues.push({
          code: 'MISSING_SEMICOLON',
          message: `Falta ';' después de '${current.lexeme}'.`,
          line: current.line,
          column: current.column + current.lexeme.length,
          suggestion: "Agrega ';' al final de la instrucción.",
          isError: true,
        });
      }
      continue;
    }

    if (sawNewline && !isContinuationToken(next) && !wasJustControlHeader(significant, idx)) {
      issues.push({
        code: 'MISSING_SEMICOLON',
        message: `Posible ';' faltante al final de la línea (cerca de '${current.lexeme}').`,
        line: current.line,
        column: current.column + current.lexeme.length,
        suggestion: `Agrega ';' al final de la línea ${current.line}.`,
        isError: true,
      });
    }
  }
}

function isStatementTerminable(token: GscToken): boolean {
  if (
    token.type === 'IDENTIFIER' ||
    token.type === 'NUMBER' ||
    token.type === 'STRING' ||
    token.type === 'ISTRING' ||
    token.type === 'RPAREN' ||
    token.type === 'RBRACKET'
  ) {
    return true;
  }
  if (token.type === 'OPERATOR') {
    return token.lexeme === '++' || token.lexeme === '--';
  }
  if (token.type === 'KEYWORD') {
    return new Set([
      'true', 'false', 'undefined', 'return', 'break', 'continue', 'waittillframeend', 'self', 'level'
    ]).has(token.lexeme.toLowerCase());
  }
  return false;
}

function isContinuationToken(next: GscToken): boolean {
  if (
    next.type === 'SEMICOLON' ||
    next.type === 'LBRACE' ||
    next.type === 'COMMA' ||
    next.type === 'DOT' ||
    next.type === 'DOUBLE_COLON' ||
    next.type === 'LPAREN' ||
    next.type === 'LBRACKET' ||
    next.type === 'RPAREN' ||
    next.type === 'RBRACKET'
  ) {
    return true;
  }
  if (next.type === 'OPERATOR') {
    return next.lexeme !== '!' && next.lexeme !== '~';
  }
  if (next.type === 'KEYWORD' && (next.lexeme.toLowerCase() === 'else' || next.lexeme.toLowerCase() === 'while')) {
    return true;
  }
  return false;
}

function wasJustControlHeader(tokens: GscToken[], currentIdx: number): boolean {
  const current = tokens[currentIdx];
  if (current.type === 'KEYWORD' && current.lexeme.toLowerCase() === 'else') return true;
  if (current.type !== 'RPAREN') return false;

  let depth = 0;
  let i = currentIdx;
  while (i >= 0) {
    const t = tokens[i];
    if (t.type === 'RPAREN') depth++;
    else if (t.type === 'LPAREN') {
      depth--;
      if (depth === 0) {
        let prev = i - 1;
        while (prev >= 0 && tokens[prev].type === 'NEWLINE') prev--;
        if (prev >= 0 && tokens[prev].type === 'KEYWORD' && CONTROL_KEYWORDS.has(tokens[prev].lexeme.toLowerCase())) {
          return true;
        }
        return false;
      }
    }
    i--;
  }
  return false;
}

function isMethodReceiverToken(token: GscToken | null): boolean {
  if (!token) return false;
  if (token.type === 'IDENTIFIER' || token.type === 'RPAREN' || token.type === 'RBRACKET') {
    return true;
  }
  return token.type === 'KEYWORD' && ENTITY_KEYWORDS.has(token.lexeme.toLowerCase());
}

function extractCallsInBody(bodyTokens: GscToken[]): GscFunctionCall[] {
  const tokens = bodyTokens.filter((t) => t.type !== 'NEWLINE' && t.type !== 'EOF');
  const calls: GscFunctionCall[] = [];

  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i];

    if (t.type === 'DOUBLE_COLON' && i + 1 < tokens.length && tokens[i + 1].type === 'IDENTIFIER') {
      const target = tokens[i + 1];
      const namespace = extractNamespaceBefore(tokens, i);
      const afterTarget = i + 2;
      const isCall = afterTarget < tokens.length && tokens[afterTarget].type === 'LPAREN';
      const isThreaded = isPrecededByThread(tokens, namespace !== null ? i - 1 : i);
      const isPointerReference = !isCall && namespace === null;
      const callKind: GscCallKind =
        namespace !== null
          ? 'NAMESPACE'
          : isPointerReference
          ? 'POINTER'
          : isThreaded
          ? 'THREAD'
          : 'FUNCTION';

      calls.push({
        name: target.lexeme,
        namespace,
        callKind,
        isThreaded,
        isPointerReference,
        line: target.line,
        column: target.column,
      });
      i += 2;
      continue;
    }

    if (t.type === 'IDENTIFIER' && i + 1 < tokens.length && tokens[i + 1].type === 'LPAREN') {
      const prev = i > 0 ? tokens[i - 1] : null;
      if (prev?.type !== 'DOUBLE_COLON') {
        const isThreaded = prev?.type === 'KEYWORD' && prev.lexeme.toLowerCase() === 'thread';
        const isMethod = !isThreaded && isMethodReceiverToken(prev);
        const callKind: GscCallKind = isThreaded ? 'THREAD' : isMethod ? 'METHOD' : 'FUNCTION';
        calls.push({
          name: t.lexeme,
          namespace: null,
          callKind,
          isThreaded,
          isPointerReference: false,
          line: t.line,
          column: t.column,
        });
      }
    }

    i++;
  }

  return calls;
}

function extractNamespaceBefore(tokens: GscToken[], doubleColonIndex: number): string | null {
  if (doubleColonIndex === 0) return null;
  let k = doubleColonIndex - 1;
  const parts: string[] = [];
  while (k >= 0) {
    const tk = tokens[k];
    if (tk.type === 'IDENTIFIER' || tk.type === 'BACKSLASH' || (tk.type === 'OPERATOR' && tk.lexeme === '/')) {
      parts.push(tk.lexeme);
      k--;
    } else {
      break;
    }
  }
  if (parts.length === 0) return null;
  return parts.reverse().join('');
}

function isPrecededByThread(tokens: GscToken[], index: number): boolean {
  if (index <= 0) return false;
  return tokens[index - 1].type === 'KEYWORD' && tokens[index - 1].lexeme.toLowerCase() === 'thread';
}

function extractParamNames(tokens: GscToken[], start: number, end: number): string[] {
  const params: string[] = [];
  for (let i = start; i < end; i++) {
    if (tokens[i].type === 'IDENTIFIER') params.push(tokens[i].lexeme);
  }
  return params;
}

function nextSignificantIndex(tokens: GscToken[], start: number): number {
  let i = start;
  while (i < tokens.length && tokens[i].type === 'NEWLINE') i++;
  return i;
}

function skipUntilSemicolonOrNewline(tokens: GscToken[], start: number): number {
  let i = start;
  while (i < tokens.length) {
    if (tokens[i].type === 'SEMICOLON') return i + 1;
    if (tokens[i].type === 'NEWLINE' || tokens[i].type === 'EOF') return i;
    i++;
  }
  return i;
}

function findMatchingParen(tokens: GscToken[], openIndex: number): number {
  let depth = 0;
  for (let i = openIndex; i < tokens.length; i++) {
    if (tokens[i].type === 'LPAREN') depth++;
    else if (tokens[i].type === 'RPAREN') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function findMatchingBrace(tokens: GscToken[], openIndex: number): number {
  let depth = 0;
  for (let i = openIndex; i < tokens.length; i++) {
    if (tokens[i].type === 'LBRACE') depth++;
    else if (tokens[i].type === 'RBRACE') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}
