import { addDaysToDateString, getDayOfWeekFromDateString } from './timezone';

export type DailyStreakStatus = 'pending' | 'success' | 'missed' | 'life_used' | 'rest_day';

export interface StreakBlock {
  category: string;
  duration_min: number;
  status: string;
}

export interface DailyStreakResult {
  date: string;
  utbk_minutes: number;
  sport_minutes: number;
  sport_required: boolean;
  status: DailyStreakStatus;
  lives_remaining: number;
}

export function getMondayDateString(date: string): string {
  const day = getDayOfWeekFromDateString(date);
  return addDaysToDateString(date, day === 0 ? -6 : 1 - day);
}

export function evaluateDailyStreak(
  date: string,
  blocks: StreakBlock[],
  now: Date,
  livesRemaining: number,
  canUseLife: boolean
): DailyStreakResult {
  const completed = blocks.filter((block) => block.status === 'done');
  const utbkMinutes = completed
    .filter((block) => block.category === 'utbk' || block.category === 'tryout')
    .reduce((total, block) => total + Math.max(0, block.duration_min), 0);
  const sportMinutes = completed
    .filter((block) => block.category === 'olahraga')
    .reduce((total, block) => total + Math.max(0, block.duration_min), 0);
  const sportRequired = blocks.some((block) => block.category === 'olahraga');
  const lives = Math.max(0, livesRemaining);
  const dayOfWeek = getDayOfWeekFromDateString(date);

  if (dayOfWeek === 0) {
    return {
      date,
      utbk_minutes: utbkMinutes,
      sport_minutes: sportMinutes,
      sport_required: false,
      status: 'rest_day',
      lives_remaining: lives,
    };
  }

  if (utbkMinutes >= 20 && (!sportRequired || sportMinutes >= 10)) {
    return {
      date,
      utbk_minutes: utbkMinutes,
      sport_minutes: sportMinutes,
      sport_required: sportRequired,
      status: 'success',
      lives_remaining: lives,
    };
  }

  const graceDeadline = new Date(
    `${addDaysToDateString(date, 1)}T12:00:00+07:00`
  ).getTime();
  if (now.getTime() < graceDeadline) {
    return {
      date,
      utbk_minutes: utbkMinutes,
      sport_minutes: sportMinutes,
      sport_required: sportRequired,
      status: 'pending',
      lives_remaining: lives,
    };
  }

  if (canUseLife && lives > 0) {
    return {
      date,
      utbk_minutes: utbkMinutes,
      sport_minutes: sportMinutes,
      sport_required: sportRequired,
      status: 'life_used',
      lives_remaining: lives - 1,
    };
  }

  return {
    date,
    utbk_minutes: utbkMinutes,
    sport_minutes: sportMinutes,
    sport_required: sportRequired,
    status: 'missed',
    lives_remaining: lives,
  };
}

