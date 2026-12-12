import React from 'react';
import {
  Download,
  FolderOutput,
  Copy,
  Check,
  AlertTriangle,
  Archive,
  FileCode2,
  Cpu,
  Upload,
  Loader2,
  CheckCircle2,
  XCircle,
  FolderInput,
  ShieldAlert,
} from 'lucide-react';
import type { GscBundleResult } from '../engine/gsc/bundler';
import type { GscAsmResult } from '../engine/gsc/asm';
import { inspectT6BinaryGsc } from '../engine/gsc/gscObj';
import { isProtectedT6BaseScript } from '../engine/gsc/t6Registry';
import {
  getClientScriptFolder,
  getPlutoniumSubfolder,
  type GscFile,
  type T6ClientTarget,
  type T6GameMode,
} from '../engine/gsc/templates';
import type { ImportedBatchItem } from './GscCodeEditor';

export interface CompiledBytecodeState {
  bytes: Uint8Array;
  scriptPath: string;
  byteLength: number;
  sourceCharCount: number;
}

interface BundlerPanelProps {
  files: GscFile[];
  gameMode: T6GameMode;
  clientTarget: T6ClientTarget;
  minify: boolean;
  outputName: string;
  bundleResult: GscBundleResult;
  asmResult: GscAsmResult;
  compilerAvailable: boolean;
  compilerEngine: string;
  isCompiling: boolean;
  compiledBinary: CompiledBytecodeState | null;
  compileError: string | null;
  onChangeGameMode: (mode: T6GameMode) => void;
  onChangeClientTarget: (client: T6ClientTarget) => void;
  onToggleIncludeFile: (fileId: string) => void;
  onToggleMinify: (minify: boolean) => void;
  onChangeOutputName: (name: string) => void;
  onImportQuickFile: (fileName: string, content: string) => void;
  onImportBatch: (items: ImportedBatchItem[], sourceLabel: string) => void;
  onAdaptMapsToSafeScript: () => void;
  onDownloadMapsStructureZip: () => void;
  onCompileBytecode: () => void;
  onDownloadCompiledGsc: () => void;
  onExportCompiledFolder: () => void;
  onExportFolder: () => void;
  onDownloadFile: () => void;
  onDownloadAsm: () => void;
  onDownloadModZip: () => void;
  onOpenTerminal?: () => void;
}

const MAX_PREVIEW_LINES = 1200;

function slicePreviewText(text: string): { shown: string; totalLines: number; truncated: boolean } {
  if (!text) return { shown: '', totalLines: 1, truncated: false };
  const lines = text.split('\n');
  if (lines.length <= MAX_PREVIEW_LINES) {
    return { shown: text, totalLines: lines.length, truncated: false };
  }
  return {
    shown: lines.slice(0, MAX_PREVIEW_LINES).join('\n'),
    totalLines: lines.length,
    truncated: true,
  };
}

export const BundlerPanel: React.FC<BundlerPanelProps> = ({
  files,
  gameMode,
  clientTarget,
  minify,
  outputName,
  bundleResult,
  asmResult,
  compilerAvailable,
  compilerEngine,
  isCompiling,
  compiledBinary,
  compileError,
  onChangeGameMode,
  onChangeClientTarget,
  onToggleIncludeFile,
  onToggleMinify,
  onChangeOutputName,
  onImportQuickFile,
  onImportBatch,
  onAdaptMapsToSafeScript,
  onDownloadMapsStructureZip,
  onCompileBytecode,
  onDownloadCompiledGsc,
  onExportCompiledFolder,
  onExportFolder,
  onDownloadFile,
  onDownloadAsm,
  onDownloadModZip,
  onOpenTerminal,
}) => {
  const [copied, setCopied] = React.useState(false);
  const [copiedCmd, setCopiedCmd] = React.useState(false);
  const [previewMode, setPreviewMode] = React.useState<'GSC' | 'GSCASM'>('GSC');
  const quickFileInputRef = React.useRef<HTMLInputElement>(null);
  const mapsFolderInputRef = React.useRef<HTMLInputElement>(null);

  const normalizedOutputName = (outputName.trim() || 'main.gsc').toLowerCase().endsWith('.gsc')
    ? outputName.trim() || 'main.gsc'
    : `${outputName.trim()}.gsc`;
  const asmOutputName = normalizedOutputName.replace(/\.gsc$/i, '.gscasm');
  const isProtectedOutput = isProtectedT6BaseScript(normalizedOutputName);
  const hasMapsPack = files.some(
    (f) => Boolean(f.relativePath) || isProtectedT6BaseScript(f.name)
  );
  const subfolder = getPlutoniumSubfolder(gameMode);
  const termuxCompileCmd = `gsc-tool -m comp -g t6 -s pc ${subfolder}/${normalizedOutputName}`;

  const fullPreviewContent =
    previewMode === 'GSCASM'
      ? asmResult.asmCode
      : bundleResult.outputCode || '// Selecciona al menos un archivo para empaquetar.';
  const previewMeta = React.useMemo(() => slicePreviewText(fullPreviewContent), [fullPreviewContent]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(fullPreviewContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleCopyCmd = async () => {
    await navigator.clipboard.writeText(termuxCompileCmd);
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 1800);
  };

  const processSelectedFiles = async (selected: File[], isFolder: boolean) => {
    const valid = selected.filter((f) => /\.(gsc|txt|gsh|gscbin|csc)$/i.test(f.name));
    if (valid.length === 0) return;

    if (valid.length === 1 && !isFolder) {
      const f = valid[0];
      const bytes = new Uint8Array(await f.arrayBuffer());
      const info = inspectT6BinaryGsc(bytes, f.name);
      if (!info.isCompiledBinary) {
        onImportQuickFile(f.name, new TextDecoder('utf-8').decode(bytes));
        return;
      }
    }

    const batch: ImportedBatchItem[] = [];
    for (const file of valid) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const info = inspectT6BinaryGsc(bytes, file.name);
      const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath?.trim();
      if (info.isCompiledBinary) {
        batch.push({
          name: file.name,
          relativePath: rel || undefined,
          bytes,
          isCompiledBinary: true,
          summaryText: info.summaryText,
        });
      } else {
        const text = new TextDecoder('utf-8').decode(bytes);
        batch.push({
          name: file.name,
          relativePath: rel || undefined,
          bytes,
          isCompiledBinary: false,
          summaryText: info.summaryText,
          textContent: text,
          lineCount: text.split('\n').length,
        });
      }
    }
    const firstRel = batch[0]?.relativePath;
    const rootLabel = isFolder && firstRel ? firstRel.split('/')[0] || 'maps' : 'múltiples archivos';
    onImportBatch(batch, rootLabel);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left configuration */}
      <div className="lg:col-span-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-[#F9FAFB]">Compilador y Empaquetador T6</h2>
            <p className="text-xs text-[#9CA3AF] mt-1">
              Compila directo a bytecode <code className="text-[#E5E7EB]">GSC_OBJ</code> para T6Requiem o importa la carpeta{' '}
              <code className="text-[#E5E7EB]">maps</code> / archivos <code className="text-[#E5E7EB]">.txt</code>.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={quickFileInputRef}
              type="file"
              multiple
              accept=".txt,.gsc,.gsh,.gscbin"
              onChange={(e) => {
                const list = e.target.files ? Array.from(e.target.files) : [];
                e.target.value = '';
                void processSelectedFiles(list, false);
              }}
              className="hidden"
            />
            <input
              ref={mapsFolderInputRef}
              type="file"
              multiple
              {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
              onChange={(e) => {
                const list = e.target.files ? Array.from(e.target.files) : [];
                e.target.value = '';
                void processSelectedFiles(list, true);
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => quickFileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#E5E7EB] bg-[#1F2937] hover:bg-[#374151] border border-[#38BDF8]/40 rounded-md transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-[#38BDF8]" />
              Cargar .txt / .gsc
            </button>
            <button
              type="button"
              onClick={() => mapsFolderInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#E5E7EB] bg-[#1F2937] hover:bg-[#374151] border border-[#A78BFA]/45 rounded-md transition-colors cursor-pointer"
            >
              <FolderInput className="w-3.5 h-3.5 text-[#A78BFA]" />
              Carpeta maps/
            </button>
          </div>
        </div>

        {/* Maps folder / GSC Studio pack guide & actions */}
        {hasMapsPack && (
          <div className="p-4 bg-[#111827] border border-[#A78BFA]/45 rounded-lg space-y-3">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-[#A78BFA] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#F9FAFB]">
                  Archivos de carpeta <code className="text-[#DDD6FE]">maps/</code> o script base detectados
                </div>
                <p className="text-xs text-[#9CA3AF] leading-relaxed">
                  En GSC Studio (PC) se inyectan en memoria; en <strong className="text-[#E5E7EB]">T6Requiem 2.4.1 / Plutonium</strong> debes copiarlos en{' '}
                  <code className="text-[#E5E7EB]">t6r/data/</code> o moverlos a <code className="text-[#E5E7EB]">scripts/mp/</code> con nombre propio para evitar{' '}
                  <code className="text-[#FCA5A5]">opcode 83</code>.
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={onAdaptMapsToSafeScript}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0B0F17] bg-[#A78BFA] hover:bg-[#8B5CF6] rounded-md transition-colors cursor-pointer"
              >
                Adaptar a scripts/mp/ (Seguro)
              </button>
              <button
                type="button"
                disabled={isCompiling}
                onClick={onDownloadMapsStructureZip}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#E5E7EB] bg-[#1F2937] hover:bg-[#374151] border border-[#374151] rounded-md transition-colors cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5 text-[#38BDF8]" />
                Exportar ZIP maps/ compilado
              </button>
            </div>
          </div>
        )}

        {/* Integrated Native xensik/gsc-tool Compiler Card */}
        <div className="p-4 bg-[#111827] border border-[#38BDF8]/35 rounded-lg space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#F9FAFB]">
              <Cpu className="w-4 h-4 text-[#38BDF8]" />
              <span>Compilador Integrado (xensik/gsc-tool)</span>
            </div>
            <span
              className={`px-2 py-0.5 text-[11px] font-mono rounded ${
                compilerAvailable
                  ? 'bg-[#16A34A]/20 text-[#4ADE80] border border-[#16A34A]/40'
                  : 'bg-[#F59E0B]/20 text-[#FCD34D] border border-[#F59E0B]/40'
              }`}
            >
              {compilerAvailable ? 'Activo' : 'Solo texto'}
            </span>
          </div>

          <p className="text-xs text-[#9CA3AF] leading-relaxed">
            {compilerAvailable
              ? `Motor ${compilerEngine} listo. Convierte códigos grandes (como Jiggy Mod Menu en .txt, .gsc o carpeta maps) a binario GSC_OBJ v6 sin usar Termux.`
              : 'El binario del compilador no está disponible en este entorno; puedes exportar el paquete y compilar con gsc-tool o desde el APK Android.'}
          </p>

          <button
            type="button"
            disabled={!compilerAvailable || isCompiling || !bundleResult.outputCode.trim()}
            onClick={onCompileBytecode}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0B0F17] bg-[#38BDF8] hover:bg-[#0EA5E9] disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
          >
            {isCompiling ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Compilando a bytecode GSC_OBJ...
              </>
            ) : (
              <>
                <Cpu className="w-4 h-4" />
                Compilar a .gsc (GSC_OBJ v6)
              </>
            )}
          </button>

          {compileError && (
            <div className="flex items-start gap-2 p-3 bg-[#DC2626]/10 border border-[#DC2626]/40 rounded-md text-xs text-[#FCA5A5]">
              <XCircle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
              <div className="font-mono break-words whitespace-pre-wrap">{compileError}</div>
            </div>
          )}

          {compiledBinary && (
            <div className="p-3 bg-[#16A34A]/10 border border-[#16A34A]/40 rounded-md space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-medium text-[#4ADE80]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Bytecode compilado ({(compiledBinary.byteLength / 1024).toFixed(1)} KB) · {compiledBinary.scriptPath}
                </span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={onDownloadCompiledGsc}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0B0F17] bg-[#4ADE80] hover:bg-[#22C5E9] rounded-md transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Descargar .gsc compilado
                </button>
                <button
                  type="button"
                  onClick={onExportCompiledFolder}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#E5E7EB] bg-[#1F2937] hover:bg-[#374151] rounded-md transition-colors cursor-pointer"
                >
                  <FolderOutput className="w-3.5 h-3.5" />
                  Guardar en t6r/data
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Client & Mode selector */}
        <div className="p-4 bg-[#111827] border border-[#1F2937] rounded-lg space-y-3">
          <div className="text-xs font-medium text-[#D1D5DB]">Cliente destino</div>
          <div className="flex gap-1.5 p-1 bg-[#0B0F17] border border-[#1F2937] rounded-md">
            {(
              [
                ['PLUTONIUM', 'Plutonium T6 (PC)'],
                ['T6_REQUIEM', 'T6Requiem 2.4.1 (Android)'],
              ] as Array<[T6ClientTarget, string]>
            ).map(([client, label]) => (
              <button
                key={client}
                type="button"
                onClick={() => onChangeClientTarget(client)}
                className={`flex-1 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                  clientTarget === client
                    ? 'bg-[#F97316] text-[#0B0F17]'
                    : 'text-[#9CA3AF] hover:text-[#F9FAFB]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="text-xs font-medium text-[#D1D5DB] pt-1">Modo de juego</div>
          <div className="flex gap-1.5 p-1 bg-[#0B0F17] border border-[#1F2937] rounded-md">
            {(
              [
                ['MULTIPLAYER', 'Multiplayer / Bots (scripts/mp)'],
                ['ZOMBIES', 'Zombies (scripts/zm)'],
              ] as Array<[T6GameMode, string]>
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeGameMode(mode)}
                className={`flex-1 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                  gameMode === mode
                    ? 'bg-[#38BDF8] text-[#0B0F17]'
                    : 'text-[#9CA3AF] hover:text-[#F9FAFB]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* File inclusion checklist */}
        <div className="p-4 bg-[#111827] border border-[#1F2937] rounded-lg space-y-2.5">
          <div className="text-xs font-medium text-[#D1D5DB]">Archivos incluidos en el paquete</div>
          <div className="divide-y divide-[#1F2937]">
            {files.map((file) => (
              <label
                key={file.id}
                className="flex items-center justify-between gap-2 py-2 text-xs font-mono text-[#E5E7EB] cursor-pointer"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    checked={file.includeInBundle}
                    onChange={() => onToggleIncludeFile(file.id)}
                    className="accent-[#F97316] rounded cursor-pointer shrink-0"
                  />
                  <span className="truncate" title={file.relativePath || file.name}>
                    {file.relativePath || file.name}
                  </span>
                </span>
                <span className="text-[#9CA3AF] shrink-0">
                  {file.isEntryPoint ? 'Principal' : `${(file.content.length / 1024).toFixed(1)} KB`}
                </span>
              </label>
            ))}
          </div>
        </div>

        {/* Output & minification */}
        <div className="p-4 bg-[#111827] border border-[#1F2937] rounded-lg space-y-4">
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm font-medium text-[#F9FAFB]">Minificar script .gsc</div>
              <div className="text-xs text-[#9CA3AF]">
                Elimina comentarios y espacios extra manteniendo strings e #includes.
              </div>
            </div>
            <input
              type="checkbox"
              checked={minify}
              onChange={(e) => onToggleMinify(e.target.checked)}
              className="w-4 h-4 accent-[#F97316] cursor-pointer"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-[#9CA3AF]">Nombre del archivo final</span>
            <input
              type="text"
              value={outputName}
              onChange={(e) => onChangeOutputName(e.target.value)}
              className={`w-full px-3 py-2 text-sm font-mono bg-[#0B0F17] border rounded-md text-[#F9FAFB] focus:outline-none ${
                isProtectedOutput
                  ? 'border-[#DC2626] focus:border-[#DC2626]'
                  : 'border-[#374151] focus:border-[#F97316]'
              }`}
            />
          </label>

          {isProtectedOutput && (
            <div className="flex items-start gap-2.5 p-3 bg-[#DC2626]/10 border border-[#DC2626]/40 rounded-md text-xs text-[#FCA5A5]">
              <AlertTriangle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
              <div>
                <strong className="text-[#FECACA]">¡No sobrescribas {normalizedOutputName}!</strong>{' '}
                Reemplazar archivos base como <code className="text-[#F9FAFB]">_hud_util.gsc</code> o{' '}
                <code className="text-[#F9FAFB]">_clientids.gsc</code> provoca{' '}
                <code className="text-[#F9FAFB]">unhandled error for opcode 83</code> en T6Requiem. Usa{' '}
                <strong className="text-[#F9FAFB]">Adaptar a scripts/mp/</strong> o un nombre propio como{' '}
                <code className="text-[#F9FAFB]">mi_menu.gsc</code>.
              </div>
            </div>
          )}

          <div className="text-xs font-mono text-[#38BDF8] tabular-nums">
            {bundleResult.originalCharCount} B → {bundleResult.finalCharCount} B · {bundleResult.uniqueIncludesCount} #includes · {asmResult.functionCount} subrutinas IR
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={onExportFolder}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-[#E5E7EB] bg-[#1F2937] hover:bg-[#374151] rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <FolderOutput className="w-4 h-4" />
              Guardar fuente en carpeta
            </button>
            <button
              type="button"
              onClick={onDownloadFile}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-[#0B0F17] bg-[#F97316] hover:bg-[#EA580C] rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Descargar .gsc fuente
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={onDownloadAsm}
              className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#E5E7EB] bg-[#1F2937] hover:bg-[#374151] border border-[#374151] rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileCode2 className="w-4 h-4 text-[#34D399]" />
              Descargar .gscasm
            </button>
            <button
              type="button"
              onClick={onDownloadModZip}
              className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#0B0F17] bg-[#38BDF8] hover:bg-[#0EA5E9] rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Archive className="w-4 h-4" />
              {compiledBinary ? 'Mod ZIP (compilado)' : 'Mod T6 (.zip)'}
            </button>
          </div>

          <div className="space-y-2 pt-1 border-t border-[#1F2937]">
            <p className="text-xs text-[#9CA3AF] leading-relaxed">
              Carpeta destino ({clientTarget === 'T6_REQUIEM' ? 'T6Requiem 2.4.1' : 'Plutonium T6'}):{' '}
              <code className="text-[#E5E7EB]">{getClientScriptFolder(clientTarget, gameMode)}</code>
            </p>

            {clientTarget === 'T6_REQUIEM' && (
              <div className="p-3 bg-[#0B0F17] border border-[#1F2937] rounded-md space-y-2 text-xs">
                <div className="text-[#FBBF24] font-medium">
                  Requisito T6Requiem 2.4.1 (evitar opcode 83):
                </div>
                <p className="text-[#9CA3AF] leading-relaxed">
                  T6Requiem lee bytecode compilado (no texto plano) y no admite{' '}
                  <code className="text-[#E5E7EB]">fast_restart</code> tras inyectar scripts. Usa el botón{' '}
                  <strong className="text-[#38BDF8]">Compilar a .gsc (GSC_OBJ v6)</strong> arriba, o en Termux:
                </p>
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#111827] border border-[#374151] rounded font-mono text-[11px] text-[#38BDF8]">
                  <span className="truncate">{termuxCompileCmd}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {onOpenTerminal && (
                      <button
                        type="button"
                        onClick={onOpenTerminal}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] text-[#0B0F17] bg-[#38BDF8] hover:bg-[#0EA5E9] font-sans font-semibold rounded cursor-pointer"
                      >
                        Abrir Terminal
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleCopyCmd}
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] text-[#E5E7EB] bg-[#1F2937] hover:bg-[#374151] rounded cursor-pointer"
                    >
                      {copiedCmd ? <Check className="w-3 h-3 text-[#16A34A]" /> : <Copy className="w-3 h-3" />}
                      {copiedCmd ? 'Copiado' : 'Copiar'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right preview */}
      <div className="lg:col-span-7 bg-[#111827] border border-[#1F2937] rounded-lg overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-[#1F2937]">
          <div className="flex items-center gap-3">
            <div className="flex gap-1 p-0.5 bg-[#0B0F17] border border-[#1F2937] rounded-md">
              <button
                type="button"
                onClick={() => setPreviewMode('GSC')}
                className={`px-2.5 py-1 text-xs font-mono rounded transition-colors cursor-pointer ${
                  previewMode === 'GSC'
                    ? 'bg-[#F97316] text-[#0B0F17] font-semibold'
                    : 'text-[#9CA3AF] hover:text-[#F9FAFB]'
                }`}
              >
                .gsc
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('GSCASM')}
                className={`px-2.5 py-1 text-xs font-mono rounded transition-colors cursor-pointer ${
                  previewMode === 'GSCASM'
                    ? 'bg-[#34D399] text-[#0B0F17] font-semibold'
                    : 'text-[#9CA3AF] hover:text-[#F9FAFB]'
                }`}
              >
                .gscasm (IR)
              </button>
            </div>
            <span className="text-xs font-mono text-[#D1D5DB]">
              {previewMode === 'GSCASM' ? asmOutputName : normalizedOutputName}
            </span>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#D1D5DB] bg-[#1F2937] hover:bg-[#374151] rounded transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copiado' : 'Copiar código'}
          </button>
        </div>

        {previewMeta.truncated && (
          <div className="px-4 py-2 bg-[#0F141F] border-b border-[#1F2937] text-xs text-[#7DD3FC]">
            Mostrando las primeras {MAX_PREVIEW_LINES.toLocaleString()} de {previewMeta.totalLines.toLocaleString()} líneas para evitar bloqueos. La compilación y exportación procesan el archivo completo.
          </div>
        )}

        <pre className="p-4 h-[520px] overflow-auto bg-[#080B11] text-xs font-mono leading-[19px] text-[#E5E7EB] whitespace-pre">
          {previewMeta.shown}
        </pre>
      </div>
    </div>
  );
};
