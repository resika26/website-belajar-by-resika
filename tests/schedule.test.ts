import { describe, expect, it } from 'vitest';
import {
  analyzeTodayBlocks,
  getProgramWeekNumber,
  resolveModeForDate,
} from '../src/lib/schedule';
import type { ScheduleBlock } from '../src/types/database';

function makeBlock(partial: Partial<ScheduleBlock>): ScheduleBlock {
  return {
    id: partial.id ?? 'b1',
    user_id: 'u1',
    date: '2026-12-21',
    template_id: null,
    topic_id: null,
    title: partial.title ?? 'UTBK Materi Utama',
    category: partial.category ?? 'utbk',
    start_time: partial.start_time ?? '08:30:00',
    end_time: partial.end_time ?? '09:30:00',
    duration_min: partial.duration_min ?? 60,
    priority: partial.priority ?? 1,
    status: partial.status ?? 'pending',
    completed_at: null,
    is_makeup: false,
    is_tired_mode: false,
    source_date: null,
    timer_started_at: null,
    timer_accumulated_sec: 0,
    notes: '',
    created_at: '',
    updated_at: '',
  };
}

describe('Mode & Jadwal Tahap 2', () => {
  it('menentukan mode otomatis dari rentang tanggal dan tanggal masuk semester 2', () => {
    const settings = {
      active_mode: 'libur' as const,
      auto_mode_enabled: true,
      mode_ranges: [
        {
          id: 'r1',
          mode: 'ujian_sekolah' as const,
          start_date: '2027-03-01',
          end_date: '2027-03-06',
          label: 'PTS Genap',
        },
      ],
      semester2_start_date: '2027-01-05',
    };

    expect(resolveModeForDate('2026-12-25', settings).mode).toBe('libur');
    expect(resolveModeForDate('2027-01-05', settings).mode).toBe('sekolah');
    expect(resolveModeForDate('2027-03-03', settings).mode).toBe('ujian_sekolah');
  });

  it('menghitung minggu kurikulum 1..17 dari 21 Desember 2026', () => {
    expect(getProgramWeekNumber('2026-12-21', '2026-12-21')).toBe(1);
    expect(getProgramWeekNumber('2026-12-28', '2026-12-21')).toBe(2);
    expect(getProgramWeekNumber('2027-04-15', '2026-12-21')).toBe(17);
  });

  it('mendeteksi kegiatan sekarang, berikutnya, dan yang terlewat (tanpa menganggap tidur terlewat)', () => {
    const blocks = [
      makeBlock({
        id: 'b1',
        title: 'UTBK Pagi',
        start_time: '08:30:00',
        end_time: '09:30:00',
        status: 'pending',
      }),
      makeBlock({
        id: 'b2',
        title: 'Koding',
        category: 'koding',
        start_time: '13:30:00',
        end_time: '15:00:00',
        status: 'pending',
      }),
      makeBlock({
        id: 'b3',
        title: 'Olahraga',
        category: 'olahraga',
        start_time: '16:00:00',
        end_time: '17:00:00',
        status: 'pending',
      }),
      makeBlock({
        id: 'b4',
        title: 'Tidur',
        category: 'tidur',
        start_time: '22:00:00',
        end_time: '22:10:00',
        status: 'pending',
      }),
    ];

    const res = analyzeTodayBlocks(blocks, '14:00');
    expect(res.currentBlock?.id).toBe('b2');
    expect(res.nextBlock?.id).toBe('b3');
    expect(res.missedBlocks.map((b) => b.id)).toEqual(['b1']);
  });
});
