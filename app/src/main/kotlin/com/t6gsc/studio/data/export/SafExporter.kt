package com.t6gsc.studio.data.export

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.documentfile.provider.DocumentFile
import com.t6gsc.studio.data.model.T6GameMode
import com.t6gsc.studio.engine.gsc.binary.T6GscObjInspector
import com.t6gsc.studio.engine.gsc.nativecompiler.T6NativeCompiler
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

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
            val fileName = if (
                rawName.endsWith(".gsc", ignoreCase = true) ||
                rawName.endsWith(".gsh", ignoreCase = true)
            ) {
                rawName
            } else {
                "$rawName.gsc"
            }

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
                            "El archivo es bytecode compilado (${inspection.kind}) y falló el descompilador nativo: ${err.localizedMessage ?: "error desconocido"}\n${inspection.summaryText}"
                        )
                    }
                    val headerComment = "// Descompilado con xensik/gsc-tool desde ${inspection.kind}" +
                        (inspection.scriptName?.let { " ($it)" } ?: "") + "\n"
                    return@runCatching fileName to (headerComment + decompiled)
                }
                error(inspection.summaryText)
            }

            fileName to bytes.toString(Charsets.UTF_8)
        }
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

            "${folder.name ?: "Carpeta"}/$fileName"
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

            "${folder.name ?: "Carpeta"}/$asmName"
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

            "${rootFolder.name ?: "Juego"}/scripts/$modeDirName/$fileName"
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
            val zipName = "${baseName}_T6_Mod.zip"
            val subfolder = gameMode.plutoniumSubfolder
            val scriptPath = "$subfolder/$fileName"
            val isCompiled = compiledBytecode != null && compiledBytecode.isNotEmpty()

            val modJson = """
                {
                  "name": "${projectName.ifBlank { baseName }.replace("\"", "'")}",
                  "author": "T6 GSC Studio",
                  "description": "Mod Menu T6 (${gameMode.label}${if (isCompiled) " - GSC_OBJ compilado nativo" else ""}) para partidas privadas.",
                  "version": "1.0"
                }
            """.trimIndent()

            val compileSh = """
                #!/usr/bin/env bash
                gsc-tool -m comp -g t6 -s pc "$scriptPath"
            """.trimIndent() + "\n"

            val readme = if (isCompiled) {
                """
                    MOD PACK T6 COMPILADO - $baseName
                    Binario GSC_OBJ nativo incluido en: $scriptPath (${compiledBytecode!!.size} bytes)
                    Codigo fuente de respaldo: source/$fileName

                    1) T6Requiem 2.4.1 (Android): copia '$scriptPath' directamente a t6r/data/$scriptPath (sin usar fast_restart).
                    2) Plutonium T6 (PC): copia '$subfolder' en storage/t6/ o mods/$baseName/.
                """.trimIndent() + "\n"
            } else {
                """
                    MOD PACK T6 - $baseName
                    Script fuente: $scriptPath
                    1) Plutonium T6 (PC): copia '$subfolder' en storage/t6/ o mods/$baseName/.
                    2) T6Requiem 2.4.1 (Android): compila a bytecode GSC_OBJ con xensik/gsc-tool (-m comp -g t6 -s pc "$scriptPath") y copialo a t6r/data/$scriptPath.
                """.trimIndent() + "\n"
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

            "${folder.name ?: "Carpeta"}/$zipName"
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

            "${folder.name ?: "Carpeta"}/$fileName"
        }
    }

    fun exportIwiToImagesStructure(
        context: Context,
        treeUri: Uri,
        rawFileName: String,
        iwiBytes: ByteArray
    ): Result<String> {
        return runCatching {
            val rootFolder = DocumentFile.fromTreeUri(context, treeUri)
                ?: error("No se pudo acceder a la carpeta seleccionada.")

            val imagesDir = rootFolder.findFile("images")?.takeIf { it.isDirectory }
                ?: rootFolder.createDirectory("images")
                ?: error("No se pudo crear la carpeta 'images'.")

            val fileName = normalizeIwiName(rawFileName)
            imagesDir.findFile(fileName)?.delete()

            val targetFile = imagesDir.createFile("application/octet-stream", fileName)
                ?: error("No se pudo crear '$fileName' dentro de images/.")

            context.contentResolver.openOutputStream(targetFile.uri, "w")?.use { stream ->
                stream.write(iwiBytes)
                stream.flush()
            } ?: error("No se pudo abrir el flujo de escritura.")

            "${rootFolder.name ?: "Juego"}/images/$fileName"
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
        return runCatching {
            val folder = DocumentFile.fromTreeUri(context, treeUri)
                ?: error("No se pudo acceder a la carpeta seleccionada.")

            val fileName = normalizeIwiName(rawFileName)
            val baseName = fileName.removeSuffix(".iwi").removeSuffix(".IWI")
            val zipName = "${baseName}_T6_Camo.zip"
            val iwiPath = "images/$fileName"

            val readme = """
                CUSTOM CAMO T6 EXPORTADO POR T6 GSC STUDIO
                ===========================================
                Archivo: $iwiPath
                Formato: IWI v27 (0x1B) - $formatLabel - ${resolution}x$resolution
                Tipo: $modeLabel

                1) T6REQUIEM 2.4.1 (ANDROID):
                   Copia la carpeta 'images' dentro de 't6r/data/' de modo que quede:
                   t6r/data/images/$fileName

                2) PLUTONIUM T6 (PC):
                   Copia la carpeta 'images' dentro de:
                   %localappdata%\Plutonium\storage\t6\
                   Resultado: %localappdata%\Plutonium\storage\t6\images\$fileName

                NOTA: Los camos .iwi reemplazan el asset del mismo nombre y no causan error opcode 83.
            """.trimIndent() + "\n"

            folder.findFile(zipName)?.delete()
            val targetZip = folder.createFile("application/zip", zipName)
                ?: error("No se pudo crear '$zipName' en la carpeta elegida.")

            context.contentResolver.openOutputStream(targetZip.uri, "w")?.use { out ->
                ZipOutputStream(out).use { zos ->
                    writeZipBinaryEntry(zos, iwiPath, iwiBytes)
                    writeZipEntry(zos, "LEEME_CAMOS.txt", readme)
                }
            } ?: error("No se pudo escribir el archivo ZIP de camo.")

            "${folder.name ?: "Carpeta"}/$zipName"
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
