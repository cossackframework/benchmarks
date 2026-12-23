// Starts each production build, opens the page twice with an empty cache, adds up the scripts it downloads, and uses the button.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import { apps, environment, root } from './apps.mjs';

// We compress every file ourselves, so that each server's own settings make no difference.
const gzip = body => gzipSync(body, { level: 9 }).length;
const sum = (files, key) => files.reduce((total, file) => total + file[key], 0);
const check = (condition, message) => { if (!condition) throw new Error(message); };

async function waitFor(url, server) {
  for (let attempt = 0; attempt < 80; attempt++) {
    check(server.exitCode === null, 'the server stopped');
    try { return await (await fetch(url)).text(); } catch { await new Promise(resolve => setTimeout(resolve, 250)); }
  }
  throw new Error('the server did not answer in 20 seconds');
}

async function visit(browser, url) {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    const scripts = [], pending = [], errors = [];
    let html;
    page.on('pageerror', error => errors.push(String(error)));
    page.on('response', response => pending.push((async () => {
      const type = response.headers()['content-type'] ?? '';
      const isPage = response.request().resourceType() === 'document';
      if (!isPage && !type.includes('javascript')) return;
      const body = await response.body();
      const file = { path: new URL(response.url()).pathname, bytes: body.length, gzip: gzip(body) };
      if (isPage) html = file; else scripts.push(file);
    })()));
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    await Promise.all(pending);
    const measured = { scripts: scripts.toSorted((a, b) => a.path.localeCompare(b.path)), html };

    check(await page.locator('main ul li').count() === 3, 'the page does not show three notes');
    const button = page.locator('main button');
    const likes = async () => Number((await button.innerText()).match(/\d+/)[0]);
    const before = await likes();
    await page.evaluate(() => { window.stillHere = true; });
    for (const wanted of [before + 1, before + 2]) {
      await button.click();
      await page.waitForFunction(count => Number(document.querySelector('main button').innerText.match(/\d+/)[0]) === count, wanted, { timeout: 15_000 });
    }
    check(await page.evaluate(() => window.stillHere === true), 'the button reloaded the page');
    await page.reload({ waitUntil: 'networkidle' });
    check(await likes() === before + 2, 'the server did not keep the likes');
    check(!errors.length, errors.join('\n'));
    return measured;
  } finally { await context.close(); }
}

/** Lines that are not blank and that we added to the framework's starter. */
const linesAdded = name => fs.readFileSync(path.join(root, 'changes', `${name}.diff`), 'utf8').split('\n')
  .filter(line => line.startsWith('+') && !line.startsWith('+++') && line.slice(1).trim()).length;

const results = {};
const browser = await chromium.launch();
try {
  for (const app of apps) {
    const server = spawn(process.execPath, app.start, { cwd: app.folder, env: environment(app), stdio: ['ignore', 'pipe', 'pipe'] });
    let log = '';
    for (const stream of [server.stdout, server.stderr]) stream.on('data', data => { log += data; });
    try {
      const source = await waitFor(app.url, server);
      check(source.includes('Guestbook') && source.includes('Lovely site'), 'the server did not send the content in the page');
      const first = await visit(browser, app.url), second = await visit(browser, app.url);
      check(sum(first.scripts, 'gzip') === sum(second.scripts, 'gzip'), 'two visits downloaded different scripts');
      const { version } = JSON.parse(fs.readFileSync(path.join(app.folder, 'node_modules', app.framework, 'package.json'), 'utf8'));
      results[app.name] = { framework: app.framework, version, scriptGzip: sum(first.scripts, 'gzip'), scriptBytes: sum(first.scripts, 'bytes'), htmlGzip: first.html.gzip, linesAdded: linesAdded(app.name), scripts: first.scripts };
    } catch (error) {
      console.error(`${app.name}: ${error.message}\n${log}`);
      process.exitCode = 1;
    } finally {
      if (server.exitCode === null) { server.kill(); await once(server, 'exit'); }
    }
  }
  const chromiumVersion = browser.version();
  if (!process.exitCode) fs.writeFileSync(path.join(root, 'results.json'), `${JSON.stringify({ date: new Date().toISOString().slice(0, 10), node: process.version, chromium: chromiumVersion, results }, null, 2)}\n`);
} finally { await browser.close(); }

console.table(Object.fromEntries(Object.entries(results).map(([name, result]) => [name, { version: result.version, 'script (KB, gzip)': (result.scriptGzip / 1000).toFixed(1), 'lines added': result.linesAdded }])));
