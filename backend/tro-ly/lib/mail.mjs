// Gmail. The script in the user's own Google account does it for free; without it, the Gmail connector of Claude is used as before.
import fs from 'node:fs';
import path from 'node:path';
import {hub, hubReady} from './hub.mjs';
import * as viaClaude from './mail-claude.mjs';

export const mailQuery = viaClaude.mailQuery;
const type = name => name.endsWith('.pdf') ? 'application/pdf' : name.endsWith('.png') ? 'image/png' : name.endsWith('.html') ? 'text/html' : 'application/octet-stream';
const toHub = ({to, subject, text, html = '', files = []}) => ({to: [].concat(to).join(','), subject, text, html, files: files.map(full => ({name: path.basename(full), type: type(full), content: fs.readFileSync(full).toString('base64')}))});

export async function createDraft(mail, model) {
  if (!hubReady()) return viaClaude.createDraft(mail, model);
  const {id, url} = await hub('draft', toHub(mail));
  return {id, url, hub: true};
}
export const mailMe = (mail, me, model) => hubReady() ? hub('mailMe', toHub(mail)) : viaClaude.sendMail({...mail, to: me}, [me], model);
/** Reached only when the user turned on automatic sending; the script refuses otherwise. */
export async function sendNow(mail, allowed, model) {
  if (!hubReady()) return viaClaude.sendMail(mail, allowed, model);
  if ([].concat(mail.to).some(address => !allowed.includes(address))) throw Error('Người nhận không nằm trong danh sách được phép.');
  return hub('sendDraft', {id: (await createDraft(mail)).id});
}

const platforms = /@(?:[\w-]+\.)*(?:topcv\.vn|itviec\.com|linkedin\.com|vietnamworks\.com|careerviet\.vn|careerlink\.vn|glints\.com|ybox\.vn|jobsgo\.vn|joboko\.com)\b/i;
const received = /đã nhận (?:được )?(?:hồ sơ|đơn|cv|thư)|(?:hồ sơ|đơn ứng tuyển).{0,40}(?:đã được gửi|thành công)|received your (?:application|cv|resume)|thank you for (?:applying|your application|your interest)|application (?:was|has been) (?:sent|received|submitted)|cảm ơn .{0,30}(?:ứng tuyển|quan tâm)/i;
const refused = /rất tiếc|không phù hợp|chưa phù hợp|unfortunately|not (?:be )?(?:moving|proceed)|regret to/i;
const invites = /phỏng vấn|interview|lịch hẹn|bài test|online test|assessment|trao đổi thêm/i;
/** Reads the state of one application from the mails that matched its company. Plain rules, so no mail text goes to an AI. */
export function readContact(mails) {
  const rows = mails.filter(mail => mail.mine || !platforms.test(mail.from) || /ứng tuyển|hồ sơ|applicat|applied/i.test(mail.subject)).sort((a, b) => a.at.localeCompare(b.at));
  const sent = rows.filter(mail => mail.mine), ack = rows.filter(mail => !mail.mine && (platforms.test(mail.from) || received.test(mail.subject + ' ' + mail.text)) && !refused.test(mail.subject + ' ' + mail.text) && !invites.test(mail.subject + ' ' + mail.text));
  const answers = rows.filter(mail => !mail.mine && !ack.includes(mail) && !platforms.test(mail.from));
  const last = answers.at(-1) || sent.at(-1) || ack.at(-1);
  if (!last) return {state: 'none', date: '', note: '', kind: ''};
  const words = last.subject + ' ' + last.text, kind = !answers.length ? '' : refused.test(words) ? 'refused' : invites.test(words) ? 'invite' : 'reply';
  return {state: answers.length ? 'replied' : 'sent', date: last.at.slice(0, 10), note: last.subject, kind};
}

export async function checkMailbox(items, model) {
  if (!hubReady()) return viaClaude.checkMailbox(items, model);
  if (!items.length) return new Map();
  const {results} = await hub('search', {queries: items.map(item => ({key: item.key, query: mailQuery(item)}))});
  return new Map(results.map(row => [row.key, {key: row.key, ...readContact(row.mails)}]));
}
