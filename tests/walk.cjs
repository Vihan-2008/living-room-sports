// Goes through the arcade as a person with a keyboard and pretend phones would.
// The console's own pages (/api/) are not started here, so what they answer is left out.
// Needs playwright-core and Chrome; .github/workflows/tests.yml shows how.
const { chromium } = require('playwright-core');
const { spawn } = require('node:child_process');
const { mkdirSync } = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PICTURES = path.join(ROOT, 'walk-pictures');
const URL_ = 'http://127.0.0.1:4404/arcade';
let bad = 0;
const check =
  (tag) =>
  (name, good, seen = '') => {
    console.log(good ? 'ok  ' : 'BAD ', `[${tag}]`, name, good ? '' : seen);
    if (!good) bad++;
  };
// Chrome as installed, or the one named in CHROME.
const browser = () => chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome', args: ['--mute-audio'] });
async function serve() {
  // The arcade and its phone link only: no launcher, console or certificates.
  const server = spawn(
    process.execPath,
    ['--input-type=module', '-e', "import { createApp } from './server.js'; createApp().server.listen(4404, '127.0.0.1');"],
    { cwd: ROOT, stdio: 'ignore' },
  );
  for (let i = 0; i < 240; i++) {
    if (
      await fetch(URL_).then(
        (r) => r.ok,
        () => false,
      )
    )
      return server;
    if (server.exitCode !== null) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  server.kill();
  throw new Error('the app did not start');
}

async function open(b, viewport = { width: 1366, height: 768 }) {
  const p = await b.newPage({ viewport });
  p.setDefaultTimeout(15000);
  p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && !m.location().url.includes('/api/') && p.errs.push(m.text().slice(0, 200)));
  await p.goto(URL_);
  await p.waitForTimeout(700);
  return p;
}
const text = (p, id) => p.locator('#' + id).textContent();

async function keyboard(b, tag) {
  const ok = check(tag),
    p = await open(b);
  const shot = (n) => p.screenshot({ path: path.join(PICTURES, `${tag}-${n}.png`) });
  const chosen = () => p.evaluate(() => document.querySelector('.channel.selected strong')?.textContent);
  const first = await chosen();
  await p.keyboard.press('ArrowRight');
  ok('arrows move between the sports', (await chosen()) !== first, await chosen());
  await p.keyboard.press('Enter');
  await p.locator('#game-title').waitFor();
  ok('Enter opens the chosen one', (await text(p, 'game-title')).length > 2);
  await p.waitForTimeout(400);
  for (let i = 0; i < 10; i++) await p.keyboard.press('a');
  await p.waitForFunction(() => document.getElementById('result').textContent);
  ok('a shot is scored', (await text(p, 'scores')).length > 0);
  await shot('shot');
  await p.waitForTimeout(3500);
  const help = () => p.locator('#how').isVisible(),
    was = await help();
  await p.keyboard.press('-');
  await p.waitForTimeout(150);
  ok('minus turns the help on and off', (await help()) !== was);
  await p.keyboard.press('-');
  await p.keyboard.press('a');
  await p.waitForTimeout(300);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(3500);
  ok('Esc during a shot goes back to the sports', await p.locator('#menu').isVisible());
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
  ok('no sideways scroll on a phone', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await shot('narrow');
  ok('no page errors', !p.errs.length, p.errs.join(' | '));
  await p.close();
}

async function everySport(b, tag) {
  const ok = check(tag);
  // One at a time: a small machine draws all this without a graphics card.
  for (let n = 0; n < 6; n++) {
    const p = await open(b);
    await p.locator('.channel').nth(n).click();
    await p.waitForTimeout(n ? 800 : 4200);
    const picture = () => p.evaluate(() => document.getElementById('court').toDataURL('image/jpeg', 0.3));
    const before = await picture();
    for (let i = 0; i < 12; i++) {
      await p.keyboard.press('a');
      await p.waitForTimeout(250);
    }
    const name = (await text(p, 'game-title')) || `sport ${n + 1}`;
    ok(`${name} is drawn and moves`, before.length > 5000 && before !== (await picture()), before.length);
    ok(`${name}: no page errors`, !p.errs.length, p.errs.join(' | '));
    await p.screenshot({ path: path.join(PICTURES, `${tag}-${n}.png`) });
    await p.close();
  }
}

const walk = (b, tag) => ({ keyboard, 'every-sport': everySport })[tag](b, tag);
const WALKS = [['keyboard'], ['every-sport']];
(async () => {
  mkdirSync(PICTURES, { recursive: true });
  const server = await serve();
  const b = await browser();
  try {
    for (const w of WALKS) await walk(b, ...w).catch((e) => check(w.at(-1))('went all the way through', false, e.message.slice(0, 700)));
  } finally {
    await b.close();
    server.kill();
  }
  console.log(bad ? `${bad} went wrong` : 'all ok');
  process.exit(bad ? 1 : 0);
})();
