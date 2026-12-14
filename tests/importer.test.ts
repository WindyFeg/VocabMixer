import { describe, expect, it } from 'vitest';
import { parseDictionaryFile } from '@/data/dictionaryImporter';

describe('parseDictionaryFile', () => {
  it('parses CSV', () => {
    const csv = `source,target,reading,meaning,type,inflection,level
eat,食べる,たべる,to eat,verb,v1,N5
look for,探す,さがす,to look for,verb,v5s,N3`;
    const preview = parseDictionaryFile('words.csv', csv);
    expect(preview.entryCount).toBe(2);
    expect(preview.keyed.eat[0].written).toBe('食べる');
    expect(preview.keyed['look for'][0].wordType).toBe('verb');
    expect(preview.errors).toEqual([]);
  });

  it('reports missing columns', () => {
    const preview = parseDictionaryFile('bad.csv', 'foo,bar\n1,2');
    expect(preview.errors[0]).toMatch(/Missing column/);
  });
});
