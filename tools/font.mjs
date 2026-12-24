// 標題的宋體 Mac 本來就有，其他裝置向 Google Fonts 拿一份只含用到的字的思源宋體。改了名稱、標題或按鈕文字就重跑：node tools/font.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('..', import.meta.url)), read = f => readFileSync(ROOT + f, 'utf8');
const code = ['src', 'src/game', 'src/ui', 'src/world'].flatMap(d => readdirSync(ROOT + d).filter(f => f.endsWith('.js')).map(f => `${d}/${f}`)).map(read).join('\n').replace(/\/\*[\s\S]*?\*\/|(^|[^:'"])\/\/.*$/gm, '$1');
const page = read('index.html'), chars = new Set('0123456789（）');
for (const run of (code + page).match(/[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]+/g)) if (run.length <= 12) for (const c of run) chars.add(c); // 長句是內文，不用宋體
const url = `https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@700&display=swap&text=${encodeURIComponent([...chars].sort().join(''))}`;
const tag = /(<link id="serif"[^>]*href=")[^"]*/; if (!tag.test(page)) throw new Error('index.html 找不到 <link id="serif">'); writeFileSync(ROOT + 'index.html', page.replace(tag, `$1${url}`)); console.log(`${chars.size} 個字，連結長 ${url.length}`);
