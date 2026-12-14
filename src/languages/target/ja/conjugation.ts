import type { GrammarForm } from '@/shared/types';

const GODAN_MAP: Record<
  string,
  { a: string; i: string; te: string; ta: string }
> = {
  u: { a: 'わ', i: 'い', te: 'って', ta: 'った' },
  ku: { a: 'か', i: 'き', te: 'いて', ta: 'いた' },
  gu: { a: 'が', i: 'ぎ', te: 'いで', ta: 'いだ' },
  su: { a: 'さ', i: 'し', te: 'して', ta: 'した' },
  tsu: { a: 'た', i: 'ち', te: 'って', ta: 'った' },
  nu: { a: 'な', i: 'に', te: 'んで', ta: 'んだ' },
  bu: { a: 'ば', i: 'び', te: 'んで', ta: 'んだ' },
  mu: { a: 'ま', i: 'み', te: 'んで', ta: 'んだ' },
  ru: { a: 'ら', i: 'り', te: 'って', ta: 'った' },
};

const SPECIAL: Record<string, { stem: string; class: string }> = {
  行く: { stem: '行', class: 'v5k-s' },
  いく: { stem: 'い', class: 'v5k-s' },
  する: { stem: '', class: 'vs-i' },
  為る: { stem: '', class: 'vs-i' },
  来る: { stem: '来', class: 'vk' },
  くる: { stem: 'く', class: 'vk' },
  ある: { stem: 'あ', class: 'v5r-i' },
  有る: { stem: 'あ', class: 'v5r-i' },
};

export function conjugateJapanese(
  written: string,
  reading: string | undefined,
  inflection: string | undefined,
  form: GrammarForm | undefined,
): { surface: string; reading?: string; note?: string } {
  if (!form || !inflection) {
    return { surface: written, reading };
  }

  // Adjectives: only い-adj past/neg
  if (inflection === 'adj-i' || inflection === 'adj-ix') {
    return conjugateIAdjective(written, reading, form);
  }
  if (inflection === 'adj-na') {
    return { surface: written, reading, note: undefined };
  }

  const special = SPECIAL[written] ?? (reading ? SPECIAL[reading] : undefined);
  const verbClass = special?.class ?? inflection;
  const surfaceBase = written;
  const readingBase = reading;

  const conjugated = conjugateVerb(surfaceBase, verbClass, form);
  const conjugatedReading =
    readingBase && readingBase !== surfaceBase
      ? conjugateVerb(readingBase, verbClass, form)
      : undefined;

  if (!conjugated) {
    return { surface: written, reading, note: undefined };
  }

  return {
    surface: conjugated,
    reading: conjugatedReading,
    note: conjugationNote(written, form),
  };
}

function conjugateIAdjective(
  written: string,
  reading: string | undefined,
  form: GrammarForm,
): { surface: string; reading?: string; note?: string } {
  if (!written.endsWith('い')) return { surface: written, reading };
  const stem = written.slice(0, -1);
  const readingStem = reading?.endsWith('い') ? reading.slice(0, -1) : reading;

  let ending = 'い';
  if (form.negative && form.tense === 'past') ending = 'くなかった';
  else if (form.negative) ending = 'くない';
  else if (form.tense === 'past') ending = 'かった';

  return {
    surface: stem + ending,
    reading: readingStem ? readingStem + ending : undefined,
    note: conjugationNote(written, form),
  };
}

function conjugateVerb(base: string, verbClass: string, form: GrammarForm): string | null {
  if (verbClass === 'vs-i' || verbClass === 'vs' || verbClass === 'vs-s') {
    return conjugateSuru(form);
  }
  if (verbClass === 'vk') {
    return conjugateKuru(base, form);
  }
  if (verbClass === 'v5k-s') {
    return conjugateIku(base, form);
  }
  if (verbClass === 'v5r-i') {
    return conjugateAru(form);
  }
  if (verbClass === 'v1' || verbClass === 'v1-s') {
    return conjugateIchidan(base, form);
  }
  if (verbClass.startsWith('v5')) {
    return conjugateGodan(base, verbClass, form);
  }
  return null;
}

function conjugateSuru(form: GrammarForm): string {
  if (form.progressive && form.negative && form.tense === 'past') return 'していなかった';
  if (form.progressive && form.negative) return 'していない';
  if (form.progressive && form.tense === 'past') return 'していた';
  if (form.progressive) return 'している';
  if (form.negative && form.tense === 'past') return 'しなかった';
  if (form.negative) return 'しない';
  if (form.tense === 'past') return 'した';
  return 'する';
}

function conjugateKuru(base: string, form: GrammarForm): string {
  // Keep kanji 来 if present
  const kanji = base.includes('来');
  const stem = kanji ? '来' : 'く';
  const ki = kanji ? '来' : 'き';
  const ko = kanji ? '来' : 'こ';

  if (form.progressive && form.negative && form.tense === 'past') return `${ki}ていなかった`;
  if (form.progressive && form.negative) return `${ki}ていない`;
  if (form.progressive && form.tense === 'past') return `${ki}ていた`;
  if (form.progressive) return `${ki}ている`;
  if (form.negative && form.tense === 'past') return `${ko}なかった`;
  if (form.negative) return `${ko}ない`;
  if (form.tense === 'past') return `${ki}た`;
  return `${stem}る`;
}

function conjugateIku(base: string, form: GrammarForm): string {
  const stem = base.endsWith('く') ? base.slice(0, -1) : base.slice(0, -1);
  if (form.progressive && form.negative && form.tense === 'past') return `${stem}っていなかった`;
  if (form.progressive && form.negative) return `${stem}っていない`;
  if (form.progressive && form.tense === 'past') return `${stem}っていた`;
  if (form.progressive) return `${stem}っている`;
  if (form.negative && form.tense === 'past') return `${stem}かなかった`;
  if (form.negative) return `${stem}かない`;
  if (form.tense === 'past') return `${stem}った`;
  return `${stem}く`;
}

function conjugateAru(form: GrammarForm): string {
  if (form.progressive) {
    // ある + progressive is rare; fall back
    if (form.negative && form.tense === 'past') return 'なかった';
    if (form.negative) return 'ない';
    if (form.tense === 'past') return 'あった';
    return 'ある';
  }
  if (form.negative && form.tense === 'past') return 'なかった';
  if (form.negative) return 'ない';
  if (form.tense === 'past') return 'あった';
  return 'ある';
}

function conjugateIchidan(base: string, form: GrammarForm): string | null {
  if (!base.endsWith('る')) return null;
  const stem = base.slice(0, -1);
  if (form.progressive && form.negative && form.tense === 'past') return `${stem}ていなかった`;
  if (form.progressive && form.negative) return `${stem}ていない`;
  if (form.progressive && form.tense === 'past') return `${stem}ていた`;
  if (form.progressive) return `${stem}ている`;
  if (form.negative && form.tense === 'past') return `${stem}なかった`;
  if (form.negative) return `${stem}ない`;
  if (form.tense === 'past') return `${stem}た`;
  return `${stem}る`;
}

function conjugateGodan(base: string, verbClass: string, form: GrammarForm): string | null {
  const endingKey = godanEndingKey(verbClass, base);
  if (!endingKey) return null;
  const map = GODAN_MAP[endingKey];
  if (!map) return null;

  // Japanese verb endings are one kana (two only for つ represented as "tsu" in the map key)
  const stem = base.slice(0, -1);
  if (form.progressive && form.negative && form.tense === 'past') return `${stem}${map.te}いなかった`;
  if (form.progressive && form.negative) return `${stem}${map.te}いない`;
  if (form.progressive && form.tense === 'past') return `${stem}${map.te}いた`;
  if (form.progressive) return `${stem}${map.te}いる`;
  if (form.negative && form.tense === 'past') return `${stem}${map.a}なかった`;
  if (form.negative) return `${stem}${map.a}ない`;
  if (form.tense === 'past') return `${stem}${map.ta}`;
  return base;
}

function godanEndingKey(verbClass: string, base: string): string | null {
  if (verbClass === 'v5u' || verbClass === 'v5u-s') return 'u';
  if (verbClass === 'v5k') return 'ku';
  if (verbClass === 'v5g') return 'gu';
  if (verbClass === 'v5s') return 'su';
  if (verbClass === 'v5t') return 'tsu';
  if (verbClass === 'v5n') return 'nu';
  if (verbClass === 'v5b') return 'bu';
  if (verbClass === 'v5m') return 'mu';
  if (verbClass === 'v5r' || verbClass === 'v5aru') return 'ru';
  // Fallback from surface
  if (base.endsWith('つ')) return 'tsu';
  if (base.endsWith('く')) return 'ku';
  if (base.endsWith('ぐ')) return 'gu';
  if (base.endsWith('す')) return 'su';
  if (base.endsWith('ぬ')) return 'nu';
  if (base.endsWith('ぶ')) return 'bu';
  if (base.endsWith('む')) return 'mu';
  if (base.endsWith('る')) return 'ru';
  if (base.endsWith('う')) return 'u';
  return null;
}

export function conjugationNote(dictionaryForm: string, form: GrammarForm): string {
  const parts: string[] = [];
  if (form.tense === 'past') parts.push('past');
  if (form.negative) parts.push('negative');
  if (form.progressive) parts.push('progressive');
  if (!parts.length) return `dictionary form of ${dictionaryForm}`;
  return `${parts.join(' ')} of ${dictionaryForm}`;
}
