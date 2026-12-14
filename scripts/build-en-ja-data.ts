/**
 * Build public/data/en-ja/{dictionary,characters}.json from JMdict + JLPT + KANJIDIC2.
 * Run: npm run build:data
 */
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  statSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pipeline } from 'node:stream/promises';
import { execFileSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const CACHE = join(__dirname, '.cache');
const OUT = join(ROOT, 'public', 'data', 'en-ja');
const OVERRIDES_PATH = join(__dirname, 'en-ja-overrides.json');

const JMDICT_RELEASE = 'https://api.github.com/repos/scriptin/jmdict-simplified/releases/latest';
const JLPT_BASE =
  'https://raw.githubusercontent.com/stephenmk/yomitan-jlpt-vocab/HEAD/original_data';

type WordType = 'noun' | 'verb' | 'adjective' | 'adverb' | 'phrase';

type Candidate = {
  id: string;
  written: string;
  reading?: string;
  wordType: WordType;
  inflection?: string;
  meanings: string[];
  level?: string;
  isCommon: boolean;
  isLoanword: boolean;
};

type ScoredCandidate = Candidate & { __score: number };

type JMdictWord = {
  id: string;
  kanji: Array<{ common: boolean; text: string; tags: string[] }>;
  kana: Array<{
    common: boolean;
    text: string;
    tags: string[];
    appliesToKanji: string[];
  }>;
  sense: Array<{
    partOfSpeech: string[];
    gloss: Array<{ lang: string; text: string; type?: string | null }>;
    misc: string[];
    appliesToKanji: string[];
    appliesToKana: string[];
  }>;
};

const VERB_TAGS = new Set([
  'v1',
  'v1-s',
  'v5aru',
  'v5b',
  'v5g',
  'v5k',
  'v5k-s',
  'v5m',
  'v5n',
  'v5r',
  'v5r-i',
  'v5s',
  'v5t',
  'v5u',
  'v5u-s',
  'v5uru',
  'vk',
  'vn',
  'vs',
  'vs-c',
  'vs-i',
  'vs-s',
  'vz',
]);

const ADJ_TAGS = new Set(['adj-i', 'adj-ix', 'adj-na', 'adj-no', 'adj-pn', 'adj-t', 'adj-f']);
const ADV_TAGS = new Set(['adv', 'adv-to']);
const NOUN_TAGS = new Set(['n', 'n-adv', 'n-pr', 'n-pref', 'n-suf', 'n-t', 'pn']);

const PLACEHOLDER = /\b(someone|somebody|something|somewhere|somehow|one's|oneself)\b/i;
const KATAKANA_ONLY = /^[\u30A0-\u30FFー・]+$/;
const HAS_KANJI = /[\u4E00-\u9FFF]/;

async function main() {
  mkdirSync(CACHE, { recursive: true });
  mkdirSync(OUT, { recursive: true });

  console.log('[build-data] resolving latest jmdict-simplified release…');
  const assets = await resolveReleaseAssets();
  const jmdictPath = await downloadAsset(assets.jmdict);
  const kanjidicPath = await downloadAsset(assets.kanjidic);

  console.log('[build-data] downloading JLPT CSVs…');
  const jlptById = await loadJlptLevels();

  console.log('[build-data] parsing JMdict…');
  const jmdict = JSON.parse(readFileSync(jmdictPath, 'utf8')) as {
    version: string;
    dictDate: string;
    words: JMdictWord[];
  };

  const lookup = new Map<string, ScoredCandidate[]>();
  let keptWords = 0;

  for (const word of jmdict.words) {
    const level = jlptById.get(word.id);
    const isCommon = word.kanji.some((k) => k.common) || word.kana.some((k) => k.common);
    if (!isCommon && !level) continue;
    keptWords += 1;

    const written = pickWritten(word);
    const reading = pickReading(word, written);
    if (!written) continue;

    const isLoanword = detectLoanword(word, written);

    for (let senseIndex = 0; senseIndex < word.sense.length; senseIndex += 1) {
      const sense = word.sense[senseIndex];
      const wordType = classifyWordType(sense.partOfSpeech);
      if (!wordType) continue;
      const inflection = pickInflection(sense.partOfSpeech);
      const senseMeanings = sense.gloss
        .filter((g) => g.lang === 'eng')
        .map((g) => g.text)
        .filter(Boolean);
      if (!senseMeanings.length) continue;

      for (let glossIndex = 0; glossIndex < senseMeanings.length; glossIndex += 1) {
        const key = normalizeGloss(senseMeanings[glossIndex]);
        if (!key) continue;

        const candidate: Candidate = {
          id: word.id,
          written,
          reading: reading !== written ? reading : undefined,
          wordType: key.includes(' ') ? 'phrase' : wordType,
          inflection,
          meanings: senseMeanings.slice(0, 4),
          level,
          isCommon,
          isLoanword,
        };

        const rankBonus = senseIndex === 0 && glossIndex === 0 ? 1000 : 0;
        pushCandidate(lookup, key, candidate, rankBonus + scoreCandidate(candidate));
      }
    }
  }

  console.log(`[build-data] kept ${keptWords} JMdict words, ${lookup.size} English keys`);

  const overrides = JSON.parse(readFileSync(OVERRIDES_PATH, 'utf8')) as Record<string, Candidate[]>;
  for (const [key, list] of Object.entries(overrides)) {
    lookup.set(
      key.toLowerCase(),
      list.map((c) => ({ ...c, __score: 99999 })),
    );
  }

  const entries: Record<string, Candidate[]> = {};
  for (const [key, list] of lookup) {
    entries[key] = list.slice(0, 5).map(({ __score: _s, ...rest }) => rest);
  }

  console.log('[build-data] parsing KANJIDIC2…');
  const usedKanji = new Set<string>();
  for (const list of Object.values(entries)) {
    for (const c of list) {
      for (const ch of c.written) {
        if (HAS_KANJI.test(ch)) usedKanji.add(ch);
      }
    }
  }

  const kanjidic = JSON.parse(readFileSync(kanjidicPath, 'utf8')) as {
    characters: Array<{
      literal: string;
      readings: { on: string[]; kun: string[] };
      meanings: { en?: string[] };
      strokeCounts?: number[];
      strokeCount?: number | number[];
    }>;
  };

  const characters: Record<
    string,
    { meanings: string[]; on: string[]; kun: string[]; strokes?: number }
  > = {};

  for (const ch of kanjidic.characters) {
    if (!usedKanji.has(ch.literal)) continue;
    const rawStrokes = ch.strokeCounts ?? ch.strokeCount;
    const strokes = Array.isArray(rawStrokes) ? rawStrokes[0] : rawStrokes;
    characters[ch.literal] = {
      meanings: (ch.meanings?.en ?? []).slice(0, 5),
      on: ch.readings?.on ?? [],
      kun: (ch.readings?.kun ?? []).map((k) => k.split('.')[0]),
      strokes,
    };
  }

  const dictionary = {
    pair: 'en-ja',
    version: jmdict.version,
    dictDate: jmdict.dictDate,
    entryCount: Object.keys(entries).length,
    entries,
  };

  const dictPath = join(OUT, 'dictionary.json');
  const charPath = join(OUT, 'characters.json');
  writeFileSync(dictPath, JSON.stringify(dictionary));
  writeFileSync(charPath, JSON.stringify({ pair: 'en-ja', characters }));

  writeFileSync(
    join(OUT, 'ATTRIBUTION.md'),
    `# VocabMixer English→Japanese data

Built from:

- **JMdict** (EDRDG) via [jmdict-simplified](https://github.com/scriptin/jmdict-simplified) — CC BY-SA 4.0
- **KANJIDIC2** (EDRDG) via jmdict-simplified — CC BY-SA 4.0
- **JLPT level tags** from [yomitan-jlpt-vocab](https://github.com/stephenmk/yomitan-jlpt-vocab), sourced from Jonathan Waller's JLPT Resources — CC BY / CC BY-SA 4.0

Dictionary version: ${jmdict.version}
Dictionary date: ${jmdict.dictDate}
English keys: ${dictionary.entryCount}
Kanji characters: ${Object.keys(characters).length}
`,
  );

  const dictMb = (statSync(dictPath).size / 1e6).toFixed(2);
  const charMb = (statSync(charPath).size / 1e6).toFixed(2);
  console.log(`[build-data] wrote dictionary.json (${dictMb} MB), characters.json (${charMb} MB)`);
  spotCheck(entries);
}

function pushCandidate(
  lookup: Map<string, ScoredCandidate[]>,
  key: string,
  candidate: Candidate,
  score: number,
) {
  const list = lookup.get(key) ?? [];
  const existing = list.findIndex((c) => c.id === candidate.id && c.written === candidate.written);
  if (existing >= 0) {
    if (score > list[existing].__score || candidate.meanings.length > list[existing].meanings.length) {
      list[existing] = { ...candidate, __score: Math.max(score, list[existing].__score) };
    }
    list.sort((a, b) => b.__score - a.__score);
    lookup.set(key, list);
    return;
  }
  list.push({ ...candidate, __score: score });
  list.sort((a, b) => b.__score - a.__score);
  lookup.set(key, list.slice(0, 8));
}

function scoreCandidate(c: Candidate): number {
  let s = 0;
  if (c.isCommon) s += 100;
  if (c.level === 'N5') s += 50;
  else if (c.level === 'N4') s += 40;
  else if (c.level === 'N3') s += 30;
  else if (c.level === 'N2') s += 20;
  else if (c.level === 'N1') s += 10;
  if (!c.isLoanword) s += 15;
  if (HAS_KANJI.test(c.written)) s += 5;
  return s;
}

function classifyWordType(pos: string[]): WordType | null {
  if (pos.some((p) => VERB_TAGS.has(p))) return 'verb';
  if (pos.some((p) => ADJ_TAGS.has(p))) return 'adjective';
  if (pos.some((p) => ADV_TAGS.has(p))) return 'adverb';
  if (pos.some((p) => NOUN_TAGS.has(p))) return 'noun';
  return null;
}

function pickInflection(pos: string[]): string | undefined {
  return pos.find(
    (p) => VERB_TAGS.has(p) || p === 'adj-i' || p === 'adj-ix' || p === 'adj-na',
  );
}

function pickWritten(word: JMdictWord): string {
  const commonKanji = word.kanji.find((k) => k.common);
  if (commonKanji) return commonKanji.text;
  if (word.kanji[0]) return word.kanji[0].text;
  const commonKana = word.kana.find((k) => k.common);
  if (commonKana) return commonKana.text;
  return word.kana[0]?.text ?? '';
}

function pickReading(word: JMdictWord, written: string): string {
  const matching = word.kana.find(
    (k) => k.appliesToKanji.includes('*') || k.appliesToKanji.includes(written),
  );
  if (matching) return matching.text;
  const common = word.kana.find((k) => k.common);
  if (common) return common.text;
  return word.kana[0]?.text ?? written;
}

function detectLoanword(word: JMdictWord, written: string): boolean {
  if (KATAKANA_ONLY.test(written)) return true;
  if (!word.kanji.length && word.kana.some((k) => KATAKANA_ONLY.test(k.text))) return true;
  return false;
}

function normalizeGloss(raw: string): string | null {
  let text = raw.trim().toLowerCase();
  text = text.replace(/\([^)]*\)/g, ' ');
  text = text.replace(/\[[^\]]*\]/g, ' ');
  text = text.replace(/^to\s+/, '');
  text = text.replace(/^(a|an|the)\s+/, '');
  text = text.replace(/[.;!?:,]/g, ' ');
  text = text.replace(/\s+/g, ' ').trim();
  if (!text) return null;
  if (PLACEHOLDER.test(text)) return null;
  const words = text.split(' ');
  if (words.length > 4) return null;
  if (words.some((w) => w.length > 24)) return null;
  if (words.length === 1 && words[0].length < 2) return null;
  return text;
}

async function resolveReleaseAssets() {
  const res = await fetch(JMDICT_RELEASE, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'VocabMixer-build' },
  });
  if (!res.ok) throw new Error(`GitHub release fetch failed: ${res.status}`);
  const data = (await res.json()) as {
    tag_name: string;
    assets: Array<{ name: string; browser_download_url: string }>;
  };

  const jmdict = data.assets.find(
    (a) =>
      a.name.startsWith('jmdict-eng-') &&
      a.name.endsWith('.json.zip') &&
      !a.name.includes('common') &&
      !a.name.includes('examples'),
  );
  const kanjidic = data.assets.find(
    (a) => a.name.startsWith('kanjidic2-en-') && a.name.endsWith('.json.zip'),
  );
  if (!jmdict || !kanjidic) {
    throw new Error(`Missing assets in release ${data.tag_name}`);
  }
  return { jmdict, kanjidic, tag: data.tag_name };
}

async function downloadAsset(asset: { name: string; browser_download_url: string }) {
  const zipPath = join(CACHE, asset.name);
  if (!existsSync(zipPath)) {
    console.log(`[build-data] downloading ${asset.name}…`);
    const res = await fetch(asset.browser_download_url, {
      headers: { 'User-Agent': 'VocabMixer-build' },
    });
    if (!res.ok || !res.body) throw new Error(`Download failed: ${asset.name}`);
    await pipeline(res.body as unknown as NodeJS.ReadableStream, createWriteStream(zipPath));
  }

  const existing = findCachedJson(asset.name);
  if (existing) return existing;

  console.log(`[build-data] unzipping ${asset.name}…`);
  execFileSync('unzip', ['-o', zipPath, '-d', CACHE], { stdio: 'inherit' });
  const found = findCachedJson(asset.name);
  if (!found) throw new Error(`Could not find extracted JSON for ${asset.name}`);
  return found;
}

function findCachedJson(zipName: string): string | null {
  const exact = join(CACHE, zipName.replace(/\.zip$/, ''));
  if (existsSync(exact) && exact.endsWith('.json')) return exact;

  // Archives may drop the +timestamp suffix: jmdict-eng-3.6.2+....json.zip → jmdict-eng-3.6.2.json
  const stem = zipName.replace(/\.json\.zip$/, '').split('+')[0];
  for (const name of readdirSync(CACHE)) {
    if (!name.endsWith('.json')) continue;
    if (name === `${stem}.json` || name.startsWith(`${stem}+`) || name.startsWith(stem)) {
      return join(CACHE, name);
    }
  }
  return null;
}

async function loadJlptLevels(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  for (const level of ['n5', 'n4', 'n3', 'n2', 'n1']) {
    const url = `${JLPT_BASE}/${level}.csv`;
    const path = join(CACHE, `jlpt-${level}.csv`);
    if (!existsSync(path)) {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`JLPT download failed: ${level}`);
      writeFileSync(path, await res.text());
    }
    const text = readFileSync(path, 'utf8');
    const lines = text.split(/\r?\n/);
    for (let i = 1; i < lines.length; i += 1) {
      const line = lines[i].trim();
      if (!line) continue;
      const seq = line.split(',')[0];
      if (!seq) continue;
      const tag = level.toUpperCase();
      const existing = map.get(seq);
      if (!existing || Number(existing.slice(1)) > Number(tag.slice(1))) {
        map.set(seq, tag);
      }
    }
  }
  console.log(`[build-data] JLPT ids: ${map.size}`);
  return map;
}

function spotCheck(entries: Record<string, Candidate[]>) {
  const samples = [
    'school',
    'eat',
    'go',
    'water',
    'book',
    'friend',
    'look for',
    'beautiful',
    'computer',
    'house',
  ];
  console.log('[build-data] spot-check:');
  for (const key of samples) {
    const list = entries[key];
    if (!list?.length) {
      console.log(`  ${key}: MISSING`);
      continue;
    }
    const top = list[0];
    console.log(
      `  ${key} → ${top.written}${top.reading ? ` (${top.reading})` : ''} [${top.level ?? '-'}] ${top.wordType}`,
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
