import { redirect } from 'next/navigation';
import { createClient, isAllowedOwnerEmail } from '@/lib/supabase/server';
import { ensureUserSeeded } from '@/lib/seed-runner';
import { SettingsForm } from '@/components/settings/SettingsForm';
import { BottomNav } from '@/components/nav/BottomNav';
import { PwaSettings } from '@/components/pwa/PwaSettings';
import type { UserSettings } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function PengaturanPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAllowedOwnerEmail(user.email)) {
    redirect('/login');
  }

  await ensureUserSeeded(supabase, user.id);

  const { data: settings } = await supabase
    .from('user_settings')
    .select('*')
    .eq('user_id', user.id)
    .single();

  if (!settings) {
    redirect('/');
  }

  return (
    <>
      <SettingsForm
        userEmail={user.email ?? ''}
        initialSettings={settings as UserSettings}
      />
      <PwaSettings />
      <BottomNav />
    </>
  );
}
