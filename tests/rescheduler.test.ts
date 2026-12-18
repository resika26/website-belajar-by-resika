import { describe, expect, it } from 'vitest';
import {
  buildTiredDayBlocks,
  MAX_END_MINUTES,
  MAX_EXTRA_MINUTES_PER_DAY,
  proposePlayReschedule,
  type SimpleSlotBlock,
} from '../src/lib/rescheduler';
import { addDaysToDateString, getDayOfWeekFromDateString } from '../src/lib/timezone';

function slot(
  id: string,
  date: string,
  category: SimpleSlotBlock['category'],
  startMin: number,
  durationMin: number,
  isMakeup = false
): SimpleSlotBlock {
  return {
    id,
    date,
    title: `${category.toUpperCase()} ${id}`,
    category,
    startMin,
    endMin: startMin + durationMin,
    durationMin,
    priority: category === 'utbk' ? 1 : category === 'kuis' ? 2 : category === 'olahraga' ? 3 : 4,
    status: 'pending',
    is_makeup: isMakeup,
  };
}

describe('Mesin Penjadwalan Ulang (Tahap 3)', () => {
  it('Mau main 120 menit mematuhi batas 21.30, tanpa Minggu, maks +60 mnt/hari, dan prioritas UTBK > kuis > olahraga > koding', () => {
    const friday = '2026-12-25'; // Jumat -> besok Sabtu (26), lusa Minggu (27), Senin (28)
    const map: Record<string, SimpleSlotBlock[]> = {};

    // Hari Jumat padat: UTBK 60, UTBK2 45, Koding 90, Olahraga 60, Kuis 30
    map[friday] = [
      slot('u1', friday, 'utbk', 13 * 60, 60),
      slot('k1', friday, 'koding', 14 * 60 + 15, 90),
      slot('o1', friday, 'olahraga', 16 * 60, 60),
      slot('q1', friday, 'kuis', 19 * 60 + 30, 30),
    ];

    // Isi hari Senin-Kamis berikutnya agak padat agar batas +60m dan koding dipangkas ikut teruji
    for (let i = 1; i <= 7; i++) {
      const d = addDaysToDateString(friday, i);
      map[d] = [
        slot(`d${i}_a`, d, 'utbk', 8 * 60 + 30, 60),
        slot(`d${i}_b`, d, 'kuis', 19 * 60 + 30, 30),
      ];
    }

    // Main 120 menit mulai pukul 12:45 (menabrak UTBK 13:00 dan sebagian Koding 14:15)
    const proposal = proposePlayReschedule(friday, 12 * 60 + 45, 120, map);

    expect(proposal.playEndMin - proposal.playStartMin).toBe(120);

    for (const move of proposal.moves) {
      // Tidak boleh melewati 21:30
      expect(move.toEndMin).toBeLessThanOrEqual(MAX_END_MINUTES);
      // Tidak boleh mengisi hari Minggu
      expect(getDayOfWeekFromDateString(move.toDate)).not.toBe(0);
    }

    // Hitung total tambahan per hari > hari asal <= 60 menit
    const addedByDay: Record<string, number> = {};
    for (const move of proposal.moves) {
      if (move.toDate !== friday) {
        addedByDay[move.toDate] = (addedByDay[move.toDate] ?? 0) + move.durationMin;
        expect(addedByDay[move.toDate]).toBeLessThanOrEqual(MAX_EXTRA_MINUTES_PER_DAY);
      }
    }

    // Slot hari ini setelah kegiatan lain masih cukup untuk koding 90 menit.
    const codingMove = proposal.moves.find((move) => move.blockId === 'k1');
    expect(codingMove?.toDate).toBe(friday);
    expect(codingMove?.toStartMin).toBe(17 * 60 + 10);
    expect(codingMove?.toEndMin).toBe(18 * 60 + 40);
    expect(proposal.trimmedCoding.some((c) => c.blockId === 'k1')).toBe(false);
    // UTBK 60 menit harus tetap dijadwalkan.
    expect(proposal.moves.some((m) => m.blockId === 'u1')).toBe(true);
  });

  it('Memasukkan materi sisa ke daftar ulang akhir pekan bila 7 hari penuh', () => {
    const monday = '2026-12-21';
    const map: Record<string, SimpleSlotBlock[]> = {};
    map[monday] = [slot('u_big', monday, 'utbk', 9 * 60, 60)];

    // Semua hari +1..+7 sudah punya tambahan makeup 60 menit penuh
    for (let i = 1; i <= 7; i++) {
      const d = addDaysToDateString(monday, i);
      map[d] = [slot(`m_${i}`, d, 'utbk', 10 * 60, 60, true)];
    }

    // Main sisa hari dari pukul 08:30 -> UTBK 60 mnt tidak muat hari ini maupun +1..+7
    const proposal = proposePlayReschedule(monday, 8 * 60 + 30, 'sisa_hari', map);
    expect(proposal.moves.length).toBe(0);
    expect(proposal.backlogItems.length).toBe(1);
    expect(proposal.backlogItems[0].blockId).toBe('u_big');
  });

  it('Tombol Hari capek menghasilkan versi minimum 20 menit UTBK dan 10 menit gerak', () => {
    const tired = buildTiredDayBlocks('2026-12-21', 15 * 60, 'Badminton');
    expect(tired.length).toBe(2);
    expect(tired[0].category).toBe('utbk');
    expect(tired[0].duration_min).toBe(20);
    expect(tired[1].category).toBe('olahraga');
    expect(tired[1].duration_min).toBe(10);
  });
});
