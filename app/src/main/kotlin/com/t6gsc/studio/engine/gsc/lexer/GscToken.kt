package com.t6gsc.studio.engine.gsc.lexer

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
