import { NextRequest, NextResponse } from "next/server";
import { extractText } from "unpdf";
import { CognitiveProfile, SyllabusNeuroAdvice } from "@/domain/types";
import { generateSyllabusNeuroAdvice } from "@/engine/neuro-advisor";

interface ParsedSyllabusResponse {
  source: "gemini-ai" | "local-heuristic";
  subjectName?: string;
  cognitiveProfile: CognitiveProfile;
  categories: { name: string; weightPoints: number }[];
  units: {
    unitNumber: number;
    title: string;
    weeks: string;
    topics: string[];
    difficulty: 1 | 2 | 3 | 4 | 5;
    examWeightHint: "bajo" | "medio" | "alto";
  }[];
  neuroAdvice: SyllabusNeuroAdvice;
}

function heuristicParseUCuencaSyllabus(
  rawText: string,
  subjectNameHint?: string
): ParsedSyllabusResponse {
  const lower = rawText.toLowerCase();

  let cognitiveProfile: CognitiveProfile = "experimental-laboratorio";
  if (
    /ecuaci|integral|diferencial|termodin|transferencia|cálculo|estadístic|álgebra|física/.test(
      lower
    )
  ) {
    cognitiveProfile = "analitico-matematico";
  } else if (
    /farmacolog|clínic|hematolog|inmunolog|toxicolog|fisiopatolog/.test(lower)
  ) {
    cognitiveProfile = "clinico-integrativo";
  } else if (/botánic|histolog|parasitolog|legislaci|ética/.test(lower)) {
    cognitiveProfile = "conceptual-memoristico";
  } else if (/investigaci|titulaci|proyecto|gestión/.test(lower)) {
    cognitiveProfile = "investigacion-proyectos";
  }

  // Extraer unidades (ej. "UNIDAD 1: ...", "CAPÍTULO I: ...", incluso si vienen en una misma línea)
  const normalizedText = rawText.replace(
    /\s+(?=(?:unidad|cap[ií]tulo|bloque|m[oó]dulo)\s*(?:n[°º.]?\s*)?(?:\d+|[ivx]+)\s*[:.–-])/gi,
    "\n"
  );
  const lines = normalizedText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 3);

  const unitRegex =
    /^(?:unidad|cap[ií]tulo|bloque|m[oó]dulo)\s*(?:n[°º.]?\s*)?(\d+|[ivx]+)[\s.:–-]+(.+)$/i;
  const extractedUnits: ParsedSyllabusResponse["units"] = [];

  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(unitRegex);
    if (match && extractedUnits.length < 8) {
      const unitNumber = extractedUnits.length + 1;
      const title = match[2].trim().slice(0, 110);
      const nextTopics: string[] = [];
      for (let j = i + 1; j < Math.min(lines.length, i + 7); j++) {
        if (unitRegex.test(lines[j])) break;
        if (lines[j].length > 6 && lines[j].length < 95) {
          nextTopics.push(lines[j]);
        }
        if (nextTopics.length >= 4) break;
      }
      extractedUnits.push({
        unitNumber,
        title,
        weeks: `Semanas ${(unitNumber - 1) * 4 + 1} - ${unitNumber * 4}`,
        topics:
          nextTopics.length > 0
            ? nextTopics
            : ["Contenidos teóricos de la unidad", "Aplicación práctica y ejercicios"],
        difficulty: unitNumber >= 3 ? 4 : 3,
        examWeightHint: unitNumber >= 2 ? "alto" : "medio",
      });
    }
  }

  // Detectar posibles pesos de aprovechamiento sobre 25
  const hasLab = /laboratorio|práctica/.test(lower);
  const categories = hasLab
    ? [
        { name: "Prácticas e Informes de Laboratorio", weightPoints: 10 },
        { name: "Pruebas / Lecciones de Unidad", weightPoints: 10 },
        { name: "Talleres y Trabajo Autónomo", weightPoints: 5 },
      ]
    : [
        { name: "Pruebas Escritas", weightPoints: 12 },
        { name: "Talleres y Resolución de Problemas", weightPoints: 7 },
        { name: "Deberes / Investigación", weightPoints: 6 },
      ];

  const finalUnits: ParsedSyllabusResponse["units"] =
    extractedUnits.length > 0
      ? extractedUnits
      : [
          {
            unitNumber: 1,
            title: "Fundamentos y Conceptos Base del Sílabo",
            weeks: "Semanas 1 - 4",
            topics: [" Conceptos estructurales", "Ejercicios iniciales"],
            difficulty: 3,
            examWeightHint: "medio",
          },
          {
            unitNumber: 2,
            title: "Desarrollo Analítico pre-Interciclo",
            weeks: "Semanas 5 - 8",
            topics: ["Resolución de problemas", "Integración de unidades 1 y 2"],
            difficulty: 4,
            examWeightHint: "alto",
          },
          {
            unitNumber: 3,
            title: "Aplicaciones Avanzadas y Laboratorio",
            weeks: "Semanas 9 - 12",
            topics: ["Métodos aplicados", "Casos experimentales"],
            difficulty: 4,
            examWeightHint: "alto",
          },
          {
            unitNumber: 4,
            title: "Síntesis e Integración para Examen Final",
            weeks: "Semanas 13 - 16",
            topics: ["Problemas integradores", "Casos complejos"],
            difficulty: 4,
            examWeightHint: "alto",
          },
        ];

  const neuroAdvice = generateSyllabusNeuroAdvice(
    subjectNameHint?.trim() || "esta asignatura",
    rawText,
    cognitiveProfile,
    finalUnits
  );

  return {
    source: "local-heuristic",
    subjectName: subjectNameHint?.trim() || undefined,
    cognitiveProfile,
    categories,
    units: finalUnits,
    neuroAdvice,
  };
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const rawTextParam = (formData.get("text") as string | null) ?? "";
    const subjectNameHint = (formData.get("subjectName") as string | null) ?? "";
    const clientApiKey = (formData.get("geminiApiKey") as string | null)?.trim();

    let syllabusText = rawTextParam;

    if (file && file.size > 0) {
      const arrayBuffer = await file.arrayBuffer();
      const extracted = await extractText(new Uint8Array(arrayBuffer), {
        mergePages: true,
      });
      syllabusText = `${extracted.text}\n${syllabusText}`;
    }

    if (!syllabusText || syllabusText.trim().length < 15) {
      return NextResponse.json(
        { error: "No se encontró texto legible en el archivo o entrada proporcionada." },
        { status: 400 }
      );
    }

    const apiKey =
      clientApiKey ||
      (process.env.GEMINI_API_KEY &&
      !process.env.GEMINI_API_KEY.includes("tu-api-key")
        ? process.env.GEMINI_API_KEY
        : "");

    if (apiKey) {
      const prompt = `Eres un asistente académico experto en sílabos de la Universidad de Cuenca (sistema 25 Aprovechamiento I + 20 Interciclo + 25 Aprovechamiento II + 30 Final = 100) y en neurociencia cognitiva aplicada al aprendizaje.
Analiza este texto de sílabo y devuelve EXCLUSIVAMENTE un objeto JSON válido con esta forma exacta:
{
  "subjectName": "nombre de la asignatura",
  "cognitiveProfile": "analitico-matematico" | "experimental-laboratorio" | "conceptual-memoristico" | "clinico-integrativo" | "investigacion-proyectos",
  "categories": [
    { "name": "nombre del rubro de aprovechamiento", "weightPoints": numero_que_sume_25_en_total }
  ],
  "units": [
    {
      "unitNumber": 1,
      "title": "título de la unidad",
      "weeks": "Semanas X - Y",
      "topics": ["tema 1", "tema 2", "tema 3"],
      "difficulty": 1..5,
      "examWeightHint": "bajo" | "medio" | "alto"
    }
  ],
  "neuroAdvice": {
    "executiveSummary": "resumen estratégico personalizado nombrando las unidades críticas de este sílabo",
    "detectedDemands": ["demanda cognitiva 1", "demanda cognitiva 2"],
    "topNeuroStrategies": [
      {
        "title": "nombre de la estrategia neurocientífica",
        "neuroBasis": "mecanismo neurobiológico basado en evidencia (sin neuromitos)",
        "howToApplyToThisSyllabus": "pasos concretos citando las unidades reales de este sílabo"
      }
    ],
    "weeklyStudyBlueprint": ["paso pre-clase", "ventana 24h", "repaso espaciado fin de semana"],
    "examPrepProtocol": "protocolo para pruebas, interciclo y examen final con regulación de estrés",
    "avoidErrors": ["error a evitar 1", "error a evitar 2"]
  }
}
Asegúrate de que la suma de weightPoints en "categories" sea exactamente 25.

TEXTO DEL SÍLABO:
${syllabusText.slice(0, 24000)}`;

      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.2,
            },
          }),
        }
      );

      if (geminiRes.ok) {
        const data = await geminiRes.json();
        const textOut = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (textOut) {
          const parsed = JSON.parse(textOut);
          const fallbackAdvice = generateSyllabusNeuroAdvice(
            parsed.subjectName || subjectNameHint || "esta asignatura",
            syllabusText,
            parsed.cognitiveProfile || "analitico-matematico",
            parsed.units || []
          );
          const neuroAdvice: SyllabusNeuroAdvice = parsed.neuroAdvice?.topNeuroStrategies
            ? {
                ...fallbackAdvice,
                ...parsed.neuroAdvice,
                generatedAt: new Date().toISOString(),
                source: "gemini-ai",
              }
            : fallbackAdvice;

          return NextResponse.json({
            source: "gemini-ai",
            ...parsed,
            neuroAdvice,
          } satisfies ParsedSyllabusResponse);
        }
      }
    }

    // Fallback instantáneo y sin costo por heurística local
    const fallback = heuristicParseUCuencaSyllabus(syllabusText, subjectNameHint);
    return NextResponse.json(fallback);
  } catch (err) {
    console.error("Syllabus parse error:", err);
    return NextResponse.json(
      { error: "Error procesando el sílabo. Verifica el formato del PDF o texto." },
      { status: 500 }
    );
  }
}
