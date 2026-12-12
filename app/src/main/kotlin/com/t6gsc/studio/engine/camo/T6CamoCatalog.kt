package com.t6gsc.studio.engine.camo

enum class CamoCategory(val label: String) {
    STATIC("Estético (Estático)"),
    ANIMATED("Animado (Shader T6)")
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

data class T6CamoSlot(
    val id: String,
    val label: String,
    val gameScope: CamoGameScope,
    val category: CamoCategory,
    val defaultFileName: String,
    val recommendedFormat: IwiPixelFormat,
    val description: String,
    val shaderBehavior: String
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
        // ================= MULTIJUGADOR (MP) =================
        T6CamoSlot(
            id = "mp_camo_cyborg",
            label = "Cyborg — DLC Multijugador (Animado)",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.ANIMATED,
            defaultFileName = "camo_cyborg_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT5,
            description = "Slot de Personalización MP: líneas luminosas animadas sobre cuerpo oscuro en Multijugador.",
            shaderBehavior = "Pulso de brillo por canal Alfa; activa 'Fondo Negro -> Alfa Glow'."
        ),
        T6CamoSlot(
            id = "mp_camo_115",
            label = "Weaponized 115 — DLC Multijugador (Animado)",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.ANIMATED,
            defaultFileName = "camo_115_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT5,
            description = "Slot MP con shader de energía desplazándose continuamente sobre tus armas de Multijugador.",
            shaderBehavior = "Scroll UV + brillo aditivo. Contraste alto y DXT5 con alfa."
        ),
        T6CamoSlot(
            id = "mp_camo_afterlife",
            label = "Afterlife — DLC Multijugador (Animado)",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.ANIMATED,
            defaultFileName = "camo_afterlife_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT5,
            description = "Camo MP con flujo eléctrico continuo en todas tus clases de Multijugador.",
            shaderBehavior = "Scroll UV rápido + canal Alfa emisivo en DXT5."
        ),
        T6CamoSlot(
            id = "mp_camo_dragon",
            label = "Dragon — DLC Multijugador (Animado)",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.ANIMATED,
            defaultFileName = "camo_dragon_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT5,
            description = "Escamas incandescentes animadas para clases de Multijugador.",
            shaderBehavior = "Desplazamiento térmico suave + brillo en zonas claras."
        ),
        T6CamoSlot(
            id = "mp_camo_gold",
            label = "Gold / Oro — Maestría Multijugador (Estético)",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.STATIC,
            defaultFileName = "camo_gold_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT1,
            description = "Slot de maestría clásico en Multijugador (sin animación). Ideal para acabados metálicos o fotos.",
            shaderBehavior = "Mapa difuso opaco directo (DXT1) que respeta reflejos especulares."
        ),
        T6CamoSlot(
            id = "mp_camo_diamond",
            label = "Diamond / Diamante — Maestría Multijugador (Estético)",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.STATIC,
            defaultFileName = "camo_diamond_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT1,
            description = "Slot de maestría Diamante MP; excelente para texturas detalladas repetidas.",
            shaderBehavior = "Estático con repetición en mosaico (2x2 o 3x3 recomendado)."
        ),
        T6CamoSlot(
            id = "mp_camo_carbon",
            label = "Carbon Fiber — Base Multijugador (Estético)",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.STATIC,
            defaultFileName = "camo_carbon_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT1,
            description = "Desbloqueo base de MP muy usado para reemplazar por fotos del celular o diseños limpios.",
            shaderBehavior = "Textura estática 1:1 opaca sin deformación por shader."
        ),
        T6CamoSlot(
            id = "mp_camo_cherry",
            label = "Cherry Blossom — Base Multijugador (Estético)",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.STATIC,
            defaultFileName = "camo_cherry_blossom_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT1,
            description = "Slot colorido de Multijugador ideal para estilos anime, ilustraciones o fotos de galería.",
            shaderBehavior = "Estático con paleta vibrante y contraste equilibrado."
        ),
        T6CamoSlot(
            id = "mp_camo_skulls",
            label = "Skulls / Calaveras — Base Multijugador (Estético)",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.STATIC,
            defaultFileName = "camo_skulls_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT1,
            description = "Último camo base antes de Oro en MP; textura oscura de alto contraste.",
            shaderBehavior = "Estático opaco de alta nitidez (512x512 o 1024x1024)."
        ),
        T6CamoSlot(
            id = "mp_camo_artofwar",
            label = "Art of War — Base Multijugador (Estético)",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.STATIC,
            defaultFileName = "camo_art_of_war_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT1,
            description = "Slot geométrico estético muy popular en packs personalizados de Multijugador.",
            shaderBehavior = "Estático con tinte limpio y repetición configurable."
        ),
        T6CamoSlot(
            id = "mp_camo_bluetiger",
            label = "Blue Tiger / DEVGRU — Base Multijugador (Estético)",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.STATIC,
            defaultFileName = "camo_blue_tiger_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT1,
            description = "Slot temprano de MP (fácil de tener desbloqueado en cualquier cuenta o bots).",
            shaderBehavior = "Estático directo; ideal para probar camos desde nivel 1 en MP."
        ),
        T6CamoSlot(
            id = "mp_camo_ghostex",
            label = "Ghostex: Delta 6 / Typhon — Base MP (Estético)",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.STATIC,
            defaultFileName = "camo_ghostex_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT1,
            description = "Camo táctico base de Multijugador para skins oscuras o minimalistas.",
            shaderBehavior = "Estático DXT1 con bajo peso en memoria."
        ),
        T6CamoSlot(
            id = "mp_camo_dlc_extra",
            label = "Comics / Octane / Beast / Graffiti — DLC MP",
            gameScope = CamoGameScope.MULTIPLAYER,
            category = CamoCategory.STATIC,
            defaultFileName = "camo_comics_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT1,
            description = "Packs DLC estéticos de Multijugador con alta cobertura sobre el receptor del arma.",
            shaderBehavior = "Mapa difuso estático; ajusta el nombre exacto `.iwi` del DLC que uses."
        ),
        // ================= ZOMBIES (ZM) =================
        T6CamoSlot(
            id = "zm_camo_pap",
            label = "Pack-a-Punch (TranZit / Base ZM Animado)",
            gameScope = CamoGameScope.ZOMBIES,
            category = CamoCategory.ANIMATED,
            defaultFileName = "camo_pap_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT5,
            description = "Grabado metálico de Pack-a-Punch con ondas de energía en Zombies.",
            shaderBehavior = "Shader de circuito en bucle sobre armas mejoradas."
        ),
        T6CamoSlot(
            id = "zm_camo_origins_pap",
            label = "Pack-a-Punch Origins (Azul Animado ZM)",
            gameScope = CamoGameScope.ZOMBIES,
            category = CamoCategory.ANIMATED,
            defaultFileName = "camo_zmb_dlc4_alt_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT5,
            description = "Textura azul elemental del Pack-a-Punch de Origins.",
            shaderBehavior = "Emisivo azul + scroll continuo en DXT5."
        ),
        T6CamoSlot(
            id = "zm_camo_afterlife",
            label = "Afterlife Mob of the Dead (Animado ZM)",
            gameScope = CamoGameScope.ZOMBIES,
            category = CamoCategory.ANIMATED,
            defaultFileName = "camo_afterlife_col.iwi",
            recommendedFormat = IwiPixelFormat.DXT5,
            description = "Camo eléctrico de Alcatraz / Mob of the Dead en modo Zombies.",
            shaderBehavior = "Scroll UV rápido + canal Alfa DXT5."
        )
    )

    fun slotsForScope(scope: CamoGameScope): List<T6CamoSlot> {
        return slots.filter { it.gameScope == scope }
    }

    val recipes: List<ProceduralCamoRecipe> = listOf(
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
            defaultGlowBoost = 35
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
            defaultGlowBoost = 42
        ),
        ProceduralCamoRecipe(
            id = "cyber_circuit",
            label = "Circuito Cyborg Naranja",
            category = CamoCategory.ANIMATED,
            previewColorHex = 0xFFF97316,
            subtitle = "Trazado geométrico neón optimizado para scroll UV",
            defaultBrightness = 4,
            defaultContrast = 22,
            defaultSaturation = 18,
            defaultBlackToAlpha = true,
            defaultGlowBoost = 30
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
            defaultGlowBoost = 38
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
            defaultGlowBoost = 10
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
            title = "1. Camo Estético (Estático) para Multijugador desde tu celular",
            tag = "MP ESTÉTICO",
            steps = listOf(
                "Elige 'Multijugador (MP)' + 'Estético (Estático)' y carga cualquier foto PNG, JPG o WebP de tu galería.",
                "Selecciona un slot MP fácil de equipar (Blue Tiger, Carbon Fiber, Cherry Blossom, Skulls, Gold o Diamond).",
                "Usa resolución 512x512 (ligera) o 1024x1024 (máxima nitidez) y formato DXT1.",
                "Usa Repetición 1x1 para ilustraciones o 2x2 / 3x3 si quieres patrón repetido limpio sobre el arma.",
                "Mantén apagado 'Fondo Negro -> Alfa Glow' para cubrir el 100% del cuerpo del arma."
            )
        ),
        CamoGuideSection(
            title = "2. Camo Animado en Multijugador (Shader BO2 / T6Requiem)",
            tag = "MP ANIMADO",
            steps = listOf(
                "En Multijugador de BO2 la animación la ejecuta el shader del slot que reemplazas (Cyborg, Weaponized 115, Afterlife o Dragon).",
                "Elige 'Multijugador (MP)' + 'Animado (Shader T6)', selecciona uno de esos slots y activa formato DXT5 + 'Fondo Negro -> Alfa Glow'.",
                "Sube Contraste (+20 a +35) y Brillo Glow (+30) y revisa la vista previa animada antes de exportar.",
                "Exporta directo a 't6r/data/images/' o genera el ZIP con la estructura lista."
            )
        ),
        CamoGuideSection(
            title = "3. Creación 100% sin Internet y rutas de instalación",
            tag = "OFFLINE + MP",
            steps = listOf(
                "La app Android funciona 100% sin Internet: decodifica, procesa y compila tu .iwi directamente en el teléfono.",
                "Los camos .iwi funcionan en partidas Multijugador locales con bots o servidores (solo visuales, sin opcode 83).",
                "T6Requiem 2.4.1 (Android): copia el archivo en t6r/data/images/<nombre>.iwi.",
                "Plutonium T6 (PC): copia el archivo en %localappdata%\\Plutonium\\storage\\t6\\images\\<nombre>.iwi."
            )
        )
    )
}
