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
    await page.getByRole('heading', {name:'今日の冒険'}).waitFor();
    if (process.env.LIFEQUEST_SCREENSHOT) await page.screenshot({ path: process.env.LIFEQUEST_SCREENSHOT, fullPage: true });
    assert.match(await page.locator('.daily-marks').innerText(), /0 \/ 3/);
    await page.getByRole('button', { name: '初期値と目標日を設定' }).click();
    await page.getByText('50は全能力の標準スタート。', {exact:false}).waitFor();
    await page.getByRole('button', { name: '保存して始める' }).click();
    assert.equal((await data()).configured, true);
    await page.getByRole('button', { name: 'ウォーキングへ' }).click();
    const walking = () => page.locator('#quest-2');
    await walking().getByRole('spinbutton').fill('7999');
    await walking().getByRole('button', { name: 'ウォーキングを達成', exact: true }).click();
    assert.equal((await data()).logs.length, 0);
    await walking().getByRole('spinbutton').fill('8000');
    await walking().getByRole('button', { name: 'ウォーキングを達成', exact: true }).click();
    assert.equal((await data()).logs[0].d, '2027-01-11');
    assert.equal((await data()).logs[0].xp, 20);
    assert.match(await walking().innerText(), /✓ 達成/);
    await page.reload();
    assert.match(await page.locator('#app').innerText(), /累計 20 XP/);
    await nav('クエスト');
    await page.clock.fastForward(121000);
    assert.equal(await page.locator('input[type=date]').inputValue(), '2027-01-12');
    await walking().getByRole('spinbutton').fill('8000');
    await walking().getByRole('button').click();
    assert.equal((await data()).logs[1].d, '2027-01-12');
    await nav('記録');
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'バックアップ出力' }).click();
    const download = await downloadPromise;
    const backup = readFileSync(await download.path());
    assert.equal(JSON.parse(backup).logs.length, 2);
    await page.evaluate(() => localStorage.setItem('lifequest02', '{bad'));
    await page.reload();
    assert.match(await page.locator('#app').innerText(), /上書きせず/);
    assert.equal(await page.getByRole('button', { name: '保存して始める' }).count(), 0);
    assert.equal(await page.locator('nav').getByRole('button', { name: 'クエスト' }).isDisabled(), true);
    assert.equal(await page.getByRole('heading', { name: 'クエスト一覧' }).count(), 0);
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
      for (const name of ['冒険', 'クエスト', '育成', '記録']) {
        await nav(name);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, name + ' overflows at ' + width);
      }
    }
    await nav('クエスト');
    await page.getByRole('button', {name:'日次振り返りを達成',exact:true}).click();
    await page.getByRole('button', {name:'暴飲暴食・飲酒を控えるを達成',exact:true}).click();
    await page.getByText('🔥 焚き火が灯った！ ＋20 XP',{exact:true}).waitFor();
    await nav('冒険');
    assert.match(await page.locator('.daily-marks').innerText(), /3 \/ 3/);
    await page.clock.fastForward(24 * 60 * 60 * 1000);
    await nav('クエスト');
    await page.getByRole('button', {name:'日次振り返りを達成',exact:true}).click();
    await nav('冒険');
    await page.getByRole('heading', {name:'旅人の紋章を獲得！'}).waitFor();
    assert.match(await page.locator('.daily-marks').innerText(), /1 \/ 3/);
    await page.reload();
    await page.getByRole('heading', {name:'旅人の紋章を獲得！'}).waitFor();
    await nav('育成');
    await page.getByRole('button', {name:'SSへの道'}).click();
    await page.getByRole('heading', {name:'SSへの道'}).waitFor();
    await page.getByRole('button', {name:'メダル',exact:true}).click();
    await page.getByRole('heading', {name:'メダル図鑑'}).waitFor();
    await page.getByRole('heading', {name:'旅人の紋章 × 1'}).waitFor();
    await nav('記録');
    await page.getByRole('button', {name:'体重',exact:true}).click();
    await page.getByRole('spinbutton', {name:'体重（kg）'}).fill('62.5');
    await page.getByRole('button', {name:'今日の体重を保存'}).click();
    assert.equal((await data()).weights['2027-01-13'],62.5);
    await nav('クエスト');
    await page.getByRole('button', {name:'英語テスト'}).click();
    await page.getByRole('heading', {name:'今週の英語テスト'}).waitFor();
    assert.deepEqual(errors, []);
    const legacy = await context.newPage();
    await legacy.clock.install({time:new Date('2027-01-15T03:00:00Z')});
    await legacy.addInitScript(() => localStorage.setItem('lifequest02',JSON.stringify({
      start:'2027-01-10', goal:'2027-08-10', configured:true, initial:Array(15).fill(52),
      logs:[{d:'2027-01-15',t:2,title:'ウォーキング',amount:8100,xp:20,skills:[[3,20]]}],
      weights:{'2027-01-15':63}, tests:{}, rest:{},
    })));
    await legacy.goto(url);
    assert.match(await legacy.locator('.daily-marks').innerText(), /1 \/ 3/);
    assert.match(await legacy.locator('.level-card').innerText(), /累計 20 XP/);
    await legacy.getByRole('button', {name:'記録',exact:true}).click();
    await legacy.getByRole('button', {name:'体重',exact:true}).click();
    assert.equal(await legacy.getByRole('spinbutton', {name:'体重（kg）'}).inputValue(),'63');
    console.log('PASS: mobile layouts, quest validation, XP, reload, midnight rollover, corrupt-data protection, export and restore, campfire, weekly emblem, legacy data');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
