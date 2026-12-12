import React from 'react';
import { Award, Code2, Cpu, HeartHandshake, Layers, ShieldCheck } from 'lucide-react';

export const CreditsPanel: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Main Creator & Free Use Banner */}
      <div className="p-6 bg-[#111827] border border-[#F97316]/40 rounded-xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#F97316]">
              <Award className="w-4 h-4" />
              <span>Créditos y Licencia</span>
            </div>
            <h2 className="text-2xl font-bold text-[#F9FAFB]">T6 GSC Studio &amp; Custom Camos</h2>
            <p className="text-sm text-[#9CA3AF]">
              Estudio completo para crear, validar, compilar mod menús GSC y diseñar camuflajes{' '}
              <code className="text-[#E5E7EB]">.iwi</code> para Call of Duty: Black Ops 2.
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#16A34A]/15 text-[#4ADE80] border border-[#16A34A]/40 rounded-md">
            <HeartHandshake className="w-4 h-4" />
            Software de Libre Uso
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="p-4 bg-[#0B0F17] border border-[#1F2937] rounded-lg space-y-1.5">
            <div className="text-xs font-mono uppercase tracking-wider text-[#38BDF8]">
              Creador / Dirección del Proyecto
            </div>
            <div className="text-lg font-bold text-[#F9FAFB]">NeroMT</div>
            <p className="text-xs text-[#9CA3AF] leading-relaxed">
              Concepto original, enfoque en Multijugador y Zombies, soporte para archivos grandes (.txt / carpeta{' '}
              <code className="text-[#E5E7EB]">maps</code>), flujo para T6Requiem 2.4.1 / Plutonium T6 y estudio de camos
              offline.
            </p>
          </div>

          <div className="p-4 bg-[#0B0F17] border border-[#1F2937] rounded-lg space-y-1.5">
            <div className="text-xs font-mono uppercase tracking-wider text-[#4ADE80]">
              Licencia de Libre Uso
            </div>
            <div className="text-lg font-bold text-[#F9FAFB]">100% Gratuito y Abierto</div>
            <p className="text-xs text-[#9CA3AF] leading-relaxed">
              Esta herramienta es de libre uso para toda la comunidad. Puedes importar, compilar y exportar mod menús o
              custom camos libremente para partidas privadas y locales sin cuentas ni suscripciones.
            </p>
          </div>
        </div>
      </div>

      {/* GSC Studio & Ecosystem Credits */}
      <div className="p-6 bg-[#111827] border border-[#1F2937] rounded-xl space-y-4">
        <h3 className="text-base font-semibold text-[#F9FAFB]">
          Créditos del GSC Estudio y Ecosistema T6
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 bg-[#0B0F17] border border-[#1F2937] rounded-lg space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F9FAFB]">
              <Cpu className="w-4 h-4 text-[#38BDF8]" />
              <span>xensik / gsc-tool</span>
            </div>
            <p className="text-xs text-[#9CA3AF] leading-relaxed">
              Motor oficial de compilación, descompilación y desensamblado de bytecode{' '}
              <code className="text-[#E5E7EB]">GSC_OBJ v6</code> para Black Ops 2 (T6 PC), integrado tanto en el
              servidor web como en el proyecto Android NDK (licencia GNU GPLv3).
            </p>
          </div>

          <div className="p-4 bg-[#0B0F17] border border-[#1F2937] rounded-lg space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F9FAFB]">
              <Code2 className="w-4 h-4 text-[#F97316]" />
              <span>GSC Studio (iMCSx)</span>
            </div>
            <p className="text-xs text-[#9CA3AF] leading-relaxed">
              Referencia clásica del entorno de edición GSC y estructura de mod menús por carpeta{' '}
              <code className="text-[#E5E7EB]">maps/</code> en Call of Duty: Black Ops 2.
            </p>
          </div>

          <div className="p-4 bg-[#0B0F17] border border-[#1F2937] rounded-lg space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F9FAFB]">
              <Layers className="w-4 h-4 text-[#A78BFA]" />
              <span>Plutonium Camos &amp; Formato .iwi</span>
            </div>
            <p className="text-xs text-[#9CA3AF] leading-relaxed">
              Referencia de estructura multi-capa <code className="text-[#E5E7EB]">.iwi</code> v27 (
              <code className="text-[#E5E7EB]">0x1B</code> DXT1/DXT5), slots oficiales de camuflajes de BO2 y modos{' '}
              <em>Obra estática</em> / <em>Obra en movimiento</em>.
            </p>
          </div>

          <div className="p-4 bg-[#0B0F17] border border-[#1F2937] rounded-lg space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F9FAFB]">
              <ShieldCheck className="w-4 h-4 text-[#4ADE80]" />
              <span>Plutonium T6 &amp; T6Requiem 2.4.1</span>
            </div>
            <p className="text-xs text-[#9CA3AF] leading-relaxed">
              Rutas compatibles de carga desde almacenamiento (<code className="text-[#E5E7EB]">scripts/mp</code>,{' '}
              <code className="text-[#E5E7EB]">scripts/zm</code> e <code className="text-[#E5E7EB]">images/</code>) y
              prevención de conflictos base (<code className="text-[#E5E7EB]">opcode 83</code>).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
