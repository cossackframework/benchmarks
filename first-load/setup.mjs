// Installs each app from its lockfile and builds it, one after the other.
import { spawnSync } from 'node:child_process';
import { apps, environment, shell } from './apps.mjs';
import { reset } from './users.mjs';

for (const app of apps) {
  console.log(`\n== ${app.name}`);
  reset(app.folder);
  // NODE_ENV=production would leave out the build tools, so the install does not get it.
  for (const [args, env] of [[['install', '--frozen-lockfile'], shell], [['run', 'build'], environment(app)]]) {
    const { status } = spawnSync('pnpm', args, { cwd: app.folder, stdio: 'inherit', env });
    if (status !== 0) { console.error(`${app.name}: pnpm ${args.join(' ')} failed`); process.exit(1); }
  }
}
