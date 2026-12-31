import {esc} from '../app/ui.js';
import {cleanLink,makeId,downloadJson} from '../app/store.js';
import {studioIcon} from '../app/studio.js';
import {
  MIN, stages, efforts, noticeTypes, templates, priorityLabels, dateTimeInput, parseLocal,
  windowInfo, recommend, requireTransition, makePrompt, modelFor, pairNow, collectEvents,
  nextDelivery, sessionDuration, usageDelta, reportPeriod, summarize, csvCell, normalizeUsage
} from './ai-usage-core.js';
import {claudeLinks,copyAndOpenClaude} from '../app/claude.js';
import {pushSupport, registration, desktopNotice, pushAction, appointmentFile} from './ai-usage-push.js';

const panes={overview:'Tổng quan', projects:'Dự án', workflow:'Hàng công việc', schedule:'Lịch & phiên', analytics:'Báo cáo', notifications:'Thông báo'};
const modes={confirm:'Cập nhật hai số liệu từ Claude để nhận đề xuất theo usage.',schedule:'Ngoài khung giờ rảnh đã chọn.',
  weekly:'Hạn mức tuần thấp. Ưu tiên việc khẩn hoặc gần deadline.',reserve:'Giữ dung lượng cho việc đang chạy và kiểm thử/sửa lỗi.',
  near:'Gần reset và vẫn có thời gian dành cho một việc đã sẵn sàng.',normal:'Ưu tiên theo giá trị, deadline, thời gian rảnh và dung lượng dự phòng.'};
const statusLabels={UNKNOWN:'Chưa có dữ liệu',FRESH:'Tự nhập · còn mới',STALE:'Đã cũ · cần xác nhận',ESTIMATE:'Ước tính · không dùng để nhắc'};
const evidenceLabels={unverified:'Chưa có bằng chứng',ai:'AI báo đã làm',human:'Người dùng đã nghiệm thu',tested:'Test pass có bằng chứng'};
const testLabels={unknown:'Chưa xác nhận',pass:'Đạt',fail:'Chưa đạt'};
const stageNames={BACKLOG:'Chờ xếp',READY:'Sẵn sàng',IN_PROGRESS:'Đang làm',TESTING:'Đang kiểm thử',NEEDS_REVIEW:'Cần duyệt',BLOCKED:'Bị chặn',FAILED:'Thất bại',DONE:'Hoàn thành'};
const newStamp=()=>new Date().toISOString();
const btn=(label,action,cls='',id='')=>`<button type="button" class="btn ${cls}" data-action="usage:${action}"${id?` data-id="${esc(id)}"`:''}>${esc(label)}</button>`;
const route=(view='',id='')=>'#/usage'+(view?'?view='+view:'')+(id?'&task='+encodeURIComponent(id):'');
const a=(label,href,cls='btn btn-quiet')=>`<a class="${cls}" href="${esc(href)}">${esc(label)}</a>`;
const out=(label,href)=>cleanLink(href)?`<a class="btn btn-quiet" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`:'';
const field=(key,label,value='',type='text',attrs='')=>`<label class="form-field"><span>${esc(label)}</span><input name="${key}" type="${type}" value="${esc(value)}" ${attrs}></label>`;
const area=(key,label,value='',rows=3)=>`<label class="form-field"><span>${esc(label)}</span><textarea name="${key}" rows="${rows}" maxlength="4000">${esc(value)}</textarea></label>`;
const options=(value,entries)=>entries.map(([k,l])=>`<option value="${esc(k)}"${String(value)===String(k)?' selected':''}>${esc(l)}</option>`).join('');
const select=(key,label,value,entries)=>`<label class="form-field"><span>${esc(label)}</span><select name="${key}">${options(value,entries)}</select></label>`;
const check=(key,label,on)=>`<label class="usage-check"><input type="checkbox" name="${key}"${on?' checked':''}> ${esc(label)}</label>`;
const grid=html=>`<div class="form-grid">${html}</div>`;
const empty=text=>`<p class="empty">${esc(text)}</p>`;
const card=(title,body,actions='')=>`<section class="panel usage-panel"><div class="panel-head"><h2>${esc(title)}</h2>${actions}</div>${body}</section>`;
const both=(a,b)=>`<div class="usage-grid">${a}${b}</div>`;

function download(text,name,type) {
  const u=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}));
  const link=document.createElement('a');
  link.href=u;link.download=name;document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(u),30000);
}

export function createUsage(api) {
  const get=()=>api.state().aiUsage;
  const prefs=()=>get().preferences;
  const query=()=>new URLSearchParams(location.hash.split('?')[1]);
  const view=()=>Object.hasOwn(panes,query().get('view'))?query().get('view'):'overview';
  const time=(value)=>value?new Intl.DateTimeFormat('vi-VN',{timeZone:prefs().zone,dateStyle:'short',timeStyle:'short'}).format(new Date(value)):'—';
  const local=value=>value?dateTimeInput(Date.parse(value),prefs().zone):'';
  const now=()=>Date.now();
  const project=id=>{
    const meta=get().projects.find(p=>p.id===id),base=api.state().projects.find(p=>p.id===id);
    if (!base&&!meta) return {id,name:'Dự án đã gỡ khỏi danh mục'};
    return {...base,...meta,
      name:base?.name||meta.name, repo:base?.repo||meta?.repo,docs:base?.docs||meta?.docs,description:base?.description||meta?.description,
      tech:meta?.tech||(Array.isArray(base?.tech)?base.tech.join(', '):base?.tech)||'', stage:meta?.stage||base?.status||''};
  };
  const projects=()=>[...new Set([...get().projects.map(p=>p.id),...get().tasks.map(t=>t.projectId)])].map(project);
  const allProjects=()=>[...new Set([...api.state().projects.map(p=>p.id),...projects().map(p=>p.id)])].map(project);
  const task=id=>get().tasks.find(t=>t.id===id);
  const current=()=>get().sessions.find(s=>!s.end);
  let taskFilter='', period='week', reportProject='', reportOffset=0, noticeBusy=false, lastTick=0;
  let pushMessage='', pushSettings={url:'',vapid:''};
  const fmtMin=n=>n==null?'—':n>=1440?Math.floor(n/1440)+' ngày '+Math.floor(n/60)%24+' giờ':n<60?n+' phút':Math.floor(n/60)+' giờ '+n%60+' phút';
  const dateField=(name,label,value='')=>field(name,label,local(value),'datetime-local');
  const persist=(edit,repaint=true)=>{
    const old=get();
    const draft=structuredClone(old);
    edit(draft);
    api.state().aiUsage=normalizeUsage(draft,true);
    if(!api.save()){api.state().aiUsage=old;throw Error('Không lưu được thay đổi trên thiết bị.')}
    if(repaint){api.close();api.render();}
  };
  const editForm=(title,type,id,content,submit='Lưu')=>{
    api.form(title,content,'usage-form',submit);
    Object.assign(document.querySelector('#usage-form').dataset,{type,id});
  };
  async function copy(text) {
    try {await navigator.clipboard.writeText(text)}
    catch {
      const field=document.querySelector('#usage-prompt-text');
      if (field) {field.focus();field.select();}
      if (!field || !document.execCommand('copy')) throw Error('Chạm và giữ để sao chép nội dung đã chọn.');
    }
    api.notify('Đã sao chép prompt.');
  }
  function usageCard(key,title,nowMs){
    const info=windowInfo(get(),key,nowMs);
    const value=info.entry?.remaining;
    return `<section class="panel usage-window"><div class="usage-window-head"><span>${esc(title)}</span><span class="tag" data-usage-status="${key}">${esc(info.status==='FRESH'&&info.entry.source==='copied'?'Chép từ Claude · còn mới':statusLabels[info.status])}</span></div><strong data-usage-percent="${key}">${info.status==='FRESH'?value+'%':'—'}</strong>
    <progress max="100" value="${info.status==='FRESH'?value:0}" data-usage-bar="${key}" aria-label="${esc(title)} còn lại"></progress>
    <div class="usage-window-details"><span data-usage-timing="${key}">${esc(timing(info))}</span><span>${info.entry?'Mốc ghi '+esc(time(info.entry.observed)):'Chưa có snapshot'}</span></div></section>`;
  }
  function timing(info){
    if (!info.entry) return 'Chờ nhập giờ reset';
    if (info.minutes<=0) return 'Đã qua mốc reset · cần xác nhận';
    return 'Reset sau '+fmtMin(info.minutes)+' · '+time(info.entry.reset);
  }
  function overview(){
    const r=recommend(get(),now()), item=r.items[0], c=current();
    return `<div class="usage-grid">${usageCard('short','Cửa sổ '+prefs().shortHours+' giờ',now())}${usageCard('week','Cửa sổ tuần · '+prefs().weekHours+' giờ',now())}</div>`+
      both(card('Bước tiếp theo',`<p data-usage-mode>${esc(modes[r.mode])}</p><div data-usage-recommendation>${recommendation(item)}</div>`,btn('Cập nhật usage','snapshot','btn-primary')),
        card('Phiên làm việc',c?sessionSummary(c)+a('Mở phiên',route('schedule')):empty('Bạn chưa bắt đầu phiên. Lab chỉ tính thời gian sau khi bạn chủ động bấm bắt đầu.'),
          a('Mở lịch',route('schedule'))))+
      card('Lịch sử snapshot',snapshotHistory())+
      card('Nguồn dữ liệu',`<p>Nhập phần trăm <strong>đã dùng</strong> và giờ reset trong Settings → Usage của Claude. Lab đổi sang phần còn lại. Điểm dự kiến của task là giả định để lập kế hoạch. Sau reset, Lab chờ số liệu mới.</p>`,out('Mở Usage của Claude',claudeLinks.usage));
  }
  function snapshotHistory(){
    const rows=['short','week'].flatMap(k=>get().windows[k].slice(0,6).map(x=>({...x,label:k==='short'?'Cửa sổ ngắn':'Tuần'})))
      .sort((a,b)=>b.observed.localeCompare(a.observed));
    return rows.length?`<details><summary>Xem ${rows.length} mốc gần nhất</summary>${rows.map(x=>`<p><strong>${esc(x.label)} · ${x.remaining}%</strong> ·
      ${x.provider==='codex'?'Codex (cũ) · ':''}${esc({manual:'Tự nhập',copied:'Đã đối chiếu',estimate:'Ước tính'}[x.source])} · ${esc(time(x.observed))} → ${esc(time(x.reset))}</p>`).join('')}</details>`:empty('Chưa có mốc đã ghi.');
  }
  const recommendation=item=>item?`<h3>${esc(item.task.title)}</h3><p>${esc(project(item.task.projectId).name)} · ${esc(item.model)} / ${esc(item.task.effort)} · ${item.minutes} phút${item.usageKnown?' · dự trù '+item.task.expected+' điểm %':''}</p>${a('Mở task & prompt',route('workflow',item.task.id),'btn btn-primary')}`:empty('Chưa có việc phù hợp. Có thể chuẩn bị task bằng cách ghi tiêu chí, thời lượng và phụ thuộc.');
  function projectPane(){
    const rows=projects().map(p=>{
      const ts=get().tasks.filter(t=>t.projectId===p.id), finished=ts.filter(t=>t.status==='DONE').length;
      const last=get().sessions.filter(s=>s.projectId===p.id).reduce((a,s)=>[a,s.end||s.start].sort().at(-1),'');
      const milestones=(p.milestones||[]).map(m=>`<li><button type="button" class="text-btn" data-action="usage:milestone" data-id="${esc(p.id)}" data-extra="${esc(m.id)}">${m.done?'✓':'○'} ${esc(m.title)}</button> <small>${esc(time(m.due))}</small></li>`).join('');
      const onTrack=p.due?Date.parse(p.due)<now()&&finished<ts.length?'Trễ kế hoạch':'Mốc '+time(p.due):'Chưa đặt mốc dự án';
      return card(p.name,`<p>${esc(p.objective||p.description||'Chưa ghi mục tiêu.')}</p><small>${esc(p.stage||'Chưa ghi trạng thái')} · ${esc(onTrack)}</small>
        <progress value="${finished}" max="${Math.max(1,ts.length)}" aria-label="Tiến độ dự án"></progress><p>${finished}/${ts.length} đã nghiệm thu · ${ts.filter(t=>t.bug&&t.status!=='DONE').length} lỗi · ${ts.filter(t=>t.status==='BLOCKED').length} bị chặn</p>
        ${p.next?`<p>Tiếp theo · ${esc(p.next)}</p>`:''}${p.risks?`<p>Rủi ro · ${esc(p.risks)}</p>`:''}<p>Phiên cuối · ${esc(time(last))}</p>
        ${milestones?`<ul class="usage-milestones">${milestones}</ul>`:''}<div class="button-line">${btn('Thêm mốc','milestone','btn-quiet',p.id)}${btn('Thêm task','add-task','btn-primary',p.id)}${out('Mã nguồn',p.repo)}${out('Tài liệu',p.docs)}</div>`,btn('Sửa hồ sơ','project','btn-quiet',p.id));
    }).join('');
    return card('Dự án đang theo dõi', '<p>Liên kết với danh mục Projects hiện có hoặc tạo hồ sơ chỉ lưu trên máy.</p>',btn('Theo dõi dự án','project','btn-primary'))+
      `<div class="usage-grid">${rows||empty('Chưa có hồ sơ workflow. Chọn một dự án sẵn có để bắt đầu.')}</div>`;
  }
  function taskCard(t,selected=false){
    const p=project(t.projectId), active=current(), deps=t.dependencies.map(task);
    const unresolved=deps.filter(d=>d?.status!=='DONE').length;
    const parents=task(t.parent), milestone=p.milestones?.find(m=>m.id===t.milestone);
    return `<article class="usage-task${selected?' usage-selected':''}"><div class="usage-task-head"><div><small>${esc(p.name)} · ${esc(t.id)}</small><h3>${esc(t.title)}</h3></div><span class="tag" data-stage="${t.status}">${stageNames[t.status]}</span></div>
    <p>${esc(modelFor(t))} / ${esc(t.effort)} · ${t.minutes} phút · ${esc(priorityLabels[t.priority])}${t.due?' · hạn '+esc(time(t.due)):''}</p>
    ${selected?`<dl class="usage-details"><dt>Mục tiêu</dt><dd>${esc(t.objective||t.title)}</dd><dt>Tiêu chí</dt><dd>${esc(t.criteria||'Chưa ghi')}</dd>
    <dt>Nghiệm thu</dt><dd>${esc(evidenceLabels[t.evidenceState])} · ${esc(testLabels[t.test])}${t.evidence?' · '+esc(t.evidence):''}</dd>
    ${parents?`<dt>Task cha</dt><dd>${a(parents.title,route('workflow',parents.id),'text-link')}</dd>`:''}
    ${milestone?`<dt>Mốc</dt><dd>${esc(milestone.title)}</dd>`:''}
    ${deps.length?`<dt>Phụ thuộc</dt><dd>${deps.map(d=>d?a(d.title+' · '+stageNames[d.status],route('workflow',d.id),'text-link'):'Thiếu task').join(' · ')}</dd>`:''}
    ${t.blocker?`<dt>Vướng mắc</dt><dd>${esc(t.blocker)}</dd>`:''}${t.bug?`<dt>Lỗi</dt><dd>${esc(t.bug)}</dd>`:''}
    ${t.result?`<dt>Kết quả</dt><dd>${esc(t.result)}</dd>`:''}${t.next?`<dt>Tiếp theo</dt><dd>${esc(t.next)}</dd>`:''}
    ${t.link?`<dt>Commit / PR</dt><dd>${out('Mở liên kết',t.link)}</dd>`:''}</dl>`:''}
    ${unresolved?`<small>${unresolved} dependency chưa hoàn tất</small>`:''}<div class="button-line">
    ${selected?btn('Tạo prompt','prompt','btn-primary',t.id):a('Mở task',route('workflow',t.id))}${btn('Sửa','task','btn-quiet',t.id)}
    ${selected?btn(active?.taskId===t.id?'Ghi kết quả phiên':'Bắt đầu phiên','session','btn-quiet',t.id):''}</div></article>`;
  }
  function workflow(){
    const selected=task(query().get('task'));
    const ready=['IN_PROGRESS','TESTING','NEEDS_REVIEW','READY','BLOCKED','FAILED','BACKLOG','DONE'];
    const rows=get().tasks.filter(t=>t.id!==selected?.id&&(!taskFilter||t.projectId===taskFilter))
      .sort((a,b)=>ready.indexOf(a.status)-ready.indexOf(b.status)||b.priority-a.priority||b.updated.localeCompare(a.updated));
    return (selected?card('Chi tiết task',taskCard(selected,true),a('Về hàng công việc',route('workflow'))):'')+
     card('Hàng công việc',`<label class="form-field usage-filter"><span>Lọc theo dự án</span><select id="usage-task-project">${options(taskFilter,[['','Tất cả'],...projects().map(p=>[p.id,p.name])])}</select></label>`+
      (rows.slice(0,150).map(t=>taskCard(t)).join('')||empty('Chưa có task trong bộ lọc này.'))+
      (rows.length>150?`<p>Hiển thị 150/${rows.length} task. Lọc theo dự án để thu gọn.</p>`:''),btn('Thêm task','add-task','btn-primary'));
  }
  function sessionSummary(s){
    return `<h3>${esc(task(s.taskId)?.title||'Phiên làm việc')}</h3><p>${esc(project(s.projectId).name)} · ${esc(s.model)} / ${esc(s.effort)}</p>
    <div class="usage-clock" data-usage-clock>${timer(s)}</div><small>${s.runningSince?'Đang tính thời gian phiên':'Đã tạm dừng'}</small>`;
  }
  function timer(s) {
    const n=Math.floor(sessionDuration(s,now())/1000), pad=n=>String(n).padStart(2,'0');
    return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(pad).join(':');
  }
  function schedule(){
    const c=current(), h=get().sessions.filter(s=>s.end).sort((a,b)=>b.end.localeCompare(a.end));
    const next=recommend(get(),now()).items[0];
    const history=h.slice(0,50).map(s=>`<article class="usage-task"><div class="usage-task-head"><h3>${esc(task(s.taskId)?.title||project(s.projectId).name)}</h3><span class="tag">${esc(testLabels[s.test])}</span></div>
      <p>${esc(time(s.start))} → ${esc(time(s.end))} · ${fmtMin(Math.round(s.activeMs/MIN))} · ${esc(s.model)} / ${esc(s.effort)}</p><p>${esc(s.result||'Chưa ghi kết quả')}${s.bugs?' · Lỗi '+esc(s.bugs):''}${s.next?' · Tiếp '+esc(s.next):''}</p>
      <small>${['short','week'].map(k=>`${k==='short'?'Ngắn':'Tuần'} ${s.before[k]?.remaining??'—'}% → ${s.after[k]?.remaining??'—'}%${usageDelta(s.before[k],s.after[k])==null?' (chưa so sánh được)':''}`).join(' · ')}</small></article>`).join('');
    return both(card('Phiên hiện tại',c?sessionSummary(c)+`<div class="button-line">${btn(c.runningSince?'Tạm dừng':'Tiếp tục','timer','btn-quiet')}${btn('Kết thúc & ghi kết quả','finish','btn-primary')}</div>`:recommendation(next)),
      card('Giờ rảnh & reset',`<p>${esc(prefs().zone)} · ${esc(prefs().slotStart)}–${esc(prefs().slotEnd)} · ${prefs().minutes} phút tối đa/phiên.</p>
      <p>Ngắn · ${esc(timing(windowInfo(get(),'short',now())))}</p><p>Tuần · ${esc(timing(windowInfo(get(),'week',now())))}</p>`,btn('Chỉnh cài đặt','settings','btn-quiet')))+
      card('Lịch sử phiên',history||empty('Các phiên đã kết thúc sẽ xuất hiện ở đây.'));
  }
  function report(){
    const span=reportPeriod(now(),prefs().zone,period,reportOffset);
    return summarize(get(),{...span,projectId:reportProject});
  }
  function analytics(){
    const r=report(), percent=r.attempted?Math.round(r.done.length/r.attempted*100)+'%':'—';
    const bars=Object.entries(r.models).map(([name,x])=>`<div class="usage-chart-row"><span>${esc(name)} · ${x.sessions} phiên · ${x.done} task nghiệm thu</span><progress value="${x.sessions}" max="${Math.max(1,r.sessions.length)}" aria-label="Tỷ lệ phiên theo model"></progress></div>`).join('');
    const totals=['short','week'].map(k=>{
      const w=r[k];
      return `<div class="usage-stat"><strong>${w.delta==null?'—':w.delta.toFixed(1)+' đ.%'}</strong><span>${k==='short'?'Cửa sổ ngắn':'Cửa sổ tuần'} · ${w.known}/${r.ended} phiên có cặp mốc</span>
      ${w.beforeReset.length?`<details><summary>Số dư quan sát trước reset</summary>${w.beforeReset.slice(0,12).map(x=>`<p>${x.remaining}% · ghi ${esc(time(x.observed))} · reset ${esc(time(x.reset))}</p>`).join('')}</details>`:''}</div>`;
    }).join('');
    const rows=r.tasks.filter(t=>t.status!=='DONE'&&['BLOCKED','FAILED','NEEDS_REVIEW','IN_PROGRESS','TESTING'].includes(t.status)).slice(0,12);
    return card('Kỳ báo cáo',grid(`<label class="form-field"><span>Khoảng thời gian</span><select id="usage-period">${options(period,[['day','Ngày'],['week','Tuần'],['month','Tháng']])}</select></label>
    <label class="form-field"><span>Dự án</span><select id="usage-report-project">${options(reportProject,[['','Tất cả'],...projects().map(p=>[p.id,p.name])])}</select></label>`)+
    `<div class="button-line">${btn('Kỳ trước','report-back','btn-quiet')}${reportOffset<0?btn('Kỳ sau','report-next','btn-quiet'):''}<span>${esc(time(r.from))} → ${esc(time(r.to))}</span></div>
    <div class="button-line">${btn('JSON Lab','backup')}${btn('CSV phiên','csv')}${btn('Markdown','md')}</div>`)+
    both(card('Usage quan sát',totals+'<p>Chênh lệch chỉ tính khi có hai snapshot cùng mốc reset. Số dư là mốc quan sát gần nhất. Có thể bao gồm hoạt động ngoài phiên.</p>'),
      card('Kết quả & tốc độ',`<div class="usage-stat"><strong>${r.done.length} / ${r.attempted}</strong><span>Task nghiệm thu trong kỳ · ${percent} của số task có trạng thái kết quả</span></div>
      <p>${r.sessions.length} phiên · ${r.pass} đạt / ${r.fail} chưa đạt · trung bình ${fmtMin(r.avgMinutes)}/phiên</p><p>Từ Sẵn sàng đến Hoàn thành ${fmtMin(r.cycleMinutes)} · làm lại ${r.fixes} · lỗi tái xuất hiện ${r.repeats}</p>
      <p>Can thiệp ${fmtMin(r.humanMinutes)} · ${r.humanSamples} phiên có số liệu</p>`))+
    both(card('Theo model',bars||empty('Chưa có phiên trong kỳ.')),card('Tiến độ hiện tại',`<p>${r.allDone}/${r.tasks.length} task đã nghiệm thu. Hồ sơ dự án có mục tiêu, mốc và rủi ro.</p>`+
      rows.map(t=>`<p>${a(t.title,route('workflow',t.id),'text-link')} · ${stageNames[t.status]}${t.link?' · '+out('Commit / PR',t.link):''}</p>`).join('')));
  }
  function notifications(){
    const p=prefs(), push=pushSupport(), visible=get().inbox.filter(x=>!x.dismissed).slice(0,60);
    const rows=visible.map(n=>{
      const t=task(n.taskId), snoozed=n.snooze&&Date.parse(n.snooze)>now();
      return `<article class="usage-task"><div class="usage-task-head"><div><small>${esc(n.projectId?project(n.projectId).name:'Personal AI Lab')}</small><h3>${esc(noticeTypes[n.type])}</h3></div>
      <span class="tag">${n.seen?'Đã đọc':snoozed?'Đang hoãn':n.systemAt?'Đã chuyển cho hệ thống':'Trong Lab'}</span></div>
      <p>${t?esc(t.title)+' · '+esc(modelFor(t))+' · '+t.minutes+' phút. ':''}${esc(time(snoozed?n.snooze:n.due))}</p>
      <div class="button-line">${btn(t?'Mở task':n.type==='report'?'Mở báo cáo':'Mở tổng quan','open-notice','btn-primary',n.id)}
        ${t?btn('Prompt & Claude','prompt','btn-quiet',t.id):''}
        <details class="usage-snooze"><summary>Hoãn</summary>${[15,30,60].map(i=>btn(i+' phút','snooze-'+i,'btn-quiet',n.id)).join('')}</details>
        ${btn('Bỏ qua','dismiss','btn-quiet',n.id)}</div></article>`;
    }).join('');
    const feedback={home:'Trên iPhone, thêm Lab vào Màn hình chính rồi mở từ biểu tượng.',denied:'Quyền thông báo đang bị chặn. Có thể đổi trong cài đặt thiết bị.',unsupported:'Bản đang mở chỉ hỗ trợ hộp thư trong Lab và xuất lịch.',available:'Có thể đăng ký Web Push sau khi cấu hình Worker.'};
    return card('Hộp thư nhắc việc',rows||empty('Không có việc cần nhắc. Lab kiểm tra khi mở trang, chuyển về tab hoặc theo nhịp kiểm tra.'),btn('Tùy chọn','settings','btn-quiet'))+
    both(card('Thông báo trong trình duyệt',`<p>${esc(feedback[push])}</p><p>${p.desktop?'Đã bật thông báo khi trang mở.':'Thông báo khi trang mở đang tắt.'} Cài đặt hệ điều hành có thể lọc thông báo.</p>
    <div class="button-line">${btn('Cấp quyền & thử','notice-test','btn-primary')}${btn('Xuất lịch .ics','calendar','btn-quiet')}</div>`),
    card('Web Push khi đã đóng Lab',`<p>Worker cá nhân gửi lời nhắc chung từ lịch đã đồng bộ. Lịch không mang tên dự án, task hay prompt. Mốc usage chỉ được lên lịch nếu dữ liệu còn đủ mới ở thời điểm dự kiến.</p>
      <p role="status">${esc(pushMessage||'Chưa xác nhận việc gửi trên thiết bị này.')}</p>`,btn('Cấu hình Worker','push','btn-quiet')));
  }
  function page(){
    const active=view();
    return `<div class="usage-center">
    <section class="usage-hero"><div><a class="text-link" href="#/workspace">← Workspace</a><h1>AI Usage &amp; Workflow Center</h1><p>Lên kế hoạch làm việc với Claude, theo dõi tiến độ và giữ dung lượng để kiểm thử.</p></div>
      <div class="usage-hero-art" aria-hidden="true">${studioIcon('workspace',64)}</div></section>
    <nav class="usage-tabs" aria-label="Điều phối AI">${Object.entries(panes).map(([key,label])=>`<a href="${route(key)}"${active===key?' aria-current="page"':''}>${esc(label)}</a>`).join('')}</nav>
    ${{overview,projects:projectPane,workflow,schedule,analytics,notifications}[active]()}</div>`;
  }
  function snapshotForm(){
    const inputs=key=>{
      const x=get().windows[key].find(row=>row.provider!=='codex');
      return `<fieldset class="usage-fieldset"><legend>${key==='short'?'Cửa sổ '+prefs().shortHours+' giờ':'Cửa sổ tuần'}</legend>${grid(field(key+'Pct','% đã dùng','','number','min="0" max="100" step="0.1" inputmode="decimal"')+
        dateField(key+'Reset','Giờ reset theo Claude',x?.reset&&Date.parse(x.reset)>now()?x.reset:''))}</fieldset>`;
    };
    editForm('Ghi usage Claude','snapshot','',`<p>Giờ nhập theo ${esc(prefs().zone)}. Có thể cập nhật một cửa sổ mỗi lần. Dùng giờ reset đang hiển thị trên tài khoản.</p>
      ${inputs('short')}${inputs('week')}${select('source','Nguồn','manual',[['manual','Tự nhập từ Claude'],['copied','Chép từ Claude và đã kiểm tra'],['estimate','Ước tính cá nhân']])}`);
  }
  function settings(){
    const p=prefs(), bounds=[
      ['shortHours','Độ dài cửa sổ ngắn (giờ)',1,48],['weekHours','Độ dài cửa sổ tuần (giờ)',24,720],
      ['freshness','Usage còn mới trong (phút)',5,1440],['reserve','Dự phòng sửa lỗi (điểm %)',0,90],
      ['low','Hạn mức ngắn thấp dưới (%)',0,99],['weeklyFloor','Cảnh báo tuần từ (%)',0,99],
      ['high','Cân nhắc gần reset khi còn trên (%)',0,100],['near','Gần reset (phút)',1,480],
      ['minutes','Tối đa mỗi phiên (phút)',5,600],['cooldown','Cách hai lần nhắc hệ thống (phút)',5,1440]
    ];
    editForm('Cài đặt điều phối','settings','',field('zone','Múi giờ IANA',p.zone,'text','required maxlength="80"')+
      `<p>Nhập giờ địa phương của bạn. Độ dài cửa sổ dùng để hiển thị. Lịch reset lấy từ giờ thực tế bạn nhập.</p>`+
      grid(bounds.map(([k,l,min,max])=>field(k,l,p[k],'number',`required min="${min}" max="${max}"`)).join(''))+
      grid([['slotStart','Giờ rảnh bắt đầu'],['slotEnd','Kết thúc giờ rảnh'],['quietStart','Giờ yên tĩnh bắt đầu'],['quietEnd','Kết thúc giờ yên tĩnh'],
        ['daily','Báo cáo ngày trước đó'],['weekly','Báo cáo tuần trước (thứ Hai)']].map(([k,l])=>field(k,l,p[k],'time')).join(''))+
      `<fieldset class="usage-fieldset"><legend>Ngày rảnh</legend><div class="usage-checks">${[1,2,3,4,5,6,0].map(x=>check('day'+x,x===0?'CN':'Thứ '+(x+1),p.freeDays.includes(x))).join('')}</div></fieldset>
        <fieldset class="usage-fieldset"><legend>Nhóm thông báo</legend>${check('desktop','Thông báo hệ thống khi mở Lab',p.desktop)}
        <div class="usage-checks">${Object.entries(noticeTypes).map(([k,label])=>check('notify_'+k,label,p.enabled[k])).join('')}</div></fieldset>`);
  }
  function projectForm(id){
    const p=id?project(id):{};
    const linked=id&&api.state().projects.some(x=>x.id===id);
    editForm(id?'Sửa hồ sơ dự án':'Theo dõi dự án','project',id,
      (id?'':select('catalog','Liên kết danh mục','',[['','Tạo hồ sơ riêng'],...api.state().projects.map(x=>[x.id,x.name])]))+
      (linked?`<p>${esc(p.name)} · Dùng tên và repo từ danh mục Projects.</p>`:
      field('name','Tên hồ sơ riêng',p.name||'','text','maxlength="160"')+grid(field('repo','Repository',p.repo,'url')+field('docs','Tài liệu',p.docs,'url')))+
      grid(field('tech','Công nghệ',p.tech,'text','maxlength="400"')+field('stage','Giai đoạn hiện tại',p.stage,'text','maxlength="100"'))+
      dateField('due','Mốc hoàn thành dự án',p.due)+area('objective','Mục tiêu cuối',p.objective)+area('next','Công việc tiếp theo',p.next)+area('risks','Rủi ro / quyết định',p.risks));
  }
  function milestoneForm(id,mid){
    const m=project(id).milestones?.find(x=>x.id===mid)||{};
    editForm('Mốc · '+project(id).name,'milestone',id,field('title','Tên mốc',m.title,'text','required maxlength="160"')+
      dateField('due','Thời hạn',m.due)+check('done','Đã hoàn thành',m.done)+`<input type="hidden" name="milestoneId" value="${esc(mid||'')}">`);
  }
  function taskForm(id,projectId){
    const t=task(id)||{}, p=project(t.projectId||projectId||taskFilter||'');
    const linked=allProjects();
    if(!linked.length) return projectForm('');
    editForm(id?'Sửa task '+id:'Thêm task','task',id,
      field('title','Tên task',t.title,'text','required maxlength="160"')+grid(
        select('projectId','Dự án',t.projectId||projectId||taskFilter||linked[0]?.id,linked.map(x=>[x.id,x.name]))+
        select('status','Trạng thái',t.status||'BACKLOG',stages.map(x=>[x,stageNames[x]]))+
        select('priority','Ưu tiên',t.priority??1,priorityLabels.map((x,i)=>[i,x]))+
        select('template','Loại công việc',t.template||'implement',Object.entries(templates).map(([k,[m,l]])=>[k,m+' · '+l]))+
        field('model','Model khác hoặc để tự chọn',t.model,'text','maxlength="80"')+select('effort','Mức suy luận',t.effort||'Medium',efforts.map(x=>[x,x]))+
        dateField('due','Thời hạn',t.due)+dateField('checkAt','Giờ nhắc kiểm tra',t.checkAt)+
        field('minutes','Dự kiến phút',t.minutes||30,'number','required min="1" max="600"')+
        field('expected','Dự trù usage (điểm %, tùy chọn)',t.expected??'','number','min="0" max="100" step="0.1"')+
        field('value','Giá trị 1–5',t.value||3,'number','required min="1" max="5"')+
        field('risk','Rủi ro 1–5',t.risk||2,'number','required min="1" max="5"'))+
      area('criteria','Tiêu chí nghiệm thu',t.criteria)+area('objective','Mục tiêu',t.objective)+
      `<details class="usage-form-detail"><summary>Dependency, phạm vi và kiểm thử</summary>${grid(
        select('parent','Task cha (cùng dự án)',t.parent||'',[['','Không'],...get().tasks.filter(x=>x.id!==id).map(x=>[x.id,x.id+' · '+x.title])])+
        select('milestone','Mốc của hồ sơ hiện tại',t.milestone||'',[['','Không'],...(p.milestones||[]).map(x=>[x.id,x.title])]))}
        ${field('dependencies','ID dependencies, cách nhau bằng dấu phẩy',t.dependencies?.join(', ')||'','text','list="usage-deps" autocomplete="off"')}
        <datalist id="usage-deps">${get().tasks.filter(x=>x.id!==id).map(x=>`<option value="${esc(x.id)}">${esc(x.title)}</option>`).join('')}</datalist>
        ${area('scope','Phạm vi được sửa',t.scope)}${area('exclusions','Ngoài phạm vi',t.exclusions)}
        ${area('inputs','Đầu vào',t.inputs)}${area('outputs','Đầu ra',t.outputs)}
        ${area('constraints','Ràng buộc',t.constraints)}${area('testing','Yêu cầu kiểm thử',t.testing)}
        ${area('stop','Điều kiện dừng',t.stop)}</details>
      <details class="usage-form-detail"${t.status==='NEEDS_REVIEW'?' open':''}><summary>Kết quả, lỗi và nghiệm thu</summary>${grid(
        select('evidenceState','Nguồn xác nhận',t.evidenceState||'unverified',Object.entries(evidenceLabels))+
        select('test','Kết quả test',t.test||'unknown',Object.entries(testLabels)))}
        ${area('evidence','Bằng chứng test / kiểm tra',t.evidence)}${field('link','Link commit hoặc PR',t.link,'url')}
        ${area('blocker','Vướng mắc',t.blocker)}${area('bug','Lỗi',t.bug)}${area('result','Kết quả quan sát',t.result)}${area('next','Bước tiếp theo',t.next)}
        ${grid(field('repeats','Số lần lỗi tái xuất hiện',t.repeats||0,'number','min="0" max="10000"')+
          field('rework','Số lần làm lại',t.rework||0,'number','min="0" max="10000"'))}</details>`);
  }
  function promptText(t){return t.editedPrompt||makePrompt(project(t.projectId),t,t.dependencies.map(task).filter(Boolean))}
  function promptForm(id){
    const t=task(id);
    if (!t) return;
    const initial=promptText(t);
    api.modal(`<div class="modal-title"><h2 id="modal-title">Prompt · ${esc(t.id)}</h2><button data-action="closeModal" type="button" class="icon-btn" aria-label="Đóng">×</button></div>
      <div class="modal-body"><p>${esc(modelFor(t))} / ${esc(t.effort)} · ${esc(templates[t.template][1])}. Khi đã kiểm tra nội dung, sao chép và dán vào Claude hoặc Claude Code.</p>
      <textarea rows="15" id="usage-prompt-text" maxlength="16000" aria-label="Nội dung prompt">${esc(initial)}</textarea>
      <div class="button-line">${btn('Chép và mở Claude','open-claude','btn-primary',id)}${btn('Sao chép','copy','btn-quiet',id)}${out('Mở Claude Code',claudeLinks.code)}${btn('Lưu bản chỉnh','save-prompt','btn-quiet',id)}${t.editedPrompt?btn('Tạo lại từ task','regen','btn-quiet',id):''}
      ${btn(current()?.taskId===t.id?'Ghi kết quả':'Bắt đầu phiên','session','btn-quiet',id)}</div></div>`);
  }
  function begin(id){
    const t=task(id), c=current();
    if(c?.taskId===id) return finishForm();
    if(c) throw Error('Kết thúc phiên đang chạy trước khi chuyển task.');
    if(!t||!['READY','IN_PROGRESS','TESTING'].includes(t.status)||t.blocker) throw Error('Task cần ở trạng thái Sẵn sàng, Đang làm hoặc Đang kiểm thử và không còn vướng mắc.');
    requireTransition({...t,status:'IN_PROGRESS'},get().tasks);
    editForm('Bắt đầu phiên · '+t.title,'begin',id,grid(field('model','Model thực tế',modelFor(t),'text','required maxlength="80"')+
      select('effort','Mức suy luận thực tế',t.effort,efforts.map(x=>[x,x])))+
      '<p>Lab lấy snapshot còn mới làm mốc đầu phiên. Mở tab Claude không tự bắt đầu phiên.</p>','Bắt đầu phiên');
  }
  function finishForm(){
    const s=current();if(!s)return;
    editForm('Kết thúc & ghi kết quả','finish',s.id,area('result','Kết quả quan sát')+
      grid(select('test','Kết quả test','unknown',Object.entries(testLabels))+
        field('humanMinutes','Phút người dùng can thiệp (tùy chọn)','','number','min="0" max="100000"'))+
      area('bugs','Lỗi mới phát hiện')+area('next','Công việc tiếp theo')+
      check('report','Ghi AI đã báo hoàn thành và chuyển sang NEEDS_REVIEW',false)+
      `<p>Mốc sau lấy từ usage còn mới đã nhập. ${btn('Cập nhật usage trước','snapshot','btn-quiet')}</p>`,'Kết thúc phiên');
  }
  function pushForm(){
    editForm('Kết nối Worker Web Push','push','',`<p>Sau khi Worker được triển khai, nhập URL, VAPID public key và mã kết nối. Mã kết nối chỉ dùng cho yêu cầu hiện tại. Mỗi Worker quản lý một thiết bị.</p>
     ${field('url','URL HTTPS gốc của Worker',pushSettings.url,'url','required maxlength="256"')}${field('vapid','VAPID public key',pushSettings.vapid,'text','maxlength="87" autocomplete="off"')}${field('key','Mã kết nối Worker','','password','required minlength="32" maxlength="200" autocomplete="off"')}
     ${select('pushAction','Thao tác','sync',[['sync','Đăng ký / đồng bộ lịch 7 ngày'],['test','Gửi thông báo thử'],['remove','Gỡ thiết bị']])}
     <p>Đồng bộ lại sau khi đổi deadline, giờ yên tĩnh hoặc snooze. Mở trên Home Screen để gửi thử trên iPhone.</p>`,'Thực hiện');
  }
  function parseDate(value,name){
    const result=value?parseLocal(value,prefs().zone):'';
    if (value&&!result) throw Error(name+' không hợp lệ trong múi giờ đã chọn.');
    return result;
  }
  function put(list,item){
    const i=list.findIndex(row=>row.id===item.id);
    if(i===-1)list.unshift(item);
    else list[i]=item;
  }
  function saveSnapshot(d){
    const pairs=[];
    for(const key of ['short','week']){
      if(d[key+'Pct']==='')continue;
      const reset=parseDate(d[key+'Reset'],'Giờ reset'),remaining=Math.round((100-Number(d[key+'Pct']))*10)/10;
      if(!Number.isFinite(remaining)||remaining<0||remaining>100||Date.parse(reset)<=now()||!reset) throw Error('Kiểm tra % đã dùng và giờ reset phải nằm trong tương lai.');
      pairs.push([key,{id:makeId(),remaining,reset,observed:newStamp(),source:d.source,provider:'claude'}]);
    }
    if(!pairs.length) throw Error('Nhập % đã dùng của ít nhất một cửa sổ.');
    persist(s=>{for(const [key,x] of pairs)s.windows[key].unshift(x)});
  }
  function saveSettings(d){
    if(!d.zone)throw Error('Nhập múi giờ IANA.');
    new Intl.DateTimeFormat('vi',{timeZone:d.zone});
    persist(s=>{
      const p=s.preferences;
      for(const key of Object.keys(d)) if(Object.hasOwn(p,key))p[key]=d[key];
      p.desktop=d.desktop==='on';p.freeDays=[0,1,2,3,4,5,6].filter(x=>d['day'+x]==='on');
      for(const key of Object.keys(noticeTypes))p.enabled[key]=d['notify_'+key]==='on';
    });
  }
  function saveProject(d,id){
    const chosen=id||d.catalog||makeId(), base=api.state().projects.find(p=>p.id===chosen);
    if(!base&&!d.name.trim())throw Error('Nhập tên hồ sơ riêng hoặc chọn dự án hiện có.');
    if([d.repo,d.docs].some(x=>x&&!cleanLink(x)))throw Error('URL dự án phải dùng HTTP hoặc HTTPS.');
    persist(state=>{
      const old=state.projects.find(p=>p.id===chosen);
      put(state.projects,{...old,...d,id:chosen,name:base?.name||d.name,due:parseDate(d.due,'Mốc hoàn thành')});
    });
  }
  function withActivity(task,old){
    if(old?.status===task.status && Number(old?.rework||0)===Number(task.rework||0) &&
        Number(old?.repeats||0)===Number(task.repeats||0))return task;
    return {...task,activity:[{at:task.updated,status:task.status,
      rework:Math.max(0,Number(task.rework||0)-Number(old?.rework||0)),
      repeats:Math.max(0,Number(task.repeats||0)-Number(old?.repeats||0))},...(old?.activity||[])]};
  }
  function saveTask(d,id){
    if(!d.title.trim())throw Error('Nhập tên task.');
    if(d.link&&!cleanLink(d.link))throw Error('Link commit / PR không hợp lệ.');
    if(d.milestone&&!project(d.projectId).milestones?.some(x=>x.id===d.milestone))throw Error('Mốc cần thuộc cùng dự án.');
    const old=task(id), timestamp=newStamp(), key=id||'AI-'+makeId().slice(0,8).toUpperCase();
    const t={...old,...d,id:key, created:old?.created||timestamp, updated:timestamp, effort:d.effort,
      due:parseDate(d.due,'Thời hạn'),checkAt:parseDate(d.checkAt,'Giờ nhắc'),
      readyAt:old?.readyAt||(d.status==='READY'?timestamp:''),doneAt:d.status==='DONE'?old?.doneAt||timestamp:'',
      doneModel:d.status==='DONE'?(old?.doneModel||get().sessions.find(s=>s.taskId===key&&s.end)?.model||''):'',
      dependencies:[...new Set(d.dependencies.split(',').map(x=>x.trim()).filter(Boolean))]};
    if(d.status==='DONE'&&d.blocker)throw Error('Gỡ vướng mắc trước khi nghiệm thu.');
    requireTransition(t,get().tasks);
    persist(s=>put(s.tasks,withActivity(t,old)));
    location.hash=route('workflow',key);
  }
  function finishSession(d){
    const c=current();if(!c)throw Error('Không còn phiên đang mở.');
    const t=task(c.taskId), after=pairNow(get(),now()), end=newStamp();
    persist(s=>{
      put(s.sessions,{...c,...d,id:c.id,end,runningSince:'',activeMs:sessionDuration(c,Date.parse(end)),after});
      if(t)put(s.tasks,withActivity({...t,result:d.result||t.result,bug:d.bugs||t.bug,next:d.next||t.next,test:d.test,
        updated:end,status:d.report&&t.status!=='DONE'?'NEEDS_REVIEW':t.status,evidenceState:d.report&&t.status!=='DONE'?'ai':t.evidenceState},t));
    });
  }
  async function submit(form){
    const d=Object.fromEntries(new FormData(form)), {type,id}=form.dataset;
    try{
      switch(type){
      case 'snapshot':saveSnapshot(d);break;
      case 'settings':saveSettings(d);break;
      case 'project':saveProject(d,id);break;
      case 'task':saveTask(d,id);break;
      case 'milestone':{
        const due=parseDate(d.due,'Thời hạn');
        if(!d.title.trim())throw Error('Nhập tên milestone.');
        persist(s=>{
          const p=s.projects.find(x=>x.id===id)||{id,name:project(id).name,milestones:[]};
          put(p.milestones,{id:d.milestoneId||makeId(),title:d.title,due,done:d.done==='on'});put(s.projects,p);
        });break;
      }
      case 'begin':{
        const t=task(id);
        if(current()||!t)throw Error('Task hoặc phiên đã thay đổi.');
        if(!['READY','IN_PROGRESS','TESTING'].includes(t.status)||t.blocker)throw Error('Task đã thay đổi trạng thái.');
        requireTransition({...t,status:'IN_PROGRESS'},get().tasks);
        const at=newStamp(), before=pairNow(get(),now());
        persist(s=>{
          s.sessions.unshift({id:makeId(),taskId:t.id,projectId:t.projectId,model:d.model,effort:d.effort,start:at,runningSince:at,activeMs:0,before});
          put(s.tasks,withActivity({...t,status:t.status==='TESTING'?'TESTING':'IN_PROGRESS',started:t.started||at,updated:at},t));
        });
        location.hash=route('schedule');break;
      }
      case 'finish':finishSession(d);break;
      case 'push':{
        const button=form.querySelector('button[type=submit]');button.disabled=true;
        try{
          if(d.pushAction==='sync'&&globalThis.Notification?.permission!=='granted'&&pushSupport()==='available'){
            if(await globalThis.Notification.requestPermission()!=='granted')throw Error('Chưa cấp quyền thông báo.');
          }
          const result=await pushAction(d.pushAction,d,get());
          pushSettings={url:d.url,vapid:d.vapid};
          pushMessage=d.pushAction==='sync'?('Worker đã nhận '+result.scheduled+' mốc trong 7 ngày.'):
            d.pushAction==='test'?'Push service đã nhận yêu cầu gửi thử. Kiểm tra trên thiết bị.':'Đã gỡ thiết bị khỏi Worker.';
          api.close();api.render();
        }finally{button.disabled=false;form.elements.key.value=''}
        break;
      }
      }
      api.notify(type==='push'?pushMessage:'Đã lưu thay đổi.');
      void tick(true);
    }catch(e){api.notify(e.message);}
  }
  function markdown(r){
    const lines=['# Báo cáo AI Usage & Workflow','',`Kỳ UTC ${r.from} đến ${r.to}`,`Phạm vi ${r.projectId?project(r.projectId).name:'Tất cả dự án'}`,'',
      `- Phiên ${r.sessions.length}, đã kết thúc ${r.ended}, pass ${r.pass}, fail ${r.fail}.`,
      `- Nghiệm thu ${r.done.length}/${r.attempted} task có trạng thái kết quả. Trung bình phiên ${fmtMin(r.avgMinutes)}. Từ Sẵn sàng đến Hoàn thành ${fmtMin(r.cycleMinutes)}.`,
      `- Làm lại ${r.fixes}, lỗi tái xuất hiện ${r.repeats}, thời gian can thiệp ${fmtMin(r.humanMinutes)} (${r.humanSamples} phiên).`];
    for(const [k,name] of [['short','Cửa sổ ngắn'],['week','Cửa sổ tuần']]){
      const w=r[k];lines.push(`- ${name} · chênh lệch quan sát ${w.delta??'chưa biết'} điểm %, ${w.known} cặp cùng cửa sổ, thiếu ${w.missing}.`);
      for(const x of w.beforeReset)lines.push(`  - ${x.remaining}% quan sát lúc ${x.observed} trước mốc reset ${x.reset}.`);
    }
    lines.push('','## Model','',...Object.entries(r.models).map(([k,v])=>`- ${k} · ${v.sessions} phiên, ${v.done} task nghiệm thu`),
      '','Số liệu quota nguồn tự nhập. Chênh lệch là cấp tài khoản; không suy ra độ tiết kiệm của model.','');
    for(const p of projects().filter(p=>!r.projectId||p.id===r.projectId)){
      lines.push('## '+p.name,'',p.objective||p.description||'Chưa ghi mục tiêu.',
        `- Giai đoạn ${p.stage||'chưa ghi'} · deadline ${time(p.due)} · ưu tiên ${p.next||'chưa ghi'}`,
        `- Rủi ro ${p.risks||'chưa ghi'}`,
        ...(p.milestones||[]).map(m=>`- Mốc ${m.title} · ${m.done?'đã đạt':'đang xử lý'} · ${time(m.due)}`),
        ...r.tasks.filter(t=>t.projectId===p.id).map(t=>`- ${t.id} ${t.title} · ${stageNames[t.status]} · test ${testLabels[t.test]}${t.blocker?' · vướng mắc: '+t.blocker:''}${t.bug?' · lỗi '+t.bug:''}${t.link?' · '+t.link:''}`),'');
    }
    return lines.join('\n');
  }
  function csv(r){
    const label=['project','task','model','effort','start_utc','end_utc','active_minutes','short_before','short_after','short_observed_delta_pp',
      'week_before','week_after','week_observed_delta_pp','test','human_minutes','result','bugs','next'];
    const rows=r.sessions.map(s=>[project(s.projectId).name,s.taskId,s.model,s.effort,s.start,s.end,Math.round(s.activeMs/MIN),
      ...['short','week'].flatMap(k=>[s.before[k]?.remaining,s.after[k]?.remaining,usageDelta(s.before[k],s.after[k])]),
      s.test,s.humanMinutes,s.result,s.bugs,s.next]);
    return '\ufeff'+[label,...rows].map(r=>r.map(csvCell).join(',')).join('\r\n');
  }
  async function testNotice(){
    if(!globalThis.Notification || pushSupport()==='home') throw Error('Thiết bị dùng hộp thư trong Lab. Trên iPhone cần mở bản cài Màn hình chính.');
    const permission=await globalThis.Notification.requestPermission();
    if(permission!=='granted') throw Error('Chưa cấp quyền. Hộp thư trong Lab vẫn hoạt động.');
    if(!(await desktopNotice('Thông báo thử','Personal AI Lab')))throw Error('Hãy giữ Lab ở màn hình trước trong khi gửi thử.');
    persist(s=>{s.preferences.desktop=true});api.notify('Đã gửi thông báo thử cho hệ điều hành.');
  }
  async function handle(action,target){
    const id=target.dataset.id||'';
    try{
      switch(action){
      case 'snapshot':snapshotForm();break;
      case 'settings':settings();break;
      case 'project':projectForm(id);break;
      case 'milestone':milestoneForm(id,target.dataset.extra);break;
      case 'add-task':taskForm('',id);break;
      case 'task':taskForm(id);break;
      case 'prompt':promptForm(id);break;
      case 'open-claude':
        try {await copyAndOpenClaude(document.querySelector('#usage-prompt-text').value);api.notify('Đã sao chép. Dán vào Claude.');}
        catch {await copy(document.querySelector('#usage-prompt-text').value);}
        break;
      case 'copy':await copy(document.querySelector('#usage-prompt-text').value);break;
      case 'save-prompt':{
        const content=document.querySelector('#usage-prompt-text').value;
        persist(s=>{const t=s.tasks.find(x=>x.id===id);t.editedPrompt=content});api.notify('Đã lưu prompt chỉnh sửa.');break;
      }
      case 'regen':persist(s=>{s.tasks.find(x=>x.id===id).editedPrompt=''},false);promptForm(id);break;
      case 'session':begin(id);break;
      case 'finish':finishForm();break;
      case 'timer':{
        const c=current();
        if(c)persist(s=>put(s.sessions,c.runningSince?{...c,runningSince:'',activeMs:sessionDuration(c,now())}:{...c,runningSince:newStamp()}));
        break;
      }
      case 'open-notice':{
        const n=get().inbox.find(x=>x.id===id); if(!n)break;
        persist(s=>{s.inbox.find(x=>x.id===id).seen=newStamp()},false);
        location.hash=n.taskId?route('workflow',n.taskId):route(n.type==='report'?'analytics':'overview');break;
      }
      case 'dismiss':case 'snooze-15':case 'snooze-30':case 'snooze-60':
        persist(s=>{const n=s.inbox.find(x=>x.id===id);if(n){
          if(action==='dismiss') n.dismissed=true;
          else {n.snooze=new Date(now()+Number(action.slice(7))*MIN).toISOString();n.systemAt='';n.seen='';}
        }});break;
      case 'notice-test':await testNotice();break;
      case 'push':pushForm();break;
      case 'calendar':{
        const data=appointmentFile(get(),now());
        if(!data.includes('BEGIN:VEVENT'))throw Error('Chưa có mốc đủ điều kiện trong 7 ngày tới.');
        download(data,'ai-lab-reminders.ics','text/calendar');break;
      }
      case 'backup':downloadJson({format:'personal-ai-lab-backup',data:api.backup()},'personal-ai-lab-backup.json');break;
      case 'csv':download(csv(report()),'ai-usage-sessions.csv','text/csv');break;
      case 'md':download(markdown(report()),'ai-usage-report.md','text/markdown');break;
      case 'report-back':case 'report-next':reportOffset=Math.max(-120,Math.min(0,reportOffset+(action==='report-back'?-1:1)));api.render();break;
      }
    }catch(e){api.notify(e.message)}
  }
  function paint(){
    if(api.active()!=='usage')return;
    const clock=document.querySelector('[data-usage-clock]'), c=current();
    if(clock&&c)clock.textContent=timer(c);
    for(const k of ['short','week']){
      const node=document.querySelector('[data-usage-timing="'+k+'"]');
      if(!node)continue;
      const info=windowInfo(get(),k,now());
      node.textContent=timing(info);
      document.querySelector('[data-usage-status="'+k+'"]').textContent=info.status==='FRESH'&&info.entry.source==='copied'?'Chép từ Claude · còn mới':statusLabels[info.status];
      document.querySelector('[data-usage-percent="'+k+'"]').textContent=info.status==='FRESH'?info.entry.remaining+'%':'—';
      document.querySelector('[data-usage-bar="'+k+'"]').value=info.remaining??0;
    }
  }
  async function tick(force=false){
    if(!api.ready()||document.visibilityState!=='visible'||noticeBusy)return;
    paint();
    if(!force&&now()-lastTick<30e3)return;
    lastTick=now();noticeBusy=true;
    try{
      const items=collectEvents(get(),now());
      if(items.length){
        persist(s=>s.inbox.unshift(...items),false);
        if(api.active()==='usage'&&view()==='notifications'&&!document.querySelector('#modal').open&&!document.activeElement?.closest('.usage-center'))api.render();
      }
      if(api.active()==='usage'&&view()==='overview'){
        const r=recommend(get(),now());
        const mode=document.querySelector('[data-usage-mode]'), rec=document.querySelector('[data-usage-recommendation]');
        if(mode)mode.textContent=modes[r.mode];
        const content=recommendation(r.items[0]);
        if(rec&&rec.dataset.content!==content&&!rec.contains(document.activeElement)){rec.innerHTML=content;rec.dataset.content=content}
      }
      if(!prefs().desktop)return;
      const n=nextDelivery(get(),now());
      if(n&&await desktopNotice('Personal AI Lab',noticeTypes[n.type],n.taskId?route('workflow',n.taskId):route('notifications')))
        persist(s=>{const target=s.inbox.find(x=>x.id===n.id);if(target)target.systemAt=newStamp()},false);
    }catch{}finally{noticeBusy=false;}
  }
  function change(target){
    if(target.id==='usage-task-project')taskFilter=target.value;
    else if(target.id==='usage-period'){period=target.value;reportOffset=0}
    else if(target.id==='usage-report-project')reportProject=target.value;
    else return;
    api.render();
  }
  function start(){
    if(!globalThis.__labTemplate&&globalThis.isSecureContext&&navigator.serviceWorker)
      void navigator.serviceWorker.register('./usage-sw.js').catch(()=>{});
    setInterval(()=>void tick(),1000);
    document.addEventListener('visibilitychange',()=>void tick(true));
    window.addEventListener('focus',()=>void tick(true));
  }
  return {page,handle,submit,change,start,tick};
}
