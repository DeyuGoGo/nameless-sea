// 跟不上就降畫質，穩定了再慢慢升回來。
// 降了四級還是一樣慢，代表不是畫面太重，是系統自己限速（例如 iPhone 省電模式固定每秒 30 格），這時調回原本的畫質。
const LIMIT = .0195, STEPS = 4;
export class Pace {
  /** q.lower() 降一級、q.raise() 升一級、q.reset() 回到最高 */
  constructor(q) { this.q = q; this.limit = LIMIT; this.avg = .016; this.slow = this.fast = this.steps = this.mark = 0; }
  /** raw：這一格花了幾秒 */
  tick(raw) {
    this.avg += (raw - this.avg) * .08;
    if (raw > this.limit) { this.slow++; this.fast = 0; } else { this.fast++; this.slow = Math.max(0, this.slow - .25); }
    if (this.fast > 240) this.steps = 0;
    if (this.slow > 24) this.down();
    else if (this.fast > 1200) { this.fast = 0; if (this.avg < LIMIT) this.limit = LIMIT; this.q.raise(); }
  }
  down() {
    this.slow = 0; if (!this.steps) this.mark = this.avg;
    if (this.steps >= STEPS && this.avg > this.mark * .9) { this.steps = 0; this.limit = this.avg * 1.2; this.q.reset(); } else { this.steps++; this.q.lower(); }
  }
}
