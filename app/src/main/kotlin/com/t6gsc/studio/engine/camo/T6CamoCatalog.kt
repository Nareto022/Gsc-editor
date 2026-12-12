package com.t6gsc.studio.engine.camo

enum class CamoCategory(val label: String) {
    STATIC("Estético (Estático)"),
    ANIMATED("Animado (Shader T6)")
}

enum class CamoSlotKind(val label: String) {
    ANIMATED("Animados (Shader completo)"),
    NATIVE("Efectos nativos"),
    STATIC("Estéticos (No animados)")
}

enum class CamoGameScope(val label: String) {
    MULTIPLAYER("Multijugador (MP)"),
    ZOMBIES("Zombies (ZM)")
}

enum class IwiPixelFormat(val label: String, val formatCode: Int) {
    DXT5("DXT5 (Alfa Glow / Animados)", 0x0D),
    DXT1("DXT1 (Opaco / Estéticos)", 0x0B),
    RGBA32("RGBA32 (Sin compresión)", 0x01)
}

enum class AnimationStyle(val label: String, val subtitle: String) {
    LAYERED(
        label = "Obra estática + efectos animados",
        subtitle = "Tu imagen fija con efectos animados del slot encima."
    ),
    MOVING_ARTWORK(
        label = "Obra en movimiento",
        subtitle = "Tu obra se desliza continuamente sobre las superficies animadas."
    )
}

enum class CamoLayerRole {
    COLOR,
    EFFECT,
    ICON
}

data class CamoPackFileSpec(
    val name: String,
    val role: CamoLayerRole,
    val width: Int,
    val height: Int,
    val isAlt: Boolean = false
)

data class T6CamoSlot(
    val id: String,
    val label: String,
    val equipName: String,
    val gameScope: CamoGameScope,
    val category: CamoCategory,
    val slotKind: CamoSlotKind,
    val supportsAnimationStyle: Boolean,
    val defaultFileName: String,
    val recommendedFormat: IwiPixelFormat,
    val description: String,
    val shaderBehavior: String,
    val hintNote: String,
    val packFiles: List<CamoPackFileSpec>
)

data class ProceduralCamoRecipe(
    val id: String,
    val label: String,
    val category: CamoCategory,
    val previewColorHex: Long,
    val subtitle: String,
    val defaultBrightness: Int,
    val defaultContrast: Int,
    val defaultSaturation: Int,
    val defaultBlackToAlpha: Boolean,
    val defaultGlowBoost: Int
)

data class CamoGuideSection(
    val title: String,
    val tag: String,
    val steps: List<String>
)

object T6CamoCatalog {

    val slots: List<T6CamoSlot> = listOf(
        // ================= MULTIJUGADOR (MP) — ANIMADOS =================
        T6CamoSlot(
            id = "cyborg",
            label = "Cyborg — Animado DLC MP",
            equipName = "Cyborg",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.ANIMATED,
            slotKind = CamoSlotKind.ANIMATED,
            supportsAnimationStyle = true,
            defaultFileName = "~-gcamo_cybertron_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT5,
            description = "Camo DLC animado de Multijugador con capas de brillo y calor.",
            shaderBehavior = "Incluye mapa base (~-gcamo_cybertron_col.iwi) + capas glow, heat y reveal.",
            hintNote = "El trim metálico compartido de Cyborg permanece original en el arma.",
            packFiles = listOf(
                CamoPackFileSpec("~-gcamo_cybertron_col.iwi", CamoLayerRole.COLOR, 512, 512),
                CamoPackFileSpec("camo_cybertron_glow.iwi", CamoLayerRole.EFFECT, 256, 256),
                CamoPackFileSpec("camo_cybertron_heat.iwi", CamoLayerRole.EFFECT, 256, 256),
                CamoPackFileSpec("camo_cybertron_reveal.iwi", CamoLayerRole.EFFECT, 512, 512),
                CamoPackFileSpec("menu_camo_mtx_cybertron.iwi", CamoLayerRole.ICON, 256, 128),
                CamoPackFileSpec("menu_camo_mtx_cybertron_32.iwi", CamoLayerRole.ICON, 32, 32)
            )
        ),
        T6CamoSlot(
            id = "dragon",
            label = "Dragon — Animado DLC MP",
            equipName = "Dragon",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.ANIMATED,
            slotKind = CamoSlotKind.ANIMATED,
            supportsAnimationStyle = true,
            defaultFileName = "~-gcamo_dragon_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT5,
            description = "Camo DLC animado de escamas incandescentes para Multijugador.",
            shaderBehavior = "Genera color principal/alterno + capas ember, heat y reveal en 512x512.",
            hintNote = "Soporta obra estática con brasas encima u obra desplazándose sobre el arma.",
            packFiles = listOf(
                CamoPackFileSpec("~-gcamo_dragon_col.iwi", CamoLayerRole.COLOR, 512, 512),
                CamoPackFileSpec("~-gcamo_dragon_alt_col.iwi", CamoLayerRole.COLOR, 512, 512, isAlt = true),
                CamoPackFileSpec("t6_mtl_camo_dragon_ember.iwi", CamoLayerRole.EFFECT, 512, 512),
                CamoPackFileSpec("t6_mtl_camo_dragon_heat.iwi", CamoLayerRole.EFFECT, 512, 512),
                CamoPackFileSpec("t6_mtl_camo_dragon_reveal.iwi", CamoLayerRole.EFFECT, 512, 512),
                CamoPackFileSpec("camo_dragon_reveal.iwi", CamoLayerRole.EFFECT, 512, 512),
                CamoPackFileSpec("menu_camo_mtx_dragon.iwi", CamoLayerRole.ICON, 256, 128),
                CamoPackFileSpec("menu_camo_mtx_dragon_32.iwi", CamoLayerRole.ICON, 32, 32)
            )
        ),
        T6CamoSlot(
            id = "afterlife",
            label = "Afterlife — Animado DLC MP",
            equipName = "Afterlife",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.ANIMATED,
            slotKind = CamoSlotKind.ANIMATED,
            supportsAnimationStyle = true,
            defaultFileName = "~-gcamo_mystic_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT5,
            description = "Flujo eléctrico místico animado en todas tus armas de Multijugador.",
            shaderBehavior = "Compila mystic_col + mystic_alt_col + capas ember, heat y reveal.",
            hintNote = "Las superficies alternas (_alt_col) de Afterlife permanecen estáticas.",
            packFiles = listOf(
                CamoPackFileSpec("~-gcamo_mystic_col.iwi", CamoLayerRole.COLOR, 512, 512),
                CamoPackFileSpec("~-gcamo_mystic_alt_col.iwi", CamoLayerRole.COLOR, 256, 256, isAlt = true),
                CamoPackFileSpec("camo_mystic_ember.iwi", CamoLayerRole.EFFECT, 512, 512),
                CamoPackFileSpec("camo_mystic_heat.iwi", CamoLayerRole.EFFECT, 512, 512),
                CamoPackFileSpec("camo_mystic_reveal.iwi", CamoLayerRole.EFFECT, 512, 512),
                CamoPackFileSpec("menu_camo_mtx_afterlife.iwi", CamoLayerRole.ICON, 256, 128),
                CamoPackFileSpec("menu_camo_mtx_afterlife_32.iwi", CamoLayerRole.ICON, 32, 32)
            )
        ),

        // ================= MULTIJUGADOR (MP) — EFECTOS NATIVOS =================
        T6CamoSlot(
            id = "weaponized-115",
            label = "Weaponized 115 — Efectos Nativos MP",
            equipName = "Weaponized 115",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.ANIMATED,
            slotKind = CamoSlotKind.NATIVE,
            supportsAnimationStyle = false,
            defaultFileName = "~-gmtl_t6_wpn_toxic_camo_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT5,
            description = "Reemplaza Weaponized 115 con tu diseño manteniendo los efectos nativos del juego.",
            shaderBehavior = "Genera col, col2 y capa emisiva (_e) con ajuste de densidad, rotación y glow.",
            hintNote = "Sus efectos materiales nativos de BO2 permanecen activos en Multijugador.",
            packFiles = listOf(
                CamoPackFileSpec("~-gmtl_t6_wpn_toxic_camo_col.iwi", CamoLayerRole.COLOR, 512, 512),
                CamoPackFileSpec("~-gmtl_t6_wpn_toxic_camo_col2.iwi", CamoLayerRole.COLOR, 512, 512, isAlt = true),
                CamoPackFileSpec("~-gmtl_t6_wpn_toxic_camo_e.iwi", CamoLayerRole.EFFECT, 512, 512),
                CamoPackFileSpec("menu_camo_mtx_w115.iwi", CamoLayerRole.ICON, 256, 128),
                CamoPackFileSpec("menu_camo_mtx_w115_32.iwi", CamoLayerRole.ICON, 32, 32)
            )
        ),

        // ================= MULTIJUGADOR (MP) — ESTÉTICOS =================
        T6CamoSlot(
            id = "paladin",
            label = "Paladin — Estético DLC MP",
            equipName = "Paladin",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.STATIC,
            slotKind = CamoSlotKind.STATIC,
            supportsAnimationStyle = false,
            defaultFileName = "~-gcamo_armor_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT1,
            description = "Textura principal y alterna de Paladin con acabado limpio de alta cobertura.",
            shaderBehavior = "Estático opaco (col + alt_col 512x512 + íconos de menú).",
            hintNote = "Ideal para diseños ilustrativos o fotos del celular con detalles finos.",
            packFiles = listOf(
                CamoPackFileSpec("~-gcamo_armor_col.iwi", CamoLayerRole.COLOR, 512, 512),
                CamoPackFileSpec("~-gcamo_armor_alt_col.iwi", CamoLayerRole.COLOR, 512, 512, isAlt = true),
                CamoPackFileSpec("menu_camo_mtx_armor.iwi", CamoLayerRole.ICON, 256, 128),
                CamoPackFileSpec("menu_camo_mtx_armor_32.iwi", CamoLayerRole.ICON, 32, 32)
            )
        ),
        T6CamoSlot(
            id = "carbon-fiber",
            label = "Carbon Fiber — Base MP (Estético)",
            equipName = "Carbon Fiber",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.STATIC,
            slotKind = CamoSlotKind.STATIC,
            supportsAnimationStyle = false,
            defaultFileName = "~-gcamo_carbon_fiber_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT1,
            description = "Textura principal Carbon Fiber; el trim compartido del arma queda original.",
            shaderBehavior = "Estático limpio 1:1 sin deformación por shader en Multijugador.",
            hintNote = "El trim metálico del arma no se ve afectado.",
            packFiles = listOf(
                CamoPackFileSpec("~-gcamo_carbon_fiber_col.iwi", CamoLayerRole.COLOR, 256, 256),
                CamoPackFileSpec("menu_camo_carbon_pattern.iwi", CamoLayerRole.ICON, 256, 128)
            )
        ),
        T6CamoSlot(
            id = "pack-a-punch",
            label = "Pack-a-Punch — DLC MP (Estético)",
            equipName = "Pack-a-Punch",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.STATIC,
            slotKind = CamoSlotKind.STATIC,
            supportsAnimationStyle = false,
            defaultFileName = "~-gcamo_etching_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT1,
            description = "Slot Pack-a-Punch de Multijugador (grabado metálico estático de 512x512).",
            shaderBehavior = "Mapa difuso principal ~-gcamo_etching_col.iwi + íconos de menú MP.",
            hintNote = "Equipa Pack-a-Punch en Multijugador tras copiar la carpeta images.",
            packFiles = listOf(
                CamoPackFileSpec("~-gcamo_etching_col.iwi", CamoLayerRole.COLOR, 512, 512),
                CamoPackFileSpec("menu_camo_mtx3_pap.iwi", CamoLayerRole.ICON, 256, 128),
                CamoPackFileSpec("menu_camo_mtx3_pap_32.iwi", CamoLayerRole.ICON, 32, 32)
            )
        ),
        T6CamoSlot(
            id = "bacon",
            label = "Bacon — DLC MP (Estético)",
            equipName = "Bacon",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.STATIC,
            slotKind = CamoSlotKind.STATIC,
            supportsAnimationStyle = false,
            defaultFileName = "~-gcamo_bacon_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT1,
            description = "Texturas principal (512x512) y alterna (256x256) para el camo Bacon en MP.",
            shaderBehavior = "Cobertura total sobre receptor y piezas alternas del arma.",
            hintNote = "Funciona muy bien con fotos coloridas o texturas repetidas.",
            packFiles = listOf(
                CamoPackFileSpec("~-gcamo_bacon_col.iwi", CamoLayerRole.COLOR, 512, 512),
                CamoPackFileSpec("~-gcamo_bacon_alt_col.iwi", CamoLayerRole.COLOR, 256, 256, isAlt = true),
                CamoPackFileSpec("menu_camo_mtx_bacon.iwi", CamoLayerRole.ICON, 256, 128),
                CamoPackFileSpec("menu_camo_mtx_bacon_32.iwi", CamoLayerRole.ICON, 32, 32)
            )
        ),
        T6CamoSlot(
            id = "gold",
            label = "Gold / Oro — Maestría MP (Estético)",
            equipName = "Gold",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.STATIC,
            slotKind = CamoSlotKind.STATIC,
            supportsAnimationStyle = false,
            defaultFileName = "~-gcamo_gold_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT1,
            description = "Camo metálico Gold: tu diseño tiñe el brillo metálico sobre la base oscura del juego.",
            shaderBehavior = "Incluye mapa principal y alterno (128x128) respetando reflejos especulares.",
            hintNote = "Las zonas brillantes de tu imagen resaltan con reflejo metálico en BO2.",
            packFiles = listOf(
                CamoPackFileSpec("~-gcamo_gold_col.iwi", CamoLayerRole.COLOR, 128, 128),
                CamoPackFileSpec("~-gcamo_gold_alt_col.iwi", CamoLayerRole.COLOR, 128, 128, isAlt = true)
            )
        ),
        T6CamoSlot(
            id = "diamond",
            label = "Diamond / Diamante — Maestría MP (Estético)",
            equipName = "Diamond",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.STATIC,
            slotKind = CamoSlotKind.STATIC,
            supportsAnimationStyle = false,
            defaultFileName = "~-gcamo_diamond_alt_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT1,
            description = "Camo Diamante: tu obra colorea el patrón base mientras los cristales conservan relieve.",
            shaderBehavior = "Estático con repetición en mosaico recomendado (2x o 3x más denso).",
            hintNote = "El relieve de los diamantes del juego se conserva sobre tu color.",
            packFiles = listOf(
                CamoPackFileSpec("~-gcamo_diamond_alt_col.iwi", CamoLayerRole.COLOR, 32, 32, isAlt = true)
            )
        ),
        T6CamoSlot(
            id = "devgru",
            label = "DEVGRU — Base Nivel 1 MP (Estético)",
            equipName = "DEVGRU",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.STATIC,
            slotKind = CamoSlotKind.STATIC,
            supportsAnimationStyle = false,
            defaultFileName = "t6_camo_devgru_pattern.iwi",
            recommendedFormat = IwiPixelFormat.DXT1,
            description = "Camo digital DEVGRU (patrón 256x256 + tono sólido 32x32).",
            shaderBehavior = "Desbloqueo temprano en Multijugador; ideal para probar camos desde nivel bajo.",
            hintNote = "Incluye patrón principal y capa sólida complementaria.",
            packFiles = listOf(
                CamoPackFileSpec("t6_camo_devgru_pattern.iwi", CamoLayerRole.COLOR, 256, 256),
                CamoPackFileSpec("t6_camo_devgru_solid.iwi", CamoLayerRole.COLOR, 32, 32, isAlt = true)
            )
        ),
        T6CamoSlot(
            id = "atacs-au",
            label = "A-TACS AU — Base MP (Estético)",
            equipName = "A-TACS AU",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.STATIC,
            slotKind = CamoSlotKind.STATIC,
            supportsAnimationStyle = false,
            defaultFileName = "t6_camo_atacs_pattern.iwi",
            recommendedFormat = IwiPixelFormat.DXT1,
            description = "Camo táctico A-TACS AU (patrón 256x256 + tono sólido 32x32 + ícono).",
            shaderBehavior = "Fácil de desbloquear en partidas públicas o bots en Multijugador.",
            hintNote = "Incluye ícono personalizado en la pantalla de camos.",
            packFiles = listOf(
                CamoPackFileSpec("t6_camo_atacs_pattern.iwi", CamoLayerRole.COLOR, 256, 256),
                CamoPackFileSpec("t6_camo_atacs_solid.iwi", CamoLayerRole.COLOR, 32, 32, isAlt = true),
                CamoPackFileSpec("menu_camo_atacs_pattern.iwi", CamoLayerRole.ICON, 256, 128)
            )
        ),
        T6CamoSlot(
            id = "erdl",
            label = "ERDL — Base MP (Estético)",
            equipName = "ERDL",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.STATIC,
            slotKind = CamoSlotKind.STATIC,
            supportsAnimationStyle = false,
            defaultFileName = "t6_camo_erdl_pattern.iwi",
            recommendedFormat = IwiPixelFormat.DXT1,
            description = "Camo clásico ERDL (patrón 128x128 + tono sólido 32x32 + ícono).",
            shaderBehavior = "Estático ligero compatible con todas las armas primarias y secundarias MP.",
            hintNote = "Excelente opción liviana para teléfonos o mods compactos.",
            packFiles = listOf(
                CamoPackFileSpec("t6_camo_erdl_pattern.iwi", CamoLayerRole.COLOR, 128, 128),
                CamoPackFileSpec("t6_camo_erdl_solid.iwi", CamoLayerRole.COLOR, 32, 32, isAlt = true),
                CamoPackFileSpec("menu_camo_erdl_pattern.iwi", CamoLayerRole.ICON, 256, 128)
            )
        ),

        // ================= ZOMBIES (ZM) =================
        T6CamoSlot(
            id = "zm_pap_tranzit",
            label = "Pack-a-Punch TranZit / Base (Animado ZM)",
            equipName = "Pack-a-Punch (ZM)",
            gameScope = CamoGameScope.ZOMBIES,
            category = CamoCategory.ANIMATED,
            slotKind = CamoSlotKind.NATIVE,
            supportsAnimationStyle = false,
            defaultFileName = "~-gcamo_etching_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT5,
            description = "Grabado Pack-a-Punch al mejorar cualquier arma en mapas base de Zombies.",
            shaderBehavior = "Reemplaza la textura principal del PaP respetando los circuitos del juego.",
            hintNote = "Aplica al mejorar tu arma en la máquina Pack-a-Punch.",
            packFiles = listOf(
                CamoPackFileSpec("~-gcamo_etching_col.iwi", CamoLayerRole.COLOR, 512, 512)
            )
        ),
        T6CamoSlot(
            id = "zm_origins_pap",
            label = "Pack-a-Punch Origins Azul (Animado ZM)",
            equipName = "Origins PaP",
            gameScope = CamoGameScope.ZOMBIES,
            category = CamoCategory.ANIMATED,
            slotKind = CamoSlotKind.NATIVE,
            supportsAnimationStyle = false,
            defaultFileName = "~-gcamo_zmb_dlc4_alt_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT5,
            description = "Textura azul elemental 115 de Pack-a-Punch en el mapa Origins.",
            shaderBehavior = "Canal alfa emisivo azul + scroll continuo DXT5.",
            hintNote = "Visible en armas mejoradas de Origins.",
            packFiles = listOf(
                CamoPackFileSpec("~-gcamo_zmb_dlc4_alt_col.iwi", CamoLayerRole.COLOR, 512, 512)
            )
        ),
        T6CamoSlot(
            id = "zm_motd_afterlife",
            label = "Mob of the Dead Afterlife (Animado ZM)",
            equipName = "Mob of the Dead PaP",
            gameScope = CamoGameScope.ZOMBIES,
            category = CamoCategory.ANIMATED,
            slotKind = CamoSlotKind.ANIMATED,
            supportsAnimationStyle = true,
            defaultFileName = "~-gcamo_zmb_dlc2_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT5,
            description = "Camo Pack-a-Punch volcánico/Afterlife de Alcatraz (Mob of the Dead).",
            shaderBehavior = "Incluye mapa base + capas ember, heat y reveal animadas de DLC2.",
            hintNote = "Soporta estilo estático con brasas o textura en movimiento.",
            packFiles = listOf(
                CamoPackFileSpec("~-gcamo_zmb_dlc2_col.iwi", CamoLayerRole.COLOR, 512, 512),
                CamoPackFileSpec("~-gcamo_zmb_dlc2_alt_col.iwi", CamoLayerRole.COLOR, 128, 128, isAlt = true),
                CamoPackFileSpec("camo_zmb_dlc2_ember.iwi", CamoLayerRole.EFFECT, 512, 512),
                CamoPackFileSpec("camo_zmb_dlc2_heat.iwi", CamoLayerRole.EFFECT, 512, 512),
                CamoPackFileSpec("camo_zmb_dlc2_reveal.iwi", CamoLayerRole.EFFECT, 512, 512)
            )
        )
    )

    fun slotsForScope(scope: CamoGameScope): List<T6CamoSlot> {
        return slots.filter { it.gameScope == scope }
    }

    val recipes: List<ProceduralCamoRecipe> = listOf(
        ProceduralCamoRecipe(
            id = "cyber_circuit",
            label = "Circuito Cyborg Naranja",
            category = CamoCategory.ANIMATED,
            previewColorHex = 0xFFF97316,
            subtitle = "Trazado geométrico neón optimizado para scroll UV en Multijugador",
            defaultBrightness = 4,
            defaultContrast = 22,
            defaultSaturation = 18,
            defaultBlackToAlpha = true,
            defaultGlowBoost = 50
        ),
        ProceduralCamoRecipe(
            id = "afterlife_arc",
            label = "Arco Eléctrico Afterlife",
            category = CamoCategory.ANIMATED,
            previewColorHex = 0xFF06B6D4,
            subtitle = "Rayos cian de alto contraste con canal alfa luminoso",
            defaultBrightness = 8,
            defaultContrast = 28,
            defaultSaturation = 25,
            defaultBlackToAlpha = true,
            defaultGlowBoost = 60
        ),
        ProceduralCamoRecipe(
            id = "plasma_115",
            label = "Plasma 115 Neón",
            category = CamoCategory.ANIMATED,
            previewColorHex = 0xFF10B981,
            subtitle = "Venas de energía verde sobre negro para shader animado",
            defaultBrightness = 5,
            defaultContrast = 24,
            defaultSaturation = 20,
            defaultBlackToAlpha = true,
            defaultGlowBoost = 50
        ),
        ProceduralCamoRecipe(
            id = "dark_matter",
            label = "Nebulosa Cosmos Violeta",
            category = CamoCategory.ANIMATED,
            previewColorHex = 0xFFA855F7,
            subtitle = "Flujo estelar púrpura estilo Dark Matter animado",
            defaultBrightness = 6,
            defaultContrast = 20,
            defaultSaturation = 30,
            defaultBlackToAlpha = true,
            defaultGlowBoost = 60
        ),
        ProceduralCamoRecipe(
            id = "tactical_gold",
            label = "Oro Grabado Táctico",
            category = CamoCategory.STATIC,
            previewColorHex = 0xFFF59E0B,
            subtitle = "Acabado metálico dorado estático de alta nitidez",
            defaultBrightness = 6,
            defaultContrast = 16,
            defaultSaturation = 12,
            defaultBlackToAlpha = false,
            defaultGlowBoost = 20
        ),
        ProceduralCamoRecipe(
            id = "carbon_hex",
            label = "Fibra Hexagonal Obsidian",
            category = CamoCategory.STATIC,
            previewColorHex = 0xFF64748B,
            subtitle = "Tejido hexagonal técnico ideal para camos estéticos limpios",
            defaultBrightness = 0,
            defaultContrast = 18,
            defaultSaturation = 0,
            defaultBlackToAlpha = false,
            defaultGlowBoost = 0
        )
    )

    val instructions: List<CamoGuideSection> = listOf(
        CamoGuideSection(
            title = "1. Flujo en 2 pasos (Estilo Plutonium Camos — 100% Offline)",
            tag = "MP & ZM",
            steps = listOf(
                "Paso 01: Elige el slot exacto de Black Ops 2 que vas a reemplazar en Multijugador (Cyborg, Dragon, Afterlife, Weaponized 115, Gold, Carbon Fiber o DEVGRU).",
                "Sube cualquier foto cuadrada (.png, .jpg, .webp) desde la galería de tu celular o elige un patrón base procedural.",
                "Paso 02: Revisa el camo en el visor BO2 con zoom, elige entre 'Obra estática + efectos animados' o 'Obra en movimiento', y ajusta Glow %, Tamaño (1x–4x) y Rotación (0°–270°).",
                "Descarga el pack completo multi-archivo .zip o guarda todos los .iwi directamente en t6r/data/images/."
            )
        ),
        CamoGuideSection(
            title = "2. Obra estática + efectos vs Obra en movimiento",
            tag = "ANIMADOS MP",
            steps = listOf(
                "Obra estática + efectos animados: mantiene tu foto fija sobre el cuerpo del arma y anima las capas de brillo (_glow, _heat, _ember, _reveal) encima.",
                "Obra en movimiento: inyecta tu imagen dentro del mapa térmico (_heat) y ajusta _col y _reveal para que tu propia imagen se deslice por el arma en Multijugador.",
                "La velocidad y dirección exacta del desplazamiento las controla el motor shader de Black Ops 2 según el camo elegido."
            )
        ),
        CamoGuideSection(
            title = "3. Instalación y uso 100% sin Internet ni cuenta",
            tag = "OFFLINE + T6",
            steps = listOf(
                "Toda la compilación .iwi v27 (0x1B) y el empaquetado .zip ocurren en tu teléfono sin conexión ni registros.",
                "T6Requiem 2.4.1 (Android): copia TODOS los archivos .iwi generados dentro de t6r/data/images/.",
                "Plutonium T6 (PC): copia TODOS los .iwi dentro de %localappdata%\\Plutonium\\storage\\t6\\images\\.",
                "Reinicia BO2 Multijugador y equipa el slot elegido (sin riesgo de opcode 83 ni kick)."
            )
        )
    )
}
