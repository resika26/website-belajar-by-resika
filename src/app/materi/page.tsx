import { redirect } from 'next/navigation';
import { BottomNav } from '@/components/nav/BottomNav';
import { MaterialsManager } from '@/components/materials/MaterialsManager';
import { getProgramWeekNumber } from '@/lib/schedule';
import { ensureUserSeeded } from '@/lib/seed-runner';
import { createClient, isAllowedOwnerEmail } from '@/lib/supabase/server';
import { getJakartaDateString } from '@/lib/timezone';
import type { StudyTopic, UserSettings } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function MaterialsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAllowedOwnerEmail(user.email)) {
    redirect('/login');
  }

  await ensureUserSeeded(supabase, user.id);

  const [{ data: topics, error: topicsError }, { data: settings, error: settingsError }] =
    await Promise.all([
      supabase
        .from('study_topics')
        .select('*')
        .eq('user_id', user.id)
        .order('week_number', { ascending: true })
        .order('day_of_week', { ascending: true })
        .order('sort_order', { ascending: true }),
      supabase.from('user_settings').select('*').eq('user_id', user.id).single(),
    ]);

  if (topicsError) {
    throw new Error(`Gagal memuat materi belajar: ${topicsError.message}`);
  }
  if (settingsError || !settings) {
    throw new Error(`Gagal memuat pengaturan pengguna: ${settingsError?.message ?? 'data tidak ditemukan'}`);
  }

  const today = getJakartaDateString();
  const initialWeek = getProgramWeekNumber(
    today,
    (settings as UserSettings).program_start_date
  );

  return (
    <>
      <MaterialsManager
        initialTopics={(topics ?? []) as StudyTopic[]}
        initialWeek={initialWeek}
      />
      <BottomNav />
    </>
  );
}
