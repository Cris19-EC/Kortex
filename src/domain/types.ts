export type CognitiveProfile =
  | "analitico-matematico"
  | "experimental-laboratorio"
  | "conceptual-memoristico"
  | "clinico-integrativo"
  | "investigacion-proyectos";

export type GradingMode = "points" | "percentage";

export type GradeItemKind = "prueba" | "tarea";

export interface GradeItem {
  id: string;
  title: string;
  /** Nota obtenida; null si aún no se rinde o no se califica */
  scoreObtained: number | null;
  /** Escala sobre la que califica el docente este ítem (ej. 10, 20, 100 o el peso directo) */
  maxScore: number;
  /** Cuántos puntos de los 25 vale ESTA nota (editable). Si no existe, se reparte el peso del rubro en partes iguales */
  weightPoints?: number;
  /** Clasificación predictiva: 'prueba' pesa igual que examen; 'tarea' son deberes/talleres/prácticas */
  kind?: GradeItemKind;
  dueWeek?: number;
  unitId?: string;
}

export interface AprovechamientoCategory {
  id: string;
  name: string;
  /** Puntos sobre 25 (si gradingMode='points') o igual a percentage*0.25 */
  weightPoints: number;
  items: GradeItem[];
}

export interface SyllabusUnit {
  id: string;
  unitNumber: number;
  title: string;
  weeks: string;
  topics: string[];
  difficulty: 1 | 2 | 3 | 4 | 5;
  examWeightHint: "bajo" | "medio" | "alto";
  /** Nivel de dominio autopercibido o evaluado con Active Recall (0 = sin ver, 4 = dominado) */
  masteryLevel: 0 | 1 | 2 | 3 | 4;
  lastReviewedAt?: string;
}

export interface SyllabusNeuroAdvice {
  generatedAt: string;
  source: "gemini-ai" | "neuro-engine";
  executiveSummary: string;
  detectedDemands: string[];
  topNeuroStrategies: {
    title: string;
    neuroBasis: string;
    howToApplyToThisSyllabus: string;
  }[];
  weeklyStudyBlueprint: string[];
  examPrepProtocol: string;
  avoidErrors: string[];
}

export interface EnrolledSubject {
  id: string;
  careerId: string;
  subjectCode: string;
  name: string;
  cycle: number;
  credits: number;
  professorName: string;
  parallel: string;
  /** Número de matrícula en la UCuenca (1ra, 2da o 3ra excepcional) */
  attemptNumber: 1 | 2 | 3;
  cognitiveProfile: CognitiveProfile;
  gradingMode: GradingMode;
  aprov1Categories: AprovechamientoCategory[];
  /** Examen Interciclo fijo sobre 20 puntos */
  intercicloExamScore: number | null;
  aprov2Categories: AprovechamientoCategory[];
  /** Examen Final fijo sobre 30 puntos */
  finalExamScore: number | null;
  /** Examen de Suspensión sobre 30 puntos (reemplaza al Final cuando aplica) */
  suspensionExamScore: number | null;
  syllabusUnits: SyllabusUnit[];
  /** Plan personalizado de estudio basado en neurociencia generado al cargar el sílabo */
  syllabusNeuroAdvice?: SyllabusNeuroAdvice;
}

export interface CurriculumSubject {
  code: string;
  name: string;
  cycle: number;
  credits: number;
  hoursPerWeek: number;
  prerequisites: string[];
  corequisites?: string[];
  cognitiveProfile: CognitiveProfile;
  defaultCategories?: { name: string; weightPoints: number }[];
  defaultUnits: {
    unitNumber: number;
    title: string;
    weeks: string;
    topics: string[];
    difficulty: 1 | 2 | 3 | 4 | 5;
    examWeightHint: "bajo" | "medio" | "alto";
  }[];
}

export interface CareerCurriculum {
  id: string;
  name: string;
  faculty: string;
  university: string;
  totalCycles: number;
  /** Porcentaje mínimo de créditos de un nivel para ser estudiante regular (0.60 = 60%) */
  regularMinRatio: number;
  /** Límite acumulado de créditos reprobados antes de perder gratuidad total (0.30 = 30%) */
  gratuityMaxFailedRatio: number;
  subjects: CurriculumSubject[];
}

export type CurriculumSubjectStatus =
  | "aprobada"
  | "cursando"
  | "reprobada_1"
  | "reprobada_2"
  | "pendiente";

export type CurriculumHistoryMap = Record<string, CurriculumSubjectStatus>;

/** Notas finales (0..100) registradas para materias ya aprobadas en la malla */
export type CurriculumGradesMap = Record<string, number>;

export interface StudentProfile {
  id: string;
  fullName: string;
  email: string;
  faculty: string;
  careerId: string;
  referenceCycle: number;
  chronotype: "matutino" | "intermedio" | "vespertino";
  sleepHoursAvg: number;
}

export interface SharedCourseTemplatePayload {
  v: 1;
  careerId: string;
  subjectCode: string;
  subjectName: string;
  professorName: string;
  parallel: string;
  cognitiveProfile: CognitiveProfile;
  gradingMode: GradingMode;
  aprov1Categories: { name: string; weightPoints: number; itemTitles: string[]; itemWeights?: number[]; itemKinds?: GradeItemKind[] }[];
  aprov2Categories: { name: string; weightPoints: number; itemTitles: string[]; itemWeights?: number[]; itemKinds?: GradeItemKind[] }[];
  syllabusUnits: Omit<SyllabusUnit, "id" | "masteryLevel" | "lastReviewedAt">[];
}
