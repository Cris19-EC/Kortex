import {
  CareerCurriculum,
  CognitiveProfile,
  CurriculumSubject,
  EnrolledSubject,
} from "../domain/types";

function buildDefaultUnits(
  subjectName: string,
  profile: CognitiveProfile
): CurriculumSubject["defaultUnits"] {
  if (profile === "analitico-matematico") {
    return [
      {
        unitNumber: 1,
        title: `Fundamentos y formulación matemática (${subjectName})`,
        weeks: "Semanas 1 - 4",
        topics: ["Conceptos y ecuaciones gobernantes", "Problemas base"],
        difficulty: 4,
        examWeightHint: "medio",
      },
      {
        unitNumber: 2,
        title: "Modelado y resolución analítica (Bloque Interciclo)",
        weeks: "Semanas 5 - 8",
        topics: ["Métodos de resolución", "Casos aplicativos tipo examen"],
        difficulty: 4,
        examWeightHint: "alto",
      },
      {
        unitNumber: 3,
        title: "Sistemas acoplados y aplicaciones de ingeniería",
        weeks: "Semanas 9 - 12",
        topics: ["Balances y diseño", "Análisis de sensibilidad"],
        difficulty: 5,
        examWeightHint: "alto",
      },
      {
        unitNumber: 4,
        title: "Integración global y problemas complejos (Bloque Final)",
        weeks: "Semanas 13 - 16",
        topics: ["Optimización", "Resolución integral tipo Examen Final"],
        difficulty: 5,
        examWeightHint: "alto",
      },
    ];
  }

  if (profile === "experimental-laboratorio") {
    return [
      {
        unitNumber: 1,
        title: `Principios físico-químicos y técnicos (${subjectName})`,
        weeks: "Semanas 1 - 4",
        topics: ["Fundamentos teóricos", "Seguridad y normas técnicas"],
        difficulty: 3,
        examWeightHint: "medio",
      },
      {
        unitNumber: 2,
        title: "Ensayos, mediciones y cálculos (Interciclo)",
        weeks: "Semanas 5 - 8",
        topics: ["Prácticas experimentales", "Análisis de resultados"],
        difficulty: 4,
        examWeightHint: "alto",
      },
      {
        unitNumber: 3,
        title: "Procesos aplicados y caracterización",
        weeks: "Semanas 9 - 12",
        topics: ["Equipos y variables operativas", "Control de errores"],
        difficulty: 4,
        examWeightHint: "alto",
      },
      {
        unitNumber: 4,
        title: "Integración industrial y casos reales",
        weeks: "Semanas 13 - 16",
        topics: ["Aplicación en planta", "Evaluación integradora"],
        difficulty: 4,
        examWeightHint: "alto",
      },
    ];
  }

  return [
    {
      unitNumber: 1,
      title: `Marco conceptual y fundamentos (${subjectName})`,
      weeks: "Semanas 1 - 4",
      topics: ["Definiciones clave", "Estructura del sistema"],
      difficulty: 3,
      examWeightHint: "medio",
    },
    {
      unitNumber: 2,
      title: "Herramientas metodológicas y análisis (Interciclo)",
      weeks: "Semanas 5 - 8",
      topics: ["Indicadores y diagnóstico", "Estudio de casos"],
      difficulty: 3,
      examWeightHint: "alto",
    },
    {
      unitNumber: 3,
      title: "Diseño, planificación e implementación",
      weeks: "Semanas 9 - 12",
      topics: ["Modelos de gestión", "Mejora continua"],
      difficulty: 4,
      examWeightHint: "alto",
    },
    {
      unitNumber: 4,
      title: "Evaluación técnico-económica y proyecto final",
      weeks: "Semanas 13 - 16",
      topics: ["Resultados integrales", "Sustentación"],
      difficulty: 4,
      examWeightHint: "alto",
    },
  ];
}

function defaultRubricForProfile(
  profile: CognitiveProfile
): { name: string; weightPoints: number }[] {
  switch (profile) {
    case "analitico-matematico":
      return [
        { name: "Pruebas / Lecciones", weightPoints: 12 },
        { name: "Talleres", weightPoints: 7 },
        { name: "Deberes", weightPoints: 6 },
      ];
    case "experimental-laboratorio":
      return [
        { name: "Prácticas de Laboratorio", weightPoints: 10 },
        { name: "Pruebas Escritas", weightPoints: 10 },
        { name: "Deberes / Informes", weightPoints: 5 },
      ];
    case "clinico-integrativo":
      return [
        { name: "Pruebas de Casos", weightPoints: 10 },
        { name: "Proyecto Aplicado", weightPoints: 10 },
        { name: "Talleres", weightPoints: 5 },
      ];
    default:
      return [
        { name: "Avances de Proyecto", weightPoints: 10 },
        { name: "Pruebas / Controles", weightPoints: 10 },
        { name: "Tareas y Exposiciones", weightPoints: 5 },
      ];
  }
}

function subj(
  code: string,
  name: string,
  cycle: number,
  credits: number,
  prerequisites: string[],
  cognitiveProfile: CognitiveProfile
): CurriculumSubject {
  return {
    code,
    name,
    cycle,
    credits,
    hoursPerWeek: credits * 2,
    prerequisites,
    cognitiveProfile,
    defaultCategories: defaultRubricForProfile(cognitiveProfile),
    defaultUnits: buildDefaultUnits(name, cognitiveProfile),
  };
}

/**
 * Mallas Oficiales — Facultad de Ciencias Químicas, Universidad de Cuenca (Ecuador)
 * Ingeniería Industrial precargada como carrera principal (10 ciclos completos oficiales)
 * más Ingeniería Química, Bioquímica y Farmacia e Ingeniería Ambiental.
 */
export const CIENCIAS_QUIMICAS_CURRICULA: CareerCurriculum[] = [
  {
    id: "ingenieria-industrial",
    name: "Ingeniería Industrial",
    faculty: "Facultad de Ciencias Químicas",
    university: "Universidad de Cuenca",
    totalCycles: 10,
    regularMinRatio: 0.6,
    gratuityMaxFailedRatio: 0.3,
    subjects: [
      // NIVEL 01
      subj("II-101", "Cálculo Diferencial", 1, 6, [], "analitico-matematico"),
      subj("II-102", "Álgebra Lineal", 1, 5, [], "analitico-matematico"),
      subj("II-103", "Física I", 1, 6, [], "analitico-matematico"),
      subj("II-104", "Química General", 1, 6, [], "experimental-laboratorio"),
      subj("II-105", "Metodología de la Investigación", 1, 4, [], "investigacion-proyectos"),

      // NIVEL 02
      subj("II-201", "Cálculo Integral", 2, 6, ["II-101", "II-102"], "analitico-matematico"),
      subj("II-202", "Física II", 2, 6, ["II-103", "II-101"], "analitico-matematico"),
      subj("II-203", "Química Orgánica", 2, 5, ["II-104"], "experimental-laboratorio"),
      subj("II-204", "Lenguajes de Programación", 2, 5, ["II-102"], "analitico-matematico"),
      subj("II-205", "Introducción a la Ingeniería Industrial", 2, 4, [], "conceptual-memoristico"),

      // NIVEL 03
      subj("II-301", "Ecuaciones Diferenciales", 3, 6, ["II-201"], "analitico-matematico"),
      subj("II-302", "Estadística Analítica", 3, 5, ["II-201"], "analitico-matematico"),
      subj("II-303", "Termodinámica", 3, 6, ["II-201", "II-202"], "analitico-matematico"),
      subj("II-304", "Mecánica de Materiales", 3, 6, ["II-201", "II-202"], "analitico-matematico"),
      subj("II-305", "Ingeniería y Tecnología Eléctricas", 3, 5, ["II-202"], "experimental-laboratorio"),

      // NIVEL 04 (Exacto según malla oficial UCuenca)
      subj("II-401", "Métodos Numéricos", 4, 5, ["II-301", "II-204"], "analitico-matematico"),
      subj("II-402", "Transporte de Fluidos", 4, 5, ["II-301", "II-303"], "analitico-matematico"),
      subj("II-403", "Transferencia de Calor", 4, 5, ["II-301", "II-303"], "analitico-matematico"),
      subj("II-404", "Tecnología de Materiales", 4, 5, ["II-304", "II-203"], "experimental-laboratorio"),
      subj("II-405", "Técnicas de Inferencia Estadística", 4, 5, ["II-302"], "analitico-matematico"),
      subj("II-406", "Contabilidad", 4, 4, ["II-205"], "analitico-matematico"),

      // NIVEL 05
      subj("II-501", "Ingeniería de Procesos y Ergonomía", 5, 5, ["II-405", "II-205"], "experimental-laboratorio"),
      subj("II-502", "Diseño de Máquinas", 5, 5, ["II-304", "II-404"], "analitico-matematico"),
      subj("II-503", "Diseño Industrial CAD", 5, 4, ["II-404"], "investigacion-proyectos"),
      subj("II-504", "Costos y Presupuestos de Producción", 5, 5, ["II-406"], "analitico-matematico"),
      subj("II-505", "Psicología Industrial", 5, 3, ["II-205"], "conceptual-memoristico"),
      subj("II-506", "Desarrollo de Emprendedores", 5, 4, ["II-406"], "investigacion-proyectos"),
      subj("II-507", "Ética de la Ciencia", 5, 3, ["II-105"], "conceptual-memoristico"),

      // NIVEL 06
      subj("II-601", "Investigación Operativa", 6, 6, ["II-401", "II-405"], "analitico-matematico"),
      subj("II-602", "Máquinas, Herramientas y Accesorios", 6, 5, ["II-502", "II-503"], "experimental-laboratorio"),
      subj("II-603", "Investigación y Desarrollo de Nuevos Productos", 6, 4, ["II-501", "II-506"], "investigacion-proyectos"),
      subj("II-604", "Economía General", 6, 4, ["II-504"], "analitico-matematico"),
      subj("II-605", "Gestión del Talento Humano", 6, 4, ["II-505"], "conceptual-memoristico"),
      subj("II-606", "Legislación Ecuatoriana", 6, 3, ["II-507"], "conceptual-memoristico"),
      subj("II-607", "Prácticas Pre Profesionales I (Servicio Comunitario)", 6, 3, ["II-501"], "investigacion-proyectos"),

      // NIVEL 07
      subj("II-701", "Organización de la Producción", 7, 5, ["II-601", "II-501"], "analitico-matematico"),
      subj("II-702", "Equipo Industrial", 7, 5, ["II-402", "II-403", "II-602"], "experimental-laboratorio"),
      subj("II-703", "Tecnología Energética", 7, 4, ["II-403", "II-305"], "analitico-matematico"),
      subj("II-704", "Seguridad y Salud Ocupacional", 7, 4, ["II-501", "II-606"], "conceptual-memoristico"),
      subj("II-705", "Matemática Financiera", 7, 4, ["II-604"], "analitico-matematico"),
      subj("II-706", "Marketing", 7, 4, ["II-603"], "investigacion-proyectos"),
      subj("II-707", "Prácticas Pre Profesionales II (Laborales 1)", 7, 4, ["II-607"], "investigacion-proyectos"),

      // NIVEL 08
      subj("II-801", "Sistemas de Control de la Producción", 8, 5, ["II-701"], "analitico-matematico"),
      subj("II-802", "Logística y Cadena de Suministros", 8, 5, ["II-701", "II-601"], "analitico-matematico"),
      subj("II-803", "Gestión de Calidad", 8, 5, ["II-405", "II-701"], "clinico-integrativo"),
      subj("II-804", "Ingeniería del Mantenimiento", 8, 5, ["II-702"], "experimental-laboratorio"),
      subj("II-805", "Gestión Ambiental Empresarial", 8, 4, ["II-704"], "conceptual-memoristico"),
      subj("II-806", "Prácticas Pre Profesionales III (Laborales 2)", 8, 5, ["II-707"], "investigacion-proyectos"),

      // NIVEL 09
      subj("II-901", "Lean Manufacturing y Six Sigma I", 9, 5, ["II-801", "II-803"], "clinico-integrativo"),
      subj("II-902", "Diseño Experimental", 9, 5, ["II-405", "II-803"], "analitico-matematico"),
      subj("II-903", "Instrumentación y Control", 9, 5, ["II-305", "II-702"], "experimental-laboratorio"),
      subj("II-904", "Gestión Financiera", 9, 4, ["II-705"], "analitico-matematico"),
      subj("II-905", "Sistemas de Información Estratégica", 9, 4, ["II-802"], "investigacion-proyectos"),
      subj("II-906", "Unidad de Integración Curricular I", 9, 4, ["II-801", "II-803"], "investigacion-proyectos"),
      subj("II-907", "Prácticas Pre Profesionales IV (Laborales 3)", 9, 4, ["II-806"], "investigacion-proyectos"),

      // NIVEL 10
      subj("II-1001", "Simulación de la Producción", 10, 5, ["II-801", "II-601"], "analitico-matematico"),
      subj("II-1002", "Lean Manufacturing y Six Sigma II", 10, 5, ["II-901"], "clinico-integrativo"),
      subj("II-1003", "Diseño y Gestión de Proyectos", 10, 5, ["II-904"], "clinico-integrativo"),
      subj("II-1004", "Gestión Estratégica", 10, 4, ["II-905"], "investigacion-proyectos"),
      subj("II-1005", "Unidad de Integración Curricular II", 10, 10, ["II-906"], "investigacion-proyectos"),
    ],
  },
  {
    id: "ingenieria-quimica",
    name: "Ingeniería Química",
    faculty: "Facultad de Ciencias Químicas",
    university: "Universidad de Cuenca",
    totalCycles: 10,
    regularMinRatio: 0.6,
    gratuityMaxFailedRatio: 0.3,
    subjects: [
      subj("IQ-101", "Cálculo Diferencial", 1, 6, [], "analitico-matematico"),
      subj("IQ-102", "Álgebra Lineal", 1, 5, [], "analitico-matematico"),
      subj("IQ-103", "Física I", 1, 5, [], "analitico-matematico"),
      subj("IQ-104", "Química General", 1, 6, [], "experimental-laboratorio"),
      subj("IQ-105", "Metodología de la Investigación", 1, 3, [], "investigacion-proyectos"),
      subj("IQ-106", "Comunicación Efectiva", 1, 3, [], "investigacion-proyectos"),
      subj("IQ-201", "Cálculo Integral", 2, 6, ["IQ-101", "IQ-102"], "analitico-matematico"),
      subj("IQ-202", "Física II", 2, 5, ["IQ-103", "IQ-101"], "analitico-matematico"),
      subj("IQ-203", "Química Inorgánica", 2, 5, ["IQ-104"], "experimental-laboratorio"),
      subj("IQ-204", "Química Orgánica I", 2, 6, ["IQ-104"], "experimental-laboratorio"),
      subj("IQ-205", "Lenguajes de Programación", 2, 4, ["IQ-102"], "analitico-matematico"),
      subj("IQ-206", "Dibujo por Computador", 2, 4, [], "investigacion-proyectos"),
      subj("IQ-301", "Ecuaciones Diferenciales", 3, 6, ["IQ-201"], "analitico-matematico"),
      subj("IQ-302", "Balances de Materia y Energía", 3, 6, ["IQ-201", "IQ-203"], "analitico-matematico"),
      subj("IQ-303", "Termodinámica", 3, 6, ["IQ-201", "IQ-202"], "analitico-matematico"),
      subj("IQ-304", "Química Orgánica II", 3, 5, ["IQ-204"], "experimental-laboratorio"),
      subj("IQ-305", "Estadística", 3, 4, ["IQ-201"], "analitico-matematico"),
      subj("IQ-306", "Escritura Científica y Métodos de Inv.", 3, 3, ["IQ-105"], "investigacion-proyectos"),
      subj("IQ-401", "Análisis Numérico", 4, 5, ["IQ-301", "IQ-205"], "analitico-matematico"),
      subj("IQ-402", "Fisicoquímica", 4, 6, ["IQ-303", "IQ-302"], "analitico-matematico"),
      subj("IQ-403", "Química Analítica", 4, 6, ["IQ-203", "IQ-305"], "experimental-laboratorio"),
      subj("IQ-404", "Ciencia e Ingeniería de los Materiales", 4, 4, ["IQ-202", "IQ-203"], "conceptual-memoristico"),
      subj("IQ-405", "Diseño Experimental", 4, 4, ["IQ-305"], "analitico-matematico"),
      subj("IQ-406", "Síntesis Orgánica Industrial", 4, 5, ["IQ-304"], "experimental-laboratorio"),
      subj("IQ-501", "Transferencia de Fluidos", 5, 5, ["IQ-301", "IQ-302"], "analitico-matematico"),
      subj("IQ-502", "Transferencia de Calor", 5, 5, ["IQ-301", "IQ-303"], "analitico-matematico"),
      subj("IQ-503", "Transferencia de Masa", 5, 5, ["IQ-402", "IQ-302"], "analitico-matematico"),
      subj("IQ-504", "Ingeniería de Reacciones I", 5, 6, ["IQ-402", "IQ-401"], "analitico-matematico"),
      subj("IQ-505", "Análisis Instrumental", 5, 5, ["IQ-403"], "experimental-laboratorio"),
      subj("IQ-506", "Microbiología Industrial", 5, 4, ["IQ-406"], "experimental-laboratorio"),
    ],
  },
  {
    id: "bioquimica-farmacia",
    name: "Bioquímica y Farmacia",
    faculty: "Facultad de Ciencias Químicas",
    university: "Universidad de Cuenca",
    totalCycles: 10,
    regularMinRatio: 0.6,
    gratuityMaxFailedRatio: 0.3,
    subjects: [
      subj("BF-101", "Química General", 1, 6, [], "experimental-laboratorio"),
      subj("BF-102", "Biología Celular", 1, 5, [], "conceptual-memoristico"),
      subj("BF-103", "Botánica", 1, 4, [], "conceptual-memoristico"),
      subj("BF-104", "Cálculo Diferencial", 1, 5, [], "analitico-matematico"),
      subj("BF-105", "Álgebra", 1, 4, [], "analitico-matematico"),
      subj("BF-106", "Física I", 1, 5, [], "analitico-matematico"),
      subj("BF-201", "Cálculo Integral", 2, 5, ["BF-104", "BF-105"], "analitico-matematico"),
      subj("BF-202", "Física II", 2, 5, ["BF-106", "BF-104"], "analitico-matematico"),
      subj("BF-203", "Herramientas de Investigación", 2, 3, [], "investigacion-proyectos"),
      subj("BF-204", "Morfofisiopatología I", 2, 5, ["BF-102"], "conceptual-memoristico"),
      subj("BF-205", "Química Inorgánica", 2, 6, ["BF-101"], "experimental-laboratorio"),
      subj("BF-206", "Química Orgánica Analítica I", 2, 6, ["BF-101"], "experimental-laboratorio"),
      subj("BF-301", "Fisicoquímica I", 3, 5, ["BF-201", "BF-202", "BF-205"], "analitico-matematico"),
      subj("BF-302", "Histología Humana", 3, 4, ["BF-102", "BF-204"], "conceptual-memoristico"),
      subj("BF-303", "Metodología de la Investigación", 3, 3, ["BF-203"], "investigacion-proyectos"),
      subj("BF-304", "Morfofisiopatología II", 3, 5, ["BF-204"], "clinico-integrativo"),
      subj("BF-305", "Química Analítica Cualitativa (QAC I)", 3, 6, ["BF-205"], "experimental-laboratorio"),
      subj("BF-306", "Química Orgánica Analítica II", 3, 6, ["BF-206"], "experimental-laboratorio"),
      subj("BF-401", "Bioquímica I", 4, 6, ["BF-306", "BF-304"], "experimental-laboratorio"),
      subj("BF-402", "Estadística I", 4, 4, ["BF-201"], "analitico-matematico"),
      subj("BF-403", "Farmacognosia y Fitoterapia", 4, 5, ["BF-103", "BF-306"], "experimental-laboratorio"),
      subj("BF-404", "Fisicoquímica II", 4, 5, ["BF-301"], "analitico-matematico"),
      subj("BF-405", "Parasitología", 4, 4, ["BF-302"], "conceptual-memoristico"),
      subj("BF-406", "Química Analítica Cuantitativa (QAC II)", 4, 6, ["BF-305"], "experimental-laboratorio"),
      subj("BF-407", "Salud Pública", 4, 3, ["BF-303"], "investigacion-proyectos"),
    ],
  },
  {
    id: "ingenieria-ambiental",
    name: "Ingeniería Ambiental",
    faculty: "Facultad de Ciencias Químicas",
    university: "Universidad de Cuenca",
    totalCycles: 10,
    regularMinRatio: 0.6,
    gratuityMaxFailedRatio: 0.3,
    subjects: [
      subj("IA-101", "Biología del Medio Ambiente", 1, 5, [], "conceptual-memoristico"),
      subj("IA-102", "Cálculo Diferencial", 1, 6, [], "analitico-matematico"),
      subj("IA-103", "Álgebra Lineal", 1, 5, [], "analitico-matematico"),
      subj("IA-104", "Física I", 1, 5, [], "analitico-matematico"),
      subj("IA-105", "Química General", 1, 6, [], "experimental-laboratorio"),
      subj("IA-106", "Dibujo Asistido por Computador", 1, 3, [], "investigacion-proyectos"),
      subj("IA-201", "Cálculo Integral", 2, 6, ["IA-102", "IA-103"], "analitico-matematico"),
      subj("IA-202", "Física II", 2, 5, ["IA-104", "IA-102"], "analitico-matematico"),
      subj("IA-203", "Química Analítica", 2, 6, ["IA-105"], "experimental-laboratorio"),
      subj("IA-204", "Química Orgánica Ambiental", 2, 5, ["IA-105"], "experimental-laboratorio"),
      subj("IA-205", "Microbiología Ambiental", 2, 5, ["IA-101"], "experimental-laboratorio"),
      subj("IA-206", "Introducción a la Ingeniería Ambiental", 2, 3, [], "conceptual-memoristico"),
      subj("IA-301", "Ecuaciones Diferenciales", 3, 6, ["IA-201"], "analitico-matematico"),
      subj("IA-302", "Hidráulica", 3, 5, ["IA-201", "IA-202"], "analitico-matematico"),
      subj("IA-303", "Termodinámica I", 3, 5, ["IA-201", "IA-202"], "analitico-matematico"),
      subj("IA-304", "Microbiología Aplicada", 3, 5, ["IA-205"], "experimental-laboratorio"),
      subj("IA-305", "Análisis de Datos", 3, 4, ["IA-201"], "analitico-matematico"),
      subj("IA-306", "Lenguajes de Programación", 3, 4, ["IA-103"], "analitico-matematico"),
      subj("IA-401", "Cartografía y SIG", 4, 5, ["IA-106", "IA-305"], "investigacion-proyectos"),
      subj("IA-402", "Ecología General", 4, 4, ["IA-101"], "conceptual-memoristico"),
      subj("IA-403", "Métodos Numéricos", 4, 5, ["IA-301", "IA-306"], "analitico-matematico"),
      subj("IA-404", "Operaciones Unitarias Ambientales", 4, 6, ["IA-302", "IA-303"], "analitico-matematico"),
      subj("IA-405", "Termodinámica II", 4, 5, ["IA-303"], "analitico-matematico"),
    ],
  },
];

export function instantiateEnrolledSubjectFromCurriculum(
  careerId: string,
  curriculumSubject: CurriculumSubject,
  attemptNumber: 1 | 2 | 3 = 1
): EnrolledSubject {
  const baseCats =
    curriculumSubject.defaultCategories ??
    defaultRubricForProfile(curriculumSubject.cognitiveProfile);

  // Diseño simplificado: 1 fila limpia y directa por cada rubro del profesor (editable)
  const makeBlock = (prefix: string) =>
    baseCats.map((cat, idx) => ({
      id: `${prefix}-cat-${idx + 1}-${Math.random().toString(36).slice(2, 6)}`,
      name: cat.name,
      weightPoints: cat.weightPoints,
      items: [
        {
          id: `${prefix}-item-${idx + 1}-1`,
          title: cat.name,
          scoreObtained: null,
          maxScore: 10,
        },
      ],
    }));

  return {
    id: `enr-${curriculumSubject.code}-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 5)}`,
    careerId,
    subjectCode: curriculumSubject.code,
    name: curriculumSubject.name,
    cycle: curriculumSubject.cycle,
    credits: curriculumSubject.credits,
    professorName: "",
    parallel: "Grupo 1",
    attemptNumber,
    cognitiveProfile: curriculumSubject.cognitiveProfile,
    gradingMode: "points",
    aprov1Categories: makeBlock("a1"),
    intercicloExamScore: null,
    aprov2Categories: makeBlock("a2"),
    finalExamScore: null,
    suspensionExamScore: null,
    syllabusUnits: curriculumSubject.defaultUnits.map((u, idx) => ({
      id: `unit-${curriculumSubject.code}-${idx + 1}`,
      ...u,
      masteryLevel: 0,
    })),
  };
}
