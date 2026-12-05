import { describe, expect, it } from "vitest";
import {
  decodeCourseTemplateShareCode,
  encodeCourseTemplateShareCode,
  evaluateUCuencaSubject,
} from "../domain/ucuenca-rules";
import {
  CIENCIAS_QUIMICAS_CURRICULA,
  instantiateEnrolledSubjectFromCurriculum,
} from "../data/ciencias-quimicas-mallas";
import {
  runCycleMonteCarloSummary,
  runSubjectMonteCarlo,
} from "../engine/monte-carlo";
import {
  computeGlobalGradeSummary,
  evaluateCurriculumForStudent,
} from "../engine/curriculum-graph";
import {
  buildSubjectNeuroProtocol,
  generateSyllabusNeuroAdvice,
} from "../engine/neuro-advisor";

function makeClosedPreFinalSubject(
  a1ScoreOver10: number,
  interScoreOver20: number,
  a2ScoreOver10: number
) {
  const career = CIENCIAS_QUIMICAS_CURRICULA[0]; // Ingeniería Industrial
  const s = instantiateEnrolledSubjectFromCurriculum(
    career.id,
    career.subjects[0],
    1
  );
  for (const c of s.aprov1Categories) {
    for (const it of c.items) it.scoreObtained = a1ScoreOver10;
  }
  s.intercicloExamScore = interScoreOver20;
  for (const c of s.aprov2Categories) {
    for (const it of c.items) it.scoreObtained = a2ScoreOver10;
  }
  return s;
}

describe("Reglamento Oficial Universidad de Cuenca (25 - 20 - 25 - 30)", () => {
  it("bloquea el Examen Final cuando el acumulado Pre-Final es menor a 30/70", () => {
    const s = makeClosedPreFinalSubject(4, 8, 4);
    const ev = evaluateUCuencaSubject(s);
    expect(ev.preFinalEarned).toBe(28);
    expect(ev.hasReached30PreFinal).toBe(false);
    expect(ev.state).toBe("REPROBADO_SIN_DERECHO_A_FINAL");
  });

  it("exige el candado mínimo de 12/30 en el Examen Final aunque el acumulado sea 55/70", () => {
    const s = makeClosedPreFinalSubject(8, 15, 8);
    const evBeforeFinal = evaluateUCuencaSubject(s);
    expect(evBeforeFinal.preFinalEarned).toBe(55);
    expect(evBeforeFinal.minScoreNeededInFinalAssumingCurrentPreFinal).toBe(12);

    s.finalExamScore = 11;
    const evAfter11 = evaluateUCuencaSubject(s);
    expect(evAfter11.state).toBe("EN_SUSPENSION");

    s.suspensionExamScore = 13;
    const evAfterSusp = evaluateUCuencaSubject(s);
    expect(evAfterSusp.state).toBe("APROBADO_EN_SUSPENSION");
    expect(evAfterSusp.currentTotalEarned).toBe(68);
  });

  it("aprueba directo con exactamente 60/100 cuando Pre-Final = 42 y Final = 18 (>= 12)", () => {
    const s = makeClosedPreFinalSubject(6, 12, 6);
    s.finalExamScore = 18;
    const ev = evaluateUCuencaSubject(s);
    expect(ev.state).toBe("APROBADO_DIRECTO");
    expect(ev.currentTotalEarned).toBe(60);
  });

  it("codifica y decodifica plantillas compartibles KTX-... sin exponer notas privadas", () => {
    const s = makeClosedPreFinalSubject(9.5, 18, 9);
    s.professorName = "Ing. Carlos Mora";
    s.parallel = "Paralelo 1";
    const shareCode = encodeCourseTemplateShareCode(s);
    expect(shareCode.startsWith("KTX-")).toBe(true);

    const decoded = decodeCourseTemplateShareCode(shareCode);
    expect(decoded).not.toBeNull();
    expect(decoded?.professorName).toBe("Ing. Carlos Mora");
    expect(decoded?.subjectName).toBe("Cálculo Diferencial");
    expect(JSON.stringify(decoded)).not.toContain("9.5");
  });
});

describe("Malla Real Ingeniería Industrial UCuenca y Calibración Estadística", () => {
  it("respeta el valor y la escala propios de cada nota del aprovechamiento (una sola prueba vale 10, dos valen 4 y 6)", () => {
    const career = CIENCIAS_QUIMICAS_CURRICULA[0];
    const s = instantiateEnrolledSubjectFromCurriculum(
      career.id,
      career.subjects[0],
      1
    );
    // Aprov. 1: una sola prueba de 10 pts calificada sobre 20 + un taller de 15 pts sobre 10
    s.aprov1Categories = [
      {
        id: "c1",
        name: "Prueba de unidad",
        weightPoints: 10,
        items: [
          { id: "i1", title: "Prueba", scoreObtained: 15, maxScore: 20, weightPoints: 10 },
        ],
      },
      {
        id: "c2",
        name: "Talleres",
        weightPoints: 15,
        items: [
          { id: "i2", title: "Taller 1", scoreObtained: 8, maxScore: 10, weightPoints: 6 },
          { id: "i3", title: "Taller 2", scoreObtained: 5, maxScore: 10, weightPoints: 9 },
        ],
      },
    ];
    const ev = evaluateUCuencaSubject(s);
    // 15/20*10 = 7.5 ; 8/10*6 = 4.8 ; 5/10*9 = 4.5  => 16.8
    expect(ev.aprov1.configuredTotalWeight).toBe(25);
    expect(ev.aprov1.isWeightValid).toBe(true);
    expect(ev.aprov1.earnedPoints).toBe(16.8);
  });

  it("contiene las asignaturas reales de Ciclo 2 y Ciclo 4 de Ingeniería Industrial UCuenca", () => {
    const industrial = CIENCIAS_QUIMICAS_CURRICULA.find(
      (c) => c.id === "ingenieria-industrial"
    )!;
    const ciclo2 = industrial.subjects
      .filter((s) => s.cycle === 2)
      .map((s) => s.name);
    const ciclo4 = industrial.subjects
      .filter((s) => s.cycle === 4)
      .map((s) => s.name);

    expect(ciclo2).toContain("Introducción a la Ingeniería Industrial");
    expect(ciclo2).toContain("Lenguajes de Programación");
    expect(ciclo4).toContain("Contabilidad");
    expect(ciclo4).toContain("Métodos Numéricos");
    expect(ciclo4).toContain("Transferencia de Calor");
    expect(ciclo4).toContain("Transporte de Fluidos");
    // Investigación Operativa está en Ciclo 6, no en Ciclo 4
    expect(ciclo4).not.toContain("Investigación Operativa");
  });

  it("genera probabilidades realistas (no infladas al 99%) para notas intermedias en ingeniería", () => {
    const industrial = CIENCIAS_QUIMICAS_CURRICULA[0];
    const calor = instantiateEnrolledSubjectFromCurriculum(
      industrial.id,
      industrial.subjects.find((x) => x.code === "II-403")!, // Transferencia de Calor
      1
    );
    calor.aprov1Categories[0].items[0].scoreObtained = 6.0;
    calor.aprov1Categories[1].items[0].scoreObtained = 7.0;
    calor.aprov1Categories[2].items[0].scoreObtained = 7.5;
    calor.intercicloExamScore = 10.5; // 52.5% en Interciclo

    const mc = runSubjectMonteCarlo(calor, 4000, 42);
    // Con ~10.5/20 en interciclo en una materia dura de ingeniería, pasar directo NO debe ser >80%
    expect(mc.probPassDirect).toBeLessThan(65);
    expect(mc.probPassDirect).toBeGreaterThan(10);
    expect(mc.histogram.length).toBe(6);
  });

  it("evalúa regularidad >=60% y bloqueo de prerrequisitos en Ingeniería Industrial", () => {
    const industrial = CIENCIAS_QUIMICAS_CURRICULA[0];
    const report = evaluateCurriculumForStudent(
      industrial,
      {
        "II-101": "aprobada",
        "II-102": "aprobada",
        "II-103": "reprobada_1", // Física I reprobada bloquea Física II
        "II-104": "aprobada",
      },
      2,
      ["II-103", "II-201", "II-203", "II-204"] // 6 + 6 + 5 + 5 = 22 de 26 créd (>=60%)
    );

    const fisica2 = report.nodes.find((n) => n.subject.code === "II-202")!;
    expect(fisica2.canEnrollNow).toBe(false);
    expect(report.isRegularStudent).toBe(true);
  });

  it("activa Modo Rescate Prefrontal en 3ra matrícula de alto riesgo", () => {
    const industrial = CIENCIAS_QUIMICAS_CURRICULA[0];
    const s = instantiateEnrolledSubjectFromCurriculum(
      industrial.id,
      industrial.subjects.find((x) => x.code === "II-301")!,
      3
    );
    s.aprov1Categories[0].items[0].scoreObtained = 4.5;
    s.intercicloExamScore = 8;

    const mc = runSubjectMonteCarlo(s, 2000, 99);
    const neuro = buildSubjectNeuroProtocol(s, mc);
    expect(neuro.autonomicZone).toBe("rescate-prefrontal");
  });

  it("detecta materias sin notas como 'sin-datos' y mantiene coherencia matemática 100% + histograma directo", () => {
    const industrial = CIENCIAS_QUIMICAS_CURRICULA[0];
    const emptySubj = instantiateEnrolledSubjectFromCurriculum(
      industrial.id,
      industrial.subjects.find((x) => x.code === "II-401")!,
      1
    );
    const mcEmpty = runSubjectMonteCarlo(emptySubj, 1500, 11);
    expect(mcEmpty.dataConfidence).toBe("sin-datos");
    expect(mcEmpty.gradedWeightPoints).toBe(0);
    expect(mcEmpty.courseworkAveragePct).toBeNull();
    expect(mcEmpty.examAveragePct).toBeNull();

    // Materia con notas parciales: coherencia suma = 100 e histograma consistente
    const gradedSubj = instantiateEnrolledSubjectFromCurriculum(
      industrial.id,
      industrial.subjects.find((x) => x.code === "II-403")!,
      1
    );
    // Pruebas / Lecciones (5/10 = 50%) + Interciclo (10/20 = 50%) vs Talleres y Deberes (9/10 = 90%)
    gradedSubj.aprov1Categories[0].items[0].scoreObtained = 5.0;
    gradedSubj.aprov1Categories[1].items[0].scoreObtained = 9.0;
    gradedSubj.aprov1Categories[2].items[0].scoreObtained = 9.0;
    gradedSubj.intercicloExamScore = 10.0; // Brecha deberes (90%) vs pruebas/exámenes (50%)

    const mcGraded = runSubjectMonteCarlo(gradedSubj, 3000, 77);
    expect(mcGraded.dataConfidence).toBe("media");
    expect(mcGraded.courseworkAveragePct).toBe(90);
    expect(mcGraded.examAveragePct).toBe(50);
    expect(mcGraded.diagnosticNote).toContain("Brecha");

    const sumOutcomeProbs =
      mcGraded.probPassDirect +
      mcGraded.probPassViaSuspension +
      mcGraded.probFailDefinitive;
    expect(Math.abs(sumOutcomeProbs - 100)).toBeLessThanOrEqual(0.2);

    // En ruta directa, la suma de barras >= 60 debe ser >= probPassDirect (pueden haber casos >=60 con <12 en final)
    const directBars60Plus = mcGraded.histogram
      .filter((b) => b.minScore >= 60)
      .reduce((a, b) => a + b.percentage, 0);
    expect(directBars60Plus + 0.5).toBeGreaterThanOrEqual(mcGraded.probPassDirect);
  });

  it("calcula escenarios concretos (Mínimo 60 / Realista / Seguro 70+) respetando candado 12/30", () => {
    const s = makeClosedPreFinalSubject(8, 15, 8); // Pre-Final cerrado = 55/70
    const mc = runSubjectMonteCarlo(s, 1500, 12);
    const minScenario = mc.scenarios.find((sc) => sc.id === "minimo")!;
    const safeScenario = mc.scenarios.find((sc) => sc.id === "seguro")!;

    // Con 55/70, para 60 faltan 5 pts, pero el candado 12/30 exige 12/30 en el Final
    expect(minScenario.neededFinalOver30).toBe(12);
    expect(minScenario.feasible).toBe(true);
    // Para 70 pts con 55/70, faltan exactamente 15/30 en el Final
    expect(safeScenario.neededFinalOver30).toBe(15);
    expect(safeScenario.feasible).toBe(true);
  });

  it("runCycleMonteCarloSummary usa correlación real sobre materias con notas e ignora las sin notas", () => {
    const industrial = CIENCIAS_QUIMICAS_CURRICULA[0];
    const makeGraded = (code: string) => {
      const sub = instantiateEnrolledSubjectFromCurriculum(
        industrial.id,
        industrial.subjects.find((x) => x.code === code)!,
        1
      );
      sub.aprov1Categories[0].items[0].scoreObtained = 7.0;
      sub.aprov1Categories[1].items[0].scoreObtained = 7.5;
      sub.aprov1Categories[2].items[0].scoreObtained = 8.0;
      sub.intercicloExamScore = 13.0;
      return sub;
    };
    const emptySub = instantiateEnrolledSubjectFromCurriculum(
      industrial.id,
      industrial.subjects.find((x) => x.code === "II-406")!,
      1
    );

    const s1 = makeGraded("II-401");
    const s2 = makeGraded("II-402");
    const s3 = makeGraded("II-403");
    const summary = runCycleMonteCarloSummary([s1, s2, s3, emptySub], 2500);

    expect(summary.totalSubjects).toBe(4);
    expect(summary.subjectsWithGradesCount).toBe(3);
    expect(summary.subjectsWithoutGradesCount).toBe(1);

    const naiveIndependent =
      summary.subjectResults
        .slice(0, 3)
        .reduce((acc, r) => acc * (r.probPassDirect / 100), 1) * 100;

    // La simulación conjunta correlacionada debe dar una probabilidad mayor o igual que la multiplicación ingenua
    expect(summary.probCleanSweepAllDirect).toBeGreaterThanOrEqual(
      naiveIndependent - 1
    );
  });

  it("las Pruebas de 15 pts pesan igual que exámenes y los Deberes de 10/10 no inflan falsamente cuando Pruebas/Interciclo son bajos", () => {
    const industrial = CIENCIAS_QUIMICAS_CURRICULA[0];
    const base = instantiateEnrolledSubjectFromCurriculum(
      industrial.id,
      industrial.subjects.find((x) => x.code === "II-403")!,
      1
    );
    // 15 pts en Pruebas (calificado 5/10) + 10 pts en Deberes (calificado 10/10) + Interciclo 9/20
    base.aprov1Categories = [
      {
        id: "pr",
        name: "Prueba 1",
        weightPoints: 15,
        items: [{ id: "p1", title: "Prueba 1", scoreObtained: 5, maxScore: 10, weightPoints: 15, kind: "prueba" }],
      },
      {
        id: "db",
        name: "Deberes",
        weightPoints: 10,
        items: [{ id: "d1", title: "Deberes", scoreObtained: 10, maxScore: 10, weightPoints: 10, kind: "tarea" }],
      },
    ];
    base.intercicloExamScore = 9; // 45%

    const mcLowExams = runSubjectMonteCarlo(base, 2500, 33);
    // La prueba de 15 pts (50%) + Interciclo (45%) entran en examAveragePct -> ~47%
    expect(mcLowExams.examAveragePct).toBeLessThanOrEqual(50);
    expect(mcLowExams.courseworkAveragePct).toBe(100);
    // Pese a 10/10 en deberes, el promedio real de pruebas/examen bajo mantiene baja la prob. directa
    expect(mcLowExams.probPassDirect).toBeLessThan(45);
  });

  it("mantiene monotonía suave al bajar una nota en 0.5 puntos (CRN sin ruido de salto)", () => {
    const industrial = CIENCIAS_QUIMICAS_CURRICULA[0];
    const makeWithInter = (interScore: number) => {
      const s = instantiateEnrolledSubjectFromCurriculum(
        industrial.id,
        industrial.subjects.find((x) => x.code === "II-401")!,
        1
      );
      s.aprov1Categories[0].items[0].scoreObtained = 6.5;
      s.aprov1Categories[1].items[0].scoreObtained = 8.0;
      s.intercicloExamScore = interScore;
      return s;
    };

    const mcHigh = runSubjectMonteCarlo(makeWithInter(12.5), 2500, 55);
    const mcMid = runSubjectMonteCarlo(makeWithInter(12.0), 2500, 55);
    const mcLow = runSubjectMonteCarlo(makeWithInter(11.5), 2500, 55);

    expect(mcHigh.probPassDirect).toBeGreaterThanOrEqual(mcMid.probPassDirect);
    expect(mcMid.probPassDirect).toBeGreaterThanOrEqual(mcLow.probPassDirect);
    expect(mcHigh.probPassDirect - mcLow.probPassDirect).toBeLessThan(15);
  });

  it("calcula escenarios concretos expresando el aprovechamiento sobre /25", () => {
    const industrial = CIENCIAS_QUIMICAS_CURRICULA[0];
    const s = instantiateEnrolledSubjectFromCurriculum(
      industrial.id,
      industrial.subjects.find((x) => x.code === "II-401")!,
      1
    );
    // Aprov 1 completo = 20/25 + Interciclo = 15/20 => 35/45 ya ganado, faltan 25 pts de Aprov 2 + 30 Final
    for (const c of s.aprov1Categories) {
      for (const it of c.items) it.scoreObtained = 8;
    }
    s.intercicloExamScore = 15;

    const mc = runSubjectMonteCarlo(s, 2000, 77);
    const minSc = mc.scenarios.find((sc) => sc.id === "minimo")!;
    // Meta 60 con Final=15 -> Pre-Final deseado 45. Ya tiene 35 -> faltan 10 de los 25 pts pendientes = 10/25
    expect(minSc.neededAprovOver25).toBe(10);
    expect(minSc.neededFinalOver30).toBe(15);
    expect(minSc.summary).toContain("/25");
  });

  it("calcula el Promedio Global de Carrera ponderado por créditos, simple y por ciclos", () => {
    const industrial = CIENCIAS_QUIMICAS_CURRICULA[0];
    // II-101 (Cálculo Dif, 6 créd) = 80 ; II-105 (Metodología, 4 créd) = 90 ; II-201 (Cálculo Int, 6 créd) = 70
    // Ponderado = (80*6 + 90*4 + 70*6) / 16 = (480 + 360 + 420) / 16 = 1260 / 16 = 78.75
    // Simple = (80 + 90 + 70) / 3 = 80
    const summary = computeGlobalGradeSummary(
      industrial,
      {
        "II-101": "aprobada",
        "II-105": "aprobada",
        "II-201": "aprobada",
        "II-202": "cursando", // Aunque tenga nota guardada, no debe contar si no es "aprobada"
      },
      {
        "II-101": 80,
        "II-105": 90,
        "II-201": 70,
        "II-202": 50,
      },
      [{ subjectCode: "II-202", credits: 6, projectedGrade: 65 }]
    );

    expect(summary.totalPassedCount).toBe(3);
    expect(summary.gradedPassedCount).toBe(3);
    expect(summary.weightedAverage100).toBe(78.75);
    expect(summary.weightedAverage10).toBe(7.88);
    expect(summary.simpleAverage100).toBe(80);
    // Proyectado con II-202 (65 * 6 = 390): (1260 + 390) / 22 = 75
    expect(summary.projectedGlobalWithCurrentCycle100).toBe(75);
    expect(summary.cycleAverages).toEqual([
      { cycle: 1, average: 84, gradedCount: 2 },
      { cycle: 2, average: 70, gradedCount: 1 },
    ]);
  });

  it("genera consejos neurocientíficos específicos al subir un sílabo citando sus unidades reales", () => {
    const advice = generateSyllabusNeuroAdvice(
      "Transferencia de Calor",
      "UNIDAD 1: Conducción estacionaria y ecuaciones diferenciales. UNIDAD 2: Convección forzada y laboratorio.",
      "analitico-matematico",
      [
        {
          unitNumber: 1,
          title: "Conducción estacionaria y ecuaciones diferenciales",
          topics: ["Ley de Fourier", "Paredes compuestas"],
          difficulty: 4,
          examWeightHint: "alto",
        },
        {
          unitNumber: 2,
          title: "Convección forzada y laboratorio",
          topics: ["Número de Nusselt", "Práctica en intercambiador"],
          difficulty: 5,
          examWeightHint: "alto",
        },
      ]
    );

    expect(advice.topNeuroStrategies.length).toBeGreaterThanOrEqual(3);
    expect(advice.detectedDemands.some((d) => d.includes("Resolución analítica"))).toBe(true);
    expect(advice.detectedDemands.some((d) => d.includes("experimentales"))).toBe(true);
    expect(advice.executiveSummary).toContain("Transferencia de Calor");
    expect(
      advice.topNeuroStrategies.some((s) =>
        s.howToApplyToThisSyllabus.includes("Conducción estacionaria")
      )
    ).toBe(true);
  });
});
