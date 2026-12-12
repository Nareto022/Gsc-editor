export type CamoCategory = 'STATIC' | 'ANIMATED';

export type CamoGameScope = 'MP' | 'ZM';

export type IwiPixelFormat = 'DXT5' | 'DXT1' | 'RGBA32';

export interface T6CamoSlot {
  id: string;
  label: string;
  gameScope: CamoGameScope;
  category: CamoCategory;
  defaultFileName: string;
  recommendedFormat: IwiPixelFormat;
  description: string;
  shaderBehavior: string;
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

export const T6_CAMO_SLOTS: T6CamoSlot[] = [
  // ================= MULTIJUGADOR (MP) =================
  {
    id: 'mp_camo_cyborg',
    label: 'Cyborg — DLC Multijugador (Animado)',
    gameScope: 'MP',
    category: 'ANIMATED',
    defaultFileName: 'camo_cyborg_col.iwi',
    recommendedFormat: 'DXT5',
    description: 'Slot de Personalización MP: líneas luminosas animadas sobre cuerpo oscuro en Multijugador.',
    shaderBehavior: 'Pulso de brillo por canal Alfa; activa "Fondo Negro -> Alfa Glow" para que el fondo se funda con el arma.',
  },
  {
    id: 'mp_camo_115',
    label: 'Weaponized 115 — DLC Multijugador (Animado)',
    gameScope: 'MP',
    category: 'ANIMATED',
    defaultFileName: 'camo_115_col.iwi',
    recommendedFormat: 'DXT5',
    description: 'Slot MP con shader de energía desplazándose continuamente sobre tus armas de Multijugador.',
    shaderBehavior: 'Scroll UV + brillo aditivo. Contraste alto y DXT5 con alfa.',
  },
  {
    id: 'mp_camo_afterlife',
    label: 'Afterlife — DLC Multijugador (Animado)',
    gameScope: 'MP',
    category: 'ANIMATED',
    defaultFileName: 'camo_afterlife_col.iwi',
    recommendedFormat: 'DXT5',
    description: 'Camo MP con flujo eléctrico continuo en todas tus clases de Multijugador.',
    shaderBehavior: 'Scroll UV rápido + canal Alfa emisivo en DXT5.',
  },
  {
    id: 'mp_camo_dragon',
    label: 'Dragon — DLC Multijugador (Animado)',
    gameScope: 'MP',
    category: 'ANIMATED',
    defaultFileName: 'camo_dragon_col.iwi',
    recommendedFormat: 'DXT5',
    description: 'Escamas incandescentes animadas para clases de Multijugador.',
    shaderBehavior: 'Desplazamiento térmico suave + brillo en zonas claras.',
  },
  {
    id: 'mp_camo_gold',
    label: 'Gold / Oro — Maestría Multijugador (Estético)',
    gameScope: 'MP',
    category: 'STATIC',
    defaultFileName: 'camo_gold_col.iwi',
    recommendedFormat: 'DXT1',
    description: 'Slot de maestría clásico en Multijugador (sin animación). Ideal para acabados metálicos o fotos.',
    shaderBehavior: 'Mapa difuso opaco directo (DXT1) que respeta los reflejos especulares de BO2.',
  },
  {
    id: 'mp_camo_diamond',
    label: 'Diamond / Diamante — Maestría Multijugador (Estético)',
    gameScope: 'MP',
    category: 'STATIC',
    defaultFileName: 'camo_diamond_col.iwi',
    recommendedFormat: 'DXT1',
    description: 'Slot de maestría Diamante MP; excelente para texturas detalladas repetidas.',
    shaderBehavior: 'Estático con repetición en mosaico (2x2 o 3x3 recomendado).',
  },
  {
    id: 'mp_camo_carbon',
    label: 'Carbon Fiber — Base Multijugador (Estético)',
    gameScope: 'MP',
    category: 'STATIC',
    defaultFileName: 'camo_carbon_col.iwi',
    recommendedFormat: 'DXT1',
    description: 'Desbloqueo base de MP muy usado para reemplazar por fotos del celular o diseños limpios.',
    shaderBehavior: 'Textura estática 1:1 opaca sin deformación por shader.',
  },
  {
    id: 'mp_camo_cherry',
    label: 'Cherry Blossom — Base Multijugador (Estético)',
    gameScope: 'MP',
    category: 'STATIC',
    defaultFileName: 'camo_cherry_blossom_col.iwi',
    recommendedFormat: 'DXT1',
    description: 'Slot colorido de Multijugador ideal para estilos anime, ilustraciones o fotos de galería.',
    shaderBehavior: 'Estático con paleta vibrante y contraste equilibrado.',
  },
  {
    id: 'mp_camo_skulls',
    label: 'Skulls / Calaveras — Base Multijugador (Estético)',
    gameScope: 'MP',
    category: 'STATIC',
    defaultFileName: 'camo_skulls_col.iwi',
    recommendedFormat: 'DXT1',
    description: 'Último camo base antes de Oro en MP; textura oscura de alto contraste.',
    shaderBehavior: 'Estático opaco de alta nitidez (512x512 o 1024x1024).',
  },
  {
    id: 'mp_camo_artofwar',
    label: 'Art of War — Base Multijugador (Estético)',
    gameScope: 'MP',
    category: 'STATIC',
    defaultFileName: 'camo_art_of_war_col.iwi',
    recommendedFormat: 'DXT1',
    description: 'Slot geométrico estético muy popular en packs personalizados de Multijugador.',
    shaderBehavior: 'Estático con tinte limpio y repetición configurable.',
  },
  {
    id: 'mp_camo_bluetiger',
    label: 'Blue Tiger / DEVGRU — Base Multijugador (Estético)',
    gameScope: 'MP',
    category: 'STATIC',
    defaultFileName: 'camo_blue_tiger_col.iwi',
    recommendedFormat: 'DXT1',
    description: 'Slot temprano de MP (fácil de tener desbloqueado en cualquier cuenta o bots).',
    shaderBehavior: 'Estático directo; ideal para probar camos desde nivel 1 en MP.',
  },
  {
    id: 'mp_camo_ghostex',
    label: 'Ghostex: Delta 6 / Typhon — Base Multijugador (Estético)',
    gameScope: 'MP',
    category: 'STATIC',
    defaultFileName: 'camo_ghostex_col.iwi',
    recommendedFormat: 'DXT1',
    description: 'Camo táctico base de Multijugador para skins oscuras o minimalistas.',
    shaderBehavior: 'Estático DXT1 con bajo peso en memoria.',
  },
  {
    id: 'mp_camo_dlc_extra',
    label: 'Comics / Octane / Beast / Graffiti — DLC MP (Estético)',
    gameScope: 'MP',
    category: 'STATIC',
    defaultFileName: 'camo_comics_col.iwi',
    recommendedFormat: 'DXT1',
    description: 'Packs DLC estéticos de Multijugador con alta cobertura sobre el receptor del arma.',
    shaderBehavior: 'Mapa difuso estático; ajusta el nombre exacto `.iwi` del DLC que uses.',
  },
  // ================= ZOMBIES (ZM) =================
  {
    id: 'zm_camo_pap',
    label: 'Pack-a-Punch (TranZit / Base ZM Animado)',
    gameScope: 'ZM',
    category: 'ANIMATED',
    defaultFileName: 'camo_pap_col.iwi',
    recommendedFormat: 'DXT5',
    description: 'Grabado metálico de Pack-a-Punch con ondas de energía al mejorar armas en Zombies.',
    shaderBehavior: 'Shader de circuito en bucle sobre armas mejoradas.',
  },
  {
    id: 'zm_camo_origins_pap',
    label: 'Pack-a-Punch Origins (Azul Animado ZM)',
    gameScope: 'ZM',
    category: 'ANIMATED',
    defaultFileName: 'camo_zmb_dlc4_alt_col.iwi',
    recommendedFormat: 'DXT5',
    description: 'Textura azul elemental del Pack-a-Punch de Origins.',
    shaderBehavior: 'Emisivo azul + scroll continuo en DXT5.',
  },
  {
    id: 'zm_camo_afterlife',
    label: 'Afterlife Mob of the Dead (Animado ZM)',
    gameScope: 'ZM',
    category: 'ANIMATED',
    defaultFileName: 'camo_afterlife_col.iwi',
    recommendedFormat: 'DXT5',
    description: 'Camo eléctrico de Alcatraz / Mob of the Dead en modo Zombies.',
    shaderBehavior: 'Scroll UV rápido + canal Alfa DXT5.',
  },
];

export const PROCEDURAL_CAMO_RECIPES: ProceduralCamoRecipe[] = [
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
    defaultGlowBoost: 35,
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
    defaultGlowBoost: 42,
  },
  {
    id: 'cyber_circuit',
    label: 'Circuito Cyborg Naranja',
    category: 'ANIMATED',
    previewTint: '#F97316',
    subtitle: 'Trazado geométrico neón optimizado para scroll UV',
    defaultBrightness: 4,
    defaultContrast: 22,
    defaultSaturation: 18,
    defaultBlackToAlpha: true,
    defaultGlowBoost: 30,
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
    defaultGlowBoost: 38,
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
    defaultGlowBoost: 10,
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

export interface CamoGuideSection {
  title: string;
  tag: string;
  steps: string[];
}

export const CAMO_INSTRUCTIONS_GUIDE: CamoGuideSection[] = [
  {
    title: '1. Cómo hacer un Camo Estético (Estático) para Multijugador desde tu celular',
    tag: 'MULTIJUGADOR ESTÉTICO',
    steps: [
      'Selecciona "Multijugador (MP)" y el modo "Estético (Estático)", luego carga cualquier foto .png/.jpg/.webp de tu galería.',
      'Elige un slot de MP fácil de equipar (ej. Blue Tiger, Carbon Fiber, Cherry Blossom, Skulls, Gold o Diamond).',
      'Usa resolución 512×512 (óptima para Android/PC) o 1024×1024 y formato DXT1 (opaco).',
      'Usa Repetición 1×1 para fotos/ilustraciones o 2×2 / 3×3 para patrones repetidos sin estiramiento.',
      'Mantén apagado "Fondo Negro -> Alfa Glow" en camos estáticos para cubrir todo el cuerpo del arma.',
    ],
  },
  {
    title: '2. Cómo hacer un Camo Animado en Multijugador BO2 (T6 / T6Requiem)',
    tag: 'MULTIJUGADOR ANIMADO',
    steps: [
      'En BO2 Multijugador, la animación la realiza el shader del camo que reemplazas (Cyborg, Weaponized 115, Afterlife o Dragon).',
      'Selecciona "Multijugador (MP)" + "Animado (Shader T6)" y elige un slot animado de MP.',
      'Usa formato DXT5 y activa "Fondo Negro -> Alfa Glow": las zonas negras quedan transparentes y las zonas brillantes fluyen sobre el arma.',
      'Sube Contraste (+20 a +35) y Brillo Glow (+30) y verifica el movimiento en la vista previa "Animado UV" antes de exportar.',
    ],
  },
  {
    title: '3. Uso 100% sin Internet y rutas de instalación en MP',
    tag: 'OFFLINE + RUTAS',
    steps: [
      'Tanto la app Android (APK) como esta Web PWA instalada funcionan 100% sin Internet: todo el procesamiento `.iwi` ocurre en tu dispositivo.',
      'En T6 y T6Requiem los camos `.iwi` aplican igual en partidas Multijugador con bots o servidores (son solo visuales, no dan opcode 83 ni kick).',
      'Si reemplazas un camo con nombre hash `~~-g...iwi` de un pack de MP, pega ese nombre exacto en "Nombre final .iwi".',
      'T6Requiem 2.4.1 (Android): copia el `.iwi` en `t6r/data/images/<nombre>.iwi`.',
      'Plutonium T6 (PC): copia el `.iwi` en `%localappdata%\\Plutonium\\storage\\t6\\images\\<nombre>.iwi`.',
    ],
  },
];
