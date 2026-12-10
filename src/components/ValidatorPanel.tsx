import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, ArrowUpRight, RefreshCw } from 'lucide-react';
import type { GscValidationReport, ValidationIssue } from '../engine/gsc/validator';

interface ValidatorPanelProps {
  reportsByFile: Record<string, GscValidationReport>;
  onJumpToIssue: (issue: ValidationIssue) => void;
  onRevalidate: () => void;
}

export const ValidatorPanel: React.FC<ValidatorPanelProps> = ({
  reportsByFile,
  onJumpToIssue,
  onRevalidate,
}) => {
  const reports = Object.values(reportsByFile);
  const allIssues = reports.flatMap((r) => r.issues);
  const totalErrors = reports.reduce((acc, r) => acc + r.errorCount, 0);
  const totalWarnings = reports.reduce((acc, r) => acc + r.warningCount, 0);
  const totalFunctions = reports.reduce((acc, r) => acc + r.parseResult.functions.length, 0);
  const totalIncludes = reports.reduce((acc, r) => acc + r.parseResult.includes.length, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#F9FAFB]">Diagnóstico GSC (T6)</h2>
          <p className="text-xs text-[#9CA3AF] mt-1 font-mono tabular-nums">
            {totalFunctions} funciones declaradas · {totalIncludes} directivas #include analizadas
          </p>
        </div>

        <button
          type="button"
          onClick={onRevalidate}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#0B0F17] bg-[#F97316] hover:bg-[#EA580C] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Revalidar proyecto
        </button>
      </div>

      {/* Summary grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 bg-[#111827] border border-[#1F2937] rounded-lg">
          <div className="text-xs text-[#9CA3AF]">Errores bloqueantes</div>
          <div
            className={`text-2xl font-semibold mt-1 tabular-nums ${
              totalErrors > 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
            }`}
          >
            {totalErrors}
          </div>
        </div>
        <div className="p-4 bg-[#111827] border border-[#1F2937] rounded-lg">
          <div className="text-xs text-[#9CA3AF]">Advertencias T6</div>
          <div
            className={`text-2xl font-semibold mt-1 tabular-nums ${
              totalWarnings > 0 ? 'text-[#D97706]' : 'text-[#E5E7EB]'
            }`}
          >
            {totalWarnings}
          </div>
        </div>
        <div className="p-4 bg-[#111827] border border-[#1F2937] rounded-lg">
          <div className="text-xs text-[#9CA3AF]">Funciones del proyecto</div>
          <div className="text-2xl font-semibold text-[#E5E7EB] mt-1 tabular-nums">{totalFunctions}</div>
        </div>
        <div className="p-4 bg-[#111827] border border-[#1F2937] rounded-lg">
          <div className="text-xs text-[#9CA3AF]">Directivas #include</div>
          <div className="text-2xl font-semibold text-[#E5E7EB] mt-1 tabular-nums">{totalIncludes}</div>
        </div>
      </div>

      {allIssues.length === 0 ? (
        <div className="p-10 bg-[#111827] border border-[#1F2937] rounded-lg text-center space-y-2">
          <CheckCircle2 className="w-10 h-10 text-[#16A34A] mx-auto" />
          <div className="text-base font-medium text-[#F9FAFB]">
            Sin errores sintácticos ni referencias rotas
          </div>
          <p className="text-sm text-[#9CA3AF]">
            Llaves balanceadas, puntos y coma correctos e #includes verificados para Plutonium T6.
          </p>
        </div>
      ) : (
        <div className="bg-[#111827] border border-[#1F2937] rounded-lg divide-y divide-[#1F2937]">
          {allIssues.map((issue, idx) => {
            const isErr = issue.severity === 'ERROR';
            return (
              <button
                key={`${issue.fileName}-${issue.line}-${issue.column}-${idx}`}
                type="button"
                onClick={() => onJumpToIssue(issue)}
                className="w-full text-left p-4 hover:bg-[#1F2937]/50 transition-colors flex items-start justify-between gap-4 cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  {isErr ? (
                    <AlertCircle className="w-4 h-4 text-[#DC2626] mt-0.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-[#D97706] mt-0.5 shrink-0" />
                  )}
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
                      <span className={isErr ? 'text-[#F87171] font-semibold' : 'text-[#FBBF24] font-semibold'}>
                        {isErr ? 'ERROR' : 'AVISO'}
                      </span>
                      <span aria-hidden="true" className="text-[#4B5563]">·</span>
                      <span className="text-[#E5E7EB]">{issue.fileName}</span>
                      <span aria-hidden="true" className="text-[#4B5563]">·</span>
                      <span className="text-[#38BDF8]">
                        Línea {issue.line}, Col {issue.column}
                      </span>
                    </div>
                    <div className="text-sm text-[#F9FAFB]">{issue.message}</div>
                    {issue.suggestion && (
                      <div className="text-xs text-[#9CA3AF]">Sugerencia: {issue.suggestion}</div>
                    )}
                  </div>
                </div>

                <span className="inline-flex items-center gap-1 text-xs text-[#38BDF8] whitespace-nowrap shrink-0">
                  Ir al código
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
