import {testHome} from './private-home.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {askFor, chain, fits, masker, openedPages, routes, searchWeb} from '../../backend/tro-ly/ai/ai.mjs';
import {defaults, lock, readJson, writeJson} from '../../backend/tro-ly/core/home.mjs';
import {addPost, loadState} from '../../backend/tro-ly/jobs/career.mjs';
import {gatherLeads, jobFromText, postTitle, sortMails} from '../../backend/tro-ly/jobs/leads.mjs';
import {readContact} from '../../backend/tro-ly/connect/mail.mjs';
import {hide, loadSecrets, saveSecrets} from '../../backend/tro-ly/core/secrets.mjs';
import {createSetup} from '../../backend/tro-ly/core/setup.mjs';
import {aiNumbers, before, buildReport, due, period, reportHtml} from '../../backend/tro-ly/news/stats.mjs';
import {jobCard, scoreCard, shortKey} from '../../backend/tro-ly/connect/telegram.mjs';
import {handleQueue, joinParts} from '../../backend/tro-ly/core/work.mjs';
import {normalizeReport, reportPage, reportView} from '../../frontend/src/assistant/report-view.js';

const text = {type: 'string'}, schema = {type: 'object', additionalProperties: false, required: ['title'], properties: {title: text}};
const secrets = {gemini: 'g-key', groq: '', telegram: {token: '', chat: ''}, hub: {url: '', key: ''}}, config = {...defaults};
const reply = (value, extra = {}) => Response.json({candidates: [{content: {parts: [{text: typeof value === 'string' ? value : JSON.stringify(value)}]}, ...extra}], usageMetadata: {promptTokenCount: 10, candidatesTokenCount: 4}});
const person = {ten: 'Trần Văn Mẫu', tenEn: 'Mau Tran', email: 'mau@example.com', dienThoai: '0900 000 000', github: 'https://github.com/mautran', linkedin: 'https://linkedin.com/in/mau'};

test('Daily work goes to the free service, writing stays with Claude, and no key means Claude as before', () => {
  assert.ok(['cham', 'radar', 'docAnh', 'soat'].every(task => chain(task, config, secrets).every(item => item.startsWith('gemini:'))));
  assert.deepEqual(chain('viet', config, secrets), ['claude:opus']);
  const none = {...secrets, gemini: ''};
  assert.deepEqual([chain('cham', config, none), chain('radar', config, none), chain('docAnh', config, none)], [['claude:sonnet'], ['claude:sonnet'], []]);
  assert.doesNotMatch(JSON.stringify(routes), /gemini-3\.7/);
});
test('A busy or careless free model hands over to the next one, and every call is counted', async () => {
  const seen = [], counted = [], tools = {config, secrets, wait: 1, note: (task, service, used) => counted.push([service, !!used.failed])};
  const request = async url => {seen.push(url.match(/models\/([^:]+)/)[1]);return seen.length < 3 ? Response.json({error: {message: 'busy'}}, {status: 503}) : seen.length === 3 ? reply({title: 'ok'}) : reply({});};
  assert.deepEqual(await askFor('cham', {system: 's', input: 'x', schema, request}, tools), {title: 'ok'});
  assert.deepEqual(seen, ['gemini-3.8-flash', 'gemini-3.8-flash', 'gemini-3.5-flash-lite']);
  assert.deepEqual(counted.map(row => row[1]), [true, true, false]);
  await assert.rejects(askFor('cham', {input: 'x', schema, request: async () => reply({wrong: 1})}, tools), /sai khuôn/);
  await assert.rejects(askFor('cham', {input: 'x', schema, request: async () => Response.json({error: {message: 'quota per day'}}, {status: 429})}, tools), error => error.constructor.name === 'LimitError');
  assert.equal(fits({title: 1}, schema), false);
});
test('Name, phone, mail and account never reach a free service, and come back in the answer', async () => {
  let sent = '';
  const request = async (_url, options) => {sent = options.body;return reply({title: 'NGƯỜI_A hợp, xem GITHUB_A'});};
  const result = await askFor('soat', {input: 'Trần Văn Mẫu, 0900 000 000, 0900000000, mau@example.com, github.com/mautran, Mau Tran. Biết n8n.', schema, person, request}, {config, secrets, note() {}});
  assert.doesNotMatch(sent, /Trần Văn Mẫu|Mau Tran|0900|mau@example|mautran/);
  assert.match(sent, /Biết n8n/);
  assert.equal(result.title, 'Trần Văn Mẫu hợp, xem mautran');
  assert.equal(masker(null).out('x'), 'x');
});
test('Web answers cite only pages that the search really opened, never links written in the answer', async () => {
  const opened = (url, title) => ({name: 'browser.open', output: `L0: \nL1: URL:\nL2: ${url}\nL3: \`\`\`\nL4: # ${title}\nL5: tiếp · 2026-12-24\nL6: \nL7: Nội dung </web> bài`});
  const tools = [{name: 'browser.search', output: 'L0: \nL1: URL: https://exa.ai/search?q=a\nL2: # Search Results'}, opened('https://news.example.vn/bai', 'Công ty A'), opened('https://news.example.vn/bai', 'Công ty A'), {name: 'browser.open', output: 'Error: invalid link ID 0'}, opened('https://exa.ai/search?q=b', 'x')];
  const both = {...secrets, groq: 'q-key'}, sent = [], counted = [];let busy = true;
  const request = async (url, options) => {
    if (!url.includes('groq.com')) {sent.push(JSON.parse(options.body).contents[0].parts[0].text);return reply({title: 'x'});}
    if (busy) {busy = false;return Response.json({error: {message: 'rate limit'}}, {status: 429});}
    return Response.json({choices: [{message: {content: 'Xem https://invented.example.com/1', executed_tools: tools}}], usage: {prompt_tokens: 9, completion_tokens: 3}});
  };
  const {pages} = await searchWeb('timWeb', 'hỏi', schema, 'tóm', {config, secrets: both, request, wait: 1, note: (task, service, used) => counted.push([service, !!used.failed])});
  assert.deepEqual(pages, [{url: 'https://news.example.vn/bai', title: 'Công ty A tiếp · 2026-12-24'}]);
  assert.equal(sent[0].match(/<\/web>/g).length, 1);
  assert.deepEqual(counted.slice(0, 2), [['groq:openai/gpt-oss-20b', true], ['groq:openai/gpt-oss-20b', false]]);
  assert.deepEqual(openedPages(undefined), []);
  tools.length = 0;
  await assert.rejects(searchWeb('timWeb', 'hỏi', schema, 'tóm', {config, secrets: both, request, wait: 1, note() {}}), /không mở được trang nào/);
  for (const missing of ['gemini', 'groq']) assert.equal(await searchWeb('timWeb', 'hỏi', schema, 'tóm', {config, secrets: {...both, [missing]: ''}}), null);
});

const post = '🔥 [HCM] TUYỂN DỤNG THỰC TẬP SINH AI AUTOMATION 🔥\nCông ty Sao Mai cần tuyển 2 bạn làm việc tại Quận 1.\n' + 'Xây dựng quy trình tự động bằng n8n và Python. '.repeat(10) + '\nGửi CV về hr@example.com trước 20/01/2027.';
test('A Facebook post becomes a job; a cut one or a digest link becomes something to open', () => {
  assert.match(postTitle(post), /TUYỂN DỤNG THỰC TẬP SINH AI AUTOMATION/);
  const job = jobFromText(post, {url: 'https://www.facebook.com/groups/a/posts/1/', source: 'facebook'});
  assert.equal(job.location, 'Hồ Chí Minh');assert.equal(job.description, post.replace(/ \n/g, '\n'));
  const notice = body => ({kind: 'facebook', subject: 'Bài viết mới trong nhóm A', text: body, url: 'https://www.facebook.com/groups/a/posts/1/', group: 'a', at: '2026-12-30T00:00:00Z'});
  const {jobs, leads} = sortMails([notice(post), notice(post.slice(0, 200) + ' … Xem thêm'), notice('Bán laptop cũ giá rẻ, ai cần inbox'), {kind: 'alert', domain: 'linkedin.com', at: '', links: [{url: 'https://linkedin.com/1', text: 'AI Automation Intern'}, {url: 'https://linkedin.com/2', text: 'Senior Accountant'}]}]);
  assert.equal(jobs.length, 1);
  assert.deepEqual(leads.map(item => item.via), ['Nhóm Facebook a', 'Thư báo việc của linkedin.com']);
});
test('A lead is shown once, even when its tracking link changes', async () => {
  const mail = url => async () => ({mails: [{kind: 'alert', domain: 'linkedin.com', at: '', links: [{url, text: 'AI Automation Intern at Sao Mai'}]}]}), base = {config: {...config, timWeb: false}, log() {}, ready: () => true};
  const first = await gatherLeads({...base, ask: mail('https://www.linkedin.com/comm/a?t=1')});
  assert.deepEqual(first.leads.map(item => item.good), [true]);
  assert.equal((await gatherLeads({...base, ask: mail('https://www.linkedin.com/comm/a?t=2')})).leads.length, 0);
  assert.match((await gatherLeads({...base, ask: async () => {throw Error('mất mạng');}})).notes[0], /mất mạng/);
});
test('The same post sent twice stays one job, and older sets are not announced again', () => {
  writeJson('trang-thai.json', {version: 1, jobs: {old: {key: 'old', stage: 'ready', readyAt: '2026-12-29', contact: {state: 'replied'}}}, runs: []});
  const state = loadState();
  assert.ok(state.jobs.old.told && state.jobs.old.toldReply);
  const one = addPost(state, jobFromText(post)), two = addPost(state, jobFromText(post + ' '));
  assert.equal(one, two);assert.equal(one.stage, 'queue');assert.equal(Object.keys(state.jobs).length, 2);
});
test('The mailbox is read by rules: sent, acknowledged, refused, invited', () => {
  const mail = (from, subject, extra = {}) => ({from, subject, text: '', at: '2026-12-20T00:00:00Z', mine: false, ...extra}), mine = mail('me', 'Ứng tuyển AI Intern', {mine: true});
  assert.equal(readContact([]).state, 'none');
  assert.equal(readContact([mine]).state, 'sent');
  assert.equal(readContact([mail('TopCV <no-reply@topcv.vn>', 'Việc làm mới cho bạn')]).state, 'none');
  assert.equal(readContact([mail('TopCV <no-reply@topcv.vn>', 'Bạn đã ứng tuyển thành công')]).state, 'sent');
  assert.equal(readContact([mine, mail('hr@example.com', 'Thank you for your application')]).state, 'sent');
  assert.deepEqual([readContact([mine, mail('hr@example.com', 'Re: Ứng tuyển', {text: 'Thank you for applying. Unfortunately'})])].map(row => [row.state, row.kind]), [['replied', 'refused']]);
  assert.equal(readContact([mine, mail('hr@example.com', 'Thư mời phỏng vấn')]).kind, 'invite');
});

const item = {key: 'topcv:1', url: 'https://example.com/1', title: 'AI <Intern>', company: 'Sao Mai', score: 8.6, deadline: '2027-01-20', payText: '5 triệu', summary: 'Làm bot', requirements: [{text: 'n8n', kind: 'must', match: 'strong'}, {text: 'Azure', kind: 'nice', match: 'none'}], missing: [], asks: ['Có laptop'], redFlags: [], stops: [], passed: true, subject: 'Ứng tuyển', letter: 'Kính gửi anh/chị', zalo: 'Em chào anh', apply: {method: 'email', email: 'hr@example.com', zalo: ''}, draft: {id: 'r-123', url: 'https://mail.google.com/x', hub: true}};
test('A ready set offers Send only when it passed review and has a draft the hub can send', () => {
  const buttons = value => jobCard(value).rows.flat().map(button => button.callback_data || button.url);
  assert.deepEqual(buttons(item), ['gui:r-123', 'https://mail.google.com/x', 'https://example.com/1', 'bo:' + shortKey(item.key)]);
  assert.ok(!buttons({...item, passed: false}).some(value => value.startsWith('gui:')));
  assert.match(jobCard({...item, passed: false}).caption, /chưa qua vòng soát/);
  const card = jobCard(item);
  assert.ok(card.caption.length <= 1024);assert.match(card.caption, /AI &lt;Intern&gt;[\s\S]*Bạn tự trả lời khi nộp: Có laptop/);
  const zalo = jobCard({...item, draft: null, apply: {method: 'zalo', email: '', zalo: '0901 234 567'}});
  assert.match(zalo.letter, /<code>Em chào anh<\/code>/);
  assert.ok(zalo.rows.flat().some(button => button.url === 'https://zalo.me/0901234567'));
  assert.match(scoreCard({...item, score: 6.1}, 8).html, /Còn thiếu:<\/b> Azure[\s\S]*Dưới mức 8/);
});
test('Pieces of a long message are joined, and buttons change the record', async () => {
  assert.deepEqual(joinParts([{id: '1', type: 'post', text: 'a'}, {id: '2', type: 'more', text: 'b'}, {id: '3', type: 'more', text: 'c'}, {id: '4', type: 'scan'}]).map(row => [row.type, row.text, row.ids]), [['post', 'abc', ['1', '2', '3']], ['scan', undefined, ['4']]]);
  writeJson('trang-thai.json', {version: 1, chat: true, jobs: {a: {...item, key: 'a', stage: 'ready', at: '2026-12-30'}, b: {...item, key: 'b', stage: 'ready', draft: null, at: '2026-12-30'}}, runs: []});
  const done = await handleQueue([{id: 'q1', type: 'decision', draft: 'r-123', decision: 'sent', at: '2026-12-30T03:00:00Z'}, {id: 'q2', type: 'decision', job: shortKey('b'), decision: 'skipped', at: '2026-12-30T03:00:00Z'}], {config, log() {}});
  assert.deepEqual(done, ['q1', 'q2']);
  const {jobs} = readJson('trang-thai.json');
  assert.deepEqual([jobs.a.stage, jobs.a.contact.state, jobs.b.stage], ['sent', 'sent', 'skipped']);
});

test('Closing the window halfway does not block the next start', () => {
  const release = lock();
  assert.throws(() => lock(), /đang chạy/);
  release();
  const gone = spawnSync(process.execPath, ['-e', '']).pid;
  fs.writeFileSync(path.join(testHome, 'dang-chay.lock'), String(gone));
  lock()();
  assert.ok(!fs.existsSync(path.join(testHome, 'dang-chay.lock')));
});
test('Weeks run Monday to Sunday and a dashboard is due once', () => {
  assert.deepEqual(period('week', '2026-12-30'), {from: '2026-12-28', to: '2027-01-03'});
  assert.deepEqual(period('month', '2027-02-10'), {from: '2027-02-01', to: '2027-02-28'});
  assert.deepEqual(before('month', '2027-01-01'), {from: '2026-12-01', to: '2026-12-31'});
  const kinds = (when, done) => due(Date.parse(when), done).map(row => row.kind + ' ' + row.from);
  assert.deepEqual(kinds('2027-01-03T11:00:00Z', {week: '2026-12-21', month: '2026-12-01'}), []);
  assert.deepEqual(kinds('2027-01-03T12:30:00Z', {week: '2026-12-21', month: '2026-12-01'}), ['week 2026-12-28']);
  assert.deepEqual(kinds('2027-01-05T02:00:00Z', {month: '2026-12-01'}), ['week 2026-12-28']);
  assert.deepEqual(kinds('2027-01-08T02:00:00Z', {month: '2026-12-01'}), []);
});
test('The dashboard counts records, compares with the period before and says what it could not read', async () => {
  const state = {jobs: {a: {...item, stage: 'sent', readyAt: '2026-12-29T03:00:00Z', decidedAt: '2026-12-30T03:00:00Z', contact: {state: 'replied', date: '2026-12-31', kind: 'invite'}}, b: {...item, key: 'b', title: 'B', stage: 'ready', readyAt: '2026-12-22T03:00:00Z'}}, runs: [{at: '2026-12-29T01:00:00Z', found: 20, scored: 6}, {at: '2026-12-22T01:00:00Z', found: 5, scored: 2}]};
  const request = async url => Response.json({total_count: 2, items: String(decodeURIComponent(url)).includes('2026-12-27..') ? [{commit: {author: {date: '2026-12-28T18:00:00Z'}}, repository: {name: 'lab'}}, {commit: {author: {date: '2026-12-27T10:00:00Z'}}, repository: {name: 'lab'}}] : []});
  const ask = async (_name, {from}) => ({events: from.startsWith('2026-12-27') ? [{title: 'Tập gym', start: '2026-12-30T11:00:00Z', end: '2026-12-30T12:30:00Z'}, {title: 'Sinh nhật', start: '2026-12-31T00:00:00Z', end: '2027-01-01T00:00:00Z', allDay: true}] : []});
  const book = {'2026-12-29': {'cham|gemini:gemini-3.8-flash': {calls: 6, failed: 1}, 'viet|claude:opus': {calls: 2, failed: 0}}, '2026-11-01': {'cham|claude:sonnet': {calls: 99, failed: 0}}};
  const report = await buildReport('week', {now: Date.parse('2026-12-31T03:00:00Z'), github: 'https://github.com/x', request, ask, ready: () => true, state, book});
  assert.deepEqual(report.totals.map(row => [row.id, row.value, row.before]), [['ready', 1, 1], ['sent', 1, 0], ['replied', 1, 0], ['commits', 1, 0], ['hours', 1.5, 0]]);
  assert.deepEqual(report.days[1], {day: '2026-12-29', posts: 20, commits: 1, hours: 0});
  assert.equal(report.partial, true);
  assert.deepEqual(aiNumbers(book, {from: '2026-12-28', to: '2027-01-03'}).map(row => [row.name, row.calls, row.free]), [['Gemini miễn phí', 6, true], ['Claude (gói của bạn)', 2, false]]);
  assert.match(reportView(report), /6 trong 8 lượt dùng AI miễn phí/);
  assert.match(reportHtml(report), /AI &lt;Intern&gt;/);
  const offline = await buildReport('week', {now: Date.parse('2026-12-31T03:00:00Z'), github: 'x', request: async () => new Response('', {status: 403}), ready: () => false, state, book: {}});
  assert.equal(offline.totals[3].value, null);assert.match(offline.missing.join(' '), /HTTP 403.*chưa được nối|chưa được nối.*HTTP 403/);
  assert.match(reportView(offline), /Giờ có lịch<\/h3><p class="rp-none">Chưa lấy được số liệu/);
  assert.doesNotMatch(reportView(offline), /Lịch trống/);
  assert.equal(normalizeReport({kind: 'year'}), null);
  assert.match(reportPage(null, 'week'), /Chưa có bảng nào/);
});
test('Setup tests a key before saving it, claims the bot by code, and never shows a key again', async () => {
  const calls = [], token = '123456789:' + 'A'.repeat(35), gemini = 'AIza' + 'b'.repeat(35), url = 'https://script.google.com/macros/s/' + 'C'.repeat(40) + '/exec';let start = '';
  const request = async (address, options = {}) => {
    calls.push(address);
    if (address.includes('generativelanguage')) return options.headers['x-goog-api-key'] === gemini ? Response.json({models: [{name: 'models/gemini-3.8-flash'}]}) : Response.json({}, {status: 400});
    if (address.includes('script.google')) return Response.json({ok: true, calendar: 'Lịch của tôi'});
    if (address.endsWith('getMe')) return Response.json({ok: true, result: {username: 'lab_bot'}});
    if (address.endsWith('getUpdates')) return Response.json({ok: true, result: [{message: {text: '/start sai', chat: {id: 9, type: 'private'}}}, ...(start ? [{message: {text: '/start ' + start, chat: {id: 42, type: 'private'}}}] : [])]});
    return Response.json({ok: true, result: true});
  };
  const setup = createSetup({request});
  await assert.rejects(setup.run('gemini', {value: 'sai'.repeat(10)}), /không dùng được/);
  assert.equal(loadSecrets().gemini, '');
  assert.match(await setup.run('gemini', {value: gemini}), /chưa thấy model: .*gemini-3\.5-flash-lite/);
  await setup.run('telegram', {value: token});
  assert.equal(await setup.run('chat'), '');
  start = setup.state().start.split('start=')[1];
  assert.equal(await setup.run('chat'), 'Đã nối chat.');
  assert.equal(loadSecrets().telegram.chat, '42');
  const code = setup.script();
  assert.ok(code.includes(loadSecrets().hub.key) && !code.includes('__LAB_PAIR_KEY__') && code.includes('function authenticatedMail_'));
  await setup.run('hub', {value: url});
  assert.ok(calls.some(address => address.endsWith('/setWebhook')));
  const seen = JSON.stringify(setup.state());
  for (const secret of [token, gemini, loadSecrets().hub.key, loadSecrets().hub.hook]) {assert.ok(!seen.includes(secret));assert.equal(hide('x ' + secret), 'x ***');}
  assert.ok(fs.existsSync(path.join(testHome, 'khoa.json')));
  await assert.rejects(setup.run('constructor'), /không hợp lệ/);
  saveSecrets({gemini: ''});
});
