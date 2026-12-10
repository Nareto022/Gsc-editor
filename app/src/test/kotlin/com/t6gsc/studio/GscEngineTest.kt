package com.t6gsc.studio

import com.t6gsc.studio.data.model.GscFile
import com.t6gsc.studio.engine.gsc.bundler.GscBundler
import com.t6gsc.studio.engine.gsc.lexer.GscLexer
import com.t6gsc.studio.engine.gsc.lexer.GscTokenType
import com.t6gsc.studio.engine.gsc.templates.T6MenuTemplates
import com.t6gsc.studio.engine.gsc.validator.GscValidator
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class GscEngineTest {

    private val lexer = GscLexer()
    private val validator = GscValidator()
    private val bundler = GscBundler()

    @Test
    fun `lexer reconoce directivas, comentarios dev y cadenas sin cerrar`() {
        val code = """
            #include maps\mp\_utility;
            /# bloque dev #/
            init()
            {
                self iPrintLn("sin cerrar);
            }
        """.trimIndent()

        val result = lexer.tokenize(code)
        assertTrue(result.tokens.any { it.type == GscTokenType.DIRECTIVE && it.lexeme == "#include" })
        assertTrue(result.tokens.any { it.type == GscTokenType.COMMENT_DEV })
        assertEquals(1, result.errors.size)
        assertEquals(5, result.errors.first().line)
    }

    @Test
    fun `validador detecta llave sin cerrar y punto y coma faltante con linea`() {
        val code = """
            init()
            {
                self iPrintLn("Hola")
                wait 0.05;
        """.trimIndent()

        val report = validator.validate("test.gsc", code)
        val codes = report.issues.map { it.code }
        assertTrue("Debe detectar ';' faltante", "MISSING_SEMICOLON" in codes)
        assertTrue("Debe detectar '{' sin cerrar", "UNCLOSED_DELIMITER" in codes)
    }

    @Test
    fun `validador detecta funcion no definida e include faltante`() {
        val code = """
            init()
            {
                txt = self createFontString("objective", 1.5);
                funcionInventada();
            }
        """.trimIndent()

        val report = validator.validate("menu.gsc", code)
        val codes = report.issues.map { it.code }
        assertTrue("Debe pedir _hud_util", "MISSING_INCLUDE" in codes)
        assertTrue("Debe detectar funcion no definida", "UNDEFINED_FUNCTION" in codes)
    }

    @Test
    fun `empaquetador deduplica includes y minifica sin romper strings`() {
        val f1 = GscFile(
            name = "a.gsc",
            isEntryPoint = true,
            content = """
                #include maps\mp\_utility;
                // comentario a eliminar
                init() { self iPrintLn("// esto NO es comentario"); }
            """.trimIndent()
        )
        val f2 = GscFile(
            name = "b.gsc",
            content = """
                #include maps\mp\_utility;
                helper() { wait 0.05; }
            """.trimIndent()
        )

        val bundled = bundler.bundle(listOf(f1, f2), minify = true)
        assertEquals(1, bundled.uniqueIncludesCount)
        assertTrue(bundled.outputCode.contains("\"// esto NO es comentario\""))
        assertTrue(!bundled.outputCode.contains("comentario a eliminar"))
    }

    @Test
    fun `todas las plantillas T6 pasan la validacion con cero errores`() {
        for (tpl in T6MenuTemplates.allTemplates) {
            val reports = validator.validateProject(
                tpl.project.files.map { Triple(it.name, it.content, it.isEntryPoint) }
            )
            val totalErrors = reports.values.sumOf { it.errorCount }
            assertEquals("La plantilla ${tpl.id} tuvo errores: ${reports.values.flatMap { it.issues }}", 0, totalErrors)
        }
    }

    @Test
    fun `validador bloquea sobrescritura de _hud_util y alerta condiciones OR largas`() {
        val code = """
            init()
            {
                if(a == 1 || b == 2 || c == 3 || d == 4)
                {
                    self iPrintLn("test");
                }
            }
        """.trimIndent()

        val report = validator.validate("_hud_util.gsc", code)
        val codes = report.issues.map { it.code }
        assertTrue("Debe bloquear conflicto de script base", "STOCK_SCRIPT_CONFLICT" in codes)
        assertTrue("Debe advertir operadores OR encadenados", "T6_CHAINED_OR_RISK" in codes)
    }

    @Test
    fun `ejemplo opcode 83 detecta conflicto base, animtree, include y punto y coma`() {
        val demo = T6MenuTemplates.opcode83BrokenExample()
        val file = demo.project.files.first()
        val report = validator.validate(file.name, file.content, isEntryFile = file.isEntryPoint)
        val codes = report.issues.map { it.code }
        assertTrue("STOCK_SCRIPT_CONFLICT" in codes)
        assertTrue("T6_REQUIEM_ANIMTREE_RISK" in codes)
        assertTrue("MISSING_INCLUDE" in codes)
        assertTrue("MISSING_SEMICOLON" in codes)
        assertTrue("T6_CHAINED_OR_RISK" in codes)
    }
}
