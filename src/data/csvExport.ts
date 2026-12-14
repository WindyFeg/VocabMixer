import type { VocabEntry } from '@/shared/types';

export function exportVocabCsv(entries: VocabEntry[]): string {
  const header = 'source,target,reading,meaning,level';
  const rows = entries.map((e) =>
    [
      csvEscape(e.source),
      csvEscape(e.written),
      csvEscape(e.reading ?? ''),
      csvEscape(e.meanings.join('; ')),
      csvEscape(e.level ?? ''),
    ].join(','),
  );
  return [header, ...rows].join('\n');
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}
