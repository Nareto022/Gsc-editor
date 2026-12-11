import React from 'react';
import { Download, FolderOutput, Copy, Check, AlertTriangle, Archive, FileCode2 } from 'lucide-react';
import type { GscBundleResult } from '../engine/gsc/bundler';
import type { GscAsmResult } from '../engine/gsc/asm';
import { isProtectedT6BaseScript } from '../engine/gsc/t6Registry';
import {
  getClientScriptFolder,
  type GscFile,
  type T6ClientTarget,
  type T6GameMode,
} from '../engine/gsc/templates';

interface BundlerPanelProps {
  files: GscFile[];
  gameMode: T6GameMode;
  clientTarget: T6ClientTarget;
  minify: boolean;
  outputName: string;
  bundleResult: GscBundleResult;
  asmResult: GscAsmResult;
  onChangeGameMode: (mode: T6GameMode) => void;
  onChangeClientTarget: (client: T6ClientTarget) => void;
  onToggleIncludeFile: (fileId: string) => void;
  onToggleMinify: (minify: boolean) => void;
  onChangeOutputName: (name: string) => void;
  onExportFolder: () => void;
  onDownloadFile: () => void;
  onDownloadAsm: () => void;
  onDownloadModZip: () => void;
}

export const BundlerPanel: React.FC<BundlerPanelProps> = ({
  files,
  gameMode,
  clientTarget,
  minify,
  outputName,
  bundleResult,
  asmResult,
  onChangeGameMode,
  onChangeClientTarget,
  onToggleIncludeFile,
  onToggleMinify,
  onChangeOutputName,
  onExportFolder,
  onDownloadFile,
  onDownloadAsm,
  onDownloadModZip,
}) => {
  const [copied, setCopied] = React.useState(false);
  const [copiedCmd, setCopiedCmd] = React.useState(false);
  const [previewMode, setPreviewMode] = React.useState<'GSC' | 'GSCASM'>('GSC');

  const normalizedOutputName = (outputName.trim() || 'main.gsc').toLowerCase().endsWith('.gsc')
    ? outputName.trim() || 'main.gsc'
    : `${outputName.trim()}.gsc`;
  const asmOutputName = normalizedOutputName.replace(/\.gsc$/i, '.gscasm');
  const isProtectedOutput = isProtectedT6BaseScript(normalizedOutputName);
  const termuxCompileCmd = `gsc-tool -m comp -g t6 -s pc ${normalizedOutputName}`;

  const previewContent =
    previewMode === 'GSCASM'
      ? asmResult.asmCode
      : bundleResult.outputCode || '// Selecciona al menos un archivo para empaquetar.';

  const handleCopy = async () => {
    await navigator.clipboard.writeText(previewContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleCopyCmd = async () => {
    await navigator.clipboard.writeText(termuxCompileCmd);
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 1800);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left configuration */}
      <div className="lg:col-span-5 space-y-5">
        <div>
          <h2 className="text-xl font-semibold text-[#F9FAFB]">Empaquetador y Exportación</h2>
          <p className="text-xs text-[#9CA3AF] mt-1">
            Une tu base de menú, HUD y opciones en un único .gsc o genera su IR .gscasm compatible con gsc-tool.
          </p>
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
                className="flex items-center justify-between py-2 text-xs font-mono text-[#E5E7EB] cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={file.includeInBundle}
                    onChange={() => onToggleIncludeFile(file.id)}
                    className="accent-[#F97316] rounded cursor-pointer"
                  />
                  <span>{file.name}</span>
                </span>
                <span className="text-[#9CA3AF]">
                  {file.isEntryPoint ? 'Principal' : `${file.content.length} B`}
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
                Reemplazar archivos base como <code className="text-[#F9FAFB]">_hud_util.gsc</code> provoca{' '}
                <code className="text-[#F9FAFB]">unhandled error for opcode 83</code> en T6Requiem. Usa un nombre propio como{' '}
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
              Guardar en carpeta
            </button>
            <button
              type="button"
              onClick={onDownloadFile}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-[#0B0F17] bg-[#F97316] hover:bg-[#EA580C] rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Descargar .gsc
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
              Mod T6 (.zip)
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
                  <code className="text-[#E5E7EB]">fast_restart</code> tras inyectar scripts. Compila este archivo en Termux con{' '}
                  <code className="text-[#E5E7EB]">gsc-tool</code> antes de copiarlo y reinicia la partida desde el menú principal:
                </p>
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#111827] border border-[#374151] rounded font-mono text-[11px] text-[#38BDF8]">
                  <span className="truncate">{termuxCompileCmd}</span>
                  <button
                    type="button"
                    onClick={handleCopyCmd}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] text-[#E5E7EB] bg-[#1F2937] hover:bg-[#374151] rounded shrink-0 cursor-pointer"
                  >
                    {copiedCmd ? <Check className="w-3 h-3 text-[#16A34A]" /> : <Copy className="w-3 h-3" />}
                    {copiedCmd ? 'Copiado' : 'Copiar'}
                  </button>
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
        <pre className="p-4 h-[520px] overflow-auto bg-[#080B11] text-xs font-mono leading-[19px] text-[#E5E7EB] whitespace-pre">
          {previewContent}
        </pre>
      </div>
    </div>
  );
};
