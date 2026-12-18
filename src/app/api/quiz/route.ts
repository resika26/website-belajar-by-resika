import { NextResponse } from 'next/server';
import { createClient, isAllowedOwnerEmail } from '@/lib/supabase/server';
import { ALL_SUBTESTS } from '@/lib/seed-data';
import { getNextMistakeReview, selectQuizQuestionIds } from '@/lib/quiz';
import { generateQuizQuestions } from '@/lib/gemini';
import { addDaysToDateString, getJakartaDateString } from '@/lib/timezone';
import { getProgramWeekNumber, resolveModeForDate } from '@/lib/schedule';
import type { UserSettings } from '@/types/database';

type QuizOption = 'A' | 'B' | 'C' | 'D' | 'E';

interface QuizSessionRow {
  id: string;
  date: string;
  mode: string;
  total_questions: number;
  duration_limit_sec: number;
  started_at: string;
  submitted_at: string | null;
  score: number | null;
  valid_question_count: number | null;
  status: 'in_progress' | 'completed';
}

interface ImportQuestion {
  subtest: string;
  question_text: string;
  options: Record<QuizOption, string>;
  correct_option: QuizOption;
  explanation: string;
  topic_id?: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isQuizOption(value: unknown): value is QuizOption {
  return value === 'A' || value === 'B' || value === 'C' || value === 'D' || value === 'E';
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index++;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"') {
      quoted = true;
    } else if (character === ',') {
      row.push(field.trim());
      field = '';
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index++;
      row.push(field.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += character;
    }
  }

  if (quoted) throw new Error('CSV memiliki tanda kutip yang belum ditutup.');
  row.push(field.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function parseImportedQuestions(content: string): ImportQuestion[] {
  const trimmed = content.trim().replace(/^\uFEFF/, '');
  if (!trimmed) throw new Error('Konten impor masih kosong.');

  let rawRows: unknown[];
  if (trimmed.startsWith('[')) {
    const parsed: unknown = JSON.parse(trimmed);
    if (!Array.isArray(parsed)) throw new Error('JSON harus berupa array soal.');
    rawRows = parsed;
  } else {
    const rows = parseCsv(trimmed);
    const headers = rows.shift()?.map((header) => header.toLowerCase().trim()) ?? [];
    const column = (values: string[], ...names: string[]) => {
      const index = headers.findIndex((header) => names.includes(header));
      return index < 0 ? '' : values[index] ?? '';
    };
    rawRows = rows.map((values) => ({
      subtest: column(values, 'subtest'),
      question_text: column(values, 'question_text', 'question'),
      options: {
        A: column(values, 'option_a', 'a'),
        B: column(values, 'option_b', 'b'),
        C: column(values, 'option_c', 'c'),
        D: column(values, 'option_d', 'd'),
        E: column(values, 'option_e', 'e'),
      },
      correct_option: column(values, 'correct_option', 'answer'),
      explanation: column(values, 'explanation'),
      topic_id: column(values, 'topic_id') || null,
    }));
  }

  if (rawRows.length === 0 || rawRows.length > 200) {
    throw new Error('Impor harus berisi 1 sampai 200 soal.');
  }

  return rawRows.map((raw, index) => {
    if (!isRecord(raw) || !isRecord(raw.options)) {
      throw new Error(`Format soal nomor ${index + 1} tidak valid.`);
    }
    const subtest = typeof raw.subtest === 'string' ? raw.subtest.trim() : '';
    const questionText =
      typeof raw.question_text === 'string' ? raw.question_text.trim() : '';
    const explanation = typeof raw.explanation === 'string' ? raw.explanation.trim() : '';
    const correctOption =
      typeof raw.correct_option === 'string' ? raw.correct_option.trim().toUpperCase() : '';
    const options = {} as Record<QuizOption, string>;

    for (const option of ['A', 'B', 'C', 'D', 'E'] as const) {
      const value = raw.options[option];
      if (typeof value !== 'string' || !value.trim()) {
        throw new Error(`Pilihan ${option} pada soal nomor ${index + 1} belum diisi.`);
      }
      options[option] = value.trim();
    }
    if (!ALL_SUBTESTS.includes(subtest as (typeof ALL_SUBTESTS)[number])) {
      throw new Error(`Nama subtes pada soal nomor ${index + 1} tidak dikenal.`);
    }
    if (!questionText || !explanation || !isQuizOption(correctOption)) {
      throw new Error(`Soal nomor ${index + 1} belum memiliki pertanyaan, kunci, atau pembahasan.`);
    }

    return {
      subtest,
      question_text: questionText,
      options,
      correct_option: correctOption,
      explanation,
      topic_id: typeof raw.topic_id === 'string' ? raw.topic_id : null,
    };
  });
}

async function getSessionPayload(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  session: QuizSessionRow
) {
  const { data: answers, error: answersError } = await supabase
    .from('quiz_answers')
    .select('id, question_id, order_index, selected_option, is_flagged_wrong')
    .eq('user_id', userId)
    .eq('session_id', session.id)
    .order('order_index', { ascending: true });

  if (answersError) {
    return {
      response: NextResponse.json(
        { error: `Gagal memuat jawaban kuis: ${answersError.message}` },
        { status: 500 }
      ),
    };
  }

  const questionIds = (answers ?? []).map((answer) => answer.question_id);
  const { data: bankRows, error: bankError } = questionIds.length
    ? await supabase
        .from('question_bank')
        .select('id, subtest, question_text, options, correct_option, explanation, source')
        .eq('user_id', userId)
        .in('id', questionIds)
    : { data: [], error: null };

  if (bankError) {
    return {
      response: NextResponse.json(
        { error: `Gagal memuat soal kuis: ${bankError.message}` },
        { status: 500 }
      ),
    };
  }

  const questionById = new Map((bankRows ?? []).map((question) => [question.id, question]));
  const submitted = session.status === 'completed';
  const questions = (answers ?? []).flatMap((answer) => {
    const question = questionById.get(answer.question_id);
    if (!question) return [];
    return [
      {
        id: question.id,
        order_index: answer.order_index,
        subtest: question.subtest,
        question_text: question.question_text,
        options: question.options,
        source: question.source,
        selected_option: answer.selected_option,
        is_flagged_wrong: answer.is_flagged_wrong,
        ...(submitted
          ? {
              correct_option: question.correct_option,
              explanation: question.explanation,
            }
          : {}),
      },
    ];
  });

  return {
    payload: {
      session,
      questions,
      submitted,
    },
  };
}

async function findTodaySession(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  date?: string,
  status?: QuizSessionRow['status']
) {
  let query = supabase
    .from('quiz_sessions')
    .select('*')
    .eq('user_id', userId);
  if (date) query = query.eq('date', date);
  if (status) query = query.eq('status', status);
  return query.order('created_at', { ascending: false }).limit(1).maybeSingle();
}

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isAllowedOwnerEmail(user.email)) {
    return NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 });
  }

  const today = getJakartaDateString();
  const { data: activeSession, error: activeError } = await findTodaySession(
    supabase,
    user.id,
    undefined,
    'in_progress'
  );
  if (activeError) {
    return NextResponse.json(
      { error: `Gagal memeriksa sesi kuis: ${activeError.message}` },
      { status: 500 }
    );
  }

  let session = activeSession;
  if (!session) {
    const { data: latest, error: latestError } = await findTodaySession(
      supabase,
      user.id,
      today,
      'completed'
    );
    if (latestError) {
      return NextResponse.json(
        { error: `Gagal memeriksa hasil kuis: ${latestError.message}` },
        { status: 500 }
      );
    }
    session = latest;
  }

  const { data: dueMistakes, error: mistakesError } = await supabase
    .from('mistake_book')
    .select('id, question_id, wrong_count, stage, next_review_date')
    .eq('user_id', user.id)
    .eq('mastered', false)
    .lte('next_review_date', today)
    .order('next_review_date', { ascending: true });
  if (mistakesError) {
    return NextResponse.json(
      { error: `Gagal memuat buku kesalahan: ${mistakesError.message}` },
      { status: 500 }
    );
  }

  if (!session) {
    return NextResponse.json({ session: null, questions: [], submitted: false, dueMistakes });
  }
  const result = await getSessionPayload(supabase, user.id, session as QuizSessionRow);
  if (result.response) return result.response;
  return NextResponse.json({ ...result.payload, dueMistakes });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isAllowedOwnerEmail(user.email)) {
    return NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!isRecord(parsed)) {
      return NextResponse.json({ error: 'Isi permintaan tidak valid.' }, { status: 400 });
    }
    body = parsed;
  } catch {
    return NextResponse.json({ error: 'Format JSON tidak valid.' }, { status: 400 });
  }

  const action = typeof body.action === 'string' ? body.action : '';
  const today = getJakartaDateString();

  if (action === 'import') {
    if (typeof body.content !== 'string' || body.content.length > 1_000_000) {
      return NextResponse.json({ error: 'Konten impor tidak valid atau terlalu besar.' }, { status: 400 });
    }
    let questions: ImportQuestion[];
    try {
      questions = parseImportedQuestions(body.content);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : 'Format impor tidak valid.' },
        { status: 400 }
      );
    }
    const { error } = await supabase.from('question_bank').insert(
      questions.map((question) => ({
        ...question,
        user_id: user.id,
        source: 'manual_import' as const,
        is_flagged_wrong: false,
      }))
    );
    if (error) {
      return NextResponse.json(
        { error: `Gagal mengimpor soal: ${error.message}` },
        { status: 500 }
      );
    }
    return NextResponse.json({ importedCount: questions.length });
  }

  if (action === 'start') {
    const { data: existingSession, error: existingError } = await findTodaySession(
      supabase,
      user.id,
      undefined,
      'in_progress'
    );
    if (existingError) {
      return NextResponse.json(
        { error: `Gagal memeriksa sesi kuis: ${existingError.message}` },
        { status: 500 }
      );
    }
    if (existingSession) {
      const result = await getSessionPayload(
        supabase,
        user.id,
        existingSession as QuizSessionRow
      );
      if (result.response) return result.response;
      return NextResponse.json(result.payload);
    }

    const { data: settings, error: settingsError } = await supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();
    if (settingsError || !settings) {
      return NextResponse.json(
        { error: `Gagal memuat pengaturan pengguna: ${settingsError?.message ?? 'tidak ditemukan'}` },
        { status: 500 }
      );
    }
    const typedSettings = settings as UserSettings;
    const mode = resolveModeForDate(today, typedSettings).mode;
    const totalQuestions = mode === 'ujian_sekolah' ? 5 : 10;

    const dayStart = new Date(`${today}T00:00:00+07:00`).toISOString();
    const nextDay = addDaysToDateString(today, 1);
    const dayEnd = new Date(`${nextDay}T00:00:00+07:00`).toISOString();
    const { data: completedTopics, error: completedTopicsError } = await supabase
      .from('study_topics')
      .select('id, subtest, title, learning_goal, summary')
      .eq('user_id', user.id)
      .eq('is_completed', true)
      .gte('completed_at', dayStart)
      .lt('completed_at', dayEnd);
    if (completedTopicsError) {
      return NextResponse.json(
        { error: `Gagal memeriksa materi hari ini: ${completedTopicsError.message}` },
        { status: 500 }
      );
    }
    let selectedTopics = completedTopics ?? [];
    if (selectedTopics.length === 0) {
      const { data: weekTopics, error: topicsError } = await supabase
        .from('study_topics')
        .select('id, subtest, title, learning_goal, summary')
        .eq('user_id', user.id)
        .eq(
          'week_number',
          getProgramWeekNumber(today, typedSettings.program_start_date)
        );
      if (topicsError) {
        return NextResponse.json(
          { error: `Gagal memuat topik kuis: ${topicsError.message}` },
          { status: 500 }
        );
      }
      selectedTopics = weekTopics ?? [];
    }
    const primarySubtests = Array.from(
      new Set((selectedTopics ?? []).map((topic) => topic.subtest).filter(Boolean))
    ) as string[];

    const [{ data: bank, error: bankError }, { data: mistakes, error: mistakesError }] =
      await Promise.all([
        supabase
          .from('question_bank')
          .select('id, subtest, is_flagged_wrong')
          .eq('user_id', user.id)
          .eq('is_flagged_wrong', false),
        supabase
          .from('mistake_book')
          .select('id, question_id, wrong_count, stage, next_review_date')
          .eq('user_id', user.id)
          .eq('mastered', false)
          .lte('next_review_date', today),
      ]);
    if (bankError) {
      return NextResponse.json(
        { error: `Gagal memuat bank soal: ${bankError.message}` },
        { status: 500 }
      );
    }
    if (mistakesError) {
      return NextResponse.json(
        { error: `Gagal memuat buku kesalahan: ${mistakesError.message}` },
        { status: 500 }
      );
    }

    const generated = await generateQuizQuestions(
      selectedTopics ?? [],
      Math.ceil(totalQuestions * 0.7)
    );
    let questionBank = bank ?? [];
    if (generated.questions.length > 0) {
      const { data: generatedRows, error: generatedError } = await supabase
        .from('question_bank')
        .insert(
          generated.questions.map((question) => ({
            ...question,
            user_id: user.id,
            source: 'ai_generated' as const,
            is_flagged_wrong: false,
          }))
        )
        .select('id, subtest, is_flagged_wrong');
      if (generatedError) {
        return NextResponse.json(
          { error: `AI membuat soal, tetapi gagal menyimpannya: ${generatedError.message}` },
          { status: 500 }
        );
      }
      questionBank = [...questionBank, ...(generatedRows ?? [])];
    }

    const questionIds = selectQuizQuestionIds({
      totalQuestions,
      primarySubtests,
      mistakeQuestionIds: (mistakes ?? []).map((mistake) => mistake.question_id),
      questions: questionBank.map((question) => ({
        id: question.id,
        subtest: question.subtest,
      })),
    });
    if (questionIds.length === 0) {
      return NextResponse.json(
        { error: 'Bank soal kosong. Tambahkan soal contoh atau impor soal terlebih dahulu.' },
        { status: 409 }
      );
    }

    const { data: session, error: sessionError } = await supabase
      .from('quiz_sessions')
      .insert({
        user_id: user.id,
        date: today,
        mode,
        total_questions: questionIds.length,
        duration_limit_sec: 900,
        status: 'in_progress',
      })
      .select('*')
      .single();
    if (sessionError || !session) {
      return NextResponse.json(
        { error: `Gagal memulai sesi kuis: ${sessionError?.message ?? 'sesi tidak dibuat'}` },
        { status: 500 }
      );
    }

    const { error: answersError } = await supabase.from('quiz_answers').insert(
      questionIds.map((questionId, orderIndex) => ({
        user_id: user.id,
        session_id: session.id,
        question_id: questionId,
        order_index: orderIndex,
      }))
    );
    if (answersError) {
      const { error: cleanupError } = await supabase
        .from('quiz_sessions')
        .delete()
        .eq('id', session.id)
        .eq('user_id', user.id);
      return NextResponse.json(
        {
          error: cleanupError
            ? `Gagal membuat jawaban kuis (${answersError.message}); sesi sementara juga gagal dibersihkan (${cleanupError.message}).`
            : `Gagal membuat jawaban kuis: ${answersError.message}`,
        },
        { status: 500 }
      );
    }

    const result = await getSessionPayload(supabase, user.id, session as QuizSessionRow);
    if (result.response) return result.response;
    return NextResponse.json({
      ...result.payload,
      notice: generated.notice,
      dueMistakes: mistakes ?? [],
    });
  }

  const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
  if (!sessionId) {
    return NextResponse.json({ error: 'Sesi kuis tidak valid.' }, { status: 400 });
  }
  const { data: session, error: sessionError } = await supabase
    .from('quiz_sessions')
    .select('*')
    .eq('id', sessionId)
    .eq('user_id', user.id)
    .single();
  if (sessionError || !session) {
    return NextResponse.json({ error: 'Sesi kuis tidak ditemukan.' }, { status: 404 });
  }
  if (session.status !== 'in_progress') {
    if (action === 'submit') {
      const result = await getSessionPayload(supabase, user.id, session as QuizSessionRow);
      if (result.response) return result.response;
      return NextResponse.json(result.payload);
    }
    return NextResponse.json({ error: 'Sesi kuis ini sudah selesai.' }, { status: 409 });
  }

  if (action === 'answer' || action === 'flag_wrong') {
    const orderIndex = Number(body.orderIndex);
    const questionId = typeof body.questionId === 'string' ? body.questionId : '';
    if (!questionId || !Number.isInteger(orderIndex) || orderIndex < 0) {
      return NextResponse.json({ error: 'Jawaban kuis tidak valid.' }, { status: 400 });
    }
    const { data: answer, error: answerError } = await supabase
      .from('quiz_answers')
      .select('id')
      .eq('user_id', user.id)
      .eq('session_id', sessionId)
      .eq('question_id', questionId)
      .eq('order_index', orderIndex)
      .maybeSingle();
    if (answerError) {
      return NextResponse.json(
        { error: `Gagal memeriksa jawaban: ${answerError.message}` },
        { status: 500 }
      );
    }
    if (!answer) {
      return NextResponse.json({ error: 'Soal tidak termasuk dalam sesi ini.' }, { status: 404 });
    }

    if (action === 'answer') {
      if (!isQuizOption(body.selectedOption)) {
        return NextResponse.json({ error: 'Pilihan jawaban tidak valid.' }, { status: 400 });
      }
      const { error } = await supabase
        .from('quiz_answers')
        .update({
          selected_option: body.selectedOption,
          answered_at: new Date().toISOString(),
        })
        .eq('id', answer.id)
        .eq('user_id', user.id);
      if (error) {
        return NextResponse.json(
          { error: `Gagal menyimpan jawaban: ${error.message}` },
          { status: 500 }
        );
      }
    } else {
      const { error: answerUpdateError } = await supabase
        .from('quiz_answers')
        .update({ is_flagged_wrong: true, is_correct: null })
        .eq('id', answer.id)
        .eq('user_id', user.id);
      if (answerUpdateError) {
        return NextResponse.json(
          { error: `Gagal menandai soal: ${answerUpdateError.message}` },
          { status: 500 }
        );
      }
      const { error: questionUpdateError } = await supabase
        .from('question_bank')
        .update({ is_flagged_wrong: true })
        .eq('id', questionId)
        .eq('user_id', user.id);
      if (questionUpdateError) {
        return NextResponse.json(
          { error: `Jawaban ditandai, tetapi bank soal gagal diperbarui: ${questionUpdateError.message}` },
          { status: 500 }
        );
      }
    }

    const result = await getSessionPayload(supabase, user.id, session as QuizSessionRow);
    if (result.response) return result.response;
    return NextResponse.json(result.payload);
  }

  if (action === 'submit') {
    const { data: answers, error: answersError } = await supabase
      .from('quiz_answers')
      .select('id, question_id, selected_option, is_flagged_wrong, answered_at')
      .eq('user_id', user.id)
      .eq('session_id', sessionId)
      .order('order_index', { ascending: true });
    if (answersError) {
      return NextResponse.json(
        { error: `Gagal menghitung hasil kuis: ${answersError.message}` },
        { status: 500 }
      );
    }

    const questionIds = (answers ?? []).map((answer) => answer.question_id);
    const { data: bankRows, error: bankError } = questionIds.length
      ? await supabase
          .from('question_bank')
          .select('id, correct_option, subtest, topic_id')
          .eq('user_id', user.id)
          .in('id', questionIds)
      : { data: [], error: null };
    if (bankError) {
      return NextResponse.json(
        { error: `Gagal memeriksa kunci jawaban: ${bankError.message}` },
        { status: 500 }
      );
    }
    const correctById = new Map((bankRows ?? []).map((question) => [question.id, question.correct_option]));
    const submittedAt = new Date().toISOString();
    const validAnswers = (answers ?? []).filter((answer) => !answer.is_flagged_wrong);
    const correctCount = validAnswers.filter(
      (answer) => answer.selected_option === correctById.get(answer.question_id)
    ).length;
    const score =
      validAnswers.length > 0
        ? Math.round((correctCount / validAnswers.length) * 100)
        : 0;
    for (const answer of answers ?? []) {
      const isCorrect = answer.is_flagged_wrong
        ? null
        : answer.selected_option === correctById.get(answer.question_id);
      const { error } = await supabase
        .from('quiz_answers')
        .update({
          is_correct: isCorrect,
          answered_at: answer.answered_at ?? submittedAt,
        })
        .eq('id', answer.id)
        .eq('user_id', user.id);
      if (error) {
        return NextResponse.json(
          { error: `Gagal menyimpan penilaian soal: ${error.message}` },
          { status: 500 }
        );
      }
    }

    const { data: existingMistakes, error: existingMistakesError } = questionIds.length
      ? await supabase
        .from('mistake_book')
        .select('id, question_id, wrong_count, stage, next_review_date')
        .eq('user_id', user.id)
        .in('question_id', questionIds)
      : { data: [], error: null };
    if (existingMistakesError) {
      return NextResponse.json(
        { error: `Gagal memeriksa buku kesalahan: ${existingMistakesError.message}` },
        { status: 500 }
      );
    }

    const existingByQuestion = new Map(
      (existingMistakes ?? []).map((mistake) => [mistake.question_id, mistake])
    );
    for (const answer of validAnswers) {
      const correct = answer.selected_option === correctById.get(answer.question_id);
      const existing = existingByQuestion.get(answer.question_id);
      const question = (bankRows ?? []).find((item) => item.id === answer.question_id);

      if (correct && existing && existing.next_review_date <= today) {
        const review = getNextMistakeReview(Number(existing.stage), today);
        const { error } = await supabase
          .from('mistake_book')
          .update({
            stage: review.stage,
            next_review_date: review.nextReviewDate,
            last_reviewed_at: submittedAt,
            mastered: review.mastered,
          })
          .eq('id', existing.id)
          .eq('user_id', user.id);
        if (error) {
          return NextResponse.json(
            { error: `Gagal memperbarui tahap pengulangan: ${error.message}` },
            { status: 500 }
          );
        }
      } else if (!correct) {
        const mistake = {
          user_id: user.id,
          question_id: answer.question_id,
          topic_id: question?.topic_id ?? null,
          subtest: question?.subtest ?? '',
          wrong_count: existing ? existing.wrong_count + 1 : 1,
          stage: 1,
          next_review_date: addDaysToDateString(today, 1),
          last_reviewed_at: null,
          mastered: false,
        };
        const result = existing
          ? await supabase
              .from('mistake_book')
              .update(mistake)
              .eq('id', existing.id)
              .eq('user_id', user.id)
          : await supabase.from('mistake_book').insert(mistake);
        if (result.error) {
          return NextResponse.json(
            { error: `Gagal menyimpan kesalahan soal: ${result.error.message}` },
            { status: 500 }
          );
        }
      }
    }

    if (score < 70) {
      const wrongQuestionIds = new Set(
        validAnswers
          .filter((answer) => answer.selected_option !== correctById.get(answer.question_id))
          .map((answer) => answer.question_id)
      );
      const wrongQuestions = (bankRows ?? []).filter((question) =>
        wrongQuestionIds.has(question.id)
      );
      const topicIdsToReview = Array.from(
        new Set(wrongQuestions.flatMap((question) => (question.topic_id ? [question.topic_id] : [])))
      ).slice(0, 5);
      const topicsToReview = topicIdsToReview.length
        ? await supabase
            .from('study_topics')
            .select('id, title, subtest')
            .eq('user_id', user.id)
            .in('id', topicIdsToReview)
        : { data: [], error: null };
      if (topicsToReview.error) {
        return NextResponse.json(
          { error: `Gagal mencari topik untuk diulang: ${topicsToReview.error.message}` },
          { status: 500 }
        );
      }

      const knownTopicIds = new Set((topicsToReview.data ?? []).map((topic) => topic.id));
      const subtestsWithoutTopic = Array.from(
        new Set(
          wrongQuestions
            .filter((question) => !question.topic_id || !knownTopicIds.has(question.topic_id))
            .map((question) => question.subtest)
        )
      );
      const backlogCandidates = [
        ...(topicsToReview.data ?? []).map((topic) => ({
          topic_id: topic.id,
          title: topic.title,
        })),
        ...subtestsWithoutTopic.map((subtest) => ({
          topic_id: null,
          title: `Ulangi ${subtest}`,
        })),
      ];
      const { data: pendingBacklog, error: backlogLoadError } = await supabase
        .from('weekend_backlog')
        .select('topic_id, title')
        .eq('user_id', user.id)
        .eq('status', 'pending');
      if (backlogLoadError) {
        return NextResponse.json(
          { error: `Gagal memeriksa daftar ulang: ${backlogLoadError.message}` },
          { status: 500 }
        );
      }
      const newBacklog = backlogCandidates
        .filter(
          (candidate) =>
            !(pendingBacklog ?? []).some(
              (item) =>
                (candidate.topic_id && item.topic_id === candidate.topic_id) ||
                (!candidate.topic_id && item.title === candidate.title)
            )
        )
        .map((candidate) => ({
          user_id: user.id,
          topic_id: candidate.topic_id,
          title: candidate.title,
          category: 'utbk' as const,
          remaining_min: 20,
          original_date: today,
          reason: `Skor kuis ${score}% di bawah 70%; jadwalkan ulang topik untuk penguatan.`,
          status: 'pending' as const,
        }));
      if (newBacklog.length) {
        const { error } = await supabase.from('weekend_backlog').insert(newBacklog);
        if (error) {
          return NextResponse.json(
            { error: `Kuis selesai, tetapi topik gagal masuk daftar ulang: ${error.message}` },
            { status: 500 }
          );
        }
      }
    }

    const { error: sessionUpdateError } = await supabase
      .from('quiz_sessions')
      .update({
        submitted_at: submittedAt,
        score,
        valid_question_count: validAnswers.length,
        status: 'completed',
      })
      .eq('id', sessionId)
      .eq('user_id', user.id);
    if (sessionUpdateError) {
      return NextResponse.json(
        { error: `Skor sudah dihitung, tetapi sesi gagal ditutup: ${sessionUpdateError.message}` },
        { status: 500 }
      );
    }

    const { data: completedSession, error: completedError } = await supabase
      .from('quiz_sessions')
      .select('*')
      .eq('id', sessionId)
      .eq('user_id', user.id)
      .single();
    if (completedError || !completedSession) {
      return NextResponse.json(
        { error: `Gagal memuat hasil kuis: ${completedError?.message ?? 'sesi tidak ditemukan'}` },
        { status: 500 }
      );
    }
    const result = await getSessionPayload(
      supabase,
      user.id,
      completedSession as QuizSessionRow
    );
    if (result.response) return result.response;
    return NextResponse.json(result.payload);
  }

  return NextResponse.json({ error: 'Aksi kuis tidak dikenal.' }, { status: 400 });
}
