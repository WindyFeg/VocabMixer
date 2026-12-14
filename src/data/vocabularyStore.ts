import type { VocabEntry } from '@/shared/types';
import { getDb } from './dictionaryStore';

export async function saveVocab(entry: Omit<VocabEntry, 'savedAt'>): Promise<void> {
  const db = await getDb();
  await db.put('vocab', { ...entry, savedAt: Date.now() });
}

export async function listVocab(pairId: string): Promise<VocabEntry[]> {
  const db = await getDb();
  const all = await db.getAll('vocab');
  return all.filter((e) => e.pairId === pairId).sort((a, b) => b.savedAt - a.savedAt);
}

export async function removeVocab(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('vocab', id);
}

export async function markKnown(source: string, pairId: string): Promise<void> {
  const db = await getDb();
  const id = `${pairId}::${source.toLowerCase()}`;
  await db.put('known', { id, source: source.toLowerCase(), pairId });
}

export async function listKnown(pairId: string): Promise<string[]> {
  const db = await getDb();
  const all = await db.getAll('known');
  return all.filter((k) => k.pairId === pairId).map((k) => k.source);
}

export async function removeKnown(source: string, pairId: string): Promise<void> {
  const db = await getDb();
  await db.delete('known', `${pairId}::${source.toLowerCase()}`);
}
