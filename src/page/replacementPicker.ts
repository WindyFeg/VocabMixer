import type { Candidate, Settings, Token } from '@/shared/types';

export type Pick = {
  tokenIndex: number;
  key: string;
  token: Token;
  candidates: Candidate[];
};

export type PagePickState = {
  replacedCount: number;
  chosenKeys: Map<string, Candidate[]>;
};

export function createPagePickState(): PagePickState {
  return { replacedCount: 0, chosenKeys: new Map() };
}

export function pickReplacements(
  tokens: Token[],
  lookup: Record<string, Candidate[]>,
  settings: Settings,
  state: PagePickState,
  known: Set<string>,
  random: () => number = Math.random,
): Pick[] {
  if (state.replacedCount >= settings.maxWordsPerPage) return [];

  const eligibleIndexes: number[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token.phraseLength === 0) continue;
    if (token.wordType === 'other') continue;
    if (!settings.wordTypes.includes(token.wordType as never) && token.wordType !== 'phrase') {
      // phrases allowed if phrase type enabled
      if (!(token.wordType === 'phrase' && settings.wordTypes.includes('phrase'))) continue;
    }
    if (token.wordType === 'phrase' && !settings.wordTypes.includes('phrase')) continue;
    if (settings.skipNames && token.isName) continue;
    if (known.has(token.lemma)) continue;

    const candidates = filterCandidates(lookup[token.lemma] ?? [], settings);
    if (!candidates.length) continue;
    eligibleIndexes.push(i);
  }

  const wordCount = tokens.filter((t) => t.wordType !== 'other').length;
  const budgetFloat = (wordCount * settings.percent) / 100;
  const budget =
    Math.floor(budgetFloat) + (random() < budgetFloat - Math.floor(budgetFloat) ? 1 : 0);
  const remaining = Math.max(0, settings.maxWordsPerPage - state.replacedCount);
  const target = Math.min(budget, remaining, eligibleIndexes.length);
  if (target <= 0) return [];

  const picks: Pick[] = [];
  const usedIndexes = new Set<number>();

  // Prefer keys already chosen on the page
  for (const i of eligibleIndexes) {
    const key = tokens[i].lemma;
    if (!state.chosenKeys.has(key)) continue;
    if (!respectsGap(i, usedIndexes, tokens, settings.minGapWords)) continue;
    picks.push({
      tokenIndex: i,
      key,
      token: tokens[i],
      candidates: state.chosenKeys.get(key)!,
    });
    usedIndexes.add(i);
    if (picks.length >= target) break;
  }

  // Random new keys
  const remainingIndexes = eligibleIndexes.filter((i) => !usedIndexes.has(i));
  shuffleInPlace(remainingIndexes, random);

  for (const i of remainingIndexes) {
    if (picks.length >= target) break;
    if (!respectsGap(i, usedIndexes, tokens, settings.minGapWords)) continue;
    const key = tokens[i].lemma;
    const candidates = filterCandidates(lookup[key] ?? [], settings);
    if (!candidates.length) continue;

    // If preferNative and first is loanword but a native exists, reorder
    const ordered = orderByLoanwordPolicy(candidates, settings);
    state.chosenKeys.set(key, ordered);
    picks.push({ tokenIndex: i, key, token: tokens[i], candidates: ordered });
    usedIndexes.add(i);
  }

  // Also replace every other occurrence of chosen keys in this block
  const chosenInBlock = new Set(picks.map((p) => p.key));
  for (const i of eligibleIndexes) {
    if (usedIndexes.has(i)) continue;
    const key = tokens[i].lemma;
    if (!chosenInBlock.has(key) && !state.chosenKeys.has(key)) continue;
    if (!chosenInBlock.has(key) && state.chosenKeys.has(key)) {
      // only expand keys picked this round or already page-chosen when budget allows
    }
    if (!chosenInBlock.has(key)) continue;
    if (!respectsGap(i, usedIndexes, tokens, settings.minGapWords)) continue;
    if (picks.length + state.replacedCount >= settings.maxWordsPerPage) break;
    picks.push({
      tokenIndex: i,
      key,
      token: tokens[i],
      candidates: state.chosenKeys.get(key)!,
    });
    usedIndexes.add(i);
  }

  picks.sort((a, b) => a.token.start - b.token.start);
  return picks;
}

function filterCandidates(list: Candidate[], settings: Settings): Candidate[] {
  return list.filter((c) => {
    if (!settings.wordTypes.includes(c.wordType) && c.wordType !== 'phrase') return false;
    if (c.wordType === 'phrase' && !settings.wordTypes.includes('phrase')) return false;
    if (settings.loanwords === 'exclude' && c.isLoanword) return false;
    if (!settings.includeNonJlptWords) {
      if (!c.level || !settings.levels.includes(c.level)) return false;
    } else if (c.level && settings.levels.length && !settings.levels.includes(c.level)) {
      // still allow non-JLPT when includeNonJlptWords; filter leveled words outside selection
      return false;
    }
    return true;
  });
}

function orderByLoanwordPolicy(candidates: Candidate[], settings: Settings): Candidate[] {
  if (settings.loanwords !== 'preferNative') return [...candidates];
  const native = candidates.filter((c) => !c.isLoanword);
  const loan = candidates.filter((c) => c.isLoanword);
  return [...native, ...loan];
}

function respectsGap(
  index: number,
  used: Set<number>,
  tokens: Token[],
  minGap: number,
): boolean {
  for (const u of used) {
    if (Math.abs(index - u) <= minGap) return false;
  }
  void tokens;
  return true;
}

function shuffleInPlace<T>(arr: T[], random: () => number) {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

export function registerPickCount(state: PagePickState, count: number) {
  state.replacedCount += count;
}
