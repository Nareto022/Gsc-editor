package com.t6gsc.studio.data.export

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.documentfile.provider.DocumentFile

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

            val content = context.contentResolver.openInputStream(fileUri)?.use { input ->
                input.bufferedReader(Charsets.UTF_8).readText()
            } ?: error("No se pudo leer el archivo seleccionado.")

            fileName to content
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

            val fileName = if (rawFileName.endsWith(".gsc", ignoreCase = true)) {
                rawFileName.trim()
            } else {
                "${rawFileName.trim().ifEmpty { "main" }}.gsc"
            }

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
}
