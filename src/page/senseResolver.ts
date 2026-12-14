import { sendMessage } from '@/shared/messages';
import type { Candidate, GrammarForm, Settings } from '@/shared/types';
import type { Pick } from './replacementPicker';

export type ResolvedPick = Pick & { candidate: Candidate };

export async function resolveSenses(
  sentence: string,
  picks: Pick[],
  settings: Settings,
): Promise<ResolvedPick[]> {
  const ambiguous = picks.filter((p) => p.candidates.length > 1);
  const unique = picks.filter((p) => p.candidates.length === 1);

  const resolved: ResolvedPick[] = unique.map((p) => ({
    ...p,
    candidate: p.candidates[0],
  }));

  if (!ambiguous.length) return resolved;

  if (!settings.useContextTranslator) {
    for (const pick of ambiguous) {
      resolved.push({ ...pick, candidate: pick.candidates[0] });
    }
    return resolved;
  }

  const response = await sendMessage({
    type: 'RESOLVE_SENSES',
    sentence,
    picks: ambiguous.map((p) => ({
      key: p.key,
      candidates: p.candidates,
      grammarForm: p.token.grammarForm as GrammarForm | undefined,
    })),
  });

  for (const pick of ambiguous) {
    const hit = response.results.find((r) => r.key === pick.key);
    if (!hit || hit.skipped || !hit.candidate) continue;
    resolved.push({ ...pick, candidate: hit.candidate });
  }

  return resolved;
}
