// How long does each starter's own `build` script take, from nothing and again with its cache?
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { apps, environment } from '../first-load/apps.mjs';
import { check, median, save, undisturbed } from './common.mjs';

const cores = process.env.BUILD_CORES ?? '4-11';
const rounds = Number(process.env.ROUNDS ?? 5);
const wanted = process.argv.slice(2);
const list = apps.filter(app => !wanted.length || wanted.includes(app.name));
const made = ['dist', '.cossack', '.astro', '.next', '.output', '.nitro', '.tanstack', 'tsconfig.tsbuildinfo', 'node_modules/.vite', 'node_modules/.astro', 'node_modules/.nitro', 'node_modules/.cache'];

function time(app, args) {
  const from = performance.now();
  const { status, stdout, stderr } = spawnSync('taskset', ['-c', cores, 'pnpm', ...args], { cwd: app.folder, env: { ...environment(app), NO_COLOR: '1' }, encoding: 'utf8' });
  check(status === 0, `${app.name}: ${args.join(' ')} failed\n${stdout}${stderr}`);
  return { ms: performance.now() - from, text: stdout + stderr };
}

const results = Object.fromEntries(list.map(app => [app.name, { clean: [], again: [], typesInside: [], typesAlone: [] }]));
// The first round only warms up the computer's file cache.
for (let round = 0; round <= rounds; round++) for (let index = 0; index < list.length; index++) {
  const app = list[(index + round) % list.length], result = results[app.name];
  const clean = await undisturbed(app.name, () => {
    for (const name of made) fs.rmSync(path.join(app.folder, name), { recursive: true, force: true });
    return time(app, ['run', 'build']);
  });
  const again = await undisturbed(app.name, () => time(app, ['run', 'build']));
  // Next.js checks the types in its build, and the others do not, so we also time that step alone for them. Astro's starter has no TypeScript.
  const inside = clean.text.match(/Finished TypeScript.*? in ([\d.]+)\s*(ms|s)/);
  const alone = !inside && fs.existsSync(path.join(app.folder, 'node_modules/typescript')) ? time(app, ['exec', 'tsc', '--noEmit']) : null;
  if (!round) continue;
  result.clean.push(clean.ms); result.again.push(again.ms);
  if (inside) result.typesInside.push(Number(inside[1]) * (inside[2] === 's' ? 1000 : 1)); else if (alone) result.typesAlone.push(alone.ms);
}
const summary = Object.fromEntries(Object.entries(results).map(([name, result]) => [name, Object.fromEntries(Object.entries(result).filter(([, values]) => values.length).map(([key, values]) => [key, Math.round(median(values))]))]));
if (!wanted.length) save('builds', { cores, results: Object.fromEntries(Object.entries(summary).map(([name, result]) => [name, { ...result, rounds: results[name].clean.map(Math.round) }])) });
console.table(summary);
process.exit();
