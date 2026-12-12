import { useEffect, useMemo, useState } from 'react';
import { GscCodeEditor, type ImportedBatchItem } from './components/GscCodeEditor';
import { ValidatorPanel } from './components/ValidatorPanel';
import { BundlerPanel, type CompiledBytecodeState } from './components/BundlerPanel';
import { TemplatesPanel } from './components/TemplatesPanel';
import { AndroidGitHubPanel } from './components/AndroidGitHubPanel';
import { CustomCamoPanel } from './components/CustomCamoPanel';
import { CreditsPanel } from './components/CreditsPanel';
import { TerminalPanel } from './components/TerminalPanel';
import { PWAInstallButton } from './components/PWAInstallButton';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { validateGscProject, type GscValidationReport, type ValidationIssue } from './engine/gsc/validator';
import { getAutocompleteSuggestions, type AutocompleteSuggestion } from './engine/gsc/autocomplete';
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

type WorkspaceTab = 'EDITOR' | 'VALIDATOR' | 'BUNDLER' | 'TERMINAL' | 'TEMPLATES' | 'CAMOS' | 'ANDROID' | 'CREDITS';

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

function normalizeImportedScriptName(rawName: string): string {
  const cleaned = rawName.trim().replace(/\.(txt|gscbin)$/i, '');
  if (!cleaned) return 'importado.gsc';
  return cleaned.toLowerCase().endsWith('.gsc') || cleaned.toLowerCase().endsWith('.gsh')
    ? cleaned
    : `${cleaned}.gsc`;
}

function normalizeRelativeMapsPath(rawRel: string | undefined, fileName: string): string | undefined {
  if (!rawRel) return undefined;
  const normalized = rawRel.replace(/\\/g, '/').replace(/^\/+/, '');
  const mapsIdx = normalized.toLowerCase().indexOf('maps/');
  if (mapsIdx >= 0) {
    return normalized.slice(mapsIdx);
  }
  const scriptsIdx = normalized.toLowerCase().indexOf('scripts/');
  if (scriptsIdx >= 0) {
    return normalized.slice(scriptsIdx);
  }
  return normalized || fileName;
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

  const [compilerAvailable, setCompilerAvailable] = useState(false);
  const [compilerEngine, setCompilerEngine] = useState('xensik/gsc-tool');
  const [isCompiling, setIsCompiling] = useState(false);
  const [compiledBinary, setCompiledBinary] = useState<CompiledBytecodeState | null>(null);
  const [compileError, setCompileError] = useState<string | null>(null);
  const [rawBinaryCache, setRawBinaryCache] = useState<Record<string, Uint8Array>>({});

  const [debouncedProject, setDebouncedProject] = useState<GscProject>(project);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/compiler-status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { available?: boolean; engine?: string } | null) => {
        if (cancelled || !data) return;
        setCompilerAvailable(Boolean(data.available));
        if (data.engine) setCompilerEngine(data.engine);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const totalProjectChars = useMemo(
    () => project.files.reduce((acc, f) => acc + f.content.length, 0),
    [project.files]
  );

  // Debounce heavy validation, bundling, and localStorage persistence so huge 30k-line files never lag
  useEffect(() => {
    const delayMs = totalProjectChars > 40_000 ? 450 : 80;
    const timer = setTimeout(() => {
      setDebouncedProject(project);
      if (totalProjectChars <= 3_500_000) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
        } catch {
          // ignore storage quota errors on huge scripts
        }
      }
    }, delayMs);
    return () => clearTimeout(timer);
  }, [project, totalProjectChars]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(timer);
  }, [toast]);

  const activeFile = useMemo(
    () => project.files.find((f) => f.id == activeFileId) ?? project.files[0],
    [project.files, activeFileId]
  );

  const reportsByFile: Record<string, GscValidationReport> = useMemo(
    () => validateGscProject(debouncedProject.files),
    [debouncedProject.files]
  );

  const { prefix: autocompletePrefix, suggestions } = useMemo(() => {
    const others = project.files.filter((f) => f.id !== activeFile.id).map((f) => f.content);
    return getAutocompleteSuggestions(activeFile.content, cursorPos, others);
  }, [activeFile.content, activeFile.id, project.files, cursorPos]);

  const bundleResult = useMemo(
    () => bundleGscFiles(debouncedProject.files, minify),
    [debouncedProject.files, minify]
  );

  const asmResult = useMemo(
    () => generateT6GscAsm(debouncedProject.files, outputName.trim() || 'mi_menu.gsc'),
    [debouncedProject.files, outputName]
  );

  const handleChangeCode = (newContent: string, newCursor: number) => {
    setCursorPos(newCursor);
    setCompiledBinary(null);
    setCompileError(null);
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
      : clean.toLowerCase().endsWith('.gsc') || clean.toLowerCase().endsWith('.gsh')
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
    setCompiledBinary(null);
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
    setCompiledBinary(null);
  };

  const handleImportFile = (rawName: string, content: string, lineCount?: number, replaceAsStandalone = false) => {
    const name = normalizeImportedScriptName(rawName);
    const linesTotal = lineCount ?? content.split('\n').length;
    const isMassiveOrTxt = rawName.toLowerCase().endsWith('.txt') || linesTotal >= 400;

    const imported: GscFile = {
      id: `import_${Date.now()}`,
      name,
      content,
      isEntryPoint: replaceAsStandalone || isMassiveOrTxt,
      includeInBundle: true,
    };

    if (replaceAsStandalone || isMassiveOrTxt) {
      const nextProject: GscProject = {
        ...project,
        name: name.replace(/\.(gsc|gsh)$/i, ''),
        files: [imported],
      };
      setProject(nextProject);
      setDebouncedProject(nextProject);
      setActiveFileId(imported.id);
      if (!isProtectedT6BaseScript(name)) {
        setOutputName(name);
      }
      setToast(`Script '${name}' cargado (${linesTotal.toLocaleString()} líneas) listo para compilar.`);
    } else {
      setProject((prev) => ({ ...prev, files: [...prev.files, imported] }));
      setActiveFileId(imported.id);
      setToast(`Archivo '${name}' importado (${linesTotal.toLocaleString()} líneas).`);
    }
    setCursorPos(0);
    setCompiledBinary(null);
    setCompileError(null);
  };

  const decompileBinaryOnServer = async (
    rawName: string,
    bytes: Uint8Array
  ): Promise<{ sourceCode: string | null; error?: string }> => {
    if (!compilerAvailable) {
      return { sourceCode: null, error: 'Motor gsc-tool no disponible en este entorno.' };
    }
    try {
      const res = await fetch('/api/decompile-gsc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bytecodeBase64: bytesToBase64(bytes),
          isClient: rawName.toLowerCase().includes('.csc'),
          fixup: true,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; sourceCode?: string; error?: string };
      if (res.ok && data.ok && data.sourceCode) {
        return { sourceCode: data.sourceCode };
      }
      return { sourceCode: null, error: data.error || 'Error desconocido al descompilar.' };
    } catch {
      return { sourceCode: null, error: 'Sin conexión con /api/decompile-gsc.' };
    }
  };

  const handleImportBinary = async (rawName: string, bytes: Uint8Array, summaryText: string) => {
    const normalizedName = normalizeImportedScriptName(rawName);
    const id = `bin_${Date.now()}`;
    setRawBinaryCache((prev) => ({ ...prev, [id]: bytes }));

    if (!compilerAvailable) {
      setToast(summaryText);
      return;
    }
    setToast(`Descompilando binario '${rawName}' con xensik/gsc-tool...`);
    const result = await decompileBinaryOnServer(rawName, bytes);
    if (!result.sourceCode) {
      const fallback: GscFile = {
        id,
        name: normalizedName,
        content: `// Archivo binario compilado (${bytes.length} B): ${normalizedName}\n// ${summaryText}\n// Detalle gsc-tool: ${result.error ?? 'Error al descompilar'}\n`,
        isEntryPoint: true,
        includeInBundle: true,
      };
      setProject((prev) => ({ ...prev, files: [fallback] }));
      setDebouncedProject((prev) => ({ ...prev, files: [fallback] }));
      setActiveFileId(fallback.id);
      setToast(`No se pudo descompilar '${normalizedName}': ${result.error ?? summaryText}`);
      return;
    }
    handleImportFile(rawName, result.sourceCode, undefined, true);
  };

  const handleImportBatch = async (items: ImportedBatchItem[], sourceLabel: string) => {
    const hasBinaries = items.some((i) => i.isCompiledBinary);
    if (hasBinaries && compilerAvailable) {
      setToast(`Leyendo y descompilando ${items.length} archivos desde '${sourceLabel}'...`);
    }

    const newFiles: GscFile[] = [];
    const nextBinaryCache: Record<string, Uint8Array> = {};
    let decompiledCount = 0;

    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx];
      const cleanName = normalizeImportedScriptName(item.name);
      const relPath = normalizeRelativeMapsPath(item.relativePath, cleanName);
      const id = `batch_${Date.now()}_${idx}`;

      if (item.isCompiledBinary) {
        nextBinaryCache[id] = item.bytes;
        const result = await decompileBinaryOnServer(cleanName, item.bytes);
        if (result.sourceCode) decompiledCount++;
        newFiles.push({
          id,
          name: cleanName,
          relativePath: relPath,
          content:
            result.sourceCode ??
            `// Archivo binario compilado (${item.bytes.length} B): ${relPath || cleanName}\n// ${item.summaryText}\n// Detalle gsc-tool: ${result.error ?? 'No descompilable'}\n`,
          isEntryPoint: idx === 0,
          includeInBundle: true,
        });
      } else {
        newFiles.push({
          id,
          name: cleanName,
          relativePath: relPath,
          content: item.textContent ?? '',
          isEntryPoint: idx === 0,
          includeInBundle: true,
        });
      }
    }

    if (newFiles.length === 0) return;

    const isZm = newFiles.some((f) => (f.relativePath || f.name).toLowerCase().includes('/zm/'));
    const nextProject: GscProject = {
      name: sourceLabel || 'Mod Pack T6',
      gameMode: isZm ? 'ZOMBIES' : 'MULTIPLAYER',
      files: newFiles,
    };
    setRawBinaryCache(nextBinaryCache);
    setProject(nextProject);
    setDebouncedProject(nextProject);
    setActiveFileId(newFiles[0].id);
    setCursorPos(0);
    setCompiledBinary(null);
    setCompileError(null);

    const firstSafe = newFiles.find((f) => !isProtectedT6BaseScript(f.name));
    if (firstSafe) {
      setOutputName(firstSafe.name);
    }

    const decompNote = decompiledCount > 0 ? ` (${decompiledCount} descompilados)` : '';
    setToast(`Carpeta '${sourceLabel}': ${newFiles.length} archivos cargados${decompNote}.`);
  };

  const handleAdaptMapsToSafeScript = () => {
    const adaptedFiles = project.files.map((f, idx) => {
      const safeName = isProtectedT6BaseScript(f.name)
        ? idx === 0
          ? 'mi_mod_menu.gsc'
          : `parte_${idx + 1}_${f.name.replace(/^_+/, '')}`
        : f.name;
      return {
        ...f,
        name: safeName,
        relativePath: undefined,
      };
    });
    const nextProject = { ...project, files: adaptedFiles };
    setProject(nextProject);
    setDebouncedProject(nextProject);
    setOutputName(adaptedFiles[0]?.name || 'mi_mod_menu.gsc');
    setCompiledBinary(null);
    setToast("Rutas 'maps/' adaptadas a 'scripts/mp/' (seguro contra opcode 83 en T6Requiem).");
  };

  const handleDownloadMapsStructureZip = async () => {
    const selected = project.files.filter((f) => f.includeInBundle);
    if (selected.length === 0) {
      setToast('Selecciona al menos un archivo.');
      return;
    }

    setIsCompiling(true);
    setCompileError(null);
    const subfolder = getPlutoniumSubfolder(project.gameMode);
    const zipEntries: Array<{ path: string; content: string | Uint8Array }> = [];
    let compiledCount = 0;

    try {
      for (const file of selected) {
        const entryPath = file.relativePath || `${subfolder}/${file.name}`;
        const cachedBin = rawBinaryCache[file.id];

        if (compilerAvailable && !file.content.startsWith('// Archivo binario compilado')) {
          const res = await fetch('/api/compile-gsc', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              scriptPath: entryPath,
              sourceCode: file.content,
              isClient: entryPath.toLowerCase().includes('.csc'),
            }),
          });
          const data = (await res.json()) as { ok?: boolean; bytecodeBase64?: string; error?: string };
          if (res.ok && data.ok && data.bytecodeBase64) {
            zipEntries.push({ path: entryPath, content: base64ToBytes(data.bytecodeBase64) });
            zipEntries.push({ path: `source/${file.name}`, content: file.content });
            compiledCount++;
            continue;
          }
        }

        if (cachedBin) {
          zipEntries.push({ path: entryPath, content: cachedBin });
        } else {
          zipEntries.push({ path: entryPath, content: file.content });
        }
      }

      const readme = `PACK MAPS T6 EXPORTADO POR T6 GSC STUDIO (Creado por NeroMT)
=================================================================
Archivos incluidos: ${selected.length} (${compiledCount} compilados a GSC_OBJ)

- Para Plutonium T6 (PC): copia la carpeta 'maps/' o 'scripts/' dentro de %localappdata%\\Plutonium\\storage\\t6\\
- Para T6Requiem 2.4.1 (Android): se recomienda usar el botón "Adaptar a scripts/mp/" si algún archivo reemplaza un script base del juego y provoca opcode 83.
`;
      zipEntries.push({ path: 'LEEME_INSTALACION.txt', content: readme });

      const blob = createZipBlob(zipEntries);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(project.name || 'maps_pack').replace(/\s+/g, '_')}_T6_MapsPack.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setToast(`ZIP 'maps/' descargado (${selected.length} archivos, ${compiledCount} compilados GSC_OBJ).`);
    } catch {
      setToast('Error al generar el ZIP de carpeta maps/.');
    } finally {
      setIsCompiling(false);
    }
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
    const nextProject = { ...tpl.project, files: clonedFiles };
    setProject(nextProject);
    setDebouncedProject(nextProject);
    setRawBinaryCache({});
    setActiveFileId(clonedFiles[0].id);
    setCursorPos(0);
    setCompiledBinary(null);
    setCompileError(null);
    if (tpl.id === 't6_requiem_safe_example') {
      setClientTarget('T6_REQUIEM');
      setOutputName('t6r_ejemplo_menu.gsc');
    }
    setActiveTab('EDITOR');
    setToast(`Plantilla '${tpl.title}' cargada.`);
  };

  const handleTestTemplateInValidator = (tpl: T6MenuTemplate) => {
    const clonedFiles = tpl.project.files.map((f) => ({ ...f }));
    const nextProject = { ...tpl.project, files: clonedFiles };
    setProject(nextProject);
    setDebouncedProject(nextProject);
    setRawBinaryCache({});
    setActiveFileId(clonedFiles[0].id);
    setCursorPos(0);
    setActiveTab('VALIDATOR');
    setToast(`Demo '${tpl.title}' abierta en el Validador.`);
  };

  const getCleanOutputFileName = () => {
    const trimmed = outputName.trim() || 'main.gsc';
    return trimmed.toLowerCase().endsWith('.gsc') ? trimmed : `${trimmed}.gsc`;
  };

  const handleCompileBytecode = async () => {
    const immediateBundle = bundleGscFiles(project.files, minify);
    if (!immediateBundle.outputCode.trim()) {
      setToast('Selecciona al menos un archivo para compilar.');
      return;
    }

    const fileName = getCleanOutputFileName();
    const subfolder = getPlutoniumSubfolder(project.gameMode);
    const scriptPath = `${subfolder}/${fileName}`;
    const headers: Record<string, string> = {};
    for (const f of project.files) {
      const clean = f.name.replace(/\\/g, '/');
      headers[clean] = f.content;
      headers[`${subfolder}/${clean}`] = f.content;
    }

    setIsCompiling(true);
    setCompileError(null);
    try {
      const res = await fetch('/api/compile-gsc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scriptPath,
          sourceCode: immediateBundle.outputCode,
          isClient: fileName.toLowerCase().includes('.csc'),
          headers,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        scriptPath?: string;
        byteLength?: number;
        bytecodeBase64?: string;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.bytecodeBase64) {
        setCompiledBinary(null);
        setCompileError(data.error || 'Error al compilar bytecode GSC_OBJ.');
        setToast('Error de compilación T6. Revisa el detalle.');
        return;
      }

      const bytes = base64ToBytes(data.bytecodeBase64);
      setCompiledBinary({
        bytes,
        scriptPath: data.scriptPath || scriptPath,
        byteLength: bytes.length,
        sourceCharCount: immediateBundle.outputCode.length,
      });
      setToast(`Compilado GSC_OBJ OK (${(bytes.length / 1024).toFixed(1)} KB).`);
    } catch {
      setCompileError('No se pudo conectar con el compilador del servidor.');
      setToast('Error al conectar con el compilador.');
    } finally {
      setIsCompiling(false);
    }
  };

  const handleDownloadCompiledGsc = () => {
    if (!compiledBinary) return;
    const fileName = getCleanOutputFileName();
    const copy = new Uint8Array(compiledBinary.bytes.length);
    copy.set(compiledBinary.bytes);
    const blob = new Blob([copy.buffer], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setToast(`Descargado binario compilado: ${fileName}`);
  };

  const handleExportCompiledFolder = async () => {
    if (!compiledBinary) return;
    const fileName = getCleanOutputFileName();
    const picker = (window as unknown as {
      showDirectoryPicker?: () => Promise<{
        name: string;
        getDirectoryHandle: (name: string, opts: { create: boolean }) => Promise<{
          getDirectoryHandle: (name: string, opts: { create: boolean }) => Promise<{
            getFileHandle: (name: string, opts: { create: boolean }) => Promise<{
              createWritable: () => Promise<{
                write: (data: ArrayBuffer | string) => Promise<void>;
                close: () => Promise<void>;
              }>;
            }>;
          }>;
        }>;
      }>;
    }).showDirectoryPicker;

    if (!picker) {
      handleDownloadCompiledGsc();
      return;
    }

    try {
      const rootDir = await picker();
      const scriptsDir = await rootDir.getDirectoryHandle('scripts', { create: true });
      const modeDir = await scriptsDir.getDirectoryHandle(
        project.gameMode === 'MULTIPLAYER' ? 'mp' : 'zm',
        { create: true }
      );
      const fileHandle = await modeDir.getFileHandle(fileName, { create: true });
      const writable = await fileHandle.createWritable();
      const copy = new Uint8Array(compiledBinary.bytes.length);
      copy.set(compiledBinary.bytes);
      await writable.write(copy.buffer);
      await writable.close();
      setToast(`Binario guardado en ${rootDir.name}/${getPlutoniumSubfolder(project.gameMode)}/${fileName}`);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      handleDownloadCompiledGsc();
    }
  };

  const handleDownloadBundledGsc = () => {
    const immediateBundle = bundleGscFiles(project.files, minify);
    if (!immediateBundle.outputCode.trim()) {
      setToast('Selecciona al menos un archivo para exportar.');
      return;
    }
    const fileName = getCleanOutputFileName();
    if (isProtectedT6BaseScript(fileName)) {
      setToast(`Advertencia: '${fileName}' sobrescribe un script base de BO2 (causa opcode 83 en T6Requiem).`);
    } else {
      setToast(`Descargado fuente ${fileName}`);
    }
    const blob = new Blob([immediateBundle.outputCode], { type: 'text/plain;charset=utf-8' });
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
    const immediateAsm = generateT6GscAsm(project.files, getCleanOutputFileName());
    if (!immediateAsm.asmCode.trim()) {
      setToast('Selecciona al menos un archivo para generar .gscasm.');
      return;
    }
    const asmName = getCleanOutputFileName().replace(/\.gsc$/i, '.gscasm');
    const blob = new Blob([immediateAsm.asmCode], { type: 'text/plain;charset=utf-8' });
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
    const immediateBundle = bundleGscFiles(project.files, minify);
    if (!immediateBundle.outputCode.trim()) {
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
      await writable.write(immediateBundle.outputCode);
      await writable.close();
      setToast(`Guardado en ${dirHandle.name}/${fileName}`);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      handleDownloadBundledGsc();
    }
  };

  const handleDownloadModZip = () => {
    const immediateBundle = bundleGscFiles(project.files, minify);
    if (!immediateBundle.outputCode.trim()) {
      setToast('Selecciona al menos un archivo para empaquetar.');
      return;
    }
    const immediateAsm = generateT6GscAsm(project.files, getCleanOutputFileName());
    const fileName = getCleanOutputFileName();
    const baseName = fileName.replace(/\.gsc$/i, '');
    const subfolder = getPlutoniumSubfolder(project.gameMode);
    const scriptPath = `${subfolder}/${fileName}`;
    const isCompiled = Boolean(compiledBinary);
    const modJson = JSON.stringify(
      {
        name: project.name || baseName,
        author: 'NeroMT (T6 GSC Studio)',
        description: `Mod Menu T6 (${project.gameMode}${isCompiled ? ' - GSC_OBJ compilado' : ''}) de libre uso.`,
        version: '1.0',
      },
      null,
      2
    );
    const compileScript = `#!/usr/bin/env bash
# Compilar para T6Requiem 2.4.1 / T6 bytecode binario en Termux o Linux:
gsc-tool -m comp -g t6 -s pc "${scriptPath}"
`;
    const readme = isCompiled
      ? `MOD PACK T6 COMPILADO - ${baseName}
==========================================
Binario GSC_OBJ v6 compilado con xensik/gsc-tool incluido en: ${scriptPath} (${compiledBinary!.byteLength} bytes)
Codigo fuente de respaldo: source/${fileName}

1) T6REQUIEM 2.4.1 (ANDROID):
   Copia la carpeta '${subfolder}' dentro de t6r/data/ (sin usar fast_restart).

2) PLUTONIUM T6 (PC):
   Copia '${subfolder}' en %localappdata%\\Plutonium\\storage\\t6\\
`
      : `MOD PACK T6 EXPORTADO POR T6 GSC STUDIO
==========================================
Script principal: ${scriptPath}

1) PLUTONIUM T6 (PC - carga directa):
   Copia la carpeta '${subfolder}' en:
   %localappdata%\\Plutonium\\storage\\t6\\

2) T6REQUIEM 2.4.1 (ANDROID):
   T6Requiem requiere el .gsc compilado a bytecode T6 (no texto plano) para evitar 'opcode 83'.
   Ejecuta en Termux antes de copiarlo:
     gsc-tool -m comp -g t6 -s pc "${scriptPath}"
   Luego copia el .gsc compilado a:
     t6r/data/${subfolder}/${fileName}
   Inicia partida desde el menu principal (evita fast_restart).
`;

    const entries = isCompiled
      ? [
          { path: scriptPath, content: compiledBinary!.bytes },
          { path: `source/${fileName}`, content: immediateBundle.outputCode },
          { path: `ir/${baseName}.gscasm`, content: immediateAsm.asmCode },
          { path: 'mod.json', content: modJson },
          { path: 'compilar_t6r.sh', content: compileScript },
          { path: 'LEEME_INSTALACION.txt', content: readme },
        ]
      : [
          { path: scriptPath, content: immediateBundle.outputCode },
          { path: `ir/${baseName}.gscasm`, content: immediateAsm.asmCode },
          { path: 'mod.json', content: modJson },
          { path: 'compilar_t6r.sh', content: compileScript },
          { path: 'LEEME_INSTALACION.txt', content: readme },
        ];

    const blob = createZipBlob(entries);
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
      setToast(
        isCompiled
          ? `Paquete ZIP compilado GSC_OBJ descargado: ${baseName}_T6_Mod.zip`
          : `Paquete Mod T6 descargado: ${baseName}_T6_Mod.zip`
      );
    }
  };

  const navItems: Array<{ id: WorkspaceTab; label: string }> = [
    { id: 'EDITOR', label: 'Editor' },
    { id: 'VALIDATOR', label: 'Validador' },
    { id: 'BUNDLER', label: 'Compilar / Empaquetar' },
    { id: 'TERMINAL', label: 'Terminal' },
    { id: 'CAMOS', label: 'Camos' },
    { id: 'TEMPLATES', label: 'Plantillas' },
    { id: 'ANDROID', label: 'Android APK' },
    { id: 'CREDITS', label: 'Créditos' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0F17] text-[#E5E7EB]">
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
            onClick={() => {
              setActiveTab('BUNDLER');
              if (compilerAvailable) void handleCompileBytecode();
            }}
            className="px-4 py-2 text-xs font-medium text-[#0B0F17] bg-[#F97316] hover:bg-[#EA580C] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {compilerAvailable ? 'Compilar .gsc' : 'Exportar .gsc'}
          </button>
        </div>
      </header>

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
            onImportFile={(name, content, lineCount) => handleImportFile(name, content, lineCount)}
            onImportBinary={handleImportBinary}
            onImportBatch={(items, sourceLabel) => void handleImportBatch(items, sourceLabel)}
            onNotify={setToast}
            onChangeCode={handleChangeCode}
            onCursorChange={setCursorPos}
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
              setDebouncedProject(project);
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
            compilerAvailable={compilerAvailable}
            compilerEngine={compilerEngine}
            isCompiling={isCompiling}
            compiledBinary={compiledBinary}
            compileError={compileError}
            onChangeGameMode={(mode: T6GameMode) => {
              setCompiledBinary(null);
              setProject((prev) => ({ ...prev, gameMode: mode }));
            }}
            onChangeClientTarget={setClientTarget}
            onToggleIncludeFile={(fileId) => {
              setCompiledBinary(null);
              setProject((prev) => ({
                ...prev,
                files: prev.files.map((f) =>
                  f.id === fileId ? { ...f, includeInBundle: !f.includeInBundle } : f
                ),
              }));
            }}
            onToggleMinify={(next) => {
              setCompiledBinary(null);
              setMinify(next);
            }}
            onChangeOutputName={(name) => {
              setCompiledBinary(null);
              setOutputName(name);
            }}
            onImportQuickFile={(name, content) => handleImportFile(name, content)}
            onImportBatch={(items, sourceLabel) => void handleImportBatch(items, sourceLabel)}
            onAdaptMapsToSafeScript={handleAdaptMapsToSafeScript}
            onDownloadMapsStructureZip={() => void handleDownloadMapsStructureZip()}
            onCompileBytecode={() => void handleCompileBytecode()}
            onDownloadCompiledGsc={handleDownloadCompiledGsc}
            onExportCompiledFolder={() => void handleExportCompiledFolder()}
            onExportFolder={() => void handleExportToFolder()}
            onDownloadFile={handleDownloadBundledGsc}
            onDownloadAsm={handleDownloadGscAsm}
            onDownloadModZip={handleDownloadModZip}
            onOpenTerminal={() => setActiveTab('TERMINAL')}
          />
        )}

        {activeTab === 'TERMINAL' && (
          <TerminalPanel
            files={project.files}
            gameMode={project.gameMode}
            rawBinaryCache={rawBinaryCache}
            compilerAvailable={compilerAvailable}
            compilerEngine={compilerEngine}
            onRegisterUploadedFile={(rawName, bytes, isBinary, summaryText, decodedText) => {
              const normalizedName = normalizeImportedScriptName(rawName);
              const existing = project.files.find(
                (f) => f.name.toLowerCase() === normalizedName.toLowerCase()
              );
              const fileId = existing?.id ?? `term_file_${Date.now()}`;
              const content = isBinary
                ? `// Archivo binario compilado (${bytes.length} B): ${normalizedName}\n// ${summaryText}\n`
                : decodedText ?? '';
              if (isBinary) {
                setRawBinaryCache((prev) => ({ ...prev, [fileId]: bytes }));
              }
              setProject((prev) => {
                const existsInList = prev.files.some((f) => f.id === fileId);
                const nextFiles = existsInList
                  ? prev.files.map((f) => (f.id === fileId ? { ...f, content } : f))
                  : [
                      ...prev.files,
                      {
                        id: fileId,
                        name: normalizedName,
                        content,
                        isEntryPoint: false,
                        includeInBundle: true,
                      },
                    ];
                return { ...prev, files: nextFiles };
              });
              return { fileId, normalizedName };
            }}
            onSaveDecompiledFile={(rawName, sourceCode) => {
              const normalizedName = normalizeImportedScriptName(rawName);
              const existing = project.files.find(
                (f) => f.name.toLowerCase() === normalizedName.toLowerCase()
              );
              const fileId = existing?.id ?? `decomp_${Date.now()}`;
              setProject((prev) => {
                const existsInList = prev.files.some((f) => f.id === fileId);
                const nextFiles = existsInList
                  ? prev.files.map((f) => (f.id === fileId ? { ...f, content: sourceCode } : f))
                  : [
                      ...prev.files,
                      {
                        id: fileId,
                        name: normalizedName,
                        content: sourceCode,
                        isEntryPoint: false,
                        includeInBundle: true,
                      },
                    ];
                return { ...prev, files: nextFiles };
              });
              return fileId;
            }}
            onOpenInEditor={(fileId) => {
              setActiveFileId(fileId);
              setCursorPos(0);
              setActiveTab('EDITOR');
            }}
            onNotify={setToast}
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

        {activeTab === 'CREDITS' && <CreditsPanel />}
      </main>

      <footer className="px-6 py-3 border-t border-[#1F2937] bg-[#0B0F17] text-xs text-[#9CA3AF] flex flex-wrap items-center justify-between gap-2">
        <span>
          T6 GSC Studio &amp; Custom Camos · Creado por <strong className="text-[#F9FAFB]">NeroMT</strong> · Software de{' '}
          <strong className="text-[#4ADE80]">Libre Uso</strong>
        </span>
        <button
          type="button"
          onClick={() => setActiveTab('CREDITS')}
          className="text-[#38BDF8] hover:underline cursor-pointer"
        >
          Ver créditos completos
        </button>
      </footer>

      {!isOnline && (
        <div className="fixed bottom-5 left-5 z-50 px-3.5 py-2 bg-[#111827] border border-[#F59E0B] rounded-md text-xs text-[#FCD34D] shadow-lg">
          Modo sin Internet — Trabajando con caché offline local
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 bg-[#111827] border border-[#374151] rounded-md text-xs text-[#F9FAFB] shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
