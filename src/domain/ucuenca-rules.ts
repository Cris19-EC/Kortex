import {
  AprovechamientoCategory,
  EnrolledSubject,
  GradeItemKind,
  SharedCourseTemplatePayload,
} from "./types";

/** Constantes oficiales del Reglamento de Evaluación Estudiantil — Universidad de Cuenca */
export const UCUENCA_CONSTANTS = {
  APROV1_MAX: 25,
  INTERCICLO_MAX: 20,
  APROV2_MAX: 25,
  PREFINAL_MAX: 70,
  FINAL_MAX: 30,
  SUSPENSION_MAX: 30,
  TOTAL_MAX: 100,
  /** Mínimo acumulado sobre 70 para tener derecho a rendir Examen Final */
  MIN_PREFINAL_FOR_FINAL: 30,
  /** Mínimo obligatorio en Examen Final o Suspensión (40% de 30 = 12 pts) */
  MIN_EXAM_FINAL_OR_SUSPENSION: 12,
  /** Puntaje mínimo total sobre 100 para aprobar la asignatura */
  MIN_TOTAL_TO_PASS: 60,
} as const;

export type UCuencaAcademicState =
  | "EN_CURSO"
  | "RIESGO_CRITICO_PREFINAL"
  | "REPROBADO_SIN_DERECHO_A_FINAL"
  | "HABILITADO_A_FINAL"
  | "APROBADO_DIRECTO"
  | "EN_SUSPENSION"
  | "APROBADO_EN_SUSPENSION"
  | "REPROBADO_DEFINITIVO";

export interface BlockEvaluationSummary {
  earnedPoints: number;
  gradedWeightPoints: number;
  pendingWeightPoints: number;
  configuredTotalWeight: number;
  isWeightValid: boolean;
  performanceRatio: number | null;
}

export interface SubjectGradeEvaluation {
  aprov1: BlockEvaluationSummary;
  intercicloEarned: number;
  intercicloGraded: boolean;
  aprov2: BlockEvaluationSummary;
  preFinalEarned: number;
  preFinalGradedWeight: number;
  preFinalPendingWeight: number;
  maxPossiblePreFinal: number;
  canStillReach30PreFinal: boolean;
  hasReached30PreFinal: boolean;
  finalEarned: number | null;
  suspensionEarned: number | null;
  currentTotalEarned: number;
  pointsLostSoFar: number;
  /** Puntos exactos que faltan desde el acumulado actual para llegar a los 60 puntos de aprobación */
  pointsMissingFor60: number;
  maxPossibleTotalWithoutSuspension: number;
  /** Nota mínima necesaria en el Examen Final (considerando el candado >=12/30 y >=60/100) */
  minScoreNeededInFinalAssumingCurrentPreFinal: number | null;
  /** Promedio porcentual requerido en TODO lo que falta del ciclo para llegar a 60 directo */
  requiredAverageRatioOnRemainingToPassDirect: number | null;
  /** Promedio porcentual requerido en lo que falta del Pre-Final para habilitar (>=30/70) */
  requiredAverageRatioToEnableFinal: number | null;
  state: UCuencaAcademicState;
  stateLabel: string;
  explanation: string;
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

/**
 * Evalúa un bloque de Aprovechamiento (25 puntos) con categorías e ítems editables.
 * Si los pesos configurados por el estudiante no suman exactamente 25, los escala
 * proporcionalmente a 25 para proteger la integridad matemática, y reporta `isWeightValid`.
 */
/**
 * Valor en puntos (sobre 25) de cada nota de un rubro.
 * Si el estudiante definió el valor de cada nota se usa tal cual; si no, el peso del rubro
 * se reparte en partes iguales entre sus notas.
 */
export function getItemWeights(cat: AprovechamientoCategory): number[] {
  if (cat.items.length === 0) return [];
  const hasExplicit = cat.items.some((i) => typeof i.weightPoints === "number");
  const equalShare = Math.max(0, cat.weightPoints) / cat.items.length;
  return cat.items.map((i) =>
    hasExplicit ? Math.max(0, i.weightPoints ?? equalShare) : equalShare
  );
}

/** Suma de los valores configurados en un bloque de aprovechamiento (idealmente 25) */
export function getBlockConfiguredTotal(categories: AprovechamientoCategory[]): number {
  return categories.reduce(
    (acc, c) =>
      acc +
      (c.items.length === 0
        ? Math.max(0, c.weightPoints)
        : getItemWeights(c).reduce((a, b) => a + b, 0)),
    0
  );
}

export function evaluateAprovechamientoBlock(
  categories: AprovechamientoCategory[]
): BlockEvaluationSummary {
  const configuredTotalWeight = round2(getBlockConfiguredTotal(categories));
  const isWeightValid = Math.abs(configuredTotalWeight - UCUENCA_CONSTANTS.APROV1_MAX) <= 0.05;
  const normFactor =
    configuredTotalWeight > 0 ? UCUENCA_CONSTANTS.APROV1_MAX / configuredTotalWeight : 0;

  let earnedPoints = 0;
  let gradedWeightPoints = 0;
  let pendingWeightPoints = 0;

  for (const cat of categories) {
    if (cat.items.length === 0) {
      pendingWeightPoints += Math.max(0, cat.weightPoints) * normFactor;
      continue;
    }

    const itemWeights = getItemWeights(cat);
    for (let idx = 0; idx < cat.items.length; idx++) {
      const item = cat.items[idx];
      const perItemWeight = itemWeights[idx] * normFactor;
      if (perItemWeight === 0) continue;
      const maxScore = item.maxScore > 0 ? item.maxScore : 10;
      if (item.scoreObtained === null || Number.isNaN(item.scoreObtained)) {
        pendingWeightPoints += perItemWeight;
      } else {
        const clampedRatio = clamp(item.scoreObtained / maxScore, 0, 1);
        earnedPoints += clampedRatio * perItemWeight;
        gradedWeightPoints += perItemWeight;
      }
    }
  }

  const performanceRatio =
    gradedWeightPoints > 0 ? clamp(earnedPoints / gradedWeightPoints, 0, 1) : null;

  return {
    earnedPoints: round2(earnedPoints),
    gradedWeightPoints: round2(gradedWeightPoints),
    pendingWeightPoints: round2(pendingWeightPoints),
    configuredTotalWeight,
    isWeightValid,
    performanceRatio,
  };
}

/**
 * Evalúa integralmente una materia bajo el Reglamento Oficial de la Universidad de Cuenca:
 * - Aprovechamiento I (25) + Interciclo (20) + Aprovechamiento II (25) = 70 Pre-Final
 * - Candado 1: Pre-Final >= 30/70 obligatorio para rendir Examen Final o Suspensión
 * - Candado 2: Examen Final >= 12/30 obligatorio Y Total >= 60/100 para aprobar directo
 * - Candado 3: Examen de Suspensión (30 pts) reemplaza la nota del Examen Final; exige >= 12/30 y Total >= 60/100
 */
export function evaluateUCuencaSubject(subject: EnrolledSubject): SubjectGradeEvaluation {
  const aprov1 = evaluateAprovechamientoBlock(subject.aprov1Categories);
  const aprov2 = evaluateAprovechamientoBlock(subject.aprov2Categories);

  const intercicloGraded =
    subject.intercicloExamScore !== null && !Number.isNaN(subject.intercicloExamScore);
  const intercicloEarned = intercicloGraded
    ? round2(clamp(subject.intercicloExamScore!, 0, UCUENCA_CONSTANTS.INTERCICLO_MAX))
    : 0;
  const intercicloPending = intercicloGraded ? 0 : UCUENCA_CONSTANTS.INTERCICLO_MAX;

  const preFinalEarned = round2(aprov1.earnedPoints + intercicloEarned + aprov2.earnedPoints);
  const preFinalGradedWeight = round2(
    aprov1.gradedWeightPoints +
      (intercicloGraded ? UCUENCA_CONSTANTS.INTERCICLO_MAX : 0) +
      aprov2.gradedWeightPoints
  );
  const preFinalPendingWeight = round2(
    aprov1.pendingWeightPoints + intercicloPending + aprov2.pendingWeightPoints
  );
  const maxPossiblePreFinal = round2(preFinalEarned + preFinalPendingWeight);

  const canStillReach30PreFinal =
    maxPossiblePreFinal >= UCUENCA_CONSTANTS.MIN_PREFINAL_FOR_FINAL - 1e-6;
  const hasReached30PreFinal =
    preFinalEarned >= UCUENCA_CONSTANTS.MIN_PREFINAL_FOR_FINAL - 1e-6;
  const isPreFinalClosed = preFinalPendingWeight <= 0.01;

  const finalGraded =
    subject.finalExamScore !== null && !Number.isNaN(subject.finalExamScore);
  const finalEarned = finalGraded
    ? round2(clamp(subject.finalExamScore!, 0, UCUENCA_CONSTANTS.FINAL_MAX))
    : null;

  const suspensionGraded =
    subject.suspensionExamScore !== null && !Number.isNaN(subject.suspensionExamScore);
  const suspensionEarned = suspensionGraded
    ? round2(clamp(subject.suspensionExamScore!, 0, UCUENCA_CONSTANTS.SUSPENSION_MAX))
    : null;

  // Nota efectiva del bloque de 30 pts (si rindió suspensión, reemplaza al final)
  const effectiveExam30 =
    suspensionEarned !== null ? suspensionEarned : finalEarned !== null ? finalEarned : 0;

  const currentTotalEarned = round2(preFinalEarned + effectiveExam30);

  const totalGradedWeight = round2(
    preFinalGradedWeight + (finalEarned !== null || suspensionEarned !== null ? 30 : 0)
  );
  const pointsLostSoFar = round2(Math.max(0, totalGradedWeight - currentTotalEarned));
  const pointsMissingFor60 = round2(
    Math.max(0, UCUENCA_CONSTANTS.MIN_TOTAL_TO_PASS - currentTotalEarned)
  );
  const maxPossibleTotalWithoutSuspension = round2(
    maxPossiblePreFinal + (finalEarned !== null ? finalEarned : UCUENCA_CONSTANTS.FINAL_MAX)
  );

  // Nota mínima requerida en Examen Final suponiendo el acumulado Pre-Final actual (o cerrado)
  let minScoreNeededInFinalAssumingCurrentPreFinal: number | null = null;
  if (hasReached30PreFinal) {
    const rawNeeded = round2(UCUENCA_CONSTANTS.MIN_TOTAL_TO_PASS - preFinalEarned);
    const neededWithLock = Math.max(UCUENCA_CONSTANTS.MIN_EXAM_FINAL_OR_SUSPENSION, rawNeeded);
    minScoreNeededInFinalAssumingCurrentPreFinal =
      neededWithLock <= UCUENCA_CONSTANTS.FINAL_MAX ? neededWithLock : null;
  }

  // Promedio requerido sobre todo el puntaje restante (Pre-Final pendiente + Final si no se ha dado)
  const remainingWeightForDirect =
    preFinalPendingWeight + (finalEarned === null ? UCUENCA_CONSTANTS.FINAL_MAX : 0);
  let requiredAverageRatioOnRemainingToPassDirect: number | null = null;
  if (remainingWeightForDirect > 0 && canStillReach30PreFinal) {
    // Debe cumplir tanto llegar a 60 total como sacar >=12 en el final
    const pointsMissingTo60 = Math.max(
      0,
      UCUENCA_CONSTANTS.MIN_TOTAL_TO_PASS - (preFinalEarned + (finalEarned ?? 0))
    );
    // Si ya tiene p.ej. 54/70 y falta solo el final (30), igual necesita mínimo 12/30!
    const effectiveMissing =
      preFinalPendingWeight <= 0.01 && finalEarned === null
        ? Math.max(UCUENCA_CONSTANTS.MIN_EXAM_FINAL_OR_SUSPENSION, pointsMissingTo60)
        : pointsMissingTo60;

    requiredAverageRatioOnRemainingToPassDirect = round2(
      effectiveMissing / remainingWeightForDirect
    );
  }

  let requiredAverageRatioToEnableFinal: number | null = null;
  if (preFinalPendingWeight > 0 && !hasReached30PreFinal) {
    requiredAverageRatioToEnableFinal = round2(
      (UCUENCA_CONSTANTS.MIN_PREFINAL_FOR_FINAL - preFinalEarned) / preFinalPendingWeight
    );
  }

  // Máquina de estados oficial UCuenca centrada en la meta de 60/100 puntos
  let state: UCuencaAcademicState = "EN_CURSO";
  let stateLabel = "En curso";
  let explanation = "";

  if (!canStillReach30PreFinal || (isPreFinalClosed && !hasReached30PreFinal)) {
    state = "REPROBADO_SIN_DERECHO_A_FINAL";
    stateLabel = "Sin derecho a Examen Final (< 30 pts previos)";
    explanation =
      "Para aprobar se requieren 60/100 puntos, pero el reglamento exige sumar al menos 30 puntos antes del Examen Final para poder rendirlo.";
  } else if (isPreFinalClosed && hasReached30PreFinal) {
    if (finalEarned === null && suspensionEarned === null) {
      state = "HABILITADO_A_FINAL";
      const req = minScoreNeededInFinalAssumingCurrentPreFinal!;
      stateLabel = `Faltan ${pointsMissingFor60} pts para 60 (Necesitas ${req}/30 en Final)`;
      explanation =
        preFinalEarned > 48
          ? `Llevas ${preFinalEarned}/100 pts (solo te faltan ${pointsMissingFor60} pts para llegar a 60), pero recuerda que el Examen Final exige mínimo 12/30 para aprobar directo.`
          : `Llevas ${preFinalEarned}/100 pts acumulados. Para llegar a los 60 puntos y pasar la materia necesitas sacar al menos ${req}/30 en el Examen Final.`;
    } else if (
      finalEarned !== null &&
      finalEarned >= UCUENCA_CONSTANTS.MIN_EXAM_FINAL_OR_SUSPENSION &&
      round2(preFinalEarned + finalEarned) >= UCUENCA_CONSTANTS.MIN_TOTAL_TO_PASS
    ) {
      state = "APROBADO_DIRECTO";
      stateLabel = `Aprobado (${round2(preFinalEarned + finalEarned)} / 100 pts · Meta ≥ 60)`;
      explanation =
        "Superaste los 60 puntos sobre 100 requeridos para pasar la materia y cumpliste el mínimo de 12/30 en el Examen Final.";
    } else if (suspensionEarned === null) {
      state = "EN_SUSPENSION";
      const reqSusp = Math.max(
        UCUENCA_CONSTANTS.MIN_EXAM_FINAL_OR_SUSPENSION,
        round2(UCUENCA_CONSTANTS.MIN_TOTAL_TO_PASS - preFinalEarned)
      );
      stateLabel = `En Suspensión · Necesitas ${reqSusp}/30 para pasar con 60`;
      explanation =
        finalEarned !== null &&
        finalEarned < UCUENCA_CONSTANTS.MIN_EXAM_FINAL_OR_SUSPENSION &&
        preFinalEarned + finalEarned >= 60
          ? `Sumabas ${round2(
              preFinalEarned + finalEarned
            )}/100, pero sacaste ${finalEarned}/30 (< 12) en el Final. En Suspensión necesitas mínimo ${reqSusp}/30.`
          : `No alcanzaste los 60/100 puntos en el Final. El Examen de Suspensión reemplaza al Final: necesitas ${reqSusp}/30 para llegar a 60.`;
    } else if (
      suspensionEarned >= UCUENCA_CONSTANTS.MIN_EXAM_FINAL_OR_SUSPENSION &&
      round2(preFinalEarned + suspensionEarned) >= UCUENCA_CONSTANTS.MIN_TOTAL_TO_PASS
    ) {
      state = "APROBADO_EN_SUSPENSION";
      stateLabel = `Aprobado en Suspensión (${round2(preFinalEarned + suspensionEarned)} / 100 pts)`;
      explanation =
        "Pasaste la materia alcanzando los 60+ puntos sobre 100 y cumpliendo >= 12/30 en Suspensión.";
    } else {
      state = "REPROBADO_DEFINITIVO";
      stateLabel = `Reprobado (${currentTotalEarned} / 100 pts · Mínimo 60)`;
      explanation =
        "No se alcanzaron los 60 puntos sobre 100 requeridos para aprobar o el mínimo de 12/30 en Suspensión.";
    }
  } else {
    // Aún hay notas pendientes antes del Final
    if (
      requiredAverageRatioToEnableFinal !== null &&
      requiredAverageRatioToEnableFinal > 0.75
    ) {
      state = "RIESGO_CRITICO_PREFINAL";
      stateLabel = `Riesgo alto · Faltan ${pointsMissingFor60} pts para los 60`;
      explanation = `Llevas ${currentTotalEarned}/100 pts (pasas con 60). Atención urgente: asegúrate primero de llegar a 30 puntos antes del Examen Final para no quedar inhabilitado.`;
    } else {
      state = "EN_CURSO";
      const pctNeeded =
        requiredAverageRatioOnRemainingToPassDirect !== null
          ? Math.round(requiredAverageRatioOnRemainingToPassDirect * 100)
          : 0;
      stateLabel =
        pointsMissingFor60 > 0
          ? `Te faltan ${pointsMissingFor60} pts para pasar con 60`
          : `Ya sumas ${currentTotalEarned}/100 pts (Recuerda mín. 12/30 en Final)`;
      explanation =
        pctNeeded > 100
          ? `Llevas ${currentTotalEarned}/100 pts. Ya no alcanzan los puntos pendientes para llegar a 60 directo, pero puedes asegurar habilitar a Suspensión.`
          : `Se aprueba con 60 de 100 puntos: llevas ${currentTotalEarned} pts acumulados y te faltan ${pointsMissingFor60} pts (rendir al ${pctNeeded}% en los ${remainingWeightForDirect} pts restantes).`;
    }
  }

  return {
    aprov1,
    intercicloEarned,
    intercicloGraded,
    aprov2,
    preFinalEarned,
    preFinalGradedWeight,
    preFinalPendingWeight,
    maxPossiblePreFinal,
    canStillReach30PreFinal,
    hasReached30PreFinal,
    finalEarned,
    suspensionEarned,
    currentTotalEarned,
    pointsLostSoFar,
    pointsMissingFor60,
    maxPossibleTotalWithoutSuspension,
    minScoreNeededInFinalAssumingCurrentPreFinal,
    requiredAverageRatioOnRemainingToPassDirect,
    requiredAverageRatioToEnableFinal,
    state,
    stateLabel,
    explanation,
  };
}

/**
 * Determina si un ítem del aprovechamiento se comporta estadísticamente como una
 * 'prueba' (examen corto/lección bajo presión) o una 'tarea' (deberes/talleres).
 */
export function resolveGradeItemKind(
  itemTitle: string,
  categoryName: string,
  explicitKind?: GradeItemKind
): GradeItemKind {
  if (explicitKind === "prueba" || explicitKind === "tarea") {
    return explicitKind;
  }
  const combined = `${itemTitle} ${categoryName}`;
  return /prueba|lecci[oó]n|examen|parcial|control|quiz|test|eval/i.test(combined)
    ? "prueba"
    : "tarea";
}

/**
 * Genera un código portátil KTX-... (Base64URL UTF-8) para compartir la estructura
 * de evaluación y sílabo de un profesor con todo el paralelo por WhatsApp o enlace,
 * sin incluir ninguna calificación privada del estudiante.
 */
export function encodeCourseTemplateShareCode(subject: EnrolledSubject): string {
  const payload: SharedCourseTemplatePayload = {
    v: 1,
    careerId: subject.careerId,
    subjectCode: subject.subjectCode,
    subjectName: subject.name,
    professorName: subject.professorName,
    parallel: subject.parallel,
    cognitiveProfile: subject.cognitiveProfile,
    gradingMode: subject.gradingMode,
    aprov1Categories: subject.aprov1Categories.map((c) => ({
      name: c.name,
      weightPoints: c.weightPoints,
      itemTitles: c.items.map((i) => i.title),
      itemWeights: getItemWeights(c),
      itemKinds: c.items.map((i) => resolveGradeItemKind(i.title, c.name, i.kind)),
    })),
    aprov2Categories: subject.aprov2Categories.map((c) => ({
      name: c.name,
      weightPoints: c.weightPoints,
      itemTitles: c.items.map((i) => i.title),
      itemWeights: getItemWeights(c),
      itemKinds: c.items.map((i) => resolveGradeItemKind(i.title, c.name, i.kind)),
    })),
    syllabusUnits: subject.syllabusUnits.map((u) => ({
      unitNumber: u.unitNumber,
      title: u.title,
      weeks: u.weeks,
      topics: u.topics,
      difficulty: u.difficulty,
      examWeightHint: u.examWeightHint,
    })),
  };

  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `KTX-${b64}`;
}

export function decodeCourseTemplateShareCode(code: string): SharedCourseTemplatePayload | null {
  try {
    const trimmed = code.trim();
    if (!trimmed.startsWith("KTX-")) return null;
    let b64 = trimmed.slice(4).replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4 !== 0) b64 += "=";
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as SharedCourseTemplatePayload;
    if (parsed.v !== 1 || !parsed.subjectName) return null;
    return parsed;
  } catch {
    return null;
  }
}
