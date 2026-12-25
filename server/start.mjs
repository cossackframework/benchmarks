// How long from starting the server to a complete page? And to the second page?
import fs from 'node:fs';
import { check, core, launch, median, save, sleep, stop, undisturbed } from './common.mjs';
import { opens, page } from './ask.mjs';
import { reset } from '../first-load/users.mjs';
import { servers } from './servers.mjs';

const rounds = Number(process.env.ROUNDS ?? 9);
const wanted = process.argv.slice(2);
const list = servers().filter(server => !wanted.length || wanted.includes(server.name));

for (const server of list) reset(server.cwd);
const results = Object.fromEntries(list.map(server => [server.name, { rounds: [] }]));
for (let round = 0; round < rounds; round++) for (let index = 0; index < list.length; index++) {
  const server = list[(index + round * 3) % list.length];
  results[server.name].rounds.push(await undisturbed(server.name, async () => {
    check(!await opens(server.url), 'an earlier server still runs');
    // 1. Ask at once.
    const from = performance.now();
    launch(server);
    while (!await opens(server.url)) { check(performance.now() - from < 30_000, `${server.name} did not open its port`); await sleep(2); }
    const port = performance.now() - from;
    const firstPage = await page(server.url, from);
    const secondPage = await page(server.url, performance.now());
    await sleep(100);
    const says = fs.readFileSync(server.log, 'utf8').match(/Ready in ([\d.]+)\s*(ms|s)/);
    await stop(server);
    // 2. Start again, let it rest for two seconds, and then ask.
    launch(server);
    while (!await opens(server.url)) await sleep(2);
    await sleep(2000);
    const afterRest = await page(server.url, performance.now());
    await stop(server);
    return { port, firstPage, secondPage, afterRest, ...(says && { says: Number(says[1]) * (says[2] === 's' ? 1000 : 1) }) };
  }));
}
for (const result of Object.values(results)) for (const key of Object.keys(result.rounds[0])) result[key] = Number(median(result.rounds.map(round => round[key])).toFixed(1));
for (const result of Object.values(results)) result.rounds = result.rounds.map(round => Math.round(round.firstPage));
if (!wanted.length) save('start', { core, results });
console.table(results);
process.exit();
