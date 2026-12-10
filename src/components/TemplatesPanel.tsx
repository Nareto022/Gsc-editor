import React from 'react';
import {
  createOpcode83BrokenExample,
  createT6RequiemExampleTemplate,
  getAllTemplates,
  type T6MenuTemplate,
} from '../engine/gsc/templates';

interface TemplatesPanelProps {
  onLoadTemplate: (template: T6MenuTemplate) => void;
  onTestInValidator: (template: T6MenuTemplate) => void;
}

export const TemplatesPanel: React.FC<TemplatesPanelProps> = ({
  onLoadTemplate,
  onTestInValidator,
}) => {
  const templates = getAllTemplates();
  const brokenDemo = createOpcode83BrokenExample();
  const safeExample = createT6RequiemExampleTemplate();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-[#F9FAFB]">Plantillas y Ejemplos T6</h2>
        <p className="text-xs text-[#9CA3AF] mt-1">
          Bases multi-archivo y ejemplo listo para partidas privadas, bots, Zombies o T6Requiem 2.4.1.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {templates.map((tpl) => (
          <div
            key={tpl.id}
            className="flex flex-col justify-between p-6 bg-[#111827] border border-[#1F2937] rounded-lg space-y-5"
          >
            <div className="space-y-3">
              <div className="text-xs font-mono text-[#38BDF8]">
                {tpl.project.gameMode === 'MULTIPLAYER' ? 'Multiplayer / Bots' : 'Zombies'} ·{' '}
                {tpl.project.files.length} {tpl.project.files.length === 1 ? 'archivo' : 'archivos'}
              </div>
              <h3 className="text-lg font-semibold text-[#F9FAFB]">{tpl.title}</h3>
              <p className="text-sm text-[#D1D5DB] leading-relaxed">{tpl.subtitle}</p>

              <div className="pt-2 border-t border-[#1F2937] space-y-1.5 text-xs">
                <div className="text-[#9CA3AF]">
                  <span className="text-[#E5E7EB] font-medium">Controles:</span> {tpl.controlsSummary}
                </div>
                <div className="text-[#9CA3AF] font-mono">
                  <span className="text-[#E5E7EB] font-sans font-medium">Archivos:</span>{' '}
                  {tpl.project.files.map((f) => f.name).join(' · ')}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onLoadTemplate(tpl)}
              className="w-full px-4 py-2.5 text-xs font-medium text-[#0B0F17] bg-[#F97316] hover:bg-[#EA580C] rounded-md transition-colors cursor-pointer"
            >
              Cargar plantilla en el editor
            </button>
          </div>
        ))}
      </div>

      {/* Interactive T6Requiem 2.4.1 Opcode 83 example */}
      <div className="p-6 bg-[#111827] border border-[#F59E0B]/40 rounded-lg space-y-4">
        <div className="space-y-1">
          <div className="text-xs font-mono text-[#F59E0B]">
            Ejemplo Diagnóstico · T6Requiem 2.4.1 (Android)
          </div>
          <h3 className="text-base font-semibold text-[#F9FAFB]">
            Ejemplo práctico: Cómo evitar «unhandled error for opcode 83»
          </h3>
          <p className="text-xs text-[#D1D5DB] leading-relaxed">
            Carga el ejemplo con fallos para ver cómo el Validador detecta conflictos de{' '}
            <span className="font-mono text-[#FCA5A5]">_hud_util.gsc</span>, directivas{' '}
            <span className="font-mono text-[#FDE68A]">#using_animtree</span> o condiciones{' '}
            <span className="font-mono text-[#FDE68A]">||</span> largas, o carga directamente la versión segura lista para{' '}
            <span className="font-mono text-[#38BDF8]">gsc-tool -m comp -g t6 -s pc</span>.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-[#0B0F17] border border-[#1F2937] rounded-md p-3">
          <div>
            <div className="font-medium text-[#F9FAFB]">1. Nombre propio</div>
            <div className="text-[#9CA3AF] mt-0.5 font-mono">t6r_ejemplo_menu.gsc (no _hud_util.gsc)</div>
          </div>
          <div>
            <div className="font-medium text-[#F9FAFB]">2. Compilar en Termux</div>
            <div className="text-[#38BDF8] mt-0.5 font-mono">gsc-tool -m comp -g t6 -s pc</div>
          </div>
          <div>
            <div className="font-medium text-[#F9FAFB]">3. Ruta e inicio limpio</div>
            <div className="text-[#9CA3AF] mt-0.5 font-mono">t6r/data/scripts/mp/ (sin fast_restart)</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onTestInValidator(brokenDemo)}
            className="px-4 py-2 text-xs font-medium text-[#FDE68A] bg-[#F59E0B]/15 hover:bg-[#F59E0B]/25 border border-[#F59E0B]/50 rounded-md transition-colors cursor-pointer"
          >
            Probar ejemplo con fallo (Opcode 83) en Validador
          </button>
          <button
            type="button"
            onClick={() => onLoadTemplate(safeExample)}
            className="px-4 py-2 text-xs font-medium text-[#0B0F17] bg-[#22C55E] hover:bg-[#16A34A] rounded-md transition-colors cursor-pointer"
          >
            Cargar ejemplo corregido (0 errores)
          </button>
        </div>
      </div>
    </div>
  );
};
