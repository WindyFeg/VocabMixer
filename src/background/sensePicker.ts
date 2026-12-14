import type { Candidate } from '@/shared/types';
import type { SensePickRequest, SensePickResult } from '@/shared/messages';
import { sendToOffscreen } from './offscreen';

export async function resolveSensePicks(
  sentence: string,
  picks: SensePickRequest[],
): Promise<SensePickResult[]> {
  const availability = await sendToOffscreen<{
    availability: string;
  }>({
    type: 'OFFSCREEN_AVAILABILITY',
    sourceLanguage: 'en',
    targetLanguage: 'ja',
  });

  if (availability.availability !== 'available') {
    return picks.map((p) => ({
      key: p.key,
      candidate: p.candidates[0] ?? null,
      skipped: false,
    }));
  }

  const translated = await sendToOffscreen<{ text: string | null }>({
    type: 'OFFSCREEN_TRANSLATE',
    text: sentence.slice(0, 500),
    sourceLanguage: 'en',
    targetLanguage: 'ja',
  });

  if (!translated.text) {
    return picks.map((p) => ({
      key: p.key,
      candidate: p.candidates[0] ?? null,
      skipped: false,
    }));
  }

  return picks.map((pick) => {
    const matched = matchCandidate(translated.text!, pick.candidates);
    if (!matched) {
      return { key: pick.key, candidate: null, skipped: true };
    }
    return { key: pick.key, candidate: matched, skipped: false };
  });
}

function matchCandidate(translated: string, candidates: Candidate[]): Candidate | null {
  const hay = translated;
  for (const candidate of candidates) {
    if (hay.includes(candidate.written)) return candidate;
    if (candidate.reading && hay.includes(candidate.reading)) return candidate;
    // Stem: strip common endings from written form
    const stem = candidate.written.replace(/[るうくすつぬむぐぶい]$/u, '');
    if (stem.length >= 2 && hay.includes(stem)) return candidate;
  }
  return null;
}
