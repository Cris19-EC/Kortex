import {
  CognitiveProfile,
  EnrolledSubject,
  StudentProfile,
  SyllabusNeuroAdvice,
  SyllabusUnit,
} from "../domain/types";
import { evaluateUCuencaSubject } from "../domain/ucuenca-rules";
import { SubjectMonteCarloResult } from "./monte-carlo";

export type AutonomicZone =
  | "eustres-optimo"
  | "alerta-focalizada"
  | "rescate-prefrontal";

export interface SpacedReviewItem {
  subjectId: string;
  subjectName: string;
  unitId: string;
  unitTitle: string;
  retentionPercent: number;
  nextIntervalDays: number;
  action: string;
  urgencyScore: number;
}

export interface SubjectNeuroProtocol {
  subjectId: string;
  subjectName: string;
  cognitiveProfile: CognitiveProfile;
  autonomicZone: AutonomicZone;
  autonomicBadge: string;
  neuroMechanismTitle: string;
  biologicalRationale: string;
  recommendedTechniques: string[];
  antiPatternsToAvoid: string[];
  ultradianBlockMinutes: number;
  microPauseRule: string;
  paretoPriorityUnits: SyllabusUnit[];
  rescueBreathingProtocol: string | null;
}

export interface CycleNeuroDashboard {
  weeklyCognitiveLoadScore: number; // 0 - 100
  cognitiveLoadStatus: "equilibrada" | "alta-exigencia" | "riesgo-saturacion";
  chronotypePeakWindow: string;
  sleepConsolidationAlert: string;
  priorityNext90MinBlock: {
    subjectName: string;
    reason: string;
    concreteTask: string;
  } | null;
  spacedRepetitionQueue: SpacedReviewItem[];
  subjectProtocols: SubjectNeuroProtocol[];
}

const PROFILE_NEURO_METADATA: Record<
  CognitiveProfile,
  {
    title: string;
    rationale: string;
    techniques: string[];
    antiPatterns: string[];
    blockMinutes: number;
  }
> = {
  "analitico-matematico": {
    title: "Codificación Prefrontal-Estriatal e Interleaving",
    rationale:
      "En materias como Cálculo, Física, Termodinámica o Fenómenos de Transporte, el cerebro debe aprender a seleccionar QUÉ ecuación aplicar, no a repetir mecánicamente un mismo paso.",
    techniques: [
      "Práctica Intercalada (Interleaving): mezcla en una misma sesión 4 problemas de temas distintos del sílabo para forzar discriminación en corteza prefrontal dorsolateral.",
      "Efecto Generación: intenta plantear las ecuaciones durante 8 minutos sin ver el solucionario; el error supervisado dispara acetilcolina y neuroplasticidad.",
      "Alternancia Modo Difuso (Oakley): cuando te bloquees en una demostración, levántate 10 min sin mirar el celular para activar la Red Neuronal por Defecto (DMN).",
    ],
    antiPatterns: [
      "No hagas 20 ejercicios idénticos seguidos en bloque (produce ilusión de maestría que se cae en el Examen Interciclo/Final).",
      "Nunca estudies mirando ejercicios ya resueltos por el profesor sin tapar el procedimiento.",
    ],
    blockMinutes: 75,
  },
  "experimental-laboratorio": {
    title: "Doble Codificación Visuo-Procedimental y Predicción de Error",
    rationale:
      "En Química Analítica, Orgánica, Bioquímica o Tecnología Farmacéutica se integran cálculos estequiométricos exactos con secuencias procedimentales y mecanismos moleculares.",
    techniques: [
      "Pre-ensayo Mental de Laboratorio: 15 min antes de entrar al lab, dibuja de memoria el diagrama de flujo de reactivos y predice dónde puede ocurrir error sistemático.",
      "Recuperación de Mecanismos en Hoja en Blanco: dibuja estructuras, flechas de electrones o marchas analíticas desde cero y corrige con otro color.",
      "Flashcards Bidireccionales ( Causa <-> Observación ): ej. '¿Qué interferencia altera esta valoración y cómo se enmascara?'.",
    ],
    antiPatterns: [
      "No redactes informes copiando marco teórico sin conectar los datos experimentales con la ecuación química.",
      "Evita memorizar recetas de laboratorio sin entender el pH, tampón o equilibrio subyacente.",
    ],
    blockMinutes: 70,
  },
  "conceptual-memoristico": {
    title: "Potenciación a Largo Plazo (LTP) Hipocampal y Repetición Espaciada",
    rationale:
      "En Botánica, Histología, Parasitología o Legislación hay alta densidad terminológica; el hipocampo requiere reactivaciones espaciadas para transferir trazas a la neocorteza.",
    techniques: [
      "Active Recall Puro (Hoja Blanca / Cornell): cierra las diapositivas y escribe todo lo que recuerdes de la unidad en 5 minutos; el esfuerzo de evocar consolida la sinapsis.",
      "Intervalos de Ebbinghaus (1 - 3 - 7 - 16 días): repasa justo antes de olvidar para multiplicar la estabilidad de la memoria.",
      "Elaboración Asociativa y Mapas Morfológicos: vincula cada estructura nueva con su función fisiológica o etimología griega/latina.",
    ],
    antiPatterns: [
      "Prohibido releer PDFs o subrayar con resaltadores: activa solo reconocimiento visual pasivo, no memoria de evocación para examen.",
      "No trasnoches el día previo: sin sueño NREM profundo + REM pierdes hasta 40% de retención declarativa.",
    ],
    blockMinutes: 55,
  },
  "clinico-integrativo": {
    title: "Esquemas Diagnósticos, Mapas Causales y Transferencia bajo Presión",
    rationale:
      "En Farmacología, Toxicología, Hematología, Bioquímica Clínica o Diseño de Plantas necesitas razonamiento causal rápido integrando múltiples variables simultáneas.",
    techniques: [
      "Árboles de Decisión Comparativos: contrasta fármacos o síndromes en matrices de diferencias críticas (mecanismo, efecto adverso clave, contraindicación).",
      "Técnica Feynman Clínica: explica en voz alta en 2 minutos la cascada fisiopatológica como si pasaras visita hospitalaria.",
      "Simulacros Cronometrados de Casos: entrena la corteza prefrontal para recuperar información bajo límite real de tiempo (similar al Final de 30 pts).",
    ],
    antiPatterns: [
      "No estudies fármacos o patologías como listas aisladas desconectadas del receptor o vía metabólica.",
    ],
    blockMinutes: 75,
  },
  "investigacion-proyectos": {
    title: "Producción Iterativa y Reducción de Fricción Límbica",
    rationale:
      "En Metodología, TIC / Tesis o Gestión de Calidad, el enemigo principal no es la dificultad conceptual sino la procrastinación por ambigüedad de la tarea (fricción límbica).",
    techniques: [
      "Micro-entregables Verificables de 50 min: define antes de empezar un producto concreto (ej. 'redactar 2 párrafos con 3 citas reales').",
      "Separación Creación vs Edición: escribe el borrador sin corregir estilo (red ejecutiva fluida) y edita en otro bloque distinto.",
    ],
    antiPatterns: [
      "No dejes avances de proyecto para la última semana de Aprovechamiento II cuando se cruzan pruebas de materias duras.",
    ],
    blockMinutes: 50,
  },
};

/**
 * Calcula la retención estimada por la Curva de Olvido de Ebbinghaus R = exp(-t / S)
 */
function estimateUnitRetentionPercent(unit: SyllabusUnit, nowMs: number): number {
  if (unit.masteryLevel === 0) return 15;
  const stabilityDaysByMastery: Record<number, number> = {
    0: 1,
    1: 2.5,
    2: 6,
    3: 14,
    4: 30,
  };
  const S = stabilityDaysByMastery[unit.masteryLevel] ?? 3;
  if (!unit.lastReviewedAt) {
    return unit.masteryLevel * 22;
  }
  const elapsedDays = Math.max(
    0,
    (nowMs - new Date(unit.lastReviewedAt).getTime()) / (1000 * 60 * 60 * 24)
  );
  const r = Math.exp(-elapsedDays / S) * 100;
  return Math.round(Math.min(100, Math.max(5, r)));
}

export function buildSubjectNeuroProtocol(
  subject: EnrolledSubject,
  mcResult: SubjectMonteCarloResult
): SubjectNeuroProtocol {
  const evalSubj = evaluateUCuencaSubject(subject);
  const meta = PROFILE_NEURO_METADATA[subject.cognitiveProfile];

  // Detección de Zona Autonómica (Ley de Yerkes-Dodson)
  let autonomicZone: AutonomicZone = "eustres-optimo";
  let autonomicBadge = "Zona Óptima Prefrontal (Eustrés)";
  let rescueBreathingProtocol: string | null = null;

  const isHighStakesRepeat = subject.attemptNumber >= 2;
  if (
    mcResult.probTotalPass < 55 ||
    evalSubj.state === "RIESGO_CRITICO_PREFINAL" ||
    evalSubj.state === "EN_SUSPENSION" ||
    (isHighStakesRepeat && mcResult.probTotalPass < 75)
  ) {
    autonomicZone = "rescate-prefrontal";
    autonomicBadge =
      subject.attemptNumber === 3
        ? "Modo Rescate Prefrontal · Protección 3ra Matrícula"
        : "Modo Rescate Prefrontal · Regulación Anti-Bloqueo";
    rescueBreathingProtocol =
      "Protocolo Autonómico Pre-Estudio (2 min — Lab. Huberman/Stanford): realiza 2 a 3 'Suspiros Fisiológicos' (doble inhalación nasal profunda seguida de una exhalación bucal muy lenta y larga). Esto descarga CO2 alveolar, frena la amígdala vía nervio vago y devuelve sangre y control ejecutivo a tu corteza prefrontal antes de tocar ejercicios difíciles.";
  } else if (mcResult.probPassDirect < 75 || isHighStakesRepeat) {
    autonomicZone = "alerta-focalizada";
    autonomicBadge = "Alerta Focalizada · Alta Palanca de Puntos";
  }

  // Filtrado de unidades por Principio de Pareto (mayor impacto en examen y menor dominio)
  const paretoPriorityUnits = [...subject.syllabusUnits]
    .sort((a, b) => {
      const weightScore = (w: SyllabusUnit["examWeightHint"]) =>
        w === "alto" ? 3 : w === "medio" ? 2 : 1;
      const scoreA = weightScore(a.examWeightHint) * 10 + (4 - a.masteryLevel) * 4 + a.difficulty;
      const scoreB = weightScore(b.examWeightHint) * 10 + (4 - b.masteryLevel) * 4 + b.difficulty;
      return scoreB - scoreA;
    })
    .slice(0, 2);

  return {
    subjectId: subject.id,
    subjectName: subject.name,
    cognitiveProfile: subject.cognitiveProfile,
    autonomicZone,
    autonomicBadge,
    neuroMechanismTitle: meta.title,
    biologicalRationale: meta.rationale,
    recommendedTechniques: meta.techniques,
    antiPatternsToAvoid: meta.antiPatterns,
    ultradianBlockMinutes:
      autonomicZone === "rescate-prefrontal" ? Math.min(50, meta.blockMinutes) : meta.blockMinutes,
    microPauseRule:
      "Efecto Gap Hipocampal: cada ~12-15 minutos detente 10 segundos con los ojos cerrados sin hacer nada. Las neuronas del hipocampo reproducen la secuencia recién estudiada a 20x de velocidad.",
    paretoPriorityUnits,
    rescueBreathingProtocol,
  };
}

export function generateCycleNeuroDashboard(
  subjects: EnrolledSubject[],
  mcResults: SubjectMonteCarloResult[],
  profile: StudentProfile,
  nowMs = Date.now()
): CycleNeuroDashboard {
  const mcMap = new Map(mcResults.map((r) => [r.subjectId, r]));

  const subjectProtocols = subjects.map((s) =>
    buildSubjectNeuroProtocol(
      s,
      mcMap.get(s.id) ?? {
        subjectId: s.id,
        subjectName: s.name,
        iterations: 1000,
        gradedWeightPoints: 0,
        dataConfidence: "sin-datos",
        courseworkAveragePct: null,
        examAveragePct: null,
        diagnosticNote: "Sin notas registradas.",
        empiricalMeanRatio: 0.7,
        probPassDirect: 70,
        probNeedSuspension: 15,
        probPassViaSuspension: 10,
        probTotalPass: 80,
        probFailBelow30PreFinal: 5,
        probFailDefinitive: 20,
        expectedFinalTotal: 68,
        percentile10Critical: 52,
        percentile50Realistic: 68,
        percentile90Optimistic: 82,
        histogram: [],
        scenarios: [],
        highLeverageItems: [],
      }
    )
  );

  // Cálculo de Carga Cognitiva Intrínseca + Extrínseca (Teoría de Sweller)
  const rawLoad = subjects.reduce((acc, s) => {
    const avgDiff =
      s.syllabusUnits.length > 0
        ? s.syllabusUnits.reduce((sum, u) => sum + u.difficulty, 0) / s.syllabusUnits.length
        : 3;
    const repeatMultiplier = s.attemptNumber === 3 ? 1.35 : s.attemptNumber === 2 ? 1.18 : 1;
    return acc + s.credits * (avgDiff / 3) * repeatMultiplier * 3.1;
  }, 0);
  const weeklyCognitiveLoadScore = Math.min(100, Math.round(rawLoad));
  const cognitiveLoadStatus =
    weeklyCognitiveLoadScore >= 82
      ? "riesgo-saturacion"
      : weeklyCognitiveLoadScore >= 60
      ? "alta-exigencia"
      : "equilibrada";

  const chronotypeWindows: Record<StudentProfile["chronotype"], string> = {
    matutino:
      "Pico Analítico Prefrontal: 07h30 – 11h30 (ideal para Cálculo, Fisicoquímica o Balances) · Segundo pico: 16h00 – 18h30.",
    intermedio:
      "Pico Analítico Prefrontal: 09h30 – 13h00 · Segundo pico de consolidación y Active Recall: 16h30 – 19h30.",
    vespertino:
      "Arranque gradual matutino · Pico Analítico Prefrontal: 11h30 – 14h30 y 17h30 – 21h30 (protege igual 7.5h de sueño antes de exámenes).",
  };

  const sleepConsolidationAlert =
    profile.sleepHoursAvg < 7
      ? `Alerta Neurobiológica: reportas ${profile.sleepHoursAvg}h de sueño promedio (< 7h). La privación de sueño reduce hasta un 40% la codificación en el hipocampo y bloquea la transferencia sináptica durante los husos del sueño NREM. Dormir 7.5h rinde más puntos en el Interciclo/Final que estudiar de madrugada.`
      : `Higiene Sináptica Óptima (${profile.sleepHoursAvg}h/noche): mantén un repaso ligero de 10 min de Active Recall justo antes de dormir para etiquetar las sinapsis que se consolidarán esta noche.`;

  // Cola de Repetición Espaciada (Curva de Ebbinghaus cruzada con peso de examen y riesgo)
  const spacedRepetitionQueue: SpacedReviewItem[] = [];
  for (const s of subjects) {
    const mc = mcMap.get(s.id);
    const riskFactor = mc ? (100 - mc.probTotalPass) / 25 + 1 : 1;

    for (const u of s.syllabusUnits) {
      const retentionPercent = estimateUnitRetentionPercent(u, nowMs);
      const examMult =
        u.examWeightHint === "alto" ? 1.5 : u.examWeightHint === "medio" ? 1.15 : 0.9;
      const urgencyScore = Math.round((100 - retentionPercent) * examMult * riskFactor);

      const intervals = [1, 3, 7, 16, 30];
      const nextIntervalDays = intervals[u.masteryLevel] ?? 7;

      spacedRepetitionQueue.push({
        subjectId: s.id,
        subjectName: s.name,
        unitId: u.id,
        unitTitle: `U${u.unitNumber}: ${u.title}`,
        retentionPercent,
        nextIntervalDays,
        action:
          s.cognitiveProfile === "analitico-matematico"
            ? "Resolver 3 ejercicios mezclados sin formulario"
            : s.cognitiveProfile === "experimental-laboratorio"
            ? "Esquematizar mecanismo/cálculo en hoja blanca"
            : "Evocación activa de 5 min sin abrir apuntes",
        urgencyScore,
      });
    }
  }
  spacedRepetitionQueue.sort((a, b) => b.urgencyScore - a.urgencyScore);

  // Recomendación #1 para las próximas 2 horas ("¿Qué estudio ahorita?")
  let priorityNext90MinBlock: CycleNeuroDashboard["priorityNext90MinBlock"] = null;
  if (subjects.length > 0) {
    const rankedSubjects = [...subjects].sort((a, b) => {
      const mcA = mcMap.get(a.id);
      const mcB = mcMap.get(b.id);
      const prioA =
        (100 - (mcA?.probTotalPass ?? 75)) +
        (a.attemptNumber - 1) * 25 +
        (mcA?.highLeverageItems[0]?.passProbDeltaPoints ?? 0);
      const prioB =
        (100 - (mcB?.probTotalPass ?? 75)) +
        (b.attemptNumber - 1) * 25 +
        (mcB?.highLeverageItems[0]?.passProbDeltaPoints ?? 0);
      return prioB - prioA;
    });

    const topSubj = rankedSubjects[0];
    const topMc = mcMap.get(topSubj.id);
    const topProto = subjectProtocols.find((p) => p.subjectId === topSubj.id)!;
    const topLeverage = topMc?.highLeverageItems[0];
    const topUnit = topProto.paretoPriorityUnits[0];

    priorityNext90MinBlock = {
      subjectName: topSubj.name,
      reason: topLeverage
        ? `Mayor ROI estadístico del ciclo: mejorar "${topLeverage.label}" eleva tu probabilidad de aprobar en +${topLeverage.passProbDeltaPoints} pts porcentuales.`
        : `Prioridad curricular (${topSubj.attemptNumber}ª matrícula · Probabilidad actual ${
            topMc?.probTotalPass ?? 75
          }%).`,
      concreteTask: topUnit
        ? `Bloque Ultradiano de ${topProto.ultradianBlockMinutes} min sobre "${topUnit.title}" aplicando ${topProto.recommendedTechniques[0].split(":")[0]}.`
        : `Bloque Ultradiano de ${topProto.ultradianBlockMinutes} min de práctica activa enfocada.`,
    };
  }

  return {
    weeklyCognitiveLoadScore,
    cognitiveLoadStatus,
    chronotypePeakWindow: chronotypeWindows[profile.chronotype],
    sleepConsolidationAlert,
    priorityNext90MinBlock,
    spacedRepetitionQueue: spacedRepetitionQueue.slice(0, 8),
    subjectProtocols,
  };
}

/**
 * Analiza el texto completo de un sílabo (PDF o texto pegado) y sus unidades reales
 * para construir un protocolo práctico basado en neurociencia cognitiva aplicada.
 */
export function generateSyllabusNeuroAdvice(
  subjectName: string,
  rawText: string,
  cognitiveProfile: CognitiveProfile,
  units: {
    unitNumber: number;
    title: string;
    topics: string[];
    difficulty: number;
    examWeightHint: "bajo" | "medio" | "alto";
  }[]
): SyllabusNeuroAdvice {
  const combinedText = `${subjectName} ${rawText} ${units
    .map((u) => `${u.title} ${u.topics.join(" ")}`)
    .join(" ")}`.toLowerCase();

  const hasMathModeling =
    /ecuaci|integral|diferencial|matriz|balance|termodin|calor|fluido|estadístic|cálculo|numérico|optimiz|problema/.test(
      combinedText
    );
  const hasLabOrExperimental =
    /laboratorio|práctica|ensayo|titulación|muestra|reactivo|material|medici[oó]n|instrument|norma/.test(
      combinedText
    );
  const hasSoftwareOrDesign =
    /matlab|python|excel|autocad|solidworks|cad|simula|código|algoritmo|programaci/.test(
      combinedText
    );
  const hasHeavyConceptual =
    /ley|norma|reglamento|anatom|botán|historia|teoría|clasificaci|definici|psicolog|ética|gesti[oó]n/.test(
      combinedText
    );
  const hasCasesOrProjects =
    /caso|proyecto|diseño|planta|financ|presupuesto|auditor|calidad|investigaci/.test(
      combinedText
    );

  const detectedDemands: string[] = [];
  if (hasMathModeling) detectedDemands.push("Resolución analítica y modelado matemático");
  if (hasLabOrExperimental) detectedDemands.push("Procedimientos experimentales y análisis de error");
  if (hasSoftwareOrDesign) detectedDemands.push("Dominio de herramientas computacionales / software");
  if (hasHeavyConceptual) detectedDemands.push("Retención conceptual y vocabulario técnico");
  if (hasCasesOrProjects) detectedDemands.push("Integración de casos aplicados y criterio técnico");
  if (detectedDemands.length === 0) {
    detectedDemands.push("Comprensión estructural e integración teórico-práctica");
  }

  const highWeightUnits = units
    .filter((u) => u.examWeightHint === "alto" || u.difficulty >= 4)
    .slice(0, 2);
  const focusUnitsText =
    highWeightUnits.length > 0
      ? highWeightUnits.map((u) => `"U${u.unitNumber}: ${u.title}"`).join(" y ")
      : units.length > 0
      ? `"U1: ${units[0].title}"`
      : "las unidades centrales del sílabo";

  const topNeuroStrategies: SyllabusNeuroAdvice["topNeuroStrategies"] = [];

  if (hasMathModeling || cognitiveProfile === "analitico-matematico") {
    topNeuroStrategies.push({
      title: "Práctica Intercalada (Interleaving) en Problemas",
      neuroBasis:
        "Obliga a la corteza prefrontal dorsolateral a discriminar QUÉ modelo o ecuación elegir, evitando la falsa confianza de repetir 15 ejercicios iguales.",
      howToApplyToThisSyllabus: `En ${focusUnitsText}, arma tandas mixtas de 4 ejercicios de distintos subtemas (sin mirar el cuaderno) y dedica los primeros 4 minutos de cada problema solo a plantear hipótesis y ecuaciones.`,
    });
    topNeuroStrategies.push({
      title: "Efecto Generación + Modo Difuso (Alternancia Enfoque/Pausa)",
      neuroBasis:
        "Forcejear 8 minutos sin ver el solucionario dispara acetilcolina para plasticidad sináptica; pausar 10 min sin celular activa la Red Neuronal por Defecto que destraba pasos difíciles.",
      howToApplyToThisSyllabus: `Cuando un ejercicio de ${subjectName} no salga tras 8 minutos, anota exactamente dónde te trabaste, levántate 5 minutos mirando lejos (sin pantalla) y vuelve a intentar.`,
    });
  }

  if (hasLabOrExperimental || cognitiveProfile === "experimental-laboratorio") {
    topNeuroStrategies.push({
      title: "Pre-Ensayo Mental Visuo-Procedimental",
      neuroBasis:
        "Activa la corteza premotora y libera memoria de trabajo (Teoría de Sweller) para que en laboratorio o cálculos de práctica no satures tu atención.",
      howToApplyToThisSyllabus: `Antes de cada práctica o tema experimental de ${subjectName}, dibuja en 5 minutos el flujo de pasos, variables medidas y posibles fuentes de error en una hoja en blanco.`,
    });
  }

  if (hasSoftwareOrDesign) {
    topNeuroStrategies.push({
      title: "Recuperación de Comandos y Lógica sin Copiar",
      neuroBasis:
        "La memoria procedimental de ganglios basales solo se consolida al ejecutar desde cero con corrección inmediata de errores.",
      howToApplyToThisSyllabus: `En los módulos aplicados de ${subjectName}, cierra la guía del docente e intenta reproducir un script, hoja de cálculo o modelo desde cero, verificando luego las diferencias.`,
    });
  }

  if (hasHeavyConceptual || cognitiveProfile === "conceptual-memoristico") {
    topNeuroStrategies.push({
      title: "Active Recall en Hoja Blanca + Repetición Espaciada (1-3-7-16)",
      neuroBasis:
        "La evocación activa sin apuntes induce Potenciación a Largo Plazo (LTP) en el hipocampo y combate directamente la Curva de Olvido de Ebbinghaus.",
      howToApplyToThisSyllabus: `Al terminar una clase de ${focusUnitsText}, cierra el PDF y escribe durante 4 minutos todo lo que recuerdes; luego corrige en rojo lo que omitiste y repásalo al día 1, 3 y 7.`,
    });
  }

  if (hasCasesOrProjects || cognitiveProfile === "clinico-integrativo" || cognitiveProfile === "investigacion-proyectos") {
    topNeuroStrategies.push({
      title: "Técnica Feynman Causal en Casos Reales",
      neuroBasis:
        "Explicar en voz alta el porqué de cada decisión integra redes semánticas y ejecutivas, detectando al instante lagunas conceptuales antes de una prueba.",
      howToApplyToThisSyllabus: `Toma un caso o avance de ${focusUnitsText} y explica en 2 minutos por qué se eligió ese criterio, qué pasaría si cambia una variable y qué norma aplica.`,
    });
  }

  // Asegurar al menos 3 estrategias sólidas añadiendo consolidación hipocampal + sueño
  if (topNeuroStrategies.length < 3) {
    topNeuroStrategies.push({
      title: "Consolidación Sináptica Nocturna + Efecto Gap",
      neuroBasis:
        "Micro-pausas de 10 segundos con ojos cerrados provocan repetición hipocampal rápida a 20x, y el sueño NREM/REM fija esa traza en neocorteza.",
      howToApplyToThisSyllabus: `Estudia ${subjectName} en bloques de 60–75 min haciendo pausas silenciosas de 10 segundos cada 15 minutos y repasa 10 min las fórmulas o conceptos clave antes de dormir.`,
    });
  }

  const weeklyStudyBlueprint = [
    `Pre-clase (10 min): ojea los títulos de ${
      units[0]?.title ?? "la unidad actual"
    } para crear un "andamio" previo en tu corteza prefrontal antes de escuchar al docente.`,
    `Ventana crítica de 24 horas (30–45 min): el mismo día de clase, haz ${
      hasMathModeling
        ? "2 ejercicios nuevos sin ver apuntes"
        : "un resumen de evocación en hoja blanca"
    } antes de que caiga la primera curva de olvido.`,
    `Fin de semana (60–75 min): bloque intercalado mezclando temas de semanas anteriores con los nuevos para que el cerebro no olvide lo del Interciclo al llegar al Final.`,
  ];

  const examPrepProtocol = `4 a 5 días antes de cada Prueba de Unidad, Interciclo o Examen Final: realiza 2 simulacros cronometrados con tiempo real de examen sobre ${focusUnitsText}. Si sientes bloqueo o nervios antes de empezar, aplica 3 ciclos de Suspiro Fisiológico (doble inhalación nasal + exhalación bucal lenta) para bajar el cortisol y recuperar la memoria de trabajo.`;

  const avoidErrors = [
    "No estudies releyendo diapositivas o mirando ejercicios ya resueltos (genera ilusión de competencia sin entrenar evocación).",
    hasMathModeling
      ? "No hagas 10 ejercicios idénticos seguidos: mezcla temas distintos en la misma hora."
      : "No memorices definiciones aisladas sin conectarlas con su aplicación práctica en el sílabo.",
    "No sacrifiques horas de sueño la noche previa al examen: dormir menos de 6h reduce hasta un 40% la retención y el cálculo limpio.",
  ];

  return {
    generatedAt: new Date().toISOString(),
    source: "neuro-engine",
    executiveSummary: `Plan neurocientífico calibrado para ${subjectName} (${units.length} unidades). Prioriza entrenamiento activo sobre ${focusUnitsText} combinando recuperación sin apuntes, práctica intercalada y simulacros cronometrados.`,
    detectedDemands,
    topNeuroStrategies: topNeuroStrategies.slice(0, 4),
    weeklyStudyBlueprint,
    examPrepProtocol,
    avoidErrors,
  };
}
