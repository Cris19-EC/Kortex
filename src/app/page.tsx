"use client";

import React, {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  BarChart3,
  Calculator,
  GitFork,
  BookOpenCheck,
} from "lucide-react";
import {
  CareerCurriculum,
  CurriculumSubject,
  CurriculumSubjectStatus,
  EnrolledSubject,
  StudentProfile,
} from "@/domain/types";
import { CIENCIAS_QUIMICAS_CURRICULA } from "@/data/ciencias-quimicas-mallas";
import {
  StoredStudentWorkspace,
  buildBlankStudentWorkspace,
  buildInitialSeedWorkspace,
  localDB,
} from "@/db/local-db";
import { runCycleMonteCarloSummary } from "@/engine/monte-carlo";
import {
  computeGlobalGradeSummary,
  evaluateCurriculumForStudent,
} from "@/engine/curriculum-graph";
import { generateCycleNeuroDashboard } from "@/engine/neuro-advisor";
import { NavbarHeader } from "@/components/NavbarHeader";
import { OverviewTab } from "@/components/OverviewTab";
import { SubjectGradeEditor } from "@/components/SubjectGradeEditor";
import { CurriculumMapTab } from "@/components/CurriculumMapTab";
import { NeuroAdvisorTab } from "@/components/NeuroAdvisorTab";

type ActiveTab = "resumen" | "materias" | "malla" | "neuro";

export default function HomePage() {
  const [workspaces, setWorkspaces] = useState<StoredStudentWorkspace[]>([]);
  const [activeStudentId, setActiveStudentId] = useState<string>("");
  const [activeTab, setActiveTab] = useState<ActiveTab>("resumen");
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(
    null
  );
  const [hydrated, setHydrated] = useState(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSaveRef = useRef<StoredStudentWorkspace | null>(null);

  useEffect(() => {
    let mounted = true;
    async function loadFromIndexedDB() {
      if (!localDB) return;
      let existing = await localDB.workspaces.toArray();

      // Migrar automáticamente el perfil demo antiguo a Ingeniería Industrial UCuenca
      const oldDemoIdx = existing.findIndex(
        (w) =>
          w.studentId === "estudiante-principal" &&
          w.profile.fullName === "Estudiante Ciencias Químicas"
      );
      if (oldDemoIdx !== -1) {
        const freshIndustrialSeed = buildInitialSeedWorkspace();
        await localDB.workspaces.put(freshIndustrialSeed);
        existing[oldDemoIdx] = freshIndustrialSeed;
      }

      if (existing.length === 0) {
        const seed = buildInitialSeedWorkspace();
        await localDB.workspaces.put(seed);
        existing = [seed];
      }

      const savedId =
        window.localStorage.getItem("kortex_active_student") ??
        existing[0].studentId;
      const chosen =
        existing.find((w) => w.studentId === savedId) ?? existing[0];

      if (mounted) {
        setWorkspaces(existing);
        setActiveStudentId(chosen.studentId);
        setSelectedSubjectId(chosen.enrolledSubjects[0]?.id ?? null);
        setHydrated(true);
      }
    }
    loadFromIndexedDB();
    return () => {
      mounted = false;
    };
  }, []);

  const activeWorkspace = useMemo(
    () =>
      workspaces.find((w) => w.studentId === activeStudentId) ??
      workspaces[0] ??
      buildInitialSeedWorkspace(),
    [workspaces, activeStudentId]
  );

  // Volcar cualquier guardado pendiente si el estudiante cierra o cambia de pestaña
  useEffect(() => {
    const flushPending = () => {
      if (pendingSaveRef.current && localDB) {
        localDB.workspaces.put(pendingSaveRef.current);
        pendingSaveRef.current = null;
      }
    };
    window.addEventListener("beforeunload", flushPending);
    return () => {
      flushPending();
      window.removeEventListener("beforeunload", flushPending);
    };
  }, []);

  const persistWorkspace = (
    updated: StoredStudentWorkspace,
    immediate = false
  ) => {
    const stamped = { ...updated, updatedAt: new Date().toISOString() };
    setWorkspaces((prev) => {
      const exists = prev.some((w) => w.studentId === stamped.studentId);
      return exists
        ? prev.map((w) => (w.studentId === stamped.studentId ? stamped : w))
        : [...prev, stamped];
    });

    if (!localDB) return;
    if (immediate) {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      pendingSaveRef.current = null;
      localDB.workspaces.put(stamped);
      return;
    }

    // Guardado en segundo plano con debounce (320ms) para cero trabas al teclear
    pendingSaveRef.current = stamped;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      if (pendingSaveRef.current && localDB) {
        localDB.workspaces.put(pendingSaveRef.current);
        pendingSaveRef.current = null;
      }
    }, 320);
  };

  const allCurricula = useMemo<CareerCurriculum[]>(
    () => [
      ...CIENCIAS_QUIMICAS_CURRICULA,
      ...(activeWorkspace.customCurricula ?? []),
    ],
    [activeWorkspace.customCurricula]
  );

  const activeCareer = useMemo<CareerCurriculum>(
    () =>
      allCurricula.find((c) => c.id === activeWorkspace.profile.careerId) ??
      CIENCIAS_QUIMICAS_CURRICULA[0],
    [allCurricula, activeWorkspace.profile.careerId]
  );

  // Diferir los cálculos estadísticos pesados para que el teclado responda en 0ms (120fps)
  const deferredSubjects = useDeferredValue(activeWorkspace.enrolledSubjects);
  const enrolledCodesKey = activeWorkspace.enrolledSubjects
    .map((s) => s.subjectCode)
    .join(",");

  const mcSummary = useMemo(
    () => runCycleMonteCarloSummary(deferredSubjects, 2500),
    [deferredSubjects]
  );

  const regularityReport = useMemo(
    () =>
      evaluateCurriculumForStudent(
        activeCareer,
        activeWorkspace.curriculumHistory,
        activeWorkspace.profile.referenceCycle,
        enrolledCodesKey ? enrolledCodesKey.split(",") : []
      ),
    [
      activeCareer,
      activeWorkspace.curriculumHistory,
      activeWorkspace.profile.referenceCycle,
      enrolledCodesKey,
    ]
  );

  const neuroDashboard = useMemo(
    () =>
      generateCycleNeuroDashboard(
        deferredSubjects,
        mcSummary.subjectResults,
        activeWorkspace.profile
      ),
    [deferredSubjects, mcSummary.subjectResults, activeWorkspace.profile]
  );

  const globalGradeSummary = useMemo(() => {
    const mcMap = new Map(
      mcSummary.subjectResults.map((r) => [r.subjectId, r])
    );
    const projections = activeWorkspace.enrolledSubjects.map((s) => {
      const r = mcMap.get(s.id);
      const hasData = r && r.dataConfidence !== "sin-datos";
      return {
        subjectCode: s.subjectCode,
        credits: s.credits,
        projectedGrade: hasData ? r.percentile50Realistic : null,
      };
    });
    return computeGlobalGradeSummary(
      activeCareer,
      activeWorkspace.curriculumHistory,
      activeWorkspace.curriculumGrades ?? {},
      projections
    );
  }, [
    activeCareer,
    activeWorkspace.curriculumHistory,
    activeWorkspace.curriculumGrades,
    activeWorkspace.enrolledSubjects,
    mcSummary.subjectResults,
  ]);

  const handleSwitchWorkspace = (studentId: string) => {
    setActiveStudentId(studentId);
    window.localStorage.setItem("kortex_active_student", studentId);
    const target = workspaces.find((w) => w.studentId === studentId);
    setSelectedSubjectId(target?.enrolledSubjects[0]?.id ?? null);
  };

  const handleCreateWorkspace = (
    name: string,
    careerId: string,
    cycle: number
  ) => {
    const created = buildBlankStudentWorkspace(name, careerId, cycle);
    persistWorkspace(created, true);
    setActiveStudentId(created.studentId);
    window.localStorage.setItem("kortex_active_student", created.studentId);
    setSelectedSubjectId(created.enrolledSubjects[0]?.id ?? null);
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(activeWorkspace, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kortex-ucuenca-${activeWorkspace.profile.fullName
      .toLowerCase()
      .replace(/\s+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (file: File) => {
    try {
      const txt = await file.text();
      const parsed = JSON.parse(txt) as StoredStudentWorkspace;
      if (!parsed.studentId || !parsed.profile) return;
      await persistWorkspace(parsed);
      setActiveStudentId(parsed.studentId);
    } catch {
      alert("El archivo JSON seleccionado no es un respaldo válido.");
    }
  };

  const handleUpdateSubject = (updated: EnrolledSubject) => {
    persistWorkspace({
      ...activeWorkspace,
      enrolledSubjects: activeWorkspace.enrolledSubjects.map((s) =>
        s.id === updated.id ? updated : s
      ),
    });
  };

  const handleAddSubject = (newSubj: EnrolledSubject) => {
    persistWorkspace({
      ...activeWorkspace,
      enrolledSubjects: [...activeWorkspace.enrolledSubjects, newSubj],
      curriculumHistory: {
        ...activeWorkspace.curriculumHistory,
        [newSubj.subjectCode]: "cursando",
      },
    });
    setSelectedSubjectId(newSubj.id);
    setActiveTab("materias");
  };

  const handleDeleteSubject = (id: string) => {
    const remaining = activeWorkspace.enrolledSubjects.filter(
      (s) => s.id !== id
    );
    persistWorkspace({
      ...activeWorkspace,
      enrolledSubjects: remaining,
    });
    setSelectedSubjectId(remaining[0]?.id ?? null);
  };

  const handleUpdateHistory = (
    code: string,
    status: CurriculumSubjectStatus
  ) => {
    persistWorkspace({
      ...activeWorkspace,
      curriculumHistory: {
        ...activeWorkspace.curriculumHistory,
        [code]: status,
      },
    });
  };

  const handleUpdatePassedGrade = (code: string, grade: number | null) => {
    const nextGrades = { ...(activeWorkspace.curriculumGrades ?? {}) };
    if (grade === null || Number.isNaN(grade)) {
      delete nextGrades[code];
    } else {
      nextGrades[code] = Math.min(100, Math.max(0, grade));
    }
    persistWorkspace({
      ...activeWorkspace,
      curriculumGrades: nextGrades,
    });
  };

  const handleUpdateProfile = (nextProfile: StudentProfile) => {
    persistWorkspace({
      ...activeWorkspace,
      profile: nextProfile,
    });
  };

  const handleModifyCareer = (
    mode: "new-career" | "add-subject" | "edit-subject" | "delete-subject",
    careerPayload?: CareerCurriculum,
    subjectPayload?: CurriculumSubject,
    targetCode?: string
  ) => {
    if (mode === "new-career" && careerPayload) {
      persistWorkspace({
        ...activeWorkspace,
        profile: {
          ...activeWorkspace.profile,
          careerId: careerPayload.id,
          faculty: careerPayload.faculty,
        },
        customCurricula: [...activeWorkspace.customCurricula, careerPayload],
      });
      return;
    }

    const ensureEditableCopy = (): {
      targetId: string;
      updatedCustoms: CareerCurriculum[];
    } => {
      const isAlreadyCustom = activeWorkspace.customCurricula.some(
        (c) => c.id === activeCareer.id
      );
      if (isAlreadyCustom) {
        return {
          targetId: activeCareer.id,
          updatedCustoms: [...activeWorkspace.customCurricula],
        };
      }
      const cloned: CareerCurriculum = {
        ...activeCareer,
        id: `${activeCareer.id}-editada`,
        name: `${activeCareer.name} (Mi Malla)`,
        subjects: [...activeCareer.subjects],
      };
      return {
        targetId: cloned.id,
        updatedCustoms: [...activeWorkspace.customCurricula, cloned],
      };
    };

    const { targetId, updatedCustoms } = ensureEditableCopy();
    const nextCustoms = updatedCustoms.map((c) => {
      if (c.id !== targetId) return c;
      if (mode === "add-subject" && subjectPayload) {
        return { ...c, subjects: [...c.subjects, subjectPayload] };
      }
      if (mode === "edit-subject" && subjectPayload && targetCode) {
        return {
          ...c,
          subjects: c.subjects.map((s) =>
            s.code === targetCode ? subjectPayload : s
          ),
        };
      }
      if (mode === "delete-subject" && targetCode) {
        return {
          ...c,
          subjects: c.subjects.filter((s) => s.code !== targetCode),
        };
      }
      return c;
    });

    persistWorkspace({
      ...activeWorkspace,
      profile: {
        ...activeWorkspace.profile,
        careerId: targetId,
      },
      customCurricula: nextCustoms,
    });
  };

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f6f9] text-[#002856]">
        <div className="text-center space-y-2">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-3 border-[#002856] border-t-transparent" />
          <p className="text-xs font-bold">Cargando Kórtex UCuenca...</p>
        </div>
      </div>
    );
  }

  const tabs: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
    {
      id: "resumen",
      label: "Panel Visual del Ciclo",
      icon: <BarChart3 className="h-4 w-4" />,
    },
    {
      id: "materias",
      label: "Notas y Rubros (25·20·25·30)",
      icon: <Calculator className="h-4 w-4" />,
    },
    {
      id: "malla",
      label: "Malla Ing. Industrial y Regularidad",
      icon: <GitFork className="h-4 w-4" />,
    },
    {
      id: "neuro",
      label: "Método de Estudio y Sílabos",
      icon: <BookOpenCheck className="h-4 w-4" />,
    },
  ];

  return (
    <div className="min-h-screen bg-[#f4f6f9] pb-16">
      <NavbarHeader
        activeWorkspace={activeWorkspace}
        allWorkspaces={workspaces}
        curricula={allCurricula}
        onSwitchWorkspace={handleSwitchWorkspace}
        onCreateWorkspace={handleCreateWorkspace}
        onRenameActiveProfile={(newName) =>
          handleUpdateProfile({
            ...activeWorkspace.profile,
            fullName: newName,
          })
        }
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
      />

      <main className="mx-auto max-w-7xl px-4 pt-5">
        {/* Pestañas Institucionales Blanco / Azul Marino */}
        <nav className="mb-6 flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
          {tabs.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
                  active
                    ? "bg-[#002856] text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-[#002856]"
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>

        {activeTab === "resumen" && (
          <OverviewTab
            subjects={activeWorkspace.enrolledSubjects}
            mcSummary={mcSummary}
            regularityReport={regularityReport}
            globalGradeSummary={globalGradeSummary}
            neuroDashboard={neuroDashboard}
            onSelectSubjectToEdit={(id) => {
              setSelectedSubjectId(id);
              setActiveTab("materias");
            }}
            onGoToTab={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === "materias" && (
          <SubjectGradeEditor
            subjects={activeWorkspace.enrolledSubjects}
            selectedSubjectId={selectedSubjectId}
            activeCareer={activeCareer}
            mcResults={mcSummary.subjectResults}
            onSelectSubject={setSelectedSubjectId}
            onUpdateSubject={handleUpdateSubject}
            onAddSubject={handleAddSubject}
            onDeleteSubject={handleDeleteSubject}
          />
        )}

        {activeTab === "malla" && (
          <CurriculumMapTab
            curricula={allCurricula}
            activeCareer={activeCareer}
            referenceCycle={activeWorkspace.profile.referenceCycle}
            history={activeWorkspace.curriculumHistory}
            curriculumGrades={activeWorkspace.curriculumGrades ?? {}}
            globalGradeSummary={globalGradeSummary}
            report={regularityReport}
            enrolledSubjects={activeWorkspace.enrolledSubjects}
            onChangeCareer={(careerId) =>
              handleUpdateProfile({
                ...activeWorkspace.profile,
                careerId,
              })
            }
            onChangeReferenceCycle={(referenceCycle) =>
              handleUpdateProfile({
                ...activeWorkspace.profile,
                referenceCycle,
              })
            }
            onUpdateSubjectHistory={handleUpdateHistory}
            onUpdatePassedGrade={handleUpdatePassedGrade}
            onEnrollCourseFromMalla={handleAddSubject}
            onAddCustomCareerOrSubject={handleModifyCareer}
          />
        )}

        {activeTab === "neuro" && (
          <NeuroAdvisorTab
            profile={activeWorkspace.profile}
            subjects={activeWorkspace.enrolledSubjects}
            neuroDashboard={neuroDashboard}
            onUpdateProfile={handleUpdateProfile}
            onUpdateSubject={handleUpdateSubject}
          />
        )}
      </main>
    </div>
  );
}
