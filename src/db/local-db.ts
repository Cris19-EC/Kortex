import Dexie, { type EntityTable } from "dexie";
import {
  CareerCurriculum,
  CurriculumGradesMap,
  CurriculumHistoryMap,
  EnrolledSubject,
  StudentProfile,
} from "../domain/types";
import {
  CIENCIAS_QUIMICAS_CURRICULA,
  instantiateEnrolledSubjectFromCurriculum,
} from "../data/ciencias-quimicas-mallas";

export interface StoredStudentWorkspace {
  studentId: string;
  profile: StudentProfile;
  enrolledSubjects: EnrolledSubject[];
  curriculumHistory: CurriculumHistoryMap;
  curriculumGrades?: CurriculumGradesMap;
  customCurricula: CareerCurriculum[];
  updatedAt: string;
}

class KortexLocalDB extends Dexie {
  workspaces!: EntityTable<StoredStudentWorkspace, "studentId">;

  constructor() {
    super("KortexUCuencaDB");
    this.version(2).stores({
      workspaces: "studentId, updatedAt",
    });
  }
}

export const localDB =
  typeof window !== "undefined" ? new KortexLocalDB() : null;

/**
 * Crea el perfil demostrativo inicial enfocado en Ingeniería Industrial (Ciclo 4 UCuenca)
 * con notas realistas de ingeniería.
 */
export function buildInitialSeedWorkspace(): StoredStudentWorkspace {
  const career = CIENCIAS_QUIMICAS_CURRICULA[0]; // Ingeniería Industrial
  const history: CurriculumHistoryMap = {
    "II-101": "aprobada",
    "II-102": "aprobada",
    "II-103": "aprobada",
    "II-104": "aprobada",
    "II-105": "aprobada",
    "II-201": "aprobada",
    "II-202": "aprobada",
    "II-203": "aprobada",
    "II-204": "aprobada",
    "II-205": "aprobada",
    "II-301": "aprobada",
    "II-302": "aprobada",
    "II-303": "aprobada",
    "II-304": "reprobada_1", // Ejemplo realista: Mecánica de Materiales en 2da matrícula
    "II-305": "aprobada",
    "II-401": "cursando",
    "II-402": "cursando",
    "II-403": "cursando",
    "II-405": "cursando",
  };

  const curriculumGrades: CurriculumGradesMap = {
    "II-101": 74,
    "II-102": 78,
    "II-103": 71,
    "II-104": 82,
    "II-105": 86,
    "II-201": 73,
    "II-202": 70,
    "II-203": 80,
    "II-204": 84,
    "II-205": 85,
    "II-301": 72,
    "II-302": 76,
    "II-303": 71,
    "II-305": 79,
  };

  // Métodos Numéricos (Ciclo 4)
  const metodos = instantiateEnrolledSubjectFromCurriculum(
    career.id,
    career.subjects.find((s) => s.code === "II-401")!,
    1
  );
  metodos.aprov1Categories[0].items[0].scoreObtained = 6.8;
  metodos.aprov1Categories[1].items[0].scoreObtained = 7.5;
  metodos.aprov1Categories[2].items[0].scoreObtained = 8.2;
  metodos.intercicloExamScore = 12.5;
  metodos.syllabusUnits[0].masteryLevel = 3;
  metodos.syllabusUnits[1].masteryLevel = 2;

  // Transferencia de Calor (Ciclo 4)
  const calor = instantiateEnrolledSubjectFromCurriculum(
    career.id,
    career.subjects.find((s) => s.code === "II-403")!,
    1
  );
  calor.aprov1Categories[0].items[0].scoreObtained = 5.8;
  calor.aprov1Categories[1].items[0].scoreObtained = 7.0;
  calor.aprov1Categories[2].items[0].scoreObtained = 7.5;
  calor.intercicloExamScore = 10.5;
  calor.syllabusUnits[0].masteryLevel = 2;
  calor.syllabusUnits[1].masteryLevel = 1;

  // Mecánica de Materiales (2da matrícula)
  const mecanica = instantiateEnrolledSubjectFromCurriculum(
    career.id,
    career.subjects.find((s) => s.code === "II-304")!,
    2
  );
  mecanica.aprov1Categories[0].items[0].scoreObtained = 5.5;
  mecanica.aprov1Categories[1].items[0].scoreObtained = 6.5;
  mecanica.aprov1Categories[2].items[0].scoreObtained = 7.0;
  mecanica.intercicloExamScore = 9.5;
  mecanica.syllabusUnits[0].masteryLevel = 2;

  // Técnicas de Inferencia Estadística (Ciclo 4)
  const inferencia = instantiateEnrolledSubjectFromCurriculum(
    career.id,
    career.subjects.find((s) => s.code === "II-405")!,
    1
  );
  inferencia.aprov1Categories[0].items[0].scoreObtained = 7.8;
  inferencia.aprov1Categories[1].items[0].scoreObtained = 8.2;
  inferencia.aprov1Categories[2].items[0].scoreObtained = 8.8;
  inferencia.intercicloExamScore = 14.5;
  inferencia.syllabusUnits[0].masteryLevel = 3;
  inferencia.syllabusUnits[1].masteryLevel = 3;

  return {
    studentId: "estudiante-principal",
    profile: {
      id: "estudiante-principal",
      fullName: "Estudiante Ing. Industrial (Demo)",
      email: "industrial@ucuenca.edu.ec",
      faculty: "Facultad de Ciencias Químicas",
      careerId: "ingenieria-industrial",
      referenceCycle: 4,
      chronotype: "intermedio",
      sleepHoursAvg: 7.0,
    },
    enrolledSubjects: [metodos, calor, mecanica, inferencia],
    curriculumHistory: history,
    curriculumGrades,
    customCurricula: [],
    updatedAt: new Date().toISOString(),
  };
}

export function buildBlankStudentWorkspace(
  name: string,
  careerId: string,
  cycle = 1
): StoredStudentWorkspace {
  const id = `est-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  const career =
    CIENCIAS_QUIMICAS_CURRICULA.find((c) => c.id === careerId) ??
    CIENCIAS_QUIMICAS_CURRICULA[0];

  const cycleSubjects = career.subjects.filter((s) => s.cycle === cycle);
  const history: CurriculumHistoryMap = {};
  for (const s of career.subjects) {
    if (s.cycle < cycle) history[s.code] = "aprobada";
    else if (s.cycle === cycle) history[s.code] = "cursando";
  }

  return {
    studentId: id,
    profile: {
      id,
      fullName: name.trim() || "Estudiante UCuenca",
      email: "",
      faculty: career.faculty,
      careerId: career.id,
      referenceCycle: cycle,
      chronotype: "intermedio",
      sleepHoursAvg: 7.0,
    },
    enrolledSubjects: cycleSubjects.map((s) =>
      instantiateEnrolledSubjectFromCurriculum(career.id, s, 1)
    ),
    curriculumHistory: history,
    curriculumGrades: {},
    customCurricula: [],
    updatedAt: new Date().toISOString(),
  };
}
