import { NextResponse } from 'next/server';
import { createClient, isAllowedOwnerEmail } from '@/lib/supabase/server';
import {
  addDaysToDateString,
  getDayOfWeekFromDateString,
  getJakartaDateString,
} from '@/lib/timezone';
import {
  evaluateDailyStreak,
  getMondayDateString,
  type DailyStreakResult,
  type StreakBlock,
} from '@/lib/streak';
import { ALL_SUBTESTS } from '@/lib/seed-data';

type CompetitionStatus = 'rencana' | 'dikerjakan' | 'dikirim' | 'selesai';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isDateString(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function errorResponse(message: string, status = 500) {
  return NextResponse.json({ error: message }, { status });
}

async function getOwner() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isAllowedOwnerEmail(user.email)) return null;
  return { supabase, user };
}

export async function GET() {
  const context = await getOwner();
  if (!context) return errorResponse('Tidak terautentikasi.', 401);

  const { supabase, user } = context;
  const today = getJakartaDateString();
  const currentWeek = getMondayDateString(today);
  const settingsResult = await supabase
    .from('user_settings')
    .select(
      'program_start_date, utbk_reg_start, utbk_reg_end, utbk_exam_start, utbk_exam_end, weekly_lives_left, last_life_reset_week'
    )
    .eq('user_id', user.id)
    .single();
  if (settingsResult.error || !settingsResult.data) {
    return errorResponse(
      `Gagal memuat pengaturan: ${settingsResult.error?.message ?? 'tidak ditemukan'}`
    );
  }
  const settings = settingsResult.data;
  const historyStart = addDaysToDateString(today, -119);
  const streakStart =
    settings.program_start_date > today
      ? today
      : settings.program_start_date > historyStart
        ? settings.program_start_date
        : historyStart;

  const blocksResult = await supabase
    .from('schedule_blocks')
    .select('date, category, duration_min, status')
    .eq('user_id', user.id)
    .gte('date', streakStart)
    .lte('date', today);
  if (blocksResult.error) {
    return errorResponse(`Gagal memuat jadwal untuk streak: ${blocksResult.error.message}`);
  }

  const blocksByDate = new Map<string, StreakBlock[]>();
  for (const block of blocksResult.data ?? []) {
    const blocks = blocksByDate.get(block.date) ?? [];
    blocks.push({
      category: block.category,
      duration_min: Number(block.duration_min),
      status: block.status,
    });
    blocksByDate.set(block.date, blocks);
  }

  const todayRows: DailyStreakResult[] = [];
  let evaluatedWeek = '';
  let livesRemaining = 1;
  let currentWeekLives = 1;
  for (let cursor = streakStart; cursor <= today; cursor = addDaysToDateString(cursor, 1)) {
    const week = getMondayDateString(cursor);
    if (week !== evaluatedWeek) {
      evaluatedWeek = week;
      livesRemaining = 1;
    }
    const day = evaluateDailyStreak(
      cursor,
      blocksByDate.get(cursor) ?? [],
      new Date(),
      livesRemaining,
      true
    );
    livesRemaining = day.lives_remaining;
    if (week === currentWeek) currentWeekLives = livesRemaining;
    todayRows.push(day);
  }

  const dailyRows = todayRows.map((day) => ({
    user_id: user.id,
    date: day.date,
    utbk_minutes: day.utbk_minutes,
    sport_minutes: day.sport_minutes,
    sport_required: day.sport_required,
    status: day.status,
    evaluated_at: day.status === 'pending' ? null : new Date().toISOString(),
  }));
  const streakSave = await supabase
    .from('daily_streaks')
    .upsert(dailyRows, { onConflict: 'user_id,date' });
  if (streakSave.error) {
    return errorResponse(`Gagal menyimpan evaluasi streak: ${streakSave.error.message}`);
  }

  if (
    settings.weekly_lives_left !== currentWeekLives ||
    settings.last_life_reset_week !== currentWeek
  ) {
    const settingsSave = await supabase
      .from('user_settings')
      .update({
        weekly_lives_left: currentWeekLives,
        last_life_reset_week: currentWeek,
      })
      .eq('user_id', user.id);
    if (settingsSave.error) {
      return errorResponse(`Gagal memperbarui nyawa streak: ${settingsSave.error.message}`);
    }
  }

  const weekBlocks = (blocksResult.data ?? []).filter(
    (block) => block.date >= currentWeek && block.date <= today && block.category !== 'tidur'
  );
  const completedBlocks = weekBlocks.filter((block) => block.status === 'done').length;
  const weekPercentage = weekBlocks.length
    ? Math.round((completedBlocks / weekBlocks.length) * 100)
    : 0;

  const [scoresResult, tryoutResult, competitionsResult, mistakesResult, backlogResult] = await Promise.all([
      supabase
        .from('quiz_sessions')
        .select('id, date, score, valid_question_count')
        .eq('user_id', user.id)
        .eq('status', 'completed')
        .gte('date', currentWeek)
        .lte('date', today)
        .order('date', { ascending: true }),
      supabase
        .from('tryout_scores')
        .select('id, date, title, overall_score, subtest_scores, notes')
        .eq('user_id', user.id)
        .order('date', { ascending: false }),
      supabase
        .from('competitions')
        .select('id, title, deadline, status, certificate_url, notes')
        .eq('user_id', user.id)
        .order('deadline', { ascending: true }),
      supabase
        .from('mistake_book')
        .select('question_id, topic_id, subtest, wrong_count')
        .eq('user_id', user.id)
        .eq('mastered', false)
        .order('wrong_count', { ascending: false }),
      supabase
        .from('weekend_backlog')
        .select('id, title, category, remaining_min, original_date, reason')
        .eq('user_id', user.id)
        .eq('status', 'pending')
        .order('original_date', { ascending: true }),
    ]);

  for (const result of [scoresResult, tryoutResult, competitionsResult, mistakesResult, backlogResult]) {
    if (result.error) return errorResponse(`Gagal memuat rekap: ${result.error.message}`);
  }

  const sessionIds = (scoresResult.data ?? []).map((session) => session.id);
  let scoresBySubtest: { subtest: string; correct: number; total: number; percentage: number }[] = [];
  if (sessionIds.length) {
    const answersResult = await supabase
      .from('quiz_answers')
      .select('question_id, selected_option, is_flagged_wrong')
      .eq('user_id', user.id)
      .in('session_id', sessionIds);
    if (answersResult.error) {
      return errorResponse(`Gagal menghitung nilai kuis: ${answersResult.error.message}`);
    }
    const questionIds = Array.from(new Set((answersResult.data ?? []).map((answer) => answer.question_id)));
    if (questionIds.length) {
      const questionsResult = await supabase
        .from('question_bank')
        .select('id, subtest, correct_option')
        .eq('user_id', user.id)
        .in('id', questionIds);
      if (questionsResult.error) {
        return errorResponse(`Gagal memuat kunci nilai kuis: ${questionsResult.error.message}`);
      }
      const questionById = new Map(
        (questionsResult.data ?? []).map((question) => [question.id, question])
      );
      const scores = new Map<string, { correct: number; total: number }>();
      for (const answer of answersResult.data ?? []) {
        if (answer.is_flagged_wrong) continue;
        const question = questionById.get(answer.question_id);
        if (!question) continue;
        const current = scores.get(question.subtest) ?? { correct: 0, total: 0 };
        current.total++;
        if (answer.selected_option === question.correct_option) current.correct++;
        scores.set(question.subtest, current);
      }
      scoresBySubtest = Array.from(scores, ([subtest, score]) => ({
        subtest,
        ...score,
        percentage: score.total ? Math.round((score.correct / score.total) * 100) : 0,
      })).sort((a, b) => a.percentage - b.percentage);
    }
  }

  const mistakes = mistakesResult.data ?? [];
  const topicIds = Array.from(
    new Set(mistakes.flatMap((mistake) => (mistake.topic_id ? [mistake.topic_id] : [])))
  );
  const topicsResult = topicIds.length
    ? await supabase
        .from('study_topics')
        .select('id, title')
        .eq('user_id', user.id)
        .in('id', topicIds)
    : { data: [], error: null };
  if (topicsResult.error) {
    return errorResponse(`Gagal memuat topik lemah: ${topicsResult.error.message}`);
  }
  const topicById = new Map((topicsResult.data ?? []).map((topic) => [topic.id, topic.title]));
  const weakTopics = mistakes.slice(0, 8).map((mistake) => ({
    subtest: mistake.subtest,
    title: mistake.topic_id ? topicById.get(mistake.topic_id) ?? mistake.subtest : mistake.subtest,
    wrong_count: mistake.wrong_count,
  }));

  const weeklyHistory = todayRows.filter((day) => day.date >= currentWeek);
  const streakRows = [...todayRows].reverse();
  let currentStreak = 0;
  for (const day of streakRows) {
    if (getDayOfWeekFromDateString(day.date) === 0) continue;
    if (day.status === 'pending' && day.date === today) continue;
    if (day.status !== 'success' && day.status !== 'life_used') break;
    currentStreak++;
  }

  return NextResponse.json({
    today,
    settings,
    weekly: {
      scheduled: weekBlocks.length,
      completed: completedBlocks,
      percentage: weekPercentage,
      dailyStreaks: weeklyHistory,
    },
    currentStreak,
    quizSessions: scoresResult.data ?? [],
    scoresBySubtest,
    weakTopics,
    backlogItems: backlogResult.data ?? [],
    tryoutScores: tryoutResult.data ?? [],
    competitions: competitionsResult.data ?? [],
    weeklyLivesLeft: currentWeekLives,
  });
}

export async function POST(request: Request) {
  const context = await getOwner();
  if (!context) return errorResponse('Tidak terautentikasi.', 401);
  const { supabase, user } = context;

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!isRecord(parsed)) return errorResponse('Isi permintaan tidak valid.', 400);
    body = parsed;
  } catch {
    return errorResponse('Format JSON tidak valid.', 400);
  }

  const action = body.action;
  if (action === 'tryout') {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const date = body.date;
    const overallScore = Number(body.overall_score);
    const subtestScores = isRecord(body.subtest_scores) ? body.subtest_scores : {};
    if (!title || title.length > 120 || !isDateString(date) || !Number.isFinite(overallScore) || overallScore < 0 || overallScore > 100) {
      return errorResponse('Lengkapi nama, tanggal, dan nilai tryout (0–100).', 400);
    }
    const cleanSubtestScores: Record<string, number> = {};
    if (Object.keys(subtestScores).length > ALL_SUBTESTS.length) {
      return errorResponse('Jumlah nilai subtes melebihi daftar subtes UTBK.', 400);
    }
    for (const [subtest, value] of Object.entries(subtestScores)) {
      const score = Number(value);
      if (
        !ALL_SUBTESTS.includes(subtest as (typeof ALL_SUBTESTS)[number]) ||
        !Number.isFinite(score) ||
        score < 0 ||
        score > 100
      ) {
        return errorResponse(`Nilai subtes "${subtest}" harus antara 0 sampai 100.`, 400);
      }
      cleanSubtestScores[subtest] = score;
    }
    const { data, error } = await supabase
      .from('tryout_scores')
      .insert({
        user_id: user.id,
        date,
        title,
        overall_score: overallScore,
        subtest_scores: cleanSubtestScores,
        notes: typeof body.notes === 'string' ? body.notes.trim().slice(0, 2000) : '',
      })
      .select('id, date, title, overall_score, subtest_scores, notes')
      .single();
    if (error || !data) return errorResponse(`Gagal menyimpan nilai tryout: ${error?.message ?? 'data tidak dibuat'}`);
    return NextResponse.json({ tryout: data });
  }

  if (action === 'competition_create') {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const deadline = body.deadline;
    const status = body.status;
    const certificateUrl =
      typeof body.certificate_url === 'string' ? body.certificate_url.trim() : '';
    if (
      !title ||
      title.length > 120 ||
      !isDateString(deadline) ||
      !['rencana', 'dikerjakan', 'dikirim', 'selesai'].includes(String(status))
    ) {
      return errorResponse('Lengkapi nama, tenggat, dan status lomba.', 400);
    }
    if (certificateUrl && !/^https?:\/\/\S+$/i.test(certificateUrl)) {
      return errorResponse('Tautan sertifikat harus memakai alamat HTTP atau HTTPS.', 400);
    }
    const { data, error } = await supabase
      .from('competitions')
      .insert({
        user_id: user.id,
        title,
        deadline,
        status: status as CompetitionStatus,
        certificate_url: certificateUrl,
        notes: typeof body.notes === 'string' ? body.notes.trim().slice(0, 2000) : '',
      })
      .select('id, title, deadline, status, certificate_url, notes')
      .single();
    if (error || !data) return errorResponse(`Gagal menyimpan lomba: ${error?.message ?? 'data tidak dibuat'}`);
    return NextResponse.json({ competition: data });
  }

  if (action === 'competition_update') {
    const id = typeof body.id === 'string' ? body.id : '';
    const status = body.status;
    if (!id || !['rencana', 'dikerjakan', 'dikirim', 'selesai'].includes(String(status))) {
      return errorResponse('ID atau status lomba tidak valid.', 400);
    }
    const updates: { status: CompetitionStatus; certificate_url?: string } = {
      status: status as CompetitionStatus,
    };
    if (body.certificate_url !== undefined) {
      if (typeof body.certificate_url !== 'string') {
        return errorResponse('Tautan sertifikat tidak valid.', 400);
      }
      const certificateUrl = body.certificate_url.trim();
      if (certificateUrl && !/^https?:\/\/\S+$/i.test(certificateUrl)) {
        return errorResponse('Tautan sertifikat harus memakai alamat HTTP atau HTTPS.', 400);
      }
      updates.certificate_url = certificateUrl;
    }
    const { data, error } = await supabase
      .from('competitions')
      .update(updates)
      .eq('id', id)
      .eq('user_id', user.id)
      .select('id, title, deadline, status, certificate_url, notes')
      .single();
    if (error || !data) return errorResponse(`Gagal memperbarui lomba: ${error?.message ?? 'data tidak ditemukan'}`);
    return NextResponse.json({ competition: data });
  }

  if (action === 'competition_delete') {
    const id = typeof body.id === 'string' ? body.id : '';
    if (!id) return errorResponse('ID lomba tidak valid.', 400);
    const { error } = await supabase.from('competitions').delete().eq('id', id).eq('user_id', user.id);
    if (error) return errorResponse(`Gagal menghapus lomba: ${error.message}`);
    return NextResponse.json({ deleted: true });
  }

  return errorResponse('Aksi progres tidak dikenal.', 400);
}
