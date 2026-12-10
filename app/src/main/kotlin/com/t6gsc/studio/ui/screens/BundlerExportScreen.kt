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
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.FolderOpen
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.t6gsc.studio.data.model.T6ClientTarget
import com.t6gsc.studio.data.model.T6GameMode
import com.t6gsc.studio.engine.gsc.validator.T6BuiltinRegistry
import com.t6gsc.studio.ui.theme.T6Colors
import com.t6gsc.studio.ui.viewmodel.StudioUiState
import com.t6gsc.studio.ui.viewmodel.StudioViewModel

@Composable
fun BundlerExportScreen(
    state: StudioUiState,
    viewModel: StudioViewModel
) {
    val context = LocalContext.current
    val clipboard = LocalClipboardManager.current
    val scrollState = rememberScrollState()
    val cleanFileName = state.bundleOutputName.trim().ifEmpty { "mi_menu.gsc" }.let {
        if (it.endsWith(".gsc", ignoreCase = true)) it else "$it.gsc"
    }
    val isProtectedOutput = T6BuiltinRegistry.isProtectedBaseScript(cleanFileName)
    val termuxCmd = "gsc-tool -m comp -g t6 -s pc $cleanFileName"

    val folderPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocumentTree()
    ) { uri ->
        if (uri != null) {
            viewModel.setExportFolder(context, uri)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(T6Colors.Background)
            .verticalScroll(scrollState)
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(
            text = "Empaquetador y Exportación T6",
            color = T6Colors.TextPrimary,
            fontSize = 18.sp,
            fontWeight = FontWeight.Bold
        )

        Text(text = "Cliente destino:", color = T6Colors.TextMuted, fontSize = 12.sp)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            T6ClientTarget.entries.forEach { target ->
                FilterChip(
                    selected = state.clientTarget == target,
                    onClick = { viewModel.setClientTarget(target) },
                    label = { Text(target.label, fontSize = 11.sp) }
                )
            }
        }

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            T6GameMode.entries.forEach { mode ->
                FilterChip(
                    selected = state.project.gameMode == mode,
                    onClick = { viewModel.setGameMode(mode) },
                    label = { Text(mode.label, fontSize = 12.sp) }
                )
            }
        }

        Surface(
            shape = RoundedCornerShape(10.dp),
            color = T6Colors.Surface,
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, T6Colors.Border, RoundedCornerShape(10.dp))
        ) {
            Column(modifier = Modifier.padding(12.dp)) {
                Text(
                    text = "Archivos incluidos en el .gsc final:",
                    color = T6Colors.TextPrimary,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 13.sp
                )
                Spacer(modifier = Modifier.height(6.dp))
                state.project.files.forEach { file ->
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Checkbox(
                            checked = file.includeInBundle,
                            onCheckedChange = { viewModel.toggleFileInBundle(file.id) }
                        )
                        Text(
                            text = file.name + if (file.isEntryPoint) " (Principal)" else "",
                            color = T6Colors.TextPrimary,
                            fontFamily = FontFamily.Monospace,
                            fontSize = 13.sp
                        )
                    }
                }
            }
        }

        Surface(
            shape = RoundedCornerShape(10.dp),
            color = T6Colors.Surface,
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, T6Colors.Border, RoundedCornerShape(10.dp))
        ) {
            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Minificar código",
                            color = T6Colors.TextPrimary,
                            fontWeight = FontWeight.SemiBold
                        )
                        Text(
                            text = "Elimina comentarios y espacios extra manteniendo strings e #include.",
                            color = T6Colors.TextMuted,
                            fontSize = 11.sp
                        )
                    }
                    Switch(
                        checked = state.bundleMinify,
                        onCheckedChange = { viewModel.setBundleMinify(it) }
                    )
                }

                OutlinedTextField(
                    value = state.bundleOutputName,
                    onValueChange = { viewModel.setBundleOutputName(it) },
                    label = { Text("Nombre del archivo final (.gsc)") },
                    isError = isProtectedOutput,
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )

                if (isProtectedOutput) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(T6Colors.ErrorRed.copy(alpha = 0.14f), RoundedCornerShape(8.dp))
                            .border(1.dp, T6Colors.ErrorRed.copy(alpha = 0.5f), RoundedCornerShape(8.dp))
                            .padding(10.dp)
                    ) {
                        Icon(Icons.Default.Warning, contentDescription = null, tint = T6Colors.ErrorRed, modifier = Modifier.size(18.dp))
                        Text(
                            text = "No sobrescribas '$cleanFileName' (como _hud_util.gsc); provoca 'opcode 83' en T6Requiem. Usa un nombre propio como mi_menu.gsc.",
                            color = T6Colors.ErrorRed,
                            fontSize = 11.sp
                        )
                    }
                }

                Text(
                    text = "Tamaño: ${state.bundleResult.originalCharCount} -> ${state.bundleResult.finalCharCount} bytes • ${state.bundleResult.uniqueIncludesCount} #includes únicos",
                    color = T6Colors.AccentCyan,
                    fontSize = 11.sp
                )
            }
        }

        Surface(
            shape = RoundedCornerShape(10.dp),
            color = T6Colors.Surface,
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, T6Colors.Border, RoundedCornerShape(10.dp))
        ) {
            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "Carpeta destino: ${state.exportFolderName ?: "Ninguna seleccionada"}",
                    color = T6Colors.TextPrimary,
                    fontSize = 13.sp
                )

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    OutlinedButton(
                        onClick = { folderPickerLauncher.launch(null) },
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.FolderOpen, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Elegir carpeta")
                    }

                    Button(
                        onClick = { viewModel.exportBundledGsc(context) },
                        colors = ButtonDefaults.buttonColors(containerColor = T6Colors.PrimaryOrange),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.Download, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Exportar .gsc")
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    OutlinedButton(
                        onClick = { viewModel.exportToGameStructure(context) },
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.FolderOpen, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("En ${state.project.gameMode.plutoniumSubfolder}", fontSize = 11.sp)
                    }

                    Button(
                        onClick = { viewModel.exportModZip(context) },
                        colors = ButtonDefaults.buttonColors(containerColor = T6Colors.AccentCyan),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.Inventory2, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Mod T6 (.zip)", fontSize = 11.sp)
                    }
                }

                Text(
                    text = "Ruta en ${state.clientTarget.label}: ${state.clientTarget.targetFolder(state.project.gameMode)}",
                    color = T6Colors.TextMuted,
                    fontSize = 11.sp
                )

                if (state.clientTarget == T6ClientTarget.T6_REQUIEM) {
                    Column(
                        verticalArrangement = Arrangement.spacedBy(4.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(T6Colors.EditorBg, RoundedCornerShape(8.dp))
                            .border(1.dp, T6Colors.Border, RoundedCornerShape(8.dp))
                            .padding(10.dp)
                    ) {
                        Text(
                            text = "T6Requiem 2.4.1 (evitar opcode 83): compila el .gsc en Termux antes de copiarlo y evita fast_restart.",
                            color = T6Colors.WarningAmber,
                            fontSize = 11.sp
                        )
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = termuxCmd,
                                color = T6Colors.AccentCyan,
                                fontFamily = FontFamily.Monospace,
                                fontSize = 11.sp,
                                modifier = Modifier.weight(1f)
                            )
                            IconButton(
                                onClick = { clipboard.setText(AnnotatedString(termuxCmd)) },
                                modifier = Modifier.size(28.dp)
                            ) {
                                Icon(Icons.Default.ContentCopy, contentDescription = "Copiar comando", tint = T6Colors.TextPrimary, modifier = Modifier.size(16.dp))
                            }
                        }
                    }
                }
            }
        }

        Text(
            text = "Vista previa del .gsc empaquetado:",
            color = T6Colors.TextMuted,
            fontSize = 12.sp
        )

        Surface(
            shape = RoundedCornerShape(8.dp),
            color = T6Colors.EditorBg,
            modifier = Modifier
                .fillMaxWidth()
                .height(240.dp)
                .border(1.dp, T6Colors.Border, RoundedCornerShape(8.dp))
        ) {
            val previewVScroll = rememberScrollState()
            val previewHScroll = rememberScrollState()
            Text(
                text = state.bundleResult.outputCode.ifBlank { "// Sin contenido para mostrar" },
                color = T6Colors.TextPrimary,
                fontFamily = FontFamily.Monospace,
                fontSize = 11.sp,
                modifier = Modifier
                    .padding(10.dp)
                    .verticalScroll(previewVScroll)
                    .horizontalScroll(previewHScroll)
            )
        }
    }
}
