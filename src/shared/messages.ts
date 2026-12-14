import type {
  Candidate,
  CharacterInfo,
  DailyStats,
  ExampleSentence,
  GrammarForm,
  ImportedDictionary,
  PageStatus,
  Settings,
  VocabEntry,
} from './types';

export type Message =
  | { type: 'LOOKUP_CANDIDATES'; keys: string[]; pairId: string }
  | { type: 'LIST_PHRASE_KEYS'; pairId: string }
  | { type: 'RESOLVE_SENSES'; sentence: string; picks: SensePickRequest[] }
  | { type: 'GET_CHARACTERS'; chars: string[] }
  | { type: 'GET_EXAMPLE'; written: string; reading?: string }
  | { type: 'SPEAK'; text: string; lang: string }
  | { type: 'SAVE_VOCAB'; entry: Omit<VocabEntry, 'savedAt'> }
  | { type: 'MARK_KNOWN'; source: string; pairId: string }
  | { type: 'GET_KNOWN'; pairId: string }
  | { type: 'GET_VOCAB'; pairId: string }
  | { type: 'REMOVE_VOCAB'; id: string }
  | { type: 'REMOVE_KNOWN'; source: string; pairId: string }
  | { type: 'INCREMENT_STATS'; field: keyof Omit<DailyStats, 'date'>; amount?: number }
  | { type: 'GET_STATS' }
  | { type: 'GET_SETTINGS' }
  | { type: 'SAVE_SETTINGS'; settings: Settings }
  | { type: 'GET_TRANSLATOR_STATUS' }
  | { type: 'DOWNLOAD_TRANSLATOR' }
  | { type: 'LIST_IMPORTS' }
  | { type: 'IMPORT_DICTIONARY'; name: string; pairId: string; keyed: Record<string, Candidate[]> }
  | { type: 'SET_IMPORT_ENABLED'; id: string; enabled: boolean }
  | { type: 'DELETE_IMPORT'; id: string }
  | { type: 'CONTENT_STATUS'; status: PageStatus; replacedCount: number }
  | { type: 'POPUP_COMMAND'; command: 'reroll' | 'show-originals' | 'get-status' | 'toggle-site' }
  | { type: 'OFFSCREEN_TRANSLATE'; text: string; sourceLanguage: string; targetLanguage: string }
  | {
      type: 'OFFSCREEN_AVAILABILITY';
      sourceLanguage: string;
      targetLanguage: string;
    };

export type SensePickRequest = {
  key: string;
  candidates: Candidate[];
  grammarForm?: GrammarForm;
};

export type SensePickResult = {
  key: string;
  candidate: Candidate | null;
  skipped: boolean;
};

export type MessageResponseMap = {
  LOOKUP_CANDIDATES: { results: Record<string, Candidate[]> };
  LIST_PHRASE_KEYS: { keys: string[] };
  RESOLVE_SENSES: { results: SensePickResult[] };
  GET_CHARACTERS: { characters: Record<string, CharacterInfo> };
  GET_EXAMPLE: { example: ExampleSentence | null };
  SPEAK: { ok: boolean };
  SAVE_VOCAB: { ok: boolean };
  MARK_KNOWN: { ok: boolean };
  GET_KNOWN: { known: string[] };
  GET_VOCAB: { entries: VocabEntry[] };
  REMOVE_VOCAB: { ok: boolean };
  REMOVE_KNOWN: { ok: boolean };
  INCREMENT_STATS: { ok: boolean };
  GET_STATS: { stats: DailyStats[] };
  GET_SETTINGS: { settings: Settings };
  SAVE_SETTINGS: { settings: Settings };
  GET_TRANSLATOR_STATUS: {
    availability: 'available' | 'downloadable' | 'downloading' | 'unavailable' | 'unsupported';
  };
  DOWNLOAD_TRANSLATOR: {
    availability: 'available' | 'downloadable' | 'downloading' | 'unavailable' | 'unsupported';
  };
  LIST_IMPORTS: { imports: ImportedDictionary[] };
  IMPORT_DICTIONARY: { import: ImportedDictionary; entryCount: number };
  SET_IMPORT_ENABLED: { ok: boolean };
  DELETE_IMPORT: { ok: boolean };
  CONTENT_STATUS: { ok: boolean };
  POPUP_COMMAND: {
    status?: PageStatus;
    replacedCount?: number;
    ok?: boolean;
  };
  OFFSCREEN_TRANSLATE: { text: string | null; error?: string };
  OFFSCREEN_AVAILABILITY: {
    availability: 'available' | 'downloadable' | 'downloading' | 'unavailable' | 'unsupported';
  };
};

export async function sendMessage<T extends Message['type']>(
  message: Extract<Message, { type: T }>,
): Promise<MessageResponseMap[T]> {
  return browser.runtime.sendMessage(message) as Promise<MessageResponseMap[T]>;
}
