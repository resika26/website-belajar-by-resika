import { NextResponse } from 'next/server';
import { createClient, isAllowedOwnerEmail } from '@/lib/supabase/server';
import { ensureBlocksForDate } from '@/lib/schedule';
import { getJakartaDateString } from '@/lib/timezone';
import type { StudyMode, UserSettings } from '@/types/database';

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAllowedOwnerEmail(user.email)) {
    return NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 });
  }

  const body = await request.json();
  const mode = body?.mode as StudyMode;
  const dateStr = String(body?.date || getJakartaDateString());

  if (!['libur', 'sekolah', 'ujian_sekolah'].includes(mode)) {
    return NextResponse.json({ error: 'Mode tidak valid' }, { status: 400 });
  }

  const { data: updatedSettings, error: updErr } = await supabase
    .from('user_settings')
    .update({ active_mode: mode })
    .eq('user_id', user.id)
    .select('*')
    .single();

  if (updErr || !updatedSettings) {
    return NextResponse.json(
      { error: updErr?.message ?? 'Gagal memperbarui mode' },
      { status: 500 }
    );
  }

  const blocks = await ensureBlocksForDate(
    supabase,
    user.id,
    dateStr,
    updatedSettings as UserSettings,
    { forceRegeneratePending: true }
  );

  return NextResponse.json({ settings: updatedSettings, blocks });
}
