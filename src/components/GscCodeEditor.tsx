import React, { useMemo, useRef, useEffect, useState } from 'react';
import { Plus, Upload, Wand2, X, AlertCircle, CheckCircle2, Zap, FolderInput } from 'lucide-react';
import { tokenizeGsc, type GscTokenType } from '../engine/gsc/lexer';
import { inspectT6BinaryGsc } from '../engine/gsc/gscObj';
import { isKnownT6Function } from '../engine/gsc/t6Registry';
import type { AutocompleteSuggestion } from '../engine/gsc/autocomplete';
import type { GscValidationReport } from '../engine/gsc/validator';
import {
  generateGscOption,
  getPlutoniumSubfolder,
  type GscFile,
  type T6GameMode,
  type T6OptionKind,
} from '../engine/gsc/templates';

export interface ImportedBatchItem {
  name: string;
  relativePath?: string;
  bytes: Uint8Array;
  isCompiledBinary: boolean;
  summaryText: string;
  textContent?: string;
  lineCount?: number;
}

interface GscCodeEditorProps {
  files: GscFile[];
  activeFile: GscFile;
  gameMode: T6GameMode;
  reportsByFile: Record<string, GscValidationReport>;
  suggestions: AutocompleteSuggestion[];
  autocompletePrefix: string;
  cursorPos: number;
  scrollToLine: number | null;
  onSelectFile: (id: string) => void;
  onAddFile: (name: string) => void;
  onDeleteFile: (id: string) => void;
  onImportFile: (name: string, content: string, lineCount?: number) => void;
  onImportBinary?: (name: string, bytes: Uint8Array, summaryText: string) => void;
  onImportBatch?: (items: ImportedBatchItem[], sourceLabel: string) => void;
  onNotify?: (message: string) => void;
  onChangeCode: (content: string, cursor: number) => void;
  onCursorChange?: (cursor: number) => void;
  onApplySuggestion: (suggestion: AutocompleteSuggestion) => void;
  onInsertOption: (addLine: string, fnBody: string) => void;
  onOpenValidator: () => void;
  onConsumeScroll: () => void;
}

const LARGE_FILE_CHAR_THRESHOLD = 75_000;
const LARGE_FILE_LINE_THRESHOLD = 2_500;
const LINE_HEIGHT_PX = 20;
const VISIBLE_GUTTER_ROWS = 48;

function getTokenColorClass(type: GscTokenType, nextType?: GscTokenType, lexeme?: string): string {
  switch (type) {
    case 'DIRECTIVE':
      return 'text-[#FB923C] font-semibold';
    case 'KEYWORD':
      return 'text-[#F87171] font-medium';
    case 'STRING':
      return 'text-[#93C5FD]';
    case 'ISTRING':
      return 'text-[#34D399]';
    case 'NUMBER':
      return 'text-[#60A5FA]';
    case 'COMMENT_LINE':
    case 'COMMENT_BLOCK':
    case 'COMMENT_DEV':
      return 'text-[#6B7280] italic';
    case 'OPERATOR':
    case 'DOUBLE_COLON':
      return 'text-[#38BDF8]';
    case 'IDENTIFIER':
      if (nextType === 'LPAREN' || (lexeme && isKnownT6Function(lexeme))) {
        return 'text-[#C084FC]';
      }
      return 'text-[#E5E7EB]';
    default:
      return 'text-[#E5E7EB]';
  }
}

function countLinesFast(src: string): number {
  if (!src) return 1;
  let count = 1;
  for (let i = 0; i < src.length; i++) {
    if (src.charCodeAt(i) === 10) count++;
  }
  return count;
}

export const GscCodeEditor: React.FC<GscCodeEditorProps> = ({
  files,
  activeFile,
  gameMode,
  reportsByFile,
  suggestions,
  cursorPos,
  scrollToLine,
  onSelectFile,
  onAddFile,
  onDeleteFile,
  onImportFile,
  onImportBinary,
  onImportBatch,
  onNotify,
  onChangeCode,
  onCursorChange,
  onApplySuggestion,
  onInsertOption,
  onOpenValidator,
  onConsumeScroll,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const [showNewModal, setShowNewModal] = useState(false);
  const [newFileName, setNewFileName] = useState('helpers.gsc');
  const [scrollTop, setScrollTop] = useState(0);

  const [showOptionModal, setShowOptionModal] = useState(false);
  const [optMenuId, setOptMenuId] = useState('Principal');
  const [optLabel, setOptLabel] = useState('Super Salto');
  const [optFunc, setOptFunc] = useState('toggleSuperJump');
  const [optKind, setOptKind] = useState<T6OptionKind>('TOGGLE');
  const [optExtra, setOptExtra] = useState('');

  const lineCount = useMemo(() => countLinesFast(activeFile.content), [activeFile.content]);
  const isLargeFile =
    activeFile.content.length > LARGE_FILE_CHAR_THRESHOLD || lineCount > LARGE_FILE_LINE_THRESHOLD;

  const activeReport = reportsByFile[activeFile.name];
  const errorLineSet = useMemo(() => {
    const s = new Set<number>();
    activeReport?.issues.forEach((i) => {
      if (i.severity === 'ERROR') s.add(i.line);
    });
    return s;
  }, [activeReport]);

  const warningLineSet = useMemo(() => {
    const s = new Set<number>();
    activeReport?.issues.forEach((i) => {
      if (i.severity === 'WARNING') s.add(i.line);
    });
    return s;
  }, [activeReport]);

  const totalErrors = useMemo(
    () => Object.values(reportsByFile).reduce((acc, r) => acc + r.errorCount, 0),
    [reportsByFile]
  );
  const totalWarnings = useMemo(
    () => Object.values(reportsByFile).reduce((acc, r) => acc + r.warningCount, 0),
    [reportsByFile]
  );

  // Build highlighted segments in O(N) only for normal-sized files
  const highlightedNodes = useMemo(() => {
    if (isLargeFile) return null;
    const src = activeFile.content;
    if (!src) return [<span key="empty"> </span>];

    const { tokens } = tokenizeGsc(src);
    const nodes: React.ReactNode[] = [];
    let lastIdx = 0;

    for (let i = 0; i < tokens.length; i++) {
      const tk = tokens[i];
      if (tk.type === 'EOF') break;
      if (tk.startOffset > lastIdx) {
        nodes.push(src.slice(lastIdx, tk.startOffset));
      }
      if (tk.endOffset > tk.startOffset) {
        let j = i + 1;
        while (j < tokens.length && tokens[j].type === 'NEWLINE') {
          j++;
        }
        const nextType = j < tokens.length ? tokens[j].type : undefined;
        const cls = getTokenColorClass(tk.type, nextType, tk.lexeme);
        nodes.push(
          <span key={`${tk.startOffset}-${i}`} className={cls}>
            {src.slice(tk.startOffset, tk.endOffset)}
          </span>
        );
        lastIdx = tk.endOffset;
      }
    }
    if (lastIdx < src.length) {
      nodes.push(src.slice(lastIdx));
    }
    if (src.endsWith('\n')) {
      nodes.push('\n ');
    }
    return nodes;
  }, [activeFile.content, isLargeFile]);

  // Virtualized gutter window so 30,000+ lines never freeze the DOM
  const firstVisibleLine = Math.max(1, Math.floor(scrollTop / LINE_HEIGHT_PX) - 4);
  const lastVisibleLine = Math.min(lineCount, firstVisibleLine + VISIBLE_GUTTER_ROWS);
  const topSpacerPx = (firstVisibleLine - 1) * LINE_HEIGHT_PX;
  const bottomSpacerPx = Math.max(0, (lineCount - lastVisibleLine) * LINE_HEIGHT_PX);

  const visibleGutterLines = useMemo(() => {
    const items: number[] = [];
    for (let ln = firstVisibleLine; ln <= lastVisibleLine; ln++) {
      items.push(ln);
    }
    return items;
  }, [firstVisibleLine, lastVisibleLine]);

  useEffect(() => {
    if (scrollToLine !== null && textareaRef.current) {
      const targetY = Math.max(0, (scrollToLine - 4) * LINE_HEIGHT_PX);
      textareaRef.current.scrollTop = targetY;
      setScrollTop(targetY);
      if (highlightRef.current) highlightRef.current.scrollTop = targetY;
      if (gutterRef.current) gutterRef.current.scrollTop = targetY;
      textareaRef.current.focus();
      onConsumeScroll();
    }
  }, [scrollToLine, onConsumeScroll]);

  const syncScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    setScrollTop(ta.scrollTop);
    if (highlightRef.current) {
      highlightRef.current.scrollTop = ta.scrollTop;
      highlightRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  };

  const insertSnippet = (snippet: string) => {
    const ta = textareaRef.current;
    const start = ta ? ta.selectionStart : cursorPos;
    const end = ta ? ta.selectionEnd : cursorPos;
    const next = activeFile.content.slice(0, start) + snippet + activeFile.content.slice(end);
    const nextCursor = start + snippet.length;
    onChangeCode(next, nextCursor);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const readImportedFileList = async (selected: File[], isFolder: boolean) => {
    const valid = selected.filter((f) => /\.(gsc|txt|gsh|gscbin|csc)$/i.test(f.name));
    if (valid.length === 0) {
      onNotify?.('No se encontraron archivos .gsc, .txt o .gsh en la selección.');
      return;
    }

    if (valid.length === 1 && !isFolder) {
      const file = valid[0];
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const inspection = inspectT6BinaryGsc(bytes, file.name);
        if (inspection.isCompiledBinary) {
          if (onImportBinary) {
            onImportBinary(file.name, bytes, inspection.summaryText);
          } else {
            onNotify?.(inspection.summaryText);
          }
          return;
        }
        const decoded = new TextDecoder('utf-8').decode(bytes);
        onImportFile(file.name, decoded, countLinesFast(decoded));
      } catch {
        onNotify?.(`No se pudo leer el archivo '${file.name}'.`);
      }
      return;
    }

    const batch: ImportedBatchItem[] = [];
    for (const file of valid) {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const inspection = inspectT6BinaryGsc(bytes, file.name);
        const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath?.trim();
        if (inspection.isCompiledBinary) {
          batch.push({
            name: file.name,
            relativePath: rel || undefined,
            bytes,
            isCompiledBinary: true,
            summaryText: inspection.summaryText,
          });
        } else {
          const decoded = new TextDecoder('utf-8').decode(bytes);
          batch.push({
            name: file.name,
            relativePath: rel || undefined,
            bytes,
            isCompiledBinary: false,
            summaryText: inspection.summaryText,
            textContent: decoded,
            lineCount: countLinesFast(decoded),
          });
        }
      } catch {
        // skip unreadable item
      }
    }

    if (batch.length === 0) {
      onNotify?.('No se pudo leer ningún archivo de la selección.');
      return;
    }

    if (onImportBatch) {
      const firstRel = batch[0]?.relativePath;
      const rootName = isFolder && firstRel ? firstRel.split('/')[0] || 'maps' : 'múltiples archivos';
      onImportBatch(batch, rootName);
    } else if (batch[0]?.textContent !== undefined) {
      onImportFile(batch[0].name, batch[0].textContent, batch[0].lineCount);
    }
  };

  const handleImportChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (selected.length === 0) return;
    await readImportedFileList(selected, false);
  };

  const handleFolderImportChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (selected.length === 0) return;
    await readImportedFileList(selected, true);
  };

  const quickTokens = ['{', '}', '(', ')', ';', '\\', '::', 'self ', 'thread ', 'wait 0.05;'];

  return (
    <div className="flex flex-col h-full min-h-[600px] bg-[#0B0F17] border border-[#1F2937] rounded-lg overflow-hidden">
      {/* File tabs + actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 bg-[#111827] border-b border-[#1F2937]">
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
          {files.map((file) => {
            const isSelected = file.id === activeFile.id;
            const errCount = reportsByFile[file.name]?.errorCount ?? 0;
            return (
              <div
                key={file.id}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-mono border transition-colors shrink-0 ${
                  isSelected
                    ? 'bg-[#1F2937] border-[#F97316]/60 text-[#F9FAFB]'
                    : 'bg-[#0B0F17] border-[#1F2937] text-[#9CA3AF] hover:text-[#E5E7EB]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectFile(file.id)}
                  className="whitespace-nowrap cursor-pointer"
                >
                  {file.name}
                </button>
                {errCount > 0 && (
                  <span className="text-[#EF4444] font-semibold tabular-nums" title={`${errCount} errores`}>
                    {errCount}
                  </span>
                )}
                {files.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Cerrar ${file.name}`}
                    onClick={() => onDeleteFile(file.id)}
                    className="text-[#6B7280] hover:text-[#E5E7EB] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".gsc,.txt,.gscbin,.gsh"
            onChange={handleImportChange}
            className="hidden"
          />
          <input
            ref={folderInputRef}
            type="file"
            multiple
            {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
            onChange={handleFolderImportChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#E5E7EB] bg-[#1F2937] hover:bg-[#374151] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Nuevo .gsc
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Importa uno o varios archivos .gsc / .txt sin copiar y pegar"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#E5E7EB] bg-[#1F2937] hover:bg-[#374151] border border-[#38BDF8]/40 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-[#38BDF8]" />
            Importar .gsc / .txt
          </button>
          <button
            type="button"
            onClick={() => folderInputRef.current?.click()}
            title="Selecciona la carpeta 'maps' descargada para cargar todos sus .gsc juntos"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#E5E7EB] bg-[#1F2937] hover:bg-[#374151] border border-[#A78BFA]/45 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderInput className="w-3.5 h-3.5 text-[#A78BFA]" />
            Carpeta maps/
          </button>
          <button
            type="button"
            onClick={() => setShowOptionModal(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#0B0F17] bg-[#F97316] hover:bg-[#EA580C] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5" />
            Añadir opción
          </button>
        </div>
      </div>

      {/* Diagnostic summary strip + large-file badge */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 bg-[#0F141F] border-b border-[#1F2937] text-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenValidator}
            className="flex items-center gap-2 text-left hover:underline cursor-pointer"
          >
            {totalErrors > 0 ? (
              <>
                <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
                <span className="text-[#F87171] font-medium tabular-nums">
                  {totalErrors} errores · {totalWarnings} avisos (ver diagnóstico)
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                <span className="text-[#4ADE80] font-medium tabular-nums">
                  Sintaxis válida · {totalWarnings} avisos
                </span>
              </>
            )}
          </button>

          {isLargeFile && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#0284C7]/15 border border-[#38BDF8]/40 text-[#7DD3FC] rounded text-[11px] font-medium">
              <Zap className="w-3 h-3" />
              Modo archivo grande activo (anti-cuelgue)
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 text-[#9CA3AF] font-mono tabular-nums">
          <span>{lineCount.toLocaleString()} líneas</span>
          <span aria-hidden="true">·</span>
          <span>Plutonium {getPlutoniumSubfolder(gameMode)}</span>
        </div>
      </div>

      {/* Autocomplete strip */}
      <div className="flex items-center gap-1.5 px-3 py-1.5 bg-[#111827] border-b border-[#1F2937] overflow-x-auto">
        <span className="text-[11px] text-[#9CA3AF] shrink-0 mr-1">Autocompletar:</span>
        {suggestions.map((item) => (
          <button
            key={`${item.category}-${item.label}`}
            type="button"
            title={item.description}
            onClick={() => onApplySuggestion(item)}
            className="px-2 py-1 text-xs font-mono text-[#38BDF8] bg-[#0B0F17] hover:bg-[#1E293B] border border-[#1F2937] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Quick syntax keys */}
      <div className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0B0F17] border-b border-[#1F2937] overflow-x-auto">
        {quickTokens.map((tok) => (
          <button
            key={tok}
            type="button"
            onClick={() => insertSnippet(tok)}
            className="px-2.5 py-1 text-xs font-mono text-[#D1D5DB] bg-[#111827] hover:bg-[#1F2937] border border-[#1F2937] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {tok.trim()}
          </button>
        ))}
      </div>

      {/* Virtualized gutter + code editor */}
      <div className="relative flex flex-1 min-h-[420px] bg-[#080B11] overflow-hidden">
        <div
          ref={gutterRef}
          className="w-14 py-3 pr-2.5 bg-[#0B0F17] border-r border-[#1F2937] text-right font-mono text-[13px] leading-[20px] select-none overflow-hidden shrink-0"
        >
          {topSpacerPx > 0 && <div style={{ height: topSpacerPx }} />}
          {visibleGutterLines.map((lineNum) => {
            const hasErr = errorLineSet.has(lineNum);
            const hasWarn = !hasErr && warningLineSet.has(lineNum);
            return (
              <div
                key={lineNum}
                className={
                  hasErr
                    ? 'text-[#EF4444] font-semibold'
                    : hasWarn
                    ? 'text-[#F59E0B] font-semibold'
                    : 'text-[#4B5563]'
                }
              >
                {lineNum}
              </div>
            );
          })}
          {bottomSpacerPx > 0 && <div style={{ height: bottomSpacerPx }} />}
        </div>

        <div className="relative flex-1 overflow-hidden">
          {!isLargeFile && (
            <pre
              ref={highlightRef}
              aria-hidden="true"
              className="gsc-code absolute inset-0 m-0 p-3 font-mono text-[13px] leading-[20px] whitespace-pre overflow-hidden pointer-events-none"
            >
              {highlightedNodes}
            </pre>
          )}

          <textarea
            ref={textareaRef}
            value={activeFile.content}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            onScroll={syncScroll}
            onClick={(e) => {
              onCursorChange?.(e.currentTarget.selectionStart);
            }}
            onKeyUp={(e) => {
              onCursorChange?.(e.currentTarget.selectionStart);
            }}
            onChange={(e) => {
              onChangeCode(e.target.value, e.target.selectionStart);
            }}
            className={`gsc-code relative z-10 w-full h-full p-3 bg-transparent ${
              isLargeFile ? 'text-[#E5E7EB]' : 'text-transparent'
            } caret-[#F97316] font-mono text-[13px] leading-[20px] whitespace-pre resize-none focus:outline-none overflow-auto`}
          />
        </div>
      </div>

      {/* Modal: Nuevo archivo .gsc */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md bg-[#111827] border border-[#1F2937] rounded-lg p-5 space-y-4">
            <h3 className="text-base font-semibold text-[#F9FAFB]">Crear nuevo archivo .gsc</h3>
            <input
              type="text"
              value={newFileName}
              onChange={(e) => setNewFileName(e.target.value)}
              placeholder="ejemplo.gsc"
              className="w-full px-3 py-2 text-sm font-mono bg-[#0B0F17] border border-[#374151] rounded-md text-[#F9FAFB] focus:outline-none focus:border-[#F97316]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="px-4 py-2 text-xs font-medium text-[#D1D5DB] bg-[#1F2937] hover:bg-[#374151] rounded-md cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onAddFile(newFileName);
                  setShowNewModal(false);
                }}
                className="px-4 py-2 text-xs font-medium text-[#0B0F17] bg-[#F97316] hover:bg-[#EA580C] rounded-md cursor-pointer"
              >
                Crear archivo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Asistente añadir opción al Mod Menú */}
      {showOptionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-lg bg-[#111827] border border-[#1F2937] rounded-lg p-5 space-y-4">
            <div>
              <h3 className="text-base font-semibold text-[#F9FAFB]">Añadir opción al Mod Menú</h3>
              <p className="text-xs text-[#9CA3AF] mt-1">
                Genera la llamada addOption(...) en la posición del cursor y la función GSC al final del archivo.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-[#9CA3AF]">Submenú destino</span>
                <input
                  type="text"
                  value={optMenuId}
                  onChange={(e) => setOptMenuId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0B0F17] border border-[#374151] rounded-md text-[#F9FAFB] focus:outline-none focus:border-[#F97316]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-[#9CA3AF]">Texto visible en menú</span>
                <input
                  type="text"
                  value={optLabel}
                  onChange={(e) => setOptLabel(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0B0F17] border border-[#374151] rounded-md text-[#F9FAFB] focus:outline-none focus:border-[#F97316]"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-[#9CA3AF]">Nombre de la función GSC</span>
              <input
                type="text"
                value={optFunc}
                onChange={(e) => setOptFunc(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#0B0F17] border border-[#374151] rounded-md text-[#F9FAFB] focus:outline-none focus:border-[#F97316]"
              />
            </label>

            <div className="space-y-1.5">
              <span className="text-xs text-[#9CA3AF]">Tipo de opción</span>
              <div className="flex flex-wrap gap-1.5 p-1 bg-[#0B0F17] border border-[#1F2937] rounded-md">
                {(
                  [
                    ['TOGGLE', 'Toggle ON/OFF'],
                    ['WEAPON', 'Entregar Arma'],
                    ['DVAR', 'Cambiar DVAR'],
                    ['CUSTOM', 'Acción Simple'],
                  ] as Array<[T6OptionKind, string]>
                ).map(([kind, label]) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => setOptKind(kind)}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                      optKind === kind
                        ? 'bg-[#F97316] text-[#0B0F17]'
                        : 'text-[#9CA3AF] hover:text-[#F9FAFB]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {(optKind === 'WEAPON' || optKind === 'DVAR') && (
              <label className="block space-y-1">
                <span className="text-xs text-[#9CA3AF]">
                  {optKind === 'WEAPON' ? 'Código de arma T6 (ej. an94_mp)' : 'Nombre del DVAR (ej. g_speed)'}
                </span>
                <input
                  type="text"
                  value={optExtra}
                  onChange={(e) => setOptExtra(e.target.value)}
                  placeholder={optKind === 'WEAPON' ? 'an94_mp' : 'g_speed'}
                  className="w-full px-3 py-2 text-sm font-mono bg-[#0B0F17] border border-[#374151] rounded-md text-[#F9FAFB] focus:outline-none focus:border-[#F97316]"
                />
              </label>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowOptionModal(false)}
                className="px-4 py-2 text-xs font-medium text-[#D1D5DB] bg-[#1F2937] hover:bg-[#374151] rounded-md cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const { addOptionLine, functionBody } = generateGscOption(
                    optMenuId,
                    optLabel,
                    optFunc,
                    optKind,
                    optExtra
                  );
                  onInsertOption(addOptionLine, functionBody);
                  setShowOptionModal(false);
                }}
                className="px-4 py-2 text-xs font-medium text-[#0B0F17] bg-[#F97316] hover:bg-[#EA580C] rounded-md cursor-pointer"
              >
                Insertar opción
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
