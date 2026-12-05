"use client";

import React from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { EnrolledSubject } from "@/domain/types";
import { evaluateUCuencaSubject } from "@/domain/ucuenca-rules";
import { CycleMonteCarloSummary } from "@/engine/monte-carlo";
import {
  GlobalGradeSummary,
  RegularityAndGratuityReport,
} from "@/engine/curriculum-graph";
import { CycleNeuroDashboard } from "@/engine/neuro-advisor";

interface OverviewTabProps {
  subjects: EnrolledSubject[];
  mcSummary: CycleMonteCarloSummary;
  regularityReport: RegularityAndGratuityReport;
  globalGradeSummary: GlobalGradeSummary;
  neuroDashboard: CycleNeuroDashboard;
  onSelectSubjectToEdit: (subjectId: string) => void;
  onGoToTab: (tab: "materias" | "malla" | "neuro") => void;
}

/** Anillo SVG limpio y visual para porcentajes */
function CircularRing({
  value,
  size = 68,
  stroke = 7,
  color = "#002856",
  label,
  displayText,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  label?: string;
  displayText?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, value));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="#e2e8f0"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-sm font-extrabold leading-none text-slate-900">
          {displayText ?? `${Math.round(clamped)}%`}
        </span>
        {label && (
          <span className="mt-0.5 text-[9px] font-semibold uppercase text-slate-500">
            {label}
          </span>
        )}
      </div>
    </div>
  );
}

export function OverviewTab({
  subjects,
  mcSummary,
  regularityReport,
  globalGradeSummary,
  neuroDashboard,
  onSelectSubjectToEdit,
  onGoToTab,
}: OverviewTabProps) {
  const mcById = new Map(
    mcSummary.subjectResults.map((r) => [r.subjectId, r])
  );

  return (
    <div className="space-y-6">
      {/* Indicadores Visuales Superiores */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* KPI 1: Probabilidad Real del Ciclo (correlacionada, solo sobre materias con notas) */}
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          {mcSummary.subjectsWithGradesCount === 0 ? (
            <>
              <CircularRing
                value={0}
                color="#94a3b8"
                displayText="—"
                label="Sin notas"
              />
              <div>
                <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Pasar Todo Directo
                </div>
                <div className="mt-0.5 text-sm font-bold text-slate-700">
                  Sin notas registradas
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Ingresa al menos 1 nota para calcular tu proyección real.
                </p>
              </div>
            </>
          ) : (
            <>
              <CircularRing
                value={mcSummary.probCleanSweepAllDirect}
                color={
                  mcSummary.probCleanSweepAllDirect >= 60
                    ? "#0f766e"
                    : mcSummary.probCleanSweepAllDirect >= 30
                    ? "#002856"
                    : "#C8102E"
                }
                label="Directo"
              />
              <div>
                <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Pasar Todo Directo
                </div>
                <div className="mt-0.5 text-sm font-bold text-[#002856]">
                  {mcSummary.probPassAllIncludingSuspension}% contando Suspensión
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  {mcSummary.subjectsWithoutGradesCount > 0
                    ? `Calculado sobre ${mcSummary.subjectsWithGradesCount} de ${mcSummary.totalSubjects} materias con notas`
                    : `Basado en ${mcSummary.subjectsWithGradesCount} materias (correlación real)`}
                </p>
              </div>
            </>
          )}
        </div>

        {/* KPI 2: Avance Curricular */}
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <CircularRing
            value={regularityReport.progressPercentage}
            color="#002856"
            label="Malla"
          />
          <div>
            <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Proyección Ciclo
            </div>
            <div className="mt-0.5 text-lg font-extrabold text-[#002856]">
              {mcSummary.subjectsWithGradesCount > 0 ? (
                <>
                  {mcSummary.expectedSubjectsPassed} /{" "}
                  {mcSummary.subjectsWithGradesCount}{" "}
                  <span className="text-xs font-semibold text-slate-500">
                    {mcSummary.subjectsWithoutGradesCount > 0
                      ? "con notas"
                      : "materias"}
                  </span>
                </>
              ) : (
                <span className="text-sm font-bold text-slate-600">
                  {mcSummary.totalSubjects} inscritas
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {regularityReport.approvedCredits} de{" "}
              {regularityReport.careerTotalCredits} créditos ·{" "}
              {globalGradeSummary.weightedAverage100 !== null ? (
                <strong className="text-[#002856]">
                  Global: {globalGradeSummary.weightedAverage100}/100
                </strong>
              ) : (
                "Sin notas previas"
              )}
            </p>
          </div>
        </div>

        {/* KPI 3: Regularidad y Gratuidad */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Condición Académica
            </span>
            <CheckCircle2
              className={`h-4 w-4 ${
                regularityReport.isRegularStudent
                  ? "text-emerald-600"
                  : "text-amber-600"
              }`}
            />
          </div>
          <div className="mt-1.5 text-base font-extrabold text-[#002856]">
            {regularityReport.isRegularStudent
              ? "Estudiante Regular (≥60%)"
              : "Carga Menor al 60%"}
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-[#002856]"
              style={{
                width: `${Math.min(
                  100,
                  Math.round(regularityReport.regularityRatio * 100)
                )}%`,
              }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Inscritos: <strong>{regularityReport.enrolledCredits} créd.</strong>{" "}
            (mín. {regularityReport.minCreditsNeededForRegular}) · Margen
            gratuidad: {regularityReport.remainingCreditsMarginBeforeGratuityLoss} créd.
          </p>
        </div>

        {/* KPI 4: Carga Cognitiva Semanal */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Carga Semanal de Estudio
            </span>
            <Clock className="h-4 w-4 text-[#002856]" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-[#002856]">
              {neuroDashboard.weeklyCognitiveLoadScore}%
            </span>
            <span className="text-xs font-semibold text-slate-600">
              {neuroDashboard.cognitiveLoadStatus === "riesgo-saturacion"
                ? "Alta Densidad"
                : neuroDashboard.cognitiveLoadStatus === "alta-exigencia"
                ? "Exigencia Media-Alta"
                : "Carga Equilibrada"}
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full ${
                neuroDashboard.weeklyCognitiveLoadScore >= 80
                  ? "bg-[#C8102E]"
                  : "bg-[#002856]"
              }`}
              style={{ width: `${neuroDashboard.weeklyCognitiveLoadScore}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Calculada según créditos y dificultad de materias
          </p>
        </div>
      </div>

      {/* Cinta de Enfoque Recomendado Hoy */}
      {neuroDashboard.priorityNext90MinBlock && (
        <div className="flex flex-col justify-between gap-4 rounded-2xl border-l-8 border-l-[#002856] border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center">
          <div>
            <span className="inline-block rounded bg-[#002856]/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#002856]">
              Prioridad de Estudio Hoy
            </span>
            <h2 className="mt-1 text-lg font-extrabold text-slate-900">
              Dedica tu próximo bloque a:{" "}
              <span className="text-[#002856] underline decoration-[#C8102E] decoration-2 underline-offset-4">
                {neuroDashboard.priorityNext90MinBlock.subjectName}
              </span>
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              {neuroDashboard.priorityNext90MinBlock.reason}
            </p>
          </div>
          <button
            onClick={() => onGoToTab("neuro")}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#002856] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#003b7a]"
          >
            Abrir Temporizador de Estudio
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Tarjetas Visuales de Materias (25 · 20 · 25 · 30) */}
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-[#002856]">
              Estado Visual de tus Materias (25 Aprov. I · 20 Interciclo · 25 Aprov. II · 30 Final)
            </h3>
            <p className="text-xs text-slate-500">
              Toca cualquier materia para editar libremente deberes, pruebas o
              talleres y simular cuánto necesitas para llegar a 60.
            </p>
          </div>
          <button
            onClick={() => onGoToTab("materias")}
            className="rounded-xl border border-[#002856]/25 bg-white px-3.5 py-2 text-xs font-bold text-[#002856] shadow-sm transition hover:bg-[#002856] hover:text-white"
          >
            Editar Rubros y Notas
          </button>
        </div>

        {subjects.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-sm font-medium text-slate-600">
              Aún no tienes materias inscritas en tu ciclo.
            </p>
            <button
              onClick={() => onGoToTab("malla")}
              className="mt-3 rounded-xl bg-[#002856] px-4 py-2 text-xs font-bold text-white hover:bg-[#003b7a]"
            >
              Seleccionar Materias desde la Malla
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {subjects.map((subj) => {
              const ev = evaluateUCuencaSubject(subj);
              const mc = mcById.get(subj.id);
              const hasGrades = mc ? mc.dataConfidence !== "sin-datos" : false;
              const probDirect = mc?.probPassDirect ?? 0;

              const confidenceLabels = {
                "sin-datos": "Sin notas",
                preliminar: "Conf. preliminar",
                media: "Conf. media",
                alta: "Conf. alta",
              } as const;

              const isCritical =
                (hasGrades && probDirect < 45) || subj.attemptNumber > 1;
              const ringColor = !hasGrades
                ? "#94a3b8"
                : probDirect >= 65
                ? "#0f766e"
                : probDirect >= 40
                ? "#002856"
                : "#C8102E";

              return (
                <div
                  key={subj.id}
                  onClick={() => onSelectSubjectToEdit(subj.id)}
                  className={`group cursor-pointer rounded-2xl border border-slate-200 border-l-4 bg-white p-5 shadow-sm transition hover:shadow-md ${
                    isCritical ? "border-l-[#C8102E]" : "border-l-[#002856]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-[#002856]">
                          {subj.subjectCode}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500">
                          Ciclo {subj.cycle} · {subj.credits} créd.
                        </span>
                        {subj.attemptNumber > 1 && (
                          <span className="inline-flex items-center gap-1 rounded bg-[#C8102E]/10 px-2 py-0.5 text-[11px] font-bold text-[#C8102E]">
                            <AlertTriangle className="h-3 w-3" />
                            {subj.attemptNumber}ª Matrícula
                          </span>
                        )}
                      </div>
                      <h4 className="mt-1.5 text-base font-extrabold text-slate-900 group-hover:text-[#002856]">
                        {subj.name}
                      </h4>
                      <p className="mt-0.5 text-xs font-medium text-slate-500">
                        {ev.stateLabel}
                      </p>
                    </div>

                    <div className="shrink-0 text-center">
                      <CircularRing
                        value={hasGrades ? probDirect : 0}
                        size={62}
                        stroke={6}
                        color={ringColor}
                        displayText={hasGrades ? undefined : "—"}
                      />
                      <div className="mt-1 text-[10px] font-bold text-slate-500">
                        {hasGrades ? "Pasar directo" : "Sin notas"}
                      </div>
                    </div>
                  </div>

                  {/* Barra Visual Directa hacia la Meta de 60 / 100 Puntos */}
                  <div className="mt-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                      <span className="font-semibold text-slate-700">
                        Acumulado:{" "}
                        <strong className="text-sm font-extrabold text-[#002856]">
                          {ev.currentTotalEarned} / 100 pts
                        </strong>
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                          ev.pointsMissingFor60 === 0
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-[#002856]/10 text-[#002856]"
                        }`}
                      >
                        {ev.pointsMissingFor60 === 0
                          ? "¡Meta de 60 pts alcanzada!"
                          : `Te faltan ${ev.pointsMissingFor60} pts para los 60`}
                      </span>
                    </div>

                    {/* Barra sobre 100 con línea clara en 60 puntos */}
                    <div className="relative h-4 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full transition-all ${
                          ev.currentTotalEarned >= 60
                            ? "bg-emerald-600"
                            : "bg-[#002856]"
                        }`}
                        style={{
                          width: `${Math.min(100, ev.currentTotalEarned)}%`,
                        }}
                      />
                      {/* Línea divisoria exacta en 60 puntos (Aprobación UCuenca) */}
                      <div
                        style={{ left: "60%" }}
                        className="absolute top-0 h-full w-1 bg-[#C8102E]"
                        title="Meta para pasar: 60 puntos de 100"
                      />
                    </div>
                    <div className="relative h-3.5 text-[10px] font-bold text-slate-400">
                      <span className="absolute left-0">0</span>
                      <span
                        style={{ left: "60%" }}
                        className="absolute -translate-x-1/2 font-extrabold text-[#C8102E]"
                      >
                        ▲ Meta 60 pts (Pasar)
                      </span>
                      <span className="absolute right-0">100 pts</span>
                    </div>

                    {/* Resumen compacto de los 4 bloques que suman 100 */}
                    <div className="grid grid-cols-4 gap-1.5 pt-1 text-center text-[11px]">
                      <div className="rounded-lg bg-slate-50 py-1 ring-1 ring-slate-200">
                        <span className="block text-[9px] uppercase text-slate-400">
                          Aprov. 1
                        </span>
                        <strong className="text-[#002856]">
                          {ev.aprov1.earnedPoints}/25
                        </strong>
                      </div>
                      <div className="rounded-lg bg-slate-50 py-1 ring-1 ring-slate-200">
                        <span className="block text-[9px] uppercase text-slate-400">
                          Interciclo
                        </span>
                        <strong className="text-[#002856]">
                          {ev.intercicloGraded ? ev.intercicloEarned : "—"}/20
                        </strong>
                      </div>
                      <div className="rounded-lg bg-slate-50 py-1 ring-1 ring-slate-200">
                        <span className="block text-[9px] uppercase text-slate-400">
                          Aprov. 2
                        </span>
                        <strong className="text-[#002856]">
                          {ev.aprov2.earnedPoints}/25
                        </strong>
                      </div>
                      <div className="rounded-lg bg-slate-50 py-1 ring-1 ring-slate-200">
                        <span className="block text-[9px] uppercase text-slate-400">
                          Final
                        </span>
                        <strong className="text-[#002856]">
                          {ev.suspensionEarned ??
                            (ev.finalEarned !== null ? ev.finalEarned : "—")}
                          /30
                        </strong>
                      </div>
                    </div>
                  </div>

                  {mc && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-600">
                      {hasGrades ? (
                        <span className="flex flex-wrap items-center gap-1.5">
                          <span>
                            Nota realista:{" "}
                            <strong className="text-[#002856]">
                              {mc.percentile50Realistic} pts
                            </strong>{" "}
                            ({mc.percentile10Critical}–{mc.percentile90Optimistic})
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                            {confidenceLabels[mc.dataConfidence]}
                          </span>
                        </span>
                      ) : (
                        <span className="text-slate-400">
                          Ingresa al menos 1 nota para proyectar tu cierre
                        </span>
                      )}
                      <span className="font-bold text-[#002856] group-hover:underline">
                        Editar notas →
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
