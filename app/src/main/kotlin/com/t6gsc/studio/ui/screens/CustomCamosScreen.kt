package com.t6gsc.studio.ui.screens

import android.graphics.Bitmap
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameMillis
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.documentfile.provider.DocumentFile
import com.t6gsc.studio.engine.camo.CamoCategory
import com.t6gsc.studio.engine.camo.CamoGameScope
import com.t6gsc.studio.engine.camo.IwiPixelFormat
import com.t6gsc.studio.engine.camo.T6CamoCatalog
import com.t6gsc.studio.ui.theme.T6Colors
import com.t6gsc.studio.ui.viewmodel.StudioUiState
import com.t6gsc.studio.ui.viewmodel.StudioViewModel
import kotlin.math.roundToInt
import kotlin.math.sin

@Composable
fun CustomCamosScreen(
    state: StudioUiState,
    viewModel: StudioViewModel
) {
    val context = LocalContext.current
    var showGuideTab by remember { mutableStateOf(false) }
    var previewSilhouette by remember { mutableStateOf(false) }
    var slotDropdownOpen by remember { mutableStateOf(false) }

    val imagePickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            val docName = DocumentFile.fromSingleUri(context, uri)?.name ?: "imagen_galeria.png"
            viewModel.importCamoImageFromPhone(context, uri, docName)
        }
    }

    val folderPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocumentTree()
    ) { uri ->
        if (uri != null) {
            viewModel.setExportFolder(context, uri)
        }
    }

    val previewImageBitmap: ImageBitmap? = remember(state.camoPreviewArgb, state.camoPreviewSize) {
        val size = state.camoPreviewSize
        if (size <= 0 || state.camoPreviewArgb.size != size * size) {
            null
        } else {
            val bmp = Bitmap.createBitmap(state.camoPreviewArgb, size, size, Bitmap.Config.ARGB_8888)
            bmp.asImageBitmap()
        }
    }

    var animSeconds by remember { mutableFloatStateOf(0f) }
    LaunchedEffect(state.camoAdjustments.mode, showGuideTab) {
        if (!showGuideTab && state.camoAdjustments.mode == CamoCategory.ANIMATED) {
            var startMs = 0L
            while (true) {
                withFrameMillis { ms ->
                    if (startMs == 0L) startMs = ms
                    animSeconds = (ms - startMs) / 1000f
                }
            }
        } else {
            animSeconds = 0f
        }
    }

    val scopedSlots = remember(state.camoGameScope) {
        T6CamoCatalog.slotsForScope(state.camoGameScope)
    }

    val selectedSlot = remember(state.camoSlotId, scopedSlots) {
        scopedSlots.firstOrNull { it.id == state.camoSlotId } ?: scopedSlots.first()
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                CamoSegmentButton(
                    label = "Editor y Exportar .iwi",
                    selected = !showGuideTab,
                    onClick = { showGuideTab = false },
                    modifier = Modifier.weight(1f)
                )
                CamoSegmentButton(
                    label = "Instrucciones (Estético / Animado)",
                    selected = showGuideTab,
                    onClick = { showGuideTab = true },
                    modifier = Modifier.weight(1f)
                )
            }
        }

        if (showGuideTab) {
            T6CamoCatalog.instructions.forEach { section ->
                item {
                    Card(
                        colors = CardDefaults.cardColors(containerColor = T6Colors.Surface),
                        border = BorderStroke(1.dp, T6Colors.Border)
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = section.title,
                                    color = T6Colors.TextPrimary,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 14.sp,
                                    modifier = Modifier.weight(1f)
                                )
                                Text(
                                    text = section.tag,
                                    color = T6Colors.PrimaryOrange,
                                    fontFamily = FontFamily.Monospace,
                                    fontSize = 11.sp
                                )
                            }
                            section.steps.forEachIndexed { index, step ->
                                Text(
                                    text = "${index + 1}. $step",
                                    color = T6Colors.TextMuted,
                                    fontSize = 12.sp,
                                    lineHeight = 17.sp
                                )
                            }
                        }
                    }
                }
            }
        } else {
            // Vista previa en vivo
            item {
                Card(
                    colors = CardDefaults.cardColors(containerColor = T6Colors.Surface),
                    border = BorderStroke(1.dp, T6Colors.Border)
                ) {
                    Column(
                        modifier = Modifier.padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "Vista Previa (${state.camoAdjustments.resolution}x${state.camoAdjustments.resolution} · ${state.camoAdjustments.format.name})",
                                color = T6Colors.TextPrimary,
                                fontWeight = FontWeight.SemiBold,
                                fontSize = 13.sp
                            )
                            Text(
                                text = if (previewSilhouette) "Ver Textura 2D" else "Ver sobre Arma",
                                color = T6Colors.AccentCyan,
                                fontSize = 12.sp,
                                modifier = Modifier.clickable { previewSilhouette = !previewSilhouette }
                            )
                        }

                        Canvas(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(200.dp)
                                .background(T6Colors.EditorBg, RoundedCornerShape(6.dp))
                                .border(1.dp, T6Colors.Border, RoundedCornerShape(6.dp))
                        ) {
                            val bmp = previewImageBitmap ?: return@Canvas
                            val w = size.width
                            val h = size.height
                            val alpha = if (state.camoAdjustments.mode == CamoCategory.ANIMATED) {
                                (0.78f + sin(animSeconds * 3.1f) * 0.22f).coerceIn(0.4f, 1f)
                            } else 1f
                            val scrollX = if (state.camoAdjustments.mode == CamoCategory.ANIMATED) {
                                ((animSeconds * 45f) % w)
                            } else 0f
                            val scrollY = if (state.camoAdjustments.mode == CamoCategory.ANIMATED) {
                                ((animSeconds * 20f) % h)
                            } else 0f

                            if (!previewSilhouette) {
                                for (dy in -1..1) {
                                    for (dx in -1..1) {
                                        drawImage(
                                            image = bmp,
                                            dstOffset = IntOffset(
                                                (scrollX + dx * w).roundToInt(),
                                                (scrollY + dy * h).roundToInt()
                                            ),
                                            dstSize = IntSize(w.roundToInt(), h.roundToInt()),
                                            alpha = alpha
                                        )
                                    }
                                }
                            } else {
                                val path = Path().apply {
                                    moveTo(24f, h * 0.45f)
                                    lineTo(w * 0.28f, h * 0.36f)
                                    lineTo(w * 0.64f, h * 0.36f)
                                    lineTo(w * 0.68f, h * 0.41f)
                                    lineTo(w - 20f, h * 0.41f)
                                    lineTo(w - 20f, h * 0.48f)
                                    lineTo(w * 0.68f, h * 0.48f)
                                    lineTo(w * 0.64f, h * 0.56f)
                                    lineTo(w * 0.55f, h * 0.56f)
                                    lineTo(w * 0.59f, h * 0.80f)
                                    lineTo(w * 0.50f, h * 0.82f)
                                    lineTo(w * 0.45f, h * 0.57f)
                                    lineTo(w * 0.34f, h * 0.57f)
                                    lineTo(w * 0.30f, h * 0.76f)
                                    lineTo(w * 0.22f, h * 0.76f)
                                    lineTo(w * 0.24f, h * 0.56f)
                                    lineTo(24f, h * 0.62f)
                                    close()
                                }
                                clipPath(path) {
                                    val tile = 220f
                                    var ty = -tile
                                    while (ty < h + tile) {
                                        var tx = -tile
                                        while (tx < w + tile) {
                                            drawImage(
                                                image = bmp,
                                                dstOffset = IntOffset(
                                                    (tx + (scrollX % tile)).roundToInt(),
                                                    (ty + (scrollY % tile)).roundToInt()
                                                ),
                                                dstSize = IntSize(tile.roundToInt(), tile.roundToInt()),
                                                alpha = alpha
                                            )
                                            tx += tile
                                        }
                                        ty += tile
                                    }
                                }
                                drawPath(
                                    path = path,
                                    color = Color(0x66FFFFFF),
                                    style = Stroke(width = 2f)
                                )
                            }
                        }
                    }
                }
            }

            // Modo Estético vs Animado + Imagen del celular + Patrones
            item {
                Card(
                    colors = CardDefaults.cardColors(containerColor = T6Colors.Surface),
                    border = BorderStroke(1.dp, T6Colors.Border)
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text(
                            text = "1. Modo (MP / ZM), Tipo e Imagen del Celular",
                            color = T6Colors.TextPrimary,
                            fontWeight = FontWeight.Bold,
                            fontSize = 14.sp
                        )

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            CamoSegmentButton(
                                label = "Multijugador (MP)",
                                selected = state.camoGameScope == CamoGameScope.MULTIPLAYER,
                                onClick = { viewModel.setCamoGameScope(CamoGameScope.MULTIPLAYER) },
                                modifier = Modifier.weight(1f)
                            )
                            CamoSegmentButton(
                                label = "Zombies (ZM)",
                                selected = state.camoGameScope == CamoGameScope.ZOMBIES,
                                onClick = { viewModel.setCamoGameScope(CamoGameScope.ZOMBIES) },
                                modifier = Modifier.weight(1f)
                            )
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            CamoSegmentButton(
                                label = "Estético (Estático)",
                                selected = state.camoAdjustments.mode == CamoCategory.STATIC,
                                onClick = { viewModel.setCamoMode(CamoCategory.STATIC) },
                                modifier = Modifier.weight(1f)
                            )
                            CamoSegmentButton(
                                label = "Animado (Shader T6)",
                                selected = state.camoAdjustments.mode == CamoCategory.ANIMATED,
                                onClick = { viewModel.setCamoMode(CamoCategory.ANIMATED) },
                                modifier = Modifier.weight(1f)
                            )
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Button(
                                onClick = { imagePickerLauncher.launch(arrayOf("image/*")) },
                                colors = ButtonDefaults.buttonColors(containerColor = T6Colors.PrimaryOrange),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text(
                                    text = if (state.camoUploadedImageName != null) {
                                        "Cambiar foto (${state.camoUploadedImageName})"
                                    } else {
                                        "Cargar imagen del celular"
                                    },
                                    fontSize = 12.sp,
                                    color = Color.Black,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1
                                )
                            }
                            if (state.camoUploadedImageName != null) {
                                OutlinedButton(onClick = { viewModel.clearUploadedCamoImage() }) {
                                    Text("Usar patrón", fontSize = 12.sp, color = T6Colors.TextPrimary)
                                }
                            }
                        }

                        Text(
                            text = "Patrones generados (Estéticos / Animados)",
                            color = T6Colors.TextMuted,
                            fontSize = 12.sp
                        )
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            T6CamoCatalog.recipes.chunked(2).forEach { pair ->
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    pair.forEach { recipe ->
                                        val isActive = state.camoUploadedImageName == null && state.camoRecipeId == recipe.id
                                        CamoSegmentButton(
                                            label = recipe.label,
                                            selected = isActive,
                                            onClick = { viewModel.selectCamoRecipe(recipe.id) },
                                            modifier = Modifier.weight(1f)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Ajustes de textura y formato .iwi
            item {
                Card(
                    colors = CardDefaults.cardColors(containerColor = T6Colors.Surface),
                    border = BorderStroke(1.dp, T6Colors.Border)
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "2. Ajustes de Textura y Formato .iwi (0x1B)",
                            color = T6Colors.TextPrimary,
                            fontWeight = FontWeight.Bold,
                            fontSize = 14.sp
                        )

                        Text(text = "Resolución", color = T6Colors.TextMuted, fontSize = 12.sp)
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            listOf(256, 512, 1024).forEach { res ->
                                CamoSegmentButton(
                                    label = "${res}x$res",
                                    selected = state.camoAdjustments.resolution == res,
                                    onClick = {
                                        viewModel.updateCamoAdjustments(
                                            state.camoAdjustments.copy(resolution = res)
                                        )
                                    },
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }

                        Text(text = "Formato IWI v27", color = T6Colors.TextMuted, fontSize = 12.sp)
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            IwiPixelFormat.entries.forEach { fmt ->
                                CamoSegmentButton(
                                    label = fmt.name,
                                    selected = state.camoAdjustments.format == fmt,
                                    onClick = {
                                        viewModel.updateCamoAdjustments(
                                            state.camoAdjustments.copy(format = fmt)
                                        )
                                    },
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }

                        Text(text = "Mosaico (Repetición)", color = T6Colors.TextMuted, fontSize = 12.sp)
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            listOf(1, 2, 3, 4).forEach { tile ->
                                CamoSegmentButton(
                                    label = "${tile}x$tile",
                                    selected = state.camoAdjustments.tileRepeat == tile,
                                    onClick = {
                                        viewModel.updateCamoAdjustments(
                                            state.camoAdjustments.copy(tileRepeat = tile)
                                        )
                                    },
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }

                        CamoSliderRow(
                            label = "Brillo (${state.camoAdjustments.brightness})",
                            value = state.camoAdjustments.brightness.toFloat(),
                            range = -60f..60f,
                            onValueChange = {
                                viewModel.updateCamoAdjustments(
                                    state.camoAdjustments.copy(brightness = it.roundToInt())
                                )
                            }
                        )
                        CamoSliderRow(
                            label = "Contraste (${state.camoAdjustments.contrast})",
                            value = state.camoAdjustments.contrast.toFloat(),
                            range = -60f..75f,
                            onValueChange = {
                                viewModel.updateCamoAdjustments(
                                    state.camoAdjustments.copy(contrast = it.roundToInt())
                                )
                            }
                        )
                        CamoSliderRow(
                            label = "Saturación (${state.camoAdjustments.saturation})",
                            value = state.camoAdjustments.saturation.toFloat(),
                            range = -100f..100f,
                            onValueChange = {
                                viewModel.updateCamoAdjustments(
                                    state.camoAdjustments.copy(saturation = it.roundToInt())
                                )
                            }
                        )
                        CamoSliderRow(
                            label = "Brillo Glow (${state.camoAdjustments.glowBoost}%)",
                            value = state.camoAdjustments.glowBoost.toFloat(),
                            range = 0f..100f,
                            onValueChange = {
                                viewModel.updateCamoAdjustments(
                                    state.camoAdjustments.copy(glowBoost = it.roundToInt())
                                )
                            }
                        )

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Checkbox(
                                checked = state.camoAdjustments.blackToAlphaGlow,
                                onCheckedChange = { checked ->
                                    viewModel.updateCamoAdjustments(
                                        state.camoAdjustments.copy(blackToAlphaGlow = checked)
                                    )
                                }
                            )
                            Text(
                                text = "Fondo Negro -> Alfa Glow (ideal animados)",
                                color = T6Colors.TextPrimary,
                                fontSize = 12.sp
                            )
                        }
                    }
                }
            }

            // Slot destino y botones de exportación
            item {
                Card(
                    colors = CardDefaults.cardColors(containerColor = T6Colors.Surface),
                    border = BorderStroke(1.dp, T6Colors.Border)
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text(
                            text = "3. Slot ${state.camoGameScope.label} y Exportación",
                            color = T6Colors.TextPrimary,
                            fontWeight = FontWeight.Bold,
                            fontSize = 14.sp
                        )

                        Column {
                            OutlinedButton(
                                onClick = { slotDropdownOpen = true },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(
                                    text = "Slot: ${selectedSlot.label}",
                                    color = T6Colors.TextPrimary,
                                    fontSize = 12.sp
                                )
                            }
                            DropdownMenu(
                                expanded = slotDropdownOpen,
                                onDismissRequest = { slotDropdownOpen = false }
                            ) {
                                scopedSlots.forEach { slot ->
                                    DropdownMenuItem(
                                        text = { Text(slot.label, fontSize = 12.sp) },
                                        onClick = {
                                            viewModel.selectCamoSlot(slot.id)
                                            slotDropdownOpen = false
                                        }
                                    )
                                }
                            }
                        }

                        Text(
                            text = "${selectedSlot.description} ${selectedSlot.shaderBehavior}",
                            color = T6Colors.TextMuted,
                            fontSize = 11.sp
                        )

                        OutlinedTextField(
                            value = state.camoOutputName,
                            onValueChange = { viewModel.setCamoOutputName(it) },
                            label = { Text("Nombre .iwi exacto (ej. camo_afterlife_col.iwi o ~~-g...)") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )

                        OutlinedButton(
                            onClick = { folderPickerLauncher.launch(null) },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = state.exportFolderName?.let { "Carpeta SAF: $it" }
                                    ?: "Elegir carpeta destino (t6r/data o Descargas)",
                                color = T6Colors.AccentCyan,
                                fontSize = 12.sp
                            )
                        }

                        Button(
                            onClick = { viewModel.exportCamoToImagesFolder(context) },
                            colors = ButtonDefaults.buttonColors(containerColor = T6Colors.PrimaryOrange),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = "Compilar .iwi y Guardar en images/",
                                color = Color.Black,
                                fontWeight = FontWeight.Bold,
                                fontSize = 13.sp
                            )
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OutlinedButton(
                                onClick = { viewModel.exportCamoIwiDirect(context) },
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Solo .iwi", fontSize = 12.sp, color = T6Colors.TextPrimary)
                            }
                            OutlinedButton(
                                onClick = { viewModel.exportCamoZip(context) },
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Mod Camo .zip", fontSize = 12.sp, color = T6Colors.TextPrimary)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun CamoSegmentButton(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val bg = if (selected) T6Colors.PrimaryOrange else T6Colors.EditorBg
    val fg = if (selected) Color.Black else T6Colors.TextPrimary
    val border = if (selected) T6Colors.PrimaryOrange else T6Colors.Border

    Column(
        modifier = modifier
            .background(bg, RoundedCornerShape(6.dp))
            .border(1.dp, border, RoundedCornerShape(6.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 8.dp, vertical = 9.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(
            text = label,
            color = fg,
            fontSize = 11.sp,
            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
            maxLines = 1
        )
    }
}

@Composable
private fun CamoSliderRow(
    label: String,
    value: Float,
    range: ClosedFloatingPointRange<Float>,
    onValueChange: (Float) -> Unit
) {
    Column {
        Text(text = label, color = T6Colors.TextMuted, fontSize = 11.sp)
        Slider(
            value = value,
            onValueChange = onValueChange,
            valueRange = range,
            colors = SliderDefaults.colors(
                thumbColor = T6Colors.PrimaryOrange,
                activeTrackColor = T6Colors.PrimaryOrange
            )
        )
    }
}
