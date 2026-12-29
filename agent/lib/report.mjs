// What the user sees: lab.json for the Lab page, and one email that can be acted on from a phone.
import {file, writeJson} from './home.mjs';
import {boards} from './sources.mjs';

const esc = value => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const vnDay = value => /^\d{4}-\d\d-\d\d/.test(value || '') ? value.slice(0, 10).split('-').reverse().join('/') : '';
const link = (url, label) => /^https:\/\//.test(url || '') ? `<a href="${esc(url)}" style="color:#b3261e">${esc(label)}</a>` : esc(label);

/** Only finished facts leave the agent's state: no raw posts, no internals. */
export function labView({state, run, facts, dropped, gaps}, radar, config, income = null) {
  const jobs = Object.values(state.jobs), names = new Map(boards.map(board => [board.id, board.name]));
  const full = item => ({key: item.key, stage: item.stage, title: item.title, company: item.company, location: item.location, url: item.url, source: names.get(item.source) || item.source, deadline: item.deadline, at: item.at, readyAt: item.readyAt || '',
    score: item.score, raw: item.raw, rows: item.rows, readings: item.readings, summary: item.summary, payText: item.payText, stops: item.stops, missing: item.missing, asks: item.asks, redFlags: item.redFlags, background: item.background || null, contact: item.contact || null,
    requirements: item.requirements.map(({text, kind, match, factIds, note}) => ({text, kind, match, factIds, note})), apply: item.apply, subject: item.subject || '', letter: item.letter || '', zalo: item.zalo || '', cv: item.cv || '', draftUrl: item.draft?.url || '', passed: item.passed ?? null, checks: item.checks || null, language: item.language});
  const recent = (stage, limit) => jobs.filter(item => item.stage === stage && item.requirements).sort((a, b) => b.at.localeCompare(a.at) || b.raw - a.raw).slice(0, limit).map(full);
  return {format: 'personal-lab-agent', version: 1, generatedAt: new Date().toISOString(), threshold: config.nguong, autoSend: config.tuDongGui === true, run,
    ready: recent('ready', 20), sent: recent('sent', 30), near: recent('near', 12), low: recent('low', 30),
    screened: jobs.filter(item => item.stage === 'screened' && item.at === run.at).map(({title, company, url, why}) => ({title, company, url, why})),
    waiting: jobs.filter(item => item.stage === 'queue').length, facts: Object.fromEntries(facts.map(fact => [fact.id, {text: fact.vi, source: fact.source, links: fact.links || []}])), dropped, gaps, radar, income};
}
export const saveLab = view => writeJson('lab.json', view);

function jobCard(item) {
  const how = item.draftUrl ? `<p style="margin:10px 0 0"><b>Duyệt:</b> mở ${link(item.draftUrl, 'bản nháp trong Gmail')}, đọc lại, bấm Gửi. CV đã đính kèm sẵn. Không muốn nộp thì xóa nháp.</p>` :
    item.apply.method === 'zalo' ? `<p style="margin:10px 0 0"><b>Nộp qua Zalo ${esc(item.apply.zalo)}</b>. Chép tin nhắn dưới đây và gửi kèm file CV:</p><p style="white-space:pre-line;background:#f6f3ee;padding:10px 12px;margin:6px 0">${esc(item.zalo)}</p>` :
    `<p style="margin:10px 0 0"><b>Nộp trên trang tuyển dụng:</b> mở ${link(item.url, 'tin gốc')}, tải lên CV đính kèm trong email này, dán thư bên dưới vào ô thư giới thiệu.</p><details><summary>Thư đã soạn</summary><p style="white-space:pre-line;background:#f6f3ee;padding:10px 12px;margin:6px 0">${esc(item.letter)}</p></details>`;
  const warn = [...item.redFlags.map(flag => flag.flag), ...(item.background?.concerns || []).map(row => row.claim)];
  return `<div style="border:1px solid #ddd;border-left:4px solid #b3261e;padding:12px 14px;margin:0 0 14px"><h3 style="margin:0 0 4px;font-size:16px">${item.score.toFixed(1)}/10 · ${esc(item.title)}</h3><p style="margin:0;color:#555">${esc(item.company)} · ${link(item.url, 'tin gốc')}${item.deadline ? ' · hạn ' + vnDay(item.deadline) : ' · tin không nêu hạn'}${item.payText ? ' · ' + esc(item.payText.slice(0, 90)) : ''}</p>
<p style="margin:8px 0 0">${esc(item.summary)}</p>${item.missing.length ? `<p style="margin:8px 0 0"><b>Còn thiếu:</b> ${esc(item.missing.join('; '))}</p>` : ''}${item.asks.length ? `<p style="margin:8px 0 0"><b>Bạn tự trả lời khi nộp:</b> ${esc(item.asks.join('; '))}</p>` : ''}
<p style="margin:8px 0 0"><b>Công ty:</b> ${esc(item.background?.about || 'chưa tra được')}</p>${warn.length ? `<p style="margin:8px 0 0;color:#b3261e"><b>Lưu ý:</b> ${esc(warn.join('; '))}</p>` : ''}${item.passed ? '' : '<p style="margin:8px 0 0;color:#b3261e"><b>Hồ sơ này chưa qua vòng soát, cần bạn sửa trước khi dùng.</b></p>'}${how}</div>`;
}

export function reportMail(view, day, isNew) {
  const ready = view.ready.filter(isNew), near = view.near.filter(isNew), radar = view.radar, replied = view.sent.filter(item => item.contact?.state === 'replied' && isNew({readyAt: item.contact.date}));
  const subject = `Personal Lab ${vnDay(day).slice(0, 5)}: ${ready.length ? ready.length + ' hồ sơ chờ bạn duyệt' : 'chưa có hồ sơ mới đạt ' + view.threshold + '/10'}${radar?.items?.length ? ', ' + radar.items.length + ' tin công nghệ' : ''}`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.55;color:#1a1a1a;max-width:680px">
${replied.length ? `<h2 style="font-size:18px">Có công ty trả lời</h2>${replied.map(item => `<p>${esc(item.company)}: ${esc(item.contact.note)}</p>`).join('')}` : ''}
${ready.length ? `<h2 style="font-size:18px;margin:0 0 10px">Chờ bạn duyệt</h2>${ready.map(jobCard).join('')}` : `<p>Hôm nay đọc ${view.run.found} tin mới, chấm ${view.run.scored} tin, chưa tin nào đạt ${view.threshold}/10.</p>`}
${near.length ? `<h2 style="font-size:18px">Hợp nhưng vướng một điều</h2>${near.map(item => `<p><b>${item.raw.toFixed(1)}/10 · ${esc(item.title)}</b> · ${esc(item.company)} · ${link(item.url, 'tin gốc')}<br>${esc(item.stops[0])}</p>`).join('')}` : ''}
${radar?.items?.length ? `<h2 style="font-size:18px">Công nghệ hôm nay</h2><p>${esc(radar.overview)}</p>${radar.items.slice(0, 4).map(item => `<p><b>${link(item.url, item.title)}</b><br>${esc(item.why)}</p>`).join('')}${radar.learn.length ? `<p><b>Nên học:</b> ${radar.learn.map(item => `${esc(item.topic)}: ${esc(item.firstStep)}`).join('<br>')}</p>` : ''}` : ''}
${view.income && isNew({readyAt: view.income.at}) ? `<h2 style="font-size:18px">Ngách thu nhập tuần này</h2>${view.income.ideas.map(item => `<p><b>${esc(item.title)}</b><br>${esc(item.problem)} <b>Thử trước:</b> ${esc(item.firstTest)}</p>`).join('')}` : ''}
<p style="color:#777;font-size:12px;margin-top:20px">Trợ lý chỉ soạn nháp, ${view.autoSend ? 'và tự gửi khi đủ mọi điều kiện bạn đã bật' : 'không tự gửi hồ sơ cho công ty'}. Điểm tính từ bằng chứng trong GitHub và phần bạn đã xác nhận, không phải xác suất trúng tuyển.${view.run.notes.length ? '<br>Ghi chú: ' + esc(view.run.notes.join(' ')) : ''}</p></div>`;
  const text = [subject, ...ready.map(item => `${item.score}/10 ${item.title} - ${item.company}\n${item.url}\n${item.draftUrl || 'Nộp trên trang tuyển dụng'}`)].join('\n\n');
  return {subject, html, text, files: ready.filter(item => item.cv && !item.draftUrl).map(item => file(item.cv))};
}
