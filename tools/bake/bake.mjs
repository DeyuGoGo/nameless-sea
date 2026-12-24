// 烘焙立體模型：node tools/bake/bake.mjs [名稱...]；沒給名稱就全部重做。輸出 assets/models/
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from '../browser.mjs';
import { MODELS } from './models.mjs';
const here = dirname(fileURLToPath(import.meta.url)), ROOT = join(here, '../..'), OUT = join(ROOT, 'assets/models'); mkdirSync(OUT, { recursive: true });
const want = process.argv.slice(2), jobs = MODELS.filter(m => (!want.length || want.includes(m.name) || want.includes(m.src)) && existsSync(join(ROOT, 'art/raw', m.src + '.png')));
const idx = existsSync(join(OUT, 'index.json')) ? JSON.parse(readFileSync(join(OUT, 'index.json'))) : {};
const b = await launch(); const pages = await Promise.all(Array.from({ length: 5 }, async () => { const p = await b.newPage(); await p.setContent('<body></body>'); await p.addScriptTag({ path: join(here, 'relief.js') }); return p; }));
await Promise.all(pages.map(async pg => { while (jobs.length) {
  const m = jobs.shift(), url = 'data:image/png;base64,' + readFileSync(join(ROOT, 'art/raw', m.src + '.png')).toString('base64');
  try {
    const r = await pg.evaluate(([u, o]) => window.relief(u, o), [url, m]), nv = r.v.length / 3, ni = r.i.length;
    const buf = Buffer.alloc(nv * 6 + nv * 4 + nv * 4 + ni * 2); let o = 0; for (const v of r.v) { buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), o); o += 2; } for (let i = 0; i < nv; i++) { for (let k = 0; k < 3; k++) buf.writeInt8(Math.round(r.n[i * 3 + k] * 127), o++); o++; } for (const v of r.uv) { buf.writeUInt16LE(Math.round(Math.max(0, Math.min(1, v)) * 65535), o); o += 2; } for (const v of r.i) { buf.writeUInt16LE(v, o); o += 2; }
    writeFileSync(join(OUT, m.name + '.bin'), buf); writeFileSync(join(OUT, m.name + '.webp'), Buffer.from(r.tex.split(',')[1], 'base64')); idx[m.name] = { nv, ni, w: +r.w.toFixed(4), h: +r.h.toFixed(4), kind: m.kind, avg: r.avg.map(Math.round) }; console.log(m.name, nv, 'v', ni / 3, 't');
  } catch (e) { console.log('FAIL', m.name, String(e).slice(0, 200)); }
} }));
writeFileSync(join(OUT, 'index.json'), JSON.stringify(idx)); await b.close();
