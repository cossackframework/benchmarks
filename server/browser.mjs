// What a reader sees, and when: the first byte, the first paint, the largest paint, and a Delete button that works.
import http from 'node:http';
import net from 'node:net';
import zlib from 'node:zlib';
import { chromium } from 'playwright';
import { check, core, launch, median, save, stop, untilReady } from './common.mjs';
import { lastDelete, reset, rows } from '../first-load/users.mjs';
import { servers } from './servers.mjs';

const rounds = Number(process.env.ROUNDS ?? 9);
const wanted = process.argv.slice(2);
const list = servers().filter(server => server.name !== 'plain-node' && (!wanted.length || wanted.includes(server.name)));
/** `phone` has the network and CPU limits that Lighthouse uses for a phone. */
const profiles = {
  desktop: null,
  phone: { latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8, slowdown: 4 },
};

/** Some of these servers compress and others leave it to a proxy. So each one is behind this proxy, which does it for all, and sends each part at once. */
function proxy(server) {
  const target = new URL(server.url);
  return new Promise(resolve => {
    const front = http.createServer((request, response) => {
      const { 'accept-encoding': _, ...headers } = request.headers;
      const onward = http.request({ host: '127.0.0.1', port: target.port, path: request.url, method: request.method, headers }, answer => {
        const { 'content-length': __, ...rest } = answer.headers;
        if (!/text|javascript|json|svg/.test(rest['content-type'] ?? '')) { response.writeHead(answer.statusCode, answer.headers); answer.pipe(response); return; }
        response.writeHead(answer.statusCode, { ...rest, 'content-encoding': 'gzip' });
        const gzip = zlib.createGzip({ level: 6, flush: zlib.constants.Z_SYNC_FLUSH });
        gzip.pipe(response);
        answer.pipe(gzip);
      });
      onward.on('error', () => { response.statusCode = 502; response.end(); });
      request.pipe(onward);
    });
    // WebSockets pass through as they are. No page here opens one.
    front.on('upgrade', (request, socket, head) => {
      const onward = net.connect(Number(target.port), '127.0.0.1', () => {
        onward.write(`${request.method} ${request.url} HTTP/1.1\r\n${Object.entries(request.headers).map(([name, value]) => `${name}: ${value}`).join('\r\n')}\r\n\r\n`);
        onward.write(head);
        onward.pipe(socket).pipe(onward);
      });
      for (const end of [socket, onward]) end.on('error', () => { socket.destroy(); onward.destroy(); });
    });
    front.listen(Number(target.port) + 1000, '127.0.0.1', () => resolve(front));
  });
}

async function visit(browser, server, limits) {
  // The last visit deleted a user.
  reset(server.cwd);
  const context = await browser.newContext({ viewport: limits ? { width: 390, height: 844 } : { width: 1280, height: 800 } });
  try {
    const page = await context.newPage(), session = await context.newCDPSession(page);
    if (limits) {
      const { slowdown, ...network } = limits;
      await session.send('Network.enable');
      await session.send('Network.emulateNetworkConditions', { offline: false, ...network });
      await session.send('Emulation.setCPUThrottlingRate', { rate: slowdown });
    }
    await page.addInitScript(({ rows, lastDelete }) => {
      const seen = window.seen = { blocked: 0 };
      new PerformanceObserver(list => { for (const entry of list.getEntries()) seen.largest = entry.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver(list => { for (const entry of list.getEntries()) seen.blocked += Math.max(0, entry.duration - 50); }).observe({ type: 'longtask', buffered: true });
      // Presses the button every 25 ms until a press sends something to the server, and then waits for the shorter table.
      // It must not go on after that: Next.js runs its server functions one after another and shows the result at the end.
      let pressed = -1, handled = false;
      const sends = () => { if (performance.now() - pressed < 24) handled = true; };
      const { fetch } = window, { send } = XMLHttpRequest.prototype, socket = WebSocket.prototype.send;
      window.fetch = function (input, options) { if ((options?.method ?? input?.method ?? 'GET').toUpperCase() === 'POST') sends(); return fetch.apply(this, arguments); };
      XMLHttpRequest.prototype.send = function () { sends(); return send.apply(this, arguments); };
      WebSocket.prototype.send = function () { sends(); return socket.apply(this, arguments); };
      const press = () => {
        const button = document.querySelector(lastDelete), count = document.querySelectorAll(rows).length;
        if (button && seen.from === undefined) seen.from = count;
        if (button && count !== seen.from) { seen.answer = performance.now(); return; }
        // A send that was not ours: go on after a while.
        if (handled && performance.now() - pressed > 5000) handled = false;
        if (button && !handled) { pressed = performance.now(); button.click(); seen.works = pressed; }
        setTimeout(press, handled ? 4 : 25);
      };
      // The paint comes first: a click would end the search for the largest paint.
      new PerformanceObserver(list => { if (list.getEntriesByName('first-contentful-paint').length) setTimeout(press, 50); }).observe({ type: 'paint', buffered: true });
    }, { rows, lastDelete });
    await page.goto(server.front, { waitUntil: 'commit' });
    await page.waitForFunction(() => window.seen.answer, null, { timeout: 30_000, polling: 50 });
    return await page.evaluate(() => {
      const [navigation] = performance.getEntriesByType('navigation');
      return { firstByte: navigation.responseStart - navigation.requestStart, firstPaint: performance.getEntriesByName('first-contentful-paint')[0].startTime, largestPaint: window.seen.largest ?? null, works: window.seen.works, answer: window.seen.answer, blocked: window.seen.blocked, bytes: performance.getEntriesByType('resource').reduce((total, entry) => total + entry.encodedBodySize, navigation.encodedBodySize) };
    });
  } finally { await context.close(); }
}

const results = Object.fromEntries(list.map(server => [server.name, { desktop: [], phone: [] }]));
const browser = await chromium.launch();
const fronts = [];
try {
  for (const server of list) {
    reset(server.cwd);
    launch(server);
    await untilReady(server);
    fronts.push(await proxy(server));
    server.front = `http://127.0.0.1:${Number(new URL(server.url).port) + 1000}/`;
    // Warm: these numbers are for a server that already runs. Cold start has a test of its own.
    for (let count = 0; count < 300; count++) await (await fetch(server.url)).text();
  }
  for (let round = 0; round < rounds; round++) for (let index = 0; index < list.length; index++) {
    const server = list[(index + round * 3) % list.length];
    for (const [name, limits] of Object.entries(profiles)) results[server.name][name].push(await visit(browser, server, limits).catch(error => { throw new Error(`${server.name}, ${name}: ${error.message}`); }));
  }
} finally {
  await browser.close();
  for (const front of fronts) front.close();
  await stop(...list);
}
const summary = Object.fromEntries(Object.entries(results).map(([server, result]) => [server, Object.fromEntries(Object.entries(result).map(([profile, visits]) => [profile, Object.fromEntries(Object.keys(visits[0]).map(key => [key, visits.every(one => one[key] !== null) ? Number(median(visits.map(one => one[key])).toFixed(1)) : null]))]))]));
check(Object.keys(summary).length === list.length, 'a server is missing');
if (!wanted.length) save('browser', { core, rounds, chromium: browser.version(), profiles, results: summary });
for (const profile of Object.keys(profiles)) { console.log(profile); console.table(Object.fromEntries(Object.entries(summary).map(([name, result]) => [name, result[profile]]))); }
process.exit();
