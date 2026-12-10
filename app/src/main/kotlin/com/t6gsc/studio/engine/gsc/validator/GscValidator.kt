package com.t6gsc.studio.engine.gsc.validator

import com.t6gsc.studio.engine.gsc.lexer.GscLexer
import com.t6gsc.studio.engine.gsc.parser.GscParser

class GscValidator(
    private val lexer: GscLexer = GscLexer(),
    private val parser: GscParser = GscParser()
) {

    fun validate(
        fileName: String,
        source: String,
        externalDefinedFunctions: Set<String> = emptySet(),
        externalIncludes: Set<String> = emptySet(),
        isEntryFile: Boolean = false
    ): GscValidationReport {
        val issues = mutableListOf<ValidationIssue>()

        if (T6BuiltinRegistry.isProtectedBaseScript(fileName)) {
            issues.add(
                ValidationIssue(
                    fileName = fileName,
                    severity = IssueSeverity.ERROR,
                    code = "STOCK_SCRIPT_CONFLICT",
                    message = "El nombre '$fileName' sobrescribe un script nativo de Black Ops II y puede causar 'unhandled error for opcode 83' en T6Requiem.",
                    line = 1,
                    column = 1,
                    suggestion = "Renombra el archivo a un nombre propio (ej. 'mi_menu.gsc' o 'main.gsc') en lugar de reemplazar '_hud_util.gsc'."
                )
            )
        }

        val lexResult = lexer.tokenize(source)
        for (lexErr in lexResult.errors) {
            issues.add(
                ValidationIssue(
                    fileName = fileName,
                    severity = IssueSeverity.ERROR,
                    code = "LEX_ERROR",
                    message = lexErr.message,
                    line = lexErr.line,
                    column = lexErr.column
                )
            )
        }

        val parseResult = parser.parse(lexResult.tokens)
        for (syntaxIssue in parseResult.syntaxIssues) {
            issues.add(
                ValidationIssue(
                    fileName = fileName,
                    severity = if (syntaxIssue.isError) IssueSeverity.ERROR else IssueSeverity.WARNING,
                    code = syntaxIssue.code,
                    message = syntaxIssue.message,
                    line = syntaxIssue.line,
                    column = syntaxIssue.column,
                    suggestion = syntaxIssue.suggestion
                )
            )
        }

        val localDefined = mutableSetOf<String>()
        for (fn in parseResult.functions) {
            val lower = fn.name.lowercase()
            if (!localDefined.add(lower)) {
                issues.add(
                    ValidationIssue(
                        fileName = fileName,
                        severity = IssueSeverity.ERROR,
                        code = "DUPLICATE_FUNCTION",
                        message = "La función '${fn.name}' está declarada más de una vez en este archivo.",
                        line = fn.line,
                        column = fn.column,
                        suggestion = "Renombra o elimina la declaración duplicada."
                    )
                )
            }
        }

        val allDefined = localDefined + externalDefinedFunctions.map { it.lowercase() }
        val normalizedIncludes = (parseResult.includes.map { T6BuiltinRegistry.normalizeIncludePath(it.path) } +
            externalIncludes.map { T6BuiltinRegistry.normalizeIncludePath(it) }).toSet()

        if (isEntryFile && "init" !in localDefined && "main" !in localDefined) {
            issues.add(
                ValidationIssue(
                    fileName = fileName,
                    severity = IssueSeverity.WARNING,
                    code = "MISSING_ENTRY_INIT",
                    message = "El archivo principal no define una función 'init()' o 'main()'.",
                    line = 1,
                    column = 1,
                    suggestion = "Agrega 'init() { level thread onPlayerConnect(); }' para iniciar tu mod menú en T6."
                )
            )
        }

        val allCalls = parseResult.functions.flatMap { it.calls } + parseResult.topLevelCalls
        for (call in allCalls) {
            val lowerName = call.name.lowercase()
            if (call.namespace != null) continue

            val requiredIncludes = T6BuiltinRegistry.getRequiredIncludes(lowerName)
            if (requiredIncludes != null) {
                val hasInclude = requiredIncludes.any { req ->
                    T6BuiltinRegistry.normalizeIncludePath(req) in normalizedIncludes
                }
                if (!hasInclude) {
                    val primaryInclude = requiredIncludes.first()
                    issues.add(
                        ValidationIssue(
                            fileName = fileName,
                            severity = IssueSeverity.ERROR,
                            code = "MISSING_INCLUDE",
                            message = "La función '${call.name}' requiere '#include $primaryInclude;'.",
                            line = call.line,
                            column = call.column,
                            suggestion = "Agrega '#include $primaryInclude;' al inicio del archivo."
                        )
                    )
                }
                continue
            }

            if (lowerName in T6BuiltinRegistry.engineBuiltins || lowerName in allDefined) {
                continue
            }

            val kind = if (call.isPointerReference) "referenciada con '::'" else "llamada"
            issues.add(
                ValidationIssue(
                    fileName = fileName,
                    severity = IssueSeverity.ERROR,
                    code = "UNDEFINED_FUNCTION",
                    message = "La función '${call.name}' es $kind pero no está definida ni es nativa de T6.",
                    line = call.line,
                    column = call.column,
                    suggestion = "Define '${call.name}() { ... }' o verifica si olvidaste un #include o escribiste mal el nombre."
                )
            )
        }

        val hasWaitLoop = Regex("""(for\s*\(\s*;\s*;\s*\)|while\s*\()""").containsMatchIn(source)
        for (fn in parseResult.functions) {
            val hasSetText = fn.calls.any { it.name.equals("setText", ignoreCase = true) }
            if (hasSetText && hasWaitLoop && fn.name.contains("loop", ignoreCase = true)) {
                issues.add(
                    ValidationIssue(
                        fileName = fileName,
                        severity = IssueSeverity.WARNING,
                        code = "T6_OVERFLOW_RISK",
                        message = "Posible riesgo de String Overflow en '${fn.name}' usando setText().",
                        line = fn.line,
                        column = fn.column,
                        suggestion = "Evita llamar setText() en bucles continuos en T6; actualiza el HUD solo cuando cambie la opción."
                    )
                )
            }
        }

        val animtreeRegex = Regex("""^\s*#using_animtree\b""", RegexOption.IGNORE_CASE)
        source.lines().forEachIndexed { idx, lineText ->
            val lineNum = idx + 1
            if (animtreeRegex.containsMatchIn(lineText)) {
                issues.add(
                    ValidationIssue(
                        fileName = fileName,
                        severity = IssueSeverity.WARNING,
                        code = "T6_REQUIEM_ANIMTREE_RISK",
                        message = "La directiva #using_animtree puede fallar o lanzar error de opcode en T6Requiem si el animtree no existe.",
                        line = lineNum,
                        column = 1,
                        suggestion = "Evita #using_animtree en mod menús ligeros para T6Requiem 2.4.1."
                    )
                )
            }
            val orCount = Regex("""\|\|""").findAll(lineText).count()
            if (orCount >= 3) {
                issues.add(
                    ValidationIssue(
                        fileName = fileName,
                        severity = IssueSeverity.WARNING,
                        code = "T6_CHAINED_OR_RISK",
                        message = "Demasiados operadores '||' encadenados en una condición pueden corromper el bytecode en compiladores T6 antiguos.",
                        line = lineNum,
                        column = (lineText.indexOf("||") + 1).coerceAtLeast(1),
                        suggestion = "Divide la condición en variables intermedias o compila con gsc-tool (-g t6 -s pc)."
                    )
                )
            }
        }

        val sortedIssues = issues.sortedWith(compareBy({ it.line }, { it.column }))
        return GscValidationReport(sortedIssues, parseResult)
    }

    fun validateProject(
        files: List<Triple<String, String, Boolean>>
    ): Map<String, GscValidationReport> {
        val parsedPerFile = files.associate { (name, code, _) ->
            val lex = lexer.tokenize(code)
            name to parser.parse(lex.tokens)
        }

        val projectFunctions = mutableSetOf<String>()
        val projectIncludes = mutableSetOf<String>()
        val functionOwners = mutableMapOf<String, MutableList<String>>()

        for ((name, parsed) in parsedPerFile) {
            for (fn in parsed.functions) {
                val lower = fn.name.lowercase()
                projectFunctions.add(lower)
                functionOwners.getOrPut(lower) { mutableListOf() }.add(name)
            }
            for (inc in parsed.includes) {
                projectIncludes.add(T6BuiltinRegistry.normalizeIncludePath(inc.path))
            }
        }

        val reports = mutableMapOf<String, GscValidationReport>()
        for ((name, code, isEntry) in files) {
            val report = validate(
                fileName = name,
                source = code,
                externalDefinedFunctions = projectFunctions,
                externalIncludes = projectIncludes,
                isEntryFile = isEntry
            )

            val crossFileDuplicates = parsedPerFile[name]?.functions.orEmpty().mapNotNull { fn ->
                val owners = functionOwners[fn.name.lowercase()].orEmpty()
                if (owners.size > 1) {
                    val others = owners.filter { it != name }.joinToString(", ")
                    ValidationIssue(
                        fileName = name,
                        severity = IssueSeverity.WARNING,
                        code = "CROSS_FILE_DUPLICATE",
                        message = "La función '${fn.name}' también existe en: $others.",
                        line = fn.line,
                        column = fn.column,
                        suggestion = "Al empaquetar en un solo .gsc provocará error de función duplicada."
                    )
                } else null
            }

            val combined = (report.issues + crossFileDuplicates).sortedWith(compareBy({ it.line }, { it.column }))
            reports[name] = report.copy(issues = combined)
        }

        return reports
    }
}
