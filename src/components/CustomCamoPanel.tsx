import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CAMO_INSTRUCTIONS_GUIDE,
  PROCEDURAL_CAMO_RECIPES,
  T6_CAMO_SLOTS,
  type CamoCategory,
  type CamoGameScope,
  type IwiPixelFormat,
} from '../engine/camo/t6CamoCatalog';
import {
  buildT6IwiBinary,
  generateProceduralRgba,
  inspectIwiHeader,
  normalizeIwiFileName,
  processCamoPixels,
  type CamoAdjustments,
  type CamoResolution,
  type TileRepeat,
} from '../engine/camo/t6IwiEncoder';
import { createZipBlob } from '../utils/zipBuilder';

interface CustomCamoPanelProps {
  onNotify: (msg: string) => void;
}

type PreviewMode = 'TEXTURE' | 'ANIMATED_SHADER' | 'WEAPON_SILHOUETTE';
type RightPanelTab = 'PREVIEW' | 'GUIDE';

interface LoadedImageSource {
  name: string;
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
}

export function CustomCamoPanel({ onNotify }: CustomCamoPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [rightTab, setRightTab] = useState<RightPanelTab>('PREVIEW');
  const [previewMode, setPreviewMode] = useState<PreviewMode>('ANIMATED_SHADER');
  const [gameScope, setGameScope] = useState<CamoGameScope>('MP');
  const [selectedSlotId, setSelectedSlotId] = useState<string>(T6_CAMO_SLOTS[0].id);
  const [outputFileName, setOutputFileName] = useState<string>(T6_CAMO_SLOTS[0].defaultFileName);
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(PROCEDURAL_CAMO_RECIPES[0].id);
  const [uploadedImage, setUploadedImage] = useState<LoadedImageSource | null>(null);

  const [adjustments, setAdjustments] = useState<CamoAdjustments>({
    mode: 'ANIMATED',
    resolution: 512,
    format: 'DXT5',
    tileRepeat: 1,
    brightness: 5,
    contrast: 24,
    saturation: 20,
    tintHex: '#10B981',
    tintStrength: 0,
    blackToAlphaGlow: true,
    glowBoost: 35,
  });

  const scopedSlots = useMemo(
    () => T6_CAMO_SLOTS.filter((s) => s.gameScope === gameScope),
    [gameScope]
  );

  const selectedSlot = useMemo(
    () => scopedSlots.find((s) => s.id === selectedSlotId) ?? scopedSlots[0],
    [scopedSlots, selectedSlotId]
  );

  // Construye píxeles base (imagen del dispositivo reescalada o patrón procedural)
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

    return processCamoPixels(baseData, baseW, baseH, adjustments);
  }, [uploadedImage, selectedRecipeId, adjustments]);

  // Compila un binario IWI v27 liviano o exacto para métricas e integridad en tiempo real
  const iwiResult = useMemo(
    () =>
      buildT6IwiBinary(
        processedRgba,
        adjustments.resolution,
        adjustments.resolution,
        adjustments.format,
        outputFileName
      ),
    [processedRgba, adjustments.resolution, adjustments.format, outputFileName]
  );

  const iwiHeaderCheck = useMemo(() => inspectIwiHeader(iwiResult.bytes), [iwiResult.bytes]);

  // Renderizado en vivo de la vista previa (Estática / Shader animado UV / Silueta de arma)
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
    let startTime = performance.now();

    const renderFrame = (now: number) => {
      const elapsed = (now - startTime) * 0.001;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Fondo metálico oscuro estilo arma BO2
      ctx.fillStyle = '#090D14';
      ctx.fillRect(0, 0, w, h);

      // Patrón sutil de cuadrícula cuando hay canal alfa
      ctx.fillStyle = '#101622';
      const step = 16;
      for (let gy = 0; gy < h; gy += step) {
        for (let gx = (gy / step) % 2 === 0 ? 0 : step; gx < w; gx += step * 2) {
          ctx.fillRect(gx, gy, step, step);
        }
      }

      if (previewMode === 'TEXTURE') {
        ctx.drawImage(offscreen, 0, 0, w, h);
      } else if (previewMode === 'ANIMATED_SHADER') {
        const scrollX = ((elapsed * 42) % w + w) % w;
        const scrollY = ((elapsed * 22) % h + h) % h;
        const pulse = adjustments.mode === 'ANIMATED' ? 0.78 + Math.sin(elapsed * 3.1) * 0.22 : 1.0;

        ctx.save();
        ctx.globalAlpha = pulse;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            ctx.drawImage(offscreen, scrollX + dx * w, scrollY + dy * h, w, h);
          }
        }
        ctx.restore();
      } else {
        // Silueta estilizada de rifle táctico T6 (cuerpo + cañón + mira + cargador) enmascarado
        ctx.save();
        ctx.beginPath();
        // Cuerpo principal y receptor
        ctx.moveTo(28, h * 0.45);
        ctx.lineTo(w * 0.28, h * 0.36);
        ctx.lineTo(w * 0.64, h * 0.36);
        ctx.lineTo(w * 0.68, h * 0.41);
        ctx.lineTo(w - 22, h * 0.41);
        ctx.lineTo(w - 22, h * 0.48);
        ctx.lineTo(w * 0.68, h * 0.48);
        ctx.lineTo(w * 0.64, h * 0.56);
        ctx.lineTo(w * 0.55, h * 0.56);
        ctx.lineTo(w * 0.59, h * 0.80);
        ctx.lineTo(w * 0.50, h * 0.82);
        ctx.lineTo(w * 0.45, h * 0.57);
        ctx.lineTo(w * 0.34, h * 0.57);
        ctx.lineTo(w * 0.30, h * 0.76);
        ctx.lineTo(w * 0.22, h * 0.76);
        ctx.lineTo(w * 0.24, h * 0.56);
        ctx.lineTo(28, h * 0.62);
        ctx.closePath();
        ctx.clip();

        ctx.fillStyle = '#141923';
        ctx.fillRect(0, 0, w, h);

        if (adjustments.mode === 'ANIMATED') {
          const sx = ((elapsed * 55) % 160 + 160) % 160;
          const sy = ((elapsed * 24) % 160 + 160) % 160;
          ctx.globalAlpha = 0.84 + Math.sin(elapsed * 3.0) * 0.16;
          for (let ty = -160; ty < h + 160; ty += 160) {
            for (let tx = -160; tx < w + 160; tx += 160) {
              ctx.drawImage(offscreen, tx + sx, ty + sy, 160, 160);
            }
          }
        } else {
          for (let ty = 0; ty < h; ty += 160) {
            for (let tx = 0; tx < w; tx += 160) {
              ctx.drawImage(offscreen, tx, ty, 160, 160);
            }
          }
        }
        ctx.restore();

        // Contorno sutil del arma
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(28, h * 0.45);
        ctx.lineTo(w * 0.28, h * 0.36);
        ctx.lineTo(w * 0.64, h * 0.36);
        ctx.lineTo(w * 0.68, h * 0.41);
        ctx.lineTo(w - 22, h * 0.41);
        ctx.lineTo(w - 22, h * 0.48);
        ctx.lineTo(w * 0.68, h * 0.48);
        ctx.lineTo(w * 0.64, h * 0.56);
        ctx.lineTo(w * 0.55, h * 0.56);
        ctx.lineTo(w * 0.59, h * 0.80);
        ctx.lineTo(w * 0.50, h * 0.82);
        ctx.lineTo(w * 0.45, h * 0.57);
        ctx.lineTo(w * 0.34, h * 0.57);
        ctx.lineTo(w * 0.30, h * 0.76);
        ctx.lineTo(w * 0.22, h * 0.76);
        ctx.lineTo(w * 0.24, h * 0.56);
        ctx.lineTo(28, h * 0.62);
        ctx.closePath();
        ctx.stroke();
      }

      if (previewMode === 'ANIMATED_SHADER' || (previewMode === 'WEAPON_SILHOUETTE' && adjustments.mode === 'ANIMATED')) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [processedRgba, adjustments.resolution, adjustments.mode, previewMode, rightTab]);

  const handleModeChange = (mode: CamoCategory) => {
    const matchingSlot =
      scopedSlots.find((s) => s.category === mode) ??
      scopedSlots[0] ??
      T6_CAMO_SLOTS[0];
    setSelectedSlotId(matchingSlot.id);
    setOutputFileName(matchingSlot.defaultFileName);
    setAdjustments((prev) => ({
      ...prev,
      mode,
      format: mode === 'ANIMATED' ? 'DXT5' : 'DXT1',
      blackToAlphaGlow: mode === 'ANIMATED',
      glowBoost: mode === 'ANIMATED' ? Math.max(prev.glowBoost, 30) : 0,
    }));
  };

  const handleScopeChange = (nextScope: CamoGameScope) => {
    setGameScope(nextScope);
    const list = T6_CAMO_SLOTS.filter((s) => s.gameScope === nextScope);
    const matchingSlot =
      list.find((s) => s.category === adjustments.mode) ?? list[0] ?? T6_CAMO_SLOTS[0];
    setSelectedSlotId(matchingSlot.id);
    setOutputFileName(matchingSlot.defaultFileName);
    setAdjustments((prev) => ({
      ...prev,
      mode: matchingSlot.category,
      format: matchingSlot.recommendedFormat,
      blackToAlphaGlow: matchingSlot.category === 'ANIMATED',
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
    }));
  };

  const handleApplyRecipe = (recipeId: string) => {
    const recipe = PROCEDURAL_CAMO_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return;
    setUploadedImage(null);
    setSelectedRecipeId(recipe.id);
    setAdjustments((prev) => ({
      ...prev,
      mode: recipe.category,
      format: recipe.category === 'ANIMATED' ? 'DXT5' : 'DXT1',
      brightness: recipe.defaultBrightness,
      contrast: recipe.defaultContrast,
      saturation: recipe.defaultSaturation,
      tintHex: recipe.previewTint,
      tintStrength: 0,
      blackToAlphaGlow: recipe.defaultBlackToAlpha,
      glowBoost: recipe.defaultGlowBoost,
    }));
    onNotify(`Patrón '${recipe.label}' aplicado.`);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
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
        setUploadedImage({
          name: file.name,
          width: size,
          height: size,
          rgba: new Uint8ClampedArray(imageData.data),
        });
        onNotify(`Imagen '${file.name}' cargada (${size}×${size}).`);
      };
      img.onerror = () => {
        onNotify('No se pudo leer la imagen seleccionada.');
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleResolutionChange = (nextRes: CamoResolution) => {
    setAdjustments((prev) => ({ ...prev, resolution: nextRes }));
    if (uploadedImage) {
      // Re-escalar buffer actual a la nueva resolución potencia de 2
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
          name: uploadedImage.name,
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

  const handleDownloadIwi = () => {
    const cleanName = normalizeIwiFileName(outputFileName);
    const blob = new Blob([new Uint8Array(iwiResult.bytes)], { type: 'application/octet-stream' });
    triggerDownload(blob, cleanName);
    onNotify(`Camo .iwi generado: ${cleanName} (${Math.round(iwiResult.totalBytes / 1024)} KB)`);
  };

  const handleExportToImagesFolder = async () => {
    const cleanName = normalizeIwiFileName(outputFileName);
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
      handleDownloadIwi();
      return;
    }

    try {
      const rootDir = await picker();
      const imagesDir =
        rootDir.name.toLowerCase() === 'images'
          ? (rootDir as unknown as Awaited<ReturnType<typeof rootDir.getDirectoryHandle>>)
          : await rootDir.getDirectoryHandle('images', { create: true });
      const fileHandle = await imagesDir.getFileHandle(cleanName, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(new Uint8Array(iwiResult.bytes));
      await writable.close();
      onNotify(`Exportado directo a ${rootDir.name}/images/${cleanName}`);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      handleDownloadIwi();
    }
  };

  const handleDownloadCamoZip = () => {
    const cleanName = normalizeIwiFileName(outputFileName);
    const baseName = cleanName.replace(/\.iwi$/i, '');
    const readme = `CUSTOM CAMO T6 EXPORTADO POR T6 GSC STUDIO
==========================================
Archivo binario: images/${cleanName}
Cabecera: IWi v27 (0x1B) | Formato: ${adjustments.format} | Resolucion: ${adjustments.resolution}x${adjustments.resolution}
Tipo: ${adjustments.mode === 'ANIMATED' ? 'Animado (Shader T6 + Alfa)' : 'Estetico (Estatico)'}

1) T6REQUIEM 2.4.1 (ANDROID):
   Copia la carpeta 'images' dentro de 't6r/data/'
   Ruta final: t6r/data/images/${cleanName}

2) PLUTONIUM T6 (PC):
   Copia la carpeta 'images' dentro de:
   %localappdata%\\Plutonium\\storage\\t6\\
   Ruta final: %localappdata%\\Plutonium\\storage\\t6\\images\\${cleanName}
`;

    const blob = createZipBlob([
      { path: `images/${cleanName}`, content: iwiResult.bytes },
      { path: 'LEEME_CAMOS.txt', content: readme },
    ]);
    triggerDownload(blob, `${baseName}_T6_Camo.zip`);
    onNotify(`Paquete Camo ZIP descargado: ${baseName}_T6_Camo.zip`);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Columna Izquierda: Origen, Imagen del Celular y Controles */}
      <section className="lg:col-span-5 bg-[#111827] border border-[#1F2937] rounded-lg p-5 space-y-5">
        <div>
          <h2 className="text-sm font-semibold text-[#F9FAFB]">
            Estudio de Custom Camos (.iwi T6)
          </h2>
          <p className="text-xs text-[#9CA3AF] mt-1">
            Procesamiento 100% local en tu dispositivo (sin subir fotos) para Multijugador y Zombies.
          </p>
        </div>

        {/* Selector Multijugador vs Zombies */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[#D1D5DB]">Modo de Juego</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleScopeChange('MP')}
              className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                gameScope === 'MP'
                  ? 'bg-[#1F2937] text-[#F9FAFB] border-[#38BDF8]'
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
                  ? 'bg-[#1F2937] text-[#F9FAFB] border-[#38BDF8]'
                  : 'bg-[#0B0F17] text-[#9CA3AF] border-[#1F2937] hover:border-[#374151]'
              }`}
            >
              Zombies (ZM)
            </button>
          </div>
        </div>

        {/* Selector Estético vs Animado */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[#D1D5DB]">Tipo de Camo</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleModeChange('STATIC')}
              className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                adjustments.mode === 'STATIC'
                  ? 'bg-[#F97316] text-[#0B0F17] border-[#F97316]'
                  : 'bg-[#0B0F17] text-[#D1D5DB] border-[#1F2937] hover:border-[#374151]'
              }`}
            >
              Estético (Estático)
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('ANIMATED')}
              className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                adjustments.mode === 'ANIMATED'
                  ? 'bg-[#F97316] text-[#0B0F17] border-[#F97316]'
                  : 'bg-[#0B0F17] text-[#D1D5DB] border-[#1F2937] hover:border-[#374151]'
              }`}
            >
              Animado (Shader T6)
            </button>
          </div>
        </div>

        {/* Cargar imagen del celular/PC */}
        <div className="space-y-2 pt-2 border-t border-[#1F2937]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#D1D5DB]">
              Imagen del Celular o PC (PNG/JPG/WebP)
            </span>
            {uploadedImage && (
              <button
                type="button"
                onClick={() => setUploadedImage(null)}
                className="text-[11px] text-[#F97316] hover:underline cursor-pointer"
              >
                Usar patrón base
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
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full px-3 py-2.5 text-xs font-medium bg-[#0B0F17] hover:bg-[#161E2E] text-[#F9FAFB] border border-dashed border-[#374151] rounded-md transition-colors cursor-pointer text-left flex items-center justify-between"
          >
            <span className="truncate">
              {uploadedImage
                ? `Cargada: ${uploadedImage.name}`
                : 'Seleccionar imagen de galería o archivo...'}
            </span>
            <span className="text-[#F97316] shrink-0 ml-2">Subir</span>
          </button>
        </div>

        {/* Patrones Procedurales Rápidos */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-[#D1D5DB]">
            Patrones Base Generados (Estéticos / Animados)
          </label>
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
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-medium text-[#F9FAFB] truncate">
                      {recipe.label}
                    </span>
                    <span className="text-[10px] font-mono text-[#9CA3AF] shrink-0">
                      {recipe.category === 'ANIMATED' ? 'ANIM' : 'EST'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Parámetros Técnicos .IWI */}
        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#1F2937]">
          <div>
            <label className="block text-[11px] text-[#9CA3AF] mb-1">Resolución</label>
            <select
              value={adjustments.resolution}
              onChange={(e) => handleResolutionChange(Number(e.target.value) as CamoResolution)}
              className="w-full bg-[#0B0F17] border border-[#1F2937] rounded-md px-2 py-1.5 text-xs text-[#F9FAFB] font-mono"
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
              className="w-full bg-[#0B0F17] border border-[#1F2937] rounded-md px-2 py-1.5 text-xs text-[#F9FAFB] font-mono"
            >
              <option value="DXT5">DXT5 (Alfa)</option>
              <option value="DXT1">DXT1 (Opaco)</option>
              <option value="RGBA32">RGBA32</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#9CA3AF] mb-1">Mosaico</label>
            <select
              value={adjustments.tileRepeat}
              onChange={(e) =>
                setAdjustments((prev) => ({
                  ...prev,
                  tileRepeat: Number(e.target.value) as TileRepeat,
                }))
              }
              className="w-full bg-[#0B0F17] border border-[#1F2937] rounded-md px-2 py-1.5 text-xs text-[#F9FAFB] font-mono"
            >
              <option value={1}>1×1</option>
              <option value={2}>2×2</option>
              <option value={3}>3×3</option>
              <option value={4}>4×4</option>
            </select>
          </div>
        </div>

        {/* Sliders de Color y Efecto Glow */}
        <div className="space-y-2.5 pt-2 border-t border-[#1F2937]">
          <div className="grid grid-cols-2 gap-3">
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
            <label className="block text-[11px] text-[#9CA3AF]">
              Brillo Glow ({adjustments.glowBoost}%)
              <input
                type="range"
                min={0}
                max={100}
                value={adjustments.glowBoost}
                onChange={(e) =>
                  setAdjustments((prev) => ({ ...prev, glowBoost: Number(e.target.value) }))
                }
                className="w-full mt-1 accent-[#F97316]"
              />
            </label>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <label className="flex items-center gap-2 text-xs text-[#D1D5DB] cursor-pointer">
              <input
                type="checkbox"
                checked={adjustments.blackToAlphaGlow}
                onChange={(e) =>
                  setAdjustments((prev) => ({ ...prev, blackToAlphaGlow: e.target.checked }))
                }
                className="accent-[#F97316]"
              />
              Fondo Negro → Alfa Glow (Animados)
            </label>

            <div className="flex items-center gap-2">
              <input
                type="color"
                value={adjustments.tintHex}
                onChange={(e) =>
                  setAdjustments((prev) => ({ ...prev, tintHex: e.target.value }))
                }
                className="w-6 h-6 bg-transparent border border-[#374151] rounded cursor-pointer"
                title="Color de tinte"
              />
              <input
                type="range"
                min={0}
                max={100}
                value={adjustments.tintStrength}
                onChange={(e) =>
                  setAdjustments((prev) => ({ ...prev, tintStrength: Number(e.target.value) }))
                }
                className="w-20 accent-[#F97316]"
                title="Intensidad del tinte"
              />
            </div>
          </div>
        </div>

        {/* Slot T6 a Reemplazar y Nombre del Archivo .iwi */}
        <div className="space-y-2 pt-2 border-t border-[#1F2937]">
          <label className="block text-xs font-medium text-[#D1D5DB]">
            Slot de {gameScope === 'MP' ? 'Multijugador (MP)' : 'Zombies (ZM)'} a reemplazar
          </label>
          <select
            value={selectedSlot.id}
            onChange={(e) => handleSelectSlot(e.target.value)}
            className="w-full bg-[#0B0F17] border border-[#1F2937] rounded-md px-2.5 py-2 text-xs text-[#F9FAFB]"
          >
            {scopedSlots.map((slot) => (
              <option key={slot.id} value={slot.id}>
                {slot.label}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-[#9CA3AF] leading-relaxed">
            {selectedSlot.description} <span className="text-[#D1D5DB]">{selectedSlot.shaderBehavior}</span>
          </p>

          <div>
            <label className="block text-[11px] text-[#9CA3AF] mb-1">
              Nombre final .iwi (puedes pegar el hash exacto ~~-g...iwi de tu pack)
            </label>
            <input
              type="text"
              value={outputFileName}
              onChange={(e) => setOutputFileName(e.target.value)}
              placeholder="camo_afterlife_col.iwi"
              className="w-full bg-[#0B0F17] border border-[#1F2937] rounded-md px-2.5 py-1.5 text-xs font-mono text-[#F9FAFB]"
            />
          </div>
        </div>
      </section>

      {/* Columna Derecha: Vista Previa en Vivo, Exportación e Instrucciones */}
      <section className="lg:col-span-7 bg-[#111827] border border-[#1F2937] rounded-lg p-5 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1F2937] pb-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRightTab('PREVIEW')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                rightTab === 'PREVIEW'
                  ? 'bg-[#1F2937] text-[#F9FAFB]'
                  : 'text-[#9CA3AF] hover:text-[#F9FAFB]'
              }`}
            >
              Vista Previa y Exportar
            </button>
            <button
              type="button"
              onClick={() => setRightTab('GUIDE')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                rightTab === 'GUIDE'
                  ? 'bg-[#1F2937] text-[#F9FAFB]'
                  : 'text-[#9CA3AF] hover:text-[#F9FAFB]'
              }`}
            >
              Instrucciones (Estéticos, Animados y Fotos)
            </button>
          </div>

          {rightTab === 'PREVIEW' && (
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'ANIMATED_SHADER', label: 'Animado UV' },
                  { id: 'WEAPON_SILHOUETTE', label: 'Sobre Arma' },
                  { id: 'TEXTURE', label: 'Textura 2D' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPreviewMode(m.id)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded border transition-colors cursor-pointer ${
                    previewMode === m.id
                      ? 'border-[#F97316] text-[#F97316] bg-[#0B0F17]'
                      : 'border-[#1F2937] text-[#9CA3AF] bg-[#0B0F17] hover:text-[#F9FAFB]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {rightTab === 'PREVIEW' ? (
          <>
            <div className="bg-[#0B0F17] border border-[#1F2937] rounded-md p-3 flex flex-col items-center">
              <canvas
                ref={previewCanvasRef}
                width={520}
                height={300}
                className="w-full max-w-[520px] h-[260px] sm:h-[300px] rounded border border-[#1F2937]"
              />
              <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3 pt-3 border-t border-[#1F2937] text-xs">
                <div>
                  <div className="text-[11px] text-[#9CA3AF]">Cabecera</div>
                  <div className="font-mono text-[#F9FAFB] tabular-nums">
                    {iwiHeaderCheck.valid
                      ? `${iwiHeaderCheck.magic} v${iwiHeaderCheck.version} (0x1B)`
                      : 'Inválida'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#9CA3AF]">Formato</div>
                  <div className="font-mono text-[#F9FAFB] tabular-nums">
                    {iwiResult.format} (0x{iwiResult.formatCode.toString(16).toUpperCase().padStart(2, '0')})
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#9CA3AF]">Mipmaps</div>
                  <div className="font-mono text-[#F9FAFB] tabular-nums">
                    {iwiResult.width}×{iwiResult.height} ({iwiResult.mipMapCount} mips)
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#9CA3AF]">Peso .iwi</div>
                  <div className="font-mono text-[#F9FAFB] tabular-nums">
                    {(iwiResult.totalBytes / 1024).toFixed(1)} KB
                  </div>
                </div>
              </div>
            </div>

            {/* Botones de Exportación */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={handleDownloadIwi}
                className="px-4 py-2.5 text-xs font-semibold bg-[#F97316] hover:bg-[#EA580C] text-[#0B0F17] rounded-md transition-colors cursor-pointer"
              >
                Descargar .iwi Real
              </button>
              <button
                type="button"
                onClick={handleExportToImagesFolder}
                className="px-4 py-2.5 text-xs font-medium bg-[#1F2937] hover:bg-[#374151] text-[#F9FAFB] rounded-md transition-colors cursor-pointer"
              >
                Guardar en carpeta images/
              </button>
              <button
                type="button"
                onClick={handleDownloadCamoZip}
                className="px-4 py-2.5 text-xs font-medium bg-[#0B0F17] hover:bg-[#161E2E] text-[#F9FAFB] border border-[#374151] rounded-md transition-colors cursor-pointer"
              >
                Exportar Mod Camo (.zip)
              </button>
            </div>

            {/* Resumen de Rutas */}
            <div className="bg-[#0B0F17] border border-[#1F2937] rounded-md p-3.5 text-xs space-y-1.5 text-[#9CA3AF]">
              <div className="text-[#F9FAFB] font-medium">
                Rutas de instalación listas (no causan opcode 83):
              </div>
              <div className="font-mono text-[11px] text-[#D1D5DB] break-all">
                Android (T6Requiem): t6r/data/images/{iwiResult.fileName}
              </div>
              <div className="font-mono text-[11px] text-[#D1D5DB] break-all">
                PC (Plutonium T6): %localappdata%\Plutonium\storage\t6\images\{iwiResult.fileName}
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-4">
            {CAMO_INSTRUCTIONS_GUIDE.map((section) => (
              <div
                key={section.title}
                className="bg-[#0B0F17] border border-[#1F2937] rounded-md p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[#F9FAFB]">{section.title}</h3>
                  <span className="text-[10px] font-mono text-[#F97316] shrink-0">
                    {section.tag}
                  </span>
                </div>
                <ol className="space-y-1.5 list-decimal list-inside text-xs text-[#D1D5DB] leading-relaxed">
                  {section.steps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
