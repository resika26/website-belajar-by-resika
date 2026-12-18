import { redirect } from 'next/navigation';
import { createClient, isAllowedOwnerEmail } from '@/lib/supabase/server';
import { ensureUserSeeded } from '@/lib/seed-runner';
import { ensureBlocksForDate } from '@/lib/schedule';
import { addDaysToDateString, getJakartaDateString } from '@/lib/timezone';
import { ScheduleManager } from '@/components/schedule/ScheduleManager';
import { BottomNav } from '@/components/nav/BottomNav';
import type { ScheduleTemplate, UserSettings } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function JadwalPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAllowedOwnerEmail(user.email)) {
    redirect('/login');
  }

  await ensureUserSeeded(supabase, user.id);

  const [{ data: settings }, { data: templates }] = await Promise.all([
    supabase.from('user_settings').select('*').eq('user_id', user.id).single(),
    supabase
      .from('schedule_templates')
      .select('*')
      .eq('user_id', user.id)
      .order('start_time', { ascending: true }),
  ]);

  if (!settings) {
    redirect('/');
  }

  const todayWib = getJakartaDateString();
  const dates = Array.from({ length: 7 }, (_, i) => addDaysToDateString(todayWib, i));
  const weekBlocks = await Promise.all(
    dates.map((d) =>
      ensureBlocksForDate(supabase, user.id, d, settings as UserSettings)
    )
  );

  const weekDays = dates.map((date, idx) => ({
    date,
    blocks: weekBlocks[idx] ?? [],
  }));

  return (
    <>
      <ScheduleManager
        todayWib={todayWib}
        settings={settings as UserSettings}
        weekDays={weekDays}
        initialTemplates={(templates ?? []) as ScheduleTemplate[]}
      />
      <BottomNav />
    </>
  );
}
