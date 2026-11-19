/**
 * Builds the Mac app: `npm run desktop:build`.
 *
 * 1. Next.js production build into `desktop-next/` (not `.next/`, so a running
 *    `npm run dev` keeps working).
 * 2. Copies the static files and `public/` into the standalone server, which
 *    Next leaves out on purpose.
 * 3. Packages it with electron-builder (config in package.json → "build").
 *
 * Result: dist-desktop/ArchDraw Studio-<version>-arm64.dmg (and the .app under dist-desktop/mac-arm64).
 * Pass --dir to skip the .dmg and only make the .app (faster).
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const distDir = 'desktop-next';
const standalone = path.join(root, distDir, 'standalone');

function run(cmd, args, env = {}) {
  const r = spawnSync(cmd, args, { cwd: root, stdio: 'inherit', env: { ...process.env, ...env } });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

rmSync(path.join(root, distDir), { recursive: true, force: true });
run('npx', ['next', 'build'], { NEXT_DIST_DIR: distDir });

if (!existsSync(path.join(standalone, 'server.js'))) {
  console.error(`No server.js in ${standalone}: the standalone build did not come out where expected.`);
  process.exit(1);
}
cpSync(path.join(root, distDir, 'static'), path.join(standalone, distDir, 'static'), { recursive: true });
cpSync(path.join(root, 'public'), path.join(standalone, 'public'), { recursive: true });
// The build machine's .env files are not part of the app: keys are entered in Settings.
for (const f of ['.env', '.env.local', '.env.production', '.env.production.local']) {
  rmSync(path.join(standalone, f), { force: true });
}

const dirOnly = process.argv.includes('--dir');
run('npx', ['electron-builder', '--mac', ...(dirOnly ? ['--dir'] : [])]);
