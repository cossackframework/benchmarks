// How many times a second can one CPU core make the page? Linux only: it uses taskset and /proc.
import { execFileSync, spawn } from 'node:child_process';
import path from 'node:path';
import { chromium } from 'playwright';
import { check, core, cpu, launch, median, root, save, sleep, stop, untilReady } from './common.mjs';
import { reset, useApp } from '../first-load/users.mjs';
import { servers, workers } from './servers.mjs';

const loadCores = process.env.LOAD_CORES ?? '4-7';
const connections = Number(process.env.CONNECTIONS ?? 32);
const rounds = Number(process.env.ROUNDS ?? 5);
const seconds = Number(process.env.SECONDS ?? 5);
const warmUp = Number(process.env.WARM_UP ?? 20);
const wanted = process.argv.slice(2);
/** Raw requests, with keep-alive and no compression, from other cores. */
function load(url, duration) {
  return new Promise((resolve, reject) => {
    const child = spawn('taskset', ['-c', loadCores, process.execPath, path.join(root, 'node_modules/autocannon/autocannon.js'), '--json', '--no-progress', '-c', String(connections), '-w', '4', '-d', String(duration), url], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', log = '';
    child.stdout.on('data', data => { out += data; }); child.stderr.on('data', data => { log += data; });
    child.on('exit', () => { try { resolve(JSON.parse(out)); } catch { reject(new Error(log || 'autocannon gave no result')); } });
  });
}

/** A core can be slow for a while: other programs share its physical core, its cache and its clock. */
const pace = () => Number(execFileSync('taskset', ['-c', core, process.execPath, path.join(root, 'pace.mjs')], { encoding: 'utf8' }));
let best = Math.min(...Array.from({ length: 10 }, pace));

const browser = await chromium.launch();
/** The app must work, and the next page must have the changes, so it is not a cached copy. */
async function use(server) {
  const page = await browser.newPage();
  try { await page.goto(server.url, { waitUntil: 'networkidle' }); await useApp(page, server.cwd); } finally { await page.close(); reset(server.cwd); }
}

const list = servers().filter(server => !wanted.length || wanted.includes(server.name));
const results = {};
try {
  for (const server of list) {
    reset(server.cwd);
    launch(server);
    const html = await untilReady(server);
    if (server.name !== 'plain-node') await use(server).catch(error => { throw new Error(`${server.name}: ${error.message}`); });
    results[server.name] = { rounds: [], htmlBytes: Buffer.byteLength(html) };
    // Node.js and PHP both get faster while they learn which code is hot. The rounds start after that.
    await load(server.url, warmUp);
  }
  // Every server runs once in each round, in a new order, so that a busy minute on this computer does not hit only one of them.
  for (let turn = 0; turn < rounds; turn++) for (let index = 0; index < list.length; index++) {
    const server = list[(index + turn * 3) % list.length], { pids } = server;
    let kept;
    for (let attempt = 0; attempt < 3 || !kept; attempt++) {
      await load(server.url, 1);
      const paceBefore = pace(), before = cpu(pids), result = await load(server.url, seconds), used = cpu(pids) - before, slowest = Math.max(paceBefore, pace());
      best = Math.min(best, paceBefore);
      check(!result.errors && !result.timeouts && !result.non2xx && result['2xx'] > 0, `${server.name} answered with errors`);
      const round = { perSecond: Math.round(result['2xx'] / result.duration), perCpuSecond: Math.round(result['2xx'] / used), cpuShare: Number((used / result.duration).toFixed(2)), slower: Number((slowest / best - 1).toFixed(2)) };
      // One core can give one CPU second a second. More means that the clock of the load generator was wrong, and much less that another program had the core.
      const odd = round.cpuShare < 0.85 || round.cpuShare > 1.12;
      if (!odd && (!kept || round.slower < kept.slower)) kept = round;
      if (!odd && round.slower < 0.2) break;
      check(attempt < 20, `${server.name} never had the core to itself`);
      await sleep(500);
    }
    results[server.name].rounds.push(kept);
    console.log(`${turn + 1}/${rounds} ${server.name}: ${kept.perSecond}, core ${Math.round(kept.slower * 100)}% slower`);
  }
} finally {
  await stop(...list);
  await browser.close();
}
for (const result of Object.values(results)) for (const key of ['perSecond', 'perCpuSecond', 'cpuShare']) result[key] = median(result.rounds.map(round => round[key]));

if (!wanted.length) save('requests', { core, connections, seconds, warmUp, phpWorkers: workers, results });
console.table(Object.fromEntries(Object.entries(results).map(([name, result]) => [name, { 'requests/s': result.perSecond, 'per CPU second': result.perCpuSecond, 'CPU share': result.cpuShare, rounds: result.rounds.map(round => round.perSecond).join(' '), 'core slower': result.rounds.map(round => Math.round(round.slower * 100)).join(' '), 'HTML bytes': result.htmlBytes }])));
process.exit();
