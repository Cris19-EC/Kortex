"use client";

import React, { useEffect, useState } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Wind,
  Moon,
  Clock,
  CheckCircle,
  Ban,
  Plus,
  FileUp,
  Brain,
  Sparkles,
  BookOpen,
} from "lucide-react";
import {
  AprovechamientoCategory,
  EnrolledSubject,
  StudentProfile,
  SyllabusUnit,
} from "@/domain/types";
import { resolveGradeItemKind } from "@/domain/ucuenca-rules";
import {
  CycleNeuroDashboard,
  generateSyllabusNeuroAdvice,
} from "@/engine/neuro-advisor";

interface NeuroAdvisorTabProps {
  profile: StudentProfile;
  subjects: EnrolledSubject[];
  neuroDashboard: CycleNeuroDashboard;
  onUpdateProfile: (next: StudentProfile) => void;
  onUpdateSubject: (next: EnrolledSubject) => void;
}

export function NeuroAdvisorTab({
  profile,
  subjects,
  neuroDashboard,
  onUpdateProfile,
  onUpdateSubject,
}: NeuroAdvisorTabProps) {
  const [blockMinutes, setBlockMinutes] = useState(75);
  const [secondsLeft, setSecondsLeft] = useState(75 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [gapMicroPauseActive, setGapMicroPauseActive] = useState(false);
  const [sighGuideActive, setSighGuideActive] = useState(false);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    subjects[0]?.id ?? ""
  );
  const [newUnitTitle, setNewUnitTitle] = useState("");
  const [showSyllabusModal, setShowSyllabusModal] = useState(false);
  const [syllabusFile, setSyllabusFile] = useState<File | null>(null);
  const [syllabusText, setSyllabusText] = useState("");
  const [geminiKey, setGeminiKey] = useState("");
  const [parsingSyllabus, setParsingSyllabus] = useState(false);
  const [syllabusStatusMsg, setSyllabusStatusMsg] = useState("");

  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        const next = prev - 1;
        const elapsed = blockMinutes * 60 - next;
        if (elapsed > 0 && elapsed % (13 * 60) === 0) {
          setGapMicroPauseActive(true);
          setTimeout(() => setGapMicroPauseActive(false), 10000);
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning, blockMinutes]);

  const formatMMSS = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const handleMarkUnitReviewed = (subjectId: string, unitId: string) => {
    const subj = subjects.find((s) => s.id === subjectId);
    if (!subj) return;
    const updatedUnits: SyllabusUnit[] = subj.syllabusUnits.map((u) =>
      u.id === unitId
        ? {
            ...u,
            masteryLevel: Math.min(4, u.masteryLevel + 1) as 0 | 1 | 2 | 3 | 4,
            lastReviewedAt: new Date().toISOString(),
          }
        : u
    );
    onUpdateSubject({ ...subj, syllabusUnits: updatedUnits });
  };

  const activeSyllabusSubject =
    subjects.find((s) => s.id === selectedSubjectId) ?? subjects[0] ?? null;

  const handleGenerateFromCurrentUnits = () => {
    if (!activeSyllabusSubject) return;
    const advice = generateSyllabusNeuroAdvice(
      activeSyllabusSubject.name,
      "",
      activeSyllabusSubject.cognitiveProfile,
      activeSyllabusSubject.syllabusUnits
    );
    onUpdateSubject({
      ...activeSyllabusSubject,
      syllabusNeuroAdvice: advice,
    });
  };

  const handleUploadSyllabusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSyllabusSubject) return;
    setParsingSyllabus(true);
    setSyllabusStatusMsg("");
    try {
      const fd = new FormData();
      fd.append("subjectName", activeSyllabusSubject.name);
      if (syllabusFile) fd.append("file", syllabusFile);
      if (syllabusText.trim()) fd.append("text", syllabusText.trim());
      if (geminiKey.trim()) fd.append("geminiApiKey", geminiKey.trim());

      const res = await fetch("/api/parse-syllabus", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setSyllabusStatusMsg(data.error || "No se pudo analizar el sílabo.");
        setParsingSyllabus(false);
        return;
      }

      const mapCats = (prefix: string): AprovechamientoCategory[] =>
        (data.categories ?? []).map(
          (c: { name: string; weightPoints: number }, idx: number) => {
            const w = Number(c.weightPoints) || 8;
            return {
              id: `${prefix}-sil-${idx}-${Date.now().toString(36)}`,
              name: c.name,
              weightPoints: w,
              items: [
                {
                  id: `${prefix}-sil-it-${idx}-1`,
                  title: c.name,
                  scoreObtained: null,
                  maxScore: 10,
                  weightPoints: w,
                  kind: resolveGradeItemKind(c.name, c.name),
                },
              ],
            };
          }
        );

      onUpdateSubject({
        ...activeSyllabusSubject,
        cognitiveProfile:
          data.cognitiveProfile ?? activeSyllabusSubject.cognitiveProfile,
        aprov1Categories:
          data.categories?.length > 0
            ? mapCats("a1")
            : activeSyllabusSubject.aprov1Categories,
        aprov2Categories:
          data.categories?.length > 0
            ? mapCats("a2")
            : activeSyllabusSubject.aprov2Categories,
        syllabusUnits: (data.units ?? []).map(
          (
            u: {
              unitNumber: number;
              title: string;
              weeks: string;
              topics: string[];
              difficulty: 1 | 2 | 3 | 4 | 5;
              examWeightHint: "bajo" | "medio" | "alto";
            },
            idx: number
          ) => ({
            id: `u-sil-${idx}-${Date.now().toString(36)}`,
            unitNumber: u.unitNumber ?? idx + 1,
            title: u.title,
            weeks: u.weeks ?? `Semanas ${idx * 4 + 1} - ${(idx + 1) * 4}`,
            topics: u.topics ?? [],
            difficulty: u.difficulty ?? 4,
            examWeightHint: u.examWeightHint ?? "alto",
            masteryLevel: 0,
          })
        ),
        syllabusNeuroAdvice:
          data.neuroAdvice ??
          generateSyllabusNeuroAdvice(
            activeSyllabusSubject.name,
            syllabusText,
            data.cognitiveProfile ?? activeSyllabusSubject.cognitiveProfile,
            data.units ?? activeSyllabusSubject.syllabusUnits
          ),
      });

      setSyllabusStatusMsg(
        "¡Sílabo analizado! Ya tienes tus consejos neurocientíficos listos abajo."
      );
      setTimeout(() => {
        setShowSyllabusModal(false);
        setSyllabusStatusMsg("");
        setSyllabusText("");
        setSyllabusFile(null);
      }, 900);
    } catch {
      setSyllabusStatusMsg("Error procesando el sílabo.");
    } finally {
      setParsingSyllabus(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Temporizador Ultradiano en Azul Marino Institucional + Fisiología */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl bg-[#002856] p-6 text-white shadow-md lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-sky-300" />
              <h3 className="text-sm font-extrabold">
                Bloque Ultradiano de Estudio + Efecto Gap Hipocampal
              </h3>
            </div>
            <div className="flex gap-1.5">
              {[50, 75, 90].map((m) => (
                <button
                  key={m}
                  onClick={() => {
                    setIsRunning(false);
                    setBlockMinutes(m);
                    setSecondsLeft(m * 60);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                    blockMinutes === m
                      ? "bg-white text-[#002856]"
                      : "bg-white/15 text-white hover:bg-white/25"
                  }`}
                >
                  {m} min
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 flex flex-col items-center justify-between gap-4 sm:flex-row">
            <div>
              <div className="font-mono text-5xl font-black tracking-tight text-white">
                {formatMMSS(secondsLeft)}
              </div>
              <p className="mt-1 text-xs text-sky-100">
                Al terminar, descansa 15-20 min sin usar redes sociales para
                consolidar lo estudiado.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setIsRunning(!isRunning)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-extrabold text-[#002856] shadow-sm transition hover:bg-slate-100"
              >
                {isRunning ? (
                  <>
                    <Pause className="h-4 w-4" /> Pausar
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" /> Iniciar Estudio
                  </>
                )}
              </button>
              <button
                onClick={() => {
                  setIsRunning(false);
                  setSecondsLeft(blockMinutes * 60);
                }}
                className="rounded-xl bg-white/15 p-2.5 text-white hover:bg-white/25"
                title="Reiniciar"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                onClick={() => setSighGuideActive(!sighGuideActive)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/30 bg-white/10 px-3 py-2.5 text-xs font-bold text-white hover:bg-white/20"
              >
                <Wind className="h-4 w-4" /> Suspiro Fisiológico
              </button>
            </div>
          </div>

          {gapMicroPauseActive && (
            <div className="mt-4 rounded-xl bg-white p-3 text-xs font-bold text-[#002856]">
              Micro-Pausa Hipocampal (10 s): Cierra los ojos y suelta el lápiz.
              Tu hipocampo consolida la traza neuronal a 20x de velocidad.
            </div>
          )}

          {sighGuideActive && (
            <div className="mt-4 rounded-xl bg-white/10 p-3.5 text-xs text-sky-100">
              <strong>Protocolo Anti-Bloqueo (3 repeticiones):</strong> 1)
              Inhala profundo por la nariz → 2) Segunda inhalación corta nasal
              sin soltar el aire → 3) Exhala muy lento por la boca. Baja el
              cortisol y reactiva tu memoria de trabajo antes de un examen.
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center gap-2">
            <Moon className="h-4 w-4 text-[#002856]" />
            <h3 className="text-sm font-extrabold text-[#002856]">
              Ritmo Circadiano y Consolidación del Sueño
            </h3>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-slate-600">
                Tu Horario Pico
              </label>
              <select
                value={profile.chronotype}
                onChange={(e) =>
                  onUpdateProfile({
                    ...profile,
                    chronotype: e.target.value as StudentProfile["chronotype"],
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
              >
                <option value="matutino">Matutino</option>
                <option value="intermedio">Intermedio</option>
                <option value="vespertino">Nocturno / Vespertino</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-600">
                Horas de sueño
              </label>
              <input
                type="number"
                step="0.5"
                min="3"
                max="11"
                value={profile.sleepHoursAvg}
                onChange={(e) =>
                  onUpdateProfile({
                    ...profile,
                    sleepHoursAvg: Number(e.target.value) || 7,
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
              />
            </div>
          </div>

          <p className="mt-3 text-xs font-medium text-slate-700">
            {neuroDashboard.chronotypePeakWindow}
          </p>
          <p
            className={`mt-2 rounded-xl p-2.5 text-[11px] font-medium ${
              profile.sleepHoursAvg < 7
                ? "border border-rose-200 bg-rose-50 text-[#C8102E]"
                : "border border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            {neuroDashboard.sleepConsolidationAlert}
          </p>
        </div>
      </div>

      {/* Cola de Repetición Espaciada */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-base font-extrabold text-[#002856]">
          Repasos Prioritarios de Hoy (Curva de Olvido 1 · 3 · 7 · 16 días)
        </h3>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {neuroDashboard.spacedRepetitionQueue.map((item) => (
            <div
              key={`${item.subjectId}-${item.unitId}`}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[#002856]/10 px-2 py-0.5 text-[10px] font-extrabold text-[#002856]">
                    {item.subjectName}
                  </span>
                  <span className="text-[11px] font-bold text-slate-600">
                    Retención: {item.retentionPercent}%
                  </span>
                </div>
                <div className="mt-1 text-xs font-extrabold text-slate-900">
                  {item.unitTitle}
                </div>
                <div className="text-[11px] text-slate-600">{item.action}</div>
              </div>
              <button
                onClick={() =>
                  handleMarkUnitReviewed(item.subjectId, item.unitId)
                }
                className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#002856] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#003b7a]"
              >
                <CheckCircle className="h-3.5 w-3.5" /> Repasado
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Editor de Unidades del Sílabo + Consejos Neurocientíficos del Sílabo */}
      {activeSyllabusSubject && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-[#002856]">
                  Sílabo y Consejos de Neurociencia por Materia
                </h3>
                <p className="text-xs text-slate-500">
                  Sube el PDF o pega el sílabo para obtener estrategias
                  neurocientíficas específicas para esta asignatura.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={activeSyllabusSubject.id}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className="rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-xs font-bold text-[#002856]"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowSyllabusModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#002856] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#003b7a]"
                >
                  <FileUp className="h-3.5 w-3.5" /> Subir Sílabo PDF / Texto
                </button>
                <button
                  type="button"
                  onClick={handleGenerateFromCurrentUnits}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#002856]/30 bg-[#002856]/5 px-3 py-2 text-xs font-bold text-[#002856] hover:bg-[#002856]/10"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Generar Consejos
                </button>
              </div>
            </div>

            {/* Tarjeta de Consejos Neurocientíficos Personalizados del Sílabo */}
            {activeSyllabusSubject.syllabusNeuroAdvice && (
              <div className="mt-4 space-y-4 rounded-2xl border-2 border-[#002856]/25 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Brain className="h-5 w-5 text-[#002856]" />
                    <h4 className="text-sm font-extrabold text-[#002856]">
                      Plan Neurocientífico del Sílabo —{" "}
                      {activeSyllabusSubject.name}
                    </h4>
                  </div>
                  <span className="rounded-full bg-[#002856] px-2.5 py-0.5 text-[10px] font-bold text-white">
                    {activeSyllabusSubject.syllabusNeuroAdvice.source ===
                    "gemini-ai"
                      ? "Analizado con IA + Neurociencia"
                      : "Motor Neuro-Académico"}
                  </span>
                </div>

                <p className="rounded-xl border border-slate-200 bg-white p-3 text-xs font-medium text-slate-700">
                  {activeSyllabusSubject.syllabusNeuroAdvice.executiveSummary}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {activeSyllabusSubject.syllabusNeuroAdvice.detectedDemands.map(
                    (dem) => (
                      <span
                        key={dem}
                        className="rounded-full border border-[#002856]/20 bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#002856]"
                      >
                        {dem}
                      </span>
                    )
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {activeSyllabusSubject.syllabusNeuroAdvice.topNeuroStrategies.map(
                    (strat) => (
                      <div
                        key={strat.title}
                        className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm"
                      >
                        <div className="text-xs font-extrabold text-[#002856]">
                          {strat.title}
                        </div>
                        <p className="mt-1 text-[11px] font-medium text-slate-500">
                          <strong>Base neurobiológica:</strong>{" "}
                          {strat.neuroBasis}
                        </p>
                        <p className="mt-1.5 text-xs font-semibold text-slate-800">
                          <strong>Cómo aplicarlo aquí:</strong>{" "}
                          {strat.howToApplyToThisSyllabus}
                        </p>
                      </div>
                    )
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                    <div className="text-[11px] font-extrabold uppercase text-[#002856]">
                      Rutina Semanal Óptima
                    </div>
                    <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                      {activeSyllabusSubject.syllabusNeuroAdvice.weeklyStudyBlueprint.map(
                        (step, i) => (
                          <li key={i}>• {step}</li>
                        )
                      )}
                    </ul>
                  </div>

                  <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5">
                    <div>
                      <div className="text-[11px] font-extrabold uppercase text-[#002856]">
                        Protocolo para Pruebas y Exámenes
                      </div>
                      <p className="mt-1 text-xs text-slate-700">
                        {
                          activeSyllabusSubject.syllabusNeuroAdvice
                            .examPrepProtocol
                        }
                      </p>
                    </div>
                    <div className="border-t border-slate-100 pt-2">
                      <div className="text-[11px] font-bold text-[#C8102E]">
                        Errores a evitar:
                      </div>
                      {activeSyllabusSubject.syllabusNeuroAdvice.avoidErrors.map(
                        (err, i) => (
                          <p key={i} className="text-[11px] text-slate-600">
                            ✕ {err}
                          </p>
                        )
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-4 space-y-2.5">
            {activeSyllabusSubject.syllabusUnits.map((unit, idx) => (
              <div
                key={unit.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3"
              >
                <div className="min-w-[220px] flex-1">
                  <input
                    type="text"
                    value={unit.title}
                    onChange={(e) => {
                      const nextUnits = [...activeSyllabusSubject.syllabusUnits];
                      nextUnits[idx] = { ...unit, title: e.target.value };
                      onUpdateSubject({
                        ...activeSyllabusSubject,
                        syllabusUnits: nextUnits,
                      });
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900"
                  />
                  <div className="mt-1 text-[11px] text-slate-500">
                    {unit.weeks} · {unit.topics.join(" · ")}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    value={unit.examWeightHint}
                    onChange={(e) => {
                      const nextUnits = [...activeSyllabusSubject.syllabusUnits];
                      nextUnits[idx] = {
                        ...unit,
                        examWeightHint: e.target
                          .value as SyllabusUnit["examWeightHint"],
                      };
                      onUpdateSubject({
                        ...activeSyllabusSubject,
                        syllabusUnits: nextUnits,
                      });
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800"
                  >
                    <option value="alto">Peso Examen: Alto</option>
                    <option value="medio">Peso Examen: Medio</option>
                    <option value="bajo">Peso Examen: Bajo</option>
                  </select>

                  <select
                    value={unit.masteryLevel}
                    onChange={(e) => {
                      const nextUnits = [...activeSyllabusSubject.syllabusUnits];
                      nextUnits[idx] = {
                        ...unit,
                        masteryLevel: Number(e.target.value) as 0 | 1 | 2 | 3 | 4,
                        lastReviewedAt: new Date().toISOString(),
                      };
                      onUpdateSubject({
                        ...activeSyllabusSubject,
                        syllabusUnits: nextUnits,
                      });
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-[#002856]"
                  >
                    <option value={0}>Dominio 0/4</option>
                    <option value={1}>Dominio 1/4</option>
                    <option value={2}>Dominio 2/4</option>
                    <option value={3}>Dominio 3/4</option>
                    <option value={4}>Dominio 4/4</option>
                  </select>
                </div>
              </div>
            ))}

            <div className="flex gap-2 pt-1">
              <input
                type="text"
                placeholder="Escribir nueva unidad o capítulo..."
                value={newUnitTitle}
                onChange={(e) => setNewUnitTitle(e.target.value)}
                className="flex-1 rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
              />
              <button
                onClick={() => {
                  if (!newUnitTitle.trim()) return;
                  const nextNum =
                    activeSyllabusSubject.syllabusUnits.length + 1;
                  onUpdateSubject({
                    ...activeSyllabusSubject,
                    syllabusUnits: [
                      ...activeSyllabusSubject.syllabusUnits,
                      {
                        id: `u-custom-${Date.now().toString(36)}`,
                        unitNumber: nextNum,
                        title: newUnitTitle.trim(),
                        weeks: `Semana ${nextNum * 3}`,
                        topics: ["Tema de clase"],
                        difficulty: 4,
                        examWeightHint: "alto",
                        masteryLevel: 0,
                      },
                    ],
                  });
                  setNewUnitTitle("");
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-[#002856] px-4 py-2 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" /> Añadir Unidad
              </button>
            </div>
          </div>
          </div>
        </div>
      )}

      {/* Metodologías por Materia */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {neuroDashboard.subjectProtocols.map((proto) => (
          <div
            key={proto.subjectId}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <h4 className="text-base font-extrabold text-[#002856]">
                {proto.subjectName}
              </h4>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  proto.autonomicZone === "rescate-prefrontal"
                    ? "bg-rose-100 text-[#C8102E]"
                    : proto.autonomicZone === "alerta-focalizada"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-emerald-100 text-emerald-800"
                }`}
              >
                {proto.autonomicBadge}
              </span>
            </div>

            <div className="text-xs font-bold text-slate-800">
              {proto.neuroMechanismTitle} ({proto.ultradianBlockMinutes} min)
            </div>
            <p className="text-xs text-slate-600">{proto.biologicalRationale}</p>

            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold uppercase text-[#002856]">
                Cómo estudiarla:
              </div>
              {proto.recommendedTechniques.map((t, i) => (
                <p key={i} className="text-xs text-slate-800">
                  • {t}
                </p>
              ))}
            </div>

            <div className="rounded-xl bg-slate-50 p-3 space-y-1 border border-slate-200">
              <div className="flex items-center gap-1 text-[11px] font-bold text-[#C8102E]">
                <Ban className="h-3.5 w-3.5" /> Evita:
              </div>
              {proto.antiPatternsToAvoid.map((ap, i) => (
                <p key={i} className="text-[11px] text-slate-600">
                  ✕ {ap}
                </p>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Modal Subir Sílabo PDF / Texto desde Neurociencia */}
      {showSyllabusModal && activeSyllabusSubject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-[#002856]" />
              <h3 className="text-base font-extrabold text-[#002856]">
                Subir Sílabo y Generar Plan Neurocientífico (
                {activeSyllabusSubject.name})
              </h3>
            </div>
            <form
              onSubmit={handleUploadSyllabusSubmit}
              className="mt-4 space-y-3"
            >
              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Archivo PDF del sílabo
                </label>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setSyllabusFile(e.target.files?.[0] ?? null)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 p-2 text-xs text-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700">
                  O pega el texto de las unidades y temas del sílabo
                </label>
                <textarea
                  rows={5}
                  placeholder="UNIDAD 1: Ecuaciones diferenciales de primer orden... UNIDAD 2: Transformada de Laplace..."
                  value={syllabusText}
                  onChange={(e) => setSyllabusText(e.target.value)}
                  className="mt-1 w-full rounded-xl border-2 border-slate-300 bg-white p-2.5 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500">
                  API Key Gemini opcional (vacío = análisis neurocientífico local
                  gratuito)
                </label>
                <input
                  type="password"
                  placeholder="Opcional"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
              {syllabusStatusMsg && (
                <p className="rounded-lg bg-emerald-50 p-2 text-xs font-bold text-emerald-800">
                  {syllabusStatusMsg}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSyllabusModal(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-600"
                >
                  Cerrar
                </button>
                <button
                  type="submit"
                  disabled={parsingSyllabus}
                  className="rounded-xl bg-[#002856] px-4 py-2 text-xs font-bold text-white"
                >
                  {parsingSyllabus
                    ? "Analizando sílabo..."
                    : "Analizar y Generar Consejos"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
