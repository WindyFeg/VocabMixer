import type { Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
  pairId: 'en-ja',
  enabled: true,
  blockedSites: [],
  percent: 10,
  maxWordsPerPage: 100,
  minGapWords: 3,
  wordTypes: ['noun', 'verb', 'adjective', 'phrase'],
  levels: ['N5', 'N4'],
  includeNonJlptWords: false,
  loanwords: 'preferNative',
  skipNames: true,
  displayStyle: 'furigana',
  highlightStyle: 'dotted',
  highlightColor: '#2a6f97',
  useContextTranslator: true,
  showExamples: true,
};

export async function loadSettings(): Promise<Settings> {
  const stored = await browser.storage.sync.get('settings');
  const raw = stored.settings as Partial<Settings> | undefined;
  if (!raw) return { ...DEFAULT_SETTINGS };
  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    wordTypes: raw.wordTypes ?? DEFAULT_SETTINGS.wordTypes,
    levels: raw.levels ?? DEFAULT_SETTINGS.levels,
    blockedSites: raw.blockedSites ?? [],
  };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await browser.storage.sync.set({ settings });
}

export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  const current = await loadSettings();
  const next = { ...current, ...patch };
  await saveSettings(next);
  return next;
}

export function hostFromUrl(url: string): string | null {
  try {
    return new URL(url).hostname;
  } catch {
    console.error('[VocabMixer] invalid URL for host lookup', url);
    return null;
  }
}

export function isSiteBlocked(settings: Settings, hostname: string): boolean {
  return settings.blockedSites.some(
    (blocked) => hostname === blocked || hostname.endsWith(`.${blocked}`),
  );
}
