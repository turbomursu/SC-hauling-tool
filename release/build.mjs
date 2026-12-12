// Builds the SC Hauling Planner release (Windows): npm run build (node release/build.mjs)
// Output in dist/:
//   SC-Hauling-Planner-Setup-<version>.exe     per-user installer (release/setup.cs) with the program files inside; it asks
//                                              for the mode: desktop window or MFD screens
//   SC-Hauling-Planner-<version>-portable.zip  the same files, to unzip and run without installing
//   INSTALL.md, SHA256SUMS.txt
// The package holds src/, this computer's node.exe as its runtime, and Hauling Planner.exe (release/launcher.cs).
// C# is compiled with the .NET Framework compiler that comes with Windows; the icon is drawn with Microsoft Edge.
// The version is package.json's. Nothing is downloaded.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..');
const { version: VERSION } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const NAME = 'SC Hauling Planner';
const DIST = path.join(ROOT, 'dist');
const WORK = path.join(DIST, 'build');
const STAGE = path.join(WORK, NAME);
const CSC = path.join(process.env.WINDIR || 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
const EDGE = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find(p => fs.existsSync(p));
const step = text => console.log('·', text);

// The program: everything in src/ (checked by the start-up tests below).
const FILES = fs.readdirSync(path.join(ROOT, 'src')).filter(f => /\.(mjs|html|json|ps1|cs)$/.test(f)).map(f => `src/${f}`);

if (process.platform !== 'win32') throw new Error('The release is built on Windows.');
if (!fs.existsSync(CSC)) throw new Error('The .NET Framework 4 C# compiler was not found: ' + CSC);
if (!EDGE) throw new Error('Microsoft Edge is needed to draw the icon.');

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(STAGE, { recursive: true });

step(`Program files (version ${VERSION})`);
for (const f of FILES) {
  const to = path.join(STAGE, 'app', f);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(path.join(ROOT, f), to);
}
fs.writeFileSync(path.join(STAGE, 'app', 'package.json'), JSON.stringify({ name: 'sc-hauling-tool', version: VERSION, private: true, type: 'module', license: 'GPL-2.0-only' }, null, 2));
fs.writeFileSync(path.join(STAGE, 'app', 'version.json'), JSON.stringify({ version: VERSION }));

step(`Node.js ${process.version} runtime`);
fs.mkdirSync(path.join(STAGE, 'runtime'));
fs.copyFileSync(process.execPath, path.join(STAGE, 'runtime', 'node.exe'));

const install = fs.readFileSync(path.join(HERE, 'INSTALL.md'), 'utf8').replaceAll('{{version}}', VERSION);
fs.writeFileSync(path.join(STAGE, 'README.txt'), install.replace(/\n/g, '\r\n'));
fs.writeFileSync(path.join(STAGE, 'LICENSE.txt'), fs.readFileSync(path.join(ROOT, 'LICENSE'), 'utf8').replace(/\r?\n/g, '\r\n')); // GPL-2.0-only
fs.writeFileSync(path.join(STAGE, 'THIRD-PARTY-NOTICES.txt'), [
  `${NAME} ${VERSION}`, '',
  `runtime\\node.exe is Node.js ${process.version} (https://nodejs.org), Copyright Node.js contributors, released under the`,
  'MIT license with bundled components under their own licenses; the full text is at',
  `https://github.com/nodejs/node/blob/${process.version}/LICENSE`, '',
  'The planner reads Star Citizen place, ship and commodity data from the Star Citizen Wiki API',
  '(https://api.star-citizen.wiki) and keeps a copy in your data folder.', '',
  'Star Citizen is a trademark of Cloud Imperium Rights LLC. This tool is not made or endorsed by Cloud Imperium.', '',
].join('\r\n'));

// ---- icon: the window icon drawn at several sizes by Edge, stored as PNG images in an .ico ----
step('Icon');
const svg = decodeURIComponent(/<link rel="icon" href="data:image\/svg\+xml,([^"]+)"/.exec(fs.readFileSync(path.join(ROOT, 'src', 'app.html'), 'utf8'))[1]);
async function drawPng(size) {
  const html = path.join(WORK, `icon-${size}.html`), png = path.join(WORK, `icon-${size}.png`);
  fs.writeFileSync(html, `<!doctype html><html><body style="margin:0;background:transparent"><img src="data:image/svg+xml,${encodeURIComponent(svg)}" width="${size}" height="${size}" style="display:block"></body></html>`);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'hauling-icon-'));
  try {
    await new Promise((res, rej) => spawn(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--no-first-run', '--default-background-color=00000000',
      `--user-data-dir=${profile}`, `--window-size=${size},${size}`, `--screenshot=${png}`, pathToFileURL(html).href], { stdio: 'ignore' }).on('exit', res).on('error', rej));
    for (let i = 0; i < 100 && !fs.existsSync(png); i++) await new Promise(r => setTimeout(r, 100));
  } finally { try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch { /* Edge may still hold its temp profile; it is in the temp folder */ } }
  return fs.readFileSync(png);
}
const sizes = [16, 24, 32, 48, 64, 256];
const pngs = [];
for (const s of sizes) pngs.push(await drawPng(s));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((s, i) => {
  const e = 6 + 16 * i;
  header.writeUInt8(s >= 256 ? 0 : s, e); header.writeUInt8(s >= 256 ? 0 : s, e + 1);
  header.writeUInt16LE(1, e + 4); header.writeUInt16LE(32, e + 6);
  header.writeUInt32LE(pngs[i].length, e + 8); header.writeUInt32LE(offset, e + 12);
  offset += pngs[i].length;
});
const ICON = path.join(WORK, 'hauling.ico');
fs.writeFileSync(ICON, Buffer.concat([header, ...pngs]));

// ---- C# programs ----
const versionCs = path.join(WORK, 'Version.cs');
const [maj, min, pat] = VERSION.split('.').map(n => parseInt(n, 10) || 0);
fs.writeFileSync(versionCs, `using System.Reflection;
[assembly: AssemblyTitle("${NAME}")]
[assembly: AssemblyProduct("${NAME}")]
[assembly: AssemblyVersion("${maj}.${min}.${pat}.0")]
[assembly: AssemblyFileVersion("${maj}.${min}.${pat}.0")]
static class Version { public const string Text = "${VERSION}"; }
`);
const csc = (out, sources, refs, extra = []) => execFileSync(CSC, ['/nologo', '/target:winexe', '/optimize+', `/out:${out}`, `/win32icon:${ICON}`,
  ...refs.map(r => `/reference:${r}`), ...extra, ...sources], { stdio: ['ignore', 'pipe', 'inherit'] });
step('Hauling Planner.exe');
csc(path.join(STAGE, 'Hauling Planner.exe'), [path.join(HERE, 'launcher.cs'), versionCs], ['System.Windows.Forms.dll']);

// ---- start-up tests: the staged planner starts on the test Game.log in both modes; MFD mode draws both pages ----
async function startUp(mode) {
  step(`Start-up test of the packaged planner (${mode} mode)`);
  const data = path.join(WORK, 'smoke-' + mode), cache = d => JSON.stringify({ fetched: new Date().toISOString(), data: d });
  // A small copy of the wiki lists, so the check needs no internet.
  fs.mkdirSync(path.join(data, 'hauling'), { recursive: true });
  for (const [f, d] of Object.entries({
    places: [{ id: 'pt', name: 'Port Tressler', type: 'Station', system: 'stanton', x: 1e9, y: 0, z: 0 }, { id: 'eh', name: 'Everus Harbor', type: 'Station', system: 'stanton', x: 2e9, y: 0, z: 0 }],
    'cargo-ships': [{ name: 'Raft', slug: 'argo-raft', capacity: 192, grids: [{ w: 8, h: 2, l: 12, scu: 192, maxBox: 16, external: true }] }],
    commodities: ['Scrap', 'Stims'], boxes: { 1: [1, 1, 1], 2: [1, 1, 2], 4: [2, 1, 2], 8: [2, 2, 2], 16: [2, 2, 4], 24: [2, 2, 6], 32: [2, 2, 8] },
  })) fs.writeFileSync(path.join(data, 'hauling', f + '.json'), cache(d));
  const proc = spawn(path.join(STAGE, 'runtime', 'node.exe'), [path.join(STAGE, 'app', 'src', 'app.mjs'), '--mode', mode, '--no-window', '--no-screens', '--home', data,
    '--game-log', path.join(ROOT, 'tests', 'fixtures', 'game-log-hauling.log')], { stdio: ['ignore', 'ignore', 'pipe'], env: { ...process.env, SC_HAULING_LIBRARY: path.join(data, 'no-games') } });
  let err = '';
  proc.stderr.on('data', d => { err += d; });
  try {
    const lock = path.join(data, 'hauling', 'desktop', 'app.json');
    for (let i = 0; i < 150 && !fs.existsSync(lock) && proc.exitCode == null; i++) await new Promise(r => setTimeout(r, 100));
    if (!fs.existsSync(lock)) throw new Error('The packaged planner did not start:\n' + err);
    const { port, token } = JSON.parse(fs.readFileSync(lock, 'utf8'));
    const page = await fetch(`http://127.0.0.1:${port}/?t=${token}`);
    const state = await (await fetch(`http://127.0.0.1:${port}/api/state`, { headers: { 'x-token': token } })).json();
    const html = page.ok ? await page.text() : '';
    if (!html.includes('HAULING PLANNER') || state.version !== VERSION || state.mode !== mode) throw new Error(`The packaged planner did not serve its window (page ${page.status}, version ${state.version}, mode ${state.mode}, error ${state.error || '-'}).`);
    if (mode === 'mfd') {
      const pngs = ['hauling-l', 'hauling-r'].map(f => path.join(data, 'hauling', 'mfd', f + '.png'));
      for (let i = 0; i < 400 && !pngs.every(f => fs.existsSync(f)); i++) await new Promise(r => setTimeout(r, 100));
      if (!pngs.every(f => fs.existsSync(f))) throw new Error('The packaged planner did not draw the MFD pages:\n' + err);
    }
  } finally { proc.kill(); }
  await new Promise(r => setTimeout(r, 500));
  fs.rmSync(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
await startUp('window');
await startUp('mfd');

// ---- zip (one top folder) and the installer with the zip inside ----
step('Portable zip');
const zip = path.join(DIST, `SC-Hauling-Planner-${VERSION}-portable.zip`);
const ps = script => execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { stdio: ['ignore', 'pipe', 'inherit'] });
ps(`Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::CreateFromDirectory('${STAGE.replace(/'/g, "''")}', '${zip.replace(/'/g, "''")}', [IO.Compression.CompressionLevel]::Optimal, $true)`);
step('Installer');
const setup = path.join(DIST, `SC-Hauling-Planner-Setup-${VERSION}.exe`);
csc(setup, [path.join(HERE, 'setup.cs'), versionCs], ['System.Windows.Forms.dll', 'System.Drawing.dll', 'System.IO.Compression.dll', 'System.IO.Compression.FileSystem.dll'], [`/resource:${zip},payload.zip`]);

fs.writeFileSync(path.join(DIST, 'INSTALL.md'), install);
const sums = [setup, zip].map(f => `${crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')}  ${path.basename(f)}`).join('\n') + '\n';
fs.writeFileSync(path.join(DIST, 'SHA256SUMS.txt'), sums);
fs.rmSync(WORK, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
for (const f of fs.readdirSync(DIST)) console.log(`  ${f}  ${(fs.statSync(path.join(DIST, f)).size / 1e6).toFixed(1)} MB`);
