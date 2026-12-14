import type { Candidate, DisplayStyle, GrammarForm, RenderedWord, Token } from '@/shared/types';

export interface SourceLanguage {
  code: string;
  analyze(text: string): Token[];
}

export interface TargetLanguage {
  code: string;
  ttsLang: string;
  displayStyles: DisplayStyle[];
  render(candidate: Candidate, form: GrammarForm | undefined, style: DisplayStyle): RenderedWord;
}

export type LanguagePair = {
  id: string;
  label: string;
  source: SourceLanguage;
  target: TargetLanguage;
  dataPath: string;
};
