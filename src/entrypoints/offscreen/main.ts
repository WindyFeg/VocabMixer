type Availability = 'available' | 'downloadable' | 'downloading' | 'unavailable' | 'unsupported';

let translator: Translator | null = null;
let translatorPair = '';

browser.runtime.onMessage.addListener((message) => {
  if (!message || typeof message !== 'object') return;

  if (message.type === 'OFFSCREEN_AVAILABILITY') {
    return checkAvailability(message.sourceLanguage, message.targetLanguage);
  }

  if (message.type === 'OFFSCREEN_TRANSLATE') {
    return translate(message.text, message.sourceLanguage, message.targetLanguage);
  }

  if (message.type === 'OFFSCREEN_DOWNLOAD') {
    return downloadModel(message.sourceLanguage, message.targetLanguage);
  }
});

async function checkAvailability(
  sourceLanguage: string,
  targetLanguage: string,
): Promise<{ availability: Availability }> {
  if (!('Translator' in self)) return { availability: 'unsupported' };
  try {
    const availability = await Translator.availability({ sourceLanguage, targetLanguage });
    return { availability: availability as Availability };
  } catch {
    return { availability: 'unavailable' };
  }
}

async function downloadModel(sourceLanguage: string, targetLanguage: string) {
  if (!('Translator' in self)) return { availability: 'unsupported' as const };
  try {
    translator = await Translator.create({
      sourceLanguage,
      targetLanguage,
      monitor(m) {
        m.addEventListener('downloadprogress', (e) => {
          void browser.runtime.sendMessage({
            type: 'TRANSLATOR_PROGRESS',
            loaded: e.loaded,
          });
        });
      },
    });
    translatorPair = `${sourceLanguage}:${targetLanguage}`;
    return { availability: 'available' as const };
  } catch (err) {
    console.error('[VocabMixer] translator download failed', err);
    return { availability: 'downloadable' as const };
  }
}

async function translate(
  text: string,
  sourceLanguage: string,
  targetLanguage: string,
): Promise<{ text: string | null; error?: string }> {
  if (!('Translator' in self)) return { text: null, error: 'unsupported' };

  try {
    const pair = `${sourceLanguage}:${targetLanguage}`;
    const availability = await Translator.availability({ sourceLanguage, targetLanguage });
    if (availability !== 'available') {
      return { text: null, error: String(availability) };
    }

    if (!translator || translatorPair !== pair) {
      translator = await Translator.create({ sourceLanguage, targetLanguage });
      translatorPair = pair;
    }

    const out = await translator.translate(text);
    return { text: out };
  } catch (err) {
    console.error('[VocabMixer] translate failed', err);
    return { text: null, error: String(err) };
  }
}
