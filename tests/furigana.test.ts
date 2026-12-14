import { describe, expect, it } from 'vitest';
import { buildFuriganaHtml } from '@/languages/target/ja/furigana';

describe('buildFuriganaHtml', () => {
  it('puts reading only over kanji stem', () => {
    const html = buildFuriganaHtml('食べた', 'たべた');
    expect(html).toContain('<ruby>食<rt>た</rt></ruby>');
    expect(html).toContain('べた');
  });

  it('wraps whole word when alignment fails', () => {
    const html = buildFuriganaHtml('学校', 'がっこう');
    expect(html).toBe('<ruby>学校<rt>がっこう</rt></ruby>');
  });

  it('returns plain text without reading', () => {
    expect(buildFuriganaHtml('学校', undefined)).toBe('学校');
  });
});
