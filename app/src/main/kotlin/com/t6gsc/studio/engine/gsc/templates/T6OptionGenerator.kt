package com.t6gsc.studio.engine.gsc.templates

enum class T6OptionKind(val title: String) {
    TOGGLE("Toggle ON / OFF"),
    WEAPON("Entregar Arma"),
    DVAR("Cambiar DVAR"),
    CUSTOM("Acción simple")
}

object T6OptionGenerator {

    fun generate(
        menuId: String,
        optionLabel: String,
        functionName: String,
        kind: T6OptionKind,
        extraParam: String
    ): Pair<String, String> {
        val cleanMenu = menuId.trim().ifEmpty { "Principal" }
        val cleanLabel = optionLabel.trim().ifEmpty { "Nueva Opcion" }
        val cleanFunc = sanitizeIdentifier(functionName.ifBlank { "opcionPersonalizada" })
        val cleanParam = extraParam.trim()

        val addOptionLine = when (kind) {
            T6OptionKind.WEAPON ->
                "self addOption(\"$cleanMenu\", \"$cleanLabel\", ::$cleanFunc, \"${cleanParam.ifEmpty { "dsr50_mp" }}\");"
            else ->
                "self addOption(\"$cleanMenu\", \"$cleanLabel\", ::$cleanFunc);"
        }

        val functionBody = when (kind) {
            T6OptionKind.TOGGLE -> """
$cleanFunc()
{
    if(!isDefined(self.var_$cleanFunc))
    {
        self.var_$cleanFunc = false;
    }
    self.var_$cleanFunc = !self.var_$cleanFunc;

    if(self.var_$cleanFunc)
    {
        self iPrintLn("$cleanLabel: ^2ON");
    }
    else
    {
        self iPrintLn("$cleanLabel: ^1OFF");
    }
}
            """.trimIndent()

            T6OptionKind.WEAPON -> """
$cleanFunc(weaponName)
{
    self giveWeapon(weaponName);
    self switchToWeapon(weaponName);
    self giveMaxAmmo(weaponName);
    self iPrintLn("Arma entregada: ^3" + weaponName);
}
            """.trimIndent()

            T6OptionKind.DVAR -> {
                val dvarName = cleanParam.ifEmpty { "g_speed" }
                """
$cleanFunc()
{
    setDvar("$dvarName", "300");
    self iPrintLn("DVAR $dvarName actualizado");
}
                """.trimIndent()
            }

            T6OptionKind.CUSTOM -> """
$cleanFunc()
{
    self iPrintLn("^3$cleanLabel ejecutado");
}
            """.trimIndent()
        }

        return addOptionLine to functionBody
    }

    private fun sanitizeIdentifier(raw: String): String {
        val cleaned = raw.replace(Regex("[^A-Za-z0-9_]"), "")
        return if (cleaned.isEmpty() || cleaned.first().isDigit()) {
            "opt_$cleaned"
        } else {
            cleaned
        }
    }
}
