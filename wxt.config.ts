import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  manifest: {
    name: 'VocabMixer',
    description: 'Mix Japanese words into English pages for language learning',
    version: '0.1.0',
    permissions: ['storage', 'unlimitedStorage', 'tts', 'offscreen', 'tabs'],
    host_permissions: ['https://api.tatoeba.org/*'],
    commands: {
      'show-originals': {
        suggested_key: {
          default: 'Alt+Shift+O',
        },
        description: 'Show all original English words on this page',
      },
      'toggle-site': {
        suggested_key: {
          default: 'Alt+Shift+V',
        },
        description: 'Enable or disable VocabMixer on this site',
      },
    },
  },
});
