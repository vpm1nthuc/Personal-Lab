import './private-home.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {buildHub, hub, hubUrl} from '../../backend/tro-ly/connect/hub.mjs';

const key = 'k'.repeat(40), hook = 'h'.repeat(40), owner = 'owner@example.org', sha = value => createHash('sha256').update(value).digest('hex');
// Wednesday 30 December 2026, 10:00 in Vietnam.
const now = Date.parse('2026-12-30T03:00:00Z');

/** Google's services, just deep enough to see what the script really asks of them. */
function world({intent = {}, events = [], mails = [], groq = 'gsk', drafts = {}} = {}) {
  const props = new Map([['key', sha(key)], ['hook', sha(hook)], ['chat', '42'], ['telegram', 'T'], ['groq', groq], ['gemini', 'G']]), cache = new Map(), calls = [], asked = [], made = [], sent = [], notes = [];let unique = 0;
  class FixedDate extends Date {constructor(...args) {if (args.length) super(...args);else super(now);} static now() {return now;}}
  const vn = date => new Date(date.getTime() + 7 * 36e5).toISOString();
  const event = data => ({tags: {}, reminders: [], getId: () => data.id, getTitle: () => data.title, getStartTime: () => data.start, getEndTime: () => data.end, isAllDayEvent: () => !!data.allDay, getAllDayStartDate: () => data.start, getLocation: () => data.location || '', isRecurringEvent: () => !!data.series, deleteEvent() {data.deleted = true;}, getEventSeries: () => ({deleteEventSeries() {data.deleted = 'series';}}),
    removeAllReminders() {data.reminders = [];}, addPopupReminder(n) {data.reminders.push(n);}, setTag(name, value) {data.tag = name + value;}, getTag: name => data.tag === name + '1' ? '1' : null, data});
  const stored = events.map(event);
  const create = extra => (title, start, end, options) => {const item = event({id: 'new' + made.length + '@google.com', title, start, end, ...options, ...extra});made.push(item.data);stored.push(item);return item;};
  const line = text => ({text, onlyOnWeekdays(days) {return line(text + ':' + days);}, until(date) {return line(text + '<' + vn(date).slice(0, 10));}});
  const calendar = {getName: () => 'Lịch của tôi', getEvents: (from, to) => stored.filter(item => !item.data.deleted && item.data.start < to && item.data.end > from), getEventById: id => stored.find(item => item.getId() === id && !item.data.deleted) || null,
    createEvent: create({}), createAllDayEvent: (title, start, options) => create({allDay: true})(title, start, new Date(start.getTime() + 864e5), options), createEventSeries: (title, start, end, rule, options) => create({series: rule.text})(title, start, end, options), createAllDayEventSeries: (title, start, rule, options) => create({series: rule.text, allDay: true})(title, start, start, options)};
  const context = vm.createContext({console, Date: FixedDate, URL,
    PropertiesService: {getScriptProperties: () => ({getProperty: name => props.get(name) ?? null, setProperty: (name, value) => props.set(name, value), setProperties: all => Object.entries(all).forEach(([name, value]) => props.set(name, value)), deleteProperty: name => props.delete(name), getProperties: () => Object.fromEntries(props)})},
    CacheService: {getScriptCache: () => ({get: name => cache.get(name) ?? null, put: (name, value) => cache.set(name, value), remove: name => cache.delete(name)})},
    LockService: {getScriptLock: () => ({waitLock() {}, releaseLock() {}})}, Session: {getEffectiveUser: () => ({getEmail: () => owner}), getScriptTimeZone: () => 'UTC'},
    Utilities: {DigestAlgorithm: {SHA_256: 1}, Charset: {UTF_8: 1}, computeDigest: (_a, value) => [...createHash('sha256').update(value).digest()].map(n => n > 127 ? n - 256 : n), getUuid: () => String(++unique).padStart(8, '0') + '-0000', base64Decode: value => value, newBlob: (data, type, name) => ({data, type, name}),
      formatDate: (date, zone, form) => {const s = zone === 'UTC' ? date.toISOString() : vn(date);return form.replace('yyyy', s.slice(0, 4)).replace('MM', s.slice(5, 7)).replace('dd', s.slice(8, 10)).replace('HH', s.slice(11, 13)).replace('mm', s.slice(14, 16));}, parseDate: value => new Date(value.replace(' ', 'T') + ':00+07:00')},
    ContentService: {MimeType: {JSON: 1}, createTextOutput: text => ({text, setMimeType() {return this;}})}, HtmlService: {createHtmlOutput: text => ({html: text})},
    CalendarApp: {Weekday: {MONDAY: 'MO', TUESDAY: 'TU', WEDNESDAY: 'WE', THURSDAY: 'TH', FRIDAY: 'FR', SATURDAY: 'SA', SUNDAY: 'SU'}, getDefaultCalendar: () => calendar, newRecurrence: () => ({setTimeZone: () => ({addDailyRule: () => line('daily'), addWeeklyRule: () => line('weekly'), addMonthlyRule: () => line('monthly')})})},
    GmailApp: {search: () => mails.map(mail => ({getMessages: () => [mail]})), createDraft: (to, subject, text, options) => {drafts.d1 = {to, subject, text, options};return {getId: () => 'd1', getMessage: () => ({getThread: () => ({getPermalink: () => 'https://mail.google.com/mail/u/0/#all/1'})})};}, sendEmail: (to, subject) => sent.push({to, subject}),
      getDraft: id => {if (!drafts[id]) throw Error('gone');return {getMessage: () => ({getTo: () => drafts[id].to}), send() {sent.push({to: drafts[id].to, draft: id});delete drafts[id];}};}},
    UrlFetchApp: {fetch: (url, options) => {
      if (url.includes('api.telegram.org')) {const body = JSON.parse(options.payload);calls.push({method: url.split('/').pop(), ...body});if (body.text) notes.push(body.text);return {getContentText: () => '{"ok":true}'};}
      asked.push({url, body: JSON.parse(options.payload)});
      const empty = {intent: 'chat', events: [], from: '', to: '', query: '', missing: '', reply: ''}, text = JSON.stringify({...empty, ...(typeof intent === 'function' ? intent(asked.length) : intent)});
      return {getResponseCode: () => 200, getContentText: () => JSON.stringify(url.includes('groq') ? {choices: [{message: {content: text}}]} : {candidates: [{content: {parts: [{text}]}}]})};
    }}});
  vm.runInContext(buildHub(key), context);
  let id = 100;
  const post = (body, parameter = {}) => context.doPost({parameter, postData: {contents: JSON.stringify(body)}});
  return {props, calls, asked, made, sent, notes, stored, drafts, act: (action, data = {}, pass = key) => JSON.parse(post({...data, action, key: pass}).text),
    tell: (text, extra = {}) => post({update_id: ++id, message: {chat: {id: 42}, text, ...extra}}, {t: hook}), press: (data, from = 42) => post({update_id: ++id, callback_query: {id: 'q', from: {id: from}, data, message: {chat: {id: 42}, message_id: 7, reply_markup: {inline_keyboard: [[{text: 'Gửi', callback_data: 'gui:d1'}]]}}}}, {t: hook}),
    raw: post, queue: () => [...props].filter(([name]) => name.startsWith('q.')).map(([, value]) => JSON.parse(value))};
}
const day = {title: 'Khám răng', date: '2027-01-01', start: '19:00', end: '', allDay: false, description: '', location: '', repeat: 'none', days: [], until: '', remind: -1};

test('A dated message becomes a calendar entry in Vietnam time, with place, note and reminder', () => {
  const lab = world({intent: {intent: 'event_add', events: [{...day, location: 'Quận 3', description: 'Mang phim chụp', remind: 60}]}});
  assert.equal(lab.tell('7 giờ tối thứ sáu khám răng ở quận 3, nhắc trước 1 tiếng, mang phim chụp').html, 'ok');
  assert.equal(lab.made.length, 1);
  assert.equal(lab.made[0].start.toISOString(), '2027-01-01T12:00:00.000Z');
  assert.equal(lab.made[0].end.toISOString(), '2027-01-01T13:00:00.000Z');
  assert.deepEqual([lab.made[0].location, lab.made[0].description, lab.made[0].reminders, lab.made[0].tag], ['Quận 3', 'Mang phim chụp', [60], 'lab1']);
  assert.match(lab.notes[0], /Đã lên lịch: Khám răng<\/b>\nThứ sáu 01\/01\/2027, 19:00 đến 20:00[\s\S]*Nhắc trước 1 giờ/);
  assert.match(lab.asked[0].url, /groq/);
  assert.match(lab.asked[0].body.messages[0].content, /2027-01-01 = Thứ sáu/);
});
test('A weekly habit starts on one of its own weekdays', () => {
  const lab = world({intent: {intent: 'event_add', events: [{...day, title: 'Tập gym', date: '2026-12-31', start: '18:00', end: '19:30', repeat: 'weekly', days: ['MO', 'WE', 'FR'], until: '2027-03-31'}]}});
  lab.tell('tập gym 18h đến 19h30 thứ 2 4 6 hằng tuần tới hết tháng 3');
  assert.equal(lab.made[0].start.toISOString(), '2027-01-01T11:00:00.000Z');
  assert.equal(lab.made[0].series, 'weekly:MO,WE,FR<2027-03-31');
  assert.match(lab.notes[0], /Lặp hằng tuần: thứ hai, thứ tư, thứ sáu đến Thứ tư 31\/03\/2027/);
});
test('Whole-day entries land on the right date even when the script runs in another time zone', () => {
  const lab = world({intent: {intent: 'event_add', events: [{...day, title: 'Sinh nhật mẹ', date: '2027-01-05', start: '', allDay: true}]}});
  lab.tell('sinh nhật mẹ ngày 5/1');
  const start = lab.made[0].start;
  assert.deepEqual([start.getFullYear(), start.getMonth(), start.getDate()], [2027, 0, 5]);
  assert.match(lab.notes[0], /cả ngày[\s\S]*Nhắc trước 15 giờ/);
});
test('Missing or impossible times are asked about, and the answer is read together with the first message', () => {
  const lab = world({intent: turn => ({intent: 'event_add', events: [{...day, start: turn === 1 ? '' : '15:00'}]})});
  lab.tell('thứ sáu khám răng');
  assert.equal(lab.made.length, 0);
  assert.match(lab.notes[0], /lúc mấy giờ/);
  lab.tell('3 giờ chiều');
  assert.match(lab.asked[1].body.messages[1].content, /TIN TRƯỚC: thứ sáu khám răng\nTIN MỚI .*3 giờ chiều/);
  assert.equal(lab.made[0].start.toISOString(), '2027-01-01T08:00:00.000Z');
  for (const bad of [{date: '2026-12-29'}, {date: '2026-02-31'}, {date: '2026-12-30', start: '09:00'}, {start: '25:00'}]) {
    const other = world({intent: {intent: 'event_add', events: [{...day, ...bad}]}});
    other.tell('x');assert.equal(other.made.length, 0, JSON.stringify(bad));assert.equal(other.notes.length, 1);
  }
});
test('An overlap is reported, and the entry can be undone with its button', () => {
  const lab = world({events: [{id: 'old', title: 'Họp nhóm', start: new Date('2027-01-01T12:30:00Z'), end: new Date('2027-01-01T14:00:00Z')}], intent: {intent: 'event_add', events: [day]}});
  lab.tell('khám răng 7 giờ tối thứ sáu');
  assert.match(lab.notes[0], /Trùng giờ với: Họp nhóm/);
  const undo = lab.calls[0].reply_markup.inline_keyboard[0][0].callback_data;
  assert.ok(Buffer.byteLength(undo) <= 64);
  lab.press(undo);
  assert.equal(lab.made[0].deleted, true);
  lab.press('xoa:old');
  assert.match(lab.notes.at(-1), /Đã xóa "Họp nhóm"/);
});
test('Listing and deleting read the real calendar and never delete without a press', () => {
  const events = [{id: 'a', title: 'Khám răng', start: new Date('2027-01-01T12:00:00Z'), end: new Date('2027-01-01T13:00:00Z')}, {id: 'b', title: 'Tập gym', start: new Date('2027-01-01T11:00:00Z'), end: new Date('2027-01-01T12:00:00Z'), series: 'weekly'}];
  const list = world({events, intent: {intent: 'event_list', from: '2026-12-30', to: '2027-01-03'}});
  list.tell('tuần này có gì');
  assert.match(list.notes[0], /Thứ sáu 01\/01\/2027<\/b>\n19:00 {2}Khám răng/);
  const drop = world({events, intent: {intent: 'event_delete', query: 'kham rang'}});
  drop.tell('hủy khám răng');
  assert.equal(events[0].deleted, undefined);
  assert.deepEqual(drop.calls[0].reply_markup.inline_keyboard.map(row => row[0].callback_data), ['xoa:a']);
});
test('Only the owner is heard, and a repeated delivery does nothing', () => {
  const lab = world({intent: {intent: 'event_add', events: [day]}});
  lab.raw({update_id: 1, message: {chat: {id: 7}, text: 'x'}}, {t: hook});
  lab.raw({update_id: 2, message: {chat: {id: 42}, text: 'x'}}, {t: 'wrong'});
  assert.equal(lab.asked.length, 0);
  lab.raw({update_id: 5, message: {chat: {id: 42}, text: 'x'}}, {t: hook});lab.raw({update_id: 5, message: {chat: {id: 42}, text: 'x'}}, {t: hook});
  assert.equal(lab.made.length, 1);
  assert.match(lab.act('status', {}, 'z'.repeat(40)).error, /Khóa ghép/);
  assert.match(lab.act('constructor').error, /không hợp lệ/);
});
test('A letter leaves only after two presses, once, and the computer cannot send to anyone else', () => {
  const lab = world();
  const {id, url} = lab.act('draft', {to: 'hr@example.com', subject: 'Ứng tuyển', text: 'Chào', html: '<p>Chào</p>', files: [{name: 'cv.pdf', type: 'application/pdf', content: 'AAAA'}]});
  assert.deepEqual([id, url], ['d1', 'https://mail.google.com/mail/u/0/#all/1']);
  assert.equal(lab.drafts.d1.options.attachments[0].name, 'cv.pdf');
  assert.match(lab.act('sendDraft', {id: 'd1'}).error, /đang tắt/);
  lab.press('gui:d1');
  assert.deepEqual(lab.sent, []);
  assert.equal(lab.calls.at(-1).reply_markup.inline_keyboard[0][0].text, 'Gửi tới hr@example.com');
  lab.press('thoi:d1');assert.deepEqual(lab.sent, []);
  lab.press('gui2:d1', 99);assert.deepEqual(lab.sent, []);
  lab.press('gui2:d1');
  assert.deepEqual(lab.sent, [{to: 'hr@example.com', draft: 'd1'}]);
  assert.deepEqual(lab.queue().map(({type, draft, decision}) => ({type, draft, decision})), [{type: 'decision', draft: 'd1', decision: 'sent'}]);
  lab.drafts.d1 = {to: 'hr@example.com'};lab.press('gui2:d1');
  assert.equal(lab.sent.length, 1);
  lab.act('mailMe', {to: 'other@example.com', subject: 'Báo cáo', text: 'x'});
  assert.equal(lab.sent.at(-1).to, owner);
  assert.match(lab.act('draft', {to: 'a@b.com, c@d.com', subject: 'x', text: 'x'}).error, /không hợp lệ/);
});
test('Job posts, photos and links wait in the queue until the computer confirms them', () => {
  const lab = world(), long = 'Công ty cần tuyển thực tập sinh AI Automation. ' + 'Mô tả công việc chi tiết. '.repeat(20);
  lab.tell(long);lab.tell('', {photo: [{file_id: 's'}, {file_id: 'big'}], caption: 'xem giúp'});lab.tell('https://example.com/job/1');
  assert.deepEqual(lab.queue().map(item => item.type), ['post', 'photo', 'link']);
  assert.equal(lab.queue()[1].file, 'big');
  assert.equal(lab.asked.length, 0);
  lab.tell('https://www.facebook.com/groups/x/posts/1/');
  assert.match(lab.notes.at(-1), /Facebook không cho đọc bài tự động/);
  assert.match(lab.notes[0], /Máy tính đang tắt/);
  const {items} = lab.act('pull');
  assert.deepEqual(items.map(item => item.type), ['post', 'photo', 'link']);
  assert.equal(lab.act('pull', {ack: items.map(item => item.id).concat('key', 'chat')}).items.length, 0);
  assert.ok(lab.props.get('key') && lab.props.get('chat'));
});
test('Facebook notices and job alerts are read only from genuine senders', () => {
  const mail = (from, extra = {}) => ({getFrom: () => from, getSubject: () => extra.subject || 'Bài viết mới trong nhóm Việc AI', getDate: () => new Date(now - 6e4), getId: () => 'm', isInTrash: () => false, getPlainBody: () => extra.plain || 'Bài viết mới trong nhóm Việc AI\nTuyển thực tập sinh AI tại Quận 1\nhttps://www.facebook.com/groups/vieclamai/posts/123/', getBody: () => extra.html || '<a href="https://www.facebook.com/groups/vieclamai/posts/123/">Xem bài viết</a>',
    getHeader: () => extra.auth ?? 'mx.google.com; dkim=pass header.i=@facebookmail.com; dmarc=pass header.from=facebookmail.com'});
  const good = world({mails: [mail('Facebook <notification@facebookmail.com>')]}).act('jobMail', {since: now - 864e5});
  assert.equal(good.mails.find(item => item.kind === 'facebook').url, 'https://www.facebook.com/groups/vieclamai/posts/123/');
  assert.match(good.mails.find(item => item.kind === 'facebook').text, /Tuyển thực tập sinh AI/);
  assert.equal(world({mails: [mail('Facebook <notification@facebookmail.com>', {auth: 'mx.google.com; dmarc=fail header.from=facebookmail.com'})]}).act('jobMail', {since: 0}).mails.length, 0);
  const alert = world({mails: [mail('LinkedIn <jobalerts-noreply@linkedin.com>', {html: '<a href="https://www.linkedin.com/comm/jobs/view/1?a=1&amp;b=2"><b>AI Automation Intern</b></a>'})]}).act('jobMail', {since: 0});
  assert.deepEqual(alert.mails.at(-1).links, [{url: 'https://www.linkedin.com/comm/jobs/view/1?a=1&b=2', text: 'AI Automation Intern'}]);
  assert.equal(world({mails: [mail('x <a@linkedin.com.evil.vn>')]}).act('jobMail', {since: 0}).mails.length, 0);
});
test('Without a Groq key the chat uses Gemini, and the client explains a closed web app', async () => {
  const lab = world({groq: '', intent: {intent: 'chat', reply: 'Chào <b>'}});
  lab.tell('chào');
  assert.match(lab.asked[0].url, /gemini-3\.5-flash-lite/);
  assert.equal(lab.notes[0], 'Chào &lt;b&gt;');
  assert.equal(hubUrl('https://script.google.com/macros/s/' + 'A'.repeat(40) + '/exec'), 'https://script.google.com/macros/s/' + 'A'.repeat(40) + '/exec');
  assert.equal(hubUrl('https://evil.example/macros/s/' + 'A'.repeat(40) + '/exec'), '');
  await assert.rejects(hub('status', {}, {secrets: {hub: {url: 'https://script.google.com/x', key}}, request: async () => new Response('<html>ServiceLogin')}), /Bất kỳ ai/);
});
