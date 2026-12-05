"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  Trash2,
  Share2,
  FileUp,
  Check,
  Sliders,
  AlertCircle,
  Copy,
  BookOpen,
} from "lucide-react";
import {
  AprovechamientoCategory,
  CareerCurriculum,
  CognitiveProfile,
  EnrolledSubject,
  GradeItem,
  GradeItemKind,
} from "@/domain/types";
import {
  decodeCourseTemplateShareCode,
  encodeCourseTemplateShareCode,
  evaluateUCuencaSubject,
  getItemWeights,
  resolveGradeItemKind,
} from "@/domain/ucuenca-rules";
import {
  SubjectMonteCarloResult,
  getSubjectNumericSignature,
  runSubjectMonteCarlo,
} from "@/engine/monte-carlo";
import { instantiateEnrolledSubjectFromCurriculum } from "@/data/ciencias-quimicas-mallas";

interface SubjectGradeEditorProps {
  subjects: EnrolledSubject[];
  selectedSubjectId: string | null;
  activeCareer: CareerCurriculum;
  mcResults?: SubjectMonteCarloResult[];
  onSelectSubject: (id: string) => void;
  onUpdateSubject: (updated: EnrolledSubject) => void;
  onAddSubject: (newSubj: EnrolledSubject) => void;
  onDeleteSubject: (id: string) => void;
}

const COGNITIVE_LABELS: Record<CognitiveProfile, string> = {
  "analitico-matematico": "Cálculo / Física / Ingeniería Analítica",
  "experimental-laboratorio": "Laboratorio / Materiales / Procesos",
  "conceptual-memoristico": "Teórica / Normativa / Humanística",
  "clinico-integrativo": "Casos Aplicados / Calidad / Diseño",
  "investigacion-proyectos": "Proyectos / CAD / Titulación",
};

const QUICK_RUBRIC_PRESETS: { name: string; weight: number; kind: GradeItemKind }[] = [
  { name: "Pruebas / Lecciones", weight: 15, kind: "prueba" },
  { name: "Deberes", weight: 5, kind: "tarea" },
  { name: "Talleres", weight: 5, kind: "tarea" },
  { name: "Proyecto", weight: 8, kind: "tarea" },
  { name: "Laboratorio", weight: 8, kind: "tarea" },
];

export function SubjectGradeEditor({
  subjects,
  selectedSubjectId,
  activeCareer,
  mcResults,
  onSelectSubject,
  onUpdateSubject,
  onAddSubject,
  onDeleteSubject,
}: SubjectGradeEditorProps) {
  const activeSubject =
    subjects.find((s) => s.id === selectedSubjectId) ?? subjects[0] ?? null;

  const [copiedCode, setCopiedCode] = useState(false);

  const [showImportCodeModal, setShowImportCodeModal] = useState(false);
  const [importCodeText, setImportCodeText] = useState("");
  const [importError, setImportError] = useState("");

  const [showAddCourseModal, setShowAddCourseModal] = useState(false);
  const [selectedCurriculumCode, setSelectedCurriculumCode] = useState(
    activeCareer.subjects[0]?.code ?? ""
  );
  const [customCourseName, setCustomCourseName] = useState("");
  const [customCourseCycle, setCustomCourseCycle] = useState(4);
  const [customCourseCredits, setCustomCourseCredits] = useState(5);
  const [newCourseAttempt, setNewCourseAttempt] = useState<1 | 2 | 3>(1);

  const [showSyllabusModal, setShowSyllabusModal] = useState(false);
  const [syllabusFile, setSyllabusFile] = useState<File | null>(null);
  const [syllabusText, setSyllabusText] = useState("");
  const [geminiKey, setGeminiKey] = useState("");
  const [parsingSyllabus, setParsingSyllabus] = useState(false);
  const [syllabusStatusMsg, setSyllabusStatusMsg] = useState("");

  const activeNumSig = activeSubject
    ? getSubjectNumericSignature(activeSubject)
    : "";

  const evaluation = useMemo(
    () => (activeSubject ? evaluateUCuencaSubject(activeSubject) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeNumSig]
  );

  const mc = useMemo(() => {
    if (!activeSubject) return null;
    const fromParent = mcResults?.find((r) => r.subjectId === activeSubject.id);
    return fromParent ?? runSubjectMonteCarlo(activeSubject, 2500);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeNumSig, mcResults]);

  const handleCopyShareCode = async () => {
    if (!activeSubject) return;
    const code = encodeCourseTemplateShareCode(activeSubject);
    await navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 3000);
  };

  const handleImportParallelCode = (e: React.FormEvent) => {
    e.preventDefault();
    const decoded = decodeCourseTemplateShareCode(importCodeText);
    if (!decoded) {
      setImportError(
        "El código no es válido. Pega el código completo que empieza con KTX-..."
      );
      return;
    }

    const buildCats = (
      src: typeof decoded.aprov1Categories,
      prefix: string
    ): AprovechamientoCategory[] =>
      src.map((c, idx) => ({
        id: `${prefix}-${idx}-${Date.now().toString(36)}`,
        name: c.name,
        weightPoints: c.weightPoints,
        items: (c.itemTitles.length > 0 ? c.itemTitles : [c.name]).map(
          (t, j) => ({
            id: `${prefix}-item-${idx}-${j}`,
            title: t,
            scoreObtained: null,
            maxScore: 10,
            weightPoints: c.itemWeights?.[j],
            kind: c.itemKinds?.[j],
          })
        ),
      }));

    onAddSubject({
      id: `enr-${decoded.subjectCode}-${Date.now().toString(36)}`,
      careerId: decoded.careerId,
      subjectCode: decoded.subjectCode,
      name: decoded.subjectName,
      cycle: 4,
      credits: 5,
      professorName: decoded.professorName,
      parallel: decoded.parallel,
      attemptNumber: 1,
      cognitiveProfile: decoded.cognitiveProfile,
      gradingMode: decoded.gradingMode,
      aprov1Categories: buildCats(decoded.aprov1Categories, "imp1"),
      intercicloExamScore: null,
      aprov2Categories: buildCats(decoded.aprov2Categories, "imp2"),
      finalExamScore: null,
      suspensionExamScore: null,
      syllabusUnits: decoded.syllabusUnits.map((u, idx) => ({
        id: `imp-u-${idx}`,
        ...u,
        masteryLevel: 0,
      })),
    });
    setImportCodeText("");
    setImportError("");
    setShowImportCodeModal(false);
  };

  const handleCreateEnrolledFromMalla = () => {
    if (customCourseName.trim()) {
      const code = `LIB-${Math.floor(100 + Math.random() * 899)}`;
      const created = instantiateEnrolledSubjectFromCurriculum(
        activeCareer.id,
        {
          code,
          name: customCourseName.trim(),
          cycle: customCourseCycle,
          credits: customCourseCredits,
          hoursPerWeek: customCourseCredits * 2,
          prerequisites: [],
          cognitiveProfile: "analitico-matematico",
          defaultUnits: [
            {
              unitNumber: 1,
              title: "Unidad 1 — Fundamentos",
              weeks: "Semanas 1 - 4",
              topics: ["Conceptos base"],
              difficulty: 4,
              examWeightHint: "medio",
            },
            {
              unitNumber: 2,
              title: "Unidad 2 — Interciclo",
              weeks: "Semanas 5 - 8",
              topics: ["Problemas aplicativos"],
              difficulty: 4,
              examWeightHint: "alto",
            },
            {
              unitNumber: 3,
              title: "Unidad 3 — Aplicaciones",
              weeks: "Semanas 9 - 12",
              topics: ["Casos de ingeniería"],
              difficulty: 4,
              examWeightHint: "alto",
            },
            {
              unitNumber: 4,
              title: "Unidad 4 — Final",
              weeks: "Semanas 13 - 16",
              topics: ["Integración global"],
              difficulty: 5,
              examWeightHint: "alto",
            },
          ],
        },
        newCourseAttempt
      );
      onAddSubject(created);
      setCustomCourseName("");
      setShowAddCourseModal(false);
      return;
    }

    const found = activeCareer.subjects.find(
      (s) => s.code === selectedCurriculumCode
    );
    if (!found) return;
    onAddSubject(
      instantiateEnrolledSubjectFromCurriculum(
        activeCareer.id,
        found,
        newCourseAttempt
      )
    );
    setShowAddCourseModal(false);
  };

  const handleParseSyllabusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubject) return;
    setParsingSyllabus(true);
    setSyllabusStatusMsg("");
    try {
      const fd = new FormData();
      fd.append("subjectName", activeSubject.name);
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
        ...activeSubject,
        cognitiveProfile: data.cognitiveProfile ?? activeSubject.cognitiveProfile,
        aprov1Categories:
          data.categories?.length > 0
            ? mapCats("a1")
            : activeSubject.aprov1Categories,
        aprov2Categories:
          data.categories?.length > 0
            ? mapCats("a2")
            : activeSubject.aprov2Categories,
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
        syllabusNeuroAdvice: data.neuroAdvice ?? activeSubject.syllabusNeuroAdvice,
      });

      setSyllabusStatusMsg("¡Sílabo analizado y plan neurocientífico generado!");
      setTimeout(() => {
        setShowSyllabusModal(false);
        setSyllabusStatusMsg("");
      }, 900);
    } catch {
      setSyllabusStatusMsg("Error procesando el archivo PDF.");
    } finally {
      setParsingSyllabus(false);
    }
  };

  /**
   * Editor de Aprovechamiento (25 pts) — UNA FILA POR CADA NOTA que pone el profesor.
   * Cada fila es 100% editable: nombre | cuánto vale (pts) | tu nota | sobre cuánto califica el profesor.
   * Así, si hay una sola prueba de unidad o dos con valores distintos, tú defines cada una.
   */
  const renderSimpleAprovechamiento = (
    blockTitle: string,
    blockKey: "aprov1Categories" | "aprov2Categories"
  ) => {
    if (!activeSubject || !evaluation) return null;
    const categories = activeSubject[blockKey];
    const blockSummary =
      blockKey === "aprov1Categories" ? evaluation.aprov1 : evaluation.aprov2;
    const isPercentageMode = activeSubject.gradingMode === "percentage";

    const updateCategories = (next: AprovechamientoCategory[]) => {
      onUpdateSubject({ ...activeSubject, [blockKey]: next });
    };

    const r2 = (n: number) => Math.round(n * 100) / 100;

    const rows = categories.flatMap((cat, catIdx) => {
      const weights = getItemWeights(cat);
      return cat.items.map((item, itemIdx) => ({
        cat,
        catIdx,
        item,
        itemIdx,
        weight: weights[itemIdx] ?? 0,
      }));
    });

    const totalConfigured = r2(rows.reduce((a, r) => a + r.weight, 0));
    const missingToDistribute = r2(25 - totalConfigured);
    const isBalanced = Math.abs(missingToDistribute) <= 0.05;

    /** Aplica un cambio a una nota y recalcula el valor total del rubro */
    const patchItem = (
      catIdx: number,
      itemIdx: number,
      patch: Partial<GradeItem>
    ) => {
      const next = categories.map((c) => ({ ...c, items: [...c.items] }));
      const cat = next[catIdx];
      const currentWeights = getItemWeights(categories[catIdx]);
      // Fijar el valor explícito de cada nota del rubro para que nada se reparta "a ciegas"
      cat.items = cat.items.map((it, i) => ({
        ...it,
        weightPoints: currentWeights[i],
      }));
      cat.items[itemIdx] = { ...cat.items[itemIdx], ...patch };
      if (cat.items.length === 1 && patch.title !== undefined) {
        cat.name = patch.title;
      }
      cat.weightPoints = r2(
        cat.items.reduce((a, it) => a + Math.max(0, it.weightPoints ?? 0), 0)
      );
      updateCategories(next);
    };

    const removeRow = (catIdx: number, itemIdx: number) => {
      const next = categories.map((c) => ({ ...c, items: [...c.items] }));
      const cat = next[catIdx];
      const currentWeights = getItemWeights(categories[catIdx]);
      cat.items = cat.items
        .map((it, i) => ({ ...it, weightPoints: currentWeights[i] }))
        .filter((_, i) => i !== itemIdx);
      if (cat.items.length === 0) {
        updateCategories(next.filter((_, i) => i !== catIdx));
        return;
      }
      cat.weightPoints = r2(
        cat.items.reduce((a, it) => a + (it.weightPoints ?? 0), 0)
      );
      updateCategories(next);
    };

    const addRow = (
      name: string,
      weightPoints: number,
      kind: GradeItemKind = resolveGradeItemKind(name, name)
    ) => {
      const stamp = `${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 5)}`;
      updateCategories([
        ...categories,
        {
          id: `cat-${stamp}`,
          name,
          weightPoints,
          items: [
            {
              id: `it-${stamp}`,
              title: name,
              scoreObtained: null,
              maxScore: 10,
              weightPoints,
              kind,
            },
          ],
        },
      ]);
    };

    /** Escala proporcionalmente los valores de todas las notas para que sumen exactamente 25 */
    const normalizeTo25 = () => {
      if (totalConfigured <= 0) return;
      const factor = 25 / totalConfigured;
      const next = categories.map((c) => {
        const w = getItemWeights(c);
        const items = c.items.map((it, i) => ({
          ...it,
          weightPoints: r2(w[i] * factor),
        }));
        return {
          ...c,
          items,
          weightPoints: r2(items.reduce((a, it) => a + (it.weightPoints ?? 0), 0)),
        };
      });
      // Corregir diferencia de redondeo en la última nota
      const flatTotal = next.reduce((a, c) => a + c.weightPoints, 0);
      const diff = r2(25 - flatTotal);
      const lastCat = next[next.length - 1];
      if (lastCat && lastCat.items.length > 0 && diff !== 0) {
        const lastItem = lastCat.items[lastCat.items.length - 1];
        lastItem.weightPoints = r2((lastItem.weightPoints ?? 0) + diff);
        lastCat.weightPoints = r2(lastCat.weightPoints + diff);
      }
      updateCategories(next);
    };

    const toDisplay = (pts: number) =>
      isPercentageMode ? Math.round(pts * 4 * 10) / 10 : pts;
    const fromDisplay = (v: number) => (isPercentageMode ? v / 4 : v);

    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h4 className="text-sm font-extrabold text-[#002856]">
              {blockTitle}
            </h4>
            <p className="text-xs text-slate-500">
              Una fila por cada nota de tu profesor. Pon cuánto vale cada una y
              sobre cuánto te califica.
            </p>
          </div>
          <span className="rounded-lg bg-[#002856] px-3 py-1 text-xs font-extrabold text-white">
            Llevas: {blockSummary.earnedPoints} / 25 pts
          </span>
        </div>

        {/* Control de reparto de los 25 puntos */}
        <div
          className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-bold ${
            isBalanced
              ? "bg-emerald-50 text-emerald-800"
              : "bg-amber-50 text-amber-900"
          }`}
        >
          <span>
            {isBalanced
              ? "✓ Los valores suman exactamente 25 puntos"
              : missingToDistribute > 0
              ? `Has repartido ${totalConfigured} de 25 pts · faltan ${missingToDistribute} pts por asignar`
              : `Has repartido ${totalConfigured} de 25 pts · te pasaste por ${Math.abs(
                  missingToDistribute
                )} pts`}
          </span>
          {!isBalanced && totalConfigured > 0 && (
            <button
              type="button"
              onClick={normalizeTo25}
              className="rounded-md border border-amber-500 bg-white px-2.5 py-1 text-[11px] font-extrabold text-amber-900 hover:bg-amber-100"
            >
              Ajustar proporcionalmente a 25
            </button>
          )}
        </div>

        {/* Encabezados */}
        <div className="mt-3 hidden grid-cols-12 gap-2 px-1 text-[11px] font-bold uppercase tracking-wide text-slate-400 sm:grid">
          <div className="col-span-4">Nota que pone el profesor</div>
          <div className="col-span-2 text-center">
            Vale ({isPercentageMode ? "% de 25" : "pts"})
          </div>
          <div className="col-span-2 text-center">Tu nota</div>
          <div className="col-span-2 text-center">Sobre cuánto</div>
          <div className="col-span-2 text-right">Puntos</div>
        </div>

        <div className="mt-1.5 space-y-2">
          {rows.map(({ cat, catIdx, item, itemIdx, weight }) => {
            const maxScore = item.maxScore > 0 ? item.maxScore : 10;
            const graded =
              item.scoreObtained !== null && !Number.isNaN(item.scoreObtained);
            const earned = graded
              ? r2(
                  Math.min(1, Math.max(0, (item.scoreObtained ?? 0) / maxScore)) *
                    weight
                )
              : null;

            const kind = resolveGradeItemKind(item.title, cat.name, item.kind);
            const isPrueba = kind === "prueba";

            return (
              <div
                key={item.id}
                className={`grid grid-cols-2 items-center gap-2 rounded-xl border p-2.5 sm:grid-cols-12 ${
                  isPrueba
                    ? "border-[#002856]/30 bg-sky-50/40"
                    : "border-slate-200 bg-slate-50/70"
                }`}
              >
                <div className="col-span-2 flex items-center gap-1.5 sm:col-span-4">
                  <button
                    type="button"
                    onClick={() =>
                      patchItem(catIdx, itemIdx, {
                        kind: isPrueba ? "tarea" : "prueba",
                      })
                    }
                    title={
                      isPrueba
                        ? "Clasificado como PRUEBA (pesa igual que un examen en la estadística). Clic para cambiar a Tarea."
                        : "Clasificado como TAREA/DEBER (pesa suave en la estadística). Clic para cambiar a Prueba."
                    }
                    className={`shrink-0 rounded-md px-2 py-1 text-[10px] font-extrabold uppercase tracking-wide transition ${
                      isPrueba
                        ? "bg-[#002856] text-white shadow-sm hover:bg-[#003b7a]"
                        : "border border-slate-300 bg-white text-slate-600 hover:border-[#002856] hover:text-[#002856]"
                    }`}
                  >
                    {isPrueba ? "Prueba" : "Tarea"}
                  </button>
                  <input
                    type="text"
                    value={item.title}
                    onChange={(e) =>
                      patchItem(catIdx, itemIdx, { title: e.target.value })
                    }
                    placeholder="Ej. Prueba de unidad 1"
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:border-[#002856] focus:outline-none"
                  />
                </div>

                <label className="flex items-center justify-between gap-1 sm:col-span-2 sm:justify-center">
                  <span className="text-[11px] font-semibold text-slate-500 sm:hidden">
                    Vale
                  </span>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={toDisplay(weight)}
                    onChange={(e) =>
                      patchItem(catIdx, itemIdx, {
                        weightPoints: Math.max(
                          0,
                          fromDisplay(Number(e.target.value) || 0)
                        ),
                      })
                    }
                    className="w-20 rounded-lg border-2 border-[#002856]/40 bg-white px-2 py-1.5 text-center text-xs font-extrabold text-[#002856] focus:border-[#002856] focus:outline-none"
                  />
                </label>

                <label className="flex items-center justify-between gap-1 sm:col-span-2 sm:justify-center">
                  <span className="text-[11px] font-semibold text-slate-500 sm:hidden">
                    Tu nota
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Pend."
                    value={item.scoreObtained === null ? "" : item.scoreObtained}
                    onChange={(e) =>
                      patchItem(catIdx, itemIdx, {
                        scoreObtained:
                          e.target.value === ""
                            ? null
                            : Math.max(0, Number(e.target.value)),
                      })
                    }
                    className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-center text-xs font-bold text-emerald-700 placeholder:font-normal placeholder:text-slate-400 focus:border-[#002856] focus:outline-none"
                  />
                </label>

                <label className="flex items-center justify-between gap-1 sm:col-span-2 sm:justify-center">
                  <span className="text-[11px] font-semibold text-slate-500 sm:hidden">
                    Sobre
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-bold text-slate-400">/</span>
                    <input
                      type="number"
                      min="1"
                      step="0.5"
                      value={item.maxScore}
                      title="Sobre cuánto califica tu profesor esta nota (ej. 10, 20, 100)"
                      onChange={(e) =>
                        patchItem(catIdx, itemIdx, {
                          maxScore: Math.max(0.5, Number(e.target.value) || 10),
                        })
                      }
                      className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-center text-xs font-bold text-slate-700 focus:border-[#002856] focus:outline-none"
                    />
                  </div>
                </label>

                <div className="col-span-2 flex items-center justify-end gap-2">
                  <span className="text-xs font-extrabold text-[#002856]">
                    {earned !== null ? earned : "—"}
                    <span className="text-[10px] font-normal text-slate-400">
                      {" "}
                      / {r2(weight)}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => removeRow(catIdx, itemIdx)}
                    title="Quitar esta nota"
                    className="rounded p-1 text-slate-400 hover:bg-rose-100 hover:text-[#C8102E]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}

          {rows.length === 0 && (
            <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">
              Aún no hay notas aquí. Agrega la primera con los botones de abajo.
            </p>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5 pt-1">
          <span className="mr-1 text-[11px] font-bold text-slate-500">
            Agregar nota:
          </span>
          {QUICK_RUBRIC_PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => addRow(preset.name, preset.weight, preset.kind)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-[#002856] transition hover:border-[#002856] hover:bg-[#002856] hover:text-white"
            >
              + {preset.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => addRow("Nueva nota", Math.max(1, missingToDistribute), "tarea")}
            className="rounded-lg bg-[#002856]/10 px-2.5 py-1 text-[11px] font-bold text-[#002856] hover:bg-[#002856]/20"
          >
            + Otra (libre)
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Lista lateral de materias */}
      <div className="space-y-3 lg:col-span-4">
        <div className="flex gap-2">
          <button
            onClick={() => setShowAddCourseModal(true)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#002856] px-3 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#003b7a]"
          >
            <Plus className="h-4 w-4" /> Matricular Materia
          </button>
          <button
            onClick={() => setShowImportCodeModal(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-[#002856] shadow-sm hover:bg-slate-50"
          >
            <Share2 className="h-3.5 w-3.5" /> Código Curso
          </button>
        </div>

        <div className="space-y-2">
          {subjects.map((s) => {
            const ev = evaluateUCuencaSubject(s);
            const isSelected = activeSubject?.id === s.id;
            return (
              <button
                key={s.id}
                onClick={() => onSelectSubject(s.id)}
                className={`w-full rounded-xl border p-3.5 text-left transition ${
                  isSelected
                    ? "border-2 border-[#002856] bg-white shadow-md"
                    : "border-slate-200 bg-white/80 hover:border-slate-300 hover:bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold text-[#002856]">
                    {s.subjectCode} · Ciclo {s.cycle}
                  </span>
                  {s.attemptNumber > 1 && (
                    <span className="rounded bg-[#C8102E]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#C8102E]">
                      {s.attemptNumber}ª Mat.
                    </span>
                  )}
                </div>
                <div className="mt-0.5 text-sm font-extrabold text-slate-900">
                  {s.name}
                </div>
                <div className="mt-1.5 flex items-center justify-between text-xs text-slate-600">
                  <span>
                    Llevas:{" "}
                    <strong className="text-[#002856]">
                      {ev.currentTotalEarned}/100
                    </strong>
                  </span>
                  <span className="text-[11px] font-bold text-[#C8102E]">
                    {ev.pointsMissingFor60 > 0
                      ? `Faltan ${ev.pointsMissingFor60} p/ 60`
                      : "≥ 60 pts"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Editor principal */}
      <div className="space-y-5 lg:col-span-8">
        {!activeSubject || !evaluation || !mc ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
            Selecciona o matricula una materia para editar sus notas.
          </div>
        ) : (
          <>
            {/* Cabecera y Gráfico Visual de Distribución de Notas */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[#002856] px-2 py-0.5 font-mono text-xs font-bold text-white">
                      {activeSubject.subjectCode}
                    </span>
                    <h2 className="text-xl font-extrabold text-[#002856]">
                      {activeSubject.name}
                    </h2>
                  </div>
                  <p className="mt-1 text-xs font-medium text-slate-600">
                    {evaluation.explanation}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setShowSyllabusModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#002856]/30 bg-[#002856]/5 px-3 py-1.5 text-xs font-bold text-[#002856] hover:bg-[#002856]/10"
                  >
                    <FileUp className="h-3.5 w-3.5" /> Subir Sílabo PDF
                  </button>
                  <button
                    onClick={handleCopyShareCode}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" /> Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Compartir al Curso
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => onDeleteSubject(activeSubject.id)}
                    title="Eliminar materia"
                    className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-[#C8102E] hover:bg-rose-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Configuración rápida de cátedra */}
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
                <div>
                  <label className="text-[11px] font-bold text-slate-500">
                    Profesor / Ing.
                  </label>
                  <input
                    type="text"
                    placeholder="Nombre del docente"
                    value={activeSubject.professorName}
                    onChange={(e) =>
                      onUpdateSubject({
                        ...activeSubject,
                        professorName: e.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-[#002856] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-500">
                    Matrícula
                  </label>
                  <select
                    value={activeSubject.attemptNumber}
                    onChange={(e) =>
                      onUpdateSubject({
                        ...activeSubject,
                        attemptNumber: Number(e.target.value) as 1 | 2 | 3,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-[#002856] focus:outline-none"
                  >
                    <option value={1}>1ª Matrícula</option>
                    <option value={2}>2ª Matrícula</option>
                    <option value={3}>3ª Matrícula</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-500">
                    Tipo de Materia
                  </label>
                  <select
                    value={activeSubject.cognitiveProfile}
                    onChange={(e) =>
                      onUpdateSubject({
                        ...activeSubject,
                        cognitiveProfile: e.target.value as CognitiveProfile,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-[#002856] focus:outline-none"
                  >
                    {Object.entries(COGNITIVE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-500">
                    Formato de Pesos
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSubject({
                        ...activeSubject,
                        gradingMode:
                          activeSubject.gradingMode === "points"
                            ? "percentage"
                            : "points",
                      })
                    }
                    className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-[#002856] hover:bg-slate-100"
                  >
                    <Sliders className="h-3.5 w-3.5" />
                    {activeSubject.gradingMode === "points"
                      ? "Puntos (/25)"
                      : "Porcentajes (%)"}
                  </button>
                </div>
              </div>

              {/* Medidor Visual Principal: Meta 60 de 100 Puntos */}
              <div className="mt-4 rounded-xl border-2 border-[#002856]/15 bg-[#002856]/5 p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <span className="text-[11px] font-bold uppercase text-slate-500">
                      Tu Acumulado Hoy
                    </span>
                    <div className="text-2xl font-black text-[#002856]">
                      {evaluation.currentTotalEarned}{" "}
                      <span className="text-sm font-bold text-slate-500">
                        / 100 pts
                      </span>
                    </div>
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase text-slate-500">
                      Nota Mínima para Pasar
                    </span>
                    <div className="text-2xl font-black text-emerald-700">
                      60{" "}
                      <span className="text-sm font-bold text-slate-500">
                        / 100 pts
                      </span>
                    </div>
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase text-slate-500">
                      ¿Cuánto te falta para pasar?
                    </span>
                    <div className="text-2xl font-black text-[#C8102E]">
                      {evaluation.pointsMissingFor60 > 0
                        ? `Faltan ${evaluation.pointsMissingFor60} pts`
                        : "¡Meta 60 superada!"}
                    </div>
                  </div>
                </div>

                <div className="relative mt-3 h-4 w-full overflow-hidden rounded-full bg-white ring-1 ring-slate-300">
                  <div
                    className={`h-full rounded-full transition-all ${
                      evaluation.currentTotalEarned >= 60
                        ? "bg-emerald-600"
                        : "bg-[#002856]"
                    }`}
                    style={{
                      width: `${Math.min(100, evaluation.currentTotalEarned)}%`,
                    }}
                  />
                  <div
                    style={{ left: "60%" }}
                    className="absolute top-0 h-full w-1 bg-[#C8102E]"
                  />
                </div>
                <div className="relative mt-1 h-4 text-[10px] font-bold text-slate-500">
                  <span className="absolute left-0">0 pts</span>
                  <span
                    style={{ left: "60%" }}
                    className="absolute -translate-x-1/2 font-extrabold text-[#C8102E]"
                  >
                    ▲ 60 puntos (Aprobar Materia)
                  </span>
                  <span className="absolute right-0">100 pts</span>
                </div>
              </div>

              {/* Panel Estadístico Realista */}
              {(() => {
                const confBadge: Record<
                  typeof mc.dataConfidence,
                  { text: string; cls: string }
                > = {
                  "sin-datos": {
                    text: "Sin notas registradas",
                    cls: "bg-slate-200 text-slate-700",
                  },
                  preliminar: {
                    text: `Confianza preliminar (${mc.gradedWeightPoints}/100 pts eval.)`,
                    cls: "bg-amber-100 text-amber-900",
                  },
                  media: {
                    text: `Confianza media (${mc.gradedWeightPoints}/100 pts eval.)`,
                    cls: "bg-sky-100 text-[#002856]",
                  },
                  alta: {
                    text: `Confianza alta (${mc.gradedWeightPoints}/100 pts eval.)`,
                    cls: "bg-emerald-100 text-emerald-800",
                  },
                };
                const badge = confBadge[mc.dataConfidence];
                const maxBucketPct = Math.max(
                  1,
                  ...mc.histogram.map((h) => h.percentage)
                );
                const hasData = mc.dataConfidence !== "sin-datos";

                return (
                  <div className="mt-5 space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    {/* Diagnóstico transparente y nivel de confianza */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-extrabold uppercase tracking-wide text-[#002856]">
                        Análisis Estadístico Realista
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badge.cls}`}
                      >
                        {badge.text}
                      </span>
                    </div>

                    <p className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700">
                      {mc.diagnosticNote}
                    </p>

                    {/* Comparativa Aprovechamiento vs Examen + 3 Probabilidades coherentes (suman 100%) */}
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                      <div className="space-y-2.5 rounded-lg bg-white p-3.5 shadow-sm ring-1 ring-slate-200/70 md:col-span-6">
                        <div className="text-[11px] font-bold uppercase text-slate-500">
                          Tu Desempeño Real vs Probabilidades
                        </div>

                        {/* Comparativa Pruebas+Exámenes (peso fuerte) vs Deberes/Talleres */}
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="rounded-lg border border-[#002856]/25 bg-[#002856]/5 p-2">
                            <div className="text-[10px] font-extrabold text-[#002856]">
                              Pruebas y Exámenes (Peso Alto)
                            </div>
                            <div className="mt-0.5 text-base font-black text-[#002856]">
                              {mc.examAveragePct !== null
                                ? `${mc.examAveragePct}%`
                                : "—"}
                            </div>
                          </div>
                          <div className="rounded-lg bg-slate-50 p-2 ring-1 ring-slate-200">
                            <div className="text-[10px] font-bold text-slate-500">
                              Deberes y Talleres
                            </div>
                            <div className="mt-0.5 text-base font-extrabold text-slate-700">
                              {mc.courseworkAveragePct !== null
                                ? `${mc.courseworkAveragePct}%`
                                : "—"}
                            </div>
                          </div>
                        </div>

                        {/* 3 Probabilidades mutuamente excluyentes = 100% */}
                        <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                          <div className="rounded-lg bg-emerald-50 p-2 ring-1 ring-emerald-200">
                            <div className="text-[10px] font-bold text-emerald-800">
                              Directo
                            </div>
                            <div className="text-lg font-black text-emerald-700">
                              {hasData ? `${mc.probPassDirect}%` : "—"}
                            </div>
                          </div>
                          <div className="rounded-lg bg-amber-50 p-2 ring-1 ring-amber-200">
                            <div className="text-[10px] font-bold text-amber-800">
                              En Suspensión
                            </div>
                            <div className="text-lg font-black text-amber-700">
                              {hasData ? `${mc.probPassViaSuspension}%` : "—"}
                            </div>
                          </div>
                          <div className="rounded-lg bg-rose-50 p-2 ring-1 ring-rose-200">
                            <div className="text-[10px] font-bold text-[#C8102E]">
                              Reprobar
                            </div>
                            <div className="text-lg font-black text-[#C8102E]">
                              {hasData ? `${mc.probFailDefinitive}%` : "—"}
                            </div>
                          </div>
                        </div>
                        {hasData && (
                          <div className="text-[10px] font-medium text-slate-500">
                            Probabilidad de caer a examen de suspensión:{" "}
                            <strong>{mc.probNeedSuspension}%</strong> · Suma
                            Directo + Suspensión + Reprobar = 100%
                          </div>
                        )}
                      </div>

                      {/* Histograma normalizado a la barra más alta con divisor en 60 pts */}
                      <div className="flex flex-col justify-between rounded-lg bg-white p-3.5 shadow-sm ring-1 ring-slate-200/70 md:col-span-6">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-[#002856]">
                            Distribución Ruta Directa (Meta ≥ 60)
                          </span>
                          {hasData && (
                            <span className="text-[11px] font-bold text-slate-600">
                              Media:{" "}
                              <strong className="text-[#002856]">
                                {mc.expectedFinalTotal}
                              </strong>{" "}
                              pts
                            </span>
                          )}
                        </div>

                        <div className="mt-3 flex h-28 items-end gap-1.5 pt-2">
                          {mc.histogram.map((b, idx) => {
                            const barColor =
                              b.zone === "aprobado"
                                ? "bg-[#002856]"
                                : b.zone === "riesgo"
                                ? "bg-amber-500"
                                : "bg-[#C8102E]";
                            const relHeight =
                              b.percentage > 0
                                ? Math.max(8, (b.percentage / maxBucketPct) * 100)
                                : 3;
                            return (
                              <React.Fragment key={b.rangeLabel}>
                                {idx === 3 && (
                                  <div
                                    className="mx-0.5 flex h-20 flex-col items-center justify-end"
                                    title="Línea mínima de aprobación: 60 puntos"
                                  >
                                    <span className="mb-0.5 text-[9px] font-black text-[#C8102E]">
                                      60
                                    </span>
                                    <div className="h-full w-0.5 bg-[#C8102E]" />
                                  </div>
                                )}
                                <div className="flex flex-1 flex-col items-center gap-1">
                                  <span className="text-[9px] font-bold text-slate-600">
                                    {hasData ? `${Math.round(b.percentage)}%` : "—"}
                                  </span>
                                  <div className="flex h-16 w-full items-end rounded bg-slate-100">
                                    <div
                                      className={`w-full rounded ${
                                        hasData ? barColor : "bg-slate-200"
                                      } transition-all`}
                                      style={{
                                        height: `${hasData ? relHeight : 6}%`,
                                      }}
                                    />
                                  </div>
                                  <span className="text-[10px] font-bold text-slate-500">
                                    {b.rangeLabel}
                                  </span>
                                </div>
                              </React.Fragment>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* 3 Escenarios Concretos Accionables */}
                    <div>
                      <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[#002856]">
                        Escenarios Concretos: ¿Qué necesitas sacar para cerrar el ciclo?
                      </div>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        {mc.scenarios.map((sc) => (
                          <div
                            key={sc.id}
                            className={`rounded-lg border p-3 ${
                              sc.id === "realista"
                                ? "border-[#002856]/30 bg-white"
                                : sc.feasible
                                ? "border-slate-200 bg-white"
                                : "border-rose-200 bg-rose-50/60"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-extrabold text-[#002856]">
                                {sc.label}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                  sc.feasible
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-rose-100 text-[#C8102E]"
                                }`}
                              >
                                {sc.targetTotal} pts
                              </span>
                            </div>

                            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-bold">
                              {sc.neededAprovOver25 !== null && (
                                <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-800">
                                  Aprov.: {sc.neededAprovOver25}/25
                                </span>
                              )}
                              {sc.neededFinalOver30 !== null && (
                                <span className="rounded bg-[#002856]/10 px-2 py-0.5 text-[#002856]">
                                  Final: {sc.neededFinalOver30}/30
                                </span>
                              )}
                            </div>

                            <p className="mt-1.5 text-[11px] text-slate-600">
                              {sc.summary}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* 1. Aprovechamiento I (25 pts) */}
            {renderSimpleAprovechamiento(
              "1. Primer Aprovechamiento (25 puntos)",
              "aprov1Categories"
            )}

            {/* 2. Examen Interciclo (20 pts fijos) */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-l-4 border-l-[#004B93] border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <h4 className="text-sm font-extrabold text-[#002856]">
                  2. Examen de Interciclo (20 puntos fijos)
                </h4>
                <p className="text-xs text-slate-500">
                  Inamovible por reglamento. Déjalo vacío si todavía no lo das.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="20"
                  placeholder="Pendiente"
                  value={
                    activeSubject.intercicloExamScore === null
                      ? ""
                      : activeSubject.intercicloExamScore
                  }
                  onChange={(e) => {
                    const v =
                      e.target.value === ""
                        ? null
                        : Math.min(20, Math.max(0, Number(e.target.value)));
                    onUpdateSubject({
                      ...activeSubject,
                      intercicloExamScore: v,
                    });
                  }}
                  className="w-28 rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-right text-sm font-extrabold text-[#002856] placeholder:font-normal placeholder:text-slate-400 focus:border-[#002856] focus:outline-none"
                />
                <span className="text-xs font-bold text-slate-600">/ 20 pts</span>
              </div>
            </div>

            {/* 3. Aprovechamiento II (25 pts) */}
            {renderSimpleAprovechamiento(
              "3. Segundo Aprovechamiento (25 puntos)",
              "aprov2Categories"
            )}

            {/* 4. Examen Final (30 pts fijos) + Suspensión */}
            <div className="space-y-4 rounded-2xl border-l-4 border-l-[#002856] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-extrabold text-[#002856]">
                    4. Examen Final (30 puntos fijos · Mínimo 12/30 en este examen)
                  </h4>
                  <p className="text-xs text-slate-600">
                    Sumando Aprovechamientos + Interciclo llevas{" "}
                    <strong className="text-[#002856]">
                      {evaluation.preFinalEarned} puntos de 100
                    </strong>{" "}
                    (para pasar la materia necesitas llegar a{" "}
                    <strong>60 puntos</strong>).
                  </p>
                  {evaluation.minScoreNeededInFinalAssumingCurrentPreFinal !==
                    null && (
                    <p className="mt-1 text-xs font-bold text-[#C8102E]">
                      Para completar los 60 puntos y pasar directo necesitas sacar
                      mínimo{" "}
                      {evaluation.minScoreNeededInFinalAssumingCurrentPreFinal} /
                      30 en el Examen Final.
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="30"
                    placeholder="Pendiente"
                    value={
                      activeSubject.finalExamScore === null
                        ? ""
                        : activeSubject.finalExamScore
                    }
                    onChange={(e) => {
                      const v =
                        e.target.value === ""
                          ? null
                          : Math.min(30, Math.max(0, Number(e.target.value)));
                      onUpdateSubject({
                        ...activeSubject,
                        finalExamScore: v,
                      });
                    }}
                    className="w-28 rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-right text-sm font-extrabold text-[#002856] placeholder:font-normal placeholder:text-slate-400 focus:border-[#002856] focus:outline-none"
                  />
                  <span className="text-xs font-bold text-slate-600">
                    / 30 pts
                  </span>
                </div>
              </div>

              {(evaluation.state === "EN_SUSPENSION" ||
                evaluation.state === "APROBADO_EN_SUSPENSION" ||
                evaluation.state === "REPROBADO_DEFINITIVO" ||
                activeSubject.suspensionExamScore !== null) && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C8102E]" />
                    <div>
                      <div className="text-xs font-extrabold text-[#C8102E]">
                        Examen de Suspensión (30 pts · Reemplaza la nota del
                        Final)
                      </div>
                      <p className="text-[11px] text-slate-700">
                        Requiere mínimo 12/30 y sumar al menos 60/100 puntos
                        totales (actualmente llevas {evaluation.preFinalEarned}{" "}
                        pts previos).
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="30"
                      placeholder="Susp."
                      value={
                        activeSubject.suspensionExamScore === null
                          ? ""
                          : activeSubject.suspensionExamScore
                      }
                      onChange={(e) => {
                        const v =
                          e.target.value === ""
                            ? null
                            : Math.min(30, Math.max(0, Number(e.target.value)));
                        onUpdateSubject({
                          ...activeSubject,
                          suspensionExamScore: v,
                        });
                      }}
                      className="w-24 rounded-lg border-2 border-rose-300 bg-white px-2.5 py-1.5 text-right text-sm font-extrabold text-[#C8102E]"
                    />
                    <span className="text-xs font-bold text-[#C8102E]">/ 30</span>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Modal Matricular Materia */}
      {showAddCourseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl">
            <h3 className="text-lg font-extrabold text-[#002856]">
              Matricular Asignatura en tu Ciclo
            </h3>
            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Elegir de la malla oficial ({activeCareer.name})
                </label>
                <select
                  value={selectedCurriculumCode}
                  onChange={(e) => setSelectedCurriculumCode(e.target.value)}
                  className="mt-1 w-full rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                >
                  {activeCareer.subjects.map((s) => (
                    <option key={s.code} value={s.code}>
                      [Ciclo {s.cycle}] {s.name} ({s.credits} créd.)
                    </option>
                  ))}
                </select>
              </div>

              <div className="border-t border-slate-200 pt-3">
                <label className="block text-xs font-bold text-slate-700">
                  O escribe una materia libre / inglés / optativa
                </label>
                <input
                  type="text"
                  placeholder="Dejar vacío si elegiste arriba"
                  value={customCourseName}
                  onChange={(e) => setCustomCourseName(e.target.value)}
                  className="mt-1 w-full rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                />
                {customCourseName.trim() && (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={customCourseCycle}
                      onChange={(e) =>
                        setCustomCourseCycle(Number(e.target.value) || 1)
                      }
                      placeholder="Ciclo"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                    />
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={customCourseCredits}
                      onChange={(e) =>
                        setCustomCourseCredits(Number(e.target.value) || 5)
                      }
                      placeholder="Créditos"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Número de matrícula
                </label>
                <select
                  value={newCourseAttempt}
                  onChange={(e) =>
                    setNewCourseAttempt(Number(e.target.value) as 1 | 2 | 3)
                  }
                  className="mt-1 w-full rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                >
                  <option value={1}>Primera matrícula</option>
                  <option value={2}>Segunda matrícula</option>
                  <option value={3}>Tercera matrícula</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setShowAddCourseModal(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleCreateEnrolledFromMalla}
                  className="rounded-xl bg-[#002856] px-5 py-2 text-xs font-bold text-white hover:bg-[#003b7a]"
                >
                  Agregar Materia
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Código de Curso */}
      {showImportCodeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl">
            <h3 className="text-base font-extrabold text-[#002856]">
              Pegar Código de Compañero (KTX-...)
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Carga los porcentajes y unidades que armó un compañero de tu
              paralelo.
            </p>
            <form onSubmit={handleImportParallelCode} className="mt-4 space-y-3">
              <textarea
                rows={4}
                required
                placeholder="KTX-..."
                value={importCodeText}
                onChange={(e) => setImportCodeText(e.target.value)}
                className="w-full rounded-xl border-2 border-slate-300 bg-white p-2.5 font-mono text-xs text-slate-900 focus:border-[#002856] focus:outline-none"
              />
              {importError && (
                <p className="text-xs font-bold text-[#C8102E]">{importError}</p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowImportCodeModal(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#002856] px-4 py-2 text-xs font-bold text-white"
                >
                  Importar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Subir Sílabo PDF */}
      {showSyllabusModal && activeSubject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-[#002856]" />
              <h3 className="text-base font-extrabold text-[#002856]">
                Cargar Sílabo de {activeSubject.name}
              </h3>
            </div>
            <form onSubmit={handleParseSyllabusSubmit} className="mt-4 space-y-3">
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
                  O pega el texto de unidades / evaluación
                </label>
                <textarea
                  rows={4}
                  placeholder="UNIDAD 1: ..."
                  value={syllabusText}
                  onChange={(e) => setSyllabusText(e.target.value)}
                  className="mt-1 w-full rounded-xl border-2 border-slate-300 bg-white p-2.5 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500">
                  API Key Gemini opcional (vacío = extracción local sin costo)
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
                <p className="rounded-lg bg-slate-100 p-2 text-xs font-bold text-[#002856]">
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
                  {parsingSyllabus ? "Procesando..." : "Cargar Unidades"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
