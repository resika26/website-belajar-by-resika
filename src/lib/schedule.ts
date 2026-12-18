import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  BlockCategory,
  ModeRange,
  ScheduleBlock,
  ScheduleTemplate,
  StudyMode,
  UserSettings,
} from '@/types/database';
import {
  diffDaysDateString,
  getDayOfWeekFromDateString,
  getJakartaTimeString,
} from './timezone';

export const MODE_LABELS: Record<StudyMode, string> = {
  libur: 'Mode Libur',
  sekolah: 'Mode Sekolah',
  ujian_sekolah: 'Mode Ujian Sekolah',
};

export const CATEGORY_LABELS: Record<BlockCategory, string> = {
  utbk: 'UTBK',
  kuis: 'Kuis',
  olahraga: 'Olahraga',
  koding: 'Koding / Lomba',
  tryout: 'Tryout',
  evaluasi: 'Rencana Mingguan',
  tidur: 'Tidur',
};

/**
 * Mengubah HH:MM atau HH:MM:SS menjadi menit sejak pukul 00:00.
 */
export function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Mengubah menit sejak pukul 00:00 menjadi HH:MM:SS.
 */
export function minutesToTimeStr(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
}

/**
 * Memformat HH:MM:SS menjadi HH.MM untuk tampilan Indonesia.
 */
export function formatTimeShort(timeStr: string): string {
  const [h, m] = timeStr.split(':');
  return `${h ?? '00'}.${m ?? '00'}`;
}

/**
 * Menentukan mode efektif untuk suatu tanggal (YYYY-MM-DD) berdasarkan rentang tanggal otomatis.
 */
export function resolveModeForDate(
  dateStr: string,
  settings: Pick<UserSettings, 'active_mode' | 'auto_mode_enabled' | 'mode_ranges' | 'semester2_start_date'>
): { mode: StudyMode; source: 'range' | 'semester2' | 'manual'; label?: string } {
  if (settings.auto_mode_enabled) {
    const ranges: ModeRange[] = Array.isArray(settings.mode_ranges)
      ? settings.mode_ranges
      : [];

    for (const r of ranges) {
      if (r.start_date && r.end_date && dateStr >= r.start_date && dateStr <= r.end_date) {
        return { mode: r.mode, source: 'range', label: r.label };
      }
    }

    if (
      settings.semester2_start_date &&
      dateStr >= settings.semester2_start_date &&
      settings.active_mode === 'libur'
    ) {
      return {
        mode: 'sekolah',
        source: 'semester2',
        label: 'Masuk Semester 2',
      };
    }
  }

  return { mode: settings.active_mode, source: 'manual' };
}

/**
 * Menghitung nomor minggu kurikulum (1..17) dari program_start_date.
 */
export function getProgramWeekNumber(
  dateStr: string,
  programStartDate: string = '2026-12-21'
): number {
  const diff = diffDaysDateString(programStartDate, dateStr);
  if (diff < 0) return 1;
  return Math.min(17, Math.floor(diff / 7) + 1);
}

/**
 * Memastikan blok jadwal untuk tanggal tertentu sudah ada di database.
 * Jika belum ada sama sekali untuk tanggal tersebut, generate dari schedule_templates sesuai mode aktif tanggal itu.
 */
export async function ensureBlocksForDate(
  supabase: SupabaseClient,
  userId: string,
  dateStr: string,
  settings: UserSettings,
  options?: { forceRegeneratePending?: boolean }
): Promise<ScheduleBlock[]> {
  const { data: existing, error: existingError } = await supabase
    .from('schedule_blocks')
    .select('*')
    .eq('user_id', userId)
    .eq('date', dateStr)
    .order('start_time', { ascending: true });

  if (existingError) {
    throw new Error(`Gagal memuat blok jadwal: ${existingError.message}`);
  }

  if (existing && existing.length > 0 && !options?.forceRegeneratePending) {
    return existing as ScheduleBlock[];
  }

  if (options?.forceRegeneratePending && existing && existing.length > 0) {
    const pendingIds = existing
      .filter((b) => b.status === 'pending' && !b.is_makeup)
      .map((b) => b.id);
    if (pendingIds.length > 0) {
      await supabase
        .from('schedule_blocks')
        .delete()
        .in('id', pendingIds)
        .eq('user_id', userId);
    }
  }

  const { mode } = resolveModeForDate(dateStr, settings);
  const dayOfWeek = getDayOfWeekFromDateString(dateStr);

  const [{ data: templates, error: tplErr }, { data: weekTopics }] = await Promise.all([
    supabase
      .from('schedule_templates')
      .select('*')
      .eq('user_id', userId)
      .eq('mode', mode)
      .eq('day_of_week', dayOfWeek)
      .eq('is_active', true)
      .order('start_time', { ascending: true }),
    supabase
      .from('study_topics')
      .select('*')
      .eq('user_id', userId)
      .eq('week_number', getProgramWeekNumber(dateStr, settings.program_start_date))
      .order('sort_order', { ascending: true }),
  ]);

  if (tplErr) {
    throw new Error(`Gagal memuat template jadwal: ${tplErr.message}`);
  }

  const tplList = (templates ?? []) as ScheduleTemplate[];
  if (tplList.length === 0) {
    return (existing ?? []) as ScheduleBlock[];
  }

  const keptBlocks = (existing ?? []).filter(
    (b) => !(b.status === 'pending' && !b.is_makeup)
  ) as ScheduleBlock[];

  const utbkTopicsToday = (weekTopics ?? []).filter(
    (t) => t.domain === 'utbk' && t.day_of_week === dayOfWeek
  );
  const utbkFallbackTopics = (weekTopics ?? []).filter((t) => t.domain === 'utbk');
  const kodingTopic = (weekTopics ?? []).find((t) => t.domain === 'koding');
  const sportTopic = (weekTopics ?? []).find(
    (t) => t.domain === 'olahraga' && t.day_of_week === dayOfWeek
  );

  let utbkIndex = 0;

  const newRows = tplList
    .filter((tpl) => {
      // Hindari duplikasi template yang sudah berstatus done/skipped/rescheduled pada tanggal yang sama
      return !keptBlocks.some((b) => b.template_id === tpl.id);
    })
    .map((tpl) => {
      let topicId: string | null = null;
      let title = tpl.title;

      if (tpl.category === 'utbk') {
        const chosen =
          utbkTopicsToday[utbkIndex] ??
          utbkFallbackTopics[utbkIndex % Math.max(1, utbkFallbackTopics.length)];
        if (chosen) {
          topicId = chosen.id;
          title = `${tpl.title} — ${chosen.subtest ?? chosen.title}`;
        }
        utbkIndex++;
      } else if (tpl.category === 'koding' && kodingTopic) {
        topicId = kodingTopic.id;
        title = `${tpl.title}: ${kodingTopic.title.replace(/^M\d+\s+Koding:\s*/, '')}`;
      } else if (tpl.category === 'olahraga') {
        if (sportTopic) {
          topicId = sportTopic.id;
          title = `${tpl.title} (${settings.sport_branch})`;
        } else {
          title = `${tpl.title} (${settings.sport_branch})`;
        }
      }

      return {
        user_id: userId,
        date: dateStr,
        template_id: tpl.id,
        topic_id: topicId,
        title,
        category: tpl.category,
        start_time: tpl.start_time,
        end_time: tpl.end_time,
        duration_min: tpl.duration_min,
        priority: tpl.priority,
        status: 'pending' as const,
        notes: tpl.notes ?? '',
      };
    });

  if (newRows.length > 0) {
    const { error: insertErr } = await supabase.from('schedule_blocks').insert(newRows);
    if (insertErr) {
      throw new Error(`Gagal membuat jadwal harian: ${insertErr.message}`);
    }
  }

  const { data: refreshed, error: refreshErr } = await supabase
    .from('schedule_blocks')
    .select('*')
    .eq('user_id', userId)
    .eq('date', dateStr)
    .order('start_time', { ascending: true });

  if (refreshErr) {
    throw new Error(`Gagal memuat ulang jadwal harian: ${refreshErr.message}`);
  }

  return (refreshed ?? []) as ScheduleBlock[];
}

/**
 * Menentukan kegiatan sekarang, kegiatan berikutnya, dan kegiatan terlewat pada hari ini.
 */
export function analyzeTodayBlocks(
  blocks: ScheduleBlock[],
  nowTimeHHMM: string = getJakartaTimeString()
) {
  const nowMin = timeToMinutes(nowTimeHHMM);
  const activeBlocks = blocks.filter(
    (b) => b.status !== 'rescheduled'
  );

  const currentBlock =
    activeBlocks.find((b) => {
      const start = timeToMinutes(b.start_time);
      const end = timeToMinutes(b.end_time);
      return b.status === 'pending' && nowMin >= start && nowMin < end;
    }) ?? null;

  const nextBlock =
    activeBlocks.find((b) => {
      const start = timeToMinutes(b.start_time);
      return b.status === 'pending' && start > nowMin;
    }) ?? null;

  const missedBlocks = activeBlocks.filter((b) => {
    const end = timeToMinutes(b.end_time);
    return b.status === 'pending' && b.category !== 'tidur' && end <= nowMin;
  });

  return {
    nowMin,
    currentBlock,
    nextBlock,
    missedBlocks,
  };
}
