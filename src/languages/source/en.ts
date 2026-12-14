import nlp from 'compromise';
import type { GrammarForm, Token, WordType } from '@/shared/types';
import type { SourceLanguage } from '@/languages/types';

type CompromiseDoc = ReturnType<typeof nlp>;

export const englishSource: SourceLanguage = {
  code: 'en',
  analyze(text: string): Token[] {
    const doc = nlp(text);
    const terms = doc.terms().json({ offset: true }) as Array<{
      text: string;
      terms?: Array<{ text: string; tags: string[]; normal?: string }>;
      offset?: { index: number; start: number; length: number };
    }>;

    const tokens: Token[] = [];
    for (const item of terms) {
      const term = item.terms?.[0];
      if (!term) continue;
      const start = item.offset?.start ?? 0;
      const length = item.offset?.length ?? term.text.length;
      const end = start + length;
      const tags = new Set(term.tags ?? []);
      if (tags.has('Punctuation') || tags.has('Symbol')) continue;

      const lemma = (term.normal ?? term.text).toLowerCase();
      const wordType = classifyTags(tags);
      const isName = tags.has('ProperNoun') || tags.has('Person') || tags.has('Place');

      tokens.push({
        text: text.slice(start, end) || term.text,
        lemma,
        start,
        end,
        wordType,
        isName,
      });
    }

    attachVerbForms(doc, text, tokens);
    return tokens;
  },
};

function classifyTags(tags: Set<string>): WordType | 'other' {
  if (tags.has('Verb') || tags.has('Verbal')) return 'verb';
  if (tags.has('Adjective') || tags.has('Comparable')) return 'adjective';
  if (tags.has('Adverb')) return 'adverb';
  if (tags.has('Noun') || tags.has('Singular') || tags.has('Plural')) return 'noun';
  return 'other';
}

function attachVerbForms(doc: CompromiseDoc, text: string, tokens: Token[]) {
  const verbs = doc.verbs();
  const verbJson = verbs.json({ offset: true }) as Array<{
    text: string;
    offset?: { start: number; length: number };
  }>;

  for (let i = 0; i < verbJson.length; i += 1) {
    const item = verbJson[i];
    const start = item.offset?.start;
    const length = item.offset?.length;
    if (start == null || length == null) continue;
    const end = start + length;

    // Skip modal / passive / imperative-ish phrases
    const slice = nlp(text.slice(start, end));
    if (slice.has('#Modal') || slice.has('#Passive') || slice.has('#Imperative')) continue;

    const grammarForm = grammarFormFromVerb(slice);
    if (!grammarForm) continue;

    const lemmaDoc = slice.verbs().toInfinitive();
    const lemma = lemmaDoc.text('normal').toLowerCase() || slice.text('normal').toLowerCase();

    // Mark covered tokens; attach form to the main verb token (last verbish)
    let mainIndex = -1;
    for (let t = 0; t < tokens.length; t += 1) {
      if (tokens[t].start >= start && tokens[t].end <= end) {
        tokens[t].wordType = 'verb';
        mainIndex = t;
      }
    }
    if (mainIndex < 0) continue;
    tokens[mainIndex].lemma = lemma.replace(/^to\s+/, '');
    tokens[mainIndex].grammarForm = grammarForm;
  }
}

function grammarFormFromVerb(slice: CompromiseDoc): GrammarForm | null {
  const verbs = slice.verbs();
  if (!verbs.found) return null;

  const negative = verbs.isNegative().found;
  const progressive =
    slice.has('#Gerund') ||
    slice.has('am #Gerund') ||
    slice.has('is #Gerund') ||
    slice.has('are #Gerund') ||
    slice.has('was #Gerund') ||
    slice.has('were #Gerund') ||
    slice.has('been #Gerund');

  const past =
    verbs.toPastTense().text() === slice.text() ||
    slice.has('#PastTense') ||
    slice.has('did') ||
    slice.has('was') ||
    slice.has('were') ||
    slice.has('had');

  // Heuristic: if original contains "did/was/were/had" treat as past
  const raw = slice.text('normal').toLowerCase();
  const tense: GrammarForm['tense'] =
    /\b(did|was|were|had|been)\b/.test(raw) || past ? 'past' : 'present';

  return { tense, negative, progressive };
}
