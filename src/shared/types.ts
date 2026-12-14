export type WordType = 'noun' | 'verb' | 'adjective' | 'adverb' | 'phrase';
export type DisplayStyle = 'furigana' | 'kanji' | 'kana' | 'romaji';
export type HighlightStyle = 'dotted' | 'underline' | 'background' | 'none';
export type LoanwordPolicy = 'preferNative' | 'allow' | 'exclude';
export type WordClickState = 'japanese' | 'english' | 'popup';

export type GrammarForm = {
  tense: 'present' | 'past';
  negative: boolean;
  progressive: boolean;
};

export type Token = {
  text: string;
  lemma: string;
  start: number;
  end: number;
  wordType: WordType | 'other';
  isName: boolean;
  grammarForm?: GrammarForm;
  /** Index of the first token when this is a multi-word phrase match. */
  phraseLength?: number;
};

export type Candidate = {
  id: string;
  written: string;
  reading?: string;
  wordType: WordType;
  inflection?: string;
  meanings: string[];
  level?: string;
  isCommon: boolean;
  isLoanword: boolean;
  source?: 'bundled' | 'user';
};

export type RenderedWord = {
  html: string;
  plain: string;
  reading?: string;
  romaji?: string;
  conjugationNote?: string;
};

export type CharacterInfo = {
  meanings: string[];
  on: string[];
  kun: string[];
  strokes?: number;
};

export type Settings = {
  pairId: string;
  enabled: boolean;
  blockedSites: string[];
  percent: number;
  maxWordsPerPage: number;
  minGapWords: number;
  wordTypes: WordType[];
  levels: string[];
  includeNonJlptWords: boolean;
  loanwords: LoanwordPolicy;
  skipNames: boolean;
  displayStyle: DisplayStyle;
  highlightStyle: HighlightStyle;
  highlightColor: string;
  useContextTranslator: boolean;
  showExamples: boolean;
};

export type PageStatus =
  | 'running'
  | 'disabled-global'
  | 'disabled-site'
  | 'not-english'
  | 'ready'
  | 'error';

export type VocabEntry = {
  id: string;
  source: string;
  written: string;
  reading?: string;
  meanings: string[];
  level?: string;
  pairId: string;
  savedAt: number;
};

export type DailyStats = {
  date: string;
  shown: number;
  revealed: number;
  popups: number;
  saved: number;
};

export type ExampleSentence = {
  japanese: string;
  english: string;
  license: string;
  owner?: string;
  sourceUrl?: string;
};

export type ImportedDictionary = {
  id: string;
  name: string;
  pairId: string;
  enabled: boolean;
  importedAt: number;
  entryCount: number;
};
