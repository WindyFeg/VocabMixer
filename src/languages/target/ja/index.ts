import { toRomaji } from 'wanakana';
import type { Candidate, DisplayStyle, GrammarForm, RenderedWord } from '@/shared/types';
import type { TargetLanguage } from '@/languages/types';
import { conjugateJapanese } from './conjugation';
import { buildFuriganaHtml } from './furigana';

export const japaneseTarget: TargetLanguage = {
  code: 'ja',
  ttsLang: 'ja-JP',
  displayStyles: ['furigana', 'kanji', 'kana', 'romaji'],
  render(candidate: Candidate, form: GrammarForm | undefined, style: DisplayStyle): RenderedWord {
    const conjugated = conjugateJapanese(
      candidate.written,
      candidate.reading,
      candidate.inflection,
      form,
    );
    const surface = conjugated.surface;
    const reading = conjugated.reading ?? candidate.reading;
    const romaji = reading ? toRomaji(reading) : toRomaji(surface);

    if (style === 'kanji') {
      return {
        html: escapeHtml(surface),
        plain: surface,
        reading,
        romaji,
        conjugationNote: conjugated.note,
      };
    }
    if (style === 'kana') {
      const kana = reading ?? surface;
      return {
        html: escapeHtml(kana),
        plain: kana,
        reading,
        romaji,
        conjugationNote: conjugated.note,
      };
    }
    if (style === 'romaji') {
      return {
        html: escapeHtml(romaji),
        plain: romaji,
        reading,
        romaji,
        conjugationNote: conjugated.note,
      };
    }

    // furigana
    return {
      html: buildFuriganaHtml(surface, reading),
      plain: surface,
      reading,
      romaji,
      conjugationNote: conjugated.note,
    };
  },
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
