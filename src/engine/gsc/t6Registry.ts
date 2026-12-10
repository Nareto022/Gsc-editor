export const T6_ENGINE_BUILTINS = new Set<string>([
  'iprintln', 'iprintlnbold', 'newclienthudelem', 'newhudelem',
  'settext', 'setvalue', 'setshader', 'fadeovertime', 'moveovertime',
  'scaleovertime', 'destroy', 'precacheshader', 'precachemodel',
  'precacheitem', 'precacheshellshock', 'precachemenu',
  'isdefined', 'isalive', 'isplayer', 'ishost', 'getplayers',
  'enableinvulnerability', 'disableinvulnerability', 'setmovespeedscale',
  'freezecontrols', 'setorigin', 'getorigin', 'setplayerangles',
  'getplayerangles', 'geteye', 'setstance', 'getstance',
  'setmaxhealth', 'dodamage', 'suicide', 'allowspectateteam',
  'giveweapon', 'takeweapon', 'takeallweapons', 'switchtoweapon',
  'hasweapon', 'getcurrentweapon', 'getweaponslistprimaries',
  'setweaponammoclip', 'setweaponammostock', 'givemaxammo',
  'disableweapons', 'enableweapons', 'magicbullet', 'radiusdamage',
  'adsbuttonpressed', 'attackbuttonpressed', 'usebuttonpressed',
  'meleebuttonpressed', 'fragbuttonpressed', 'secondaryoffhandbuttonpressed',
  'jumpbuttonpressed', 'sprintbuttonpressed', 'changestancebuttonpressed',
  'actionslotonebuttonpressed', 'actionslottwobuttonpressed',
  'actionslotthreebuttonpressed', 'actionslotfourbuttonpressed',
  'spawn', 'delete', 'hide', 'show', 'setmodel', 'linkto', 'unlink',
  'getent', 'getentarray', 'getstruct', 'getstructarray',
  'bullettrace', 'anglestoforward', 'anglestoright', 'anglestoup',
  'vectortoangles', 'vectornormalize', 'vectorscale', 'distance',
  'distancesquared', 'earthquake', 'setblur', 'visionsetnaked',
  'visionsetnakedforplayer', 'playsound', 'playlocalsound',
  'getdvar', 'getdvarint', 'getdvarfloat', 'setdvar', 'setclientdvar',
  'randomint', 'randomintrange', 'randomfloat', 'randomfloatrange',
  'sin', 'cos', 'tan', 'abs', 'min', 'max', 'int', 'float', 'clamp',
  'strtok', 'tolower', 'getsubstr', 'issubstr', 'tablelookup',
  'getname', 'getguid', 'kick', 'ban', 'map_restart', 'fast_restart',
  'setexpfog', 'isarray', 'getarraykeys', 'array_remove', 'openmenu', 'closemenu'
]);

export const T6_INCLUDE_REQUIRED_FUNCTIONS: Record<string, string[]> = {
  flag_init: ['common_scripts\\utility'],
  flag_wait: ['common_scripts\\utility'],
  flag_set: ['common_scripts\\utility'],
  flag_clear: ['common_scripts\\utility'],
  flag_exists: ['common_scripts\\utility'],
  flag: ['common_scripts\\utility'],
  array_thread: ['common_scripts\\utility'],
  array_randomize: ['common_scripts\\utility'],
  waittill_any: ['common_scripts\\utility'],
  waittill_any_return: ['common_scripts\\utility'],
  waittill_all: ['common_scripts\\utility'],
  is_true: ['common_scripts\\utility'],
  is_false: ['common_scripts\\utility'],

  isreallyalive: ['maps\\mp\\_utility'],
  mayapplydamage: ['maps\\mp\\_utility'],
  getplayername: ['maps\\mp\\_utility'],
  setlowermessage: ['maps\\mp\\_utility'],
  clearlowermessage: ['maps\\mp\\_utility'],
  waittillnotmoving: ['maps\\mp\\_utility'],

  createfontstring: ['maps\\mp\\gametypes\\_hud_util'],
  createicon: ['maps\\mp\\gametypes\\_hud_util'],
  createbar: ['maps\\mp\\gametypes\\_hud_util'],
  createprimaryprogressbar: ['maps\\mp\\gametypes\\_hud_util'],
  setpoint: ['maps\\mp\\gametypes\\_hud_util'],
  setparent: ['maps\\mp\\gametypes\\_hud_util'],
  destroyelem: ['maps\\mp\\gametypes\\_hud_util'],
  hideelem: ['maps\\mp\\gametypes\\_hud_util'],
  showelem: ['maps\\mp\\gametypes\\_hud_util'],
  updatebar: ['maps\\mp\\gametypes\\_hud_util'],

  hintmessage: ['maps\\mp\\gametypes\\_hud_message'],
  notifymessage: ['maps\\mp\\gametypes\\_hud_message'],
  oldnotifymessage: ['maps\\mp\\gametypes\\_hud_message'],
  playercardsplashnotify: ['maps\\mp\\gametypes\\_hud_message'],

  is_player_valid: ['maps\\mp\\zombies\\_zm_utility'],
  wait_network_frame: ['maps\\mp\\zombies\\_zm_utility'],
  get_round_enemy_array: ['maps\\mp\\zombies\\_zm_utility'],
  disable_player_move_states: ['maps\\mp\\zombies\\_zm_utility'],
  enable_player_move_states: ['maps\\mp\\zombies\\_zm_utility'],
  weapon_give: ['maps\\mp\\zombies\\_zm_weapons'],
  get_upgrade_weapon: ['maps\\mp\\zombies\\_zm_weapons'],
  give_perk: ['maps\\mp\\zombies\\_zm_perks'],
  has_perk: ['maps\\mp\\zombies\\_zm_perks'],
  add_to_player_score: ['maps\\mp\\zombies\\_zm_score'],
  minus_to_player_score: ['maps\\mp\\zombies\\_zm_score'],
};

export const PROTECTED_T6_BASE_SCRIPTS = new Set<string>([
  '_hud_util.gsc',
  '_hud_message.gsc',
  '_utility.gsc',
  '_zm_utility.gsc',
  '_rank.gsc',
  'utility.gsc',
]);

export function isProtectedT6BaseScript(fileName: string): boolean {
  const baseName = fileName.trim().split(/[/\\]/).pop()?.toLowerCase() ?? '';
  return PROTECTED_T6_BASE_SCRIPTS.has(baseName);
}

export function isKnownT6Function(name: string): boolean {
  const lower = name.toLowerCase();
  return T6_ENGINE_BUILTINS.has(lower) || lower in T6_INCLUDE_REQUIRED_FUNCTIONS;
}

export function normalizeIncludePath(path: string): string {
  return path.trim().replace(/\//g, '\\').toLowerCase();
}
