export type T6BinaryKind = 'GSC_OBJ_V6' | 'GSC_OBJ_V5' | 'GSC_SCRIPTFILE' | 'BINARY_UNKNOWN' | 'RAW_TEXT';

export interface T6GscObjInfo {
  kind: T6BinaryKind;
  isCompiledBinary: boolean;
  magicHex: string;
  version: number | null;
  sourceCrc: number | null;
  sourceCrcHex: string | null;
  scriptName: string | null;
  csegOffset: number | null;
  csegSize: number | null;
  exportsCount: number | null;
  importsCount: number | null;
  fixupCount: number | null;
  includeCount: number | null;
  animtreeCount: number | null;
  flags: number | null;
  compressedLen: number | null;
  uncompressedLen: number | null;
  bytecodeLen: number | null;
  previewStrings: string[];
  summaryText: string;
}

function readUint16LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function readUint32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

function readAsciiCString(bytes: Uint8Array, offset: number, maxLen = 192): string | null {
  if (offset <= 0 || offset >= bytes.length) return null;
  let end = offset;
  const limit = Math.min(bytes.length, offset + maxLen);
  while (end < limit && bytes[end] !== 0) {
    const b = bytes[end];
    if (b < 0x20 || b > 0x7e) return null;
    end++;
  }
  if (end === offset) return null;
  let out = '';
  for (let i = offset; i < end; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function extractReadableStrings(bytes: Uint8Array, startOffset: number, endOffset: number, limit = 8): string[] {
  const safeStart = Math.max(0, startOffset);
  const safeEnd = Math.min(bytes.length, endOffset);
  const found: string[] = [];
  const seen = new Set<string>();
  let current = '';

  for (let i = safeStart; i < safeEnd; i++) {
    const b = bytes[i];
    if (b >= 0x20 && b <= 0x7e) {
      current += String.fromCharCode(b);
    } else {
      if (b === 0 && current.length >= 3 && /[a-zA-Z_]/.test(current) && !seen.has(current)) {
        seen.add(current);
        found.push(current);
        if (found.length >= limit) break;
      }
      current = '';
    }
  }
  return found;
}

function toHexBytes(bytes: Uint8Array, count: number): string {
  const slice = bytes.slice(0, Math.min(bytes.length, count));
  return Array.from(slice, (b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
}

export function inspectT6BinaryGsc(bytes: Uint8Array, fileName = 'script.gsc'): T6GscObjInfo {
  const magicHex = toHexBytes(bytes, 8);

  const isT6ObjMagic =
    bytes.length >= 8 &&
    bytes[0] === 0x80 &&
    bytes[1] === 0x47 &&
    bytes[2] === 0x53 &&
    bytes[3] === 0x43 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x00;

  if (isT6ObjMagic && bytes.length >= 64) {
    const version = bytes[7];
    const kind: T6BinaryKind = version === 5 ? 'GSC_OBJ_V5' : 'GSC_OBJ_V6';
    const sourceCrc = readUint32LE(bytes, 0x08);
    const sourceCrcHex = `0x${sourceCrc.toString(16).toUpperCase().padStart(8, '0')}`;
    const csegOffset = readUint32LE(bytes, 0x14);
    const csegSize = readUint32LE(bytes, 0x2c);
    const nameOffset = readUint16LE(bytes, 0x30);
    const exportsCount = readUint16LE(bytes, 0x34);
    const importsCount = readUint16LE(bytes, 0x36);
    const fixupCount = readUint16LE(bytes, 0x38);
    const includeCount = bytes[0x3c];
    const animtreeCount = bytes[0x3d];
    const flags = bytes[0x3e];
    const scriptName = readAsciiCString(bytes, nameOffset);
    const previewStrings = extractReadableStrings(
      bytes,
      64,
      csegOffset > 64 && csegOffset < bytes.length ? csegOffset : Math.min(bytes.length, 1024),
      8
    );

    const summaryParts = [
      `Bytecode T6 GSC_OBJ v${version} (${fileName})`,
      scriptName ? `ruta=${scriptName}` : null,
      `CRC=${sourceCrcHex}`,
      `cseg=${csegSize} B`,
      `exports=${exportsCount}`,
      `imports=${importsCount}`,
      `includes=${includeCount}`,
      animtreeCount > 0 ? `animtrees=${animtreeCount}` : null,
    ].filter(Boolean);

    return {
      kind,
      isCompiledBinary: true,
      magicHex,
      version,
      sourceCrc,
      sourceCrcHex,
      scriptName,
      csegOffset,
      csegSize,
      exportsCount,
      importsCount,
      fixupCount,
      includeCount,
      animtreeCount,
      flags,
      compressedLen: null,
      uncompressedLen: null,
      bytecodeLen: null,
      previewStrings,
      summaryText: `${summaryParts.join(' · ')}. Descompila con: gsc-tool -m decomp -g t6 -s pc ${fileName}`,
    };
  }

  const isGscScriptFile =
    bytes.length >= 16 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x53 &&
    bytes[2] === 0x43 &&
    bytes[3] === 0x00;

  if (isGscScriptFile) {
    const compressedLen = readUint32LE(bytes, 0x04);
    const uncompressedLen = readUint32LE(bytes, 0x08);
    const bytecodeLen = readUint32LE(bytes, 0x0c);
    return {
      kind: 'GSC_SCRIPTFILE',
      isCompiledBinary: true,
      magicHex,
      version: null,
      sourceCrc: null,
      sourceCrcHex: null,
      scriptName: null,
      csegOffset: null,
      csegSize: null,
      exportsCount: null,
      importsCount: null,
      fixupCount: null,
      includeCount: null,
      animtreeCount: null,
      flags: null,
      compressedLen,
      uncompressedLen,
      bytecodeLen,
      previewStrings: [],
      summaryText: `Contenedor GSC\\0 ScriptFile (${fileName}) · comp=${compressedLen} B · raw=${uncompressedLen} B · bytecode=${bytecodeLen} B. Descompila con: gsc-tool -m decomp -g t6 -s pc ${fileName}`,
    };
  }

  const hasNullBytes = bytes.slice(0, 512).some((b) => b === 0);
  if (hasNullBytes) {
    return {
      kind: 'BINARY_UNKNOWN',
      isCompiledBinary: true,
      magicHex,
      version: null,
      sourceCrc: null,
      sourceCrcHex: null,
      scriptName: null,
      csegOffset: null,
      csegSize: null,
      exportsCount: null,
      importsCount: null,
      fixupCount: null,
      includeCount: null,
      animtreeCount: null,
      flags: null,
      compressedLen: null,
      uncompressedLen: null,
      bytecodeLen: null,
      previewStrings: [],
      summaryText: `'${fileName}' es bytecode binario compilado (magic ${magicHex}). Descompílalo primero con: gsc-tool -m decomp -g t6 -s pc ${fileName}`,
    };
  }

  return {
    kind: 'RAW_TEXT',
    isCompiledBinary: false,
    magicHex,
    version: null,
    sourceCrc: null,
    sourceCrcHex: null,
    scriptName: null,
    csegOffset: null,
    csegSize: null,
    exportsCount: null,
    importsCount: null,
    fixupCount: null,
    includeCount: null,
    animtreeCount: null,
    flags: null,
    compressedLen: null,
    uncompressedLen: null,
    bytecodeLen: null,
    previewStrings: [],
    summaryText: `'${fileName}' es código fuente GSC legible (${bytes.length} B).`,
  };
}
