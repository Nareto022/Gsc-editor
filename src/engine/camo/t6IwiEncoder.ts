import type {
  AnimationStyle,
  CamoCategory,
  CamoPackFileSpec,
  IwiPixelFormat,
  T6CamoSlot,
} from './t6CamoCatalog';

export type CamoResolution = 256 | 512 | 1024;
export type TileRepeat = 1 | 2 | 3 | 4;
export type ArtworkRotation = 0 | 90 | 180 | 270;

export interface CamoAdjustments {
  mode: CamoCategory;
  animationStyle: AnimationStyle;
  resolution: CamoResolution;
  format: IwiPixelFormat;
  tileRepeat: TileRepeat;
  rotationDeg: ArtworkRotation;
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
  role: string;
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
  size: CamoResolution | number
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
      const a = 255;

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
        const trace = diag < 0.09 && (cellX + cellY) % 2 === 0 ? 1 : 0;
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
        const weave = d < 0.36 ? 0.42 + hx * 0.25 : 0.16;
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

export function resizeRgba(
  src: Uint8ClampedArray,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): Uint8ClampedArray {
  if (srcW === dstW && srcH === dstH) {
    return new Uint8ClampedArray(src);
  }
  const out = new Uint8ClampedArray(dstW * dstH * 4);
  for (let y = 0; y < dstH; y++) {
    const fy = ((y + 0.5) * srcH) / dstH - 0.5;
    const y0 = Math.max(0, Math.min(srcH - 1, Math.floor(fy)));
    const y1 = Math.min(srcH - 1, y0 + 1);
    const wy = Math.max(0, Math.min(1, fy - y0));

    for (let x = 0; x < dstW; x++) {
      const fx = ((x + 0.5) * srcW) / dstW - 0.5;
      const x0 = Math.max(0, Math.min(srcW - 1, Math.floor(fx)));
      const x1 = Math.min(srcW - 1, x0 + 1);
      const wx = Math.max(0, Math.min(1, fx - x0));

      const i00 = (y0 * srcW + x0) * 4;
      const i10 = (y0 * srcW + x1) * 4;
      const i01 = (y1 * srcW + x0) * 4;
      const i11 = (y1 * srcW + x1) * 4;
      const di = (y * dstW + x) * 4;

      const w00 = (1 - wx) * (1 - wy);
      const w10 = wx * (1 - wy);
      const w01 = (1 - wx) * wy;
      const w11 = wx * wy;

      for (let c = 0; c < 4; c++) {
        out[di + c] = clampByte(
          src[i00 + c] * w00 +
            src[i10 + c] * w10 +
            src[i01 + c] * w01 +
            src[i11 + c] * w11
        );
      }
    }
  }
  return out;
}

/**
 * Transforma una textura aplicando densidad (1x..4x) y rotación (0°, 90°, 180°, 270°)
 * igual que el flujo de Plutonium Camos.
 */
export function transformDensityAndRotation(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  density: TileRepeat,
  angle: ArtworkRotation
): Uint8ClampedArray {
  if (density === 1 && angle === 0) {
    return src;
  }
  const out = new Uint8ClampedArray(src.length);
  const wrap = (v: number, m: number) => ((v % m) + m) % m;

  for (let y = 0; y < height; y++) {
    const cy = y / height - 0.5;
    for (let x = 0; x < width; x++) {
      const cx = x / width - 0.5;
      const rx = angle === 90 ? -cy : angle === 180 ? -cx : angle === 270 ? cy : cx;
      const ry = angle === 90 ? cx : angle === 180 ? -cy : angle === 270 ? -cx : cy;
      const sx = wrap(Math.floor((rx * density + 0.5) * width), width);
      const sy = wrap(Math.floor((ry * density + 0.5) * height), height);
      const si = (sy * width + sx) * 4;
      const di = (y * width + x) * 4;
      out[di] = src[si];
      out[di + 1] = src[si + 1];
      out[di + 2] = src[si + 2];
      out[di + 3] = src[si + 3];
    }
  }
  return out;
}

/**
 * Aplica repetición en mosaico (1x..4x), rotación (0/90/180/270°), brillo, contraste,
 * saturación, tinte y alfa glow sobre el búfer RGBA origen.
 */
export function processCamoPixels(
  srcRgba: Uint8ClampedArray,
  srcWidth: number,
  srcHeight: number,
  adj: CamoAdjustments,
  dstWidth = adj.resolution,
  dstHeight = adj.resolution
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(dstWidth * dstHeight * 4);

  const contrastFactor = (259 * (adj.contrast + 255)) / (255 * (259 - adj.contrast));
  const brightnessOffset = adj.brightness * 2.55;
  const satFactor = 1 + adj.saturation / 100;
  const tintWeight = Math.max(0, Math.min(1, adj.tintStrength / 100));
  const [tintR, tintG, tintB] = parseHexRgb(adj.tintHex);
  const glowFactor = 1 + (adj.glowBoost / 100) * 1.4;
  const repeat = Math.max(1, adj.tileRepeat);
  const angle = adj.rotationDeg;
  const wrap = (v: number, m: number) => ((v % m) + m) % m;

  for (let y = 0; y < dstHeight; y++) {
    const cy = y / dstHeight - 0.5;
    for (let x = 0; x < dstWidth; x++) {
      const cx = x / dstWidth - 0.5;
      const rx = angle === 90 ? -cy : angle === 180 ? -cx : angle === 270 ? cy : cx;
      const ry = angle === 90 ? cx : angle === 180 ? -cy : angle === 270 ? -cx : cy;

      const sx = wrap(Math.floor((rx * repeat + 0.5) * srcWidth), srcWidth);
      const sy = wrap(Math.floor((ry * repeat + 0.5) * srcHeight), srcHeight);
      const srcIdx = (sy * srcWidth + sx) * 4;
      const dstIdx = (y * dstWidth + x) * 4;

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

  let bitsLow = 0;
  let bitsHigh = 0;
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
  rawFileName: string,
  role = 'color'
): IwiBuildResult {
  const formatCode = format === 'DXT5' ? 0x0d : format === 'DXT1' ? 0x0b : 0x01;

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

  const HEADER_SIZE = 64;
  const fileSizeForPicmip = new Uint32Array(8);
  let cumulativeSize = HEADER_SIZE;

  for (let mip = encodedMips.length - 1; mip >= 0; mip--) {
    cumulativeSize += encodedMips[mip].length;
    if (mip < 8) {
      fileSizeForPicmip[mip] = cumulativeSize;
    }
  }

  const totalBytes = cumulativeSize;
  const out = new Uint8Array(totalBytes);
  const view = new DataView(out.buffer);

  out[0] = 0x49; // 'I'
  out[1] = 0x57; // 'W'
  out[2] = 0x69; // 'i'
  out[3] = 0x1b; // 27 (T6 / BO2)

  out[4] = formatCode;
  out[5] = 0x00;

  view.setUint16(6, width, true);
  view.setUint16(8, height, true);
  view.setUint16(10, 1, true);

  view.setFloat32(12, 0.0, true);

  for (let i = 0; i < 8; i++) {
    view.setUint32(0x20 + i * 4, fileSizeForPicmip[i], true);
  }

  let writeOffset = HEADER_SIZE;
  for (let mip = encodedMips.length - 1; mip >= 0; mip--) {
    const mipBytes = encodedMips[mip];
    out.set(mipBytes, writeOffset);
    writeOffset += mipBytes.length;
  }

  return {
    bytes: out,
    fileName: normalizeIwiFileName(rawFileName),
    role,
    width,
    height,
    format,
    formatCode,
    mipMapCount: encodedMips.length,
    headerSize: HEADER_SIZE,
    totalBytes,
  };
}

function createSolidRgba(width: number, height: number, value: number, alpha = 255): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < out.length; i += 4) {
    out[i] = value;
    out[i + 1] = value;
    out[i + 2] = value;
    out[i + 3] = alpha;
  }
  return out;
}

function scaleRgbaGlow(rgba: Uint8ClampedArray, glowPercent: number): Uint8ClampedArray {
  const factor = Math.max(0, Math.min(1, glowPercent / 100));
  const out = new Uint8ClampedArray(rgba.length);
  for (let i = 0; i < rgba.length; i += 4) {
    out[i] = clampByte(rgba[i] * factor);
    out[i + 1] = clampByte(rgba[i + 1] * factor);
    out[i + 2] = clampByte(rgba[i + 2] * factor);
    out[i + 3] = clampByte(rgba[i + 3] * factor);
  }
  return out;
}

function buildLayerRgbaForSpec(
  spec: CamoPackFileSpec,
  slot: T6CamoSlot,
  processedSquare: Uint8ClampedArray,
  squareSize: number,
  adj: CamoAdjustments
): Uint8ClampedArray {
  const isMovingArtwork = slot.supportsAnimationStyle && adj.animationStyle === 'moving-artwork';
  const scaled = resizeRgba(processedSquare, squareSize, squareSize, spec.width, spec.height);

  if (spec.role === 'icon') {
    return scaled;
  }

  if (isMovingArtwork && !(slot.id === 'afterlife' && spec.isAlt)) {
    if (/_heat\.iwi$/i.test(spec.name)) {
      // Heat lleva el diseño en movimiento sobre el shader
      const glowScale = 0.45 + (adj.glowBoost / 100) * 0.95;
      const out = new Uint8ClampedArray(scaled.length);
      for (let i = 0; i < scaled.length; i += 4) {
        out[i] = clampByte(scaled[i] * glowScale);
        out[i + 1] = clampByte(scaled[i + 1] * glowScale);
        out[i + 2] = clampByte(scaled[i + 2] * glowScale);
        out[i + 3] = 255;
      }
      return out;
    }
    if (/(?:reveal|ember|glow)\.iwi$/i.test(spec.name)) {
      const isGlowOrEmber = /(?:glow|ember)\.iwi$/i.test(spec.name);
      const val = isGlowOrEmber ? clampByte((160 * adj.glowBoost) / 100) : 255;
      return createSolidRgba(spec.width, spec.height, val, 255);
    }
    // Capa color queda oscura base para que destaque la capa móvil heat
    return createSolidRgba(spec.width, spec.height, 8, 255);
  }

  if (spec.role === 'effect' && /(?:glow|ember|_e\.iwi)/i.test(spec.name)) {
    return scaleRgbaGlow(scaled, adj.glowBoost);
  }

  return scaled;
}

/**
 * Compila todos los archivos `.iwi` reales requeridos por el slot BO2 seleccionado
 * (color principal, capas animadas glow/heat/reveal/e e íconos de menú), exactamente como
 * un pack de Plutonium Camos listo para `images/`.
 */
export function buildCamoPackFiles(
  slot: T6CamoSlot,
  processedSquare: Uint8ClampedArray,
  squareSize: number,
  adj: CamoAdjustments,
  primaryOverrideName?: string
): IwiBuildResult[] {
  const customClean = primaryOverrideName?.trim()
    ? normalizeIwiFileName(primaryOverrideName)
    : '';
  const hasCustomOverride =
    customClean.length > 0 && customClean.toLowerCase() !== slot.defaultFileName.toLowerCase();

  return slot.packFiles.map((spec, idx) => {
    const fileName = idx === 0 && hasCustomOverride ? customClean : spec.name;
    const layerRgba = buildLayerRgbaForSpec(spec, slot, processedSquare, squareSize, adj);
    const layerFormat: IwiPixelFormat =
      spec.role === 'effect' || adj.blackToAlphaGlow
        ? 'DXT5'
        : spec.role === 'icon'
          ? 'DXT1'
          : adj.format;

    return buildT6IwiBinary(
      layerRgba,
      spec.width,
      spec.height,
      layerFormat,
      fileName,
      spec.role
    );
  });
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
