import { tokenizeGsc } from './lexer';
import { parseGsc, type GscParseResult } from './parser';
import {
  isProtectedT6BaseScript,
  normalizeIncludePath,
  T6_ENGINE_BUILTINS,
  T6_INCLUDE_REQUIRED_FUNCTIONS,
} from './t6Registry';

export type IssueSeverity = 'ERROR' | 'WARNING';

export interface ValidationIssue {
  fileName: string;
  severity: IssueSeverity;
  code: string;
  message: string;
  line: number;
  column: number;
  suggestion?: string;
}

export interface GscValidationReport {
  issues: ValidationIssue[];
  parseResult: GscParseResult;
  errorCount: number;
  warningCount: number;
}

export function validateGscFile(
  fileName: string,
  source: string,
  externalDefinedFunctions: Set<string> = new Set(),
  externalIncludes: Set<string> = new Set(),
  isEntryFile = false
): GscValidationReport {
  const issues: ValidationIssue[] = [];

  if (isProtectedT6BaseScript(fileName)) {
    issues.push({
      fileName,
      severity: 'ERROR',
      code: 'STOCK_SCRIPT_CONFLICT',
      message: `El nombre '${fileName}' sobrescribe un script nativo de Black Ops II y puede causar 'unhandled error for opcode 83' en T6Requiem.`,
      line: 1,
      column: 1,
      suggestion: "Renombra el archivo a un nombre propio (ej. 'mi_menu.gsc' o 'main.gsc') en lugar de reemplazar '_hud_util.gsc' u otro script del juego.",
    });
  }

  const lexResult = tokenizeGsc(source);
  for (const err of lexResult.errors) {
    issues.push({
      fileName,
      severity: 'ERROR',
      code: 'LEX_ERROR',
      message: err.message,
      line: err.line,
      column: err.column,
    });
  }

  const parseResult = parseGsc(lexResult.tokens);
  for (const syn of parseResult.syntaxIssues) {
    issues.push({
      fileName,
      severity: syn.isError ? 'ERROR' : 'WARNING',
      code: syn.code,
      message: syn.message,
      line: syn.line,
      column: syn.column,
      suggestion: syn.suggestion,
    });
  }

  const localDefined = new Set<string>();
  for (const fn of parseResult.functions) {
    const lower = fn.name.toLowerCase();
    if (localDefined.has(lower)) {
      issues.push({
        fileName,
        severity: 'ERROR',
        code: 'DUPLICATE_FUNCTION',
        message: `La función '${fn.name}' está declarada más de una vez en este archivo.`,
        line: fn.line,
        column: fn.column,
        suggestion: 'Renombra o elimina la declaración duplicada.',
      });
    } else {
      localDefined.add(lower);
    }
  }

  const allDefined = new Set<string>([...localDefined]);
  externalDefinedFunctions.forEach((f) => allDefined.add(f.toLowerCase()));

  const normalizedIncludes = new Set<string>(
    parseResult.includes.map((inc) => normalizeIncludePath(inc.path))
  );
  externalIncludes.forEach((inc) => normalizedIncludes.add(normalizeIncludePath(inc)));

  if (isEntryFile && !localDefined.has('init') && !localDefined.has('main')) {
    issues.push({
      fileName,
      severity: 'WARNING',
      code: 'MISSING_ENTRY_INIT',
      message: "El archivo principal no define una función 'init()' o 'main()'.",
      line: 1,
      column: 1,
      suggestion: "Agrega 'init() { level thread onPlayerConnect(); }' para iniciar tu mod menú en T6.",
    });
  }

  const allCalls = [...parseResult.functions.flatMap((f) => f.calls), ...parseResult.topLevelCalls];
  for (const call of allCalls) {
    const lowerName = call.name.toLowerCase();
    if (call.namespace !== null) continue;

    const requiredIncludes = T6_INCLUDE_REQUIRED_FUNCTIONS[lowerName];
    if (requiredIncludes) {
      const hasInclude = requiredIncludes.some((req) => normalizedIncludes.has(normalizeIncludePath(req)));
      if (!hasInclude) {
        const primary = requiredIncludes[0];
        issues.push({
          fileName,
          severity: 'ERROR',
          code: 'MISSING_INCLUDE',
          message: `La función '${call.name}' requiere '#include ${primary};'.`,
          line: call.line,
          column: call.column,
          suggestion: `Agrega '#include ${primary};' al inicio del archivo.`,
        });
      }
      continue;
    }

    if (T6_ENGINE_BUILTINS.has(lowerName) || allDefined.has(lowerName)) {
      continue;
    }

    const kind = call.isPointerReference ? "referenciada con '::'" : 'llamada';
    issues.push({
      fileName,
      severity: 'ERROR',
      code: 'UNDEFINED_FUNCTION',
      message: `La función '${call.name}' es ${kind} pero no está definida ni es nativa de T6.`,
      line: call.line,
      column: call.column,
      suggestion: `Define '${call.name}() { ... }' o verifica si olvidaste un #include.`,
    });
  }

  const hasWaitLoop = /(for\s*\(\s*;\s*;\s*\)|while\s*\()/.test(source);
  for (const fn of parseResult.functions) {
    const hasSetText = fn.calls.some((c) => c.name.toLowerCase() === 'settext');
    if (hasSetText && hasWaitLoop && fn.name.toLowerCase().includes('loop')) {
      issues.push({
        fileName,
        severity: 'WARNING',
        code: 'T6_OVERFLOW_RISK',
        message: `Posible riesgo de String Overflow en '${fn.name}' usando setText().`,
        line: fn.line,
        column: fn.column,
        suggestion: 'Evita llamar setText() en bucles continuos en T6; actualiza el HUD solo cuando cambie la opción.',
      });
    }
  }

  const lines = source.split(/\r?\n/);
  lines.forEach((lineText, idx) => {
    const lineNum = idx + 1;
    if (/^\s*#using_animtree\b/i.test(lineText)) {
      issues.push({
        fileName,
        severity: 'WARNING',
        code: 'T6_REQUIEM_ANIMTREE_RISK',
        message: 'La directiva #using_animtree puede fallar o lanzar error de opcode en T6Requiem si el animtree no existe en los archivos base.',
        line: lineNum,
        column: 1,
        suggestion: 'Evita #using_animtree en mod menús ligeros si buscas compatibilidad con T6Requiem 2.4.1.',
      });
    }
    const orMatches = lineText.match(/\|\|/g);
    if (orMatches && orMatches.length >= 3) {
      issues.push({
        fileName,
        severity: 'WARNING',
        code: 'T6_CHAINED_OR_RISK',
        message: 'Demasiados operadores "||" encadenados en una sola condición pueden corromper el bytecode en compiladores T6 antiguos.',
        line: lineNum,
        column: Math.max(1, lineText.indexOf('||') + 1),
        suggestion: 'Divide la condición en variables intermedias o compila con gsc-tool (-g t6 -s pc).',
      });
    }
  });

  issues.sort((a, b) => a.line - b.line || a.column - b.column);

  return {
    issues,
    parseResult,
    errorCount: issues.filter((i) => i.severity === 'ERROR').length,
    warningCount: issues.filter((i) => i.severity === 'WARNING').length,
  };
}

export function validateGscProject(
  files: Array<{ name: string; content: string; isEntryPoint: boolean }>
): Record<string, GscValidationReport> {
  const parsedMap = new Map<string, GscParseResult>();
  const projectFunctions = new Set<string>();
  const projectIncludes = new Set<string>();
  const functionOwners = new Map<string, string[]>();

  for (const file of files) {
    const parsed = parseGsc(tokenizeGsc(file.content).tokens);
    parsedMap.set(file.name, parsed);
    for (const fn of parsed.functions) {
      const lower = fn.name.toLowerCase();
      projectFunctions.add(lower);
      const owners = functionOwners.get(lower) ?? [];
      owners.push(file.name);
      functionOwners.set(lower, owners);
    }
    for (const inc of parsed.includes) {
      projectIncludes.add(normalizeIncludePath(inc.path));
    }
  }

  const reports: Record<string, GscValidationReport> = {};
  for (const file of files) {
    const base = validateGscFile(
      file.name,
      file.content,
      projectFunctions,
      projectIncludes,
      file.isEntryPoint
    );

    const crossFileWarnings: ValidationIssue[] = [];
    for (const fn of parsedMap.get(file.name)?.functions ?? []) {
      const owners = functionOwners.get(fn.name.toLowerCase()) ?? [];
      if (owners.length > 1) {
        const others = owners.filter((o) => o !== file.name).join(', ');
        crossFileWarnings.push({
          fileName: file.name,
          severity: 'WARNING',
          code: 'CROSS_FILE_DUPLICATE',
          message: `La función '${fn.name}' también existe en: ${others}.`,
          line: fn.line,
          column: fn.column,
          suggestion: 'Al empaquetar en un solo .gsc provocará error de función duplicada.',
        });
      }
    }

    const combined = [...base.issues, ...crossFileWarnings].sort(
      (a, b) => a.line - b.line || a.column - b.column
    );
    const totalErrors = combined.filter((i) => i.severity === 'ERROR').length;
    const totalWarnings = combined.filter((i) => i.severity === 'WARNING').length;
    reports[file.name] = {
      issues: combined.length > 300 ? combined.slice(0, 300) : combined,
      parseResult: base.parseResult,
      errorCount: totalErrors,
      warningCount: totalWarnings,
    };
  }

  return reports;
}
