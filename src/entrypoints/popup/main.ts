import './style.css';
import { sendMessage } from '@/shared/messages';
import type { PageStatus, Settings } from '@/shared/types';

const app = document.querySelector<HTMLDivElement>('#app')!;

async function render() {
  const { settings } = await sendMessage({ type: 'GET_SETTINGS' });
  let status: PageStatus = 'ready';
  let replacedCount = 0;

  try {
    const res = await sendMessage({
      type: 'POPUP_COMMAND',
      command: 'get-status',
    });
    status = (res.status as PageStatus) ?? 'ready';
    replacedCount = res.replacedCount ?? 0;
  } catch {
    status = 'error';
  }

  app.innerHTML = `
    <main>
      <h1>VocabMixer</h1>
      <p class="status">${statusLabel(status)} · <strong>${replacedCount}</strong> words</p>

      <label class="row">
        <span>Enabled</span>
        <input type="checkbox" id="enabled" ${settings.enabled ? 'checked' : ''} />
      </label>

      <label class="row">
        <span>Convert %</span>
        <input type="range" id="percent" min="1" max="40" value="${settings.percent}" />
        <output id="percentOut">${settings.percent}%</output>
      </label>

      <label class="row">
        <span>Max words</span>
        <input type="number" id="maxWords" min="10" max="500" value="${settings.maxWordsPerPage}" />
      </label>

      <div class="actions">
        <button type="button" id="toggleSite">Toggle this site</button>
        <button type="button" id="reroll">Re-roll</button>
        <button type="button" id="originals">Show originals</button>
      </div>

      <a class="settings" href="#" id="openSettings">Open settings</a>
    </main>
  `;

  wire(settings);
}

function wire(settings: Settings) {
  const enabled = document.querySelector<HTMLInputElement>('#enabled')!;
  const percent = document.querySelector<HTMLInputElement>('#percent')!;
  const percentOut = document.querySelector<HTMLOutputElement>('#percentOut')!;
  const maxWords = document.querySelector<HTMLInputElement>('#maxWords')!;

  percent.addEventListener('input', () => {
    percentOut.textContent = `${percent.value}%`;
  });

  async function persist(patch: Partial<Settings>) {
    const next = { ...settings, ...patch };
    Object.assign(settings, next);
    await sendMessage({ type: 'SAVE_SETTINGS', settings: next });
  }

  enabled.addEventListener('change', async () => {
    await persist({ enabled: enabled.checked });
    await sendMessage({ type: 'POPUP_COMMAND', command: 'reroll' });
    await render();
  });

  percent.addEventListener('change', async () => {
    await persist({ percent: Number(percent.value) });
  });

  maxWords.addEventListener('change', async () => {
    await persist({ maxWordsPerPage: Number(maxWords.value) });
  });

  document.querySelector('#toggleSite')!.addEventListener('click', async () => {
    await sendMessage({ type: 'POPUP_COMMAND', command: 'toggle-site' });
    await render();
  });

  document.querySelector('#reroll')!.addEventListener('click', async () => {
    await persist({
      percent: Number(percent.value),
      maxWordsPerPage: Number(maxWords.value),
    });
    await sendMessage({ type: 'POPUP_COMMAND', command: 'reroll' });
    await render();
  });

  document.querySelector('#originals')!.addEventListener('click', async () => {
    await sendMessage({ type: 'POPUP_COMMAND', command: 'show-originals' });
  });

  document.querySelector('#openSettings')!.addEventListener('click', (e) => {
    e.preventDefault();
    void browser.runtime.openOptionsPage();
  });
}

function statusLabel(status: PageStatus): string {
  switch (status) {
    case 'running':
      return 'Running';
    case 'disabled-global':
      return 'Disabled';
    case 'disabled-site':
      return 'Disabled on this site';
    case 'not-english':
      return 'Page not English';
    case 'error':
      return 'No active page';
    default:
      return 'Ready';
  }
}

void render();
