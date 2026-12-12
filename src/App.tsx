import { useEffect, useMemo, useState } from 'react';
import { GscCodeEditor } from './components/GscCodeEditor';
import { ValidatorPanel } from './components/ValidatorPanel';
import { BundlerPanel } from './components/BundlerPanel';
import { TemplatesPanel } from './components/TemplatesPanel';
import { AndroidGitHubPanel } from './components/AndroidGitHubPanel';
import { CustomCamoPanel } from './components/CustomCamoPanel';
import { PWAInstallButton } from './components/PWAInstallButton';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { validateGscProject } from './engine/gsc/validator';
import { getAutocompleteSuggestions } from './engine/gsc/autocomplete';
import { bundleGscFiles } from './engine/gsc/bundler';
import { generateT6GscAsm } from './engine/gsc/asm';
import {
  createMultiplayerTemplate,
  getPlutoniumSubfolder,
  type GscFile,
  type GscProject,
  type T6ClientTarget,
  type T6GameMode,
  type T6MenuTemplate,
} from './engine/gsc/templates';
import { createZipBlob } from './utils/zipBuilder';
import { isProtectedT6BaseScript } from './engine/gsc/t6Registry';
import type { ValidationIssue } from './engine/gsc/validator';
import type { AutocompleteSuggestion } from './engine/gsc/autocomplete';

type WorkspaceTab = 'EDITOR' | 'VALIDATOR' | 'BUNDLER' | 'TEMPLATES' | 'CAMOS' | 'ANDROID';

const STORAGE_KEY = 't6_gsc_studio_project_v1';

function loadInitialProject(): GscProject {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as GscProject;
      if (parsed && Array.isArray(parsed.files) && parsed.files.length > 0) {
        return parsed;
      }
    }
  } catch {
    // fallback to default template
  }
  return createMultiplayerTemplate().project;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('EDITOR');
  const [project, setProject] = useState<GscProject>(() => loadInitialProject());
  const [activeFileId, setActiveFileId] = useState<string>(() => project.files[0]?.id ?? '');
  const [cursorPos, setCursorPos] = useState(0);
  const [scrollToLine, setScrollToLine] = useState<number | null>(null);
  const [minify, setMinify] = useState(false);
  const [clientTarget, setClientTarget] = useState<T6ClientTarget>('T6_REQUIEM');
  const [outputName, setOutputName] = useState('mi_menu.gsc');
  const [toast, setToast] = useState<string | null>(null);
  const isOnline = useOnlineStatus();

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    } catch {
      // ignore storage quota errors
    }
  }, [project]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const activeFile = useMemo(
    () => project.files.find((f) => f.id === activeFileId) ?? project.files[0],
    [project.files, activeFileId]
  );

  const reportsByFile = useMemo(() => validateGscProject(project.files), [project.files]);

  const { prefix: autocompletePrefix, suggestions } = useMemo(() => {
    const others = project.files.filter((f) => f.id !== activeFile.id).map((f) => f.content);
    return getAutocompleteSuggestions(activeFile.content, cursorPos, others);
  }, [activeFile, project.files, cursorPos]);

  const bundleResult = useMemo(
    () => bundleGscFiles(project.files, minify),
    [project.files, minify]
  );

  const asmResult = useMemo(
    () => generateT6GscAsm(project.files, outputName.trim() || 'mi_menu.gsc'),
    [project.files, outputName]
  );

  const handleChangeCode = (newContent: string, newCursor: number) => {
    setCursorPos(newCursor);
    setProject((prev) => ({
      ...prev,
      files: prev.files.map((f) => (f.id === activeFile.id ? { ...f, content: newContent } : f)),
    }));
  };

  const handleApplySuggestion = (suggestion: AutocompleteSuggestion) => {
    const text = activeFile.content;
    const safeCursor = Math.max(0, Math.min(cursorPos, text.length));
    const replaceStart = Math.max(0, safeCursor - autocompletePrefix.length);
    const next = text.slice(0, replaceStart) + suggestion.insertText + text.slice(safeCursor);
    const nextCursor = replaceStart + suggestion.insertText.length;
    handleChangeCode(next, nextCursor);
  };

  const handleAddFile = (rawName: string) => {
    const clean = rawName.trim();
    const name = !clean
      ? 'nuevo_script.gsc'
      : clean.toLowerCase().endsWith('.gsc')
      ? clean
      : `${clean}.gsc`;
    const newFile: GscFile = {
      id: `file_${Date.now()}`,
      name,
      isEntryPoint: false,
      includeInBundle: true,
      content: `// Archivo ${name}\n\nmiNuevaFuncion()\n{\n    self iPrintLn("Hola T6");\n}\n`,
    };
    setProject((prev) => ({ ...prev, files: [...prev.files, newFile] }));
    setActiveFileId(newFile.id);
    setCursorPos(0);
    setToast(`Archivo '${name}' creado.`);
  };

  const handleDeleteFile = (fileId: string) => {
    if (project.files.length <= 1) {
      setToast('El proyecto debe conservar al menos un archivo .gsc.');
      return;
    }
    const remaining = project.files.filter((f) => f.id !== fileId);
    setProject((prev) => ({ ...prev, files: remaining }));
    if (activeFile.id === fileId) {
      setActiveFileId(remaining[0].id);
      setCursorPos(0);
    }
  };

  const handleImportFile = (rawName: string, content: string) => {
    const name = rawName.toLowerCase().endsWith('.gsc') ? rawName : `${rawName}.gsc`;
    const imported: GscFile = {
      id: `import_${Date.now()}`,
      name,
      content,
      isEntryPoint: false,
      includeInBundle: true,
    };
    setProject((prev) => ({ ...prev, files: [...prev.files, imported] }));
    setActiveFileId(imported.id);
    setCursorPos(0);
    setToast(`Archivo '${name}' importado.`);
  };

  const handleInsertOption = (addLine: string, fnBody: string) => {
    const text = activeFile.content;
    const safeCursor = Math.max(0, Math.min(cursorPos, text.length));
    const withCall = text.slice(0, safeCursor) + addLine + '\n' + text.slice(safeCursor);
    const finalText = withCall.trimEnd() + '\n\n' + fnBody + '\n';
    handleChangeCode(finalText, safeCursor + addLine.length);
    setToast('Opción y función GSC insertadas.');
  };

  const handleJumpToIssue = (issue: ValidationIssue) => {
    const target = project.files.find((f) => f.name === issue.fileName) ?? activeFile;
    setActiveFileId(target.id);
    setScrollToLine(issue.line);
    setActiveTab('EDITOR');
  };

  const handleLoadTemplate = (tpl: T6MenuTemplate) => {
    const clonedFiles = tpl.project.files.map((f) => ({ ...f }));
    setProject({ ...tpl.project, files: clonedFiles });
    setActiveFileId(clonedFiles[0].id);
    setCursorPos(0);
    if (tpl.id === 't6_requiem_safe_example') {
      setClientTarget('T6_REQUIEM');
      setOutputName('t6r_ejemplo_menu.gsc');
    }
    setActiveTab('EDITOR');
    setToast(`Plantilla '${tpl.title}' cargada.`);
  };

  const handleTestTemplateInValidator = (tpl: T6MenuTemplate) => {
    const clonedFiles = tpl.project.files.map((f) => ({ ...f }));
    setProject({ ...tpl.project, files: clonedFiles });
    setActiveFileId(clonedFiles[0].id);
    setCursorPos(0);
    setActiveTab('VALIDATOR');
    setToast(`Demo '${tpl.title}' abierta en el Validador.`);
  };

  const getCleanOutputFileName = () => {
    const trimmed = outputName.trim() || 'main.gsc';
    return trimmed.toLowerCase().endsWith('.gsc') ? trimmed : `${trimmed}.gsc`;
  };

  const handleDownloadBundledGsc = () => {
    if (!bundleResult.outputCode.trim()) {
      setToast('Selecciona al menos un archivo para exportar.');
      return;
    }
    const fileName = getCleanOutputFileName();
    if (isProtectedT6BaseScript(fileName)) {
      setToast(`Advertencia: '${fileName}' sobrescribe un script base de BO2 (causa opcode 83 en T6Requiem).`);
    } else {
      setToast(`Descargado ${fileName}`);
    }
    const blob = new Blob([bundleResult.outputCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadGscAsm = () => {
    if (!asmResult.asmCode.trim()) {
      setToast('Selecciona al menos un archivo para generar .gscasm.');
      return;
    }
    const asmName = getCleanOutputFileName().replace(/\.gsc$/i, '.gscasm');
    const blob = new Blob([asmResult.asmCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = asmName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setToast(`Descargado IR ${asmName}`);
  };

  const handleExportToFolder = async () => {
    if (!bundleResult.outputCode.trim()) {
      setToast('Selecciona al menos un archivo para exportar.');
      return;
    }
    const fileName = getCleanOutputFileName();
    const picker = (window as unknown as {
      showDirectoryPicker?: () => Promise<{
        name: string;
        getFileHandle: (name: string, opts: { create: boolean }) => Promise<{
          createWritable: () => Promise<{
            write: (data: string) => Promise<void>;
            close: () => Promise<void>;
          }>;
        }>;
      }>;
    }).showDirectoryPicker;

    if (!picker) {
      handleDownloadBundledGsc();
      return;
    }

    try {
      const dirHandle = await picker();
      const fileHandle = await dirHandle.getFileHandle(fileName, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(bundleResult.outputCode);
      await writable.close();
      setToast(`Guardado en ${dirHandle.name}/${fileName}`);
    } catch (err) {
      // Fallback to direct browser download if user cancels or iframe restricts directory picker
      if (err instanceof DOMException && err.name === 'AbortError') return;
      handleDownloadBundledGsc();
    }
  };

  const handleDownloadModZip = () => {
    if (!bundleResult.outputCode.trim()) {
      setToast('Selecciona al menos un archivo para empaquetar.');
      return;
    }
    const fileName = getCleanOutputFileName();
    const baseName = fileName.replace(/\.gsc$/i, '');
    const subfolder = getPlutoniumSubfolder(project.gameMode);
    const scriptPath = `${subfolder}/${fileName}`;
    const modJson = JSON.stringify(
      {
        name: project.name || baseName,
        author: 'T6 GSC Studio',
        description: `Mod Menu T6 (${project.gameMode}) exportado para partidas privadas/locales.`,
        version: '1.0',
      },
      null,
      2
    );
    const compileScript = `#!/usr/bin/env bash
# Compilar para T6Requiem 2.4.1 / T6 bytecode binario en Termux o Linux:
gsc-tool -m comp -g t6 -s pc "${scriptPath}"
`;
    const readme = `MOD PACK T6 EXPORTADO POR T6 GSC STUDIO
==========================================
Script principal: ${scriptPath}

1) PLUTONIUM T6 (PC - carga directa):
   Copia la carpeta '${subfolder}' en:
   %localappdata%\\Plutonium\\storage\\t6\\

   O coloca esta carpeta dentro de:
   %localappdata%\\Plutonium\\storage\\t6\\mods\\${baseName}\\

2) T6REQUIEM 2.4.1 (ANDROID):
   T6Requiem requiere el .gsc compilado a bytecode T6 (no texto plano) para evitar 'opcode 83'.
   Ejecuta en Termux antes de copiarlo:
     gsc-tool -m comp -g t6 -s pc "${scriptPath}"
   Luego copia el .gsc compilado a:
     t6r/data/${subfolder}/${fileName}
   Inicia partida desde el menu principal (evita fast_restart).
`;

    const blob = createZipBlob([
      { path: scriptPath, content: bundleResult.outputCode },
      { path: `ir/${baseName}.gscasm`, content: asmResult.asmCode },
      { path: 'mod.json', content: modJson },
      { path: 'compilar_t6r.sh', content: compileScript },
      { path: 'LEEME_INSTALACION.txt', content: readme },
    ]);

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${baseName}_T6_Mod.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    if (isProtectedT6BaseScript(fileName)) {
      setToast(`Mod ZIP exportado (Aviso: renombra '${fileName}' antes de copiarlo a T6Requiem).`);
    } else {
      setToast(`Paquete Mod T6 descargado: ${baseName}_T6_Mod.zip`);
    }
  };

  const navItems: Array<{ id: WorkspaceTab; label: string }> = [
    { id: 'EDITOR', label: 'Editor' },
    { id: 'VALIDATOR', label: 'Validador' },
    { id: 'BUNDLER', label: 'Empaquetar' },
    { id: 'CAMOS', label: 'Camos' },
    { id: 'TEMPLATES', label: 'Plantillas' },
    { id: 'ANDROID', label: 'Android APK' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0F17] text-[#E5E7EB]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="flex items-center justify-between gap-8 px-6 py-3.5 bg-[#111827] border-b border-[#1F2937]">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('EDITOR');
          }}
          className="text-base font-bold tracking-tight text-[#F9FAFB] whitespace-nowrap shrink-0"
        >
          T6 GSC Studio
        </a>

        <nav className="flex items-center gap-6 overflow-x-auto">
          {navItems.map((item) => {
            const isCurrent = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`text-sm font-medium pb-0.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isCurrent
                    ? 'text-[#F9FAFB] border-[#F97316]'
                    : 'text-[#9CA3AF] border-transparent hover:text-[#F9FAFB]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={handleDownloadBundledGsc}
            className="px-4 py-2 text-xs font-medium text-[#0B0F17] bg-[#F97316] hover:bg-[#EA580C] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Exportar .gsc
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto p-4 sm:p-6">
        {activeTab === 'EDITOR' && (
          <GscCodeEditor
            files={project.files}
            activeFile={activeFile}
            gameMode={project.gameMode}
            reportsByFile={reportsByFile}
            suggestions={suggestions}
            autocompletePrefix={autocompletePrefix}
            cursorPos={cursorPos}
            scrollToLine={scrollToLine}
            onSelectFile={(id) => {
              setActiveFileId(id);
              setCursorPos(0);
            }}
            onAddFile={handleAddFile}
            onDeleteFile={handleDeleteFile}
            onImportFile={handleImportFile}
            onNotify={setToast}
            onChangeCode={handleChangeCode}
            onApplySuggestion={handleApplySuggestion}
            onInsertOption={handleInsertOption}
            onOpenValidator={() => setActiveTab('VALIDATOR')}
            onConsumeScroll={() => setScrollToLine(null)}
          />
        )}

        {activeTab === 'VALIDATOR' && (
          <ValidatorPanel
            reportsByFile={reportsByFile}
            onJumpToIssue={handleJumpToIssue}
            onRevalidate={() => {
              setProject((prev) => ({ ...prev }));
              setToast('Validación actualizada.');
            }}
          />
        )}

        {activeTab === 'BUNDLER' && (
          <BundlerPanel
            files={project.files}
            gameMode={project.gameMode}
            clientTarget={clientTarget}
            minify={minify}
            outputName={outputName}
            bundleResult={bundleResult}
            asmResult={asmResult}
            onChangeGameMode={(mode: T6GameMode) =>
              setProject((prev) => ({ ...prev, gameMode: mode }))
            }
            onChangeClientTarget={setClientTarget}
            onToggleIncludeFile={(fileId) =>
              setProject((prev) => ({
                ...prev,
                files: prev.files.map((f) =>
                  f.id === fileId ? { ...f, includeInBundle: !f.includeInBundle } : f
                ),
              }))
            }
            onToggleMinify={setMinify}
            onChangeOutputName={setOutputName}
            onExportFolder={handleExportToFolder}
            onDownloadFile={handleDownloadBundledGsc}
            onDownloadAsm={handleDownloadGscAsm}
            onDownloadModZip={handleDownloadModZip}
          />
        )}

        {activeTab === 'TEMPLATES' && (
          <TemplatesPanel
            onLoadTemplate={handleLoadTemplate}
            onTestInValidator={handleTestTemplateInValidator}
          />
        )}

        {activeTab === 'CAMOS' && <CustomCamoPanel onNotify={setToast} />}

        {activeTab === 'ANDROID' && <AndroidGitHubPanel />}
      </main>

      {/* Offline indicator (solo visible sin conexión) */}
      {!isOnline && (
        <div className="fixed bottom-5 left-5 z-50 px-3.5 py-2 bg-[#111827] border border-[#F59E0B] rounded-md text-xs text-[#FCD34D] shadow-lg">
          Modo sin Internet — Trabajando con caché offline local
        </div>
      )}

      {/* Transient feedback banner */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 bg-[#111827] border border-[#374151] rounded-md text-xs text-[#F9FAFB] shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
