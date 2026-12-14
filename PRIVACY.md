# VocabMixer privacy

VocabMixer is designed to keep learning data on your device.

## What stays local

- Page text analysis and word replacement run in the page tab
- Dictionary lookups use IndexedDB in the extension origin
- Saved vocabulary, known words, stats, and imports stay on your device
- Chrome's on-device Translator (optional) runs locally after you download the language pack

## What may leave your device

- If example sentences are enabled, opening a meaning popup requests one sentence from `https://api.tatoeba.org` for the Japanese word shown
- No analytics, accounts, or telemetry

## Permissions

- `storage` / `unlimitedStorage` — settings and dictionary
- `tts` — pronunciation in the popup
- `offscreen` — host the on-device Translator
- `tabs` — toolbar actions for the active tab
- Host access to Tatoeba for optional examples
