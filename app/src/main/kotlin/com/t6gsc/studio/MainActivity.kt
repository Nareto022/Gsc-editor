package com.t6gsc.studio

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.BugReport
import androidx.compose.material.icons.filled.Code
import androidx.compose.material.icons.filled.DashboardCustomize
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.t6gsc.studio.ui.screens.BundlerExportScreen
import com.t6gsc.studio.ui.screens.CreditsScreen
import com.t6gsc.studio.ui.screens.CustomCamosScreen
import com.t6gsc.studio.ui.screens.EditorScreen
import com.t6gsc.studio.ui.screens.TemplatesScreen
import com.t6gsc.studio.ui.screens.TerminalScreen
import com.t6gsc.studio.ui.screens.ValidatorScreen
import com.t6gsc.studio.ui.theme.T6Colors
import com.t6gsc.studio.ui.theme.T6GscStudioTheme
import com.t6gsc.studio.ui.viewmodel.StudioTab
import com.t6gsc.studio.ui.viewmodel.StudioViewModel

private enum class TopOverlay {
    NONE, TERMINAL, CREDITS
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            T6GscStudioTheme {
                T6GscStudioApp()
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun T6GscStudioApp(studioViewModel: StudioViewModel = viewModel()) {
    val state by studioViewModel.uiState.collectAsState()
    val snackbarHostState = remember { SnackbarHostState() }
    var activeOverlay by remember { mutableStateOf(TopOverlay.NONE) }

    LaunchedEffect(state.statusMessage) {
        val msg = state.statusMessage
        if (!msg.isNullOrBlank()) {
            snackbarHostState.showSnackbar(msg)
            studioViewModel.clearStatusMessage()
        }
    }

    Scaffold(
        containerColor = T6Colors.Background,
        snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
        topBar = {
            TopAppBar(
                navigationIcon = {
                    if (activeOverlay != TopOverlay.NONE) {
                        IconButton(onClick = { activeOverlay = TopOverlay.NONE }) {
                            Icon(
                                imageVector = Icons.Default.ArrowBack,
                                contentDescription = "Volver",
                                tint = T6Colors.TextPrimary
                            )
                        }
                    }
                },
                title = {
                    Text(
                        text = when (activeOverlay) {
                            TopOverlay.TERMINAL -> "Terminal gsc-tool"
                            TopOverlay.CREDITS -> "Créditos · Libre Uso"
                            TopOverlay.NONE -> "T6 GSC Studio"
                        },
                        color = T6Colors.TextPrimary,
                        fontWeight = FontWeight.Bold,
                        fontSize = 18.sp
                    )
                },
                actions = {
                    TextButton(
                        onClick = {
                            activeOverlay = if (activeOverlay == TopOverlay.TERMINAL) TopOverlay.NONE else TopOverlay.TERMINAL
                        }
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = Icons.Default.Code,
                                contentDescription = "Terminal",
                                tint = if (activeOverlay == TopOverlay.TERMINAL) T6Colors.PrimaryOrange else T6Colors.AccentCyan,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(3.dp))
                            Text(
                                text = "Terminal",
                                color = if (activeOverlay == TopOverlay.TERMINAL) T6Colors.PrimaryOrange else T6Colors.AccentCyan,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                    TextButton(
                        onClick = {
                            activeOverlay = if (activeOverlay == TopOverlay.CREDITS) TopOverlay.NONE else TopOverlay.CREDITS
                        }
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = Icons.Default.Info,
                                contentDescription = "Créditos",
                                tint = if (activeOverlay == TopOverlay.CREDITS) T6Colors.PrimaryOrange else T6Colors.TextMuted,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(3.dp))
                            Text(
                                text = "Créditos",
                                color = if (activeOverlay == TopOverlay.CREDITS) T6Colors.PrimaryOrange else T6Colors.TextMuted,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = T6Colors.Surface
                )
            )
        },
        bottomBar = {
            NavigationBar(containerColor = T6Colors.Surface) {
                StudioTab.entries.forEach { tab ->
                    val icon = when (tab) {
                        StudioTab.EDITOR -> Icons.Default.Code
                        StudioTab.VALIDATOR -> Icons.Default.BugReport
                        StudioTab.BUNDLER -> Icons.Default.Inventory2
                        StudioTab.CAMOS -> Icons.Default.Palette
                        StudioTab.TEMPLATES -> Icons.Default.DashboardCustomize
                    }
                    NavigationBarItem(
                        selected = activeOverlay == TopOverlay.NONE && state.selectedTab == tab,
                        onClick = {
                            activeOverlay = TopOverlay.NONE
                            studioViewModel.selectTab(tab)
                        },
                        icon = { Icon(icon, contentDescription = tab.title) },
                        label = { Text(tab.title, fontSize = 11.sp) }
                    )
                }
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            when (activeOverlay) {
                TopOverlay.TERMINAL -> TerminalScreen(
                    state = state,
                    viewModel = studioViewModel,
                    onOpenEditor = {
                        activeOverlay = TopOverlay.NONE
                        studioViewModel.selectTab(StudioTab.EDITOR)
                    }
                )
                TopOverlay.CREDITS -> CreditsScreen()
                TopOverlay.NONE -> {
                    when (state.selectedTab) {
                        StudioTab.EDITOR -> EditorScreen(
                            state = state,
                            viewModel = studioViewModel,
                            onOpenValidator = { studioViewModel.selectTab(StudioTab.VALIDATOR) }
                        )
                        StudioTab.VALIDATOR -> ValidatorScreen(
                            state = state,
                            viewModel = studioViewModel
                        )
                        StudioTab.BUNDLER -> BundlerExportScreen(
                            state = state,
                            viewModel = studioViewModel,
                            onOpenTerminal = { activeOverlay = TopOverlay.TERMINAL }
                        )
                        StudioTab.CAMOS -> CustomCamosScreen(
                            state = state,
                            viewModel = studioViewModel
                        )
                        StudioTab.TEMPLATES -> TemplatesScreen(
                            viewModel = studioViewModel
                        )
                    }
                }
            }
        }
    }
}
