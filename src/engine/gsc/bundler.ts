import { tokenizeGsc, type GscTokenType } from './lexer';
import type { GscFile } from './templates';

export interface GscBundleResult {
  outputCode: string;
  bundledFileNames: string[];
  uniqueIncludesCount: number;
  originalCharCount: number;
  finalCharCount: number;
}

export function bundleGscFiles(files: GscFile[], minify: boolean): GscBundleResult {
  const selected = [...files]
    .filter((f) => f.includeInBundle)
    .sort((a, b) => Number(b.isEntryPoint) - Number(a.isEntryPoint));

  if (selected.length === 0) {
    return {
      outputCode: '',
      bundledFileNames: [],
      uniqueIncludesCount: 0,
      originalCharCount: 0,
      finalCharCount: 0,
    };
  }

  const orderedIncludes = new Map<string, string>();
  const bodies: Array<{ name: string; body: string }> = [];
  let originalChars = 0;

  for (const file of selected) {
    originalChars += file.content.length;
    const bodyLines: string[] = [];

    for (const rawLine of file.content.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      const lower = trimmed.toLowerCase();
      if (lower.startsWith('#include') || lower.startsWith('#using_animtree')) {
        const normalized = trimmed.replace(/\s+/g, ' ').replace(/\//g, '\\').toLowerCase();
        if (!orderedIncludes.has(normalized)) {
          orderedIncludes.set(normalized, trimmed.replace(/\//g, '\\'));
        }
      } else {
        bodyLines.push(rawLine);
      }
    }

    bodies.push({ name: file.name, body: bodyLines.join('\n').trim() });
  }

  const chunks: string[] = [];

  if (!minify) {
    chunks.push('// ============================================================');
    chunks.push(`// T6 GSC Studio - Paquete compilado (${selected.length} archivos)`);
    chunks.push('// ============================================================\n');
  }

  if (orderedIncludes.size > 0) {
    for (const inc of orderedIncludes.values()) {
      chunks.push(inc);
    }
    chunks.push('');
  }

  for (const { name, body } of bodies) {
    if (!body) continue;
    if (minify) {
      chunks.push(minifyGscCode(body));
    } else {
      chunks.push(`// --- Archivo: ${name} ---`);
      chunks.push(body);
      chunks.push('');
    }
  }

  const output = chunks.join('\n').trim() + '\n';
  return {
    outputCode: output,
    bundledFileNames: selected.map((f) => f.name),
    uniqueIncludesCount: orderedIncludes.size,
    originalCharCount: originalChars,
    finalCharCount: output.length,
  };
}

export function minifyGscCode(code: string): string {
  const tokens = tokenizeGsc(code).tokens.filter(
    (t) =>
      t.type !== 'COMMENT_LINE' &&
      t.type !== 'COMMENT_BLOCK' &&
      t.type !== 'COMMENT_DEV' &&
      t.type !== 'NEWLINE' &&
      t.type !== 'EOF'
  );

  if (tokens.length === 0) return '';

  let out = '';
  let prevType: GscTokenType | null = null;
  let prevLexeme = '';

  for (const token of tokens) {
    if (token.type === 'DIRECTIVE') {
      if (out.length > 0 && !out.endsWith('\n')) out += '\n';
      out += token.lexeme + ' ';
      prevType = token.type;
      prevLexeme = token.lexeme;
      continue;
    }

    if (prevType !== null && needsSpaceBetween(prevType, prevLexeme, token.type, token.lexeme)) {
      out += ' ';
    }

    out += token.lexeme;
    prevType = token.type;
    prevLexeme = token.lexeme;
  }

  return out;
}

function needsSpaceBetween(
  prevType: GscTokenType,
  prevLexeme: string,
  nextType: GscTokenType,
  nextLexeme: string
): boolean {
  const isWord = (t: GscTokenType) => t === 'IDENTIFIER' || t === 'KEYWORD' || t === 'NUMBER';
  if (isWord(prevType) && isWord(nextType)) return true;
  if (prevType === 'KEYWORD' && (nextType === 'STRING' || nextType === 'ISTRING')) return true;

  if (prevType === 'OPERATOR' && nextType === 'OPERATOR') {
    if (
      (prevLexeme === '+' && nextLexeme === '+') ||
      (prevLexeme === '-' && nextLexeme === '-') ||
      (prevLexeme === '/' && nextLexeme === '*')
    ) {
      return true;
    }
  }
  return false;
}
