import {assetUrl} from './assets.js';
import {esc,button,link,attrs} from './ui.js';
import {quarantineKey} from './store.js';
import {studioIcon} from './studio.js';
import {
  activityGroups, agendaFor, calendarMin, calendarMax, compactDate, currentAndNext, dayAt, dayMinutes, durationLabel,
  longDay, occurrenceId, overlappingIds, repeatOptions, shortDay, stageLabels, timeAt, weekOf
} from './calendar.js';
import {modes, reading, shortDuration, weekFocus} from './focus.js';

const sections = [
  ['today','Hôm nay','sun'], ['calendar','Lịch','calendar'], ['focus','Tập trung','clock'], ['library','Kho làm việc','folder']
];
const weekdays=['T2','T3','T4','T5','T6','T7','CN'];
const weekdaysFull=['Thứ Hai','Thứ Ba','Thứ Tư','Thứ Năm','Thứ Sáu','Thứ Bảy','Chủ nhật'];
const icon = (name,size=17) => studioIcon(name,size);
const action = (label, command, opts='') => button(label, 'planner:'+command, opts);
const actionId = id => attrs(id);
function iconAction(label, command, name, data='') {
  return `<button class="btn planner-icon" type="button" data-action="planner:${command}" aria-label="${esc(label)}" title="${esc(label)}" ${data}>${icon(name,17)}</button>`;
}
function mainAction(label, command, glyph, data='') {
  return `<button class="btn btn-primary" type="button" data-action="planner:${command}" ${data}>${icon(glyph,17)}${esc(label)}</button>`;
}

const unreadableCopy = () => {try {return !!globalThis.localStorage?.getItem(quarantineKey);} catch {return false;}};

export const workspaceHref = view => view==='today'?'#/workspace':'#/workspace?view='+view;
export function workspaceViewFor(hash) {
  const view = new globalThis.URLSearchParams(hash.split('?')[1] || '').get('view');
  return sections.some(([id])=>id===view) ? view : 'today';
}
function sectionLink(view,label,look='btn btn-quiet') {
  return `<a class="${look}" href="${workspaceHref(view)}">${label}</a>`;
}

function groupTag(category) {
  return `<span class="planner-group" data-category="${category}"><i></i>${esc(activityGroups[category])}</span>`;
}
function mascotClock(now) {
  return `<div class="planner-wall-clock"><time data-local-clock datetime="${timeAt(now)}">${timeAt(now)}</time><small>Giờ Việt Nam · UTC+7</small></div>`;
}

function hero(view, now, selectedDay) {
  return `<section class="planner-hero" aria-labelledby="workspace-heading">
    <div class="planner-hero-copy"><p class="planner-date-line">${icon('calendar',16)} <time data-local-date datetime="${dayAt(now)}"><span data-date-full>${esc(longDay(dayAt(now)))}</span><span data-date-compact>${esc(compactDate(dayAt(now)))}</span></time></p>
      <h1 id="workspace-heading">Workspace</h1>
      <p>Lịch cá nhân, công việc và thời gian tập trung.</p>
      <div class="button-line">${mainAction('Thêm hoạt động','add','plus','data-day="'+esc(view==='calendar'?selectedDay:dayAt(now))+'"')}
        ${view!=='focus'?sectionLink('focus',icon('clock',16)+' Tập trung'):''}</div>
    </div>${mascotClock(now)}
  </section>`;
}

function sectionNav(view) {
  return `<nav class="planner-nav" aria-label="Mục Workspace">${sections.map(([id,name,glyph])=>
    `<a href="${workspaceHref(id)}" ${view===id?'aria-current="page"':''}${id==='library'?' aria-label="Kho làm việc"':''}>${icon(glyph,18)}
      ${id==='library'?'<span class="planner-library-full">Kho làm việc</span><span class="planner-library-short" aria-hidden="true">Kho</span>':'<span>'+name+'</span>'}</a>`).join('')}</nav>`;
}

export function nowAndNext(state, now) {
  const {current,next}=currentAndNext(state.tasks,now);
  if (!current && !next) {
    return `<div class="planner-up-next"><span class="planner-up-icon">${icon('clock',20)}</span>
      <div><b>Chưa có hoạt động theo giờ trong 7 ngày tới</b><p>Thêm khung giờ để xem việc tiếp theo tại đây.</p></div></div>`;
  }
  const item=current||next;
  const when=item.date===dayAt(now)?timeAt(item.start):shortDay(item.date)+' · '+timeAt(item.start);
  return `<div class="planner-up-next" data-category="${item.task.schedule.category}"><span class="planner-up-icon">${icon('clock',20)}</span>
    <div><p class="planner-kicker">${current?'Đang diễn ra':'Sắp tới'} · ${current?'đến '+timeAt(item.end):when}</p>
      <button class="text-btn planner-up-title" type="button" data-action="planner:edit" ${actionId(item.task.id)}>${esc(item.task.title)}</button>
      ${current && next?`<p>Tiếp theo ${esc(next.date===dayAt(now)?timeAt(next.start):shortDay(next.date)+' '+timeAt(next.start))} · ${esc(next.task.title)}</p>`:''}</div></div>`;
}

function entryRow(item, day, now, projects, conflicts) {
  const {task, allDay, start, end, done} = item;
  const schedule=task.schedule, date=esc(item.date), id=actionId(task.id);
  const project=projects.get(task.projectId);
  const isCurrent=!done && !allDay && start<=now && now<end;
  const completion=done?'Mở lại':'Hoàn thành';
  const labelTime=allDay ? 'Cả ngày' : `${item.date!==day?'00:00':timeAt(start)} – ${timeAt(end)}${dayAt(end)>day?' (+1)':''}`;
  const spansDay=!allDay && item.date!==day;
  const completionAction=task.stage==='done'&&schedule.repeat!=='none' ?
    action('Sửa chuỗi','edit',id) :
    `<button class="planner-check" type="button" data-action="planner:complete" ${id} data-day="${date}" aria-label="${completion}: ${esc(task.title)}" aria-pressed="${done}" title="${completion}">${icon('check',16)}</button>`;
  return `<li class="planner-event" data-category="${schedule.category}" data-done="${done}" ${!done&&!allDay?`data-event-span="${start}/${end}"` : ''} ${isCurrent?'data-current="true"':''}>
      <div class="planner-event-when"><b>${labelTime}</b><span>${spansDay?'Từ hôm trước':allDay?'Giờ linh hoạt':durationLabel(schedule.minutes)}</span></div>
      <div class="planner-event-copy"><button class="text-btn planner-event-name" type="button" data-action="planner:edit" ${id}>${esc(task.title)}</button>
        <div class="planner-event-meta">${groupTag(schedule.category)} ${schedule.repeat!=='none'?`<span title="${esc(repeatOptions[schedule.repeat])}">${icon('repeat',13)} ${repeatOptions[schedule.repeat]}</span>`:''}
          ${project?`<span>${esc(project.name)}</span>`:''}${task.sourceUrl?link(task.sourceUrl,'Mở nguồn'):''}
          ${conflicts.has(occurrenceId(item))?'<span class="planner-conflict">Trùng giờ</span>':''}</div>
      </div>
      <div class="planner-event-tools">${!done?iconAction('Tập trung: '+task.title,'focusTask','play',id):''}${completionAction}</div>
    </li>`;
}

function agenda(state, day, now, items, preview = false) {
  if (!items.length) return `<div class="planner-empty">${icon('calendar',26)}<p>Chưa có hoạt động trong ngày này.</p></div>`;
  const projects=new Map(state.projects.map(project=>[project.id,project]));
  const conflicts=overlappingIds(items), shown=preview?items.slice(0,8):items;
  return `<ul class="planner-events">${shown.map(item=>entryRow(item,day,now,projects,conflicts)).join('')}</ul>
    ${shown.length<items.length?action('Xem đầy đủ lịch hôm nay','calendarToday'):''}`;
}

function summaryStats(items, day) {
  return `<div class="planner-day-stats"><div><strong>${items.length}</strong><span>Hoạt động</span></div>
    <div><strong>${items.filter(item=>item.done).length}/${items.length}</strong><span>Hoàn thành</span></div>
    <div><strong>${durationLabel(dayMinutes(items,day))}</strong><span>Đã lên lịch</span></div></div>`;
}

function weekChart(state, today) {
  const focus=weekFocus(state.planner.sessions,today), peak=Math.max(...Object.values(focus.totals),1);
  return `<section class="panel planner-insights">
    <div class="planner-section-head"><h2>Nhịp tập trung</h2><small>Tuần này</small></div>
    <p class="planner-focus-total">${shortDuration(focus.sum)}</p><p class="planner-muted">${focus.count} phiên · Hôm nay ${shortDuration(focus.today)}</p>
    <div class="planner-chart" role="group" aria-label="Thời gian tập trung theo ngày kết thúc phiên">
      ${focus.days.map((day,i)=>{
        const ms=focus.totals[day], description=weekdaysFull[i]+', '+shortDay(day)+': '+shortDuration(ms);
        return `<div class="planner-chart-column" data-today="${day===today}" title="${esc(description)}" role="img" aria-label="${esc(description)}">
          <div class="planner-track"><div style="--bar:${Math.round(ms/peak*100)}%" data-empty="${ms===0}"></div></div><span aria-hidden="true">${weekdays[i]}</span></div>`;
      }).join('')}
    </div>
  </section>`;
}

function quickTasks(state) {
  const tasks=state.tasks.filter(task=>!task.schedule?.date && task.stage!=='done');
  return `<section class="panel planner-quick">
    <div class="planner-section-head"><h2>Chưa xếp lịch</h2><small>${tasks.length}</small></div>
    <form id="planner-quick-form"><label for="planner-quick-title" class="planner-sr">Việc cần làm</label>
      <input id="planner-quick-title" name="title" placeholder="Ghi nhanh một việc…" maxlength="160" required><button class="btn btn-primary" aria-label="Ghi việc" title="Ghi việc">${icon('plus',19)}</button></form>
    ${tasks.length?`<ul class="planner-quick-list">${tasks.slice(0,5).map(task=>`<li><span>${esc(task.title)}</span>${action('Xếp lịch','assign',actionId(task.id))}</li>`).join('')}</ul>`:''}
    ${tasks.length>5?sectionLink('library','Xem tất cả việc'):''}
  </section>`;
}

function todayPane(state, now) {
  const today=dayAt(now), items=agendaFor(state.tasks,today);
  return `<div class="planner-layout">
    <section class="panel planner-agenda">
      <div class="planner-section-head"><h2>Lịch hôm nay</h2>${action('Xem tuần','calendarToday')}</div>
      <div id="planner-up-next">${nowAndNext(state,now)}</div>${summaryStats(items,today)}
      ${agenda(state,today,now,items,true)}
    </section><aside class="planner-aside">${weekChart(state,today)}${quickTasks(state)}</aside></div>`;
}

function calendarPane(state, now, day, category) {
  const today=dayAt(now), days=weekOf(day), items=agendaFor(state.tasks,day,category);
  const thisWeek=day>=weekOf(today)[0] && day<=weekOf(today)[6];
  const pack=days.map(date=>agendaFor(state.tasks,date,category));
  const canExport=pack.some(entries=>entries.some(item=>!item.done));
  return `<section class="panel planner-calendar">
    <div class="planner-section-head planner-week-head"><div><p class="planner-kicker">Lịch tuần${thisWeek?' hiện tại':''}</p>
      <h2><time datetime="${days[0]}">${shortDay(days[0])}</time> – <time datetime="${days[6]}">${shortDay(days[6])}/${days[6].slice(0,4)}</time></h2></div>
      <div class="planner-week-control">
        ${iconAction('Tuần trước','weekBack','previous')}
        ${action('Hôm nay','goToday')}
        ${iconAction('Tuần sau','weekNext','chevron')}
      </div></div>
      <div class="planner-week" role="group" aria-label="Chọn ngày trong tuần">
        ${days.map((date,index)=>{
          const entries=pack[index], count=entries.length, groups=[...new Set(entries.map(item=>item.task.schedule.category))].slice(0,3);
          const label=longDay(date)+(date===today?', hôm nay':'')+(count?', '+count+' hoạt động':'');
          return `<button type="button" data-action="planner:day" data-day="${date}" aria-pressed="${date===day}" data-today="${date===today}" aria-label="${esc(label)}" ${date<calendarMin||date>calendarMax?'disabled':''}>
            <span class="planner-weekday">${weekdays[index]}</span><span class="planner-date-num">${Number(date.slice(-2))}</span>
            <span class="planner-day-dots" aria-hidden="true">${groups.map(g=>`<i data-category="${g}"></i>`).join('')}${count>3?`<span>${count}</span>`:''}</span>
          </button>`;
        }).join('')}
      </div>
      <div class="planner-calendar-tools">
        <label>Đến ngày<input id="planner-date" type="date" min="${calendarMin}" max="${calendarMax}" value="${day}"></label>
        <label>Nhóm hoạt động<select id="planner-category"><option value="all">Tất cả</option>${Object.entries(activityGroups).map(([key,name])=>`<option value="${key}" ${key===category?'selected':''}>${name}</option>`).join('')}</select></label>
        ${action(icon('download',16)+' Tải lịch tuần (.ics)','exportCalendar',canExport?'':'disabled')}
      </div>
    </section>
    <section class="panel planner-agenda">
      <div class="planner-section-head"><div><h2>${esc(longDay(day))}</h2><p class="planner-muted">${items.length} hoạt động · ${durationLabel(dayMinutes(items,day))} đã lên lịch</p></div>
        ${mainAction('Thêm vào ngày này','add','plus','data-day="'+day+'"')}</div>
      ${agenda(state,day,now,items)}${canExport?'<p class="planner-calendar-help">File .ics chứa các việc chưa hoàn thành trong tuần theo bộ lọc. Nhập vào Apple Calendar hoặc Google Calendar để dùng thông báo trên điện thoại.</p>':''}
    </section>`;
}

function focusPane(state, now, noiseActive) {
  const {timer,settings}=state.planner, tick=reading(timer,now);
  const task=state.tasks.find(item=>item.id===timer.taskId);
  const ready=timer.status==='ready', isBreak=timer.mode==='break', running=timer.status==='running';
  const selected=timer.title || task?.title || '';
  const known=state.tasks.filter(item=>item.stage!=='done'||item.id===timer.taskId);
  const stateTitle=running?'Đang chạy':timer.status==='paused'?'Đang tạm dừng':isBreak?'Sẵn sàng nghỉ':'Sẵn sàng';
  const minutes=timer.goal/60_000;
  return `<div class="planner-layout planner-focus-layout"><section class="panel planner-focus-panel">
      <div class="planner-section-head"><h2>Đồng hồ tập trung</h2>${action(icon('sliders',16)+' Cài đặt','settings')}</div>
      <div class="planner-modes" role="group" aria-label="Chế độ đồng hồ">${Object.entries(modes).map(([mode,label])=>
        `<button type="button" data-action="planner:mode" data-mode="${mode}" aria-pressed="${timer.mode===mode}" ${ready?'':'disabled'}>${label}</button>`).join('')}</div>
      <div class="planner-dial" style="--progress:${tick.ratio*100}%" data-mode="${timer.mode}" data-running="${running}">
        <div class="planner-dial-face"><small>${esc(stateTitle)}</small><span role="timer" aria-label="Thời gian phiên" id="focus-clock">${tick.text}</span>
          <span>${timer.mode==='stopwatch'?'Thời gian đã làm':durationLabel(minutes)+(isBreak?' nghỉ':' tập trung')}</span></div></div>
      ${isBreak?'':ready?`<label class="planner-focus-task">Gắn với công việc<select id="planner-focus-task"><option value="">Tập trung tự do</option>
        ${known.map(item=>`<option value="${esc(item.id)}" ${item.id===timer.taskId?'selected':''}>${esc(item.title)}</option>`).join('')}</select></label>`:
        `<p class="planner-focus-label">${selected?esc(selected):'Tập trung tự do'}</p>`}
      <div class="planner-timer-controls">
        ${mainAction(running?'Tạm dừng':ready?'Bắt đầu':'Tiếp tục','toggle',running?'pause':'play','id="focus-toggle"')}
        ${ready?'':action(isBreak?'Kết thúc nghỉ':'Lưu phiên','saveSession')}
      </div>
      <div class="planner-timer-options">
        ${action(noiseActive?'White noise: bật':'White noise: tắt','noise','id="noise-button" aria-pressed="'+noiseActive+'"')}
        ${ready?'':action('Đặt lại','reset')}
      </div>
      <p class="planner-calendar-help">Pomodoro ${settings.workMinutes} / ${settings.breakMinutes} phút. Khi quay lại Lab, đồng hồ cập nhật theo thời gian thực. Âm thanh cần trình duyệt đang cho phép phát.</p>
    </section><aside class="planner-aside">${weekChart(state,dayAt(now))}${sessionList(state)}</aside></div>`;
}

function sessionList(state) {
  const sessions=state.planner.sessions;
  return `<section class="panel planner-sessions">
    <div class="planner-section-head"><h2>Lịch sử tập trung</h2>${action('Ghi phiên','manual')}</div>
    ${sessions.length?`<ul>${sessions.slice(0,30).map(session=>`<li>
      <div><b>${esc(session.title||modes[session.mode]||'Ghi thủ công')}</b><small>${shortDay(dayAt(session.end))} · ${timeAt(session.end)} · ${esc(activityGroups[session.category])}</small></div>
      <div><strong>${shortDuration(session.ms)}</strong>${iconAction('Chi tiết phiên: '+(session.title||shortDay(dayAt(session.end))),'session','more',actionId(session.id))}</div>
    </li>`).join('')}</ul>${sessions.length>30?`<p class="planner-muted">30 phiên gần nhất · ${sessions.length} phiên trong bản sao lưu</p>`:''}`:
    '<p class="planner-muted">Phiên đã lưu sẽ hiển thị ở đây.</p>'}
  </section>`;
}

function taskBoard(state) {
  return `<section class="panel">
    <div class="panel-head"><h2>Bảng công việc</h2>${action('+ Công việc','addTask')}</div>
    <div class="task-board">${Object.entries(stageLabels).map(([key,label])=>`<section><h3>${label}</h3>
      ${state.tasks.filter(task=>task.stage===key).map(task=>`<article class="task-item">
        <b>${esc(task.title)}</b><p>${esc(task.detail||'')}</p>
        ${task.schedule?.date?`<p class="planner-board-date">${esc(shortDay(task.schedule.date))} ${esc(task.schedule.time||'')} · ${esc(repeatOptions[task.schedule.repeat])}</p>`:''}
        <div class="planner-board-controls"><select data-task="${esc(task.id)}" aria-label="Trạng thái ${esc(task.title)}">
          ${Object.entries(stageLabels).map(([val,name])=>`<option value="${val}" ${val===task.stage?'selected':''}>${name}</option>`).join('')}</select>
          ${action('Sửa','edit',actionId(task.id))}</div>
      </article>`).join('')||'<p class="empty">Chưa có công việc.</p>'}</section>`).join('')}</div>
  </section>`;
}

function resources(state) {
  return `<div class="two-col">
      <section class="panel"><div class="panel-head"><h2>Prompt library</h2>${button('+ Prompt','promptForm')}</div>
        ${state.prompts.map(prompt=>`<div class="prompt-row"><div><strong>${esc(prompt.title)}</strong><small>${esc(prompt.text.slice(0,100))}</small>
          <small>${prompt.tests.length?prompt.tests.filter(test=>test.pass).length+'/'+prompt.tests.length+' đạt theo đánh giá thủ công':'Chưa đánh giá'}</small></div>
          <div class="button-line">${button('Dùng','useSavedPrompt',attrs(prompt.id))}${button('Sửa','promptForm',attrs(prompt.id))}</div></div>`).join('')||
          '<p class="empty">Lưu prompt, failure cases và nhận xét sau khi thử trong Claude.</p>'}
        ${button('Thêm prompt mẫu','starterPrompts')}
      </section>
      <section class="panel"><div class="panel-head"><h2>Tài liệu & kết quả nghiên cứu</h2>${button('+ Tài liệu','document')}</div>
        ${state.documents.map(doc=>`<div class="source-row"><div><b>${esc(doc.title)}</b><small>${esc(doc.text.slice(0,100))}</small></div>${button('Mở','document',attrs(doc.id))}</div>`).join('')||'<p class="empty">Dán câu trả lời hoặc Markdown từ Claude để tiếp tục lần sau.</p>'}
      </section></div>
    <section class="panel"><div class="panel-head"><h2>Đọc sau · ${state.saved.length}</h2></div>
      ${state.saved.map(item=>`<div class="source-row"><div>${link(item.url,item.title)}<small>${esc(state.projects.find(project=>project.id===item.projectId)?.name||'Chưa gắn project')}</small></div><div class="button-line">${action('Xếp lịch đọc','readLater',actionId(item.id))}${button('Gỡ','removeSaved',attrs(item.id))}</div></div>`).join('')||'<p class="empty">Lưu bài từ Tech Radar.</p>'}</section>`;
}

function libraryPane(state) {
  return `<section class="panel planner-notes"><div class="panel-head"><div><h2>Ghi chú nhanh</h2><small>Tự động lưu trên máy</small></div>${button('Chuẩn bị context','workspaceContext')}</div>
    <textarea id="notes" rows="5" aria-label="Ghi chú cá nhân" placeholder="Hôm nay cần tiếp tục từ đâu?">${esc(state.notes)}</textarea></section>
    ${taskBoard(state)}${resources(state)}
    <section class="panel"><h2>Sao lưu & triển khai</h2>
      <div class="button-line">${button('Tải index.html','portable')}${button('Xuất JSON','export')}${button('Nhập JSON v1 / v2 / v3','import')}
        ${button('Khôi phục trước lần nhập/xóa','restoreBackup')}${button('Xuất cấu hình nguồn','exportSources')}${state.legacy?button('Xuất nguyên dữ liệu cũ','exportLegacy'):''}${unreadableCopy()?button('Tải bản lưu bị lỗi','exportUnreadable'):''}</div>
      <p class="help-text">Lịch, phiên tập trung và dữ liệu cá nhân lưu trên trình duyệt. Dùng JSON để sao lưu và chuyển sang thiết bị khác.</p>
      <div class="button-line">${['DEPLOYMENT','AI_INCOME_RESEARCH','AUDIT','QA','PRIVATE_GITHUB'].map(name=>
        `<a class="text-link" href="${esc(assetUrl('./docs/'+name+'.md'))}" target="_blank" rel="noopener noreferrer">${name.replaceAll('_',' ')}</a>`).join('')}</div>
      <p class="help-text">Trên iPhone, bạn có thể đưa file HTML lên Netlify Drop. <a class="text-link" href="https://app.netlify.com/drop" target="_blank" rel="noopener noreferrer">Mở Netlify Drop</a></p>
    </section>`;
}

export function workspacePage(state, {view='today',now=Date.now(),day=dayAt(now),category='all',noiseActive=false} = {}) {
  const panes = {
    today:()=>todayPane(state,now), calendar:()=>calendarPane(state,now,day,category),
    focus:()=>focusPane(state,now,noiseActive), library:()=>libraryPane(state)
  };
  return `<div class="planner-page">${hero(view,now,day)}${sectionNav(view)}${panes[view]()}</div>`;
}

export function focusDock(timer, now) {
  if (timer.status==='ready') return '';
  const message=timer.status==='paused'?'Phiên đang tạm dừng':modes[timer.mode];
  return `<a href="${workspaceHref('focus')}" class="planner-dock" aria-label="Mở đồng hồ tập trung">
    <span class="planner-dock-icon">${icon(timer.status==='paused'?'pause':'clock',17)}</span>
    <span>${esc(message)} <strong data-dock-clock>${reading(timer,now).text}</strong></span>${icon('chevron',15)}
  </a>`;
}
