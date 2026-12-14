import './style.css';
import { exportVocabCsv } from '@/data/csvExport';
import { parseDictionaryFile } from '@/data/dictionaryImporter';
import { PAIR_META } from '@/languages/pairs-meta';
import { sendMessage } from '@/shared/messages';
import { DEFAULT_SETTINGS } from '@/shared/settings';
import type { DisplayStyle, Settings, WordType } from '@/shared/types';

const app = document.querySelector<HTMLDivElement>('#app')!;
let settings: Settings = { ...DEFAULT_SETTINGS };

async function boot() {
  const res = await sendMessage({ type: 'GET_SETTINGS' });
  settings = res.settings;
  render();
  await refreshTranslatorStatus();
  await refreshImports();
  await refreshVocab();
  await refreshStats();
}

function render() {
  const displayStyles: DisplayStyle[] = ['furigana', 'kanji', 'kana', 'romaji'];
  app.innerHTML = `
    <main>
      <h1>VocabMixer Settings</h1>

      <section>
        <h2>General</h2>
        <label>Language pair
          <select id="pairId">
            ${PAIR_META.map(
              (p) =>
                `<option value="${p.id}" ${p.id === settings.pairId ? 'selected' : ''}>${p.label}</option>`,
            ).join('')}
          </select>
        </label>
        <label>Convert % <input type="number" id="percent" min="1" max="50" value="${settings.percent}" /></label>
        <label>Max words / page <input type="number" id="maxWordsPerPage" min="10" max="500" value="${settings.maxWordsPerPage}" /></label>
        <label>Min gap (words) <input type="number" id="minGapWords" min="0" max="20" value="${settings.minGapWords}" /></label>
        <fieldset>
          <legend>Word types</legend>
          ${(['noun', 'verb', 'adjective', 'adverb', 'phrase'] as WordType[])
            .map(
              (t) =>
                `<label class="check"><input type="checkbox" data-wordtype="${t}" ${settings.wordTypes.includes(t) ? 'checked' : ''}/> ${t}</label>`,
            )
            .join('')}
        </fieldset>
        <fieldset>
          <legend>JLPT levels</legend>
          ${['N5', 'N4', 'N3', 'N2', 'N1']
            .map(
              (l) =>
                `<label class="check"><input type="checkbox" data-level="${l}" ${settings.levels.includes(l) ? 'checked' : ''}/> ${l}</label>`,
            )
            .join('')}
          <label class="check"><input type="checkbox" id="includeNonJlptWords" ${settings.includeNonJlptWords ? 'checked' : ''}/> Include non-JLPT common words</label>
        </fieldset>
        <label>Loanwords
          <select id="loanwords">
            <option value="preferNative" ${settings.loanwords === 'preferNative' ? 'selected' : ''}>Prefer native</option>
            <option value="allow" ${settings.loanwords === 'allow' ? 'selected' : ''}>Allow</option>
            <option value="exclude" ${settings.loanwords === 'exclude' ? 'selected' : ''}>Exclude</option>
          </select>
        </label>
        <label class="check"><input type="checkbox" id="skipNames" ${settings.skipNames ? 'checked' : ''}/> Skip capitalised names</label>
        <label class="check"><input type="checkbox" id="useContextTranslator" ${settings.useContextTranslator ? 'checked' : ''}/> Use context translator for ambiguous words</label>
        <label class="check"><input type="checkbox" id="showExamples" ${settings.showExamples ? 'checked' : ''}/> Show example sentences</label>
      </section>

      <section>
        <h2>Display</h2>
        <label>Style
          <select id="displayStyle">
            ${displayStyles
              .map(
                (s) =>
                  `<option value="${s}" ${settings.displayStyle === s ? 'selected' : ''}>${s}</option>`,
              )
              .join('')}
          </select>
        </label>
        <label>Highlight
          <select id="highlightStyle">
            ${['dotted', 'underline', 'background', 'none']
              .map(
                (s) =>
                  `<option value="${s}" ${settings.highlightStyle === s ? 'selected' : ''}>${s}</option>`,
              )
              .join('')}
          </select>
        </label>
        <label>Colour <input type="color" id="highlightColor" value="${settings.highlightColor}" /></label>
        <div class="preview" id="preview">I go to <span class="vm-preview">学校</span> every day.</div>
      </section>

      <section>
        <h2>Sites</h2>
        <p>Blocked hostnames (one per line)</p>
        <textarea id="blockedSites" rows="5">${settings.blockedSites.join('\n')}</textarea>
      </section>

      <section>
        <h2>Context translator</h2>
        <p id="translatorStatus">Checking…</p>
        <button type="button" id="downloadTranslator">Download English→Japanese model</button>
        <p class="hint">Requires Chrome 138+. Download needs a click (user gesture).</p>
      </section>

      <section>
        <h2>Dictionaries</h2>
        <p>Bundled: JMdict + JLPT + KANJIDIC2 (offline).</p>
        <input type="file" id="importFile" accept=".csv,.json,text/csv,application/json" />
        <div id="importPreview"></div>
        <ul id="importList"></ul>
      </section>

      <section>
        <h2>Vocabulary</h2>
        <div class="row-actions">
          <button type="button" id="exportCsv">Export saved CSV (Anki)</button>
        </div>
        <ul id="vocabList"></ul>
        <h3>Known words (skipped)</h3>
        <ul id="knownList"></ul>
      </section>

      <section>
        <h2>Stats (30 days)</h2>
        <div id="stats"></div>
      </section>

      <section>
        <h2>Shortcuts</h2>
        <ul>
          <li><kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>O</kbd> — show originals</li>
          <li><kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>V</kbd> — toggle this site</li>
        </ul>
        <p class="hint">Change them in <code>chrome://extensions/shortcuts</code>.</p>
      </section>

      <section>
        <h2>About</h2>
        <p>VocabMixer mixes Japanese into English pages for incidental learning.</p>
        <p>Data licences: JMdict / KANJIDIC2 (CC BY-SA 4.0, EDRDG); JLPT tags via yomitan-jlpt-vocab; Tatoeba examples (CC BY 2.0 FR).</p>
        <p>Nothing leaves your browser except optional Tatoeba example lookups.</p>
      </section>

      <button type="button" id="save" class="primary">Save settings</button>
      <p id="saveMsg" class="hint"></p>
    </main>
  `;

  wire();
  updatePreview();
}

function wire() {
  document.querySelector('#save')!.addEventListener('click', () => void saveFromForm());
  document.querySelector('#downloadTranslator')!.addEventListener('click', () => void downloadTranslator());
  document.querySelector('#exportCsv')!.addEventListener('click', () => void exportCsv());
  document.querySelector('#importFile')!.addEventListener('change', (e) => void onImportFile(e));
  document.querySelector('#displayStyle')!.addEventListener('change', updatePreview);
  document.querySelector('#highlightColor')!.addEventListener('input', updatePreview);
}

function readForm(): Settings {
  const wordTypes = Array.from(
    document.querySelectorAll<HTMLInputElement>('[data-wordtype]'),
  )
    .filter((el) => el.checked)
    .map((el) => el.dataset.wordtype as WordType);

  const levels = Array.from(document.querySelectorAll<HTMLInputElement>('[data-level]'))
    .filter((el) => el.checked)
    .map((el) => el.dataset.level!);

  const blockedSites = (document.querySelector<HTMLTextAreaElement>('#blockedSites')?.value ?? '')
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    ...settings,
    pairId: value('#pairId'),
    percent: Number(value('#percent')),
    maxWordsPerPage: Number(value('#maxWordsPerPage')),
    minGapWords: Number(value('#minGapWords')),
    wordTypes,
    levels,
    includeNonJlptWords: checked('#includeNonJlptWords'),
    loanwords: value('#loanwords') as Settings['loanwords'],
    skipNames: checked('#skipNames'),
    displayStyle: value('#displayStyle') as Settings['displayStyle'],
    highlightStyle: value('#highlightStyle') as Settings['highlightStyle'],
    highlightColor: value('#highlightColor'),
    useContextTranslator: checked('#useContextTranslator'),
    showExamples: checked('#showExamples'),
    blockedSites,
  };
}

async function saveFromForm() {
  settings = readForm();
  await sendMessage({ type: 'SAVE_SETTINGS', settings });
  const msg = document.querySelector('#saveMsg');
  if (msg) msg.textContent = 'Saved.';
  updatePreview();
}

function updatePreview() {
  const preview = document.querySelector('#preview .vm-preview') as HTMLElement | null;
  if (!preview) return;
  const style = (document.querySelector('#displayStyle') as HTMLSelectElement)?.value ?? 'furigana';
  const color = (document.querySelector('#highlightColor') as HTMLInputElement)?.value ?? '#2a6f97';
  preview.style.borderBottom = `2px dotted ${color}`;
  if (style === 'furigana') preview.innerHTML = '<ruby>学校<rt>がっこう</rt></ruby>';
  else if (style === 'kana') preview.textContent = 'がっこう';
  else if (style === 'romaji') preview.textContent = 'gakkou';
  else preview.textContent = '学校';
}

async function refreshTranslatorStatus() {
  const el = document.querySelector('#translatorStatus');
  if (!el) return;
  try {
    const res = await sendMessage({ type: 'GET_TRANSLATOR_STATUS' });
    el.textContent = `Status: ${res.availability}`;
  } catch {
    el.textContent = 'Status: unavailable';
  }
}

async function downloadTranslator() {
  const el = document.querySelector('#translatorStatus');
  if (el) el.textContent = 'Downloading…';
  const res = await sendMessage({ type: 'DOWNLOAD_TRANSLATOR' });
  if (el) el.textContent = `Status: ${res.availability}`;
}

async function refreshImports() {
  const list = document.querySelector('#importList');
  if (!list) return;
  const { imports } = await sendMessage({ type: 'LIST_IMPORTS' });
  list.innerHTML = imports
    .map(
      (imp) => `
      <li>
        <strong>${escape(imp.name)}</strong> (${imp.entryCount})
        <label class="check"><input type="checkbox" data-imp="${imp.id}" ${imp.enabled ? 'checked' : ''}/> enabled</label>
        <button type="button" data-del="${imp.id}">Delete</button>
      </li>`,
    )
    .join('') || '<li>No imports yet.</li>';

  list.querySelectorAll<HTMLInputElement>('[data-imp]').forEach((el) => {
    el.addEventListener('change', async () => {
      await sendMessage({
        type: 'SET_IMPORT_ENABLED',
        id: el.dataset.imp!,
        enabled: el.checked,
      });
    });
  });
  list.querySelectorAll<HTMLButtonElement>('[data-del]').forEach((el) => {
    el.addEventListener('click', async () => {
      await sendMessage({ type: 'DELETE_IMPORT', id: el.dataset.del! });
      await refreshImports();
    });
  });
}

async function onImportFile(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const text = await file.text();
  const preview = parseDictionaryFile(file.name, text);
  const box = document.querySelector('#importPreview');
  if (!box) return;
  box.innerHTML = `
    <p>${preview.entryCount} entries, ${preview.errors.length} errors</p>
    ${preview.errors.slice(0, 5).map((err) => `<div class="error">${escape(err)}</div>`).join('')}
    <button type="button" id="confirmImport">Import</button>
  `;
  document.querySelector('#confirmImport')?.addEventListener('click', async () => {
    await sendMessage({
      type: 'IMPORT_DICTIONARY',
      name: file.name,
      pairId: settings.pairId,
      keyed: preview.keyed,
    });
    box.innerHTML = '<p>Imported.</p>';
    await refreshImports();
  });
}

async function refreshVocab() {
  const { entries } = await sendMessage({ type: 'GET_VOCAB', pairId: settings.pairId });
  const { known } = await sendMessage({ type: 'GET_KNOWN', pairId: settings.pairId });
  const vocabList = document.querySelector('#vocabList');
  const knownList = document.querySelector('#knownList');
  if (vocabList) {
    vocabList.innerHTML =
      entries
        .map(
          (e) =>
            `<li><strong>${escape(e.source)}</strong> → ${escape(e.written)} <button data-rm-vocab="${e.id}">Remove</button></li>`,
        )
        .join('') || '<li>No saved words.</li>';
    vocabList.querySelectorAll<HTMLButtonElement>('[data-rm-vocab]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await sendMessage({ type: 'REMOVE_VOCAB', id: btn.dataset.rmVocab! });
        await refreshVocab();
      });
    });
  }
  if (knownList) {
    knownList.innerHTML =
      known
        .map(
          (k) =>
            `<li>${escape(k)} <button data-rm-known="${escape(k)}">Remove</button></li>`,
        )
        .join('') || '<li>No known words.</li>';
    knownList.querySelectorAll<HTMLButtonElement>('[data-rm-known]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await sendMessage({
          type: 'REMOVE_KNOWN',
          source: btn.dataset.rmKnown!,
          pairId: settings.pairId,
        });
        await refreshVocab();
      });
    });
  }
}

async function exportCsv() {
  const { entries } = await sendMessage({ type: 'GET_VOCAB', pairId: settings.pairId });
  const csv = exportVocabCsv(entries);
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'vocabmixer-vocab.csv';
  a.click();
  URL.revokeObjectURL(url);
}

async function refreshStats() {
  const box = document.querySelector('#stats');
  if (!box) return;
  const { stats } = await sendMessage({ type: 'GET_STATS' });
  if (!stats.length) {
    box.textContent = 'No stats yet.';
    return;
  }
  box.innerHTML = `<table><thead><tr><th>Date</th><th>Shown</th><th>Revealed</th><th>Popups</th><th>Saved</th></tr></thead><tbody>${stats
    .map(
      (s) =>
        `<tr><td>${s.date}</td><td>${s.shown}</td><td>${s.revealed}</td><td>${s.popups}</td><td>${s.saved}</td></tr>`,
    )
    .join('')}</tbody></table>`;
}

function value(sel: string): string {
  return (document.querySelector(sel) as HTMLInputElement | HTMLSelectElement).value;
}

function checked(sel: string): boolean {
  return (document.querySelector(sel) as HTMLInputElement).checked;
}

function escape(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

void boot();
