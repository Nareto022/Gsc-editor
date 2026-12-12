import type { CamoCategory, IwiPixelFormat } from './t6CamoCatalog';

export type CamoResolution = 256 | 512 | 1024;
export type TileRepeat = 1 | 2 | 3 | 4;

export interface CamoAdjustments {
  mode: CamoCategory;
  resolution: CamoResolution;
  format: IwiPixelFormat;
  tileRepeat: TileRepeat;
  brightness: number; // -100..100
  contrast: number; // -100..100
  saturation: number; // -100..100
  tintHex: string;
  tintStrength: number; // 0..100
  blackToAlphaGlow: boolean;
  glowBoost: number; // 0..100
}

export interface IwiBuildResult {
  bytes: Uint8Array;
  fileName: string;
  width: number;
  height: number;
  format: IwiPixelFormat;
  formatCode: number;
  mipMapCount: number;
  headerSize: number;
  totalBytes: number;
}

export interface IwiHeaderInfo {
  valid: boolean;
  magic: string;
  version: number;
  formatCode: number;
  width: number;
  height: number;
  depth: number;
  flags: number;
  totalExpectedBytes: number;
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b];
    }
  }
  return [249, 115, 22];
}

/**
 * Genera una textura procedural RGBA (size x size) en memoria para usar como base
 * estética o animada si el usuario aún no carga una imagen desde su galería.
 */
export function generateProceduralRgba(
  recipeId: string,
  size: CamoResolution
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(size * size * 4);
  const inv = 1 / size;

  for (let y = 0; y < size; y++) {
    const ny = y * inv;
    for (let x = 0; x < size; x++) {
      const nx = x * inv;
      const idx = (y * size + x) * 4;

      let r = 16;
      let g = 20;
      let b = 28;
      let a = 255;

      if (recipeId === 'plasma_115') {
        const w1 = Math.sin((nx * 6 + ny * 3) * Math.PI * 2);
        const w2 = Math.cos((nx * 4 - ny * 7) * Math.PI * 2);
        const w3 = Math.sin((nx + ny) * Math.PI * 10 + w1 * 1.4);
        const vein = Math.pow(Math.max(0, 1 - Math.abs(w1 + w2 * 0.65) * 1.25), 2.4);
        const glow = Math.max(0, w3) * 0.28 + vein * 0.95;
        r = clampByte(glow * 55);
        g = clampByte(18 + glow * 237);
        b = clampByte(14 + glow * 135);
      } else if (recipeId === 'afterlife_arc') {
        const arcA = Math.abs(Math.sin(nx * Math.PI * 6 + Math.sin(ny * Math.PI * 8) * 1.1));
        const arcB = Math.abs(Math.cos(ny * Math.PI * 5 + Math.cos(nx * Math.PI * 7) * 1.1));
        const bolt = Math.pow(Math.max(0, 1 - Math.min(arcA, arcB) * 3.1), 2.2);
        const mist = (Math.sin(nx * 14) * Math.cos(ny * 14) + 1) * 0.14;
        const energy = Math.min(1, bolt + mist);
        r = clampByte(10 + energy * 75);
        g = clampByte(25 + energy * 218);
        b = clampByte(45 + energy * 210);
      } else if (recipeId === 'cyber_circuit') {
        const gx = (nx * 16) % 1;
        const gy = (ny * 16) % 1;
        const cellX = Math.floor(nx * 16);
        const cellY = Math.floor(ny * 16);
        const diag = Math.abs(gx - gy);
        const border = gx < 0.08 || gy < 0.08 ? 1 : 0;
        const trace = diag < 0.09 && ((cellX + cellY) % 2 === 0) ? 1 : 0;
        const node = Math.hypot(gx - 0.5, gy - 0.5) < 0.14 && (cellX * 3 + cellY) % 3 === 0 ? 1 : 0;
        const energy = Math.max(border * 0.72, trace, node);
        r = clampByte(18 + energy * 237);
        g = clampByte(14 + energy * 108);
        b = clampByte(16 + energy * 22);
      } else if (recipeId === 'dark_matter') {
        const swirl = Math.sin(nx * 9 + Math.cos(ny * 7)) + Math.cos(ny * 11 - Math.sin(nx * 5));
        const core = Math.pow(Math.max(0, (swirl + 2) * 0.25), 2.1);
        const star = ((x * 73856093) ^ (y * 19349663)) % 257 === 0 ? 1 : 0;
        r = clampByte(24 + core * 175 + star * 210);
        g = clampByte(12 + core * 68 + star * 180);
        b = clampByte(38 + core * 217 + star * 215);
      } else if (recipeId === 'tactical_gold') {
        const grain = Math.sin(nx * 40 + Math.cos(ny * 18) * 1.5) * 0.5 + 0.5;
        const diag = Math.sin((nx + ny) * Math.PI * 14) * 0.5 + 0.5;
        const sheen = 0.55 + grain * 0.25 + diag * 0.2;
        r = clampByte(sheen * 246);
        g = clampByte(sheen * 188);
        b = clampByte(sheen * 54);
      } else {
        // carbon_hex
        const sx = nx * 24;
        const sy = ny * 24;
        const row = Math.floor(sy);
        const hx = (sx + (row % 2) * 0.5) % 1;
        const hy = sy % 1;
        const d = Math.hypot(hx - 0.5, hy - 0.5);
        const weave = d < 0.36 ? 0.42 + (hx * 0.25) : 0.16;
        const v = clampByte(weave * 180);
        r = v;
        g = clampByte(v * 1.05);
        b = clampByte(v * 1.14);
      }

      out[idx] = r;
      out[idx + 1] = g;
      out[idx + 2] = b;
      out[idx + 3] = a;
    }
  }

  return out;
}

/**
 * Aplica repetición en mosaico, brillo, contraste, saturación, tinte y alfa glow
 * sobre un búfer RGBA fuente (ya reescalado a size x size o arbitrario).
 */
export function processCamoPixels(
  srcRgba: Uint8ClampedArray,
  srcWidth: number,
  srcHeight: number,
  adj: CamoAdjustments
): Uint8ClampedArray {
  const size = adj.resolution;
  const out = new Uint8ClampedArray(size * size * 4);

  const contrastFactor = (259 * (adj.contrast + 255)) / (255 * (259 - adj.contrast));
  const brightnessOffset = adj.brightness * 2.55;
  const satFactor = 1 + adj.saturation / 100;
  const tintWeight = Math.max(0, Math.min(1, adj.tintStrength / 100));
  const [tintR, tintG, tintB] = parseHexRgb(adj.tintHex);
  const glowFactor = 1 + (adj.glowBoost / 100) * 1.4;
  const repeat = adj.tileRepeat;

  for (let y = 0; y < size; y++) {
    const sy = Math.floor((((y * repeat) % size) / size) * srcHeight) % srcHeight;
    for (let x = 0; x < size; x++) {
      const sx = Math.floor((((x * repeat) % size) / size) * srcWidth) % srcWidth;
      const srcIdx = (sy * srcWidth + sx) * 4;
      const dstIdx = (y * size + x) * 4;

      let r = srcRgba[srcIdx];
      let g = srcRgba[srcIdx + 1];
      let b = srcRgba[srcIdx + 2];
      let a = srcRgba[srcIdx + 3];

      // Contraste + Brillo
      r = contrastFactor * (r - 128) + 128 + brightnessOffset;
      g = contrastFactor * (g - 128) + 128 + brightnessOffset;
      b = contrastFactor * (b - 128) + 128 + brightnessOffset;

      // Saturación
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      r = lum + (r - lum) * satFactor;
      g = lum + (g - lum) * satFactor;
      b = lum + (b - lum) * satFactor;

      // Tinte multiplicado + mezcla directa
      if (tintWeight > 0.001) {
        const tr = (r * tintR) / 255;
        const tg = (g * tintG) / 255;
        const tb = (b * tintB) / 255;
        r = r * (1 - tintWeight) + tr * tintWeight;
        g = g * (1 - tintWeight) + tg * tintWeight;
        b = b * (1 - tintWeight) + tb * tintWeight;
      }

      const finalLum = Math.max(0, Math.min(255, 0.299 * r + 0.587 * g + 0.114 * b));

      // Glow boost en luces altas
      if (adj.glowBoost > 0 && finalLum > 30) {
        const boost = 1 + ((glowFactor - 1) * finalLum) / 255;
        r *= boost;
        g *= boost;
        b *= boost;
      }

      // Para camos animados en T6: convierte zonas negras en canal alfa transparente
      if (adj.blackToAlphaGlow) {
        const peak = Math.max(r, g, b);
        const alphaScale = Math.max(0, Math.min(1, (peak - 14) / 145));
        a = clampByte(a * alphaScale);
      } else if (adj.format === 'DXT1') {
        a = 255;
      }

      out[dstIdx] = clampByte(r);
      out[dstIdx + 1] = clampByte(g);
      out[dstIdx + 2] = clampByte(b);
      out[dstIdx + 3] = clampByte(a);
    }
  }

  return out;
}

function downsampleBox(
  src: Uint8ClampedArray,
  srcW: number,
  srcH: number
): { data: Uint8ClampedArray; width: number; height: number } {
  const dstW = Math.max(1, srcW >> 1);
  const dstH = Math.max(1, srcH >> 1);
  const dst = new Uint8ClampedArray(dstW * dstH * 4);

  for (let y = 0; y < dstH; y++) {
    const sy0 = Math.min(srcH - 1, y * 2);
    const sy1 = Math.min(srcH - 1, sy0 + 1);
    for (let x = 0; x < dstW; x++) {
      const sx0 = Math.min(srcW - 1, x * 2);
      const sx1 = Math.min(srcW - 1, sx0 + 1);
      const i00 = (sy0 * srcW + sx0) * 4;
      const i10 = (sy0 * srcW + sx1) * 4;
      const i01 = (sy1 * srcW + sx0) * 4;
      const i11 = (sy1 * srcW + sx1) * 4;
      const di = (y * dstW + x) * 4;

      dst[di] = (src[i00] + src[i10] + src[i01] + src[i11] + 2) >> 2;
      dst[di + 1] = (src[i00 + 1] + src[i10 + 1] + src[i01 + 1] + src[i11 + 1] + 2) >> 2;
      dst[di + 2] = (src[i00 + 2] + src[i10 + 2] + src[i01 + 2] + src[i11 + 2] + 2) >> 2;
      dst[di + 3] = (src[i00 + 3] + src[i10 + 3] + src[i01 + 3] + src[i11 + 3] + 2) >> 2;
    }
  }

  return { data: dst, width: dstW, height: dstH };
}

function rgb888To565(r: number, g: number, b: number): number {
  return ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3);
}

function unpack565(c: number): [number, number, number] {
  const r5 = (c >> 11) & 0x1f;
  const g6 = (c >> 5) & 0x3f;
  const b5 = c & 0x1f;
  return [
    (r5 << 3) | (r5 >> 2),
    (g6 << 2) | (g6 >> 4),
    (b5 << 3) | (b5 >> 2),
  ];
}

function encodeDxtColorBlock(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  bx: number,
  by: number,
  out: Uint8Array,
  outOffset: number
): void {
  let minR = 255;
  let minG = 255;
  let minB = 255;
  let maxR = 0;
  let maxG = 0;
  let maxB = 0;

  const blockR = new Uint8Array(16);
  const blockG = new Uint8Array(16);
  const blockB = new Uint8Array(16);

  for (let py = 0; py < 4; py++) {
    const y = Math.min(height - 1, by * 4 + py);
    for (let px = 0; px < 4; px++) {
      const x = Math.min(width - 1, bx * 4 + px);
      const si = (y * width + x) * 4;
      const pi = py * 4 + px;
      const r = rgba[si];
      const g = rgba[si + 1];
      const b = rgba[si + 2];
      blockR[pi] = r;
      blockG[pi] = g;
      blockB[pi] = b;
      if (r < minR) minR = r;
      if (g < minG) minG = g;
      if (b < minB) minB = b;
      if (r > maxR) maxR = r;
      if (g > maxG) maxG = g;
      if (b > maxB) maxB = b;
    }
  }

  // Ligero inset para reducir ruido de cuantización
  const insetR = (maxR - minR) >> 4;
  const insetG = (maxG - minG) >> 4;
  const insetB = (maxB - minB) >> 4;
  minR = clampByte(minR + insetR);
  minG = clampByte(minG + insetG);
  minB = clampByte(minB + insetB);
  maxR = clampByte(maxR - insetR);
  maxG = clampByte(maxG - insetG);
  maxB = clampByte(maxB - insetB);

  let c0 = rgb888To565(maxR, maxG, maxB);
  let c1 = rgb888To565(minR, minG, minB);

  // En DXT5 siempre usamos el modo de 4 colores; en DXT1 forzamos c0 > c1 para 4 colores opacos
  if (c0 < c1) {
    const tmp = c0;
    c0 = c1;
    c1 = tmp;
  } else if (c0 === c1 && c0 > 0) {
    c1 = c0 - 1;
  }

  const [r0, g0, b0] = unpack565(c0);
  const [r1, g1, b1] = unpack565(c1);

  const palR = [r0, r1, ((2 * r0 + r1) / 3) | 0, ((r0 + 2 * r1) / 3) | 0];
  const palG = [g0, g1, ((2 * g0 + g1) / 3) | 0, ((g0 + 2 * g1) / 3) | 0];
  const palB = [b0, b1, ((2 * b0 + b1) / 3) | 0, ((b0 + 2 * b1) / 3) | 0];

  out[outOffset] = c0 & 0xff;
  out[outOffset + 1] = (c0 >> 8) & 0xff;
  out[outOffset + 2] = c1 & 0xff;
  out[outOffset + 3] = (c1 >> 8) & 0xff;

  let indices = 0;
  for (let pi = 0; pi < 16; pi++) {
    const r = blockR[pi];
    const g = blockG[pi];
    const b = blockB[pi];

    let bestIdx = 0;
    let bestDist = 0x7fffffff;
    for (let k = 0; k < 4; k++) {
      const dr = r - palR[k];
      const dg = g - palG[k];
      const db = b - palB[k];
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = k;
      }
    }
    indices |= (bestIdx & 0x3) << (pi * 2);
  }

  out[outOffset + 4] = indices & 0xff;
  out[outOffset + 5] = (indices >>> 8) & 0xff;
  out[outOffset + 6] = (indices >>> 16) & 0xff;
  out[outOffset + 7] = (indices >>> 24) & 0xff;
}

function encodeDxt5AlphaBlock(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  bx: number,
  by: number,
  out: Uint8Array,
  outOffset: number
): void {
  let minA = 255;
  let maxA = 0;
  const alphas = new Uint8Array(16);

  for (let py = 0; py < 4; py++) {
    const y = Math.min(height - 1, by * 4 + py);
    for (let px = 0; px < 4; px++) {
      const x = Math.min(width - 1, bx * 4 + px);
      const a = rgba[(y * width + x) * 4 + 3];
      alphas[py * 4 + px] = a;
      if (a < minA) minA = a;
      if (a > maxA) maxA = a;
    }
  }

  let a0 = maxA;
  let a1 = minA;
  if (a0 === a1) {
    if (a0 > 0) a1 = a0 - 1;
    else a0 = 1;
  }

  const pal = [
    a0,
    a1,
    ((6 * a0 + 1 * a1) / 7) | 0,
    ((5 * a0 + 2 * a1) / 7) | 0,
    ((4 * a0 + 3 * a1) / 7) | 0,
    ((3 * a0 + 4 * a1) / 7) | 0,
    ((2 * a0 + 5 * a1) / 7) | 0,
    ((1 * a0 + 6 * a1) / 7) | 0,
  ];

  out[outOffset] = a0;
  out[outOffset + 1] = a1;

  // 16 índices de 3 bits cada uno = 48 bits = 6 bytes (en orden little-endian)
  let bitsLow = 0; // primeros 8 píxeles (24 bits)
  let bitsHigh = 0; // últimos 8 píxeles (24 bits)
  for (let pi = 0; pi < 16; pi++) {
    const a = alphas[pi];
    let bestIdx = 0;
    let bestDist = 9999;
    for (let k = 0; k < 8; k++) {
      const d = Math.abs(a - pal[k]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = k;
      }
    }
    if (pi < 8) {
      bitsLow |= bestIdx << (pi * 3);
    } else {
      bitsHigh |= bestIdx << ((pi - 8) * 3);
    }
  }

  out[outOffset + 2] = bitsLow & 0xff;
  out[outOffset + 3] = (bitsLow >> 8) & 0xff;
  out[outOffset + 4] = (bitsLow >> 16) & 0xff;
  out[outOffset + 5] = bitsHigh & 0xff;
  out[outOffset + 6] = (bitsHigh >> 8) & 0xff;
  out[outOffset + 7] = (bitsHigh >> 16) & 0xff;
}

function encodeMipLevel(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  format: IwiPixelFormat
): Uint8Array {
  if (format === 'RGBA32') {
    return new Uint8Array(rgba.buffer.slice(rgba.byteOffset, rgba.byteOffset + width * height * 4));
  }

  const blocksX = Math.max(1, (width + 3) >> 2);
  const blocksY = Math.max(1, (height + 3) >> 2);
  const bytesPerBlock = format === 'DXT5' ? 16 : 8;
  const out = new Uint8Array(blocksX * blocksY * bytesPerBlock);

  let offset = 0;
  for (let by = 0; by < blocksY; by++) {
    for (let bx = 0; bx < blocksX; bx++) {
      if (format === 'DXT5') {
        encodeDxt5AlphaBlock(rgba, width, height, bx, by, out, offset);
        encodeDxtColorBlock(rgba, width, height, bx, by, out, offset + 8);
      } else {
        encodeDxtColorBlock(rgba, width, height, bx, by, out, offset);
      }
      offset += bytesPerBlock;
    }
  }

  return out;
}

export function normalizeIwiFileName(raw: string): string {
  const clean = raw.trim().replace(/[\\/]/g, '') || 'camo_custom_col.iwi';
  return clean.toLowerCase().endsWith('.iwi') ? clean : `${clean}.iwi`;
}

/**
 * Empaqueta la textura RGBA en un archivo .IWI v27 (0x1B) 100% compatible con
 * Black Ops 2 / Plutonium T6 / T6Requiem siguiendo la especificación exacta de OpenAssetTools IwiWriter27.
 */
export function buildT6IwiBinary(
  rgbaTopLevel: Uint8ClampedArray,
  width: number,
  height: number,
  format: IwiPixelFormat,
  rawFileName: string
): IwiBuildResult {
  const formatCode = format === 'DXT5' ? 0x0d : format === 'DXT1' ? 0x0b : 0x01;

  // Construir cadena de mipmaps desde nivel 0 (full) hasta 1x1
  const mipPixels: Array<{ data: Uint8ClampedArray; w: number; h: number }> = [
    { data: rgbaTopLevel, w: width, h: height },
  ];
  let curW = width;
  let curH = height;
  let curData = rgbaTopLevel;
  while (curW > 1 || curH > 1) {
    const next = downsampleBox(curData, curW, curH);
    mipPixels.push({ data: next.data, w: next.width, h: next.height });
    curW = next.width;
    curH = next.height;
    curData = next.data;
  }

  const encodedMips = mipPixels.map((m) => encodeMipLevel(m.data, m.w, m.h, format));

  // Header IWI 0x1B = 4 bytes IwiVersionHeader + 60 bytes iwi27::IwiHeader = 64 bytes (0x40)
  const HEADER_SIZE = 64;
  const fileSizeForPicmip = new Uint32Array(8);
  let cumulativeSize = HEADER_SIZE;

  // Orden en disco: del mip más pequeño (1x1) al más grande (nivel 0), igual que OpenAssetTools
  for (let mip = encodedMips.length - 1; mip >= 0; mip--) {
    cumulativeSize += encodedMips[mip].length;
    if (mip < 8) {
      fileSizeForPicmip[mip] = cumulativeSize;
    }
  }

  const totalBytes = cumulativeSize;
  const out = new Uint8Array(totalBytes);
  const view = new DataView(out.buffer);

  // 0x00..0x03: 'IWi' + version 27 (0x1B)
  out[0] = 0x49; // 'I'
  out[1] = 0x57; // 'W'
  out[2] = 0x69; // 'i'
  out[3] = 0x1b; // 27 (T6 / BO2)

  // 0x04..0x05: format & flags (0 = con mipmaps)
  out[4] = formatCode;
  out[5] = 0x00;

  // 0x06..0x0B: dimensions[3] (width, height, depth=1) LE
  view.setUint16(6, width, true);
  view.setUint16(8, height, true);
  view.setUint16(10, 1, true);

  // 0x0C..0x0F: gamma (0.0f)
  view.setFloat32(12, 0.0, true);

  // 0x10..0x1F: maxGlossForMip[16] = ceros (ya inicializados)

  // 0x20..0x3F: fileSizeForPicmip[8] LE
  for (let i = 0; i < 8; i++) {
    view.setUint32(0x20 + i * 4, fileSizeForPicmip[i], true);
  }

  // 0x40+: datos de mipmaps desde el más pequeño al más grande
  let writeOffset = HEADER_SIZE;
  for (let mip = encodedMips.length - 1; mip >= 0; mip--) {
    const mipBytes = encodedMips[mip];
    out.set(mipBytes, writeOffset);
    writeOffset += mipBytes.length;
  }

  return {
    bytes: out,
    fileName: normalizeIwiFileName(rawFileName),
    width,
    height,
    format,
    formatCode,
    mipMapCount: encodedMips.length,
    headerSize: HEADER_SIZE,
    totalBytes,
  };
}

export function inspectIwiHeader(bytes: Uint8Array): IwiHeaderInfo {
  if (bytes.length < 64) {
    return {
      valid: false,
      magic: '',
      version: 0,
      formatCode: 0,
      width: 0,
      height: 0,
      depth: 0,
      flags: 0,
      totalExpectedBytes: 0,
    };
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2]);
  const version = bytes[3];
  const formatCode = bytes[4];
  const flags = bytes[5];
  const width = view.getUint16(6, true);
  const height = view.getUint16(8, true);
  const depth = view.getUint16(10, true);
  const totalExpectedBytes = view.getUint32(0x20, true);

  return {
    valid: magic === 'IWi' && version === 0x1b && totalExpectedBytes === bytes.length,
    magic,
    version,
    formatCode,
    width,
    height,
    depth,
    flags,
    totalExpectedBytes,
  };
}
