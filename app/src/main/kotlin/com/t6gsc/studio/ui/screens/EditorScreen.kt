package com.t6gsc.studio.ui.screens

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AutoFixHigh
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Error
import androidx.compose.material.icons.filled.FileOpen
import androidx.compose.material.icons.filled.FolderOpen
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.AssistChipDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.t6gsc.studio.engine.gsc.autocomplete.AutocompleteSuggestion
import com.t6gsc.studio.engine.gsc.templates.T6OptionKind
import com.t6gsc.studio.ui.components.GscSyntaxVisualTransformation
import com.t6gsc.studio.ui.theme.T6Colors
import com.t6gsc.studio.ui.viewmodel.StudioUiState
import com.t6gsc.studio.ui.viewmodel.StudioViewModel

@Composable
fun EditorScreen(
    state: StudioUiState,
    viewModel: StudioViewModel,
    onOpenValidator: () -> Unit
) {
    val context = LocalContext.current
    val density = LocalDensity.current

    var showNewFileDialog by remember { mutableStateOf(false) }
    var newFileName by remember { mutableStateOf("helpers.gsc") }

    var showOptionDialog by remember { mutableStateOf(false) }
    var optMenuId by remember { mutableStateOf("Principal") }
    var optLabel by remember { mutableStateOf("Super Salto") }
    var optFunc by remember { mutableStateOf("toggleSuperJump") }
    var optKind by remember { mutableStateOf(T6OptionKind.TOGGLE) }
    var optExtra by remember { mutableStateOf("") }

    val importLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenMultipleDocuments()
    ) { uris ->
        if (uris.isNotEmpty()) {
            viewModel.importMultipleGscFiles(context, uris)
        }
    }

    val mapsFolderLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocumentTree()
    ) { uri ->
        if (uri != null) {
            viewModel.importMapsFolder(context, uri)
        }
    }

    val syntaxTransform = remember { GscSyntaxVisualTransformation() }
    val verticalScroll = rememberScrollState()
    val horizontalScroll = rememberScrollState()

    LaunchedEffect(state.scrollToLineTrigger) {
        val targetLine = state.scrollToLineTrigger ?: return@LaunchedEffect
        val linePx = with(density) { 19.sp.toPx() }
        val targetScroll = ((targetLine - 3).coerceAtLeast(0) * linePx).toInt()
        verticalScroll.animateScrollTo(targetScroll)
        viewModel.consumeScrollTrigger()
    }

    val linesCount = remember(state.editorValue.text) {
        state.editorValue.text.count { it == '\n' } + 1
    }
    val isLargeFile = state.editorValue.text.length > 50_000 || linesCount > 1_500

    val activeFileReport = state.activeFile?.let { state.reportsByFile[it.name] }
    val errorLines = remember(activeFileReport) {
        activeFileReport?.issues?.map { it.line }?.toSet() ?: emptySet()
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(T6Colors.Background)
    ) {
        LazyRow(
            modifier = Modifier
                .fillMaxWidth()
                .background(T6Colors.Surface)
                .padding(horizontal = 8.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            items(state.project.files, key = { it.id }) { file ->
                val isSelected = file.id == state.activeFile?.id
                val fileErrors = state.reportsByFile[file.name]?.errorCount ?: 0

                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = if (isSelected) T6Colors.PrimaryOrange.copy(alpha = 0.2f) else T6Colors.Background,
                    modifier = Modifier
                        .border(
                            1.dp,
                            if (isSelected) T6Colors.PrimaryOrange else T6Colors.Border,
                            RoundedCornerShape(8.dp)
                        )
                        .clickable { viewModel.selectFile(file.id) }
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = file.relativePath ?: file.name,
                            color = if (isSelected) T6Colors.PrimaryOrange else T6Colors.TextPrimary,
                            fontSize = 12.sp,
                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal
                        )
                        if (fileErrors > 0) {
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = "$fileErrors",
                                color = T6Colors.ErrorRed,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                        if (state.project.files.size > 1) {
                            Spacer(modifier = Modifier.width(4.dp))
                            Icon(
                                imageVector = Icons.Default.Close,
                                contentDescription = "Eliminar archivo",
                                tint = T6Colors.TextMuted,
                                modifier = Modifier
                                    .size(14.dp)
                                    .clickable { viewModel.deleteFile(file.id) }
                            )
                        }
                    }
                }
            }

            item {
                IconButton(onClick = { showNewFileDialog = true }, modifier = Modifier.size(32.dp)) {
                    Icon(Icons.Default.Add, contentDescription = "Nuevo archivo .gsc", tint = T6Colors.AccentCyan)
                }
            }
            item {
                IconButton(
                    onClick = { importLauncher.launch(arrayOf("*/*")) },
                    modifier = Modifier.size(32.dp)
                ) {
                    Icon(Icons.Default.FileOpen, contentDescription = "Importar .gsc / .txt", tint = T6Colors.AccentCyan)
                }
            }
            item {
                IconButton(
                    onClick = { mapsFolderLauncher.launch(null) },
                    modifier = Modifier.size(32.dp)
                ) {
                    Icon(Icons.Default.FolderOpen, contentDescription = "Importar carpeta maps/", tint = T6Colors.PrimaryOrange)
                }
            }
            item {
                IconButton(onClick = { showOptionDialog = true }, modifier = Modifier.size(32.dp)) {
                    Icon(Icons.Default.AutoFixHigh, contentDescription = "Añadir opción de menú", tint = T6Colors.PrimaryOrange)
                }
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(T6Colors.EditorBg)
                .clickable { onOpenValidator() }
                .padding(horizontal = 12.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                val hasErrors = state.totalErrors > 0
                Icon(
                    imageVector = if (hasErrors) Icons.Default.Error else Icons.Default.CheckCircle,
                    contentDescription = null,
                    tint = if (hasErrors) T6Colors.ErrorRed else T6Colors.SuccessGreen,
                    modifier = Modifier.size(16.dp)
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = if (hasErrors) {
                        "${state.totalErrors} errores • ${state.totalWarnings} avisos (tocar para ver)"
                    } else if (isLargeFile) {
                        "Modo ligero ($linesCount líneas) • Tocar Empaquetar para compilar"
                    } else {
                        "Sintaxis válida • ${state.totalWarnings} avisos"
                    },
                    color = if (hasErrors) T6Colors.ErrorRed else T6Colors.SuccessGreen,
                    fontSize = 12.sp
                )
            }
            Text(
                text = state.project.gameMode.plutoniumSubfolder,
                color = T6Colors.AccentCyan,
                fontSize = 11.sp,
                fontFamily = FontFamily.Monospace
            )
        }

        if (state.suggestions.isNotEmpty()) {
            LazyRow(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(T6Colors.Surface)
                    .padding(vertical = 4.dp),
                contentPadding = PaddingValues(horizontal = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                items(state.suggestions, key = { "${it.category}_${it.label}" }) { item: AutocompleteSuggestion ->
                    AssistChip(
                        onClick = { viewModel.applySuggestion(item) },
                        label = {
                            Text(
                                text = item.label,
                                fontFamily = FontFamily.Monospace,
                                fontSize = 11.sp
                            )
                        },
                        colors = AssistChipDefaults.assistChipColors(
                            containerColor = T6Colors.Background,
                            labelColor = T6Colors.AccentCyan
                        ),
                        modifier = Modifier.height(30.dp)
                    )
                }
            }
        }

        val quickTokens = listOf("{", "}", "(", ")", ";", "\\", "::", "self ", "thread ", "wait 0.05;")
        LazyRow(
            modifier = Modifier
                .fillMaxWidth()
                .background(T6Colors.Background)
                .padding(horizontal = 8.dp, vertical = 4.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            items(quickTokens) { token ->
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = T6Colors.Surface,
                    modifier = Modifier
                        .border(1.dp, T6Colors.Border, RoundedCornerShape(6.dp))
                        .clickable { viewModel.insertQuickText(token) }
                ) {
                    Text(
                        text = token.trim(),
                        color = T6Colors.TextPrimary,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 12.sp,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                    )
                }
            }
        }

        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .background(T6Colors.EditorBg)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(verticalScroll)
                    .padding(vertical = 8.dp)
            ) {
                if (!isLargeFile) {
                    Column(
                        modifier = Modifier
                            .width(44.dp)
                            .drawBehind {
                                drawLine(
                                    color = T6Colors.Border,
                                    start = Offset(size.width, 0f),
                                    end = Offset(size.width, size.height),
                                    strokeWidth = 1.dp.toPx()
                                )
                            }
                            .padding(end = 6.dp),
                        horizontalAlignment = Alignment.End
                    ) {
                        for (lineNum in 1..linesCount) {
                            val isErrorLine = lineNum in errorLines
                            Text(
                                text = lineNum.toString(),
                                color = if (isErrorLine) T6Colors.ErrorRed else T6Colors.TextMuted,
                                fontFamily = FontFamily.Monospace,
                                fontSize = 13.sp,
                                lineHeight = 19.sp,
                                fontWeight = if (isErrorLine) FontWeight.Bold else FontWeight.Normal
                            )
                        }
                    }
                }

                Box(
                    modifier = Modifier
                        .weight(1f)
                        .horizontalScroll(horizontalScroll)
                        .padding(horizontal = 10.dp)
                ) {
                    BasicTextField(
                        value = state.editorValue,
                        onValueChange = { viewModel.onCodeChanged(it) },
                        visualTransformation = syntaxTransform,
                        cursorBrush = SolidColor(T6Colors.PrimaryOrange),
                        textStyle = TextStyle(
                            color = T6Colors.TextPrimary,
                            fontFamily = FontFamily.Monospace,
                            fontSize = 13.sp,
                            lineHeight = 19.sp
                        ),
                        modifier = Modifier.widthIn(min = 600.dp)
                    )
                }
            }
        }
    }

    if (showNewFileDialog) {
        AlertDialog(
            onDismissRequest = { showNewFileDialog = false },
            title = { Text("Nuevo archivo .gsc") },
            text = {
                OutlinedTextField(
                    value = newFileName,
                    onValueChange = { newFileName = it },
                    label = { Text("Nombre del archivo") },
                    singleLine = true
                )
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        viewModel.addNewFile(newFileName)
                        showNewFileDialog = false
                    }
                ) {
                    Text("Crear")
                }
            },
            dismissButton = {
                TextButton(onClick = { showNewFileDialog = false }) { Text("Cancelar") }
            }
        )
    }

    if (showOptionDialog) {
        AlertDialog(
            onDismissRequest = { showOptionDialog = false },
            title = { Text("Añadir Opción al Mod Menú") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = optMenuId,
                        onValueChange = { optMenuId = it },
                        label = { Text("ID del Submenú (ej. Principal)") },
                        singleLine = true
                    )
                    OutlinedTextField(
                        value = optLabel,
                        onValueChange = { optLabel = it },
                        label = { Text("Texto visible en menú") },
                        singleLine = true
                    )
                    OutlinedTextField(
                        value = optFunc,
                        onValueChange = { optFunc = it },
                        label = { Text("Nombre de función GSC") },
                        singleLine = true
                    )
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        items(T6OptionKind.entries) { kind ->
                            FilterChip(
                                selected = optKind == kind,
                                onClick = { optKind = kind },
                                label = { Text(kind.title, fontSize = 11.sp) }
                            )
                        }
                    }
                    if (optKind == T6OptionKind.WEAPON || optKind == T6OptionKind.DVAR) {
                        OutlinedTextField(
                            value = optExtra,
                            onValueChange = { optExtra = it },
                            label = {
                                Text(if (optKind == T6OptionKind.WEAPON) "Código arma (ej. an94_mp)" else "Nombre DVAR (ej. g_speed)")
                            },
                            singleLine = true
                        )
                    }
                }
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        viewModel.insertGeneratedOption(optMenuId, optLabel, optFunc, optKind, optExtra)
                        showOptionDialog = false
                    }
                ) {
                    Text("Insertar")
                }
            },
            dismissButton = {
                TextButton(onClick = { showOptionDialog = false }) { Text("Cancelar") }
            }
        )
    }
}
