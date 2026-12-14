# VocabMixer

**Learn Japanese while you browse.** VocabMixer is a Chrome extension that replaces a configurable share of English words on web pages with Japanese — furigana, click-to-reveal, and a meaning popup — so you pick up vocabulary through incidental reading.

<p align="center">
  <img src="docs/images/page-mixing.png" alt="English page with Japanese words mixed in (furigana + underline)" width="720" />
</p>

<p align="center">
  <img src="docs/images/meaning-popup.png" alt="Meaning popup with reading, JLPT tags, definitions, and example sentence" width="320" />
</p>

## Features

- **In-page mixing** — English words swapped for Japanese with furigana and dotted underlines
- **Meaning popup** — reading, romaji, part of speech, JLPT tags, definitions, kanji, TTS, and example sentences
- **Offline dictionary** — JMdict + JLPT + KANJIDIC2 packed for on-device lookup
- **Tunable difficulty** — control %, max words, word types, and JLPT levels
- **Grammar-aware** — verb tense matching (past / negative / progressive)
- **Optional sense picking** — Chrome on-device Translator API when available
- **Vocab workflow** — save words, mark known, export Anki-friendly CSV, track daily stats
- **Custom data** — import your own CSV/JSON dictionaries

## Requirements

- Node.js 22+
- Chrome 138+ recommended (for the optional Translator API)

## Install (Chrome)

### From a release

1. Download `vocabmixer-*-chrome.zip` from [Releases](https://github.com/WindyFeg/VocabMixer/releases)
2. Unzip it
3. Open `chrome://extensions` → enable **Developer mode**
4. **Load unpacked** → select the unzipped folder

### From source

```bash
npm install
npm run build
```

Then **Load unpacked** and select `release/chrome`.

## Development

```bash
npm install
npm run dev      # hot reload
npm test         # unit tests
npm run build    # dictionary + extension + release zip
```

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev mode with hot reload |
| `npm run build` | Build data, extension, and `release/` package |
| `npm run package` | Package into `release/` only (after a build) |
| `npm run build:data` | Rebuild the dictionary from JMdict |
| `npm test` | Run unit tests |

Manual check: open `test-pages/sample.html` with the extension loaded.

### Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Alt+Shift+O` | Show all original English words on the page |
| `Alt+Shift+V` | Enable / disable VocabMixer on the current site |

## Privacy

VocabMixer keeps learning data on your device. Dictionary lookups use IndexedDB; optional example sentences may call Tatoeba when a meaning popup is opened. There is no analytics or telemetry.

See [PRIVACY.md](PRIVACY.md) for details.

## Attribution

Dictionary data is built from JMdict, KANJIDIC2, and JLPT resources. Full credits and licenses are in [`public/data/en-ja/ATTRIBUTION.md`](public/data/en-ja/ATTRIBUTION.md).

## License

See repository license and attribution files for third-party dictionary terms.
