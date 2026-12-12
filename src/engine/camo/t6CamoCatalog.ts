export type CamoCategory = 'STATIC' | 'ANIMATED';

export type CamoSlotKind = 'animated' | 'native' | 'static';

export type CamoGameScope = 'MP' | 'ZM';

export type IwiPixelFormat = 'DXT5' | 'DXT1' | 'RGBA32';

export type AnimationStyle = 'layered' | 'moving-artwork';

export type CamoLayerRole = 'color' | 'effect' | 'icon';

export interface CamoPackFileSpec {
  name: string;
  role: CamoLayerRole;
  width: number;
  height: number;
  isAlt?: boolean;
}

export interface T6CamoSlot {
  id: string;
  label: string;
  equipName: string;
  gameScope: CamoGameScope;
  category: CamoCategory;
  slotKind: CamoSlotKind;
  supportsAnimationStyle: boolean;
  defaultFileName: string;
  recommendedFormat: IwiPixelFormat;
  description: string;
  shaderBehavior: string;
  hintNote: string;
  packFiles: CamoPackFileSpec[];
}

export interface ProceduralCamoRecipe {
  id: string;
  label: string;
  category: CamoCategory;
  previewTint: string;
  subtitle: string;
  defaultBrightness: number;
  defaultContrast: number;
  defaultSaturation: number;
  defaultBlackToAlpha: boolean;
  defaultGlowBoost: number;
}

export interface CamoGuideSection {
  title: string;
  tag: string;
  steps: string[];
}

export const T6_CAMO_SLOTS: T6CamoSlot[] = [
  // ================= MULTIJUGADOR (MP) — ANIMADOS =================
  {
    id: 'cyborg',
    label: 'Cyborg — Animado DLC MP',
    equipName: 'Cyborg',
    gameScope: 'MP',
    category: 'ANIMATED',
    slotKind: 'animated',
    supportsAnimationStyle: true,
    defaultFileName: '~-gcamo_cybertron_col.iwi',
    recommendedFormat: 'DXT5',
    description: 'Camo DLC animado de Multijugador con capas de brillo y calor.',
    shaderBehavior: 'Incluye mapa base (~-gcamo_cybertron_col.iwi) + capas animadas glow, heat y reveal.',
    hintNote: 'El trim metálico compartido de Cyborg permanece original en el arma.',
    packFiles: [
      { name: '~-gcamo_cybertron_col.iwi', role: 'color', width: 512, height: 512 },
      { name: 'camo_cybertron_glow.iwi', role: 'effect', width: 256, height: 256 },
      { name: 'camo_cybertron_heat.iwi', role: 'effect', width: 256, height: 256 },
      { name: 'camo_cybertron_reveal.iwi', role: 'effect', width: 512, height: 512 },
      { name: 'menu_camo_mtx_cybertron.iwi', role: 'icon', width: 256, height: 128 },
      { name: 'menu_camo_mtx_cybertron_32.iwi', role: 'icon', width: 32, height: 32 },
    ],
  },
  {
    id: 'dragon',
    label: 'Dragon — Animado DLC MP',
    equipName: 'Dragon',
    gameScope: 'MP',
    category: 'ANIMATED',
    slotKind: 'animated',
    supportsAnimationStyle: true,
    defaultFileName: '~-gcamo_dragon_col.iwi',
    recommendedFormat: 'DXT5',
    description: 'Camo DLC animado de escamas incandescentes para Multijugador.',
    shaderBehavior: 'Genera color principal/alterno + capas ember, heat y reveal en 512×512.',
    hintNote: 'Soporta obra estática con brasas encima u obra desplazándose sobre el arma.',
    packFiles: [
      { name: '~-gcamo_dragon_col.iwi', role: 'color', width: 512, height: 512 },
      { name: '~-gcamo_dragon_alt_col.iwi', role: 'color', width: 512, height: 512, isAlt: true },
      { name: 't6_mtl_camo_dragon_ember.iwi', role: 'effect', width: 512, height: 512 },
      { name: 't6_mtl_camo_dragon_heat.iwi', role: 'effect', width: 512, height: 512 },
      { name: 't6_mtl_camo_dragon_reveal.iwi', role: 'effect', width: 512, height: 512 },
      { name: 'camo_dragon_reveal.iwi', role: 'effect', width: 512, height: 512 },
      { name: 'menu_camo_mtx_dragon.iwi', role: 'icon', width: 256, height: 128 },
      { name: 'menu_camo_mtx_dragon_32.iwi', role: 'icon', width: 32, height: 32 },
    ],
  },
  {
    id: 'afterlife',
    label: 'Afterlife — Animado DLC MP',
    equipName: 'Afterlife',
    gameScope: 'MP',
    category: 'ANIMATED',
    slotKind: 'animated',
    supportsAnimationStyle: true,
    defaultFileName: '~-gcamo_mystic_col.iwi',
    recommendedFormat: 'DXT5',
    description: 'Flujo eléctrico místico animado en todas tus armas de Multijugador.',
    shaderBehavior: 'Compila mystic_col + mystic_alt_col + capas ember, heat y reveal.',
    hintNote: 'Las superficies alternas (_alt_col) de Afterlife permanecen estáticas.',
    packFiles: [
      { name: '~-gcamo_mystic_col.iwi', role: 'color', width: 512, height: 512 },
      { name: '~-gcamo_mystic_alt_col.iwi', role: 'color', width: 256, height: 256, isAlt: true },
      { name: 'camo_mystic_ember.iwi', role: 'effect', width: 512, height: 512 },
      { name: 'camo_mystic_heat.iwi', role: 'effect', width: 512, height: 512 },
      { name: 'camo_mystic_reveal.iwi', role: 'effect', width: 512, height: 512 },
      { name: 'menu_camo_mtx_afterlife.iwi', role: 'icon', width: 256, height: 128 },
      { name: 'menu_camo_mtx_afterlife_32.iwi', role: 'icon', width: 32, height: 32 },
    ],
  },

  // ================= MULTIJUGADOR (MP) — EFECTOS NATIVOS =================
  {
    id: 'weaponized-115',
    label: 'Weaponized 115 — Efectos Nativos MP',
    equipName: 'Weaponized 115',
    gameScope: 'MP',
    category: 'ANIMATED',
    slotKind: 'native',
    supportsAnimationStyle: false,
    defaultFileName: '~-gmtl_t6_wpn_toxic_camo_col.iwi',
    recommendedFormat: 'DXT5',
    description: 'Reemplaza Weaponized 115 con tu diseño manteniendo los efectos nativos del shader en el juego.',
    shaderBehavior: 'Genera col, col2 y capa emisiva (_e) con ajuste de densidad, rotación y glow.',
    hintNote: 'Sus efectos materiales nativos de BO2 permanecen activos en Multijugador.',
    packFiles: [
      { name: '~-gmtl_t6_wpn_toxic_camo_col.iwi', role: 'color', width: 512, height: 512 },
      { name: '~-gmtl_t6_wpn_toxic_camo_col2.iwi', role: 'color', width: 512, height: 512, isAlt: true },
      { name: '~-gmtl_t6_wpn_toxic_camo_e.iwi', role: 'effect', width: 512, height: 512 },
      { name: 'menu_camo_mtx_w115.iwi', role: 'icon', width: 256, height: 128 },
      { name: 'menu_camo_mtx_w115_32.iwi', role: 'icon', width: 32, height: 32 },
    ],
  },

  // ================= MULTIJUGADOR (MP) — NO ANIMADOS (ESTÉTICOS) =================
  {
    id: 'paladin',
    label: 'Paladin — Estético DLC MP',
    equipName: 'Paladin',
    gameScope: 'MP',
    category: 'STATIC',
    slotKind: 'static',
    supportsAnimationStyle: false,
    defaultFileName: '~-gcamo_armor_col.iwi',
    recommendedFormat: 'DXT1',
    description: 'Textura principal y alterna de Paladin con acabado limpio de alta cobertura.',
    shaderBehavior: 'Estático opaco (col + alt_col 512×512 + íconos de menú).',
    hintNote: 'Ideal para diseños ilustrativos o fotos del celular con detalles finos.',
    packFiles: [
      { name: '~-gcamo_armor_col.iwi', role: 'color', width: 512, height: 512 },
      { name: '~-gcamo_armor_alt_col.iwi', role: 'color', width: 512, height: 512, isAlt: true },
      { name: 'menu_camo_mtx_armor.iwi', role: 'icon', width: 256, height: 128 },
      { name: 'menu_camo_mtx_armor_32.iwi', role: 'icon', width: 32, height: 32 },
    ],
  },
  {
    id: 'carbon-fiber',
    label: 'Carbon Fiber — Base MP (Estético)',
    equipName: 'Carbon Fiber',
    gameScope: 'MP',
    category: 'STATIC',
    slotKind: 'static',
    supportsAnimationStyle: false,
    defaultFileName: '~-gcamo_carbon_fiber_col.iwi',
    recommendedFormat: 'DXT1',
    description: 'Textura principal Carbon Fiber; el trim compartido del arma queda original.',
    shaderBehavior: 'Estático limpio 1:1 sin deformación por shader en Multijugador.',
    hintNote: 'El trim metálico del arma no se ve afectado.',
    packFiles: [
      { name: '~-gcamo_carbon_fiber_col.iwi', role: 'color', width: 256, height: 256 },
      { name: 'menu_camo_carbon_pattern.iwi', role: 'icon', width: 256, height: 128 },
    ],
  },
  {
    id: 'pack-a-punch',
    label: 'Pack-a-Punch — DLC Multijugador (Estético)',
    equipName: 'Pack-a-Punch',
    gameScope: 'MP',
    category: 'STATIC',
    slotKind: 'static',
    supportsAnimationStyle: false,
    defaultFileName: '~-gcamo_etching_col.iwi',
    recommendedFormat: 'DXT1',
    description: 'Slot Pack-a-Punch de Multijugador (grabado metálico estático de 512×512).',
    shaderBehavior: 'Mapa difuso principal ~-gcamo_etching_col.iwi + íconos de menú MP.',
    hintNote: 'Equipa Pack-a-Punch en Multijugador tras copiar la carpeta images.',
    packFiles: [
      { name: '~-gcamo_etching_col.iwi', role: 'color', width: 512, height: 512 },
      { name: 'menu_camo_mtx3_pap.iwi', role: 'icon', width: 256, height: 128 },
      { name: 'menu_camo_mtx3_pap_32.iwi', role: 'icon', width: 32, height: 32 },
    ],
  },
  {
    id: 'bacon',
    label: 'Bacon — DLC Multijugador (Estético)',
    equipName: 'Bacon',
    gameScope: 'MP',
    category: 'STATIC',
    slotKind: 'static',
    supportsAnimationStyle: false,
    defaultFileName: '~-gcamo_bacon_col.iwi',
    recommendedFormat: 'DXT1',
    description: 'Texturas principal (512×512) y alterna (256×256) para el camo Bacon en MP.',
    shaderBehavior: 'Cobertura total sobre receptor y piezas alternas del arma.',
    hintNote: 'Funciona muy bien con fotos coloridas o texturas repetidas.',
    packFiles: [
      { name: '~-gcamo_bacon_col.iwi', role: 'color', width: 512, height: 512 },
      { name: '~-gcamo_bacon_alt_col.iwi', role: 'color', width: 256, height: 256, isAlt: true },
      { name: 'menu_camo_mtx_bacon.iwi', role: 'icon', width: 256, height: 128 },
      { name: 'menu_camo_mtx_bacon_32.iwi', role: 'icon', width: 32, height: 32 },
    ],
  },
  {
    id: 'gold',
    label: 'Gold / Oro — Maestría MP (Estético)',
    equipName: 'Gold',
    gameScope: 'MP',
    category: 'STATIC',
    slotKind: 'static',
    supportsAnimationStyle: false,
    defaultFileName: '~-gcamo_gold_col.iwi',
    recommendedFormat: 'DXT1',
    description: 'Camo metálico Gold: tu diseño tiñe el brillo metálico sobre la base oscura del juego.',
    shaderBehavior: 'Incluye mapa principal y alterno (128×128) respetando reflejos especulares.',
    hintNote: 'Las zonas brillantes de tu imagen resaltan con reflejo metálico en BO2.',
    packFiles: [
      { name: '~-gcamo_gold_col.iwi', role: 'color', width: 128, height: 128 },
      { name: '~-gcamo_gold_alt_col.iwi', role: 'color', width: 128, height: 128, isAlt: true },
    ],
  },
  {
    id: 'diamond',
    label: 'Diamond / Diamante — Maestría MP (Estético)',
    equipName: 'Diamond',
    gameScope: 'MP',
    category: 'STATIC',
    slotKind: 'static',
    supportsAnimationStyle: false,
    defaultFileName: '~-gcamo_diamond_alt_col.iwi',
    recommendedFormat: 'DXT1',
    description: 'Camo Diamante: tu obra colorea el patrón base mientras los cristales conservan relieve.',
    shaderBehavior: 'Estático con repetición en mosaico recomendado (2× o 3× más denso).',
    hintNote: 'El relieve de los diamantes del juego se conserva sobre tu color.',
    packFiles: [
      { name: '~-gcamo_diamond_alt_col.iwi', role: 'color', width: 32, height: 32, isAlt: true },
    ],
  },
  {
    id: 'devgru',
    label: 'DEVGRU — Base Nivel 1 MP (Estético)',
    equipName: 'DEVGRU',
    gameScope: 'MP',
    category: 'STATIC',
    slotKind: 'static',
    supportsAnimationStyle: false,
    defaultFileName: 't6_camo_devgru_pattern.iwi',
    recommendedFormat: 'DXT1',
    description: 'Camo digital DEVGRU (patrón 256×256 + tono sólido 32×32).',
    shaderBehavior: 'Desbloqueo temprano en Multijugador; ideal para probar camos desde nivel bajo.',
    hintNote: 'Incluye patrón principal y capa sólida complementaria.',
    packFiles: [
      { name: 't6_camo_devgru_pattern.iwi', role: 'color', width: 256, height: 256 },
      { name: 't6_camo_devgru_solid.iwi', role: 'color', width: 32, height: 32, isAlt: true },
    ],
  },
  {
    id: 'atacs-au',
    label: 'A-TACS AU — Base MP (Estético)',
    equipName: 'A-TACS AU',
    gameScope: 'MP',
    category: 'STATIC',
    slotKind: 'static',
    supportsAnimationStyle: false,
    defaultFileName: 't6_camo_atacs_pattern.iwi',
    recommendedFormat: 'DXT1',
    description: 'Camo táctico A-TACS AU (patrón 256×256 + tono sólido 32×32 + ícono).',
    shaderBehavior: 'Fácil de desbloquear en partidas públicas o bots en Multijugador.',
    hintNote: 'Incluye ícono personalizado en la pantalla de camos.',
    packFiles: [
      { name: 't6_camo_atacs_pattern.iwi', role: 'color', width: 256, height: 256 },
      { name: 't6_camo_atacs_solid.iwi', role: 'color', width: 32, height: 32, isAlt: true },
      { name: 'menu_camo_atacs_pattern.iwi', role: 'icon', width: 256, height: 128 },
    ],
  },
  {
    id: 'erdl',
    label: 'ERDL — Base MP (Estético)',
    equipName: 'ERDL',
    gameScope: 'MP',
    category: 'STATIC',
    slotKind: 'static',
    supportsAnimationStyle: false,
    defaultFileName: 't6_camo_erdl_pattern.iwi',
    recommendedFormat: 'DXT1',
    description: 'Camo clásico ERDL (patrón 128×128 + tono sólido 32×32 + ícono).',
    shaderBehavior: 'Estático ligero compatible con todas las armas primarias y secundarias MP.',
    hintNote: 'Excelente opción liviana para teléfonos o mods compactos.',
    packFiles: [
      { name: 't6_camo_erdl_pattern.iwi', role: 'color', width: 128, height: 128 },
      { name: 't6_camo_erdl_solid.iwi', role: 'color', width: 32, height: 32, isAlt: true },
      { name: 'menu_camo_erdl_pattern.iwi', role: 'icon', width: 256, height: 128 },
    ],
  },

  // ================= ZOMBIES (ZM) =================
  {
    id: 'zm_pap_tranzit',
    label: 'Pack-a-Punch TranZit / Base (Animado ZM)',
    equipName: 'Pack-a-Punch (ZM)',
    gameScope: 'ZM',
    category: 'ANIMATED',
    slotKind: 'native',
    supportsAnimationStyle: false,
    defaultFileName: '~-gcamo_etching_col.iwi',
    recommendedFormat: 'DXT5',
    description: 'Grabado Pack-a-Punch al mejorar cualquier arma en mapas base de Zombies.',
    shaderBehavior: 'Reemplaza la textura principal del PaP respetando los circuitos del juego.',
    hintNote: 'Aplica al mejorar tu arma en la máquina Pack-a-Punch.',
    packFiles: [
      { name: '~-gcamo_etching_col.iwi', role: 'color', width: 512, height: 512 },
    ],
  },
  {
    id: 'zm_origins_pap',
    label: 'Pack-a-Punch Origins Azul (Animado ZM)',
    equipName: 'Origins PaP',
    gameScope: 'ZM',
    category: 'ANIMATED',
    slotKind: 'native',
    supportsAnimationStyle: false,
    defaultFileName: '~-gcamo_zmb_dlc4_alt_col.iwi',
    recommendedFormat: 'DXT5',
    description: 'Textura azul elemental 115 de Pack-a-Punch en el mapa Origins.',
    shaderBehavior: 'Canal alfa emisivo azul + scroll continuo DXT5.',
    hintNote: 'Visible en armas mejoradas de Origins.',
    packFiles: [
      { name: '~-gcamo_zmb_dlc4_alt_col.iwi', role: 'color', width: 512, height: 512 },
    ],
  },
  {
    id: 'zm_motd_afterlife',
    label: 'Mob of the Dead Afterlife (Animado ZM)',
    equipName: 'Mob of the Dead PaP',
    gameScope: 'ZM',
    category: 'ANIMATED',
    slotKind: 'animated',
    supportsAnimationStyle: true,
    defaultFileName: '~-gcamo_zmb_dlc2_col.iwi',
    recommendedFormat: 'DXT5',
    description: 'Camo Pack-a-Punch volcánico/Afterlife de Alcatraz (Mob of the Dead).',
    shaderBehavior: 'Incluye mapa base + capas ember, heat y reveal animadas de DLC2.',
    hintNote: 'Soporta estilo estático con brasas o textura en movimiento.',
    packFiles: [
      { name: '~-gcamo_zmb_dlc2_col.iwi', role: 'color', width: 512, height: 512 },
      { name: '~-gcamo_zmb_dlc2_alt_col.iwi', role: 'color', width: 128, height: 128, isAlt: true },
      { name: 'camo_zmb_dlc2_ember.iwi', role: 'effect', width: 512, height: 512 },
      { name: 'camo_zmb_dlc2_heat.iwi', role: 'effect', width: 512, height: 512 },
      { name: 'camo_zmb_dlc2_reveal.iwi', role: 'effect', width: 512, height: 512 },
    ],
  },
];

export const PROCEDURAL_CAMO_RECIPES: ProceduralCamoRecipe[] = [
  {
    id: 'cyber_circuit',
    label: 'Circuito Cyborg Naranja',
    category: 'ANIMATED',
    previewTint: '#F97316',
    subtitle: 'Trazado geométrico neón optimizado para scroll UV en Multijugador',
    defaultBrightness: 4,
    defaultContrast: 22,
    defaultSaturation: 18,
    defaultBlackToAlpha: true,
    defaultGlowBoost: 50,
  },
  {
    id: 'afterlife_arc',
    label: 'Arco Eléctrico Afterlife',
    category: 'ANIMATED',
    previewTint: '#06B6D4',
    subtitle: 'Rayos cian de alto contraste con canal alfa luminoso',
    defaultBrightness: 8,
    defaultContrast: 28,
    defaultSaturation: 25,
    defaultBlackToAlpha: true,
    defaultGlowBoost: 60,
  },
  {
    id: 'plasma_115',
    label: 'Plasma 115 Neón',
    category: 'ANIMATED',
    previewTint: '#10B981',
    subtitle: 'Venas de energía verde sobre negro para shader animado',
    defaultBrightness: 5,
    defaultContrast: 24,
    defaultSaturation: 20,
    defaultBlackToAlpha: true,
    defaultGlowBoost: 50,
  },
  {
    id: 'dark_matter',
    label: 'Nebulosa Cosmos Violeta',
    category: 'ANIMATED',
    previewTint: '#A855F7',
    subtitle: 'Flujo estelar púrpura estilo Dark Matter animado',
    defaultBrightness: 6,
    defaultContrast: 20,
    defaultSaturation: 30,
    defaultBlackToAlpha: true,
    defaultGlowBoost: 60,
  },
  {
    id: 'tactical_gold',
    label: 'Oro Grabado Táctico',
    category: 'STATIC',
    previewTint: '#F59E0B',
    subtitle: 'Acabado metálico dorado estático de alta nitidez',
    defaultBrightness: 6,
    defaultContrast: 16,
    defaultSaturation: 12,
    defaultBlackToAlpha: false,
    defaultGlowBoost: 20,
  },
  {
    id: 'carbon_hex',
    label: 'Fibra Hexagonal Obsidian',
    category: 'STATIC',
    previewTint: '#64748B',
    subtitle: 'Tejido hexagonal técnico ideal para camos estéticos limpios',
    defaultBrightness: 0,
    defaultContrast: 18,
    defaultSaturation: 0,
    defaultBlackToAlpha: false,
    defaultGlowBoost: 0,
  },
];

export const CAMO_INSTRUCTIONS_GUIDE: CamoGuideSection[] = [
  {
    title: '1. Flujo en 2 pasos (Estilo Plutonium Camos — 100% Offline)',
    tag: 'MP & ZM',
    steps: [
      'Paso 01: Elige el slot exacto de Black Ops 2 que vas a reemplazar en Multijugador (ej. Cyborg, Dragon, Afterlife, Weaponized 115, Gold, Carbon Fiber o DEVGRU).',
      'Sube cualquier foto cuadrada (.png, .jpg, .webp) desde la galería de tu celular o selecciona un patrón base procedural.',
      'Paso 02: Revisa el camo en el visor BO2 con zoom, elige entre "Obra estática + efectos animados" o "Obra en movimiento", y ajusta Glow %, Tamaño de detalle (1× a 4×) y Rotación (0°–270°).',
      'Descarga el pack completo multi-archivo `.zip` o guarda directamente en la carpeta `images/` de T6Requiem o Plutonium.',
    ],
  },
  {
    title: '2. Diferencia entre "Obra estática + efectos" y "Obra en movimiento"',
    tag: 'ANIMADOS MP',
    steps: [
      'Obra estática + efectos animados: mantiene tu foto fija sobre el cuerpo del arma y anima las capas de brillo (`_glow`, `_heat`, `_ember`, `_reveal`) encima.',
      'Obra en movimiento: inyecta tu imagen dentro del mapa térmico (`_heat`) y ajusta `_col` + `_reveal` para que tu propia imagen se deslice continuamente por el arma en Multijugador.',
      'La velocidad y dirección exacta del desplazamiento las controla el motor shader de Black Ops 2 según el camo elegido.',
    ],
  },
  {
    title: '3. Rutas de instalación (Sin cuenta y sin Internet)',
    tag: 'OFFLINE + T6',
    steps: [
      'Toda la compilación `.iwi` v27 (0x1B) y el empaquetado `.zip` suceden localmente dentro de tu dispositivo sin conexión ni inicio de sesión.',
      'T6Requiem 2.4.1 (Android): copia TODOS los archivos `.iwi` generados dentro de `t6r/data/images/`.',
      'Plutonium T6 (PC): copia TODOS los `.iwi` dentro de `%localappdata%\\Plutonium\\storage\\t6\\images\\`.',
      'Reinicia Black Ops 2 Multijugador y equipa el camo correspondiente (ej. Cyborg o Gold). No provoca opcode 83 ni kick.',
    ],
  },
];
