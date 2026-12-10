package com.t6gsc.studio.data.export

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.documentfile.provider.DocumentFile
import com.t6gsc.studio.data.model.T6GameMode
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
            val fileName = if (rawName.endsWith(".gsc", ignoreCase = true)) rawName else "$rawName.gsc"

            val bytes = context.contentResolver.openInputStream(fileUri)?.use { input ->
                input.readBytes()
            } ?: error("No se pudo leer el archivo seleccionado.")

            val isT6Compiled = bytes.size >= 4 &&
                bytes[0] == 0x80.toByte() &&
                bytes[1] == 0x47.toByte() &&
                bytes[2] == 0x53.toByte() &&
                bytes[3] == 0x43.toByte()
            val isGscBin = bytes.size >= 4 &&
                bytes[0] == 0x47.toByte() &&
                bytes[1] == 0x53.toByte() &&
                bytes[2] == 0x43.toByte() &&
                bytes[3] == 0x00.toByte()
            val hasNullBytes = bytes.take(512).any { it == 0.toByte() }

            if (isT6Compiled || isGscBin || hasNullBytes) {
                error("'$fileName' es bytecode GSC ya compilado. Descompílalo antes con: gsc-tool -m decomp -g t6 -s pc $fileName")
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
        return runCatching {
            val folder = DocumentFile.fromTreeUri(context, treeUri)
                ?: error("No se pudo acceder a la carpeta seleccionada.")

            val fileName = normalizeGscName(rawFileName)

            folder.findFile(fileName)?.delete()

            val targetFile = folder.createFile("application/octet-stream", fileName)
                ?: error("No se pudo crear el archivo '$fileName' en la carpeta elegida.")

            context.contentResolver.openOutputStream(targetFile.uri, "wt")?.use { stream ->
                stream.write(content.toByteArray(Charsets.UTF_8))
                stream.flush()
            } ?: error("No se pudo abrir el flujo de escritura.")

            "${folder.name ?: "Carpeta"}/$fileName"
        }
    }

    fun exportGameModStructure(
        context: Context,
        treeUri: Uri,
        gameMode: T6GameMode,
        rawFileName: String,
        content: String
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

            context.contentResolver.openOutputStream(targetFile.uri, "wt")?.use { stream ->
                stream.write(content.toByteArray(Charsets.UTF_8))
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
        content: String
    ): Result<String> {
        return runCatching {
            val folder = DocumentFile.fromTreeUri(context, treeUri)
                ?: error("No se pudo acceder a la carpeta seleccionada.")

            val fileName = normalizeGscName(rawFileName)
            val baseName = fileName.removeSuffix(".gsc").removeSuffix(".GSC")
            val zipName = "${baseName}_T6_Mod.zip"
            val subfolder = gameMode.plutoniumSubfolder
            val scriptPath = "$subfolder/$fileName"

            val modJson = """
                {
                  "name": "${projectName.ifBlank { baseName }.replace("\"", "'")}",
                  "author": "T6 GSC Studio",
                  "description": "Mod Menu T6 (${gameMode.label}) para partidas privadas.",
                  "version": "1.0"
                }
            """.trimIndent()

            val compileSh = """
                #!/usr/bin/env bash
                gsc-tool -m comp -g t6 -s pc "$scriptPath"
            """.trimIndent() + "\n"

            val readme = """
                MOD PACK T6 - $baseName
                Script: $scriptPath
                1) Plutonium T6 (PC): copia '$subfolder' en storage/t6/ o mods/$baseName/.
                2) T6Requiem 2.4.1 (Android): compila primero en Termux con:
                   gsc-tool -m comp -g t6 -s pc "$scriptPath"
                   y copia el .gsc compilado a t6r/data/$subfolder/$fileName (sin usar fast_restart).
            """.trimIndent() + "\n"

            folder.findFile(zipName)?.delete()
            val targetZip = folder.createFile("application/zip", zipName)
                ?: error("No se pudo crear '$zipName' en la carpeta elegida.")

            context.contentResolver.openOutputStream(targetZip.uri, "w")?.use { out ->
                ZipOutputStream(out).use { zos ->
                    writeZipEntry(zos, scriptPath, content)
                    writeZipEntry(zos, "mod.json", modJson)
                    writeZipEntry(zos, "compilar_t6r.sh", compileSh)
                    writeZipEntry(zos, "LEEME_INSTALACION.txt", readme)
                }
            } ?: error("No se pudo escribir el archivo ZIP.")

            "${folder.name ?: "Carpeta"}/$zipName"
        }
    }

    private fun writeZipEntry(zos: ZipOutputStream, path: String, content: String) {
        zos.putNextEntry(ZipEntry(path))
        zos.write(content.toByteArray(Charsets.UTF_8))
        zos.closeEntry()
    }

    private fun normalizeGscName(rawFileName: String): String {
        val trimmed = rawFileName.trim().ifEmpty { "mi_menu" }
        return if (trimmed.endsWith(".gsc", ignoreCase = true)) trimmed else "$trimmed.gsc"
    }
}
