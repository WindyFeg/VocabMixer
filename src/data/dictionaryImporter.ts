import type { Candidate, WordType } from '@/shared/types';

export type ImportPreview = {
  keyed: Record<string, Candidate[]>;
  errors: string[];
  entryCount: number;
};

const WORD_TYPES = new Set<WordType>(['noun', 'verb', 'adjective', 'adverb', 'phrase']);

export function parseDictionaryFile(filename: string, text: string): ImportPreview {
  if (filename.toLowerCase().endsWith('.json')) return parseJsonDictionary(text);
  return parseCsvDictionary(text);
}

function parseJsonDictionary(text: string): ImportPreview {
  const errors: string[] = [];
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { keyed: {}, errors: ['Invalid JSON'], entryCount: 0 };
  }

  const keyed: Record<string, Candidate[]> = {};
  const root = data as {
    entries?: Array<Record<string, unknown>> | Record<string, Candidate[]>;
  };

  if (Array.isArray(root.entries)) {
    for (let i = 0; i < root.entries.length; i += 1) {
      const row = root.entries[i];
      const parsed = candidateFromRow(row, i + 1, errors);
      if (!parsed) continue;
      const list = keyed[parsed.key] ?? [];
      list.push(parsed.candidate);
      keyed[parsed.key] = list;
    }
  } else if (root.entries && typeof root.entries === 'object') {
    for (const [key, list] of Object.entries(root.entries)) {
      keyed[key.toLowerCase()] = (list as Candidate[]).map((c) => ({
        ...c,
        source: 'user' as const,
      }));
    }
  } else if (Array.isArray(data)) {
    for (let i = 0; i < data.length; i += 1) {
      const parsed = candidateFromRow(data[i] as Record<string, unknown>, i + 1, errors);
      if (!parsed) continue;
      const list = keyed[parsed.key] ?? [];
      list.push(parsed.candidate);
      keyed[parsed.key] = list;
    }
  } else {
    errors.push('JSON must have an entries array/object');
  }

  return {
    keyed,
    errors,
    entryCount: Object.values(keyed).reduce((n, list) => n + list.length, 0),
  };
}

function parseCsvDictionary(text: string): ImportPreview {
  const errors: string[] = [];
  const keyed: Record<string, Candidate[]> = {};
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return { keyed, errors: ['Empty file'], entryCount: 0 };

  const header = splitCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const required = ['source', 'target'];
  for (const col of required) {
    if (!header.includes(col)) errors.push(`Missing column: ${col}`);
  }
  if (errors.length) return { keyed, errors, entryCount: 0 };

  for (let i = 1; i < lines.length; i += 1) {
    const cols = splitCsvLine(lines[i]);
    const row: Record<string, string> = {};
    header.forEach((h, idx) => {
      row[h] = cols[idx] ?? '';
    });
    const parsed = candidateFromRow(
      {
        source: row.source,
        written: row.target,
        reading: row.reading,
        meanings: row.meaning ? [row.meaning] : [],
        wordType: row.type,
        inflection: row.inflection,
        level: row.level,
      },
      i + 1,
      errors,
    );
    if (!parsed) continue;
    const list = keyed[parsed.key] ?? [];
    list.push(parsed.candidate);
    keyed[parsed.key] = list;
  }

  return {
    keyed,
    errors,
    entryCount: Object.values(keyed).reduce((n, list) => n + list.length, 0),
  };
}

function candidateFromRow(
  row: Record<string, unknown>,
  line: number,
  errors: string[],
): { key: string; candidate: Candidate } | null {
  const source = String(row.source ?? row.key ?? '').trim().toLowerCase();
  const written = String(row.written ?? row.target ?? '').trim();
  if (!source || !written) {
    errors.push(`Line ${line}: source and target are required`);
    return null;
  }

  const wordTypeRaw = String(row.wordType ?? row.type ?? 'noun').toLowerCase() as WordType;
  const wordType = WORD_TYPES.has(wordTypeRaw)
    ? wordTypeRaw
    : source.includes(' ')
      ? 'phrase'
      : 'noun';

  let meanings: string[] = [];
  if (Array.isArray(row.meanings)) meanings = row.meanings.map(String);
  else if (typeof row.meaning === 'string' && row.meaning) meanings = [row.meaning];
  else meanings = [source];

  const candidate: Candidate = {
    id: String(row.id ?? `user:${source}:${written}`),
    written,
    reading: row.reading ? String(row.reading) : undefined,
    wordType,
    inflection: row.inflection ? String(row.inflection) : undefined,
    meanings,
    level: row.level ? String(row.level) : undefined,
    isCommon: true,
    isLoanword: false,
    source: 'user',
  };

  return { key: source, candidate };
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === ',') {
      out.push(cur);
      cur = '';
      continue;
    }
    cur += ch;
  }
  out.push(cur);
  return out;
}
