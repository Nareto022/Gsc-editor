package com.t6gsc.studio.ui.components

import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.OffsetMapping
import androidx.compose.ui.text.input.TransformedText
import androidx.compose.ui.text.input.VisualTransformation
import com.t6gsc.studio.engine.gsc.lexer.GscLexer
import com.t6gsc.studio.engine.gsc.lexer.GscTokenType
import com.t6gsc.studio.engine.gsc.validator.T6BuiltinRegistry
import com.t6gsc.studio.ui.theme.T6Colors

class GscSyntaxVisualTransformation(
    private val lexer: GscLexer = GscLexer()
) : VisualTransformation {

    override fun filter(text: AnnotatedString): TransformedText {
        val raw = text.text
        if (raw.isEmpty() || raw.length > 50_000) {
            return TransformedText(text, OffsetMapping.Identity)
        }

        val tokens = lexer.tokenize(raw).tokens
        val builder = AnnotatedString.Builder(raw)

        for (i in tokens.indices) {
            val token = tokens[i]
            if (token.startOffset >= token.endOffset || token.endOffset > raw.length) continue

            val style = when (token.type) {
                GscTokenType.DIRECTIVE -> SpanStyle(color = T6Colors.SynDirective, fontWeight = FontWeight.Bold)
                GscTokenType.KEYWORD -> SpanStyle(color = T6Colors.SynKeyword, fontWeight = FontWeight.SemiBold)
                GscTokenType.STRING -> SpanStyle(color = T6Colors.SynString)
                GscTokenType.ISTRING -> SpanStyle(color = T6Colors.SuccessGreen)
                GscTokenType.NUMBER -> SpanStyle(color = T6Colors.SynNumber)
                GscTokenType.COMMENT_LINE,
                GscTokenType.COMMENT_BLOCK,
                GscTokenType.COMMENT_DEV -> SpanStyle(color = T6Colors.SynComment)
                GscTokenType.OPERATOR,
                GscTokenType.DOUBLE_COLON -> SpanStyle(color = T6Colors.SynOperator)
                GscTokenType.IDENTIFIER -> {
                    val next = if (i + 1 < tokens.size) tokens[i + 1] else null
                    val isFunction = next?.type == GscTokenType.LPAREN ||
                        T6BuiltinRegistry.isKnownFunction(token.lexeme)
                    if (isFunction) SpanStyle(color = T6Colors.SynFunction) else null
                }
                else -> null
            }

            if (style != null) {
                builder.addStyle(style, token.startOffset, token.endOffset)
            }
        }

        return TransformedText(builder.toAnnotatedString(), OffsetMapping.Identity)
    }
}
