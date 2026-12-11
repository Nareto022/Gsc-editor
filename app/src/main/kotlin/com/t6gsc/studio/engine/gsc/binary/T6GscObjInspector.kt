package com.t6gsc.studio.engine.gsc.binary

import java.nio.ByteBuffer
import java.nio.ByteOrder

enum class T6BinaryKind {
    GSC_OBJ_V6,
    GSC_OBJ_V5,
    GSC_SCRIPTFILE,
    BINARY_UNKNOWN,
    RAW_TEXT
}

data class T6GscObjInfo(
    val kind: T6BinaryKind,
    val isCompiledBinary: Boolean,
    val magicHex: String,
    val version: Int?,
    val sourceCrc: Long?,
    val sourceCrcHex: String?,
    val scriptName: String?,
    val csegOffset: Long?,
    val csegSize: Long?,
    val exportsCount: Int?,
    val importsCount: Int?,
    val fixupCount: Int?,
    val includeCount: Int?,
    val animtreeCount: Int?,
    val flags: Int?,
    val compressedLen: Long?,
    val uncompressedLen: Long?,
    val bytecodeLen: Long?,
    val previewStrings: List<String>,
    val summaryText: String
)

object T6GscObjInspector {

    fun inspect(bytes: ByteArray, fileName: String = "script.gsc"): T6GscObjInfo {
        val magicHex = bytes.take(8).joinToString(" ") { "%02X".format(it.toInt() and 0xFF) }

        val isT6ObjMagic = bytes.size >= 8 &&
            bytes[0] == 0x80.toByte() &&
            bytes[1] == 0x47.toByte() &&
            bytes[2] == 0x53.toByte() &&
            bytes[3] == 0x43.toByte() &&
            bytes[4] == 0x0D.toByte() &&
            bytes[5] == 0x0A.toByte() &&
            bytes[6] == 0x00.toByte()

        if (isT6ObjMagic && bytes.size >= 64) {
            val buf = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
            val version = bytes[7].toInt() and 0xFF
            val kind = if (version == 5) T6BinaryKind.GSC_OBJ_V5 else T6BinaryKind.GSC_OBJ_V6
            val sourceCrc = buf.getInt(0x08).toLong() and 0xFFFFFFFFL
            val sourceCrcHex = "0x%08X".format(sourceCrc)
            val csegOffset = buf.getInt(0x14).toLong() and 0xFFFFFFFFL
            val csegSize = buf.getInt(0x2C).toLong() and 0xFFFFFFFFL
            val nameOffset = buf.getShort(0x30).toInt() and 0xFFFF
            val exportsCount = buf.getShort(0x34).toInt() and 0xFFFF
            val importsCount = buf.getShort(0x36).toInt() and 0xFFFF
            val fixupCount = buf.getShort(0x38).toInt() and 0xFFFF
            val includeCount = bytes[0x3C].toInt() and 0xFF
            val animtreeCount = bytes[0x3D].toInt() and 0xFF
            val flags = bytes[0x3E].toInt() and 0xFF
            val scriptName = readAsciiCString(bytes, nameOffset)
            val scanEnd = if (csegOffset in 65 until bytes.size.toLong()) {
                csegOffset.toInt()
            } else {
                minOf(bytes.size, 1024)
            }
            val previewStrings = extractReadableStrings(bytes, 64, scanEnd, 8)

            val parts = buildList {
                add("Bytecode T6 GSC_OBJ v$version ($fileName)")
                if (scriptName != null) add("ruta=$scriptName")
                add("CRC=$sourceCrcHex")
                add("cseg=$csegSize B")
                add("exports=$exportsCount")
                add("imports=$importsCount")
                add("includes=$includeCount")
                if (animtreeCount > 0) add("animtrees=$animtreeCount")
            }

            return T6GscObjInfo(
                kind = kind,
                isCompiledBinary = true,
                magicHex = magicHex,
                version = version,
                sourceCrc = sourceCrc,
                sourceCrcHex = sourceCrcHex,
                scriptName = scriptName,
                csegOffset = csegOffset,
                csegSize = csegSize,
                exportsCount = exportsCount,
                importsCount = importsCount,
                fixupCount = fixupCount,
                includeCount = includeCount,
                animtreeCount = animtreeCount,
                flags = flags,
                compressedLen = null,
                uncompressedLen = null,
                bytecodeLen = null,
                previewStrings = previewStrings,
                summaryText = "${parts.joinToString(" · ")}. Descompila con: gsc-tool -m decomp -g t6 -s pc $fileName"
            )
        }

        val isGscScriptFile = bytes.size >= 16 &&
            bytes[0] == 0x47.toByte() &&
            bytes[1] == 0x53.toByte() &&
            bytes[2] == 0x43.toByte() &&
            bytes[3] == 0x00.toByte()

        if (isGscScriptFile) {
            val buf = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
            val compressedLen = buf.getInt(0x04).toLong() and 0xFFFFFFFFL
            val uncompressedLen = buf.getInt(0x08).toLong() and 0xFFFFFFFFL
            val bytecodeLen = buf.getInt(0x0C).toLong() and 0xFFFFFFFFL

            return T6GscObjInfo(
                kind = T6BinaryKind.GSC_SCRIPTFILE,
                isCompiledBinary = true,
                magicHex = magicHex,
                version = null,
                sourceCrc = null,
                sourceCrcHex = null,
                scriptName = null,
                csegOffset = null,
                csegSize = null,
                exportsCount = null,
                importsCount = null,
                fixupCount = null,
                includeCount = null,
                animtreeCount = null,
                flags = null,
                compressedLen = compressedLen,
                uncompressedLen = uncompressedLen,
                bytecodeLen = bytecodeLen,
                previewStrings = emptyList(),
                summaryText = "Contenedor GSC\\0 ScriptFile ($fileName) · comp=$compressedLen B · raw=$uncompressedLen B · bytecode=$bytecodeLen B. Descompila con: gsc-tool -m decomp -g t6 -s pc $fileName"
            )
        }

        val hasNullBytes = bytes.take(512).any { it == 0.toByte() }
        if (hasNullBytes) {
            return T6GscObjInfo(
                kind = T6BinaryKind.BINARY_UNKNOWN,
                isCompiledBinary = true,
                magicHex = magicHex,
                version = null,
                sourceCrc = null,
                sourceCrcHex = null,
                scriptName = null,
                csegOffset = null,
                csegSize = null,
                exportsCount = null,
                importsCount = null,
                fixupCount = null,
                includeCount = null,
                animtreeCount = null,
                flags = null,
                compressedLen = null,
                uncompressedLen = null,
                bytecodeLen = null,
                previewStrings = emptyList(),
                summaryText = "'$fileName' es bytecode binario compilado (magic $magicHex). Descompílalo primero con: gsc-tool -m decomp -g t6 -s pc $fileName"
            )
        }

        return T6GscObjInfo(
            kind = T6BinaryKind.RAW_TEXT,
            isCompiledBinary = false,
            magicHex = magicHex,
            version = null,
            sourceCrc = null,
            sourceCrcHex = null,
            scriptName = null,
            csegOffset = null,
            csegSize = null,
            exportsCount = null,
            importsCount = null,
            fixupCount = null,
            includeCount = null,
            animtreeCount = null,
            flags = null,
            compressedLen = null,
            uncompressedLen = null,
            bytecodeLen = null,
            previewStrings = emptyList(),
            summaryText = "'$fileName' es código fuente GSC legible (${bytes.size} B)."
        )
    }

    private fun readAsciiCString(bytes: ByteArray, offset: Int, maxLen: Int = 192): String? {
        if (offset <= 0 || offset >= bytes.size) return null
        var end = offset
        val limit = minOf(bytes.size, offset + maxLen)
        while (end < limit && bytes[end] != 0.toByte()) {
            val b = bytes[end].toInt() and 0xFF
            if (b < 0x20 || b > 0x7E) return null
            end++
        }
        if (end == offset) return null
        return String(bytes, offset, end - offset, Charsets.US_ASCII)
    }

    private fun extractReadableStrings(
        bytes: ByteArray,
        startOffset: Int,
        endOffset: Int,
        limit: Int
    ): List<String> {
        val safeStart = startOffset.coerceAtLeast(0)
        val safeEnd = endOffset.coerceAtMost(bytes.size)
        val found = mutableListOf<String>()
        val seen = mutableSetOf<String>()
        val sb = StringBuilder()

        for (i in safeStart until safeEnd) {
            val b = bytes[i].toInt() and 0xFF
            if (b in 0x20..0x7E) {
                sb.append(b.toChar())
            } else {
                if (b == 0 && sb.length >= 3) {
                    val s = sb.toString()
                    if (s.any { it.isLetter() || it == '_' } && seen.add(s)) {
                        found.add(s)
                        if (found.size >= limit) break
                    }
                }
                sb.clear()
            }
        }
        return found
    }
}
