// Local stand-in for the sealed gate. The server grades program/v1 entries only; this checks the
// published seven rows on our own /output before we spend a submission.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from '../vendor/makefun-board.ts';
import { parseSnapshot } from '../lib/model.ts';

const root = process.argv[2] ?? 'out';
const snapshot = parseSnapshot(readFileSync('input-snapshot.json', 'utf8'));
const fail = (msg) => { console.error('FAIL ' + msg); process.exitCode = 1; };

const board = JSON.parse(readFileSync(join(root, 'board.json'), 'utf8'));
const rows = Array.isArray(board) ? board : board.rows;
if (!Array.isArray(rows) || rows.length < 100 || rows.length > 4000) fail('board rows ' + rows.length);
const slugs = new Set();
let prev = Infinity;
for (const [i, r] of rows.entries()) {
  if (r.rank !== i + 1) fail('rank at ' + i);
  if (slugs.has(r.slug)) fail('duplicate slug ' + r.slug);
  slugs.add(r.slug);
  if (!Number.isInteger(r.implied_value_usd) || r.implied_value_usd < 1 || r.implied_value_usd > 1e14) fail('implied at ' + r.rank);
  if (r.implied_value_usd > prev) fail('not monotonic at ' + r.rank);
  prev = r.implied_value_usd;
  if (!Array.isArray(r.farm_steps) || r.farm_steps.length < 3 || r.farm_steps.length > 12) fail('steps at ' + r.rank);
  for (const s of r.farm_steps) if (typeof s !== 'string' || s.trim().length < 20 || s.trim().length > 600) fail('step length at ' + r.rank);
}
for (const slug of snapshot.watchlist) if (!slugs.has(slug)) fail('coverage ' + slug);
if (new Set(rows.map((r) => r.implied_value_usd)).size < 2) fail('all implied values equal');

const files = readdirSync(join(root, 'dashboard'));
if (!files.includes('index.html') || !files.some((f) => f.endsWith('.css')) || !files.some((f) => f.endsWith('.js'))) fail('dashboard files');
for (const f of files) {
  const text = readFileSync(join(root, 'dashboard', f), 'utf8');
  if (/href\s*=\s*["'][^"']*https?:\/\//.test(text) || /src\s*=\s*["'][^"']*https?:\/\//.test(text) || /import\s+[^;]*from\s*["']https?:/.test(text)) fail('network address in ' + f);
}

const shots = readdirSync(join(root, 'screenshots'));
if (shots.length < 3 || shots.length > 4) fail('screenshot count ' + shots.length);
for (const f of shots) {
  const size = statSync(join(root, 'screenshots', f)).size;
  if (size > 524288) fail('screenshot bytes ' + f);
  const b = readFileSync(join(root, 'screenshots', f));
  const png = b[0] === 137 && b[1] === 80 && b[2] === 78 && b[3] === 71;
  if (!png && !(b[0] === 255 && b[1] === 216)) fail('not an image ' + f);
  if (png) {
    const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
    if (Math.max(w, h) > 1440 || Math.min(w, h) < 800) fail('dimensions ' + f + ' ' + w + 'x' + h);
  }
}

const rebuilt = buildDossier(root, { text_max_bytes: 65536, screenshots: { max: 4, max_bytes: 524288 }, dashboard: { max_files: 400, max_bytes: 4194304 } });
const storedText = readFileSync(join(root, 'dossier.json'), 'utf8');
if (Buffer.from(rebuilt).toString('utf8') !== storedText) fail('dossier mismatch');
console.log(process.exitCode ? 'gate test failed' : `gate test OK: ${rows.length} rows, ${shots.length} screenshots, dossier ${storedText.length} chars`);
