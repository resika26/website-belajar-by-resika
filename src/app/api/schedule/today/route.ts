import { NextResponse } from 'next/server';
import { createClient, isAllowedOwnerEmail } from '@/lib/supabase/server';
import { ensureBlocksForDate, minutesToTimeStr, timeToMinutes } from '@/lib/schedule';
import { getJakartaDateString } from '@/lib/timezone';
import type { BlockStatus, UserSettings } from '@/types/database';

async function getAuthenticatedContext() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAllowedOwnerEmail(user.email)) {
    return null;
  }
  return { supabase, user };
}

export async function GET(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const dateStr = searchParams.get('date') || getJakartaDateString();

  const { data: settings, error: settingsErr } = await ctx.supabase
    .from('user_settings')
    .select('*')
    .eq('user_id', ctx.user.id)
    .single();

  if (settingsErr || !settings) {
    return NextResponse.json({ error: 'Pengaturan pengguna tidak ditemukan' }, { status: 404 });
  }

  const blocks = await ensureBlocksForDate(
    ctx.supabase,
    ctx.user.id,
    dateStr,
    settings as UserSettings
  );

  return NextResponse.json({ date: dateStr, settings, blocks });
}

export async function POST(request: Request) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 });
  }

  const body = await request.json();
  const action = body?.action as string | undefined;

  if (action === 'set_status') {
    const blockId = String(body.blockId ?? '');
    const status = body.status as BlockStatus;
    if (!blockId || !['pending', 'done', 'skipped', 'rescheduled'].includes(status)) {
      return NextResponse.json({ error: 'Parameter status tidak valid' }, { status: 400 });
    }

    const { data: block, error: fetchErr } = await ctx.supabase
      .from('schedule_blocks')
      .select('*')
      .eq('id', blockId)
      .eq('user_id', ctx.user.id)
      .single();

    if (fetchErr || !block) {
      return NextResponse.json({ error: 'Blok jadwal tidak ditemukan' }, { status: 404 });
    }

    let accumulated = Number(block.timer_accumulated_sec ?? 0);
    if (block.timer_started_at) {
      const elapsed = Math.max(
        0,
        Math.floor((Date.now() - new Date(block.timer_started_at).getTime()) / 1000)
      );
      accumulated += elapsed;
    }

    const updates = {
      status,
      completed_at: status === 'done' ? new Date().toISOString() : null,
      timer_started_at: null,
      timer_accumulated_sec: accumulated,
    };

    const { data: updated, error: updErr } = await ctx.supabase
      .from('schedule_blocks')
      .update(updates)
      .eq('id', blockId)
      .eq('user_id', ctx.user.id)
      .select('*')
      .single();

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 500 });
    }

    if (block.topic_id) {
      await ctx.supabase
        .from('study_topics')
        .update({
          is_completed: status === 'done',
          completed_at: status === 'done' ? new Date().toISOString() : null,
        })
        .eq('id', block.topic_id)
        .eq('user_id', ctx.user.id);
    }

    return NextResponse.json({ block: updated });
  }

  if (action === 'sync_offline') {
    const items = Array.isArray(body.items) ? body.items : [];
    const processedIds: string[] = [];

    for (const item of items) {
      const blockId = String(item?.blockId ?? '');
      const status = item?.status as BlockStatus;
      if (!blockId || !['pending', 'done', 'skipped'].includes(status)) continue;

      const { error } = await ctx.supabase
        .from('schedule_blocks')
        .update({
          status,
          completed_at: status === 'done' ? new Date().toISOString() : null,
        })
        .eq('id', blockId)
        .eq('user_id', ctx.user.id);

      if (!error && item.id) {
        processedIds.push(String(item.id));
      }
    }

    return NextResponse.json({ processedIds });
  }

  if (action === 'timer_start') {
    const blockId = String(body.blockId ?? '');
    const { data: block, error } = await ctx.supabase
      .from('schedule_blocks')
      .select('*')
      .eq('id', blockId)
      .eq('user_id', ctx.user.id)
      .single();

    if (error || !block) {
      return NextResponse.json({ error: 'Blok tidak ditemukan' }, { status: 404 });
    }
    if (block.timer_started_at) {
      return NextResponse.json({ block });
    }

    const { data: updated, error: updErr } = await ctx.supabase
      .from('schedule_blocks')
      .update({ timer_started_at: new Date().toISOString() })
      .eq('id', blockId)
      .eq('user_id', ctx.user.id)
      .select('*')
      .single();

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 500 });
    }

    return NextResponse.json({ block: updated });
  }

  if (action === 'timer_pause') {
    const blockId = String(body.blockId ?? '');
    const { data: block, error } = await ctx.supabase
      .from('schedule_blocks')
      .select('*')
      .eq('id', blockId)
      .eq('user_id', ctx.user.id)
      .single();

    if (error || !block) {
      return NextResponse.json({ error: 'Blok tidak ditemukan' }, { status: 404 });
    }

    let accumulated = Number(block.timer_accumulated_sec ?? 0);
    if (block.timer_started_at) {
      accumulated += Math.max(
        0,
        Math.floor((Date.now() - new Date(block.timer_started_at).getTime()) / 1000)
      );
    }

    const { data: updated, error: updErr } = await ctx.supabase
      .from('schedule_blocks')
      .update({
        timer_started_at: null,
        timer_accumulated_sec: accumulated,
      })
      .eq('id', blockId)
      .eq('user_id', ctx.user.id)
      .select('*')
      .single();

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 500 });
    }

    return NextResponse.json({ block: updated });
  }

  if (action === 'update_time') {
    const blockId = String(body.blockId ?? '');
    const startTimeRaw = String(body.startTime ?? '');
    if (!blockId || !/^\d{2}:\d{2}(:\d{2})?$/.test(startTimeRaw)) {
      return NextResponse.json({ error: 'Format jam tidak valid (HH:MM)' }, { status: 400 });
    }

    const { data: block, error } = await ctx.supabase
      .from('schedule_blocks')
      .select('*')
      .eq('id', blockId)
      .eq('user_id', ctx.user.id)
      .single();

    if (error || !block) {
      return NextResponse.json({ error: 'Blok tidak ditemukan' }, { status: 404 });
    }
    if (block.status !== 'pending') {
      return NextResponse.json(
        { error: 'Hanya kegiatan yang masih terjadwal dapat diubah jamnya.' },
        { status: 409 }
      );
    }

    const startMin = timeToMinutes(startTimeRaw);
    const endMin = startMin + Number(block.duration_min);
    if (endMin > 21 * 60 + 30) {
      return NextResponse.json(
        { error: 'Jam selesai melewati batas jadwal (21.30 WIB).' },
        { status: 400 }
      );
    }

    const { data: dayBlocks, error: dayBlocksError } = await ctx.supabase
      .from('schedule_blocks')
      .select('id, category, status, start_time, end_time')
      .eq('user_id', ctx.user.id)
      .eq('date', block.date);
    if (dayBlocksError) {
      return NextResponse.json(
        { error: `Gagal memeriksa benturan jadwal: ${dayBlocksError.message}` },
        { status: 500 }
      );
    }
    const hasConflict = (dayBlocks ?? []).some((other) => {
      if (
        other.id === blockId ||
        other.category === 'tidur' ||
        other.status === 'rescheduled' ||
        other.status === 'skipped'
      ) {
        return false;
      }
      const otherStart = timeToMinutes(other.start_time);
      const otherEnd = timeToMinutes(other.end_time);
      return startMin < otherEnd && endMin > otherStart;
    });
    if (hasConflict) {
      return NextResponse.json(
        { error: 'Jam yang dipilih bertabrakan dengan kegiatan lain.' },
        { status: 409 }
      );
    }

    const { data: updated, error: updErr } = await ctx.supabase
      .from('schedule_blocks')
      .update({
        start_time: minutesToTimeStr(startMin),
        end_time: minutesToTimeStr(endMin),
      })
      .eq('id', blockId)
      .eq('user_id', ctx.user.id)
      .select('*')
      .single();

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 500 });
    }

    if (body.scope === 'weekly' && block.template_id) {
      const { error: templateError } = await ctx.supabase
        .from('schedule_templates')
        .update({
          start_time: minutesToTimeStr(startMin),
          end_time: minutesToTimeStr(endMin),
        })
        .eq('id', block.template_id)
        .eq('user_id', ctx.user.id);
      if (templateError) {
        return NextResponse.json(
          { error: `Jam hari ini berubah, tetapi template mingguan gagal diperbarui: ${templateError.message}` },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({ block: updated });
  }

  return NextResponse.json({ error: 'Aksi tidak dikenal' }, { status: 400 });
}
