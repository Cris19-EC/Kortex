import {
  CareerCurriculum,
  CurriculumGradesMap,
  CurriculumHistoryMap,
  CurriculumSubject,
  CurriculumSubjectStatus,
} from "../domain/types";

export interface EvaluatedCurriculumNode {
  subject: CurriculumSubject;
  status: CurriculumSubjectStatus;
  /** Cuántas materias de ciclos superiores desbloquea directa o indirectamente (cuello de botella) */
  downstreamUnlockCount: number;
  /** Si el estudiante puede matricularse en ella en su próximo/actual ciclo */
  canEnrollNow: boolean;
  /** Qué número de matrícula le correspondería si la toma ahora (1, 2 o 3) */
  nextAttemptNumber: 1 | 2 | 3;
  missingPrerequisites: { code: string; name: string }[];
  isBottleneck: boolean;
}

export interface RegularityAndGratuityReport {
  careerTotalCredits: number;
  approvedCredits: number;
  progressPercentage: number;
  enrolledCredits: number;
  referenceCycleCredits: number;
  regularityRatio: number;
  /** >= 60% de los créditos del ciclo de referencia = Estudiante Regular */
  isRegularStudent: boolean;
  minCreditsNeededForRegular: number;
  failedCreditsCumulative: number;
  failedCreditsRatio: number;
  /** Si supera el 30% de créditos de la malla reprobados acumulados (riesgo pérdida total gratuidad) */
  exceededGratuity30PercentLimit: boolean;
  remainingCreditsMarginBeforeGratuityLoss: number;
  subjectsInSecondAttempt: EvaluatedCurriculumNode[];
  subjectsInThirdAttempt: EvaluatedCurriculumNode[];
  unlockedToEnroll: EvaluatedCurriculumNode[];
  blockedSubjects: EvaluatedCurriculumNode[];
  nodes: EvaluatedCurriculumNode[];
}

/**
 * Calcula recursivamente cuántas asignaturas posteriores dependen directa o indirectamente
 * de aprobar `subjectCode` en el grafo dirigido acíclico (DAG) de la malla curricular.
 */
export function computeDownstreamUnlockCounts(
  subjects: CurriculumSubject[]
): Record<string, number> {
  const dependentsMap = new Map<string, string[]>();
  for (const s of subjects) {
    dependentsMap.set(s.code, []);
  }
  for (const s of subjects) {
    for (const prereq of s.prerequisites) {
      if (!dependentsMap.has(prereq)) dependentsMap.set(prereq, []);
      dependentsMap.get(prereq)!.push(s.code);
    }
  }

  const result: Record<string, number> = {};
  for (const s of subjects) {
    const visited = new Set<string>();
    const stack = [...(dependentsMap.get(s.code) ?? [])];
    while (stack.length > 0) {
      const curr = stack.pop()!;
      if (!visited.has(curr)) {
        visited.add(curr);
        for (const nxt of dependentsMap.get(curr) ?? []) {
          if (!visited.has(nxt)) stack.push(nxt);
        }
      }
    }
    result[s.code] = visited.size;
  }
  return result;
}

/**
 * Evalúa la malla completa para estudiantes regulares y repetidores:
 * - Qué materias pueden agarrar según prerrequisitos cumplidos
 * - Detección de 2da y 3ra matrícula (prioridad obligatoria de arrastre)
 * - Condición de Estudiante Regular (>= 60% de créditos del nivel)
 * - Alerta temprana de Gratuidad (límite del 30% de créditos reprobados acumulados)
 */
export function evaluateCurriculumForStudent(
  curriculum: CareerCurriculum,
  history: CurriculumHistoryMap,
  referenceCycle = 1,
  plannedCourseCodes?: string[]
): RegularityAndGratuityReport {
  const byCode = new Map<string, CurriculumSubject>(
    curriculum.subjects.map((s) => [s.code, s])
  );
  const unlockCounts = computeDownstreamUnlockCounts(curriculum.subjects);

  const careerTotalCredits = curriculum.subjects.reduce((acc, s) => acc + s.credits, 0);
  let approvedCredits = 0;
  let failedCreditsCumulative = 0;

  const nodes: EvaluatedCurriculumNode[] = curriculum.subjects.map((subject) => {
    const status: CurriculumSubjectStatus = history[subject.code] ?? "pendiente";

    if (status === "aprobada") {
      approvedCredits += subject.credits;
    } else if (status === "reprobada_1") {
      failedCreditsCumulative += subject.credits;
    } else if (status === "reprobada_2") {
      failedCreditsCumulative += subject.credits * 2;
    }

    const missingPrerequisites = subject.prerequisites
      .filter((preCode) => history[preCode] !== "aprobada")
      .map((preCode) => ({
        code: preCode,
        name: byCode.get(preCode)?.name ?? preCode,
      }));

    const isAlreadyPassed = status === "aprobada";
    const canEnrollNow = !isAlreadyPassed && missingPrerequisites.length === 0;

    let nextAttemptNumber: 1 | 2 | 3 = 1;
    if (status === "reprobada_1") nextAttemptNumber = 2;
    if (status === "reprobada_2") nextAttemptNumber = 3;

    const downstreamUnlockCount = unlockCounts[subject.code] ?? 0;

    return {
      subject,
      status,
      downstreamUnlockCount,
      canEnrollNow,
      nextAttemptNumber,
      missingPrerequisites,
      isBottleneck: downstreamUnlockCount >= 3,
    };
  });

  // Créditos de referencia de un ciclo normal (promedio o el del ciclo seleccionado)
  const cycleSubjects = curriculum.subjects.filter((s) => s.cycle === referenceCycle);
  const referenceCycleCredits =
    cycleSubjects.length > 0
      ? cycleSubjects.reduce((acc, s) => acc + s.credits, 0)
      : Math.round(careerTotalCredits / Math.max(1, curriculum.totalCycles));

  // Créditos inscritos actualmente (ya sea pasados en plannedCourseCodes o marcados 'cursando')
  const enrolledSet = plannedCourseCodes
    ? new Set(plannedCourseCodes)
    : new Set(nodes.filter((n) => n.status === "cursando").map((n) => n.subject.code));

  const enrolledCredits = curriculum.subjects
    .filter((s) => enrolledSet.has(s.code))
    .reduce((acc, s) => acc + s.credits, 0);

  const minCreditsNeededForRegular = Math.ceil(
    referenceCycleCredits * curriculum.regularMinRatio
  );
  const regularityRatio =
    referenceCycleCredits > 0
      ? Math.round((enrolledCredits / referenceCycleCredits) * 100) / 100
      : 0;
  const isRegularStudent = enrolledCredits >= minCreditsNeededForRegular;

  const failedCreditsRatio =
    careerTotalCredits > 0
      ? Math.round((failedCreditsCumulative / careerTotalCredits) * 1000) / 1000
      : 0;
  const maxAllowedFailedCredits = Math.floor(
    careerTotalCredits * curriculum.gratuityMaxFailedRatio
  );
  const exceededGratuity30PercentLimit =
    failedCreditsCumulative >= maxAllowedFailedCredits && maxAllowedFailedCredits > 0;
  const remainingCreditsMarginBeforeGratuityLoss = Math.max(
    0,
    maxAllowedFailedCredits - failedCreditsCumulative
  );

  const unlockedToEnroll = nodes
    .filter((n) => n.canEnrollNow)
    .sort((a, b) => {
      // Prioridad 1: 3ra y 2da matrícula (arrastre obligatorio)
      if (b.nextAttemptNumber !== a.nextAttemptNumber) {
        return b.nextAttemptNumber - a.nextAttemptNumber;
      }
      // Prioridad 2: Ciclo más bajo
      if (a.subject.cycle !== b.subject.cycle) {
        return a.subject.cycle - b.subject.cycle;
      }
      // Prioridad 3: Mayor impacto en desbloquear materias futuras
      return b.downstreamUnlockCount - a.downstreamUnlockCount;
    });

  return {
    careerTotalCredits,
    approvedCredits,
    progressPercentage:
      careerTotalCredits > 0
        ? Math.round((approvedCredits / careerTotalCredits) * 1000) / 10
        : 0,
    enrolledCredits,
    referenceCycleCredits,
    regularityRatio,
    isRegularStudent,
    minCreditsNeededForRegular,
    failedCreditsCumulative,
    failedCreditsRatio,
    exceededGratuity30PercentLimit,
    remainingCreditsMarginBeforeGratuityLoss,
    subjectsInSecondAttempt: nodes.filter((n) => n.status === "reprobada_1"),
    subjectsInThirdAttempt: nodes.filter((n) => n.status === "reprobada_2"),
    unlockedToEnroll,
    blockedSubjects: nodes.filter((n) => n.status !== "aprobada" && !n.canEnrollNow),
    nodes,
  };
}

export interface CycleGradeAveragePoint {
  cycle: number;
  average: number;
  gradedCount: number;
}

export interface GlobalGradeSummary {
  totalPassedCount: number;
  gradedPassedCount: number;
  gradedPassedCredits: number;
  /** Promedio ponderado por créditos sobre 100 (oficial UCuenca) */
  weightedAverage100: number | null;
  /** Equivalente sobre 10 */
  weightedAverage10: number | null;
  /** Promedio aritmético simple sobre 100 */
  simpleAverage100: number | null;
  /** Promedio proyectado combinando aprobadas + proyección del ciclo actual */
  projectedGlobalWithCurrentCycle100: number | null;
  bestSubject: { code: string; name: string; grade: number } | null;
  lowestSubject: { code: string; name: string; grade: number } | null;
  cycleAverages: CycleGradeAveragePoint[];
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Calcula el Promedio Global de Carrera a partir de las notas finales (0..100)
 * de las materias marcadas como "aprobada", más la proyección del ciclo en curso.
 */
export function computeGlobalGradeSummary(
  curriculum: CareerCurriculum,
  history: CurriculumHistoryMap,
  curriculumGrades: CurriculumGradesMap = {},
  currentCycleProjections: { subjectCode: string; credits: number; projectedGrade: number | null }[] = []
): GlobalGradeSummary {
  const passedSubjects = curriculum.subjects.filter(
    (s) => history[s.code] === "aprobada"
  );

  let weightedSum = 0;
  let weightedCredits = 0;
  let simpleSum = 0;
  let gradedPassedCount = 0;

  let bestSubject: GlobalGradeSummary["bestSubject"] = null;
  let lowestSubject: GlobalGradeSummary["lowestSubject"] = null;

  const byCycle = new Map<number, { weightedSum: number; credits: number; count: number }>();

  for (const s of passedSubjects) {
    const g = curriculumGrades[s.code];
    if (typeof g !== "number" || Number.isNaN(g) || g < 0 || g > 100) continue;

    gradedPassedCount++;
    weightedSum += g * s.credits;
    weightedCredits += s.credits;
    simpleSum += g;

    if (!bestSubject || g > bestSubject.grade) {
      bestSubject = { code: s.code, name: s.name, grade: round2(g) };
    }
    if (!lowestSubject || g < lowestSubject.grade) {
      lowestSubject = { code: s.code, name: s.name, grade: round2(g) };
    }

    const curr = byCycle.get(s.cycle) ?? { weightedSum: 0, credits: 0, count: 0 };
    curr.weightedSum += g * s.credits;
    curr.credits += s.credits;
    curr.count++;
    byCycle.set(s.cycle, curr);
  }

  const weightedAverage100 =
    weightedCredits > 0 ? round2(weightedSum / weightedCredits) : null;
  const weightedAverage10 =
    weightedAverage100 !== null ? round2(weightedAverage100 / 10) : null;
  const simpleAverage100 =
    gradedPassedCount > 0 ? round2(simpleSum / gradedPassedCount) : null;

  // Proyección global incluyendo las materias actuales con notas registradas
  let projSum = weightedSum;
  let projCredits = weightedCredits;
  for (const cur of currentCycleProjections) {
    if (
      cur.projectedGrade !== null &&
      !Number.isNaN(cur.projectedGrade) &&
      history[cur.subjectCode] !== "aprobada"
    ) {
      projSum += cur.projectedGrade * cur.credits;
      projCredits += cur.credits;
    }
  }
  const projectedGlobalWithCurrentCycle100 =
    projCredits > 0 && (weightedCredits > 0 || currentCycleProjections.some((c) => c.projectedGrade !== null))
      ? round2(projSum / projCredits)
      : null;

  const cycleAverages: CycleGradeAveragePoint[] = Array.from(byCycle.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([cycle, data]) => ({
      cycle,
      average: round2(data.weightedSum / data.credits),
      gradedCount: data.count,
    }));

  return {
    totalPassedCount: passedSubjects.length,
    gradedPassedCount,
    gradedPassedCredits: weightedCredits,
    weightedAverage100,
    weightedAverage10,
    simpleAverage100,
    projectedGlobalWithCurrentCycle100,
    bestSubject,
    lowestSubject,
    cycleAverages,
  };
}
