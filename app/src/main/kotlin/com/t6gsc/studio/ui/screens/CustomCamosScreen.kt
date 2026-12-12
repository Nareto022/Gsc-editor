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
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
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
import androidx.compose.material3.RadioButton
import androidx.compose.material3.RadioButtonDefaults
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.documentfile.provider.DocumentFile
import com.t6gsc.studio.engine.camo.AnimationStyle
import com.t6gsc.studio.engine.camo.CamoCategory
import com.t6gsc.studio.engine.camo.CamoGameScope
import com.t6gsc.studio.engine.camo.CamoSlotKind
import com.t6gsc.studio.engine.camo.IwiPixelFormat
import com.t6gsc.studio.engine.camo.T6CamoCatalog
import com.t6gsc.studio.ui.theme.T6Colors
import com.t6gsc.studio.ui.viewmodel.StudioUiState
import com.t6gsc.studio.ui.viewmodel.StudioViewModel
import kotlin.math.roundToInt
import kotlin.math.sin

private enum class AndroidCamoPreviewMode(val label: String) {
    WEAPON("Vista Arma"),
    ANIMATED_UV("Animado UV"),
    TEXTURE_2D("Textura 2D")
}

@Composable
fun CustomCamosScreen(
    state: StudioUiState,
    viewModel: StudioViewModel
) {
    val context = LocalContext.current
    var showGuideTab by remember { mutableStateOf(false) }
    var previewMode by remember { mutableStateOf(AndroidCamoPreviewMode.WEAPON) }
    var previewPaused by remember { mutableStateOf(false) }
    var previewZoom by remember { mutableFloatStateOf(1f) }
    var slotDropdownOpen by remember { mutableStateOf(false) }
    var showFineTune by remember { mutableStateOf(false) }
    var showInstallHint by remember { mutableStateOf(false) }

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

    val scopedSlots = remember(state.camoGameScope) {
        T6CamoCatalog.slotsForScope(state.camoGameScope)
    }

    val selectedSlot = remember(state.camoSlotId, scopedSlots) {
        scopedSlots.firstOrNull { it.id == state.camoSlotId } ?: scopedSlots.first()
    }

    var animSeconds by remember { mutableFloatStateOf(0f) }
    LaunchedEffect(selectedSlot.category, showGuideTab, previewPaused) {
        if (!showGuideTab && !previewPaused && selectedSlot.category == CamoCategory.ANIMATED) {
            var startMs = 0L
            while (true) {
                withFrameMillis { ms ->
                    if (startMs == 0L) startMs = ms
                    animSeconds = (ms - startMs) / 1000f
                }
            }
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Barra superior: Estudio 01-02 vs Instrucciones
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                CamoSegmentButton(
                    label = "Estudio 01 · 02 (Offline)",
                    selected = !showGuideTab,
                    onClick = { showGuideTab = false },
                    modifier = Modifier.weight(1f)
                )
                CamoSegmentButton(
                    label = "Instrucciones y Rutas",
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
            // ==================== PASO 01: ELEGIR CAMO Y OBRA ====================
            item {
                Card(
                    colors = CardDefaults.cardColors(containerColor = T6Colors.Surface),
                    border = BorderStroke(1.dp, T6Colors.Border)
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Box(
                                    modifier = Modifier
                                        .background(T6Colors.EditorBg, RoundedCornerShape(4.dp))
                                        .border(1.dp, T6Colors.Border, RoundedCornerShape(4.dp))
                                        .padding(horizontal = 8.dp, vertical = 4.dp)
                                ) {
                                    Text(
                                        text = "01",
                                        color = T6Colors.PrimaryOrange,
                                        fontFamily = FontFamily.Monospace,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 12.sp
                                    )
                                }
                                Spacer(modifier = Modifier.width(8.dp))
                                Column {
                                    Text(
                                        text = "Elegir Camo y Obra",
                                        color = T6Colors.TextPrimary,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 14.sp
                                    )
                                    Text(
                                        text = "Equipa ${selectedSlot.equipName} en BO2 para usar este pack.",
                                        color = T6Colors.TextMuted,
                                        fontSize = 11.sp
                                    )
                                }
                            }
                            Text(
                                text = "Reiniciar",
                                color = T6Colors.AccentCyan,
                                fontSize = 12.sp,
                                modifier = Modifier.clickable {
                                    previewZoom = 1f
                                    viewModel.resetCamo()
                                }
                            )
                        }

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

                        // Dropdown agrupado igual que Plutonium Camos
                        Column {
                            OutlinedButton(
                                onClick = { slotDropdownOpen = true },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(
                                    text = "Camo a reemplazar: ${selectedSlot.label}",
                                    color = T6Colors.TextPrimary,
                                    fontSize = 12.sp
                                )
                            }
                            DropdownMenu(
                                expanded = slotDropdownOpen,
                                onDismissRequest = { slotDropdownOpen = false }
                            ) {
                                CamoSlotKind.entries.forEach { kind ->
                                    val groupItems = scopedSlots.filter { it.slotKind == kind }
                                    if (groupItems.isNotEmpty()) {
                                        DropdownMenuItem(
                                            text = {
                                                Text(
                                                    text = kind.label.uppercase(),
                                                    color = T6Colors.PrimaryOrange,
                                                    fontSize = 10.sp,
                                                    fontWeight = FontWeight.Bold
                                                )
                                            },
                                            onClick = {},
                                            enabled = false
                                        )
                                        groupItems.forEach { slot ->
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
                            }
                        }

                        Text(
                            text = "${selectedSlot.description} Imágenes cuadradas (1:1) lucen mejor.",
                            color = T6Colors.TextMuted,
                            fontSize = 11.sp
                        )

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
                                        "Foto: ${state.camoUploadedImageName}"
                                    } else {
                                        "Subir imagen de galería"
                                    },
                                    fontSize = 12.sp,
                                    color = Color.Black,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1
                                )
                            }
                            if (state.camoUploadedImageName != null) {
                                OutlinedButton(onClick = { viewModel.clearUploadedCamoImage() }) {
                                    Text("Quitar", fontSize = 12.sp, color = T6Colors.TextPrimary)
                                }
                            }
                        }

                        Text(
                            text = "Patrones base incluidos (100% sin Internet)",
                            color = T6Colors.TextMuted,
                            fontSize = 11.sp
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

                        Text(
                            text = if (showInstallHint) "▼ Dónde copiar los archivos .iwi" else "▶ Dónde copiar los archivos .iwi en ${state.camoGameScope.label}",
                            color = T6Colors.AccentCyan,
                            fontSize = 11.sp,
                            modifier = Modifier.clickable { showInstallHint = !showInstallHint }
                        )
                        if (showInstallHint) {
                            Text(
                                text = "T6Requiem (Android): copia TODOS los .iwi en t6r/data/images/\nPlutonium T6 (PC): copia TODOS los .iwi en %localappdata%\\Plutonium\\storage\\t6\\images\\",
                                color = T6Colors.TextMuted,
                                fontFamily = FontFamily.Monospace,
                                fontSize = 10.sp
                            )
                        }
                    }
                }
            }

            // ==================== PASO 02: VISTA PREVIA BO2 Y MOVIMIENTO ====================
            item {
                Card(
                    colors = CardDefaults.cardColors(containerColor = T6Colors.Surface),
                    border = BorderStroke(1.dp, T6Colors.Border)
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Box(
                                    modifier = Modifier
                                        .background(T6Colors.EditorBg, RoundedCornerShape(4.dp))
                                        .border(1.dp, T6Colors.Border, RoundedCornerShape(4.dp))
                                        .padding(horizontal = 8.dp, vertical = 4.dp)
                                ) {
                                    Text(
                                        text = "02",
                                        color = T6Colors.AccentCyan,
                                        fontFamily = FontFamily.Monospace,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 12.sp
                                    )
                                }
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = "${selectedSlot.equipName.uppercase()} · VISTA BO2",
                                    color = T6Colors.TextPrimary,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 13.sp
                                )
                            }
                            Text(
                                text = "${selectedSlot.packFiles.size} archivos .iwi",
                                color = T6Colors.TextMuted,
                                fontFamily = FontFamily.Monospace,
                                fontSize = 11.sp
                            )
                        }

                        // Radio cards Obra estática + efectos vs Obra en movimiento + Glow %
                        if (selectedSlot.supportsAnimationStyle || selectedSlot.category == CamoCategory.ANIMATED) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .background(T6Colors.EditorBg, RoundedCornerShape(6.dp))
                                    .border(1.dp, T6Colors.Border, RoundedCornerShape(6.dp))
                                    .padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                if (selectedSlot.supportsAnimationStyle) {
                                    AnimationStyle.entries.forEach { style ->
                                        val isSelected = state.camoAdjustments.animationStyle == style
                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .background(
                                                    if (isSelected) Color(0xFF161E2E) else Color.Transparent,
                                                    RoundedCornerShape(6.dp)
                                                )
                                                .border(
                                                    1.dp,
                                                    if (isSelected) T6Colors.PrimaryOrange else T6Colors.Border,
                                                    RoundedCornerShape(6.dp)
                                                )
                                                .clickable {
                                                    viewModel.updateCamoAdjustments(
                                                        state.camoAdjustments.copy(animationStyle = style)
                                                    )
                                                }
                                                .padding(8.dp),
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            RadioButton(
                                                selected = isSelected,
                                                onClick = null,
                                                colors = RadioButtonDefaults.colors(selectedColor = T6Colors.PrimaryOrange)
                                            )
                                            Column {
                                                Text(
                                                    text = style.label,
                                                    color = T6Colors.TextPrimary,
                                                    fontSize = 12.sp,
                                                    fontWeight = FontWeight.SemiBold
                                                )
                                                Text(
                                                    text = style.subtitle,
                                                    color = T6Colors.TextMuted,
                                                    fontSize = 10.sp
                                                )
                                            }
                                        }
                                    }
                                }

                                CamoSliderRow(
                                    label = "Glow · ${state.camoAdjustments.glowBoost}%",
                                    value = state.camoAdjustments.glowBoost.toFloat(),
                                    range = 0f..100f,
                                    onValueChange = {
                                        viewModel.updateCamoAdjustments(
                                            state.camoAdjustments.copy(glowBoost = it.roundToInt())
                                        )
                                    }
                                )
                                Text(
                                    text = selectedSlot.hintNote,
                                    color = T6Colors.TextMuted,
                                    fontSize = 11.sp
                                )
                            }
                        }

                        // Switcher de vista previa + Canvas zoomable
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            AndroidCamoPreviewMode.entries.forEach { mode ->
                                CamoSegmentButton(
                                    label = mode.label,
                                    selected = previewMode == mode,
                                    onClick = { previewMode = mode },
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }

                        Canvas(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(210.dp)
                                .background(T6Colors.EditorBg, RoundedCornerShape(6.dp))
                                .border(1.dp, T6Colors.Border, RoundedCornerShape(6.dp))
                        ) {
                            val bmp = previewImageBitmap ?: return@Canvas
                            val w = size.width
                            val h = size.height
                            val isAnimatedSlot = selectedSlot.category == CamoCategory.ANIMATED
                            val isMoving = selectedSlot.supportsAnimationStyle &&
                                state.camoAdjustments.animationStyle == AnimationStyle.MOVING_ARTWORK

                            val glowAlpha = if (isAnimatedSlot) {
                                (0.76f + sin(animSeconds * 3.0f) * (0.24f * state.camoAdjustments.glowBoost / 100f))
                                    .coerceIn(0.45f, 1f)
                            } else 1f
                            val scrollX = if (isAnimatedSlot) ((animSeconds * 48f) % w) else 0f
                            val scrollY = if (isAnimatedSlot) ((animSeconds * 22f) % h) else 0f

                            scale(scale = previewZoom, pivot = Offset(w / 2f, h / 2f)) {
                                when (previewMode) {
                                    AndroidCamoPreviewMode.TEXTURE_2D -> {
                                        val s = minOf(w, h) * 0.85f
                                        drawImage(
                                            image = bmp,
                                            dstOffset = IntOffset(((w - s) / 2f).roundToInt(), ((h - s) / 2f).roundToInt()),
                                            dstSize = IntSize(s.roundToInt(), s.roundToInt())
                                        )
                                    }
                                    AndroidCamoPreviewMode.ANIMATED_UV -> {
                                        for (dy in -1..1) {
                                            for (dx in -1..1) {
                                                drawImage(
                                                    image = bmp,
                                                    dstOffset = IntOffset(
                                                        (scrollX + dx * w).roundToInt(),
                                                        (scrollY + dy * h).roundToInt()
                                                    ),
                                                    dstSize = IntSize(w.roundToInt(), h.roundToInt()),
                                                    alpha = glowAlpha
                                                )
                                            }
                                        }
                                    }
                                    AndroidCamoPreviewMode.WEAPON -> {
                                        val bodyPath = Path().apply {
                                            moveTo(w * 0.08f, h * 0.43f)
                                            lineTo(w * 0.27f, h * 0.36f)
                                            lineTo(w * 0.67f, h * 0.36f)
                                            lineTo(w * 0.72f, h * 0.41f)
                                            lineTo(w * 0.74f, h * 0.51f)
                                            lineTo(w * 0.57f, h * 0.53f)
                                            lineTo(w * 0.43f, h * 0.55f)
                                            lineTo(w * 0.31f, h * 0.55f)
                                            lineTo(w * 0.25f, h * 0.59f)
                                            lineTo(w * 0.08f, h * 0.62f)
                                            close()
                                        }
                                        clipPath(bodyPath) {
                                            val tile = 160f
                                            val sx = if (isAnimatedSlot && isMoving) (animSeconds * 55f) % tile else 0f
                                            val sy = if (isAnimatedSlot && isMoving) (animSeconds * 24f) % tile else 0f
                                            var ty = -tile
                                            while (ty < h + tile) {
                                                var tx = -tile
                                                while (tx < w + tile) {
                                                    drawImage(
                                                        image = bmp,
                                                        dstOffset = IntOffset((tx + sx).roundToInt(), (ty + sy).roundToInt()),
                                                        dstSize = IntSize(tile.roundToInt(), tile.roundToInt()),
                                                        alpha = if (isAnimatedSlot && isMoving) glowAlpha else 1f
                                                    )
                                                    tx += tile
                                                }
                                                ty += tile
                                            }
                                            if (isAnimatedSlot && !isMoving && state.camoAdjustments.glowBoost > 0) {
                                                val pulseAlpha = (0.18f + 0.2f * (0.5f + 0.5f * sin(animSeconds * 3.2f))) *
                                                    (state.camoAdjustments.glowBoost / 100f)
                                                drawRect(
                                                    brush = Brush.horizontalGradient(
                                                        colors = listOf(
                                                            Color.Transparent,
                                                            T6Colors.PrimaryOrange.copy(alpha = pulseAlpha.coerceIn(0f, 0.5f)),
                                                            Color.Transparent
                                                        )
                                                    )
                                                )
                                            }
                                        }
                                        drawPath(
                                            path = bodyPath,
                                            color = Color(0x55FFFFFF),
                                            style = Stroke(width = 2f)
                                        )
                                        // Trim oscuro (cargador y cañón)
                                        val magPath = Path().apply {
                                            moveTo(w * 0.50f, h * 0.54f)
                                            lineTo(w * 0.58f, h * 0.53f)
                                            lineTo(w * 0.63f, h * 0.81f)
                                            lineTo(w * 0.53f, h * 0.83f)
                                            close()
                                        }
                                        drawPath(magPath, Color(0xFF141922))
                                        drawPath(magPath, Color(0xFF334155), style = Stroke(width = 1.5f))
                                    }
                                }
                            }
                        }

                        // Controles Zoom / Play-Pause
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            if (selectedSlot.category == CamoCategory.ANIMATED) {
                                OutlinedButton(onClick = { previewPaused = !previewPaused }) {
                                    Text(
                                        text = if (previewPaused) "Reproducir" else "Pausar",
                                        fontSize = 11.sp,
                                        color = T6Colors.TextPrimary
                                    )
                                }
                            } else {
                                Spacer(modifier = Modifier.width(8.dp))
                            }

                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                OutlinedButton(onClick = { previewZoom = (previewZoom * 0.85f).coerceAtLeast(0.7f) }) {
                                    Text("-", color = T6Colors.TextPrimary, fontWeight = FontWeight.Bold)
                                }
                                OutlinedButton(onClick = { previewZoom = 1f }) {
                                    Text("${(previewZoom * 100).roundToInt()}%", fontSize = 11.sp, color = T6Colors.TextMuted)
                                }
                                OutlinedButton(onClick = { previewZoom = (previewZoom * 1.18f).coerceAtMost(2.5f) }) {
                                    Text("+", color = T6Colors.TextPrimary, fontWeight = FontWeight.Bold)
                                }
                            }
                        }

                        // Sección colapsable Ajuste fino (Tamaño detalle, Rotación, Color, Nombre)
                        Text(
                            text = if (showFineTune) "▼ Ajuste fino de apariencia (Opcional)" else "▶ Ajuste fino de apariencia (Tamaño, Rotación, Color)",
                            color = T6Colors.AccentCyan,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.clickable { showFineTune = !showFineTune }
                        )

                        if (showFineTune) {
                            Text(text = "Tamaño de detalle", color = T6Colors.TextMuted, fontSize = 11.sp)
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                listOf(1, 2, 3, 4).forEach { tile ->
                                    CamoSegmentButton(
                                        label = "${tile}×",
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

                            Text(text = "Rotación de obra", color = T6Colors.TextMuted, fontSize = 11.sp)
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                listOf(0, 90, 180, 270).forEach { angle ->
                                    CamoSegmentButton(
                                        label = "${angle}°",
                                        selected = state.camoAdjustments.rotationDeg == angle,
                                        onClick = {
                                            viewModel.updateCamoAdjustments(
                                                state.camoAdjustments.copy(rotationDeg = angle)
                                            )
                                        },
                                        modifier = Modifier.weight(1f)
                                    )
                                }
                            }

                            Text(text = "Resolución y Formato IWI v27", color = T6Colors.TextMuted, fontSize = 11.sp)
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                listOf(256, 512, 1024).forEach { res ->
                                    CamoSegmentButton(
                                        label = "${res}p",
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
                                    text = "Fondo Negro -> Alfa Glow",
                                    color = T6Colors.TextPrimary,
                                    fontSize = 12.sp
                                )
                            }

                            OutlinedTextField(
                                value = state.camoOutputName,
                                onValueChange = { viewModel.setCamoOutputName(it) },
                                label = { Text("Nombre .iwi principal (opcional)") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                        }

                        // Exportación del Pack Multi-Archivo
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
                            onClick = { viewModel.exportCamoZip(context) },
                            colors = ButtonDefaults.buttonColors(containerColor = T6Colors.PrimaryOrange),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = "Compilar Pack .zip (${selectedSlot.packFiles.size} archivos .iwi)",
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
                                onClick = { viewModel.exportCamoToImagesFolder(context) },
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Guardar en images/", fontSize = 11.sp, color = T6Colors.TextPrimary)
                            }
                            OutlinedButton(
                                onClick = { viewModel.exportCamoIwiDirect(context) },
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Solo .iwi principal", fontSize = 11.sp, color = T6Colors.TextPrimary)
                            }
                        }

                        Text(
                            text = "Archivos incluidos en el pack: " +
                                selectedSlot.packFiles.joinToString(", ") { "${it.name} (${it.width}×${it.height})" },
                            color = T6Colors.TextMuted,
                            fontFamily = FontFamily.Monospace,
                            fontSize = 10.sp
                        )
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
