// render.mjs: draws a scene folder (scene.js, beats.json, words.json, vo.mp3) in headless Chrome on the local GPU
//   node render.mjs <scene dir> --qa                       only the checks, no pictures (seconds)
//   node render.mjs <scene dir> --at=0.5,1.2               stills -> <scene dir>/out/stills
//   node render.mjs <scene dir> [--from=0 --to=5] [--samples=8]   frames -> <scene dir>/out/frames (60 fps). Refuses to run while --qa fails, unless --force
//   Chrome is found by itself; set CHROME_PATH if it is somewhere unusual
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const arg = (k, d) => { const a = process.argv.find(x => x === `--${k}` || x.startsWith(`--${k}=`)); return a ? a.includes('=') ? a.slice(k.length + 3) : true : d; };
const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SCENE = path.resolve(process.argv[2] || '.'), req = createRequire(path.join(SKILL, 'x.js'));
const need = n => { for (const base of [SKILL, SCENE, process.cwd()]) { try { return createRequire(path.join(base, 'x.js')).resolve(n); } catch { } } console.error(`missing package: run "npm install" in ${SKILL}`); process.exit(1); };
const THREE_DIR = path.resolve(path.dirname(need('three')), '..'), puppeteer = (await import('file:///' + need('puppeteer-core').replace(/\\/g, '/'))).default;
const chrome = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && fs.existsSync(p)); if (!chrome) { console.error('Chrome not found: set CHROME_PATH'); process.exit(1); }
const OUT = path.join(SCENE, 'out', arg('at') ? 'stills' : 'frames'), T = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff' }, roots = { three: THREE_DIR, figtree: path.dirname(need('@fontsource/figtree/400.css')), inter: path.dirname(need('@fontsource/inter/400.css')), scene: SCENE, engine: path.join(SKILL, 'engine') };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (q.method === 'POST') { const m = /^\/save\/(f_\d{5}\.jpg)$/.exec(u), p = []; q.on('data', c => p.push(c)).on('end', () => { if (m) fs.writeFileSync(path.join(OUT, m[1]), Buffer.concat(p)); r.writeHead(m ? 200 : 400); r.end(); }); return; }
  if (u === '/favicon.ico') { r.writeHead(204); return r.end(); } const [, root, ...rest] = (u === '/' ? '/engine/index.html' : u).split('/'), dir = roots[root], f = dir && path.normalize(path.join(dir, rest.join('/')));
  if (!f || !f.startsWith(dir + path.sep) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1'); await new Promise(k => srv.once('listening', k));
const b = await puppeteer.launch({ protocolTimeout: 300000, executablePath: chrome, headless: 'new', args: ['--ignore-gpu-blocklist', '--enable-gpu', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])] }), p = await b.newPage(); let code = 0;
p.on('pageerror', e => console.log('[page error]', e.message)); p.on('console', m => m.type() === 'error' && console.log('[page]', m.text()));
try {
  await p.goto(`http://127.0.0.1:${srv.address().port}/`, { waitUntil: 'load' }); await p.waitForFunction('window.ready || window.failed', { timeout: 40000 }); const failed = await p.evaluate(() => window.failed); if (failed) throw new Error('scene: ' + failed);
  const total = await p.evaluate(() => window.total); fs.mkdirSync(path.join(SCENE, 'out'), { recursive: true }); fs.writeFileSync(path.join(SCENE, 'out/hits.json'), JSON.stringify(await p.evaluate(() => window.hits), null, 0));
  if (arg('gpu')) console.log('gpu:', await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER); }));
  const at = arg('at', ''); if (!at) { const q = await p.evaluate(() => window.qa()); console.log(JSON.stringify(q.stats)); q.note.forEach(n => console.log('note:', n)); q.bad.forEach(n => console.log('FAIL:', n)); console.log(q.bad.length ? `${q.bad.length} problems` : 'QA PASS'); if (q.bad.length && !arg('force')) code = 1; }
  if (at || (!arg('qa') && !code)) {
    fs.mkdirSync(OUT, { recursive: true }); const from = +arg('from', 0), to = Math.min(+arg('to', total), total), i0 = Math.round(from * 60), n = Math.round(to * 60) - i0, jobs = at ? at.split(',').map((t, i) => [i + 1, +t]) : Array.from({ length: n }, (_, i) => [i0 + i + 1, (i0 + i) / 60]), t0 = Date.now(); if (at) for (const f of fs.readdirSync(OUT)) if (/^f_\d{5}\.jpg$/.test(f)) fs.unlinkSync(path.join(OUT, f));
    for (const [i, t] of jobs) await p.evaluate(async (t, s, n) => { await window.prepare?.(t); window.frame(t, s); const b = await new Promise(k => document.getElementById('c').toBlob(k, 'image/jpeg', .95)); await window.saving; window.saving = fetch('/save/' + n, { method: 'POST', body: b }); }, t, +arg('samples', at ? 5 : 8), `f_${String(i).padStart(5, '0')}.jpg`);
    await p.evaluate(() => window.saving); console.log(jobs.length, 'frames,', ((Date.now() - t0) / 1000 / jobs.length).toFixed(2), 's each ->', OUT);
  }
} catch (e) { console.log('ERROR', e.message); code = 1; } await b.close().catch(() => { }); srv.closeAllConnections(); srv.close(); process.exitCode = code; setTimeout(() => process.exit(code), 3000).unref();   // a hard exit straight after closing Chrome sometimes returns a crash code on Windows
