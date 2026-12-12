import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Terminal as TerminalIcon,
  Play,
  Upload,
  Trash2,
  Download,
  FileCode2,
  Cpu,
} from 'lucide-react';
import { inspectT6BinaryGsc } from '../engine/gsc/gscObj';
import { parseTerminalCommand } from '../engine/gsc/terminalCommand';
import { getPlutoniumSubfolder, type GscFile, type T6GameMode } from '../engine/gsc/templates';

export interface TerminalEntry {
  id: string;
  kind: 'command' | 'info' | 'success' | 'error' | 'output';
  text: string;
  outputFile?: {
    name: string;
    bytes: Uint8Array;
    isBinary: boolean;
    fileId?: string;
  };
}

interface TerminalPanelProps {
  files: GscFile[];
  gameMode: T6GameMode;
  rawBinaryCache: Record<string, Uint8Array>;
  compilerAvailable: boolean;
  compilerEngine: string;
  onRegisterUploadedFile: (
    name: string,
    bytes: Uint8Array,
    isBinary: boolean,
    summaryText: string,
    decodedText?: string
  ) => { fileId: string; normalizedName: string };
  onSaveDecompiledFile: (name: string, sourceCode: string) => string;
  onOpenInEditor: (fileId: string) => void;
  onNotify: (msg: string) => void;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export const TerminalPanel: React.FC<TerminalPanelProps> = ({
  files,
  gameMode,
  rawBinaryCache,
  compilerAvailable,
  compilerEngine,
  onRegisterUploadedFile,
  onSaveDecompiledFile,
  onOpenInEditor,
  onNotify,
}) => {
  const [selectedTarget, setSelectedTarget] = useState<string>(files[0]?.name ?? 'mi_menu.gsc');
  const [commandInput, setCommandInput] = useState<string>(
    `gsc-tool -m decomp -g t6 -s pc ${files[0]?.name ?? 'mi_menu.gsc'}`
  );
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState<number>(-1);
  const [isRunning, setIsRunning] = useState(false);
  const [entries, setEntries] = useState<TerminalEntry[]>(() => [
    {
      id: 'welcome_1',
      kind: 'info',
      text: `Terminal T6 GSC (${compilerAvailable ? `${compilerEngine} activo` : 'modo inspección offline'}). Escribe 'help' o sube un .gsc para ejecutar gsc-tool sin salir de la app.`,
    },
  ]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const outputEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (files.length > 0 && !files.some((f) => f.name === selectedTarget || f.relativePath === selectedTarget)) {
      setSelectedTarget(files[0].name);
    }
  }, [files, selectedTarget]);

  useEffect(() => {
    outputEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [entries]);

  const subfolder = useMemo(() => getPlutoniumSubfolder(gameMode), [gameMode]);

  const appendEntry = (entry: Omit<TerminalEntry, 'id'>) => {
    setEntries((prev) => [...prev, { ...entry, id: `term_${Date.now()}_${Math.random()}` }]);
  };

  const resolveWorkspaceFile = (rawTarget: string): GscFile | undefined => {
    const clean = rawTarget.trim().replace(/\\/g, '/').replace(/^\.\//, '');
    const lower = clean.toLowerCase();
    const base = lower.split('/').pop() ?? lower;
    return (
      files.find((f) => (f.relativePath ?? '').toLowerCase() === lower) ||
      files.find((f) => f.name.toLowerCase() === lower) ||
      files.find((f) => f.name.toLowerCase() === base)
    );
  };

  const downloadOutputBytes = (name: string, bytes: Uint8Array, isBinary: boolean) => {
    const copy = new Uint8Array(bytes.length);
    copy.set(bytes);
    const blob = new Blob([copy.buffer], {
      type: isBinary ? 'application/octet-stream' : 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleUploadFile = async (file: File) => {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const info = inspectT6BinaryGsc(bytes, file.name);
      const decoded = info.isCompiledBinary ? undefined : new TextDecoder('utf-8').decode(bytes);
      const { normalizedName } = onRegisterUploadedFile(
        file.name,
        bytes,
        info.isCompiledBinary,
        info.summaryText,
        decoded
      );
      setSelectedTarget(normalizedName);
      const suggestedCmd = info.isCompiledBinary
        ? `gsc-tool -m decomp -g t6 -s pc ${normalizedName}`
        : `gsc-tool -m comp -g t6 -s pc ${subfolder}/${normalizedName}`;
      setCommandInput(suggestedCmd);

      appendEntry({
        kind: 'info',
        text: `Archivo cargado en workspace: ${normalizedName} (${(bytes.length / 1024).toFixed(1)} KB)\n${info.summaryText}`,
      });
    } catch {
      appendEntry({
        kind: 'error',
        text: `Error al leer '${file.name}'.`,
      });
    }
  };

  const executeCommand = async (rawCmd: string) => {
    const cmdLine = rawCmd.trim();
    if (!cmdLine || isRunning) return;

    setHistory((prev) => [cmdLine, ...prev.filter((c) => c !== cmdLine)].slice(0, 30));
    setHistoryIdx(-1);
    appendEntry({ kind: 'command', text: `$ ${cmdLine}` });

    const parsed = parseTerminalCommand(cmdLine);

    if (parsed.kind === 'EMPTY') return;
    if (parsed.kind === 'CLEAR') {
      setEntries([]);
      return;
    }

    if (parsed.kind === 'HELP') {
      appendEntry({
        kind: 'info',
        text: [
          'Comandos compatibles con Termux / xensik gsc-tool:',
          '  gsc-tool -m decomp -g t6 -s pc <archivo.gsc>   Descompila binario GSC_OBJ a código fuente',
          '  gsc-tool -m comp -g t6 -s pc <archivo.gsc>     Compila código fuente a bytecode GSC_OBJ v6',
          '  gsc-tool -m disasm -g t6 -s pc <archivo.gsc>   Desensambla opcodes e IR del binario',
          '  inspect <archivo.gsc>                          Muestra cabecera GSC_OBJ, CRC, cseg y strings',
          '  ls                                             Lista archivos cargados en el proyecto',
          '  cat <archivo.gsc>                              Muestra las primeras líneas del archivo',
          '  clear                                          Limpia la consola',
        ].join('\n'),
      });
      return;
    }

    if (parsed.kind === 'PWD') {
      appendEntry({ kind: 'output', text: `/workspace/${subfolder}` });
      return;
    }

    if (parsed.kind === 'LS') {
      const listText = files
        .map((f) => {
          const bin = rawBinaryCache[f.id];
          const sizeLabel = bin ? `${bin.length} B (binario)` : `${f.content.length} B (texto)`;
          return `- ${f.relativePath || f.name}   [${sizeLabel}]`;
        })
        .join('\n');
      appendEntry({ kind: 'output', text: listText || '(Sin archivos en el workspace)' });
      return;
    }

    if (parsed.kind === 'CAT') {
      const found = resolveWorkspaceFile(parsed.target);
      if (!found) {
        appendEntry({
          kind: 'error',
          text: `cat: '${parsed.target}': No existe en el workspace. Usa 'ls' o sube el archivo arriba.`,
        });
        return;
      }
      const previewLines = found.content.split('\n').slice(0, 80).join('\n');
      appendEntry({ kind: 'output', text: previewLines });
      return;
    }

    if (parsed.kind === 'INSPECT') {
      const found = resolveWorkspaceFile(parsed.target);
      if (!found) {
        appendEntry({
          kind: 'error',
          text: `inspect: '${parsed.target}': Archivo no encontrado en el workspace.`,
        });
        return;
      }
      const bytes = rawBinaryCache[found.id] ?? new TextEncoder().encode(found.content);
      const info = inspectT6BinaryGsc(bytes, found.name);
      const extraStrings =
        info.previewStrings.length > 0 ? `\nStrings: ${info.previewStrings.join(', ')}` : '';
      appendEntry({
        kind: 'info',
        text: `${info.summaryText}\nMagic: ${info.magicHex}${extraStrings}`,
      });
      return;
    }

    if (parsed.kind === 'ERROR') {
      appendEntry({ kind: 'error', text: parsed.message });
      return;
    }

    // GSC_TOOL execution
    const found = resolveWorkspaceFile(parsed.target);
    if (!found) {
      appendEntry({
        kind: 'error',
        text: `No se encontró '${parsed.target}' en el proyecto. Súbelo con el botón "Subir .gsc / .txt" o revisa 'ls'.`,
      });
      return;
    }

    if (!compilerAvailable) {
      appendEntry({
        kind: 'error',
        text: 'El binario del compilador/descompilador (xensik/gsc-tool) no está disponible en este servidor. Inicia la app con el servidor Node/Express o usa el APK Android con NDK.',
      });
      return;
    }

    setIsRunning(true);
    try {
      if (parsed.mode === 'comp') {
        if (rawBinaryCache[found.id] && found.content.startsWith('// Archivo binario compilado')) {
          appendEntry({
            kind: 'error',
            text: `'${found.name}' ya es bytecode compilado sin código fuente editable.`,
          });
          return;
        }
        const scriptPath = parsed.target.includes('/') ? parsed.target : `${subfolder}/${found.name}`;
        const headers: Record<string, string> = {};
        for (const f of files) {
          const clean = f.name.replace(/\\/g, '/');
          headers[clean] = f.content;
          headers[`${subfolder}/${clean}`] = f.content;
        }
        const res = await fetch('/api/compile-gsc', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            scriptPath,
            sourceCode: found.content,
            isClient: parsed.isClient,
            headers,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          byteLength?: number;
          bytecodeBase64?: string;
          cliOutput?: string;
          error?: string;
        };

        if (!res.ok || !data.ok || !data.bytecodeBase64) {
          appendEntry({
            kind: 'error',
            text: `gsc-tool (compile) falló:\n${data.error || 'Error desconocido al compilar.'}`,
          });
          return;
        }

        const outBytes = base64ToBytes(data.bytecodeBase64);
        const outName = parsed.outputTarget || found.name;
        appendEntry({
          kind: 'success',
          text: `${data.cliOutput ? `${data.cliOutput}\n` : ''}Compilado OK (${outBytes.length} B) -> ${scriptPath}`,
          outputFile: {
            name: outName,
            bytes: outBytes,
            isBinary: true,
          },
        });
        onNotify(`Terminal: '${outName}' compilado (${outBytes.length} B).`);
        return;
      }

      // decomp or disasm
      const rawBytes = rawBinaryCache[found.id];
      if (!rawBytes) {
        appendEntry({
          kind: 'error',
          text: `'${found.name}' está en texto fuente legible, no en bytecode binario compilado. Si quieres compilarlo, usa: gsc-tool -m comp -g t6 -s pc ${subfolder}/${found.name}`,
        });
        return;
      }

      const info = inspectT6BinaryGsc(rawBytes, found.name);
      const res = await fetch('/api/decompile-gsc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bytecodeBase64: bytesToBase64(rawBytes),
          mode: parsed.mode === 'disasm' ? 'disasm' : 'decompile',
          isClient: parsed.isClient,
          fixup: parsed.fixup,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        sourceCode?: string;
        cliOutput?: string;
        error?: string;
      };

      if (!res.ok || !data.ok || typeof data.sourceCode !== 'string') {
        const isGscStudioProtected =
          (info.scriptName ?? '').toLowerCase().includes('_imcsx_gsc_studio') || info.csegSize === 0;
        const hint = isGscStudioProtected
          ? `\n\nDiagnóstico de cabecera: ${info.summaryText}\nNota: Este archivo fue compilado con GSC Studio (iMCSx) con CRC/cseg alterados o protección anti-descompilado, por lo que xensik/gsc-tool no puede reconstruir su código fuente.`
          : '';
        appendEntry({
          kind: 'error',
          text: `gsc-tool (${parsed.mode}) devolvió error:\n${data.error || 'No se pudo procesar el binario.'}${hint}`,
        });
        return;
      }

      if (parsed.mode === 'disasm') {
        const asmName = parsed.outputTarget || found.name.replace(/\.gsc$/i, '.gscasm');
        const preview = data.sourceCode.split('\n').slice(0, 120).join('\n');
        appendEntry({
          kind: 'success',
          text: `Desensamblado OK (${data.sourceCode.length} B):\n${preview}${
            data.sourceCode.split('\n').length > 120 ? '\n... (descarga el archivo para ver todo)' : ''
          }`,
          outputFile: {
            name: asmName,
            bytes: new TextEncoder().encode(data.sourceCode),
            isBinary: false,
          },
        });
        return;
      }

      const outName = parsed.outputTarget || `decomp_${found.name.replace(/^_+/, '')}`;
      const newFileId = onSaveDecompiledFile(outName, data.sourceCode);
      const lineCount = data.sourceCode.split('\n').length;
      const preview = data.sourceCode.split('\n').slice(0, 45).join('\n');
      appendEntry({
        kind: 'success',
        text: `${data.cliOutput ? `${data.cliOutput}\n` : ''}Descompilado OK (${lineCount} líneas, ${data.sourceCode.length} B) -> '${outName}'\n\n${preview}${
          lineCount > 45 ? '\n... (abre en Editor o descarga para ver completo)' : ''
        }`,
        outputFile: {
          name: outName,
          bytes: new TextEncoder().encode(data.sourceCode),
          isBinary: false,
          fileId: newFileId,
        },
      });
      onNotify(`Descompilado '${outName}' cargado en el proyecto.`);
    } catch {
      appendEntry({
        kind: 'error',
        text: 'Error de conexión con /api/decompile-gsc o /api/compile-gsc.',
      });
    } finally {
      setIsRunning(false);
    }
  };

  const runPreset = (mode: 'decomp' | 'comp' | 'disasm' | 'inspect') => {
    const target = selectedTarget || files[0]?.name || 'mi_menu.gsc';
    const cmd =
      mode === 'inspect'
        ? `inspect ${target}`
        : mode === 'comp'
        ? `gsc-tool -m comp -g t6 -s pc ${target.includes('/') ? target : `${subfolder}/${target}`}`
        : `gsc-tool -m ${mode} -g t6 -s pc ${target}`;
    setCommandInput(cmd);
    void executeCommand(cmd);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-[#F9FAFB]">Terminal gsc-tool (Sin Termux)</h2>
          <p className="text-xs text-[#9CA3AF] mt-1">
            Ejecuta <code className="text-[#E5E7EB]">gsc-tool -m decomp</code>,{' '}
            <code className="text-[#E5E7EB]">-m comp</code> y <code className="text-[#E5E7EB]">-m disasm</code> directo
            sobre archivos del proyecto o binarios subidos.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono text-[#9CA3AF]">
          <Cpu className="w-4 h-4 text-[#38BDF8]" />
          <span>{compilerAvailable ? compilerEngine : 'Solo inspección offline'}</span>
        </div>
      </div>

      {/* Toolbar */}
      <div className="p-3 bg-[#111827] border border-[#1F2937] rounded-lg flex flex-wrap items-center gap-2">
        <select
          value={selectedTarget}
          onChange={(e) => setSelectedTarget(e.target.value)}
          className="px-2.5 py-1.5 text-xs font-mono bg-[#0B0F17] border border-[#374151] rounded text-[#E5E7EB] focus:outline-none focus:border-[#38BDF8]"
        >
          {files.map((f) => (
            <option key={f.id} value={f.name}>
              {f.relativePath || f.name} {rawBinaryCache[f.id] ? '(binario)' : '(fuente)'}
            </option>
          ))}
        </select>

        <input
          ref={fileInputRef}
          type="file"
          accept=".gsc,.txt,.gsh,.gscbin,.csc"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void handleUploadFile(f);
          }}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#E5E7EB] bg-[#1F2937] hover:bg-[#374151] border border-[#38BDF8]/40 rounded transition-colors cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5 text-[#38BDF8]" />
          Subir .gsc / .txt
        </button>

        <button
          type="button"
          disabled={isRunning}
          onClick={() => runPreset('decomp')}
          className="px-3 py-1.5 text-xs font-semibold text-[#0B0F17] bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 rounded transition-colors cursor-pointer"
        >
          Descompilar (-m decomp)
        </button>

        <button
          type="button"
          disabled={isRunning}
          onClick={() => runPreset('comp')}
          className="px-3 py-1.5 text-xs font-semibold text-[#0B0F17] bg-[#38BDF8] hover:bg-[#0EA5E9] disabled:opacity-50 rounded transition-colors cursor-pointer"
        >
          Compilar (-m comp)
        </button>

        <button
          type="button"
          disabled={isRunning}
          onClick={() => runPreset('disasm')}
          className="px-3 py-1.5 text-xs font-medium text-[#E5E7EB] bg-[#1F2937] hover:bg-[#374151] border border-[#374151] rounded transition-colors cursor-pointer"
        >
          Desensamblar (-m disasm)
        </button>

        <button
          type="button"
          disabled={isRunning}
          onClick={() => runPreset('inspect')}
          className="px-3 py-1.5 text-xs font-medium text-[#E5E7EB] bg-[#1F2937] hover:bg-[#374151] border border-[#374151] rounded transition-colors cursor-pointer"
        >
          Inspeccionar
        </button>

        <button
          type="button"
          onClick={() => setEntries([])}
          className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#9CA3AF] hover:text-[#F9FAFB] cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Limpiar
        </button>
      </div>

      {/* Console Output */}
      <div className="bg-[#080B11] border border-[#1F2937] rounded-lg overflow-hidden">
        <div className="px-4 py-2 bg-[#111827] border-b border-[#1F2937] flex items-center justify-between text-xs text-[#9CA3AF]">
          <span className="inline-flex items-center gap-2 font-mono">
            <TerminalIcon className="w-3.5 h-3.5 text-[#38BDF8]" />
            t6-gsc-terminal · /workspace/{subfolder}
          </span>
          <span className="font-mono">{files.length} archivo(s)</span>
        </div>

        <div className="h-[400px] overflow-y-auto p-4 space-y-3 font-mono text-xs leading-relaxed">
          {entries.length === 0 ? (
            <div className="text-[#6B7280]">Terminal limpia. Escribe &apos;help&apos; o usa un botón superior.</div>
          ) : (
            entries.map((entry) => {
              const colorClass =
                entry.kind === 'command'
                  ? 'text-[#38BDF8] font-semibold'
                  : entry.kind === 'error'
                  ? 'text-[#FCA5A5]'
                  : entry.kind === 'success'
                  ? 'text-[#4ADE80]'
                  : entry.kind === 'info'
                  ? 'text-[#FCD34D]'
                  : 'text-[#E5E7EB]';

              return (
                <div key={entry.id} className="space-y-2">
                  <pre className={`whitespace-pre-wrap break-words ${colorClass}`}>{entry.text}</pre>
                  {entry.outputFile && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {entry.outputFile.fileId && (
                        <button
                          type="button"
                          onClick={() => onOpenInEditor(entry.outputFile!.fileId!)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-sans font-medium text-[#0B0F17] bg-[#F97316] hover:bg-[#EA580C] rounded cursor-pointer"
                        >
                          <FileCode2 className="w-3.5 h-3.5" />
                          Abrir en Editor
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          downloadOutputBytes(
                            entry.outputFile!.name,
                            entry.outputFile!.bytes,
                            entry.outputFile!.isBinary
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-sans font-medium text-[#E5E7EB] bg-[#1F2937] hover:bg-[#374151] border border-[#374151] rounded cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#38BDF8]" />
                        Descargar {entry.outputFile.name}
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={outputEndRef} />
        </div>

        {/* Prompt Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void executeCommand(commandInput);
          }}
          className="flex items-center gap-2 px-3 py-2.5 bg-[#0B0F17] border-t border-[#1F2937]"
        >
          <span className="font-mono text-xs text-[#F97316] font-bold shrink-0">$</span>
          <input
            type="text"
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp' && history.length > 0) {
                e.preventDefault();
                const next = Math.min(historyIdx + 1, history.length - 1);
                setHistoryIdx(next);
                setCommandInput(history[next]);
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                const next = historyIdx - 1;
                if (next < 0) {
                  setHistoryIdx(-1);
                  setCommandInput('');
                } else {
                  setHistoryIdx(next);
                  setCommandInput(history[next]);
                }
              }
            }}
            placeholder="gsc-tool -m decomp -g t6 -s pc archivo.gsc"
            className="flex-1 bg-transparent font-mono text-xs text-[#F9FAFB] placeholder-[#6B7280] focus:outline-none"
          />
          <button
            type="submit"
            disabled={isRunning || !commandInput.trim()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B0F17] bg-[#4ADE80] hover:bg-[#22C55E] disabled:opacity-50 rounded transition-colors cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            {isRunning ? 'Ejecutando...' : 'Ejecutar'}
          </button>
        </form>
      </div>
    </div>
  );
};
