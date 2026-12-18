import { describe, expect, it } from 'vitest';
import { getReminderDate, isReminderDue } from '../src/lib/push';

describe('waktu notifikasi jadwal', () => {
  it('menjadwalkan pengingat 10 menit sebelum waktu blok dalam WIB', () => {
    const reminder = getReminderDate('2027-01-04', '19:00:00');
    expect(reminder?.toISOString()).toBe('2027-01-04T11:50:00.000Z');
  });

  it('menerima pengingat yang terlambat sedikit tetapi menolak jadwal masa lalu', () => {
    const reminder = getReminderDate('2027-01-04', '19:00');
    expect(reminder).not.toBeNull();
    expect(isReminderDue(reminder!, new Date(reminder!.getTime() + 2 * 60_000))).toBe(true);
    expect(isReminderDue(reminder!, new Date(reminder!.getTime() + 3 * 60_000))).toBe(false);
  });
});
