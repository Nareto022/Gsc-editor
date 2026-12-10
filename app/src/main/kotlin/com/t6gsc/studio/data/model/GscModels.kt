package com.t6gsc.studio.data.model

import java.util.UUID

enum class T6GameMode(val label: String, val plutoniumSubfolder: String) {
    MULTIPLAYER("Multiplayer / Bots", "scripts/mp"),
    ZOMBIES("Zombies", "scripts/zm")
}

data class GscFile(
    val id: String = UUID.randomUUID().toString(),
    val name: String,
    val content: String,
    val isEntryPoint: Boolean = false,
    val includeInBundle: Boolean = true
)

data class GscProject(
    val name: String,
    val gameMode: T6GameMode,
    val files: List<GscFile>
)
