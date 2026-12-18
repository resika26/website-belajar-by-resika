import type { SupabaseClient } from '@supabase/supabase-js';
import { buildInitialTemplates, buildInitialTopics } from './seed-data';
import { SEED_QUESTIONS } from './seed-questions';

/**
 * Mengisi data awal secara idempotent (hanya sekali) untuk pengguna tunggal:
 * - user_settings
 * - schedule_templates (Mode Libur, Sekolah, Ujian Sekolah)
 * - study_topics (17 minggu mulai 21 Desember 2026)
 * - question_bank (minimal 5 soal contoh per subtes = 35 soal)
 */
export async function ensureUserSeeded(
  supabase: SupabaseClient,
  userId: string
): Promise<{ seededNow: boolean }> {
  const { data: existingSettings, error: settingsError } = await supabase
    .from('user_settings')
    .select('user_id, seeded_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (settingsError) {
    throw new Error(`Gagal memeriksa user_settings: ${settingsError.message}`);
  }

  if (existingSettings?.seeded_at) {
    return { seededNow: false };
  }

  if (!existingSettings) {
    const { error: insertSettingsError } = await supabase
      .from('user_settings')
      .insert({
        user_id: userId,
        active_mode: 'libur',
        auto_mode_enabled: true,
        mode_ranges: [],
        sport_branch: 'Lari & Kebugaran',
        program_start_date: '2026-12-21',
        utbk_reg_start: '2027-03-29',
        utbk_reg_end: '2027-04-05',
        utbk_exam_start: '2027-04-20',
        utbk_exam_end: '2027-04-29',
        weekly_lives_left: 1,
      });

    if (insertSettingsError) {
      throw new Error(`Gagal membuat user_settings: ${insertSettingsError.message}`);
    }
  }

  // 1. Seed template jadwal jika belum ada
  const { count: tplCount } = await supabase
    .from('schedule_templates')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId);

  if (!tplCount || tplCount === 0) {
    const templates = buildInitialTemplates().map((t) => ({
      ...t,
      user_id: userId,
    }));
    const { error } = await supabase.from('schedule_templates').insert(templates);
    if (error) {
      throw new Error(`Gagal mengisi schedule_templates: ${error.message}`);
    }
  }

  // 2. Seed materi 17 minggu jika belum ada
  const { count: topicCount } = await supabase
    .from('study_topics')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId);

  if (!topicCount || topicCount === 0) {
    const topics = buildInitialTopics().map((topic) => ({
      ...topic,
      user_id: userId,
      source_links: [],
    }));
    const { error } = await supabase.from('study_topics').insert(topics);
    if (error) {
      throw new Error(`Gagal mengisi study_topics: ${error.message}`);
    }
  }

  // 3. Seed bank soal contoh jika belum ada
  const { count: questionCount } = await supabase
    .from('question_bank')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId);

  if (!questionCount || questionCount === 0) {
    const questions = SEED_QUESTIONS.map((q) => ({
      ...q,
      user_id: userId,
      source: 'seed' as const,
      is_flagged_wrong: false,
    }));
    const { error } = await supabase.from('question_bank').insert(questions);
    if (error) {
      throw new Error(`Gagal mengisi question_bank: ${error.message}`);
    }
  }

  // 4. Tandai sudah selesai di-seed
  const { error: markError } = await supabase
    .from('user_settings')
    .update({ seeded_at: new Date().toISOString() })
    .eq('user_id', userId);

  if (markError) {
    throw new Error(`Gagal menandai seeded_at: ${markError.message}`);
  }

  return { seededNow: true };
}
