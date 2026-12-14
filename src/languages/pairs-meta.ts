export type PairMeta = {
  id: string;
  label: string;
  dataPath: string;
  sourceCode: string;
  targetCode: string;
};

export const PAIR_META: PairMeta[] = [
  {
    id: 'en-ja',
    label: 'English → Japanese',
    dataPath: 'data/en-ja',
    sourceCode: 'en',
    targetCode: 'ja',
  },
];

export function getPairMeta(id: string): PairMeta | null {
  const pair = PAIR_META.find((p) => p.id === id);
  if (!pair) {
    console.error('[VocabMixer] unknown language pair', id);
    return null;
  }
  return pair;
}
