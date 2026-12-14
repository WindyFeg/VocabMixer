import {
  deleteImport,
  getCharacters,
  importDictionaryKeyed,
  listImports,
  listPhraseKeys,
  lookupCandidates,
  seedDictionaryIfNeeded,
  setImportEnabled,
} from '@/data/dictionaryStore';
import { getStats, incrementStat } from '@/data/statsStore';
import {
  listKnown,
  listVocab,
  markKnown,
  removeKnown,
  removeVocab,
  saveVocab,
} from '@/data/vocabularyStore';
import { getExample } from '@/background/examples';
import { sendToOffscreen } from '@/background/offscreen';
import { resolveSensePicks } from '@/background/sensePicker';
import { getPairMeta } from '@/languages/pairs-meta';
import type { Message } from '@/shared/messages';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '@/shared/settings';

export default defineBackground(() => {
  void bootstrap();

  browser.runtime.onInstalled.addListener((details) => {
    void bootstrap();
    if (details.reason === 'install') {
      void browser.runtime.openOptionsPage();
    }
  });

  browser.commands.onCommand.addListener((command) => {
    void relayCommandToActiveTab(
      command === 'show-originals' ? 'show-originals' : 'toggle-site',
    );
  });

  browser.runtime.onMessage.addListener((message: Message) => {
    return handleMessage(message);
  });
});

async function bootstrap() {
  const settings = await loadSettings();
  const pair = getPairMeta(settings.pairId) ?? getPairMeta('en-ja');
  if (!pair) return;
  await seedDictionaryIfNeeded(pair.id, pair.dataPath);
}

async function handleMessage(message: Message): Promise<unknown> {
  switch (message.type) {
    case 'GET_SETTINGS':
      return { settings: await loadSettings() };

    case 'SAVE_SETTINGS':
      await saveSettings(message.settings);
      return { settings: message.settings };

    case 'LOOKUP_CANDIDATES':
      return { results: await lookupCandidates(message.keys, message.pairId) };

    case 'LIST_PHRASE_KEYS':
      return { keys: await listPhraseKeys() };

    case 'RESOLVE_SENSES':
      return { results: await resolveSensePicks(message.sentence, message.picks) };

    case 'GET_CHARACTERS':
      return { characters: await getCharacters(message.chars) };

    case 'GET_EXAMPLE':
      return { example: await getExample(message.written, message.reading) };

    case 'SPEAK':
      return speak(message.text, message.lang);

    case 'SAVE_VOCAB':
      await saveVocab(message.entry);
      return { ok: true };

    case 'MARK_KNOWN':
      await markKnown(message.source, message.pairId);
      return { ok: true };

    case 'GET_KNOWN':
      return { known: await listKnown(message.pairId) };

    case 'GET_VOCAB':
      return { entries: await listVocab(message.pairId) };

    case 'REMOVE_VOCAB':
      await removeVocab(message.id);
      return { ok: true };

    case 'REMOVE_KNOWN':
      await removeKnown(message.source, message.pairId);
      return { ok: true };

    case 'INCREMENT_STATS':
      await incrementStat(message.field, message.amount ?? 1);
      return { ok: true };

    case 'GET_STATS':
      return { stats: await getStats(30) };

    case 'GET_TRANSLATOR_STATUS':
      return sendToOffscreen({
        type: 'OFFSCREEN_AVAILABILITY',
        sourceLanguage: 'en',
        targetLanguage: 'ja',
      });

    case 'DOWNLOAD_TRANSLATOR':
      return sendToOffscreen({
        type: 'OFFSCREEN_DOWNLOAD',
        sourceLanguage: 'en',
        targetLanguage: 'ja',
      });

    case 'LIST_IMPORTS':
      return { imports: await listImports() };

    case 'IMPORT_DICTIONARY': {
      const record = await importDictionaryKeyed(
        message.name,
        message.pairId,
        message.keyed,
      );
      return { import: record, entryCount: record.entryCount };
    }

    case 'SET_IMPORT_ENABLED':
      await setImportEnabled(message.id, message.enabled);
      return { ok: true };

    case 'DELETE_IMPORT':
      await deleteImport(message.id);
      return { ok: true };

    case 'CONTENT_STATUS':
      return { ok: true };

    case 'POPUP_COMMAND':
      return relayCommandToActiveTab(message.command);

    default:
      return undefined;
  }
}

async function speak(text: string, lang: string) {
  return new Promise<{ ok: boolean }>((resolve) => {
    try {
      browser.tts.speak(text, {
        lang,
        rate: 0.9,
        onEvent: (event) => {
          if (event.type === 'end' || event.type === 'error') resolve({ ok: event.type === 'end' });
        },
      });
      // Fallback resolve if no events
      setTimeout(() => resolve({ ok: true }), 50);
    } catch {
      resolve({ ok: false });
    }
  });
}

async function relayCommandToActiveTab(command: string) {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return { ok: false };
  try {
    return await browser.tabs.sendMessage(tab.id, {
      type: 'POPUP_COMMAND',
      command,
    });
  } catch {
    return { ok: false };
  }
}

void DEFAULT_SETTINGS;
