import { describe, expect, it } from 'vitest';
import {
  createPagePickState,
  pickReplacements,
  registerPickCount,
} from '@/page/replacementPicker';
import type { Candidate, Settings, Token } from '@/shared/types';
import { DEFAULT_SETTINGS } from '@/shared/settings';

function tok(lemma: string, index: number, wordType: Token['wordType'] = 'noun'): Token {
  return {
    text: lemma,
    lemma,
    start: index * 10,
    end: index * 10 + lemma.length,
    wordType,
    isName: false,
  };
}

const school: Candidate = {
  id: '1',
  written: '学校',
  reading: 'がっこう',
  wordType: 'noun',
  meanings: ['school'],
  level: 'N5',
  isCommon: true,
  isLoanword: false,
};

describe('pickReplacements', () => {
  it('respects percent budget with seeded random', () => {
    const tokens = Array.from({ length: 20 }, (_, i) => tok(`w${i}`, i));
    const lookup: Record<string, Candidate[]> = {};
    for (const t of tokens) lookup[t.lemma] = [{ ...school, written: t.lemma }];

    const settings: Settings = {
      ...DEFAULT_SETTINGS,
      percent: 10,
      maxWordsPerPage: 100,
      minGapWords: 0,
      levels: ['N5'],
    };
    const state = createPagePickState();
    const picks = pickReplacements(tokens, lookup, settings, state, new Set(), () => 0.9);
    expect(picks.length).toBeGreaterThan(0);
    expect(picks.length).toBeLessThanOrEqual(3);
    registerPickCount(state, picks.length);
    expect(state.replacedCount).toBe(picks.length);
  });

  it('skips known words', () => {
    const tokens = [tok('school', 0), tok('book', 1)];
    const lookup = {
      school: [school],
      book: [{ ...school, id: '2', written: '本', reading: 'ほん', meanings: ['book'] }],
    };
    const settings: Settings = { ...DEFAULT_SETTINGS, percent: 100, minGapWords: 0 };
    const picks = pickReplacements(
      tokens,
      lookup,
      settings,
      createPagePickState(),
      new Set(['school']),
      () => 0,
    );
    expect(picks.every((p) => p.key !== 'school')).toBe(true);
  });
});
