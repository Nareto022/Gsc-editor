package com.t6gsc.studio.engine.gsc.bundler

import com.t6gsc.studio.data.model.GscFile
import com.t6gsc.studio.engine.gsc.lexer.GscLexer
import com.t6gsc.studio.engine.gsc.lexer.GscToken
import com.t6gsc.studio.engine.gsc.lexer.GscTokenType
import com.t6gsc.studio.engine.gsc.parser.GscCallKind
import com.t6gsc.studio.engine.gsc.parser.GscFunctionDecl
import com.t6gsc.studio.engine.gsc.parser.GscParser
import com.t6gsc.studio.engine.gsc.validator.T6BuiltinRegistry

data class GscAsmResult(
    val asmCode: String,
    val functionCount: Int,
    val includeCount: Int,
    val animtreeCount: Int
)

class GscAsmGenerator(
    private val lexer: GscLexer = GscLexer(),
    private val parser: GscParser = GscParser()
) {

    private data class ParsedAsmModule(
        val fileName: String,
        val functions: List<GscFunctionDecl>,
        val tokens: List<GscToken>
    )

    fun generate(files: List<GscFile>, outputName: String = "mi_menu.gsc"): GscAsmResult {
        val selected = files.filter { it.includeInBundle }
            .sortedByDescending { it.isEntryPoint }

        if (selected.isEmpty()) {
            return GscAsmResult(
                asmCode = "; Selecciona al menos un archivo para generar el IR .gscasm\n",
                functionCount = 0,
                includeCount = 0,
                animtreeCount = 0
            )
        }

        val includes = linkedMapOf<String, String>()
        val animtrees = linkedSetOf<String>()
        val modules = mutableListOf<ParsedAsmModule>()

        for (file in selected) {
            val lex = lexer.tokenize(file.content)
            val parsed = parser.parse(lex.tokens)

            for (inc in parsed.includes) {
                val normalizedPath = inc.path.replace('/', '\\').trim()
                includes.putIfAbsent(normalizedPath.lowercase(), normalizedPath)
            }
            for (anim in parsed.animtrees) {
                animtrees.add(anim.name)
            }

            val cleanTokens = lex.tokens.filter {
                it.type != GscTokenType.COMMENT_LINE &&
                    it.type != GscTokenType.COMMENT_BLOCK &&
                    it.type != GscTokenType.COMMENT_DEV &&
                    it.type != GscTokenType.EOF
            }
            modules.add(ParsedAsmModule(file.name, parsed.functions, cleanTokens))
        }

        val lines = mutableListOf<String>()
        lines.add("; ================================================================")
        lines.add("; T6 GSC Studio - Representacion Intermedia (.gscasm)")
        lines.add("; Compatible con convencion xensik/gsc-tool (-g t6 -s pc)")
        lines.add("; Script destino: $outputName")
        lines.add("; ================================================================")
        lines.add("")

        for (inc in includes.values) {
            lines.add("%include $inc;")
        }
        for (anim in animtrees) {
            lines.add("%animtree \"$anim\";")
        }
        if (includes.isNotEmpty() || animtrees.isNotEmpty()) {
            lines.add("")
        }

        var totalFunctions = 0

        for (module in modules) {
            if (module.functions.isEmpty()) continue
            lines.add("; --- Modulo fuente: ${module.fileName} ---")

            for (fn in module.functions) {
                totalFunctions++
                lines.add("sub_${fn.name}(${fn.params.joinToString(", ")})")
                lines.add("{")

                if (fn.params.isEmpty()) {
                    lines.add("    OP_CheckClearParams")
                } else {
                    lines.add("    OP_CreateLocalVariables ${fn.params.joinToString(", ")}")
                }

                val fnTokens = module.tokens.filter {
                    it.line >= fn.line && it.line <= fn.endLine && it.type != GscTokenType.NEWLINE
                }

                var hasExplicitReturn = false
                for (i in fnTokens.indices) {
                    val tk = fnTokens[i]
                    if (tk.type == GscTokenType.ISTRING) {
                        lines.add("    OP_GetIString ${tk.lexeme}")
                    } else if (tk.type == GscTokenType.KEYWORD) {
                        when (tk.lexeme.lowercase()) {
                            "wait" -> {
                                val next = fnTokens.getOrNull(i + 1)
                                lines.add("    OP_GetFloat ${next?.lexeme ?: "0.05"}")
                                lines.add("    OP_Wait")
                            }
                            "waittill" -> lines.add("    OP_Waittill")
                            "waittillframeend" -> lines.add("    OP_WaittillFrameEnd")
                            "endon" -> lines.add("    OP_EndOn")
                            "notify" -> lines.add("    OP_Notify")
                            "return" -> hasExplicitReturn = true
                        }
                    }
                }

                for (call in fn.calls) {
                    val isBuiltin = call.name.lowercase() in T6BuiltinRegistry.engineBuiltins
                    when (call.callKind) {
                        GscCallKind.POINTER -> lines.add("    OP_GetLocalFunction ::${call.name}")
                        GscCallKind.NAMESPACE -> {
                            val ns = call.namespace.orEmpty()
                            val op = if (call.isThreaded) "OP_ScriptFarThreadCall" else "OP_ScriptFarFunctionCall"
                            lines.add("    $op $ns::${call.name}")
                        }
                        GscCallKind.THREAD -> lines.add("    OP_ScriptThreadCall ${call.name}")
                        GscCallKind.METHOD -> {
                            val op = if (isBuiltin) "OP_CallBuiltinMethod" else "OP_ScriptMethodCall"
                            lines.add("    $op ${call.name}")
                        }
                        GscCallKind.FUNCTION -> {
                            val op = if (isBuiltin) "OP_CallBuiltin" else "OP_ScriptFunctionCall"
                            lines.add("    $op ${call.name}")
                        }
                    }
                }

                lines.add(if (hasExplicitReturn) "    OP_Return" else "    OP_End")
                lines.add("}")
                lines.add("")
            }
        }

        return GscAsmResult(
            asmCode = lines.joinToString("\n").trimEnd() + "\n",
            functionCount = totalFunctions,
            includeCount = includes.size,
            animtreeCount = animtrees.size
        )
    }
}
