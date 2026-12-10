package com.t6gsc.studio.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

object T6Colors {
    val Background = Color(0xFF0E1116)
    val Surface = Color(0xFF161B22)
    val EditorBg = Color(0xFF0A0D12)
    val Border = Color(0xFF28303D)
    val PrimaryOrange = Color(0xFFFF6D00)
    val AccentCyan = Color(0xFF00E5FF)
    val TextPrimary = Color(0xFFE6EDF3)
    val TextMuted = Color(0xFF8B949E)
    val ErrorRed = Color(0xFFFF5252)
    val WarningAmber = Color(0xFFFFB300)
    val SuccessGreen = Color(0xFF00E676)

    val SynKeyword = Color(0xFFFF7B72)
    val SynDirective = Color(0xFFFFA657)
    val SynString = Color(0xFFA5D6FF)
    val SynNumber = Color(0xFF79C0FF)
    val SynComment = Color(0xFF6E7681)
    val SynFunction = Color(0xFFD2A8FF)
    val SynOperator = Color(0xFF00E5FF)
}

private val T6DarkScheme = darkColorScheme(
    primary = T6Colors.PrimaryOrange,
    secondary = T6Colors.AccentCyan,
    background = T6Colors.Background,
    surface = T6Colors.Surface,
    onPrimary = Color.Black,
    onSecondary = Color.Black,
    onBackground = T6Colors.TextPrimary,
    onSurface = T6Colors.TextPrimary,
    error = T6Colors.ErrorRed
)

@Composable
fun T6GscStudioTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = T6DarkScheme,
        content = content
    )
}
