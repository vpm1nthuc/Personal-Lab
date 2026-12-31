/*
 * Personal AI Lab • Trạm Google
 * Chạy trong tài khoản Google của chủ Lab, kể cả khi máy tính tắt.
 *   Telegram → hiểu câu nhắn → Google Calendar / hàng đợi việc cho máy tính
 *   Máy tính → tra Gmail, để thư nháp, lấy việc trong hàng đợi
 * Cài bằng trang cài đặt của Lab (file "1. Cai dat.cmd"). Trang đó ghép sẵn khóa vào mã này.
 *
 * Giới hạn đặt trong mã:
 * - Chỉ nghe đúng một cuộc chat của chủ Lab. Người khác nhắn vào thì bỏ qua.
 * - Thư cho công ty chỉ đi khi chủ Lab bấm Gửi rồi bấm xác nhận trong chat, hoặc đã tự bật chế độ tự gửi.
 * - Máy tính chỉ gửi thẳng được thư cho chính chủ Lab.
 */
const LAB_KEY = '__LAB_PAIR_KEY__';
const ZONE = 'Asia/Ho_Chi_Minh';
const DAY_NAMES = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
const props_ = () => PropertiesService.getScriptProperties();

/** Chạy một lần trong trình chỉnh sửa để cấp quyền. */
function caiDat() {
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(LAB_KEY)) throw new Error('Hãy chép mã từ trang cài đặt của Lab, không chép từ GitHub.');
  props_().setProperty('key', hash_(LAB_KEY));
  GmailApp.search('newer_than:1d', 0, 1);
  CalendarApp.getDefaultCalendar().getName();
  UrlFetchApp.fetch('https://api.telegram.org', {muteHttpExceptions: true});
  console.log('Xong. Bước tiếp theo: Triển khai > Tùy chọn triển khai mới > Ứng dụng web.');
}

function goBo() {
  const p = props_(), token = p.getProperty('telegram');
  if (token) telegram_('deleteWebhook', {});
  p.deleteAllProperties();
  console.log('Đã xóa khóa và dữ liệu của trạm. Thu hồi quyền tại myaccount.google.com/permissions.');
}

function hash_(value) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8)
    .map(n => ('0' + ((n + 256) % 256).toString(16)).slice(-2)).join('');
}
const esc_ = value => String(value == null ? '' : value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fold_ = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();

/* ---------- Cửa vào ---------- */

function doGet() {return ContentService.createTextOutput('Personal AI Lab');}

function doPost(e) {
  const body = e && e.postData && e.postData.contents;
  if (e && e.parameter && e.parameter.t) {
    // Telegram retries anything but a plain 200, and only HtmlService answers without a redirect.
    try {if (hash_(e.parameter.t) === props_().getProperty('hook')) update_(JSON.parse(body));}
    catch (error) {props_().setProperty('error', new Date().toISOString() + ' ' + String(error.message).slice(0, 300));}
    return HtmlService.createHtmlOutput('ok');
  }
  let out;
  try {
    const req = JSON.parse(body), expected = props_().getProperty('key');
    if (!expected || typeof req.key !== 'string' || hash_(req.key) !== expected) out = {ok: false, error: 'Khóa ghép không khớp. Chạy hàm caiDat trong Apps Script rồi thử lại.'};
    else if (!Object.prototype.hasOwnProperty.call(ACTIONS, req.action)) out = {ok: false, error: 'Thao tác không hợp lệ.'};
    else out = Object.assign({ok: true}, ACTIONS[req.action](req));
  } catch (error) {out = {ok: false, error: String(error.message).slice(0, 300)};}
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- Việc máy tính nhờ ---------- */

const ACTIONS = {
  configure(req) {
    const next = {};
    for (const name of ['telegram', 'chat', 'gemini', 'groq']) if (typeof req[name] === 'string') next[name] = req[name].trim();
    if (typeof req.hook === 'string' && /^[A-Za-z0-9_-]{32,128}$/.test(req.hook)) next.hook = hash_(req.hook);
    next.autoSend = req.autoSend === true ? '1' : '';
    props_().setProperties(next);
    return ACTIONS.status();
  },
  status() {
    const p = props_().getProperties();
    return {version: 1, telegram: !!p.telegram, chat: !!p.chat, ai: p.groq ? 'groq' : p.gemini ? 'gemini' : '', calendar: CalendarApp.getDefaultCalendar().getName(), waiting: Object.keys(p).filter(k => k.startsWith('q.')).length, error: p.error || ''};
  },
  /** Hands over what the chat collected. An item is deleted only after the computer confirms it. */
  pull(req) {
    const p = props_();
    for (const id of (req.ack || []).slice(0, 100)) if (/^q\.[\w.-]+$/.test(id)) p.deleteProperty(id);
    p.setProperty('seen', String(Date.now()));
    const all = p.getProperties();
    return {items: Object.keys(all).filter(k => k.startsWith('q.')).sort().slice(0, 30).map(id => Object.assign({id}, JSON.parse(all[id])))};
  },
  /** Short texts the chat can answer with while the computer is off. */
  note(req) {
    for (const name of ['viec', 'tin']) if (typeof req[name] === 'string') props_().setProperty('note.' + name, textLimit_(req[name], 8500));
    return {};
  },
  /** One Gmail search per question. Only headers and a short extract leave Gmail. */
  search(req) {
    const me = Session.getEffectiveUser().getEmail().toLowerCase();
    return {results: (req.queries || []).slice(0, 20).map(({key, query}) => ({key, mails: [].concat(...GmailApp.search(String(query).slice(0, 600), 0, 6).map(thread => thread.getMessages().slice(-4))).map(mail => ({
      mine: mail.getFrom().toLowerCase().includes(me), from: mail.getFrom().slice(0, 160), subject: mail.getSubject().slice(0, 200), at: mail.getDate().toISOString(), text: mail.getPlainBody().replace(/\s+/g, ' ').slice(0, 280)}))}))};
  },
  draft(req) {
    const draft = GmailApp.createDraft(address_(req.to), String(req.subject), String(req.text), mailOptions_(req));
    return {id: draft.getId(), url: draft.getMessage().getThread().getPermalink()};
  },
  mailMe(req) {
    GmailApp.sendEmail(Session.getEffectiveUser().getEmail(), String(req.subject), String(req.text), mailOptions_(req));
    return {};
  },
  sendDraft(req) {
    if (props_().getProperty('autoSend') !== '1') throw new Error('Chế độ tự gửi đang tắt.');
    return {to: sendOnce_(String(req.id))};
  },
  jobMail(req) {return {mails: jobMails_(Number(req.since) || Date.now() - 864e5)};},
  events(req) {
    return {events: CalendarApp.getDefaultCalendar().getEvents(new Date(req.from), new Date(req.to)).slice(0, 400).map(event => ({title: event.getTitle(), start: event.getStartTime().toISOString(), end: event.getEndTime().toISOString(), allDay: event.isAllDayEvent(), lab: event.getTag('lab') === '1'}))};
  },
};

function address_(value) {
  const clean = String(value).trim();
  if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[a-z]{2,}$/i.test(clean)) throw new Error('Địa chỉ email không hợp lệ.');
  return clean;
}
const mailOptions_ = req => ({htmlBody: String(req.html || ''), attachments: (req.files || []).slice(0, 10).map(file => Utilities.newBlob(Utilities.base64Decode(file.content), file.type, file.name))});

/** The mark is written before the letter leaves, so an unclear failure can never lead to a second copy. */
function sendOnce_(id) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const p = props_(), mark = 'sent.' + id;
    if (p.getProperty(mark)) throw new Error('Thư này đã được gửi trước đó.');
    const draft = GmailApp.getDraft(id), to = draft.getMessage().getTo();
    p.setProperty(mark, new Date().toISOString());
    draft.send();
    return to;
  } finally {lock.releaseLock();}
}

/* ---------- Thư báo việc làm và thông báo nhóm Facebook ---------- */

const ALERT_DOMAINS = ['topcv.vn', 'itviec.com', 'linkedin.com', 'vietnamworks.com', 'careerviet.vn', 'careerlink.vn', 'glints.com', 'ybox.vn', 'jobsgo.vn', 'joboko.com'];
function jobMails_(since) {
  const after = Math.floor(since / 1000), out = [];
  const read = (query, limit, make) => {
    for (const thread of GmailApp.search(query + ' -in:spam -in:trash after:' + after, 0, limit)) for (const mail of thread.getMessages()) {
      if (mail.getDate().getTime() < since) continue;
      const item = make(mail);
      if (item) out.push(Object.assign({id: mail.getId(), at: mail.getDate().toISOString(), subject: mail.getSubject().slice(0, 200)}, item));
    }
  };
  read('from:(facebookmail.com)', 40, mail => {
    if (!authenticatedMail_(mail)) return null;
    const subject = mail.getSubject(), plain = mail.getPlainBody().slice(0, 60000), html = mail.getBody().slice(0, 200000);
    if (OTHER_NOTICE.test(subject)) return null;
    const posts = new Map();
    for (const raw of [...Array.from(html.matchAll(/\bhref\s*=\s*(["'])([^"']{1,2800})\1/gi), m => m[2]), ...(plain.match(/https:\/\/[^\s<>"']+/gi) || [])]) {const post = canonicalPost_(raw);if (post) posts.set(post.url, post);}
    if (posts.size !== 1) return null;
    const post = posts.values().next().value;
    return {kind: 'facebook', url: post.url, group: post.group, text: textLimit_(excerpt_(plain, subject, html), 9000)};
  });
  read('from:(' + ALERT_DOMAINS.join(' OR ') + ')', 25, mail => {
    const sender = emailAddress_(mail.getFrom());
    if (!sender || !ALERT_DOMAINS.some(domain => sender.domain === domain || sender.domain.endsWith('.' + domain))) return null;
    const links = Array.from(mail.getBody().slice(0, 400000).matchAll(/<a\b[^>]*?\bhref\s*=\s*(["'])(https:[^"']{1,2000})\1[^>]*>([\s\S]{0,3000}?)<\/a>/gi), m => ({url: decodeHtml_(m[2]), text: plainHtml_(m[3]).replace(/\s+/g, ' ').trim().slice(0, 200)})).filter(link => link.text.length > 8);
    return {kind: 'alert', domain: sender.domain, links: links.slice(0, 60)};
  });
  return out.slice(0, 60);
}

/* ---------- Telegram ---------- */

function telegram_(method, payload) {
  const reply = UrlFetchApp.fetch('https://api.telegram.org/bot' + props_().getProperty('telegram') + '/' + method, {method: 'post', contentType: 'application/json', payload: JSON.stringify(payload), muteHttpExceptions: true});
  return JSON.parse(reply.getContentText());
}
const say_ = (text, buttons) => telegram_('sendMessage', Object.assign({chat_id: props_().getProperty('chat'), text: String(text).slice(0, 4000), parse_mode: 'HTML', link_preview_options: {is_disabled: true}}, buttons ? {reply_markup: {inline_keyboard: buttons}} : {}));
const button_ = (text, data) => ({text, callback_data: data});

const queue_ = item => props_().setProperty('q.' + Date.now() + '.' + Utilities.getUuid().slice(0, 8), JSON.stringify(Object.assign({at: new Date().toISOString()}, item)));
/** The computer asks every minute while it is on. */
const awake_ = () => Date.now() - Number(props_().getProperty('seen') || 0) < 5 * 60000;
const later_ = () => awake_() ? '' : '\nMáy tính đang tắt, tôi sẽ làm ngay khi máy bật lại.';

function update_(update) {
  const p = props_(), chat = p.getProperty('chat'), from = update.message || (update.callback_query && update.callback_query.message);
  if (!from || !chat || String(from.chat.id) !== chat) return;
  if (update.callback_query && String(update.callback_query.from.id) !== chat) return;
  const last = Number(p.getProperty('update') || 0);
  if (update.update_id <= last) return;
  p.setProperty('update', String(update.update_id));
  try {if (update.callback_query) press_(update.callback_query);else message_(update.message);}
  catch (error) {
    p.setProperty('error', new Date().toISOString() + ' ' + String(error.message).slice(0, 300));
    say_('Tôi chưa làm được việc này: ' + esc_(String(error.message).slice(0, 200)));
  }
}

const HELP = '<b>Tôi làm được</b>\n• Lên lịch: "7 giờ tối thứ sáu đi khám răng ở quận 3, nhắc trước 1 tiếng", "tập gym 18h thứ 2 4 6 hằng tuần"\n• Xem lịch: "tuần này tôi có gì"\n• Xóa lịch: "hủy buổi khám răng"\n• Chấm một tin tuyển dụng: chia sẻ, dán nội dung, gửi link hoặc ảnh chụp bài Facebook\n\n/viec hồ sơ đang chờ bạn\n/tim tìm việc ngay\n/tin công nghệ hôm nay\n/thongke bảng thống kê tuần này\n/thang bảng thống kê tháng này';

function message_(message) {
  const text = String(message.text || message.caption || '').trim();
  if (message.photo || (message.document && /^image\//.test(message.document.mime_type || ''))) {
    queue_({type: 'photo', file: message.photo ? message.photo[message.photo.length - 1].file_id : message.document.file_id, text: textLimit_(text, 3000)});
    say_('Đã nhận ảnh. Tôi đọc nội dung, chấm điểm rồi báo lại.' + later_());return;
  }
  if (!text) {say_('Tôi đọc được chữ và ảnh chụp tin tuyển dụng. Gõ /giup để xem ví dụ.');return;}
  const command = (text.match(/^\/([a-z]+)/) || [])[1];
  if (command) {command_(command);return;}
  const link = text.match(/^(https?:\/\/\S+)$/);
  if (link) {
    if (/^https?:\/\/(?:[\w-]+\.)*(?:facebook\.com|fb\.(?:com|watch|me))\//i.test(link[1])) {say_('Facebook không cho đọc bài tự động. Bạn dán nội dung bài hoặc gửi ảnh chụp, tôi chấm và soạn hồ sơ ngay.');return;}
    queue_({type: 'link', url: link[1].slice(0, 1500)});say_('Đã nhận link. Tôi đọc tin rồi báo điểm.' + later_());return;
  }
  // Telegram cuts a long post into pieces of 4096 characters.
  const cache = CacheService.getScriptCache(), more = cache.get('more');
  if (more) {cache.remove('more');queue_({type: 'more', text: textLimit_(text, 8000)});if (text.length > 3900) cache.put('more', '1', 20);return;}
  if (message.forward_origin || (text.length > 300 && /tuyển|ứng tuyển|thực tập|hiring|recruit|intern|job description|\bjd\b/i.test(text))) {post_(text);return;}
  intent_(text);
}
function post_(text) {
  queue_({type: 'post', text: textLimit_(text, 8000)});
  if (text.length > 3900) CacheService.getScriptCache().put('more', '1', 20);
  say_('Đã nhận tin tuyển dụng. Tôi chấm điểm, đạt thì soạn luôn CV và thư.' + later_());
}
function command_(name) {
  const p = props_();
  if (name === 'viec') say_(p.getProperty('note.viec') || 'Chưa có hồ sơ nào chờ bạn.');
  else if (name === 'tin') say_(p.getProperty('note.tin') || 'Chưa có bản tóm tắt nào. Bản đầu tiên có sau khi máy tính chạy trợ lý.');
  else if (name === 'tim') {queue_({type: 'scan'});say_('Tôi đi tìm. Có tin đạt 8 điểm thì gửi hồ sơ vào đây, không có thì báo một câu.' + later_());}
  else if (name === 'thongke' || name === 'thang') {queue_({type: 'report', period: name === 'thang' ? 'month' : 'week'});say_('Đang dựng bảng thống kê.' + later_());}
  else if (name === 'lich') {const today = day_(new Date());listEvents_(today, plusDays_(today, 7));}
  else say_(HELP);
}

/** Buttons under a message. Sending to an employer takes two presses. */
function press_(query) {
  const [kind, id] = [query.data.slice(0, query.data.indexOf(':')), query.data.slice(query.data.indexOf(':') + 1)], where = {chat_id: query.message.chat.id, message_id: query.message.message_id};
  const answer = text => telegram_('answerCallbackQuery', {callback_query_id: query.id, text});
  const keys = rows => telegram_('editMessageReplyMarkup', Object.assign({}, where, {reply_markup: {inline_keyboard: rows}}));
  const old = (query.message.reply_markup && query.message.reply_markup.inline_keyboard) || [];
  if (kind === 'gui') {
    let to;
    try {to = GmailApp.getDraft(id).getMessage().getTo();} catch (_) {answer('Không còn bản nháp này.');keys([]);say_('Bản nháp không còn trong Gmail: đã được gửi hoặc xóa trước đó.');return;}
    CacheService.getScriptCache().put('back.' + id, JSON.stringify(old), 3600);
    answer('Kiểm tra lại rồi bấm xác nhận.');
    keys([[button_('Gửi tới ' + to, 'gui2:' + id)], [button_('Chưa gửi', 'thoi:' + id)]]);
  } else if (kind === 'thoi') {
    const back = CacheService.getScriptCache().get('back.' + id);
    answer('Chưa gửi gì.');keys(back ? JSON.parse(back) : [[button_('Gửi', 'gui:' + id)]]);
  } else if (kind === 'gui2') {
    const to = sendOnce_(id);
    queue_({type: 'decision', draft: id, decision: 'sent'});
    answer('Đã gửi.');keys([]);say_('Đã gửi thư và CV tới ' + esc_(to) + '. Tôi theo dõi hộp thư và báo khi họ trả lời.');
  } else if (kind === 'nop' || kind === 'bo' || kind === 'soan') {
    queue_({type: 'decision', job: id, decision: {nop: 'sent', bo: 'skipped', soan: 'write'}[kind]});
    answer({nop: 'Đã ghi là đã nộp.', bo: 'Đã bỏ qua.', soan: 'Tôi soạn ngay.'}[kind]);keys([]);
    if (kind === 'soan') say_('Tôi soạn CV và thư cho tin này.' + later_());
  } else if (kind === 'xoa') {
    const calendar = CalendarApp.getDefaultCalendar(), event = calendar.getEventById(id);
    if (!event) {answer('Lịch này không còn.');keys([]);return;}
    const title = event.getTitle();
    if (event.isRecurringEvent()) event.getEventSeries().deleteEventSeries();else event.deleteEvent();
    answer('Đã xóa.');keys([]);say_('Đã xóa "' + esc_(title) + '" khỏi lịch.');
  } else answer('');
}

/* ---------- Hiểu câu nhắn ---------- */

const text_ = {type: 'string'}, list_ = items => ({type: 'array', items});
const object_ = properties => ({type: 'object', additionalProperties: false, required: Object.keys(properties), properties});
const INTENT = object_({
  intent: {type: 'string', enum: ['event_add', 'event_list', 'event_delete', 'job_post', 'job_status', 'job_search', 'news', 'report', 'chat']},
  events: list_(object_({title: text_, date: text_, start: text_, end: text_, allDay: {type: 'boolean'}, description: text_, location: text_,
    repeat: {type: 'string', enum: ['none', 'daily', 'weekly', 'monthly']}, days: list_({type: 'string', enum: ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']}), until: text_, remind: {type: 'integer'}})),
  from: text_, to: text_, query: text_, missing: text_, reply: text_,
});

const day_ = date => Utilities.formatDate(date, ZONE, 'yyyy-MM-dd');
const plusDays_ = (day, n) => {const [y, m, d] = day.split('-').map(Number);return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);};
const weekday_ = day => new Date(day + 'T00:00:00Z').getUTCDay();
const nice_ = day => DAY_NAMES[weekday_(day)] + ' ' + day.split('-').reverse().join('/');
/** All-day dates follow the script's own time zone, which may differ from Vietnam's. */
const allDay_ = day => {const [y, m, d] = day.split('-').map(Number);return new Date(y, m - 1, d);};
const at_ = (day, time) => Utilities.parseDate(day + ' ' + time, ZONE, 'yyyy-MM-dd HH:mm');

function intentSystem_(now) {
  const today = day_(now);
  // The model reads dates from this table; working out weekdays is where models slip.
  const table = Array.from({length: 15}, (_, i) => plusDays_(today, i)).map((day, i) => day + ' = ' + DAY_NAMES[weekday_(day)] + (i === 0 ? ' (hôm nay)' : i === 1 ? ' (ngày mai)' : i === 2 ? ' (ngày mốt)' : '')).join('\n');
  return 'Bạn đọc một tin nhắn tiếng Việt của chủ nhân và trả về dữ liệu theo khuôn. Bây giờ là ' + Utilities.formatDate(now, ZONE, 'HH:mm') + ', múi giờ Việt Nam.\n\nBẢNG NGÀY\n' + table + '\n\n' +
`intent
- event_add: muốn lên lịch, nhắc việc, đặt hẹn. Một tin có thể có nhiều lịch.
- event_list: hỏi lịch. from và to là khoảng ngày YYYY-MM-DD, to tính cả ngày đó.
- event_delete: muốn hủy hoặc xóa lịch. query là từ khóa trong tên lịch. from và to nếu có nói ngày.
- job_post: nội dung là một tin tuyển dụng. job_status: hỏi hồ sơ, việc đang chờ. job_search: bảo đi tìm việc.
- news: hỏi tin công nghệ. report: muốn thống kê; query là "month" nếu hỏi tháng, còn lại "week".
- chat: còn lại. reply là câu trả lời ngắn, thật, tối đa 80 từ; không biết thì nói không biết.

events
- title: ngắn, không gồm ngày giờ. date: ngày của buổi đầu tiên, YYYY-MM-DD, lấy từ bảng. "Thứ sáu" là thứ sáu gần nhất sắp tới; "thứ sáu tuần sau" là của tuần kế tiếp (tuần bắt đầu từ thứ hai).
- start, end: HH:MM kiểu 24 giờ. "7 giờ tối" là 19:00, "3 giờ chiều" là 15:00, "12 giờ trưa" là 12:00. Không nói giờ kết thúc thì end rỗng. Việc cả ngày (sinh nhật, hạn nộp không có giờ) thì allDay là true, start và end rỗng.
- description: mọi chi tiết thêm mà người nhắn nói (mang gì, gặp ai, ghi chú, link). location: địa điểm nếu có. Không thêm điều người nhắn không nói.
- repeat, days: lặp lại. "thứ 2 4 6 hằng tuần" là weekly với MO, WE, FR. until: ngày kết thúc nếu nói, không thì rỗng.
- remind: số phút nhắc trước nếu nói, không thì -1.
- missing: nếu thiếu ngày, thiếu giờ, hoặc giờ không rõ sáng hay tối mà không suy ra được, ghi một câu hỏi ngắn để hỏi lại; khi đó vẫn điền phần đã biết. Đủ thì để rỗng.
Trường không dùng thì để rỗng.`;
}

/** Groq first: it does not keep what is sent to it, and a diary is private. */
function think_(system, text) {
  const p = props_(), groq = p.getProperty('groq'), gemini = p.getProperty('gemini');
  if (!groq && !gemini) throw new Error('chưa có khóa AI. Mở lại trang cài đặt của Lab để thêm.');
  const call = (url, headers, payload) => {
    const reply = UrlFetchApp.fetch(url, {method: 'post', contentType: 'application/json', headers, payload: JSON.stringify(payload), muteHttpExceptions: true}), code = reply.getResponseCode();
    if (code !== 200) throw new Error(code === 429 ? 'AI miễn phí đang hết lượt, thử lại sau ít phút.' : 'AI trả về lỗi HTTP ' + code + '.');
    return JSON.parse(reply.getContentText());
  };
  if (groq) {
    const out = call('https://api.groq.com/openai/v1/chat/completions', {Authorization: 'Bearer ' + groq}, {model: 'openai/gpt-oss-120b', temperature: 0, reasoning_effort: 'low', max_completion_tokens: 2000,
      messages: [{role: 'system', content: system}, {role: 'user', content: text}], response_format: {type: 'json_schema', json_schema: {name: 'intent', strict: true, schema: INTENT}}});
    return JSON.parse(out.choices[0].message.content);
  }
  const out = call('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {'x-goog-api-key': gemini},
    {systemInstruction: {parts: [{text: system}]}, contents: [{role: 'user', parts: [{text}]}], generationConfig: {temperature: 0, responseMimeType: 'application/json', responseJsonSchema: INTENT}});
  return JSON.parse(out.candidates[0].content.parts.filter(part => part.text && !part.thought).map(part => part.text).join(''));
}

function intent_(text) {
  const cache = CacheService.getScriptCache(), before = cache.get('ask');
  const result = think_(intentSystem_(new Date()), before ? 'TIN TRƯỚC: ' + before + '\nTIN MỚI (trả lời câu hỏi về tin trước, hoặc là việc khác): ' + text : text);
  cache.remove('ask');
  if (result.intent === 'event_add') {
    if (!result.missing) result.missing = result.events.map(problem_).find(Boolean) || (result.events.length ? '' : 'Bạn muốn lên lịch việc gì, ngày nào, mấy giờ?');
    if (result.missing) {cache.put('ask', textLimit_((before ? before + '\n' : '') + text, 4000), 900);say_(esc_(result.missing));return;}
    result.events.slice(0, 8).forEach(addEvent_);
  } else if (result.intent === 'event_list') {
    const today = day_(new Date()), from = isDay_(result.from) ? result.from : today;
    listEvents_(from, isDay_(result.to) && result.to >= from ? plusDays_(result.to, 1) : plusDays_(from, 7));
  } else if (result.intent === 'event_delete') findToDelete_(result);
  else if (result.intent === 'job_post') post_(text);
  else if (result.intent === 'job_status') command_('viec');
  else if (result.intent === 'job_search') command_('tim');
  else if (result.intent === 'news') command_('tin');
  else if (result.intent === 'report') command_(result.query === 'month' ? 'thang' : 'thongke');
  else say_(esc_(result.reply || 'Tôi chưa hiểu ý bạn. Gõ /giup để xem ví dụ.'));
}

/* ---------- Lịch ---------- */

const isDay_ = value => /^\d{4}-\d\d-\d\d$/.test(value) && day_(new Date(value + 'T05:00:00Z')) === value;
const isTime_ = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
/** What the model returned is checked here before anything reaches the calendar. */
function problem_(event) {
  if (!event.title.trim()) return 'Bạn muốn đặt tên lịch này là gì?';
  if (!isDay_(event.date)) return 'Lịch "' + event.title + '" vào ngày nào?';
  if (!event.allDay && !isTime_(event.start)) return 'Lịch "' + event.title + '" lúc mấy giờ?';
  const now = new Date();
  if (event.date < day_(now) || (!event.allDay && event.repeat === 'none' && at_(event.date, event.start) < now)) return 'Thời điểm của "' + event.title + '" (' + nice_(event.date) + (event.start ? ', ' + event.start : '') + ') đã qua. Bạn muốn ngày giờ nào?';
  return '';
}

function addEvent_(event) {
  const calendar = CalendarApp.getDefaultCalendar(), options = {description: event.description, location: event.location};
  let day = event.date;
  const names = {MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6, SU: 0}, days = event.repeat === 'weekly' ? (event.days.length ? event.days.map(name => names[name]) : [weekday_(day)]) : [];
  // The first session has to fall on one of the chosen weekdays.
  for (let i = 0; days.length && !days.includes(weekday_(day)) && i < 7; i++) day = plusDays_(day, 1);
  const start = event.allDay ? allDay_(day) : at_(day, event.start);
  let end = !event.allDay && isTime_(event.end) ? at_(day, event.end) : new Date(start.getTime() + 3600000);
  if (end <= start) end = new Date(end.getTime() + 864e5);
  const clash = event.allDay ? [] : calendar.getEvents(start, end).filter(item => !item.isAllDayEvent()).map(item => item.getTitle());
  let saved;
  if (event.repeat === 'none') saved = event.allDay ? calendar.createAllDayEvent(event.title, start, options) : calendar.createEvent(event.title, start, end, options);
  else {
    const rule = CalendarApp.newRecurrence().setTimeZone(ZONE);
    let line = event.repeat === 'daily' ? rule.addDailyRule() : event.repeat === 'monthly' ? rule.addMonthlyRule() : rule.addWeeklyRule().onlyOnWeekdays(days.map(n => [CalendarApp.Weekday.SUNDAY, CalendarApp.Weekday.MONDAY, CalendarApp.Weekday.TUESDAY, CalendarApp.Weekday.WEDNESDAY, CalendarApp.Weekday.THURSDAY, CalendarApp.Weekday.FRIDAY, CalendarApp.Weekday.SATURDAY][n]));
    if (isDay_(event.until) && event.until >= day) line = line.until(at_(event.until, '23:59'));
    saved = event.allDay ? calendar.createAllDayEventSeries(event.title, start, line, options) : calendar.createEventSeries(event.title, start, end, line, options);
  }
  const remind = event.remind >= 0 && event.remind <= 40320 ? event.remind : event.allDay ? 900 : 30;
  saved.removeAllReminders();
  if (remind >= 5) saved.addPopupReminder(remind);else saved.addPopupReminder(5);
  saved.setTag('lab', '1');
  const repeat = event.repeat === 'daily' ? 'hằng ngày' : event.repeat === 'monthly' ? 'hằng tháng' : event.repeat === 'weekly' ? 'hằng tuần: ' + days.slice().sort((a, b) => (a || 7) - (b || 7)).map(n => DAY_NAMES[n].toLowerCase()).join(', ') : '';
  say_('<b>Đã lên lịch: ' + esc_(event.title) + '</b>\n' + nice_(day) + (event.allDay ? ', cả ngày' : ', ' + event.start + ' đến ' + Utilities.formatDate(end, ZONE, 'HH:mm')) +
    (repeat ? '\nLặp ' + repeat + (isDay_(event.until) ? ' đến ' + nice_(event.until) : '') : '') + (event.location ? '\nTại: ' + esc_(event.location) : '') + (event.description ? '\nGhi chú: ' + esc_(event.description) : '') +
    '\nNhắc trước ' + (remind >= 1440 && remind % 1440 === 0 ? remind / 1440 + ' ngày' : remind >= 60 && remind % 60 === 0 ? remind / 60 + ' giờ' : Math.max(5, remind) + ' phút') + '.' + (clash.length ? '\n⚠️ Trùng giờ với: ' + esc_(clash.slice(0, 3).join(', ')) : ''), [[button_('Xóa lịch này', 'xoa:' + saved.getId())]]);
}

function listEvents_(from, before) {
  const events = CalendarApp.getDefaultCalendar().getEvents(at_(from, '00:00'), at_(before, '00:00')), groups = new Map();
  for (const event of events.slice(0, 40)) {const day = event.isAllDayEvent() ? Utilities.formatDate(event.getAllDayStartDate(), Session.getScriptTimeZone(), 'yyyy-MM-dd') : day_(event.getStartTime()), key = day < from ? from : day;groups.set(key, (groups.get(key) || []).concat((event.isAllDayEvent() ? 'Cả ngày' : Utilities.formatDate(event.getStartTime(), ZONE, 'HH:mm')) + '  ' + esc_(event.getTitle()) + (event.getLocation() ? ' · ' + esc_(event.getLocation()) : '')));}
  const until = plusDays_(before, -1);
  say_(groups.size ? Array.from(groups, ([day, rows]) => '<b>' + nice_(day) + '</b>\n' + rows.join('\n')).join('\n\n') : 'Lịch trống ' + (from === until ? nice_(from) : 'từ ' + nice_(from) + ' đến ' + nice_(until)) + '.');
}

function findToDelete_(result) {
  const today = day_(new Date()), from = isDay_(result.from) ? result.from : today, to = isDay_(result.to) ? plusDays_(result.to, 1) : plusDays_(from, isDay_(result.from) ? 1 : 60), words = fold_(result.query).split(/\s+/).filter(word => word.length > 1);
  const found = new Map();
  for (const event of CalendarApp.getDefaultCalendar().getEvents(at_(from, '00:00'), at_(to, '00:00'))) {
    const title = fold_(event.getTitle());
    if (words.length ? words.every(word => title.includes(word)) : isDay_(result.from)) if (!found.has(event.getId())) found.set(event.getId(), event);
  }
  if (!found.size) {say_('Không thấy lịch nào khớp' + (result.query ? ' với "' + esc_(result.query) + '"' : '') + '.');return;}
  say_('Bạn muốn xóa lịch nào?', Array.from(found.values()).slice(0, 6).map(event => [button_(('Xóa: ' + event.getTitle()).slice(0, 34) + (event.isRecurringEvent() ? ' (cả chuỗi)' : ' ' + Utilities.formatDate(event.getStartTime(), ZONE, 'dd/MM HH:mm')), 'xoa:' + event.getId())]));
}

/* ---------- Phần đọc thư Facebook dùng chung với Hộp thư nhóm (trang cài đặt tự ghép vào dưới đây) ---------- */
// __SHARED__
