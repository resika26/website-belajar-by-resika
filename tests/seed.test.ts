import { describe, expect, it } from 'vitest';
import {
  ALL_SUBTESTS,
  buildInitialTemplates,
  buildInitialTopics,
} from '../src/lib/seed-data';
import { SEED_QUESTIONS } from '../src/lib/seed-questions';

describe('Data Awal Tahap 1', () => {
  it('menyediakan template jadwal untuk 3 mode (libur, sekolah, ujian_sekolah)', () => {
    const templates = buildInitialTemplates();
    const modes = new Set(templates.map((t) => t.mode));
    expect(modes).toEqual(new Set(['libur', 'sekolah', 'ujian_sekolah']));

    // Verifikasi mode ujian sekolah Senin-Jumat hanya 20 menit UTBK dan 10 menit kuis
    const ujianWeekdays = templates.filter(
      (t) => t.mode === 'ujian_sekolah' && t.day_of_week >= 1 && t.day_of_week <= 5
    );
    expect(ujianWeekdays.length).toBe(10); // 5 hari x 2 kegiatan
    expect(
      ujianWeekdays
        .filter((t) => t.category === 'utbk')
        .every((t) => t.duration_min === 20)
    ).toBe(true);
    expect(
      ujianWeekdays
        .filter((t) => t.category === 'kuis')
        .every((t) => t.duration_min === 10)
    ).toBe(true);
  });

  it('memastikan materi 17 minggu menyentuh seluruh 7 subtes setiap minggu pada hari Senin-Jumat', () => {
    const topics = buildInitialTopics();
    for (let week = 1; week <= 17; week++) {
      const utbkWeek = topics.filter(
        (t) => t.week_number === week && t.domain === 'utbk'
      );
      const subtests = new Set(utbkWeek.map((t) => t.subtest));
      expect(subtests.size).toBe(7);
      for (const s of ALL_SUBTESTS) {
        expect(subtests.has(s)).toBe(true);
      }
      expect(
        utbkWeek.every((t) => t.day_of_week >= 1 && t.day_of_week <= 5)
      ).toBe(true);
    }
  });

  it('memastikan olahraga memiliki minimal 1 hari istirahat setiap minggu', () => {
    const topics = buildInitialTopics();
    for (let week = 1; week <= 17; week++) {
      const sportDays = topics
        .filter((t) => t.week_number === week && t.domain === 'olahraga')
        .map((t) => t.day_of_week);
      // Senin-Jumat ada 5 hari; jadwal olahraga maksimal 4 hari agar minimal 1 hari istirahat
      expect(sportDays.length).toBeLessThanOrEqual(4);
      expect(sportDays.includes(2)).toBe(false);
    }
  });

  it('menyediakan minimal 5 soal contoh valid per subtes', () => {
    for (const subtest of ALL_SUBTESTS) {
      const items = SEED_QUESTIONS.filter((q) => q.subtest === subtest);
      expect(items.length).toBeGreaterThanOrEqual(5);
      for (const item of items) {
        expect(['A', 'B', 'C', 'D', 'E']).toContain(item.correct_option);
        expect(Object.keys(item.options).sort()).toEqual(['A', 'B', 'C', 'D', 'E']);
        expect(item.explanation.trim().length).toBeGreaterThan(10);
      }
    }
  });
});
