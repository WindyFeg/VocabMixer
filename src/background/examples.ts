import type { ExampleSentence } from '@/shared/types';
import { getDb } from '@/data/dictionaryStore';

export async function getExample(
  written: string,
  reading?: string,
): Promise<ExampleSentence | null> {
  const db = await getDb();
  const cacheKey = written;
  const cached = await db.get('examples', cacheKey);
  if (cached && Date.now() - cached.cachedAt < 1000 * 60 * 60 * 24 * 30) {
    return {
      japanese: cached.japanese,
      english: cached.english,
      license: cached.license,
      owner: cached.owner,
      sourceUrl: cached.sourceUrl,
    };
  }

  const query = encodeURIComponent(written);
  const url = `https://api.tatoeba.org/v1/sentences?lang=jpn&q=${query}&trans:lang=eng&sort=relevance&limit=1`;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      data: Array<{
        id: number;
        text: string;
        license: string;
        owner?: string;
        translations?: Array<Array<{ text: string; lang: string }> | { text: string; lang: string }>;
      }>;
    };
    const sentence = data.data?.[0];
    if (!sentence) return null;

    let english = '';
    for (const group of sentence.translations ?? []) {
      const list = Array.isArray(group) ? group : [group];
      const eng = list.find((t) => t.lang === 'eng' || !('lang' in t));
      if (eng?.text) {
        english = eng.text;
        break;
      }
    }
    // Flattened translations sometimes
    if (!english && Array.isArray(sentence.translations)) {
      for (const group of sentence.translations) {
        if (Array.isArray(group)) {
          for (const t of group) {
            if (t.text) {
              english = t.text;
              break;
            }
          }
        } else if (group && typeof group === 'object' && 'text' in group) {
          english = (group as { text: string }).text;
        }
        if (english) break;
      }
    }

    const example: ExampleSentence = {
      japanese: sentence.text,
      english: english || '(no English translation)',
      license: sentence.license || 'CC BY 2.0 FR',
      owner: sentence.owner,
      sourceUrl: `https://tatoeba.org/sentences/show/${sentence.id}`,
    };

    await db.put('examples', { key: cacheKey, ...example, cachedAt: Date.now() });
    void reading;
    return example;
  } catch (err) {
    console.error('[VocabMixer] Tatoeba fetch failed', err);
    return null;
  }
}
