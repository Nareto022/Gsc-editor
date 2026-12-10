package com.t6gsc.studio.engine.gsc.validator

object T6BuiltinRegistry {

    val engineBuiltins: Set<String> = setOf(
        "iprintln", "iprintlnbold", "newclienthudelem", "newhudelem",
        "settext", "setvalue", "setshader", "fadeovertime", "moveovertime",
        "scaleovertime", "destroy", "precacheshader", "precachemodel",
        "precacheitem", "precacheshellshock", "precachemenu",
        "isdefined", "isalive", "isplayer", "ishost", "getplayers",
        "enableinvulnerability", "disableinvulnerability", "setmovespeedscale",
        "freezecontrols", "setorigin", "getorigin", "setplayerangles",
        "getplayerangles", "geteye", "setstance", "getstance",
        "setmaxhealth", "dodamage", "suicide", "allowspectateteam",
        "giveweapon", "takeweapon", "takeallweapons", "switchtoweapon",
        "hasweapon", "getcurrentweapon", "getweaponslistprimaries",
        "setweaponammoclip", "setweaponammostock", "givemaxammo",
        "disableweapons", "enableweapons", "magicbullet", "radiusdamage",
        "adsbuttonpressed", "attackbuttonpressed", "usebuttonpressed",
        "meleebuttonpressed", "fragbuttonpressed", "secondaryoffhandbuttonpressed",
        "jumpbuttonpressed", "sprintbuttonpressed", "changestancebuttonpressed",
        "actionslotonebuttonpressed", "actionslottwobuttonpressed",
        "actionslotthreebuttonpressed", "actionslotfourbuttonpressed",
        "spawn", "delete", "hide", "show", "setmodel", "linkto", "unlink",
        "getent", "getentarray", "getstruct", "getstructarray",
        "bullettrace", "anglestoforward", "anglestoright", "anglestoup",
        "vectortoangles", "vectornormalize", "vectorscale", "distance",
        "distancesquared", "earthquake", "setblur", "visionsetnaked",
        "visionsetnakedforplayer", "playsound", "playlocalsound",
        "getdvar", "getdvarint", "getdvarfloat", "setdvar", "setclientdvar",
        "randomint", "randomintrange", "randomfloat", "randomfloatrange",
        "sin", "cos", "tan", "abs", "min", "max", "int", "float", "clamp",
        "strtok", "tolower", "getsubstr", "issubstr", "tablelookup",
        "getname", "getguid", "kick", "ban", "map_restart", "fast_restart",
        "setexpfog", "isarray", "getarraykeys", "array_remove", "openmenu", "closemenu"
    )

    val includeRequiredFunctions: Map<String, List<String>> = mapOf(
        "flag_init" to listOf("common_scripts\\utility"),
        "flag_wait" to listOf("common_scripts\\utility"),
        "flag_set" to listOf("common_scripts\\utility"),
        "flag_clear" to listOf("common_scripts\\utility"),
        "flag_exists" to listOf("common_scripts\\utility"),
        "flag" to listOf("common_scripts\\utility"),
        "array_thread" to listOf("common_scripts\\utility"),
        "array_randomize" to listOf("common_scripts\\utility"),
        "waittill_any" to listOf("common_scripts\\utility"),
        "waittill_any_return" to listOf("common_scripts\\utility"),
        "waittill_all" to listOf("common_scripts\\utility"),
        "is_true" to listOf("common_scripts\\utility"),
        "is_false" to listOf("common_scripts\\utility"),

        "isreallyalive" to listOf("maps\\mp\\_utility"),
        "mayapplydamage" to listOf("maps\\mp\\_utility"),
        "getplayername" to listOf("maps\\mp\\_utility"),
        "setlowermessage" to listOf("maps\\mp\\_utility"),
        "clearlowermessage" to listOf("maps\\mp\\_utility"),
        "waittillnotmoving" to listOf("maps\\mp\\_utility"),

        "createfontstring" to listOf("maps\\mp\\gametypes\\_hud_util"),
        "createicon" to listOf("maps\\mp\\gametypes\\_hud_util"),
        "createbar" to listOf("maps\\mp\\gametypes\\_hud_util"),
        "createprimaryprogressbar" to listOf("maps\\mp\\gametypes\\_hud_util"),
        "setpoint" to listOf("maps\\mp\\gametypes\\_hud_util"),
        "setparent" to listOf("maps\\mp\\gametypes\\_hud_util"),
        "destroyelem" to listOf("maps\\mp\\gametypes\\_hud_util"),
        "hideelem" to listOf("maps\\mp\\gametypes\\_hud_util"),
        "showelem" to listOf("maps\\mp\\gametypes\\_hud_util"),
        "updatebar" to listOf("maps\\mp\\gametypes\\_hud_util"),

        "hintmessage" to listOf("maps\\mp\\gametypes\\_hud_message"),
        "notifymessage" to listOf("maps\\mp\\gametypes\\_hud_message"),
        "oldnotifymessage" to listOf("maps\\mp\\gametypes\\_hud_message"),
        "playercardsplashnotify" to listOf("maps\\mp\\gametypes\\_hud_message"),

        "is_player_valid" to listOf("maps\\mp\\zombies\\_zm_utility"),
        "wait_network_frame" to listOf("maps\\mp\\zombies\\_zm_utility"),
        "get_round_enemy_array" to listOf("maps\\mp\\zombies\\_zm_utility"),
        "disable_player_move_states" to listOf("maps\\mp\\zombies\\_zm_utility"),
        "enable_player_move_states" to listOf("maps\\mp\\zombies\\_zm_utility"),
        "weapon_give" to listOf("maps\\mp\\zombies\\_zm_weapons"),
        "get_upgrade_weapon" to listOf("maps\\mp\\zombies\\_zm_weapons"),
        "give_perk" to listOf("maps\\mp\\zombies\\_zm_perks"),
        "has_perk" to listOf("maps\\mp\\zombies\\_zm_perks"),
        "add_to_player_score" to listOf("maps\\mp\\zombies\\_zm_score"),
        "minus_to_player_score" to listOf("maps\\mp\\zombies\\_zm_score")
    )

    val protectedBaseScripts: Set<String> = setOf(
        "_hud_util.gsc",
        "_hud_message.gsc",
        "_utility.gsc",
        "_zm_utility.gsc",
        "_rank.gsc",
        "utility.gsc"
    )

    fun isProtectedBaseScript(fileName: String): Boolean {
        val base = fileName.trim().substringAfterLast('/').substringAfterLast('\\').lowercase()
        return base in protectedBaseScripts
    }

    fun isKnownFunction(name: String): Boolean {
        val lower = name.lowercase()
        return lower in engineBuiltins || lower in includeRequiredFunctions
    }

    fun getRequiredIncludes(name: String): List<String>? {
        return includeRequiredFunctions[name.lowercase()]
    }

    fun normalizeIncludePath(path: String): String {
        return path.trim().replace('/', '\\').lowercase()
    }
}
