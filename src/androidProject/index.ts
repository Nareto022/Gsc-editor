import {
  createMultiplayerTemplate,
  createOpcode83BrokenExample,
  createT6RequiemExampleTemplate,
  createZombiesTemplate,
} from '../engine/gsc/templates';
import { ANDROID_FILES_CORE, type AndroidProjectFile } from './androidFilesPart1';
import { ANDROID_FILES_ENGINE } from './androidFilesPart2';
import { ANDROID_FILES_CAMO } from './androidFilesCamo';

function escapeTripleQuoteKotlin(src: string): string {
  return src.replace(/\\/g, '\\');
}

const mpTpl = createMultiplayerTemplate();
const zmTpl = createZombiesTemplate();
const t6rTpl = createT6RequiemExampleTemplate();
const opcodeDemoTpl = createOpcode83BrokenExample();

export const ANDROID_FILES_APP: AndroidProjectFile[] = [
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/data/model/GscModels.kt',
    category: 'Datos y Templates',
    description: 'Modelos GscFile, GscProject y T6GameMode.',
    content: `package com.t6gsc.studio.data.model

import java.util.UUID

enum class T6GameMode(val label: String, val plutoniumSubfolder: String) {
    MULTIPLAYER("Multiplayer / Bots", "scripts/mp"),
    ZOMBIES("Zombies", "scripts/zm")
}

enum class T6ClientTarget(val label: String) {
    PLUTONIUM("Plutonium T6 (PC)"),
    T6_REQUIEM("T6Requiem 2.4.1 (Android)");

    fun targetFolder(mode: T6GameMode): String {
        return when (this) {
            PLUTONIUM -> "%localappdata%\\\\Plutonium\\\\storage\\\\t6\\\\\${mode.plutoniumSubfolder.replace('/', '\\\\')}\\\\"
            T6_REQUIEM -> "t6r/data/\${mode.plutoniumSubfolder}/"
        }
    }
}

data class GscFile(
    val id: String = UUID.randomUUID().toString(),
    val name: String,
    val content: String,
    val isEntryPoint: Boolean = false,
    val includeInBundle: Boolean = true,
    val relativePath: String? = null
)

data class GscProject(
    val name: String,
    val gameMode: T6GameMode,
    val files: List<GscFile>
)
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/data/export/SafExporter.kt',
    category: 'Datos y Templates',
    description: 'Importador y exportador Storage Access Framework (SAF) con DocumentFile.',
    content: `package com.t6gsc.studio.data.export

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.documentfile.provider.DocumentFile
import com.t6gsc.studio.data.model.T6GameMode
import com.t6gsc.studio.engine.gsc.binary.T6GscObjInspector
import com.t6gsc.studio.engine.gsc.nativecompiler.T6NativeCompiler
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

data class ImportedSafScript(
    val name: String,
    val relativePath: String?,
    val content: String,
    val rawBytes: ByteArray,
    val isCompiledBinary: Boolean,
    val summaryText: String,
    val errorMessage: String? = null
)

object SafExporter {

    fun persistFolderPermission(context: Context, treeUri: Uri): String {
        try {
            val flags = Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
            context.contentResolver.takePersistableUriPermission(treeUri, flags)
        } catch (_: SecurityException) {
        }

        val doc = DocumentFile.fromTreeUri(context, treeUri)
        return doc?.name ?: treeUri.lastPathSegment ?: "Carpeta seleccionada"
    }

    fun readGscFile(context: Context, fileUri: Uri): Result<Pair<String, String>> {
        return runCatching {
            val doc = DocumentFile.fromSingleUri(context, fileUri)
            val rawName = doc?.name ?: "importado.gsc"
            val fileName = normalizeImportedScriptName(rawName)

            val bytes = context.contentResolver.openInputStream(fileUri)?.use { input ->
                input.readBytes()
            } ?: error("No se pudo leer el archivo seleccionado.")

            val inspection = T6GscObjInspector.inspect(bytes, fileName)
            if (inspection.isCompiledBinary) {
                if (T6NativeCompiler.isAvailable()) {
                    val decompiled = T6NativeCompiler.decompileT6Bytecode(
                        bytecode = bytes,
                        t6Fixup = true,
                        isClient = fileName.contains(".csc", ignoreCase = true)
                    ).getOrElse { err ->
                        error(
                            "El archivo es bytecode compilado (\${inspection.kind}) y falló el descompilador nativo: \${err.localizedMessage ?: "error desconocido"}\\n\${inspection.summaryText}"
                        )
                    }
                    val headerComment = "// Descompilado con xensik/gsc-tool desde \${inspection.kind}" +
                        (inspection.scriptName?.let { " ($it)" } ?: "") + "\\n"
                    return@runCatching fileName to (headerComment + decompiled)
                }
                error(inspection.summaryText)
            }

            fileName to bytes.toString(Charsets.UTF_8)
        }
    }

    fun readMultipleGscFiles(context: Context, uris: List<Uri>): Result<List<ImportedSafScript>> {
        return runCatching {
            val result = mutableListOf<ImportedSafScript>()
            for (uri in uris) {
                val doc = DocumentFile.fromSingleUri(context, uri)
                val rawName = doc?.name ?: "importado_\${result.size + 1}.gsc"
                result.add(readUriAsImportedScript(context, uri, rawName, relativePath = null))
            }
            if (result.isEmpty()) error("No se seleccionaron archivos válidos.")
            result
        }
    }

    fun readMapsFolderTree(context: Context, treeUri: Uri): Result<Pair<String, List<ImportedSafScript>>> {
        return runCatching {
            val rootFolder = DocumentFile.fromTreeUri(context, treeUri)
                ?: error("No se pudo acceder a la carpeta seleccionada.")
            val rootName = rootFolder.name ?: "maps"
            val collected = mutableListOf<ImportedSafScript>()

            fun traverse(dir: DocumentFile, currentRel: String, depth: Int) {
                if (depth > 8 || collected.size >= 200) return
                val children = dir.listFiles().sortedBy { it.name?.lowercase() ?: "" }
                for (child in children) {
                    if (collected.size >= 200) break
                    val name = child.name ?: continue
                    val nextRel = if (currentRel.isEmpty()) name else "$currentRel/$name"
                    if (child.isDirectory) {
                        traverse(child, nextRel, depth + 1)
                    } else if (child.isFile && isSupportedScriptName(name)) {
                        val normalizedRel = normalizeMapsRelativePath(rootName, nextRel)
                        collected.add(readUriAsImportedScript(context, child.uri, name, normalizedRel))
                    }
                }
            }

            traverse(rootFolder, "", 0)
            if (collected.isEmpty()) {
                error("No se encontraron archivos .gsc, .txt o .gsh en '$rootName'.")
            }
            rootName to collected
        }
    }

    private fun readUriAsImportedScript(
        context: Context,
        fileUri: Uri,
        rawName: String,
        relativePath: String?
    ): ImportedSafScript {
        val fileName = normalizeImportedScriptName(rawName)
        val bytes = context.contentResolver.openInputStream(fileUri)?.use { input ->
            input.readBytes()
        } ?: error("No se pudo leer '$rawName'.")

        val inspection = T6GscObjInspector.inspect(bytes, fileName)
        if (inspection.isCompiledBinary) {
            var decompileError: String? = null
            val decompiledContent = if (T6NativeCompiler.isAvailable()) {
                T6NativeCompiler.decompileT6Bytecode(
                    bytecode = bytes,
                    t6Fixup = true,
                    isClient = fileName.contains(".csc", ignoreCase = true)
                ).fold(
                    onSuccess = { decoded ->
                        val headerComment = "// Descompilado con xensik/gsc-tool desde \${inspection.kind}" +
                            (inspection.scriptName?.let { " ($it)" } ?: "") + "\\n"
                        headerComment + decoded
                    },
                    onFailure = { err ->
                        decompileError = err.localizedMessage ?: "Error al descompilar"
                        null
                    }
                )
            } else {
                decompileError = "Compilador nativo NDK no disponible"
                null
            }

            val detailLine = decompileError?.let { "// Detalle gsc-tool: $it\\n" } ?: ""
            return ImportedSafScript(
                name = fileName,
                relativePath = relativePath,
                content = decompiledContent
                    ?: "// Archivo binario compilado (\${bytes.size} B): \${relativePath ?: fileName}\\n// \${inspection.summaryText}\\n$detailLine",
                rawBytes = bytes,
                isCompiledBinary = true,
                summaryText = inspection.summaryText,
                errorMessage = decompileError
            )
        }

        return ImportedSafScript(
            name = fileName,
            relativePath = relativePath,
            content = bytes.toString(Charsets.UTF_8),
            rawBytes = bytes,
            isCompiledBinary = false,
            summaryText = inspection.summaryText
        )
    }

    private fun isSupportedScriptName(name: String): Boolean {
        val lower = name.lowercase()
        return lower.endsWith(".gsc") ||
            lower.endsWith(".txt") ||
            lower.endsWith(".gsh") ||
            lower.endsWith(".gscbin") ||
            lower.endsWith(".csc")
    }

    private fun normalizeImportedScriptName(rawName: String): String {
        val cleaned = rawName.trim()
            .removeSuffix(".txt").removeSuffix(".TXT")
            .removeSuffix(".gscbin").removeSuffix(".GSCBIN")
            .ifBlank { "importado" }
        return if (
            cleaned.endsWith(".gsc", ignoreCase = true) ||
            cleaned.endsWith(".gsh", ignoreCase = true) ||
            cleaned.endsWith(".csc", ignoreCase = true)
        ) {
            cleaned
        } else {
            "$cleaned.gsc"
        }
    }

    private fun normalizeMapsRelativePath(rootName: String, relInsideRoot: String): String {
        val combined = if (rootName.equals("maps", ignoreCase = true) || rootName.equals("scripts", ignoreCase = true)) {
            "\${rootName.lowercase()}/$relInsideRoot"
        } else {
            relInsideRoot
        }.replace('\\\\', '/').trimStart('/')

        val lower = combined.lowercase()
        val mapsIdx = lower.indexOf("maps/")
        if (mapsIdx >= 0) return combined.substring(mapsIdx)
        val scriptsIdx = lower.indexOf("scripts/")
        if (scriptsIdx >= 0) return combined.substring(scriptsIdx)
        return combined
    }

    fun exportGscFile(
        context: Context,
        treeUri: Uri,
        rawFileName: String,
        content: String
    ): Result<String> {
        return exportBinaryFile(
            context = context,
            treeUri = treeUri,
            rawFileName = rawFileName,
            bytes = content.toByteArray(Charsets.UTF_8)
        )
    }

    fun exportBinaryFile(
        context: Context,
        treeUri: Uri,
        rawFileName: String,
        bytes: ByteArray
    ): Result<String> {
        return runCatching {
            val folder = DocumentFile.fromTreeUri(context, treeUri)
                ?: error("No se pudo acceder a la carpeta seleccionada.")

            val fileName = normalizeGscName(rawFileName)

            folder.findFile(fileName)?.delete()

            val targetFile = folder.createFile("application/octet-stream", fileName)
                ?: error("No se pudo crear el archivo '$fileName' en la carpeta elegida.")

            context.contentResolver.openOutputStream(targetFile.uri, "w")?.use { stream ->
                stream.write(bytes)
                stream.flush()
            } ?: error("No se pudo abrir el flujo de escritura.")

            "\${folder.name ?: "Carpeta"}/$fileName"
        }
    }

    fun exportGscAsmFile(
        context: Context,
        treeUri: Uri,
        rawFileName: String,
        asmContent: String
    ): Result<String> {
        return runCatching {
            val folder = DocumentFile.fromTreeUri(context, treeUri)
                ?: error("No se pudo acceder a la carpeta seleccionada.")

            val gscName = normalizeGscName(rawFileName)
            val asmName = gscName.removeSuffix(".gsc").removeSuffix(".GSC") + ".gscasm"
            folder.findFile(asmName)?.delete()

            val targetFile = folder.createFile("text/plain", asmName)
                ?: error("No se pudo crear el archivo '$asmName' en la carpeta elegida.")

            context.contentResolver.openOutputStream(targetFile.uri, "wt")?.use { stream ->
                stream.write(asmContent.toByteArray(Charsets.UTF_8))
                stream.flush()
            } ?: error("No se pudo abrir el flujo de escritura.")

            "\${folder.name ?: "Carpeta"}/$asmName"
        }
    }

    fun exportGameModStructure(
        context: Context,
        treeUri: Uri,
        gameMode: T6GameMode,
        rawFileName: String,
        content: String
    ): Result<String> {
        return exportBinaryGameModStructure(
            context = context,
            treeUri = treeUri,
            gameMode = gameMode,
            rawFileName = rawFileName,
            bytes = content.toByteArray(Charsets.UTF_8)
        )
    }

    fun exportBinaryGameModStructure(
        context: Context,
        treeUri: Uri,
        gameMode: T6GameMode,
        rawFileName: String,
        bytes: ByteArray
    ): Result<String> {
        return runCatching {
            val rootFolder = DocumentFile.fromTreeUri(context, treeUri)
                ?: error("No se pudo acceder a la carpeta seleccionada.")

            val scriptsDir = rootFolder.findFile("scripts")?.takeIf { it.isDirectory }
                ?: rootFolder.createDirectory("scripts")
                ?: error("No se pudo crear la carpeta 'scripts'.")

            val modeDirName = if (gameMode == T6GameMode.MULTIPLAYER) "mp" else "zm"
            val modeDir = scriptsDir.findFile(modeDirName)?.takeIf { it.isDirectory }
                ?: scriptsDir.createDirectory(modeDirName)
                ?: error("No se pudo crear la carpeta 'scripts/$modeDirName'.")

            val fileName = normalizeGscName(rawFileName)
            modeDir.findFile(fileName)?.delete()

            val targetFile = modeDir.createFile("application/octet-stream", fileName)
                ?: error("No se pudo crear '$fileName' dentro de scripts/$modeDirName.")

            context.contentResolver.openOutputStream(targetFile.uri, "w")?.use { stream ->
                stream.write(bytes)
                stream.flush()
            } ?: error("No se pudo abrir el flujo de escritura.")

            "\${rootFolder.name ?: "Juego"}/scripts/$modeDirName/$fileName"
        }
    }

    fun exportModZip(
        context: Context,
        treeUri: Uri,
        projectName: String,
        gameMode: T6GameMode,
        rawFileName: String,
        content: String,
        asmContent: String = "",
        compiledBytecode: ByteArray? = null
    ): Result<String> {
        return runCatching {
            val folder = DocumentFile.fromTreeUri(context, treeUri)
                ?: error("No se pudo acceder a la carpeta seleccionada.")

            val fileName = normalizeGscName(rawFileName)
            val baseName = fileName.removeSuffix(".gsc").removeSuffix(".GSC")
            val zipName = "\${baseName}_T6_Mod.zip"
            val subfolder = gameMode.plutoniumSubfolder
            val scriptPath = "$subfolder/$fileName"
            val isCompiled = compiledBytecode != null && compiledBytecode.isNotEmpty()

            val modJson = """
                {
                  "name": "\${projectName.ifBlank { baseName }.replace("\\"", "'")}",
                  "author": "T6 GSC Studio",
                  "description": "Mod Menu T6 (\${gameMode.label}\${if (isCompiled) " - GSC_OBJ compilado nativo" else ""}) para partidas privadas.",
                  "version": "1.0"
                }
            """.trimIndent()

            val compileSh = """
                #!/usr/bin/env bash
                gsc-tool -m comp -g t6 -s pc "$scriptPath"
            """.trimIndent() + "\\n"

            val readme = if (isCompiled) {
                """
                    MOD PACK T6 COMPILADO - $baseName
                    Binario GSC_OBJ nativo incluido en: $scriptPath (\${compiledBytecode!!.size} bytes)
                    Codigo fuente de respaldo: source/$fileName

                    1) T6Requiem 2.4.1 (Android): copia '$scriptPath' directamente a t6r/data/$scriptPath (sin usar fast_restart).
                    2) Plutonium T6 (PC): copia '$subfolder' en storage/t6/ o mods/$baseName/.
                """.trimIndent() + "\\n"
            } else {
                """
                    MOD PACK T6 - $baseName
                    Script fuente: $scriptPath
                    1) Plutonium T6 (PC): copia '$subfolder' en storage/t6/ o mods/$baseName/.
                    2) T6Requiem 2.4.1 (Android): compila a bytecode GSC_OBJ con xensik/gsc-tool (-m comp -g t6 -s pc "$scriptPath") y copialo a t6r/data/$scriptPath.
                """.trimIndent() + "\\n"
            }

            folder.findFile(zipName)?.delete()
            val targetZip = folder.createFile("application/zip", zipName)
                ?: error("No se pudo crear '$zipName' en la carpeta elegida.")

            context.contentResolver.openOutputStream(targetZip.uri, "w")?.use { out ->
                ZipOutputStream(out).use { zos ->
                    if (isCompiled) {
                        writeZipBinaryEntry(zos, scriptPath, compiledBytecode!!)
                        writeZipEntry(zos, "source/$fileName", content)
                    } else {
                        writeZipEntry(zos, scriptPath, content)
                    }
                    if (asmContent.isNotBlank()) {
                        writeZipEntry(zos, "ir/$baseName.gscasm", asmContent)
                    }
                    writeZipEntry(zos, "mod.json", modJson)
                    writeZipEntry(zos, "compilar_t6r.sh", compileSh)
                    writeZipEntry(zos, "LEEME_INSTALACION.txt", readme)
                }
            } ?: error("No se pudo escribir el archivo ZIP.")

            "\${folder.name ?: "Carpeta"}/$zipName"
        }
    }

    fun exportIwiFile(
        context: Context,
        treeUri: Uri,
        rawFileName: String,
        iwiBytes: ByteArray
    ): Result<String> {
        return runCatching {
            val folder = DocumentFile.fromTreeUri(context, treeUri)
                ?: error("No se pudo acceder a la carpeta seleccionada.")

            val fileName = normalizeIwiName(rawFileName)
            folder.findFile(fileName)?.delete()

            val targetFile = folder.createFile("application/octet-stream", fileName)
                ?: error("No se pudo crear '$fileName' en la carpeta elegida.")

            context.contentResolver.openOutputStream(targetFile.uri, "w")?.use { stream ->
                stream.write(iwiBytes)
                stream.flush()
            } ?: error("No se pudo abrir el flujo de escritura.")

            "\${folder.name ?: "Carpeta"}/$fileName"
        }
    }

    fun exportIwiToImagesStructure(
        context: Context,
        treeUri: Uri,
        rawFileName: String,
        iwiBytes: ByteArray
    ): Result<String> {
        return exportMultiIwiToImagesStructure(
            context = context,
            treeUri = treeUri,
            files = listOf(normalizeIwiName(rawFileName) to iwiBytes)
        )
    }

    fun exportMultiIwiToImagesStructure(
        context: Context,
        treeUri: Uri,
        files: List<Pair<String, ByteArray>>
    ): Result<String> {
        return runCatching {
            val rootFolder = DocumentFile.fromTreeUri(context, treeUri)
                ?: error("No se pudo acceder a la carpeta seleccionada.")

            val imagesDir = if (rootFolder.name.equals("images", ignoreCase = true)) {
                rootFolder
            } else {
                rootFolder.findFile("images")?.takeIf { it.isDirectory }
                    ?: rootFolder.createDirectory("images")
                    ?: error("No se pudo crear la carpeta 'images'.")
            }

            var exportedCount = 0
            for ((rawName, bytes) in files) {
                val fileName = normalizeIwiName(rawName)
                imagesDir.findFile(fileName)?.delete()

                val targetFile = imagesDir.createFile("application/octet-stream", fileName)
                    ?: error("No se pudo crear '$fileName' dentro de images/.")

                context.contentResolver.openOutputStream(targetFile.uri, "w")?.use { stream ->
                    stream.write(bytes)
                    stream.flush()
                } ?: error("No se pudo abrir el flujo de escritura para $fileName.")
                exportedCount++
            }

            "\${rootFolder.name ?: "Juego"}/images ($exportedCount .iwi)"
        }
    }

    fun exportCamoZip(
        context: Context,
        treeUri: Uri,
        rawFileName: String,
        iwiBytes: ByteArray,
        modeLabel: String,
        formatLabel: String,
        resolution: Int
    ): Result<String> {
        return exportMultiIwiCamoZip(
            context = context,
            treeUri = treeUri,
            slotLabel = rawFileName,
            equipName = rawFileName,
            files = listOf(normalizeIwiName(rawFileName) to iwiBytes),
            modeLabel = modeLabel,
            formatLabel = formatLabel,
            resolution = resolution
        )
    }

    fun exportMultiIwiCamoZip(
        context: Context,
        treeUri: Uri,
        slotLabel: String,
        equipName: String,
        files: List<Pair<String, ByteArray>>,
        modeLabel: String,
        formatLabel: String,
        resolution: Int
    ): Result<String> {
        return runCatching {
            val folder = DocumentFile.fromTreeUri(context, treeUri)
                ?: error("No se pudo acceder a la carpeta seleccionada.")

            val slug = equipName.lowercase()
                .replace(Regex("[^a-z0-9]+"), "-")
                .trim('-')
                .ifEmpty { "custom-camo" }
            val zipName = "T6_Camo_\${slug}_Pack.zip"
            val fileListText = files.joinToString("\\n") { (name, bytes) ->
                " - images/\${normalizeIwiName(name)} (\${bytes.size / 1024} KB)"
            }

            val readme = """
                CUSTOM CAMO PACK T6 EXPORTADO POR T6 GSC STUDIO
                ================================================
                Slot BO2 a equipar: $slotLabel
                Formato base: IWI v27 (0x1B) - $formatLabel - \${resolution}x$resolution
                Estilo: $modeLabel
                Archivos incluidos (\${files.size}):
                $fileListText

                1) T6REQUIEM 2.4.1 (ANDROID):
                   Copia la carpeta 'images' dentro de 't6r/data/' de modo que queden en:
                   t6r/data/images/

                2) PLUTONIUM T6 (PC):
                   Copia la carpeta 'images' dentro de:
                   %localappdata%\\Plutonium\\storage\\t6\\

                3) EN EL JUEGO:
                   Reinicia Black Ops 2 Multijugador y equipa '$equipName'.
                   NOTA: Los camos .iwi son 100% visuales y no causan error opcode 83.
            """.trimIndent() + "\\n"

            folder.findFile(zipName)?.delete()
            val targetZip = folder.createFile("application/zip", zipName)
                ?: error("No se pudo crear '$zipName' en la carpeta elegida.")

            context.contentResolver.openOutputStream(targetZip.uri, "w")?.use { out ->
                ZipOutputStream(out).use { zos ->
                    for ((rawName, bytes) in files) {
                        val fileName = normalizeIwiName(rawName)
                        writeZipBinaryEntry(zos, "images/$fileName", bytes)
                    }
                    writeZipEntry(zos, "LEEME_CAMOS.txt", readme)
                }
            } ?: error("No se pudo escribir el archivo ZIP de camo.")

            "\${folder.name ?: "Carpeta"}/$zipName"
        }
    }

    fun exportMapsPackZip(
        context: Context,
        treeUri: Uri,
        projectName: String,
        entries: List<Pair<String, ByteArray>>,
        readme: String
    ): Result<String> {
        return runCatching {
            val folder = DocumentFile.fromTreeUri(context, treeUri)
                ?: error("No se pudo acceder a la carpeta seleccionada.")

            val slug = projectName.trim().lowercase()
                .replace(Regex("[^a-z0-9_-]+"), "_")
                .trim('_')
                .ifEmpty { "maps_pack" }
            val zipName = "\${slug}_T6_MapsPack.zip"

            folder.findFile(zipName)?.delete()
            val targetZip = folder.createFile("application/zip", zipName)
                ?: error("No se pudo crear '$zipName' en la carpeta elegida.")

            val writtenPaths = HashSet<String>()
            context.contentResolver.openOutputStream(targetZip.uri, "w")?.use { out ->
                ZipOutputStream(out).use { zos ->
                    for ((rawPath, bytes) in entries) {
                        val cleanPath = rawPath.replace('\\\\', '/').trimStart('/')
                        if (cleanPath.isBlank() || !writtenPaths.add(cleanPath)) continue
                        writeZipBinaryEntry(zos, cleanPath, bytes)
                    }
                    if (writtenPaths.add("LEEME_INSTALACION.txt")) {
                        writeZipEntry(zos, "LEEME_INSTALACION.txt", readme)
                    }
                }
            } ?: error("No se pudo escribir el archivo ZIP de maps/.")

            "\${folder.name ?: "Carpeta"}/$zipName"
        }
    }

    private fun writeZipEntry(zos: ZipOutputStream, path: String, content: String) {
        writeZipBinaryEntry(zos, path, content.toByteArray(Charsets.UTF_8))
    }

    private fun writeZipBinaryEntry(zos: ZipOutputStream, path: String, bytes: ByteArray) {
        zos.putNextEntry(ZipEntry(path))
        zos.write(bytes)
        zos.closeEntry()
    }

    private fun normalizeGscName(rawFileName: String): String {
        val trimmed = rawFileName.trim().ifEmpty { "mi_menu" }
        return if (trimmed.endsWith(".gsc", ignoreCase = true)) trimmed else "$trimmed.gsc"
    }

    private fun normalizeIwiName(rawFileName: String): String {
        val trimmed = rawFileName.trim().ifEmpty { "camo_custom_col" }
        return if (trimmed.endsWith(".iwi", ignoreCase = true)) trimmed else "$trimmed.iwi"
    }
}
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/engine/gsc/templates/T6OptionGenerator.kt',
    category: 'Datos y Templates',
    description: 'Generador rápido de opciones GSC (Toggle, Arma, DVAR, Acción).',
    content: `package com.t6gsc.studio.engine.gsc.templates

enum class T6OptionKind(val title: String) {
    TOGGLE("Toggle ON / OFF"),
    WEAPON("Entregar Arma"),
    DVAR("Cambiar DVAR"),
    CUSTOM("Acción simple")
}

object T6OptionGenerator {

    fun generate(
        menuId: String,
        optionLabel: String,
        functionName: String,
        kind: T6OptionKind,
        extraParam: String
    ): Pair<String, String> {
        val cleanMenu = menuId.trim().ifEmpty { "Principal" }
        val cleanLabel = optionLabel.trim().ifEmpty { "Nueva Opcion" }
        val cleanFunc = sanitizeIdentifier(functionName.ifBlank { "opcionPersonalizada" })
        val cleanParam = extraParam.trim()

        val addOptionLine = when (kind) {
            T6OptionKind.WEAPON ->
                "self addOption(\\"$cleanMenu\\", \\"$cleanLabel\\", ::$cleanFunc, \\"\${cleanParam.ifEmpty { "dsr50_mp" }}\\");"
            else ->
                "self addOption(\\"$cleanMenu\\", \\"$cleanLabel\\", ::$cleanFunc);"
        }

        val functionBody = when (kind) {
            T6OptionKind.TOGGLE -> """
$cleanFunc()
{
    if(!isDefined(self.var_$cleanFunc))
    {
        self.var_$cleanFunc = false;
    }
    self.var_$cleanFunc = !self.var_$cleanFunc;

    if(self.var_$cleanFunc)
    {
        self iPrintLn("$cleanLabel: ^2ON");
    }
    else
    {
        self iPrintLn("$cleanLabel: ^1OFF");
    }
}
            """.trimIndent()

            T6OptionKind.WEAPON -> """
$cleanFunc(weaponName)
{
    self giveWeapon(weaponName);
    self switchToWeapon(weaponName);
    self giveMaxAmmo(weaponName);
    self iPrintLn("Arma entregada: ^3" + weaponName);
}
            """.trimIndent()

            T6OptionKind.DVAR -> {
                val dvarName = cleanParam.ifEmpty { "g_speed" }
                """
$cleanFunc()
{
    setDvar("$dvarName", "300");
    self iPrintLn("DVAR $dvarName actualizado");
}
                """.trimIndent()
            }

            T6OptionKind.CUSTOM -> """
$cleanFunc()
{
    self iPrintLn("^3$cleanLabel ejecutado");
}
            """.trimIndent()
        }

        return addOptionLine to functionBody
    }

    private fun sanitizeIdentifier(raw: String): String {
        val cleaned = raw.replace(Regex("[^A-Za-z0-9_]"), "")
        return if (cleaned.isEmpty() || cleaned.first().isDigit()) {
            "opt_$cleaned"
        } else {
            cleaned
        }
    }
}
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/engine/gsc/templates/T6MenuTemplates.kt',
    category: 'Datos y Templates',
    description: 'Plantillas de Mod Menú base para Multiplayer/Bots y Zombies T6.',
    content: `package com.t6gsc.studio.engine.gsc.templates

import com.t6gsc.studio.data.model.GscFile
import com.t6gsc.studio.data.model.GscProject
import com.t6gsc.studio.data.model.T6GameMode

data class T6MenuTemplate(
    val id: String,
    val title: String,
    val subtitle: String,
    val controlsSummary: String,
    val project: GscProject
)

object T6MenuTemplates {

    val allTemplates: List<T6MenuTemplate> by lazy {
        listOf(multiplayerBaseTemplate(), zombiesBaseTemplate(), t6RequiemExampleTemplate())
    }

    fun multiplayerBaseTemplate(): T6MenuTemplate {
        val mainMenu = GscFile(
            name = "main_menu.gsc",
            isEntryPoint = true,
            content = """
${escapeTripleQuoteKotlin(mpTpl.project.files[0].content)}
            """.trimIndent()
        )

        val hudUtils = GscFile(
            name = "menu_hud.gsc",
            isEntryPoint = false,
            content = """
${escapeTripleQuoteKotlin(mpTpl.project.files[1].content)}
            """.trimIndent()
        )

        val optionsFile = GscFile(
            name = "menu_options.gsc",
            isEntryPoint = false,
            content = """
${escapeTripleQuoteKotlin(mpTpl.project.files[2].content)}
            """.trimIndent()
        )

        return T6MenuTemplate(
            id = "t6_mp_base",
            title = "Base Mod Menú MP / Custom Games",
            subtitle = "Multi-archivo con submenús, HUD limpio, God Mode, Armas y Gravedad.",
            controlsSummary = "Abrir: Apuntar + Cuchillo | Mover: Cruceta Arriba/Abajo | Elegir: Usar | Atrás: Cuchillo",
            project = GscProject(
                name = "T6 MP Mod Menu",
                gameMode = T6GameMode.MULTIPLAYER,
                files = listOf(mainMenu, hudUtils, optionsFile)
            )
        )
    }

    fun zombiesBaseTemplate(): T6MenuTemplate {
        val zmMain = GscFile(
            name = "zm_main_menu.gsc",
            isEntryPoint = true,
            content = """
${escapeTripleQuoteKotlin(zmTpl.project.files[0].content)}
            """.trimIndent()
        )

        val zmHudAndOptions = GscFile(
            name = "zm_options.gsc",
            isEntryPoint = false,
            content = """
${escapeTripleQuoteKotlin(zmTpl.project.files[1].content)}
            """.trimIndent()
        )

        return T6MenuTemplate(
            id = "t6_zm_base",
            title = "Base Mod Menú Zombies (ZM)",
            subtitle = "Adaptado a partidas privadas/solo de Zombies T6 con puntos, Ray Gun y God Mode.",
            controlsSummary = "Abrir: Apuntar + Cuchillo | Mover: Cruceta Arriba/Abajo | Elegir: Usar | Cerrar: Cuchillo",
            project = GscProject(
                name = "T6 Zombies Mod Menu",
                gameMode = T6GameMode.ZOMBIES,
                files = listOf(zmMain, zmHudAndOptions)
            )
        )
    }

    fun t6RequiemExampleTemplate(): T6MenuTemplate {
        val safeFile = GscFile(
            name = "t6r_ejemplo_menu.gsc",
            isEntryPoint = true,
            content = """
${escapeTripleQuoteKotlin(t6rTpl.project.files[0].content)}
            """.trimIndent()
        )

        return T6MenuTemplate(
            id = "t6_requiem_safe_example",
            title = "Ejemplo Seguro T6Requiem 2.4.1 (Sin Opcode 83)",
            subtitle = "Menú ligero en un archivo propio (t6r_ejemplo_menu.gsc) listo para compilar con gsc-tool.",
            controlsSummary = "Abrir: Apuntar + Cuchillo | Mover: Cruceta Arriba/Abajo | Elegir: Usar | Cerrar: Cuchillo",
            project = GscProject(
                name = "T6Requiem Safe Example",
                gameMode = T6GameMode.MULTIPLAYER,
                files = listOf(safeFile)
            )
        )
    }

    fun opcode83BrokenExample(): T6MenuTemplate {
        val brokenFile = GscFile(
            name = "_hud_util.gsc",
            isEntryPoint = true,
            content = """
${escapeTripleQuoteKotlin(opcodeDemoTpl.project.files[0].content)}
            """.trimIndent()
        )

        return T6MenuTemplate(
            id = "t6_opcode83_demo",
            title = "Ejemplo con Fallo Opcode 83 (Demo Validador)",
            subtitle = "Simula _hud_util.gsc, #using_animtree, || largo e #include faltante.",
            controlsSummary = "Demo diagnóstica en el Validador",
            project = GscProject(
                name = "Demo Error Opcode 83",
                gameMode = T6GameMode.MULTIPLAYER,
                files = listOf(brokenFile)
            )
        )
    }
}
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/ui/theme/T6Theme.kt',
    category: 'UI Compose',
    description: 'Paleta oscura táctica y colores de sintaxis GSC.',
    content: `package com.t6gsc.studio.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

object T6Colors {
    val Background = Color(0xFF0E1116)
    val Surface = Color(0xFF161B22)
    val EditorBg = Color(0xFF0A0D12)
    val Border = Color(0xFF28303D)
    val PrimaryOrange = Color(0xFFFF6D00)
    val AccentCyan = Color(0xFF00E5FF)
    val TextPrimary = Color(0xFFE6EDF3)
    val TextMuted = Color(0xFF8B949E)
    val ErrorRed = Color(0xFFFF5252)
    val WarningAmber = Color(0xFFFFB300)
    val SuccessGreen = Color(0xFF00E676)

    val SynKeyword = Color(0xFFFF7B72)
    val SynDirective = Color(0xFFFFA657)
    val SynString = Color(0xFFA5D6FF)
    val SynNumber = Color(0xFF79C0FF)
    val SynComment = Color(0xFF6E7681)
    val SynFunction = Color(0xFFD2A8FF)
    val SynOperator = Color(0xFF00E5FF)
}

private val T6DarkScheme = darkColorScheme(
    primary = T6Colors.PrimaryOrange,
    secondary = T6Colors.AccentCyan,
    background = T6Colors.Background,
    surface = T6Colors.Surface,
    onPrimary = Color.Black,
    onSecondary = Color.Black,
    onBackground = T6Colors.TextPrimary,
    onSurface = T6Colors.TextPrimary,
    error = T6Colors.ErrorRed
)

@Composable
fun T6GscStudioTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = T6DarkScheme,
        content = content
    )
}
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/ui/components/GscSyntaxHighlighter.kt',
    category: 'UI Compose',
    description: 'Resaltado de sintaxis GSC 1:1 para BasicTextField.',
    content: `package com.t6gsc.studio.ui.components

import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.OffsetMapping
import androidx.compose.ui.text.input.TransformedText
import androidx.compose.ui.text.input.VisualTransformation
import com.t6gsc.studio.engine.gsc.lexer.GscLexer
import com.t6gsc.studio.engine.gsc.lexer.GscTokenType
import com.t6gsc.studio.engine.gsc.validator.T6BuiltinRegistry
import com.t6gsc.studio.ui.theme.T6Colors

class GscSyntaxVisualTransformation(
    private val lexer: GscLexer = GscLexer()
) : VisualTransformation {

    override fun filter(text: AnnotatedString): TransformedText {
        val raw = text.text
        if (raw.isEmpty() || raw.length > 50_000) {
            return TransformedText(text, OffsetMapping.Identity)
        }

        val tokens = lexer.tokenize(raw).tokens
        val builder = AnnotatedString.Builder(raw)

        for (i in tokens.indices) {
            val token = tokens[i]
            if (token.startOffset >= token.endOffset || token.endOffset > raw.length) continue

            val style = when (token.type) {
                GscTokenType.DIRECTIVE -> SpanStyle(color = T6Colors.SynDirective, fontWeight = FontWeight.Bold)
                GscTokenType.KEYWORD -> SpanStyle(color = T6Colors.SynKeyword, fontWeight = FontWeight.SemiBold)
                GscTokenType.STRING -> SpanStyle(color = T6Colors.SynString)
                GscTokenType.ISTRING -> SpanStyle(color = T6Colors.SuccessGreen)
                GscTokenType.NUMBER -> SpanStyle(color = T6Colors.SynNumber)
                GscTokenType.COMMENT_LINE,
                GscTokenType.COMMENT_BLOCK,
                GscTokenType.COMMENT_DEV -> SpanStyle(color = T6Colors.SynComment)
                GscTokenType.OPERATOR,
                GscTokenType.DOUBLE_COLON -> SpanStyle(color = T6Colors.SynOperator)
                GscTokenType.IDENTIFIER -> {
                    val next = if (i + 1 < tokens.size) tokens[i + 1] else null
                    val isFunction = next?.type == GscTokenType.LPAREN ||
                        T6BuiltinRegistry.isKnownFunction(token.lexeme)
                    if (isFunction) SpanStyle(color = T6Colors.SynFunction) else null
                }
                else -> null
            }

            if (style != null) {
                builder.addStyle(style, token.startOffset, token.endOffset)
            }
        }

        return TransformedText(builder.toAnnotatedString(), OffsetMapping.Identity)
    }
}
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/ui/viewmodel/StudioViewModel.kt',
    category: 'UI Compose',
    description: 'ViewModel MVVM que coordena edición, validación, autocompletado, empaquetado y SAF.',
    content: `package com.t6gsc.studio.ui.viewmodel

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
            text = "Terminal T6 GSC lista (\${T6NativeCompiler.engineVersion()}). Escribe 'help' o sube un .gsc para ejecutar gsc-tool."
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
            content = "// Archivo $cleanName\\n\\nmiNuevaFuncion()\\n{\\n    self iPrintLn(\\"Hola T6\\");\\n}\\n",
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
            val linesCount = content.count { it == '\\n' } + 1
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
                it.copy(statusMessage = "Error al importar: \${err.localizedMessage ?: "desconocido"}")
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
                it.copy(statusMessage = "Error al importar archivos: \${err.localizedMessage ?: "desconocido"}")
            }
        }
    }

    fun importMapsFolder(context: Context, treeUri: Uri) {
        SafExporter.readMapsFolderTree(context, treeUri).onSuccess { (folderName, items) ->
            applyImportedBatch(items, folderName)
        }.onFailure { err ->
            _uiState.update {
                it.copy(statusMessage = "Error al abrir carpeta '$treeUri': \${err.localizedMessage ?: "desconocido"}")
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
                statusMessage = "Carpeta '$sourceLabel': \${newFiles.size} archivos cargados$decompNote."
            )
        }
    }

    fun adaptMapsToSafeScript() {
        _uiState.update { state ->
            val adapted = state.project.files.mapIndexed { idx, file ->
                val safeName = if (T6BuiltinRegistry.isProtectedBaseScript(file.name)) {
                    if (idx == 0) "mi_mod_menu.gsc" else "parte_\${idx + 1}_\${file.name.trimStart('_')}"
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
            val entryPath = file.relativePath ?: "$subfolder/\${file.name}"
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
                    zipEntries.add("source/\${file.name}" to file.content.toByteArray(Charsets.UTF_8))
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
            Archivos incluidos: \${selected.size} ($compiledCount compilados a GSC_OBJ)

            - Plutonium T6 (PC): copia la carpeta 'maps/' o 'scripts/' dentro de %localappdata%\\Plutonium\\storage\\t6\\
            - T6Requiem 2.4.1 (Android): se recomienda usar "Adaptar a scripts/mp/" si algún archivo reemplaza un script base del juego y provoca opcode 83.
        """.trimIndent() + "\\n"

        SafExporter.exportMapsPackZip(
            context = context,
            treeUri = uri,
            projectName = state.project.name,
            entries = zipEntries,
            readme = readme
        ).onSuccess { zipPath ->
            _uiState.update {
                it.copy(statusMessage = "ZIP 'maps/' exportado (\${selected.size} archivos, $compiledCount compilados): $zipPath")
            }
        }.onFailure { err ->
            _uiState.update {
                it.copy(statusMessage = "Error al exportar ZIP maps/: \${err.localizedMessage ?: "desconocido"}")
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
                "gsc-tool -m decomp -g t6 -s pc \${item.name}"
            } else {
                "gsc-tool -m comp -g t6 -s pc \${_uiState.value.project.gameMode.plutoniumSubfolder}/\${item.name}"
            }
            _uiState.update { state ->
                val remaining = state.project.files.filterNot { it.name.equals(item.name, ignoreCase = true) }
                val updatedProject = state.project.copy(files = remaining + newFile)
                state.copy(
                    project = updatedProject,
                    terminalCommand = suggestedCmd,
                    terminalLogs = state.terminalLogs + TerminalLogEntry(
                        kind = TerminalLogKind.INFO,
                        text = "Archivo cargado en Terminal: \${item.name} (\${item.rawBytes.size / 1024} KB)\\n\${item.summaryText}"
                    )
                )
            }
        }.onFailure { err ->
            appendTerminalLog(
                TerminalLogKind.ERROR,
                "Error al subir archivo a Terminal: \${err.localizedMessage ?: "desconocido"}"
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
                appendTerminalLog(TerminalLogKind.OUTPUT, "/workspace/\${_uiState.value.project.gameMode.plutoniumSubfolder}")
                return
            }
            "ls", "dir" -> {
                val state = _uiState.value
                val text = state.project.files.joinToString("\\n") { f ->
                    val bin = rawBinaryCache[f.id]
                    val kindTag = if (bin != null) "\${bin.size} B (binario)" else "\${f.content.length} B (texto)"
                    "- \${f.relativePath ?: f.name}   [$kindTag]"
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
                val preview = file.content.lineSequence().take(80).joinToString("\\n")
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
                    "\\nStrings: \${info.previewStrings.joinToString(", ")}"
                } else ""
                appendTerminalLog(TerminalLogKind.INFO, "\${info.summaryText}\\nMagic: \${info.magicHex}$stringsLine")
                return
            }
            "gsc-tool", "./gsc-tool", "t6-gsc-cli", "gsc" -> {
                runGscToolCommand(tokens)
                return
            }
            else -> {
                appendTerminalLog(
                    TerminalLogKind.ERROR,
                    "Comando no reconocido: '\${tokens[0]}'. Escribe 'help' para ver las opciones."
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
                "Compilador nativo no disponible en este build (\${T6NativeCompiler.engineVersion()}). Compila el APK mediante GitHub Actions con NDK."
            )
            return
        }

        val state = _uiState.value
        val clientFlag = isClient || target.contains(".csc", ignoreCase = true)

        if (normalizedMode == "comp") {
            if (rawBinaryCache[file.id] != null && file.content.startsWith("// Archivo binario compilado")) {
                appendTerminalLog(TerminalLogKind.ERROR, "'\${file.name}' ya es bytecode binario sin fuente editable.")
                return
            }
            val scriptPath = if ('/' in target) target else "\${state.project.gameMode.plutoniumSubfolder}/\${file.name}"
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
                    text = "Compilado OK (\${compiled.size} B) -> $scriptPath",
                    outputName = outName,
                    outputBytes = compiled
                )
            }.onFailure { err ->
                appendTerminalLog(
                    TerminalLogKind.ERROR,
                    "gsc-tool (compile) falló:\\n\${err.localizedMessage ?: "error desconocido"}"
                )
            }
            return
        }

        val rawBytes = rawBinaryCache[file.id]
        if (rawBytes == null) {
            appendTerminalLog(
                TerminalLogKind.ERROR,
                "'\${file.name}' es texto fuente, no bytecode compilado. Para compilar usa: gsc-tool -m comp -g t6 -s pc \${state.project.gameMode.plutoniumSubfolder}/\${file.name}"
            )
            return
        }

        if (normalizedMode == "disasm") {
            T6NativeCompiler.disassembleT6Bytecode(rawBytes, t6Fixup = fixup, isClient = clientFlag).onSuccess { asmText ->
                val asmName = outputArg ?: (file.name.removeSuffix(".gsc") + ".gscasm")
                val preview = asmText.lineSequence().take(80).joinToString("\\n")
                appendTerminalLog(
                    kind = TerminalLogKind.SUCCESS,
                    text = "Desensamblado OK (\${asmText.length} B):\\n$preview",
                    outputName = asmName,
                    outputBytes = asmText.toByteArray(Charsets.UTF_8)
                )
            }.onFailure { err ->
                appendTerminalLog(TerminalLogKind.ERROR, "gsc-tool (disasm) falló:\\n\${err.localizedMessage ?: "error"}")
            }
            return
        }

        val info = T6GscObjInspector.inspect(rawBytes, file.name)
        T6NativeCompiler.decompileT6Bytecode(rawBytes, t6Fixup = fixup, isClient = clientFlag).onSuccess { decoded ->
            val outName = outputArg ?: "decomp_\${file.name.trimStart('_')}"
            val outFile = GscFile(name = outName, content = decoded, isEntryPoint = false, includeInBundle = true)
            _uiState.update { cur ->
                val kept = cur.project.files.filterNot { it.name.equals(outName, ignoreCase = true) }
                cur.copy(project = cur.project.copy(files = kept + outFile))
            }
            val linesTotal = decoded.count { it == '\\n' } + 1
            val preview = decoded.lineSequence().take(45).joinToString("\\n")
            appendTerminalLog(
                kind = TerminalLogKind.SUCCESS,
                text = "Descompilado OK ($linesTotal líneas, \${decoded.length} B) -> $outName\\n\\n$preview",
                outputName = outName,
                outputBytes = decoded.toByteArray(Charsets.UTF_8),
                targetFileId = outFile.id
            )
        }.onFailure { err ->
            val gscStudioHint = if ((info.scriptName ?: "").contains("_imcsx_gsc_studio", ignoreCase = true) || info.csegSize == 0L) {
                "\\n\\nDiagnóstico: \${info.summaryText}\\nEste archivo fue compilado con GSC Studio (iMCSx) con CRC/cseg alterados o protección anti-descompilado."
            } else ""
            appendTerminalLog(
                TerminalLogKind.ERROR,
                "gsc-tool (decomp) devolvió error:\\n\${err.localizedMessage ?: "error desconocido"}$gscStudioHint"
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
            _uiState.update { it.copy(statusMessage = "Error al guardar: \${err.localizedMessage ?: "desconocido"}") }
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
        val clean = rawTarget.trim().replace('\\\\', '/').removePrefix("./").lowercase()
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
            } else if (ch == '"' || ch == '\\'') {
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
        val withCall = currentText.substring(0, cursor) + addOptionCall + "\\n" + currentText.substring(cursor)
        val finalCode = withCall.trimEnd() + "\\n\\n" + fnBody + "\\n"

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
                statusMessage = "Validación completada: \${reports.values.sumOf { it.errorCount }} errores."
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
                it.copy(statusMessage = "Error al exportar: \${err.localizedMessage ?: "desconocido"}")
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
                it.copy(statusMessage = "Error al exportar mod: \${err.localizedMessage ?: "desconocido"}")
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
                it.copy(statusMessage = "Error compilador T6: \${err.localizedMessage ?: "desconocido"}")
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
                "Compilado GSC_OBJ (\${compiled.size} B) en $exportedPath (Aviso: renombra para no sobrescribir base)."
            } else {
                "Compilado T6 nativo OK (\${compiled.size} B): $exportedPath"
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
                it.copy(statusMessage = "Error al guardar .gsc compilado: \${err.localizedMessage ?: "desconocido"}")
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
                it.copy(statusMessage = "Error compilador T6: \${err.localizedMessage ?: "desconocido"}")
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
                "Binario T6 compilado (\${compiled.size} B) en $exportedPath"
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
                it.copy(statusMessage = "Error al guardar binario en estructura del juego: \${err.localizedMessage ?: "desconocido"}")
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
                    it.copy(statusMessage = "Error al compilar para ZIP: \${err.localizedMessage ?: "desconocido"}")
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
            val compiledNote = compiledBytecode?.let { " (incluye GSC_OBJ \${it.size} B)" } ?: ""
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
                it.copy(statusMessage = "Error al crear ZIP: \${err.localizedMessage ?: "desconocido"}")
            }
        }
    }

    private fun buildVirtualProjectHeaders(
        files: List<GscFile>,
        gameMode: T6GameMode
    ): Map<String, ByteArray> {
        val map = linkedMapOf<String, ByteArray>()
        for (file in files) {
            val cleanName = file.name.replace('\\\\', '/')
            val bytes = file.content.toByteArray(Charsets.UTF_8)
            map[cleanName] = bytes
            map["\${gameMode.plutoniumSubfolder}/$cleanName"] = bytes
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
                it.copy(statusMessage = "Error al exportar .gscasm: \${err.localizedMessage ?: "desconocido"}")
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
                statusMessage = "Plantilla '\${template.title}' cargada en el editor."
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
                statusMessage = "Demo '\${template.title}' abierta en el Validador."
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
            if (text[i] == '\\n') {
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
                statusMessage = "Camo reiniciado para \${slot.equipName}."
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
                statusMessage = "Patrón '\${recipe.label}' aplicado."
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
                    statusMessage = "Imagen '$displayName' cargada (\${w}x$w)."
                )
            }
        }.onFailure { err ->
            _uiState.update {
                it.copy(statusMessage = "Error al cargar imagen: \${err.localizedMessage ?: "desconocido"}")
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
            _uiState.update { it.copy(statusMessage = "Camo .iwi principal guardado (\${primary.bytes.size / 1024} KB): $path") }
        }.onFailure { err ->
            _uiState.update { it.copy(statusMessage = "Error al exportar .iwi: \${err.localizedMessage ?: "desconocido"}") }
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
            _uiState.update { it.copy(statusMessage = "\${pack.size} archivos .iwi guardados en $path") }
        }.onFailure { err ->
            _uiState.update { it.copy(statusMessage = "Error al guardar en images/: \${err.localizedMessage ?: "desconocido"}") }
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
            _uiState.update { it.copy(statusMessage = "Pack Camo ZIP (\${pack.size} .iwi) exportado: $path") }
        }.onFailure { err ->
            _uiState.update { it.copy(statusMessage = "Error al exportar ZIP de camo: \${err.localizedMessage ?: "desconocido"}") }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/ui/screens/EditorScreen.kt',
    category: 'UI Compose',
    description: 'Pantalla del editor GSC con autocompletado, importación SAF, asistente de opciones y divisor seguro.',
    content: `package com.t6gsc.studio.ui.screens

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AutoFixHigh
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Error
import androidx.compose.material.icons.filled.FileOpen
import androidx.compose.material.icons.filled.FolderOpen
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.AssistChipDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.t6gsc.studio.engine.gsc.autocomplete.AutocompleteSuggestion
import com.t6gsc.studio.engine.gsc.templates.T6OptionKind
import com.t6gsc.studio.ui.components.GscSyntaxVisualTransformation
import com.t6gsc.studio.ui.theme.T6Colors
import com.t6gsc.studio.ui.viewmodel.StudioUiState
import com.t6gsc.studio.ui.viewmodel.StudioViewModel

@Composable
fun EditorScreen(
    state: StudioUiState,
    viewModel: StudioViewModel,
    onOpenValidator: () -> Unit
) {
    val context = LocalContext.current
    val density = LocalDensity.current

    var showNewFileDialog by remember { mutableStateOf(false) }
    var newFileName by remember { mutableStateOf("helpers.gsc") }

    var showOptionDialog by remember { mutableStateOf(false) }
    var optMenuId by remember { mutableStateOf("Principal") }
    var optLabel by remember { mutableStateOf("Super Salto") }
    var optFunc by remember { mutableStateOf("toggleSuperJump") }
    var optKind by remember { mutableStateOf(T6OptionKind.TOGGLE) }
    var optExtra by remember { mutableStateOf("") }

    val importLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenMultipleDocuments()
    ) { uris ->
        if (uris.isNotEmpty()) {
            viewModel.importMultipleGscFiles(context, uris)
        }
    }

    val mapsFolderLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocumentTree()
    ) { uri ->
        if (uri != null) {
            viewModel.importMapsFolder(context, uri)
        }
    }

    val syntaxTransform = remember { GscSyntaxVisualTransformation() }
    val verticalScroll = rememberScrollState()
    val horizontalScroll = rememberScrollState()

    LaunchedEffect(state.scrollToLineTrigger) {
        val targetLine = state.scrollToLineTrigger ?: return@LaunchedEffect
        val linePx = with(density) { 19.sp.toPx() }
        val targetScroll = ((targetLine - 3).coerceAtLeast(0) * linePx).toInt()
        verticalScroll.animateScrollTo(targetScroll)
        viewModel.consumeScrollTrigger()
    }

    val linesCount = remember(state.editorValue.text) {
        state.editorValue.text.count { it == '\\n' } + 1
    }
    val isLargeFile = state.editorValue.text.length > 50_000 || linesCount > 1_500

    val activeFileReport = state.activeFile?.let { state.reportsByFile[it.name] }
    val errorLines = remember(activeFileReport) {
        activeFileReport?.issues?.map { it.line }?.toSet() ?: emptySet()
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(T6Colors.Background)
    ) {
        LazyRow(
            modifier = Modifier
                .fillMaxWidth()
                .background(T6Colors.Surface)
                .padding(horizontal = 8.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            items(state.project.files, key = { it.id }) { file ->
                val isSelected = file.id == state.activeFile?.id
                val fileErrors = state.reportsByFile[file.name]?.errorCount ?: 0

                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = if (isSelected) T6Colors.PrimaryOrange.copy(alpha = 0.2f) else T6Colors.Background,
                    modifier = Modifier
                        .border(
                            1.dp,
                            if (isSelected) T6Colors.PrimaryOrange else T6Colors.Border,
                            RoundedCornerShape(8.dp)
                        )
                        .clickable { viewModel.selectFile(file.id) }
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = file.relativePath ?: file.name,
                            color = if (isSelected) T6Colors.PrimaryOrange else T6Colors.TextPrimary,
                            fontSize = 12.sp,
                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal
                        )
                        if (fileErrors > 0) {
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = "$fileErrors",
                                color = T6Colors.ErrorRed,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                        if (state.project.files.size > 1) {
                            Spacer(modifier = Modifier.width(4.dp))
                            Icon(
                                imageVector = Icons.Default.Close,
                                contentDescription = "Eliminar archivo",
                                tint = T6Colors.TextMuted,
                                modifier = Modifier
                                    .size(14.dp)
                                    .clickable { viewModel.deleteFile(file.id) }
                            )
                        }
                    }
                }
            }

            item {
                IconButton(onClick = { showNewFileDialog = true }, modifier = Modifier.size(32.dp)) {
                    Icon(Icons.Default.Add, contentDescription = "Nuevo archivo .gsc", tint = T6Colors.AccentCyan)
                }
            }
            item {
                IconButton(
                    onClick = { importLauncher.launch(arrayOf("*/*")) },
                    modifier = Modifier.size(32.dp)
                ) {
                    Icon(Icons.Default.FileOpen, contentDescription = "Importar .gsc / .txt", tint = T6Colors.AccentCyan)
                }
            }
            item {
                IconButton(
                    onClick = { mapsFolderLauncher.launch(null) },
                    modifier = Modifier.size(32.dp)
                ) {
                    Icon(Icons.Default.FolderOpen, contentDescription = "Importar carpeta maps/", tint = T6Colors.PrimaryOrange)
                }
            }
            item {
                IconButton(onClick = { showOptionDialog = true }, modifier = Modifier.size(32.dp)) {
                    Icon(Icons.Default.AutoFixHigh, contentDescription = "Añadir opción de menú", tint = T6Colors.PrimaryOrange)
                }
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(T6Colors.EditorBg)
                .clickable { onOpenValidator() }
                .padding(horizontal = 12.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                val hasErrors = state.totalErrors > 0
                Icon(
                    imageVector = if (hasErrors) Icons.Default.Error else Icons.Default.CheckCircle,
                    contentDescription = null,
                    tint = if (hasErrors) T6Colors.ErrorRed else T6Colors.SuccessGreen,
                    modifier = Modifier.size(16.dp)
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = if (hasErrors) {
                        "\${state.totalErrors} errores • \${state.totalWarnings} avisos (tocar para ver)"
                    } else if (isLargeFile) {
                        "Modo ligero ($linesCount líneas) • Tocar Empaquetar para compilar"
                    } else {
                        "Sintaxis válida • \${state.totalWarnings} avisos"
                    },
                    color = if (hasErrors) T6Colors.ErrorRed else T6Colors.SuccessGreen,
                    fontSize = 12.sp
                )
            }
            Text(
                text = state.project.gameMode.plutoniumSubfolder,
                color = T6Colors.AccentCyan,
                fontSize = 11.sp,
                fontFamily = FontFamily.Monospace
            )
        }

        if (state.suggestions.isNotEmpty()) {
            LazyRow(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(T6Colors.Surface)
                    .padding(vertical = 4.dp),
                contentPadding = PaddingValues(horizontal = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                items(state.suggestions, key = { "\${it.category}_\${it.label}" }) { item: AutocompleteSuggestion ->
                    AssistChip(
                        onClick = { viewModel.applySuggestion(item) },
                        label = {
                            Text(
                                text = item.label,
                                fontFamily = FontFamily.Monospace,
                                fontSize = 11.sp
                            )
                        },
                        colors = AssistChipDefaults.assistChipColors(
                            containerColor = T6Colors.Background,
                            labelColor = T6Colors.AccentCyan
                        ),
                        modifier = Modifier.height(30.dp)
                    )
                }
            }
        }

        val quickTokens = listOf("{", "}", "(", ")", ";", "\\\\", "::", "self ", "thread ", "wait 0.05;")
        LazyRow(
            modifier = Modifier
                .fillMaxWidth()
                .background(T6Colors.Background)
                .padding(horizontal = 8.dp, vertical = 4.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            items(quickTokens) { token ->
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = T6Colors.Surface,
                    modifier = Modifier
                        .border(1.dp, T6Colors.Border, RoundedCornerShape(6.dp))
                        .clickable { viewModel.insertQuickText(token) }
                ) {
                    Text(
                        text = token.trim(),
                        color = T6Colors.TextPrimary,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 12.sp,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                    )
                }
            }
        }

        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .background(T6Colors.EditorBg)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(verticalScroll)
                    .padding(vertical = 8.dp)
            ) {
                if (!isLargeFile) {
                    Column(
                        modifier = Modifier
                            .width(44.dp)
                            .drawBehind {
                                drawLine(
                                    color = T6Colors.Border,
                                    start = Offset(size.width, 0f),
                                    end = Offset(size.width, size.height),
                                    strokeWidth = 1.dp.toPx()
                                )
                            }
                            .padding(end = 6.dp),
                        horizontalAlignment = Alignment.End
                    ) {
                        for (lineNum in 1..linesCount) {
                            val isErrorLine = lineNum in errorLines
                            Text(
                                text = lineNum.toString(),
                                color = if (isErrorLine) T6Colors.ErrorRed else T6Colors.TextMuted,
                                fontFamily = FontFamily.Monospace,
                                fontSize = 13.sp,
                                lineHeight = 19.sp,
                                fontWeight = if (isErrorLine) FontWeight.Bold else FontWeight.Normal
                            )
                        }
                    }
                }

                Box(
                    modifier = Modifier
                        .weight(1f)
                        .horizontalScroll(horizontalScroll)
                        .padding(horizontal = 10.dp)
                ) {
                    BasicTextField(
                        value = state.editorValue,
                        onValueChange = { viewModel.onCodeChanged(it) },
                        visualTransformation = syntaxTransform,
                        cursorBrush = SolidColor(T6Colors.PrimaryOrange),
                        textStyle = TextStyle(
                            color = T6Colors.TextPrimary,
                            fontFamily = FontFamily.Monospace,
                            fontSize = 13.sp,
                            lineHeight = 19.sp
                        ),
                        modifier = Modifier.widthIn(min = 600.dp)
                    )
                }
            }
        }
    }

    if (showNewFileDialog) {
        AlertDialog(
            onDismissRequest = { showNewFileDialog = false },
            title = { Text("Nuevo archivo .gsc") },
            text = {
                OutlinedTextField(
                    value = newFileName,
                    onValueChange = { newFileName = it },
                    label = { Text("Nombre del archivo") },
                    singleLine = true
                )
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        viewModel.addNewFile(newFileName)
                        showNewFileDialog = false
                    }
                ) {
                    Text("Crear")
                }
            },
            dismissButton = {
                TextButton(onClick = { showNewFileDialog = false }) { Text("Cancelar") }
            }
        )
    }

    if (showOptionDialog) {
        AlertDialog(
            onDismissRequest = { showOptionDialog = false },
            title = { Text("Añadir Opción al Mod Menú") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = optMenuId,
                        onValueChange = { optMenuId = it },
                        label = { Text("ID del Submenú (ej. Principal)") },
                        singleLine = true
                    )
                    OutlinedTextField(
                        value = optLabel,
                        onValueChange = { optLabel = it },
                        label = { Text("Texto visible en menú") },
                        singleLine = true
                    )
                    OutlinedTextField(
                        value = optFunc,
                        onValueChange = { optFunc = it },
                        label = { Text("Nombre de función GSC") },
                        singleLine = true
                    )
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        items(T6OptionKind.entries) { kind ->
                            FilterChip(
                                selected = optKind == kind,
                                onClick = { optKind = kind },
                                label = { Text(kind.title, fontSize = 11.sp) }
                            )
                        }
                    }
                    if (optKind == T6OptionKind.WEAPON || optKind == T6OptionKind.DVAR) {
                        OutlinedTextField(
                            value = optExtra,
                            onValueChange = { optExtra = it },
                            label = {
                                Text(if (optKind == T6OptionKind.WEAPON) "Código arma (ej. an94_mp)" else "Nombre DVAR (ej. g_speed)")
                            },
                            singleLine = true
                        )
                    }
                }
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        viewModel.insertGeneratedOption(optMenuId, optLabel, optFunc, optKind, optExtra)
                        showOptionDialog = false
                    }
                ) {
                    Text("Insertar")
                }
            },
            dismissButton = {
                TextButton(onClick = { showOptionDialog = false }) { Text("Cancelar") }
            }
        )
    }
}
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/ui/screens/ValidatorScreen.kt',
    category: 'UI Compose',
    description: 'Pantalla del Validador GSC con salto directo a línea y columna.',
    content: `package com.t6gsc.studio.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Error
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.t6gsc.studio.engine.gsc.validator.IssueSeverity
import com.t6gsc.studio.ui.theme.T6Colors
import com.t6gsc.studio.ui.viewmodel.StudioUiState
import com.t6gsc.studio.ui.viewmodel.StudioViewModel

@Composable
fun ValidatorScreen(
    state: StudioUiState,
    viewModel: StudioViewModel
) {
    val issues = state.allIssues
    val totalFunctions = state.reportsByFile.values.sumOf { it.parseResult.functions.size }
    val totalIncludes = state.reportsByFile.values.sumOf { it.parseResult.includes.size }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(T6Colors.Background)
            .padding(12.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text(
                    text = "Diagnóstico GSC (T6)",
                    color = T6Colors.TextPrimary,
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "$totalFunctions funciones • $totalIncludes includes en proyecto",
                    color = T6Colors.TextMuted,
                    fontSize = 12.sp
                )
            }

            Button(
                onClick = { viewModel.revalidateProject() },
                colors = ButtonDefaults.buttonColors(containerColor = T6Colors.PrimaryOrange)
            ) {
                Icon(Icons.Default.PlayArrow, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.width(4.dp))
                Text("Validar")
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            SummaryBadge(
                title = "Errores",
                count = state.totalErrors,
                color = if (state.totalErrors > 0) T6Colors.ErrorRed else T6Colors.SuccessGreen,
                modifier = Modifier.weight(1f)
            )
            SummaryBadge(
                title = "Advertencias",
                count = state.totalWarnings,
                color = if (state.totalWarnings > 0) T6Colors.WarningAmber else T6Colors.AccentCyan,
                modifier = Modifier.weight(1f)
            )
        }

        Spacer(modifier = Modifier.height(12.dp))

        if (issues.isEmpty()) {
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = T6Colors.Surface,
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, T6Colors.SuccessGreen.copy(alpha = 0.5f), RoundedCornerShape(12.dp))
            ) {
                Column(
                    modifier = Modifier.padding(24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Icon(
                        imageVector = Icons.Default.CheckCircle,
                        contentDescription = null,
                        tint = T6Colors.SuccessGreen,
                        modifier = Modifier.size(44.dp)
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "¡Todo limpio! No se detectaron errores ni faltantes.",
                        color = T6Colors.TextPrimary,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        text = "Tu mod menú está listo para empaquetarse.",
                        color = T6Colors.TextMuted,
                        fontSize = 12.sp
                    )
                }
            }
        } else {
            LazyColumn(
                verticalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.fillMaxSize()
            ) {
                items(issues) { issue ->
                    val isError = issue.severity == IssueSeverity.ERROR
                    val accent = if (isError) T6Colors.ErrorRed else T6Colors.WarningAmber

                    Surface(
                        shape = RoundedCornerShape(10.dp),
                        color = T6Colors.Surface,
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(1.dp, accent.copy(alpha = 0.45f), RoundedCornerShape(10.dp))
                            .clickable { viewModel.jumpToIssue(issue) }
                    ) {
                        Column(modifier = Modifier.padding(12.dp)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(
                                        imageVector = if (isError) Icons.Default.Error else Icons.Default.Warning,
                                        contentDescription = null,
                                        tint = accent,
                                        modifier = Modifier.size(18.dp)
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(
                                        text = "\${issue.fileName} • Línea \${issue.line}, Col \${issue.column}",
                                        color = accent,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold,
                                        fontFamily = FontFamily.Monospace
                                    )
                                }
                                Text(
                                    text = "Ir ->",
                                    color = T6Colors.AccentCyan,
                                    fontSize = 11.sp
                                )
                            }

                            Spacer(modifier = Modifier.height(6.dp))
                            Text(
                                text = issue.message,
                                color = T6Colors.TextPrimary,
                                fontSize = 13.sp
                            )

                            if (!issue.suggestion.isNullOrBlank()) {
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(
                                    text = "Sugerencia: \${issue.suggestion}",
                                    color = T6Colors.TextMuted,
                                    fontSize = 12.sp
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SummaryBadge(
    title: String,
    count: Int,
    color: androidx.compose.ui.graphics.Color,
    modifier: Modifier = Modifier
) {
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = T6Colors.Surface,
        modifier = modifier.border(1.dp, color.copy(alpha = 0.5f), RoundedCornerShape(10.dp))
    ) {
        Column(modifier = Modifier.padding(12.dp)) {
            Text(text = title, color = T6Colors.TextMuted, fontSize = 12.sp)
            Text(
                text = count.toString(),
                color = color,
                fontSize = 22.sp,
                fontWeight = FontWeight.Bold
            )
        }
    }
}
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/ui/screens/BundlerExportScreen.kt',
    category: 'UI Compose',
    description: 'Pantalla de empaquetado, minificación y exportación SAF a Plutonium T6.',
    content: `package com.t6gsc.studio.ui.screens

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Code
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.FolderOpen
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.t6gsc.studio.data.model.T6ClientTarget
import com.t6gsc.studio.data.model.T6GameMode
import com.t6gsc.studio.engine.gsc.validator.T6BuiltinRegistry
import com.t6gsc.studio.ui.theme.T6Colors
import com.t6gsc.studio.ui.viewmodel.StudioUiState
import com.t6gsc.studio.ui.viewmodel.StudioViewModel

@Composable
fun BundlerExportScreen(
    state: StudioUiState,
    viewModel: StudioViewModel,
    onOpenTerminal: () -> Unit = {}
) {
    val context = LocalContext.current
    val clipboard = LocalClipboardManager.current
    val scrollState = rememberScrollState()
    var previewAsm by remember { mutableStateOf(false) }
    val cleanFileName = state.bundleOutputName.trim().ifEmpty { "mi_menu.gsc" }.let {
        if (it.endsWith(".gsc", ignoreCase = true)) it else "$it.gsc"
    }
    val isProtectedOutput = T6BuiltinRegistry.isProtectedBaseScript(cleanFileName)
    val termuxCmd = "gsc-tool -m comp -g t6 -s pc $cleanFileName"

    val folderPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocumentTree()
    ) { uri ->
        if (uri != null) {
            viewModel.setExportFolder(context, uri)
        }
    }

    val mapsFolderLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocumentTree()
    ) { uri ->
        if (uri != null) {
            viewModel.importMapsFolder(context, uri)
        }
    }

    val multiFileImportLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenMultipleDocuments()
    ) { uris ->
        if (uris.isNotEmpty()) {
            viewModel.importMultipleGscFiles(context, uris)
        }
    }

    val hasMapsPack = state.project.files.any {
        it.relativePath != null || T6BuiltinRegistry.isProtectedBaseScript(it.name)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(T6Colors.Background)
            .verticalScroll(scrollState)
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(
            text = "Empaquetador y Compilador T6",
            color = T6Colors.TextPrimary,
            fontSize = 18.sp,
            fontWeight = FontWeight.Bold
        )

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            OutlinedButton(
                onClick = { multiFileImportLauncher.launch(arrayOf("*/*")) },
                modifier = Modifier.weight(1f)
            ) {
                Icon(Icons.Default.FolderOpen, contentDescription = null, tint = T6Colors.AccentCyan, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text("Cargar .txt / .gsc", fontSize = 11.sp)
            }
            OutlinedButton(
                onClick = { mapsFolderLauncher.launch(null) },
                modifier = Modifier.weight(1f)
            ) {
                Icon(Icons.Default.FolderOpen, contentDescription = null, tint = Color(0xFFA78BFA), modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text("Carpeta maps/", fontSize = 11.sp)
            }
        }

        if (hasMapsPack) {
            val mapsPurple = Color(0xFFA78BFA)
            Column(
                verticalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .background(mapsPurple.copy(alpha = 0.12f), RoundedCornerShape(10.dp))
                    .border(1.dp, mapsPurple.copy(alpha = 0.45f), RoundedCornerShape(10.dp))
                    .padding(10.dp)
            ) {
                Text(
                    text = "Carpeta maps/ o script base detectados",
                    color = T6Colors.TextPrimary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = "En GSC Studio (PC) se inyectan en memoria; en T6Requiem 2.4.1 / Plutonium usa 'Adaptar a scripts/mp/' para evitar opcode 83 o exporta el ZIP manteniendo maps/.",
                    color = T6Colors.TextMuted,
                    fontSize = 11.sp
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    Button(
                        onClick = { viewModel.adaptMapsToSafeScript() },
                        colors = ButtonDefaults.buttonColors(containerColor = mapsPurple, contentColor = Color.Black),
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("Adaptar scripts/mp/", fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                    }
                    OutlinedButton(
                        onClick = { viewModel.exportMapsStructureZip(context) },
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("ZIP maps/", fontSize = 11.sp)
                    }
                }
            }
        }

        val engineTint = if (state.nativeCompilerAvailable) T6Colors.SuccessGreen else T6Colors.WarningAmber
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier
                .fillMaxWidth()
                .background(engineTint.copy(alpha = 0.12f), RoundedCornerShape(10.dp))
                .border(1.dp, engineTint.copy(alpha = 0.45f), RoundedCornerShape(10.dp))
                .padding(10.dp)
        ) {
            Icon(
                imageVector = if (state.nativeCompilerAvailable) Icons.Default.CheckCircle else Icons.Default.Warning,
                contentDescription = null,
                tint = engineTint,
                modifier = Modifier.size(18.dp)
            )
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = if (state.nativeCompilerAvailable) {
                        "Compilador Nativo Activo: \${state.nativeEngineVersion}"
                    } else {
                        "Motor Nativo no embebido (\${state.nativeEngineVersion})"
                    },
                    color = T6Colors.TextPrimary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = if (state.nativeCompilerAvailable) {
                        "Genera bytecode binario GSC_OBJ listo para T6Requiem/Plutonium y descompila .gsc compilados al importarlos." +
                            (state.lastCompiledBytes?.let { " • Último binario: $it B" } ?: "")
                    } else {
                        "Compila el APK mediante GitHub Actions para incluir libt6gsc_native.so (xensik/gsc-tool NDK) o exporta fuente + IR."
                    },
                    color = T6Colors.TextMuted,
                    fontSize = 11.sp
                )
            }
        }

        Text(text = "Cliente destino:", color = T6Colors.TextMuted, fontSize = 12.sp)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            T6ClientTarget.entries.forEach { target ->
                FilterChip(
                    selected = state.clientTarget == target,
                    onClick = { viewModel.setClientTarget(target) },
                    label = { Text(target.label, fontSize = 11.sp) }
                )
            }
        }

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            T6GameMode.entries.forEach { mode ->
                FilterChip(
                    selected = state.project.gameMode == mode,
                    onClick = { viewModel.setGameMode(mode) },
                    label = { Text(mode.label, fontSize = 12.sp) }
                )
            }
        }

        Surface(
            shape = RoundedCornerShape(10.dp),
            color = T6Colors.Surface,
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, T6Colors.Border, RoundedCornerShape(10.dp))
        ) {
            Column(modifier = Modifier.padding(12.dp)) {
                Text(
                    text = "Archivos incluidos en el .gsc final:",
                    color = T6Colors.TextPrimary,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 13.sp
                )
                Spacer(modifier = Modifier.height(6.dp))
                state.project.files.forEach { file ->
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Checkbox(
                            checked = file.includeInBundle,
                            onCheckedChange = { viewModel.toggleFileInBundle(file.id) }
                        )
                        Text(
                            text = (file.relativePath ?: file.name) + if (file.isEntryPoint) " (Principal)" else "",
                            color = T6Colors.TextPrimary,
                            fontFamily = FontFamily.Monospace,
                            fontSize = 12.sp
                        )
                    }
                }
            }
        }

        Surface(
            shape = RoundedCornerShape(10.dp),
            color = T6Colors.Surface,
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, T6Colors.Border, RoundedCornerShape(10.dp))
        ) {
            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Minificar código",
                            color = T6Colors.TextPrimary,
                            fontWeight = FontWeight.SemiBold
                        )
                        Text(
                            text = "Elimina comentarios y espacios extra manteniendo strings e #include.",
                            color = T6Colors.TextMuted,
                            fontSize = 11.sp
                        )
                    }
                    Switch(
                        checked = state.bundleMinify,
                        onCheckedChange = { viewModel.setBundleMinify(it) }
                    )
                }

                OutlinedTextField(
                    value = state.bundleOutputName,
                    onValueChange = { viewModel.setBundleOutputName(it) },
                    label = { Text("Nombre del archivo final (.gsc)") },
                    isError = isProtectedOutput,
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                if (isProtectedOutput) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(T6Colors.ErrorRed.copy(alpha = 0.14f), RoundedCornerShape(8.dp))
                            .border(1.dp, T6Colors.ErrorRed.copy(alpha = 0.5f), RoundedCornerShape(8.dp))
                            .padding(10.dp)
                    ) {
                        Icon(Icons.Default.Warning, contentDescription = null, tint = T6Colors.ErrorRed, modifier = Modifier.size(18.dp))
                        Text(
                            text = "No sobrescribas '$cleanFileName' (como _hud_util.gsc); provoca 'opcode 83' en T6Requiem. Usa un nombre propio como mi_menu.gsc.",
                            color = T6Colors.ErrorRed,
                            fontSize = 11.sp
                        )
                    }
                }

                Text(
                    text = "Tamaño: \${state.bundleResult.originalCharCount} -> \${state.bundleResult.finalCharCount} B • \${state.bundleResult.uniqueIncludesCount} #includes • \${state.asmResult.functionCount} subrutinas IR",
                    color = T6Colors.AccentCyan,
                    fontSize = 11.sp
                )
            }
        }

        Surface(
            shape = RoundedCornerShape(10.dp),
            color = T6Colors.Surface,
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, T6Colors.Border, RoundedCornerShape(10.dp))
        ) {
            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "Carpeta destino: \${state.exportFolderName ?: "Ninguna seleccionada"}",
                    color = T6Colors.TextPrimary,
                    fontSize = 13.sp
                )

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    OutlinedButton(
                        onClick = { folderPickerLauncher.launch(null) },
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.FolderOpen, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Elegir carpeta")
                    }

                    Button(
                        onClick = { viewModel.compileAndExportT6Bytecode(context) },
                        colors = ButtonDefaults.buttonColors(containerColor = T6Colors.SuccessGreen),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.Build, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Compilar .gsc (T6)", fontSize = 12.sp)
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    OutlinedButton(
                        onClick = { viewModel.compileAndExportToGameStructure(context) },
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.Build, contentDescription = null, tint = T6Colors.SuccessGreen, modifier = Modifier.size(15.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Binario en \${state.project.gameMode.plutoniumSubfolder}", fontSize = 10.sp)
                    }

                    Button(
                        onClick = { viewModel.exportModZip(context) },
                        colors = ButtonDefaults.buttonColors(containerColor = T6Colors.AccentCyan),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.Inventory2, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Mod T6 (.zip)", fontSize = 11.sp)
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    Button(
                        onClick = { viewModel.exportBundledGsc(context) },
                        colors = ButtonDefaults.buttonColors(containerColor = T6Colors.PrimaryOrange),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.Download, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Fuente .gsc", fontSize = 11.sp)
                    }

                    OutlinedButton(
                        onClick = { viewModel.exportToGameStructure(context) },
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.FolderOpen, contentDescription = null, modifier = Modifier.size(15.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Fuente \${state.project.gameMode.plutoniumSubfolder}", fontSize = 10.sp)
                    }
                }

                OutlinedButton(
                    onClick = { viewModel.exportGscAsm(context) },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(Icons.Default.Code, contentDescription = null, tint = T6Colors.SuccessGreen, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Exportar IR .gscasm (gsc-tool)", fontSize = 12.sp)
                }

                Text(
                    text = "Ruta en \${state.clientTarget.label}: \${state.clientTarget.targetFolder(state.project.gameMode)}",
                    color = T6Colors.TextMuted,
                    fontSize = 11.sp
                )

                if (state.clientTarget == T6ClientTarget.T6_REQUIEM) {
                    Column(
                        verticalArrangement = Arrangement.spacedBy(4.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(T6Colors.EditorBg, RoundedCornerShape(8.dp))
                            .border(1.dp, T6Colors.Border, RoundedCornerShape(8.dp))
                            .padding(10.dp)
                    ) {
                        Text(
                            text = if (state.nativeCompilerAvailable) {
                                "T6Requiem 2.4.1 (compilador interno listo): usa 'Compilar .gsc (T6)' o 'Binario en \${state.project.gameMode.plutoniumSubfolder}' directamente sobre t6r/data y evita fast_restart."
                            } else {
                                "T6Requiem 2.4.1 (evitar opcode 83): compila el .gsc en Termux o usa un APK compilado con NDK en GitHub Actions:"
                            },
                            color = if (state.nativeCompilerAvailable) T6Colors.SuccessGreen else T6Colors.WarningAmber,
                            fontSize = 11.sp
                        )
                        if (!state.nativeCompilerAvailable) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(
                                    text = termuxCmd,
                                    color = T6Colors.AccentCyan,
                                    fontFamily = FontFamily.Monospace,
                                    fontSize = 11.sp,
                                    modifier = Modifier.weight(1f)
                                )
                                Button(
                                    onClick = onOpenTerminal,
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = T6Colors.AccentCyan,
                                        contentColor = Color.Black
                                    )
                                ) {
                                    Text("Terminal", fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
                                }
                                IconButton(
                                    onClick = { clipboard.setText(AnnotatedString(termuxCmd)) },
                                    modifier = Modifier.size(28.dp)
                                ) {
                                    Icon(Icons.Default.ContentCopy, contentDescription = "Copiar comando", tint = T6Colors.TextPrimary, modifier = Modifier.size(16.dp))
                                }
                            }
                        }
                    }
                }
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(
                    selected = !previewAsm,
                    onClick = { previewAsm = false },
                    label = { Text(".gsc", fontSize = 11.sp) }
                )
                FilterChip(
                    selected = previewAsm,
                    onClick = { previewAsm = true },
                    label = { Text(".gscasm (IR)", fontSize = 11.sp) }
                )
            }
            IconButton(
                onClick = {
                    val txt = if (previewAsm) state.asmResult.asmCode else state.bundleResult.outputCode
                    clipboard.setText(AnnotatedString(txt))
                },
                modifier = Modifier.size(30.dp)
            ) {
                Icon(Icons.Default.ContentCopy, contentDescription = "Copiar vista previa", tint = T6Colors.TextPrimary, modifier = Modifier.size(16.dp))
            }
        }

        Surface(
            shape = RoundedCornerShape(8.dp),
            color = T6Colors.EditorBg,
            modifier = Modifier
                .fillMaxWidth()
                .height(240.dp)
                .border(1.dp, T6Colors.Border, RoundedCornerShape(8.dp))
        ) {
            val previewVScroll = rememberScrollState()
            val previewHScroll = rememberScrollState()
            val previewText = if (previewAsm) {
                state.asmResult.asmCode
            } else {
                state.bundleResult.outputCode.ifBlank { "// Sin contenido para mostrar" }
            }
            Text(
                text = previewText,
                color = T6Colors.TextPrimary,
                fontFamily = FontFamily.Monospace,
                fontSize = 11.sp,
                modifier = Modifier
                    .padding(10.dp)
                    .verticalScroll(previewVScroll)
                    .horizontalScroll(previewHScroll)
            )
        }
    }
}
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/ui/screens/TemplatesScreen.kt',
    category: 'UI Compose',
    description: 'Selector de plantillas MP/Bots y Zombies T6.',
    content: `package com.t6gsc.studio.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.t6gsc.studio.engine.gsc.templates.T6MenuTemplates
import com.t6gsc.studio.ui.theme.T6Colors
import com.t6gsc.studio.ui.viewmodel.StudioViewModel

@Composable
fun TemplatesScreen(viewModel: StudioViewModel) {
    val templates = T6MenuTemplates.allTemplates
    val brokenDemo = T6MenuTemplates.opcode83BrokenExample()
    val safeExample = T6MenuTemplates.t6RequiemExampleTemplate()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(T6Colors.Background)
            .padding(12.dp)
    ) {
        Text(
            text = "Plantillas y Ejemplos T6",
            color = T6Colors.TextPrimary,
            fontSize = 18.sp,
            fontWeight = FontWeight.Bold
        )
        Text(
            text = "Bases listas para partidas privadas, bots, Zombies o T6Requiem 2.4.1.",
            color = T6Colors.TextMuted,
            fontSize = 12.sp
        )

        Spacer(modifier = Modifier.height(12.dp))

        LazyColumn(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            items(templates, key = { it.id }) { tpl ->
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = T6Colors.Surface,
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, T6Colors.Border, RoundedCornerShape(12.dp))
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Text(
                            text = tpl.title,
                            color = T6Colors.PrimaryOrange,
                            fontSize = 16.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = tpl.subtitle,
                            color = T6Colors.TextPrimary,
                            fontSize = 13.sp
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = "Controles: \${tpl.controlsSummary}",
                            color = T6Colors.AccentCyan,
                            fontSize = 11.sp
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = "Archivos: \${tpl.project.files.joinToString(", ") { it.name }}",
                            color = T6Colors.TextMuted,
                            fontFamily = FontFamily.Monospace,
                            fontSize = 11.sp
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Button(
                            onClick = { viewModel.loadTemplate(tpl) },
                            colors = ButtonDefaults.buttonColors(containerColor = T6Colors.PrimaryOrange),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("Cargar plantilla en el editor")
                        }
                    }
                }
            }

            item {
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = T6Colors.Surface,
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, T6Colors.WarningAmber.copy(alpha = 0.55f), RoundedCornerShape(12.dp))
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "Ejemplo diagnóstico: Evitar 'opcode 83' (T6Requiem 2.4.1)",
                            color = T6Colors.WarningAmber,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "Prueba el ejemplo con errores (_hud_util.gsc, #using_animtree, || largos e #include faltante) en el Validador o carga la versión segura.",
                            color = T6Colors.TextPrimary,
                            fontSize = 12.sp
                        )
                        Text(
                            text = "1) Usa nombre propio (t6r_ejemplo_menu.gsc)\\n2) Compila en Termux: gsc-tool -m comp -g t6 -s pc\\n3) Copia a t6r/data/scripts/mp/ (sin fast_restart)",
                            color = T6Colors.AccentCyan,
                            fontFamily = FontFamily.Monospace,
                            fontSize = 11.sp
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                            OutlinedButton(
                                onClick = { viewModel.loadTemplateToValidator(brokenDemo) },
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Probar fallo", fontSize = 12.sp)
                            }
                            Button(
                                onClick = { viewModel.loadTemplate(safeExample) },
                                colors = ButtonDefaults.buttonColors(containerColor = T6Colors.SuccessGreen),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Ejemplo seguro", fontSize = 12.sp)
                            }
                        }
                    }
                }
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/ui/screens/CreditsScreen.kt',
    category: 'UI Compose',
    description: 'Pantalla de créditos (NeroMT, Libre Uso, GSC Studio y ecosistema T6).',
    content: `package com.t6gsc.studio.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Code
import androidx.compose.material.icons.filled.FavoriteBorder
import androidx.compose.material.icons.filled.Layers
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.t6gsc.studio.ui.theme.T6Colors

@Composable
fun CreditsScreen() {
    val scrollState = rememberScrollState()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(T6Colors.Background)
            .verticalScroll(scrollState)
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Surface(
            shape = RoundedCornerShape(12.dp),
            color = T6Colors.Surface,
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, T6Colors.PrimaryOrange.copy(alpha = 0.5f), RoundedCornerShape(12.dp))
        ) {
            Column(
                modifier = Modifier.padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.Star,
                        contentDescription = null,
                        tint = T6Colors.PrimaryOrange,
                        modifier = Modifier.size(20.dp)
                    )
                    Text(
                        text = "T6 GSC Studio & Custom Camos",
                        color = T6Colors.TextPrimary,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold
                    )
                }

                Text(
                    text = "Estudio completo para crear, validar, compilar mod menús GSC y diseñar camuflajes .iwi para Call of Duty: Black Ops 2.",
                    color = T6Colors.TextMuted,
                    fontSize = 12.sp
                )

                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = T6Colors.SuccessGreen.copy(alpha = 0.14f),
                    modifier = Modifier.border(
                        1.dp,
                        T6Colors.SuccessGreen.copy(alpha = 0.45f),
                        RoundedCornerShape(8.dp)
                    )
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.FavoriteBorder,
                            contentDescription = null,
                            tint = T6Colors.SuccessGreen,
                            modifier = Modifier.size(16.dp)
                        )
                        Text(
                            text = "Software de Libre Uso",
                            color = T6Colors.SuccessGreen,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }

                Column(
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(T6Colors.EditorBg, RoundedCornerShape(8.dp))
                        .border(1.dp, T6Colors.Border, RoundedCornerShape(8.dp))
                        .padding(12.dp)
                ) {
                    Text(
                        text = "CREADOR / DIRECCIÓN DEL PROYECTO",
                        color = T6Colors.AccentCyan,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 10.sp
                    )
                    Text(
                        text = "NeroMT",
                        color = T6Colors.TextPrimary,
                        fontSize = 17.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "Concepto original, enfoque en Multijugador y Zombies, soporte para archivos grandes (.txt y carpeta maps/), flujo para T6Requiem 2.4.1 / Plutonium T6 y estudio de camos offline.",
                        color = T6Colors.TextMuted,
                        fontSize = 12.sp
                    )
                }

                Column(
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(T6Colors.EditorBg, RoundedCornerShape(8.dp))
                        .border(1.dp, T6Colors.Border, RoundedCornerShape(8.dp))
                        .padding(12.dp)
                ) {
                    Text(
                        text = "LICENCIA DE LIBRE USO",
                        color = T6Colors.SuccessGreen,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 10.sp
                    )
                    Text(
                        text = "100% Gratuito y Abierto",
                        color = T6Colors.TextPrimary,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "Esta herramienta es de libre uso para toda la comunidad. Puedes importar, compilar y exportar mod menús o custom camos libremente para partidas privadas y locales sin cuentas ni suscripciones.",
                        color = T6Colors.TextMuted,
                        fontSize = 12.sp
                    )
                }
            }
        }

        Text(
            text = "Créditos del GSC Estudio y Ecosistema T6",
            color = T6Colors.TextPrimary,
            fontSize = 15.sp,
            fontWeight = FontWeight.SemiBold
        )

        CreditItemCard(
            icon = Icons.Default.Build,
            tint = T6Colors.AccentCyan,
            title = "xensik / gsc-tool",
            description = "Motor oficial de compilación, descompilación y desensamblado de bytecode GSC_OBJ v6 para Black Ops 2 (T6 PC), integrado mediante NDK (licencia GNU GPLv3)."
        )

        CreditItemCard(
            icon = Icons.Default.Code,
            tint = T6Colors.PrimaryOrange,
            title = "GSC Studio (iMCSx)",
            description = "Referencia clásica del entorno de edición GSC y estructura de mod menús por carpeta maps/ en Call of Duty: Black Ops 2."
        )

        CreditItemCard(
            icon = Icons.Default.Layers,
            tint = Color(0xFFA78BFA),
            title = "Plutonium Camos & Formato .iwi",
            description = "Referencia de estructura multi-capa .iwi v27 (0x1B DXT1/DXT5), slots oficiales de camuflajes de BO2 y modos Obra estática / Obra en movimiento."
        )

        CreditItemCard(
            icon = Icons.Default.CheckCircle,
            tint = T6Colors.SuccessGreen,
            title = "Plutonium T6 & T6Requiem 2.4.1",
            description = "Rutas compatibles de carga desde almacenamiento (scripts/mp, scripts/zm e images/) y prevención de conflictos base (opcode 83)."
        )

        Spacer(modifier = Modifier.height(6.dp))
    }
}

@Composable
private fun CreditItemCard(
    icon: ImageVector,
    tint: Color,
    title: String,
    description: String
) {
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = T6Colors.Surface,
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, T6Colors.Border, RoundedCornerShape(10.dp))
    ) {
        Column(
            modifier = Modifier.padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = tint,
                    modifier = Modifier.size(18.dp)
                )
                Text(
                    text = title,
                    color = T6Colors.TextPrimary,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold
                )
            }
            Text(
                text = description,
                color = T6Colors.TextMuted,
                fontSize = 12.sp
            )
        }
    }
}
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/ui/screens/TerminalScreen.kt',
    category: 'UI Compose',
    description: 'Terminal gsc-tool integrada para descompilar, compilar, desensamblar e inspeccionar sin Termux.',
    content: `package com.t6gsc.studio.ui.screens

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.Code
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.FileOpen
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.t6gsc.studio.ui.theme.T6Colors
import com.t6gsc.studio.ui.viewmodel.StudioUiState
import com.t6gsc.studio.ui.viewmodel.StudioViewModel
import com.t6gsc.studio.ui.viewmodel.TerminalLogKind

@Composable
fun TerminalScreen(
    state: StudioUiState,
    viewModel: StudioViewModel,
    onOpenEditor: () -> Unit
) {
    val context = LocalContext.current
    val listState = rememberLazyListState()
    var selectedTarget by remember(state.project.files) {
        mutableStateOf(state.activeFile?.name ?: state.project.files.firstOrNull()?.name ?: "mi_menu.gsc")
    }

    val uploadLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            viewModel.importFileToTerminal(context, uri)
        }
    }

    val folderPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocumentTree()
    ) { uri ->
        if (uri != null) {
            viewModel.setExportFolder(context, uri)
        }
    }

    LaunchedEffect(state.terminalLogs.size) {
        if (state.terminalLogs.isNotEmpty()) {
            listState.animateScrollToItem(state.terminalLogs.lastIndex)
        }
    }

    val subfolder = state.project.gameMode.plutoniumSubfolder

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(T6Colors.Background)
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Terminal gsc-tool (Sin Termux)",
                    color = T6Colors.TextPrimary,
                    fontSize = 17.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = if (state.nativeCompilerAvailable) {
                        "Motor activo: \${state.nativeEngineVersion}"
                    } else {
                        "Modo inspección (compila APK con NDK para descompilar en Android)"
                    },
                    color = if (state.nativeCompilerAvailable) T6Colors.SuccessGreen else T6Colors.WarningAmber,
                    fontSize = 11.sp
                )
            }

            IconButtonCompact(
                onClick = { viewModel.clearTerminalLogs() }
            )
        }

        LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            items(state.project.files, key = { it.id }) { file ->
                FilterChip(
                    selected = selectedTarget == file.name,
                    onClick = {
                        selectedTarget = file.name
                        viewModel.setTerminalCommand("gsc-tool -m decomp -g t6 -s pc \${file.name}")
                    },
                    label = {
                        Text(
                            text = file.relativePath ?: file.name,
                            fontFamily = FontFamily.Monospace,
                            fontSize = 11.sp
                        )
                    }
                )
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            OutlinedButton(onClick = { uploadLauncher.launch(arrayOf("*/*")) }) {
                Icon(Icons.Default.FileOpen, contentDescription = null, tint = T6Colors.AccentCyan, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text("Subir .gsc / .txt", fontSize = 11.sp)
            }
            Button(
                onClick = {
                    val cmd = "gsc-tool -m decomp -g t6 -s pc $selectedTarget"
                    viewModel.setTerminalCommand(cmd)
                    viewModel.executeTerminalCommand(cmd)
                },
                colors = ButtonDefaults.buttonColors(containerColor = T6Colors.PrimaryOrange, contentColor = Color.Black)
            ) {
                Text("Descompilar", fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
            }
            Button(
                onClick = {
                    val path = if ('/' in selectedTarget) selectedTarget else "$subfolder/$selectedTarget"
                    val cmd = "gsc-tool -m comp -g t6 -s pc $path"
                    viewModel.setTerminalCommand(cmd)
                    viewModel.executeTerminalCommand(cmd)
                },
                colors = ButtonDefaults.buttonColors(containerColor = T6Colors.AccentCyan, contentColor = Color.Black)
            ) {
                Text("Compilar", fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
            }
            OutlinedButton(
                onClick = {
                    val cmd = "gsc-tool -m disasm -g t6 -s pc $selectedTarget"
                    viewModel.setTerminalCommand(cmd)
                    viewModel.executeTerminalCommand(cmd)
                }
            ) {
                Text("Desensamblar", fontSize = 11.sp)
            }
            OutlinedButton(
                onClick = {
                    val cmd = "inspect $selectedTarget"
                    viewModel.setTerminalCommand(cmd)
                    viewModel.executeTerminalCommand(cmd)
                }
            ) {
                Icon(Icons.Default.Build, contentDescription = null, modifier = Modifier.size(15.dp))
                Spacer(modifier = Modifier.width(4.dp))
                Text("Inspeccionar", fontSize = 11.sp)
            }
        }

        Surface(
            shape = RoundedCornerShape(10.dp),
            color = T6Colors.EditorBg,
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .border(1.dp, T6Colors.Border, RoundedCornerShape(10.dp))
        ) {
            if (state.terminalLogs.isEmpty()) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    verticalArrangement = Arrangement.Center
                ) {
                    Text(
                        text = "Terminal limpia. Escribe 'help' o sube un archivo .gsc.",
                        color = T6Colors.TextMuted,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 12.sp
                    )
                }
            } else {
                LazyColumn(
                    state = listState,
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(10.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(state.terminalLogs, key = { it.id }) { entry ->
                        val tint = when (entry.kind) {
                            TerminalLogKind.COMMAND -> T6Colors.AccentCyan
                            TerminalLogKind.SUCCESS -> T6Colors.SuccessGreen
                            TerminalLogKind.ERROR -> T6Colors.ErrorRed
                            TerminalLogKind.INFO -> T6Colors.WarningAmber
                            TerminalLogKind.OUTPUT -> T6Colors.TextPrimary
                        }
                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text(
                                text = entry.text,
                                color = tint,
                                fontFamily = FontFamily.Monospace,
                                fontSize = 11.sp,
                                fontWeight = if (entry.kind == TerminalLogKind.COMMAND) FontWeight.Bold else FontWeight.Normal
                            )
                            val outBytes = entry.outputBytes
                            val outName = entry.outputName
                            if (outBytes != null && outName != null) {
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    val fileId = entry.targetFileId
                                    if (fileId != null) {
                                        Button(
                                            onClick = {
                                                viewModel.selectFile(fileId)
                                                onOpenEditor()
                                            },
                                            colors = ButtonDefaults.buttonColors(
                                                containerColor = T6Colors.PrimaryOrange,
                                                contentColor = Color.Black
                                            )
                                        ) {
                                            Icon(Icons.Default.Code, contentDescription = null, modifier = Modifier.size(15.dp))
                                            Spacer(modifier = Modifier.width(4.dp))
                                            Text("Abrir en Editor", fontSize = 11.sp)
                                        }
                                    }
                                    OutlinedButton(
                                        onClick = {
                                            if (state.exportFolderUri == null) {
                                                folderPickerLauncher.launch(null)
                                            } else {
                                                viewModel.saveTerminalOutputBytes(context, outName, outBytes)
                                            }
                                        }
                                    ) {
                                        Icon(Icons.Default.Download, contentDescription = null, modifier = Modifier.size(15.dp))
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text(
                                            text = if (state.exportFolderUri == null) "Elegir carpeta y guardar" else "Guardar $outName",
                                            fontSize = 11.sp
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            OutlinedTextField(
                value = state.terminalCommand,
                onValueChange = { viewModel.setTerminalCommand(it) },
                placeholder = { Text("gsc-tool -m decomp -g t6 -s pc archivo.gsc", fontSize = 11.sp) },
                singleLine = true,
                modifier = Modifier.weight(1f)
            )
            Button(
                onClick = { viewModel.executeTerminalCommand(state.terminalCommand) },
                colors = ButtonDefaults.buttonColors(containerColor = T6Colors.SuccessGreen, contentColor = Color.Black)
            ) {
                Icon(Icons.Default.PlayArrow, contentDescription = "Ejecutar", modifier = Modifier.size(18.dp))
            }
        }
    }
}

@Composable
private fun IconButtonCompact(onClick: () -> Unit) {
    TextButton(onClick = onClick) {
        Icon(
            imageVector = Icons.Default.Delete,
            contentDescription = "Limpiar terminal",
            tint = T6Colors.TextMuted,
            modifier = Modifier.size(16.dp)
        )
        Spacer(modifier = Modifier.width(4.dp))
        Text("Limpiar", color = T6Colors.TextMuted, fontSize = 11.sp)
    }
}
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/MainActivity.kt',
    category: 'UI Compose',
    description: 'Actividad principal Compose con navegación de 4 pestañas.',
    content: `package com.t6gsc.studio

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.BugReport
import androidx.compose.material.icons.filled.Code
import androidx.compose.material.icons.filled.DashboardCustomize
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.t6gsc.studio.ui.screens.BundlerExportScreen
import com.t6gsc.studio.ui.screens.CreditsScreen
import com.t6gsc.studio.ui.screens.CustomCamosScreen
import com.t6gsc.studio.ui.screens.EditorScreen
import com.t6gsc.studio.ui.screens.TemplatesScreen
import com.t6gsc.studio.ui.screens.TerminalScreen
import com.t6gsc.studio.ui.screens.ValidatorScreen
import com.t6gsc.studio.ui.theme.T6Colors
import com.t6gsc.studio.ui.theme.T6GscStudioTheme
import com.t6gsc.studio.ui.viewmodel.StudioTab
import com.t6gsc.studio.ui.viewmodel.StudioViewModel

private enum class TopOverlay {
    NONE, TERMINAL, CREDITS
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            T6GscStudioTheme {
                T6GscStudioApp()
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun T6GscStudioApp(studioViewModel: StudioViewModel = viewModel()) {
    val state by studioViewModel.uiState.collectAsState()
    val snackbarHostState = remember { SnackbarHostState() }
    var activeOverlay by remember { mutableStateOf(TopOverlay.NONE) }

    LaunchedEffect(state.statusMessage) {
        val msg = state.statusMessage
        if (!msg.isNullOrBlank()) {
            snackbarHostState.showSnackbar(msg)
            studioViewModel.clearStatusMessage()
        }
    }

    Scaffold(
        containerColor = T6Colors.Background,
        snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
        topBar = {
            TopAppBar(
                navigationIcon = {
                    if (activeOverlay != TopOverlay.NONE) {
                        IconButton(onClick = { activeOverlay = TopOverlay.NONE }) {
                            Icon(
                                imageVector = Icons.Default.ArrowBack,
                                contentDescription = "Volver",
                                tint = T6Colors.TextPrimary
                            )
                        }
                    }
                },
                title = {
                    Text(
                        text = when (activeOverlay) {
                            TopOverlay.TERMINAL -> "Terminal gsc-tool"
                            TopOverlay.CREDITS -> "Créditos · Libre Uso"
                            TopOverlay.NONE -> "T6 GSC Studio"
                        },
                        color = T6Colors.TextPrimary,
                        fontWeight = FontWeight.Bold,
                        fontSize = 18.sp
                    )
                },
                actions = {
                    TextButton(
                        onClick = {
                            activeOverlay = if (activeOverlay == TopOverlay.TERMINAL) TopOverlay.NONE else TopOverlay.TERMINAL
                        }
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = Icons.Default.Code,
                                contentDescription = "Terminal",
                                tint = if (activeOverlay == TopOverlay.TERMINAL) T6Colors.PrimaryOrange else T6Colors.AccentCyan,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(3.dp))
                            Text(
                                text = "Terminal",
                                color = if (activeOverlay == TopOverlay.TERMINAL) T6Colors.PrimaryOrange else T6Colors.AccentCyan,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                    TextButton(
                        onClick = {
                            activeOverlay = if (activeOverlay == TopOverlay.CREDITS) TopOverlay.NONE else TopOverlay.CREDITS
                        }
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = Icons.Default.Info,
                                contentDescription = "Créditos",
                                tint = if (activeOverlay == TopOverlay.CREDITS) T6Colors.PrimaryOrange else T6Colors.TextMuted,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(3.dp))
                            Text(
                                text = "Créditos",
                                color = if (activeOverlay == TopOverlay.CREDITS) T6Colors.PrimaryOrange else T6Colors.TextMuted,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = T6Colors.Surface
                )
            )
        },
        bottomBar = {
            NavigationBar(containerColor = T6Colors.Surface) {
                StudioTab.entries.forEach { tab ->
                    val icon = when (tab) {
                        StudioTab.EDITOR -> Icons.Default.Code
                        StudioTab.VALIDATOR -> Icons.Default.BugReport
                        StudioTab.BUNDLER -> Icons.Default.Inventory2
                        StudioTab.CAMOS -> Icons.Default.Palette
                        StudioTab.TEMPLATES -> Icons.Default.DashboardCustomize
                    }
                    NavigationBarItem(
                        selected = activeOverlay == TopOverlay.NONE && state.selectedTab == tab,
                        onClick = {
                            activeOverlay = TopOverlay.NONE
                            studioViewModel.selectTab(tab)
                        },
                        icon = { Icon(icon, contentDescription = tab.title) },
                        label = { Text(tab.title, fontSize = 11.sp) }
                    )
                }
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            when (activeOverlay) {
                TopOverlay.TERMINAL -> TerminalScreen(
                    state = state,
                    viewModel = studioViewModel,
                    onOpenEditor = {
                        activeOverlay = TopOverlay.NONE
                        studioViewModel.selectTab(StudioTab.EDITOR)
                    }
                )
                TopOverlay.CREDITS -> CreditsScreen()
                TopOverlay.NONE -> {
                    when (state.selectedTab) {
                        StudioTab.EDITOR -> EditorScreen(
                            state = state,
                            viewModel = studioViewModel,
                            onOpenValidator = { studioViewModel.selectTab(StudioTab.VALIDATOR) }
                        )
                        StudioTab.VALIDATOR -> ValidatorScreen(
                            state = state,
                            viewModel = studioViewModel
                        )
                        StudioTab.BUNDLER -> BundlerExportScreen(
                            state = state,
                            viewModel = studioViewModel,
                            onOpenTerminal = { activeOverlay = TopOverlay.TERMINAL }
                        )
                        StudioTab.CAMOS -> CustomCamosScreen(
                            state = state,
                            viewModel = studioViewModel
                        )
                        StudioTab.TEMPLATES -> TemplatesScreen(
                            viewModel = studioViewModel
                        )
                    }
                }
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/test/kotlin/com/t6gsc/studio/GscEngineTest.kt',
    category: 'Tests',
    description: 'Pruebas unitarias ejecutadas en GitHub Actions antes de generar el APK.',
    content: `package com.t6gsc.studio

import com.t6gsc.studio.data.model.GscFile
import com.t6gsc.studio.data.model.T6GameMode
import com.t6gsc.studio.engine.camo.CamoAdjustments
import com.t6gsc.studio.engine.camo.IwiPixelFormat
import com.t6gsc.studio.engine.camo.T6IwiEncoder
import com.t6gsc.studio.engine.gsc.binary.T6BinaryKind
import com.t6gsc.studio.engine.gsc.binary.T6GscObjInspector
import com.t6gsc.studio.engine.gsc.bundler.GscAsmGenerator
import com.t6gsc.studio.engine.gsc.bundler.GscBundler
import com.t6gsc.studio.engine.gsc.lexer.GscLexer
import com.t6gsc.studio.engine.gsc.lexer.GscTokenType
import com.t6gsc.studio.engine.gsc.nativecompiler.T6NativeCompiler
import com.t6gsc.studio.engine.gsc.templates.T6MenuTemplates
import com.t6gsc.studio.engine.gsc.validator.GscValidator
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.nio.ByteBuffer
import java.nio.ByteOrder

class GscEngineTest {

    private val lexer = GscLexer()
    private val validator = GscValidator()
    private val bundler = GscBundler()
    private val asmGenerator = GscAsmGenerator()

    @Test
    fun \`lexer reconoce directivas, istring, operadores bitwise y comentarios dev\`() {
        val code = """
            #include maps\\mp\\_utility;
            /# bloque dev #/
            init()
            {
                flags = 1 << 2;
                flags <<= 1;
                self iPrintLn(&"MP_MATCH_STARTING");
                self iPrintLn("sin cerrar);
            }
        """.trimIndent()

        val result = lexer.tokenize(code)
        assertTrue(result.tokens.any { it.type == GscTokenType.DIRECTIVE && it.lexeme == "#include" })
        assertTrue(result.tokens.any { it.type == GscTokenType.ISTRING && it.lexeme == "&\\"MP_MATCH_STARTING\\"" })
        assertTrue(result.tokens.any { it.type == GscTokenType.OPERATOR && it.lexeme == "<<" })
        assertTrue(result.tokens.any { it.type == GscTokenType.OPERATOR && it.lexeme == "<<=" })
        assertTrue(result.tokens.any { it.type == GscTokenType.COMMENT_DEV })
        assertEquals(1, result.errors.size)
        assertEquals(8, result.errors.first().line)
    }

    @Test
    fun \`validador detecta llave sin cerrar y punto y coma faltante con linea\`() {
        val code = """
            init()
            {
                self iPrintLn("Hola")
                wait 0.05;
        """.trimIndent()

        val report = validator.validate("test.gsc", code)
        val codes = report.issues.map { it.code }
        assertTrue("Debe detectar ';' faltante", "MISSING_SEMICOLON" in codes)
        assertTrue("Debe detectar '{' sin cerrar", "UNCLOSED_DELIMITER" in codes)
    }

    @Test
    fun \`validador acepta switch case y default sin falsos errores de punto y coma\`() {
        val code = """
            init()
            {
                x = 1;
                switch(x)
                {
                    case 0:
                        self iPrintLn(&"MENU_ZERO");
                        break;
                    default:
                        self iPrintLn("otro");
                        break;
                }
            }
        """.trimIndent()

        val report = validator.validate("switch_ok.gsc", code)
        assertEquals("No debe reportar errores en switch/case: \${report.issues}", 0, report.errorCount)
    }

    @Test
    fun \`validador detecta funcion no definida e include faltante\`() {
        val code = """
            init()
            {
                txt = self createFontString("objective", 1.5);
                funcionInventada();
            }
        """.trimIndent()

        val report = validator.validate("menu.gsc", code)
        val codes = report.issues.map { it.code }
        assertTrue("Debe pedir _hud_util", "MISSING_INCLUDE" in codes)
        assertTrue("Debe detectar funcion no definida", "UNDEFINED_FUNCTION" in codes)
    }

    @Test
    fun \`empaquetador deduplica includes y minifica sin romper strings\`() {
        val f1 = GscFile(
            name = "a.gsc",
            isEntryPoint = true,
            content = """
                #include maps\\mp\\_utility;
                // comentario a eliminar
                init() { self iPrintLn("// esto NO es comentario"); }
            """.trimIndent()
        )
        val f2 = GscFile(
            name = "b.gsc",
            content = """
                #include maps\\mp\\_utility;
                helper() { wait 0.05; }
            """.trimIndent()
        )

        val bundled = bundler.bundle(listOf(f1, f2), minify = true)
        assertEquals(1, bundled.uniqueIncludesCount)
        assertTrue(bundled.outputCode.contains("\\"// esto NO es comentario\\""))
        assertTrue(!bundled.outputCode.contains("comentario a eliminar"))
    }

    @Test
    fun \`todas las plantillas T6 pasan la validacion con cero errores\`() {
        for (tpl in T6MenuTemplates.allTemplates) {
            val reports = validator.validateProject(
                tpl.project.files.map { Triple(it.name, it.content, it.isEntryPoint) }
            )
            val totalErrors = reports.values.sumOf { it.errorCount }
            assertEquals("La plantilla \${tpl.id} tuvo errores: \${reports.values.flatMap { it.issues }}", 0, totalErrors)
        }
    }

    @Test
    fun \`validador bloquea sobrescritura de _hud_util y alerta condiciones OR largas\`() {
        val code = """
            init()
            {
                if(a == 1 || b == 2 || c == 3 || d == 4)
                {
                    self iPrintLn("test");
                }
            }
        """.trimIndent()

        val report = validator.validate("_hud_util.gsc", code)
        val codes = report.issues.map { it.code }
        assertTrue("Debe bloquear conflicto de script base", "STOCK_SCRIPT_CONFLICT" in codes)
        assertTrue("Debe advertir operadores OR encadenados", "T6_CHAINED_OR_RISK" in codes)
    }

    @Test
    fun \`ejemplo opcode 83 detecta conflicto base, animtree, include y punto y coma\`() {
        val demo = T6MenuTemplates.opcode83BrokenExample()
        val file = demo.project.files.first()
        val report = validator.validate(file.name, file.content, isEntryFile = file.isEntryPoint)
        val codes = report.issues.map { it.code }
        assertTrue("STOCK_SCRIPT_CONFLICT" in codes)
        assertTrue("T6_REQUIEM_ANIMTREE_RISK" in codes)
        assertTrue("MISSING_INCLUDE" in codes)
        assertTrue("MISSING_SEMICOLON" in codes)
        assertTrue("T6_CHAINED_OR_RISK" in codes)
    }

    @Test
    fun \`inspector GSC_OBJ T6 lee cabecera v6 y nombre de script\`() {
        val bytes = ByteArray(128)
        val magic = byteArrayOf(0x80.toByte(), 0x47, 0x53, 0x43, 0x0D, 0x0A, 0x00, 0x06)
        magic.copyInto(bytes, 0)
        val buf = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
        buf.putInt(0x08, 0x12345678)
        buf.putInt(0x14, 96)
        buf.putInt(0x2C, 32)
        buf.putShort(0x30, 64)
        buf.putShort(0x34, 4)
        buf.putShort(0x36, 7)
        bytes[0x3C] = 2
        val nameBytes = "scripts/mp/mi_menu.gsc".toByteArray(Charsets.US_ASCII)
        nameBytes.copyInto(bytes, 64)

        val info = T6GscObjInspector.inspect(bytes, "mi_menu.gsc")
        assertTrue(info.isCompiledBinary)
        assertEquals(T6BinaryKind.GSC_OBJ_V6, info.kind)
        assertEquals("0x12345678", info.sourceCrcHex)
        assertEquals("scripts/mp/mi_menu.gsc", info.scriptName)
        assertEquals(4, info.exportsCount)
        assertEquals(7, info.importsCount)
        assertEquals(2, info.includeCount)
    }

    @Test
    fun \`generador gscasm emite subrutinas y opcodes estilo gsc-tool\`() {
        val file = GscFile(
            name = "main.gsc",
            isEntryPoint = true,
            content = """
                #include maps\\mp\\_utility;
                init()
                {
                    level thread onConnect();
                }
                onConnect()
                {
                    self iPrintLn(&"MP_READY");
                    wait 0.05;
                }
            """.trimIndent()
        )
        val asm = asmGenerator.generate(listOf(file), "mi_menu.gsc")
        assertEquals(2, asm.functionCount)
        assertEquals(1, asm.includeCount)
        assertTrue(asm.asmCode.contains("%include maps\\\\mp\\\\_utility;"))
        assertTrue(asm.asmCode.contains("sub_init()"))
        assertTrue(asm.asmCode.contains("OP_ScriptThreadCall onConnect"))
        assertTrue(asm.asmCode.contains("OP_GetIString &\\"MP_READY\\""))
        assertTrue(asm.asmCode.contains("OP_CallBuiltinMethod iPrintLn"))
        assertTrue(asm.asmCode.contains("OP_Wait"))
    }

    @Test
    fun \`compilador nativo responde de forma segura en JVM sin libreria nativa\`() {
        assertFalse(T6NativeCompiler.isAvailable())
        assertEquals(
            "scripts/mp/mi_menu.gsc",
            T6NativeCompiler.buildT6ScriptPath(T6GameMode.MULTIPLAYER, "mi_menu")
        )
        assertEquals(
            "scripts/zm/mi_zm.gsc",
            T6NativeCompiler.buildT6ScriptPath(T6GameMode.ZOMBIES, "mi_zm.gsc")
        )
        val res = T6NativeCompiler.compileToT6Bytecode(
            scriptPath = "mi_menu.gsc",
            sourceCode = "init() { }",
            gameMode = T6GameMode.MULTIPLAYER
        )
        assertTrue(res.isFailure)
    }

    @Test
    fun \`codificador IWI v27 genera cabecera BO2 0x1B valida con DXT5 y mipmaps\`() {
        val raw = T6IwiEncoder.generateProceduralArgb("afterlife_arc", 64)
        val adj = CamoAdjustments(resolution = 64, format = IwiPixelFormat.DXT5, blackToAlphaGlow = true)
        val processed = T6IwiEncoder.processCamoArgb(raw, 64, 64, adj)
        val iwi = T6IwiEncoder.buildT6IwiBinary(processed, 64, 64, IwiPixelFormat.DXT5, "camo_afterlife_col")

        val info = T6IwiEncoder.inspectIwiHeader(iwi.bytes)
        assertTrue("Cabecera IWi v27 debe ser valida", info.valid)
        assertEquals("IWi", info.magic)
        assertEquals(0x1B, info.version)
        assertEquals(0x0D, info.formatCode)
        assertEquals(64, info.width)
        assertEquals(64, info.height)
        assertEquals(7, iwi.mipMapCount)
        assertEquals(iwi.bytes.size, info.totalExpectedBytes)
        assertEquals("camo_afterlife_col.iwi", iwi.fileName)
    }

    @Test
    fun \`pack multi-archivo Cyborg genera capas exactas BO2 con rotacion 90 grados\`() {
        val cyborg = com.t6gsc.studio.engine.camo.T6CamoCatalog.slots.first { it.id == "cyborg" }
        val raw = T6IwiEncoder.generateProceduralArgb("cyber_circuit", 64)
        val adj = CamoAdjustments(
            resolution = 64,
            rotationDeg = 90,
            tileRepeat = 2,
            animationStyle = com.t6gsc.studio.engine.camo.AnimationStyle.MOVING_ARTWORK
        )
        val processed = T6IwiEncoder.processCamoArgb(raw, 64, 64, adj)
        val pack = T6IwiEncoder.buildCamoPackFiles(cyborg, processed, 64, adj)

        assertEquals(cyborg.packFiles.size, pack.size)
        assertTrue(pack.any { it.fileName == "~-gcamo_cybertron_col.iwi" })
        assertTrue(pack.any { it.fileName == "camo_cybertron_heat.iwi" })
        assertTrue(pack.all { T6IwiEncoder.inspectIwiHeader(it.bytes).valid })
    }
}
`,
  },
];

export const ALL_ANDROID_PROJECT_FILES: AndroidProjectFile[] = [
  ...ANDROID_FILES_CORE,
  ...ANDROID_FILES_ENGINE,
  ...ANDROID_FILES_APP,
  ...ANDROID_FILES_CAMO,
];
