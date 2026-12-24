// 開無頭 Chrome（用顯示卡）。Playwright 借用本機 npx 快取裡的那份，可用 PLAYWRIGHT 環境變數改路徑
import { createRequire } from 'node:module';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
const npx = join(homedir(), '.npm/_npx');
const found = process.env.PLAYWRIGHT || readdirSync(npx).map(d => join(npx, d, 'node_modules/playwright')).find(existsSync);
const { chromium } = createRequire(import.meta.url)(found);
export const launch = (args = []) => chromium.launch({ channel: 'chromium', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', ...args] });
