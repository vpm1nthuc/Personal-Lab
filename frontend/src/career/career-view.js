// Career Lab markup. Pure functions: state in, escaped HTML out.
import {esc, link} from '../app/ui.js';
import {studioIcon} from '../app/studio.js';
import {dayAt, isDay} from '../workspace/calendar.js';
import {allowanceNames, cvProfiles, employmentTypes, limits, reliabilityNames, sourceTypes, stageName, stages, workModes, afterApply, beforeApply, closedStages, aiProviders, evidenceKinds} from './career-model.js';
import {bucketNames, daysLeft} from './career-filter.js';
import {gapNames} from './career-match.js';
import {isBlocked, isOwnWork, projectQuality} from './career-evidence.js';
import {skillLabel} from './career-skills.js';
import {followDay, followTask, interviewTime, steps, workflow} from './career-tracker.js';
import {suspicious} from './career-import.js';
import {auditCv, confirmedSkills} from './career-cv.js';
import {interviewQuestions} from './career-letters.js';

export const views = {assistant:'Chờ duyệt', jobs:'Kho tin tuyển dụng', profile:'Hồ sơ & CV', track:'Theo dõi', interviews:'Phỏng vấn & nhắc việc'};
export const careerHref = view => view==='assistant' ? '#/career' : '#/career?view='+view;
export const viewFor = hash => {const view = new globalThis.URLSearchParams(hash.split('?')[1]||'').get('view');return Object.hasOwn(views,view||'') ? view : 'assistant';};

export const act = (label, action, data='', style='btn btn-quiet') => `<button type="button" class="${style}" data-action="career:${action}" ${data}>${label}</button>`;
export const id = value => `data-id="${esc(value)}"`;
const icon = (name,size=16) => studioIcon(name,size);
export const shortDate = value => isDay(value) ? value.split('-').reverse().join('/') : '';
const dateOf = stamp => stamp ? shortDate(dayAt(Date.parse(stamp))) : '';
export const options = (items, selected) => items.map(([value,label])=>`<option value="${esc(value)}" ${String(value)===String(selected)?'selected':''}>${esc(label)}</option>`).join('');

export function salaryText(salary) {
  if (!salary) return '';
  const format = value => salary.currency==='VND' && value>=1e6 ? (value/1e6).toLocaleString('vi-VN',{maximumFractionDigits:1}) : value.toLocaleString('vi-VN');
  const unit = salary.currency==='VND' && Math.max(salary.min,salary.max)>=1e6 ? 'triệu' : salary.currency, period = {year:'/năm',month:'/tháng',hour:'/giờ'}[salary.period]||'';
  const range = salary.min && salary.max && salary.min!==salary.max ? format(salary.min)+'–'+format(salary.max) : salary.min && !salary.max ? 'Từ '+format(salary.min) : !salary.min ? 'Đến '+format(salary.max) : format(salary.min);
  return range+' '+unit+period;
}
export function deadlineText(job, today) {
  const left = daysLeft(job,today);
  return left==null ? 'Không nêu hạn' : left<0 ? 'Hết hạn '+shortDate(job.deadline) : left===0 ? 'Hạn hôm nay' : left<=14 ? `Còn ${left} ngày` : 'Hạn '+shortDate(job.deadline);
}
const scoreBadge = match => `<span class="cr-score" data-code="${match.verdict.code}" title="${esc(match.verdict.label)}">${match.score==null?'—':match.score}<span class="planner-sr">${match.score==null?' chưa đủ dữ liệu':' trên 100'}</span></span>`;
const tag = (text, tone='') => `<span class="cr-tag" data-tone="${tone}">${esc(text)}</span>`;
const bucketTag = match => tag(bucketNames[match.screen.bucket],match.screen.bucket);

function intro(view, ctx) {
  const actions = view==='assistant' ? '' : view==='jobs' ? act(icon('plus')+'Thêm JD','import','','btn btn-primary')+act(ctx.busy?'Đang tìm…':icon('sync')+'Tìm việc mới','refresh',ctx.busy?'disabled':'')+act('Tiêu chí','criteria')+act('Nguồn','sources') :
    view==='profile' ? act('Sửa hồ sơ','profile','','btn btn-primary')+act('Nhập CV','importCv')+act('Cài đặt AI','ai') : view==='interviews' ? act(icon('plus')+'Thêm lịch phỏng vấn','interview','','btn btn-primary') : act(icon('plus')+'Thêm JD','import','','btn btn-primary');
  return `<div class="section-intro cr-intro"><div><h1>Career Lab</h1><p>Tìm việc, đối chiếu với dự án thật, chuẩn bị CV và theo dõi ứng tuyển.</p></div>${actions?`<div class="actions">${actions}</div>`:''}</div>
    <nav class="usage-tabs cr-tabs" aria-label="Mục Career Lab">${Object.entries(views).map(([key,label])=>`<a href="${careerHref(key)}" ${key===view?'aria-current="page"':''}>${label}</a>`).join('')}</nav>`;
}

function statStrip(stats, preset) {
  const cells = [['today','Mới hôm nay',stats.today.length],['high','Phù hợp cao',stats.high.length],['expiring','Hết hạn trong 7 ngày',stats.expiring.length],['unclear','Chưa rõ trợ cấp',stats.unclear.length]];
  const go = [['track','Đã ứng tuyển',stats.applied.length],['interviews','Phỏng vấn sắp tới',stats.interviews.length],['interviews','Cần follow-up',stats.follow.length]];
  return `<div class="cr-stats">${cells.map(([key,label,value])=>`<button type="button" data-action="career:preset" data-id="${key}" aria-pressed="${preset===key}"><b>${value}</b><span>${label}</span></button>`).join('')}
    ${go.map(([key,label,value])=>`<a href="${careerHref(key)}"><b>${value}</b><span>${label}</span></a>`).join('')}
    <a href="${careerHref('track')}"><b>${stats.rate==null?'—':stats.rate+'%'}</b><span>${stats.rate==null?'Chưa có hồ sơ để tính phản hồi':`Phản hồi (${stats.answered.length}/${stats.applied.length} hồ sơ)`}</span></a></div>`;
}

export function filterJobs(jobs, ui, matchOf, stats) {
  const words = ui.query.toLowerCase().trim(), preset = ui.preset ? new Set(stats[ui.preset].map(job=>job.id)) : null;
  const list = jobs.filter(job=>{
    if (preset && !preset.has(job.id)) return false;
    if (words && ![job.title,job.company,job.location,job.description].join(' ').toLowerCase().includes(words)) return false;
    if (ui.mode!=='all' && job.workMode!==ui.mode) return false;
    if (ui.source!=='all' && !(ui.source==='import' ? !job.sources.some(item=>ui.sourceIds.has(item.source)) : job.sources.some(item=>item.source===ui.source))) return false;
    if (preset) return true;
    const bucket = matchOf(job).screen.bucket;
    if (ui.bucket==='fit') return beforeApply.has(job.status) && bucket!=='excluded';
    return ui.bucket==='all' || (ui.bucket==='saved' ? ['interested','cv_prepared'].includes(job.status) : bucket===ui.bucket);
  });
  const by = {score:(a,b)=>(matchOf(b).score??-1)-(matchOf(a).score??-1), new:(a,b)=>b.discoveredAt.localeCompare(a.discoveredAt), deadline:(a,b)=>(a.deadline||'9').localeCompare(b.deadline||'9')}[ui.sort];
  return list.sort((a,b)=>by(a,b)||a.title.localeCompare(b.title,'vi'));
}

function jobRow(job, ctx) {
  const match = ctx.match(job), today = ctx.today, unseen = job.status==='discovered';
  return `<li class="cr-job" data-unseen="${unseen}">${scoreBadge(match)}<div class="cr-job-main"><button type="button" class="text-btn cr-job-title" data-action="career:open" ${id(job.id)}>${esc(job.title)}</button>
      <p>${esc(job.company||'Chưa rõ công ty')} · ${esc(job.location||'Chưa rõ địa điểm')}${job.workMode!=='unknown'?' · '+workModes[job.workMode]:''}</p>
      <p class="cr-tags">${unseen?'':tag(stageName[job.status],closedStages.has(job.status)?'excluded':'stage')}${bucketTag(match)}${job.repostOf?tag('Đăng lại'):''}${job.closedAt?tag('Tin đã gỡ','excluded'):''}${match.screen.bucket==='excluded'?`<span>${esc(match.screen.excluded[0])}</span>`:match.screen.confirm.length?`<span>${esc(match.screen.confirm[0])}</span>`:''}</p></div>
    <div class="cr-job-side"><b>${esc(salaryText(job.salary)||(job.employmentType==='internship'?allowanceNames[job.allowance]:'Không nêu lương'))}</b><span data-soon="${daysLeft(job,today)!=null&&daysLeft(job,today)<=3}">${esc(deadlineText(job,today))}</span></div></li>`;
}

function jobsView(career, ctx) {
  const {ui,stats} = ctx, list = filterJobs(career.jobs,ui,ctx.match,stats), shown = list.slice(0,ui.limit);
  const empty = !career.jobs.length ? `<div class="cr-empty"><h2>Chưa có tin tuyển dụng nào</h2><p>Bấm <b>Tìm việc mới</b> để hỏi các nguồn công khai, hoặc dán JD từ LinkedIn, ITviec, TopCV, VietnamWorks, Facebook.</p></div>` :
    `<div class="cr-empty"><h2>Không có tin khớp bộ lọc</h2><p>Đổi bộ lọc hoặc xem cả tin bị loại để biết lý do.</p>${act('Xem tất cả tin','showAll')}</div>`;
  const select = (key,label,items) => `<label><span class="planner-sr">${label}</span><select id="cr-${key}" aria-label="${label}">${options(items,ui[key])}</select></label>`;
  return `${career.jobs.length?statStrip(stats,ui.preset):''}
    <div class="toolbar cr-toolbar"><label class="search">${icon('search')}<input id="cr-query" type="search" aria-label="Tìm việc làm" placeholder="Tìm chức danh, công ty, kỹ năng…" value="${esc(ui.query)}"></label>
      ${select('bucket','Nhóm tin',[['fit','Tin nên xem'],['match','Đạt tiêu chí'],['stretch','Cân nhắc thêm'],['confirm','Cần xác nhận'],['saved','Đang quan tâm'],['excluded','Bị loại'],['all','Tất cả']])}
      ${select('mode','Hình thức làm việc',[['all','Mọi hình thức'],...Object.entries(workModes)])}
      ${select('source','Nguồn tin',[['all','Mọi nguồn'],['import','Bạn tự nhập'],...career.sources.map(item=>[item.id,item.name])])}
      ${select('sort','Sắp xếp',[['score','Phù hợp nhất'],['new','Mới phát hiện'],['deadline','Sắp hết hạn']])}</div>
    <p class="cr-status" role="status">${ctx.busy?'Đang hỏi các nguồn tuyển dụng…':esc(ctx.lastRun)||`${list.length} tin`}</p>
    <div class="cr-layout"><section aria-label="Danh sách việc làm">${shown.length?`<ul class="cr-jobs">${shown.map(job=>jobRow(job,ctx)).join('')}</ul>`:empty}${list.length>shown.length?act(`Xem thêm (${list.length-shown.length})`,'more'):''}</section>
      <aside class="panel cr-demand"><h2>Kỹ năng hay được yêu cầu</h2>${stats.demand.length?`<p>Từ ${stats.demandBase} tin có điểm từ 40.</p><ul>${stats.demand.map(row=>`<li data-status="${row.status}"><span>${esc(row.label)}</span><i style="--w:${Math.round(row.count/stats.demandBase*100)}%"></i><b>${row.count}</b><small>${row.status==='proven'?'Có bằng chứng':row.status==='known'?'Đã xác nhận':row.status==='none'?'Chưa có':'Chưa xác nhận'}</small></li>`).join('')}</ul>`:
        `<p>${career.evidence.length?'Chưa có tin nào đủ điểm để thống kê.':'Quét dự án GitHub trong Hồ sơ & CV để điểm phù hợp có cơ sở.'}</p>${career.evidence.length?'':`<a class="btn btn-quiet" href="${careerHref('profile')}">Mở Hồ sơ & CV</a>`}`}</aside></div>
    <p class="cr-foot">${career.jobs.length}/${limits.jobs} tin · ${ctx.storage}${ctx.stale?` · ${act(`Dọn ${ctx.stale} tin cũ`,'prune','','text-btn')}`:''}</p>`;
}

const trackColumns = [['interested','Quan tâm'],['cv_prepared','Đã chuẩn bị CV'],['applied','Đã ứng tuyển'],['hr_screening','HR sàng lọc'],['assessment','Bài đánh giá'],['technical_interview','PV kỹ thuật'],['final_interview','PV cuối'],['offer','Offer'],['closed','Đã đóng']];
const stageSelect = job => `<select data-career-stage="${esc(job.id)}" aria-label="Trạng thái ${esc(job.title)}">${options(stages,job.status)}</select>`;
function trackView(career, ctx) {
  const jobs = career.jobs.filter(job=>!['discovered','reviewed'].includes(job.status) && (job.status!=='expired' || job.appliedAt || job.cvId || job.draft)), {board} = ctx.ui;
  const follow = job => {const day = followDay(ctx.tasks,job);return day && followTask(ctx.tasks,job)?.stage!=='done' ? day : '';};
  const toggle = `<div class="planner-modes cr-toggle" role="group" aria-label="Kiểu xem">${[['table','Bảng'],['kanban','Kanban']].map(([key,label])=>`<button type="button" data-action="career:board" ${id(key)} aria-pressed="${board===key}">${label}</button>`).join('')}</div>`;
  const head = `<div class="planner-section-head"><h2>${jobs.length} hồ sơ</h2>${toggle}</div>`;
  if (!jobs.length) return `<section class="panel">${head}<div class="cr-empty"><p>Bấm <b>Quan tâm</b> ở một tin tuyển dụng để đưa vào đây.</p><a class="btn btn-quiet" href="${careerHref('jobs')}">Mở danh sách việc làm</a></div></section>`;
  if (board==='kanban') return `<section class="panel">${head}<div class="cr-board" tabindex="0" role="region" aria-label="Bảng Kanban, cuộn ngang">${trackColumns.map(([key,label])=>{
    const items = jobs.filter(job=>key==='closed'?closedStages.has(job.status):job.status===key);
    return `<section><h3>${label} <span>${items.length}</span></h3>${items.map(job=>`<article><button type="button" class="text-btn" data-action="career:open" ${id(job.id)}>${esc(job.title)}</button><p>${esc(job.company)}</p>${follow(job)?`<p>Follow-up ${shortDate(follow(job))}</p>`:''}${stageSelect(job)}</article>`).join('')}</section>`;
  }).join('')}</div></section>`;
  return `<section class="panel">${head}<div class="cr-table" tabindex="0" role="region" aria-label="Bảng hồ sơ ứng tuyển"><table><thead><tr><th>Vị trí</th><th>Trạng thái</th><th>Ngày ứng tuyển</th><th>CV đã dùng</th><th>Follow-up</th></tr></thead><tbody>${jobs.map(job=>`<tr>
    <td data-label="Vị trí"><button type="button" class="text-btn" data-action="career:open" ${id(job.id)}>${esc(job.title)}</button><small>${esc(job.company)}</small></td><td data-label="Trạng thái">${stageSelect(job)}</td><td data-label="Ngày ứng tuyển">${shortDate(job.appliedAt)||'—'}</td>
    <td data-label="CV đã dùng">${esc(career.cvs.find(cv=>cv.id===job.cvId)?.name||job.cvFile||'—')}</td><td data-label="Follow-up">${follow(job)?shortDate(follow(job)):afterApply.has(job.status)?act('Đặt ngày','followUp',id(job.id),'text-btn'):'—'}</td></tr>`).join('')}</tbody></table></div></section>`;
}

function interviewsView(career, ctx) {
  const {stats,tasks,today} = ctx, upcoming = stats.interviews;
  const follows = career.jobs.filter(job=>afterApply.has(job.status) && followDay(tasks,job) && followTask(tasks,job)?.stage!=='done').sort((a,b)=>followDay(tasks,a).localeCompare(followDay(tasks,b)));
  const past = career.jobs.flatMap(job=>job.interviews.map(item=>({job,item,...interviewTime(tasks,job,item)}))).filter(row=>row.date && row.date<today).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,10);
  const prep = career.jobs.find(job=>job.id===ctx.ui.prep) || upcoming[0]?.job || career.jobs.find(job=>afterApply.has(job.status)), choices = career.jobs.filter(job=>['interested','cv_prepared'].includes(job.status)||afterApply.has(job.status));
  const row = ({job,item,date,time,onCalendar}) => `<li><b>${esc([time,shortDate(date)].filter(Boolean).join(' · '))}</b><div><button type="button" class="text-btn" data-action="career:interview" ${id(job.id)} data-item="${esc(item.id)}">${esc(item.kind||'Phỏng vấn')}: ${esc(job.title)}</button><p>${esc([job.company,item.place].filter(Boolean).join(' · '))}${onCalendar?'':' · Đã xóa khỏi lịch Workspace'}</p></div>${act(date<today?'Soạn email cảm ơn':'Soạn xác nhận','letter',`${id(job.id)} data-kind="${date<today?'thanks':'confirm'}" data-item="${esc(item.id)}"`,'text-btn')}</li>`;
  return `<div class="cr-layout"><div><section class="panel"><div class="planner-section-head"><h2>Phỏng vấn sắp tới</h2><a class="text-link" href="#/workspace?view=calendar">Mở lịch Workspace</a></div>${upcoming.length?`<ul class="cr-list">${upcoming.map(row).join('')}</ul>`:'<p class="empty">Chưa có lịch phỏng vấn nào.</p>'}</section>
      <section class="panel"><h2>Follow-up</h2>${follows.length?`<ul class="cr-list">${follows.map(job=>`<li><b data-soon="${followDay(tasks,job)<=today}">${shortDate(followDay(tasks,job))}</b><div><button type="button" class="text-btn" data-action="career:open" ${id(job.id)}>${esc(job.title)}</button><p>${esc(job.company)} · ${stageName[job.status]}</p></div>${act('Soạn email','letter',`${id(job.id)} data-kind="follow_vi"`,'text-btn')}</li>`).join('')}</ul>`:'<p class="empty">Không có hồ sơ nào đang chờ follow-up.</p>'}</section>
      ${past.length?`<section class="panel"><h2>Đã phỏng vấn</h2><ul class="cr-list">${past.map(row).join('')}</ul></section>`:''}</div>
    <aside class="panel cr-prep"><h2>Câu hỏi có thể gặp</h2>${prep?`<label class="form-field"><span>Vị trí</span><select id="cr-prep">${options([...new Map([[prep.id,prep],...choices.map(job=>[job.id,job])]).values()].map(job=>[job.id,job.title+' · '+job.company]),prep.id)}</select></label>
      ${interviewQuestions(ctx.match(prep),prep).map(group=>`<h3>${group.title}</h3><ul>${group.items.map(item=>`<li>${esc(item)}</li>`).join('')}</ul>`).join('')}`:'<p class="empty">Chọn Quan tâm một vị trí để có câu hỏi theo JD.</p>'}</aside></div>`;
}

function profileView(career, ctx) {
  const p = career.profile, me = p.personal, skills = confirmedSkills(career), proven = ctx.proven;
  const facts = [['Họ tên',me.name],['Chuyên ngành',p.major],['Kinh nghiệm',p.experienceMonths?p.experienceMonths+' tháng thực tập / doanh nghiệp':''],['Email',me.email],['Điện thoại',me.phone],['Khu vực',me.location],['Ngoại ngữ',p.languages.join(', ')],['Chứng chỉ',p.certifications.join(', ')]];
  const unread = career.evidence.reduce((sum,item)=>sum+item.stats.unread,0);
  const candidates = ctx.projects.filter(project=>project.repo && !career.evidence.some(item=>item.projectId===project.id));
  return `<div class="cr-layout"><div>
    <section class="panel"><div class="planner-section-head"><h2>Dự án làm bằng chứng</h2>${act(ctx.scanning?`Đang quét ${ctx.scanning}…`:'Quét repository','scanPick',ctx.scanning?'disabled':'')}</div>
      <p class="help-text">Lab đọc source tree, import và cấu hình trên GitHub. Dependency chỉ được khai báo không tính là bằng chứng. Repo fork cần bạn xác nhận phần đã làm.</p>${unread?`<p class="notice">Có ${unread} tệp chưa đọc được do mạng, kết quả có thể thiếu.</p>`:''}
      ${career.evidence.length?`<ul class="cr-projects">${career.evidence.map(record=>projectRow(record,career)).join('')}</ul>`:`<div class="cr-empty"><p>Chưa quét dự án nào.${candidates.length?` Có ${candidates.length} repository trong Projects.`:''}</p></div>`}</section>
    <section class="panel"><div class="planner-section-head"><h2>Các bản CV</h2>${act(icon('plus')+'Tạo CV','cv')}</div>${career.cvs.length?`<ul class="cr-list">${career.cvs.map(cv=>{
      const job = career.jobs.find(item=>item.id===cv.jobId), issues = auditCv(cv.doc,career,cv.confirmed).length;
      return `<li><b>${dateOf(cv.createdAt)}</b><div><button type="button" class="text-btn" data-action="career:openCv" ${id(cv.id)}>${esc(cv.name)}</button><p>${esc(cvProfiles.find(item=>item.id===cv.profile)?.name||'')}${job?' · '+esc(job.company):''}</p></div>${tag(issues?issues+' mục cần kiểm tra':'Đủ bằng chứng',issues?'confirm':'match')}</li>`;}).join('')}</ul>`:'<p class="empty">Tạo CV theo vị trí hoặc theo một JD cụ thể.</p>'}</section></div>
    <aside><section class="panel"><h2>Hồ sơ gốc</h2><dl class="cr-facts">${facts.map(([label,value])=>`<div><dt>${label}</dt><dd>${value?esc(value):'<span class="cr-missing">Chưa ghi</span>'}</dd></div>`).join('')}</dl><p class="help-text">${p.experience.length} mục kinh nghiệm · ${p.education.length} mục học vấn · ${p.projects.length} mô tả dự án</p></section>
      <section class="panel"><h2>Kỹ năng đã xác nhận</h2>${skills.length?`<p class="cr-skills">${skills.map(skill=>tag(skillLabel(skill),proven.has(skill)?'match':'')).join('')}</p><p class="help-text">Nền xanh: có mã nguồn làm bằng chứng. Còn lại do bạn tự xác nhận.</p>`:'<p class="empty">Quét dự án hoặc sửa hồ sơ để thêm kỹ năng.</p>'}${p.none.length?`<p class="help-text">Bạn ghi chưa có kinh nghiệm: ${esc(p.none.join(', '))}</p>`:''}</section></aside></div>`;
}
function projectRow(record, career) {
  const quality = projectQuality(record), blocked = isBlocked(record,career), own = isOwnWork(record), skills = [...new Map(record.items.filter(item=>item.kind!=='dependency').map(item=>[item.skill,item])).values()], weak = record.items.filter(item=>item.kind==='dependency');
  return `<li><div class="cr-project-head"><div><h3>${esc(record.name)}</h3><p>${record.fork?'Fork · ':''}${record.commits==null?'Chưa rõ số commit':record.commits+' commit của bạn'} · ${quality.score}/${quality.total} tiêu chí chất lượng</p></div>
      <label class="inbox-check"><input type="checkbox" data-career-allow="${esc(record.projectId)}" ${record.allowed?'checked':''} ${blocked||!own?'disabled':''}><span>Cho phép dùng trong CV</span></label></div>
    ${blocked?'<p class="notice">Dự án nằm trong danh sách không đưa vào CV.</p>':!own?'<p class="notice">Chưa tính là bằng chứng. Mở Chi tiết để xác nhận phần bạn trực tiếp làm.</p>':''}
    <p class="cr-skills">${skills.slice(0,12).map(item=>item.url?`<a class="cr-tag" data-tone="${own&&!blocked?'match':''}" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" title="${esc(item.path)}">${esc(skillLabel(item.skill))}</a>`:tag(skillLabel(item.skill),own?'match':'')).join('')}</p>
    ${weak.length?`<p class="help-text">Chỉ thấy khai báo dependency: ${esc(weak.map(item=>skillLabel(item.skill)).join(', '))}</p>`:''}<div class="button-line">${act('Chi tiết','evidence',id(record.projectId),'text-btn')}${act('Quét lại','scan',id(record.projectId),'text-btn')}${link(record.repo,'Mã nguồn')}${record.demo?link(record.demo,'Demo'):''}</div></li>`;
}

export function careerPage(career, ctx) {
  return `<div class="cr-page">${intro(ctx.view,ctx)}${ctx.view==='assistant' ? ctx.assistant() : ({jobs:jobsView,profile:profileView,track:trackView,interviews:interviewsView})[ctx.view](career,ctx)}</div>`;
}

export const dialogHead = (title, back='') => `<div class="modal-title"><h2 id="modal-title">${esc(title)}</h2><div class="cr-dialog-tools">${back?act('← Quay lại tin','open',id(back),'text-btn'):''}<button type="button" class="icon-btn" data-action="closeModal" aria-label="Đóng">×</button></div></div>`;

export function jobDialog(job, career, ctx) {
  const match = ctx.match(job), flow = workflow(job,match,ctx.today), warn = suspicious(job.description), cv = career.cvs.find(item=>item.id===job.cvId);
  const groups = Object.entries(gapNames).map(([key,label])=>[label,key,match.skills.filter(skill=>skill.status===key)]).filter(([,,items])=>items.length);
  const facts = [['Địa điểm',job.location],['Hình thức',workModes[job.workMode]],['Loại hình',employmentTypes[job.employmentType]],['Lương',salaryText(job.salary)||'Tin không nêu'],...(job.employmentType==='internship'?[['Trợ cấp',allowanceNames[job.allowance]+(job.allowanceText?': '+job.allowanceText:'')]]:[]),
    ['Kinh nghiệm',job.experience?(job.experience.text||job.experience.min+' năm'):'Tin không nêu'],['Hạn nộp',job.deadline?shortDate(job.deadline):'Tin không nêu'],['Ngày đăng',shortDate(job.postedAt)||'Tin không nêu'],['Lab phát hiện',dateOf(job.discoveredAt)],['Kiểm tra lại',dateOf(job.verifiedAt)||'Chưa'],
    ['Độ tin cậy nguồn',reliabilityNames[job.reliability]],['Email',job.email||'Tin không công bố'],...(job.contact?[['Liên hệ',job.contact]]:[])];
  const next = flow.action==='interested' ? act('Quan tâm','stage',`${id(job.id)} data-to="interested"`,'btn btn-primary')+act('Bỏ qua','stage',`${id(job.id)} data-to="withdrawn"`) : flow.action ? act({edit:'Bổ sung thông tin',cv:'Tạo CV cho vị trí này',letter:'Soạn & kiểm tra email',followUp:'Đặt follow-up',interview:'Thêm lịch phỏng vấn'}[flow.action],flow.action,id(job.id),'btn btn-primary')+(flow.action==='edit'&&['discovered','reviewed'].includes(job.status)?act('Quan tâm','stage',`${id(job.id)} data-to="interested"`)+act('Bỏ qua','stage',`${id(job.id)} data-to="withdrawn"`):'') : '';
  return `${dialogHead(job.title)}<div class="modal-body cr-detail"><p class="cr-lead">${esc(job.company||'Chưa rõ công ty')}${job.url?' · '+link(job.url,'Mở tin gốc'):''}</p>
    <ol class="cr-steps" aria-label="Tiến trình">${steps.map(([,label],i)=>`<li data-state="${i<flow.index?'done':i===flow.index?'now':'next'}" ${i===flow.index?'aria-current="step"':''}>${label}</li>`).join('')}</ol>
    <div class="cr-next"><p>${esc(flow.hint)}</p><div class="button-line">${next}${job.appliedAt||closedStages.has(job.status)?'':act('Tôi đã ứng tuyển','applied',id(job.id))}<label class="cr-inline">Trạng thái ${stageSelect(job)}</label></div></div>
    <section class="cr-verdict" data-code="${match.verdict.code}"><div class="cr-verdict-score">${scoreBadge(match)}<div><h3>${match.verdict.label}</h3><p>${match.score==null?'':match.best>match.score?`Tối đa ${match.best} nếu bạn xác nhận các mục chưa rõ. `:''}${match.score==null?'':`Tính trên ${match.coverage}% trọng số có dữ liệu. Đây không phải xác suất trúng tuyển.`}</p></div></div><ul>${match.verdict.reasons.map(item=>`<li>${esc(item)}</li>`).join('')}</ul></section>
    ${warn.length?`<p class="notice">JD có câu giống lệnh dành cho AI: “${esc(warn[0])}”. Lab chỉ coi đây là văn bản.</p>`:''}
    <div class="cr-columns"><section><h3>Kỹ năng</h3>${groups.length?groups.map(([label,key,items])=>`<h4>${label}</h4><ul class="cr-gap" data-status="${key}">${items.map(skill=>`<li><b>${esc(skill.label)}</b> <small>${{required:'bắt buộc',preferred:'ưu tiên',duty:'trong công việc',body:'nhắc tới'}[skill.mode]}</small>${skill.evidence.length?' '+skill.evidence.slice(0,2).map(row=>link(row.item.url,row.project.name)).join(' '):skill.weak?' <small>chỉ thấy khai báo dependency</small>':''}</li>`).join('')}</ul>`).join(''):'<p class="empty">Chưa nhận ra kỹ năng nào trong JD.</p>'}</section>
      <section><h3>Cách tính điểm</h3><table class="cr-parts"><tbody>${match.detail.map(row=>`<tr><th scope="row">${row.label}<small>${esc(row.note)}</small></th><td>${row.value==null?'—':row.value}</td><td>${row.weight}%</td></tr>`).join('')}</tbody></table>
        ${match.missing.length?`<h3>Yêu cầu chưa đáp ứng</h3><ul>${match.missing.map(item=>`<li>${esc(item)}</li>`).join('')}</ul>`:''}${match.projects.length?`<h3>Dự án nên trình bày</h3><ul>${match.projects.slice(0,3).map(item=>`<li>${link(item.repo,item.name)||esc(item.name)}: ${esc(item.hits.slice(0,5).map(hit=>skillLabel(hit.skill)).join(', '))}${item.allowed?'':' <small>chưa cho phép dùng trong CV</small>'}</li>`).join('')}</ul>`:''}</section></div>
    <dl class="cr-facts cr-facts-wide">${facts.map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value||'Chưa rõ')}</dd></div>`).join('')}</dl>
    ${job.sources.length>1?`<p class="help-text">Đã gộp từ ${job.sources.length} nguồn: ${job.sources.map(item=>link(item.url,ctx.sourceName(item.source))||esc(item.source)).join(' ')}</p>`:''}
    <div class="button-line">${act('Sửa thông tin','edit',id(job.id))}${act(cv?'Xem CV đã chọn':'Tạo CV',cv?'openCv':'cv',id(cv?cv.id:job.id))}${act('Soạn email / tin nhắn','letter',id(job.id))}${act('Thêm phỏng vấn','interview',id(job.id))}${afterApply.has(job.status)?act('Follow-up','followUp',id(job.id)):''}${act('Phân tích bằng AI','analyze',id(job.id))}</div>
    ${job.analysis?analysisHtml(job,ctx):''}
    <label class="form-field"><span>Ghi chú riêng</span><textarea data-career-notes="${esc(job.id)}" rows="3" maxlength="${limits.notes}">${esc(job.notes)}</textarea></label>
    <details ${job.description?'open':''}><summary>Nội dung JD</summary><div class="cr-jd prewrap">${esc(job.description)||'Chưa có nội dung.'}</div></details>
    <details><summary>Lịch sử (${job.history.length})</summary><ul class="cr-history">${[...job.history].reverse().map(item=>`<li><time>${dateOf(item.at)}</time> ${esc(item.from?stageName[item.from]+' → '+stageName[item.to]:stageName[item.to]||'')}${item.note?' · '+esc(item.note):''}</li>`).join('')}</ul></details>
    <div class="button-line">${act('Xóa tin','remove',id(job.id),'btn btn-danger')}</div></div>`;
}
function analysisHtml(job, ctx) {
  const {result} = job.analysis, list = (title, items) => items.length ? `<h4>${title}</h4><ul>${items.map(item=>`<li>${esc(item)}</li>`).join('')}</ul>` : '', issues = ctx.auditLetter(result.cover_letter,job);
  return `<details class="cr-analysis" open><summary>Phân tích của ${esc(job.analysis.model||'AI')} · ${dateOf(job.analysis.at)}</summary><p>${esc(result.summary)}</p>${list('Lý do',result.reasons)}${list('Rủi ro',result.risks)}${list('Gợi ý chỉnh CV',result.cv_suggestions)}${list('Câu hỏi phỏng vấn',result.interview_questions)}
    ${result.cover_letter?`<h4>Cover letter đề xuất</h4><p class="prewrap">${esc(result.cover_letter)}</p>${issues.length?`<p class="notice">Cần kiểm tra: ${esc(issues.map(item=>item.message).join(' '))}</p>`:''}${act('Đưa vào bản nháp','useLetter',id(job.id))}`:''}</details>`;
}
export {aiProviders, evidenceKinds, sourceTypes};
