import React from 'react';
import { Download, FolderOutput, Copy, Check } from 'lucide-react';
import type { GscBundleResult } from '../engine/gsc/bundler';
import { getPlutoniumSubfolder, type GscFile, type T6GameMode } from '../engine/gsc/templates';

interface BundlerPanelProps {
  files: GscFile[];
  gameMode: T6GameMode;
  minify: boolean;
  outputName: string;
  bundleResult: GscBundleResult;
  onChangeGameMode: (mode: T6GameMode) => void;
  onToggleIncludeFile: (fileId: string) => void;
  onToggleMinify: (minify: boolean) => void;
  onChangeOutputName: (name: string) => void;
  onExportFolder: () => void;
  onDownloadFile: () => void;
}

export const BundlerPanel: React.FC<BundlerPanelProps> = ({
  files,
  gameMode,
  minify,
  outputName,
  bundleResult,
  onChangeGameMode,
  onToggleIncludeFile,
  onToggleMinify,
  onChangeOutputName,
  onExportFolder,
  onDownloadFile,
}) => {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(bundleResult.outputCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left configuration */}
      <div className="lg:col-span-5 space-y-5">
        <div>
          <h2 className="text-xl font-semibold text-[#F9FAFB]">Empaquetador y Exportación</h2>
          <p className="text-xs text-[#9CA3AF] mt-1">
            Une tu base de menú, HUD y opciones en un único .gsc deduplicando directivas #include.
          </p>
        </div>

        {/* Mode selector */}
        <div className="p-4 bg-[#111827] border border-[#1F2937] rounded-lg space-y-3">
          <div className="text-xs font-medium text-[#D1D5DB]">Destino en Plutonium T6</div>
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
                    ? 'bg-[#F97316] text-[#0B0F17]'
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
              className="w-full px-3 py-2 text-sm font-mono bg-[#0B0F17] border border-[#374151] rounded-md text-[#F9FAFB] focus:outline-none focus:border-[#F97316]"
            />
          </label>

          <div className="text-xs font-mono text-[#38BDF8] tabular-nums">
            {bundleResult.originalCharCount} B → {bundleResult.finalCharCount} B · {bundleResult.uniqueIncludesCount} #includes únicos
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

          <p className="text-xs text-[#9CA3AF] leading-relaxed">
            Ruta en Plutonium T6 (PC):{' '}
            <code className="text-[#E5E7EB]">
              %localappdata%\Plutonium\storage\t6\{getPlutoniumSubfolder(gameMode)}\
            </code>
          </p>
        </div>
      </div>

      {/* Right preview */}
      <div className="lg:col-span-7 bg-[#111827] border border-[#1F2937] rounded-lg overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#1F2937]">
          <span className="text-xs font-mono text-[#D1D5DB]">
            Vista previa · {outputName || 'main.gsc'}
          </span>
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
          {bundleResult.outputCode || '// Selecciona al menos un archivo para empaquetar.'}
        </pre>
      </div>
    </div>
  );
};
