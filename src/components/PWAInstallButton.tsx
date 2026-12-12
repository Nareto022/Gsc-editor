import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#F9FAFB] bg-[#1F2937] hover:bg-[#374151] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        title="Instalar aplicación para usar sin Internet"
      >
        <Download className="w-3.5 h-3.5 text-[#38BDF8]" />
        Instalar Offline
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#F9FAFB] bg-[#1F2937] hover:bg-[#374151] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Instalar en iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-sm rounded-lg bg-[#111827] border border-[#1F2937] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#F9FAFB]">
                Instalar para usar sin Internet
              </h3>
              <p className="text-xs text-[#D1D5DB] leading-relaxed">
                1. Toca el botón <strong>Compartir</strong> en la barra de Safari.<br />
                2. Desplázate y elige <strong>Agregar a inicio</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 text-xs font-medium bg-[#F97316] text-[#0B0F17] rounded-md cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
