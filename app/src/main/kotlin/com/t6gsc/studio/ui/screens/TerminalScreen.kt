package com.t6gsc.studio.ui.screens

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.Code
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.FileOpen
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.t6gsc.studio.ui.theme.T6Colors
import com.t6gsc.studio.ui.viewmodel.StudioUiState
import com.t6gsc.studio.ui.viewmodel.StudioViewModel
import com.t6gsc.studio.ui.viewmodel.TerminalLogKind

@Composable
fun TerminalScreen(
    state: StudioUiState,
    viewModel: StudioViewModel,
    onOpenEditor: () -> Unit
) {
    val context = LocalContext.current
    val listState = rememberLazyListState()
    var selectedTarget by remember(state.project.files) {
        mutableStateOf(state.activeFile?.name ?: state.project.files.firstOrNull()?.name ?: "mi_menu.gsc")
    }

    val uploadLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            viewModel.importFileToTerminal(context, uri)
        }
    }

    val folderPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocumentTree()
    ) { uri ->
        if (uri != null) {
            viewModel.setExportFolder(context, uri)
        }
    }

    LaunchedEffect(state.terminalLogs.size) {
        if (state.terminalLogs.isNotEmpty()) {
            listState.animateScrollToItem(state.terminalLogs.lastIndex)
        }
    }

    val subfolder = state.project.gameMode.plutoniumSubfolder

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(T6Colors.Background)
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Terminal gsc-tool (Sin Termux)",
                    color = T6Colors.TextPrimary,
                    fontSize = 17.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = if (state.nativeCompilerAvailable) {
                        "Motor activo: ${state.nativeEngineVersion}"
                    } else {
                        "Modo inspección (compila APK con NDK para descompilar en Android)"
                    },
                    color = if (state.nativeCompilerAvailable) T6Colors.SuccessGreen else T6Colors.WarningAmber,
                    fontSize = 11.sp
                )
            }

            IconButtonCompact(
                onClick = { viewModel.clearTerminalLogs() }
            )
        }

        LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            items(state.project.files, key = { it.id }) { file ->
                FilterChip(
                    selected = selectedTarget == file.name,
                    onClick = {
                        selectedTarget = file.name
                        viewModel.setTerminalCommand("gsc-tool -m decomp -g t6 -s pc ${file.name}")
                    },
                    label = {
                        Text(
                            text = file.relativePath ?: file.name,
                            fontFamily = FontFamily.Monospace,
                            fontSize = 11.sp
                        )
                    }
                )
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            OutlinedButton(onClick = { uploadLauncher.launch(arrayOf("*/*")) }) {
                Icon(Icons.Default.FileOpen, contentDescription = null, tint = T6Colors.AccentCyan, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text("Subir .gsc / .txt", fontSize = 11.sp)
            }
            Button(
                onClick = {
                    val cmd = "gsc-tool -m decomp -g t6 -s pc $selectedTarget"
                    viewModel.setTerminalCommand(cmd)
                    viewModel.executeTerminalCommand(cmd)
                },
                colors = ButtonDefaults.buttonColors(containerColor = T6Colors.PrimaryOrange, contentColor = Color.Black)
            ) {
                Text("Descompilar", fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
            }
            Button(
                onClick = {
                    val path = if ('/' in selectedTarget) selectedTarget else "$subfolder/$selectedTarget"
                    val cmd = "gsc-tool -m comp -g t6 -s pc $path"
                    viewModel.setTerminalCommand(cmd)
                    viewModel.executeTerminalCommand(cmd)
                },
                colors = ButtonDefaults.buttonColors(containerColor = T6Colors.AccentCyan, contentColor = Color.Black)
            ) {
                Text("Compilar", fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
            }
            OutlinedButton(
                onClick = {
                    val cmd = "gsc-tool -m disasm -g t6 -s pc $selectedTarget"
                    viewModel.setTerminalCommand(cmd)
                    viewModel.executeTerminalCommand(cmd)
                }
            ) {
                Text("Desensamblar", fontSize = 11.sp)
            }
            OutlinedButton(
                onClick = {
                    val cmd = "inspect $selectedTarget"
                    viewModel.setTerminalCommand(cmd)
                    viewModel.executeTerminalCommand(cmd)
                }
            ) {
                Icon(Icons.Default.Build, contentDescription = null, modifier = Modifier.size(15.dp))
                Spacer(modifier = Modifier.width(4.dp))
                Text("Inspeccionar", fontSize = 11.sp)
            }
        }

        Surface(
            shape = RoundedCornerShape(10.dp),
            color = T6Colors.EditorBg,
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .border(1.dp, T6Colors.Border, RoundedCornerShape(10.dp))
        ) {
            if (state.terminalLogs.isEmpty()) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    verticalArrangement = Arrangement.Center
                ) {
                    Text(
                        text = "Terminal limpia. Escribe 'help' o sube un archivo .gsc.",
                        color = T6Colors.TextMuted,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 12.sp
                    )
                }
            } else {
                LazyColumn(
                    state = listState,
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(10.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(state.terminalLogs, key = { it.id }) { entry ->
                        val tint = when (entry.kind) {
                            TerminalLogKind.COMMAND -> T6Colors.AccentCyan
                            TerminalLogKind.SUCCESS -> T6Colors.SuccessGreen
                            TerminalLogKind.ERROR -> T6Colors.ErrorRed
                            TerminalLogKind.INFO -> T6Colors.WarningAmber
                            TerminalLogKind.OUTPUT -> T6Colors.TextPrimary
                        }
                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text(
                                text = entry.text,
                                color = tint,
                                fontFamily = FontFamily.Monospace,
                                fontSize = 11.sp,
                                fontWeight = if (entry.kind == TerminalLogKind.COMMAND) FontWeight.Bold else FontWeight.Normal
                            )
                            val outBytes = entry.outputBytes
                            val outName = entry.outputName
                            if (outBytes != null && outName != null) {
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    val fileId = entry.targetFileId
                                    if (fileId != null) {
                                        Button(
                                            onClick = {
                                                viewModel.selectFile(fileId)
                                                onOpenEditor()
                                            },
                                            colors = ButtonDefaults.buttonColors(
                                                containerColor = T6Colors.PrimaryOrange,
                                                contentColor = Color.Black
                                            )
                                        ) {
                                            Icon(Icons.Default.Code, contentDescription = null, modifier = Modifier.size(15.dp))
                                            Spacer(modifier = Modifier.width(4.dp))
                                            Text("Abrir en Editor", fontSize = 11.sp)
                                        }
                                    }
                                    OutlinedButton(
                                        onClick = {
                                            if (state.exportFolderUri == null) {
                                                folderPickerLauncher.launch(null)
                                            } else {
                                                viewModel.saveTerminalOutputBytes(context, outName, outBytes)
                                            }
                                        }
                                    ) {
                                        Icon(Icons.Default.Download, contentDescription = null, modifier = Modifier.size(15.dp))
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text(
                                            text = if (state.exportFolderUri == null) "Elegir carpeta y guardar" else "Guardar $outName",
                                            fontSize = 11.sp
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            OutlinedTextField(
                value = state.terminalCommand,
                onValueChange = { viewModel.setTerminalCommand(it) },
                placeholder = { Text("gsc-tool -m decomp -g t6 -s pc archivo.gsc", fontSize = 11.sp) },
                singleLine = true,
                modifier = Modifier.weight(1f)
            )
            Button(
                onClick = { viewModel.executeTerminalCommand(state.terminalCommand) },
                colors = ButtonDefaults.buttonColors(containerColor = T6Colors.SuccessGreen, contentColor = Color.Black)
            ) {
                Icon(Icons.Default.PlayArrow, contentDescription = "Ejecutar", modifier = Modifier.size(18.dp))
            }
        }
    }
}

@Composable
private fun IconButtonCompact(onClick: () -> Unit) {
    TextButton(onClick = onClick) {
        Icon(
            imageVector = Icons.Default.Delete,
            contentDescription = "Limpiar terminal",
            tint = T6Colors.TextMuted,
            modifier = Modifier.size(16.dp)
        )
        Spacer(modifier = Modifier.width(4.dp))
        Text("Limpiar", color = T6Colors.TextMuted, fontSize = 11.sp)
    }
}
