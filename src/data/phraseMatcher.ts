import type { Candidate, Token } from '@/shared/types';

type TrieNode = {
  kids: Map<string, TrieNode>;
  end?: boolean;
};

/**
 * Longest-match phrase overlay on analyzed tokens (max 4 lemmas).
 * Mutates tokens: marks phrase spans via phraseLength on the first token.
 */
export function applyPhraseMatches(
  tokens: Token[],
  hasPhrase: (key: string) => boolean,
): Token[] {
  const result = tokens.map((t) => ({ ...t }));
  let i = 0;
  while (i < result.length) {
    let matchedLen = 0;
    let matchedKey = '';
    const max = Math.min(4, result.length - i);
    for (let len = max; len >= 2; len -= 1) {
      const key = result
        .slice(i, i + len)
        .map((t) => t.lemma)
        .join(' ');
      if (hasPhrase(key)) {
        matchedLen = len;
        matchedKey = key;
        break;
      }
    }
    if (matchedLen > 0) {
      result[i].lemma = matchedKey;
      result[i].phraseLength = matchedLen;
      result[i].wordType = 'phrase';
      result[i].end = result[i + matchedLen - 1].end;
      result[i].text = result
        .slice(i, i + matchedLen)
        .map((t) => t.text)
        .join(' ');
      // Clear covered tokens so picker skips them
      for (let j = 1; j < matchedLen; j += 1) {
        result[i + j].wordType = 'other';
        result[i + j].phraseLength = 0;
      }
      i += matchedLen;
      continue;
    }
    i += 1;
  }
  return result;
}

export function buildPhraseSet(entries: Record<string, Candidate[]>): Set<string> {
  const set = new Set<string>();
  for (const key of Object.keys(entries)) {
    if (key.includes(' ')) set.add(key);
  }
  return set;
}

export function buildPhraseTrie(phrases: Iterable<string>): TrieNode {
  const root: TrieNode = { kids: new Map() };
  for (const phrase of phrases) {
    const parts = phrase.split(' ');
    let node = root;
    for (const part of parts) {
      let next = node.kids.get(part);
      if (!next) {
        next = { kids: new Map() };
        node.kids.set(part, next);
      }
      node = next;
    }
    node.end = true;
  }
  return root;
}
