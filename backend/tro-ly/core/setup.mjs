// The checks behind the setup page. Each one tests a key against the real service before saving it.
import crypto from 'node:crypto';
import {routes} from '../ai/ai.mjs';
import {buildHub, hub, hubUrl} from '../connect/hub.mjs';
import {loadConfig} from './home.mjs';
import {hide, loadSecrets, saveSecrets} from './secrets.mjs';
import {say, telegram} from '../connect/telegram.mjs';

const random = () => crypto.randomBytes(32).toString('base64url');
async function read(url, headers, request) {
  let reply;
  try {reply = await request(url, {headers, signal: AbortSignal.timeout(20e3)});} catch {throw Error('Không kết nối được. Kiểm tra mạng rồi thử lại.');}
  if ([400, 401, 403].includes(reply.status)) throw Error('Khóa này không dùng được. Kiểm tra xem đã chép đủ chưa.');
  if (!reply.ok) throw Error('Dịch vụ trả về HTTP ' + reply.status + '. Thử lại sau.');
  return reply.json();
}

export function createSetup({request = fetch} = {}) {
  let code = '';
  const steps = {
    async gemini({value}) {
      const key = String(value || '').trim();
      if (!/^[\w.-]{20,200}$/.test(key)) throw Error('Khóa Gemini là một chuỗi liền, không có khoảng trắng.');
      const {models = []} = await read('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', {'x-goog-api-key': key}, request), names = new Set(models.map(item => item.name.replace('models/', '')));
      const missing = [...new Set(Object.values(routes).flat().filter(item => item.startsWith('gemini:')).map(item => item.slice(7)))].filter(name => !names.has(name));
      saveSecrets({gemini: key});
      return missing.length ? 'Đã lưu. Tài khoản này chưa thấy model: ' + missing.join(', ') + '. Việc dùng model đó sẽ chuyển sang model khác.' : 'Khóa dùng được, đã lưu.';
    },
    async groq({value}) {
      const key = String(value || '').trim();
      if (!key.startsWith('gsk_')) throw Error('Khóa Groq bắt đầu bằng gsk_.');
      await read('https://api.groq.com/openai/v1/models', {Authorization: 'Bearer ' + key}, request);
      saveSecrets({groq: key});return 'Khóa dùng được, đã lưu.';
    },
    async telegram({value}) {
      const token = String(value || '').trim();
      if (!/^\d{6,}:[\w-]{30,}$/.test(token)) throw Error('Mã của bot có dạng 123456789:ABC… Chép nguyên dòng mà BotFather gửi.');
      const secrets = {...loadSecrets(), telegram: {token, chat: '', name: ''}}, me = await telegram('getMe', {}, {secrets, request});
      // The setup listens for the first message itself; the hub takes over in the last step.
      await telegram('deleteWebhook', {}, {secrets, request});
      saveSecrets({telegram: {token, chat: '', name: me.username}});
      code = crypto.randomBytes(9).toString('base64url');
      return 'Bot @' + me.username + ' dùng được. Bấm "Mở bot" rồi bấm Start.';
    },
    /** Only the person who opens this page's link knows the code, so nobody else can claim the bot. */
    async chat() {
      if (!code) throw Error('Lưu mã bot trước.');
      const updates = await telegram('getUpdates', {timeout: 0, allowed_updates: ['message']}, {request}), hit = updates.find(item => item.message?.text === '/start ' + code && item.message.chat.type === 'private');
      if (!hit) return '';
      saveSecrets({telegram: {chat: String(hit.message.chat.id)}});code = '';
      await say('Đã nối với Personal Lab. Còn một bước: nối trạm Google để lên lịch và nhận tin từ bạn.', [], {request});
      return 'Đã nối chat.';
    },
    async hub({value}) {
      const url = hubUrl(value), secrets = loadSecrets();
      if (!url) throw Error('Địa chỉ phải có dạng https://script.google.com/macros/s/…/exec');
      const hook = secrets.hub.hook || random(), tools = {secrets: {...secrets, hub: {...secrets.hub, url}}, request};
      await hub('status', {}, tools);
      const {calendar} = await hub('configure', {telegram: secrets.telegram.token, chat: secrets.telegram.chat, gemini: secrets.gemini, groq: secrets.groq, hook, autoSend: loadConfig().tuDongGui === true}, tools);
      saveSecrets({hub: {url, hook}});
      if (!secrets.telegram.chat) return 'Đã nối lịch "' + calendar + '" và Gmail. Nối Telegram xong thì bấm lại nút này.';
      await telegram('setWebhook', {url: `${url}?t=${hook}`, allowed_updates: ['message', 'callback_query'], max_connections: 1, drop_pending_updates: true}, {request});
      await say('Xong. Thử nhắn: "9 giờ sáng mai uống cà phê với Nam, nhắc trước 15 phút".\nGõ /giup để xem mọi việc tôi làm được.', [], {request});
      return 'Đã nối lịch "' + calendar + '", Gmail và chat. Mở Telegram thử nhắn một câu.';
    },
  };
  return {
    async run(step, body) {
      if (!Object.hasOwn(steps, step)) throw Error('Bước không hợp lệ.');
      try {return await steps[step](body || {});} catch (error) {throw Error(hide(error.message));}
    },
    /** What the page may know: whether a key exists, never the key itself. */
    state() {
      const s = loadSecrets();
      return {gemini: !!s.gemini, groq: !!s.groq, telegram: !!s.telegram.token, bot: s.telegram.name, chat: !!s.telegram.chat, start: s.telegram.name && code ? `https://t.me/${s.telegram.name}?start=${code}` : '', hub: !!s.hub.url, script: !!s.hub.key};
    },
    script() {
      const key = loadSecrets().hub.key || saveSecrets({hub: {key: random()}}).hub.key;
      return buildHub(key);
    },
  };
}
