export function getReminderDate(date: string, startTime: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}(:\d{2})?$/.test(startTime)) {
    return null;
  }
  const [hours, minutes] = startTime.split(':').map(Number);
  if (hours > 23 || minutes > 59) return null;
  const start = new Date(`${date}T${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00+07:00`);
  if (Number.isNaN(start.getTime())) return null;
  return new Date(start.getTime() - 10 * 60_000);
}

export function isReminderDue(
  scheduledFor: Date,
  now: Date,
  graceMilliseconds = 3 * 60_000
): boolean {
  return now.getTime() >= scheduledFor.getTime() &&
    now.getTime() < scheduledFor.getTime() + graceMilliseconds;
}
