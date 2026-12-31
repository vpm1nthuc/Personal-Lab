// Sends to the user's own chat. Incoming messages go to the script in the user's Google account, which never sleeps.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {file} from '../core/home.mjs';
import {hide, loadSecrets} from '../core/secrets.mjs';

export const chatReady = (secrets = loadSecrets()) => !!(secrets.telegram.token && secrets.telegram.chat);
const esc = value => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Telegram gives a button 64 bytes, so a job is named by a short fingerprint of its key. */
export const shortKey = key => crypto.createHash('sha256').update(String(key)).digest('hex').slice(0, 16);

export async function telegram(method, payload = {}, {secrets = loadSecrets(), request = fetch, files} = {}) {
  let body, headers;
  if (files) {
    body = new FormData();
    for (const [name, value] of Object.entries(payload)) body.append(name, typeof value === 'string' ? value : JSON.stringify(value));
    for (const [name, full] of Object.entries(files)) body.append(name, new Blob([fs.readFileSync(full)]), path.basename(full));
  } else {body = JSON.stringify(payload);headers = {'Content-Type': 'application/json'};}
  let data;
  try {data = await (await request(`https://api.telegram.org/bot${secrets.telegram.token}/${method}`, {method: 'POST', body, headers, signal: AbortSignal.timeout(60e3)})).json();}
  catch (error) {throw Error('Telegram không trả lời: ' + hide(error.message, secrets));}
  if (!data.ok) throw Error('Telegram: ' + hide(data.description || 'lỗi không rõ', secrets));
  return data.result;
}
const keyboard = rows => rows?.length ? {reply_markup: {inline_keyboard: rows}} : {};
const chat = tools => (tools?.secrets || loadSecrets()).telegram.chat;
export const say = (html, rows, tools) => telegram('sendMessage', {chat_id: chat(tools), text: html, parse_mode: 'HTML', link_preview_options: {is_disabled: true}, ...keyboard(rows)}, tools);
export const sendFile = (full, caption = '', rows = [], tools) => telegram('sendDocument', {chat_id: chat(tools), caption, parse_mode: 'HTML', ...keyboard(rows)}, {...tools, files: {document: full}});
export const sendPhoto = (full, caption = '', rows = [], tools) => telegram('sendPhoto', {chat_id: chat(tools), caption, parse_mode: 'HTML', ...keyboard(rows)}, {...tools, files: {photo: full}});

/** Downloads a picture the user sent to the bot. */
export async function download(fileId, tools = {}) {
  const secrets = tools.secrets || loadSecrets(), request = tools.request || fetch, info = await telegram('getFile', {file_id: fileId}, tools);
  if (info.file_size > 12e6) throw Error('Ảnh lớn hơn 12 MB.');
  const reply = await request(`https://api.telegram.org/file/bot${secrets.telegram.token}/${info.file_path}`, {signal: AbortSignal.timeout(60e3)});
  if (!reply.ok) throw Error('Không tải được ảnh từ Telegram.');
  return {data: Buffer.from(await reply.arrayBuffer()).toString('base64'), type: /\.png$/i.test(info.file_path) ? 'image/png' : /\.webp$/i.test(info.file_path) ? 'image/webp' : 'image/jpeg'};
}

/* ---------- What one ready application looks like in the chat ---------- */
const day = value => /^\d{4}-\d\d-\d\d/.test(value || '') ? value.slice(0, 10).split('-').reverse().join('/') : '';
const cut = (value, size) => {const text = String(value || '');return text.length > size ? text.slice(0, size - 1).replace(/\s+\S*$/, '') + '…' : text;};
const zaloLink = phone => {const digits = String(phone).replace(/\D/g, '').replace(/^84(?=\d{9}$)/, '0');return /^0\d{9}$/.test(digits) ? 'https://zalo.me/' + digits : '';};

/** @returns {{caption:string, letter:string, rows:object[][]}} */
export function jobCard(item) {
  const id = shortKey(item.key), strong = item.requirements.filter(row => row.match === 'strong' && row.kind !== 'nice').slice(0, 2), warn = [...item.redFlags.map(row => row.flag), ...(item.background?.concerns || []).map(row => row.claim)];
  // A caption holds 1024 characters.
  const caption = cut([`<b>${item.score.toFixed(1)}/10 · ${esc(cut(item.title, 110))}</b>`, `${esc(cut(item.company, 90))}${item.payText ? ' · ' + esc(cut(item.payText, 70)) : ''}`, item.deadline ? 'Hạn nộp: ' + day(item.deadline) : 'Tin không ghi hạn nộp',
    strong.length ? 'Hợp: ' + esc(cut(strong.map(row => row.text).join('; '), 190)) : '', item.missing.length ? 'Thiếu: ' + esc(cut(item.missing.join('; '), 150)) : '', item.asks.length ? 'Bạn tự trả lời khi nộp: ' + esc(cut(item.asks.join('; '), 150)) : '',
    warn.length ? '⚠️ ' + esc(cut(warn.join('; '), 170)) : '', item.passed ? '' : '⚠️ Hồ sơ này chưa qua vòng soát, đọc kỹ và sửa trước khi dùng.'].filter(Boolean).join('\n'), 1020);
  const post = /^https:\/\//.test(item.url) ? [{text: 'Mở tin gốc', url: item.url}] : [], skip = {text: 'Bỏ qua', callback_data: 'bo:' + id}, done = {text: 'Tôi đã nộp', callback_data: 'nop:' + id};
  const zalo = item.apply.method === 'zalo' && item.zalo, body = zalo ? item.zalo : item.letter;
  const head = item.apply.method === 'email' ? `<b>Email tới ${esc(item.apply.email)}</b>\nTiêu đề: ${esc(item.subject)}` : zalo ? `<b>Tin nhắn Zalo tới ${esc(item.apply.zalo)}</b>\nChạm vào tin nhắn để chép, rồi gửi kèm file CV ở trên.` : '<b>Nộp trên trang tuyển dụng</b>\nTải CV ở trên lên trang, dán thư này vào ô giới thiệu. Chạm để chép.';
  const letter = head + '\n\n' + (item.apply.method === 'email' ? esc(cut(body, 3500)) : `<code>${esc(cut(body, 3500))}</code>`);
  const canSend = item.apply.method === 'email' && item.passed && item.draft?.hub, open = zalo ? zaloLink(item.apply.zalo) : '';
  const rows = [[...(canSend ? [{text: 'Gửi', callback_data: 'gui:' + item.draft.id}] : []), ...(item.draft?.url ? [{text: canSend ? 'Sửa trong Gmail' : 'Mở nháp trong Gmail', url: item.draft.url}] : []), ...(open ? [{text: 'Mở Zalo', url: open}] : [])], [...post, ...(canSend ? [] : [done]), skip]].filter(row => row.length);
  return {caption, letter, rows};
}
export async function sendJob(item, tools) {
  const card = jobCard(item);
  await sendFile(file(item.cv), card.caption, [], tools);
  await say(card.letter, card.rows, tools);
}

/** A post the user asked about, but that does not reach the line. */
export function scoreCard(item, limit) {
  const rows = item.requirements || [], have = rows.filter(row => row.match === 'strong').map(row => row.text), none = rows.filter(row => row.match === 'none').map(row => row.text);
  return {html: [`<b>${item.score.toFixed(1)}/10 · ${esc(item.title)}</b>`, esc(item.company || 'Tin không ghi tên công ty'), '', esc(item.summary), have.length ? '\n<b>Đã có:</b> ' + esc(cut(have.join('; '), 500)) : '', none.length ? '<b>Còn thiếu:</b> ' + esc(cut(none.join('; '), 600)) : '',
    item.stops.length ? '<b>Vướng:</b> ' + esc(cut(item.stops.join('; '), 400)) : '', `\nDưới mức ${limit} nên tôi chưa soạn hồ sơ.`].filter(Boolean).join('\n'),
  rows: [[{text: 'Vẫn soạn CV và thư', callback_data: 'soan:' + shortKey(item.key)}, {text: 'Bỏ qua', callback_data: 'bo:' + shortKey(item.key)}]]};
}
