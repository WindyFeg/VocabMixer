import type { Candidate, GrammarForm, Settings, WordClickState } from '@/shared/types';
import { getLanguagePair } from '@/languages/registry';
import type { TextBlock } from './blockScanner';
import type { Pick } from './replacementPicker';

export type ReplacementRecord = {
  span: HTMLElement;
  original: string;
  key: string;
  candidate: Candidate;
  grammarForm?: GrammarForm;
  state: WordClickState;
  renderedPlain: string;
  reading?: string;
  romaji?: string;
  conjugationNote?: string;
  htmlJapanese: string;
};

const STYLE_ID = 'vocabmixer-styles';

export function ensureStyles(settings: Settings) {
  let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement('style');
    style.id = STYLE_ID;
    document.documentElement.appendChild(style);
  }
  const color = settings.highlightColor || '#2a6f97';
  let highlight = '';
  if (settings.highlightStyle === 'dotted') {
    highlight = `border-bottom: 2px dotted ${color};`;
  } else if (settings.highlightStyle === 'underline') {
    highlight = `border-bottom: 2px solid ${color};`;
  } else if (settings.highlightStyle === 'background') {
    highlight = `background: color-mix(in srgb, ${color} 18%, transparent); border-radius: 2px;`;
  }

  style.textContent = `
.vm-word {
  cursor: pointer;
  ${highlight}
  padding: 0 1px;
  transition: background 0.15s ease;
}
.vm-word:hover { background: color-mix(in srgb, ${color} 12%, transparent); }
.vm-word ruby rt {
  font-size: 0.55em;
  user-select: none;
  pointer-events: none;
}
.vm-word[data-vm-state="english"] {
  border-bottom-style: dashed;
  opacity: 0.92;
}
`;
}

type MappedPick = Pick & {
  candidate: Candidate;
  node: Text;
  localStart: number;
  localEnd: number;
};

export function mapPicksToNodes(
  block: TextBlock,
  picks: Array<Pick & { candidate: Candidate }>,
): MappedPick[] {
  const mapped: MappedPick[] = [];
  const usedRanges = new WeakMap<Text, Array<[number, number]>>();

  // Prefer live text nodes under the element (block.textNodes may go stale)
  const liveNodes = collectLiveTextNodes(block.element);

  for (const pick of picks) {
    const needle = pick.token.text;
    let found: { node: Text; localStart: number; localEnd: number } | null = null;

    for (const node of liveNodes) {
      const value = node.nodeValue ?? '';
      let from = 0;
      while (from < value.length) {
        const idx = value.indexOf(needle, from);
        if (idx < 0) break;
        const end = idx + needle.length;
        const ranges = usedRanges.get(node) ?? [];
        const overlaps = ranges.some(([a, b]) => !(end <= a || idx >= b));
        if (!overlaps) {
          found = { node, localStart: idx, localEnd: end };
          ranges.push([idx, end]);
          usedRanges.set(node, ranges);
          break;
        }
        from = idx + 1;
      }
      if (found) break;
    }

    if (!found) continue;
    mapped.push({ ...pick, ...found });
  }

  return mapped;
}

export function renderMappedReplacements(
  mapped: MappedPick[],
  settings: Settings,
): ReplacementRecord[] {
  const pair = getLanguagePair(settings.pairId);
  if (!pair) return [];
  ensureStyles(settings);

  const records: ReplacementRecord[] = [];
  const byNode = new Map<Text, MappedPick[]>();
  for (const item of mapped) {
    const list = byNode.get(item.node) ?? [];
    list.push(item);
    byNode.set(item.node, list);
  }

  for (const [node, list] of byNode) {
    list.sort((a, b) => b.localStart - a.localStart);
    for (const pick of list) {
      if (!node.isConnected || !node.nodeValue) continue;
      const record = replaceInTextNode(node, pick, settings);
      if (record) records.push(record);
    }
  }

  return records;
}

function replaceInTextNode(
  node: Text,
  pick: MappedPick,
  settings: Settings,
): ReplacementRecord | null {
  const pair = getLanguagePair(settings.pairId);
  if (!pair) return null;

  const value = node.nodeValue ?? '';
  if (pick.localEnd > value.length || pick.localStart < 0) return null;

  const original = value.slice(pick.localStart, pick.localEnd);
  const rendered = pair.target.render(pick.candidate, pick.token.grammarForm, settings.displayStyle);

  const span = document.createElement('span');
  span.className = 'vm-word';
  span.dataset.vmState = 'japanese';
  span.dataset.vmKey = pick.key;
  span.innerHTML = rendered.html;

  const before = value.slice(0, pick.localStart);
  const after = value.slice(pick.localEnd);
  const parent = node.parentNode;
  if (!parent) return null;

  if (before) parent.insertBefore(document.createTextNode(before), node);
  parent.insertBefore(span, node);
  if (after) parent.insertBefore(document.createTextNode(after), node);
  parent.removeChild(node);

  return {
    span,
    original,
    key: pick.key,
    candidate: pick.candidate,
    grammarForm: pick.token.grammarForm,
    state: 'japanese',
    renderedPlain: rendered.plain,
    reading: rendered.reading,
    romaji: rendered.romaji,
    conjugationNote: rendered.conjugationNote,
    htmlJapanese: rendered.html,
  };
}

function collectLiveTextNodes(el: HTMLElement): Text[] {
  const nodes: Text[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      if (parent.closest('.vm-word')) return NodeFilter.FILTER_REJECT;
      if (!(node.textContent ?? '').trim()) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let n = walker.nextNode();
  while (n) {
    nodes.push(n as Text);
    n = walker.nextNode();
  }
  return nodes;
}

export function setWordState(record: ReplacementRecord, state: WordClickState) {
  record.state = state;
  record.span.dataset.vmState = state;
  if (state === 'japanese') {
    record.span.innerHTML = record.htmlJapanese;
  } else {
    record.span.textContent = record.original;
  }
}

export function revertRecordsByKey(records: ReplacementRecord[], key: string) {
  for (let i = records.length - 1; i >= 0; i -= 1) {
    if (records[i].key !== key) continue;
    const record = records[i];
    const parent = record.span.parentNode;
    if (parent) parent.replaceChild(document.createTextNode(record.original), record.span);
    records.splice(i, 1);
  }
}

export function showAllOriginals(records: ReplacementRecord[]) {
  for (const record of records) {
    setWordState(record, 'english');
  }
}

export function clearAllReplacements(records: ReplacementRecord[]) {
  for (const record of records) {
    const parent = record.span.parentNode;
    if (!parent) continue;
    parent.replaceChild(document.createTextNode(record.original), record.span);
  }
  records.length = 0;
}
