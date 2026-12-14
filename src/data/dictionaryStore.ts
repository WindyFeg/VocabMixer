import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Candidate, CharacterInfo, ImportedDictionary } from '@/shared/types';

type DictionaryFile = {
  pair: string;
  version: string;
  dictDate: string;
  entryCount: number;
  entries: Record<string, Candidate[]>;
};

type CharactersFile = {
  pair: string;
  characters: Record<string, CharacterInfo>;
};

interface VocabMixerDB extends DBSchema {
  meta: {
    key: string;
    value: { key: string; value: unknown };
  };
  dictionary: {
    key: string;
    value: { key: string; candidates: Candidate[] };
  };
  characters: {
    key: string;
    value: CharacterInfo & { char: string };
  };
  imports: {
    key: string;
    value: ImportedDictionary;
  };
  importEntries: {
    key: string;
    value: { id: string; key: string; candidates: Candidate[] };
  };
  vocab: {
    key: string;
    value: {
      id: string;
      source: string;
      written: string;
      reading?: string;
      meanings: string[];
      level?: string;
      pairId: string;
      savedAt: number;
    };
  };
  known: {
    key: string;
    value: { id: string; source: string; pairId: string };
  };
  stats: {
    key: string;
    value: {
      date: string;
      shown: number;
      revealed: number;
      popups: number;
      saved: number;
    };
  };
  examples: {
    key: string;
    value: {
      key: string;
      japanese: string;
      english: string;
      license: string;
      owner?: string;
      sourceUrl?: string;
      cachedAt: number;
    };
  };
}

const DB_NAME = 'vocabmixer';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<VocabMixerDB>> | null = null;

export function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<VocabMixerDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        db.createObjectStore('meta', { keyPath: 'key' });
        db.createObjectStore('dictionary', { keyPath: 'key' });
        db.createObjectStore('characters', { keyPath: 'char' });
        db.createObjectStore('imports', { keyPath: 'id' });
        db.createObjectStore('importEntries', { keyPath: 'id' });
        db.createObjectStore('vocab', { keyPath: 'id' });
        db.createObjectStore('known', { keyPath: 'id' });
        db.createObjectStore('stats', { keyPath: 'date' });
        db.createObjectStore('examples', { keyPath: 'key' });
      },
    });
  }
  return dbPromise;
}

export async function seedDictionaryIfNeeded(pairId: string, dataPath: string): Promise<void> {
  const db = await getDb();
  const metaKey = `dictVersion:${pairId}`;
  const existing = await db.get('meta', metaKey);

  const dictUrl = browser.runtime.getURL(`${dataPath}/dictionary.json`);
  const res = await fetch(dictUrl);
  if (!res.ok) {
    console.error('[VocabMixer] missing bundled dictionary', dictUrl);
    return;
  }
  const dict = (await res.json()) as DictionaryFile;
  if (existing && (existing.value as string) === dict.version) return;

  // CLEAR AND RELOAD
  const entries = Object.entries(dict.entries);
  const chunkSize = 500;
  for (let i = 0; i < entries.length; i += chunkSize) {
    const tx = db.transaction('dictionary', 'readwrite');
    if (i === 0) await tx.store.clear();
    const slice = entries.slice(i, i + chunkSize);
    await Promise.all(
      slice.map(([key, candidates]) =>
        tx.store.put({
          key,
          candidates: candidates.map((c) => ({ ...c, source: 'bundled' as const })),
        }),
      ),
    );
    await tx.done;
  }

  const charUrl = browser.runtime.getURL(`${dataPath}/characters.json`);
  const charRes = await fetch(charUrl);
  if (charRes.ok) {
    const chars = (await charRes.json()) as CharactersFile;
    const charEntries = Object.entries(chars.characters);
    const tx = db.transaction('characters', 'readwrite');
    await tx.store.clear();
    await Promise.all(
      charEntries.map(([char, info]) => tx.store.put({ char, ...info })),
    );
    await tx.done;
  }

  await db.put('meta', { key: metaKey, value: dict.version });
  console.log('[VocabMixer] seeded dictionary', pairId, dict.version, dict.entryCount);
}

export async function lookupCandidates(
  keys: string[],
  _pairId: string,
): Promise<Record<string, Candidate[]>> {
  const db = await getDb();
  const results: Record<string, Candidate[]> = {};
  const unique = [...new Set(keys.map((k) => k.toLowerCase()))];

  for (const key of unique) {
    const bundled = await db.get('dictionary', key);
    const userHits = await lookupUserEntries(key);
    const merged = [...userHits, ...(bundled?.candidates ?? [])];
    // Dedupe by written+id, prefer user
    const seen = new Set<string>();
    const list: Candidate[] = [];
    for (const c of merged) {
      const id = `${c.source ?? 'bundled'}:${c.id}:${c.written}`;
      if (seen.has(id)) continue;
      seen.add(id);
      list.push(c);
    }
    results[key] = list.slice(0, 8);
  }
  return results;
}

async function lookupUserEntries(key: string): Promise<Candidate[]> {
  const db = await getDb();
  const imports = await db.getAll('imports');
  const enabled = new Set(imports.filter((i) => i.enabled).map((i) => i.id));
  if (!enabled.size) return [];

  const all = await db.getAll('importEntries');
  const out: Candidate[] = [];
  for (const row of all) {
    // id format: importId::key
    const importId = row.id.split('::')[0];
    if (!enabled.has(importId)) continue;
    if (row.key !== key) continue;
    out.push(...row.candidates);
  }
  return out;
}

export async function getCharacters(chars: string[]): Promise<Record<string, CharacterInfo>> {
  const db = await getDb();
  const out: Record<string, CharacterInfo> = {};
  for (const ch of chars) {
    const row = await db.get('characters', ch);
    if (!row) continue;
    out[ch] = {
      meanings: row.meanings,
      on: row.on,
      kun: row.kun,
      strokes: row.strokes,
    };
  }
  return out;
}

export async function hasPhraseKey(key: string): Promise<boolean> {
  const db = await getDb();
  const bundled = await db.get('dictionary', key);
  if (bundled) return true;
  const user = await lookupUserEntries(key);
  return user.length > 0;
}

export async function listPhraseKeys(): Promise<string[]> {
  const db = await getDb();
  const keys = await db.getAllKeys('dictionary');
  return keys.filter((k) => String(k).includes(' ')).map(String);
}

export async function importDictionaryKeyed(
  name: string,
  pairId: string,
  keyed: Record<string, Candidate[]>,
): Promise<ImportedDictionary> {
  const db = await getDb();
  const id = `imp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const entryCount = Object.values(keyed).reduce((n, list) => n + list.length, 0);
  const record: ImportedDictionary = {
    id,
    name,
    pairId,
    enabled: true,
    importedAt: Date.now(),
    entryCount,
  };

  const tx = db.transaction(['imports', 'importEntries'], 'readwrite');
  await tx.objectStore('imports').put(record);
  for (const [key, candidates] of Object.entries(keyed)) {
    await tx.objectStore('importEntries').put({
      id: `${id}::${key}`,
      key,
      candidates: candidates.map((c) => ({ ...c, source: 'user' as const })),
    });
  }
  await tx.done;
  return record;
}

export async function listImports(): Promise<ImportedDictionary[]> {
  const db = await getDb();
  return db.getAll('imports');
}

export async function setImportEnabled(id: string, enabled: boolean): Promise<void> {
  const db = await getDb();
  const row = await db.get('imports', id);
  if (!row) {
    console.error('[VocabMixer] import not found', id);
    return;
  }
  await db.put('imports', { ...row, enabled });
}

export async function deleteImport(id: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['imports', 'importEntries'], 'readwrite');
  await tx.objectStore('imports').delete(id);
  const all = await tx.objectStore('importEntries').getAll();
  for (const row of all) {
    if (row.id.startsWith(`${id}::`)) await tx.objectStore('importEntries').delete(row.id);
  }
  await tx.done;
}
