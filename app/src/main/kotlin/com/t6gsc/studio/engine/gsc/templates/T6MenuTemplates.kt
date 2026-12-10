package com.t6gsc.studio.engine.gsc.templates

import com.t6gsc.studio.data.model.GscFile
import com.t6gsc.studio.data.model.GscProject
import com.t6gsc.studio.data.model.T6GameMode

data class T6MenuTemplate(
    val id: String,
    val title: String,
    val subtitle: String,
    val controlsSummary: String,
    val project: GscProject
)

object T6MenuTemplates {

    val allTemplates: List<T6MenuTemplate> by lazy {
        listOf(multiplayerBaseTemplate(), zombiesBaseTemplate())
    }

    fun multiplayerBaseTemplate(): T6MenuTemplate {
        val mainMenu = GscFile(
            name = "main_menu.gsc",
            isEntryPoint = true,
            content = """
#include maps\mp\_utility;
#include common_scripts\utility;
#include maps\mp\gametypes\_hud_util;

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
}
            """.trimIndent()
        )

        val hudUtils = GscFile(
            name = "menu_hud.gsc",
            isEntryPoint = false,
            content = """
#include maps\mp\gametypes\_hud_util;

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
}
            """.trimIndent()
        )

        val optionsFile = GscFile(
            name = "menu_options.gsc",
            isEntryPoint = false,
            content = """
toggleGodMode()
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
}
            """.trimIndent()
        )

        return T6MenuTemplate(
            id = "t6_mp_base",
            title = "Base Mod Menú MP / Custom Games",
            subtitle = "Multi-archivo con submenús, HUD limpio, God Mode, Armas y Gravedad.",
            controlsSummary = "Abrir: Apuntar + Cuchillo | Mover: Cruceta Arriba/Abajo | Elegir: Usar | Atrás: Cuchillo",
            project = GscProject(
                name = "T6 MP Mod Menu",
                gameMode = T6GameMode.MULTIPLAYER,
                files = listOf(mainMenu, hudUtils, optionsFile)
            )
        )
    }

    fun zombiesBaseTemplate(): T6MenuTemplate {
        val zmMain = GscFile(
            name = "zm_main_menu.gsc",
            isEntryPoint = true,
            content = """
#include maps\mp\_utility;
#include common_scripts\utility;
#include maps\mp\gametypes\_hud_util;
#include maps\mp\zombies\_zm_utility;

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
}
            """.trimIndent()
        )

        val zmHudAndOptions = GscFile(
            name = "zm_options.gsc",
            isEntryPoint = false,
            content = """
#include maps\mp\gametypes\_hud_util;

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
}
            """.trimIndent()
        )

        return T6MenuTemplate(
            id = "t6_zm_base",
            title = "Base Mod Menú Zombies (ZM)",
            subtitle = "Adaptado a partidas privadas/solo de Zombies T6 con puntos, Ray Gun y God Mode.",
            controlsSummary = "Abrir: Apuntar + Cuchillo | Mover: Cruceta Arriba/Abajo | Elegir: Usar | Cerrar: Cuchillo",
            project = GscProject(
                name = "T6 Zombies Mod Menu",
                gameMode = T6GameMode.ZOMBIES,
                files = listOf(zmMain, zmHudAndOptions)
            )
        )
    }
}
