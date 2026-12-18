import { NextResponse } from 'next/server';
import { createClient, isAllowedOwnerEmail } from '@/lib/supabase/server';
import { ensureBlocksForDate, timeToMinutes } from '@/lib/schedule';
import { getJakartaDateString } from '@/lib/timezone';
import type { BlockCategory, StudyMode, UserSettings } from '@/types/database';

const PRIORITY_BY_CATEGORY: Record<BlockCategory, number> = {
  utbk: 1,
  tryout: 1,
  kuis: 2,
  olahraga: 3,
  koding: 4,
  evaluasi: 5,
  tidur: 5,
};

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAllowedOwnerEmail(user.email)) {
    return NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 });
  }

  const body = await request.json();
  const action = String(body?.action ?? '');

  if (action === 'create' || action === 'update') {
    const mode = body.mode as StudyMode;
    const dayOfWeek = Number(body.day_of_week);
    const title = String(body.title ?? '').trim();
    const category = body.category as BlockCategory;
    const startTime = String(body.start_time ?? '').slice(0, 5);
    const endTime = String(body.end_time ?? '').slice(0, 5);
    const isActive = body.is_active !== false;

    if (
      !['libur', 'sekolah', 'ujian_sekolah'].includes(mode) ||
      !(dayOfWeek >= 0 && dayOfWeek <= 6) ||
      !title ||
      !PRIORITY_BY_CATEGORY[category]
    ) {
      return NextResponse.json({ error: 'Data template tidak lengkap atau tidak valid' }, { status: 400 });
    }

    const startMin = timeToMinutes(startTime);
    const endMin = timeToMinutes(endTime);
    const durationMin = endMin - startMin;

    if (durationMin <= 0) {
      return NextResponse.json(
        { error: 'Jam selesai harus lebih besar dari jam mulai.' },
        { status: 400 }
      );
    }

    const payload = {
      mode,
      day_of_week: dayOfWeek,
      title,
      category,
      start_time: `${startTime}:00`,
      end_time: `${endTime}:00`,
      duration_min: durationMin,
      priority: PRIORITY_BY_CATEGORY[category],
      is_active: isActive,
    };

    if (action === 'create') {
      const { data, error } = await supabase
        .from('schedule_templates')
        .insert({ ...payload, user_id: user.id })
        .select('*')
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ template: data });
    } else {
      const id = String(body.id ?? '');
      const { data, error } = await supabase
        .from('schedule_templates')
        .update(payload)
        .eq('id', id)
        .eq('user_id', user.id)
        .select('*')
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ template: data });
    }
  }

  if (action === 'delete') {
    const id = String(body.id ?? '');
    const { error } = await supabase
      .from('schedule_templates')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ deleted: true });
  }

  if (action === 'apply_today') {
    const dateStr = String(body.date || getJakartaDateString());
    const { data: settings } = await supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', user.id)
      .single();

    if (!settings) {
      return NextResponse.json({ error: 'Pengaturan tidak ditemukan' }, { status: 404 });
    }

    const blocks = await ensureBlocksForDate(
      supabase,
      user.id,
      dateStr,
      settings as UserSettings,
      { forceRegeneratePending: true }
    );
    return NextResponse.json({ blocks });
  }

  return NextResponse.json({ error: 'Aksi tidak dikenal' }, { status: 400 });
}
