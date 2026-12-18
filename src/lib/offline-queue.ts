import type { BlockStatus } from '@/types/database';

export interface OfflineBlockAction {
  id: string;
  blockId: string;
  date: string;
  action: 'set_status';
  status: BlockStatus;
  queuedAt: string;
}

const CACHE_PREFIX = 'utbk_today_cache_';
const QUEUE_KEY = 'utbk_offline_actions_v1';

export function saveTodayCache(dateStr: string, payload: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${CACHE_PREFIX}${dateStr}`, JSON.stringify(payload));
  } catch {
    // Abaikan jika kuota penyimpanan penuh
  }
}

export function loadTodayCache<T>(dateStr: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}${dateStr}`);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function getOfflineQueue(): OfflineBlockAction[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function enqueueOfflineAction(action: Omit<OfflineBlockAction, 'id' | 'queuedAt'>): OfflineBlockAction[] {
  if (typeof window === 'undefined') return [];
  const current = getOfflineQueue().filter((item) => item.blockId !== action.blockId);
  const next: OfflineBlockAction[] = [
    ...current,
    {
      ...action,
      id: `${action.blockId}_${Date.now()}`,
      queuedAt: new Date().toISOString(),
    },
  ];
  window.localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  return next;
}

export function clearOfflineQueue(processedIds?: string[]): void {
  if (typeof window === 'undefined') return;
  if (!processedIds) {
    window.localStorage.removeItem(QUEUE_KEY);
    return;
  }
  const set = new Set(processedIds);
  const remaining = getOfflineQueue().filter((item) => !set.has(item.id));
  window.localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
}
