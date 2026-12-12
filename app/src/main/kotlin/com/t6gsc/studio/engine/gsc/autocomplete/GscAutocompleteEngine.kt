package com.t6gsc.studio.engine.gsc.autocomplete

import com.t6gsc.studio.engine.gsc.lexer.GscLexer
import com.t6gsc.studio.engine.gsc.parser.GscParser

data class AutocompleteSuggestion(
    val label: String,
    val insertText: String,
    val category: String,
    val description: String
)

class GscAutocompleteEngine(
    private val lexer: GscLexer = GscLexer(),
    private val parser: GscParser = GscParser()
) {

    private val baseSuggestions = listOf(
        AutocompleteSuggestion("self", "self ", "Keyword", "Entidad/jugador actual"),
        AutocompleteSuggestion("level", "level ", "Keyword", "Objeto global de la partida"),
        AutocompleteSuggestion("thread", "thread ", "Keyword", "Ejecuta una función en paralelo"),
        AutocompleteSuggestion("wait", "wait 0.05;", "Keyword", "Pausa de 1 server frame (20Hz)"),
        AutocompleteSuggestion("waittill", "waittill(\"\");", "Snippet", "Espera un evento (spawned_player, death)"),
        AutocompleteSuggestion("endon", "endon(\"\");", "Snippet", "Detiene el hilo al ocurrir el evento"),
        AutocompleteSuggestion("notify", "notify(\"\");", "Snippet", "Emite un evento"),
        AutocompleteSuggestion("for", "for(i = 0; i < ; i++)\n{\n    \n}", "Snippet", "Bucle for"),
        AutocompleteSuggestion("foreach", "foreach(player in level.players)\n{\n    \n}", "Snippet", "Itera sobre jugadores"),
        AutocompleteSuggestion("iPrintLn", "iPrintLn(\"\");", "HUD", "Mensaje en feed inferior"),
        AutocompleteSuggestion("iPrintLnBold", "iPrintLnBold(\"\");", "HUD", "Mensaje grande centrado"),
        AutocompleteSuggestion("createFontString", "createFontString(\"objective\", 1.4);", "HUD Util", "Crea texto HUD (req. _hud_util)"),
        AutocompleteSuggestion("setPoint", "setPoint(\"CENTER\", \"CENTER\", 0, 0);", "HUD Util", "Posiciona elemento HUD"),
        AutocompleteSuggestion("setText", "setText(\"\");", "HUD", "Asigna texto a HUD"),
        AutocompleteSuggestion("setShader", "setShader(\"white\", 100, 20);", "HUD", "Dibuja rectángulo/shader"),
        AutocompleteSuggestion("newClientHudElem", "newClientHudElem(self);", "HUD", "Crea HUD privado para un jugador"),
        AutocompleteSuggestion("adsButtonPressed", "adsButtonPressed()", "Botón", "Detecta botón de apuntar (LT/Clic Der)"),
        AutocompleteSuggestion("meleeButtonPressed", "meleeButtonPressed()", "Botón", "Detecta botón de cuchillo (RS/V)"),
        AutocompleteSuggestion("useButtonPressed", "useButtonPressed()", "Botón", "Detecta botón Usar/Recargar (X/F)"),
        AutocompleteSuggestion("attackButtonPressed", "attackButtonPressed()", "Botón", "Detecta botón de disparo (RT/Clic Izq)"),
        AutocompleteSuggestion("jumpButtonPressed", "jumpButtonPressed()", "Botón", "Detecta botón de salto (A/Espacio)"),
        AutocompleteSuggestion("actionSlotOneButtonPressed", "actionSlotOneButtonPressed()", "Botón", "Cruceta Arriba"),
        AutocompleteSuggestion("actionSlotTwoButtonPressed", "actionSlotTwoButtonPressed()", "Botón", "Cruceta Abajo"),
        AutocompleteSuggestion("isHost", "isHost()", "Jugador", "Verdadero si el jugador es el anfitrión"),
        AutocompleteSuggestion("isAlive", "isAlive()", "Jugador", "Verifica si la entidad sigue viva"),
        AutocompleteSuggestion("isDefined", "isDefined()", "Motor", "Verifica que la variable no sea undefined"),
        AutocompleteSuggestion("enableInvulnerability", "enableInvulnerability();", "Jugador", "Activa God Mode"),
        AutocompleteSuggestion("disableInvulnerability", "disableInvulnerability();", "Jugador", "Desactiva God Mode"),
        AutocompleteSuggestion("giveWeapon", "giveWeapon(\"\");", "Armas", "Entrega un arma (ej. dsr50_mp)"),
        AutocompleteSuggestion("switchToWeapon", "switchToWeapon(\"\");", "Armas", "Cambia al arma indicada"),
        AutocompleteSuggestion("giveMaxAmmo", "giveMaxAmmo();", "Armas", "Llena la munición del arma"),
        AutocompleteSuggestion("setMoveSpeedScale", "setMoveSpeedScale(1.5);", "Jugador", "Escala velocidad de movimiento"),
        AutocompleteSuggestion("setDvar", "setDvar(\"\", \"\");", "Sistema", "Modifica un DVAR de la partida"),
        AutocompleteSuggestion("#include _utility", "#include maps\\mp\\_utility;", "Include", "Utilidades principales MP/ZM"),
        AutocompleteSuggestion("#include common_utility", "#include common_scripts\\utility;", "Include", "Flags y array_thread"),
        AutocompleteSuggestion("#include _hud_util", "#include maps\\mp\\gametypes\\_hud_util;", "Include", "createFontString y setPoint"),
        AutocompleteSuggestion("#include _zm_utility", "#include maps\\mp\\zombies\\_zm_utility;", "Include", "Utilidades de Zombies T6")
    )

    fun suggest(
        currentCode: String,
        cursorOffset: Int,
        otherProjectFilesCode: List<String> = emptyList()
    ): Pair<String, List<AutocompleteSuggestion>> {
        val safeCursor = cursorOffset.coerceIn(0, currentCode.length)
        val prefix = extractPrefix(currentCode, safeCursor)

        val userFunctions = mutableSetOf<String>()
        val fastFnRegex = Regex("""^\s*([A-Za-z_][A-Za-z0-9_]*)\s*\([^)]*\)\s*(?:\r?\n\s*)?\{""", RegexOption.MULTILINE)
        for (source in listOf(currentCode) + otherProjectFilesCode) {
            if (source.length > 50_000) {
                for (match in fastFnRegex.findAll(source)) {
                    val fnName = match.groupValues.getOrNull(1).orEmpty()
                    if (fnName.isNotEmpty() && fnName !in setOf("if", "for", "while", "switch", "foreach")) {
                        userFunctions.add(fnName)
                        if (userFunctions.size >= 300) break
                    }
                }
            } else {
                val tokens = lexer.tokenize(source).tokens
                val parsed = parser.parse(tokens)
                parsed.functions.forEach { userFunctions.add(it.name) }
            }
        }

        val userSuggestions = userFunctions.sorted().map { fnName ->
            AutocompleteSuggestion(
                label = "$fnName()",
                insertText = "$fnName()",
                category = "Proyecto",
                description = "Función definida en tu proyecto"
            )
        }

        val all = userSuggestions + baseSuggestions

        if (prefix.isBlank()) {
            return "" to all.take(12)
        }

        val lowerPrefix = prefix.lowercase()
        val filtered = all.filter {
            it.label.lowercase().startsWith(lowerPrefix) ||
                it.insertText.lowercase().contains(lowerPrefix)
        }.sortedByDescending {
            it.label.lowercase().startsWith(lowerPrefix)
        }.take(12)

        return prefix to filtered
    }

    private fun extractPrefix(text: String, cursor: Int): String {
        var i = cursor - 1
        while (i >= 0) {
            val ch = text[i]
            if (ch.isLetterOrDigit() || ch == '_' || ch == '#') {
                i--
            } else {
                break
            }
        }
        return text.substring(i + 1, cursor)
    }
}
