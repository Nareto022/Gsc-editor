import React, { useMemo, useState } from 'react';
import { Download, Copy, Check, FileCode2, FolderArchive } from 'lucide-react';
import { ALL_ANDROID_PROJECT_FILES } from '../androidProject';
import { createZipBlob } from '../utils/zipBuilder';

export const AndroidGitHubPanel: React.FC = () => {
  const [selectedPath, setSelectedPath] = useState(ALL_ANDROID_PROJECT_FILES[0].path);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [copiedGit, setCopiedGit] = useState(false);

  const selectedFile = useMemo(
    () => ALL_ANDROID_PROJECT_FILES.find((f) => f.path === selectedPath) ?? ALL_ANDROID_PROJECT_FILES[0],
    [selectedPath]
  );

  const handleDownloadZip = () => {
    const blob = createZipBlob(
      ALL_ANDROID_PROJECT_FILES.map((f) => ({
        path: `T6GscStudio/${f.path}`,
        content: f.content,
      }))
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'T6GscStudio-Android-GitHub.zip';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyFile = async () => {
    await navigator.clipboard.writeText(selectedFile.content);
    setCopiedPath(selectedFile.path);
    setTimeout(() => setCopiedPath(null), 1600);
  };

  const gitCommands = `git init
git add .
git commit -m "T6 GSC Studio v1.0 - Android APK + CI"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/T6GscStudio.git
git push -u origin main`;

  const handleCopyGit = async () => {
    await navigator.clipboard.writeText(gitCommands);
    setCopiedGit(true);
    setTimeout(() => setCopiedGit(false), 1600);
  };

  return (
    <div className="space-y-6">
      {/* Top export banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 bg-[#111827] border border-[#1F2937] rounded-lg">
        <div className="space-y-1.5 max-w-2xl">
          <div className="text-xs font-mono text-[#38BDF8]">
            Kotlin + Jetpack Compose + NDK C++20 (xensik/gsc-tool JNI) · {ALL_ANDROID_PROJECT_FILES.length} archivos verificados
          </div>
          <h2 className="text-xl font-semibold text-[#F9FAFB]">
            Proyecto Android con Compilador T6 Nativo (NDK/JNI) y GitHub Actions
          </h2>
          <p className="text-sm text-[#9CA3AF]">
            Descarga el proyecto completo en ZIP con puente JNI C++20 (<code className="text-[#E5E7EB]">CMakeLists.txt</code> +{' '}
            <code className="text-[#E5E7EB]">t6_gsc_jni.cpp</code>) y <code className="text-[#E5E7EB]">.github/workflows/build-apk.yml</code>.
            El workflow clona <code className="text-[#E5E7EB]">xensik/gsc-tool</code> automáticamente y compila el APK capaz de generar y descompilar binario{' '}
            <code className="text-[#E5E7EB]">GSC_OBJ</code> directamente en Android sin Termux.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadZip}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium text-[#0B0F17] bg-[#F97316] hover:bg-[#EA580C] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FolderArchive className="w-4 h-4" />
          Descargar Proyecto Android (.zip)
        </button>
      </div>

      {/* 3-step upload instructions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 bg-[#111827] border border-[#1F2937] rounded-lg space-y-2">
          <div className="text-xs font-mono text-[#F97316]">01. Extraer o arrastrar a GitHub</div>
          <p className="text-xs text-[#D1D5DB] leading-relaxed">
            Descomprime <code className="text-[#E5E7EB]">T6GscStudio-Android-GitHub.zip</code> en tu PC o abre tu repo en{' '}
            <code className="text-[#E5E7EB]">github.dev</code> y arrastra el contenido de la carpeta <code className="text-[#E5E7EB]">T6GscStudio/</code>.
          </p>
        </div>

        <div className="p-4 bg-[#111827] border border-[#1F2937] rounded-lg space-y-2">
          <div className="text-xs font-mono text-[#F97316]">02. Subir a la rama main</div>
          <div className="relative">
            <pre className="p-2.5 bg-[#080B11] border border-[#1F2937] rounded text-[11px] font-mono text-[#D1D5DB] overflow-x-auto">
              {gitCommands}
            </pre>
            <button
              type="button"
              onClick={handleCopyGit}
              className="mt-2 inline-flex items-center gap-1 text-xs text-[#38BDF8] hover:underline cursor-pointer"
            >
              {copiedGit ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedGit ? 'Comandos copiados' : 'Copiar comandos git'}
            </button>
          </div>
        </div>

        <div className="p-4 bg-[#111827] border border-[#1F2937] rounded-lg space-y-2">
          <div className="text-xs font-mono text-[#F97316]">03. Descargar el APK con compilador</div>
          <p className="text-xs text-[#D1D5DB] leading-relaxed">
            En GitHub entra a <strong className="text-[#F9FAFB]">Actions → Build T6 GSC Studio APK</strong>. El workflow instala CMake 3.22,
            clona <code className="text-[#E5E7EB]">xensik/gsc-tool</code>, compila <code className="text-[#E5E7EB]">libt6gsc_native.so</code> (arm64/armv7/x86_64) y entrega{' '}
            <code className="text-[#E5E7EB]">T6-GSC-Studio-debug-apk</code>.
          </p>
        </div>
      </div>

      {/* File explorer & source viewer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-[#111827] border border-[#1F2937] rounded-lg overflow-hidden">
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#1F2937] max-h-[520px] overflow-y-auto divide-y divide-[#1F2937]">
          {ALL_ANDROID_PROJECT_FILES.map((file) => {
            const active = file.path === selectedFile.path;
            return (
              <button
                key={file.path}
                type="button"
                onClick={() => setSelectedPath(file.path)}
                className={`w-full text-left px-3.5 py-2.5 transition-colors cursor-pointer ${
                  active ? 'bg-[#1F2937]' : 'hover:bg-[#1F2937]/40'
                }`}
              >
                <div className="flex items-center gap-2">
                  <FileCode2 className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#F97316]' : 'text-[#9CA3AF]'}`} />
                  <span className={`text-xs font-mono truncate ${active ? 'text-[#F9FAFB] font-medium' : 'text-[#D1D5DB]'}`}>
                    {file.path}
                  </span>
                </div>
                <div className="text-[11px] text-[#9CA3AF] mt-0.5 pl-5.5">{file.category}</div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 flex flex-col max-h-[520px]">
          <div className="flex items-center justify-between gap-4 px-4 py-2.5 bg-[#0F141F] border-b border-[#1F2937]">
            <div className="min-w-0">
              <div className="text-xs font-mono text-[#F9FAFB] truncate">{selectedFile.path}</div>
              <div className="text-[11px] text-[#9CA3AF] truncate">{selectedFile.description}</div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyFile}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#E5E7EB] bg-[#1F2937] hover:bg-[#374151] rounded transition-colors cursor-pointer"
              >
                {copiedPath === selectedFile.path ? (
                  <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedPath === selectedFile.path ? 'Copiado' : 'Copiar'}
              </button>
              <button
                type="button"
                onClick={handleDownloadZip}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0B0F17] bg-[#F97316] hover:bg-[#EA580C] rounded transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                ZIP
              </button>
            </div>
          </div>

          <pre className="flex-1 p-4 overflow-auto bg-[#080B11] text-xs font-mono leading-[19px] text-[#E5E7EB] whitespace-pre">
            {selectedFile.content}
          </pre>
        </div>
      </div>
    </div>
  );
};
