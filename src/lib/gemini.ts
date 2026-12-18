import type { CoreSubtestName, StudyTopic } from '@/types/database';

type QuizOption = 'A' | 'B' | 'C' | 'D' | 'E';

export interface GeneratedQuestionInput {
  subtest: CoreSubtestName;
  question_text: string;
  options: Record<QuizOption, string>;
  correct_option: QuizOption;
  explanation: string;
  topic_id: string | null;
}

interface GeminiTopic {
  id: string;
  subtest: string | null;
  title: string;
  learning_goal: string;
  summary: string;
}

const SUBTESTS: CoreSubtestName[] = [
  'Penalaran Umum',
  'Pengetahuan & Pemahaman Umum',
  'Pemahaman Bacaan & Menulis',
  'Pengetahuan Kuantitatif',
  'Literasi Ilmu Pengetahuan',
  'Literasi Bahasa Inggris',
  'Penalaran Matematika',
];

const OPTIONS = ['A', 'B', 'C', 'D', 'E'] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isOption(value: unknown): value is (typeof OPTIONS)[number] {
  return OPTIONS.some((option) => option === value);
}

function validateGeneratedQuestions(
  value: unknown,
  topics: GeminiTopic[]
): GeneratedQuestionInput[] {
  if (!isRecord(value) || !Array.isArray(value.questions)) {
    throw new Error('Respons AI tidak memuat daftar soal.');
  }

  return value.questions.flatMap((raw): GeneratedQuestionInput[] => {
    if (!isRecord(raw) || !isRecord(raw.options)) return [];
    const subtest =
      typeof raw.subtest === 'string' && SUBTESTS.includes(raw.subtest as CoreSubtestName)
        ? (raw.subtest as CoreSubtestName)
        : null;
    const questionText =
      typeof raw.question_text === 'string' ? raw.question_text.trim() : '';
    const explanation = typeof raw.explanation === 'string' ? raw.explanation.trim() : '';
    const correctOption = raw.correct_option;
    if (!subtest || !questionText || !explanation || !isOption(correctOption)) return [];

    const options = {} as Record<(typeof OPTIONS)[number], string>;
    for (const option of OPTIONS) {
      const optionText = raw.options[option];
      if (typeof optionText !== 'string' || !optionText.trim()) return [];
      options[option] = optionText.trim();
    }

    const linkedTopic = topics.find((topic) => topic.subtest === subtest);
    return [{
      subtest,
      question_text: questionText,
      options,
      correct_option: correctOption,
      explanation,
      topic_id: linkedTopic?.id ?? null,
    }];
  });
}

export async function generateQuizQuestions(
  topics: Pick<StudyTopic, 'id' | 'subtest' | 'title' | 'learning_goal' | 'summary'>[],
  questionCount: number
): Promise<{ questions: GeneratedQuestionInput[]; notice: string | null }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'your-gemini-api-key') {
    return {
      questions: [],
      notice: 'Gemini belum dikonfigurasi; kuis memakai bank soal tersimpan.',
    };
  }

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
  const topicSummary: GeminiTopic[] = topics
    .filter((topic) => topic.subtest && SUBTESTS.includes(topic.subtest as CoreSubtestName))
    .map((topic) => ({
      id: topic.id,
      subtest: topic.subtest,
      title: topic.title,
      learning_goal: topic.learning_goal,
      summary: topic.summary,
    }));

  if (topicSummary.length === 0) {
    return {
      questions: [],
      notice: 'Topik minggu ini belum tersedia; kuis memakai bank soal tersimpan.',
    };
  }

  const prompt = [
    `Buat tepat ${questionCount} soal latihan pilihan ganda UTBK dalam Bahasa Indonesia berdasarkan topik berikut.`,
    'Semua soal harus orisinal, bukan kutipan atau tiruan dari soal resmi atau sumber berhak cipta.',
    'Setiap soal harus punya lima pilihan A-E, satu jawaban benar, dan pembahasan ringkas.',
    'Untuk Literasi Bahasa Inggris, stimulus dan pertanyaan boleh berbahasa Inggris; pembahasan tetap Bahasa Indonesia.',
    'Balas hanya JSON valid berbentuk {"questions":[{"subtest":"...","question_text":"...","options":{"A":"...","B":"...","C":"...","D":"...","E":"..."},"correct_option":"A","explanation":"..."}]}.',
    `Topik: ${JSON.stringify(topicSummary.map(({ id: _id, ...topic }) => topic))}`,
  ].join('\n');

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
        signal: AbortSignal.timeout(45_000),
      }
    );

    if (!response.ok) {
      console.warn(`[quiz] Gemini returned HTTP ${response.status}; using saved questions.`);
      return {
        questions: [],
        notice: 'Gemini tidak dapat membuat soal saat ini; kuis memakai bank soal tersimpan.',
      };
    }

    const responseBody: unknown = await response.json();
    if (!isRecord(responseBody) || !Array.isArray(responseBody.candidates)) {
      throw new Error('Respons Gemini tidak memiliki kandidat soal.');
    }
    const candidate = responseBody.candidates[0];
    if (!isRecord(candidate) || !isRecord(candidate.content) || !Array.isArray(candidate.content.parts)) {
      throw new Error('Respons Gemini tidak memiliki isi soal.');
    }
    const text = candidate.content.parts
      .filter((part: unknown) => isRecord(part) && typeof part.text === 'string')
      .map((part: Record<string, unknown>) => part.text)
      .join('');
    if (!text) throw new Error('Respons Gemini kosong.');

    const parsed: unknown = JSON.parse(text);
    const validated = validateGeneratedQuestions(parsed, topicSummary);
    if (validated.length === 0) {
      throw new Error('Soal Gemini tidak memenuhi format yang diminta.');
    }

    return {
      questions: validated.slice(0, questionCount),
      notice: 'Soal latihan buatan AI, bukan soal resmi.',
    };
  } catch {
    console.warn('[quiz] Gemini request or response validation failed; using saved questions.');
    return {
      questions: [],
      notice: 'Gemini tidak dapat membuat soal yang valid; kuis memakai bank soal tersimpan.',
    };
  }
}
