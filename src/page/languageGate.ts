import type { Settings } from '@/shared/types';
import { hostFromUrl, isSiteBlocked } from '@/shared/settings';

const MIN_SAMPLE_CHARS = 80;

export async function shouldRunOnPage(settings: Settings): Promise<boolean> {
  if (!settings.enabled) return false;
  const host = hostFromUrl(location.href);
  if (!host) return false;
  if (isSiteBlocked(settings, host)) return false;
  return isPageInSourceLanguage();
}

export async function isPageInSourceLanguage(): Promise<boolean> {
  const sample = collectTextSample(document.body, 4000);
  if (sample.length < MIN_SAMPLE_CHARS) return false;

  const detected = await detectLanguage(sample);
  if (detected === 'en') return true;

  const htmlLang = document.documentElement.lang?.toLowerCase() ?? '';
  if (htmlLang.startsWith('en')) return detected !== 'vi' && detected !== 'ja';
  return false;
}

export async function isBlockInSourceLanguage(text: string): Promise<boolean> {
  if (text.trim().split(/\s+/).length < 4) return false;
  // Cheap script check: skip blocks that are mostly non-Latin
  const letters = text.replace(/\s+/g, '');
  const latin = (letters.match(/[A-Za-z]/g) ?? []).length;
  if (letters.length && latin / letters.length < 0.6) return false;

  if (text.length < 40) return true;
  const detected = await detectLanguage(text.slice(0, 500));
  return detected === 'en' || detected === 'und';
}

async function detectLanguage(text: string): Promise<string> {
  try {
    const result = await browser.i18n.detectLanguage(text);
    const top = result.languages?.[0];
    if (!top || (result.isReliable === false && top.percentage < 50)) return 'und';
    return top.language;
  } catch {
    // Fallback: HTML lang or assume English if mostly Latin
    const htmlLang = document.documentElement.lang?.toLowerCase() ?? '';
    if (htmlLang) return htmlLang.slice(0, 2);
    return 'en';
  }
}

function collectTextSample(root: HTMLElement, maxChars: number): string {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let out = '';
  let node = walker.nextNode();
  while (node && out.length < maxChars) {
    const parent = node.parentElement;
    if (parent && !shouldSkipElement(parent)) {
      out += ` ${node.textContent ?? ''}`;
    }
    node = walker.nextNode();
  }
  return out.replace(/\s+/g, ' ').trim();
}

function shouldSkipElement(el: Element): boolean {
  const tag = el.tagName.toLowerCase();
  if (['script', 'style', 'noscript', 'textarea', 'input', 'code', 'pre', 'svg'].includes(tag)) {
    return true;
  }
  if (el.closest('nav, header, footer, aside, menu, [role="navigation"], [role="menu"]')) {
    return true;
  }
  return false;
}
