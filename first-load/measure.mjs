// Starts each production build, opens the page twice with an empty cache, adds up the scripts it downloads, and uses the app.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import { apps, environment, root } from './apps.mjs';
import { lastName, reset, useApp } from './users.mjs';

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

async function visit(browser, { url, folder }) {
  reset(folder);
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

    await useApp(page, folder);
    check(!errors.length, errors.join('\n'));
    return measured;
  } finally { await context.close(); }
}

const results = {};
const browser = await chromium.launch();
try {
  for (const app of apps) {
    reset(app.folder);
    const server = spawn(process.execPath, app.start, { cwd: app.folder, env: environment(app), stdio: ['ignore', 'pipe', 'pipe'] });
    let log = '';
    for (const stream of [server.stdout, server.stderr]) stream.on('data', data => { log += data; });
    try {
      const source = await waitFor(app.url, server);
      check(source.includes('Users') && source.includes(lastName), 'the server did not send the content in the page');
      const first = await visit(browser, app), second = await visit(browser, app);
      check(sum(first.scripts, 'gzip') === sum(second.scripts, 'gzip'), 'two visits downloaded different scripts');
      const { version } = JSON.parse(fs.readFileSync(path.join(app.folder, 'node_modules', app.framework, 'package.json'), 'utf8'));
      results[app.name] = { framework: app.framework, version, scriptGzip: sum(first.scripts, 'gzip'), scriptBytes: sum(first.scripts, 'bytes'), htmlGzip: first.html.gzip, scripts: first.scripts };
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

console.table(Object.fromEntries(Object.entries(results).map(([name, result]) => [name, { version: result.version, 'script (KB, gzip)': (result.scriptGzip / 1000).toFixed(1) }])));
