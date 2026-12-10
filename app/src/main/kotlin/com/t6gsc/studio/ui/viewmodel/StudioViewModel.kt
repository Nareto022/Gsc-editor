package com.t6gsc.studio.ui.viewmodel

import android.content.Context
import android.net.Uri
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.input.TextFieldValue
import androidx.lifecycle.ViewModel
import com.t6gsc.studio.data.export.SafExporter
import com.t6gsc.studio.data.model.GscFile
import com.t6gsc.studio.data.model.GscProject
import com.t6gsc.studio.data.model.T6ClientTarget
import com.t6gsc.studio.data.model.T6GameMode
import com.t6gsc.studio.engine.gsc.autocomplete.AutocompleteSuggestion
import com.t6gsc.studio.engine.gsc.autocomplete.GscAutocompleteEngine
import com.t6gsc.studio.engine.gsc.bundler.GscBundleResult
import com.t6gsc.studio.engine.gsc.bundler.GscBundler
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
    TEMPLATES("Plantillas")
}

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
    val exportFolderUri: Uri? = null,
    val exportFolderName: String? = null,
    val scrollToLineTrigger: Int? = null,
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

        return StudioUiState(
            project = defaultProject,
            activeFileId = firstFile.id,
            editorValue = TextFieldValue(firstFile.content),
            reportsByFile = reports,
            suggestions = initialSuggestions,
            bundleResult = bundle
        )
    }

    fun selectTab(tab: StudioTab) {
        _uiState.update { state ->
            val refreshedBundle = if (tab == StudioTab.BUNDLER) {
                bundler.bundle(state.project.files, state.bundleMinify)
            } else {
                state.bundleResult
            }
            state.copy(selectedTab = tab, bundleResult = refreshedBundle)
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
            else if (it.endsWith(".gsc", ignoreCase = true)) it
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
            val imported = GscFile(name = fileName, content = content, isEntryPoint = false)
            _uiState.update { state ->
                val updatedProject = state.project.copy(files = state.project.files + imported)
                val reports = validateAllFiles(updatedProject)
                state.copy(
                    selectedTab = StudioTab.EDITOR,
                    project = updatedProject,
                    activeFileId = imported.id,
                    editorValue = TextFieldValue(imported.content),
                    reportsByFile = reports,
                    bundleResult = bundler.bundle(updatedProject.files, state.bundleMinify),
                    statusMessage = "Archivo '$fileName' importado."
                )
            }
        }.onFailure { err ->
            _uiState.update {
                it.copy(statusMessage = "Error al importar: ${err.localizedMessage ?: "desconocido"}")
            }
        }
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
            val updatedFiles = state.project.files.map { file ->
                if (file.id == currentFile.id) file.copy(content = newValue.text) else file
            }
            val updatedProject = state.project.copy(files = updatedFiles)
            val reports = validateAllFiles(updatedProject)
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
                bundleResult = bundler.bundle(updatedProject.files, state.bundleMinify)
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
        _uiState.update { it.copy(bundleOutputName = name) }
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

        SafExporter.exportModZip(
            context = context,
            treeUri = uri,
            projectName = state.project.name,
            gameMode = state.project.gameMode,
            rawFileName = state.bundleOutputName,
            content = bundle.outputCode
        ).onSuccess { zipPath ->
            _uiState.update {
                it.copy(
                    bundleResult = bundle,
                    statusMessage = "Paquete Mod T6 (.zip) exportado: $zipPath"
                )
            }
        }.onFailure { err ->
            _uiState.update {
                it.copy(statusMessage = "Error al crear ZIP: ${err.localizedMessage ?: "desconocido"}")
            }
        }
    }

    fun loadTemplate(template: T6MenuTemplate) {
        val freshFiles = template.project.files.map { it.copy() }
        val newProject = template.project.copy(files = freshFiles)
        val firstFile = freshFiles.first()
        val reports = validateAllFiles(newProject)
        val bundle = bundler.bundle(freshFiles, _uiState.value.bundleMinify)

        _uiState.update {
            it.copy(
                selectedTab = StudioTab.EDITOR,
                project = newProject,
                activeFileId = firstFile.id,
                editorValue = TextFieldValue(firstFile.content),
                reportsByFile = reports,
                bundleResult = bundle,
                clientTarget = if (template.id == "t6_requiem_safe_example") T6ClientTarget.T6_REQUIEM else it.clientTarget,
                bundleOutputName = if (template.id == "t6_requiem_safe_example") "t6r_ejemplo_menu.gsc" else it.bundleOutputName,
                statusMessage = "Plantilla '${template.title}' cargada en el editor."
            )
        }
    }

    fun loadTemplateToValidator(template: T6MenuTemplate) {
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
}
