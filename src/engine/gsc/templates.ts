export type T6GameMode = 'MULTIPLAYER' | 'ZOMBIES';
export type T6ClientTarget = 'PLUTONIUM' | 'T6_REQUIEM';

export interface GscFile {
  id: string;
  name: string;
  relativePath?: string;
  content: string;
  isEntryPoint: boolean;
  includeInBundle: boolean;
}

export interface GscProject {
  name: string;
  gameMode: T6GameMode;
  files: GscFile[];
}

export interface T6MenuTemplate {
  id: string;
  title: string;
  subtitle: string;
  controlsSummary: string;
  project: GscProject;
}

export type T6OptionKind = 'TOGGLE' | 'WEAPON' | 'DVAR' | 'CUSTOM';

export function getPlutoniumSubfolder(mode: T6GameMode): string {
  return mode === 'MULTIPLAYER' ? 'scripts/mp' : 'scripts/zm';
}

export function getClientScriptFolder(client: T6ClientTarget, mode: T6GameMode): string {
  const sub = getPlutoniumSubfolder(mode);
  return client === 'T6_REQUIEM' ? `t6r/data/${sub}` : `%localappdata%\\Plutonium\\storage\\t6\\${sub.replace('/', '\\')}`;
}

export function createMultiplayerTemplate(): T6MenuTemplate {
  return {
    id: 't6_mp_base',
    title: 'Base Mod Menú MP / Custom Games',
    subtitle: 'Multi-archivo con submenús, HUD limpio, God Mode, Armas y Gravedad para partidas con bots o locales.',
    controlsSummary: 'Abrir: Apuntar + Cuchillo | Mover: Cruceta Arriba/Abajo | Elegir: Usar | Atrás: Cuchillo',
    project: {
      name: 'T6 MP Mod Menu',
      gameMode: 'MULTIPLAYER',
      files: [
        {
          id: 'mp_main',
          name: 'main_menu.gsc',
          isEntryPoint: true,
          includeInBundle: true,
          content: `#include maps\\mp\\_utility;
#include common_scripts\\utility;
#include maps\\mp\\gametypes\\_hud_util;

init()
{
    level thread onPlayerConnect();
}

onPlayerConnect()
{
    for(;;)
    {
        level waittill("connected", player);
        player thread onPlayerSpawned();
    }
}

onPlayerSpawned()
{
    self endon("disconnect");
    level endon("game_ended");

    self.menuOpen = false;
    self.menuInitialized = false;

    for(;;)
    {
        self waittill("spawned_player");

        if(!self.menuInitialized && self isHost())
        {
            self.menuInitialized = true;
            self thread initMenuSystem();
            self iPrintLn("^3Mod Menu listo: ^7Apuntar + Cuchillo para abrir");
        }
    }
}

initMenuSystem()
{
    self endon("disconnect");
    self initMenuStructure();
    self thread monitorMenuInput();
}

initMenuStructure()
{
    self.menu = spawn("script_origin", self.origin);
    self.menu.current = "Principal";
    self.menu.cursor = 0;
    self.menu.items = [];
    self.menu.parents = [];

    self addMenu("Principal", undefined);
    self addOption("Principal", "Submenu Jugador", ::openSubmenu, "Jugador");
    self addOption("Principal", "Submenu Armas", ::openSubmenu, "Armas");
    self addOption("Principal", "Submenu Partida", ::openSubmenu, "Partida");

    self addMenu("Jugador", "Principal");
    self addOption("Jugador", "God Mode", ::toggleGodMode);
    self addOption("Jugador", "Municion Infinita", ::toggleUnlimitedAmmo);
    self addOption("Jugador", "Velocidad x2", ::toggleSuperSpeed);

    self addMenu("Armas", "Principal");
    self addOption("Armas", "Dar DSR-50", ::giveCustomWeapon, "dsr50_mp");
    self addOption("Armas", "Dar MSMC", ::giveCustomWeapon, "msmc_mp");
    self addOption("Armas", "Rellenar Municion", ::refillAmmo);

    self addMenu("Partida", "Principal");
    self addOption("Partida", "Baja Gravedad", ::toggleLowGravity);
    self addOption("Partida", "Anuncio Global", ::sendGlobalMessage);
}

monitorMenuInput()
{
    self endon("disconnect");

    for(;;)
    {
        if(!self.menuOpen)
        {
            if(self adsButtonPressed() && self meleeButtonPressed())
            {
                self openMenuUI();
                wait 0.25;
            }
        }
        else
        {
            if(self actionSlotOneButtonPressed())
            {
                self moveCursor(-1);
                wait 0.15;
            }
            else if(self actionSlotTwoButtonPressed())
            {
                self moveCursor(1);
                wait 0.15;
            }
            else if(self useButtonPressed())
            {
                self executeCurrentOption();
                wait 0.2;
            }
            else if(self meleeButtonPressed())
            {
                self navigateBack();
                wait 0.2;
            }
        }
        wait 0.05;
    }
}`,
        },
        {
          id: 'mp_hud',
          name: 'menu_hud.gsc',
          isEntryPoint: false,
          includeInBundle: true,
          content: `#include maps\\mp\\gametypes\\_hud_util;

addMenu(menuId, parentId)
{
    self.menu.items[menuId] = [];
    self.menu.parents[menuId] = parentId;
}

addOption(menuId, label, func, arg)
{
    opt = spawn("script_origin", (0, 0, 0));
    opt.label = label;
    opt.func = func;
    opt.arg = arg;
    idx = self.menu.items[menuId].size;
    self.menu.items[menuId][idx] = opt;
}

openSubmenu(targetMenu)
{
    self.menu.current = targetMenu;
    self.menu.cursor = 0;
    self refreshMenuText();
}

navigateBack()
{
    parent = self.menu.parents[self.menu.current];
    if(isDefined(parent))
    {
        self openSubmenu(parent);
    }
    else
    {
        self closeMenuUI();
    }
}

moveCursor(delta)
{
    count = self.menu.items[self.menu.current].size;
    if(count <= 0)
    {
        return;
    }
    self.menu.cursor += delta;
    if(self.menu.cursor < 0)
    {
        self.menu.cursor = count - 1;
    }
    if(self.menu.cursor >= count)
    {
        self.menu.cursor = 0;
    }
    self refreshMenuText();
}

executeCurrentOption()
{
    opts = self.menu.items[self.menu.current];
    selected = opts[self.menu.cursor];
    if(isDefined(selected.arg))
    {
        self thread [[selected.func]](selected.arg);
    }
    else
    {
        self thread [[selected.func]]();
    }
}

openMenuUI()
{
    self.menuOpen = true;
    self.menu.bg = self createRectangle("CENTER", "CENTER", 180, 0, 190, 220, (0, 0, 0), 0.75, 0);
    self.menu.titleHud = self createFontString("objective", 1.5);
    self.menu.titleHud setPoint("CENTER", "CENTER", 180, -85);
    self.menu.lines = [];
    self refreshMenuText();
}

refreshMenuText()
{
    self destroyOptionLines();
    self.menu.titleHud setText("^3" + self.menu.current);

    opts = self.menu.items[self.menu.current];
    for(i = 0; i < opts.size; i++)
    {
        lineHud = self createFontString("objective", 1.2);
        lineHud setPoint("CENTER", "CENTER", 180, -50 + (i * 20));
        if(i == self.menu.cursor)
        {
            lineHud setText("^2> " + opts[i].label);
        }
        else
        {
            lineHud setText("^7" + opts[i].label);
        }
        self.menu.lines[i] = lineHud;
    }
}

closeMenuUI()
{
    self.menuOpen = false;
    self destroyOptionLines();
    if(isDefined(self.menu.titleHud))
    {
        self.menu.titleHud destroyElem();
    }
    if(isDefined(self.menu.bg))
    {
        self.menu.bg destroy();
    }
}

destroyOptionLines()
{
    if(!isDefined(self.menu.lines))
    {
        return;
    }
    for(i = 0; i < self.menu.lines.size; i++)
    {
        if(isDefined(self.menu.lines[i]))
        {
            self.menu.lines[i] destroyElem();
        }
    }
    self.menu.lines = [];
}

createRectangle(align, relative, x, y, width, height, color, alpha, sort)
{
    bar = newClientHudElem(self);
    bar setShader("white", width, height);
    bar setPoint(align, relative, x, y);
    bar.color = color;
    bar.alpha = alpha;
    bar.sort = sort;
    return bar;
}`,
        },
        {
          id: 'mp_options',
          name: 'menu_options.gsc',
          isEntryPoint: false,
          includeInBundle: true,
          content: `toggleGodMode()
{
    if(!isDefined(self.godEnabled))
    {
        self.godEnabled = false;
    }
    self.godEnabled = !self.godEnabled;
    if(self.godEnabled)
    {
        self enableInvulnerability();
        self iPrintLn("God Mode: ^2ON");
    }
    else
    {
        self disableInvulnerability();
        self iPrintLn("God Mode: ^1OFF");
    }
}

toggleUnlimitedAmmo()
{
    self endon("disconnect");
    if(!isDefined(self.infAmmo))
    {
        self.infAmmo = false;
    }
    self.infAmmo = !self.infAmmo;
    self iPrintLn("Municion Infinita: " + self.infAmmo);

    while(self.infAmmo)
    {
        weap = self getCurrentWeapon();
        if(weap != "none")
        {
            self setWeaponAmmoClip(weap, 99);
            self giveMaxAmmo(weap);
        }
        wait 0.1;
    }
}

toggleSuperSpeed()
{
    if(!isDefined(self.fastSpeed))
    {
        self.fastSpeed = false;
    }
    self.fastSpeed = !self.fastSpeed;
    if(self.fastSpeed)
    {
        self setMoveSpeedScale(2.0);
        self iPrintLn("Velocidad: ^2x2");
    }
    else
    {
        self setMoveSpeedScale(1.0);
        self iPrintLn("Velocidad: ^1Normal");
    }
}

giveCustomWeapon(weaponName)
{
    self giveWeapon(weaponName);
    self switchToWeapon(weaponName);
    self giveMaxAmmo(weaponName);
    self iPrintLn("Arma entregada: ^3" + weaponName);
}

refillAmmo()
{
    weap = self getCurrentWeapon();
    self giveMaxAmmo(weap);
    self iPrintLn("^2Municion rellenada");
}

toggleLowGravity()
{
    if(!isDefined(level.lowGrav))
    {
        level.lowGrav = false;
    }
    level.lowGrav = !level.lowGrav;
    if(level.lowGrav)
    {
        setDvar("bg_gravity", "250");
        self iPrintLn("Gravedad: ^2Baja");
    }
    else
    {
        setDvar("bg_gravity", "800");
        self iPrintLn("Gravedad: ^1Normal");
    }
}

sendGlobalMessage()
{
    players = getPlayers();
    for(i = 0; i < players.size; i++)
    {
        players[i] iPrintLnBold("^3Partida Privada T6 ^7- Mod Menu Activo");
    }
}`,
        },
      ],
    },
  };
}

export function createZombiesTemplate(): T6MenuTemplate {
  return {
    id: 't6_zm_base',
    title: 'Base Mod Menú Zombies (ZM)',
    subtitle: 'Adaptado a partidas privadas/solo de Zombies T6 con puntos, Ray Gun, Munición Infinita y God Mode.',
    controlsSummary: 'Abrir: Apuntar + Cuchillo | Mover: Cruceta Arriba/Abajo | Elegir: Usar | Cerrar: Cuchillo',
    project: {
      name: 'T6 Zombies Mod Menu',
      gameMode: 'ZOMBIES',
      files: [
        {
          id: 'zm_main',
          name: 'zm_main_menu.gsc',
          isEntryPoint: true,
          includeInBundle: true,
          content: `#include maps\\mp\\_utility;
#include common_scripts\\utility;
#include maps\\mp\\gametypes\\_hud_util;
#include maps\\mp\\zombies\\_zm_utility;

init()
{
    level thread onPlayerConnect();
}

onPlayerConnect()
{
    for(;;)
    {
        level waittill("connected", player);
        player thread onPlayerSpawned();
    }
}

onPlayerSpawned()
{
    self endon("disconnect");
    level endon("end_game");

    self.menuOpen = false;
    self.menuReady = false;

    for(;;)
    {
        self waittill("spawned_player");
        if(!self.menuReady && self isHost())
        {
            self.menuReady = true;
            self thread startZmMenu();
            self iPrintLn("^6ZM Menu listo: ^7Apuntar + Cuchillo");
        }
    }
}

startZmMenu()
{
    self endon("disconnect");
    self.zmCurrentMenu = "Zombies";
    self.zmCursor = 0;
    self.zmOptions = [];

    self addZmOption("God Mode", ::zmToggleGod);
    self addZmOption("Sumar +10000 Puntos", ::zmGivePoints);
    self addZmOption("Dar Ray Gun", ::zmGiveRayGun);
    self addZmOption("Municion Infinita", ::zmUnlimitedAmmo);

    for(;;)
    {
        if(!self.menuOpen)
        {
            if(self adsButtonPressed() && self meleeButtonPressed())
            {
                self zmOpenHud();
                wait 0.25;
            }
        }
        else
        {
            if(self actionSlotOneButtonPressed())
            {
                self zmMoveCursor(-1);
                wait 0.15;
            }
            else if(self actionSlotTwoButtonPressed())
            {
                self zmMoveCursor(1);
                wait 0.15;
            }
            else if(self useButtonPressed())
            {
                self zmRunSelected();
                wait 0.2;
            }
            else if(self meleeButtonPressed())
            {
                self zmCloseHud();
                wait 0.25;
            }
        }
        wait 0.05;
    }
}`,
        },
        {
          id: 'zm_options',
          name: 'zm_options.gsc',
          isEntryPoint: false,
          includeInBundle: true,
          content: `#include maps\\mp\\gametypes\\_hud_util;

addZmOption(label, func)
{
    opt = spawn("script_origin", (0, 0, 0));
    opt.label = label;
    opt.func = func;
    idx = self.zmOptions.size;
    self.zmOptions[idx] = opt;
}

zmOpenHud()
{
    self.menuOpen = true;
    self.zmTitle = self createFontString("objective", 1.5);
    self.zmTitle setPoint("CENTER", "CENTER", 170, -80);
    self.zmTitle setText("^6ZM Menu T6");
    self.zmLines = [];
    self zmRenderOptions();
}

zmRenderOptions()
{
    self zmClearLines();
    for(i = 0; i < self.zmOptions.size; i++)
    {
        hud = self createFontString("objective", 1.2);
        hud setPoint("CENTER", "CENTER", 170, -45 + (i * 20));
        if(i == self.zmCursor)
        {
            hud setText("^5> " + self.zmOptions[i].label);
        }
        else
        {
            hud setText("^7" + self.zmOptions[i].label);
        }
        self.zmLines[i] = hud;
    }
}

zmMoveCursor(delta)
{
    total = self.zmOptions.size;
    self.zmCursor += delta;
    if(self.zmCursor < 0)
    {
        self.zmCursor = total - 1;
    }
    if(self.zmCursor >= total)
    {
        self.zmCursor = 0;
    }
    self zmRenderOptions();
}

zmRunSelected()
{
    opt = self.zmOptions[self.zmCursor];
    self thread [[opt.func]]();
}

zmCloseHud()
{
    self.menuOpen = false;
    self zmClearLines();
    if(isDefined(self.zmTitle))
    {
        self.zmTitle destroyElem();
    }
}

zmClearLines()
{
    if(!isDefined(self.zmLines))
    {
        return;
    }
    for(i = 0; i < self.zmLines.size; i++)
    {
        if(isDefined(self.zmLines[i]))
        {
            self.zmLines[i] destroyElem();
        }
    }
    self.zmLines = [];
}

zmToggleGod()
{
    if(!isDefined(self.zmGod))
    {
        self.zmGod = false;
    }
    self.zmGod = !self.zmGod;
    if(self.zmGod)
    {
        self enableInvulnerability();
        self iPrintLn("ZM God Mode: ^2ON");
    }
    else
    {
        self disableInvulnerability();
        self iPrintLn("ZM God Mode: ^1OFF");
    }
}

zmGivePoints()
{
    self.score += 10000;
    self iPrintLn("^2+10000 Puntos");
}

zmGiveRayGun()
{
    self giveWeapon("ray_gun_zm");
    self switchToWeapon("ray_gun_zm");
    self giveMaxAmmo("ray_gun_zm");
    self iPrintLn("^5Ray Gun entregada");
}

zmUnlimitedAmmo()
{
    self endon("disconnect");
    if(!isDefined(self.zmInfAmmo))
    {
        self.zmInfAmmo = false;
    }
    self.zmInfAmmo = !self.zmInfAmmo;
    self iPrintLn("Municion Infinita ZM: " + self.zmInfAmmo);

    while(self.zmInfAmmo)
    {
        weap = self getCurrentWeapon();
        if(weap != "none")
        {
            self setWeaponAmmoClip(weap, 99);
            self giveMaxAmmo(weap);
        }
        wait 0.1;
    }
}`,
        },
      ],
    },
  };
}

export function createT6RequiemExampleTemplate(): T6MenuTemplate {
  return {
    id: 't6_requiem_safe_example',
    title: 'Ejemplo Seguro T6Requiem 2.4.1 (Sin Opcode 83)',
    subtitle: 'Menú ligero en un solo archivo con nombre propio (t6r_ejemplo_menu.gsc), sin #using_animtree ni condiciones || largas. Listo para compilar con gsc-tool.',
    controlsSummary: 'Abrir: Apuntar + Cuchillo | Mover: Cruceta Arriba/Abajo | Elegir: Usar | Cerrar: Cuchillo',
    project: {
      name: 'T6Requiem Safe Example',
      gameMode: 'MULTIPLAYER',
      files: [
        {
          id: 't6r_safe_main',
          name: 't6r_ejemplo_menu.gsc',
          isEntryPoint: true,
          includeInBundle: true,
          content: `// Ejemplo compatible con T6Requiem 2.4.1 (Android)
// 1) NO sobrescribas _hud_util.gsc (usa nombre propio: t6r_ejemplo_menu.gsc)
// 2) Compila en Termux antes de copiar:
//    gsc-tool -m comp -g t6 -s pc t6r_ejemplo_menu.gsc
// 3) Copia el .gsc compilado a: t6r/data/scripts/mp/
// 4) Inicia la partida desde el menu principal (evita fast_restart)

#include maps\\mp\\_utility;
#include common_scripts\\utility;
#include maps\\mp\\gametypes\\_hud_util;

init()
{
    level thread onPlayerConnect();
}

onPlayerConnect()
{
    for(;;)
    {
        level waittill("connected", player);
        player thread onPlayerSpawned();
    }
}

onPlayerSpawned()
{
    self endon("disconnect");
    level endon("game_ended");

    self.t6rReady = false;
    self.t6rOpen = false;

    for(;;)
    {
        self waittill("spawned_player");
        if(!self.t6rReady && self isHost())
        {
            self.t6rReady = true;
            self thread startT6RequiemMenu();
            self iPrintLn("^2T6Requiem Menu listo: ^7Apuntar + Cuchillo");
        }
    }
}

startT6RequiemMenu()
{
    self endon("disconnect");
    self.t6rCursor = 0;
    self.t6rLabels = [];
    self.t6rLabels[0] = "God Mode";
    self.t6rLabels[1] = "Velocidad x2";
    self.t6rLabels[2] = "Rellenar Municion";

    for(;;)
    {
        if(!self.t6rOpen)
        {
            if(self adsButtonPressed() && self meleeButtonPressed())
            {
                self openT6rHud();
                wait 0.25;
            }
        }
        else
        {
            if(self actionSlotOneButtonPressed())
            {
                self moveT6rCursor(-1);
                wait 0.15;
            }
            else if(self actionSlotTwoButtonPressed())
            {
                self moveT6rCursor(1);
                wait 0.15;
            }
            else if(self useButtonPressed())
            {
                self runT6rOption(self.t6rCursor);
                wait 0.2;
            }
            else if(self meleeButtonPressed())
            {
                self closeT6rHud();
                wait 0.25;
            }
        }
        wait 0.05;
    }
}

openT6rHud()
{
    self.t6rOpen = true;
    self.t6rTitle = self createFontString("objective", 1.5);
    self.t6rTitle setPoint("CENTER", "CENTER", 170, -75);
    self.t6rTitle setText("^3T6Requiem Menu");
    self.t6rLines = [];
    self drawT6rOptions();
}

drawT6rOptions()
{
    self clearT6rLines();
    for(i = 0; i < self.t6rLabels.size; i++)
    {
        hud = self createFontString("objective", 1.2);
        hud setPoint("CENTER", "CENTER", 170, -40 + (i * 20));
        if(i == self.t6rCursor)
        {
            hud setText("^2> " + self.t6rLabels[i]);
        }
        else
        {
            hud setText("^7" + self.t6rLabels[i]);
        }
        self.t6rLines[i] = hud;
    }
}

moveT6rCursor(delta)
{
    total = self.t6rLabels.size;
    self.t6rCursor += delta;
    if(self.t6rCursor < 0)
    {
        self.t6rCursor = total - 1;
    }
    if(self.t6rCursor >= total)
    {
        self.t6rCursor = 0;
    }
    self drawT6rOptions();
}

runT6rOption(index)
{
    if(index == 0)
    {
        self toggleT6rGod();
    }
    else if(index == 1)
    {
        self toggleT6rSpeed();
    }
    else if(index == 2)
    {
        weap = self getCurrentWeapon();
        if(weap != "none")
        {
            self giveMaxAmmo(weap);
            self iPrintLn("^2Municion rellenada");
        }
    }
}

closeT6rHud()
{
    self.t6rOpen = false;
    self clearT6rLines();
    if(isDefined(self.t6rTitle))
    {
        self.t6rTitle destroyElem();
    }
}

clearT6rLines()
{
    if(!isDefined(self.t6rLines))
    {
        return;
    }
    for(i = 0; i < self.t6rLines.size; i++)
    {
        if(isDefined(self.t6rLines[i]))
        {
            self.t6rLines[i] destroyElem();
        }
    }
    self.t6rLines = [];
}

toggleT6rGod()
{
    if(!isDefined(self.t6rGod))
    {
        self.t6rGod = false;
    }
    self.t6rGod = !self.t6rGod;
    if(self.t6rGod)
    {
        self enableInvulnerability();
        self iPrintLn("God Mode: ^2ON");
    }
    else
    {
        self disableInvulnerability();
        self iPrintLn("God Mode: ^1OFF");
    }
}

toggleT6rSpeed()
{
    if(!isDefined(self.t6rSpeed))
    {
        self.t6rSpeed = false;
    }
    self.t6rSpeed = !self.t6rSpeed;
    if(self.t6rSpeed)
    {
        self setMoveSpeedScale(2.0);
        self iPrintLn("Velocidad: ^2x2");
    }
    else
    {
        self setMoveSpeedScale(1.0);
        self iPrintLn("Velocidad: ^1Normal");
    }
}`,
        },
      ],
    },
  };
}

export function createOpcode83BrokenExample(): T6MenuTemplate {
  return {
    id: 't6_opcode83_demo',
    title: 'Ejemplo con Fallo Opcode 83 (Demo Validador)',
    subtitle: 'Simula los errores típicos en T6Requiem 2.4.1 (_hud_util.gsc, #using_animtree, || largo e #include faltante) para ver cómo los detecta el Validador.',
    controlsSummary: 'Demo diagnóstica: revisa la pestaña Validador para corregir cada línea',
    project: {
      name: 'Demo Error Opcode 83',
      gameMode: 'MULTIPLAYER',
      files: [
        {
          id: 'opcode83_broken',
          name: '_hud_util.gsc',
          isEntryPoint: true,
          includeInBundle: true,
          content: `// EJEMPLO CON FALLOS TIPICOS DE OPCODE 83 EN T6REQUIEM 2.4.1
// Revisa la pestaña Validador para ver cada error detectado:
#using_animtree("generic_human");

init()
{
    level thread onPlayerConnect();
}

onPlayerConnect()
{
    for(;;)
    {
        level waittill("connected", player);
        player thread checkButtons();
    }
}

checkButtons()
{
    self endon("disconnect");
    // Falta #include maps\\mp\\gametypes\\_hud_util;
    title = self createFontString("objective", 1.5);
    title setText("Menu con errores")

    // Demasiados || encadenados en T6Requiem:
    if(self adsButtonPressed() || self meleeButtonPressed() || self attackButtonPressed() || self useButtonPressed())
    {
        self iPrintLn("Boton detectado");
    }
}`,
        },
      ],
    },
  };
}

export function getAllTemplates(): T6MenuTemplate[] {
  return [
    createMultiplayerTemplate(),
    createZombiesTemplate(),
    createT6RequiemExampleTemplate(),
  ];
}

export function generateGscOption(
  menuId: string,
  optionLabel: string,
  functionName: string,
  kind: T6OptionKind,
  extraParam: string
): { addOptionLine: string; functionBody: string } {
  const cleanMenu = menuId.trim() || 'Principal';
  const cleanLabel = optionLabel.trim() || 'Nueva Opcion';
  const cleanedId = functionName.replace(/[^A-Za-z0-9_]/g, '');
  const cleanFunc = !cleanedId || /^[0-9]/.test(cleanedId) ? `opt_${cleanedId}` : cleanedId;
  const cleanParam = extraParam.trim();

  const addOptionLine =
    kind === 'WEAPON'
      ? `self addOption("${cleanMenu}", "${cleanLabel}", ::${cleanFunc}, "${cleanParam || 'dsr50_mp'}");`
      : `self addOption("${cleanMenu}", "${cleanLabel}", ::${cleanFunc});`;

  let functionBody = '';
  if (kind === 'TOGGLE') {
    functionBody = `${cleanFunc}()
{
    if(!isDefined(self.var_${cleanFunc}))
    {
        self.var_${cleanFunc} = false;
    }
    self.var_${cleanFunc} = !self.var_${cleanFunc};

    if(self.var_${cleanFunc})
    {
        self iPrintLn("${cleanLabel}: ^2ON");
    }
    else
    {
        self iPrintLn("${cleanLabel}: ^1OFF");
    }
}`;
  } else if (kind === 'WEAPON') {
    functionBody = `${cleanFunc}(weaponName)
{
    self giveWeapon(weaponName);
    self switchToWeapon(weaponName);
    self giveMaxAmmo(weaponName);
    self iPrintLn("Arma entregada: ^3" + weaponName);
}`;
  } else if (kind === 'DVAR') {
    const dvarName = cleanParam || 'g_speed';
    functionBody = `${cleanFunc}()
{
    setDvar("${dvarName}", "300");
    self iPrintLn("DVAR ${dvarName} actualizado");
}`;
  } else {
    functionBody = `${cleanFunc}()
{
    self iPrintLn("^3${cleanLabel} ejecutado");
}`;
  }

  return { addOptionLine, functionBody };
}
