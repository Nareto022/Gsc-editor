import { tokenizeGsc, type GscToken } from './lexer';
import { parseGsc, type GscFunctionDecl } from './parser';
import { T6_ENGINE_BUILTINS } from './t6Registry';
import type { GscFile } from './templates';

export interface GscAsmResult {
  asmCode: string;
  functionCount: number;
  includeCount: number;
  animtreeCount: number;
}

export function generateT6GscAsm(files: GscFile[], outputName = 'mi_menu.gsc'): GscAsmResult {
  const selected = [...files]
    .filter((f) => f.includeInBundle)
    .sort((a, b) => Number(b.isEntryPoint) - Number(a.isEntryPoint));

  if (selected.length === 0) {
    return {
      asmCode: '; Selecciona al menos un archivo para generar el IR .gscasm\n',
      functionCount: 0,
      includeCount: 0,
      animtreeCount: 0,
    };
  }

  const includes = new Map<string, string>();
  const animtrees = new Set<string>();
  const parsedFiles: Array<{
    fileName: string;
    functions: GscFunctionDecl[];
    tokens: GscToken[];
  }> = [];

  for (const file of selected) {
    const lex = tokenizeGsc(file.content);
    const parsed = parseGsc(lex.tokens);

    for (const inc of parsed.includes) {
      const normalizedPath = inc.path.replace(/\//g, '\\').trim();
      const key = normalizedPath.toLowerCase();
      if (!includes.has(key)) {
        includes.set(key, normalizedPath);
      }
    }
    for (const anim of parsed.animtrees) {
      animtrees.add(anim.name);
    }

    parsedFiles.push({
      fileName: file.name,
      functions: parsed.functions,
      tokens: lex.tokens.filter(
        (t) => t.type !== 'COMMENT_LINE' && t.type !== 'COMMENT_BLOCK' && t.type !== 'COMMENT_DEV' && t.type !== 'EOF'
      ),
    });
  }

  const lines: string[] = [];
  lines.push('; ================================================================');
  lines.push('; T6 GSC Studio - Representacion Intermedia (.gscasm)');
  lines.push('; Compatible con convencion xensik/gsc-tool (-g t6 -s pc)');
  lines.push(`; Script destino: ${outputName}`);
  lines.push('; ================================================================');
  lines.push('');

  for (const inc of includes.values()) {
    lines.push(`%include ${inc};`);
  }
  for (const anim of animtrees) {
    lines.push(`%animtree "${anim}";`);
  }
  if (includes.size > 0 || animtrees.size > 0) {
    lines.push('');
  }

  let totalFunctions = 0;

  for (const parsedFile of parsedFiles) {
    if (parsedFile.functions.length === 0) continue;
    lines.push(`; --- Modulo fuente: ${parsedFile.fileName} ---`);

    for (const fn of parsedFile.functions) {
      totalFunctions++;
      const paramsSig = fn.params.join(', ');
      lines.push(`sub_${fn.name}(${paramsSig})`);
      lines.push('{');

      if (fn.params.length === 0) {
        lines.push('    OP_CheckClearParams');
      } else {
        lines.push(`    OP_CreateLocalVariables ${fn.params.join(', ')}`);
      }

      const fnTokens = parsedFile.tokens.filter(
        (t) => t.line >= fn.line && t.line <= fn.endLine && t.type !== 'NEWLINE'
      );

      let hasExplicitReturn = false;
      for (let i = 0; i < fnTokens.length; i++) {
        const tk = fnTokens[i];
        if (tk.type === 'ISTRING') {
          lines.push(`    OP_GetIString ${tk.lexeme}`);
        } else if (tk.type === 'KEYWORD') {
          const kw = tk.lexeme.toLowerCase();
          if (kw === 'wait') {
            const next = fnTokens[i + 1];
            const val = next ? next.lexeme : '0.05';
            lines.push(`    OP_GetFloat ${val}`);
            lines.push('    OP_Wait');
          } else if (kw === 'waittill') {
            lines.push('    OP_Waittill');
          } else if (kw === 'waittillframeend') {
            lines.push('    OP_WaittillFrameEnd');
          } else if (kw === 'endon') {
            lines.push('    OP_EndOn');
          } else if (kw === 'notify') {
            lines.push('    OP_Notify');
          } else if (kw === 'return') {
            hasExplicitReturn = true;
          }
        }
      }

      for (const call of fn.calls) {
        const lowerName = call.name.toLowerCase();
        const isBuiltin = T6_ENGINE_BUILTINS.has(lowerName);
        if (call.callKind === 'POINTER') {
          lines.push(`    OP_GetLocalFunction ::${call.name}`);
        } else if (call.callKind === 'NAMESPACE' && call.namespace) {
          if (call.isThreaded) {
            lines.push(`    OP_ScriptFarThreadCall ${call.namespace}::${call.name}`);
          } else {
            lines.push(`    OP_ScriptFarFunctionCall ${call.namespace}::${call.name}`);
          }
        } else if (call.callKind === 'THREAD') {
          lines.push(`    OP_ScriptThreadCall ${call.name}`);
        } else if (call.callKind === 'METHOD') {
          lines.push(`    ${isBuiltin ? 'OP_CallBuiltinMethod' : 'OP_ScriptMethodCall'} ${call.name}`);
        } else {
          lines.push(`    ${isBuiltin ? 'OP_CallBuiltin' : 'OP_ScriptFunctionCall'} ${call.name}`);
        }
      }

      lines.push(hasExplicitReturn ? '    OP_Return' : '    OP_End');
      lines.push('}');
      lines.push('');
    }
  }

  return {
    asmCode: lines.join('\n').trimEnd() + '\n',
    functionCount: totalFunctions,
    includeCount: includes.size,
    animtreeCount: animtrees.size,
  };
}
