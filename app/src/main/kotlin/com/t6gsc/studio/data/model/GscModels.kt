package com.t6gsc.studio.data.model

import java.util.UUID

enum class T6GameMode(val label: String, val plutoniumSubfolder: String) {
    MULTIPLAYER("Multiplayer / Bots", "scripts/mp"),
    ZOMBIES("Zombies", "scripts/zm")
}

enum class T6ClientTarget(val label: String) {
    PLUTONIUM("Plutonium T6 (PC)"),
    T6_REQUIEM("T6Requiem 2.4.1 (Android)");

    fun targetFolder(mode: T6GameMode): String {
        return when (this) {
            PLUTONIUM -> "%localappdata%\\Plutonium\\storage\\t6\\${mode.plutoniumSubfolder.replace('/', '\\')}\\"
            T6_REQUIEM -> "t6r/data/${mode.plutoniumSubfolder}/"
        }
    }
}

data class GscFile(
    val id: String = UUID.randomUUID().toString(),
    val name: String,
    val content: String,
    val isEntryPoint: Boolean = false,
    val includeInBundle: Boolean = true,
    val relativePath: String? = null
)

data class GscProject(
    val name: String,
    val gameMode: T6GameMode,
    val files: List<GscFile>
)
