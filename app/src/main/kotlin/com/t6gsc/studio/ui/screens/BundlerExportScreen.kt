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
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Code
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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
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
    viewModel: StudioViewModel,
    onOpenTerminal: () -> Unit = {}
) {
    val context = LocalContext.current
    val clipboard = LocalClipboardManager.current
    val scrollState = rememberScrollState()
    var previewAsm by remember { mutableStateOf(false) }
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

    val mapsFolderLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocumentTree()
    ) { uri ->
        if (uri != null) {
            viewModel.importMapsFolder(context, uri)
        }
    }

    val multiFileImportLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenMultipleDocuments()
    ) { uris ->
        if (uris.isNotEmpty()) {
            viewModel.importMultipleGscFiles(context, uris)
        }
    }

    val hasMapsPack = state.project.files.any {
        it.relativePath != null || T6BuiltinRegistry.isProtectedBaseScript(it.name)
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
            text = "Empaquetador y Compilador T6",
            color = T6Colors.TextPrimary,
            fontSize = 18.sp,
            fontWeight = FontWeight.Bold
        )

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            OutlinedButton(
                onClick = { multiFileImportLauncher.launch(arrayOf("*/*")) },
                modifier = Modifier.weight(1f)
            ) {
                Icon(Icons.Default.FolderOpen, contentDescription = null, tint = T6Colors.AccentCyan, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text("Cargar .txt / .gsc", fontSize = 11.sp)
            }
            OutlinedButton(
                onClick = { mapsFolderLauncher.launch(null) },
                modifier = Modifier.weight(1f)
            ) {
                Icon(Icons.Default.FolderOpen, contentDescription = null, tint = Color(0xFFA78BFA), modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text("Carpeta maps/", fontSize = 11.sp)
            }
        }

        if (hasMapsPack) {
            val mapsPurple = Color(0xFFA78BFA)
            Column(
                verticalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .background(mapsPurple.copy(alpha = 0.12f), RoundedCornerShape(10.dp))
                    .border(1.dp, mapsPurple.copy(alpha = 0.45f), RoundedCornerShape(10.dp))
                    .padding(10.dp)
            ) {
                Text(
                    text = "Carpeta maps/ o script base detectados",
                    color = T6Colors.TextPrimary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = "En GSC Studio (PC) se inyectan en memoria; en T6Requiem 2.4.1 / Plutonium usa 'Adaptar a scripts/mp/' para evitar opcode 83 o exporta el ZIP manteniendo maps/.",
                    color = T6Colors.TextMuted,
                    fontSize = 11.sp
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    Button(
                        onClick = { viewModel.adaptMapsToSafeScript() },
                        colors = ButtonDefaults.buttonColors(containerColor = mapsPurple, contentColor = Color.Black),
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("Adaptar scripts/mp/", fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                    }
                    OutlinedButton(
                        onClick = { viewModel.exportMapsStructureZip(context) },
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("ZIP maps/", fontSize = 11.sp)
                    }
                }
            }
        }

        val engineTint = if (state.nativeCompilerAvailable) T6Colors.SuccessGreen else T6Colors.WarningAmber
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier
                .fillMaxWidth()
                .background(engineTint.copy(alpha = 0.12f), RoundedCornerShape(10.dp))
                .border(1.dp, engineTint.copy(alpha = 0.45f), RoundedCornerShape(10.dp))
                .padding(10.dp)
        ) {
            Icon(
                imageVector = if (state.nativeCompilerAvailable) Icons.Default.CheckCircle else Icons.Default.Warning,
                contentDescription = null,
                tint = engineTint,
                modifier = Modifier.size(18.dp)
            )
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = if (state.nativeCompilerAvailable) {
                        "Compilador Nativo Activo: ${state.nativeEngineVersion}"
                    } else {
                        "Motor Nativo no embebido (${state.nativeEngineVersion})"
                    },
                    color = T6Colors.TextPrimary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = if (state.nativeCompilerAvailable) {
                        "Genera bytecode binario GSC_OBJ listo para T6Requiem/Plutonium y descompila .gsc compilados al importarlos." +
                            (state.lastCompiledBytes?.let { " • Último binario: $it B" } ?: "")
                    } else {
                        "Compila el APK mediante GitHub Actions para incluir libt6gsc_native.so (xensik/gsc-tool NDK) o exporta fuente + IR."
                    },
                    color = T6Colors.TextMuted,
                    fontSize = 11.sp
                )
            }
        }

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
                            text = (file.relativePath ?: file.name) + if (file.isEntryPoint) " (Principal)" else "",
                            color = T6Colors.TextPrimary,
                            fontFamily = FontFamily.Monospace,
                            fontSize = 12.sp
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
                    text = "Tamaño: ${state.bundleResult.originalCharCount} -> ${state.bundleResult.finalCharCount} B • ${state.bundleResult.uniqueIncludesCount} #includes • ${state.asmResult.functionCount} subrutinas IR",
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
                        onClick = { viewModel.compileAndExportT6Bytecode(context) },
                        colors = ButtonDefaults.buttonColors(containerColor = T6Colors.SuccessGreen),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.Build, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Compilar .gsc (T6)", fontSize = 12.sp)
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    OutlinedButton(
                        onClick = { viewModel.compileAndExportToGameStructure(context) },
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.Build, contentDescription = null, tint = T6Colors.SuccessGreen, modifier = Modifier.size(15.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Binario en ${state.project.gameMode.plutoniumSubfolder}", fontSize = 10.sp)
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

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    Button(
                        onClick = { viewModel.exportBundledGsc(context) },
                        colors = ButtonDefaults.buttonColors(containerColor = T6Colors.PrimaryOrange),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.Download, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Fuente .gsc", fontSize = 11.sp)
                    }

                    OutlinedButton(
                        onClick = { viewModel.exportToGameStructure(context) },
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.FolderOpen, contentDescription = null, modifier = Modifier.size(15.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Fuente ${state.project.gameMode.plutoniumSubfolder}", fontSize = 10.sp)
                    }
                }

                OutlinedButton(
                    onClick = { viewModel.exportGscAsm(context) },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(Icons.Default.Code, contentDescription = null, tint = T6Colors.SuccessGreen, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Exportar IR .gscasm (gsc-tool)", fontSize = 12.sp)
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
                            text = if (state.nativeCompilerAvailable) {
                                "T6Requiem 2.4.1 (compilador interno listo): usa 'Compilar .gsc (T6)' o 'Binario en ${state.project.gameMode.plutoniumSubfolder}' directamente sobre t6r/data y evita fast_restart."
                            } else {
                                "T6Requiem 2.4.1 (evitar opcode 83): compila el .gsc en Termux o usa un APK compilado con NDK en GitHub Actions:"
                            },
                            color = if (state.nativeCompilerAvailable) T6Colors.SuccessGreen else T6Colors.WarningAmber,
                            fontSize = 11.sp
                        )
                        if (!state.nativeCompilerAvailable) {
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
                                Button(
                                    onClick = onOpenTerminal,
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = T6Colors.AccentCyan,
                                        contentColor = Color.Black
                                    )
                                ) {
                                    Text("Terminal", fontSize = 10.sp, fontWeight = FontWeight.SemiBold)
                                }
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
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(
                    selected = !previewAsm,
                    onClick = { previewAsm = false },
                    label = { Text(".gsc", fontSize = 11.sp) }
                )
                FilterChip(
                    selected = previewAsm,
                    onClick = { previewAsm = true },
                    label = { Text(".gscasm (IR)", fontSize = 11.sp) }
                )
            }
            IconButton(
                onClick = {
                    val txt = if (previewAsm) state.asmResult.asmCode else state.bundleResult.outputCode
                    clipboard.setText(AnnotatedString(txt))
                },
                modifier = Modifier.size(30.dp)
            ) {
                Icon(Icons.Default.ContentCopy, contentDescription = "Copiar vista previa", tint = T6Colors.TextPrimary, modifier = Modifier.size(16.dp))
            }
        }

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
            val previewText = if (previewAsm) {
                state.asmResult.asmCode
            } else {
                state.bundleResult.outputCode.ifBlank { "// Sin contenido para mostrar" }
            }
            Text(
                text = previewText,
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
