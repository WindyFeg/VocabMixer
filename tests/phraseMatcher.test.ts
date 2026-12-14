import { describe, expect, it } from 'vitest';
import { applyPhraseMatches } from '@/data/phraseMatcher';
import type { Token } from '@/shared/types';

function tok(lemma: string, start: number): Token {
  return {
    text: lemma,
    lemma,
    start,
    end: start + lemma.length,
    wordType: 'noun',
    isName: false,
  };
}

describe('applyPhraseMatches', () => {
  it('matches longest phrase', () => {
    const tokens = [tok('look', 0), tok('for', 5), tok('school', 9)];
    const phrases = new Set(['look for']);
    const result = applyPhraseMatches(tokens, (k) => phrases.has(k));
    expect(result[0].lemma).toBe('look for');
    expect(result[0].phraseLength).toBe(2);
    expect(result[1].wordType).toBe('other');
  });
});
