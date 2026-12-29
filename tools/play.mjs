// 檢查用：開無頭瀏覽器、手動推進時間、截圖。用法見 tools/*.mjs
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from './browser.mjs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.bin': 'application/octet-stream', '.m4a': 'audio/mp4' };
export async function open({ w = 1440, h = 900, q = 'debug&manual&pr=1', wait = true, dpr = 1 } = {}) {
  const srv = http.createServer(async (q0, r) => { try { const p = decodeURIComponent(q0.url.split('?')[0]), f = join(ROOT, p === '/' ? 'index.html' : p), b = await readFile(f); r.writeHead(200, { 'content-type': T[extname(f)] || 'text/plain' }); r.end(b); } catch { r.writeHead(404); r.end(); } }); await new Promise(o => srv.listen(0, '127.0.0.1', o));
  const b = await launch(), page = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, ...(Math.min(w, h) < 500 ? { hasTouch: true, isMobile: true } : {}) }), errs = []; page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 1500)); }); page.on('pageerror', e => errs.push('PAGEERR ' + (e.stack || e).slice(0, 1200)));
  if (process.env.SAFE) { const [top, right, bottom, left] = process.env.SAFE.split(',').map(Number); await (await page.context().newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top, right, bottom, left } }); } // 模擬瀏海：SAFE=上,右,下,左
  await page.goto(`http://127.0.0.1:${srv.address().port}/?${q}`); if (wait) await page.waitForFunction(() => window.D || document.querySelector('#load.err'), null, { timeout: 40000 });
  return { page, errs,
    /** 推進 sec 秒（固定 60 格），只畫最後一格 */
    step: (sec, fps = 60) => page.evaluate(async ([s, f]) => { const n = Math.round(s * f); for (let i = 0; i < n; i++) D.tick(1 / f); await new Promise(o => requestAnimationFrame(() => { D.draw(); requestAnimationFrame(o); })); }, [sec, fps]),
    shot: (p, o = {}) => page.screenshot({ path: p, type: p.endsWith('jpg') ? 'jpeg' : 'png', ...(p.endsWith('jpg') ? { quality: 92 } : {}), ...o }),
    close: async () => { await b.close(); srv.close(); } };
}
