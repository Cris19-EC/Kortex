import { EnrolledSubject } from "../domain/types";
import {
  UCUENCA_CONSTANTS,
  SubjectGradeEvaluation,
  evaluateUCuencaSubject,
  getBlockConfiguredTotal,
  getItemWeights,
  resolveGradeItemKind,
} from "../domain/ucuenca-rules";

export type DataConfidence = "sin-datos" | "preliminar" | "media" | "alta";

export interface PendingAssessmentLeverage {
  id: string;
  label: string;
  blockLabel: "Aprovechamiento I" | "Interciclo" | "Aprovechamiento II" | "Examen Final";
  weightPoints: number;
  passProbDeltaPoints: number;
  roiPerPoint: number;
}

export interface GradeHistogramBucket {
  rangeLabel: string;
  minScore: number;
  percentage: number;
  zone: "reprobado" | "riesgo" | "aprobado";
}

export interface ConcreteGradeScenario {
  id: "minimo" | "realista" | "seguro";
  label: string;
  targetTotal: number;
  neededAprovOver25: number | null;
  neededFinalOver30: number | null;
  feasible: boolean;
  summary: string;
}

export interface SubjectMonteCarloResult {
  subjectId: string;
  subjectName: string;
  iterations: number;
  gradedWeightPoints: number;
  dataConfidence: DataConfidence;
  courseworkAveragePct: number | null;
  examAveragePct: number | null;
  diagnosticNote: string;
  empiricalMeanRatio: number;
  probPassDirect: number;
  probNeedSuspension: number;
  probPassViaSuspension: number;
  probTotalPass: number;
  probFailBelow30PreFinal: number;
  probFailDefinitive: number;
  expectedFinalTotal: number;
  percentile10Critical: number;
  percentile50Realistic: number;
  percentile90Optimistic: number;
  histogram: GradeHistogramBucket[];
  scenarios: ConcreteGradeScenario[];
  highLeverageItems: PendingAssessmentLeverage[];
}

export interface CycleMonteCarloSummary {
  totalSubjects: number;
  subjectsWithGradesCount: number;
  subjectsWithoutGradesCount: number;
  probCleanSweepAllDirect: number;
  probPassAllIncludingSuspension: number;
  expectedSubjectsPassed: number;
  highestRiskSubject: SubjectMonteCarloResult | null;
  subjectResults: SubjectMonteCarloResult[];
}

function createPRNG(seed: number) {
  let state = seed >>> 0;
  return function nextRandom(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleStandardNormal(rng: () => number): number {
  const u1 = Math.max(1e-9, rng());
  const u2 = rng();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function logit(p: number): number {
  const cp = clamp(p, 0.02, 0.98);
  return Math.log(cp / (1 - cp));
}

function invLogit(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

interface PendingComponent {
  id: string;
  label: string;
  blockLabel: "Aprovechamiento I" | "Interciclo" | "Aprovechamiento II" | "Examen Final";
  weightPoints: number;
  isExam: boolean;
}

function collectPendingComponents(subject: EnrolledSubject): PendingComponent[] {
  const pending: PendingComponent[] = [];

  const extractFromBlock = (
    categories: EnrolledSubject["aprov1Categories"],
    blockLabel: "Aprovechamiento I" | "Aprovechamiento II"
  ) => {
    const rawSum = getBlockConfiguredTotal(categories);
    const norm = rawSum > 0 ? 25 / rawSum : 0;

    for (const cat of categories) {
      const catW =
        (cat.items.length === 0
          ? Math.max(0, cat.weightPoints)
          : getItemWeights(cat).reduce((a, b) => a + b, 0)) * norm;
      if (catW <= 0) continue;
      if (cat.items.length === 0) {
        pending.push({
          id: `${blockLabel}-${cat.id}`,
          label: `${cat.name} (${blockLabel})`,
          blockLabel,
          weightPoints: catW,
          isExam: resolveGradeItemKind(cat.name, cat.name) === "prueba",
        });
      } else {
        const weights = getItemWeights(cat);
        for (let wIdx = 0; wIdx < cat.items.length; wIdx++) {
          const item = cat.items[wIdx];
          const itemW = weights[wIdx] * norm;
          if (itemW <= 0) continue;
          if (item.scoreObtained === null || Number.isNaN(item.scoreObtained)) {
            pending.push({
              id: item.id,
              label:
                cat.items.length === 1
                  ? `${item.title} (${blockLabel})`
                  : `${item.title} (${cat.name})`,
              blockLabel,
              weightPoints: itemW,
              isExam: resolveGradeItemKind(item.title, cat.name, item.kind) === "prueba",
            });
          }
        }
      }
    }
  };

  extractFromBlock(subject.aprov1Categories, "Aprovechamiento I");

  if (subject.intercicloExamScore === null || Number.isNaN(subject.intercicloExamScore)) {
    pending.push({
      id: "interciclo-exam",
      label: "Examen Interciclo (20 pts)",
      blockLabel: "Interciclo",
      weightPoints: UCUENCA_CONSTANTS.INTERCICLO_MAX,
      isExam: true,
    });
  }

  extractFromBlock(subject.aprov2Categories, "Aprovechamiento II");

  if (subject.finalExamScore === null || Number.isNaN(subject.finalExamScore)) {
    pending.push({
      id: "final-exam",
      label: "Examen Final (30 pts)",
      blockLabel: "Examen Final",
      weightPoints: UCUENCA_CONSTANTS.FINAL_MAX,
      isExam: true,
    });
  }

  return pending;
}

function buildHistogram(totals: number[]): GradeHistogramBucket[] {
  const buckets = [
    { rangeLabel: "<40", minScore: 0, maxScore: 40, zone: "reprobado" as const },
    { rangeLabel: "40-49", minScore: 40, maxScore: 50, zone: "reprobado" as const },
    { rangeLabel: "50-59", minScore: 50, maxScore: 60, zone: "riesgo" as const },
    { rangeLabel: "60-69", minScore: 60, maxScore: 70, zone: "aprobado" as const },
    { rangeLabel: "70-79", minScore: 70, maxScore: 80, zone: "aprobado" as const },
    { rangeLabel: "80+", minScore: 80, maxScore: 101, zone: "aprobado" as const },
  ];

  const n = Math.max(1, totals.length);
  return buckets.map((b) => {
    const count = totals.filter((v) => v >= b.minScore && v < b.maxScore).length;
    return {
      rangeLabel: b.rangeLabel,
      minScore: b.minScore,
      percentage: round1((count / n) * 100),
      zone: b.zone,
    };
  });
}

function computeGradedWeightPoints(evalNow: SubjectGradeEvaluation): number {
  return round1(
    evalNow.preFinalGradedWeight +
      (evalNow.finalEarned !== null || evalNow.suspensionEarned !== null ? 30 : 0)
  );
}

function getDataConfidence(gradedWeightPoints: number): DataConfidence {
  if (gradedWeightPoints <= 0) return "sin-datos";
  if (gradedWeightPoints < 25) return "preliminar";
  if (gradedWeightPoints < 55) return "media";
  return "alta";
}

function stdDev(ratios: number[]): number | null {
  if (ratios.length < 2) return null;
  const mean = ratios.reduce((a, b) => a + b, 0) / ratios.length;
  const variance =
    ratios.reduce((a, r) => a + (r - mean) * (r - mean), 0) / (ratios.length - 1);
  return Math.sqrt(variance);
}

function buildDiagnosticNote(
  dataConfidence: DataConfidence,
  evalNow: SubjectGradeEvaluation,
  courseworkAveragePct: number | null,
  examAveragePct: number | null,
  probPassDirect: number
): string {
  if (dataConfidence === "sin-datos") {
    return "Aún no ingresas notas en esta materia. Registra al menos una prueba, deber o examen para proyectar tu rendimiento real.";
  }

  if (evalNow.state === "APROBADO_DIRECTO") {
    return `Materia aprobada con ${evalNow.currentTotalEarned}/100 puntos.`;
  }
  if (evalNow.state === "APROBADO_EN_SUSPENSION") {
    return `Materia aprobada en Suspensión con ${evalNow.currentTotalEarned}/100 puntos.`;
  }
  if (evalNow.state === "REPROBADO_SIN_DERECHO_A_FINAL") {
    return `Con ${evalNow.preFinalEarned} puntos previos no alcanzas el mínimo de 30/70 para rendir el Examen Final.`;
  }
  if (evalNow.state === "REPROBADO_DEFINITIVO") {
    return "No se alcanzó los 60/100 puntos o el mínimo de 12/30 en el Examen de Suspensión.";
  }

  if (courseworkAveragePct !== null && examAveragePct !== null) {
    const gap = courseworkAveragePct - examAveragePct;
    if (gap >= 18) {
      return `Brecha importante: llevas ${courseworkAveragePct}% en deberes/talleres, pero en pruebas y exámenes estás en ${examAveragePct}%. El riesgo real está en las evaluaciones tipo examen.`;
    }
    if (gap <= -12) {
      return `Rindes muy bien en pruebas y exámenes (${examAveragePct}% vs ${courseworkAveragePct}% en deberes/talleres). No regales puntos fáciles de tareas.`;
    }
  }

  if (examAveragePct === null && courseworkAveragePct !== null) {
    return `Solo llevas notas de deberes/talleres (${courseworkAveragePct}%). Las pruebas y exámenes pesan fuerte y aún no tienes notas de ese tipo: proyección referencial.`;
  }

  if (dataConfidence === "preliminar") {
    return `Estimación preliminar (${evalNow.preFinalGradedWeight}/100 pts evaluados). Ganará precisión con más pruebas o el Interciclo.`;
  }

  if (probPassDirect >= 70) {
    return `Ritmo sólido en pruebas y exámenes (${probPassDirect}% de pasar directo). Mantén la constancia en lo que resta.`;
  }
  if (probPassDirect >= 40) {
    return `Zona disputada (${probPassDirect}% directo). Cada punto en las pruebas restantes y el Final pesa mucho para evitar Suspensión.`;
  }
  return `Escenario exigente (${probPassDirect}% directo). Enfócate en las pruebas y el Examen Final que concentran el mayor peso.`;
}

function buildTargetScenario(
  id: "minimo" | "seguro",
  label: string,
  targetTotal: number,
  preferredFinalTarget: number,
  evalNow: SubjectGradeEvaluation,
  preFinalPendingW: number,
  finalPendingW: number
): ConcreteGradeScenario {
  if (
    evalNow.state === "REPROBADO_SIN_DERECHO_A_FINAL" ||
    evalNow.state === "REPROBADO_DEFINITIVO"
  ) {
    return {
      id,
      label,
      targetTotal,
      neededAprovOver25: null,
      neededFinalOver30: null,
      feasible: false,
      summary: "Ya no es matemáticamente alcanzable en este ciclo.",
    };
  }

  if (
    evalNow.state === "APROBADO_DIRECTO" ||
    evalNow.state === "APROBADO_EN_SUSPENSION" ||
    (evalNow.finalEarned !== null && evalNow.currentTotalEarned >= targetTotal)
  ) {
    return {
      id,
      label,
      targetTotal,
      neededAprovOver25: 0,
      neededFinalOver30: 0,
      feasible: true,
      summary: `Meta de ${targetTotal} pts ya cumplida (${evalNow.currentTotalEarned}/100).`,
    };
  }

  if (evalNow.state === "EN_SUSPENSION") {
    const reqSusp = round1(
      Math.max(UCUENCA_CONSTANTS.MIN_EXAM_FINAL_OR_SUSPENSION, targetTotal - evalNow.preFinalEarned)
    );
    const feasible = reqSusp <= UCUENCA_CONSTANTS.SUSPENSION_MAX;
    return {
      id,
      label,
      targetTotal,
      neededAprovOver25: null,
      neededFinalOver30: reqSusp,
      feasible,
      summary: feasible
        ? `Sacar al menos ${reqSusp}/30 en el Examen de Suspensión.`
        : `Requiere ${reqSusp}/30 en Suspensión (supera el máximo de 30).`,
    };
  }

  // Caso 1: Pre-Final cerrado, solo falta Examen Final
  if (preFinalPendingW <= 0.01 && finalPendingW > 0) {
    const reqFinal = round1(
      Math.max(UCUENCA_CONSTANTS.MIN_EXAM_FINAL_OR_SUSPENSION, targetTotal - evalNow.preFinalEarned)
    );
    const feasible = evalNow.hasReached30PreFinal && reqFinal <= UCUENCA_CONSTANTS.FINAL_MAX;
    return {
      id,
      label,
      targetTotal,
      neededAprovOver25: null,
      neededFinalOver30: reqFinal,
      feasible,
      summary: feasible
        ? `Pre-Final cerrado (${evalNow.preFinalEarned} pts): necesitas ${reqFinal}/30 en el Examen Final.`
        : `Necesitarías ${reqFinal}/30 en el Final (supera los 30 puntos).`,
    };
  }

  // Caso 2: Ya rindió Examen Final pero faltan notas del aprovechamiento
  if (finalPendingW === 0 && preFinalPendingW > 0.01) {
    const missing = Math.max(0, targetTotal - (evalNow.preFinalEarned + (evalNow.finalEarned ?? 0)));
    const ratio = missing / preFinalPendingW;
    const over25 = round1(ratio * 25);
    const finalOk = (evalNow.finalEarned ?? 0) >= UCUENCA_CONSTANTS.MIN_EXAM_FINAL_OR_SUSPENSION;
    const feasible = finalOk && ratio <= 1 && evalNow.canStillReach30PreFinal;
    return {
      id,
      label,
      targetTotal,
      neededAprovOver25: over25,
      neededFinalOver30: evalNow.finalEarned,
      feasible,
      summary: feasible
        ? `Rendir al ritmo de ${over25}/25 en los ${round1(preFinalPendingW)} pts previos restantes.`
        : `Requerirías ${over25}/25 en lo que falta (no alcanzable para ${targetTotal} pts).`,
    };
  }

  // Caso 3: Faltan tanto rubros previos como el Examen Final
  const desiredPreFinal = targetTotal - preferredFinalTarget;
  const reqPreFinalPts = Math.max(0, desiredPreFinal - evalNow.preFinalEarned);

  let neededAprovOver25: number;
  let neededFinalOver30: number;

  if (reqPreFinalPts <= preFinalPendingW) {
    const ratio = reqPreFinalPts / preFinalPendingW;
    neededAprovOver25 = round1(ratio * 25);
    const resultingPreFinal = evalNow.preFinalEarned + (neededAprovOver25 / 25) * preFinalPendingW;
    neededFinalOver30 = round1(
      Math.max(UCUENCA_CONSTANTS.MIN_EXAM_FINAL_OR_SUSPENSION, targetTotal - resultingPreFinal)
    );
  } else {
    const minPreForFinal = Math.max(
      0,
      targetTotal - UCUENCA_CONSTANTS.FINAL_MAX - evalNow.preFinalEarned
    );
    const ratioNeeded = clamp(minPreForFinal / preFinalPendingW, 0.85, 1);
    neededAprovOver25 = round1(ratioNeeded * 25);
    const resultingPreFinal = evalNow.preFinalEarned + ratioNeeded * preFinalPendingW;
    neededFinalOver30 = round1(
      Math.max(UCUENCA_CONSTANTS.MIN_EXAM_FINAL_OR_SUSPENSION, targetTotal - resultingPreFinal)
    );
    if (neededFinalOver30 > UCUENCA_CONSTANTS.FINAL_MAX) {
      neededAprovOver25 = 25;
      neededFinalOver30 = round1(
        Math.max(UCUENCA_CONSTANTS.MIN_EXAM_FINAL_OR_SUSPENSION, targetTotal - evalNow.maxPossiblePreFinal)
      );
    }
  }

  const feasible =
    evalNow.canStillReach30PreFinal &&
    neededAprovOver25 <= 25 &&
    neededFinalOver30 <= UCUENCA_CONSTANTS.FINAL_MAX;

  const isApproxFullAprov = Math.abs(preFinalPendingW - 25) <= 0.5;
  const summary = feasible
    ? isApproxFullAprov
      ? `Sacar ${neededAprovOver25}/25 en el aprovechamiento restante y ${neededFinalOver30}/30 en el Final.`
      : `Rendir al ritmo de ${neededAprovOver25}/25 en los ${round1(
          preFinalPendingW
        )} pts previos restantes y sacar ${neededFinalOver30}/30 en el Final.`
    : `Incluso con 25/25 en lo que falta necesitarías ${neededFinalOver30}/30 en el Final.`;

  return {
    id,
    label,
    targetTotal,
    neededAprovOver25,
    neededFinalOver30,
    feasible,
    summary,
  };
}

export function buildConcreteScenarios(
  params: SubjectPosteriorParams,
  percentile50Realistic: number
): ConcreteGradeScenario[] {
  const { evalNow, courseworkMean, examPosteriorMean, pendingComponents } = params;
  const preFinalPendingW = evalNow.preFinalPendingWeight;
  const finalPendingW = evalNow.finalEarned === null ? UCUENCA_CONSTANTS.FINAL_MAX : 0;

  const minimo = buildTargetScenario(
    "minimo",
    "Mínimo para pasar (60 pts)",
    60,
    15,
    evalNow,
    preFinalPendingW,
    finalPendingW
  );

  const pendingAprovComps = pendingComponents.filter(
    (c) => c.blockLabel === "Aprovechamiento I" || c.blockLabel === "Aprovechamiento II"
  );
  const aprovPendingW = pendingAprovComps.reduce((a, c) => a + c.weightPoints, 0);

  let realisticAprovOver25: number | null = null;
  if (aprovPendingW > 0.01) {
    const weightedAprovSum = pendingAprovComps.reduce(
      (a, c) => a + c.weightPoints * (c.isExam ? examPosteriorMean : courseworkMean),
      0
    );
    realisticAprovOver25 = round1((weightedAprovSum / aprovPendingW) * 25);
  }

  const realisticFinal =
    evalNow.finalEarned !== null
      ? round1(evalNow.finalEarned)
      : evalNow.state === "EN_SUSPENSION"
      ? round1(clamp(examPosteriorMean - 0.06, 0, 1) * 30)
      : round1(clamp(examPosteriorMean - 0.02, 0, 1) * 30);

  const realistTarget = round1(percentile50Realistic);
  const realistaFeasible =
    realistTarget >= 60 &&
    (realisticFinal === null || realisticFinal >= UCUENCA_CONSTANTS.MIN_EXAM_FINAL_OR_SUSPENSION);

  const realista: ConcreteGradeScenario = {
    id: "realista",
    label: "Ritmo actual (Realista)",
    targetTotal: realistTarget,
    neededAprovOver25: realisticAprovOver25,
    neededFinalOver30: realisticFinal,
    feasible: realistTarget >= 60 && realistaFeasible,
    summary:
      evalNow.state === "APROBADO_DIRECTO" || evalNow.state === "APROBADO_EN_SUSPENSION"
        ? `Cerrado en ${evalNow.currentTotalEarned}/100 puntos.`
        : realisticAprovOver25 !== null
        ? `Manteniendo ~${realisticAprovOver25}/25 en aprovechamiento y ~${realisticFinal}/30 en Final llegarías a ${realistTarget}/100.`
        : `Con tu proyección de ${realisticFinal}/30 en examen cerrarías cerca de ${realistTarget}/100.`,
  };

  const seguro = buildTargetScenario(
    "seguro",
    "Colchón seguro (70+ pts)",
    70,
    18,
    evalNow,
    preFinalPendingW,
    finalPendingW
  );

  return [minimo, realista, seguro];
}

/**
 * Huella numérica y estructural ultrarrápida para evitar recálculos al escribir textos.
 * Incluye el `kind` resuelto (`prueba` vs `tarea`) para recalcular al instante si se cambia.
 */
export function getSubjectNumericSignature(s: EnrolledSubject): string {
  const mapBlock = (cats: EnrolledSubject["aprov1Categories"]) =>
    cats
      .map(
        (c) =>
          `${c.weightPoints}:[${c.items
            .map(
              (i) =>
                `${i.scoreObtained ?? "n"}/${i.maxScore}@${i.weightPoints ?? "e"}:${resolveGradeItemKind(
                  i.title,
                  c.name,
                  i.kind
                )}`
            )
            .join(",")}]`
      )
      .join("|");

  return `${s.id}#${s.attemptNumber}#${s.cognitiveProfile}#${mapBlock(
    s.aprov1Categories
  )}#${s.intercicloExamScore ?? "n"}#${mapBlock(s.aprov2Categories)}#${
    s.finalExamScore ?? "n"
  }#${s.suspensionExamScore ?? "n"}`;
}

const monteCarloCache = new Map<string, SubjectMonteCarloResult>();

interface SubjectPosteriorParams {
  evalNow: SubjectGradeEvaluation;
  gradedWeightPoints: number;
  dataConfidence: DataConfidence;
  courseworkAveragePct: number | null;
  examAveragePct: number | null;
  courseworkMean: number;
  examPosteriorMean: number;
  examSigma: number;
  tareaSigma: number;
  pendingComponents: PendingComponent[];
}

function estimatePosteriorParams(subject: EnrolledSubject): SubjectPosteriorParams {
  const evalNow = evaluateUCuencaSubject(subject);
  const gradedWeightPoints = computeGradedWeightPoints(evalNow);
  const dataConfidence = getDataConfidence(gradedWeightPoints);

  const isHardEngineering =
    subject.cognitiveProfile === "analitico-matematico" ||
    subject.cognitiveProfile === "experimental-laboratorio";

  let examGradedW = 0;
  let examEarned = 0;
  let tareaGradedW = 0;
  let tareaEarned = 0;

  const examRatios: number[] = [];
  const tareaRatios: number[] = [];

  for (const block of [subject.aprov1Categories, subject.aprov2Categories]) {
    const rawTotal = getBlockConfiguredTotal(block);
    const normFactor = rawTotal > 0 ? UCUENCA_CONSTANTS.APROV1_MAX / rawTotal : 0;

    for (const cat of block) {
      if (cat.items.length === 0) continue;
      const weights = getItemWeights(cat);
      for (let i = 0; i < cat.items.length; i++) {
        const item = cat.items[i];
        const w = weights[i] * normFactor;
        if (w <= 0) continue;
        if (item.scoreObtained === null || Number.isNaN(item.scoreObtained)) continue;

        const maxScore = item.maxScore > 0 ? item.maxScore : 10;
        const ratio = clamp(item.scoreObtained / maxScore, 0, 1);
        const pts = ratio * w;
        const kind = resolveGradeItemKind(item.title, cat.name, item.kind);

        if (kind === "prueba") {
          examGradedW += w;
          examEarned += pts;
          examRatios.push(ratio);
        } else {
          tareaGradedW += w;
          tareaEarned += pts;
          tareaRatios.push(ratio);
        }
      }
    }
  }

  if (evalNow.intercicloGraded) {
    examGradedW += UCUENCA_CONSTANTS.INTERCICLO_MAX;
    examEarned += evalNow.intercicloEarned;
    examRatios.push(evalNow.intercicloEarned / UCUENCA_CONSTANTS.INTERCICLO_MAX);
  }
  if (evalNow.finalEarned !== null) {
    examGradedW += UCUENCA_CONSTANTS.FINAL_MAX;
    examEarned += evalNow.finalEarned;
    examRatios.push(evalNow.finalEarned / UCUENCA_CONSTANTS.FINAL_MAX);
  }

  const courseworkAveragePct =
    tareaGradedW > 0 ? Math.round((tareaEarned / tareaGradedW) * 100) : null;
  const examAveragePct =
    examGradedW > 0 ? Math.round((examEarned / examGradedW) * 100) : null;

  // Deberes/Talleres: no inflan las expectativas de examen
  const courseworkPriorMean = 0.76;
  const courseworkPriorW = 10;
  const courseworkMean = clamp(
    (courseworkPriorMean * courseworkPriorW + tareaEarned) /
      (courseworkPriorW + tareaGradedW),
    0.2,
    0.96
  );

  // Pruebas + Exámenes: dominan el posterior de evaluación bajo presión
  const examPriorMean = isHardEngineering ? 0.54 : 0.6;
  const examPriorW = 10;

  let examPosteriorMean: number;
  if (examGradedW > 0) {
    examPosteriorMean = clamp(
      (examPriorMean * examPriorW + examEarned) / (examPriorW + examGradedW),
      0.14,
      0.92
    );
  } else if (tareaGradedW > 0) {
    // Si aún no hay ninguna prueba ni examen, los deberes solo dan una señal leve (15%) con fuerte descuento de rigor
    const discounted = clamp(courseworkMean - 0.18, 0.18, 0.78);
    examPosteriorMean = clamp(0.85 * examPriorMean + 0.15 * discounted, 0.18, 0.8);
  } else {
    examPosteriorMean = examPriorMean;
  }

  if (subject.attemptNumber >= 2) {
    examPosteriorMean = clamp(examPosteriorMean - 0.03, 0.14, 0.9);
  }

  // Dispersión Logit-Normal calibrada
  const empExamStd = stdDev(examRatios);
  const empTareaStd = stdDev(tareaRatios);

  const examSigma =
    empExamStd !== null
      ? clamp(0.58 + empExamStd * 1.35, 0.58, 1.02)
      : examGradedW >= 15
      ? 0.72
      : 0.84;

  const tareaSigma =
    empTareaStd !== null
      ? clamp(0.32 + empTareaStd * 0.85, 0.32, 0.58)
      : 0.44;

  return {
    evalNow,
    gradedWeightPoints,
    dataConfidence,
    courseworkAveragePct,
    examAveragePct,
    courseworkMean,
    examPosteriorMean,
    examSigma,
    tareaSigma,
    pendingComponents: collectPendingComponents(subject),
  };
}

interface SingleTrialOutcome {
  passedDirect: boolean;
  passedTotal: boolean;
  neededSuspension: boolean;
  failedBelow30: boolean;
  directTotal: number;
}

/**
 * Simula una iteración usando muestreo Logit-Normal Correlacionado con CRN
 * (sin bucles de rechazo ni ramas que desincronicen el RNG ante cambios de 0.5 pts).
 */
function simulateSingleIteration(
  params: SubjectPosteriorParams,
  studentForm: number,
  rng: () => number
): SingleTrialOutcome {
  const {
    evalNow,
    courseworkMean,
    examPosteriorMean,
    examSigma,
    tareaSigma,
    pendingComponents,
  } = params;

  let simPreFinal = evalNow.preFinalEarned;
  let simFinal = evalNow.finalEarned;

  // Consumir exactamente 1 normal por componente pendiente + 1 para suspensión (CRN estricto)
  for (const comp of pendingComponents) {
    const eps = sampleStandardNormal(rng);
    let baseMean: number;
    let sigma: number;
    let rhoItem: number;

    if (comp.blockLabel === "Examen Final") {
      baseMean = clamp(examPosteriorMean - 0.02, 0.12, 0.9);
      sigma = examSigma;
      rhoItem = 0.55;
    } else if (comp.blockLabel === "Interciclo") {
      baseMean = examPosteriorMean;
      sigma = examSigma;
      rhoItem = 0.55;
    } else if (comp.isExam) {
      // Pruebas y lecciones del aprovechamiento: se comportan igual que un examen corto
      baseMean = examPosteriorMean;
      sigma = examSigma;
      rhoItem = 0.52;
    } else {
      // Deberes, talleres, informes
      baseMean = courseworkMean;
      sigma = tareaSigma;
      rhoItem = 0.35;
    }

    const z = Math.sqrt(rhoItem) * studentForm + Math.sqrt(1 - rhoItem) * eps;
    const ratio = invLogit(logit(baseMean) + sigma * z);
    const pts = ratio * comp.weightPoints;

    if (comp.blockLabel === "Examen Final") {
      simFinal = pts;
    } else {
      simPreFinal += pts;
    }
  }

  // Sorteo fijo de suspensión antes de evaluar ramas para mantener CRN intacto
  const suspEps = sampleStandardNormal(rng);

  // Candado 1: 30/70 para habilitar Examen Final
  if (simPreFinal < UCUENCA_CONSTANTS.MIN_PREFINAL_FOR_FINAL) {
    return {
      passedDirect: false,
      passedTotal: false,
      neededSuspension: false,
      failedBelow30: true,
      directTotal: simPreFinal,
    };
  }

  const finalVal = simFinal ?? 0;
  const directTotal = simPreFinal + finalVal;

  // Candado 2: Aprobación directa (>= 12/30 en Final Y >= 60/100)
  if (
    finalVal >= UCUENCA_CONSTANTS.MIN_EXAM_FINAL_OR_SUSPENSION &&
    directTotal >= UCUENCA_CONSTANTS.MIN_TOTAL_TO_PASS &&
    evalNow.state !== "EN_SUSPENSION"
  ) {
    return {
      passedDirect: true,
      passedTotal: true,
      neededSuspension: false,
      failedBelow30: false,
      directTotal,
    };
  }

  // Candado 3: Examen de Suspensión
  const suspBase = clamp(examPosteriorMean - 0.06, 0.12, 0.86);
  const suspZ = Math.sqrt(0.5) * studentForm + Math.sqrt(0.5) * suspEps;
  const suspRatio = invLogit(logit(suspBase) + examSigma * suspZ);
  const suspPts = suspRatio * UCUENCA_CONSTANTS.SUSPENSION_MAX;
  const totalAfterSusp = simPreFinal + suspPts;
  const passedSusp =
    suspPts >= UCUENCA_CONSTANTS.MIN_EXAM_FINAL_OR_SUSPENSION &&
    totalAfterSusp >= UCUENCA_CONSTANTS.MIN_TOTAL_TO_PASS;

  return {
    passedDirect: false,
    passedTotal: passedSusp,
    neededSuspension: true,
    failedBelow30: false,
    directTotal,
  };
}

/**
 * Simulador Monte Carlo correlacionado con peso dominante en Pruebas y Exámenes:
 * - Cero ruido de rechazo (CRN estricto: cambios de 0.5 pts producen variaciones suaves y monotónicas).
 * - Separa estrictamente la distribución/histograma de la ruta directa vs Suspensión.
 */
export function runSubjectMonteCarlo(
  subject: EnrolledSubject,
  iterations = 2500,
  seed = 20261205
): SubjectMonteCarloResult {
  const cacheKey = `${getSubjectNumericSignature(subject)}@${iterations}@${seed}`;
  const cached = monteCarloCache.get(cacheKey);
  if (cached) {
    return cached.subjectName === subject.name
      ? cached
      : { ...cached, subjectName: subject.name };
  }

  const params = estimatePosteriorParams(subject);
  const {
    evalNow,
    gradedWeightPoints,
    dataConfidence,
    courseworkAveragePct,
    examAveragePct,
    courseworkMean,
    examPosteriorMean,
    examSigma,
    tareaSigma,
    pendingComponents,
  } = params;

  if (
    evalNow.state === "APROBADO_DIRECTO" ||
    evalNow.state === "APROBADO_EN_SUSPENSION" ||
    evalNow.state === "REPROBADO_SIN_DERECHO_A_FINAL" ||
    evalNow.state === "REPROBADO_DEFINITIVO"
  ) {
    const passed =
      evalNow.state === "APROBADO_DIRECTO" ||
      evalNow.state === "APROBADO_EN_SUSPENSION";
    const probPassDirect = evalNow.state === "APROBADO_DIRECTO" ? 100 : 0;
    const probPassViaSuspension =
      evalNow.state === "APROBADO_EN_SUSPENSION" ? 100 : 0;
    const probFailDefinitive = passed ? 0 : 100;
    const diagnosticNote = buildDiagnosticNote(
      dataConfidence,
      evalNow,
      courseworkAveragePct,
      examAveragePct,
      probPassDirect
    );
    const scenarios = buildConcreteScenarios(params, evalNow.currentTotalEarned);
    const terminalResult: SubjectMonteCarloResult = {
      subjectId: subject.id,
      subjectName: subject.name,
      iterations,
      gradedWeightPoints,
      dataConfidence,
      courseworkAveragePct,
      examAveragePct,
      diagnosticNote,
      empiricalMeanRatio: evalNow.currentTotalEarned / 100,
      probPassDirect,
      probNeedSuspension:
        evalNow.state === "APROBADO_EN_SUSPENSION" ||
        evalNow.state === "REPROBADO_DEFINITIVO"
          ? 100
          : 0,
      probPassViaSuspension,
      probTotalPass: passed ? 100 : 0,
      probFailBelow30PreFinal:
        evalNow.state === "REPROBADO_SIN_DERECHO_A_FINAL" ? 100 : 0,
      probFailDefinitive,
      expectedFinalTotal: evalNow.currentTotalEarned,
      percentile10Critical: evalNow.currentTotalEarned,
      percentile50Realistic: evalNow.currentTotalEarned,
      percentile90Optimistic: evalNow.currentTotalEarned,
      histogram: buildHistogram([evalNow.currentTotalEarned]),
      scenarios,
      highLeverageItems: [],
    };
    monteCarloCache.set(cacheKey, terminalResult);
    return terminalResult;
  }

  const rng = createPRNG(seed + subject.subjectCode.length * 97);

  let countPassDirect = 0;
  let countNeedSuspension = 0;
  let countPassSuspension = 0;
  let countFailBelow30 = 0;
  const directTotals: number[] = new Array(iterations);

  for (let iter = 0; iter < iterations; iter++) {
    const studentForm = sampleStandardNormal(rng);
    const outcome = simulateSingleIteration(params, studentForm, rng);
    if (outcome.passedDirect) countPassDirect++;
    else if (outcome.passedTotal) countPassSuspension++;
    if (outcome.neededSuspension) countNeedSuspension++;
    if (outcome.failedBelow30) countFailBelow30++;
    directTotals[iter] = outcome.directTotal;
  }

  directTotals.sort((a, b) => a - b);
  const sumDirect = directTotals.reduce((a, b) => a + b, 0);

  // Análisis de sensibilidad ("Palanca de Puntos") usando mismo modelo CRN Logit-Normal
  const highLeverageItems: PendingAssessmentLeverage[] = pendingComponents
    .map((comp) => {
      const simConditionalDirectPass = (fixedRatio: number): number => {
        const subRng = createPRNG(seed + 7919);
        const N = 260;
        let wins = 0;
        for (let k = 0; k < N; k++) {
          const sf = sampleStandardNormal(subRng);
          let pf = evalNow.preFinalEarned;
          let fn = evalNow.finalEarned;
          for (const c of pendingComponents) {
            const eps = sampleStandardNormal(subRng);
            const baseM = c.isExam
              ? c.blockLabel === "Examen Final"
                ? clamp(examPosteriorMean - 0.02, 0.12, 0.9)
                : examPosteriorMean
              : courseworkMean;
            const sigma = c.isExam ? examSigma : tareaSigma;
            const rhoItem = c.isExam ? 0.55 : 0.35;
            const z = Math.sqrt(rhoItem) * sf + Math.sqrt(1 - rhoItem) * eps;
            const r =
              c.id === comp.id ? fixedRatio : invLogit(logit(baseM) + sigma * z);
            if (c.blockLabel === "Examen Final") fn = r * c.weightPoints;
            else pf += r * c.weightPoints;
          }
          if (pf >= 30 && (fn ?? 0) >= 12 && pf + (fn ?? 0) >= 60) {
            wins++;
          }
        }
        return (wins / N) * 100;
      };

      const pHigh = simConditionalDirectPass(0.85);
      const pLow = simConditionalDirectPass(0.4);
      const delta = Math.max(0, round1(pHigh - pLow));
      return {
        id: comp.id,
        label: comp.label,
        blockLabel: comp.blockLabel,
        weightPoints: round1(comp.weightPoints),
        passProbDeltaPoints: delta,
        roiPerPoint: comp.weightPoints > 0 ? round1(delta / comp.weightPoints) : 0,
      };
    })
    .sort((a, b) => b.passProbDeltaPoints - a.passProbDeltaPoints)
    .slice(0, 3);

  const probPassDirect = round1((countPassDirect / iterations) * 100);
  const probNeedSuspension = round1((countNeedSuspension / iterations) * 100);
  const probPassViaSuspension = round1(
    Math.min(100 - probPassDirect, (countPassSuspension / iterations) * 100)
  );
  const probFailDefinitive = round1(
    Math.max(0, 100 - probPassDirect - probPassViaSuspension)
  );
  const probTotalPass = round1(100 - probFailDefinitive);
  const probFailBelow30PreFinal = round1((countFailBelow30 / iterations) * 100);

  const percentile50Realistic = round1(directTotals[Math.floor(iterations * 0.5)]);
  const expectedFinalTotal = round1(sumDirect / iterations);
  const diagnosticNote = buildDiagnosticNote(
    dataConfidence,
    evalNow,
    courseworkAveragePct,
    examAveragePct,
    probPassDirect
  );
  const scenarios = buildConcreteScenarios(params, percentile50Realistic);

  const result: SubjectMonteCarloResult = {
    subjectId: subject.id,
    subjectName: subject.name,
    iterations,
    gradedWeightPoints,
    dataConfidence,
    courseworkAveragePct,
    examAveragePct,
    diagnosticNote,
    empiricalMeanRatio: round1(examPosteriorMean * 100) / 100,
    probPassDirect,
    probNeedSuspension,
    probPassViaSuspension,
    probTotalPass,
    probFailBelow30PreFinal,
    probFailDefinitive,
    expectedFinalTotal,
    percentile10Critical: round1(directTotals[Math.floor(iterations * 0.1)]),
    percentile50Realistic,
    percentile90Optimistic: round1(directTotals[Math.floor(iterations * 0.9)]),
    histogram: buildHistogram(directTotals),
    scenarios,
    highLeverageItems,
  };

  if (monteCarloCache.size > 120) {
    monteCarloCache.clear();
  }
  monteCarloCache.set(cacheKey, result);
  return result;
}

/**
 * Simula el ciclo completo considerando correlación realista entre materias (rho = 0.45)
 * y calculando el indicador global únicamente sobre las materias que ya tienen notas ingresadas.
 */
export function runCycleMonteCarloSummary(
  subjects: EnrolledSubject[],
  iterations = 2500
): CycleMonteCarloSummary {
  if (subjects.length === 0) {
    return {
      totalSubjects: 0,
      subjectsWithGradesCount: 0,
      subjectsWithoutGradesCount: 0,
      probCleanSweepAllDirect: 0,
      probPassAllIncludingSuspension: 0,
      expectedSubjectsPassed: 0,
      highestRiskSubject: null,
      subjectResults: [],
    };
  }

  const subjectResults = subjects.map((s, idx) =>
    runSubjectMonteCarlo(s, iterations, 20261205 + idx * 131)
  );

  const subjectsWithGrades = subjects.filter(
    (_, idx) => subjectResults[idx].dataConfidence !== "sin-datos"
  );
  const subjectsWithGradesCount = subjectsWithGrades.length;
  const subjectsWithoutGradesCount = subjects.length - subjectsWithGradesCount;

  if (subjectsWithGradesCount === 0) {
    return {
      totalSubjects: subjects.length,
      subjectsWithGradesCount: 0,
      subjectsWithoutGradesCount,
      probCleanSweepAllDirect: 0,
      probPassAllIncludingSuspension: 0,
      expectedSubjectsPassed: 0,
      highestRiskSubject: null,
      subjectResults,
    };
  }

  const rho = 0.45;
  const sqrtRho = Math.sqrt(rho);
  const sqrtOneMinusRho = Math.sqrt(1 - rho);
  const cycleRng = createPRNG(987654321);
  const paramsList = subjectsWithGrades.map((s) => estimatePosteriorParams(s));

  let cycleCleanSweep = 0;
  let cyclePassAll = 0;
  let totalExpectedDirect = 0;

  for (let iter = 0; iter < iterations; iter++) {
    const cycleForm = sampleStandardNormal(cycleRng);
    let allDirect = true;
    let allPass = true;

    for (let j = 0; j < paramsList.length; j++) {
      const p = paramsList[j];
      if (p.evalNow.state === "APROBADO_DIRECTO") {
        totalExpectedDirect++;
        continue;
      }
      if (p.evalNow.state === "APROBADO_EN_SUSPENSION") {
        allDirect = false;
        continue;
      }
      if (
        p.evalNow.state === "REPROBADO_SIN_DERECHO_A_FINAL" ||
        p.evalNow.state === "REPROBADO_DEFINITIVO"
      ) {
        allDirect = false;
        allPass = false;
        continue;
      }

      const subjForm =
        sqrtRho * cycleForm + sqrtOneMinusRho * sampleStandardNormal(cycleRng);
      const outcome = simulateSingleIteration(p, subjForm, cycleRng);
      if (outcome.passedDirect) {
        totalExpectedDirect++;
      } else {
        allDirect = false;
      }
      if (!outcome.passedTotal) {
        allPass = false;
      }
    }

    if (allDirect) cycleCleanSweep++;
    if (allPass) cyclePassAll++;
  }

  const resultsWithGrades = subjectResults.filter(
    (r) => r.dataConfidence !== "sin-datos"
  );
  const sortedByRisk = [...resultsWithGrades].sort(
    (a, b) => a.probPassDirect - b.probPassDirect
  );

  return {
    totalSubjects: subjects.length,
    subjectsWithGradesCount,
    subjectsWithoutGradesCount,
    probCleanSweepAllDirect: round1((cycleCleanSweep / iterations) * 100),
    probPassAllIncludingSuspension: round1((cyclePassAll / iterations) * 100),
    expectedSubjectsPassed: round1(totalExpectedDirect / iterations),
    highestRiskSubject: sortedByRisk[0] ?? null,
    subjectResults,
  };
}
