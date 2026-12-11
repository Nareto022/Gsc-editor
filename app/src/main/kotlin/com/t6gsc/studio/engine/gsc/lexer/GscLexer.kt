package com.t6gsc.studio.engine.gsc.lexer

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

            if (ch == '\r') {
                val startOffset = index
                val startCol = column
                index++
                if (index < length && source[index] == '\n') {
                    index++
                }
                tokens.add(GscToken(GscTokenType.NEWLINE, "\n", line, startCol, startOffset, index))
                line++
                column = 1
                continue
            }
            if (ch == '\n') {
                tokens.add(GscToken(GscTokenType.NEWLINE, "\n", line, column, index, index + 1))
                index++
                line++
                column = 1
                continue
            }

            if (ch == ' ' || ch == '\t') {
                index++
                column++
                continue
            }

            if (ch == '/' && index + 1 < length && source[index + 1] == '/') {
                val start = index
                val startCol = column
                while (index < length && source[index] != '\n' && source[index] != '\r') {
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
                    if (source[index] == '\n') {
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
                    if (source[index] == '\n') {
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
                    if (c == '\\' && index + 1 < length) {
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
                    if (c == '\n' || c == '\r') {
                        break
                    }
                    index++
                    column++
                }
                if (!closed) {
                    errors.add(GscLexError("Cadena localizada &\"...\" sin cerrar (\")", startLine, startCol))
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
                    if (c == '\\' && index + 1 < length) {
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
                    if (c == '\n' || c == '\r') {
                        break
                    }
                    index++
                    column++
                }
                if (!closed) {
                    errors.add(GscLexError("Cadena de texto sin cerrar (\")", startLine, startCol))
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
                '\\' -> GscTokenType.BACKSLASH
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
