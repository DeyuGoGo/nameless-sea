// 讀檔。GitHub 偶爾會漏送一兩個檔，沒拿到就等一下再拿，最多再試四次。
// 程式和樣式漏掉只能整頁重來，寫在 index.html 開頭。
const MORE = 4;
/** 做到成功為止。job 拿到的是第幾次重試，第一次是 0 */
export async function again(job) {
  for (let n = 0; ; n++) {
    try { return await job(n); } catch (e) { if (n === MORE) throw e; await new Promise(go => setTimeout(go, 400 * 2 ** n * (.7 + Math.random() * .6))); }
  }
}
/** 重試時換個網址，才不會又拿到剛剛那份壞的 */
export const fresh = (url, n) => n ? `${url}?again=${n}` : url;
/** 資料檔：kind 是 json、arrayBuffer、blob */
export const take = (url, kind) => again(async n => { const r = await fetch(url, n ? { cache: 'reload' } : undefined); if (!r.ok) throw new Error(`${url} ${r.status}`); return r[kind](); });
/** 圖片 */
export const picture = url => again(async n => { const i = new Image(); i.src = fresh(url, n); await i.decode(); return i; });
/** 字型：樣式表那份沒拿到，就自己抓一份補上 */
export const font = (name, url, text) => again(n => n ? new FontFace(name, `url(${fresh(url, n)})`).load().then(f => document.fonts.add(f)) : document.fonts.load(`40px ${name}`, text));
