// Markup for what the background agent prepared: job files waiting for approval, the daily Radar digest, and the strip on the home page.
import {esc, link} from '../app/ui.js';
import {studioIcon} from '../app/studio.js';
import {daysLeft} from '../career/career-filter.js';
import {actions, impacts, topicLabel, topics, voteOf} from './radar.js';

const act = (label, action, data = '', style = 'btn btn-quiet') => `<button type="button" class="${style}" data-action="agent:${action}" ${data}>${label}</button>`;
const key = item => `data-key="${esc(item.key)}"`;
const vnDay = value => value ? value.slice(0, 10).split('-').reverse().join('/') : '';
const vnTime = value => {
  if (!value) return '';
  const part = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh'}).formatToParts(new Date(value)).map(item => [item.type, item.value]));
  return `${part.hour}:${part.minute} ngày ${part.day}/${part.month}`;
};
const points = value => value.toLocaleString('vi-VN', {minimumFractionDigits: 1, maximumFractionDigits: 1});
const tag = (text, tone = '') => `<span class="cr-tag" data-tone="${tone}">${esc(text)}</span>`;
const deadline = (item, today) => {const left = daysLeft(item, today);return left == null ? 'Tin không nêu hạn' : left < 0 ? 'Đã hết hạn ' + vnDay(item.deadline) : left === 0 ? 'Hạn hôm nay' : `Hạn ${vnDay(item.deadline)}, còn ${left} ngày`;};
const matches = {strong: 'Có bằng chứng', partial: 'Có một phần', none: 'Chưa có', ask: 'Bạn tự trả lời'};

const badge = (item, value = item.score) => `<span class="cr-score ag-score" data-code="${value >= 8 ? 'yes' : 'maybe'}">${points(value)}<span class="planner-sr"> trên 10</span></span>`;
function proof(item, facts) {
  return `<details class="ag-more"><summary>Vì sao ${points(item.raw || item.score)} điểm</summary><ul class="ag-proof">${item.requirements.map(row => `<li data-match="${esc(row.match)}"><b>${matches[row.match] || 'Chưa rõ'}</b><div>${esc(row.text)}${row.note ? `<small>${esc(row.note)}</small>` : ''}${row.factIds.length ? `<small>${row.factIds.map(id => facts[id]).filter(Boolean).map(fact => fact.links[0] ? link(fact.links[0], fact.text) : esc(fact.text + ' (bạn xác nhận)')).join('<br>')}</small>` : ''}</div></li>`).join('')}</ul></details>`;
}

function readyCard(item, lab, ctx) {
  const by = item.apply.method, warn = [...item.redFlags, ...(item.background?.concerns || []).map(row => row.claim)];
  const main = item.draftUrl ? `<a class="btn btn-primary" href="${esc(item.draftUrl)}" target="_blank" rel="noopener noreferrer">Mở nháp trong Gmail</a>` : by === 'zalo' ? act('Chép tin nhắn Zalo', 'copyZalo', key(item), 'btn btn-primary') : item.url ? `<a class="btn btn-primary" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Mở tin để nộp</a>` : '';
  const how = item.draftUrl ? 'Nháp đã có đủ người nhận, thư và CV. Đọc lại rồi bấm Gửi trong Gmail.' : by === 'zalo' ? `Nộp qua Zalo ${esc(item.apply.zalo)}: dán tin nhắn và gửi kèm file CV.` : by === 'email' ? `Gửi tới ${esc(item.apply.email)}. Chưa có nháp trong Gmail, hãy chép thư và đính kèm CV.` : 'Nộp trên trang tuyển dụng: tải CV lên và dán thư vào ô giới thiệu.';
  return `<li class="ag-card">${badge(item)}<div class="ag-body"><h3>${esc(item.title)}</h3><p class="ag-sub">${esc(item.company || 'Chưa rõ công ty')} · <span data-soon="${(daysLeft(item, ctx.today) ?? 99) <= 5}">${deadline(item, ctx.today)}</span>${item.payText ? ' · ' + esc(item.payText) : ''}</p>
    ${item.passed ? '' : `<p class="notice"><b>Chưa qua vòng soát, cần bạn sửa trước khi nộp.</b> ${esc(item.fixes.join(' '))}</p>`}${warn.length ? `<p class="notice"><b>Lưu ý:</b> ${esc(warn.join('; '))}</p>` : ''}
    <p>${esc(item.summary)}</p><dl class="ag-facts">${[['Còn thiếu', item.missing.join('; ')], ['Bạn tự trả lời', item.asks.join('; ')], ['Công ty', item.background?.about || '']].filter(row => row[1]).map(([label, value]) => `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
    <p class="ag-how">${how}</p><div class="button-line">${main}${item.cv ? act('Xem CV', 'openCv', key(item)) : ''}${act('Tôi đã gửi', 'sent', key(item))}${act('Bỏ qua', 'skip', key(item), 'text-btn')}</div>
    ${item.letter ? `<details class="ag-more"><summary>Đọc thư ứng tuyển</summary><p class="ag-subject"><b>${esc(item.subject)}</b></p><div class="ag-letter">${esc(item.letter)}</div>${act('Chép thư', 'copyLetter', key(item))}</details>` : ''}${item.zalo ? `<details class="ag-more"><summary>Đọc tin nhắn Zalo</summary><div class="ag-letter">${esc(item.zalo)}</div></details>` : ''}${proof(item, lab.facts)}
    ${link(item.url, 'Tin gốc')}</div></li>`;
}
const nearRow = (item, lab, ctx) => `<li class="ag-card">${badge(item, item.raw)}<div class="ag-body"><h3>${esc(item.title)}</h3><p class="ag-sub">${esc(item.company)} · ${deadline(item, ctx.today)}</p><p><b>Vướng:</b> ${esc(item.stops.join('; '))}</p>${proof(item, lab.facts)}<div class="button-line">${item.url ? `<a class="btn btn-quiet" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Xem tin gốc</a>` : ''}${act('Bỏ qua', 'skip', key(item), 'text-btn')}</div></div></li>`;
const shortRow = (item, note) => `<li><b>${item.score ? points(item.score) : ''}</b><div>${link(item.url, item.title) || esc(item.title)}<p>${esc([item.company, note].filter(Boolean).join(' · '))}</p></div></li>`;

function setup(ctx) {
  const state = ctx.status;
  const body = state === 'locked' ? `<h2>Mở lại thư mục của trợ lý</h2><p>Trình duyệt cần bạn cho phép lại mỗi khi mở trang mới. Chọn <b>Cho phép mỗi lần truy cập</b> để lần sau không phải bấm.</p><div class="button-line">${act('Cho phép đọc thư mục', 'unlock', '', 'btn btn-primary')}${act('Chọn thư mục khác', 'link')}</div>` :
    `<h2>Trợ lý tìm việc</h2><p>Trợ lý chạy trên máy tính của bạn mỗi ngày: tìm tin mới, đối chiếu từng yêu cầu với mã nguồn trên GitHub, chấm điểm trên 10. Tin từ 8 điểm được viết CV và thư riêng rồi để nháp trong Gmail. Bạn chỉ đọc lại và quyết định nộp hay bỏ.</p>
    <ol class="ag-steps"><li>Chạy trợ lý một lần theo <a class="text-link" href="https://github.com/vpm1nthuc/Personal-Lab/blob/main/docs/TRO_LY.md" target="_blank" rel="noopener noreferrer">hướng dẫn cài đặt</a>.</li><li>Bấm nút dưới đây và chọn thư mục dữ liệu của trợ lý.</li><li>Từ lần sau, kết quả mới tự hiện ở đây.</li></ol>
    <div class="button-line">${ctx.canLink ? act('Chọn thư mục của trợ lý', 'link', '', 'btn btn-primary') : ''}<label class="btn btn-quiet ag-file">Mở file lab.json<input type="file" accept="application/json,.json" data-agent-file></label></div>
    <p class="help-text">${ctx.canLink ? '' : 'Trình duyệt này không mở được thư mục. Dùng Chrome hoặc Edge trên máy tính để có đủ chức năng. '}Dữ liệu ở lại trên máy bạn, trang này không tải lên đâu cả.</p>`;
  return `<section class="panel ag-setup">${body}${ctx.error ? `<p class="notice" role="alert">${esc(ctx.error)}</p>` : ''}</section>`;
}

/** @param {any} lab the agent's file with the user's decisions applied, or null */
export function assistantView(lab, ctx) {
  if (!lab) return setup(ctx);
  const {run} = lab, broken = run.sources.filter(item => item.errors.length);
  const fold = (title, items) => items.length ? `<details class="panel ag-fold"><summary>${title} <span>${items.length}</span></summary><ul class="cr-list ag-short">${items.join('')}</ul></details>` : '';
  return `<p class="cr-status" role="status">Chạy lúc ${vnTime(run.at) || 'chưa rõ'}: ${run.found} tin mới, chấm ${run.scored} tin, soạn ${run.ready} hồ sơ.${lab.waiting ? ` Còn ${lab.waiting} tin chờ chấm lần sau.` : ''} ${lab.autoSend ? 'Tự gửi đang bật.' : 'Không tự gửi cho công ty.'} ${act('Đọc lại', 'reload', '', 'text-btn')}${act('Đổi thư mục', 'link', '', 'text-btn')}</p>
    ${run.notes.length ? `<p class="notice">${esc(run.notes.join(' '))}</p>` : ''}${ctx.linked ? '' : ctx.status === 'locked' ? `<p class="notice">Đang xem kết quả đã đọc lần trước. ${act('Cho phép đọc bản mới', 'unlock', '', 'text-btn')}</p>` : '<p class="notice">Đang xem bản chép của lab.json. Muốn trợ lý biết quyết định của bạn, hãy chọn thư mục của trợ lý.</p>'}
    <div class="cr-layout"><div>
      <section class="panel"><div class="planner-section-head"><h2>Chờ bạn duyệt</h2></div>${lab.ready.length ? `<ul class="ag-cards">${lab.ready.map(item => readyCard(item, lab, ctx)).join('')}</ul>` : `<div class="cr-empty"><p>Không có hồ sơ nào đang chờ. Trợ lý chỉ soạn khi tin đạt từ ${lab.threshold}/10.</p></div>`}</section>
      ${lab.near.length ? `<section class="panel"><h2>Hợp nhưng vướng một điều</h2><p class="help-text">Kỹ năng đạt, chỉ mắc một điều kiện. Bạn quyết định có chấp nhận không.</p><ul class="ag-cards">${lab.near.map(item => nearRow(item, lab, ctx)).join('')}</ul></section>` : ''}
      ${fold('Link bạn cần tự mở', (lab.leads || []).map(item => `<li><b>→</b><div>${link(item.url, item.title)}<p>${esc(item.via)}. Trang này không cho đọc tự động: chép nội dung gửi cho bot để chấm điểm.</p></div></li>`))}
      ${fold('Đã nộp', lab.sent.map(item => shortRow(item, item.contact?.state === 'replied' ? `đã trả lời ${vnDay(item.contact.date)}: ${item.contact.note}` : 'đã nộp ' + vnDay(item.contact?.date))))}
      ${fold(`Đã chấm, dưới ${lab.threshold} điểm`, lab.low.map(item => shortRow(item, item.stops[0] || (item.missing.length ? 'thiếu ' + item.missing.slice(0, 2).join('; ') : ''))))}
      ${fold('Loại trước khi chấm', lab.screened.map(item => shortRow(item, item.why)))}
      ${fold('Bạn đã bỏ qua', (lab.skipped || []).map(item => `<li><b>${points(item.score)}</b><div>${link(item.url, item.title) || esc(item.title)}<p>${esc(item.company)}</p></div>${act('Lấy lại', 'undo', key(item), 'text-btn')}</li>`))}
    </div><aside>
      <section class="panel"><h2>Tin hay đòi, bạn chưa có</h2>${lab.gaps.length ? `<ul class="ag-gaps">${lab.gaps.map(item => `<li><span>${esc(item.skill)}</span><b>${item.count} tin</b></li>`).join('')}</ul><p class="help-text">Đếm trong 60 ngày, chỉ từ các tin gần với bạn. Học theo thứ tự này sẽ mở thêm nhiều tin nhất.</p>` : '<p class="empty">Chưa đủ tin để thống kê.</p>'}</section>
      <section class="panel"><h2>Nguồn đã đọc</h2><ul class="ag-gaps">${run.sources.map(item => `<li><span>${esc(item.name)}</span><b>${item.opened}/${item.listed}</b></li>`).join('')}</ul>${broken.length ? `<p class="help-text">${esc(broken.map(item => item.name + ': ' + item.errors[0]).join('; '))}</p>` : ''}</section></aside></div>`;
}

const voteButtons = (radar, story) => {const now = voteOf(radar, story.url), data = `data-url="${esc(story.url)}"`;return `<button type="button" class="text-btn ag-vote" data-action="agent:vote" data-value="1" ${data} aria-pressed="${now === 1}">${now === 1 ? 'Đang quan tâm' : 'Quan tâm'}</button><button type="button" class="text-btn ag-vote" data-action="agent:vote" data-value="-1" ${data} aria-pressed="${now === -1}">${now === -1 ? 'Đã bớt loại này' : 'Bớt tin loại này'}</button>`;};
export {voteButtons};

/** The summary at the top of Radar. Falls back to a plain ranked list, and says so, when no digest exists for today. */
export function digestPanel(digest, radar, ctx) {
  const fresh = digest?.date === ctx.today, picks = ctx.picks;
  if (!digest) return `<section class="panel rd-digest"><h2>Đáng xem trước</h2><p class="help-text">Xếp theo chủ đề bạn quan tâm, độ mới và nguồn. Chưa có bản tóm tắt cho hôm nay: chạy trợ lý hoặc nối thư mục của trợ lý ở <a class="text-link" href="#/career">Career Lab</a>.</p>${picks.length ? `<ol class="rd-picks">${picks.map(item => `<li>${link(item.url, item.title)}<small>${esc(item.source)}${item.topics.length ? ' · ' + esc(item.topics.slice(0, 2).map(topicLabel).join(', ')) : ''}</small></li>`).join('')}</ol>` : `<p class="empty">${ctx.loading ? 'Đang tải tin…' : 'Chưa có tin.'}</p>`}</section>`;
  return `<section class="panel rd-digest" aria-labelledby="rd-title"><p class="rd-meta">${studioIcon('spark', 15)}<span>${fresh ? 'Hôm nay' : 'Bản gần nhất, ngày ' + vnDay(digest.date)} · ${esc(digest.by || 'AI')} đọc ${digest.read} tin lúc ${vnTime(digest.generatedAt)}</span></p>
    <h2 id="rd-title">${esc(digest.headline)}</h2><p class="rd-overview">${esc(digest.overview)}</p>
    <div class="rd-cols"><ol class="rd-items">${digest.items.map(item => `<li><div class="rd-head">${link(item.url, item.title)}<span>${tag(impacts[item.impact], item.impact === 'high' ? 'match' : '')}${item.action === 'know' ? '' : tag(actions[item.action])}</span></div><p>${esc(item.what)}</p>${item.why ? `<p class="rd-why"><b>${digest.personal ? 'Với bạn' : 'Ảnh hưởng'}:</b> ${esc(item.why)}</p>` : ''}<p class="rd-foot"><span>${esc(item.source)} · ${vnDay(item.publishedAt)}</span>${voteButtons(radar, item)}</p></li>`).join('')}</ol>
    <div class="rd-aside">${digest.learn.length ? `<div class="rd-learn"><h3>Nên học gì từ đây</h3><ul>${digest.learn.map((item, i) => `<li><div><b>${esc(item.topic)}</b>${item.from === 'jobs' ? tag('Tin tuyển dụng hay đòi', 'match') : ''}<p>${esc(item.why)}</p><p><b>Bước đầu${item.hours ? `, khoảng ${item.hours} giờ` : ''}:</b> ${esc(item.firstStep)}</p></div>${ctx.planned.has(item.topic) ? tag('Đã vào Workspace', 'match') : act('Thêm vào việc cần làm', 'learn', `data-index="${i}"`)}</li>`).join('')}</ul></div>` : ''}
    ${digest.income ? `<p class="rd-side"><b>Hướng kiếm tiền gợi ra:</b> ${esc(digest.income)}</p>` : ''}${digest.skip ? `<p class="rd-side"><b>Có thể bỏ qua:</b> ${esc(digest.skip)}</p>` : ''}
    <p class="help-text">AI tóm tắt có thể sai. Mở bài gốc trước khi dùng làm căn cứ.</p></div></div></section>`;
}

export function interestPanel(radar) {
  return `<section class="panel"><h2>Bạn đang quan tâm</h2><p>Bấm để ưu tiên một chủ đề. Tin và bản tóm tắt ngày mai sẽ theo lựa chọn này.</p><div class="ag-topics">${topics.map(({id, label}) => {const value = radar.interests[id] || 0;return `<button type="button" class="chip-btn ${value > 0 ? 'on' : ''}" data-action="agent:topic" data-id="${id}" data-low="${value < 0}" aria-pressed="${value > 0}">${esc(label)}${value ? ` ${value > 0 ? '+' : ''}${value}` : ''}</button>`;}).join('')}</div></section>`;
}

/** This week's niches. A figure is called checked only when the agent found it on the cited page. */
export function incomePanel(week) {
  if (!week) return '';
  return `<section class="panel ag-income"><h2>Ngách mới tuần này</h2><p class="help-text">Trợ lý tìm ngày ${vnDay(week.at)}. Đây là ý tưởng cần kiểm chứng, chưa phải lời khuyên đầu tư và không hứa doanh thu.</p><ul class="ag-cards">${week.ideas.map((item, i) => `<li class="ag-idea"><div class="ag-body"><h3>${esc(item.title)}</h3><p>${esc(item.problem)}</p>
    <dl class="ag-facts">${[['Người trả tiền', item.buyer], ['Bản đầu', item.product], ['Giá', item.price], ['Bán ở đâu', item.channel], ['Hợp với bạn vì', item.fit]].filter(row => row[1]).map(([label, value]) => `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
    <p><b>Thử trước khi làm${item.hours ? `, khoảng ${item.hours} giờ` : ''}:</b> ${esc(item.firstTest)}</p><details class="ag-more"><summary>Đối thủ, rủi ro và nguồn</summary><dl class="ag-facts">${[['Đối thủ', item.rivals], ['Dừng khi', item.stopRule], ['Rủi ro', item.risk]].map(([label, value]) => `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl><ul class="ag-proof">${item.evidence.map(row => `<li data-match="${row.checked ? 'strong' : 'ask'}"><b>${row.checked ? 'Đã đối chiếu' : 'Chưa mở được'}</b><div>${link(row.url, row.claim)}</div></li>`).join('')}</ul></details>
    <div class="button-line">${act('Đưa vào sổ thử nghiệm', 'idea', `data-index="${i}"`, 'btn btn-primary')}</div></div></li>`).join('')}</ul></section>`;
}

/** One line on the home page, only when there is something to act on. */
export function todayStrip(lab, digest, today) {
  const ready = lab?.ready || [], next = [...ready].filter(item => item.deadline && item.deadline >= today).sort((a, b) => a.deadline.localeCompare(b.deadline))[0], replies = (lab?.sent || []).filter(item => item.contact?.state === 'replied').length, cells = [];
  if (ready.length) cells.push(`<a href="#/career"><b>${ready.length} hồ sơ chờ bạn duyệt</b><span>${next ? `Gần hạn nhất: ${esc(next.company)}, ${deadline(next, today).toLowerCase()}` : esc(ready[0].title + ' · ' + ready[0].company)}</span></a>`);
  if (replies) cells.push(`<a href="#/career"><b>${replies} công ty đã trả lời</b><span>Mở Career Lab để xem</span></a>`);
  if (digest?.date === today) cells.push(`<a href="#/radar"><b>${esc(digest.headline)}</b><span>${digest.items.length} tin đáng chú ý${digest.learn.length ? `, ${digest.learn.length} điều nên học` : ''}</span></a>`);
  return cells.length ? `<section class="ag-today" aria-label="Hôm nay">${cells.join('')}</section>` : '';
}
