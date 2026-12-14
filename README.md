# VocabMixer

Chrome extension that mixes Japanese words into English pages for incidental learning.

## Features

- Offline English→Japanese dictionary (JMdict + JLPT + KANJIDIC2)
- Configurable % / max words / word types / JLPT levels
- Furigana display, click-to-reveal, meaning popup with audio & examples
- Verb tense matching (past / negative / progressive)
- Optional Chrome on-device Translator for sense picking
- Import custom CSV/JSON dictionaries
- Saved vocab + Anki CSV export + daily stats

## Requirements

- Node 22+
- Chrome 138+ recommended (for Translator API)

## Setup

```bash
npm install
npm run build
```

### Install in Chrome

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select the visible folder: `release/chrome`

### Ship a GitHub Release

`npm run build` also writes `release/vocabmixer-0.1.0-chrome.zip`.  
Upload that zip on the GitHub Release page. Users unzip it, then **Load unpacked** on the unzipped folder.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev mode with hot reload |
| `npm run build` | Build data + extension + `release/` package |
| `npm run package` | Copy/zip into `release/` only (after a build) |
| `npm run build:data` | Rebuild dictionary from JMdict |
| `npm test` | Unit tests |

## Manual test page

Open `test-pages/sample.html` in Chrome with the extension loaded.

## Privacy

- Dictionary lookups stay on-device (IndexedDB in the extension origin)
- Optional Tatoeba requests only when opening a meaning popup with examples enabled
- No analytics

## Licence notes

See `public/data/en-ja/ATTRIBUTION.md` for dictionary attribution.
