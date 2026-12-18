import { NextResponse } from 'next/server';
import { createClient, isAllowedOwnerEmail } from '@/lib/supabase/server';
import { ensureBlocksForDate, minutesToTimeStr, timeToMinutes } from '@/lib/schedule';
import {
  buildTiredDayBlocks,
  proposePlayReschedule,
  scheduleDisplacedBlocks,
  toSimpleSlotBlocks,
  MAX_END_MINUTES,
  type SimpleSlotBlock,
} from '@/lib/rescheduler';
import {
  addDaysToDateString,
  getDayOfWeekFromDateString,
  getJakartaDateString,
  getJakartaTimeString,
} from '@/lib/timezone';
import type { ScheduleBlock, UserSettings } from '@/types/database';

function dbFailure(
  operation: string,
  error: { message: string } | null
): NextResponse | null {
  if (!error) return null;
  return NextResponse.json(
    { error: `${operation}: ${error.message}` },
    { status: 500 }
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function overlapsActiveBlock(
  startMin: number,
  endMin: number,
  blocks: ScheduleBlock[],
  ignoredIds: string[] = []
): boolean {
  return blocks.some((block) => {
    if (
      block.category === 'tidur' ||
      block.status === 'rescheduled' ||
      block.status === 'skipped' ||
      ignoredIds.includes(block.id)
    ) {
      return false;
    }
    const blockStart = timeToMinutes(block.start_time);
    const blockEnd = timeToMinutes(block.end_time);
    return startMin < blockEnd && endMin > blockStart;
  });
}

function isPlayDuration(
  value: unknown
): value is 30 | 60 | 120 | 'sisa_hari' {
  return value === 30 || value === 60 || value === 120 || value === 'sisa_hari';
}

async function load8DaysMap(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  todayDate: string,
  settings: UserSettings
) {
  const map: Record<string, SimpleSlotBlock[]> = {};
  for (let i = 0; i <= 7; i++) {
    const d = addDaysToDateString(todayDate, i);
    const blocks = await ensureBlocksForDate(supabase, userId, d, settings);
    map[d] = toSimpleSlotBlocks(blocks);
  }
  return map;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAllowedOwnerEmail(user.email)) {
    return NextResponse.json({ error: 'Tidak terautentikasi' }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!isRecord(parsed)) {
      return NextResponse.json({ error: 'Isi permintaan tidak valid' }, { status: 400 });
    }
    body = parsed;
  } catch {
    return NextResponse.json({ error: 'Format JSON tidak valid' }, { status: 400 });
  }

  const action = String(body?.action ?? '');
  const todayDate = String(body?.date || getJakartaDateString());
  if (todayDate !== getJakartaDateString()) {
    return NextResponse.json(
      { error: 'Aksi ini hanya dapat diterapkan untuk tanggal hari ini.' },
      { status: 400 }
    );
  }
  const nowMin = timeToMinutes(getJakartaTimeString());

  const { data: settings, error: settingsError } = await supabase
    .from('user_settings')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  const settingsFailure = dbFailure('Gagal memuat pengaturan pengguna', settingsError);
  if (settingsFailure) return settingsFailure;
  if (!settings) {
    return NextResponse.json({ error: 'Pengaturan tidak ditemukan' }, { status: 404 });
  }

  const typedSettings = settings as UserSettings;

  // 1. Pratinjau usulan "Mau main sekarang"
  if (action === 'preview_play') {
    if (!isPlayDuration(body.duration)) {
      return NextResponse.json({ error: 'Durasi waktu main tidak valid.' }, { status: 400 });
    }

    const map = await load8DaysMap(supabase, user.id, todayDate, typedSettings);
    const proposal = proposePlayReschedule(todayDate, nowMin, body.duration, map);
    return NextResponse.json({ proposal });
  }

  // 2. Terapkan usulan "Mau main sekarang" setelah disetujui pengguna
  if (action === 'apply_play') {
    if (!isPlayDuration(body.duration) || !body.proposal || typeof body.proposal !== 'object') {
      return NextResponse.json({ error: 'Usulan penjadwalan ulang tidak valid.' }, { status: 400 });
    }

    const map = await load8DaysMap(supabase, user.id, todayDate, typedSettings);
    const proposal = proposePlayReschedule(todayDate, nowMin, body.duration, map);
    if (JSON.stringify(body.proposal) !== JSON.stringify(proposal)) {
      return NextResponse.json(
        { error: 'Jadwal berubah atau usulan sudah kedaluwarsa. Buat pratinjau baru sebelum menerapkan.' },
        { status: 409 }
      );
    }

    const { moves, trimmedCoding: trimmed, backlogItems } = proposal;

    for (const m of moves) {
      const { data: sourceBlock, error: sourceError } = await supabase
        .from('schedule_blocks')
        .select('template_id')
        .eq('id', m.blockId)
        .eq('user_id', user.id)
        .eq('status', 'pending')
        .maybeSingle();
      if (sourceError?.code === 'PGRST116' || !sourceBlock) {
        return NextResponse.json(
          { error: 'Kegiatan sudah berubah. Buat pratinjau baru.' },
          { status: 409 }
        );
      }
      const sourceFailure = dbFailure('Gagal memeriksa kegiatan asal', sourceError);
      if (sourceFailure) return sourceFailure;

      if (m.toDate === m.fromDate) {
        const { error } = await supabase
          .from('schedule_blocks')
          .update({
            start_time: minutesToTimeStr(m.toStartMin),
            end_time: minutesToTimeStr(m.toEndMin),
          })
          .eq('id', m.blockId)
          .eq('user_id', user.id);
        const failure = dbFailure('Gagal mengubah jam kegiatan', error);
        if (failure) return failure;
      } else {
        const { error: updateError } = await supabase
          .from('schedule_blocks')
          .update({ status: 'rescheduled' })
          .eq('id', m.blockId)
          .eq('user_id', user.id);
        const updateFailure = dbFailure('Gagal memindahkan kegiatan asal', updateError);
        if (updateFailure) return updateFailure;

        const { error: insertError } = await supabase.from('schedule_blocks').insert({
          user_id: user.id,
          date: m.toDate,
          topic_id: m.topicId ?? null,
          title: m.title,
          category: m.category,
          start_time: minutesToTimeStr(m.toStartMin),
          end_time: minutesToTimeStr(m.toEndMin),
          duration_min: m.durationMin,
          priority: m.category === 'utbk' ? 1 : m.category === 'kuis' ? 2 : m.category === 'olahraga' ? 3 : 4,
          status: 'pending',
          is_makeup: true,
          source_date: m.fromDate,
        });
        const insertFailure = dbFailure('Gagal membuat kegiatan pengganti', insertError);
        if (insertFailure) return insertFailure;
      }

      if (body.scope === 'weekly' && sourceBlock.template_id) {
        const { error: templateError } = await supabase
          .from('schedule_templates')
          .update({
            day_of_week: getDayOfWeekFromDateString(m.toDate),
            start_time: minutesToTimeStr(m.toStartMin),
            end_time: minutesToTimeStr(m.toEndMin),
          })
          .eq('id', sourceBlock.template_id)
          .eq('user_id', user.id);
        const templateFailure = dbFailure('Gagal memperbarui template mingguan', templateError);
        if (templateFailure) return templateFailure;
      }
    }

    for (const t of trimmed) {
      const { error } = await supabase
        .from('schedule_blocks')
        .update({ status: 'skipped', notes: t.reason })
        .eq('id', t.blockId)
        .eq('user_id', user.id);
      const failure = dbFailure('Gagal memperbarui kegiatan yang dipangkas', error);
      if (failure) return failure;
    }

    for (const bl of backlogItems) {
      const { error: updateError } = await supabase
        .from('schedule_blocks')
        .update({ status: 'rescheduled' })
        .eq('id', bl.blockId)
        .eq('user_id', user.id);
      const updateFailure = dbFailure('Gagal memperbarui kegiatan daftar ulang', updateError);
      if (updateFailure) return updateFailure;

      const { error: insertError } = await supabase.from('weekend_backlog').insert({
        user_id: user.id,
        topic_id: bl.topicId ?? null,
        title: bl.title,
        category: bl.category,
        remaining_min: bl.remainingMin,
        original_date: bl.originalDate,
        reason: bl.reason,
        status: 'pending',
      });
      const insertFailure = dbFailure('Gagal menyimpan daftar ulang akhir pekan', insertError);
      if (insertFailure) return insertFailure;
    }

    const { data: refreshed, error: refreshError } = await supabase
      .from('schedule_blocks')
      .select('*')
      .eq('user_id', user.id)
      .eq('date', todayDate)
      .order('start_time', { ascending: true });

    const refreshFailure = dbFailure('Gagal memuat ulang jadwal', refreshError);
    if (refreshFailure) return refreshFailure;
    return NextResponse.json({ blocks: refreshed });
  }

  // 3. Tombol "Hari capek" (20 menit UTBK + 10 menit gerak)
  if (action === 'tired_day') {
    if (nowMin + 35 > 21 * 60 + 30) {
      return NextResponse.json(
        { error: 'Hari Capek perlu dimulai sebelum pukul 20.55 WIB agar selesai sebelum 21.30.' },
        { status: 400 }
      );
    }

    const tiredDates = Array.isArray(typedSettings.tired_day_dates)
      ? typedSettings.tired_day_dates
      : [];
    if (tiredDates.includes(todayDate)) {
      const { data: existing, error } = await supabase
        .from('schedule_blocks')
        .select('*')
        .eq('user_id', user.id)
        .eq('date', todayDate)
        .order('start_time', { ascending: true });
      const failure = dbFailure('Gagal memuat jadwal Hari Capek', error);
      if (failure) return failure;
      if (!tiredDates.includes(todayDate)) {
        const { error: settingsError } = await supabase
          .from('user_settings')
          .update({ tired_day_dates: [...tiredDates, todayDate] })
          .eq('user_id', user.id);
        const settingsFailure = dbFailure('Gagal menyimpan status Hari Capek', settingsError);
        if (settingsFailure) return settingsFailure;
      }
      return NextResponse.json({ blocks: existing ?? [] });
    }

    const { error: skipError } = await supabase
      .from('schedule_blocks')
      .update({ status: 'skipped', notes: 'Diganti mode Hari Capek' })
      .eq('user_id', user.id)
      .eq('date', todayDate)
      .eq('status', 'pending')
      .neq('category', 'tidur');
    const skipFailure = dbFailure('Gagal mengganti kegiatan hari ini', skipError);
    if (skipFailure) return skipFailure;

    const tiredRows = buildTiredDayBlocks(
      todayDate,
      nowMin,
      typedSettings.sport_branch
    ).map((r) => ({
      ...r,
      user_id: user.id,
      date: todayDate,
      status: 'pending' as const,
      is_tired_mode: true,
    }));

    const { error: insertError } = await supabase
      .from('schedule_blocks')
      .insert(tiredRows);
    const insertFailure = dbFailure('Gagal membuat jadwal Hari Capek', insertError);
    if (insertFailure) return insertFailure;

    const { error: settingsUpdateError } = await supabase
      .from('user_settings')
      .update({ tired_day_dates: [...tiredDates, todayDate] })
      .eq('user_id', user.id);
    const settingsFailure = dbFailure('Gagal menyimpan status Hari Capek', settingsUpdateError);
    if (settingsFailure) return settingsFailure;

    const { data: refreshed, error: refreshError } = await supabase
      .from('schedule_blocks')
      .select('*')
      .eq('user_id', user.id)
      .eq('date', todayDate)
      .order('start_time', { ascending: true });

    const refreshFailure = dbFailure('Gagal memuat ulang jadwal', refreshError);
    if (refreshFailure) return refreshFailure;
    return NextResponse.json({ blocks: refreshed });
  }

  // 4. Aksi per blok: tunda, tukar, pindah_hari
  if (action === 'block_action') {
    const subAction = String(body?.subAction ?? '');
    const blockId = String(body?.blockId ?? '');
    const applyScope = body?.scope === 'weekly' ? 'weekly' : 'once';

    if (!blockId || !['tunda', 'tukar', 'pindah_hari'].includes(subAction)) {
      return NextResponse.json({ error: 'Aksi kegiatan tidak valid.' }, { status: 400 });
    }

    const { data: block, error: blockError } = await supabase
      .from('schedule_blocks')
      .select('*')
      .eq('id', blockId)
      .eq('user_id', user.id)
      .single();

    if (blockError && blockError.code !== 'PGRST116') {
      const failure = dbFailure('Gagal memuat kegiatan', blockError);
      if (failure) return failure;
    }
    if (!block) {
      return NextResponse.json({ error: 'Blok tidak ditemukan' }, { status: 404 });
    }

    const typedBlock = block as ScheduleBlock;
    if (typedBlock.date !== todayDate || typedBlock.status !== 'pending') {
      return NextResponse.json(
        { error: 'Hanya kegiatan yang masih terjadwal hari ini yang dapat diubah.' },
        { status: 409 }
      );
    }

    if (subAction === 'tunda') {
      const delayMin = Number(body?.delayMin ?? 30);
      if (!Number.isInteger(delayMin) || delayMin < 1 || delayMin > 180) {
        return NextResponse.json({ error: 'Durasi tunda tidak valid.' }, { status: 400 });
      }
      const newStart = Math.max(nowMin, timeToMinutes(typedBlock.start_time)) + delayMin;
      const newEnd = newStart + typedBlock.duration_min;

      if (newEnd > 21 * 60 + 30) {
        return NextResponse.json(
          { error: 'Ditunda ke jam tersebut melewati batas 21.30 WIB. Gunakan "Pindah ke hari lain".' },
          { status: 400 }
        );
      }

      const { data: dayBlocks, error: dayBlocksError } = await supabase
        .from('schedule_blocks')
        .select('*')
        .eq('user_id', user.id)
        .eq('date', todayDate);
      const dayBlocksFailure = dbFailure('Gagal memeriksa benturan jadwal', dayBlocksError);
      if (dayBlocksFailure) return dayBlocksFailure;
      if (overlapsActiveBlock(newStart, newEnd, dayBlocks ?? [], [blockId])) {
        return NextResponse.json(
          { error: 'Jam tunda bertabrakan dengan kegiatan lain. Pilih jam lain atau pindahkan harinya.' },
          { status: 409 }
        );
      }

      const startStr = minutesToTimeStr(newStart);
      const endStr = minutesToTimeStr(newEnd);

      const { error: updateError } = await supabase
        .from('schedule_blocks')
        .update({ start_time: startStr, end_time: endStr })
        .eq('id', blockId)
        .eq('user_id', user.id);
      const updateFailure = dbFailure('Gagal menunda kegiatan', updateError);
      if (updateFailure) return updateFailure;

      if (applyScope === 'weekly' && typedBlock.template_id) {
        const { error: templateError } = await supabase
          .from('schedule_templates')
          .update({ start_time: startStr, end_time: endStr })
          .eq('id', typedBlock.template_id)
          .eq('user_id', user.id);
        const templateFailure = dbFailure('Gagal memperbarui template mingguan', templateError);
        if (templateFailure) return templateFailure;
      }
    } else if (subAction === 'tukar') {
      const targetBlockId = String(body?.targetBlockId ?? '');
      if (!targetBlockId || targetBlockId === blockId) {
        return NextResponse.json({ error: 'Pilih kegiatan lain untuk ditukar.' }, { status: 400 });
      }
      const { data: target, error: targetError } = await supabase
        .from('schedule_blocks')
        .select('*')
        .eq('id', targetBlockId)
        .eq('user_id', user.id)
        .single();

      if (targetError && targetError.code !== 'PGRST116') {
        const failure = dbFailure('Gagal memuat kegiatan pasangan', targetError);
        if (failure) return failure;
      }
      if (!target) {
        return NextResponse.json({ error: 'Blok pasangan tukar tidak ditemukan' }, { status: 404 });
      }
      if (target.date !== todayDate || target.status !== 'pending') {
        return NextResponse.json(
          { error: 'Kegiatan pasangan harus masih terjadwal pada hari ini.' },
          { status: 409 }
        );
      }

      const aStart = timeToMinutes(typedBlock.start_time);
      const bStart = timeToMinutes(target.start_time);
      const aEnd = bStart + typedBlock.duration_min;
      const bEnd = aStart + target.duration_min;
      const { data: dayBlocks, error: dayBlocksError } = await supabase
        .from('schedule_blocks')
        .select('*')
        .eq('user_id', user.id)
        .eq('date', todayDate);
      const dayBlocksFailure = dbFailure('Gagal memeriksa benturan jadwal', dayBlocksError);
      if (dayBlocksFailure) return dayBlocksFailure;
      const ignoredIds = [blockId, targetBlockId];
      if (
        overlapsActiveBlock(bStart, aEnd, dayBlocks ?? [], ignoredIds) ||
        overlapsActiveBlock(aStart, bEnd, dayBlocks ?? [], ignoredIds) ||
        (bStart < bEnd && aStart < aEnd && bStart < aEnd && aStart < bEnd)
      ) {
        return NextResponse.json(
          { error: 'Pertukaran membuat jadwal bertabrakan. Pilih kegiatan lain.' },
          { status: 409 }
        );
      }

      const { error: firstUpdateError } = await supabase
        .from('schedule_blocks')
        .update({
          start_time: minutesToTimeStr(bStart),
          end_time: minutesToTimeStr(aEnd),
        })
        .eq('id', typedBlock.id)
        .eq('user_id', user.id);
      const firstUpdateFailure = dbFailure('Gagal menukar kegiatan pertama', firstUpdateError);
      if (firstUpdateFailure) return firstUpdateFailure;

      const { error: secondUpdateError } = await supabase
        .from('schedule_blocks')
        .update({
          start_time: minutesToTimeStr(aStart),
          end_time: minutesToTimeStr(bEnd),
        })
        .eq('id', target.id)
        .eq('user_id', user.id);
      const secondUpdateFailure = dbFailure('Gagal menukar kegiatan kedua', secondUpdateError);
      if (secondUpdateFailure) return secondUpdateFailure;
    } else if (subAction === 'pindah_hari') {
      const map = await load8DaysMap(supabase, user.id, todayDate, typedSettings);
      const simple = toSimpleSlotBlocks([typedBlock])[0];
      const { moves, trimmedCoding, backlogItems } = scheduleDisplacedBlocks(
        [simple],
        todayDate,
        22 * 60, // paksa cari di hari berikutnya (+1..+7)
        map
      );

      if (moves.length > 0) {
        const m = moves[0];
        const { error: updateError } = await supabase
          .from('schedule_blocks')
          .update({ status: 'rescheduled' })
          .eq('id', typedBlock.id)
          .eq('user_id', user.id);
        const updateFailure = dbFailure('Gagal memindahkan kegiatan asal', updateError);
        if (updateFailure) return updateFailure;

        const { error: insertError } = await supabase.from('schedule_blocks').insert({
          user_id: user.id,
          date: m.toDate,
          topic_id: typedBlock.topic_id,
          title: typedBlock.title,
          category: typedBlock.category,
          start_time: minutesToTimeStr(m.toStartMin),
          end_time: minutesToTimeStr(m.toEndMin),
          duration_min: typedBlock.duration_min,
          priority: typedBlock.priority,
          status: 'pending',
          is_makeup: true,
          source_date: typedBlock.date,
        });
        const insertFailure = dbFailure('Gagal membuat kegiatan pengganti', insertError);
        if (insertFailure) return insertFailure;

        if (applyScope === 'weekly' && typedBlock.template_id) {
          const newDow = getDayOfWeekFromDateString(m.toDate);
          const { error: templateError } = await supabase
            .from('schedule_templates')
            .update({
              day_of_week: newDow,
              start_time: minutesToTimeStr(m.toStartMin),
              end_time: minutesToTimeStr(m.toEndMin),
            })
            .eq('id', typedBlock.template_id)
            .eq('user_id', user.id);
          const templateFailure = dbFailure('Gagal memperbarui template mingguan', templateError);
          if (templateFailure) return templateFailure;
        }
      } else if (trimmedCoding.length > 0) {
        const { error } = await supabase
          .from('schedule_blocks')
          .update({ status: 'skipped', notes: trimmedCoding[0].reason })
          .eq('id', typedBlock.id)
          .eq('user_id', user.id);
        const failure = dbFailure('Gagal memangkas sesi koding', error);
        if (failure) return failure;
      } else if (backlogItems.length > 0) {
        const { error: updateError } = await supabase
          .from('schedule_blocks')
          .update({ status: 'rescheduled' })
          .eq('id', typedBlock.id)
          .eq('user_id', user.id);
        const updateFailure = dbFailure('Gagal memperbarui kegiatan daftar ulang', updateError);
        if (updateFailure) return updateFailure;

        const { error: insertError } = await supabase.from('weekend_backlog').insert({
          user_id: user.id,
          topic_id: backlogItems[0].topicId ?? null,
          title: backlogItems[0].title,
          category: backlogItems[0].category,
          remaining_min: backlogItems[0].remainingMin,
          original_date: backlogItems[0].originalDate,
          reason: backlogItems[0].reason,
          status: 'pending',
        });
        const insertFailure = dbFailure('Gagal menyimpan daftar ulang akhir pekan', insertError);
        if (insertFailure) return insertFailure;
      }
    }

    const { data: refreshed, error: refreshError } = await supabase
      .from('schedule_blocks')
      .select('*')
      .eq('user_id', user.id)
      .eq('date', todayDate)
      .order('start_time', { ascending: true });

    const refreshFailure = dbFailure('Gagal memuat ulang jadwal', refreshError);
    if (refreshFailure) return refreshFailure;
    return NextResponse.json({ blocks: refreshed });
  }

  // 5. Tandai selesai item di daftar ulang akhir pekan (weekend_backlog)
  if (action === 'schedule_backlog') {
    const id = typeof body.id === 'string' ? body.id : '';
    if (!id) {
      return NextResponse.json({ error: 'ID daftar ulang tidak valid.' }, { status: 400 });
    }
    const { data: backlog, error: backlogError } = await supabase
      .from('weekend_backlog')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();
    const backlogFailure = dbFailure('Gagal memuat daftar ulang', backlogError);
    if (backlogFailure) return backlogFailure;
    if (!backlog || backlog.status !== 'pending') {
      return NextResponse.json(
        { error: 'Daftar ulang ini tidak ditemukan atau sudah dijadwalkan.' },
        { status: 409 }
      );
    }
    if (backlog.remaining_min > 60) {
      return NextResponse.json(
        { error: 'Durasi daftar ulang lebih dari 60 menit. Pecah menjadi sesi pendek terlebih dahulu.' },
        { status: 409 }
      );
    }

    const map = await load8DaysMap(supabase, user.id, todayDate, typedSettings);
    const candidate: SimpleSlotBlock = {
      id: backlog.id,
      date: todayDate,
      title: backlog.title,
      category: backlog.category,
      topic_id: backlog.topic_id,
      startMin: nowMin,
      endMin: nowMin + backlog.remaining_min,
      durationMin: backlog.remaining_min,
      priority: 1,
      status: 'pending',
      is_makeup: true,
    };
    const proposal = scheduleDisplacedBlocks(
      [candidate],
      todayDate,
      MAX_END_MINUTES,
      map
    );
    const move = proposal.moves[0];
    if (!move) {
      return NextResponse.json(
        { error: 'Tidak ada slot kosong dalam 7 hari yang mematuhi batas waktu dan tambahan 60 menit per hari.' },
        { status: 409 }
      );
    }

    const { data: scheduledBlock, error: insertError } = await supabase
      .from('schedule_blocks')
      .insert({
        user_id: user.id,
        date: move.toDate,
        template_id: null,
        topic_id: backlog.topic_id,
        title: backlog.title,
        category: backlog.category,
        start_time: minutesToTimeStr(move.toStartMin),
        end_time: minutesToTimeStr(move.toEndMin),
        duration_min: backlog.remaining_min,
        priority: 1,
        status: 'pending',
        completed_at: null,
        is_makeup: true,
        is_tired_mode: false,
        source_date: backlog.original_date,
        timer_started_at: null,
        timer_accumulated_sec: 0,
        notes: backlog.reason,
      })
      .select('*')
      .single();
    const insertFailure = dbFailure('Gagal membuat jadwal ulang', insertError);
    if (insertFailure) return insertFailure;
    if (!scheduledBlock) {
      return NextResponse.json({ error: 'Jadwal ulang tidak berhasil dibuat.' }, { status: 500 });
    }

    const { error: updateError } = await supabase
      .from('weekend_backlog')
      .update({ status: 'scheduled' })
      .eq('id', backlog.id)
      .eq('user_id', user.id)
      .eq('status', 'pending');
    if (updateError) {
      const { error: cleanupError } = await supabase
        .from('schedule_blocks')
        .delete()
        .eq('id', scheduledBlock.id)
        .eq('user_id', user.id);
      return NextResponse.json(
        {
          error: cleanupError
            ? `Jadwal berhasil dibuat, tetapi daftar ulang gagal diperbarui (${updateError.message}) dan pembersihan jadwal gagal (${cleanupError.message}).`
            : `Gagal menandai daftar ulang terjadwal: ${updateError.message}`,
        },
        { status: 500 }
      );
    }
    return NextResponse.json({ block: scheduledBlock });
  }

  if (action === 'resolve_backlog') {
    const id = String(body?.id ?? '');
    if (!id) {
      return NextResponse.json({ error: 'ID daftar ulang tidak valid.' }, { status: 400 });
    }
    const { error } = await supabase
      .from('weekend_backlog')
      .update({ status: 'done' })
      .eq('id', id)
      .eq('user_id', user.id);
    const failure = dbFailure('Gagal menyelesaikan daftar ulang', error);
    if (failure) return failure;
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Aksi rescheduler tidak dikenal' }, { status: 400 });
}
