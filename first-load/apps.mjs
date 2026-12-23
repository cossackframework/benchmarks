import path from 'node:path';

export const root = import.meta.dirname;

/** `name` is the folder in apps/, and `start` is what each framework's own documentation runs in production. */
export const apps = [
  { name: 'cossack', port: 4711, framework: '@cossackframework/core', start: ['dist/server/index.js'] },
  { name: 'astro-react', port: 4712, framework: 'astro', start: ['dist/server/entry.mjs'] },
  { name: 'tanstack-start', port: 4713, framework: '@tanstack/react-start', start: ['.output/server/index.mjs'] },
  { name: 'next', port: 4714, framework: 'next', start: ['node_modules/next/dist/bin/next', 'start'] },
].map(app => ({ ...app, folder: path.join(root, 'apps', app.name), url: `http://localhost:${app.port}/` }));

/** Nothing else from the shell: some tools act differently when they see a CI system or a coding agent there. */
export const shell = Object.fromEntries(['PATH', 'HOME', 'USER', 'SHELL', 'LANG', 'TMPDIR', 'PNPM_HOME', 'NVM_DIR', 'PLAYWRIGHT_BROWSERS_PATH'].flatMap(name => process.env[name] ? [[name, process.env[name]]] : []));

export const environment = app => ({
  ...shell, NODE_ENV: 'production', HOST: 'localhost', PORT: String(app.port),
  NEXT_TELEMETRY_DISABLED: '1', ASTRO_TELEMETRY_DISABLED: '1',
  // Only the Cossack app reads these. The secret signs cookies, and this page has none.
  APP_ENV: 'production', APP_DEBUG: 'false', APP_URL: app.url.slice(0, -1), APP_SECRET: 'benchmark-only-secret-0123456789abcdef',
});
