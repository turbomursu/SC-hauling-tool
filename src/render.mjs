// Draws an MFD page (HTML) into a PNG with Microsoft Edge (headless), for the MFD screens.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const EDGE = ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find(p => fs.existsSync(p));

// Waits until the file exists and its size has stopped changing.
async function settled(file, ms = 30000) {
  for (let t = 0, prev = -1; t < ms; t += 100) {
    let size = -1;
    try { size = fs.statSync(file).size; } catch { }
    if (size > 0 && size === prev) return;
    prev = size;
    await new Promise(res => setTimeout(res, 100));
  }
}

export async function renderPng(html, png, w = 768, h = 768) {
  if (!EDGE) throw new Error('Microsoft Edge was not found; it is needed to draw the MFD pages.');
  const htmlFile = png.replace(/\.png$/, '.html'), tmp = png + '.tmp.png';
  fs.writeFileSync(htmlFile, html);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'hauling-edge-'));
  try {
    await new Promise((res, rej) => execFile(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--no-first-run',
      `--user-data-dir=${profile}`, `--window-size=${w},${h}`, `--screenshot=${tmp}`, pathToFileURL(htmlFile).href],
    { timeout: 60000, windowsHide: true }, e => (e && !fs.existsSync(tmp) ? rej(e) : res(undefined))));
    await settled(tmp);
  } finally { try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* Edge may still hold it */ } }
  const b = fs.readFileSync(tmp);
  if (b.readUInt32BE(16) !== w || b.readUInt32BE(20) !== h) throw new Error(`Rendered ${b.readUInt32BE(16)}x${b.readUInt32BE(20)}, expected ${w}x${h}`);
  fs.renameSync(tmp, png); // atomic replace, so the screens never read a half-written image
}
