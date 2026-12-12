import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CAMO_INSTRUCTIONS_GUIDE,
  PROCEDURAL_CAMO_RECIPES,
  T6_CAMO_SLOTS,
  type AnimationStyle,
  type CamoGameScope,
  type IwiPixelFormat,
} from '../engine/camo/t6CamoCatalog';
import {
  buildCamoPackFiles,
  generateProceduralRgba,
  inspectIwiHeader,
  normalizeIwiFileName,
  processCamoPixels,
  type ArtworkRotation,
  type CamoAdjustments,
  type CamoResolution,
  type TileRepeat,
} from '../engine/camo/t6IwiEncoder';
import { createZipBlob } from '../utils/zipBuilder';

interface CustomCamoPanelProps {
  onNotify: (msg: string) => void;
}

type PreviewMode = 'WEAPON_SHOWCASE' | 'ANIMATED_UV' | 'TEXTURE_2D';
type RightPanelTab = 'STUDIO' | 'GUIDE';

interface LoadedImageSource {
  name: string;
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
  previewUrl: string;
}

const DEFAULT_SLOT = T6_CAMO_SLOTS[0]; // Cyborg MP

function createDefaultAdjustments(): CamoAdjustments {
  return {
    mode: DEFAULT_SLOT.category,
    animationStyle: 'layered',
    resolution: 512,
    format: DEFAULT_SLOT.recommendedFormat,
    tileRepeat: 1,
    rotationDeg: 0,
    brightness: 4,
    contrast: 22,
    saturation: 18,
    tintHex: '#F97316',
    tintStrength: 0,
    blackToAlphaGlow: DEFAULT_SLOT.category === 'ANIMATED',
    glowBoost: 50,
  };
}

export function CustomCamoPanel({ onNotify }: CustomCamoPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [rightTab, setRightTab] = useState<RightPanelTab>('STUDIO');
  const [previewMode, setPreviewMode] = useState<PreviewMode>('WEAPON_SHOWCASE');
  const [previewPaused, setPreviewPaused] = useState(false);
  const [previewZoom, setPreviewZoom] = useState(1);
  const [previewPan, setPreviewPan] = useState({ x: 0, y: 0 });
  const dragStateRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const [gameScope, setGameScope] = useState<CamoGameScope>('MP');
  const [selectedSlotId, setSelectedSlotId] = useState<string>(DEFAULT_SLOT.id);
  const [outputFileName, setOutputFileName] = useState<string>(DEFAULT_SLOT.defaultFileName);
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(PROCEDURAL_CAMO_RECIPES[0].id);
  const [uploadedImage, setUploadedImage] = useState<LoadedImageSource | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const [adjustments, setAdjustments] = useState<CamoAdjustments>(createDefaultAdjustments);

  const scopedSlots = useMemo(
    () => T6_CAMO_SLOTS.filter((s) => s.gameScope === gameScope),
    [gameScope]
  );

  const selectedSlot = useMemo(
    () => scopedSlots.find((s) => s.id === selectedSlotId) ?? scopedSlots[0],
    [scopedSlots, selectedSlotId]
  );

  const groupedSlots = useMemo(() => {
    return [
      { label: 'Animados (Shader completo)', items: scopedSlots.filter((s) => s.slotKind === 'animated') },
      { label: 'Efectos nativos', items: scopedSlots.filter((s) => s.slotKind === 'native') },
      { label: 'Estéticos (No animados)', items: scopedSlots.filter((s) => s.slotKind === 'static') },
    ].filter((g) => g.items.length > 0);
  }, [scopedSlots]);

  // Textura RGBA procesada con rotación, densidad (1×-4×), color y glow
  const processedRgba = useMemo(() => {
    const size = adjustments.resolution;
    let baseData: Uint8ClampedArray;
    let baseW: number;
    let baseH: number;

    if (uploadedImage) {
      baseData = uploadedImage.rgba;
      baseW = uploadedImage.width;
      baseH = uploadedImage.height;
    } else {
      baseData = generateProceduralRgba(selectedRecipeId, size);
      baseW = size;
      baseH = size;
    }

    return processCamoPixels(baseData, baseW, baseH, adjustments, size, size);
  }, [uploadedImage, selectedRecipeId, adjustments]);

  // Compila el pack completo multi-archivo .iwi v27 (0x1B) según el slot elegido
  const compiledPack = useMemo(
    () =>
      buildCamoPackFiles(
        selectedSlot,
        processedRgba,
        adjustments.resolution,
        adjustments,
        outputFileName
      ),
    [selectedSlot, processedRgba, adjustments, outputFileName]
  );

  const primaryIwi = compiledPack[0];
  const primaryHeaderCheck = useMemo(() => inspectIwiHeader(primaryIwi.bytes), [primaryIwi.bytes]);
  const totalPackKB = useMemo(
    () => (compiledPack.reduce((acc, item) => acc + item.totalBytes, 0) / 1024).toFixed(1),
    [compiledPack]
  );

  // Vista previa en vivo estilo BO2 (AN-94 multi-pieza + capa animada layered vs moving-artwork + zoom/pan)
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const texSize = adjustments.resolution;
    const offscreen = document.createElement('canvas');
    offscreen.width = texSize;
    offscreen.height = texSize;
    const offCtx = offscreen.getContext('2d');
    if (!offCtx) return;

    const imgData = offCtx.createImageData(texSize, texSize);
    imgData.data.set(processedRgba);
    offCtx.putImageData(imgData, 0, 0);

    let rafId = 0;
    const startTime = performance.now();
    const isAnimatedSlot = selectedSlot.category === 'ANIMATED';
    const isMovingArtwork = selectedSlot.supportsAnimationStyle && adjustments.animationStyle === 'moving-artwork';

    const drawWeaponBodyClip = (w: number, h: number) => {
      ctx.beginPath();
      // Receptor superior AN-94 + guardamanos + culata + empuñadura inferior
      ctx.moveTo(w * 0.08, h * 0.43);
      ctx.lineTo(w * 0.27, h * 0.36);
      ctx.lineTo(w * 0.67, h * 0.36);
      ctx.lineTo(w * 0.72, h * 0.41);
      ctx.lineTo(w * 0.74, h * 0.51);
      ctx.lineTo(w * 0.57, h * 0.53);
      ctx.lineTo(w * 0.43, h * 0.55);
      ctx.lineTo(w * 0.31, h * 0.55);
      ctx.lineTo(w * 0.25, h * 0.59);
      ctx.lineTo(w * 0.08, h * 0.62);
      ctx.closePath();
    };

    const drawWeaponTrim = (w: number, h: number) => {
      // Mira óptica EOTech/Iron, riel superior, cañón, cargador curvo y grip oscuro (trim metálico original)
      ctx.fillStyle = '#151B24';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.4;

      // Riel Picatinny superior
      ctx.fillRect(w * 0.30, h * 0.325, w * 0.29, h * 0.035);
      // Mira holográfica
      ctx.beginPath();
      ctx.roundRect(w * 0.36, h * 0.235, w * 0.14, h * 0.09, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.fillRect(w * 0.39, h * 0.252, w * 0.08, h * 0.055);

      // Cañón + silenciador/freno de boca
      ctx.fillStyle = '#1A212D';
      ctx.fillRect(w * 0.72, h * 0.415, w * 0.21, h * 0.052);
      ctx.fillStyle = '#11161F';
      ctx.fillRect(w * 0.90, h * 0.408, w * 0.05, h * 0.066);

      // Cargador curvo metálico
      ctx.fillStyle = '#141922';
      ctx.beginPath();
      ctx.moveTo(w * 0.50, h * 0.54);
      ctx.lineTo(w * 0.58, h * 0.53);
      ctx.lineTo(w * 0.63, h * 0.81);
      ctx.lineTo(w * 0.53, h * 0.83);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Grip ergonómico
      ctx.beginPath();
      ctx.moveTo(w * 0.29, h * 0.55);
      ctx.lineTo(w * 0.37, h * 0.55);
      ctx.lineTo(w * 0.32, h * 0.77);
      ctx.lineTo(w * 0.24, h * 0.76);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };

    const renderFrame = (now: number) => {
      const elapsed = previewPaused ? 0 : (now - startTime) * 0.001;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Fondo estudio radial oscuro
      const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, w * 0.72);
      bgGrad.addColorStop(0, '#131B29');
      bgGrad.addColorStop(1, '#070A10');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Cuadrícula técnica sutil
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 32) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(w / 2 + previewPan.x, h / 2 + previewPan.y);
      ctx.scale(previewZoom, previewZoom);
      ctx.translate(-w / 2, -h / 2);

      if (previewMode === 'TEXTURE_2D') {
        const size = Math.min(w, h) * 0.84;
        const ox = (w - size) / 2;
        const oy = (h - size) / 2;
        ctx.drawImage(offscreen, ox, oy, size, size);
        ctx.strokeStyle = '#334155';
        ctx.strokeRect(ox, oy, size, size);
      } else if (previewMode === 'ANIMATED_UV') {
        const scrollX = isAnimatedSlot ? (((elapsed * 48) % w) + w) % w : 0;
        const scrollY = isAnimatedSlot ? (((elapsed * 26) % h) + h) % h : 0;
        const glowAlpha = isAnimatedSlot ? 0.72 + Math.sin(elapsed * 3.1) * (0.28 * (adjustments.glowBoost / 100)) : 1;

        ctx.save();
        ctx.globalAlpha = Math.max(0.45, Math.min(1, glowAlpha));
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            ctx.drawImage(offscreen, scrollX + dx * w, scrollY + dy * h, w, h);
          }
        }
        ctx.restore();
      } else {
        // WEAPON_SHOWCASE: cuerpo camo + sombreado 3D + shader glow + trim metálico intacto
        ctx.save();
        drawWeaponBodyClip(w, h);
        ctx.clip();

        ctx.fillStyle = '#0B0F17';
        ctx.fillRect(0, 0, w, h);

        const tileSize = 156;
        if (isAnimatedSlot && isMovingArtwork) {
          // Moving artwork: la imagen del usuario se desliza continuamente por todo el receptor
          const sx = (((elapsed * 58) % tileSize) + tileSize) % tileSize;
          const sy = (((elapsed * 28) % tileSize) + tileSize) % tileSize;
          ctx.globalAlpha = 0.85 + Math.sin(elapsed * 2.8) * (0.15 * (adjustments.glowBoost / 100));
          for (let ty = -tileSize; ty < h + tileSize; ty += tileSize) {
            for (let tx = -tileSize; tx < w + tileSize; tx += tileSize) {
              ctx.drawImage(offscreen, tx + sx, ty + sy, tileSize, tileSize);
            }
          }
        } else {
          // Static / Layered artwork: base fija sobre el arma + pasada luminosa shader animada encima
          for (let ty = 0; ty < h + tileSize; ty += tileSize) {
            for (let tx = 0; tx < w + tileSize; tx += tileSize) {
              ctx.drawImage(offscreen, tx, ty, tileSize, tileSize);
            }
          }
          if (isAnimatedSlot && adjustments.glowBoost > 0) {
            const sweepX = ((elapsed * 180) % (w + 180)) - 90;
            const pulse = (0.18 + 0.25 * (0.5 + 0.5 * Math.sin(elapsed * 3.2))) * (adjustments.glowBoost / 100);
            const sheenGrad = ctx.createLinearGradient(sweepX - 70, 0, sweepX + 70, h * 0.65);
            const sheenColor =
              selectedSlot.id === 'afterlife'
                ? '56, 189, 248'
                : selectedSlot.id === 'weaponized-115'
                  ? '16, 185, 129'
                  : '249, 115, 22';
            sheenGrad.addColorStop(0, `rgba(${sheenColor}, 0)`);
            sheenGrad.addColorStop(0.5, `rgba(${sheenColor}, ${pulse.toFixed(3)})`);
            sheenGrad.addColorStop(1, `rgba(${sheenColor}, 0)`);
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = sheenGrad;
            ctx.fillRect(0, 0, w, h);
            ctx.globalCompositeOperation = 'source-over';
          }
        }

        // Iluminación especular sutil BO2 para volumen 2.5D
        const specGrad = ctx.createLinearGradient(0, h * 0.34, 0, h * 0.62);
        specGrad.addColorStop(0, 'rgba(255,255,255,0.14)');
        specGrad.addColorStop(0.45, 'rgba(255,255,255,0.0)');
        specGrad.addColorStop(1, 'rgba(0,0,0,0.42)');
        ctx.fillStyle = specGrad;
        ctx.fillRect(0, h * 0.34, w, h * 0.3);
        ctx.restore();

        // Contorno limpio del receptor + trim metálico original
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
        ctx.lineWidth = 1.6;
        drawWeaponBodyClip(w, h);
        ctx.stroke();

        drawWeaponTrim(w, h);
      }

      ctx.restore();

      if (!previewPaused && (previewMode === 'ANIMATED_UV' || (previewMode === 'WEAPON_SHOWCASE' && isAnimatedSlot))) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [
    processedRgba,
    adjustments.resolution,
    adjustments.animationStyle,
    adjustments.glowBoost,
    selectedSlot,
    previewMode,
    previewPaused,
    previewZoom,
    previewPan,
    rightTab,
  ]);

  const handleScopeChange = (nextScope: CamoGameScope) => {
    setGameScope(nextScope);
    const list = T6_CAMO_SLOTS.filter((s) => s.gameScope === nextScope);
    const nextSlot = list[0] ?? T6_CAMO_SLOTS[0];
    setSelectedSlotId(nextSlot.id);
    setOutputFileName(nextSlot.defaultFileName);
    setAdjustments((prev) => ({
      ...prev,
      mode: nextSlot.category,
      format: nextSlot.recommendedFormat,
      blackToAlphaGlow: nextSlot.category === 'ANIMATED',
      glowBoost: nextSlot.category === 'ANIMATED' ? Math.max(prev.glowBoost, 50) : prev.glowBoost,
    }));
  };

  const handleSelectSlot = (slotId: string) => {
    const slot = T6_CAMO_SLOTS.find((s) => s.id === slotId);
    if (!slot) return;
    setSelectedSlotId(slot.id);
    setOutputFileName(slot.defaultFileName);
    setAdjustments((prev) => ({
      ...prev,
      mode: slot.category,
      format: slot.recommendedFormat,
      blackToAlphaGlow: slot.category === 'ANIMATED',
      glowBoost: slot.category === 'ANIMATED' && prev.glowBoost === 0 ? 50 : prev.glowBoost,
    }));
  };

  const handleApplyRecipe = (recipeId: string) => {
    const recipe = PROCEDURAL_CAMO_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return;
    if (uploadedImage?.previewUrl) URL.revokeObjectURL(uploadedImage.previewUrl);
    setUploadedImage(null);
    setSelectedRecipeId(recipe.id);
    setAdjustments((prev) => ({
      ...prev,
      brightness: recipe.defaultBrightness,
      contrast: recipe.defaultContrast,
      saturation: recipe.defaultSaturation,
      tintHex: recipe.previewTint,
      tintStrength: 0,
      glowBoost: recipe.defaultGlowBoost,
    }));
    onNotify(`Patrón '${recipe.label}' aplicado en ${selectedSlot.equipName}.`);
  };

  const loadImageFile = (file: File) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const size = adjustments.resolution;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(img, 0, 0, size, size);
      const imageData = ctx.getImageData(0, 0, size, size);
      if (uploadedImage?.previewUrl) URL.revokeObjectURL(uploadedImage.previewUrl);
      setUploadedImage({
        name: file.name,
        width: size,
        height: size,
        rgba: new Uint8ClampedArray(imageData.data),
        previewUrl: objectUrl,
      });
      onNotify(`Imagen '${file.name}' cargada (${size}×${size}).`);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      onNotify('No se pudo leer la imagen seleccionada.');
    };
    img.src = objectUrl;
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) loadImageFile(file);
    e.target.value = '';
  };

  const handleDropFile = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      loadImageFile(file);
    }
  };

  const handleResetCamo = () => {
    if (uploadedImage?.previewUrl) URL.revokeObjectURL(uploadedImage.previewUrl);
    setUploadedImage(null);
    setSelectedRecipeId(PROCEDURAL_CAMO_RECIPES[0].id);
    setPreviewZoom(1);
    setPreviewPan({ x: 0, y: 0 });
    setAdjustments({
      ...createDefaultAdjustments(),
      mode: selectedSlot.category,
      format: selectedSlot.recommendedFormat,
      blackToAlphaGlow: selectedSlot.category === 'ANIMATED',
    });
    setOutputFileName(selectedSlot.defaultFileName);
    onNotify(`Camo reiniciado para ${selectedSlot.equipName}.`);
  };

  const handleResolutionChange = (nextRes: CamoResolution) => {
    setAdjustments((prev) => ({ ...prev, resolution: nextRes }));
    if (uploadedImage) {
      const tmp = document.createElement('canvas');
      tmp.width = uploadedImage.width;
      tmp.height = uploadedImage.height;
      const tCtx = tmp.getContext('2d');
      const dst = document.createElement('canvas');
      dst.width = nextRes;
      dst.height = nextRes;
      const dCtx = dst.getContext('2d');
      if (tCtx && dCtx) {
        const id = tCtx.createImageData(uploadedImage.width, uploadedImage.height);
        id.data.set(uploadedImage.rgba);
        tCtx.putImageData(id, 0, 0);
        dCtx.drawImage(tmp, 0, 0, nextRes, nextRes);
        const resized = dCtx.getImageData(0, 0, nextRes, nextRes);
        setUploadedImage({
          ...uploadedImage,
          width: nextRes,
          height: nextRes,
          rgba: new Uint8ClampedArray(resized.data),
        });
      }
    }
  };

  const triggerDownload = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPrimaryIwi = () => {
    const cleanName = normalizeIwiFileName(primaryIwi.fileName);
    const blob = new Blob([new Uint8Array(primaryIwi.bytes)], { type: 'application/octet-stream' });
    triggerDownload(blob, cleanName);
    onNotify(`Archivo principal .iwi descargado: ${cleanName}`);
  };

  const handleExportAllToImagesFolder = async () => {
    const picker = (window as unknown as {
      showDirectoryPicker?: () => Promise<{
        name: string;
        getDirectoryHandle: (
          name: string,
          opts: { create: boolean }
        ) => Promise<{
          getFileHandle: (
            name: string,
            opts: { create: boolean }
          ) => Promise<{
            createWritable: () => Promise<{
              write: (data: Uint8Array) => Promise<void>;
              close: () => Promise<void>;
            }>;
          }>;
        }>;
      }>;
    }).showDirectoryPicker;

    if (!picker) {
      handleDownloadPackZip();
      return;
    }

    try {
      const rootDir = await picker();
      const imagesDir =
        rootDir.name.toLowerCase() === 'images'
          ? (rootDir as unknown as Awaited<ReturnType<typeof rootDir.getDirectoryHandle>>)
          : await rootDir.getDirectoryHandle('images', { create: true });

      for (const item of compiledPack) {
        const handle = await imagesDir.getFileHandle(item.fileName, { create: true });
        const writable = await handle.createWritable();
        await writable.write(new Uint8Array(item.bytes));
        await writable.close();
      }
      onNotify(`${compiledPack.length} archivos .iwi guardados en ${rootDir.name}/images/`);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      handleDownloadPackZip();
    }
  };

  const handleDownloadPackZip = () => {
    const slug = selectedSlot.id.replace(/[^a-z0-9_-]/gi, '-');
    const styleText =
      selectedSlot.supportsAnimationStyle && adjustments.animationStyle === 'moving-artwork'
        ? 'Obra en movimiento'
        : selectedSlot.category === 'ANIMATED'
          ? 'Obra estatica + efectos animados'
          : 'Estatico (No animado)';

    const filesList = compiledPack
      .map((f) => ` - images/${f.fileName} (${f.width}x${f.height}, ${f.format}, ${(f.totalBytes / 1024).toFixed(1)} KB)`)
      .join('\n');

    const readme = `T6 GSC STUDIO — PACK CAMO ${selectedSlot.equipName.toUpperCase()} (BO2 / PLUTONIUM / T6REQUIEM)
==========================================================================
Slot en el juego: ${selectedSlot.equipName} (${gameScope === 'MP' ? 'Multijugador' : 'Zombies'})
Modo: ${styleText}
Tamaño de detalle: ${adjustments.tileRepeat}x | Rotacion: ${adjustments.rotationDeg} deg | Glow: ${adjustments.glowBoost}%

ARCHIVOS INCLUIDOS (${compiledPack.length} archivos .iwi v27 0x1B):
${filesList}

INSTALACION ANDROID (T6Requiem 2.4.1):
1. Copia TODOS los archivos de la carpeta 'images/' dentro de 't6r/data/images/'.

INSTALACION PC (Plutonium T6):
1. Abre %localappdata%\\Plutonium\\storage\\t6\\
2. Copia TODOS los .iwi dentro de la carpeta 'images'.
3. Reinicia BO2 ${gameScope === 'MP' ? 'Multijugador' : 'Zombies'} y equipa '${selectedSlot.equipName}'.
`;

    const entries = [
      ...compiledPack.map((f) => ({ path: `images/${f.fileName}`, content: f.bytes })),
      { path: 'LEEME_INSTALACION.txt', content: readme },
    ];
    const zipName = `T6_Camo_${slug}_Pack.zip`;
    triggerDownload(createZipBlob(entries), zipName);
    onNotify(`Pack '${selectedSlot.equipName}' (${compiledPack.length} .iwi) descargado.`);
  };

  return (
    <div className="space-y-4">
      {/* Encabezado limpio estilo Plutonium Camos + switcher Studio / Instrucciones */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#111827] border border-[#1F2937] rounded-lg px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-[#F9FAFB]">
            Creador de Custom Camos BO2 · Pack Multi-Archivo (.iwi)
          </h2>
          <p className="text-xs text-[#9CA3AF]">
            Elige un slot, sube tu imagen del celular o elige un patrón y descarga el pack listo 100% sin Internet.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-[#0B0F17] p-1 rounded-md border border-[#1F2937]">
          <button
            type="button"
            onClick={() => setRightTab('STUDIO')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
              rightTab === 'STUDIO'
                ? 'bg-[#F97316] text-[#0B0F17] font-semibold'
                : 'text-[#9CA3AF] hover:text-[#F9FAFB]'
            }`}
          >
            Estudio 01 · 02
          </button>
          <button
            type="button"
            onClick={() => setRightTab('GUIDE')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
              rightTab === 'GUIDE'
                ? 'bg-[#F97316] text-[#0B0F17] font-semibold'
                : 'text-[#9CA3AF] hover:text-[#F9FAFB]'
            }`}
          >
            Instrucciones
          </button>
        </div>
      </div>

      {rightTab === 'GUIDE' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {CAMO_INSTRUCTIONS_GUIDE.map((section) => (
            <div
              key={section.title}
              className="bg-[#111827] border border-[#1F2937] rounded-lg p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-[#F97316]">{section.tag}</span>
              </div>
              <h3 className="text-sm font-semibold text-[#F9FAFB]">{section.title}</h3>
              <ol className="space-y-2 list-decimal list-inside text-xs text-[#D1D5DB] leading-relaxed">
                {section.steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* ==================== PASO 01: ELEGIR CAMO Y OBRA ==================== */}
          <section className="lg:col-span-5 bg-[#111827] border border-[#1F2937] rounded-lg p-5 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center justify-center w-7 h-7 rounded bg-[#1F2937] border border-[#374151] text-xs font-mono font-bold text-[#F97316]">
                  01
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-[#F9FAFB]">Elegir Camo y Obra</h3>
                  <p className="text-[11px] text-[#9CA3AF]">
                    Equipa {selectedSlot.equipName} en el juego para usar este pack.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleResetCamo}
                className="px-2.5 py-1 text-[11px] font-medium text-[#D1D5DB] bg-[#0B0F17] border border-[#374151] hover:border-[#F97316] rounded transition-colors cursor-pointer"
                title="Restablecer diseño, ajustes y vista"
              >
                Reiniciar
              </button>
            </div>

            {/* Modo MP vs Zombies */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleScopeChange('MP')}
                className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                  gameScope === 'MP'
                    ? 'bg-[#161E2E] text-[#F9FAFB] border-[#38BDF8]'
                    : 'bg-[#0B0F17] text-[#9CA3AF] border-[#1F2937] hover:border-[#374151]'
                }`}
              >
                Multijugador (MP)
              </button>
              <button
                type="button"
                onClick={() => handleScopeChange('ZM')}
                className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                  gameScope === 'ZM'
                    ? 'bg-[#161E2E] text-[#F9FAFB] border-[#38BDF8]'
                    : 'bg-[#0B0F17] text-[#9CA3AF] border-[#1F2937] hover:border-[#374151]'
                }`}
              >
                Zombies (ZM)
              </button>
            </div>

            {/* Selector agrupado igual a Plutonium Camos: Animados / Nativos / Estéticos */}
            <div className="space-y-1.5">
              <label htmlFor="camo-target-select" className="block text-xs font-medium text-[#D1D5DB]">
                Camo a reemplazar en el juego
              </label>
              <select
                id="camo-target-select"
                value={selectedSlot.id}
                onChange={(e) => handleSelectSlot(e.target.value)}
                className="w-full bg-[#0B0F17] border border-[#374151] focus:border-[#F97316] rounded-md px-3 py-2 text-xs text-[#F9FAFB] outline-none"
              >
                {groupedSlots.map((group) => (
                  <optgroup key={group.label} label={group.label}>
                    {group.items.map((slot) => (
                      <option key={slot.id} value={slot.id}>
                        {slot.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <p className="text-[11px] text-[#9CA3AF] leading-relaxed">
                {selectedSlot.description} Las imágenes cuadradas (1:1) lucen mejor.
              </p>
            </div>

            {/* Zona para subir imagen desde celular o arrastrar archivo */}
            <div className="space-y-2 pt-3 border-t border-[#1F2937]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#D1D5DB]">
                  Imagen del celular o PC (PNG / JPG / WebP)
                </span>
                {uploadedImage && (
                  <button
                    type="button"
                    onClick={() => {
                      if (uploadedImage.previewUrl) URL.revokeObjectURL(uploadedImage.previewUrl);
                      setUploadedImage(null);
                    }}
                    className="text-[11px] text-[#F97316] hover:underline cursor-pointer"
                  >
                    Quitar foto
                  </button>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(true);
                }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={handleDropFile}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`w-full p-3 rounded-md border border-dashed transition-colors cursor-pointer flex items-center gap-3 ${
                  isDraggingFile
                    ? 'bg-[#161E2E] border-[#F97316]'
                    : 'bg-[#0B0F17] border-[#374151] hover:border-[#F97316]'
                }`}
              >
                {uploadedImage ? (
                  <img
                    src={uploadedImage.previewUrl}
                    alt={uploadedImage.name}
                    className="w-11 h-11 rounded object-cover border border-[#374151] shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded bg-[#161E2E] border border-[#1F2937] flex items-center justify-center text-[10px] font-mono text-[#9CA3AF] shrink-0">
                    1:1
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-[#F9FAFB] truncate">
                    {uploadedImage ? uploadedImage.name : 'Toca aquí o arrastra una imagen de tu galería'}
                  </div>
                  <div className="text-[11px] text-[#9CA3AF]">
                    {uploadedImage
                      ? `${uploadedImage.width}×${uploadedImage.height} px procesada localmente`
                      : 'Sin subir nada a servidores · Conversión 100% offline'}
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#F97316] shrink-0">Elegir</span>
              </div>
            </div>

            {/* Patrones Procedurales Rápidos */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#D1D5DB]">
                  Patrones base incluidos (sin Internet)
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {PROCEDURAL_CAMO_RECIPES.map((recipe) => {
                  const active = !uploadedImage && selectedRecipeId === recipe.id;
                  return (
                    <button
                      key={recipe.id}
                      type="button"
                      onClick={() => handleApplyRecipe(recipe.id)}
                      className={`p-2 rounded-md border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#161E2E] border-[#F97316]'
                          : 'bg-[#0B0F17] border-[#1F2937] hover:border-[#374151]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-medium text-[#F9FAFB] truncate">
                          {recipe.label}
                        </span>
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0 border border-white/20"
                          style={{ backgroundColor: recipe.previewTint }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Instalación rápida colapsable bajo Paso 01 (igual que Plutonium Camos) */}
            <details className="bg-[#0B0F17] border border-[#1F2937] rounded-md px-3.5 py-2.5 text-xs">
              <summary className="font-medium text-[#D1D5DB] cursor-pointer select-none">
                Dónde copiar los archivos .iwi en {gameScope === 'MP' ? 'Multijugador' : 'Zombies'}
              </summary>
              <div className="mt-2.5 space-y-1.5 text-[11px] text-[#9CA3AF] leading-relaxed">
                <p>
                  <strong className="text-[#F9FAFB]">Android (T6Requiem):</strong> copia todos los .iwi del pack en{' '}
                  <code className="text-[#38BDF8] font-mono">t6r/data/images/</code>
                </p>
                <p>
                  <strong className="text-[#F9FAFB]">PC (Plutonium T6):</strong> copia todos los .iwi en{' '}
                  <code className="text-[#38BDF8] font-mono">%localappdata%\Plutonium\storage\t6\images\</code>
                </p>
                <p>Reinicia el juego y equipa <strong className="text-[#F9FAFB]">{selectedSlot.equipName}</strong>. No genera opcode 83.</p>
              </div>
            </details>
          </section>

          {/* ==================== PASO 02: VISTA PREVIA BO2 Y MOVIMIENTO ==================== */}
          <section className="lg:col-span-7 bg-[#111827] border border-[#1F2937] rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#1F2937]">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center justify-center w-7 h-7 rounded bg-[#1F2937] border border-[#374151] text-xs font-mono font-bold text-[#38BDF8]">
                  02
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-[#F9FAFB] tracking-wide">
                    {selectedSlot.equipName.toUpperCase()} · VISTA PREVIA BLACK OPS 2
                  </h3>
                  <p className="text-[11px] text-[#9CA3AF]">{selectedSlot.shaderBehavior}</p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'WEAPON_SHOWCASE', label: 'Vista Arma' },
                    { id: 'ANIMATED_UV', label: 'Animado UV' },
                    { id: 'TEXTURE_2D', label: 'Textura 2D' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setPreviewMode(mode.id)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded border transition-colors cursor-pointer ${
                      previewMode === mode.id
                        ? 'border-[#F97316] text-[#F97316] bg-[#0B0F17]'
                        : 'border-[#1F2937] text-[#9CA3AF] bg-[#0B0F17] hover:text-[#F9FAFB]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Controles Obra & Brillo (estilo Plutonium Camos para Animados) */}
            {(selectedSlot.supportsAnimationStyle || selectedSlot.category === 'ANIMATED') && (
              <div className="bg-[#0B0F17] border border-[#1F2937] rounded-md p-3.5 space-y-3">
                {selectedSlot.supportsAnimationStyle && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(
                      [
                        {
                          id: 'layered' as AnimationStyle,
                          title: 'Obra estática + efectos animados',
                          desc: `Tu imagen fija con efectos de ${selectedSlot.equipName} encima.`,
                        },
                        {
                          id: 'moving-artwork' as AnimationStyle,
                          title: 'Obra en movimiento',
                          desc: 'Tu imagen se desliza continuamente por las superficies animadas.',
                        },
                      ] as const
                    ).map((opt) => {
                      const active = adjustments.animationStyle === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setAdjustments((prev) => ({ ...prev, animationStyle: opt.id }))
                          }
                          className={`p-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#161E2E] border-[#F97316]'
                              : 'bg-[#111827] border-[#1F2937] hover:border-[#374151]'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                                active ? 'border-[#F97316]' : 'border-[#4B5563]'
                              }`}
                            >
                              {active && <span className="w-1.5 h-1.5 rounded-full bg-[#F97316]" />}
                            </span>
                            <span className="text-xs font-semibold text-[#F9FAFB]">{opt.title}</span>
                          </div>
                          <p className="text-[11px] text-[#9CA3AF] mt-1 pl-5">{opt.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <label htmlFor="glow-slider" className="text-xs font-medium text-[#D1D5DB] shrink-0">
                    Glow · <span className="font-mono text-[#F97316]">{adjustments.glowBoost}%</span>
                  </label>
                  <input
                    id="glow-slider"
                    type="range"
                    min={0}
                    max={100}
                    step={10}
                    value={adjustments.glowBoost}
                    onChange={(e) =>
                      setAdjustments((prev) => ({ ...prev, glowBoost: Number(e.target.value) }))
                    }
                    className="w-full accent-[#F97316]"
                  />
                </div>
                <p className="text-[11px] text-[#9CA3AF]">{selectedSlot.hintNote}</p>
              </div>
            )}

            {/* Ajuste fino colapsable (Tamaño de detalle, Rotación, Color, Formato IWI) */}
            <details className="bg-[#0B0F17] border border-[#1F2937] rounded-md px-3.5 py-2.5">
              <summary className="text-xs font-medium text-[#D1D5DB] cursor-pointer select-none flex items-center justify-between">
                <span>Ajuste fino de apariencia (Tamaño, Rotación, Color)</span>
                <span className="text-[11px] text-[#9CA3AF] font-normal">Opcional</span>
              </summary>

              <div className="mt-3 space-y-3 pt-2.5 border-t border-[#1F2937]">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-[#9CA3AF] mb-1">Tamaño de detalle</label>
                    <select
                      value={adjustments.tileRepeat}
                      onChange={(e) =>
                        setAdjustments((prev) => ({
                          ...prev,
                          tileRepeat: Number(e.target.value) as TileRepeat,
                        }))
                      }
                      className="w-full bg-[#111827] border border-[#374151] rounded px-2 py-1.5 text-xs text-[#F9FAFB]"
                    >
                      <option value={1}>1× Original</option>
                      <option value={2}>2× más denso</option>
                      <option value={3}>3× más denso</option>
                      <option value={4}>4× más denso</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#9CA3AF] mb-1">Rotación de obra</label>
                    <select
                      value={adjustments.rotationDeg}
                      onChange={(e) =>
                        setAdjustments((prev) => ({
                          ...prev,
                          rotationDeg: Number(e.target.value) as ArtworkRotation,
                        }))
                      }
                      className="w-full bg-[#111827] border border-[#374151] rounded px-2 py-1.5 text-xs text-[#F9FAFB]"
                    >
                      <option value={0}>0° Original</option>
                      <option value={90}>90°</option>
                      <option value={180}>180°</option>
                      <option value={270}>270°</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#9CA3AF] mb-1">Resolución</label>
                    <select
                      value={adjustments.resolution}
                      onChange={(e) => handleResolutionChange(Number(e.target.value) as CamoResolution)}
                      className="w-full bg-[#111827] border border-[#374151] rounded px-2 py-1.5 text-xs text-[#F9FAFB] font-mono"
                    >
                      <option value={256}>256×256</option>
                      <option value={512}>512×512</option>
                      <option value={1024}>1024×1024</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#9CA3AF] mb-1">Formato .iwi</label>
                    <select
                      value={adjustments.format}
                      onChange={(e) =>
                        setAdjustments((prev) => ({
                          ...prev,
                          format: e.target.value as IwiPixelFormat,
                        }))
                      }
                      className="w-full bg-[#111827] border border-[#374151] rounded px-2 py-1.5 text-xs text-[#F9FAFB] font-mono"
                    >
                      <option value="DXT5">DXT5 (Alfa)</option>
                      <option value="DXT1">DXT1 (Opaco)</option>
                      <option value="RGBA32">RGBA32</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block text-[11px] text-[#9CA3AF]">
                    Brillo ({adjustments.brightness})
                    <input
                      type="range"
                      min={-60}
                      max={60}
                      value={adjustments.brightness}
                      onChange={(e) =>
                        setAdjustments((prev) => ({ ...prev, brightness: Number(e.target.value) }))
                      }
                      className="w-full mt-1 accent-[#F97316]"
                    />
                  </label>
                  <label className="block text-[11px] text-[#9CA3AF]">
                    Contraste ({adjustments.contrast})
                    <input
                      type="range"
                      min={-60}
                      max={75}
                      value={adjustments.contrast}
                      onChange={(e) =>
                        setAdjustments((prev) => ({ ...prev, contrast: Number(e.target.value) }))
                      }
                      className="w-full mt-1 accent-[#F97316]"
                    />
                  </label>
                  <label className="block text-[11px] text-[#9CA3AF]">
                    Saturación ({adjustments.saturation})
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      value={adjustments.saturation}
                      onChange={(e) =>
                        setAdjustments((prev) => ({ ...prev, saturation: Number(e.target.value) }))
                      }
                      className="w-full mt-1 accent-[#F97316]"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className="flex items-center gap-2 text-xs text-[#D1D5DB] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={adjustments.blackToAlphaGlow}
                      onChange={(e) =>
                        setAdjustments((prev) => ({ ...prev, blackToAlphaGlow: e.target.checked }))
                      }
                      className="accent-[#F97316]"
                    />
                    Fondo Negro → Alfa Glow
                  </label>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-[#9CA3AF]">Tinte</span>
                    <input
                      type="color"
                      value={adjustments.tintHex}
                      onChange={(e) =>
                        setAdjustments((prev) => ({ ...prev, tintHex: e.target.value }))
                      }
                      className="w-6 h-6 bg-transparent border border-[#374151] rounded cursor-pointer"
                    />
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={adjustments.tintStrength}
                      onChange={(e) =>
                        setAdjustments((prev) => ({ ...prev, tintStrength: Number(e.target.value) }))
                      }
                      className="w-24 accent-[#F97316]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-[#9CA3AF] mb-1">
                    Nombre personalizado para el .iwi principal (opcional)
                  </label>
                  <input
                    type="text"
                    value={outputFileName}
                    onChange={(e) => setOutputFileName(e.target.value)}
                    className="w-full bg-[#111827] border border-[#374151] rounded px-2.5 py-1.5 text-xs font-mono text-[#F9FAFB]"
                  />
                </div>
              </div>
            </details>

            {/* Viewport interactivo con controles de Zoom */}
            <div className="bg-[#0B0F17] border border-[#1F2937] rounded-md p-3 space-y-2.5">
              <div className="relative overflow-hidden rounded border border-[#1F2937]">
                <canvas
                  ref={previewCanvasRef}
                  width={600}
                  height={280}
                  onMouseDown={(e) => {
                    dragStateRef.current = {
                      active: true,
                      startX: e.clientX,
                      startY: e.clientY,
                      origX: previewPan.x,
                      origY: previewPan.y,
                    };
                  }}
                  onMouseMove={(e) => {
                    if (!dragStateRef.current.active) return;
                    setPreviewPan({
                      x: dragStateRef.current.origX + (e.clientX - dragStateRef.current.startX),
                      y: dragStateRef.current.origY + (e.clientY - dragStateRef.current.startY),
                    });
                  }}
                  onMouseUp={() => {
                    dragStateRef.current.active = false;
                  }}
                  onMouseLeave={() => {
                    dragStateRef.current.active = false;
                  }}
                  className="w-full h-[240px] sm:h-[280px] block cursor-grab active:cursor-grabbing"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 font-mono text-[11px] text-[#9CA3AF]">
                  <span className="text-[#F9FAFB]">
                    {primaryHeaderCheck.valid ? `IWi v27 (0x1B)` : 'Error'}
                  </span>
                  <span>·</span>
                  <span>{compiledPack.length} archivos .iwi</span>
                  <span>·</span>
                  <span>{totalPackKB} KB total</span>
                </div>

                <div className="flex items-center gap-1.5">
                  {selectedSlot.category === 'ANIMATED' && (
                    <button
                      type="button"
                      onClick={() => setPreviewPaused((p) => !p)}
                      className="px-2.5 py-1 text-[11px] font-medium bg-[#111827] hover:bg-[#1F2937] text-[#F9FAFB] border border-[#374151] rounded cursor-pointer"
                    >
                      {previewPaused ? 'Reproducir' : 'Pausar'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPreviewZoom((z) => Math.max(0.7, Number((z * 0.85).toFixed(2))))}
                    title="Alejar"
                    className="w-7 h-7 bg-[#111827] hover:bg-[#1F2937] text-[#F9FAFB] border border-[#374151] rounded font-mono cursor-pointer"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewZoom(1);
                      setPreviewPan({ x: 0, y: 0 });
                    }}
                    title="Reiniciar vista"
                    className="px-2 h-7 bg-[#111827] hover:bg-[#1F2937] text-[#9CA3AF] hover:text-[#F9FAFB] border border-[#374151] rounded text-[11px] font-mono cursor-pointer"
                  >
                    {Math.round(previewZoom * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewZoom((z) => Math.min(2.6, Number((z * 1.18).toFixed(2))))}
                    title="Acercar"
                    className="w-7 h-7 bg-[#111827] hover:bg-[#1F2937] text-[#F9FAFB] border border-[#374151] rounded font-mono cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Botones principales de descarga */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={handleDownloadPackZip}
                className="px-4 py-2.5 text-xs font-semibold bg-[#F97316] hover:bg-[#EA580C] text-[#0B0F17] rounded-md transition-colors cursor-pointer"
              >
                Descargar Pack (.zip)
              </button>
              <button
                type="button"
                onClick={handleExportAllToImagesFolder}
                className="px-4 py-2.5 text-xs font-medium bg-[#1F2937] hover:bg-[#374151] text-[#F9FAFB] rounded-md transition-colors cursor-pointer"
              >
                Guardar todo en images/
              </button>
              <button
                type="button"
                onClick={handleDownloadPrimaryIwi}
                className="px-4 py-2.5 text-xs font-medium bg-[#0B0F17] hover:bg-[#161E2E] text-[#D1D5DB] border border-[#374151] rounded-md transition-colors cursor-pointer"
              >
                Solo .iwi principal
              </button>
            </div>

            {/* Contenido exacto del pack */}
            <div className="bg-[#0B0F17] border border-[#1F2937] rounded-md p-3 space-y-2">
              <div className="text-[11px] font-medium text-[#D1D5DB]">
                En este pack ({compiledPack.length} archivos reales para BO2 {gameScope}):
              </div>
              <div className="flex flex-wrap gap-1.5">
                {compiledPack.map((file) => (
                  <span
                    key={file.fileName}
                    className="px-2 py-0.5 rounded bg-[#111827] border border-[#1F2937] text-[10px] font-mono text-[#9CA3AF]"
                  >
                    {file.fileName} ({file.width}×{file.height})
                  </span>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
