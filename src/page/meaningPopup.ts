import { sendMessage } from '@/shared/messages';
import type { Settings } from '@/shared/types';
import type { ReplacementRecord } from './wordRenderer';
import { revertRecordsByKey, setWordState } from './wordRenderer';

type PopupController = {
  open: (record: ReplacementRecord, settings: Settings, allRecords: ReplacementRecord[]) => void;
  close: () => void;
  isOpenFor: (record: ReplacementRecord) => boolean;
};

export function createMeaningPopup(): PopupController {
  let host: HTMLDivElement | null = null;
  let shadow: ShadowRoot | null = null;
  let current: ReplacementRecord | null = null;
  let outsideHandler: ((e: MouseEvent) => void) | null = null;
  let keyHandler: ((e: KeyboardEvent) => void) | null = null;

  function ensureHost() {
    if (host && shadow) return;
    host = document.createElement('div');
    host.className = 'vm-popup-host';
    host.style.all = 'initial';
    host.style.position = 'fixed';
    host.style.zIndex = '2147483646';
    shadow = host.attachShadow({ mode: 'open' });
    document.documentElement.appendChild(host);
  }

  function close() {
    if (outsideHandler) {
      document.removeEventListener('mousedown', outsideHandler, true);
      outsideHandler = null;
    }
    if (keyHandler) {
      document.removeEventListener('keydown', keyHandler, true);
      keyHandler = null;
    }
    current = null;
    if (host) {
      host.remove();
      host = null;
      shadow = null;
    }
  }

  async function open(
    record: ReplacementRecord,
    settings: Settings,
    allRecords: ReplacementRecord[],
  ) {
    close();
    ensureHost();
    current = record;
    if (!shadow || !host) return;

    const rect = record.span.getBoundingClientRect();
    const panel = document.createElement('div');
    panel.className = 'panel';
    shadow.innerHTML = '';
    shadow.appendChild(styleEl());
    shadow.appendChild(panel);

    const top = Math.min(window.innerHeight - 20, rect.bottom + 8);
    const left = Math.min(window.innerWidth - 320, Math.max(8, rect.left));
    host.style.top = `${top}px`;
    host.style.left = `${left}px`;

    panel.innerHTML = `
      <header>
        <div class="word">
          <span class="ja">${record.htmlJapanese}</span>
          <button type="button" class="speak" title="Pronounce">🔊</button>
        </div>
        <button type="button" class="close" aria-label="Close">×</button>
      </header>
      <div class="romaji">${escapeText(record.romaji ?? '')}</div>
      ${record.conjugationNote ? `<div class="note">${escapeText(record.conjugationNote)}</div>` : ''}
      <div class="badges">
        <span class="badge">${escapeText(record.candidate.wordType)}</span>
        ${record.candidate.level ? `<span class="badge">${escapeText(record.candidate.level)}</span>` : ''}
        ${record.candidate.isCommon ? `<span class="badge">common</span>` : ''}
      </div>
      <ul class="meanings">${record.candidate.meanings.map((m) => `<li>${escapeText(m)}</li>`).join('')}</ul>
      <div class="kanji"></div>
      <div class="example">Loading example…</div>
      <footer>
        <button type="button" class="save">Save to my vocab</button>
        <button type="button" class="known">I know this</button>
      </footer>
    `;

    panel.querySelector('.close')?.addEventListener('click', () => {
      close();
      setWordState(record, 'english');
    });

    panel.querySelector('.speak')?.addEventListener('click', () => {
      const text = record.reading ?? record.renderedPlain;
      void sendMessage({ type: 'SPEAK', text, lang: 'ja-JP' });
    });

    panel.querySelector('.save')?.addEventListener('click', async () => {
      await sendMessage({
        type: 'SAVE_VOCAB',
        entry: {
          id: `${settings.pairId}::${record.key}::${record.candidate.id}`,
          source: record.key,
          written: record.candidate.written,
          reading: record.candidate.reading,
          meanings: record.candidate.meanings,
          level: record.candidate.level,
          pairId: settings.pairId,
        },
      });
      await sendMessage({ type: 'INCREMENT_STATS', field: 'saved' });
      const btn = panel.querySelector('.save') as HTMLButtonElement;
      btn.textContent = 'Saved';
      btn.disabled = true;
    });

    panel.querySelector('.known')?.addEventListener('click', async () => {
      await sendMessage({ type: 'MARK_KNOWN', source: record.key, pairId: settings.pairId });
      close();
      revertRecordsByKey(allRecords, record.key);
    });

    void loadKanji(panel, record.candidate.written);
    if (settings.showExamples) {
      void loadExample(panel, record.candidate.written, record.candidate.reading);
    } else {
      const ex = panel.querySelector('.example');
      if (ex) ex.textContent = '';
    }

    await sendMessage({ type: 'INCREMENT_STATS', field: 'popups' });

    outsideHandler = (e: MouseEvent) => {
      const path = e.composedPath();
      if (host && path.includes(host)) return;
      if (record.span.contains(e.target as Node)) return;
      close();
      setWordState(record, 'english');
    };
    keyHandler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close();
        setWordState(record, 'english');
      }
    };
    setTimeout(() => {
      document.addEventListener('mousedown', outsideHandler!, true);
      document.addEventListener('keydown', keyHandler!, true);
    }, 0);
  }

  return {
    open,
    close,
    isOpenFor: (record) => current === record,
  };
}

async function loadKanji(panel: HTMLElement, written: string) {
  const chars = [...written].filter((ch) => /[\u4E00-\u9FFF]/.test(ch));
  const box = panel.querySelector('.kanji');
  if (!box) return;
  if (!chars.length) {
    box.textContent = '';
    return;
  }
  const { characters } = await sendMessage({ type: 'GET_CHARACTERS', chars });
  box.innerHTML = chars
    .map((ch) => {
      const info = characters[ch];
      if (!info) return `<div class="kanji-row"><strong>${escapeText(ch)}</strong></div>`;
      return `<div class="kanji-row"><strong>${escapeText(ch)}</strong> ${escapeText(
        info.meanings.slice(0, 2).join(', '),
      )} <span class="muted">${escapeText(info.on.slice(0, 2).join(' / '))}</span></div>`;
    })
    .join('');
}

async function loadExample(panel: HTMLElement, written: string, reading?: string) {
  const box = panel.querySelector('.example');
  if (!box) return;
  const { example } = await sendMessage({ type: 'GET_EXAMPLE', written, reading });
  if (!example) {
    box.textContent = 'No example found.';
    return;
  }
  box.innerHTML = `
    <div class="ex-ja">${escapeText(example.japanese)}</div>
    <div class="ex-en">${escapeText(example.english)}</div>
    <div class="ex-credit">Tatoeba · ${escapeText(example.owner ?? 'unknown')} · ${escapeText(example.license)}</div>
  `;
}

function styleEl() {
  const style = document.createElement('style');
  style.textContent = `
    .panel {
      width: 300px;
      max-width: calc(100vw - 16px);
      background: #fffdf8;
      color: #1d1a16;
      border: 1px solid #d7cfc2;
      border-radius: 10px;
      box-shadow: 0 10px 30px rgba(0,0,0,.18);
      font: 13px/1.45 "Segoe UI", system-ui, sans-serif;
      padding: 10px 12px 12px;
    }
    header { display: flex; justify-content: space-between; gap: 8px; align-items: start; }
    .word { display: flex; gap: 6px; align-items: center; font-size: 20px; }
    .speak, .close, footer button {
      border: 1px solid #cfc5b5;
      background: #f4efe6;
      border-radius: 6px;
      cursor: pointer;
      font: inherit;
    }
    .close { width: 28px; height: 28px; }
    .romaji { color: #6b645a; margin: 2px 0 6px; }
    .note { font-size: 12px; color: #5b6b3b; margin-bottom: 6px; }
    .badges { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 6px; }
    .badge {
      background: #e8f1f6;
      color: #2a6f97;
      border-radius: 999px;
      padding: 1px 8px;
      font-size: 11px;
    }
    .meanings { margin: 0 0 8px 18px; padding: 0; }
    .kanji { margin-bottom: 8px; }
    .kanji-row { margin: 2px 0; }
    .muted { color: #8a8278; font-size: 12px; }
    .example { background: #f3eee5; border-radius: 6px; padding: 8px; margin-bottom: 8px; }
    .ex-ja { font-size: 14px; margin-bottom: 2px; }
    .ex-en { color: #4a453e; }
    .ex-credit { font-size: 10px; color: #8a8278; margin-top: 4px; }
    footer { display: flex; gap: 6px; }
    footer button { flex: 1; padding: 6px 8px; }
  `;
  return style;
}

function escapeText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
