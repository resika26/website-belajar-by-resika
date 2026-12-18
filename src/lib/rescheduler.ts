import {
  addDaysToDateString,
  getDayOfWeekFromDateString,
} from './timezone';
import { minutesToTimeStr, timeToMinutes } from './schedule';
import type { BlockCategory, ScheduleBlock } from '@/types/database';

export const MAX_END_MINUTES = 21 * 60 + 30; // 21:30 WIB
export const MAX_EXTRA_MINUTES_PER_DAY = 60;
export const MAX_LOOKAHEAD_DAYS = 7;

export const CATEGORY_PRIORITY: Record<BlockCategory, number> = {
  utbk: 1,
  tryout: 1,
  kuis: 2,
  olahraga: 3,
  koding: 4,
  evaluasi: 5,
  tidur: 6,
};

export interface SimpleSlotBlock {
  id: string;
  date: string;
  title: string;
  category: BlockCategory;
  topic_id?: string | null;
  startMin: number;
  endMin: number;
  durationMin: number;
  priority: number;
  status: ScheduleBlock['status'];
  is_makeup?: boolean;
}

export interface RescheduleMove {
  blockId: string;
  title: string;
  category: BlockCategory;
  fromDate: string;
  fromStartMin: number;
  fromEndMin: number;
  toDate: string;
  toStartMin: number;
  toEndMin: number;
  durationMin: number;
  topicId?: string | null;
}

export interface BacklogAddition {
  blockId: string;
  topicId?: string | null;
  title: string;
  category: 'utbk' | 'kuis' | 'olahraga' | 'koding';
  remainingMin: number;
  originalDate: string;
  reason: string;
}

export interface PlayRescheduleProposal {
  playDate: string;
  playStartMin: number;
  playEndMin: number;
  moves: RescheduleMove[];
  trimmedCoding: Array<{ blockId: string; title: string; date: string; reason: string }>;
  backlogItems: BacklogAddition[];
  summary: string[];
}

export function toSimpleSlotBlocks(blocks: ScheduleBlock[]): SimpleSlotBlock[] {
  return blocks.map((b) => ({
    id: b.id,
    date: b.date,
    title: b.title,
    category: b.category,
    topic_id: b.topic_id,
    startMin: timeToMinutes(b.start_time),
    endMin: timeToMinutes(b.end_time),
    durationMin: b.duration_min,
    priority: CATEGORY_PRIORITY[b.category] ?? b.priority ?? 5,
    status: b.status,
    is_makeup: b.is_makeup,
  }));
}

/**
 * Mencari celah kosong (gap) pada satu hari yang muat menampung durasi tertentu,
 * tidak melewati 21:30, dan menghindari tabrakan dengan blok yang aktif.
 */
export function findFreeSlotInDay(
  dayBlocks: SimpleSlotBlock[],
  durationMin: number,
  earliestStartMin: number,
  latestEndMin: number = MAX_END_MINUTES
): { startMin: number; endMin: number } | null {
  const occupied = dayBlocks
    .filter((b) => b.status !== 'rescheduled' && b.status !== 'skipped' && b.category !== 'tidur')
    .sort((a, b) => a.startMin - b.startMin);

  let cursor = Math.max(earliestStartMin, 7 * 60);

  for (const b of occupied) {
    if (cursor + durationMin <= b.startMin && cursor + durationMin <= latestEndMin) {
      return { startMin: cursor, endMin: cursor + durationMin };
    }
    if (b.endMin + 10 > cursor) {
      cursor = b.endMin + 10; // beri jeda napas 10 menit antar kegiatan
    }
  }

  if (cursor + durationMin <= latestEndMin) {
    return { startMin: cursor, endMin: cursor + durationMin };
  }

  return null;
}

/**
 * Menghitung berapa menit tambahan (makeup) yang sudah masuk di tanggal tertentu.
 */
export function getAddedMinutesOnDay(
  dayBlocks: SimpleSlotBlock[],
  extraAddedByDate: Record<string, number>,
  dateStr: string
): number {
  const existingMakeup = dayBlocks
    .filter((b) => b.is_makeup && b.status !== 'rescheduled' && b.status !== 'skipped')
    .reduce((acc, b) => acc + b.durationMin, 0);
  return existingMakeup + (extraAddedByDate[dateStr] ?? 0);
}

/**
 * Mengurutkan kegiatan berdasarkan prioritas: UTBK > Kuis > Olahraga > Koding.
 */
export function sortByPriority<T extends { category: BlockCategory; startMin: number }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const pa = CATEGORY_PRIORITY[a.category] ?? 5;
    const pb = CATEGORY_PRIORITY[b.category] ?? 5;
    if (pa !== pb) return pa - pb;
    return a.startMin - b.startMin;
  });
}

/**
 * Mencari slot pengganti untuk satu atau beberapa blok mulai hari ini lalu 7 hari ke depan.
 * Mematuhi aturan:
 * - Tidak mengisi hari Minggu (dayOfWeek === 0)
 * - Tidak lewat 21:30
 * - Maksimal tambahan 60 menit/hari untuk hari selain hari asal
 * - Prioritas: UTBK > kuis > olahraga > koding (koding dipangkas dulu bila penuh)
 * - Sisa yang tidak muat dalam 7 hari masuk daftar ulang akhir pekan (weekend_backlog)
 */
export function scheduleDisplacedBlocks(
  displacedBlocks: SimpleSlotBlock[],
  todayDate: string,
  todayEarliestMin: number,
  blocksByDateInput: Record<string, SimpleSlotBlock[]>
): {
  moves: RescheduleMove[];
  trimmedCoding: Array<{ blockId: string; title: string; date: string; reason: string }>;
  backlogItems: BacklogAddition[];
} {
  // Salin map blok agar fungsi murni (pure function) tidak memutasi input
  const blocksByDate: Record<string, SimpleSlotBlock[]> = {};
  for (let i = 0; i <= MAX_LOOKAHEAD_DAYS; i++) {
    const d = addDaysToDateString(todayDate, i);
    blocksByDate[d] = [...(blocksByDateInput[d] ?? [])];
  }

  const extraAddedByDate: Record<string, number> = {};
  const moves: RescheduleMove[] = [];
  const trimmedCoding: Array<{ blockId: string; title: string; date: string; reason: string }> = [];
  const backlogItems: BacklogAddition[] = [];

  const prioritized = sortByPriority(displacedBlocks);

  for (const item of prioritized) {
    let placed = false;

    for (let offset = 0; offset <= MAX_LOOKAHEAD_DAYS; offset++) {
      const targetDate = addDaysToDateString(todayDate, offset);
      const dow = getDayOfWeekFromDateString(targetDate);

      // Aturan: tidak mengisi hari Minggu
      if (dow === 0) continue;

      const dayBlocks = blocksByDate[targetDate] ?? [];

      // Cek batas tambahan maksimal 60 menit per hari (untuk hari pengganti / pindahan)
      if (offset > 0) {
        const currentExtra = getAddedMinutesOnDay(dayBlocks, extraAddedByDate, targetDate);
        if (currentExtra + item.durationMin > MAX_EXTRA_MINUTES_PER_DAY) {
          continue;
        }
      }

      const earliest = offset === 0 ? Math.max(todayEarliestMin, 7 * 60) : 8 * 60;
      const slot = findFreeSlotInDay(dayBlocks, item.durationMin, earliest, MAX_END_MINUTES);

      if (slot) {
        moves.push({
          blockId: item.id,
          title: item.title,
          category: item.category,
          fromDate: item.date,
          fromStartMin: item.startMin,
          fromEndMin: item.endMin,
          toDate: targetDate,
          toStartMin: slot.startMin,
          toEndMin: slot.endMin,
          durationMin: item.durationMin,
          topicId: item.topic_id,
        });

        blocksByDate[targetDate].push({
          ...item,
          date: targetDate,
          startMin: slot.startMin,
          endMin: slot.endMin,
          status: 'pending',
          is_makeup: offset > 0,
        });

        if (offset > 0) {
          extraAddedByDate[targetDate] = (extraAddedByDate[targetDate] ?? 0) + item.durationMin;
        }
        placed = true;
        break;
      }
    }

    if (!placed) {
      // Aturan prioritas: jika tidak muat, koding dipangkas dulu; lainnya masuk daftar ulang akhir pekan
      if (item.category === 'koding') {
        trimmedCoding.push({
          blockId: item.id,
          title: item.title,
          date: item.date,
          reason: 'Dipangkas otomatis agar prioritas UTBK/kuis/olahraga tetap muat dalam batas 7 hari.',
        });
      } else {
        const backlogCat =
          item.category === 'kuis' || item.category === 'olahraga'
            ? item.category
            : 'utbk';
        backlogItems.push({
          blockId: item.id,
          topicId: item.topic_id,
          title: item.title,
          category: backlogCat,
          remainingMin: item.durationMin,
          originalDate: item.date,
          reason: 'Slot 7 hari penuh (batas +60 mnt/hari & maks 21.30 WIB). Masuk daftar ulang akhir pekan.',
        });
      }
    }
  }

  return { moves, trimmedCoding, backlogItems };
}

/**
 * Menghasilkan usulan penjadwalan ulang untuk fitur "Mau main sekarang" (30/60/120 menit/sisa hari).
 * Tidak mengubah database sebelum disetujui pengguna.
 */
export function proposePlayReschedule(
  todayDate: string,
  nowMin: number,
  playDurationChoice: 30 | 60 | 120 | 'sisa_hari',
  blocksByDateInput: Record<string, SimpleSlotBlock[]>
): PlayRescheduleProposal {
  const playStartMin = Math.max(nowMin, 0);
  const playEndMin =
    playDurationChoice === 'sisa_hari'
      ? Math.max(playStartMin + 30, MAX_END_MINUTES)
      : playStartMin + playDurationChoice;

  const todayBlocks = blocksByDateInput[todayDate] ?? [];

  // Blok hari ini yang masih pending, bukan tidur, dan bertabrakan dengan jendela main
  const displaced = todayBlocks.filter((b) => {
    if (b.status !== 'pending' || b.category === 'tidur') return false;
    return b.endMin > playStartMin && b.startMin < playEndMin;
  });

  // Hapus sementara blok yang terdampak dari hari ini agar slot kosong hari ini setelah waktu main bisa dihitung akurat
  const remainingToday = todayBlocks.filter(
    (b) => !displaced.some((d) => d.id === b.id)
  );
  const cleanMap: Record<string, SimpleSlotBlock[]> = {
    ...blocksByDateInput,
    [todayDate]: remainingToday,
  };

  const { moves, trimmedCoding, backlogItems } = scheduleDisplacedBlocks(
    displaced,
    todayDate,
    playEndMin + 5,
    cleanMap
  );

  const summary: string[] = [];
  if (displaced.length === 0) {
    summary.push('Tidak ada blok belajar yang bertabrakan dengan waktu main Anda.');
  } else {
    if (moves.length > 0) {
      summary.push(`${moves.length} kegiatan dijadwalkan ulang ke slot aman (≤ 21.30 WIB, tanpa Minggu, maks +60 mnt/hari).`);
    }
    if (trimmedCoding.length > 0) {
      summary.push(`${trimmedCoding.length} sesi koding dipangkas karena prioritas UTBK > kuis > olahraga > koding.`);
    }
    if (backlogItems.length > 0) {
      summary.push(`${backlogItems.length} materi masuk Daftar Ulang Akhir Pekan agar utang tidak menumpuk > 7 hari.`);
    }
  }

  return {
    playDate: todayDate,
    playStartMin,
    playEndMin,
    moves,
    trimmedCoding,
    backlogItems,
    summary,
  };
}

/**
 * Menghasilkan blok minimum "Hari capek": 20 menit UTBK dan 10 menit gerak.
 */
export function buildTiredDayBlocks(
  todayDate: string,
  nowMin: number,
  sportBranch: string
): Array<{
  title: string;
  category: BlockCategory;
  start_time: string;
  end_time: string;
  duration_min: number;
  priority: number;
}> {
  const startUtbk = Math.min(Math.max(nowMin + 5, 8 * 60), 20 * 60 + 50);
  const endUtbk = startUtbk + 20;
  const startSport = endUtbk + 10;
  const endSport = startSport + 10;

  return [
    {
      title: `UTBK Minimum — Hari Capek (${todayDate})`,
      category: 'utbk',
      start_time: minutesToTimeStr(startUtbk),
      end_time: minutesToTimeStr(endUtbk),
      duration_min: 20,
      priority: 1,
    },
    {
      title: `Gerak Ringan 10 Menit (${sportBranch})`,
      category: 'olahraga',
      start_time: minutesToTimeStr(startSport),
      end_time: minutesToTimeStr(endSport),
      duration_min: 10,
      priority: 3,
    },
  ];
}
