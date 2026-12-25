// How long from the `dev` command to a page in the browser? From nothing, and again with the cache of the last time.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { apps, shell } from '../first-load/apps.mjs';
import { lastDelete, reset, rows, users } from '../first-load/users.mjs';
import { opens, page } from './ask.mjs';
import { check, launch, median, save, sleep, stop, undisturbed } from './common.mjs';

const cores = process.env.BUILD_CORES ?? '4-11';
const rounds = Number(process.env.ROUNDS ?? 5);
const wanted = process.argv.slice(2);
const made = ['.cossack', '.astro', '.next', '.nitro', '.tanstack', 'node_modules/.vite', 'node_modules/.astro', 'node_modules/.nitro', 'node_modules/.cache'];
// What each starter's own `dev` script runs, with a port of its own.
const commands = {
  cossack: ['node', 'scripts/dev.js'],
  'astro-react': ['node_modules/.bin/astro', 'dev', '--port', '4731'],
  'tanstack-start': ['node_modules/.bin/vite', 'dev', '--port', '4731'],
  next: ['node_modules/.bin/next', 'dev', '--port', '4731'],
};
const list = apps.filter(app => !wanted.length || wanted.includes(app.name)).map(app => ({
  name: `${app.name}-dev`, app: app.name, cwd: app.folder, url: 'http://localhost:4731/', commands: [commands[app.name]], cores,
  env: { ...shell, PORT: '4731', NO_COLOR: '1', NEXT_TELEMETRY_DISABLED: '1', ASTRO_TELEMETRY_DISABLED: '1', APP_ENV: 'development', APP_DEBUG: 'true', APP_URL: 'http://localhost:4731', APP_SECRET: 'benchmark-only-secret-0123456789abcdef' },
}));

const browser = await chromium.launch();
async function once(server) {
  check(!await opens(server.url), 'an earlier server still runs');
  reset(server.cwd);
  const from = performance.now();
  launch(server);
  try {
    while (!await opens(server.url)) { check(performance.now() - from < 60_000, `${server.name} did not open its port`); await sleep(5); }
    const port = performance.now() - from;
    const html = await page(server.url, from);
    // The HTML can come long before the page works, so a browser also has to press the button.
    const tab = await browser.newPage();
    await tab.goto(server.url, { waitUntil: 'commit' });
    const button = tab.locator(lastDelete);
    for (;;) {
      check(performance.now() - from < 60_000, `${server.name}: the button never worked`);
      await button.click({ timeout: 10_000 }).catch(() => {});
      await sleep(20);
      const left = await tab.locator(rows).count().catch(() => 0);
      if (left && left < users.length) break;
    }
    const works = performance.now() - from;
    await tab.close();
    const says = fs.readFileSync(server.log, 'utf8').match(/ready in\s+([\d.]+)\s*(ms|s)/i);
    return { port, html, works, ...(says && { says: Number(says[1]) * (says[2] === 's' ? 1000 : 1) }) };
  } catch (error) { throw new Error(`${server.name}: ${error.message}\n${fs.readFileSync(server.log, 'utf8')}`); } finally { await stop(server); }
}

const results = Object.fromEntries(list.map(server => [server.app, { clean: [], again: [] }]));
// The first round only warms up the computer's file cache.
for (let round = 0; round <= rounds; round++) for (let index = 0; index < list.length; index++) {
  const server = list[(index + round) % list.length];
  const clean = await undisturbed(server.name, () => {
    for (const name of made) fs.rmSync(path.join(server.cwd, name), { recursive: true, force: true });
    return once(server);
  });
  const again = await undisturbed(server.name, () => once(server));
  if (round) { results[server.app].clean.push(clean); results[server.app].again.push(again); }
}
await browser.close();
const summary = {};
for (const [name, result] of Object.entries(results)) for (const kind of ['clean', 'again'])
  summary[`${name} ${kind}`] = Object.fromEntries(Object.keys(result[kind][0]).map(key => [key, Math.round(median(result[kind].map(one => one[key])))]));
if (!wanted.length) save('dev', { cores, results: Object.fromEntries(Object.keys(results).map(name => [name, { clean: summary[`${name} clean`], again: summary[`${name} again`] }])) });
console.table(summary);
process.exit();
