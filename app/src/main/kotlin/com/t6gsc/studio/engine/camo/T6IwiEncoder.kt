package com.t6gsc.studio.engine.camo

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin

data class CamoAdjustments(
    val mode: CamoCategory = CamoCategory.ANIMATED,
    val resolution: Int = 512,
    val format: IwiPixelFormat = IwiPixelFormat.DXT5,
    val tileRepeat: Int = 1,
    val brightness: Int = 5,
    val contrast: Int = 24,
    val saturation: Int = 20,
    val tintColorArgb: Int = 0xFFF97316.toInt(),
    val tintStrength: Int = 0,
    val blackToAlphaGlow: Boolean = true,
    val glowBoost: Int = 35
)

data class IwiBuildResult(
    val bytes: ByteArray,
    val fileName: String,
    val width: Int,
    val height: Int,
    val format: IwiPixelFormat,
    val mipMapCount: Int,
    val totalBytes: Int
)

data class IwiHeaderInfo(
    val valid: Boolean,
    val magic: String,
    val version: Int,
    val formatCode: Int,
    val width: Int,
    val height: Int,
    val depth: Int,
    val flags: Int,
    val totalExpectedBytes: Int
)

object T6IwiEncoder {

    private fun clampByte(v: Int): Int = when {
        v < 0 -> 0
        v > 255 -> 255
        else -> v
    }

    private fun clampByteF(v: Float): Int = clampByte(v.toInt())

    fun normalizeIwiFileName(raw: String): String {
        val clean = raw.trim().replace("\\", "").replace("/", "").ifEmpty { "camo_custom_col.iwi" }
        return if (clean.endsWith(".iwi", ignoreCase = true)) clean else "$clean.iwi"
    }

    fun decodeImageUriToArgb(
        context: Context,
        uri: Uri,
        targetSize: Int = 512
    ): Result<Triple<IntArray, Int, Int>> = runCatching {
        val rawBitmap = context.contentResolver.openInputStream(uri)?.use { stream ->
            BitmapFactory.decodeStream(stream)
        } ?: error("No se pudo decodificar la imagen seleccionada.")

        val scaled = if (rawBitmap.width != targetSize || rawBitmap.height != targetSize) {
            Bitmap.createScaledBitmap(rawBitmap, targetSize, targetSize, true)
        } else {
            rawBitmap
        }
        val pixels = IntArray(targetSize * targetSize)
        scaled.getPixels(pixels, 0, targetSize, 0, 0, targetSize, targetSize)
        if (scaled !== rawBitmap) scaled.recycle()
        rawBitmap.recycle()
        Triple(pixels, targetSize, targetSize)
    }

    fun generateProceduralArgb(recipeId: String, size: Int): IntArray {
        val out = IntArray(size * size)
        val inv = 1.0 / size.toDouble()

        for (y in 0 until size) {
            val ny = y * inv
            for (x in 0 until size) {
                val nx = x * inv
                var r = 16
                var g = 20
                var b = 28

                when (recipeId) {
                    "plasma_115" -> {
                        val w1 = sin((nx * 6 + ny * 3) * Math.PI * 2)
                        val w2 = cos((nx * 4 - ny * 7) * Math.PI * 2)
                        val w3 = sin((nx + ny) * Math.PI * 10 + w1 * 1.4)
                        val vein = max(0.0, 1.0 - abs(w1 + w2 * 0.65) * 1.25).pow(2.4)
                        val glow = max(0.0, w3) * 0.28 + vein * 0.95
                        r = clampByte((glow * 55).toInt())
                        g = clampByte((18 + glow * 237).toInt())
                        b = clampByte((14 + glow * 135).toInt())
                    }
                    "afterlife_arc" -> {
                        val arcA = abs(sin(nx * Math.PI * 6 + sin(ny * Math.PI * 8) * 1.1))
                        val arcB = abs(cos(ny * Math.PI * 5 + cos(nx * Math.PI * 7) * 1.1))
                        val bolt = max(0.0, 1.0 - min(arcA, arcB) * 3.1).pow(2.2)
                        val mist = (sin(nx * 14) * cos(ny * 14) + 1.0) * 0.14
                        val energy = min(1.0, bolt + mist)
                        r = clampByte((10 + energy * 75).toInt())
                        g = clampByte((25 + energy * 218).toInt())
                        b = clampByte((45 + energy * 210).toInt())
                    }
                    "cyber_circuit" -> {
                        val gx = (nx * 16) % 1.0
                        val gy = (ny * 16) % 1.0
                        val cellX = floor(nx * 16).toInt()
                        val cellY = floor(ny * 16).toInt()
                        val border = if (gx < 0.08 || gy < 0.08) 1.0 else 0.0
                        val trace = if (abs(gx - gy) < 0.09 && ((cellX + cellY) % 2 == 0)) 1.0 else 0.0
                        val node = if (hypot(gx - 0.5, gy - 0.5) < 0.14 && (cellX * 3 + cellY) % 3 == 0) 1.0 else 0.0
                        val energy = max(border * 0.72, max(trace, node))
                        r = clampByte((18 + energy * 237).toInt())
                        g = clampByte((14 + energy * 108).toInt())
                        b = clampByte((16 + energy * 22).toInt())
                    }
                    "dark_matter" -> {
                        val swirl = sin(nx * 9 + cos(ny * 7)) + cos(ny * 11 - sin(nx * 5))
                        val core = max(0.0, (swirl + 2.0) * 0.25).pow(2.1)
                        val star = if (((x * 73856093) xor (y * 19349663)) % 257 == 0) 1.0 else 0.0
                        r = clampByte((24 + core * 175 + star * 210).toInt())
                        g = clampByte((12 + core * 68 + star * 180).toInt())
                        b = clampByte((38 + core * 217 + star * 215).toInt())
                    }
                    "tactical_gold" -> {
                        val grain = sin(nx * 40 + cos(ny * 18) * 1.5) * 0.5 + 0.5
                        val diag = sin((nx + ny) * Math.PI * 14) * 0.5 + 0.5
                        val sheen = 0.55 + grain * 0.25 + diag * 0.2
                        r = clampByte((sheen * 246).toInt())
                        g = clampByte((sheen * 188).toInt())
                        b = clampByte((sheen * 54).toInt())
                    }
                    else -> {
                        val sx = nx * 24
                        val sy = ny * 24
                        val row = floor(sy).toInt()
                        val hx = (sx + (row % 2) * 0.5) % 1.0
                        val hy = sy % 1.0
                        val d = hypot(hx - 0.5, hy - 0.5)
                        val weave = if (d < 0.36) 0.42 + (hx * 0.25) else 0.16
                        val v = clampByte((weave * 180).toInt())
                        r = v
                        g = clampByte((v * 1.05).toInt())
                        b = clampByte((v * 1.14).toInt())
                    }
                }

                out[y * size + x] = (0xFF shl 24) or (r shl 16) or (g shl 8) or b
            }
        }
        return out
    }

    fun processCamoArgb(
        srcArgb: IntArray,
        srcWidth: Int,
        srcHeight: Int,
        adj: CamoAdjustments
    ): IntArray {
        val size = adj.resolution
        val out = IntArray(size * size)
        val contrastFactor = (259f * (adj.contrast + 255f)) / (255f * (259f - adj.contrast))
        val brightnessOffset = adj.brightness * 2.55f
        val satFactor = 1f + adj.saturation / 100f
        val tintWeight = (adj.tintStrength / 100f).coerceIn(0f, 1f)
        val tintR = (adj.tintColorArgb ushr 16) and 0xFF
        val tintG = (adj.tintColorArgb ushr 8) and 0xFF
        val tintB = adj.tintColorArgb and 0xFF
        val glowFactor = 1f + (adj.glowBoost / 100f) * 1.4f
        val repeat = adj.tileRepeat.coerceAtLeast(1)

        for (y in 0 until size) {
            val sy = ((((y * repeat) % size).toFloat() / size) * srcHeight).toInt().coerceIn(0, srcHeight - 1)
            for (x in 0 until size) {
                val sx = ((((x * repeat) % size).toFloat() / size) * srcWidth).toInt().coerceIn(0, srcWidth - 1)
                val c = srcArgb[sy * srcWidth + sx]

                var a = (c ushr 24) and 0xFF
                var r = ((c ushr 16) and 0xFF).toFloat()
                var g = ((c ushr 8) and 0xFF).toFloat()
                var b = (c and 0xFF).toFloat()

                r = contrastFactor * (r - 128f) + 128f + brightnessOffset
                g = contrastFactor * (g - 128f) + 128f + brightnessOffset
                b = contrastFactor * (b - 128f) + 128f + brightnessOffset

                val lum = 0.299f * r + 0.587f * g + 0.114f * b
                r = lum + (r - lum) * satFactor
                g = lum + (g - lum) * satFactor
                b = lum + (b - lum) * satFactor

                if (tintWeight > 0.001f) {
                    val tr = (r * tintR) / 255f
                    val tg = (g * tintG) / 255f
                    val tb = (b * tintB) / 255f
                    r = r * (1f - tintWeight) + tr * tintWeight
                    g = g * (1f - tintWeight) + tg * tintWeight
                    b = b * (1f - tintWeight) + tb * tintWeight
                }

                val finalLum = (0.299f * r + 0.587f * g + 0.114f * b).coerceIn(0f, 255f)
                if (adj.glowBoost > 0 && finalLum > 30f) {
                    val boost = 1f + ((glowFactor - 1f) * finalLum) / 255f
                    r *= boost
                    g *= boost
                    b *= boost
                }

                if (adj.blackToAlphaGlow) {
                    val peak = max(r, max(g, b))
                    val alphaScale = ((peak - 14f) / 145f).coerceIn(0f, 1f)
                    a = clampByte((a * alphaScale).toInt())
                } else if (adj.format == IwiPixelFormat.DXT1) {
                    a = 255
                }

                out[y * size + x] =
                    (clampByte(a) shl 24) or
                    (clampByteF(r) shl 16) or
                    (clampByteF(g) shl 8) or
                    clampByteF(b)
            }
        }
        return out
    }

    private fun downsampleBox(src: IntArray, srcW: Int, srcH: Int): Triple<IntArray, Int, Int> {
        val dstW = max(1, srcW shr 1)
        val dstH = max(1, srcH shr 1)
        val dst = IntArray(dstW * dstH)

        for (y in 0 until dstH) {
            val sy0 = min(srcH - 1, y * 2)
            val sy1 = min(srcH - 1, sy0 + 1)
            for (x in 0 until dstW) {
                val sx0 = min(srcW - 1, x * 2)
                val sx1 = min(srcW - 1, sx0 + 1)
                val p00 = src[sy0 * srcW + sx0]
                val p10 = src[sy0 * srcW + sx1]
                val p01 = src[sy1 * srcW + sx0]
                val p11 = src[sy1 * srcW + sx1]

                val a = (((p00 ushr 24) and 0xFF) + ((p10 ushr 24) and 0xFF) + ((p01 ushr 24) and 0xFF) + ((p11 ushr 24) and 0xFF) + 2) shr 2
                val r = (((p00 ushr 16) and 0xFF) + ((p10 ushr 16) and 0xFF) + ((p01 ushr 16) and 0xFF) + ((p11 ushr 16) and 0xFF) + 2) shr 2
                val g = (((p00 ushr 8) and 0xFF) + ((p10 ushr 8) and 0xFF) + ((p01 ushr 8) and 0xFF) + ((p11 ushr 8) and 0xFF) + 2) shr 2
                val b = ((p00 and 0xFF) + (p10 and 0xFF) + (p01 and 0xFF) + (p11 and 0xFF) + 2) shr 2

                dst[y * dstW + x] = (a shl 24) or (r shl 16) or (g shl 8) or b
            }
        }
        return Triple(dst, dstW, dstH)
    }

    private fun rgb888To565(r: Int, g: Int, b: Int): Int {
        return ((r shr 3) shl 11) or ((g shr 2) shl 5) or (b shr 3)
    }

    private fun unpack565R(c: Int): Int = (((c shr 11) and 0x1F) shl 3) or (((c shr 11) and 0x1F) shr 2)
    private fun unpack565G(c: Int): Int = (((c shr 5) and 0x3F) shl 2) or (((c shr 5) and 0x3F) shr 4)
    private fun unpack565B(c: Int): Int = ((c and 0x1F) shl 3) or ((c and 0x1F) shr 2)

    private fun encodeDxtColorBlock(
        argb: IntArray,
        width: Int,
        height: Int,
        bx: Int,
        by: Int,
        out: ByteArray,
        outOffset: Int
    ) {
        var minR = 255
        var minG = 255
        var minB = 255
        var maxR = 0
        var maxG = 0
        var maxB = 0

        val bR = IntArray(16)
        val bG = IntArray(16)
        val bB = IntArray(16)

        for (py in 0 until 4) {
            val y = min(height - 1, by * 4 + py)
            for (px in 0 until 4) {
                val x = min(width - 1, bx * 4 + px)
                val c = argb[y * width + x]
                val r = (c ushr 16) and 0xFF
                val g = (c ushr 8) and 0xFF
                val b = c and 0xFF
                val pi = py * 4 + px
                bR[pi] = r
                bG[pi] = g
                bB[pi] = b
                if (r < minR) minR = r
                if (g < minG) minG = g
                if (b < minB) minB = b
                if (r > maxR) maxR = r
                if (g > maxG) maxG = g
                if (b > maxB) maxB = b
            }
        }

        val insetR = (maxR - minR) shr 4
        val insetG = (maxG - minG) shr 4
        val insetB = (maxB - minB) shr 4
        minR = clampByte(minR + insetR)
        minG = clampByte(minG + insetG)
        minB = clampByte(minB + insetB)
        maxR = clampByte(maxR - insetR)
        maxG = clampByte(maxG - insetG)
        maxB = clampByte(maxB - insetB)

        var c0 = rgb888To565(maxR, maxG, maxB)
        var c1 = rgb888To565(minR, minG, minB)
        if (c0 < c1) {
            val tmp = c0
            c0 = c1
            c1 = tmp
        } else if (c0 == c1 && c0 > 0) {
            c1 = c0 - 1
        }

        val r0 = unpack565R(c0)
        val g0 = unpack565G(c0)
        val b0 = unpack565B(c0)
        val r1 = unpack565R(c1)
        val g1 = unpack565G(c1)
        val b1 = unpack565B(c1)

        val palR = intArrayOf(r0, r1, (2 * r0 + r1) / 3, (r0 + 2 * r1) / 3)
        val palG = intArrayOf(g0, g1, (2 * g0 + g1) / 3, (g0 + 2 * g1) / 3)
        val palB = intArrayOf(b0, b1, (2 * b0 + b1) / 3, (b0 + 2 * b1) / 3)

        out[outOffset] = (c0 and 0xFF).toByte()
        out[outOffset + 1] = ((c0 shr 8) and 0xFF).toByte()
        out[outOffset + 2] = (c1 and 0xFF).toByte()
        out[outOffset + 3] = ((c1 shr 8) and 0xFF).toByte()

        var indices = 0L
        for (pi in 0 until 16) {
            val r = bR[pi]
            val g = bG[pi]
            val b = bB[pi]
            var bestIdx = 0
            var bestDist = Int.MAX_VALUE
            for (k in 0 until 4) {
                val dr = r - palR[k]
                val dg = g - palG[k]
                val db = b - palB[k]
                val dist = dr * dr + dg * dg + db * db
                if (dist < bestDist) {
                    bestDist = dist
                    bestIdx = k
                }
            }
            indices = indices or ((bestIdx.toLong() and 0x3L) shl (pi * 2))
        }

        out[outOffset + 4] = (indices and 0xFFL).toByte()
        out[outOffset + 5] = ((indices ushr 8) and 0xFFL).toByte()
        out[outOffset + 6] = ((indices ushr 16) and 0xFFL).toByte()
        out[outOffset + 7] = ((indices ushr 24) and 0xFFL).toByte()
    }

    private fun encodeDxt5AlphaBlock(
        argb: IntArray,
        width: Int,
        height: Int,
        bx: Int,
        by: Int,
        out: ByteArray,
        outOffset: Int
    ) {
        var minA = 255
        var maxA = 0
        val alphas = IntArray(16)

        for (py in 0 until 4) {
            val y = min(height - 1, by * 4 + py)
            for (px in 0 until 4) {
                val x = min(width - 1, bx * 4 + px)
                val a = (argb[y * width + x] ushr 24) and 0xFF
                alphas[py * 4 + px] = a
                if (a < minA) minA = a
                if (a > maxA) maxA = a
            }
        }

        var a0 = maxA
        var a1 = minA
        if (a0 == a1) {
            if (a0 > 0) a1 = a0 - 1 else a0 = 1
        }

        val pal = intArrayOf(
            a0,
            a1,
            (6 * a0 + 1 * a1) / 7,
            (5 * a0 + 2 * a1) / 7,
            (4 * a0 + 3 * a1) / 7,
            (3 * a0 + 4 * a1) / 7,
            (2 * a0 + 5 * a1) / 7,
            (1 * a0 + 6 * a1) / 7
        )

        out[outOffset] = a0.toByte()
        out[outOffset + 1] = a1.toByte()

        var bits = 0L
        for (pi in 0 until 16) {
            val a = alphas[pi]
            var bestIdx = 0
            var bestDist = Int.MAX_VALUE
            for (k in 0 until 8) {
                val d = abs(a - pal[k])
                if (d < bestDist) {
                    bestDist = d
                    bestIdx = k
                }
            }
            bits = bits or ((bestIdx.toLong() and 0x7L) shl (pi * 3))
        }

        for (b in 0 until 6) {
            out[outOffset + 2 + b] = ((bits ushr (b * 8)) and 0xFFL).toByte()
        }
    }

    private fun encodeMipLevel(
        argb: IntArray,
        width: Int,
        height: Int,
        format: IwiPixelFormat
    ): ByteArray {
        if (format == IwiPixelFormat.RGBA32) {
            val out = ByteArray(width * height * 4)
            var idx = 0
            for (c in argb) {
                out[idx++] = ((c ushr 16) and 0xFF).toByte() // R
                out[idx++] = ((c ushr 8) and 0xFF).toByte()  // G
                out[idx++] = (c and 0xFF).toByte()           // B
                out[idx++] = ((c ushr 24) and 0xFF).toByte() // A
            }
            return out
        }

        val blocksX = max(1, (width + 3) shr 2)
        val blocksY = max(1, (height + 3) shr 2)
        val bytesPerBlock = if (format == IwiPixelFormat.DXT5) 16 else 8
        val out = ByteArray(blocksX * blocksY * bytesPerBlock)
        var offset = 0

        for (by in 0 until blocksY) {
            for (bx in 0 until blocksX) {
                if (format == IwiPixelFormat.DXT5) {
                    encodeDxt5AlphaBlock(argb, width, height, bx, by, out, offset)
                    encodeDxtColorBlock(argb, width, height, bx, by, out, offset + 8)
                } else {
                    encodeDxtColorBlock(argb, width, height, bx, by, out, offset)
                }
                offset += bytesPerBlock
            }
        }
        return out
    }

    fun buildT6IwiBinary(
        argbTopLevel: IntArray,
        width: Int,
        height: Int,
        format: IwiPixelFormat,
        rawFileName: String
    ): IwiBuildResult {
        val mips = mutableListOf(Triple(argbTopLevel, width, height))
        var curW = width
        var curH = height
        var curPixels = argbTopLevel
        while (curW > 1 || curH > 1) {
            val next = downsampleBox(curPixels, curW, curH)
            mips.add(next)
            curPixels = next.first
            curW = next.second
            curH = next.third
        }

        val encodedMips = mips.map { (pix, w, h) -> encodeMipLevel(pix, w, h, format) }
        val headerSize = 64
        val fileSizeForPicmip = IntArray(8)
        var cumulative = headerSize

        for (mip in encodedMips.size - 1 downTo 0) {
            cumulative += encodedMips[mip].size
            if (mip < 8) {
                fileSizeForPicmip[mip] = cumulative
            }
        }

        val out = ByteArray(cumulative)
        val buf = ByteBuffer.wrap(out).order(ByteOrder.LITTLE_ENDIAN)

        // Magic 'IWi' + version 27 (0x1B)
        out[0] = 0x49
        out[1] = 0x57
        out[2] = 0x69
        out[3] = 0x1B

        // Format + flags (0 = has mipmaps)
        out[4] = format.formatCode.toByte()
        out[5] = 0x00

        // dimensions[3]
        buf.putShort(6, width.toShort())
        buf.putShort(8, height.toShort())
        buf.putShort(10, 1.toShort())

        // gamma = 0.0f
        buf.putFloat(12, 0f)

        // 0x10..0x1F maxGlossForMip[16] ya inicializado a 0

        // 0x20..0x3F fileSizeForPicmip[8]
        for (i in 0 until 8) {
            buf.putInt(0x20 + i * 4, fileSizeForPicmip[i])
        }

        var writeOffset = headerSize
        for (mip in encodedMips.size - 1 downTo 0) {
            val mipBytes = encodedMips[mip]
            mipBytes.copyInto(out, writeOffset)
            writeOffset += mipBytes.size
        }

        return IwiBuildResult(
            bytes = out,
            fileName = normalizeIwiFileName(rawFileName),
            width = width,
            height = height,
            format = format,
            mipMapCount = encodedMips.size,
            totalBytes = cumulative
        )
    }

    fun inspectIwiHeader(bytes: ByteArray): IwiHeaderInfo {
        if (bytes.size < 64) {
            return IwiHeaderInfo(false, "", 0, 0, 0, 0, 0, 0, 0)
        }
        val buf = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
        val magic = String(bytes, 0, 3, Charsets.US_ASCII)
        val version = bytes[3].toInt() and 0xFF
        val formatCode = bytes[4].toInt() and 0xFF
        val flags = bytes[5].toInt() and 0xFF
        val width = buf.getShort(6).toInt() and 0xFFFF
        val height = buf.getShort(8).toInt() and 0xFFFF
        val depth = buf.getShort(10).toInt() and 0xFFFF
        val totalExpected = buf.getInt(0x20)

        return IwiHeaderInfo(
            valid = magic == "IWi" && version == 0x1B && totalExpected == bytes.size,
            magic = magic,
            version = version,
            formatCode = formatCode,
            width = width,
            height = height,
            depth = depth,
            flags = flags,
            totalExpectedBytes = totalExpected
        )
    }
}
