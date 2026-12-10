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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.t6gsc.studio.engine.gsc.templates.T6MenuTemplates
import com.t6gsc.studio.ui.theme.T6Colors
import com.t6gsc.studio.ui.viewmodel.StudioViewModel

@Composable
fun TemplatesScreen(viewModel: StudioViewModel) {
    val templates = T6MenuTemplates.allTemplates
    val brokenDemo = T6MenuTemplates.opcode83BrokenExample()
    val safeExample = T6MenuTemplates.t6RequiemExampleTemplate()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(T6Colors.Background)
            .padding(12.dp)
    ) {
        Text(
            text = "Plantillas y Ejemplos T6",
            color = T6Colors.TextPrimary,
            fontSize = 18.sp,
            fontWeight = FontWeight.Bold
        )
        Text(
            text = "Bases listas para partidas privadas, bots, Zombies o T6Requiem 2.4.1.",
            color = T6Colors.TextMuted,
            fontSize = 12.sp
        )

        Spacer(modifier = Modifier.height(12.dp))

        LazyColumn(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            items(templates, key = { it.id }) { tpl ->
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = T6Colors.Surface,
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, T6Colors.Border, RoundedCornerShape(12.dp))
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Text(
                            text = tpl.title,
                            color = T6Colors.PrimaryOrange,
                            fontSize = 16.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = tpl.subtitle,
                            color = T6Colors.TextPrimary,
                            fontSize = 13.sp
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = "Controles: ${tpl.controlsSummary}",
                            color = T6Colors.AccentCyan,
                            fontSize = 11.sp
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = "Archivos: ${tpl.project.files.joinToString(", ") { it.name }}",
                            color = T6Colors.TextMuted,
                            fontFamily = FontFamily.Monospace,
                            fontSize = 11.sp
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Button(
                            onClick = { viewModel.loadTemplate(tpl) },
                            colors = ButtonDefaults.buttonColors(containerColor = T6Colors.PrimaryOrange),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("Cargar plantilla en el editor")
                        }
                    }
                }
            }

            item {
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = T6Colors.Surface,
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, T6Colors.WarningAmber.copy(alpha = 0.55f), RoundedCornerShape(12.dp))
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "Ejemplo diagnóstico: Evitar 'opcode 83' (T6Requiem 2.4.1)",
                            color = T6Colors.WarningAmber,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "Prueba el ejemplo con errores (_hud_util.gsc, #using_animtree, || largos e #include faltante) en el Validador o carga la versión segura.",
                            color = T6Colors.TextPrimary,
                            fontSize = 12.sp
                        )
                        Text(
                            text = "1) Usa nombre propio (t6r_ejemplo_menu.gsc)\n2) Compila en Termux: gsc-tool -m comp -g t6 -s pc\n3) Copia a t6r/data/scripts/mp/ (sin fast_restart)",
                            color = T6Colors.AccentCyan,
                            fontFamily = FontFamily.Monospace,
                            fontSize = 11.sp
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                            OutlinedButton(
                                onClick = { viewModel.loadTemplateToValidator(brokenDemo) },
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Probar fallo", fontSize = 12.sp)
                            }
                            Button(
                                onClick = { viewModel.loadTemplate(safeExample) },
                                colors = ButtonDefaults.buttonColors(containerColor = T6Colors.SuccessGreen),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Ejemplo seguro", fontSize = 12.sp)
                            }
                        }
                    }
                }
            }
        }
    }
}
