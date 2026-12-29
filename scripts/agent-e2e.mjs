// The agent folder end to end, on a real file system handle: link → read → open CV → decide → reload → Radar interest → income idea.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {chromium, expect} from './browser.mjs';

const port = 4183, host = 'http://127.0.0.1:' + port, shots = process.env.SCREENSHOTS;
const server = spawn(process.execPath, ['scripts/serve.mjs', '--host', '127.0.0.1', '--port', String(port)], {stdio: ['ignore', 'pipe', 'inherit']});
await once(server.stdout, 'data');
const browser = await chromium.launch().catch(error => {server.kill();throw error;});
const day = new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short'}).format(), stamp = new Date().toISOString(), hostile = '<img src=x onerror="window.__xss=1">';
const job = (key, extra) => ({key, stage: 'ready', title: 'AI Automation Intern ' + hostile, company: 'Sao Mai ' + key, url: 'https://example.com/viec/' + key, source: 'TopCV', deadline: '', at: stamp, readyAt: stamp, score: 8.8, raw: 8.8, summary: 'Xây trợ lý nội bộ.', stops: [], missing: ['Lark API'], asks: ['Có laptop'], redFlags: [], background: {about: 'Công ty phần mềm.', level: 'ok', concerns: []},
  requirements: [{text: 'Python', kind: 'must', match: 'strong', factIds: ['f1'], note: 'Có trong dự án'}, {text: 'Lark API', kind: 'nice', match: 'none', factIds: [], note: ''}], apply: {method: 'portal', email: '', zalo: ''}, subject: 'Ứng tuyển', letter: 'Kính gửi anh/chị,\n\nEm xin ứng tuyển.\n\nTrân trọng,', cv: 'ho-so/a/cv.pdf', passed: true, checks: {fixes: []}, ...extra});
const lab = {format: 'personal-lab-agent', version: 1, generatedAt: stamp, threshold: 8, autoSend: false, run: {at: stamp, found: 9, scored: 4, ready: 2, notes: [], sources: [{name: 'TopCV', listed: 30, opened: 9, errors: []}]},
  ready: [job('k1'), job('k2', {apply: {method: 'zalo', zalo: '0900 000 000'}, zalo: 'Chào anh/chị, em ứng tuyển qua Zalo.'})], near: [job('k3', {stage: 'near', score: 5, raw: 9.6, stops: ['Không làm việc tại TP.HCM'], letter: '', cv: ''})], sent: [], low: [job('k4', {stage: 'low', score: 6.1, letter: ''})], screened: [{title: 'Tin cũ', company: 'X', url: 'https://example.com/x', why: 'Hết hạn'}],
  facts: {f1: {text: 'Viết API bằng Python', source: 'GitHub', links: ['https://github.com/vpm1nthuc/Personal-Lab']}}, gaps: [{skill: 'n8n', count: 4, titles: []}],
  radar: {date: day, generatedAt: stamp, by: 'Claude', personal: true, read: 40, headline: 'MCP có bản mới ' + hostile, overview: 'Hôm nay có một thay đổi đáng chú ý.', items: [{url: 'https://example.com/mcp', title: 'MCP ra bản mới', source: 'MCP', publishedAt: stamp, topics: ['mcp'], impact: 'high', action: 'try', what: 'Có thêm tính năng.', why: 'Bạn đã làm máy chủ MCP.'}], learn: [{topic: 'n8n cơ bản', why: 'Nhiều tin đòi.', firstStep: 'Dựng một luồng.', hours: 2, url: '', from: 'jobs'}], income: '', skip: ''},
  income: {at: stamp, ideas: [{title: 'Mẫu luồng n8n cho cửa hàng nhỏ', buyer: 'Chủ shop', problem: 'Nhập đơn bằng tay.', product: '3 mẫu', price: '$19', channel: 'Gumroad', fit: 'Đã làm tự động hóa', rivals: 'Nhiều mẫu miễn phí', firstTest: 'Đăng trang giới thiệu', hours: 6, stopRule: 'Dưới 5 lượt đăng ký', risk: 'Khó phân phối', evidence: [{claim: 'Mẫu tương tự bán $19', url: 'https://example.com/n8n', figure: '$19', state: 'found'}]}]}};

async function run([name, width, height]) {
  const context = await browser.newContext({viewport: {width, height}, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh'}), page = await context.newPage(), errors = [], button = label => page.getByRole('button', {name: label, exact: true});
  await context.route('https://**/*', route => route.abort());
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  page.setDefaultTimeout(8000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {if (/Content Security Policy/i.test(message.text())) errors.push(message.text());});
  page.on('dialog', dialog => dialog.accept());
  // The browser's own private file system gives real handles without a system dialog.
  await page.addInitScript(() => {Object.defineProperty(window, 'showDirectoryPicker', {value: () => navigator.storage.getDirectory()});});
  const inFolder = (task, value) => page.evaluate(async ([task, value]) => {
    const root = await navigator.storage.getDirectory();
    if (task === 'read') return JSON.parse(await (await (await root.getFileHandle('phan-hoi.json')).getFile()).text());
    const save = async (dir, name, text) => {const out = await (await dir.getFileHandle(name, {create: true})).createWritable();await out.write(text);await out.close();};
    await save(root, 'lab.json', value);
    const files = await (await root.getDirectoryHandle('ho-so', {create: true})).getDirectoryHandle('a', {create: true});
    await save(files, 'cv.pdf', '%PDF-1.4 thử');
  }, [task, value]);
  const fits = async where => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth <= 1), true, name + ' tràn ngang ở ' + where);
  const look = async where => {await fits(where);if (shots) {fs.mkdirSync(shots, {recursive: true});await page.screenshot({path: path.join(shots, `agent-${name}-${where}.png`), fullPage: true});}};

  await page.goto(host + '/#/career');
  await expect(page.getByRole('heading', {name: 'Trợ lý tìm việc'})).toBeVisible();
  // A folder without the agent's file is refused with a reason, not silently accepted.
  await button('Chọn thư mục của trợ lý').click();
  await expect(page.getByRole('alert')).toContainText('chưa có lab.json');
  await inFolder('write', JSON.stringify(lab));
  await button('Chọn thư mục của trợ lý').click();
  await expect(page.getByRole('heading', {name: 'Chờ bạn duyệt'})).toBeVisible();
  const cards = page.locator('.ag-card');
  await expect(cards).toHaveCount(3);
  await expect(page.getByText('Vướng:')).toBeVisible();
  await cards.first().getByText('Vì sao 8,8 điểm').click();
  await expect(cards.first().getByRole('link', {name: 'Viết API bằng Python'})).toBeVisible();
  await look('career');
  const [tab] = await Promise.all([context.waitForEvent('page'), cards.first().getByRole('button', {name: 'Xem CV'}).click()]);
  await tab.close();
  await cards.nth(1).getByRole('button', {name: 'Chép tin nhắn Zalo'}).click();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /qua Zalo/);
  await cards.first().getByRole('button', {name: 'Tôi đã gửi'}).click();
  await expect(cards).toHaveCount(2);
  await cards.first().getByRole('button', {name: 'Bỏ qua'}).click();
  await expect(cards).toHaveCount(1);
  let saved = await inFolder('read');
  assert.deepEqual([saved.jobs.k1.decision, saved.jobs.k2.decision], ['sent', 'skipped']);
  await page.getByRole('navigation', {name: 'Mục Career Lab'}).getByRole('link', {name: 'Theo dõi', exact: true}).click();
  await expect(page.getByRole('region', {name: 'Bảng hồ sơ ứng tuyển'})).toContainText('cv.pdf');

  await page.goto(host + '/#/radar');
  await expect(page.locator('#rd-title')).toContainText('MCP có bản mới');
  await page.locator('.rd-digest').getByRole('button', {name: 'Quan tâm', exact: true}).click();
  await expect(button('MCP +1')).toHaveAttribute('aria-pressed', 'true');
  await button('Thêm vào việc cần làm').click();
  await expect(page.locator('.rd-learn')).toContainText('Đã vào Workspace');
  await look('radar');
  saved = await inFolder('read');
  assert.equal(saved.radar.interests.mcp, 1);
  assert.equal(saved.jobs.k1.decision, 'sent');

  await page.goto(host + '/#/income');
  await expect(page.getByText('Đã đối chiếu')).toBeHidden();
  await look('income');
  await button('Đưa vào sổ thử nghiệm').click();
  await expect(page.getByLabel('Tên thử nghiệm', {exact: true})).toHaveValue('Mẫu luồng n8n cho cửa hàng nhỏ');
  await button('Hủy').click();

  // Everything is still there after a restart, without choosing the folder again.
  await page.reload();
  await page.goto(host + '/#/repos');
  await expect(page.getByRole('region', {name: 'Hôm nay'})).toContainText('MCP có bản mới');
  await look('home');
  await page.goto(host + '/#/career');
  await expect(cards).toHaveCount(1);
  await page.getByText('Bạn đã bỏ qua').click();
  await button('Lấy lại').click();
  await expect(cards).toHaveCount(2);
  assert.equal(await page.evaluate(() => window.__xss), undefined);
  assert.deepEqual(errors, []);
  await context.close();
  console.log(name + ' · passed');
}
try {
  const failed = (await Promise.allSettled([['desktop', 1440, 1000], ['mobile', 390, 844], ['small', 320, 740]].map(run))).filter(item => item.status === 'rejected');
  for (const item of failed) console.error(item.reason?.stack || item.reason);
  if (failed.length) process.exitCode = 1;
} finally {await browser.close();server.kill();}
