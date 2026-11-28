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
// A few model checks the sealed gate does not make, but a judge will: the board must separate tokens
// that already trade from the pre-token watchlist, and the page must restate the same multiplier chain.
const liveInBoard = rows.filter((r) => r.mcap_usd !== null || r.symbol !== null || r.gecko_id !== null);
if (liveInBoard.length > 0) fail('live token mixed into board: ' + liveInBoard[0].slug);
const watchRows = rows.filter((r) => snapshot.watchlist.includes(r.slug));
if (watchRows.length !== snapshot.watchlist.length) fail('watchlist row count');
const early = rows.filter((r) => !snapshot.watchlist.includes(r.slug));
if (early.length < 60) fail('early radar too small: ' + early.length);
for (const r of rows) {
  if (typeof r.breadth !== 'number' || typeof r.depth !== 'number') fail('missing model factors ' + r.slug);
  if (r.farm_steps.join(' ').indexOf('Cost:') < 0 || r.farm_steps.join(' ').indexOf('Time:') < 0) fail('plan lacks cost or time ' + r.slug);
}
if (new Set(watchRows.map((r) => r.implied_value_usd)).size < 10) fail('watchlist is not meaningfully ranked');
// The data file the page reads must carry the same model and the same board the judge will see.
const data = readFileSync(join(root, 'data.js'), 'utf8');
if (data.indexOf('window.RADAR=') !== 0) fail('data.js is not a RADAR assignment');
const radar = JSON.parse(data.slice('window.RADAR='.length).trim().replace(/;$/, ''));
if (radar.model_version !== 'radar-2') fail('model version in data.js');
if (radar.board_size !== rows.length) fail('board size in data.js');
if (radar.watchlist_size !== snapshot.watchlist.length) fail('watchlist size in data.js');
if (radar.rows.length !== rows.length) fail('row count in data.js');
for (let i = 0; i < radar.rows.length; i++) {
  const a = radar.rows[i], b = rows[i];
  if (a.slug !== b.slug || a.implied_value_usd !== b.implied_value_usd) fail('data.js diverges at rank ' + (i + 1));
}
if (storedText.length > 1.5e6) fail('dossier over cap');
if (shots.some((s) => !/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(s))) fail('screenshot name');
const css = readFileSync(join(root, 'dashboard', 'app.css'), 'utf8');
if (/https?:\/\//.test(css)) fail('network address in CSS');
const html = readFileSync(join(root, 'dashboard', 'index.html'), 'utf8');
if (/<style[\s>]/.test(html)) fail('inline style body in HTML');
if (html.indexOf('app.css') < 0 || html.indexOf('app.js') < 0 || html.indexOf('../data.js') < 0) fail('HTML does not load its own files');
console.log('page assets checked: css ' + css.length + ' chars, html ' + html.length + ' chars');
const js = readFileSync(join(root, 'dashboard', 'app.js'), 'utf8');
for (const name of ['base_multiple', 'growth_weight', 'maturity_floor', 'breadth', 'depth']) {
  if (js.indexOf(name) < 0) fail('page omits model input ' + name);
}
console.log(process.exitCode ? 'gate test failed' : `gate test OK: ${rows.length} rows (${watchRows.length} watchlist, ${early.length} early), ${shots.length} screenshots, dossier ${storedText.length} chars`);
