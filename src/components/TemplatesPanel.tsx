import React from 'react';
import { getAllTemplates, type T6MenuTemplate } from '../engine/gsc/templates';

interface TemplatesPanelProps {
  onLoadTemplate: (template: T6MenuTemplate) => void;
}

export const TemplatesPanel: React.FC<TemplatesPanelProps> = ({ onLoadTemplate }) => {
  const templates = getAllTemplates();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-[#F9FAFB]">Plantillas Mod Menú T6</h2>
        <p className="text-xs text-[#9CA3AF] mt-1">
          Bases multi-archivo listas para partidas privadas, bots o Zombies en Plutonium T6.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {templates.map((tpl) => (
          <div
            key={tpl.id}
            className="flex flex-col justify-between p-6 bg-[#111827] border border-[#1F2937] rounded-lg space-y-5"
          >
            <div className="space-y-3">
              <div className="text-xs font-mono text-[#38BDF8]">
                {tpl.project.gameMode === 'MULTIPLAYER' ? 'Multiplayer / Bots' : 'Zombies'} ·{' '}
                {tpl.project.files.length} archivos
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
    </div>
  );
};
