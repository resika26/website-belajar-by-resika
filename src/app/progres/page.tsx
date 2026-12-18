import { redirect } from 'next/navigation';
import { BottomNav } from '@/components/nav/BottomNav';
import { ProgressManager } from '@/components/progress/ProgressManager';
import { ensureUserSeeded } from '@/lib/seed-runner';
import { createClient, isAllowedOwnerEmail } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function ProgressPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isAllowedOwnerEmail(user.email)) redirect('/login');

  await ensureUserSeeded(supabase, user.id);
  return (
    <>
      <ProgressManager />
      <BottomNav />
    </>
  );
}
