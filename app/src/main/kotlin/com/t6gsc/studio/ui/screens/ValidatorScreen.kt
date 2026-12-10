package com.t6gsc.studio.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Error
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.t6gsc.studio.engine.gsc.validator.IssueSeverity
import com.t6gsc.studio.ui.theme.T6Colors
import com.t6gsc.studio.ui.viewmodel.StudioUiState
import com.t6gsc.studio.ui.viewmodel.StudioViewModel

@Composable
fun ValidatorScreen(
    state: StudioUiState,
    viewModel: StudioViewModel
) {
    val issues = state.allIssues
    val totalFunctions = state.reportsByFile.values.sumOf { it.parseResult.functions.size }
    val totalIncludes = state.reportsByFile.values.sumOf { it.parseResult.includes.size }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(T6Colors.Background)
            .padding(12.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text(
                    text = "Diagnóstico GSC (T6)",
                    color = T6Colors.TextPrimary,
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "$totalFunctions funciones • $totalIncludes includes en proyecto",
                    color = T6Colors.TextMuted,
                    fontSize = 12.sp
                )
            }

            Button(
                onClick = { viewModel.revalidateProject() },
                colors = ButtonDefaults.buttonColors(containerColor = T6Colors.PrimaryOrange)
            ) {
                Icon(Icons.Default.PlayArrow, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.width(4.dp))
                Text("Validar")
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            SummaryBadge(
                title = "Errores",
                count = state.totalErrors,
                color = if (state.totalErrors > 0) T6Colors.ErrorRed else T6Colors.SuccessGreen,
                modifier = Modifier.weight(1f)
            )
            SummaryBadge(
                title = "Advertencias",
                count = state.totalWarnings,
                color = if (state.totalWarnings > 0) T6Colors.WarningAmber else T6Colors.AccentCyan,
                modifier = Modifier.weight(1f)
            )
        }

        Spacer(modifier = Modifier.height(12.dp))

        if (issues.isEmpty()) {
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = T6Colors.Surface,
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, T6Colors.SuccessGreen.copy(alpha = 0.5f), RoundedCornerShape(12.dp))
            ) {
                Column(
                    modifier = Modifier.padding(24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Icon(
                        imageVector = Icons.Default.CheckCircle,
                        contentDescription = null,
                        tint = T6Colors.SuccessGreen,
                        modifier = Modifier.size(44.dp)
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "¡Todo limpio! No se detectaron errores ni faltantes.",
                        color = T6Colors.TextPrimary,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        text = "Tu mod menú está listo para empaquetarse.",
                        color = T6Colors.TextMuted,
                        fontSize = 12.sp
                    )
                }
            }
        } else {
            LazyColumn(
                verticalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.fillMaxSize()
            ) {
                items(issues) { issue ->
                    val isError = issue.severity == IssueSeverity.ERROR
                    val accent = if (isError) T6Colors.ErrorRed else T6Colors.WarningAmber

                    Surface(
                        shape = RoundedCornerShape(10.dp),
                        color = T6Colors.Surface,
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(1.dp, accent.copy(alpha = 0.45f), RoundedCornerShape(10.dp))
                            .clickable { viewModel.jumpToIssue(issue) }
                    ) {
                        Column(modifier = Modifier.padding(12.dp)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(
                                        imageVector = if (isError) Icons.Default.Error else Icons.Default.Warning,
                                        contentDescription = null,
                                        tint = accent,
                                        modifier = Modifier.size(18.dp)
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(
                                        text = "${issue.fileName} • Línea ${issue.line}, Col ${issue.column}",
                                        color = accent,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold,
                                        fontFamily = FontFamily.Monospace
                                    )
                                }
                                Text(
                                    text = "Ir ->",
                                    color = T6Colors.AccentCyan,
                                    fontSize = 11.sp
                                )
                            }

                            Spacer(modifier = Modifier.height(6.dp))
                            Text(
                                text = issue.message,
                                color = T6Colors.TextPrimary,
                                fontSize = 13.sp
                            )

                            if (!issue.suggestion.isNullOrBlank()) {
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(
                                    text = "Sugerencia: ${issue.suggestion}",
                                    color = T6Colors.TextMuted,
                                    fontSize = 12.sp
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SummaryBadge(
    title: String,
    count: Int,
    color: androidx.compose.ui.graphics.Color,
    modifier: Modifier = Modifier
) {
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = T6Colors.Surface,
        modifier = modifier.border(1.dp, color.copy(alpha = 0.5f), RoundedCornerShape(10.dp))
    ) {
        Column(modifier = Modifier.padding(12.dp)) {
            Text(text = title, color = T6Colors.TextMuted, fontSize = 12.sp)
            Text(
                text = count.toString(),
                color = color,
                fontSize = 22.sp,
                fontWeight = FontWeight.Bold
            )
        }
    }
}
