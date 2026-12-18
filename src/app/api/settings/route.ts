import { NextResponse } from 'next/server';
import { createClient, isAllowedOwnerEmail } from '@/lib/supabase/server';
import { ensureBlocksForDate } from '@/lib/schedule';
import { getJakartaDateString } from '@/lib/timezone';
import type { ModeRange, StudyMode, UserSettings } from '@/types/database';

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAllowedOwnerEmail(user.email)) {
    return NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 });
  }

  const body = await request.json();

  const activeMode = body.active_mode as StudyMode;
  if (!['libur', 'sekolah', 'ujian_sekolah'].includes(activeMode)) {
    return NextResponse.json({ error: 'Mode aktif tidak valid' }, { status: 400 });
  }

  const rawRanges = Array.isArray(body.mode_ranges) ? body.mode_ranges : [];
  const cleanRanges: ModeRange[] = rawRanges
    .filter(
      (r: ModeRange) =>
        r &&
        ['libur', 'sekolah', 'ujian_sekolah'].includes(r.mode) &&
        /^\d{4}-\d{2}-\d{2}$/.test(r.start_date) &&
        /^\d{4}-\d{2}-\d{2}$/.test(r.end_date) &&
        r.end_date >= r.start_date
    )
    .map((r: ModeRange) => ({
      id: String(r.id || `${r.mode}_${r.start_date}`),
      mode: r.mode,
      start_date: r.start_date,
      end_date: r.end_date,
      label: String(r.label ?? '').slice(0, 60),
    }));

  const updates = {
    active_mode: activeMode,
    auto_mode_enabled: Boolean(body.auto_mode_enabled),
    mode_ranges: cleanRanges,
    semester2_start_date: body.semester2_start_date || null,
    sport_branch: String(body.sport_branch || 'Lari & Kebugaran').trim(),
    program_start_date: body.program_start_date || '2026-12-21',
    utbk_reg_start: body.utbk_reg_start || '2027-03-29',
    utbk_reg_end: body.utbk_reg_end || '2027-04-05',
    utbk_exam_start: body.utbk_exam_start || '2027-04-20',
    utbk_exam_end: body.utbk_exam_end || '2027-04-29',
  };

  const { data: updated, error } = await supabase
    .from('user_settings')
    .update(updates)
    .eq('user_id', user.id)
    .select('*')
    .single();

  if (error || !updated) {
    return NextResponse.json(
      { error: error?.message ?? 'Gagal menyimpan pengaturan' },
      { status: 500 }
    );
  }

  // Segarkan blok pending hari ini agar perubahan mode/olahraga langsung terasa
  await ensureBlocksForDate(
    supabase,
    user.id,
    getJakartaDateString(),
    updated as UserSettings,
    { forceRegeneratePending: true }
  );

  return NextResponse.json({ settings: updated });
}
