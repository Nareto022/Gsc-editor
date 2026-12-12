export type GscToolMode = 'comp' | 'decomp' | 'disasm';

export type ParsedTerminalCommand =
  | { kind: 'EMPTY' }
  | { kind: 'HELP' }
  | { kind: 'CLEAR' }
  | { kind: 'LS' }
  | { kind: 'PWD' }
  | { kind: 'CAT'; target: string }
  | { kind: 'INSPECT'; target: string }
  | {
      kind: 'GSC_TOOL';
      mode: GscToolMode;
      target: string;
      outputTarget?: string;
      game: string;
      system: string;
      isClient: boolean;
      fixup: boolean;
    }
  | { kind: 'ERROR'; message: string };

export function tokenizeTerminalCommand(input: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (/\s/.test(ch)) {
      if (current) {
        tokens.push(current);
        current = '';
      }
      continue;
    }
    current += ch;
  }

  if (current) {
    tokens.push(current);
  }
  return tokens;
}

export function parseTerminalCommand(rawLine: string): ParsedTerminalCommand {
  const trimmed = rawLine.trim();
  if (!trimmed) return { kind: 'EMPTY' };

  const tokens = tokenizeTerminalCommand(trimmed);
  if (tokens.length === 0) return { kind: 'EMPTY' };

  const cmd = tokens[0].toLowerCase();
  if (cmd === 'help' || cmd === '?') return { kind: 'HELP' };
  if (cmd === 'clear' || cmd === 'cls') return { kind: 'CLEAR' };
  if (cmd === 'ls' || cmd === 'dir') return { kind: 'LS' };
  if (cmd === 'pwd') return { kind: 'PWD' };

  if (cmd === 'cat') {
    if (!tokens[1]) return { kind: 'ERROR', message: 'Uso: cat <archivo.gsc>' };
    return { kind: 'CAT', target: tokens[1] };
  }

  if (cmd === 'inspect' || cmd === 'info') {
    if (!tokens[1]) return { kind: 'ERROR', message: 'Uso: inspect <archivo.gsc>' };
    return { kind: 'INSPECT', target: tokens[1] };
  }

  if (cmd === 'gsc-tool' || cmd === './gsc-tool' || cmd === 't6-gsc-cli' || cmd === 'gsc') {
    let modeRaw = '';
    let game = 't6';
    let system = 'pc';
    let inputFile = '';
    let outputFile: string | undefined;
    let isClient = false;
    let fixup = true;
    const positional: string[] = [];

    for (let i = 1; i < tokens.length; i++) {
      const tk = tokens[i];
      const lower = tk.toLowerCase();
      if ((lower === '-m' || lower === '--mode') && tokens[i + 1]) {
        modeRaw = tokens[++i].toLowerCase();
      } else if ((lower === '-g' || lower === '--game') && tokens[i + 1]) {
        game = tokens[++i].toLowerCase();
      } else if ((lower === '-s' || lower === '--system') && tokens[i + 1]) {
        system = tokens[++i].toLowerCase();
      } else if ((lower === '-i' || lower === '--input') && tokens[i + 1]) {
        inputFile = tokens[++i];
      } else if ((lower === '-o' || lower === '--output') && tokens[i + 1]) {
        outputFile = tokens[++i];
      } else if (lower === '--client' || lower === '-c') {
        isClient = true;
      } else if (lower === '--nofixup') {
        fixup = false;
      } else if (!tk.startsWith('-')) {
        positional.push(tk);
      }
    }

    let mode: GscToolMode | null = null;
    if (modeRaw === 'comp' || modeRaw === 'compile') mode = 'comp';
    else if (modeRaw === 'decomp' || modeRaw === 'decompile') mode = 'decomp';
    else if (modeRaw === 'disasm' || modeRaw === 'disassemble') mode = 'disasm';

    if (!mode) {
      return {
        kind: 'ERROR',
        message: 'Falta el modo (-m decomp | comp | disasm). Ejemplo: gsc-tool -m decomp -g t6 -s pc archivo.gsc',
      };
    }

    const target = inputFile || positional[0] || '';
    if (!target) {
      return {
        kind: 'ERROR',
        message: `Falta el archivo de entrada. Ejemplo: gsc-tool -m ${mode} -g t6 -s pc mi_menu.gsc`,
      };
    }

    return {
      kind: 'GSC_TOOL',
      mode,
      target,
      outputTarget: outputFile,
      game,
      system,
      isClient: isClient || target.toLowerCase().includes('.csc'),
      fixup,
    };
  }

  return {
    kind: 'ERROR',
    message: `Comando no reconocido: '${tokens[0]}'. Escribe 'help' para ver los comandos disponibles.`,
  };
}
