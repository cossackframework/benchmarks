// Builds the four Node.js apps in ../first-load, and Laravel. Needs PHP 8.3 or later, PHP-FPM, nginx, Composer and FrankenPHP (see the README).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { shell } from '../first-load/apps.mjs';
import { reset } from '../first-load/users.mjs';
import { laravel } from './servers.mjs';

const step = (command, args, cwd) => {
  console.log(`\n== ${command} ${args.join(' ')}`);
  const { status, error } = spawnSync(command, args, { cwd, stdio: 'inherit', env: shell });
  if (status !== 0) { console.error(error?.message ?? `failed with ${status}`); process.exit(1); }
};

step(process.execPath, ['setup.mjs'], path.join(import.meta.dirname, '../first-load'));
const dynamic = path.join(import.meta.dirname, 'next-dynamic');
reset(dynamic);
reset(laravel);
step('pnpm', ['install', '--frozen-lockfile'], dynamic);
step('pnpm', ['run', 'build'], dynamic);
if (!fs.existsSync(path.join(laravel, 'frankenphp'))) { console.error('Put the FrankenPHP program at server/laravel/frankenphp first.'); process.exit(1); }
const fresh = !fs.existsSync(path.join(laravel, '.env'));
if (fresh) fs.copyFileSync(path.join(laravel, '.env.example'), path.join(laravel, '.env'));
// No scripts: the starter's own would create a database, and this app has none.
step('composer', ['install', '--no-dev', '--optimize-autoloader', '--no-scripts', '--no-interaction'], laravel);
step('php', ['artisan', 'package:discover'], laravel);
if (fresh) step('php', ['artisan', 'key:generate', '--force'], laravel);
step('php', ['artisan', 'octane:install', '--server=frankenphp', '--no-interaction'], laravel);
step('php', ['artisan', 'optimize'], laravel);
