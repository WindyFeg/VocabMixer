import { applyPhraseMatches } from '@/data/phraseMatcher';
import { getLanguagePair } from '@/languages/registry';
import { scanReadableBlocks, sortByViewportDistance, type TextBlock } from '@/page/blockScanner';
import { isBlockInSourceLanguage, shouldRunOnPage } from '@/page/languageGate';
import { startNewContentWatching, yieldToMain } from '@/page/newContentWatcher';
import {
  createPagePickState,
  pickReplacements,
  registerPickCount,
  type PagePickState,
} from '@/page/replacementPicker';
import { resolveSenses } from '@/page/senseResolver';
import { startWordClickHandling } from '@/page/wordClickHandler';
import {
  clearAllReplacements,
  mapPicksToNodes,
  renderMappedReplacements,
  showAllOriginals,
  type ReplacementRecord,
} from '@/page/wordRenderer';
import { sendMessage } from '@/shared/messages';
import { hostFromUrl, isSiteBlocked, loadSettings, updateSettings } from '@/shared/settings';
import type { PageStatus, Settings } from '@/shared/types';
import { DEFAULT_SETTINGS } from '@/shared/settings';

export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_idle',
  allFrames: false,
  async main() {
    await runPageFlow();
  },
});

type Runtime = {
  settings: Settings;
  records: ReplacementRecord[];
  pickState: PagePickState;
  known: Set<string>;
  phraseKeys: Set<string>;
  status: PageStatus;
  clickHandling?: ReturnType<typeof startWordClickHandling>;
  stopWatching?: () => void;
  listening: boolean;
};

const runtime: Runtime = {
  settings: { ...DEFAULT_SETTINGS },
  records: [],
  pickState: createPagePickState(),
  known: new Set(),
  phraseKeys: new Set(),
  status: 'ready',
  listening: false,
};

async function runPageFlow() {
  runtime.settings = await loadSettingsSafe();
  runtime.records = [];
  runtime.pickState = createPagePickState();

  if (!runtime.settings.enabled) {
    runtime.status = 'disabled-global';
    publishStatus();
    listenForCommands();
    return;
  }

  const host = hostFromUrl(location.href);
  if (host && isSiteBlocked(runtime.settings, host)) {
    runtime.status = 'disabled-site';
    publishStatus();
    listenForCommands();
    return;
  }

  if (!(await shouldRunOnPage(runtime.settings))) {
    runtime.status = 'not-english';
    publishStatus();
    listenForCommands();
    runtime.stopWatching = startNewContentWatching(async () => {
      if (runtime.status !== 'not-english') return;
      if (await shouldRunOnPage(runtime.settings)) {
        runtime.stopWatching?.();
        await runPageFlow();
      }
    });
    return;
  }

  const knownRes = await sendMessage({ type: 'GET_KNOWN', pairId: runtime.settings.pairId });
  runtime.known = new Set(knownRes.known);
  const phraseRes = await sendMessage({
    type: 'LIST_PHRASE_KEYS',
    pairId: runtime.settings.pairId,
  });
  runtime.phraseKeys = new Set(phraseRes.keys);

  const blocks = sortByViewportDistance(scanReadableBlocks(document.body));
  for (const block of blocks) {
    await replaceWordsInBlock(block);
    await yieldToMain();
    if (runtime.pickState.replacedCount >= runtime.settings.maxWordsPerPage) break;
  }

  runtime.status = 'running';
  runtime.clickHandling = startWordClickHandling(runtime.records, {
    get current() {
      return runtime.settings;
    },
  });
  runtime.stopWatching = startNewContentWatching((roots) => {
    void processNewRoots(roots);
  });
  publishStatus();
  listenForCommands();
}

async function replaceWordsInBlock(block: TextBlock) {
  if (!(await isBlockInSourceLanguage(block.text))) return;

  const pair = getLanguagePair(runtime.settings.pairId);
  if (!pair) return;

  const analyzed = pair.source.analyze(block.text);
  const tokens = applyPhraseMatches(analyzed, (key) => runtime.phraseKeys.has(key));
  const keys = [...new Set(tokens.map((t) => t.lemma))];
  const { results } = await sendMessage({
    type: 'LOOKUP_CANDIDATES',
    keys,
    pairId: runtime.settings.pairId,
  });

  const picks = pickReplacements(
    tokens,
    results,
    runtime.settings,
    runtime.pickState,
    runtime.known,
  );
  if (!picks.length) return;

  const resolved = await resolveSenses(block.text, picks, runtime.settings);
  if (!resolved.length) return;

  const mapped = mapPicksToNodes(block, resolved);
  const rendered = renderMappedReplacements(mapped, runtime.settings);
  runtime.records.push(...rendered);
  registerPickCount(runtime.pickState, rendered.length);
  if (rendered.length) {
    void sendMessage({ type: 'INCREMENT_STATS', field: 'shown', amount: rendered.length });
  }
  runtime.clickHandling?.refreshIndex();
}

async function processNewRoots(roots: HTMLElement[]) {
  if (runtime.pickState.replacedCount >= runtime.settings.maxWordsPerPage) return;
  for (const root of roots) {
    const blocks = scanReadableBlocks(root);
    for (const block of blocks) {
      await replaceWordsInBlock(block);
      if (runtime.pickState.replacedCount >= runtime.settings.maxWordsPerPage) return;
    }
  }
  publishStatus();
}

function listenForCommands() {
  if (runtime.listening) return;
  runtime.listening = true;

  browser.runtime.onMessage.addListener((message) => {
    if (!message || typeof message !== 'object' || message.type !== 'POPUP_COMMAND') return;

    if (message.command === 'get-status') {
      return Promise.resolve({
        status: runtime.status,
        replacedCount: runtime.records.length,
      });
    }

    if (message.command === 'show-originals') {
      showAllOriginals(runtime.records);
      runtime.clickHandling?.popup.close();
      return Promise.resolve({ ok: true });
    }

    if (message.command === 'reroll') {
      void rerollPage();
      return Promise.resolve({ ok: true });
    }

    if (message.command === 'toggle-site') {
      void toggleThisSite();
      return Promise.resolve({ ok: true });
    }
  });
}

async function rerollPage() {
  runtime.clickHandling?.popup.close();
  runtime.clickHandling?.stop();
  runtime.stopWatching?.();
  clearAllReplacements(runtime.records);
  await runPageFlow();
}

async function toggleThisSite() {
  const host = hostFromUrl(location.href);
  if (!host) return;
  const settings = await loadSettingsSafe();
  const blocked = new Set(settings.blockedSites);
  if (blocked.has(host)) blocked.delete(host);
  else blocked.add(host);
  runtime.settings = await updateSettings({ blockedSites: [...blocked] });
  await sendMessage({ type: 'SAVE_SETTINGS', settings: runtime.settings });
  await rerollPage();
}

function publishStatus() {
  void sendMessage({
    type: 'CONTENT_STATUS',
    status: runtime.status,
    replacedCount: runtime.records.length,
  });
}

async function loadSettingsSafe(): Promise<Settings> {
  try {
    const res = await sendMessage({ type: 'GET_SETTINGS' });
    return res.settings;
  } catch {
    return loadSettings();
  }
}
