package com.t6gsc.studio.engine.gsc.parser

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
                    message = "Delimitador '${unclosed.symbol}' sin cerrar.",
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
                    message = "Se encontró '$closingSymbol' pero estaba abierto '${top.symbol}' en línea ${top.line}.",
                    line = token.line,
                    column = token.column,
                    suggestion = "Revisa el cierre de '${top.symbol}' en línea ${top.line}, columna ${top.column}."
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
                    suggestion = "Ejemplo: #include maps\\mp\\_utility;"
                )
            )
        } else {
            includes.add(GscInclude(path, directive.line, directive.column, usesForwardSlash))
            if (usesForwardSlash) {
                issues.add(
                    GscSyntaxIssue(
                        code = "INCLUDE_FORWARD_SLASH",
                        message = "La ruta '#include $path' usa '/' en lugar de '\\'.",
                        line = directive.line,
                        column = directive.column,
                        suggestion = "En T6 GSC se recomienda usar barra invertida: ${path.replace('/', '\\')}",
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
                animtreeName = t.lexeme.removePrefix("\"").removeSuffix("\"")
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
                    suggestion = "Ejemplo: #using_animtree(\"generic_human\");"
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
                            message = "Falta ';' después de '${current.lexeme}'.",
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
                        message = "Posible ';' faltante al final de la línea (cerca de '${current.lexeme}').",
                        line = current.line,
                        column = current.column + current.lexeme.length,
                        suggestion = "Agrega ';' al final de la línea ${current.line}."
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
