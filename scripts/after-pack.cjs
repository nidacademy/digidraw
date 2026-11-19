/**
 * electron-builder afterPack hook (runs before the .dmg is made).
 *
 * electron-builder leaves `node_modules` folders out of `extraResources`, but
 * the Next.js standalone server needs its own (next, react…). Copy it in.
 */
const fs = require('node:fs');
const path = require('node:path');

exports.default = async function afterPack(context) {
  const app = `${context.packager.appInfo.productFilename}.app`;
  const target = path.join(context.appOutDir, app, 'Contents', 'Resources', 'app-server', 'node_modules');
  const source = path.join(context.packager.projectDir, 'desktop-next', 'standalone', 'node_modules');
  if (!fs.existsSync(source)) throw new Error(`Missing ${source}: run the Next.js build first.`);
  fs.rmSync(target, { recursive: true, force: true });
  // Keep symlinks as links (sharp's prebuilt binaries use them).
  fs.cpSync(source, target, { recursive: true, verbatimSymlinks: true });
};
