export type GscTokenType =
  | 'DIRECTIVE'
  | 'KEYWORD'
  | 'IDENTIFIER'
  | 'NUMBER'
  | 'STRING'
  | 'ISTRING'
  | 'OPERATOR'
  | 'LBRACE'
  | 'RBRACE'
  | 'LPAREN'
  | 'RPAREN'
  | 'LBRACKET'
  | 'RBRACKET'
  | 'SEMICOLON'
  | 'COMMA'
  | 'DOT'
  | 'DOUBLE_COLON'
  | 'BACKSLASH'
  | 'COMMENT_LINE'
  | 'COMMENT_BLOCK'
  | 'COMMENT_DEV'
  | 'NEWLINE'
  | 'UNKNOWN'
  | 'EOF';

export interface GscToken {
  type: GscTokenType;
  lexeme: string;
  line: number;
  column: number;
  startOffset: number;
  endOffset: number;
}

export interface GscLexError {
  message: string;
  line: number;
  column: number;
}

export interface GscLexResult {
  tokens: GscToken[];
  errors: GscLexError[];
}

export const GSC_KEYWORDS = new Set<string>([
  'if', 'else', 'for', 'foreach', 'in', 'while', 'do',
  'switch', 'case', 'default', 'break', 'continue', 'return',
  'thread', 'wait', 'waittill', 'waittillmatch', 'waittillframeend',
  'endon', 'notify', 'breakpoint', 'self', 'level', 'game', 'anim',
  'world', 'classes', 'structs', 'const', 'size',
  'true', 'false', 'undefined', 'is', 'dev'
]);

const THREE_CHAR_OPS = new Set<string>(['<<=', '>>=']);
const TWO_CHAR_OPS = new Set<string>([
  '==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/=', '%=',
  '<<', '>>', '&=', '|=', '^='
]);

function isLetter(ch: string): boolean {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z');
}

function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9';
}

function isHexDigit(ch: string): boolean {
  return isDigit(ch) || (ch >= 'a' && ch <= 'f') || (ch >= 'A' && ch <= 'F');
}

function isIdentChar(ch: string): boolean {
  return isLetter(ch) || isDigit(ch) || ch === '_';
}

export function tokenizeGsc(source: string): GscLexResult {
  const tokens: GscToken[] = [];
  const errors: GscLexError[] = [];

  let index = 0;
  let line = 1;
  let column = 1;
  const length = source.length;

  while (index < length) {
    const ch = source[index];

    if (ch === '\r') {
      const startOffset = index;
      const startCol = column;
      index++;
      if (index < length && source[index] === '\n') {
        index++;
      }
      tokens.push({ type: 'NEWLINE', lexeme: '\n', line, column: startCol, startOffset, endOffset: index });
      line++;
      column = 1;
      continue;
    }

    if (ch === '\n') {
      tokens.push({ type: 'NEWLINE', lexeme: '\n', line, column, startOffset: index, endOffset: index + 1 });
      index++;
      line++;
      column = 1;
      continue;
    }

    if (ch === ' ' || ch === '\t') {
      index++;
      column++;
      continue;
    }

    // Line comment //
    if (ch === '/' && index + 1 < length && source[index + 1] === '/') {
      const start = index;
      const startCol = column;
      while (index < length && source[index] !== '\n' && source[index] !== '\r') {
        index++;
        column++;
      }
      tokens.push({
        type: 'COMMENT_LINE',
        lexeme: source.slice(start, index),
        line,
        column: startCol,
        startOffset: start,
        endOffset: index,
      });
      continue;
    }

    // Block comment /* ... */
    if (ch === '/' && index + 1 < length && source[index + 1] === '*') {
      const start = index;
      const startLine = line;
      const startCol = column;
      index += 2;
      column += 2;
      let closed = false;
      while (index < length) {
        if (source[index] === '*' && index + 1 < length && source[index + 1] === '/') {
          index += 2;
          column += 2;
          closed = true;
          break;
        }
        if (source[index] === '\n') {
          line++;
          column = 1;
        } else {
          column++;
        }
        index++;
      }
      if (!closed) {
        errors.push({ message: 'Comentario de bloque /* sin cerrar', line: startLine, column: startCol });
      }
      tokens.push({
        type: 'COMMENT_BLOCK',
        lexeme: source.slice(start, index),
        line: startLine,
        column: startCol,
        startOffset: start,
        endOffset: index,
      });
      continue;
    }

    // Dev comment /# ... #/
    if (ch === '/' && index + 1 < length && source[index + 1] === '#') {
      const start = index;
      const startLine = line;
      const startCol = column;
      index += 2;
      column += 2;
      let closed = false;
      while (index < length) {
        if (source[index] === '#' && index + 1 < length && source[index + 1] === '/') {
          index += 2;
          column += 2;
          closed = true;
          break;
        }
        if (source[index] === '\n') {
          line++;
          column = 1;
        } else {
          column++;
        }
        index++;
      }
      if (!closed) {
        errors.push({ message: 'Comentario dev /# sin cerrar con #/', line: startLine, column: startCol });
      }
      tokens.push({
        type: 'COMMENT_DEV',
        lexeme: source.slice(start, index),
        line: startLine,
        column: startCol,
        startOffset: start,
        endOffset: index,
      });
      continue;
    }

    // Directives (#include, #using_animtree, #pragma)
    if (ch === '#') {
      const start = index;
      const startCol = column;
      index++;
      column++;
      while (index < length && isIdentChar(source[index])) {
        index++;
        column++;
      }
      tokens.push({
        type: 'DIRECTIVE',
        lexeme: source.slice(start, index),
        line,
        column: startCol,
        startOffset: start,
        endOffset: index,
      });
      continue;
    }

    // Localized string literal &"..." (T6 / gsc-tool ISTRING)
    if (ch === '&' && index + 1 < length && source[index + 1] === '"') {
      const start = index;
      const startLine = line;
      const startCol = column;
      index += 2;
      column += 2;
      let closed = false;
      while (index < length) {
        const c = source[index];
        if (c === '\\' && index + 1 < length) {
          index += 2;
          column += 2;
          continue;
        }
        if (c === '"') {
          index++;
          column++;
          closed = true;
          break;
        }
        if (c === '\n' || c === '\r') {
          break;
        }
        index++;
        column++;
      }
      if (!closed) {
        errors.push({ message: 'Cadena localizada &"..." sin cerrar (")', line: startLine, column: startCol });
      }
      tokens.push({
        type: 'ISTRING',
        lexeme: source.slice(start, index),
        line: startLine,
        column: startCol,
        startOffset: start,
        endOffset: index,
      });
      continue;
    }

    // String literals "..."
    if (ch === '"') {
      const start = index;
      const startLine = line;
      const startCol = column;
      index++;
      column++;
      let closed = false;
      while (index < length) {
        const c = source[index];
        if (c === '\\' && index + 1 < length) {
          index += 2;
          column += 2;
          continue;
        }
        if (c === '"') {
          index++;
          column++;
          closed = true;
          break;
        }
        if (c === '\n' || c === '\r') {
          break;
        }
        index++;
        column++;
      }
      if (!closed) {
        errors.push({ message: 'Cadena de texto sin cerrar (")', line: startLine, column: startCol });
      }
      tokens.push({
        type: 'STRING',
        lexeme: source.slice(start, index),
        line: startLine,
        column: startCol,
        startOffset: start,
        endOffset: index,
      });
      continue;
    }

    // Numbers
    if (isDigit(ch) || (ch === '.' && index + 1 < length && isDigit(source[index + 1]))) {
      const start = index;
      const startCol = column;
      if (ch === '0' && index + 1 < length && (source[index + 1] === 'x' || source[index + 1] === 'X')) {
        index += 2;
        column += 2;
        while (index < length && isHexDigit(source[index])) {
          index++;
          column++;
        }
      } else {
        let hasDot = false;
        while (index < length) {
          const c = source[index];
          if (isDigit(c)) {
            index++;
            column++;
          } else if (c === '.' && !hasDot) {
            hasDot = true;
            index++;
            column++;
          } else {
            break;
          }
        }
      }
      tokens.push({
        type: 'NUMBER',
        lexeme: source.slice(start, index),
        line,
        column: startCol,
        startOffset: start,
        endOffset: index,
      });
      continue;
    }

    // Identifiers and keywords
    if (isLetter(ch) || ch === '_') {
      const start = index;
      const startCol = column;
      while (index < length && isIdentChar(source[index])) {
        index++;
        column++;
      }
      const word = source.slice(start, index);
      const type: GscTokenType = GSC_KEYWORDS.has(word.toLowerCase()) ? 'KEYWORD' : 'IDENTIFIER';
      tokens.push({
        type,
        lexeme: word,
        line,
        column: startCol,
        startOffset: start,
        endOffset: index,
      });
      continue;
    }

    // ::
    if (ch === ':' && index + 1 < length && source[index + 1] === ':') {
      tokens.push({
        type: 'DOUBLE_COLON',
        lexeme: '::',
        line,
        column,
        startOffset: index,
        endOffset: index + 2,
      });
      index += 2;
      column += 2;
      continue;
    }

    // 3-char operators (<<=, >>=)
    if (index + 2 < length) {
      const three = source.slice(index, index + 3);
      if (THREE_CHAR_OPS.has(three)) {
        tokens.push({
          type: 'OPERATOR',
          lexeme: three,
          line,
          column,
          startOffset: index,
          endOffset: index + 3,
        });
        index += 3;
        column += 3;
        continue;
      }
    }

    // 2-char operators
    if (index + 1 < length) {
      const two = source.slice(index, index + 2);
      if (TWO_CHAR_OPS.has(two)) {
        tokens.push({
          type: 'OPERATOR',
          lexeme: two,
          line,
          column,
          startOffset: index,
          endOffset: index + 2,
        });
        index += 2;
        column += 2;
        continue;
      }
    }

    const singleMap: Record<string, GscTokenType> = {
      '{': 'LBRACE',
      '}': 'RBRACE',
      '(': 'LPAREN',
      ')': 'RPAREN',
      '[': 'LBRACKET',
      ']': 'RBRACKET',
      ';': 'SEMICOLON',
      ',': 'COMMA',
      '.': 'DOT',
      '\\': 'BACKSLASH',
    };

    let singleType: GscTokenType = singleMap[ch] ?? 'UNKNOWN';
    if (singleType === 'UNKNOWN' && '+-*/%=<>!&|^~?:'.includes(ch)) {
      singleType = 'OPERATOR';
    }

    tokens.push({
      type: singleType,
      lexeme: ch,
      line,
      column,
      startOffset: index,
      endOffset: index + 1,
    });
    index++;
    column++;
  }

  tokens.push({ type: 'EOF', lexeme: '', line, column, startOffset: length, endOffset: length });
  return { tokens, errors };
}
