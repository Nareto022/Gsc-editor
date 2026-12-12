package com.t6gsc.studio.ui.viewmodel

import android.content.Context
import android.net.Uri
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.input.TextFieldValue
import androidx.lifecycle.ViewModel
import com.t6gsc.studio.data.export.ImportedSafScript
import com.t6gsc.studio.data.export.SafExporter
import com.t6gsc.studio.engine.gsc.binary.T6GscObjInspector
import com.t6gsc.studio.data.model.GscFile
import com.t6gsc.studio.data.model.GscProject
import com.t6gsc.studio.data.model.T6ClientTarget
import com.t6gsc.studio.data.model.T6GameMode
import com.t6gsc.studio.engine.camo.AnimationStyle
import com.t6gsc.studio.engine.camo.CamoAdjustments
import com.t6gsc.studio.engine.camo.CamoCategory
import com.t6gsc.studio.engine.camo.CamoGameScope
import com.t6gsc.studio.engine.camo.IwiBuildResult
import com.t6gsc.studio.engine.camo.IwiPixelFormat
import com.t6gsc.studio.engine.camo.T6CamoCatalog
import com.t6gsc.studio.engine.camo.T6CamoSlot
import com.t6gsc.studio.engine.camo.T6IwiEncoder
import com.t6gsc.studio.engine.gsc.autocomplete.AutocompleteSuggestion
import com.t6gsc.studio.engine.gsc.autocomplete.GscAutocompleteEngine
import com.t6gsc.studio.engine.gsc.bundler.GscAsmGenerator
import com.t6gsc.studio.engine.gsc.bundler.GscAsmResult
import com.t6gsc.studio.engine.gsc.bundler.GscBundleResult
import com.t6gsc.studio.engine.gsc.bundler.GscBundler
import com.t6gsc.studio.engine.gsc.nativecompiler.T6NativeCompiler
import com.t6gsc.studio.engine.gsc.templates.T6MenuTemplate
import com.t6gsc.studio.engine.gsc.templates.T6MenuTemplates
import com.t6gsc.studio.engine.gsc.templates.T6OptionGenerator
import com.t6gsc.studio.engine.gsc.templates.T6OptionKind
import com.t6gsc.studio.engine.gsc.validator.GscValidationReport
import com.t6gsc.studio.engine.gsc.validator.GscValidator
import com.t6gsc.studio.engine.gsc.validator.T6BuiltinRegistry
import com.t6gsc.studio.engine.gsc.validator.ValidationIssue
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

enum class StudioTab(val title: String) {
    EDITOR("Editor"),
    VALIDATOR("Validador"),
    BUNDLER("Empaquetar"),
    CAMOS("Camos"),
    TEMPLATES("Plantillas")
}

enum class TerminalLogKind {
    COMMAND, INFO, SUCCESS, ERROR, OUTPUT
}

data class TerminalLogEntry(
    val id: String = java.util.UUID.randomUUID().toString(),
    val kind: TerminalLogKind,
    val text: String,
    val outputName: String? = null,
    val outputBytes: ByteArray? = null,
    val targetFileId: String? = null
)

data class StudioUiState(
    val selectedTab: StudioTab = StudioTab.EDITOR,
    val project: GscProject = T6MenuTemplates.multiplayerBaseTemplate().project,
    val activeFileId: String = "",
    val editorValue: TextFieldValue = TextFieldValue(""),
    val reportsByFile: Map<String, GscValidationReport> = emptyMap(),
    val autocompletePrefix: String = "",
    val suggestions: List<AutocompleteSuggestion> = emptyList(),
    val bundleMinify: Boolean = false,
    val clientTarget: T6ClientTarget = T6ClientTarget.T6_REQUIEM,
    val bundleOutputName: String = "mi_menu.gsc",
    val bundleResult: GscBundleResult = GscBundleResult("", emptyList(), 0, 0, 0),
    val asmResult: GscAsmResult = GscAsmResult("", 0, 0, 0),
    val exportFolderUri: Uri? = null,
    val exportFolderName: String? = null,
    val scrollToLineTrigger: Int? = null,
    val nativeCompilerAvailable: Boolean = T6NativeCompiler.isAvailable(),
    val nativeEngineVersion: String = T6NativeCompiler.engineVersion(),
    val lastCompiledBytes: Int? = null,
    val camoGameScope: CamoGameScope = CamoGameScope.MULTIPLAYER,
    val camoSlotId: String = T6CamoCatalog.slots.first().id,
    val camoOutputName: String = T6CamoCatalog.slots.first().defaultFileName,
    val camoRecipeId: String = T6CamoCatalog.recipes.first().id,
    val camoUploadedImageName: String? = null,
    val camoUploadedArgb: IntArray? = null,
    val camoUploadedSize: Int = 512,
    val camoAdjustments: CamoAdjustments = CamoAdjustments(),
    val camoPreviewArgb: IntArray = IntArray(0),
    val camoPreviewSize: Int = 256,
    val terminalCommand: String = "gsc-tool -m decomp -g t6 -s pc main_menu.gsc",
    val terminalLogs: List<TerminalLogEntry> = listOf(
        TerminalLogEntry(
            kind = TerminalLogKind.INFO,
            text = "Terminal T6 GSC lista (${T6NativeCompiler.engineVersion()}). Escribe 'help' o sube un .gsc para ejecutar gsc-tool."
        )
    ),
    val statusMessage: String? = null
) {
    val activeFile: GscFile?
        get() = project.files.firstOrNull { it.id == activeFileId } ?: project.files.firstOrNull()

    val allIssues: List<ValidationIssue>
        get() = reportsByFile.values.flatMap { it.issues }

    val totalErrors: Int
        get() = reportsByFile.values.sumOf { it.errorCount }

    val totalWarnings: Int
        get() = reportsByFile.values.sumOf { it.warningCount }
}

class StudioViewModel : ViewModel() {

    private val validator = GscValidator()
    private val autocomplete = GscAutocompleteEngine()
    private val bundler = GscBundler()
    private val asmGenerator = GscAsmGenerator()
    private val rawBinaryCache = mutableMapOf<String, ByteArray>()

    private val _uiState = MutableStateFlow(createInitialState())
    val uiState: StateFlow<StudioUiState> = _uiState.asStateFlow()

    private fun createInitialState(): StudioUiState {
        val defaultProject = T6MenuTemplates.multiplayerBaseTemplate().project
        val firstFile = defaultProject.files.first()
        val reports = validateAllFiles(defaultProject)
        val (_, initialSuggestions) = autocomplete.suggest(
            firstFile.content,
            0,
            defaultProject.files.filter { it.id != firstFile.id }.map { it.content }
        )
        val bundle = bundler.bundle(defaultProject.files, minify = false)
        val asm = asmGenerator.generate(defaultProject.files, "mi_menu.gsc")
        val initialAdj = CamoAdjustments()
        val initialRecipe = T6CamoCatalog.recipes.first().id
        val initialPreview = buildPreviewPixels(null, 256, initialRecipe, initialAdj)

        return StudioUiState(
            project = defaultProject,
            activeFileId = firstFile.id,
            editorValue = TextFieldValue(firstFile.content),
            reportsByFile = reports,
            suggestions = initialSuggestions,
            bundleResult = bundle,
            asmResult = asm,
            nativeCompilerAvailable = T6NativeCompiler.isAvailable(),
            nativeEngineVersion = T6NativeCompiler.engineVersion(),
            camoPreviewArgb = initialPreview,
            camoPreviewSize = 256
        )
    }

    fun selectTab(tab: StudioTab) {
        _uiState.update { state ->
            when (tab) {
                StudioTab.BUNDLER -> state.copy(
                    selectedTab = tab,
                    bundleResult = bundler.bundle(state.project.files, state.bundleMinify),
                    asmResult = asmGenerator.generate(state.project.files, state.bundleOutputName)
                )
                StudioTab.VALIDATOR -> state.copy(
                    selectedTab = tab,
                    reportsByFile = validateAllFiles(state.project)
                )
                else -> state.copy(selectedTab = tab)
            }
        }
    }

    fun selectFile(fileId: String) {
        _uiState.update { state ->
            val file = state.project.files.firstOrNull { it.id == fileId } ?: return@update state
            val otherCodes = state.project.files.filter { it.id != file.id }.map { it.content }
            val (prefix, suggestions) = autocomplete.suggest(file.content, 0, otherCodes)
            state.copy(
                activeFileId = file.id,
                editorValue = TextFieldValue(file.content),
                autocompletePrefix = prefix,
                suggestions = suggestions
            )
        }
    }

    fun addNewFile(rawName: String) {
        val cleanName = rawName.trim().let {
            if (it.isEmpty()) "nuevo_script.gsc"
            else if (it.endsWith(".gsc", ignoreCase = true) || it.endsWith(".gsh", ignoreCase = true)) it
            else "$it.gsc"
        }

        val newFile = GscFile(
            name = cleanName,
            content = "// Archivo $cleanName\n\nmiNuevaFuncion()\n{\n    self iPrintLn(\"Hola T6\");\n}\n",
            isEntryPoint = false
        )

        _uiState.update { state ->
            val updatedProject = state.project.copy(files = state.project.files + newFile)
            val reports = validateAllFiles(updatedProject)
            state.copy(
                project = updatedProject,
                activeFileId = newFile.id,
                editorValue = TextFieldValue(newFile.content),
                reportsByFile = reports,
                bundleResult = bundler.bundle(updatedProject.files, state.bundleMinify),
                statusMessage = "Archivo '$cleanName' creado."
            )
        }
    }

    fun deleteFile(fileId: String) {
        _uiState.update { state ->
            if (state.project.files.size <= 1) {
                return@update state.copy(statusMessage = "El proyecto debe tener al menos un archivo .gsc.")
            }
            val remaining = state.project.files.filterNot { it.id == fileId }
            val nextActive = remaining.first()
            val updatedProject = state.project.copy(files = remaining)
            val reports = validateAllFiles(updatedProject)

            state.copy(
                project = updatedProject,
                activeFileId = nextActive.id,
                editorValue = TextFieldValue(nextActive.content),
                reportsByFile = reports,
                bundleResult = bundler.bundle(updatedProject.files, state.bundleMinify)
            )
        }
    }

    fun importGscFile(context: Context, uri: Uri) {
        SafExporter.readGscFile(context, uri).onSuccess { (fileName, content) ->
            val linesCount = content.count { it == '\n' } + 1
            val isMassive = content.length > 15_000 || linesCount >= 400
            if (isMassive) rawBinaryCache.clear()
            val imported = GscFile(
                name = fileName,
                content = content,
                isEntryPoint = isMassive
            )
            _uiState.update { state ->
                val updatedFiles = if (isMassive) listOf(imported) else (state.project.files + imported)
                val updatedProject = state.project.copy(files = updatedFiles)
                val reports = if (content.length > 80_000) emptyMap() else validateAllFiles(updatedProject)
                val nextOutputName = if (isMassive && !T6BuiltinRegistry.isProtectedBaseScript(fileName)) {
                    fileName
                } else {
                    state.bundleOutputName
                }
                state.copy(
                    selectedTab = StudioTab.EDITOR,
                    project = updatedProject,
                    activeFileId = imported.id,
                    editorValue = TextFieldValue(imported.content),
                    reportsByFile = reports,
                    bundleOutputName = nextOutputName,
                    bundleResult = bundler.bundle(updatedProject.files, state.bundleMinify),
                    statusMessage = "Archivo '$fileName' importado ($linesCount líneas)."
                )
            }
        }.onFailure { err ->
            _uiState.update {
                it.copy(statusMessage = "Error al importar: ${err.localizedMessage ?: "desconocido"}")
            }
        }
    }

    fun importMultipleGscFiles(context: Context, uris: List<Uri>) {
        if (uris.isEmpty()) return
        if (uris.size == 1) {
            importGscFile(context, uris.first())
            return
        }
        SafExporter.readMultipleGscFiles(context, uris).onSuccess { items ->
            applyImportedBatch(items, "múltiples archivos")
        }.onFailure { err ->
            _uiState.update {
                it.copy(statusMessage = "Error al importar archivos: ${err.localizedMessage ?: "desconocido"}")
            }
        }
    }

    fun importMapsFolder(context: Context, treeUri: Uri) {
        SafExporter.readMapsFolderTree(context, treeUri).onSuccess { (folderName, items) ->
            applyImportedBatch(items, folderName)
        }.onFailure { err ->
            _uiState.update {
                it.copy(statusMessage = "Error al abrir carpeta '$treeUri': ${err.localizedMessage ?: "desconocido"}")
            }
        }
    }

    private fun applyImportedBatch(items: List<ImportedSafScript>, sourceLabel: String) {
        if (items.isEmpty()) return
        rawBinaryCache.clear()

        val newFiles = items.mapIndexed { idx, item ->
            val file = GscFile(
                name = item.name,
                content = item.content,
                isEntryPoint = idx == 0,
                includeInBundle = true,
                relativePath = item.relativePath
            )
            if (item.isCompiledBinary) {
                rawBinaryCache[file.id] = item.rawBytes
            }
            file
        }

        val isZombies = newFiles.any { (it.relativePath ?: it.name).lowercase().contains("/zm/") }
        val totalChars = newFiles.sumOf { it.content.length }
        val decompiledCount = items.count { it.isCompiledBinary && !it.content.startsWith("// Archivo binario compilado") }

        _uiState.update { state ->
            val updatedProject = GscProject(
                name = sourceLabel.ifBlank { "Mod Pack T6" },
                gameMode = if (isZombies) T6GameMode.ZOMBIES else T6GameMode.MULTIPLAYER,
                files = newFiles
            )
            val reports = if (totalChars > 80_000) emptyMap() else validateAllFiles(updatedProject)
            val firstSafe = newFiles.firstOrNull { !T6BuiltinRegistry.isProtectedBaseScript(it.name) }
            val nextOutputName = firstSafe?.name ?: state.bundleOutputName
            val firstFile = newFiles.first()
            val decompNote = if (decompiledCount > 0) " ($decompiledCount descompilados)" else ""

            state.copy(
                selectedTab = StudioTab.EDITOR,
                project = updatedProject,
                activeFileId = firstFile.id,
                editorValue = TextFieldValue(firstFile.content),
                reportsByFile = reports,
                bundleOutputName = nextOutputName,
                bundleResult = bundler.bundle(updatedProject.files, state.bundleMinify),
                asmResult = asmGenerator.generate(updatedProject.files, nextOutputName),
                statusMessage = "Carpeta '$sourceLabel': ${newFiles.size} archivos cargados$decompNote."
            )
        }
    }

    fun adaptMapsToSafeScript() {
        _uiState.update { state ->
            val adapted = state.project.files.mapIndexed { idx, file ->
                val safeName = if (T6BuiltinRegistry.isProtectedBaseScript(file.name)) {
                    if (idx == 0) "mi_mod_menu.gsc" else "parte_${idx + 1}_${file.name.trimStart('_')}"
                } else {
                    file.name
                }
                file.copy(
                    name = safeName,
                    relativePath = null
                )
            }
            val updatedProject = state.project.copy(files = adapted)
            val nextOutput = adapted.firstOrNull()?.name ?: state.bundleOutputName
            state.copy(
                project = updatedProject,
                bundleOutputName = nextOutput,
                reportsByFile = if (adapted.sumOf { it.content.length } > 80_000) emptyMap() else validateAllFiles(updatedProject),
                bundleResult = bundler.bundle(adapted, state.bundleMinify),
                asmResult = asmGenerator.generate(adapted, nextOutput),
                statusMessage = "Rutas 'maps/' adaptadas a 'scripts/mp/' (seguro contra opcode 83 en T6Requiem)."
            )
        }
    }

    fun exportMapsStructureZip(context: Context) {
        val state = _uiState.value
        val uri = state.exportFolderUri
        if (uri == null) {
            _uiState.update { it.copy(statusMessage = "Primero selecciona una carpeta de destino.") }
            return
        }

        val selected = state.project.files.filter { it.includeInBundle }
        if (selected.isEmpty()) {
            _uiState.update { it.copy(statusMessage = "No hay archivos seleccionados.") }
            return
        }

        val subfolder = state.project.gameMode.plutoniumSubfolder
        val headers = buildVirtualProjectHeaders(state.project.files, state.project.gameMode)
        val zipEntries = mutableListOf<Pair<String, ByteArray>>()
        var compiledCount = 0

        for (file in selected) {
            val entryPath = file.relativePath ?: "$subfolder/${file.name}"
            val cachedBin = rawBinaryCache[file.id]

            if (T6NativeCompiler.isAvailable() && !file.content.startsWith("// Archivo binario compilado")) {
                val compiled = T6NativeCompiler.compileToT6Bytecode(
                    scriptPath = entryPath,
                    sourceCode = file.content,
                    gameMode = state.project.gameMode,
                    isClient = entryPath.contains(".csc", ignoreCase = true),
                    projectFiles = headers
                ).getOrNull()

                if (compiled != null) {
                    zipEntries.add(entryPath to compiled)
                    zipEntries.add("source/${file.name}" to file.content.toByteArray(Charsets.UTF_8))
                    compiledCount++
                    continue
                }
            }

            if (cachedBin != null) {
                zipEntries.add(entryPath to cachedBin)
            } else {
                zipEntries.add(entryPath to file.content.toByteArray(Charsets.UTF_8))
            }
        }

        val readme = """
            PACK MAPS T6 EXPORTADO POR T6 GSC STUDIO (Creado por NeroMT)
            =================================================================
            Archivos incluidos: ${selected.size} ($compiledCount compilados a GSC_OBJ)

            - Plutonium T6 (PC): copia la carpeta 'maps/' o 'scripts/' dentro de %localappdata%\Plutonium\storage\t6\
            - T6Requiem 2.4.1 (Android): se recomienda usar "Adaptar a scripts/mp/" si algún archivo reemplaza un script base del juego y provoca opcode 83.
        """.trimIndent() + "\n"

        SafExporter.exportMapsPackZip(
            context = context,
            treeUri = uri,
            projectName = state.project.name,
            entries = zipEntries,
            readme = readme
        ).onSuccess { zipPath ->
            _uiState.update {
                it.copy(statusMessage = "ZIP 'maps/' exportado (${selected.size} archivos, $compiledCount compilados): $zipPath")
            }
        }.onFailure { err ->
            _uiState.update {
                it.copy(statusMessage = "Error al exportar ZIP maps/: ${err.localizedMessage ?: "desconocido"}")
            }
        }
    }

    // ==================== TERMINAL GSC-TOOL (SIN TERMUX) ====================

    fun setTerminalCommand(cmd: String) {
        _uiState.update { it.copy(terminalCommand = cmd) }
    }

    fun clearTerminalLogs() {
        _uiState.update { it.copy(terminalLogs = emptyList()) }
    }

    fun importFileToTerminal(context: Context, uri: Uri) {
        SafExporter.readMultipleGscFiles(context, listOf(uri)).onSuccess { list ->
            val item = list.firstOrNull() ?: return@onSuccess
            val newFile = GscFile(
                name = item.name,
                content = item.content,
                isEntryPoint = false,
                includeInBundle = true,
                relativePath = item.relativePath
            )
            if (item.isCompiledBinary) {
                rawBinaryCache[newFile.id] = item.rawBytes
            }
            val suggestedCmd = if (item.isCompiledBinary) {
                "gsc-tool -m decomp -g t6 -s pc ${item.name}"
            } else {
                "gsc-tool -m comp -g t6 -s pc ${_uiState.value.project.gameMode.plutoniumSubfolder}/${item.name}"
            }
            _uiState.update { state ->
                val remaining = state.project.files.filterNot { it.name.equals(item.name, ignoreCase = true) }
                val updatedProject = state.project.copy(files = remaining + newFile)
                state.copy(
                    project = updatedProject,
                    terminalCommand = suggestedCmd,
                    terminalLogs = state.terminalLogs + TerminalLogEntry(
                        kind = TerminalLogKind.INFO,
                        text = "Archivo cargado en Terminal: ${item.name} (${item.rawBytes.size / 1024} KB)\n${item.summaryText}"
                    )
                )
            }
        }.onFailure { err ->
            appendTerminalLog(
                TerminalLogKind.ERROR,
                "Error al subir archivo a Terminal: ${err.localizedMessage ?: "desconocido"}"
            )
        }
    }

    fun executeTerminalCommand(rawLine: String) {
        val trimmed = rawLine.trim()
        if (trimmed.isEmpty()) return
        appendTerminalLog(TerminalLogKind.COMMAND, "$ $trimmed")

        val tokens = tokenizeCommand(trimmed)
        if (tokens.isEmpty()) return
        val cmd = tokens[0].lowercase()

        when (cmd) {
            "clear", "cls" -> {
                clearTerminalLogs()
                return
            }
            "help", "?" -> {
                appendTerminalLog(
                    TerminalLogKind.INFO,
                    """
                        Comandos compatibles con Termux / xensik gsc-tool:
                          gsc-tool -m decomp -g t6 -s pc <archivo.gsc>
                          gsc-tool -m comp -g t6 -s pc <archivo.gsc>
                          gsc-tool -m disasm -g t6 -s pc <archivo.gsc>
                          inspect <archivo.gsc>
                          ls | pwd | cat <archivo.gsc> | clear
                    """.trimIndent()
                )
                return
            }
            "pwd" -> {
                appendTerminalLog(TerminalLogKind.OUTPUT, "/workspace/${_uiState.value.project.gameMode.plutoniumSubfolder}")
                return
            }
            "ls", "dir" -> {
                val state = _uiState.value
                val text = state.project.files.joinToString("\n") { f ->
                    val bin = rawBinaryCache[f.id]
                    val kindTag = if (bin != null) "${bin.size} B (binario)" else "${f.content.length} B (texto)"
                    "- ${f.relativePath ?: f.name}   [$kindTag]"
                }
                appendTerminalLog(TerminalLogKind.OUTPUT, text)
                return
            }
            "cat" -> {
                val target = tokens.getOrNull(1)
                if (target == null) {
                    appendTerminalLog(TerminalLogKind.ERROR, "Uso: cat <archivo.gsc>")
                    return
                }
                val file = findTerminalFile(target)
                if (file == null) {
                    appendTerminalLog(TerminalLogKind.ERROR, "Archivo no encontrado: $target")
                    return
                }
                val preview = file.content.lineSequence().take(80).joinToString("\n")
                appendTerminalLog(TerminalLogKind.OUTPUT, preview)
                return
            }
            "inspect", "info" -> {
                val target = tokens.getOrNull(1)
                if (target == null) {
                    appendTerminalLog(TerminalLogKind.ERROR, "Uso: inspect <archivo.gsc>")
                    return
                }
                val file = findTerminalFile(target)
                if (file == null) {
                    appendTerminalLog(TerminalLogKind.ERROR, "Archivo no encontrado: $target")
                    return
                }
                val bytes = rawBinaryCache[file.id] ?: file.content.toByteArray(Charsets.UTF_8)
                val info = T6GscObjInspector.inspect(bytes, file.name)
                val stringsLine = if (info.previewStrings.isNotEmpty()) {
                    "\nStrings: ${info.previewStrings.joinToString(", ")}"
                } else ""
                appendTerminalLog(TerminalLogKind.INFO, "${info.summaryText}\nMagic: ${info.magicHex}$stringsLine")
                return
            }
            "gsc-tool", "./gsc-tool", "t6-gsc-cli", "gsc" -> {
                runGscToolCommand(tokens)
                return
            }
            else -> {
                appendTerminalLog(
                    TerminalLogKind.ERROR,
                    "Comando no reconocido: '${tokens[0]}'. Escribe 'help' para ver las opciones."
                )
            }
        }
    }

    private fun runGscToolCommand(tokens: List<String>) {
        var mode = ""
        var inputArg = ""
        var outputArg: String? = null
        var isClient = false
        var fixup = true
        val positional = mutableListOf<String>()

        var i = 1
        while (i < tokens.size) {
            val tk = tokens[i]
            val lower = tk.lowercase()
            when {
                (lower == "-m" || lower == "--mode") && i + 1 < tokens.size -> mode = tokens[++i].lowercase()
                (lower == "-g" || lower == "--game") && i + 1 < tokens.size -> i++
                (lower == "-s" || lower == "--system") && i + 1 < tokens.size -> i++
                (lower == "-i" || lower == "--input") && i + 1 < tokens.size -> inputArg = tokens[++i]
                (lower == "-o" || lower == "--output") && i + 1 < tokens.size -> outputArg = tokens[++i]
                lower == "--client" || lower == "-c" -> isClient = true
                lower == "--nofixup" -> fixup = false
                !tk.startsWith("-") -> positional.add(tk)
            }
            i++
        }

        val normalizedMode = when (mode) {
            "comp", "compile" -> "comp"
            "decomp", "decompile" -> "decomp"
            "disasm", "disassemble" -> "disasm"
            else -> {
                appendTerminalLog(TerminalLogKind.ERROR, "Falta -m decomp | comp | disasm.")
                return
            }
        }

        val target = inputArg.ifEmpty { positional.firstOrNull().orEmpty() }
        if (target.isEmpty()) {
            appendTerminalLog(TerminalLogKind.ERROR, "Falta el archivo de entrada. Ej: gsc-tool -m $normalizedMode -g t6 -s pc mi_menu.gsc")
            return
        }

        val file = findTerminalFile(target)
        if (file == null) {
            appendTerminalLog(TerminalLogKind.ERROR, "No se encontró '$target' en el proyecto. Súbelo arriba o revisa 'ls'.")
            return
        }

        if (!T6NativeCompiler.isAvailable()) {
            appendTerminalLog(
                TerminalLogKind.ERROR,
                "Compilador nativo no disponible en este build (${T6NativeCompiler.engineVersion()}). Compila el APK mediante GitHub Actions con NDK."
            )
            return
        }

        val state = _uiState.value
        val clientFlag = isClient || target.contains(".csc", ignoreCase = true)

        if (normalizedMode == "comp") {
            if (rawBinaryCache[file.id] != null && file.content.startsWith("// Archivo binario compilado")) {
                appendTerminalLog(TerminalLogKind.ERROR, "'${file.name}' ya es bytecode binario sin fuente editable.")
                return
            }
            val scriptPath = if ('/' in target) target else "${state.project.gameMode.plutoniumSubfolder}/${file.name}"
            T6NativeCompiler.compileToT6Bytecode(
                scriptPath = scriptPath,
                sourceCode = file.content,
                gameMode = state.project.gameMode,
                isClient = clientFlag,
                projectFiles = buildVirtualProjectHeaders(state.project.files, state.project.gameMode)
            ).onSuccess { compiled ->
                val outName = outputArg ?: file.name
                appendTerminalLog(
                    kind = TerminalLogKind.SUCCESS,
                    text = "Compilado OK (${compiled.size} B) -> $scriptPath",
                    outputName = outName,
                    outputBytes = compiled
                )
            }.onFailure { err ->
                appendTerminalLog(
                    TerminalLogKind.ERROR,
                    "gsc-tool (compile) falló:\n${err.localizedMessage ?: "error desconocido"}"
                )
            }
            return
        }

        val rawBytes = rawBinaryCache[file.id]
        if (rawBytes == null) {
            appendTerminalLog(
                TerminalLogKind.ERROR,
                "'${file.name}' es texto fuente, no bytecode compilado. Para compilar usa: gsc-tool -m comp -g t6 -s pc ${state.project.gameMode.plutoniumSubfolder}/${file.name}"
            )
            return
        }

        if (normalizedMode == "disasm") {
            T6NativeCompiler.disassembleT6Bytecode(rawBytes, t6Fixup = fixup, isClient = clientFlag).onSuccess { asmText ->
                val asmName = outputArg ?: (file.name.removeSuffix(".gsc") + ".gscasm")
                val preview = asmText.lineSequence().take(80).joinToString("\n")
                appendTerminalLog(
                    kind = TerminalLogKind.SUCCESS,
                    text = "Desensamblado OK (${asmText.length} B):\n$preview",
                    outputName = asmName,
                    outputBytes = asmText.toByteArray(Charsets.UTF_8)
                )
            }.onFailure { err ->
                appendTerminalLog(TerminalLogKind.ERROR, "gsc-tool (disasm) falló:\n${err.localizedMessage ?: "error"}")
            }
            return
        }

        val info = T6GscObjInspector.inspect(rawBytes, file.name)
        T6NativeCompiler.decompileT6Bytecode(rawBytes, t6Fixup = fixup, isClient = clientFlag).onSuccess { decoded ->
            val outName = outputArg ?: "decomp_${file.name.trimStart('_')}"
            val outFile = GscFile(name = outName, content = decoded, isEntryPoint = false, includeInBundle = true)
            _uiState.update { cur ->
                val kept = cur.project.files.filterNot { it.name.equals(outName, ignoreCase = true) }
                cur.copy(project = cur.project.copy(files = kept + outFile))
            }
            val linesTotal = decoded.count { it == '\n' } + 1
            val preview = decoded.lineSequence().take(45).joinToString("\n")
            appendTerminalLog(
                kind = TerminalLogKind.SUCCESS,
                text = "Descompilado OK ($linesTotal líneas, ${decoded.length} B) -> $outName\n\n$preview",
                outputName = outName,
                outputBytes = decoded.toByteArray(Charsets.UTF_8),
                targetFileId = outFile.id
            )
        }.onFailure { err ->
            val gscStudioHint = if ((info.scriptName ?: "").contains("_imcsx_gsc_studio", ignoreCase = true) || info.csegSize == 0L) {
                "\n\nDiagnóstico: ${info.summaryText}\nEste archivo fue compilado con GSC Studio (iMCSx) con CRC/cseg alterados o protección anti-descompilado."
            } else ""
            appendTerminalLog(
                TerminalLogKind.ERROR,
                "gsc-tool (decomp) devolvió error:\n${err.localizedMessage ?: "error desconocido"}$gscStudioHint"
            )
        }
    }

    fun saveTerminalOutputBytes(context: Context, fileName: String, bytes: ByteArray) {
        val uri = _uiState.value.exportFolderUri
        if (uri == null) {
            _uiState.update { it.copy(statusMessage = "Primero selecciona una carpeta destino.") }
            return
        }
        SafExporter.exportBinaryFile(context, uri, fileName, bytes).onSuccess { path ->
            _uiState.update { it.copy(statusMessage = "Guardado desde Terminal: $path") }
        }.onFailure { err ->
            _uiState.update { it.copy(statusMessage = "Error al guardar: ${err.localizedMessage ?: "desconocido"}") }
        }
    }

    private fun appendTerminalLog(
        kind: TerminalLogKind,
        text: String,
        outputName: String? = null,
        outputBytes: ByteArray? = null,
        targetFileId: String? = null
    ) {
        _uiState.update { state ->
            state.copy(
                terminalLogs = state.terminalLogs + TerminalLogEntry(
                    kind = kind,
                    text = text,
                    outputName = outputName,
                    outputBytes = outputBytes,
                    targetFileId = targetFileId
                )
            )
        }
    }

    private fun findTerminalFile(rawTarget: String): GscFile? {
        val clean = rawTarget.trim().replace('\\', '/').removePrefix("./").lowercase()
        val base = clean.substringAfterLast('/')
        val files = _uiState.value.project.files
        return files.firstOrNull { (it.relativePath ?: "").lowercase() == clean }
            ?: files.firstOrNull { it.name.lowercase() == clean }
            ?: files.firstOrNull { it.name.lowercase() == base }
    }

    private fun tokenizeCommand(line: String): List<String> {
        val tokens = mutableListOf<String>()
        val sb = StringBuilder()
        var quote: Char? = null
        for (ch in line) {
            if (quote != null) {
                if (ch == quote) quote = null else sb.append(ch)
            } else if (ch == '"' || ch == '\'') {
                quote = ch
            } else if (ch.isWhitespace()) {
                if (sb.isNotEmpty()) {
                    tokens.add(sb.toString())
                    sb.clear()
                }
            } else {
                sb.append(ch)
            }
        }
        if (sb.isNotEmpty()) tokens.add(sb.toString())
        return tokens
    }

    fun insertGeneratedOption(
        menuId: String,
        optionLabel: String,
        functionName: String,
        kind: T6OptionKind,
        extraParam: String
    ) {
        val (addOptionCall, fnBody) = T6OptionGenerator.generate(
            menuId = menuId,
            optionLabel = optionLabel,
            functionName = functionName,
            kind = kind,
            extraParam = extraParam
        )

        val currentText = _uiState.value.editorValue.text
        val cursor = _uiState.value.editorValue.selection.start.coerceIn(0, currentText.length)
        val withCall = currentText.substring(0, cursor) + addOptionCall + "\n" + currentText.substring(cursor)
        val finalCode = withCall.trimEnd() + "\n\n" + fnBody + "\n"

        onCodeChanged(TextFieldValue(text = finalCode, selection = TextRange(cursor + addOptionCall.length)))
        _uiState.update { it.copy(statusMessage = "Opción '$optionLabel' y su función añadidas.") }
    }

    fun onCodeChanged(newValue: TextFieldValue) {
        _uiState.update { state ->
            val currentFile = state.activeFile ?: return@update state
            val textChanged = newValue.text != currentFile.content
            val updatedFiles = if (textChanged) {
                state.project.files.map { file ->
                    if (file.id == currentFile.id) file.copy(content = newValue.text) else file
                }
            } else {
                state.project.files
            }
            val updatedProject = if (textChanged) state.project.copy(files = updatedFiles) else state.project
            val reports = if (!textChanged || newValue.text.length > 50_000) {
                state.reportsByFile
            } else {
                validateAllFiles(updatedProject)
            }
            val otherCodes = updatedFiles.filter { it.id != currentFile.id }.map { it.content }
            val (prefix, suggestions) = autocomplete.suggest(
                newValue.text,
                newValue.selection.start,
                otherCodes
            )

            state.copy(
                project = updatedProject,
                editorValue = newValue,
                reportsByFile = reports,
                autocompletePrefix = prefix,
                suggestions = suggestions
            )
        }
    }

    fun applySuggestion(suggestion: AutocompleteSuggestion) {
        val state = _uiState.value
        val current = state.editorValue
        val text = current.text
        val cursor = current.selection.start.coerceIn(0, text.length)
        val prefixLen = state.autocompletePrefix.length
        val replaceStart = (cursor - prefixLen).coerceAtLeast(0)

        val newText = text.substring(0, replaceStart) + suggestion.insertText + text.substring(cursor)
        val newCursor = replaceStart + suggestion.insertText.length

        onCodeChanged(TextFieldValue(text = newText, selection = TextRange(newCursor)))
    }

    fun insertQuickText(snippet: String) {
        val current = _uiState.value.editorValue
        val text = current.text
        val start = current.selection.min.coerceIn(0, text.length)
        val end = current.selection.max.coerceIn(0, text.length)

        val newText = text.substring(0, start) + snippet + text.substring(end)
        val newCursor = start + snippet.length

        onCodeChanged(TextFieldValue(text = newText, selection = TextRange(newCursor)))
    }

    fun jumpToIssue(issue: ValidationIssue) {
        _uiState.update { state ->
            val targetFile = state.project.files.firstOrNull { it.name == issue.fileName }
                ?: state.activeFile
                ?: return@update state

            val offset = lineColumnToOffset(targetFile.content, issue.line, issue.column)
            state.copy(
                selectedTab = StudioTab.EDITOR,
                activeFileId = targetFile.id,
                scrollToLineTrigger = issue.line,
                editorValue = TextFieldValue(
                    text = targetFile.content,
                    selection = TextRange(offset)
                )
            )
        }
    }

    fun consumeScrollTrigger() {
        _uiState.update { it.copy(scrollToLineTrigger = null) }
    }

    fun revalidateProject() {
        _uiState.update { state ->
            val reports = validateAllFiles(state.project)
            state.copy(
                reportsByFile = reports,
                statusMessage = "Validación completada: ${reports.values.sumOf { it.errorCount }} errores."
            )
        }
    }

    fun toggleFileInBundle(fileId: String) {
        _uiState.update { state ->
            val updatedFiles = state.project.files.map {
                if (it.id == fileId) it.copy(includeInBundle = !it.includeInBundle) else it
            }
            val updatedProject = state.project.copy(files = updatedFiles)
            state.copy(
                project = updatedProject,
                bundleResult = bundler.bundle(updatedProject.files, state.bundleMinify),
                asmResult = asmGenerator.generate(updatedProject.files, state.bundleOutputName)
            )
        }
    }

    fun setBundleMinify(minify: Boolean) {
        _uiState.update { state ->
            state.copy(
                bundleMinify = minify,
                bundleResult = bundler.bundle(state.project.files, minify)
            )
        }
    }

    fun setBundleOutputName(name: String) {
        _uiState.update { state ->
            state.copy(
                bundleOutputName = name,
                asmResult = asmGenerator.generate(state.project.files, name)
            )
        }
    }

    fun setGameMode(mode: T6GameMode) {
        _uiState.update { state ->
            state.copy(project = state.project.copy(gameMode = mode))
        }
    }

    fun setClientTarget(target: T6ClientTarget) {
        _uiState.update { it.copy(clientTarget = target) }
    }

    fun setExportFolder(context: Context, treeUri: Uri) {
        val folderName = SafExporter.persistFolderPermission(context, treeUri)
        _uiState.update {
            it.copy(
                exportFolderUri = treeUri,
                exportFolderName = folderName,
                statusMessage = "Carpeta seleccionada: $folderName"
            )
        }
    }

    fun exportBundledGsc(context: Context) {
        val state = _uiState.value
        val uri = state.exportFolderUri
        if (uri == null) {
            _uiState.update { it.copy(statusMessage = "Primero selecciona una carpeta de destino.") }
            return
        }

        val bundle = bundler.bundle(state.project.files, state.bundleMinify)
        if (bundle.outputCode.isBlank()) {
            _uiState.update { it.copy(statusMessage = "No hay archivos seleccionados para empaquetar.") }
            return
        }

        val result = SafExporter.exportGscFile(
            context = context,
            treeUri = uri,
            rawFileName = state.bundleOutputName,
            content = bundle.outputCode
        )

        result.onSuccess { exportedPath ->
            val msg = if (T6BuiltinRegistry.isProtectedBaseScript(state.bundleOutputName)) {
                "Exportado en $exportedPath (Aviso: renombrar para no sobrescribir script base)."
            } else {
                "Exportado correctamente: $exportedPath"
            }
            _uiState.update {
                it.copy(
                    bundleResult = bundle,
                    statusMessage = msg
                )
            }
        }.onFailure { err ->
            _uiState.update {
                it.copy(statusMessage = "Error al exportar: ${err.localizedMessage ?: "desconocido"}")
            }
        }
    }

    fun exportToGameStructure(context: Context) {
        val state = _uiState.value
        val uri = state.exportFolderUri
        if (uri == null) {
            _uiState.update { it.copy(statusMessage = "Primero selecciona la carpeta raíz del juego o mods.") }
            return
        }

        val bundle = bundler.bundle(state.project.files, state.bundleMinify)
        if (bundle.outputCode.isBlank()) {
            _uiState.update { it.copy(statusMessage = "No hay archivos seleccionados para empaquetar.") }
            return
        }

        SafExporter.exportGameModStructure(
            context = context,
            treeUri = uri,
            gameMode = state.project.gameMode,
            rawFileName = state.bundleOutputName,
            content = bundle.outputCode
        ).onSuccess { exportedPath ->
            val msg = if (T6BuiltinRegistry.isProtectedBaseScript(state.bundleOutputName)) {
                "Guardado en $exportedPath (Aviso: renombra el archivo para evitar opcode 83)."
            } else {
                "Mod exportado en estructura del juego: $exportedPath"
            }
            _uiState.update { it.copy(bundleResult = bundle, statusMessage = msg) }
        }.onFailure { err ->
            _uiState.update {
                it.copy(statusMessage = "Error al exportar mod: ${err.localizedMessage ?: "desconocido"}")
            }
        }
    }

    fun compileAndExportT6Bytecode(context: Context) {
        val state = _uiState.value
        val uri = state.exportFolderUri
        if (uri == null) {
            _uiState.update { it.copy(statusMessage = "Primero selecciona una carpeta de destino.") }
            return
        }

        val bundle = bundler.bundle(state.project.files, state.bundleMinify)
        if (bundle.outputCode.isBlank()) {
            _uiState.update { it.copy(statusMessage = "No hay archivos seleccionados para compilar.") }
            return
        }

        val compiled = T6NativeCompiler.compileToT6Bytecode(
            scriptPath = state.bundleOutputName,
            sourceCode = bundle.outputCode,
            gameMode = state.project.gameMode,
            isClient = state.bundleOutputName.contains(".csc", ignoreCase = true),
            projectFiles = buildVirtualProjectHeaders(state.project.files, state.project.gameMode)
        ).getOrElse { err ->
            _uiState.update {
                it.copy(statusMessage = "Error compilador T6: ${err.localizedMessage ?: "desconocido"}")
            }
            return
        }

        SafExporter.exportBinaryFile(
            context = context,
            treeUri = uri,
            rawFileName = state.bundleOutputName,
            bytes = compiled
        ).onSuccess { exportedPath ->
            val msg = if (T6BuiltinRegistry.isProtectedBaseScript(state.bundleOutputName)) {
                "Compilado GSC_OBJ (${compiled.size} B) en $exportedPath (Aviso: renombra para no sobrescribir base)."
            } else {
                "Compilado T6 nativo OK (${compiled.size} B): $exportedPath"
            }
            _uiState.update {
                it.copy(
                    bundleResult = bundle,
                    lastCompiledBytes = compiled.size,
                    statusMessage = msg
                )
            }
        }.onFailure { err ->
            _uiState.update {
                it.copy(statusMessage = "Error al guardar .gsc compilado: ${err.localizedMessage ?: "desconocido"}")
            }
        }
    }

    fun compileAndExportToGameStructure(context: Context) {
        val state = _uiState.value
        val uri = state.exportFolderUri
        if (uri == null) {
            _uiState.update { it.copy(statusMessage = "Primero selecciona la carpeta 't6r/data' o carpeta de mods.") }
            return
        }

        val bundle = bundler.bundle(state.project.files, state.bundleMinify)
        if (bundle.outputCode.isBlank()) {
            _uiState.update { it.copy(statusMessage = "No hay archivos seleccionados para compilar.") }
            return
        }

        val compiled = T6NativeCompiler.compileToT6Bytecode(
            scriptPath = state.bundleOutputName,
            sourceCode = bundle.outputCode,
            gameMode = state.project.gameMode,
            isClient = state.bundleOutputName.contains(".csc", ignoreCase = true),
            projectFiles = buildVirtualProjectHeaders(state.project.files, state.project.gameMode)
        ).getOrElse { err ->
            _uiState.update {
                it.copy(statusMessage = "Error compilador T6: ${err.localizedMessage ?: "desconocido"}")
            }
            return
        }

        SafExporter.exportBinaryGameModStructure(
            context = context,
            treeUri = uri,
            gameMode = state.project.gameMode,
            rawFileName = state.bundleOutputName,
            bytes = compiled
        ).onSuccess { exportedPath ->
            val msg = if (T6BuiltinRegistry.isProtectedBaseScript(state.bundleOutputName)) {
                "Binario guardado en $exportedPath (Aviso: renombra para evitar opcode 83)."
            } else {
                "Binario T6 compilado (${compiled.size} B) en $exportedPath"
            }
            _uiState.update {
                it.copy(
                    bundleResult = bundle,
                    lastCompiledBytes = compiled.size,
                    statusMessage = msg
                )
            }
        }.onFailure { err ->
            _uiState.update {
                it.copy(statusMessage = "Error al guardar binario en estructura del juego: ${err.localizedMessage ?: "desconocido"}")
            }
        }
    }

    fun exportModZip(context: Context) {
        val state = _uiState.value
        val uri = state.exportFolderUri
        if (uri == null) {
            _uiState.update { it.copy(statusMessage = "Primero selecciona una carpeta de destino.") }
            return
        }

        val bundle = bundler.bundle(state.project.files, state.bundleMinify)
        if (bundle.outputCode.isBlank()) {
            _uiState.update { it.copy(statusMessage = "No hay archivos seleccionados para empaquetar.") }
            return
        }

        val compiledBytecode = if (T6NativeCompiler.isAvailable()) {
            T6NativeCompiler.compileToT6Bytecode(
                scriptPath = state.bundleOutputName,
                sourceCode = bundle.outputCode,
                gameMode = state.project.gameMode,
                isClient = state.bundleOutputName.contains(".csc", ignoreCase = true),
                projectFiles = buildVirtualProjectHeaders(state.project.files, state.project.gameMode)
            ).getOrElse { err ->
                _uiState.update {
                    it.copy(statusMessage = "Error al compilar para ZIP: ${err.localizedMessage ?: "desconocido"}")
                }
                return
            }
        } else {
            null
        }

        val asm = asmGenerator.generate(state.project.files, state.bundleOutputName)
        SafExporter.exportModZip(
            context = context,
            treeUri = uri,
            projectName = state.project.name,
            gameMode = state.project.gameMode,
            rawFileName = state.bundleOutputName,
            content = bundle.outputCode,
            asmContent = asm.asmCode,
            compiledBytecode = compiledBytecode
        ).onSuccess { zipPath ->
            val compiledNote = compiledBytecode?.let { " (incluye GSC_OBJ ${it.size} B)" } ?: ""
            _uiState.update {
                it.copy(
                    bundleResult = bundle,
                    asmResult = asm,
                    lastCompiledBytes = compiledBytecode?.size ?: it.lastCompiledBytes,
                    statusMessage = "Paquete Mod T6 (.zip)$compiledNote exportado: $zipPath"
                )
            }
        }.onFailure { err ->
            _uiState.update {
                it.copy(statusMessage = "Error al crear ZIP: ${err.localizedMessage ?: "desconocido"}")
            }
        }
    }

    private fun buildVirtualProjectHeaders(
        files: List<GscFile>,
        gameMode: T6GameMode
    ): Map<String, ByteArray> {
        val map = linkedMapOf<String, ByteArray>()
        for (file in files) {
            val cleanName = file.name.replace('\\', '/')
            val bytes = file.content.toByteArray(Charsets.UTF_8)
            map[cleanName] = bytes
            map["${gameMode.plutoniumSubfolder}/$cleanName"] = bytes
        }
        return map
    }

    fun exportGscAsm(context: Context) {
        val state = _uiState.value
        val uri = state.exportFolderUri
        if (uri == null) {
            _uiState.update { it.copy(statusMessage = "Primero selecciona una carpeta de destino.") }
            return
        }

        val asm = asmGenerator.generate(state.project.files, state.bundleOutputName)
        if (asm.functionCount == 0 && asm.asmCode.isBlank()) {
            _uiState.update { it.copy(statusMessage = "No hay archivos seleccionados para generar .gscasm.") }
            return
        }

        SafExporter.exportGscAsmFile(
            context = context,
            treeUri = uri,
            rawFileName = state.bundleOutputName,
            asmContent = asm.asmCode
        ).onSuccess { asmPath ->
            _uiState.update {
                it.copy(
                    asmResult = asm,
                    statusMessage = "IR .gscasm exportado: $asmPath"
                )
            }
        }.onFailure { err ->
            _uiState.update {
                it.copy(statusMessage = "Error al exportar .gscasm: ${err.localizedMessage ?: "desconocido"}")
            }
        }
    }

    fun loadTemplate(template: T6MenuTemplate) {
        rawBinaryCache.clear()
        val freshFiles = template.project.files.map { it.copy() }
        val newProject = template.project.copy(files = freshFiles)
        val firstFile = freshFiles.first()
        val reports = validateAllFiles(newProject)
        val bundle = bundler.bundle(freshFiles, _uiState.value.bundleMinify)
        val nextOutName = if (template.id == "t6_requiem_safe_example") "t6r_ejemplo_menu.gsc" else _uiState.value.bundleOutputName
        val asm = asmGenerator.generate(freshFiles, nextOutName)

        _uiState.update {
            it.copy(
                selectedTab = StudioTab.EDITOR,
                project = newProject,
                activeFileId = firstFile.id,
                editorValue = TextFieldValue(firstFile.content),
                reportsByFile = reports,
                bundleResult = bundle,
                asmResult = asm,
                clientTarget = if (template.id == "t6_requiem_safe_example") T6ClientTarget.T6_REQUIEM else it.clientTarget,
                bundleOutputName = nextOutName,
                statusMessage = "Plantilla '${template.title}' cargada en el editor."
            )
        }
    }

    fun loadTemplateToValidator(template: T6MenuTemplate) {
        rawBinaryCache.clear()
        val freshFiles = template.project.files.map { it.copy() }
        val newProject = template.project.copy(files = freshFiles)
        val firstFile = freshFiles.first()
        val reports = validateAllFiles(newProject)
        val bundle = bundler.bundle(freshFiles, _uiState.value.bundleMinify)

        _uiState.update {
            it.copy(
                selectedTab = StudioTab.VALIDATOR,
                project = newProject,
                activeFileId = firstFile.id,
                editorValue = TextFieldValue(firstFile.content),
                reportsByFile = reports,
                bundleResult = bundle,
                statusMessage = "Demo '${template.title}' abierta en el Validador."
            )
        }
    }

    fun clearStatusMessage() {
        _uiState.update { it.copy(statusMessage = null) }
    }

    private fun validateAllFiles(project: GscProject): Map<String, GscValidationReport> {
        return validator.validateProject(
            project.files.map { Triple(it.name, it.content, it.isEntryPoint) }
        )
    }

    private fun lineColumnToOffset(text: String, targetLine: Int, targetColumn: Int): Int {
        var line = 1
        var col = 1
        for (i in text.indices) {
            if (line == targetLine && col == targetColumn) return i
            if (text[i] == '\n') {
                if (line == targetLine) return i
                line++
                col = 1
            } else {
                col++
            }
        }
        return text.length
    }

    // ==================== CUSTOM CAMOS STUDIO (.IWI T6) ====================

    private fun currentCamoSlot(state: StudioUiState = _uiState.value): T6CamoSlot {
        val scoped = T6CamoCatalog.slotsForScope(state.camoGameScope)
        return scoped.firstOrNull { it.id == state.camoSlotId }
            ?: scoped.firstOrNull()
            ?: T6CamoCatalog.slots.first()
    }

    fun setCamoGameScope(scope: CamoGameScope) {
        val scoped = T6CamoCatalog.slotsForScope(scope)
        val matchingSlot = scoped.firstOrNull { it.category == _uiState.value.camoAdjustments.mode }
            ?: scoped.firstOrNull()
            ?: T6CamoCatalog.slots.first()
        _uiState.update { state ->
            val nextAdj = state.camoAdjustments.copy(
                mode = matchingSlot.category,
                format = matchingSlot.recommendedFormat,
                blackToAlphaGlow = matchingSlot.category == CamoCategory.ANIMATED,
                glowBoost = if (matchingSlot.category == CamoCategory.ANIMATED) maxOf(state.camoAdjustments.glowBoost, 50) else state.camoAdjustments.glowBoost
            )
            state.copy(
                camoGameScope = scope,
                camoSlotId = matchingSlot.id,
                camoOutputName = matchingSlot.defaultFileName,
                camoAdjustments = nextAdj,
                camoPreviewArgb = buildPreviewPixels(state.camoUploadedArgb, state.camoUploadedSize, state.camoRecipeId, nextAdj)
            )
        }
    }

    fun setCamoMode(mode: CamoCategory) {
        val scoped = T6CamoCatalog.slotsForScope(_uiState.value.camoGameScope)
        val matchingSlot = scoped.firstOrNull { it.category == mode }
            ?: scoped.firstOrNull()
            ?: T6CamoCatalog.slots.first()
        _uiState.update { state ->
            val nextAdj = state.camoAdjustments.copy(
                mode = mode,
                format = if (mode == CamoCategory.ANIMATED) IwiPixelFormat.DXT5 else IwiPixelFormat.DXT1,
                blackToAlphaGlow = mode == CamoCategory.ANIMATED,
                glowBoost = if (mode == CamoCategory.ANIMATED) maxOf(state.camoAdjustments.glowBoost, 50) else 0
            )
            state.copy(
                camoSlotId = matchingSlot.id,
                camoOutputName = matchingSlot.defaultFileName,
                camoAdjustments = nextAdj,
                camoPreviewArgb = buildPreviewPixels(state.camoUploadedArgb, state.camoUploadedSize, state.camoRecipeId, nextAdj)
            )
        }
    }

    fun selectCamoSlot(slotId: String) {
        val slot = T6CamoCatalog.slots.firstOrNull { it.id == slotId } ?: return
        _uiState.update { state ->
            val nextAdj = state.camoAdjustments.copy(
                mode = slot.category,
                format = slot.recommendedFormat,
                blackToAlphaGlow = slot.category == CamoCategory.ANIMATED,
                glowBoost = if (slot.category == CamoCategory.ANIMATED && state.camoAdjustments.glowBoost == 0) 50 else state.camoAdjustments.glowBoost
            )
            state.copy(
                camoSlotId = slot.id,
                camoOutputName = slot.defaultFileName,
                camoAdjustments = nextAdj,
                camoPreviewArgb = buildPreviewPixels(state.camoUploadedArgb, state.camoUploadedSize, state.camoRecipeId, nextAdj)
            )
        }
    }

    fun setCamoOutputName(name: String) {
        _uiState.update { it.copy(camoOutputName = name) }
    }

    fun resetCamo() {
        val slot = currentCamoSlot()
        val defaultRecipe = T6CamoCatalog.recipes.first()
        val nextAdj = CamoAdjustments(
            mode = slot.category,
            animationStyle = AnimationStyle.LAYERED,
            resolution = 512,
            format = slot.recommendedFormat,
            tileRepeat = 1,
            rotationDeg = 0,
            blackToAlphaGlow = slot.category == CamoCategory.ANIMATED,
            glowBoost = 50
        )
        _uiState.update { state ->
            state.copy(
                camoUploadedImageName = null,
                camoUploadedArgb = null,
                camoRecipeId = defaultRecipe.id,
                camoOutputName = slot.defaultFileName,
                camoAdjustments = nextAdj,
                camoPreviewArgb = buildPreviewPixels(null, 256, defaultRecipe.id, nextAdj),
                statusMessage = "Camo reiniciado para ${slot.equipName}."
            )
        }
    }

    fun selectCamoRecipe(recipeId: String) {
        val recipe = T6CamoCatalog.recipes.firstOrNull { it.id == recipeId } ?: return
        _uiState.update { state ->
            val nextAdj = state.camoAdjustments.copy(
                brightness = recipe.defaultBrightness,
                contrast = recipe.defaultContrast,
                saturation = recipe.defaultSaturation,
                glowBoost = recipe.defaultGlowBoost
            )
            state.copy(
                camoUploadedImageName = null,
                camoUploadedArgb = null,
                camoRecipeId = recipe.id,
                camoAdjustments = nextAdj,
                camoPreviewArgb = buildPreviewPixels(null, 256, recipe.id, nextAdj),
                statusMessage = "Patrón '${recipe.label}' aplicado."
            )
        }
    }

    fun importCamoImageFromPhone(context: Context, uri: Uri, displayName: String) {
        T6IwiEncoder.decodeImageUriToArgb(context, uri, targetSize = 512).onSuccess { (pixels, w, _) ->
            _uiState.update { state ->
                state.copy(
                    camoUploadedImageName = displayName,
                    camoUploadedArgb = pixels,
                    camoUploadedSize = w,
                    camoPreviewArgb = buildPreviewPixels(pixels, w, state.camoRecipeId, state.camoAdjustments),
                    statusMessage = "Imagen '$displayName' cargada (${w}x$w)."
                )
            }
        }.onFailure { err ->
            _uiState.update {
                it.copy(statusMessage = "Error al cargar imagen: ${err.localizedMessage ?: "desconocido"}")
            }
        }
    }

    fun clearUploadedCamoImage() {
        _uiState.update { state ->
            state.copy(
                camoUploadedImageName = null,
                camoUploadedArgb = null,
                camoPreviewArgb = buildPreviewPixels(null, 256, state.camoRecipeId, state.camoAdjustments),
                statusMessage = "Usando patrón base procedural."
            )
        }
    }

    fun updateCamoAdjustments(next: CamoAdjustments) {
        _uiState.update { state ->
            state.copy(
                camoAdjustments = next,
                camoPreviewArgb = buildPreviewPixels(state.camoUploadedArgb, state.camoUploadedSize, state.camoRecipeId, next)
            )
        }
    }

    private fun buildPreviewPixels(
        uploadedArgb: IntArray?,
        uploadedSize: Int,
        recipeId: String,
        adj: CamoAdjustments
    ): IntArray {
        val previewAdj = adj.copy(resolution = 256)
        val src = uploadedArgb ?: T6IwiEncoder.generateProceduralArgb(recipeId, 256)
        val srcSize = if (uploadedArgb != null) uploadedSize else 256
        return T6IwiEncoder.processCamoArgb(src, srcSize, srcSize, previewAdj)
    }

    private fun compileCurrentCamoPack(): List<IwiBuildResult> {
        val state = _uiState.value
        val slot = currentCamoSlot(state)
        val adj = state.camoAdjustments
        val targetSize = adj.resolution
        val uploaded = state.camoUploadedArgb
        val (src, srcSize) = if (uploaded != null) {
            uploaded to state.camoUploadedSize
        } else {
            T6IwiEncoder.generateProceduralArgb(state.camoRecipeId, targetSize) to targetSize
        }
        val processed = T6IwiEncoder.processCamoArgb(src, srcSize, srcSize, adj, targetSize, targetSize)
        return T6IwiEncoder.buildCamoPackFiles(
            slot = slot,
            processedSquare = processed,
            squareSize = targetSize,
            adj = adj,
            primaryOverrideName = state.camoOutputName
        )
    }

    fun exportCamoIwiDirect(context: Context) {
        val uri = _uiState.value.exportFolderUri
        if (uri == null) {
            _uiState.update { it.copy(statusMessage = "Primero selecciona una carpeta destino.") }
            return
        }
        val primary = compileCurrentCamoPack().first()
        SafExporter.exportIwiFile(context, uri, primary.fileName, primary.bytes).onSuccess { path ->
            _uiState.update { it.copy(statusMessage = "Camo .iwi principal guardado (${primary.bytes.size / 1024} KB): $path") }
        }.onFailure { err ->
            _uiState.update { it.copy(statusMessage = "Error al exportar .iwi: ${err.localizedMessage ?: "desconocido"}") }
        }
    }

    fun exportCamoToImagesFolder(context: Context) {
        val uri = _uiState.value.exportFolderUri
        if (uri == null) {
            _uiState.update { it.copy(statusMessage = "Primero selecciona la carpeta 't6r/data' o carpeta de mods.") }
            return
        }
        val pack = compileCurrentCamoPack()
        SafExporter.exportMultiIwiToImagesStructure(
            context = context,
            treeUri = uri,
            files = pack.map { it.fileName to it.bytes }
        ).onSuccess { path ->
            _uiState.update { it.copy(statusMessage = "${pack.size} archivos .iwi guardados en $path") }
        }.onFailure { err ->
            _uiState.update { it.copy(statusMessage = "Error al guardar en images/: ${err.localizedMessage ?: "desconocido"}") }
        }
    }

    fun exportCamoZip(context: Context) {
        val state = _uiState.value
        val uri = state.exportFolderUri
        if (uri == null) {
            _uiState.update { it.copy(statusMessage = "Primero selecciona una carpeta destino.") }
            return
        }
        val slot = currentCamoSlot(state)
        val pack = compileCurrentCamoPack()
        val styleText = if (slot.supportsAnimationStyle) {
            state.camoAdjustments.animationStyle.label
        } else {
            state.camoAdjustments.mode.label
        }
        SafExporter.exportMultiIwiCamoZip(
            context = context,
            treeUri = uri,
            slotLabel = slot.label,
            equipName = slot.equipName,
            files = pack.map { it.fileName to it.bytes },
            modeLabel = styleText,
            formatLabel = state.camoAdjustments.format.name,
            resolution = state.camoAdjustments.resolution
        ).onSuccess { path ->
            _uiState.update { it.copy(statusMessage = "Pack Camo ZIP (${pack.size} .iwi) exportado: $path") }
        }.onFailure { err ->
            _uiState.update { it.copy(statusMessage = "Error al exportar ZIP de camo: ${err.localizedMessage ?: "desconocido"}") }
        }
    }
}
