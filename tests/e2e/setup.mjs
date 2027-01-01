// The setup page in a real browser, with a throwaway private folder. No key is real and nothing leaves this computer.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {chromium, expect} from '../../scripts/browser.mjs';

const port = 4187, host = 'http://127.0.0.1:' + port, shots = process.env.SCREENSHOTS, home = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-setup-'));
// Radar, search and income are off and marked as done, so the watcher has nothing to fetch.
fs.writeFileSync(path.join(home, 'cau-hinh.json'), JSON.stringify({quetMoiGio: 0, radar: false, ngachThuNhap: false, thongKeTuan: false, thongKeThang: false}));
const env = {...process.env, LAB_AGENT_HOME: home, LAB_SETUP_PORT: String(port), LAB_SETUP_QUIET: '1'}, server = spawn(process.execPath, ['backend/tro-ly/cai-dat.mjs'], {stdio: ['ignore', 'pipe', 'inherit'], env});
const [first] = await once(server.stdout, 'data'), link = String(first).match(/http:\S+/)[0], pass = link.split('#')[1];
let started = false;
const browser = await chromium.launch().catch(error => {server.kill();throw error;});
try {
  // Without the pass from the link, other pages in the same browser learn nothing.
  assert.equal((await fetch(host + '/state')).status, 403);
  assert.equal((await fetch(host + '/script', {headers: {'x-lab-pass': 'x'.repeat(pass.length)}})).status, 403);
  for (const [name, width, height, scheme] of [['desktop', 1280, 900, 'light'], ['small', 320, 740, 'dark']]) {
    const context = await browser.newContext({viewport: {width, height}, colorScheme: scheme}), page = await context.newPage(), errors = [];
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    page.setDefaultTimeout(8000);
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {if (/Content Security Policy/i.test(message.text())) errors.push(message.text());});
    await page.goto(link);
    assert.equal(new URL(page.url()).hash, '');
    await expect(page.locator('#gemini h2 span')).toHaveText('Chưa có');
    await expect(page.locator('#folder')).toHaveText(home);
    await expect(page.locator('#open-bot')).toBeHidden();
    await page.getByLabel('Khóa Groq').fill('sai');
    await page.locator('#groq').getByRole('button', {name: 'Kiểm tra và lưu'}).click();
    await expect(page.locator('#groq .say')).toContainText('bắt đầu bằng gsk_');
    await page.getByLabel('Địa chỉ ứng dụng web').fill('https://example.com/exec');
    await page.getByRole('button', {name: 'Nối', exact: true}).click();
    await expect(page.locator('#hub .say')).toContainText('script.google.com/macros');
    await page.getByRole('button', {name: 'Chép mã'}).click();
    await expect(page.locator('#hub .say')).toContainText('Đã chép mã');
    const code = await page.evaluate(() => navigator.clipboard.readText()), {key} = JSON.parse(fs.readFileSync(path.join(home, 'khoa.json'), 'utf8')).hub;
    assert.ok(code.includes('function caiDat') && code.includes(key));
    // A reload keeps working in the same tab, and the page never shows the pairing key.
    await page.reload();
    await expect(page.locator('#hub h2 span')).toHaveText('Chưa nối');
    assert.ok(!(await page.content()).includes(key));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth <= 1), name + ' tràn ngang');
    if (shots) {fs.mkdirSync(shots, {recursive: true});await page.screenshot({path: path.join(shots, `setup-${name}.png`), fullPage: true});}
    if (name === 'desktop') {
      started = true;
      await page.getByRole('button', {name: 'Chạy trợ lý'}).click();
      await expect(page.locator('#run h2 span')).toHaveText('Đang chạy', {timeout: 35000});
      await page.getByRole('button', {name: 'Tắt trợ lý'}).click();
      await expect(page.locator('#run h2 span')).toHaveText('Đang tắt', {timeout: 20000});
      started = false;
    }
    assert.deepEqual(errors, []);
    await context.close();
    console.log(name + ' · passed');
  }
} finally {
  // If a step failed midway, the watcher may still be on its way up: wait for it, then ask it to stop.
  const mark = path.join(home, 'truc.json'), until = async (test, ms) => {for (const end = Date.now() + ms; !test() && Date.now() < end;) await new Promise(done => setTimeout(done, 200));};
  if (started) {await until(() => fs.existsSync(mark), 15000);fs.writeFileSync(path.join(home, 'dung-truc'), '');await until(() => !fs.existsSync(mark), 10000);}
  await browser.close();server.kill();fs.rmSync(home, {recursive: true, force: true});
}
