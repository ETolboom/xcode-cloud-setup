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
// completion() tells Shortcuts the script is done; the form stays on the page.
const python = `import plistlib,sys
w={"WFWorkflowMinimumClientVersion":900,"WFWorkflowMinimumClientVersionString":"900","WFWorkflowClientVersion":"2600.0",
"WFWorkflowIcon":{"WFWorkflowIconStartColor":463140863,"WFWorkflowIconGlyphNumber":59511},"WFWorkflowTypes":["ActionExtension"],
"WFWorkflowInputContentItemClasses":["WFSafariWebPageContentItem"],"WFWorkflowOutputContentItemClasses":[],"WFWorkflowImportQuestions":[],
"WFWorkflowHasShortcutInputVariables":True,"WFWorkflowActions":[{"WFWorkflowActionIdentifier":"is.workflow.actions.runjavascriptonwebpage",
"WFWorkflowActionParameters":{"WFJavaScript":sys.stdin.read(),"WFInput":{"Value":{"Type":"ExtensionInput"},"WFSerializationType":"WFTextTokenAttachment"}}}]}
plistlib.dump(w,open(sys.argv[1],"wb"),fmt=plistlib.FMT_BINARY)`;
const name = 'Set Up Loop Builds.shortcut', raw = `${mkdtempSync(tmpdir() + '/loop-shortcut-')}/${name}`; // its own folder: two builds at once must not mix
execFileSync('python3', ['-I', '-c', python, raw], { input: source + '\ncompletion();' });
execFileSync('shortcuts', ['sign', '--mode', 'anyone', '--input', raw, '--output', here(out).pathname + name], { timeout: 50000, stdio: ['ignore', 'ignore', 'pipe'] });
const needle = "HOST = 'appstoreconnect.apple.com'", file = readFileSync(raw);
if (!file.includes(needle) && !file.includes(Buffer.from(needle, 'utf16le').swap16())) throw new Error('wrong host in the shortcut'); // plists use UTF-16 for text with curly quotes
console.log('built', out);
