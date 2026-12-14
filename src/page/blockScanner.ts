export type TextBlock = {
  element: HTMLElement;
  text: string;
  textNodes: Text[];
};

const BLOCK_SELECTOR =
  'p, li, h1, h2, h3, h4, h5, h6, blockquote, td, th, dd, dt, figcaption, article, section';

const SKIP_CLOSEST =
  'nav, header, footer, aside, menu, [role="navigation"], [role="menu"], [role="toolbar"], [role="search"], .vm-word, .vm-popup-host';

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'TEXTAREA',
  'INPUT',
  'SELECT',
  'CODE',
  'PRE',
  'KBD',
  'SVG',
  'BUTTON',
]);

export function scanReadableBlocks(root: ParentNode = document.body): TextBlock[] {
  const candidates = Array.from(root.querySelectorAll<HTMLElement>(BLOCK_SELECTOR));
  // Also include bare divs that look like paragraphs
  const divs = Array.from(root.querySelectorAll<HTMLElement>('div')).filter((div) => {
    if (div.closest(BLOCK_SELECTOR)) return false;
    if (div.children.length > 3) return false;
    const text = div.textContent?.trim() ?? '';
    return text.split(/\s+/).length >= 8;
  });

  const blocks: TextBlock[] = [];
  const seen = new Set<HTMLElement>();

  for (const el of [...candidates, ...divs]) {
    if (seen.has(el)) continue;
    if (el.closest(SKIP_CLOSEST)) continue;
    if (el.isContentEditable || el.closest('[contenteditable="true"]')) continue;
    if (el.getAttribute('translate') === 'no' || el.classList.contains('notranslate')) continue;
    if (!isVisible(el)) continue;

    const textNodes = collectTextNodes(el);
    if (!textNodes.length) continue;

    const text = textNodes.map((n) => n.textContent ?? '').join(' ').replace(/\s+/g, ' ').trim();
    const wordCount = text.split(/\s+/).filter(Boolean).length;
    if (wordCount < 4) continue;
    if (isLinkHeavy(el)) continue;

    seen.add(el);
    blocks.push({ element: el, text, textNodes });
  }

  return blocks;
}

export function sortByViewportDistance(blocks: TextBlock[]): TextBlock[] {
  const viewportMid = window.scrollY + window.innerHeight / 2;
  return [...blocks].sort((a, b) => {
    const aMid = a.element.getBoundingClientRect().top + window.scrollY;
    const bMid = b.element.getBoundingClientRect().top + window.scrollY;
    return Math.abs(aMid - viewportMid) - Math.abs(bMid - viewportMid);
  });
}

function collectTextNodes(el: HTMLElement): Text[] {
  const nodes: Text[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      if (SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
      if (parent.closest(SKIP_CLOSEST)) return NodeFilter.FILTER_REJECT;
      if (parent.closest('a') && parent.closest('nav, header, footer, aside')) {
        return NodeFilter.FILTER_REJECT;
      }
      if (!(node.textContent ?? '').trim()) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let node = walker.nextNode();
  while (node) {
    nodes.push(node as Text);
    node = walker.nextNode();
  }
  return nodes;
}

function isVisible(el: HTMLElement): boolean {
  const style = getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
    return false;
  }
  return el.getClientRects().length > 0;
}

function isLinkHeavy(el: HTMLElement): boolean {
  const links = el.querySelectorAll('a');
  if (!links.length) return false;
  const textLen = (el.textContent ?? '').trim().length;
  if (!textLen) return true;
  let linkLen = 0;
  links.forEach((a) => {
    linkLen += (a.textContent ?? '').trim().length;
  });
  return linkLen / textLen > 0.6;
}
