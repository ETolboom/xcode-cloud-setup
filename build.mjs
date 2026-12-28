// node build.mjs (on a Mac) puts the page and the signed shortcut in docs/, which GitHub Pages serves.
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
const here = p => new URL(p, import.meta.url);
const source = readFileSync(here('loop-xcode-cloud.js'), 'utf8'), page = readFileSync(here('page.html'), 'utf8');
const out = 'docs/'; mkdirSync(here(out), { recursive: true });
const mark = 'javascript:' + encodeURIComponent(source + ';void 0');
writeFileSync(here(out + 'index.html'), page.replace('BOOKMARK_TEXT', () => mark));
writeFileSync(here('bookmarklet.txt'), mark);
const name = 'Set Up Loop Builds.shortcut', raw = `${mkdtempSync(tmpdir() + '/loop-shortcut-')}/${name}`; // its own folder: two builds at once must not mix
execFileSync('python3', ['-I', here('shortcut.py').pathname, raw], { input: source });
execFileSync('shortcuts', ['sign', '--mode', 'anyone', '--input', raw, '--output', here(out).pathname + name], { timeout: 50000, stdio: ['ignore', 'ignore', 'pipe'] });
const needle = "HOST = 'appstoreconnect.apple.com'", file = readFileSync(raw);
if (!file.includes(needle) && !file.includes(Buffer.from(needle, 'utf16le').swap16())) throw new Error('wrong host in the shortcut'); // plists use UTF-16 for text with curly quotes
console.log('built', out);
