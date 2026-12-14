import { englishSource } from '@/languages/source/en';
import { japaneseTarget } from '@/languages/target/ja';
import type { LanguagePair } from '@/languages/types';
import { getPairMeta, PAIR_META } from '@/languages/pairs-meta';

const IMPLEMENTATIONS: Record<string, Omit<LanguagePair, 'id' | 'label' | 'dataPath'>> = {
  'en-ja': {
    source: englishSource,
    target: japaneseTarget,
  },
};

export function listLanguagePairs(): LanguagePair[] {
  return PAIR_META.map((meta) => {
    const impl = IMPLEMENTATIONS[meta.id];
    return {
      id: meta.id,
      label: meta.label,
      dataPath: meta.dataPath,
      source: impl.source,
      target: impl.target,
    };
  });
}

export function getLanguagePair(id: string): LanguagePair | null {
  const meta = getPairMeta(id);
  if (!meta) return null;
  const impl = IMPLEMENTATIONS[id];
  if (!impl) {
    console.error('[VocabMixer] pair has no implementation', id);
    return null;
  }
  return {
    id: meta.id,
    label: meta.label,
    dataPath: meta.dataPath,
    source: impl.source,
    target: impl.target,
  };
}
