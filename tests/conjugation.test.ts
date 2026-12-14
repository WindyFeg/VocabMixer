import { describe, expect, it } from 'vitest';
import { conjugateJapanese } from '@/languages/target/ja/conjugation';

describe('conjugateJapanese', () => {
  it('conjugates ichidan past negative', () => {
    const result = conjugateJapanese('食べる', 'たべる', 'v1', {
      tense: 'past',
      negative: true,
      progressive: false,
    });
    expect(result.surface).toBe('食べなかった');
    expect(result.reading).toBe('たべなかった');
  });

  it('conjugates godan progressive', () => {
    const result = conjugateJapanese('泳ぐ', 'およぐ', 'v5g', {
      tense: 'present',
      negative: false,
      progressive: true,
    });
    expect(result.surface).toBe('泳いでいる');
    expect(result.reading).toBe('およいでいる');
  });

  it('conjugates 行く past', () => {
    const result = conjugateJapanese('行く', 'いく', 'v5k-s', {
      tense: 'past',
      negative: false,
      progressive: false,
    });
    expect(result.surface).toBe('行った');
  });

  it('conjugates 行く past negative', () => {
    const result = conjugateJapanese('行く', 'いく', 'v5k-s', {
      tense: 'past',
      negative: true,
      progressive: false,
    });
    expect(result.surface).toBe('行かなかった');
  });

  it('conjugates する past', () => {
    const result = conjugateJapanese('する', 'する', 'vs-i', {
      tense: 'past',
      negative: false,
      progressive: false,
    });
    expect(result.surface).toBe('した');
  });

  it('conjugates 来る progressive', () => {
    const result = conjugateJapanese('来る', 'くる', 'vk', {
      tense: 'present',
      negative: false,
      progressive: true,
    });
    expect(result.surface).toBe('来ている');
  });

  it('conjugates i-adjective past', () => {
    const result = conjugateJapanese('大きい', 'おおきい', 'adj-i', {
      tense: 'past',
      negative: false,
      progressive: false,
    });
    expect(result.surface).toBe('大きかった');
  });

  it('falls back for unknown class', () => {
    const result = conjugateJapanese('だ', undefined, 'unknown', {
      tense: 'past',
      negative: false,
      progressive: false,
    });
    expect(result.surface).toBe('だ');
  });
});
