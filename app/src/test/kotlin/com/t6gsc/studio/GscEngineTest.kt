package com.t6gsc.studio

import com.t6gsc.studio.data.model.GscFile
import com.t6gsc.studio.data.model.T6GameMode
import com.t6gsc.studio.engine.camo.CamoAdjustments
import com.t6gsc.studio.engine.camo.IwiPixelFormat
import com.t6gsc.studio.engine.camo.T6IwiEncoder
import com.t6gsc.studio.engine.gsc.binary.T6BinaryKind
import com.t6gsc.studio.engine.gsc.binary.T6GscObjInspector
import com.t6gsc.studio.engine.gsc.bundler.GscAsmGenerator
import com.t6gsc.studio.engine.gsc.bundler.GscBundler
import com.t6gsc.studio.engine.gsc.lexer.GscLexer
import com.t6gsc.studio.engine.gsc.lexer.GscTokenType
import com.t6gsc.studio.engine.gsc.nativecompiler.T6NativeCompiler
import com.t6gsc.studio.engine.gsc.templates.T6MenuTemplates
import com.t6gsc.studio.engine.gsc.validator.GscValidator
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.nio.ByteBuffer
import java.nio.ByteOrder

class GscEngineTest {

    private val lexer = GscLexer()
    private val validator = GscValidator()
    private val bundler = GscBundler()
    private val asmGenerator = GscAsmGenerator()

    @Test
    fun `lexer reconoce directivas, istring, operadores bitwise y comentarios dev`() {
        val code = """
            #include maps\mp\_utility;
            /# bloque dev #/
            init()
            {
                flags = 1 << 2;
                flags <<= 1;
                self iPrintLn(&"MP_MATCH_STARTING");
                self iPrintLn("sin cerrar);
            }
        """.trimIndent()

        val result = lexer.tokenize(code)
        assertTrue(result.tokens.any { it.type == GscTokenType.DIRECTIVE && it.lexeme == "#include" })
        assertTrue(result.tokens.any { it.type == GscTokenType.ISTRING && it.lexeme == "&\"MP_MATCH_STARTING\"" })
        assertTrue(result.tokens.any { it.type == GscTokenType.OPERATOR && it.lexeme == "<<" })
        assertTrue(result.tokens.any { it.type == GscTokenType.OPERATOR && it.lexeme == "<<=" })
        assertTrue(result.tokens.any { it.type == GscTokenType.COMMENT_DEV })
        assertEquals(1, result.errors.size)
        assertEquals(8, result.errors.first().line)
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
    fun `validador acepta switch case y default sin falsos errores de punto y coma`() {
        val code = """
            init()
            {
                x = 1;
                switch(x)
                {
                    case 0:
                        self iPrintLn(&"MENU_ZERO");
                        break;
                    default:
                        self iPrintLn("otro");
                        break;
                }
            }
        """.trimIndent()

        val report = validator.validate("switch_ok.gsc", code)
        assertEquals("No debe reportar errores en switch/case: ${report.issues}", 0, report.errorCount)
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

    @Test
    fun `inspector GSC_OBJ T6 lee cabecera v6 y nombre de script`() {
        val bytes = ByteArray(128)
        val magic = byteArrayOf(0x80.toByte(), 0x47, 0x53, 0x43, 0x0D, 0x0A, 0x00, 0x06)
        magic.copyInto(bytes, 0)
        val buf = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
        buf.putInt(0x08, 0x12345678)
        buf.putInt(0x14, 96)
        buf.putInt(0x2C, 32)
        buf.putShort(0x30, 64)
        buf.putShort(0x34, 4)
        buf.putShort(0x36, 7)
        bytes[0x3C] = 2
        val nameBytes = "scripts/mp/mi_menu.gsc".toByteArray(Charsets.US_ASCII)
        nameBytes.copyInto(bytes, 64)

        val info = T6GscObjInspector.inspect(bytes, "mi_menu.gsc")
        assertTrue(info.isCompiledBinary)
        assertEquals(T6BinaryKind.GSC_OBJ_V6, info.kind)
        assertEquals("0x12345678", info.sourceCrcHex)
        assertEquals("scripts/mp/mi_menu.gsc", info.scriptName)
        assertEquals(4, info.exportsCount)
        assertEquals(7, info.importsCount)
        assertEquals(2, info.includeCount)
    }

    @Test
    fun `generador gscasm emite subrutinas y opcodes estilo gsc-tool`() {
        val file = GscFile(
            name = "main.gsc",
            isEntryPoint = true,
            content = """
                #include maps\mp\_utility;
                init()
                {
                    level thread onConnect();
                }
                onConnect()
                {
                    self iPrintLn(&"MP_READY");
                    wait 0.05;
                }
            """.trimIndent()
        )
        val asm = asmGenerator.generate(listOf(file), "mi_menu.gsc")
        assertEquals(2, asm.functionCount)
        assertEquals(1, asm.includeCount)
        assertTrue(asm.asmCode.contains("%include maps\\mp\\_utility;"))
        assertTrue(asm.asmCode.contains("sub_init()"))
        assertTrue(asm.asmCode.contains("OP_ScriptThreadCall onConnect"))
        assertTrue(asm.asmCode.contains("OP_GetIString &\"MP_READY\""))
        assertTrue(asm.asmCode.contains("OP_CallBuiltinMethod iPrintLn"))
        assertTrue(asm.asmCode.contains("OP_Wait"))
    }

    @Test
    fun `compilador nativo responde de forma segura en JVM sin libreria nativa`() {
        assertFalse(T6NativeCompiler.isAvailable())
        assertEquals(
            "scripts/mp/mi_menu.gsc",
            T6NativeCompiler.buildT6ScriptPath(T6GameMode.MULTIPLAYER, "mi_menu")
        )
        assertEquals(
            "scripts/zm/mi_zm.gsc",
            T6NativeCompiler.buildT6ScriptPath(T6GameMode.ZOMBIES, "mi_zm.gsc")
        )
        val res = T6NativeCompiler.compileToT6Bytecode(
            scriptPath = "mi_menu.gsc",
            sourceCode = "init() { }",
            gameMode = T6GameMode.MULTIPLAYER
        )
        assertTrue(res.isFailure)
    }

    @Test
    fun `codificador IWI v27 genera cabecera BO2 0x1B valida con DXT5 y mipmaps`() {
        val raw = T6IwiEncoder.generateProceduralArgb("afterlife_arc", 64)
        val adj = CamoAdjustments(resolution = 64, format = IwiPixelFormat.DXT5, blackToAlphaGlow = true)
        val processed = T6IwiEncoder.processCamoArgb(raw, 64, 64, adj)
        val iwi = T6IwiEncoder.buildT6IwiBinary(processed, 64, 64, IwiPixelFormat.DXT5, "camo_afterlife_col")

        val info = T6IwiEncoder.inspectIwiHeader(iwi.bytes)
        assertTrue("Cabecera IWi v27 debe ser valida", info.valid)
        assertEquals("IWi", info.magic)
        assertEquals(0x1B, info.version)
        assertEquals(0x0D, info.formatCode)
        assertEquals(64, info.width)
        assertEquals(64, info.height)
        assertEquals(7, iwi.mipMapCount)
        assertEquals(iwi.bytes.size, info.totalExpectedBytes)
        assertEquals("camo_afterlife_col.iwi", iwi.fileName)
    }

    @Test
    fun `pack multi-archivo Cyborg genera capas exactas BO2 con rotacion 90 grados`() {
        val cyborg = com.t6gsc.studio.engine.camo.T6CamoCatalog.slots.first { it.id == "cyborg" }
        val raw = T6IwiEncoder.generateProceduralArgb("cyber_circuit", 64)
        val adj = CamoAdjustments(
            resolution = 64,
            rotationDeg = 90,
            tileRepeat = 2,
            animationStyle = com.t6gsc.studio.engine.camo.AnimationStyle.MOVING_ARTWORK
        )
        val processed = T6IwiEncoder.processCamoArgb(raw, 64, 64, adj)
        val pack = T6IwiEncoder.buildCamoPackFiles(cyborg, processed, 64, adj)

        assertEquals(cyborg.packFiles.size, pack.size)
        assertTrue(pack.any { it.fileName == "~-gcamo_cybertron_col.iwi" })
        assertTrue(pack.any { it.fileName == "camo_cybertron_heat.iwi" })
        assertTrue(pack.all { T6IwiEncoder.inspectIwiHeader(it.bytes).valid })
    }
}
