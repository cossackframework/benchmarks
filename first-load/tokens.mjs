// How much code did we write on top of each starter, in tokens? A language model reads and writes code in tokens.
import fs from 'node:fs';
import path from 'node:path';
import { encode } from 'gpt-tokenizer/encoding/o200k_base';
import { root } from './apps.mjs';

const changes = {
  cossack: 'changes/cossack.diff', 'astro-react': 'changes/astro-react.diff', 'tanstack-start': 'changes/tanstack-start.diff', next: 'changes/next.diff', laravel: '../server/changes/laravel.diff',
};
/** Settings, and a layout that `artisan livewire:layout` writes. */
const skipped = /(^|\/)\.[^/]*$|layouts\/app\.blade\.php$/;
/** Reads, checks and writes users.json. The four JavaScript apps have the same file. */
const storage = /users(\.server)?\.ts$|app\/Users\.php$/;
const count = files => ({ tokens: files.reduce((total, file) => total + file.tokens, 0), lines: files.reduce((total, file) => total + file.lines, 0) });

const results = {};
for (const [name, file] of Object.entries(changes)) {
  const files = fs.readFileSync(path.join(root, file), 'utf8').split(/^diff --git /m).slice(1).map(part => {
    const added = part.slice(part.indexOf('\n@@')).split('\n').filter(line => line.startsWith('+')).map(line => line.slice(1));
    return { path: part.match(/ b\/(.+)/)[1], tokens: encode(added.join('\n')).length, lines: added.filter(line => line.trim()).length };
  }).filter(({ path: at }) => !skipped.test(at));
  results[name] = { ...count(files), page: count(files.filter(one => !storage.test(one.path))), storage: count(files.filter(one => storage.test(one.path))), files };
}
fs.writeFileSync(path.join(root, 'tokens.json'), `${JSON.stringify({ tokenizer: 'o200k_base', results }, null, 2)}\n`);
console.table(Object.fromEntries(Object.entries(results).map(([name, { tokens, lines, page, storage: store }]) => [name, { tokens, lines, 'page tokens': page.tokens, 'page lines': page.lines, 'storage tokens': store.tokens }])));
