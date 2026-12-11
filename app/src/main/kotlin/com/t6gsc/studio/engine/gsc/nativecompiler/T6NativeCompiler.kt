package com.t6gsc.studio.engine.gsc.nativecompiler

import com.t6gsc.studio.data.model.T6GameMode

internal object T6NativeCompilerBridge {
    val loaded: Boolean = try {
        System.loadLibrary("t6gsc_native")
        true
    } catch (_: Throwable) {
        false
    }

    external fun nativeIsCompilerAvailable(): Boolean
    external fun nativeGetEngineVersion(): String
    external fun nativeCompileT6(
        scriptPath: String,
        sourceCode: String,
        isClient: Boolean,
        headerPaths: Array<String>,
        headerContents: Array<ByteArray>
    ): ByteArray

    external fun nativeDecompileT6(
        bytecode: ByteArray,
        t6Fixup: Boolean,
        isClient: Boolean
    ): ByteArray

    external fun nativeDisassembleT6(
        bytecode: ByteArray,
        t6Fixup: Boolean,
        isClient: Boolean
    ): ByteArray
}

object T6NativeCompiler {

    fun isAvailable(): Boolean {
        if (!T6NativeCompilerBridge.loaded) return false
        return try {
            T6NativeCompilerBridge.nativeIsCompilerAvailable()
        } catch (_: Throwable) {
            false
        }
    }

    fun engineVersion(): String {
        if (!T6NativeCompilerBridge.loaded) {
            return "No disponible en JVM (requiere APK Android)"
        }
        return try {
            T6NativeCompilerBridge.nativeGetEngineVersion()
        } catch (_: Throwable) {
            "Error al consultar motor nativo"
        }
    }

    fun buildT6ScriptPath(gameMode: T6GameMode, rawFileName: String): String {
        val clean = rawFileName.trim().ifEmpty { "mi_menu.gsc" }.let {
            if (it.endsWith(".gsc", ignoreCase = true)) it else "$it.gsc"
        }.replace('\\', '/')
        return if ('/' in clean) {
            clean
        } else {
            "${gameMode.plutoniumSubfolder}/$clean"
        }
    }

    fun compileToT6Bytecode(
        scriptPath: String,
        sourceCode: String,
        gameMode: T6GameMode,
        isClient: Boolean = false,
        projectFiles: Map<String, ByteArray> = emptyMap()
    ): Result<ByteArray> {
        if (!T6NativeCompilerBridge.loaded || !isAvailable()) {
            return Result.failure(
                IllegalStateException(
                    "El compilador nativo xensik/gsc-tool no está disponible en esta compilación (${engineVersion()})."
                )
            )
        }

        val normalizedPath = buildT6ScriptPath(gameMode, scriptPath)
        val headerPaths = projectFiles.keys.toTypedArray()
        val headerContents = projectFiles.values.toTypedArray()

        return runCatching {
            val rawResult = T6NativeCompilerBridge.nativeCompileT6(
                scriptPath = normalizedPath,
                sourceCode = sourceCode,
                isClient = isClient,
                headerPaths = headerPaths,
                headerContents = headerContents
            )
            decodeStatusPayload(rawResult)
        }
    }

    fun decompileT6Bytecode(
        bytecode: ByteArray,
        t6Fixup: Boolean = true,
        isClient: Boolean = false
    ): Result<String> {
        if (!T6NativeCompilerBridge.loaded || !isAvailable()) {
            return Result.failure(
                IllegalStateException(
                    "El descompilador nativo xensik/gsc-tool no está disponible (${engineVersion()})."
                )
            )
        }

        return runCatching {
            val rawResult = T6NativeCompilerBridge.nativeDecompileT6(
                bytecode = bytecode,
                t6Fixup = t6Fixup,
                isClient = isClient
            )
            decodeStatusPayload(rawResult).toString(Charsets.UTF_8)
        }
    }

    fun disassembleT6Bytecode(
        bytecode: ByteArray,
        t6Fixup: Boolean = true,
        isClient: Boolean = false
    ): Result<String> {
        if (!T6NativeCompilerBridge.loaded || !isAvailable()) {
            return Result.failure(
                IllegalStateException(
                    "El desensamblador nativo xensik/gsc-tool no está disponible (${engineVersion()})."
                )
            )
        }

        return runCatching {
            val rawResult = T6NativeCompilerBridge.nativeDisassembleT6(
                bytecode = bytecode,
                t6Fixup = t6Fixup,
                isClient = isClient
            )
            decodeStatusPayload(rawResult).toString(Charsets.UTF_8)
        }
    }

    private fun decodeStatusPayload(raw: ByteArray): ByteArray {
        if (raw.isEmpty()) {
            error("Respuesta vacía del compilador nativo.")
        }
        val statusOk = raw[0].toInt() == 1
        val payload = raw.copyOfRange(1, raw.size)
        if (!statusOk) {
            val errMsg = payload.toString(Charsets.UTF_8).ifBlank { "Error desconocido en xensik/gsc-tool." }
            error(errMsg)
        }
        return payload
    }
}
