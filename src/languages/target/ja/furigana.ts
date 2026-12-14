const KANJI = /[\u4E00-\u9FFF々〆ヵヶ]/;
const KANA = /[\u3040-\u30FF]/;

/**
 * Build ruby HTML with furigana only over the kanji portion.
 * Example: written=食べる, reading=たべる, surface=食べた → 食<rt>た</rt>べた
 */
export function buildFuriganaHtml(surface: string, reading: string | undefined): string {
  if (!reading) return escapeHtml(surface);
  if (!KANJI.test(surface)) return escapeHtml(surface);
  if (surface === reading) return escapeHtml(surface);

  const aligned = alignKanjiReading(surface, reading);
  if (!aligned) {
    return `<ruby>${escapeHtml(surface)}<rt>${escapeHtml(reading)}</rt></ruby>`;
  }

  return aligned
    .map((part) => {
      if (part.reading) {
        return `<ruby>${escapeHtml(part.text)}<rt>${escapeHtml(part.reading)}</rt></ruby>`;
      }
      return escapeHtml(part.text);
    })
    .join('');
}

type RubyPart = { text: string; reading?: string };

function alignKanjiReading(surface: string, reading: string): RubyPart[] | null {
  // Match trailing kana in surface to the end of reading, then leading.
  let surf = surface;
  let read = reading;
  const parts: RubyPart[] = [];

  // Trailing kana
  let trailing = '';
  while (surf.length && KANA.test(surf[surf.length - 1])) {
    trailing = surf[surf.length - 1] + trailing;
    surf = surf.slice(0, -1);
  }
  if (trailing) {
    if (!read.endsWith(trailing)) return null;
    read = read.slice(0, -trailing.length);
  }

  // Leading kana
  let leading = '';
  while (surf.length && KANA.test(surf[0])) {
    leading += surf[0];
    surf = surf.slice(1);
  }
  if (leading) {
    if (!read.startsWith(leading)) return null;
    read = read.slice(leading.length);
  }

  if (leading) parts.push({ text: leading });
  if (surf) parts.push({ text: surf, reading: read || undefined });
  if (trailing) parts.push({ text: trailing });
  return parts;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
