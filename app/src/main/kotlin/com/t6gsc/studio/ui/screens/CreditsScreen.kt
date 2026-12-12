package com.t6gsc.studio.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Code
import androidx.compose.material.icons.filled.FavoriteBorder
import androidx.compose.material.icons.filled.Layers
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.t6gsc.studio.ui.theme.T6Colors

@Composable
fun CreditsScreen() {
    val scrollState = rememberScrollState()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(T6Colors.Background)
            .verticalScroll(scrollState)
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Surface(
            shape = RoundedCornerShape(12.dp),
            color = T6Colors.Surface,
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, T6Colors.PrimaryOrange.copy(alpha = 0.5f), RoundedCornerShape(12.dp))
        ) {
            Column(
                modifier = Modifier.padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.Star,
                        contentDescription = null,
                        tint = T6Colors.PrimaryOrange,
                        modifier = Modifier.size(20.dp)
                    )
                    Text(
                        text = "T6 GSC Studio & Custom Camos",
                        color = T6Colors.TextPrimary,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold
                    )
                }

                Text(
                    text = "Estudio completo para crear, validar, compilar mod menús GSC y diseñar camuflajes .iwi para Call of Duty: Black Ops 2.",
                    color = T6Colors.TextMuted,
                    fontSize = 12.sp
                )

                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = T6Colors.SuccessGreen.copy(alpha = 0.14f),
                    modifier = Modifier.border(
                        1.dp,
                        T6Colors.SuccessGreen.copy(alpha = 0.45f),
                        RoundedCornerShape(8.dp)
                    )
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.FavoriteBorder,
                            contentDescription = null,
                            tint = T6Colors.SuccessGreen,
                            modifier = Modifier.size(16.dp)
                        )
                        Text(
                            text = "Software de Libre Uso",
                            color = T6Colors.SuccessGreen,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }

                Column(
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(T6Colors.EditorBg, RoundedCornerShape(8.dp))
                        .border(1.dp, T6Colors.Border, RoundedCornerShape(8.dp))
                        .padding(12.dp)
                ) {
                    Text(
                        text = "CREADOR / DIRECCIÓN DEL PROYECTO",
                        color = T6Colors.AccentCyan,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 10.sp
                    )
                    Text(
                        text = "NeroMT",
                        color = T6Colors.TextPrimary,
                        fontSize = 17.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "Concepto original, enfoque en Multijugador y Zombies, soporte para archivos grandes (.txt y carpeta maps/), flujo para T6Requiem 2.4.1 / Plutonium T6 y estudio de camos offline.",
                        color = T6Colors.TextMuted,
                        fontSize = 12.sp
                    )
                }

                Column(
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(T6Colors.EditorBg, RoundedCornerShape(8.dp))
                        .border(1.dp, T6Colors.Border, RoundedCornerShape(8.dp))
                        .padding(12.dp)
                ) {
                    Text(
                        text = "LICENCIA DE LIBRE USO",
                        color = T6Colors.SuccessGreen,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 10.sp
                    )
                    Text(
                        text = "100% Gratuito y Abierto",
                        color = T6Colors.TextPrimary,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "Esta herramienta es de libre uso para toda la comunidad. Puedes importar, compilar y exportar mod menús o custom camos libremente para partidas privadas y locales sin cuentas ni suscripciones.",
                        color = T6Colors.TextMuted,
                        fontSize = 12.sp
                    )
                }
            }
        }

        Text(
            text = "Créditos del GSC Estudio y Ecosistema T6",
            color = T6Colors.TextPrimary,
            fontSize = 15.sp,
            fontWeight = FontWeight.SemiBold
        )

        CreditItemCard(
            icon = Icons.Default.Build,
            tint = T6Colors.AccentCyan,
            title = "xensik / gsc-tool",
            description = "Motor oficial de compilación, descompilación y desensamblado de bytecode GSC_OBJ v6 para Black Ops 2 (T6 PC), integrado mediante NDK (licencia GNU GPLv3)."
        )

        CreditItemCard(
            icon = Icons.Default.Code,
            tint = T6Colors.PrimaryOrange,
            title = "GSC Studio (iMCSx)",
            description = "Referencia clásica del entorno de edición GSC y estructura de mod menús por carpeta maps/ en Call of Duty: Black Ops 2."
        )

        CreditItemCard(
            icon = Icons.Default.Layers,
            tint = Color(0xFFA78BFA),
            title = "Plutonium Camos & Formato .iwi",
            description = "Referencia de estructura multi-capa .iwi v27 (0x1B DXT1/DXT5), slots oficiales de camuflajes de BO2 y modos Obra estática / Obra en movimiento."
        )

        CreditItemCard(
            icon = Icons.Default.CheckCircle,
            tint = T6Colors.SuccessGreen,
            title = "Plutonium T6 & T6Requiem 2.4.1",
            description = "Rutas compatibles de carga desde almacenamiento (scripts/mp, scripts/zm e images/) y prevención de conflictos base (opcode 83)."
        )

        Spacer(modifier = Modifier.height(6.dp))
    }
}

@Composable
private fun CreditItemCard(
    icon: ImageVector,
    tint: Color,
    title: String,
    description: String
) {
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = T6Colors.Surface,
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, T6Colors.Border, RoundedCornerShape(10.dp))
    ) {
        Column(
            modifier = Modifier.padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = tint,
                    modifier = Modifier.size(18.dp)
                )
                Text(
                    text = title,
                    color = T6Colors.TextPrimary,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold
                )
            }
            Text(
                text = description,
                color = T6Colors.TextMuted,
                fontSize = 12.sp
            )
        }
    }
}
