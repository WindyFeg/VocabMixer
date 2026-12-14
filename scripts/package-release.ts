/**
 * Copy the WXT Chrome build into a visible release/ folder and zip it for GitHub Releases.
 * Run after: npm run build
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const SOURCE = join(ROOT, '.output', 'chrome-mv3');
const RELEASE_DIR = join(ROOT, 'release');
const CHROME_DIR = join(RELEASE_DIR, 'chrome');

function main() {
  if (!existsSync(SOURCE)) {
    console.error('[package-release] Missing .output/chrome-mv3. Run: npm run build');
    process.exit(1);
  }

  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
    version: string;
  };
  const version = pkg.version;
  const zipName = `vocabmixer-${version}-chrome.zip`;
  const zipPath = join(RELEASE_DIR, zipName);

  mkdirSync(RELEASE_DIR, { recursive: true });
  rmSync(CHROME_DIR, { recursive: true, force: true });
  cpSync(SOURCE, CHROME_DIR, { recursive: true });

  writeFileSync(
    join(RELEASE_DIR, 'INSTALL.txt'),
    `VocabMixer ${version} — Chrome install

Load unpacked (personal use)
1. Open chrome://extensions
2. Turn on Developer mode
3. Click "Load unpacked"
4. Select this folder:
   release/chrome

GitHub Release
- Upload: ${zipName}
- Users unzip it, then Load unpacked on the unzipped folder
`,
  );

  // Zip contents of chrome/ so unzipping creates manifest.json at the top level of the extract folder
  if (existsSync(zipPath)) rmSync(zipPath);
  execFileSync('zip', ['-r', '-q', zipPath, '.'], { cwd: CHROME_DIR, stdio: 'inherit' });

  console.log(`[package-release] Unpacked: ${CHROME_DIR}`);
  console.log(`[package-release] Zip:      ${zipPath}`);
  console.log('[package-release] Chrome → Load unpacked → select release/chrome');
}

main();
