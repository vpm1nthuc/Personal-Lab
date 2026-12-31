import {cleanLink, makeId} from '../app/store.js';
import {esc,button} from '../app/ui.js';
import {
  activityGroups, agendaFor, calendarMax, calendarMin, changeCompletion, compactDate, dayAt, isDay, isClock,
  longDay, minuteMs, normalizeSchedule, occurrenceId, repeatOptions, shiftDay,
  stageLabels, timeAt, timeOn, toICalendar, weekOf
} from './calendar.js';
import {addSession, finishTimer, focusSettings, legacyTimer, modes, pauseTimer, reading,
  readyTimer, shortDuration, startTimer} from './focus.js';
import {focusDock, nowAndNext, workspaceHref, workspacePage, workspaceViewFor} from './workspace.js';

const legacyKey = 'lab-v3-focus';
const reminderKey = 'lab-v3-planner-reminders';
const input = (name,label,value,attributes='') =>
  `<label class="form-field"><span>${label}</span><input name="${name}" value="${esc(value)}" ${attributes}></label>`;
const select = (name,label,value,items) =>
  `<label class="form-field"><span>${label}</span><select name="${name}">${items.map(([key,text])=>
    `<option value="${esc(key)}" ${String(value)===String(key)?'selected':''}>${esc(text)}</option>`).join('')}</select></label>`;
const action = (label,command,data='') => button(label,'planner:'+command,data);
const notes = (text,max) => `<label class="form-field"><span>Ghi chú hoặc kết quả mong muốn</span>
  <textarea name="detail" maxlength="${max}" rows="3">${esc(text)}</textarea></label>`;
const reminderChoices = [['','Không nhắc'],[0,'Đúng giờ'],[5,'Trước 5 phút'],[10,'Trước 10 phút'],
  [15,'Trước 15 phút'],[30,'Trước 30 phút'],[60,'Trước 1 giờ']];
const dateAttrs = `type="date" min="${calendarMin}" max="${calendarMax}"`;

function downloadCalendar(content, name) {
  const href=URL.createObjectURL(new Blob([content],{type:'text/calendar;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=href; link.download=name;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(href),60_000);
}

export function createWorkspace(app) {
  let selectedDay='', category='all', audio=null, noiseNodes=[], minuteStamp=-1, renderedDay='';
  let lastTimerFailure=0;
  const seenReminders=new Set();
  const state = () => app.state();
  const view = () => workspaceViewFor(location.hash);
  const findTask = id => state().tasks.find(task=>task.id===id);
  const getDay = now => selectedDay || dayAt(now);

  function update(edit, parts = ['planner']) {
    const current=state(), before=Object.fromEntries(parts.map(key=>[key,current[key]]));
    for (const key of parts) current[key]=globalThis.structuredClone(current[key]);
    try {
      edit(current);
      if (!app.save()) throw Error('Chưa lưu thay đổi. Kiểm tra dung lượng hoặc quyền lưu của trình duyệt.');
    } catch (error) {
      Object.assign(current,before);
      throw error;
    }
  }

  function rerender(keepFocus = '') {
    if (app.active()!=='workspace' && !document.querySelector('.planner-dock') && state().planner.timer.status==='ready') return;
    app.render();
    if (keepFocus) document.querySelector(keepFocus)?.focus({preventScroll:true});
  }

  function notifyError(error) {
    const dialog=document.querySelector('#modal[open] form[id^="planner-"]');
    const errorLine=dialog?.querySelector('[data-planner-error]');
    if (errorLine) {
      errorLine.textContent=error.message;
      errorLine.hidden=false;
    } else app.notify(error.message);
  }

  function form(title, body, id, text='Lưu') {
    app.form(title, body+'<p class="planner-form-error" data-planner-error role="alert" hidden></p>',id,text);
    return document.getElementById(id);
  }

  function taskDialog(id='', requestedDay='', preset={}) {
    const task=findTask(id)||preset;
    const value=normalizeSchedule(task.schedule), day=requestedDay||value.date;
    const defaultDate=day?'': ' · có thể xếp lịch sau';
    const details=task?.detail||'';
    const first=input('title','Tên hoạt động',task?.title||'',`required maxlength="${Math.max(160,task.title?.length||0)}"
      placeholder="Ví dụ: Đọc paper cho WakeGuard"`);
    const rows=`<div class="form-grid">${select('category','Nhóm hoạt động',value.category,Object.entries(activityGroups))}
      ${select('projectId','Dự án liên quan',task?.projectId||'',[['','Không gắn dự án'],...state().projects
        .filter(project=>project.entryType!=='game').map(project=>[project.id,project.name])])}</div>
      <div class="form-grid">${input('date','Ngày',day,dateAttrs)}${input('time','Giờ bắt đầu',value.time,'type="time"')}</div>
      <p class="help-text">Các mốc giờ theo Việt Nam. Để trống giờ để xếp việc cả ngày${defaultDate}.</p>
      <div class="form-grid planner-timed">${input('minutes','Thời lượng (phút)',value.minutes||30,'type="number" min="1" max="1440" step="1"')}
        ${select('reminder','Nhắc trong Lab',value.reminder??'',reminderChoices)}</div>
      <div class="form-grid">${select('repeat','Lặp lại',value.repeat,Object.entries(repeatOptions))}
        <div class="planner-repeat-until">${input('until','Lặp đến ngày (tùy chọn)',value.until,dateAttrs)}</div></div>
      <p class="help-text planner-repeat-help" hidden>Lưu chỉnh sửa cho cả chuỗi. Bạn có thể hoàn thành riêng từng ngày trong lịch.</p>
      ${select('stage','Trạng thái công việc',task?.stage||'todo',Object.entries(stageLabels))}
      ${notes(details,Math.max(2000,details.length))}
      ${input('sourceUrl','Liên kết nguồn (tùy chọn)',task.sourceUrl||'','type="url" maxlength="2000" placeholder="https://…"')}`;
    const remove=id ? `<div class="button-line">${action('Xóa hoạt động','delete',`data-id="${esc(id)}"`)}</div>` : '';
    const editor=form(id?'Sửa hoạt động':'Thêm hoạt động',first+rows+remove,'planner-activity-form','Lưu hoạt động');
    editor.dataset.id=id;
    syncActivityControls(editor);
  }

  function syncActivityControls(editor) {
    const {date,time,minutes,reminder,repeat,until}=editor.elements;
    minutes.disabled=!time.value;
    reminder.disabled=!time.value;
    until.disabled=repeat.value==='none';
    until.min=date.value||calendarMin;
    editor.querySelector('.planner-repeat-until').hidden=until.disabled;
    editor.querySelector('.planner-repeat-help').hidden=until.disabled;
  }

  function saveActivity(editor, data) {
    const title=data.title.trim();
    if (!title) throw Error('Nhập tên hoạt động.');
    const id=editor.dataset.id, previous=findTask(id), now=Date.now();
    const sourceUrl=cleanLink(data.sourceUrl);
    if (data.sourceUrl && !sourceUrl) throw Error('Liên kết nguồn cần dùng HTTPS hoặc HTTP.');
    if (id && !previous) throw Error('Hoạt động đã được xóa trên tab khác.');
    const schedule=normalizeSchedule({
      date:data.date,time:data.time,repeat:data.repeat,category:data.category,until:data.until||'',
      minutes:data.time?Number(data.minutes):0,reminder:data.time && data.reminder!==''?Number(data.reminder):null,
      doneDates:previous?.schedule?.repeat!=='none' ? previous?.schedule?.doneDates : []
    });
    if (!Object.hasOwn(stageLabels,data.stage)) throw Error('Trạng thái công việc không hợp lệ.');
    update(current=>{
      const task={...previous,id:id||makeId(),title,stage:data.stage,schedule,
        detail:data.detail.trim(),sourceUrl,projectId:data.projectId||'',updatedAt:new Date(now).toISOString()};
      if (previous) current.tasks[current.tasks.findIndex(item=>item.id===id)]=task;
      else current.tasks.unshift(task);
    },['tasks']);
    if (view()==='calendar' && schedule.date && schedule.date!==previous?.schedule?.date) selectedDay=schedule.date;
    app.close();rerender();app.notify('Đã lưu hoạt động.');
  }

  function saveQuick(title) {
    const value=title.trim();
    if (!value) throw Error('Nhập việc cần ghi.');
    update(current=>current.tasks.unshift({id:makeId(),title:value,detail:'',stage:'todo',schedule:normalizeSchedule()}),['tasks']);
    rerender('#planner-quick-title');app.notify('Đã thêm vào mục Chưa xếp lịch.');
  }

  function changeStage(id,stage) {
    if (!findTask(id) || !Object.hasOwn(stageLabels,stage)) return;
    update(current=>{current.tasks.find(task=>task.id===id).stage=stage;},['tasks']);
    rerender();
  }

  function toggleCompletion(id, day, wasDone) {
    if (!findTask(id)) return;
    update(current=>{
      const task=current.tasks.find(item=>item.id===id);
      if (!changeCompletion(task,day,!wasDone)) throw Error('Lần này đã thay đổi. Mở lịch để kiểm tra.');
    },['tasks']);
    const escape=globalThis.CSS.escape;
    rerender(`[data-action="planner:complete"][data-id="${escape(id)}"][data-day="${escape(day)}"]`);
    app.notify(wasDone?'Đã mở lại hoạt động.':'Đã đánh dấu hoàn thành.');
  }

  function deleteActivity(id) {
    if (!findTask(id) || !window.confirm('Xóa hoạt động và các lần lặp khỏi lịch? Có thể khôi phục từ Kho làm việc.')) return;
    app.recovery();
    update(current=>{current.tasks=current.tasks.filter(task=>task.id!==id);},['tasks']);
    app.close();rerender();app.notify('Đã xóa hoạt động.');
  }

  function activateAudio() {
    try {
      const Context=window.AudioContext||window.webkitAudioContext;
      if (!Context) return null;
      audio??=new Context();
      if (audio.state==='suspended') void audio.resume().catch(()=>{});
      return audio;
    } catch { return null; }
  }

  function chime() {
    if (!state().planner.settings.sounds || !audio || audio.state!=='running' || document.hidden) return;
    const t=audio.currentTime;
    [659,880,1046].forEach((frequency,index)=>{
      const osc=audio.createOscillator(), volume=audio.createGain(), start=t+index*.13;
      osc.type='sine'; osc.frequency.value=frequency;
      volume.gain.setValueAtTime(.0001,start);
      volume.gain.exponentialRampToValueAtTime(.065,start+.018);
      volume.gain.exponentialRampToValueAtTime(.0001,start+.45);
      osc.connect(volume).connect(audio.destination);
      osc.start(start);osc.stop(start+.46);
      osc.onended=()=>{osc.disconnect();volume.disconnect();};
    });
  }

  function toggleNoise() {
    if (noiseNodes.length) {
      const [source,gain]=noiseNodes;
      source.stop();source.disconnect();gain.disconnect();
      noiseNodes=[];
    } else {
      const context=activateAudio();
      if (!context) throw Error('Trình duyệt chưa hỗ trợ âm thanh trong Lab.');
      const buffer=context.createBuffer(1,context.sampleRate*2,context.sampleRate);
      const waveform=buffer.getChannelData(0);
      for (let i=0;i<waveform.length;i++) waveform[i]=Math.random()*2-1;
      const source=context.createBufferSource(), gain=context.createGain();
      source.buffer=buffer;source.loop=true;gain.gain.value=.025;
      source.connect(gain).connect(context.destination);source.start();noiseNodes=[source,gain];
    }
    const control=document.getElementById('noise-button');
    if (control) {
      control.textContent=noiseNodes.length?'White noise: bật':'White noise: tắt';
      control.setAttribute('aria-pressed',String(!!noiseNodes.length));
    }
  }

  function chooseMode(mode) {
    const {timer,settings}=state().planner;
    if (!Object.hasOwn(modes,mode) || timer.status!=='ready' || timer.mode===mode) return;
    update(current=>{current.planner.timer=readyTimer(mode,settings,timer.taskId);});
    rerender(`[data-action="planner:mode"][data-mode="${mode}"]`);
  }

  function selectTask(id, fromCalendar = false) {
    const task=findTask(id), {timer,settings}=state().planner;
    if (timer.status==='ready') {
      const minutes=fromCalendar ? Math.min(180,task?.schedule?.minutes||0) : 0;
      const mode=fromCalendar ? 'focus' : timer.mode;
      update(current=>{current.planner.timer=readyTimer(mode,settings,task?.id||'',minutes);});
    } else if (fromCalendar && timer.taskId!==id) {
      app.notify('Đồng hồ đang có một phiên. Lưu hoặc đặt lại trước khi đổi việc.');
    }
    if (fromCalendar && view()!=='focus') location.hash=workspaceHref('focus');
    else rerender(fromCalendar?'':'#planner-focus-task');
  }

  function toggleTimer() {
    const now=Date.now();
    if (state().planner.settings.sounds) activateAudio();
    if (settleTimer(now)) {rerender('#focus-toggle');return;}
    update(current=>{
      const timer=current.planner.timer, task=findTask(timer.taskId);
      const next=timer.status==='running' ? pauseTimer(timer,now) :
        startTimer(timer,{now,id:makeId(),task:task&&{...task,title:task.title.slice(0,800)}});
      current.planner.timer=next;
      if(task && timer.mode!=='break' && timer.status==='ready' && task.stage==='todo') task.stage='doing';
    },['planner','tasks']);
    rerender('#focus-toggle');
  }

  function settleTimer(now, automatic=true) {
    const {timer,settings}=state().planner, result=finishTimer(timer,settings,now,automatic);
    if (!result) return false;
    update(current=>{
      addSession(current.planner,result.entry);
      current.planner.timer=result.timer;
    });
    if (automatic) chime();
    app.notify(timer.mode==='break'?'Đã kết thúc giờ nghỉ.':result.entry?
      'Đã lưu '+shortDuration(result.entry.ms)+' tập trung.':'Phiên đã kết thúc.');
    return true;
  }

  function resetTimer() {
    const {timer,settings}=state().planner;
    if (timer.status==='ready' || !window.confirm('Đặt lại đồng hồ và bỏ thời gian của phiên đang mở?')) return;
    update(current=>{current.planner.timer={...readyTimer(timer.mode,settings,timer.taskId),goal:timer.goal};});
    rerender('#focus-toggle');
  }

  function settingsDialog() {
    const {settings,timer}=state().planner;
    form('Cài đặt đồng hồ',
      `<div class="button-line planner-presets">${action('25 / 5 phút','preset','data-values="25/5"')}${action('50 / 10 phút','preset','data-values="50/10"')}</div>
      <div class="form-grid">${input('work','Tập trung (phút)',settings.workMinutes,'type="number" min="1" max="180" required')}
        ${input('rest','Nghỉ (phút)',settings.breakMinutes,'type="number" min="1" max="60" required')}</div>
      <label class="inbox-check"><input type="checkbox" name="sounds" ${settings.sounds?'checked':''}>Âm báo kết thúc và nhắc lịch</label>
      ${timer.status!=='ready'?'<p class="help-text">Thời lượng mới áp dụng từ phiên tiếp theo.</p>':''}`,
      'planner-settings-form','Lưu cài đặt');
  }

  function saveSettings(data) {
    const settings=focusSettings({workMinutes:Number(data.work),breakMinutes:Number(data.rest),sounds:data.sounds==='on'});
    if (settings.sounds) activateAudio();
    update(current=>{
      const timer=current.planner.timer;
      current.planner.settings=settings;
      if (timer.status==='ready') current.planner.timer=readyTimer(timer.mode,settings,timer.taskId);
    });
    app.close();rerender();app.notify('Đã lưu cài đặt đồng hồ.');
  }

  function manualDialog() {
    const at=Date.now()-25*minuteMs;
    form('Ghi phiên đã làm',
      input('title','Tên phiên (tùy chọn)','','maxlength="160" placeholder="Ví dụ: Đọc và ghi chú paper"')+
      select('taskId','Gắn với công việc','',[['','Không gắn công việc'],...state().tasks.map(task=>[task.id,task.title])])+
      select('category','Nhóm khi không gắn việc','personal',Object.entries(activityGroups))+
      `<div class="form-grid">${input('date','Ngày bắt đầu',dayAt(at),dateAttrs+' required')}
      ${input('time','Giờ bắt đầu',timeAt(at),'type="time" required')}</div>`+
      input('minutes','Số phút đã làm',25,'type="number" min="1" max="1440" required'),
      'planner-manual-form','Lưu phiên');
  }

  function saveManual(data) {
    const minutes=Number(data.minutes);
    if (!isDay(data.date)||!isClock(data.time)||!Number.isInteger(minutes)||minutes<1||minutes>1440 ||
      !Object.hasOwn(activityGroups,data.category)) throw Error('Kiểm tra ngày, giờ và số phút đã làm.');
    const start=timeOn(data.date,data.time), ms=minutes*minuteMs, end=start+ms;
    if (end>Date.now()) throw Error('Phiên đã làm cần có giờ kết thúc trước thời điểm hiện tại.');
    const task=findTask(data.taskId);
    const title=(data.title.trim()||task?.title||'').slice(0,800);
    update(current=>{addSession(current.planner,{id:makeId(),mode:'manual',taskId:task?.id||'',title,
      category:task?.schedule?.category||data.category,start,end,ms});});
    app.close();rerender();app.notify('Đã ghi phiên tập trung.');
  }

  function sessionDialog(id) {
    const session=state().planner.sessions.find(item=>item.id===id);
    if (!session) return;
    app.modal(`<div class="modal-title"><h2 id="modal-title">Chi tiết phiên tập trung</h2>
      <button class="icon-btn" type="button" data-action="closeModal" aria-label="Đóng">×</button></div>
      <div class="modal-body"><h3>${esc(session.title||modes[session.mode]||'Ghi thủ công')}</h3>
      <p>${esc(longDay(dayAt(session.end)))} · ${timeAt(session.end)} · ${shortDuration(session.ms)}<br>
      ${esc(activityGroups[session.category])}</p>${action('Xóa phiên','deleteSession',`data-id="${esc(id)}"`)}</div>`);
  }

  function deleteSession(id) {
    if (!state().planner.sessions.some(item=>item.id===id) || !window.confirm('Xóa phiên khỏi lịch sử tập trung? Có thể khôi phục từ Kho làm việc.')) return;
    app.recovery();
    update(current=>{current.planner.sessions=current.planner.sessions.filter(item=>item.id!==id);});
    app.close();rerender();app.notify('Đã xóa phiên.');
  }

  function changeDay(day, keepFocus='') {
    if (!isDay(day)) return;
    selectedDay=day;rerender(keepFocus);
  }

  function exportWeek() {
    const days=weekOf(getDay(Date.now()));
    const entries=days.flatMap(day=>agendaFor(state().tasks,day,category));
    if (!entries.some(item=>!item.done)) throw Error('Tuần này chưa có hoạt động để xuất theo bộ lọc.');
    downloadCalendar(toICalendar(entries),'lich-ca-nhan-'+days[0]+'.ics');
    app.notify('Đã tạo file lịch tuần .ics.');
  }

  function remind(now) {
    if (document.hidden) return;
    const today=dayAt(now), entries=[today,shiftDay(today,1)].flatMap(day=>agendaFor(state().tasks,day)
      .filter(item=>item.date===day&&!item.done&&!item.allDay&&item.task.schedule.reminder!==null));
    const due=entries.filter(item=>{
      const at=item.start-item.task.schedule.reminder*minuteMs;
      return at<=now && now-at<90_000 && now<item.end;
    });
    if (!due.length) return;
    let history=[];
    try {const previous=JSON.parse(localStorage.getItem(reminderKey)||'[]');if(Array.isArray(previous))history=previous;} catch {}
    const keys=new Set([...history,...seenReminders]), firsts=due.filter(item=>!keys.has(occurrenceId(item)+'/'+item.start));
    if (!firsts.length) return;
    for (const item of firsts) keys.add(occurrenceId(item)+'/'+item.start);
    seenReminders.clear();
    for (const key of [...keys].slice(-250))seenReminders.add(key);
    try{localStorage.setItem(reminderKey,JSON.stringify([...seenReminders]));}catch{}
    const [first]=firsts;
    app.notify(timeAt(first.start)+' · '+first.task.title+(firsts.length>1?' và '+(firsts.length-1)+' hoạt động khác':''));
    chime();
  }

  function paint(now = Date.now()) {
    const tick=reading(state().planner.timer,now);
    const clock=document.getElementById('focus-clock'), dock=document.querySelector('[data-dock-clock]');
    if (clock && clock.textContent!==tick.text) clock.textContent=tick.text;
    if (dock && dock.textContent!==tick.text) dock.textContent=tick.text;
    document.querySelector('.planner-dial')?.style.setProperty('--progress',(tick.ratio*100)+'%');
    const stamp=document.querySelector('[data-local-clock]');
    if (stamp) {const time=timeAt(now);if(stamp.textContent!==time){stamp.textContent=time;stamp.dateTime=time;}}
    const date=document.querySelector('[data-local-date]'), today=dayAt(now);
    if (date && date.dateTime!==today){
      date.querySelector('[data-date-full]').textContent=longDay(today);
      date.querySelector('[data-date-compact]').textContent=compactDate(today);
      date.dateTime=today;
    }
  }

  function heartbeat(force = false) {
    if (!app.ready()) return;
    const now=Date.now(), day=dayAt(now);
    let finished=false;
    try {
      if (now>=lastTimerFailure) finished=settleTimer(now);
    } catch (error) {lastTimerFailure=now+30_000;app.notify(error.message);}
    const newDay=renderedDay && renderedDay!==day;
    if (finished || (newDay && app.active()==='workspace' && !document.querySelector('#modal[open]') &&
          !document.activeElement?.matches('input, textarea, select'))) {
      const quick=document.getElementById('planner-quick-title'), draft=quick?.value||'';
      rerender(quick && quick===document.activeElement?'#planner-quick-title':'');
      const restored=document.getElementById('planner-quick-title');
      if (restored && draft)restored.value=draft;
    }
    paint(now);
    const slot=Math.floor(now/minuteMs);
    if (force || slot!==minuteStamp) {
      minuteStamp=slot;remind(now);
      const next=document.getElementById('planner-up-next');
      if (next && !next.contains(document.activeElement)) next.innerHTML=nowAndNext(state(),now);
      for (const event of document.querySelectorAll('[data-event-span]')) {
        const [start,end]=event.dataset.eventSpan.split('/').map(Number);
        if (start<=now && now<end) event.dataset.current='true';
        else delete event.dataset.current;
      }
    }
  }

  const handlers={
    add:target=>taskDialog('',target.dataset.day||getDay(Date.now())),
    addTask:()=>taskDialog(),
    edit:target=>taskDialog(target.dataset.id),
    readLater:target=>{
      const article=state().saved.find(item=>item.id===target.dataset.id);
      if (article)taskDialog('',dayAt(),{title:'Đọc: '+article.title.slice(0,150),
        projectId:article.projectId,sourceUrl:article.url,schedule:{category:'research'}});
    },
    scheduleProject:target=>{
      const project=state().projects.find(item=>item.id===target.dataset.id);
      if (project)taskDialog('',dayAt(),{title:'Làm dự án: '+project.name.slice(0,140),
        detail:project.next||'',projectId:project.id,schedule:{category:'work'}});
    },
    assign:target=>taskDialog(target.dataset.id,dayAt()),
    complete:target=>toggleCompletion(target.dataset.id,target.dataset.day,target.getAttribute('aria-pressed')==='true'),
    delete:target=>deleteActivity(target.dataset.id),
    day:target=>changeDay(target.dataset.day,`[data-action="planner:day"][data-day="${target.dataset.day}"]`),
    weekBack:()=>changeDay(shiftDay(getDay(Date.now()),-7),'[data-action="planner:weekBack"]'),
    weekNext:()=>changeDay(shiftDay(getDay(Date.now()),7),'[data-action="planner:weekNext"]'),
    goToday:()=>changeDay(dayAt(),'[data-action="planner:goToday"]'),
    calendarToday:()=>{selectedDay=dayAt();category='all';location.hash=workspaceHref('calendar');},
    exportCalendar:exportWeek,
    focusTask:target=>selectTask(target.dataset.id,true),
    mode:target=>chooseMode(target.dataset.mode),
    toggle:toggleTimer,
    saveSession:()=>{if(settleTimer(Date.now(),false))rerender('#focus-toggle');},
    reset:resetTimer,
    noise:toggleNoise,
    settings:settingsDialog,
    preset:target=>{
      const [work,rest]=target.dataset.values.split('/');
      const editor=document.getElementById('planner-settings-form');
      editor.elements.work.value=work;editor.elements.rest.value=rest;
    },
    manual:manualDialog,
    session:target=>sessionDialog(target.dataset.id),
    deleteSession:target=>deleteSession(target.dataset.id)
  };

  document.addEventListener('change',event=>{
    const target=event.target, editor=target.form;
    try {
      if (target.id==='planner-date') changeDay(target.value,'#planner-date');
      if (target.id==='planner-category' && (target.value==='all'||Object.hasOwn(activityGroups,target.value))) {
        category=target.value;rerender('#planner-category');
      }
      if (target.id==='planner-focus-task') selectTask(target.value);
      if (target.dataset.task) changeStage(target.dataset.task,target.value);
      if (editor?.id==='planner-activity-form') syncActivityControls(editor);
    } catch(error){notifyError(error);}
  });
  document.addEventListener('submit',event=>{
    const editor=event.target;
    if (!editor.id?.startsWith('planner-')) return;
    event.preventDefault();
    if (editor.dataset.saving) return;
    editor.dataset.saving='yes';
    const data=Object.fromEntries(new FormData(editor));
    try {
      if (editor.id==='planner-quick-form') saveQuick(data.title);
      else if (editor.id==='planner-activity-form') saveActivity(editor,data);
      else if (editor.id==='planner-settings-form') saveSettings(data);
      else if (editor.id==='planner-manual-form') saveManual(data);
    } catch (error) {notifyError(error);}
    finally {delete editor.dataset.saving;}
  });
  const wake=()=>heartbeat(true);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) wake();});
  window.addEventListener('focus',wake);
  window.addEventListener('pageshow',wake);
  // A user gesture enables the reminder chime even when no timer has been started.
  document.addEventListener('click',()=>{
    if (app.ready() && state().planner.settings.sounds && !audio) activateAudio();
  },{once:true});
  setInterval(heartbeat,1000);

  return {
    page() {
      const now=Date.now();
      renderedDay=dayAt(now);
      return workspacePage(state(),{view:view(),now,day:getDay(now),category,noiseActive:!!noiseNodes.length,report:app.report});
    },
    dock:()=>app.active()==='workspace' && view()==='focus'?'':focusDock(state().planner.timer,Date.now()),
    handle(command,target) {
      try{handlers[command]?.(target);}catch(error){notifyError(error);}
    },
    editTask:taskDialog,
    migrateClock() {
      try{
        const raw=localStorage.getItem(legacyKey);
        if (!raw) return;
        const old=JSON.parse(raw), planner=state().planner;
        if (planner.timer.status==='ready' && !planner.sessions.length) planner.timer=legacyTimer(old,planner.settings,Date.now(),makeId());
        if (app.save())localStorage.removeItem(legacyKey);
      }catch{}
    },
    afterImport() { selectedDay='';category='all';minuteStamp=-1; },
    repaint:paint
  };
}
