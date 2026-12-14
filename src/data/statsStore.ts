import type { DailyStats } from '@/shared/types';
import { getDb } from './dictionaryStore';

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function incrementStat(
  field: keyof Omit<DailyStats, 'date'>,
  amount = 1,
): Promise<void> {
  const db = await getDb();
  const date = todayKey();
  const existing = await db.get('stats', date);
  const row: DailyStats = existing ?? {
    date,
    shown: 0,
    revealed: 0,
    popups: 0,
    saved: 0,
  };
  row[field] += amount;
  await db.put('stats', row);
}

export async function getStats(days = 30): Promise<DailyStats[]> {
  const db = await getDb();
  const all = await db.getAll('stats');
  return all.sort((a, b) => b.date.localeCompare(a.date)).slice(0, days);
}
