import { describe, expect, it } from 'vitest';
import { evaluateDailyStreak, getMondayDateString } from '../src/lib/streak';

describe('evaluasi streak', () => {
  it('mensyaratkan 20 menit UTBK dan olahraga hanya jika dijadwalkan', () => {
    const result = evaluateDailyStreak(
      '2027-01-04',
      [
        { category: 'utbk', duration_min: 20, status: 'done' },
        { category: 'olahraga', duration_min: 10, status: 'pending' },
      ],
      new Date('2027-01-05T13:00:00+07:00'),
      1,
      true
    );

    expect(result.status).toBe('life_used');
    expect(result.lives_remaining).toBe(0);

    const withoutScheduledSport = evaluateDailyStreak(
      '2027-01-04',
      [{ category: 'utbk', duration_min: 20, status: 'done' }],
      new Date('2027-01-05T13:00:00+07:00'),
      1,
      true
    );
    expect(withoutScheduledSport.status).toBe('success');
  });

  it('menganggap tryout sebagai UTBK dan mengabaikan hari Minggu untuk streak', () => {
    const saturday = evaluateDailyStreak(
      '2027-01-09',
      [{ category: 'tryout', duration_min: 30, status: 'done' }],
      new Date('2027-01-10T13:00:00+07:00'),
      1,
      true
    );
    const sunday = evaluateDailyStreak(
      '2027-01-10',
      [],
      new Date('2027-01-11T13:00:00+07:00'),
      1,
      true
    );

    expect(saturday.status).toBe('success');
    expect(sunday.status).toBe('rest_day');
    expect(sunday.lives_remaining).toBe(1);
  });

  it('mempertahankan status pending sampai pukul 12.00 WIB keesokan hari', () => {
    const result = evaluateDailyStreak(
      '2027-01-04',
      [],
      new Date('2027-01-05T11:59:00+07:00'),
      1,
      true
    );

    expect(result.status).toBe('pending');
    expect(getMondayDateString('2027-01-10')).toBe('2027-01-04');
  });
});
