package com.t6gsc.studio.engine.gsc.bundler

import com.t6gsc.studio.data.model.GscFile
import com.t6gsc.studio.engine.gsc.lexer.GscLexer
import com.t6gsc.studio.engine.gsc.lexer.GscTokenType

data class GscBundleResult(
    val outputCode: String,
    val bundledFileNames: List<String>,
    val uniqueIncludesCount: Int,
    val originalCharCount: Int,
    val finalCharCount: Int
)

class GscBundler(private val lexer: GscLexer = GscLexer()) {

    fun bundle(files: List<GscFile>, minify: Boolean): GscBundleResult {
        val selected = files.filter { it.includeInBundle }
            .sortedByDescending { it.isEntryPoint }

        if (selected.isEmpty()) {
            return GscBundleResult("", emptyList(), 0, 0, 0)
        }

        val orderedIncludes = linkedMapOf<String, String>()
        val bodies = mutableListOf<Pair<String, String>>()
        var originalChars = 0

        for (file in selected) {
            originalChars += file.content.length
            val bodyBuilder = StringBuilder()

            for (rawLine in file.content.lines()) {
                val trimmed = rawLine.trim()
                if (trimmed.startsWith("#include", ignoreCase = true) ||
                    trimmed.startsWith("#using_animtree", ignoreCase = true)
                ) {
                    val normalized = trimmed
                        .replace(Regex("\\s+"), " ")
                        .replace("/", "\\")
                        .lowercase()
                    orderedIncludes.putIfAbsent(normalized, trimmed.replace("/", "\\"))
                } else {
                    bodyBuilder.append(rawLine).append('\n')
                }
            }

            bodies.add(file.name to bodyBuilder.toString().trim())
        }

        val finalBuilder = StringBuilder()

        if (!minify) {
            finalBuilder.append("// ============================================================\n")
            finalBuilder.append("// T6 GSC Studio - Paquete compilado (${selected.size} archivos)\n")
            finalBuilder.append("// ============================================================\n\n")
        }

        for (inc in orderedIncludes.values) {
            finalBuilder.append(inc).append('\n')
        }
        if (orderedIncludes.isNotEmpty()) {
            finalBuilder.append('\n')
        }

        for ((name, body) in bodies) {
            if (body.isBlank()) continue
            if (minify) {
                finalBuilder.append(minifyCode(body)).append('\n')
            } else {
                finalBuilder.append("// --- Archivo: $name ---\n")
                finalBuilder.append(body).append("\n\n")
            }
        }

        val output = finalBuilder.toString().trim() + "\n"
        return GscBundleResult(
            outputCode = output,
            bundledFileNames = selected.map { it.name },
            uniqueIncludesCount = orderedIncludes.size,
            originalCharCount = originalChars,
            finalCharCount = output.length
        )
    }

    fun minifyCode(code: String): String {
        val tokens = lexer.tokenize(code).tokens.filter {
            it.type != GscTokenType.COMMENT_LINE &&
                it.type != GscTokenType.COMMENT_BLOCK &&
                it.type != GscTokenType.COMMENT_DEV &&
                it.type != GscTokenType.NEWLINE &&
                it.type != GscTokenType.EOF
        }

        if (tokens.isEmpty()) return ""

        val sb = StringBuilder()
        var prevType: GscTokenType? = null
        var prevLexeme = ""

        for (token in tokens) {
            if (token.type == GscTokenType.DIRECTIVE) {
                if (sb.isNotEmpty() && sb.last() != '\n') sb.append('\n')
                sb.append(token.lexeme).append(' ')
                prevType = token.type
                prevLexeme = token.lexeme
                continue
            }

            if (prevType != null && needsSpaceBetween(prevType, prevLexeme, token.type, token.lexeme)) {
                sb.append(' ')
            }

            sb.append(token.lexeme)
            prevType = token.type
            prevLexeme = token.lexeme
        }

        return sb.toString()
    }

    private fun needsSpaceBetween(
        prevType: GscTokenType,
        prevLexeme: String,
        nextType: GscTokenType,
        nextLexeme: String
    ): Boolean {
        val prevIsWord = prevType == GscTokenType.IDENTIFIER ||
            prevType == GscTokenType.KEYWORD ||
            prevType == GscTokenType.NUMBER
        val nextIsWord = nextType == GscTokenType.IDENTIFIER ||
            nextType == GscTokenType.KEYWORD ||
            nextType == GscTokenType.NUMBER

        if (prevIsWord && nextIsWord) return true
        if (prevType == GscTokenType.KEYWORD && (nextType == GscTokenType.STRING || nextType == GscTokenType.ISTRING)) {
            return true
        }

        if (prevType == GscTokenType.OPERATOR && nextType == GscTokenType.OPERATOR) {
            if ((prevLexeme == "+" && nextLexeme == "+") ||
                (prevLexeme == "-" && nextLexeme == "-") ||
                (prevLexeme == "/" && nextLexeme == "*")
            ) {
                return true
            }
        }
        return false
    }
}
