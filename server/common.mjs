import { execFileSync, spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { lastName } from '../first-load/users.mjs';

export const root = import.meta.dirname;
const run = path.resolve(root, process.env.RUN_DIR ?? 'run');
/** Every server gets this one CPU core. */
export const core = process.env.SERVER_CORE ?? '2';
export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
export const check = (condition, message) => { if (!condition) throw new Error(message); };
export const median = values => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];

const running = new Set();
const signal = (server, name) => { for (const pid of server.pids) try { process.kill(-pid, name); } catch { /* It has stopped. */ } };
process.on('exit', () => { for (const server of running) signal(server, 'SIGKILL'); });
for (const name of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(name, () => process.exit(1));
process.on('uncaughtException', error => { console.error(error); process.exit(1); });

export function launch(server) {
  fs.mkdirSync(run, { recursive: true });
  server.log = path.join(run, `${server.name}.log`);
  const log = fs.openSync(server.log, 'w');
  // Each command gets a process group of its own, so that stop() also reaches the workers it starts.
  server.pids = server.commands.map(command => spawn('taskset', ['-c', server.cores ?? core, ...command], { cwd: server.cwd, env: server.env, detached: true, stdio: ['ignore', log, log] }).pid);
  fs.closeSync(log);
  running.add(server);
}

const alive = pid => { try { process.kill(-pid, 0); return true; } catch { return false; } };
export async function stop(...servers) {
  const ours = servers.filter(server => running.has(server));
  for (const server of ours) signal(server, 'SIGTERM');
  for (let wait = 0; wait < 60 && ours.some(server => server.pids.some(alive)); wait++) await sleep(50);
  for (const server of ours) { signal(server, 'SIGKILL'); running.delete(server); }
}

export async function untilReady(server) {
  for (let attempt = 0; attempt < 100; attempt++) {
    try { const response = await fetch(server.url), html = await response.text(); if (response.ok && html.includes(lastName)) return html; } catch { /* Not ready. */ }
    await sleep(200);
  }
  throw new Error(`${server.name} did not send the page:\n${fs.readFileSync(server.log, 'utf8')}`);
}

const ticks = Number(execFileSync('getconf', ['CLK_TCK']));
/** CPU seconds that these processes and everything they started have used. */
export function cpu(pids) {
  const all = new Map();
  for (const entry of fs.readdirSync('/proc')) if (/^\d+$/.test(entry)) {
    try {
      const text = fs.readFileSync(`/proc/${entry}/stat`, 'utf8'), fields = text.slice(text.lastIndexOf(')') + 2).split(' ');
      all.set(Number(entry), { parent: Number(fields[1]), used: Number(fields[11]) + Number(fields[12]) });
    } catch { /* The process ended. */ }
  }
  const ours = pid => { for (let at = pid; at > 1; at = all.get(at)?.parent ?? 0) if (pids.includes(at)) return true; return false; };
  return [...all].reduce((total, [pid, { used }]) => total + (ours(pid) ? used : 0), 0) / ticks;
}

const laravel = path.join(root, 'laravel');
const version = (command, args) => spawnSync(command, args, { cwd: laravel, encoding: 'utf8' }).stdout?.split('\n')[0].trim();
export function save(name, result) {
  const versions = Object.fromEntries([['cossack', '@cossackframework/core'], ['astro-react', 'astro'], ['tanstack-start', '@tanstack/react-start'], ['next', 'next']]
    .map(([app, module]) => [app, JSON.parse(fs.readFileSync(path.join(root, '../first-load/apps', app, 'node_modules', module, 'package.json'), 'utf8')).version]));
  fs.mkdirSync(path.join(root, 'results'), { recursive: true });
  fs.writeFileSync(path.join(root, 'results', `${name}.json`), `${JSON.stringify({ date: new Date().toISOString().slice(0, 10), machine: process.env.MACHINE, cpu: os.cpus()[0].model, threads: os.cpus().length, memoryGiB: Number((os.totalmem() / 2 ** 30).toFixed(1)), loadAverage: Number(os.loadavg()[0].toFixed(1)), node: process.version, versions,
    php: { laravel: version('php', ['artisan', '--version']), fpm: version('php', ['-v']), octane: version('./frankenphp', ['version']) }, ...result }, null, 2)}\n`);
}

/** Linux counts, in microseconds, how long programs had to wait for the disk. */
function disk() {
  const text = fs.readFileSync('/proc/pressure/io', 'utf8');
  return { now: Number(text.match(/some avg10=([\d.]+)/)[1]), waited: Number(text.match(/some .*total=(\d+)/)[1]) };
}
/** Waits until the disk is quiet, runs the test, and runs it again if another program kept the disk busy. */
export async function undisturbed(name, test) {
  for (let attempt = 1; ; attempt++) {
    for (let wait = 0; disk().now > 5; wait++) { check(wait < 1800, 'the disk was busy for an hour'); await sleep(2000); }
    const before = disk().waited, from = performance.now();
    const result = await test();
    const share = (disk().waited - before) / 1000 / (performance.now() - from);
    if (share < 0.2) return result;
    // A test can itself wait for the disk, so it does not try for ever. The output says so.
    if (attempt === 6) { console.log(`${name}: disturbed, ${Math.round(share * 100)}%`); return result; }
  }
}
