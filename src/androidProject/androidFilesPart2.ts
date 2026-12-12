import type { AndroidProjectFile } from './androidFilesPart1';

export const ANDROID_FILES_ENGINE: AndroidProjectFile[] = [
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/engine/gsc/lexer/GscToken.kt',
    category: 'Motor GSC',
    description: 'Definición de tokens, offsets y errores léxicos GSC.',
    content: `package com.t6gsc.studio.engine.gsc.lexer

enum class GscTokenType {
    DIRECTIVE,
    KEYWORD,
    IDENTIFIER,
    NUMBER,
    STRING,
    ISTRING,
    OPERATOR,
    LBRACE,
    RBRACE,
    LPAREN,
    RPAREN,
    LBRACKET,
    RBRACKET,
    SEMICOLON,
    COMMA,
    DOT,
    DOUBLE_COLON,
    BACKSLASH,
    COMMENT_LINE,
    COMMENT_BLOCK,
    COMMENT_DEV,
    NEWLINE,
    UNKNOWN,
    EOF
}

data class GscToken(
    val type: GscTokenType,
    val lexeme: String,
    val line: Int,
    val column: Int,
    val startOffset: Int,
    val endOffset: Int
)

data class GscLexError(
    val message: String,
    val line: Int,
    val column: Int
)

data class GscLexResult(
    val tokens: List<GscToken>,
    val errors: List<GscLexError>
)
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/engine/gsc/lexer/GscLexer.kt',
    category: 'Motor GSC',
    description: 'Analizador léxico GSC con soporte para comentarios /# #/, directivas y números hex.',
    content: `package com.t6gsc.studio.engine.gsc.lexer

class GscLexer {

    companion object {
        val KEYWORDS = setOf(
            "if", "else", "for", "foreach", "in", "while", "do",
            "switch", "case", "default", "break", "continue", "return",
            "thread", "wait", "waittill", "waittillmatch", "waittillframeend",
            "endon", "notify", "breakpoint", "self", "level", "game", "anim",
            "world", "classes", "structs", "const", "size",
            "true", "false", "undefined", "is", "dev"
        )
        val THREE_CHAR_OPS = setOf("<<=", ">>=")
        val TWO_CHAR_OPS = setOf(
            "==", "!=", "<=", ">=", "&&", "||", "++", "--", "+=", "-=", "*=", "/=", "%=",
            "<<", ">>", "&=", "|=", "^="
        )
    }

    fun tokenize(source: String): GscLexResult {
        val tokens = mutableListOf<GscToken>()
        val errors = mutableListOf<GscLexError>()

        var index = 0
        var line = 1
        var column = 1
        val length = source.length

        while (index < length) {
            val ch = source[index]

            if (ch == '\\r') {
                val startOffset = index
                val startCol = column
                index++
                if (index < length && source[index] == '\\n') {
                    index++
                }
                tokens.add(GscToken(GscTokenType.NEWLINE, "\\n", line, startCol, startOffset, index))
                line++
                column = 1
                continue
            }
            if (ch == '\\n') {
                tokens.add(GscToken(GscTokenType.NEWLINE, "\\n", line, column, index, index + 1))
                index++
                line++
                column = 1
                continue
            }

            if (ch == ' ' || ch == '\\t') {
                index++
                column++
                continue
            }

            if (ch == '/' && index + 1 < length && source[index + 1] == '/') {
                val start = index
                val startCol = column
                while (index < length && source[index] != '\\n' && source[index] != '\\r') {
                    index++
                    column++
                }
                tokens.add(
                    GscToken(GscTokenType.COMMENT_LINE, source.substring(start, index), line, startCol, start, index)
                )
                continue
            }

            if (ch == '/' && index + 1 < length && source[index + 1] == '*') {
                val start = index
                val startLine = line
                val startCol = column
                index += 2
                column += 2
                var closed = false
                while (index < length) {
                    if (source[index] == '*' && index + 1 < length && source[index + 1] == '/') {
                        index += 2
                        column += 2
                        closed = true
                        break
                    }
                    if (source[index] == '\\n') {
                        line++
                        column = 1
                    } else {
                        column++
                    }
                    index++
                }
                if (!closed) {
                    errors.add(GscLexError("Comentario de bloque /* sin cerrar", startLine, startCol))
                }
                tokens.add(
                    GscToken(GscTokenType.COMMENT_BLOCK, source.substring(start, index), startLine, startCol, start, index)
                )
                continue
            }

            if (ch == '/' && index + 1 < length && source[index + 1] == '#') {
                val start = index
                val startLine = line
                val startCol = column
                index += 2
                column += 2
                var closed = false
                while (index < length) {
                    if (source[index] == '#' && index + 1 < length && source[index + 1] == '/') {
                        index += 2
                        column += 2
                        closed = true
                        break
                    }
                    if (source[index] == '\\n') {
                        line++
                        column = 1
                    } else {
                        column++
                    }
                    index++
                }
                if (!closed) {
                    errors.add(GscLexError("Comentario dev /# sin cerrar con #/", startLine, startCol))
                }
                tokens.add(
                    GscToken(GscTokenType.COMMENT_DEV, source.substring(start, index), startLine, startCol, start, index)
                )
                continue
            }

            if (ch == '#') {
                val start = index
                val startCol = column
                index++
                column++
                while (index < length && (source[index].isLetterOrDigit() || source[index] == '_')) {
                    index++
                    column++
                }
                tokens.add(GscToken(GscTokenType.DIRECTIVE, source.substring(start, index), line, startCol, start, index))
                continue
            }

            if (ch == '&' && index + 1 < length && source[index + 1] == '"') {
                val start = index
                val startLine = line
                val startCol = column
                index += 2
                column += 2
                var closed = false
                while (index < length) {
                    val c = source[index]
                    if (c == '\\\\' && index + 1 < length) {
                        index += 2
                        column += 2
                        continue
                    }
                    if (c == '"') {
                        index++
                        column++
                        closed = true
                        break
                    }
                    if (c == '\\n' || c == '\\r') {
                        break
                    }
                    index++
                    column++
                }
                if (!closed) {
                    errors.add(GscLexError("Cadena localizada &\\"...\\" sin cerrar (\\")", startLine, startCol))
                }
                tokens.add(
                    GscToken(GscTokenType.ISTRING, source.substring(start, index), startLine, startCol, start, index)
                )
                continue
            }

            if (ch == '"') {
                val start = index
                val startLine = line
                val startCol = column
                index++
                column++
                var closed = false
                while (index < length) {
                    val c = source[index]
                    if (c == '\\\\' && index + 1 < length) {
                        index += 2
                        column += 2
                        continue
                    }
                    if (c == '"') {
                        index++
                        column++
                        closed = true
                        break
                    }
                    if (c == '\\n' || c == '\\r') {
                        break
                    }
                    index++
                    column++
                }
                if (!closed) {
                    errors.add(GscLexError("Cadena de texto sin cerrar (\\")", startLine, startCol))
                }
                tokens.add(
                    GscToken(GscTokenType.STRING, source.substring(start, index), startLine, startCol, start, index)
                )
                continue
            }

            if (ch.isDigit() || (ch == '.' && index + 1 < length && source[index + 1].isDigit())) {
                val start = index
                val startCol = column
                if (ch == '0' && index + 1 < length && (source[index + 1] == 'x' || source[index + 1] == 'X')) {
                    index += 2
                    column += 2
                    while (index < length && (source[index].isDigit() || source[index].lowercaseChar() in 'a'..'f')) {
                        index++
                        column++
                    }
                } else {
                    var hasDot = false
                    while (index < length) {
                        val c = source[index]
                        if (c.isDigit()) {
                            index++
                            column++
                        } else if (c == '.' && !hasDot) {
                            hasDot = true
                            index++
                            column++
                        } else {
                            break
                        }
                    }
                }
                tokens.add(GscToken(GscTokenType.NUMBER, source.substring(start, index), line, startCol, start, index))
                continue
            }

            if (ch.isLetter() || ch == '_') {
                val start = index
                val startCol = column
                while (index < length && (source[index].isLetterOrDigit() || source[index] == '_')) {
                    index++
                    column++
                }
                val word = source.substring(start, index)
                val type = if (word.lowercase() in KEYWORDS) GscTokenType.KEYWORD else GscTokenType.IDENTIFIER
                tokens.add(GscToken(type, word, line, startCol, start, index))
                continue
            }

            if (ch == ':' && index + 1 < length && source[index + 1] == ':') {
                tokens.add(GscToken(GscTokenType.DOUBLE_COLON, "::", line, column, index, index + 2))
                index += 2
                column += 2
                continue
            }

            if (index + 2 < length) {
                val threeChar = source.substring(index, index + 3)
                if (threeChar in THREE_CHAR_OPS) {
                    tokens.add(GscToken(GscTokenType.OPERATOR, threeChar, line, column, index, index + 3))
                    index += 3
                    column += 3
                    continue
                }
            }

            if (index + 1 < length) {
                val twoChar = source.substring(index, index + 2)
                if (twoChar in TWO_CHAR_OPS) {
                    tokens.add(GscToken(GscTokenType.OPERATOR, twoChar, line, column, index, index + 2))
                    index += 2
                    column += 2
                    continue
                }
            }

            val singleType = when (ch) {
                '{' -> GscTokenType.LBRACE
                '}' -> GscTokenType.RBRACE
                '(' -> GscTokenType.LPAREN
                ')' -> GscTokenType.RPAREN
                '[' -> GscTokenType.LBRACKET
                ']' -> GscTokenType.RBRACKET
                ';' -> GscTokenType.SEMICOLON
                ',' -> GscTokenType.COMMA
                '.' -> GscTokenType.DOT
                '\\\\' -> GscTokenType.BACKSLASH
                '+', '-', '*', '/', '%', '=', '<', '>', '!', '&', '|', '^', '~', '?', ':' -> GscTokenType.OPERATOR
                else -> GscTokenType.UNKNOWN
            }

            tokens.add(GscToken(singleType, ch.toString(), line, column, index, index + 1))
            index++
            column++
        }

        tokens.add(GscToken(GscTokenType.EOF, "", line, column, length, length))
        return GscLexResult(tokens, errors)
    }
}
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/engine/gsc/parser/GscAst.kt',
    category: 'Motor GSC',
    description: 'Nodos del AST GSC (includes, declaraciones, llamadas, errores sintácticos).',
    content: `package com.t6gsc.studio.engine.gsc.parser

data class GscInclude(
    val path: String,
    val line: Int,
    val column: Int,
    val usesForwardSlash: Boolean
)

data class GscAnimtree(
    val name: String,
    val line: Int,
    val column: Int
)

enum class GscCallKind {
    FUNCTION,
    METHOD,
    THREAD,
    POINTER,
    NAMESPACE
}

data class GscFunctionCall(
    val name: String,
    val namespace: String?,
    val callKind: GscCallKind,
    val isThreaded: Boolean,
    val isPointerReference: Boolean,
    val line: Int,
    val column: Int
)

data class GscFunctionDecl(
    val name: String,
    val params: List<String>,
    val line: Int,
    val endLine: Int,
    val column: Int,
    val calls: List<GscFunctionCall>
)

data class GscSyntaxIssue(
    val code: String,
    val message: String,
    val line: Int,
    val column: Int,
    val suggestion: String? = null,
    val isError: Boolean = true
)

data class GscParseResult(
    val includes: List<GscInclude>,
    val animtrees: List<GscAnimtree>,
    val functions: List<GscFunctionDecl>,
    val topLevelCalls: List<GscFunctionCall>,
    val syntaxIssues: List<GscSyntaxIssue>
)
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/engine/gsc/parser/GscParser.kt',
    category: 'Motor GSC',
    description: 'Parser AST con detección de delimitadores sin cerrar y punto y coma faltante.',
    content: `package com.t6gsc.studio.engine.gsc.parser

import com.t6gsc.studio.engine.gsc.lexer.GscToken
import com.t6gsc.studio.engine.gsc.lexer.GscTokenType

class GscParser {

    private data class DelimiterEntry(
        val type: GscTokenType,
        val symbol: String,
        val line: Int,
        val column: Int
    )

    private val controlKeywordsWithHeader = setOf("if", "for", "foreach", "while", "switch")
    private val entityKeywords = setOf("self", "level", "game", "anim", "world")

    fun parse(rawTokens: List<GscToken>): GscParseResult {
        val tokens = rawTokens.filter {
            it.type != GscTokenType.COMMENT_LINE &&
                it.type != GscTokenType.COMMENT_BLOCK &&
                it.type != GscTokenType.COMMENT_DEV
        }

        val includes = mutableListOf<GscInclude>()
        val animtrees = mutableListOf<GscAnimtree>()
        val functions = mutableListOf<GscFunctionDecl>()
        val topLevelCalls = mutableListOf<GscFunctionCall>()
        val issues = mutableListOf<GscSyntaxIssue>()

        checkBalancedDelimiters(tokens, issues)

        var i = 0
        while (i < tokens.size) {
            val token = tokens[i]

            if (token.type == GscTokenType.NEWLINE || token.type == GscTokenType.EOF) {
                i++
                continue
            }

            if (token.type == GscTokenType.DIRECTIVE) {
                when {
                    token.lexeme.equals("#include", ignoreCase = true) -> {
                        i = parseIncludeDirective(tokens, i, includes, issues)
                    }
                    token.lexeme.equals("#using_animtree", ignoreCase = true) -> {
                        i = parseUsingAnimtreeDirective(tokens, i, animtrees, issues)
                    }
                    else -> {
                        i = skipUntilSemicolonOrNewline(tokens, i + 1)
                    }
                }
                continue
            }

            if (token.type == GscTokenType.IDENTIFIER) {
                val next = nextSignificantIndex(tokens, i + 1)
                if (next < tokens.size && tokens[next].type == GscTokenType.LPAREN) {
                    val closeParen = findMatchingParen(tokens, next)
                    if (closeParen != -1) {
                        val afterParen = nextSignificantIndex(tokens, closeParen + 1)
                        if (afterParen < tokens.size && tokens[afterParen].type == GscTokenType.LBRACE) {
                            val params = extractParamNames(tokens, next + 1, closeParen)
                            val closeBrace = findMatchingBrace(tokens, afterParen)
                            val bodyEnd = if (closeBrace != -1) closeBrace else tokens.lastIndex
                            val endLine = if (closeBrace != -1) {
                                tokens[closeBrace].line
                            } else {
                                tokens.getOrNull((bodyEnd - 1).coerceAtLeast(afterParen))?.line ?: token.line
                            }

                            val bodyTokens = tokens.subList(afterParen + 1, bodyEnd)
                            val calls = extractCallsInBody(bodyTokens)
                            checkMissingSemicolons(bodyTokens, issues)

                            functions.add(
                                GscFunctionDecl(
                                    name = token.lexeme,
                                    params = params,
                                    line = token.line,
                                    endLine = endLine,
                                    column = token.column,
                                    calls = calls
                                )
                            )

                            i = if (closeBrace != -1) closeBrace + 1 else tokens.size
                            continue
                        }
                    }
                }
            }

            if (token.type == GscTokenType.IDENTIFIER) {
                val next = nextSignificantIndex(tokens, i + 1)
                if (next < tokens.size && tokens[next].type == GscTokenType.LPAREN) {
                    topLevelCalls.add(
                        GscFunctionCall(
                            name = token.lexeme,
                            namespace = null,
                            callKind = GscCallKind.FUNCTION,
                            isThreaded = false,
                            isPointerReference = false,
                            line = token.line,
                            column = token.column
                        )
                    )
                }
            }

            i++
        }

        return GscParseResult(includes, animtrees, functions, topLevelCalls, issues)
    }

    private fun checkBalancedDelimiters(tokens: List<GscToken>, issues: MutableList<GscSyntaxIssue>) {
        val stack = ArrayDeque<DelimiterEntry>()

        for (t in tokens) {
            when (t.type) {
                GscTokenType.LBRACE -> stack.addLast(DelimiterEntry(GscTokenType.LBRACE, "{", t.line, t.column))
                GscTokenType.LPAREN -> stack.addLast(DelimiterEntry(GscTokenType.LPAREN, "(", t.line, t.column))
                GscTokenType.LBRACKET -> stack.addLast(DelimiterEntry(GscTokenType.LBRACKET, "[", t.line, t.column))
                GscTokenType.RBRACE -> matchClosing(stack, GscTokenType.LBRACE, "}", t, issues)
                GscTokenType.RPAREN -> matchClosing(stack, GscTokenType.LPAREN, ")", t, issues)
                GscTokenType.RBRACKET -> matchClosing(stack, GscTokenType.LBRACKET, "]", t, issues)
                else -> Unit
            }
        }

        while (stack.isNotEmpty()) {
            val unclosed = stack.removeLast()
            val expected = when (unclosed.type) {
                GscTokenType.LBRACE -> "}"
                GscTokenType.LPAREN -> ")"
                GscTokenType.LBRACKET -> "]"
                else -> ""
            }
            issues.add(
                GscSyntaxIssue(
                    code = "UNCLOSED_DELIMITER",
                    message = "Delimitador '\${unclosed.symbol}' sin cerrar.",
                    line = unclosed.line,
                    column = unclosed.column,
                    suggestion = "Agrega '$expected' para cerrar el bloque iniciado aquí."
                )
            )
        }
    }

    private fun matchClosing(
        stack: ArrayDeque<DelimiterEntry>,
        expectedOpen: GscTokenType,
        closingSymbol: String,
        token: GscToken,
        issues: MutableList<GscSyntaxIssue>
    ) {
        if (stack.isEmpty()) {
            issues.add(
                GscSyntaxIssue(
                    code = "UNEXPECTED_CLOSING",
                    message = "Delimitador '$closingSymbol' inesperado sin apertura previa.",
                    line = token.line,
                    column = token.column,
                    suggestion = "Elimina '$closingSymbol' o agrega su apertura correspondiente."
                )
            )
            return
        }

        val top = stack.last()
        if (top.type == expectedOpen) {
            stack.removeLast()
        } else {
            issues.add(
                GscSyntaxIssue(
                    code = "MISMATCHED_DELIMITER",
                    message = "Se encontró '$closingSymbol' pero estaba abierto '\${top.symbol}' en línea \${top.line}.",
                    line = token.line,
                    column = token.column,
                    suggestion = "Revisa el cierre de '\${top.symbol}' en línea \${top.line}, columna \${top.column}."
                )
            )
        }
    }

    private fun parseIncludeDirective(
        tokens: List<GscToken>,
        startIndex: Int,
        includes: MutableList<GscInclude>,
        issues: MutableList<GscSyntaxIssue>
    ): Int {
        val directive = tokens[startIndex]
        val pathBuilder = StringBuilder()
        var usesForwardSlash = false
        var i = startIndex + 1
        var lastPathToken: GscToken = directive
        var foundSemicolon = false

        while (i < tokens.size) {
            val t = tokens[i]
            if (t.type == GscTokenType.SEMICOLON) {
                foundSemicolon = true
                i++
                break
            }
            if (t.type == GscTokenType.NEWLINE || t.type == GscTokenType.EOF) {
                break
            }
            if (t.type == GscTokenType.OPERATOR && t.lexeme == "/") {
                usesForwardSlash = true
            }
            pathBuilder.append(t.lexeme)
            lastPathToken = t
            i++
        }

        val path = pathBuilder.toString().trim()
        if (path.isEmpty()) {
            issues.add(
                GscSyntaxIssue(
                    code = "EMPTY_INCLUDE",
                    message = "Directiva #include sin ruta de archivo.",
                    line = directive.line,
                    column = directive.column,
                    suggestion = "Ejemplo: #include maps\\\\mp\\\\_utility;"
                )
            )
        } else {
            includes.add(GscInclude(path, directive.line, directive.column, usesForwardSlash))
            if (usesForwardSlash) {
                issues.add(
                    GscSyntaxIssue(
                        code = "INCLUDE_FORWARD_SLASH",
                        message = "La ruta '#include $path' usa '/' en lugar de '\\\\'.",
                        line = directive.line,
                        column = directive.column,
                        suggestion = "En T6 GSC se recomienda usar barra invertida: \${path.replace('/', '\\\\')}",
                        isError = false
                    )
                )
            }
        }

        if (!foundSemicolon) {
            issues.add(
                GscSyntaxIssue(
                    code = "MISSING_SEMICOLON",
                    message = "Falta ';' al final de la directiva #include.",
                    line = lastPathToken.line,
                    column = lastPathToken.column + lastPathToken.lexeme.length,
                    suggestion = "Agrega ';' al final de la línea."
                )
            )
        }

        return i
    }

    private fun parseUsingAnimtreeDirective(
        tokens: List<GscToken>,
        startIndex: Int,
        animtrees: MutableList<GscAnimtree>,
        issues: MutableList<GscSyntaxIssue>
    ): Int {
        val directive = tokens[startIndex]
        var i = startIndex + 1
        var animtreeName = ""
        var lastToken = directive
        var foundSemicolon = false

        while (i < tokens.size) {
            val t = tokens[i]
            if (t.type == GscTokenType.SEMICOLON) {
                foundSemicolon = true
                i++
                break
            }
            if (t.type == GscTokenType.NEWLINE || t.type == GscTokenType.EOF) {
                break
            }
            if (t.type == GscTokenType.STRING && animtreeName.isEmpty()) {
                animtreeName = t.lexeme.removePrefix("\\"").removeSuffix("\\"")
            }
            lastToken = t
            i++
        }

        if (animtreeName.isNotEmpty()) {
            animtrees.add(GscAnimtree(animtreeName, directive.line, directive.column))
        }

        if (!foundSemicolon) {
            issues.add(
                GscSyntaxIssue(
                    code = "MISSING_SEMICOLON",
                    message = "Falta ';' al final de la directiva #using_animtree.",
                    line = lastToken.line,
                    column = lastToken.column + lastToken.lexeme.length,
                    suggestion = "Ejemplo: #using_animtree(\\"generic_human\\");"
                )
            )
        }

        return i
    }

    private fun checkMissingSemicolons(
        bodyTokens: List<GscToken>,
        issues: MutableList<GscSyntaxIssue>
    ) {
        val significant = bodyTokens.filter { it.type != GscTokenType.EOF }
        var parenDepth = 0
        var bracketDepth = 0
        var pendingControlHeader = false
        var controlHeaderParenDepth = -1

        for (idx in significant.indices) {
            val current = significant[idx]
            if (current.type == GscTokenType.NEWLINE) continue

            when (current.type) {
                GscTokenType.LPAREN -> parenDepth++
                GscTokenType.RPAREN -> {
                    parenDepth = (parenDepth - 1).coerceAtLeast(0)
                    if (pendingControlHeader && parenDepth == controlHeaderParenDepth) {
                        pendingControlHeader = false
                        controlHeaderParenDepth = -1
                        continue
                    }
                }
                GscTokenType.LBRACKET -> bracketDepth++
                GscTokenType.RBRACKET -> bracketDepth = (bracketDepth - 1).coerceAtLeast(0)
                GscTokenType.KEYWORD -> {
                    if (current.lexeme.lowercase() in controlKeywordsWithHeader) {
                        pendingControlHeader = true
                        controlHeaderParenDepth = parenDepth
                    }
                }
                else -> Unit
            }

            var nextIdx = idx + 1
            var sawNewline = false
            while (nextIdx < significant.size && significant[nextIdx].type == GscTokenType.NEWLINE) {
                sawNewline = true
                nextIdx++
            }
            val next = if (nextIdx < significant.size) significant[nextIdx] else null

            if (parenDepth != 0 || bracketDepth != 0 || pendingControlHeader) continue
            if (!isStatementTerminable(current)) continue

            if (next != null && next.type == GscTokenType.OPERATOR && next.lexeme == ":") {
                continue
            }

            if (next == null || next.type == GscTokenType.RBRACE) {
                if (!wasJustControlHeader(significant, idx) && !current.lexeme.equals("else", ignoreCase = true)) {
                    issues.add(
                        GscSyntaxIssue(
                            code = "MISSING_SEMICOLON",
                            message = "Falta ';' después de '\${current.lexeme}'.",
                            line = current.line,
                            column = current.column + current.lexeme.length,
                            suggestion = "Agrega ';' al final de la instrucción."
                        )
                    )
                }
                continue
            }

            if (sawNewline && !isContinuationToken(next) && !wasJustControlHeader(significant, idx)) {
                issues.add(
                    GscSyntaxIssue(
                        code = "MISSING_SEMICOLON",
                        message = "Posible ';' faltante al final de la línea (cerca de '\${current.lexeme}').",
                        line = current.line,
                        column = current.column + current.lexeme.length,
                        suggestion = "Agrega ';' al final de la línea \${current.line}."
                    )
                )
            }
        }
    }

    private fun isStatementTerminable(token: GscToken): Boolean {
        return when (token.type) {
            GscTokenType.IDENTIFIER,
            GscTokenType.NUMBER,
            GscTokenType.STRING,
            GscTokenType.ISTRING,
            GscTokenType.RPAREN,
            GscTokenType.RBRACKET -> true
            GscTokenType.OPERATOR -> token.lexeme == "++" || token.lexeme == "--"
            GscTokenType.KEYWORD -> token.lexeme.lowercase() in setOf(
                "true", "false", "undefined", "return", "break", "continue", "waittillframeend", "self", "level"
            )
            else -> false
        }
    }

    private fun isContinuationToken(next: GscToken): Boolean {
        if (next.type in setOf(
                GscTokenType.SEMICOLON,
                GscTokenType.LBRACE,
                GscTokenType.COMMA,
                GscTokenType.DOT,
                GscTokenType.DOUBLE_COLON,
                GscTokenType.LPAREN,
                GscTokenType.LBRACKET,
                GscTokenType.RPAREN,
                GscTokenType.RBRACKET
            )
        ) {
            return true
        }
        if (next.type == GscTokenType.OPERATOR) {
            return next.lexeme != "!" && next.lexeme != "~"
        }
        if (next.type == GscTokenType.KEYWORD &&
            (next.lexeme.equals("else", ignoreCase = true) || next.lexeme.equals("while", ignoreCase = true))
        ) {
            return true
        }
        return false
    }

    private fun wasJustControlHeader(tokens: List<GscToken>, currentIdx: Int): Boolean {
        val current = tokens[currentIdx]
        if (current.type == GscTokenType.KEYWORD && current.lexeme.equals("else", ignoreCase = true)) return true
        if (current.type != GscTokenType.RPAREN) return false

        var depth = 0
        var i = currentIdx
        while (i >= 0) {
            val t = tokens[i]
            if (t.type == GscTokenType.RPAREN) depth++
            else if (t.type == GscTokenType.LPAREN) {
                depth--
                if (depth == 0) {
                    var prev = i - 1
                    while (prev >= 0 && tokens[prev].type == GscTokenType.NEWLINE) prev--
                    if (prev >= 0 && tokens[prev].type == GscTokenType.KEYWORD &&
                        tokens[prev].lexeme.lowercase() in controlKeywordsWithHeader
                    ) {
                        return true
                    }
                    return false
                }
            }
            i--
        }
        return false
    }

    private fun isMethodReceiverToken(token: GscToken?): Boolean {
        if (token == null) return false
        if (token.type == GscTokenType.IDENTIFIER ||
            token.type == GscTokenType.RPAREN ||
            token.type == GscTokenType.RBRACKET
        ) {
            return true
        }
        return token.type == GscTokenType.KEYWORD && token.lexeme.lowercase() in entityKeywords
    }

    private fun extractCallsInBody(bodyTokens: List<GscToken>): List<GscFunctionCall> {
        val tokens = bodyTokens.filter { it.type != GscTokenType.NEWLINE && it.type != GscTokenType.EOF }
        val calls = mutableListOf<GscFunctionCall>()

        var i = 0
        while (i < tokens.size) {
            val t = tokens[i]

            if (t.type == GscTokenType.DOUBLE_COLON && i + 1 < tokens.size && tokens[i + 1].type == GscTokenType.IDENTIFIER) {
                val target = tokens[i + 1]
                val namespace = extractNamespaceBefore(tokens, i)
                val afterTarget = i + 2
                val isCall = afterTarget < tokens.size && tokens[afterTarget].type == GscTokenType.LPAREN
                val isThreaded = isPrecededByThread(tokens, if (namespace != null) i - 1 else i)
                val isPointerReference = !isCall && namespace == null
                val callKind = when {
                    namespace != null -> GscCallKind.NAMESPACE
                    isPointerReference -> GscCallKind.POINTER
                    isThreaded -> GscCallKind.THREAD
                    else -> GscCallKind.FUNCTION
                }

                calls.add(
                    GscFunctionCall(
                        name = target.lexeme,
                        namespace = namespace,
                        callKind = callKind,
                        isThreaded = isThreaded,
                        isPointerReference = isPointerReference,
                        line = target.line,
                        column = target.column
                    )
                )
                i += 2
                continue
            }

            if (t.type == GscTokenType.IDENTIFIER && i + 1 < tokens.size && tokens[i + 1].type == GscTokenType.LPAREN) {
                val prev = if (i > 0) tokens[i - 1] else null
                if (prev?.type != GscTokenType.DOUBLE_COLON) {
                    val isThreaded = prev?.type == GscTokenType.KEYWORD && prev.lexeme.equals("thread", ignoreCase = true)
                    val isMethod = !isThreaded && isMethodReceiverToken(prev)
                    val callKind = when {
                        isThreaded -> GscCallKind.THREAD
                        isMethod -> GscCallKind.METHOD
                        else -> GscCallKind.FUNCTION
                    }
                    calls.add(
                        GscFunctionCall(
                            name = t.lexeme,
                            namespace = null,
                            callKind = callKind,
                            isThreaded = isThreaded,
                            isPointerReference = false,
                            line = t.line,
                            column = t.column
                        )
                    )
                }
            }

            i++
        }

        return calls
    }

    private fun extractNamespaceBefore(tokens: List<GscToken>, doubleColonIndex: Int): String? {
        if (doubleColonIndex == 0) return null
        var k = doubleColonIndex - 1
        val parts = mutableListOf<String>()
        while (k >= 0) {
            val tk = tokens[k]
            if (tk.type == GscTokenType.IDENTIFIER || tk.type == GscTokenType.BACKSLASH ||
                (tk.type == GscTokenType.OPERATOR && tk.lexeme == "/")
            ) {
                parts.add(tk.lexeme)
                k--
            } else {
                break
            }
        }
        if (parts.isEmpty()) return null
        return parts.reversed().joinToString("")
    }

    private fun isPrecededByThread(tokens: List<GscToken>, index: Int): Boolean {
        if (index <= 0) return false
        return tokens[index - 1].type == GscTokenType.KEYWORD && tokens[index - 1].lexeme.equals("thread", ignoreCase = true)
    }

    private fun extractParamNames(tokens: List<GscToken>, start: Int, end: Int): List<String> {
        val params = mutableListOf<String>()
        for (i in start until end) {
            if (tokens[i].type == GscTokenType.IDENTIFIER) {
                params.add(tokens[i].lexeme)
            }
        }
        return params
    }

    private fun nextSignificantIndex(tokens: List<GscToken>, start: Int): Int {
        var i = start
        while (i < tokens.size && tokens[i].type == GscTokenType.NEWLINE) i++
        return i
    }

    private fun skipUntilSemicolonOrNewline(tokens: List<GscToken>, start: Int): Int {
        var i = start
        while (i < tokens.size) {
            if (tokens[i].type == GscTokenType.SEMICOLON) return i + 1
            if (tokens[i].type == GscTokenType.NEWLINE || tokens[i].type == GscTokenType.EOF) return i
            i++
        }
        return i
    }

    private fun findMatchingParen(tokens: List<GscToken>, openIndex: Int): Int {
        var depth = 0
        for (i in openIndex until tokens.size) {
            if (tokens[i].type == GscTokenType.LPAREN) depth++
            else if (tokens[i].type == GscTokenType.RPAREN) {
                depth--
                if (depth == 0) return i
            }
        }
        return -1
    }

    private fun findMatchingBrace(tokens: List<GscToken>, openIndex: Int): Int {
        var depth = 0
        for (i in openIndex until tokens.size) {
            if (tokens[i].type == GscTokenType.LBRACE) depth++
            else if (tokens[i].type == GscTokenType.RBRACE) {
                depth--
                if (depth == 0) return i
            }
        }
        return -1
    }
}
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/engine/gsc/validator/T6BuiltinRegistry.kt',
    category: 'Motor GSC',
    description: 'Catálogo de funciones nativas de Black Ops 2 (T6) y sus #include requeridos.',
    content: `package com.t6gsc.studio.engine.gsc.validator

object T6BuiltinRegistry {

    val engineBuiltins: Set<String> = setOf(
        "iprintln", "iprintlnbold", "newclienthudelem", "newhudelem",
        "settext", "setvalue", "setshader", "fadeovertime", "moveovertime",
        "scaleovertime", "destroy", "precacheshader", "precachemodel",
        "precacheitem", "precacheshellshock", "precachemenu",
        "isdefined", "isalive", "isplayer", "ishost", "getplayers",
        "enableinvulnerability", "disableinvulnerability", "setmovespeedscale",
        "freezecontrols", "setorigin", "getorigin", "setplayerangles",
        "getplayerangles", "geteye", "setstance", "getstance",
        "setmaxhealth", "dodamage", "suicide", "allowspectateteam",
        "giveweapon", "takeweapon", "takeallweapons", "switchtoweapon",
        "hasweapon", "getcurrentweapon", "getweaponslistprimaries",
        "setweaponammoclip", "setweaponammostock", "givemaxammo",
        "disableweapons", "enableweapons", "magicbullet", "radiusdamage",
        "adsbuttonpressed", "attackbuttonpressed", "usebuttonpressed",
        "meleebuttonpressed", "fragbuttonpressed", "secondaryoffhandbuttonpressed",
        "jumpbuttonpressed", "sprintbuttonpressed", "changestancebuttonpressed",
        "actionslotonebuttonpressed", "actionslottwobuttonpressed",
        "actionslotthreebuttonpressed", "actionslotfourbuttonpressed",
        "spawn", "delete", "hide", "show", "setmodel", "linkto", "unlink",
        "getent", "getentarray", "getstruct", "getstructarray",
        "bullettrace", "anglestoforward", "anglestoright", "anglestoup",
        "vectortoangles", "vectornormalize", "vectorscale", "distance",
        "distancesquared", "earthquake", "setblur", "visionsetnaked",
        "visionsetnakedforplayer", "playsound", "playlocalsound",
        "getdvar", "getdvarint", "getdvarfloat", "setdvar", "setclientdvar",
        "randomint", "randomintrange", "randomfloat", "randomfloatrange",
        "sin", "cos", "tan", "abs", "min", "max", "int", "float", "clamp",
        "strtok", "tolower", "getsubstr", "issubstr", "tablelookup",
        "getname", "getguid", "kick", "ban", "map_restart", "fast_restart",
        "setexpfog", "isarray", "getarraykeys", "array_remove", "openmenu", "closemenu"
    )

    val includeRequiredFunctions: Map<String, List<String>> = mapOf(
        "flag_init" to listOf("common_scripts\\\\utility"),
        "flag_wait" to listOf("common_scripts\\\\utility"),
        "flag_set" to listOf("common_scripts\\\\utility"),
        "flag_clear" to listOf("common_scripts\\\\utility"),
        "flag_exists" to listOf("common_scripts\\\\utility"),
        "flag" to listOf("common_scripts\\\\utility"),
        "array_thread" to listOf("common_scripts\\\\utility"),
        "array_randomize" to listOf("common_scripts\\\\utility"),
        "waittill_any" to listOf("common_scripts\\\\utility"),
        "waittill_any_return" to listOf("common_scripts\\\\utility"),
        "waittill_all" to listOf("common_scripts\\\\utility"),
        "is_true" to listOf("common_scripts\\\\utility"),
        "is_false" to listOf("common_scripts\\\\utility"),

        "isreallyalive" to listOf("maps\\\\mp\\\\_utility"),
        "mayapplydamage" to listOf("maps\\\\mp\\\\_utility"),
        "getplayername" to listOf("maps\\\\mp\\\\_utility"),
        "setlowermessage" to listOf("maps\\\\mp\\\\_utility"),
        "clearlowermessage" to listOf("maps\\\\mp\\\\_utility"),
        "waittillnotmoving" to listOf("maps\\\\mp\\\\_utility"),

        "createfontstring" to listOf("maps\\\\mp\\\\gametypes\\\\_hud_util"),
        "createicon" to listOf("maps\\\\mp\\\\gametypes\\\\_hud_util"),
        "createbar" to listOf("maps\\\\mp\\\\gametypes\\\\_hud_util"),
        "createprimaryprogressbar" to listOf("maps\\\\mp\\\\gametypes\\\\_hud_util"),
        "setpoint" to listOf("maps\\\\mp\\\\gametypes\\\\_hud_util"),
        "setparent" to listOf("maps\\\\mp\\\\gametypes\\\\_hud_util"),
        "destroyelem" to listOf("maps\\\\mp\\\\gametypes\\\\_hud_util"),
        "hideelem" to listOf("maps\\\\mp\\\\gametypes\\\\_hud_util"),
        "showelem" to listOf("maps\\\\mp\\\\gametypes\\\\_hud_util"),
        "updatebar" to listOf("maps\\\\mp\\\\gametypes\\\\_hud_util"),

        "hintmessage" to listOf("maps\\\\mp\\\\gametypes\\\\_hud_message"),
        "notifymessage" to listOf("maps\\\\mp\\\\gametypes\\\\_hud_message"),
        "oldnotifymessage" to listOf("maps\\\\mp\\\\gametypes\\\\_hud_message"),
        "playercardsplashnotify" to listOf("maps\\\\mp\\\\gametypes\\\\_hud_message"),

        "is_player_valid" to listOf("maps\\\\mp\\\\zombies\\\\_zm_utility"),
        "wait_network_frame" to listOf("maps\\\\mp\\\\zombies\\\\_zm_utility"),
        "get_round_enemy_array" to listOf("maps\\\\mp\\\\zombies\\\\_zm_utility"),
        "disable_player_move_states" to listOf("maps\\\\mp\\\\zombies\\\\_zm_utility"),
        "enable_player_move_states" to listOf("maps\\\\mp\\\\zombies\\\\_zm_utility"),
        "weapon_give" to listOf("maps\\\\mp\\\\zombies\\\\_zm_weapons"),
        "get_upgrade_weapon" to listOf("maps\\\\mp\\\\zombies\\\\_zm_weapons"),
        "give_perk" to listOf("maps\\\\mp\\\\zombies\\\\_zm_perks"),
        "has_perk" to listOf("maps\\\\mp\\\\zombies\\\\_zm_perks"),
        "add_to_player_score" to listOf("maps\\\\mp\\\\zombies\\\\_zm_score"),
        "minus_to_player_score" to listOf("maps\\\\mp\\\\zombies\\\\_zm_score")
    )

    val protectedBaseScripts: Set<String> = setOf(
        "_hud_util.gsc",
        "_hud_message.gsc",
        "_utility.gsc",
        "_zm_utility.gsc",
        "_rank.gsc",
        "utility.gsc"
    )

    fun isProtectedBaseScript(fileName: String): Boolean {
        val base = fileName.trim().substringAfterLast('/').substringAfterLast('\\\\').lowercase()
        return base in protectedBaseScripts
    }

    fun isKnownFunction(name: String): Boolean {
        val lower = name.lowercase()
        return lower in engineBuiltins || lower in includeRequiredFunctions
    }

    fun getRequiredIncludes(name: String): List<String>? {
        return includeRequiredFunctions[name.lowercase()]
    }

    fun normalizeIncludePath(path: String): String {
        return path.trim().replace('/', '\\\\').lowercase()
    }
}
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/engine/gsc/validator/ValidationIssue.kt',
    category: 'Motor GSC',
    description: 'Modelos de reportes de validación y severidad.',
    content: `package com.t6gsc.studio.engine.gsc.validator

import com.t6gsc.studio.engine.gsc.parser.GscParseResult

enum class IssueSeverity {
    ERROR,
    WARNING,
    INFO
}

data class ValidationIssue(
    val fileName: String,
    val severity: IssueSeverity,
    val code: String,
    val message: String,
    val line: Int,
    val column: Int,
    val suggestion: String? = null
)

data class GscValidationReport(
    val issues: List<ValidationIssue>,
    val parseResult: GscParseResult
) {
    val errorCount: Int get() = issues.count { it.severity == IssueSeverity.ERROR }
    val warningCount: Int get() = issues.count { it.severity == IssueSeverity.WARNING }
}
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/engine/gsc/validator/GscValidator.kt',
    category: 'Motor GSC',
    description: 'Validador sintáctico y semántico multi-archivo con detección de overflow.',
    content: `package com.t6gsc.studio.engine.gsc.validator

import com.t6gsc.studio.engine.gsc.lexer.GscLexer
import com.t6gsc.studio.engine.gsc.parser.GscParser

class GscValidator(
    private val lexer: GscLexer = GscLexer(),
    private val parser: GscParser = GscParser()
) {

    fun validate(
        fileName: String,
        source: String,
        externalDefinedFunctions: Set<String> = emptySet(),
        externalIncludes: Set<String> = emptySet(),
        isEntryFile: Boolean = false
    ): GscValidationReport {
        val issues = mutableListOf<ValidationIssue>()

        if (T6BuiltinRegistry.isProtectedBaseScript(fileName)) {
            issues.add(
                ValidationIssue(
                    fileName = fileName,
                    severity = IssueSeverity.ERROR,
                    code = "STOCK_SCRIPT_CONFLICT",
                    message = "El nombre '$fileName' sobrescribe un script nativo de Black Ops II y puede causar 'unhandled error for opcode 83' en T6Requiem.",
                    line = 1,
                    column = 1,
                    suggestion = "Renombra el archivo a un nombre propio (ej. 'mi_menu.gsc' o 'main.gsc') en lugar de reemplazar '_hud_util.gsc'."
                )
            )
        }

        val lexResult = lexer.tokenize(source)
        for (lexErr in lexResult.errors) {
            issues.add(
                ValidationIssue(
                    fileName = fileName,
                    severity = IssueSeverity.ERROR,
                    code = "LEX_ERROR",
                    message = lexErr.message,
                    line = lexErr.line,
                    column = lexErr.column
                )
            )
        }

        val parseResult = parser.parse(lexResult.tokens)
        for (syntaxIssue in parseResult.syntaxIssues) {
            issues.add(
                ValidationIssue(
                    fileName = fileName,
                    severity = if (syntaxIssue.isError) IssueSeverity.ERROR else IssueSeverity.WARNING,
                    code = syntaxIssue.code,
                    message = syntaxIssue.message,
                    line = syntaxIssue.line,
                    column = syntaxIssue.column,
                    suggestion = syntaxIssue.suggestion
                )
            )
        }

        val localDefined = mutableSetOf<String>()
        for (fn in parseResult.functions) {
            val lower = fn.name.lowercase()
            if (!localDefined.add(lower)) {
                issues.add(
                    ValidationIssue(
                        fileName = fileName,
                        severity = IssueSeverity.ERROR,
                        code = "DUPLICATE_FUNCTION",
                        message = "La función '\${fn.name}' está declarada más de una vez en este archivo.",
                        line = fn.line,
                        column = fn.column,
                        suggestion = "Renombra o elimina la declaración duplicada."
                    )
                )
            }
        }

        val allDefined = localDefined + externalDefinedFunctions.map { it.lowercase() }
        val normalizedIncludes = (parseResult.includes.map { T6BuiltinRegistry.normalizeIncludePath(it.path) } +
            externalIncludes.map { T6BuiltinRegistry.normalizeIncludePath(it) }).toSet()

        if (isEntryFile && "init" !in localDefined && "main" !in localDefined) {
            issues.add(
                ValidationIssue(
                    fileName = fileName,
                    severity = IssueSeverity.WARNING,
                    code = "MISSING_ENTRY_INIT",
                    message = "El archivo principal no define una función 'init()' o 'main()'.",
                    line = 1,
                    column = 1,
                    suggestion = "Agrega 'init() { level thread onPlayerConnect(); }' para iniciar tu mod menú en T6."
                )
            )
        }

        val allCalls = parseResult.functions.flatMap { it.calls } + parseResult.topLevelCalls
        for (call in allCalls) {
            val lowerName = call.name.lowercase()
            if (call.namespace != null) continue

            val requiredIncludes = T6BuiltinRegistry.getRequiredIncludes(lowerName)
            if (requiredIncludes != null) {
                val hasInclude = requiredIncludes.any { req ->
                    T6BuiltinRegistry.normalizeIncludePath(req) in normalizedIncludes
                }
                if (!hasInclude) {
                    val primaryInclude = requiredIncludes.first()
                    issues.add(
                        ValidationIssue(
                            fileName = fileName,
                            severity = IssueSeverity.ERROR,
                            code = "MISSING_INCLUDE",
                            message = "La función '\${call.name}' requiere '#include $primaryInclude;'.",
                            line = call.line,
                            column = call.column,
                            suggestion = "Agrega '#include $primaryInclude;' al inicio del archivo."
                        )
                    )
                }
                continue
            }

            if (lowerName in T6BuiltinRegistry.engineBuiltins || lowerName in allDefined) {
                continue
            }

            val kind = if (call.isPointerReference) "referenciada con '::'" else "llamada"
            issues.add(
                ValidationIssue(
                    fileName = fileName,
                    severity = IssueSeverity.ERROR,
                    code = "UNDEFINED_FUNCTION",
                    message = "La función '\${call.name}' es $kind pero no está definida ni es nativa de T6.",
                    line = call.line,
                    column = call.column,
                    suggestion = "Define '\${call.name}() { ... }' o verifica si olvidaste un #include o escribiste mal el nombre."
                )
            )
        }

        val hasWaitLoop = Regex("""(for\\s*\\(\\s*;\\s*;\\s*\\)|while\\s*\\()""").containsMatchIn(source)
        for (fn in parseResult.functions) {
            val hasSetText = fn.calls.any { it.name.equals("setText", ignoreCase = true) }
            if (hasSetText && hasWaitLoop && fn.name.contains("loop", ignoreCase = true)) {
                issues.add(
                    ValidationIssue(
                        fileName = fileName,
                        severity = IssueSeverity.WARNING,
                        code = "T6_OVERFLOW_RISK",
                        message = "Posible riesgo de String Overflow en '\${fn.name}' usando setText().",
                        line = fn.line,
                        column = fn.column,
                        suggestion = "Evita llamar setText() en bucles continuos en T6; actualiza el HUD solo cuando cambie la opción."
                    )
                )
            }
        }

        val animtreeRegex = Regex("""^\\s*#using_animtree\\b""", RegexOption.IGNORE_CASE)
        source.lines().forEachIndexed { idx, lineText ->
            val lineNum = idx + 1
            if (animtreeRegex.containsMatchIn(lineText)) {
                issues.add(
                    ValidationIssue(
                        fileName = fileName,
                        severity = IssueSeverity.WARNING,
                        code = "T6_REQUIEM_ANIMTREE_RISK",
                        message = "La directiva #using_animtree puede fallar o lanzar error de opcode en T6Requiem si el animtree no existe.",
                        line = lineNum,
                        column = 1,
                        suggestion = "Evita #using_animtree en mod menús ligeros para T6Requiem 2.4.1."
                    )
                )
            }
            val orCount = Regex("""\\|\\|""").findAll(lineText).count()
            if (orCount >= 3) {
                issues.add(
                    ValidationIssue(
                        fileName = fileName,
                        severity = IssueSeverity.WARNING,
                        code = "T6_CHAINED_OR_RISK",
                        message = "Demasiados operadores '||' encadenados en una condición pueden corromper el bytecode en compiladores T6 antiguos.",
                        line = lineNum,
                        column = (lineText.indexOf("||") + 1).coerceAtLeast(1),
                        suggestion = "Divide la condición en variables intermedias o compila con gsc-tool (-g t6 -s pc)."
                    )
                )
            }
        }

        val sortedIssues = issues.sortedWith(compareBy({ it.line }, { it.column }))
        return GscValidationReport(sortedIssues, parseResult)
    }

    fun validateProject(
        files: List<Triple<String, String, Boolean>>
    ): Map<String, GscValidationReport> {
        val parsedPerFile = files.associate { (name, code, _) ->
            val lex = lexer.tokenize(code)
            name to parser.parse(lex.tokens)
        }

        val projectFunctions = mutableSetOf<String>()
        val projectIncludes = mutableSetOf<String>()
        val functionOwners = mutableMapOf<String, MutableList<String>>()

        for ((name, parsed) in parsedPerFile) {
            for (fn in parsed.functions) {
                val lower = fn.name.lowercase()
                projectFunctions.add(lower)
                functionOwners.getOrPut(lower) { mutableListOf() }.add(name)
            }
            for (inc in parsed.includes) {
                projectIncludes.add(T6BuiltinRegistry.normalizeIncludePath(inc.path))
            }
        }

        val reports = mutableMapOf<String, GscValidationReport>()
        for ((name, code, isEntry) in files) {
            val report = validate(
                fileName = name,
                source = code,
                externalDefinedFunctions = projectFunctions,
                externalIncludes = projectIncludes,
                isEntryFile = isEntry
            )

            val crossFileDuplicates = parsedPerFile[name]?.functions.orEmpty().mapNotNull { fn ->
                val owners = functionOwners[fn.name.lowercase()].orEmpty()
                if (owners.size > 1) {
                    val others = owners.filter { it != name }.joinToString(", ")
                    ValidationIssue(
                        fileName = name,
                        severity = IssueSeverity.WARNING,
                        code = "CROSS_FILE_DUPLICATE",
                        message = "La función '\${fn.name}' también existe en: $others.",
                        line = fn.line,
                        column = fn.column,
                        suggestion = "Al empaquetar en un solo .gsc provocará error de función duplicada."
                    )
                } else null
            }

            val combined = (report.issues + crossFileDuplicates).sortedWith(compareBy({ it.line }, { it.column }))
            reports[name] = report.copy(issues = combined)
        }

        return reports
    }
}
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/engine/gsc/autocomplete/GscAutocompleteEngine.kt',
    category: 'Motor GSC',
    description: 'Motor de autocompletado de palabras clave, funciones T6 y funciones del proyecto.',
    content: `package com.t6gsc.studio.engine.gsc.autocomplete

import com.t6gsc.studio.engine.gsc.lexer.GscLexer
import com.t6gsc.studio.engine.gsc.parser.GscParser

data class AutocompleteSuggestion(
    val label: String,
    val insertText: String,
    val category: String,
    val description: String
)

class GscAutocompleteEngine(
    private val lexer: GscLexer = GscLexer(),
    private val parser: GscParser = GscParser()
) {

    private val baseSuggestions = listOf(
        AutocompleteSuggestion("self", "self ", "Keyword", "Entidad/jugador actual"),
        AutocompleteSuggestion("level", "level ", "Keyword", "Objeto global de la partida"),
        AutocompleteSuggestion("thread", "thread ", "Keyword", "Ejecuta una función en paralelo"),
        AutocompleteSuggestion("wait", "wait 0.05;", "Keyword", "Pausa de 1 server frame (20Hz)"),
        AutocompleteSuggestion("waittill", "waittill(\\"\\");", "Snippet", "Espera un evento (spawned_player, death)"),
        AutocompleteSuggestion("endon", "endon(\\"\\");", "Snippet", "Detiene el hilo al ocurrir el evento"),
        AutocompleteSuggestion("notify", "notify(\\"\\");", "Snippet", "Emite un evento"),
        AutocompleteSuggestion("for", "for(i = 0; i < ; i++)\\n{\\n    \\n}", "Snippet", "Bucle for"),
        AutocompleteSuggestion("foreach", "foreach(player in level.players)\\n{\\n    \\n}", "Snippet", "Itera sobre jugadores"),
        AutocompleteSuggestion("iPrintLn", "iPrintLn(\\"\\");", "HUD", "Mensaje en feed inferior"),
        AutocompleteSuggestion("iPrintLnBold", "iPrintLnBold(\\"\\");", "HUD", "Mensaje grande centrado"),
        AutocompleteSuggestion("createFontString", "createFontString(\\"objective\\", 1.4);", "HUD Util", "Crea texto HUD (req. _hud_util)"),
        AutocompleteSuggestion("setPoint", "setPoint(\\"CENTER\\", \\"CENTER\\", 0, 0);", "HUD Util", "Posiciona elemento HUD"),
        AutocompleteSuggestion("setText", "setText(\\"\\");", "HUD", "Asigna texto a HUD"),
        AutocompleteSuggestion("setShader", "setShader(\\"white\\", 100, 20);", "HUD", "Dibuja rectángulo/shader"),
        AutocompleteSuggestion("newClientHudElem", "newClientHudElem(self);", "HUD", "Crea HUD privado para un jugador"),
        AutocompleteSuggestion("adsButtonPressed", "adsButtonPressed()", "Botón", "Detecta botón de apuntar (LT/Clic Der)"),
        AutocompleteSuggestion("meleeButtonPressed", "meleeButtonPressed()", "Botón", "Detecta botón de cuchillo (RS/V)"),
        AutocompleteSuggestion("useButtonPressed", "useButtonPressed()", "Botón", "Detecta botón Usar/Recargar (X/F)"),
        AutocompleteSuggestion("attackButtonPressed", "attackButtonPressed()", "Botón", "Detecta botón de disparo (RT/Clic Izq)"),
        AutocompleteSuggestion("jumpButtonPressed", "jumpButtonPressed()", "Botón", "Detecta botón de salto (A/Espacio)"),
        AutocompleteSuggestion("actionSlotOneButtonPressed", "actionSlotOneButtonPressed()", "Botón", "Cruceta Arriba"),
        AutocompleteSuggestion("actionSlotTwoButtonPressed", "actionSlotTwoButtonPressed()", "Botón", "Cruceta Abajo"),
        AutocompleteSuggestion("isHost", "isHost()", "Jugador", "Verdadero si el jugador es el anfitrión"),
        AutocompleteSuggestion("isAlive", "isAlive()", "Jugador", "Verifica si la entidad sigue viva"),
        AutocompleteSuggestion("isDefined", "isDefined()", "Motor", "Verifica que la variable no sea undefined"),
        AutocompleteSuggestion("enableInvulnerability", "enableInvulnerability();", "Jugador", "Activa God Mode"),
        AutocompleteSuggestion("disableInvulnerability", "disableInvulnerability();", "Jugador", "Desactiva God Mode"),
        AutocompleteSuggestion("giveWeapon", "giveWeapon(\\"\\");", "Armas", "Entrega un arma (ej. dsr50_mp)"),
        AutocompleteSuggestion("switchToWeapon", "switchToWeapon(\\"\\");", "Armas", "Cambia al arma indicada"),
        AutocompleteSuggestion("giveMaxAmmo", "giveMaxAmmo();", "Armas", "Llena la munición del arma"),
        AutocompleteSuggestion("setMoveSpeedScale", "setMoveSpeedScale(1.5);", "Jugador", "Escala velocidad de movimiento"),
        AutocompleteSuggestion("setDvar", "setDvar(\\"\\", \\"\\");", "Sistema", "Modifica un DVAR de la partida"),
        AutocompleteSuggestion("#include _utility", "#include maps\\\\mp\\\\_utility;", "Include", "Utilidades principales MP/ZM"),
        AutocompleteSuggestion("#include common_utility", "#include common_scripts\\\\utility;", "Include", "Flags y array_thread"),
        AutocompleteSuggestion("#include _hud_util", "#include maps\\\\mp\\\\gametypes\\\\_hud_util;", "Include", "createFontString y setPoint"),
        AutocompleteSuggestion("#include _zm_utility", "#include maps\\\\mp\\\\zombies\\\\_zm_utility;", "Include", "Utilidades de Zombies T6")
    )

    fun suggest(
        currentCode: String,
        cursorOffset: Int,
        otherProjectFilesCode: List<String> = emptyList()
    ): Pair<String, List<AutocompleteSuggestion>> {
        val safeCursor = cursorOffset.coerceIn(0, currentCode.length)
        val prefix = extractPrefix(currentCode, safeCursor)

        val userFunctions = mutableSetOf<String>()
        val fastFnRegex = Regex("""^\\s*([A-Za-z_][A-Za-z0-9_]*)\\s*\\([^)]*\\)\\s*(?:\\r?\\n\\s*)?\\{""", RegexOption.MULTILINE)
        for (source in listOf(currentCode) + otherProjectFilesCode) {
            if (source.length > 50_000) {
                for (match in fastFnRegex.findAll(source)) {
                    val fnName = match.groupValues.getOrNull(1).orEmpty()
                    if (fnName.isNotEmpty() && fnName !in setOf("if", "for", "while", "switch", "foreach")) {
                        userFunctions.add(fnName)
                        if (userFunctions.size >= 300) break
                    }
                }
            } else {
                val tokens = lexer.tokenize(source).tokens
                val parsed = parser.parse(tokens)
                parsed.functions.forEach { userFunctions.add(it.name) }
            }
        }

        val userSuggestions = userFunctions.sorted().map { fnName ->
            AutocompleteSuggestion(
                label = "$fnName()",
                insertText = "$fnName()",
                category = "Proyecto",
                description = "Función definida en tu proyecto"
            )
        }

        val all = userSuggestions + baseSuggestions

        if (prefix.isBlank()) {
            return "" to all.take(12)
        }

        val lowerPrefix = prefix.lowercase()
        val filtered = all.filter {
            it.label.lowercase().startsWith(lowerPrefix) ||
                it.insertText.lowercase().contains(lowerPrefix)
        }.sortedByDescending {
            it.label.lowercase().startsWith(lowerPrefix)
        }.take(12)

        return prefix to filtered
    }

    private fun extractPrefix(text: String, cursor: Int): String {
        var i = cursor - 1
        while (i >= 0) {
            val ch = text[i]
            if (ch.isLetterOrDigit() || ch == '_' || ch == '#') {
                i--
            } else {
                break
            }
        }
        return text.substring(i + 1, cursor)
    }
}
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/engine/gsc/bundler/GscBundler.kt',
    category: 'Motor GSC',
    description: 'Empaquetador y minificador multi-archivo .gsc.',
    content: `package com.t6gsc.studio.engine.gsc.bundler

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
                        .replace(Regex("\\\\s+"), " ")
                        .replace("/", "\\\\")
                        .lowercase()
                    orderedIncludes.putIfAbsent(normalized, trimmed.replace("/", "\\\\"))
                } else {
                    bodyBuilder.append(rawLine).append('\\n')
                }
            }

            bodies.add(file.name to bodyBuilder.toString().trim())
        }

        val finalBuilder = StringBuilder()

        if (!minify) {
            finalBuilder.append("// ============================================================\\n")
            finalBuilder.append("// T6 GSC Studio - Paquete compilado (\${selected.size} archivos)\\n")
            finalBuilder.append("// ============================================================\\n\\n")
        }

        for (inc in orderedIncludes.values) {
            finalBuilder.append(inc).append('\\n')
        }
        if (orderedIncludes.isNotEmpty()) {
            finalBuilder.append('\\n')
        }

        for ((name, body) in bodies) {
            if (body.isBlank()) continue
            if (minify) {
                finalBuilder.append(minifyCode(body)).append('\\n')
            } else {
                finalBuilder.append("// --- Archivo: $name ---\\n")
                finalBuilder.append(body).append("\\n\\n")
            }
        }

        val output = finalBuilder.toString().trim() + "\\n"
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
                if (sb.isNotEmpty() && sb.last() != '\\n') sb.append('\\n')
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
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/engine/gsc/binary/T6GscObjInspector.kt',
    category: 'Motor GSC',
    description: 'Inspector de cabeceras binarias T6 GSC_OBJ y ScriptFile estilo gsc-tool.',
    content: `package com.t6gsc.studio.engine.gsc.binary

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
                summaryText = "\${parts.joinToString(" · ")}. Descompila con: gsc-tool -m decomp -g t6 -s pc $fileName"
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
                summaryText = "Contenedor GSC\\\\0 ScriptFile ($fileName) · comp=$compressedLen B · raw=$uncompressedLen B · bytecode=$bytecodeLen B. Descompila con: gsc-tool -m decomp -g t6 -s pc $fileName"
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
            summaryText = "'$fileName' es código fuente GSC legible (\${bytes.size} B)."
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
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/engine/gsc/bundler/GscAsmGenerator.kt',
    category: 'Motor GSC',
    description: 'Generador de ensamblador intermedio .gscasm compatible con xensik/gsc-tool.',
    content: `package com.t6gsc.studio.engine.gsc.bundler

import com.t6gsc.studio.data.model.GscFile
import com.t6gsc.studio.engine.gsc.lexer.GscLexer
import com.t6gsc.studio.engine.gsc.lexer.GscToken
import com.t6gsc.studio.engine.gsc.lexer.GscTokenType
import com.t6gsc.studio.engine.gsc.parser.GscCallKind
import com.t6gsc.studio.engine.gsc.parser.GscFunctionDecl
import com.t6gsc.studio.engine.gsc.parser.GscParser
import com.t6gsc.studio.engine.gsc.validator.T6BuiltinRegistry

data class GscAsmResult(
    val asmCode: String,
    val functionCount: Int,
    val includeCount: Int,
    val animtreeCount: Int
)

class GscAsmGenerator(
    private val lexer: GscLexer = GscLexer(),
    private val parser: GscParser = GscParser()
) {

    private data class ParsedAsmModule(
        val fileName: String,
        val functions: List<GscFunctionDecl>,
        val tokens: List<GscToken>
    )

    fun generate(files: List<GscFile>, outputName: String = "mi_menu.gsc"): GscAsmResult {
        val selected = files.filter { it.includeInBundle }
            .sortedByDescending { it.isEntryPoint }

        if (selected.isEmpty()) {
            return GscAsmResult(
                asmCode = "; Selecciona al menos un archivo para generar el IR .gscasm\\n",
                functionCount = 0,
                includeCount = 0,
                animtreeCount = 0
            )
        }

        val includes = linkedMapOf<String, String>()
        val animtrees = linkedSetOf<String>()
        val modules = mutableListOf<ParsedAsmModule>()

        for (file in selected) {
            val lex = lexer.tokenize(file.content)
            val parsed = parser.parse(lex.tokens)

            for (inc in parsed.includes) {
                val normalizedPath = inc.path.replace('/', '\\\\').trim()
                includes.putIfAbsent(normalizedPath.lowercase(), normalizedPath)
            }
            for (anim in parsed.animtrees) {
                animtrees.add(anim.name)
            }

            val cleanTokens = lex.tokens.filter {
                it.type != GscTokenType.COMMENT_LINE &&
                    it.type != GscTokenType.COMMENT_BLOCK &&
                    it.type != GscTokenType.COMMENT_DEV &&
                    it.type != GscTokenType.EOF
            }
            modules.add(ParsedAsmModule(file.name, parsed.functions, cleanTokens))
        }

        val lines = mutableListOf<String>()
        lines.add("; ================================================================")
        lines.add("; T6 GSC Studio - Representacion Intermedia (.gscasm)")
        lines.add("; Compatible con convencion xensik/gsc-tool (-g t6 -s pc)")
        lines.add("; Script destino: $outputName")
        lines.add("; ================================================================")
        lines.add("")

        for (inc in includes.values) {
            lines.add("%include $inc;")
        }
        for (anim in animtrees) {
            lines.add("%animtree \\"$anim\\";")
        }
        if (includes.isNotEmpty() || animtrees.isNotEmpty()) {
            lines.add("")
        }

        var totalFunctions = 0

        for (module in modules) {
            if (module.functions.isEmpty()) continue
            lines.add("; --- Modulo fuente: \${module.fileName} ---")

            for (fn in module.functions) {
                totalFunctions++
                lines.add("sub_\${fn.name}(\${fn.params.joinToString(", ")})")
                lines.add("{")

                if (fn.params.isEmpty()) {
                    lines.add("    OP_CheckClearParams")
                } else {
                    lines.add("    OP_CreateLocalVariables \${fn.params.joinToString(", ")}")
                }

                val fnTokens = module.tokens.filter {
                    it.line >= fn.line && it.line <= fn.endLine && it.type != GscTokenType.NEWLINE
                }

                var hasExplicitReturn = false
                for (i in fnTokens.indices) {
                    val tk = fnTokens[i]
                    if (tk.type == GscTokenType.ISTRING) {
                        lines.add("    OP_GetIString \${tk.lexeme}")
                    } else if (tk.type == GscTokenType.KEYWORD) {
                        when (tk.lexeme.lowercase()) {
                            "wait" -> {
                                val next = fnTokens.getOrNull(i + 1)
                                lines.add("    OP_GetFloat \${next?.lexeme ?: "0.05"}")
                                lines.add("    OP_Wait")
                            }
                            "waittill" -> lines.add("    OP_Waittill")
                            "waittillframeend" -> lines.add("    OP_WaittillFrameEnd")
                            "endon" -> lines.add("    OP_EndOn")
                            "notify" -> lines.add("    OP_Notify")
                            "return" -> hasExplicitReturn = true
                        }
                    }
                }

                for (call in fn.calls) {
                    val isBuiltin = call.name.lowercase() in T6BuiltinRegistry.engineBuiltins
                    when (call.callKind) {
                        GscCallKind.POINTER -> lines.add("    OP_GetLocalFunction ::\${call.name}")
                        GscCallKind.NAMESPACE -> {
                            val ns = call.namespace.orEmpty()
                            val op = if (call.isThreaded) "OP_ScriptFarThreadCall" else "OP_ScriptFarFunctionCall"
                            lines.add("    $op $ns::\${call.name}")
                        }
                        GscCallKind.THREAD -> lines.add("    OP_ScriptThreadCall \${call.name}")
                        GscCallKind.METHOD -> {
                            val op = if (isBuiltin) "OP_CallBuiltinMethod" else "OP_ScriptMethodCall"
                            lines.add("    $op \${call.name}")
                        }
                        GscCallKind.FUNCTION -> {
                            val op = if (isBuiltin) "OP_CallBuiltin" else "OP_ScriptFunctionCall"
                            lines.add("    $op \${call.name}")
                        }
                    }
                }

                lines.add(if (hasExplicitReturn) "    OP_Return" else "    OP_End")
                lines.add("}")
                lines.add("")
            }
        }

        return GscAsmResult(
            asmCode = lines.joinToString("\\n").trimEnd() + "\\n",
            functionCount = totalFunctions,
            includeCount = includes.size,
            animtreeCount = animtrees.size
        )
    }
}
`,
  },
  {
    path: 'app/src/main/kotlin/com/t6gsc/studio/engine/gsc/nativecompiler/T6NativeCompiler.kt',
    category: 'Motor GSC',
    description: 'Wrapper seguro Kotlin sobre JNI para compilar, descompilar y desensamblar GSC_OBJ T6 nativo.',
    content: `package com.t6gsc.studio.engine.gsc.nativecompiler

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
        }.replace('\\\\', '/')
        return if ('/' in clean) {
            clean
        } else {
            "\${gameMode.plutoniumSubfolder}/$clean"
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
                    "El compilador nativo xensik/gsc-tool no está disponible en esta compilación (\${engineVersion()})."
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
                    "El descompilador nativo xensik/gsc-tool no está disponible (\${engineVersion()})."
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
                    "El desensamblador nativo xensik/gsc-tool no está disponible (\${engineVersion()})."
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
`,
  },
];
