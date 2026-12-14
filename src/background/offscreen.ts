const OFFSCREEN_PATH = 'offscreen.html';

export async function ensureOffscreenDocument(): Promise<void> {
  const contexts = await browser.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT' as browser.runtime.ContextType],
  });
  if (contexts.length) return;

  await browser.offscreen.createDocument({
    url: OFFSCREEN_PATH,
    reasons: ['DOM_PARSER'],
    justification: 'Run Chrome Translator API for context sense picking (not available in service workers)',
  });
}

export async function sendToOffscreen<T>(message: unknown): Promise<T> {
  await ensureOffscreenDocument();
  return browser.runtime.sendMessage(message) as Promise<T>;
}
