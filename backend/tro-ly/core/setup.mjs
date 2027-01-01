// The checks behind the setup page. Each one tests a key against the real service before saving it.
import crypto from 'node:crypto';
import {routes} from '../ai/ai.mjs';
import {buildHub, hub, hubUrl} from '../connect/hub.mjs';
import {loadConfig} from './home.mjs';
import {hide, loadSecrets, saveSecrets} from './secrets.mjs';

const random = () => crypto.randomBytes(32).toString('base64url');
async function read(url, headers, request) {
  let reply;
  try {reply = await request(url, {headers, signal: AbortSignal.timeout(20e3)});} catch {throw Error('Không kết nối được. Kiểm tra mạng rồi thử lại.');}
  if ([400, 401, 403].includes(reply.status)) throw Error('Khóa này không dùng được. Kiểm tra xem đã chép đủ chưa.');
  if (!reply.ok) throw Error('Dịch vụ trả về HTTP ' + reply.status + '. Thử lại sau.');
  return reply.json();
}

export function createSetup({request = fetch} = {}) {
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
    async hub({value}) {
      const url = hubUrl(value), secrets = loadSecrets();
      if (!url) throw Error('Địa chỉ phải có dạng https://script.google.com/macros/s/…/exec');
      const tools = {secrets: {...secrets, hub: {...secrets.hub, url}}, request}, {calendar} = await hub('status', {}, tools);
      await hub('configure', {autoSend: loadConfig().tuDongGui === true}, tools);
      saveSecrets({hub: {url}});
      return 'Đã nối Gmail và lịch "' + calendar + '".';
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
      return {gemini: !!s.gemini, groq: !!s.groq, hub: !!s.hub.url, script: !!s.hub.key};
    },
    script() {
      const key = loadSecrets().hub.key || saveSecrets({hub: {key: random()}}).hub.key;
      return buildHub(key);
    },
  };
}
