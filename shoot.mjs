// Playwright smoke test + screenshots for STARLIGHT DRIFT. Serves game/ on
// :8080 first (`node serve.ts` in this repo), then:
//  - loads each ?shot=start|play|scan|log scene, waits for window.__shotReady,
//    saves a JPEG (q80) into screenshots/; fails if any is over 256 KiB
//  - plays the live game with scripted keys and clicks, and fails on any
//    console error or page error
import { chromium } from '/home/hatch/workspace/makefun-radar/.scratch_shots/node_modules/playwright-core/index.mjs';
import { statSync } from 'node:fs';

const base = 'http://localhost:8080';
const outDir = '/home/hatch/workspace/goals/make-fun-space-exploration-game-entry/repo/screenshots';
const errors = [];

const browser = await chromium.launch({ args: ['--no-sandbox'] });

async function newPage() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  return page;
}

const shots = [
  ['?shot=start&seed=1', '1-title.jpg'],
  ['?shot=play&seed=1', '2-flight.jpg'],
  ['?shot=scan&seed=1', '3-scan.jpg'],
  ['?shot=log&seed=1', '4-log.jpg'],
];
for (const [query, file] of shots) {
  const page = await newPage();
  await page.goto(`${base}/${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__shotReady === true, { timeout: 20000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${outDir}/${file}`, type: 'jpeg', quality: 80 });
  const size = statSync(`${outDir}/${file}`).size;
  console.log(`${file}: ${size} bytes${size > 262144 ? ' — OVER 256 KiB!' : ''}`);
  if (size > 262144) errors.push(`screenshot ${file} over 256 KiB (${size})`);
  await page.close();
}

// Live play test: launch, thrust around, pause, resume, restart.
const page = await newPage();
await page.goto(`${base}/?seed=7`, { waitUntil: 'load' });
await page.waitForTimeout(800);
await page.keyboard.press('Enter'); // launch from the title
await page.waitForTimeout(400);
await page.keyboard.down('KeyW');
await page.waitForTimeout(1200);
await page.keyboard.up('KeyW');
await page.keyboard.down('KeyD');
await page.waitForTimeout(900);
await page.keyboard.up('KeyD');
await page.mouse.click(640, 300); // click empty space: drops a nav marker
await page.waitForTimeout(400);
await page.keyboard.press('KeyE'); // scan attempt (likely out of range: logs a hint)
await page.keyboard.press('KeyP'); // pause
await page.waitForTimeout(300);
await page.keyboard.press('KeyP'); // resume
await page.waitForTimeout(400);
await page.keyboard.press('KeyL'); // open the codex
await page.waitForTimeout(400);
await page.screenshot({ path: '/tmp/starlight-codex-test.jpg', type: 'jpeg', quality: 80 });
await page.keyboard.press('KeyL'); // close the codex, back to flight
await page.waitForTimeout(300);
await page.keyboard.press('KeyR'); // restart
await page.waitForTimeout(400);
await page.screenshot({ path: '/tmp/starlight-live-test.jpg', type: 'jpeg', quality: 80 });
console.log('live test done, errors so far:', errors.length);
await page.close();

await browser.close();
if (errors.length > 0) {
  console.log('ERRORS:');
  for (const e of errors) console.log(' -', e);
  process.exit(1);
}
console.log('ALL OK — no console/page errors');
