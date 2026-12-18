import { NextResponse } from 'next/server';
import { createClient, isAllowedOwnerEmail } from '@/lib/supabase/server';

interface PageResult<T> {
  data: T[] | null;
  error: { message: string } | null;
}

async function fetchAllPages<T>(
  loadPage: (from: number, to: number) => PromiseLike<PageResult<T>>
): Promise<PageResult<T>> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const result = await loadPage(from, from + 999);
    if (result.error) return { data: null, error: result.error };
    const page = result.data ?? [];
    rows.push(...page);
    if (page.length < 1000) return { data: rows, error: null };
  }
}

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isAllowedOwnerEmail(user.email)) {
    return NextResponse.json({ error: 'Tidak terautentikasi.' }, { status: 401 });
  }

  const [
    settings,
    scheduleTemplates,
    studyTopics,
    scheduleBlocks,
    weekendBacklog,
    questionBank,
    quizSessions,
    quizAnswers,
    mistakeBook,
    dailyStreaks,
    tryoutScores,
    competitions,
    focusTimers,
  ] = await Promise.all([
    supabase.from('user_settings').select('*').eq('user_id', user.id).maybeSingle(),
    fetchAllPages((from, to) =>
      supabase.from('schedule_templates').select('*').eq('user_id', user.id).range(from, to)
    ),
    fetchAllPages((from, to) =>
      supabase.from('study_topics').select('*').eq('user_id', user.id).range(from, to)
    ),
    fetchAllPages((from, to) =>
      supabase.from('schedule_blocks').select('*').eq('user_id', user.id).range(from, to)
    ),
    fetchAllPages((from, to) =>
      supabase.from('weekend_backlog').select('*').eq('user_id', user.id).range(from, to)
    ),
    fetchAllPages((from, to) =>
      supabase.from('question_bank').select('*').eq('user_id', user.id).range(from, to)
    ),
    fetchAllPages((from, to) =>
      supabase.from('quiz_sessions').select('*').eq('user_id', user.id).range(from, to)
    ),
    fetchAllPages((from, to) =>
      supabase.from('quiz_answers').select('*').eq('user_id', user.id).range(from, to)
    ),
    fetchAllPages((from, to) =>
      supabase.from('mistake_book').select('*').eq('user_id', user.id).range(from, to)
    ),
    fetchAllPages((from, to) =>
      supabase.from('daily_streaks').select('*').eq('user_id', user.id).range(from, to)
    ),
    fetchAllPages((from, to) =>
      supabase.from('tryout_scores').select('*').eq('user_id', user.id).range(from, to)
    ),
    fetchAllPages((from, to) =>
      supabase.from('competitions').select('*').eq('user_id', user.id).range(from, to)
    ),
    fetchAllPages((from, to) =>
      supabase.from('focus_timers').select('*').eq('user_id', user.id).range(from, to)
    ),
  ]);
  const failed = [
    scheduleTemplates,
    studyTopics,
    scheduleBlocks,
    weekendBacklog,
    questionBank,
    quizSessions,
    quizAnswers,
    mistakeBook,
    dailyStreaks,
    tryoutScores,
    competitions,
    focusTimers,
  ].find((table) => table.error);
  if (settings.error) {
    return NextResponse.json(
      { error: `Gagal mengekspor pengaturan: ${settings.error.message}` },
      { status: 500 }
    );
  }
  if (failed?.error) {
    return NextResponse.json(
      { error: `Gagal mengekspor data: ${failed.error.message}` },
      { status: 500 }
    );
  }

  const exportData = {
    exported_at: new Date().toISOString(),
    owner_email: user.email,
    settings: settings.data,
    schedule_templates: scheduleTemplates.data,
    study_topics: studyTopics.data,
    schedule_blocks: scheduleBlocks.data,
    weekend_backlog: weekendBacklog.data,
    question_bank: questionBank.data,
    quiz_sessions: quizSessions.data,
    quiz_answers: quizAnswers.data,
    mistake_book: mistakeBook.data,
    daily_streaks: dailyStreaks.data,
    tryout_scores: tryoutScores.data,
    competitions: competitions.data,
    focus_timers: focusTimers.data,
  };
  return new NextResponse(JSON.stringify(exportData, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="jadwal-belajar-export-${new Date().toISOString().slice(0, 10)}.json"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
