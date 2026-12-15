const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const { readFileSync } = require('node:fs');
const { createServer } = require('node:http');
const path = require('node:path');

(async () => {
  const html = readFileSync(path.join(__dirname, '../index.html'));
  const server = createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    const engine = process.env.LIFEQUEST_BROWSER === 'webkit' ? webkit : chromium;
    browser = await engine.launch({
      ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
      ...(engine === chromium ? { args: ['--no-sandbox'] } : {}),
    });
    const context = await browser.newContext({
      viewport: { width: 375, height: 667 }, isMobile: true,
      hasTouch: true, timezoneId: 'Asia/Tokyo', acceptDownloads: true,
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.install({ time: new Date('2027-01-11T14:58:00Z') });
    const url = 'http://127.0.0.1:' + server.address().port;
    const data = () => page.evaluate(() => JSON.parse(localStorage.getItem('lifequest02')));
    const nav = name => page.locator('nav').getByRole('button', { name, exact: true }).click();
    await page.goto(url);
    await page.getByRole('button', { name: '保存して始める' }).click();
    assert.equal((await data()).configured, true);
    await nav('QUEST');
    const walking = () => page.locator('.row').filter({ hasText: 'ウォーキング' });
    await walking().getByRole('spinbutton').fill('7999');
    await walking().getByRole('button', { name: '達成', exact: true }).click();
    assert.equal((await data()).logs.length, 0);
    await walking().getByRole('spinbutton').fill('8000');
    await walking().getByRole('button', { name: '達成', exact: true }).click();
    assert.equal((await data()).logs[0].d, '2027-01-11');
    assert.equal((await data()).logs[0].xp, 20);
    assert.match(await walking().innerText(), /CLEAR/);
    await page.reload();
    assert.match(await page.locator('#app').innerText(), /累計 20 XP/);
    await nav('QUEST');
    await page.clock.fastForward(121000);
    assert.equal(await page.locator('input[type=date]').inputValue(), '2027-01-12');
    await walking().getByRole('button').click();
    assert.equal((await data()).logs[1].d, '2027-01-12');
    await nav('LOG');
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'バックアップ出力' }).click();
    const download = await downloadPromise;
    const backup = readFileSync(await download.path());
    assert.equal(JSON.parse(backup).logs.length, 2);
    await page.evaluate(() => localStorage.setItem('lifequest02', '{bad'));
    await page.reload();
    assert.match(await page.locator('#app').innerText(), /上書きせず/);
    assert.equal(await page.getByRole('button', { name: '保存して始める' }).count(), 0);
    assert.equal(await page.locator('nav').getByRole('button', { name: 'QUEST' }).isDisabled(), true);
    assert.equal(await page.getByRole('heading', { name: 'DAILY QUEST' }).count(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem('lifequest02')), '{bad');
    await page.locator('input[type=file]').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
    await page.getByText('復元できませんでした').waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem('lifequest02')), '{bad');
    page.once('dialog', dialog => dialog.accept());
    await page.locator('input[type=file]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: backup });
    await page.getByText('復元しました', { exact: true }).waitFor();
    await page.reload();
    assert.equal((await data()).logs.length, 2);
    assert.match(await page.locator('#app').innerText(), /累計 40 XP/);
    for (const width of [320, 375, 390]) {
      await page.setViewportSize({ width, height: 667 });
      for (const name of ['HOME', 'QUEST', 'STATUS', 'ROADMAP', 'LOG', 'MEDAL', 'TEST', '設定']) {
        await nav(name);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, name + ' overflows at ' + width);
      }
    }
    assert.deepEqual(errors, []);
    console.log('PASS: mobile layouts, quest validation, XP, reload, midnight rollover, corrupt-data protection, export and restore');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
