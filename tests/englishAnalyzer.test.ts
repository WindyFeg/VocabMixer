import { describe, expect, it } from 'vitest';
import { englishSource } from '@/languages/source/en';

describe('englishSource.analyze', () => {
  it('detects past negative go', () => {
    const tokens = englishSource.analyze('I did not go to school.');
    const go = tokens.find((t) => t.lemma === 'go' || t.text.toLowerCase() === 'go');
    expect(go).toBeTruthy();
    expect(go?.wordType).toBe('verb');
    expect(go?.grammarForm?.tense).toBe('past');
    expect(go?.grammarForm?.negative).toBe(true);
  });

  it('marks nouns', () => {
    const tokens = englishSource.analyze('The school is far from home.');
    const school = tokens.find((t) => t.lemma === 'school');
    expect(school?.wordType).toBe('noun');
  });
});
