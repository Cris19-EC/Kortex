"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Lock,
  AlertTriangle,
  Unlock,
  Plus,
  GitBranch,
  ShieldAlert,
  Pencil,
  Trash2,
  Award,
} from "lucide-react";
import {
  CareerCurriculum,
  CognitiveProfile,
  CurriculumGradesMap,
  CurriculumHistoryMap,
  CurriculumSubject,
  CurriculumSubjectStatus,
  EnrolledSubject,
} from "@/domain/types";
import {
  GlobalGradeSummary,
  RegularityAndGratuityReport,
} from "@/engine/curriculum-graph";
import { instantiateEnrolledSubjectFromCurriculum } from "@/data/ciencias-quimicas-mallas";

interface CurriculumMapTabProps {
  curricula: CareerCurriculum[];
  activeCareer: CareerCurriculum;
  referenceCycle: number;
  history: CurriculumHistoryMap;
  curriculumGrades: CurriculumGradesMap;
  globalGradeSummary: GlobalGradeSummary;
  report: RegularityAndGratuityReport;
  enrolledSubjects: EnrolledSubject[];
  onChangeCareer: (careerId: string) => void;
  onChangeReferenceCycle: (cycle: number) => void;
  onUpdateSubjectHistory: (code: string, status: CurriculumSubjectStatus) => void;
  onUpdatePassedGrade: (code: string, grade: number | null) => void;
  onEnrollCourseFromMalla: (newSubj: EnrolledSubject) => void;
  onAddCustomCareerOrSubject: (
    mode: "new-career" | "add-subject" | "edit-subject" | "delete-subject",
    careerPayload?: CareerCurriculum,
    subjectPayload?: CurriculumSubject,
    targetCodeToEditOrDelete?: string
  ) => void;
}

const STATUS_LABELS: Record<CurriculumSubjectStatus, string> = {
  aprobada: "✓ Aprobada",
  cursando: "● Cursando ahora",
  reprobada_1: "✕ Reprobada 1 vez (2ª Mat.)",
  reprobada_2: "✕✕ Reprobada 2 veces (3ª Mat.)",
  pendiente: "○ Pendiente",
};

export function CurriculumMapTab({
  curricula,
  activeCareer,
  referenceCycle,
  history,
  curriculumGrades,
  globalGradeSummary,
  report,
  enrolledSubjects,
  onChangeCareer,
  onChangeReferenceCycle,
  onUpdateSubjectHistory,
  onUpdatePassedGrade,
  onEnrollCourseFromMalla,
  onAddCustomCareerOrSubject,
}: CurriculumMapTabProps) {
  const [showEditorModal, setShowEditorModal] = useState(false);
  const [editorMode, setEditorMode] = useState<
    "add-subject" | "edit-subject" | "new-career"
  >("add-subject");
  const [editingOriginalCode, setEditingOriginalCode] = useState<string>("");

  const [subjCode, setSubjCode] = useState("");
  const [subjName, setSubjName] = useState("");
  const [subjCycle, setSubjCycle] = useState(4);
  const [subjCredits, setSubjCredits] = useState(5);
  const [subjPrereqs, setSubjPrereqs] = useState("");
  const [subjCog, setSubjCog] = useState<CognitiveProfile>(
    "analitico-matematico"
  );

  const [careerName, setCareerName] = useState("");
  const [careerFaculty, setCareerFaculty] = useState(
    "Facultad de Ciencias Químicas"
  );
  const [careerCycles, setCareerCycles] = useState(10);

  const enrolledCodes = new Set(enrolledSubjects.map((s) => s.subjectCode));
  const nodeByCode = new Map(report.nodes.map((n) => [n.subject.code, n]));

  const cyclesList = Array.from(
    { length: activeCareer.totalCycles },
    (_, i) => i + 1
  );

  const openEditSubjectModal = (s: CurriculumSubject) => {
    setEditorMode("edit-subject");
    setEditingOriginalCode(s.code);
    setSubjCode(s.code);
    setSubjName(s.name);
    setSubjCycle(s.cycle);
    setSubjCredits(s.credits);
    setSubjPrereqs(s.prerequisites.join(", "));
    setSubjCog(s.cognitiveProfile);
    setShowEditorModal(true);
  };

  const handleSaveEditor = (e: React.FormEvent) => {
    e.preventDefault();
    if (editorMode === "new-career") {
      if (!careerName.trim()) return;
      const id = `car-${careerName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36).slice(-3)}`;
      onAddCustomCareerOrSubject("new-career", {
        id,
        name: careerName.trim(),
        faculty: careerFaculty.trim() || "Universidad de Cuenca",
        university: "Universidad de Cuenca",
        totalCycles: careerCycles,
        regularMinRatio: 0.6,
        gratuityMaxFailedRatio: 0.3,
        subjects: [],
      });
      setCareerName("");
      setShowEditorModal(false);
      return;
    }

    if (!subjName.trim()) return;
    const cleanCode =
      subjCode.trim() || `II-${subjCycle}0${Math.floor(1 + Math.random() * 9)}`;
    const prereqs = subjPrereqs
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);

    const payload: CurriculumSubject = {
      code: cleanCode,
      name: subjName.trim(),
      cycle: subjCycle,
      credits: subjCredits,
      hoursPerWeek: subjCredits * 2,
      prerequisites: prereqs,
      cognitiveProfile: subjCog,
      defaultUnits: [
        {
          unitNumber: 1,
          title: `Fundamentos de ${subjName.trim()}`,
          weeks: "Semanas 1 - 4",
          topics: ["Conceptos base"],
          difficulty: 4,
          examWeightHint: "medio",
        },
        {
          unitNumber: 2,
          title: "Modelado y problemas (Interciclo)",
          weeks: "Semanas 5 - 8",
          topics: ["Resolución analítica"],
          difficulty: 4,
          examWeightHint: "alto",
        },
        {
          unitNumber: 3,
          title: "Aplicaciones de ingeniería",
          weeks: "Semanas 9 - 12",
          topics: ["Casos prácticos"],
          difficulty: 4,
          examWeightHint: "alto",
        },
        {
          unitNumber: 4,
          title: "Integración Final",
          weeks: "Semanas 13 - 16",
          topics: ["Evaluación global"],
          difficulty: 5,
          examWeightHint: "alto",
        },
      ],
    };

    if (editorMode === "edit-subject") {
      onAddCustomCareerOrSubject(
        "edit-subject",
        undefined,
        payload,
        editingOriginalCode
      );
    } else {
      onAddCustomCareerOrSubject("add-subject", undefined, payload);
    }
    setShowEditorModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Selector Superior de Carrera y Ciclo */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Carrera UCuenca
            </label>
            <select
              value={activeCareer.id}
              onChange={(e) => onChangeCareer(e.target.value)}
              className="mt-1 rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-xs font-extrabold text-[#002856] focus:border-[#002856] focus:outline-none"
            >
              {curricula.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.faculty}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">
              Tu Ciclo de Referencia
            </label>
            <select
              value={referenceCycle}
              onChange={(e) => onChangeReferenceCycle(Number(e.target.value))}
              className="mt-1 rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-xs font-extrabold text-slate-900 focus:border-[#002856] focus:outline-none"
            >
              {cyclesList.map((cy) => (
                <option key={cy} value={cy}>
                  Nivel / Ciclo {cy}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          onClick={() => {
            setEditorMode("add-subject");
            setSubjCode("");
            setSubjName("");
            setSubjPrereqs("");
            setShowEditorModal(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#002856] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#003b7a]"
        >
          <Plus className="h-4 w-4" /> Agregar Materia / Carrera
        </button>
      </div>

      {/* Tarjeta de Promedio Global de Carrera (Notas de Materias Ya Aprobadas) */}
      <div className="rounded-2xl border-2 border-[#002856]/20 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-[#002856]" />
            <div>
              <h3 className="text-base font-extrabold text-[#002856]">
                Promedio Global de Carrera (Historial Académico)
              </h3>
              <p className="text-xs text-slate-500">
                Edita tu nota final (sobre 100) directamente en cualquier materia
                marcada como <strong className="text-emerald-700">Aprobada</strong>{" "}
                abajo en la malla.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#002856]/10 px-3 py-1 text-xs font-extrabold text-[#002856]">
            {globalGradeSummary.gradedPassedCount} de{" "}
            {globalGradeSummary.totalPassedCount} aprobadas con nota
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:col-span-7">
            <div className="rounded-xl bg-[#002856] p-3.5 text-white">
              <div className="text-[10px] font-bold uppercase tracking-wide text-sky-200">
                Global Ponderado (Créditos)
              </div>
              <div className="mt-1 text-2xl font-black">
                {globalGradeSummary.weightedAverage100 !== null
                  ? `${globalGradeSummary.weightedAverage100}`
                  : "—"}
                <span className="text-xs font-semibold text-sky-200"> / 100</span>
              </div>
              {globalGradeSummary.weightedAverage10 !== null && (
                <div className="mt-0.5 text-[11px] font-semibold text-sky-200">
                  Equivalente: {globalGradeSummary.weightedAverage10} / 10
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                Promedio Simple
              </div>
              <div className="mt-1 text-2xl font-black text-[#002856]">
                {globalGradeSummary.simpleAverage100 !== null
                  ? `${globalGradeSummary.simpleAverage100}`
                  : "—"}
                <span className="text-xs font-semibold text-slate-400"> / 100</span>
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                {globalGradeSummary.gradedPassedCredits} créd. con nota
              </div>
            </div>

            <div className="col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:col-span-1">
              <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                Proyectado c/ Ciclo
              </div>
              <div className="mt-1 text-2xl font-black text-emerald-700">
                {globalGradeSummary.projectedGlobalWithCurrentCycle100 !== null
                  ? `${globalGradeSummary.projectedGlobalWithCurrentCycle100}`
                  : "—"}
                <span className="text-xs font-semibold text-slate-400"> / 100</span>
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Incluye ritmo actual
              </div>
            </div>
          </div>

          {/* Evolución por Ciclo */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-3.5 md:col-span-5">
            <div className="text-[11px] font-extrabold uppercase text-[#002856]">
              Evolución de Promedio por Ciclo
            </div>
            {globalGradeSummary.cycleAverages.length === 0 ? (
              <p className="my-auto py-3 text-xs text-slate-500">
                Ingresa al menos una nota en tus materias aprobadas para ver tu
                curva por ciclos.
              </p>
            ) : (
              <div className="mt-2 flex h-20 items-end gap-2">
                {globalGradeSummary.cycleAverages.map((ca) => (
                  <div
                    key={ca.cycle}
                    className="flex flex-1 flex-col items-center gap-1"
                  >
                    <span className="text-[10px] font-extrabold text-[#002856]">
                      {ca.average}
                    </span>
                    <div className="flex h-12 w-full items-end rounded bg-slate-200">
                      <div
                        className="w-full rounded bg-[#002856]"
                        style={{ height: `${Math.max(12, ca.average)}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-bold text-slate-500">
                      C{ca.cycle}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {globalGradeSummary.bestSubject && globalGradeSummary.lowestSubject && (
              <div className="mt-2 flex flex-wrap justify-between gap-2 border-t border-slate-200 pt-1.5 text-[10px] text-slate-600">
                <span>
                  Mejor: <strong className="text-emerald-700">{globalGradeSummary.bestSubject.name} ({globalGradeSummary.bestSubject.grade})</strong>
                </span>
                <span>
                  Menor: <strong className="text-[#C8102E]">{globalGradeSummary.lowestSubject.name} ({globalGradeSummary.lowestSubject.grade})</strong>
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Diagnóstico Repetidores, Regularidad y Materias Disponibles */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="text-sm font-extrabold text-[#002856]">
            Regularidad Académica (Regla 60%)
          </h3>
          <div className="mt-2">
            <span
              className={`inline-block rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                report.isRegularStudent
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {report.isRegularStudent
                ? `ESTUDIANTE REGULAR (${Math.round(
                    report.regularityRatio * 100
                  )}%)`
                : `NO REGULAR (${Math.round(report.regularityRatio * 100)}%)`}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            El Nivel {referenceCycle} tiene{" "}
            <strong>{report.referenceCycleCredits} créditos</strong>. Necesitas
            al menos{" "}
            <strong className="text-[#002856]">
              {report.minCreditsNeededForRegular} créditos
            </strong>{" "}
            para mantener regularidad (inscritos: {report.enrolledCredits}).
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="text-sm font-extrabold text-[#002856]">
            Segundas Matrículas y Gratuidad (Tope 30%)
          </h3>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800">
              Reprobados acum.: {report.failedCreditsCumulative} créd. (
              {Math.round(report.failedCreditsRatio * 100)}%)
            </span>
            {report.subjectsInThirdAttempt.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2.5 py-1 text-xs font-bold text-[#C8102E]">
                <ShieldAlert className="h-3.5 w-3.5" />
                {report.subjectsInThirdAttempt.length} en 3ª Matrícula
              </span>
            )}
          </div>
          <p className="mt-2 text-xs text-slate-600">
            Margen disponible antes del límite del 30% de pérdida definitiva de
            gratuidad:{" "}
            <strong className="text-[#002856]">
              {report.remainingCreditsMarginBeforeGratuityLoss} créditos
            </strong>
            .
          </p>
        </div>

        <div className="rounded-2xl border border-[#002856]/25 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-[#002856]" />
            <h3 className="text-sm font-extrabold text-[#002856]">
              Materias Habilitadas que Puedes Tomar ({report.unlockedToEnroll.length})
            </h3>
          </div>
          <div className="mt-2 max-h-32 space-y-1.5 overflow-y-auto pr-1">
            {report.unlockedToEnroll.slice(0, 10).map((node) => {
              const alreadyIn = enrolledCodes.has(node.subject.code);
              return (
                <div
                  key={node.subject.code}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                >
                  <div className="truncate">
                    <span className="font-bold text-slate-900">
                      {node.subject.name}
                    </span>{" "}
                    <span className="text-[10px] text-slate-500">
                      (C{node.subject.cycle} · Abre {node.downstreamUnlockCount})
                    </span>
                  </div>
                  {alreadyIn ? (
                    <span className="shrink-0 text-[10px] font-bold text-emerald-700">
                      Cursando
                    </span>
                  ) : (
                    <button
                      onClick={() => {
                        onUpdateSubjectHistory(node.subject.code, "cursando");
                        onEnrollCourseFromMalla(
                          instantiateEnrolledSubjectFromCurriculum(
                            activeCareer.id,
                            node.subject,
                            node.nextAttemptNumber
                          )
                        );
                      }}
                      className="shrink-0 rounded bg-[#002856] px-2 py-0.5 text-[10px] font-bold text-white hover:bg-[#003b7a]"
                    >
                      + Tomar ({node.nextAttemptNumber}ª)
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Malla Ciclo por Ciclo Editable */}
      <div className="space-y-4">
        <div>
          <h3 className="text-base font-extrabold text-[#002856]">
            Malla Curricular Oficial — {activeCareer.name}
          </h3>
          <p className="text-xs text-slate-500">
            Puedes cambiar el estado de cada materia o usar el ícono de lápiz si
            en tu cohorte alguna materia cambió de nombre o ciclo.
          </p>
        </div>

        <div className="space-y-5">
          {cyclesList.map((cycleNum) => {
            const subjectsInCycle = activeCareer.subjects.filter(
              (s) => s.cycle === cycleNum
            );
            if (subjectsInCycle.length === 0) return null;

            return (
              <div
                key={cycleNum}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="flex items-center justify-between bg-[#002856] px-4 py-2.5 text-white">
                  <span className="text-xs font-extrabold uppercase tracking-wider">
                    Nivel / Ciclo {String(cycleNum).padStart(2, "0")}
                  </span>
                  <span className="text-xs font-semibold text-sky-200">
                    {subjectsInCycle.length} materias ·{" "}
                    {subjectsInCycle.reduce((a, s) => a + s.credits, 0)} créditos
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
                  {subjectsInCycle.map((subj) => {
                    const node = nodeByCode.get(subj.code)!;
                    const st = history[subj.code] ?? "pendiente";

                    const cardStyle =
                      st === "aprobada"
                        ? "border-emerald-300 bg-emerald-50/50"
                        : st === "cursando"
                        ? "border-2 border-[#002856] bg-sky-50/40"
                        : st === "reprobada_1" || st === "reprobada_2"
                        ? "border-2 border-[#C8102E] bg-rose-50/50"
                        : node.canEnrollNow
                        ? "border-slate-300 bg-white"
                        : "border-slate-200 bg-slate-50 opacity-75";

                    return (
                      <div
                        key={subj.code}
                        className={`rounded-xl border p-3.5 transition ${cardStyle}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-[#002856]">
                            {subj.code} · {subj.credits} créd.
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditSubjectModal(subj)}
                              title="Editar materia"
                              className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-[#002856]"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onAddCustomCareerOrSubject(
                                  "delete-subject",
                                  undefined,
                                  undefined,
                                  subj.code
                                )
                              }
                              title="Quitar de la malla"
                              className="rounded p-1 text-slate-400 hover:bg-rose-100 hover:text-[#C8102E]"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                            {st === "aprobada" ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            ) : node.canEnrollNow ? (
                              <Unlock className="h-4 w-4 text-[#002856]" />
                            ) : (
                              <Lock className="h-4 w-4 text-slate-400" />
                            )}
                          </div>
                        </div>

                        <div className="mt-1 text-sm font-extrabold text-slate-900">
                          {subj.name}
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                          {node.downstreamUnlockCount > 0 && (
                            <span
                              className={`rounded px-1.5 py-0.5 font-bold ${
                                node.isBottleneck
                                  ? "bg-[#002856] text-white"
                                  : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              Abre {node.downstreamUnlockCount} mat.
                            </span>
                          )}
                          {node.missingPrerequisites.length > 0 && (
                            <span className="inline-flex items-center gap-1 rounded bg-rose-100 px-1.5 py-0.5 font-semibold text-[#C8102E]">
                              <AlertTriangle className="h-2.5 w-2.5" />
                              Pre:{" "}
                              {node.missingPrerequisites
                                .map((m) => m.name)
                                .join(", ")}
                            </span>
                          )}
                        </div>

                        <div className="mt-3 space-y-2">
                          <select
                            aria-label={`Estado de ${subj.name}`}
                            value={st}
                            onChange={(e) =>
                              onUpdateSubjectHistory(
                                subj.code,
                                e.target.value as CurriculumSubjectStatus
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-[#002856] focus:outline-none"
                          >
                            {Object.entries(STATUS_LABELS).map(([k, lbl]) => (
                              <option key={k} value={k}>
                                {lbl}
                              </option>
                            ))}
                          </select>

                          {st === "aprobada" && (
                            <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5">
                              <span className="text-[11px] font-bold text-emerald-800">
                                Nota final:
                              </span>
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  min="0"
                                  max="100"
                                  step="0.1"
                                  aria-label={`Nota aprobada de ${subj.name}`}
                                  placeholder="Sin nota"
                                  value={
                                    typeof curriculumGrades[subj.code] === "number"
                                      ? curriculumGrades[subj.code]
                                      : ""
                                  }
                                  onChange={(e) => {
                                    const v =
                                      e.target.value === ""
                                        ? null
                                        : Number(e.target.value);
                                    onUpdatePassedGrade(subj.code, v);
                                  }}
                                  className="w-20 rounded border border-emerald-300 bg-emerald-50/40 px-2 py-0.5 text-right text-xs font-extrabold text-[#002856] placeholder:font-normal placeholder:text-slate-400 focus:border-[#002856] focus:outline-none"
                                />
                                <span className="text-[11px] font-bold text-slate-400">
                                  / 100
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal Agregar / Editar Materia o Carrera */}
      {showEditorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl">
            <h3 className="text-lg font-extrabold text-[#002856]">
              {editorMode === "edit-subject"
                ? "Editar Asignatura de la Malla"
                : "Personalizar Malla UCuenca"}
            </h3>

            {editorMode !== "edit-subject" && (
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditorMode("add-subject")}
                  className={`flex-1 rounded-lg py-2 text-xs font-bold ${
                    editorMode === "add-subject"
                      ? "bg-[#002856] text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  + Materia en {activeCareer.name}
                </button>
                <button
                  type="button"
                  onClick={() => setEditorMode("new-career")}
                  className={`flex-1 rounded-lg py-2 text-xs font-bold ${
                    editorMode === "new-career"
                      ? "bg-[#002856] text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  + Nueva Carrera
                </button>
              </div>
            )}

            <form onSubmit={handleSaveEditor} className="mt-4 space-y-3">
              {editorMode !== "new-career" ? (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs font-bold text-slate-700">
                        Código
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. II-206"
                        value={subjCode}
                        onChange={(e) => setSubjCode(e.target.value)}
                        className="mt-1 w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700">
                        Ciclo / Nivel
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={subjCycle}
                        onChange={(e) =>
                          setSubjCycle(Number(e.target.value) || 1)
                        }
                        className="mt-1 w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700">
                      Nombre de la materia
                    </label>
                    <input
                      type="text"
                      required
                      value={subjName}
                      onChange={(e) => setSubjName(e.target.value)}
                      className="mt-1 w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs font-bold text-slate-700">
                        Créditos
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={25}
                        value={subjCredits}
                        onChange={(e) =>
                          setSubjCredits(Number(e.target.value) || 5)
                        }
                        className="mt-1 w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700">
                        Tipo de Materia
                      </label>
                      <select
                        value={subjCog}
                        onChange={(e) =>
                          setSubjCog(e.target.value as CognitiveProfile)
                        }
                        className="mt-1 w-full rounded-lg border-2 border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-900"
                      >
                        <option value="analitico-matematico">
                          Analítica / Matemática
                        </option>
                        <option value="experimental-laboratorio">
                          Experimental / Lab
                        </option>
                        <option value="clinico-integrativo">
                          Casos / Calidad
                        </option>
                        <option value="conceptual-memoristico">
                          Teórica / Normativa
                        </option>
                        <option value="investigacion-proyectos">
                          Proyectos / CAD
                        </option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700">
                      Códigos de prerrequisitos (separados por coma)
                    </label>
                    <input
                      type="text"
                      placeholder="Ej. II-101, II-102"
                      value={subjPrereqs}
                      onChange={(e) => setSubjPrereqs(e.target.value)}
                      className="mt-1 w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="text-xs font-bold text-slate-700">
                      Nombre de la carrera
                    </label>
                    <input
                      type="text"
                      required
                      value={careerName}
                      onChange={(e) => setCareerName(e.target.value)}
                      className="mt-1 w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700">
                      Facultad
                    </label>
                    <input
                      type="text"
                      value={careerFaculty}
                      onChange={(e) => setCareerFaculty(e.target.value)}
                      className="mt-1 w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700">
                      Total de ciclos
                    </label>
                    <input
                      type="number"
                      min={6}
                      max={12}
                      value={careerCycles}
                      onChange={(e) =>
                        setCareerCycles(Number(e.target.value) || 10)
                      }
                      className="mt-1 w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900"
                    />
                  </div>
                </>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditorModal(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#002856] px-5 py-2 text-xs font-bold text-white"
                >
                  Guardar Cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
