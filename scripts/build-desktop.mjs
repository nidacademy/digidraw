/**
 * Builds the desktop app for the platform it runs on: `npm run desktop:build`.
 * On a Mac it makes the Mac app, on Windows the Windows installer, on Linux an
 * AppImage. Each needs to be built on its own platform: the server's sharp
 * binaries are per platform (the release workflow builds all three, see
 * .github/workflows/release.yml).
 *
 * 1. Next.js production build into `desktop-next/` (not `.next/`, so a running
 *    `npm run dev` keeps working).
 * 2. Copies the static files and `public/` into the standalone server, which
 *    Next leaves out on purpose.
 * 3. Packages it with electron-builder (config in package.json → "build").
 *
 * Result: dist-desktop/DigiDraw-<version>-arm64.dmg (and the .app under dist-desktop/mac-arm64),
 * dist-desktop/DigiDraw-<version>-Setup-x64.exe (and the app under dist-desktop/win-unpacked),
 * or dist-desktop/DigiDraw-<version>-x86_64.AppImage (and the app under dist-desktop/linux-unpacked).
 * Pass --dir to skip the installer and only make the app folder (faster).
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const distDir = 'desktop-next';
const standalone = path.join(root, distDir, 'standalone');

const isWindows = process.platform === 'win32';

function run(cmd, args, env = {}) {
  // On Windows `npx` is `npx.cmd`, which only runs through a shell.
  const r = spawnSync(cmd, args, { cwd: root, stdio: 'inherit', shell: isWindows, env: { ...process.env, ...env } });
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

const platform = { darwin: '--mac', win32: '--win', linux: '--linux' }[process.platform];
if (!platform) {
  console.error(`The desktop app is built on macOS, Windows or Linux, not ${process.platform}.`);
  process.exit(1);
}
const dirOnly = process.argv.includes('--dir');
// Never upload from here (electron-builder would on a CI tag build); releases are made separately.
run('npx', ['electron-builder', platform, '--publish', 'never', ...(dirOnly ? ['--dir'] : [])]);
