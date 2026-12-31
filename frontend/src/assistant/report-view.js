// One dashboard for a week or a month. The Lab page and the picture sent to the chat are drawn by the same code.
import {esc} from '../app/ui.js';

const vn = new Intl.NumberFormat('vi-VN', {maximumFractionDigits: 1});
const vnDay = day => day.split('-').reverse().join('/');
const shortDay = day => day.slice(8) + '/' + day.slice(5, 7);
const weekday = day => ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][new Date(day + 'T00:00:00Z').getUTCDay()];

const text = (value, max = 200) => typeof value === 'string' ? value.trim().slice(0, max) : '', list = value => Array.isArray(value) ? value : [], number = value => Number.isFinite(value) && value >= 0 ? value : 0;
const isDay = value => /^\d{4}-\d\d-\d\d$/.test(value || '');
/** The file comes from outside the page: only known fields pass. */
export function normalizeReport(raw) {
  if (!raw || !['week', 'month'].includes(raw.kind) || !isDay(raw.from) || !isDay(raw.to)) return null;
  return {kind: raw.kind, from: raw.from, to: raw.to, partial: raw.partial === true, generatedAt: text(raw.generatedAt, 40),
    totals: list(raw.totals).map(item => ({id: text(item?.id, 20), label: text(item?.label, 60), value: item?.value === null ? null : number(item?.value), before: item?.before === null || item?.before === undefined ? null : number(item.before), unit: text(item?.unit, 12)})).filter(item => item.label).slice(0, 8),
    funnel: list(raw.funnel).map(item => ({label: text(item?.label, 60), value: number(item?.value)})).filter(item => item.label).slice(0, 8),
    days: list(raw.days).filter(item => isDay(item?.day)).map(item => ({day: item.day, posts: number(item.posts), commits: number(item.commits), hours: number(item.hours)})).slice(0, 31),
    repos: list(raw.repos).map(item => ({name: text(item?.name, 80), count: number(item?.count)})).filter(item => item.name).slice(0, 6),
    applications: list(raw.applications).map(item => ({title: text(item?.title), company: text(item?.company), score: number(item?.score), state: text(item?.state, 60)})).filter(item => item.title).slice(0, 8),
    events: list(raw.events).map(item => ({title: text(item?.title, 100), count: number(item?.count), hours: number(item?.hours)})).filter(item => item.title).slice(0, 6),
    ai: list(raw.ai).map(item => ({name: text(item?.name, 60), calls: number(item?.calls), failed: number(item?.failed), free: item?.free === true})).filter(item => item.name).slice(0, 8),
    points: list(raw.points).map(item => text(item, 300)).filter(Boolean).slice(0, 5), missing: list(raw.missing).map(item => text(item, 200)).filter(Boolean).slice(0, 5)};
}

function change(item, kind) {
  if (item.value === null) return '<small>chưa có dữ liệu</small>';
  if (item.before === null) return '<small>&nbsp;</small>';
  const diff = item.value - item.before, than = kind === 'week' ? 'tuần trước' : 'tháng trước';
  return `<small>${diff ? (diff > 0 ? '▲ ' : '▼ ') + vn.format(Math.abs(diff)) + ' so với ' + than : 'bằng ' + than}</small>`;
}
const tile = (item, kind) => `<div class="rp-tile"><span>${esc(item.label)}</span><b>${item.value === null ? '–' : vn.format(item.value)}${item.unit && item.value !== null ? `<i>${esc(item.unit)}</i>` : ''}</b>${change(item, kind)}</div>`;

const unknown = 'Chưa lấy được số liệu.';
/** Single series, so one ink colour and no legend; the heading says what is counted. */
function columns(title, days, field, unit, known = true) {
  const top = Math.max(...days.map(item => item[field]), 0);
  if (!top) return `<section class="rp-panel"><h3>${esc(title)}</h3><p class="rp-none">${known ? 'Không có trong kỳ này.' : unknown}</p></section>`;
  const peak = days.findIndex(item => item[field] === top), many = days.length > 10;
  return `<section class="rp-panel"><h3>${esc(title)}</h3><div class="rp-cols${many ? ' rp-many' : ''}" role="img" aria-label="${esc(title)}: ${esc(days.map(item => `${shortDay(item.day)} ${vn.format(item[field])}`).join(', '))}">${days.map((item, i) => `<div class="rp-col" tabindex="0" data-tip="${esc(`${weekday(item.day)} ${shortDay(item.day)}: ${vn.format(item[field])} ${unit}`)}"><em>${(!many && item[field]) || i === peak ? vn.format(item[field]) : ''}</em><i style="height:${item[field] ? Math.max(3, Math.round(item[field] / top * 110)) : 0}px"></i><span>${many ? (i % 5 === 0 ? Number(item.day.slice(8)) : '') : weekday(item.day)}</span></div>`).join('')}</div></section>`;
}
function bars(title, rows, note = '', known = true) {
  const top = Math.max(...rows.map(item => item.value), 1);
  return `<section class="rp-panel"><h3>${esc(title)}</h3>${rows.length ? `<ul class="rp-bars">${rows.map(item => `<li><span>${esc(item.label)}</span><div><i style="width:${item.value ? Math.max(1.5, item.value / top * 100) : 0}%"></i><b>${vn.format(item.value)}</b></div></li>`).join('')}</ul>` : `<p class="rp-none">${known ? 'Không có trong kỳ này.' : unknown}</p>`}${note ? `<p class="rp-note">${esc(note)}</p>` : ''}</section>`;
}

export function reportView(report) {
  const name = (report.kind === 'week' ? 'Tuần ' : 'Tháng ') + (report.kind === 'week' ? `${shortDay(report.from)} đến ${vnDay(report.to)}` : `${report.from.slice(5, 7)}/${report.from.slice(0, 4)}`);
  const paid = report.ai.filter(item => !item.free).reduce((sum, item) => sum + item.calls, 0), all = report.ai.reduce((sum, item) => sum + item.calls, 0);
  // Nothing recorded and nothing known are different answers.
  const known = id => report.totals.find(item => item.id === id)?.value !== null;
  return `<article class="rp"><header><h2>${esc(name)}</h2>${report.partial ? '<span>chưa hết kỳ</span>' : ''}</header>
${report.points.length ? `<ul class="rp-points">${report.points.map(item => `<li>${esc(item)}</li>`).join('')}</ul>` : ''}
<div class="rp-tiles">${report.totals.map(item => tile(item, report.kind)).join('')}</div>
<div class="rp-grid rp-three">${columns('Tin tuyển dụng đã đọc', report.days, 'posts', 'tin')}${columns('Commit trên GitHub', report.days, 'commits', 'commit', known('commits'))}${columns('Giờ có lịch', report.days, 'hours', 'giờ', known('hours'))}</div>
<div class="rp-grid">${bars('Từ tin tuyển dụng tới phản hồi', report.funnel)}
<section class="rp-panel"><h3>Hồ sơ trong kỳ</h3>${report.applications.length ? `<ul class="rp-list">${report.applications.map(item => `<li><b>${vn.format(item.score)}</b><div>${esc(item.title)}<small>${esc([item.company, item.state].filter(Boolean).join(' · '))}</small></div></li>`).join('')}</ul>` : '<p class="rp-none">Chưa có hồ sơ nào.</p>'}</section></div>
<div class="rp-grid rp-three">${bars('Dự án bạn đã làm', report.repos.map(item => ({label: item.name, value: item.count})), report.repos.length ? 'Đếm theo commit' : '', known('commits'))}
<section class="rp-panel"><h3>Việc trong lịch</h3>${report.events.length ? `<ul class="rp-list">${report.events.map(item => `<li><b>${vn.format(item.count)}</b><div>${esc(item.title)}<small>${item.hours ? vn.format(item.hours) + ' giờ' : 'cả ngày'}</small></div></li>`).join('')}</ul>` : `<p class="rp-none">${known('hours') ? 'Lịch trống.' : unknown}</p>`}</section>
${bars('Lượt gọi AI', report.ai.map(item => ({label: item.name, value: item.calls})), all ? `${vn.format(all - paid)} trong ${vn.format(all)} lượt dùng AI miễn phí` : '')}</div>
${report.missing.length ? `<p class="rp-note">${esc(report.missing.join(' '))}</p>` : ''}
<details class="rp-table"><summary>Xem số liệu dạng bảng</summary><div><table><thead><tr><th>Ngày</th><th>Tin đã đọc</th><th>Commit</th><th>Giờ có lịch</th></tr></thead><tbody>${report.days.map(item => `<tr><td>${weekday(item.day)} ${shortDay(item.day)}</td><td>${vn.format(item.posts)}</td><td>${vn.format(item.commits)}</td><td>${vn.format(item.hours)}</td></tr>`).join('')}</tbody></table></div></details></article>`;
}

/** @param {{week?:any, month?:any}} reports */
export function reportPage(reports, chosen) {
  const both = [['week', 'Tuần'], ['month', 'Tháng']].filter(([id]) => reports?.[id]);
  if (!both.length) return '<section class="panel"><h2>Thống kê</h2><p>Chưa có bảng nào. Trợ lý trên máy lập bảng vào tối Chủ nhật và ngày cuối tháng, hoặc khi bạn nhắn /thongke cho bot.</p><p class="help-text">Nếu trợ lý đã chạy, mở Career Lab và chọn thư mục của trợ lý để trang này đọc được.</p></section>';
  const kind = reports[chosen] ? chosen : both[0][0];
  return `<section class="panel">${both.length > 1 ? `<div class="filter-row" role="group" aria-label="Kỳ thống kê">${both.map(([id, label]) => `<button class="chip-btn ${id === kind ? 'on' : ''}" type="button" data-action="agent:period" data-id="${id}" aria-pressed="${id === kind}">${label}</button>`).join('')}</div>` : ''}${reportView(reports[kind])}</section>`;
}
