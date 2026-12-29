import {activityGroups, dayAt, durationLabel, minuteMs, weekOf} from './calendar.js';

export const modes = Object.freeze({focus:'Pomodoro', break:'Nghỉ', stopwatch:'Bấm giờ'});
export const historyLimit = 5000;
const stopwatchLimit = 1440 * minuteMs;
const allowedStatus = new Set(['ready','running','paused']);

export function focusSettings(input = {}) {
  const {workMinutes=25, breakMinutes=5, sounds=true}=input ?? {};
  if (!Number.isInteger(workMinutes) || workMinutes<1 || workMinutes>180 ||
      !Number.isInteger(breakMinutes) || breakMinutes<1 || breakMinutes>60 ||
      typeof sounds!=='boolean') throw Error('Phiên tập trung từ 1–180 phút, phiên nghỉ từ 1–60 phút.');
  return {workMinutes,breakMinutes,sounds};
}

export function readyTimer(mode, settings, taskId='', override=0) {
  const minutes = mode==='focus' ? override||settings.workMinutes : settings.breakMinutes;
  return {mode, status:'ready', goal:mode==='stopwatch'?stopwatchLimit:minutes*minuteMs,
    accrued:0, anchor:0, startedAt:0, id:'', taskId, title:'', category:'personal'};
}

export function defaultPlanner() {
  const settings=focusSettings();
  return {settings, timer:readyTimer('focus',settings), sessions:[]};
}

function identity(input) {
  const {id='', taskId='', title='', category='personal'}=input;
  if (typeof id!=='string' || id.length>200 || typeof taskId!=='string' || taskId.length>512 ||
      typeof title!=='string' || title.length>800 || !Object.hasOwn(activityGroups,category))
    throw Error('Tên hay liên kết phiên tập trung không hợp lệ.');
  return {id,taskId,title,category};
}

function timerValue(input, settings) {
  if (!input) return readyTimer('focus',settings);
  const {mode,status,goal,accrued,anchor,startedAt}=input;
  if (!Object.hasOwn(modes,mode) || !allowedStatus.has(status) || !Number.isInteger(goal) ||
      goal<minuteMs || goal>stopwatchLimit || !Number.isFinite(accrued) || accrued<0 || accrued>goal ||
      !Number.isFinite(anchor) || !Number.isFinite(startedAt) || anchor<0 || startedAt<0 ||
      startedAt>8.64e15 || anchor>8.64e15)
    throw Error('Trạng thái đồng hồ không hợp lệ.');
  const person=identity(input);
  if (status!=='ready' && (!person.id || !startedAt || (status==='running' && anchor<startedAt)))
    throw Error('Phiên tập trung đang mở thiếu thời điểm bắt đầu.');
  if (status==='ready') return {...readyTimer(mode,settings,person.taskId),goal};
  return {...person,mode,status,goal,accrued,anchor,startedAt};
}

export function normalizePlanner(input = {}) {
  if (!input || typeof input!=='object' || Array.isArray(input)) throw Error('Dữ liệu lịch cá nhân không hợp lệ.');
  const settings=focusSettings(input.settings);
  const sessions=input.sessions ?? [];
  if (!Array.isArray(sessions) || sessions.length>historyLimit) throw Error('Lịch sử tập trung không hợp lệ.');
  const ids=new Set();
  const history=sessions.map(record=>{
    if (!record || typeof record!=='object') throw Error('Bản ghi tập trung không hợp lệ.');
    const {mode,start,end,ms}=record, person=identity(record);
    if ((!['focus','stopwatch','manual'].includes(mode)) || !person.id || ids.has(person.id) ||
        ![start,end,ms].every(Number.isFinite) || start<=0 || end<start || end>8.64e15 ||
        ms<=0 || ms>stopwatchLimit || ms>end-start) throw Error('Bản ghi tập trung không hợp lệ.');
    ids.add(person.id);
    return {...person,mode,start,end,ms};
  }).sort((a,b)=>b.end-a.end);
  return {settings,timer:timerValue(input.timer,settings),sessions:history};
}

export function elapsed(timer, now = Date.now()) {
  const extra=timer.status==='running'?Math.max(0, now-timer.anchor):0;
  return Math.min(timer.goal,timer.accrued+extra);
}

export function reading(timer, now = Date.now()) {
  const ms=elapsed(timer,now);
  const seconds=timer.mode==='stopwatch'?Math.floor(ms/1000):Math.ceil((timer.goal-ms)/1000);
  const hours=Math.floor(seconds/3600);
  const pad=n=>String(n).padStart(2,'0');
  return {text:(hours?pad(hours)+':':'')+pad(Math.floor(seconds/60)%60)+':'+pad(seconds%60), ratio:timer.mode==='stopwatch'?(ms%minuteMs)/minuteMs:ms/timer.goal};
}

export function startTimer(timer, {now, id, task}) {
  if (timer.status==='running') return timer;
  if (timer.status==='paused') return {...timer,status:'running',anchor:Math.max(timer.startedAt,now)};
  return {...timer,id,anchor:now,startedAt:now,status:'running',
    taskId:task?.id||'',title:task?.title||'',category:task?.schedule?.category||'personal'};
}

export function pauseTimer(timer, now = Date.now()) {
  if (timer.status!=='running') return timer;
  return {...timer,status:'paused',anchor:0,accrued:elapsed(timer,now)};
}

export function legacyTimer(old, settings, now, id) {
  const timer=readyTimer('focus',settings), oldGoal=25*minuteMs;
  if (!old || !Number.isFinite(old.remaining) || old.remaining<0 || old.remaining>1500) return timer;
  const remaining=old.remaining*1000, accrued=oldGoal-remaining;
  if (old.running && Number.isFinite(old.end) && old.end>now && old.end-now<=remaining) {
    return {...timer,goal:oldGoal,status:'running',id,accrued,anchor:old.end-remaining,startedAt:old.end-oldGoal};
  }
  if (!old.running && remaining>0 && accrued>0) {
    return {...timer,goal:oldGoal,status:'paused',id,accrued,startedAt:now-accrued};
  }
  return timer;
}

export function finishTimer(timer, settings, now, automatic = false) {
  const spent=elapsed(timer,now);
  const done=spent>=timer.goal;
  if (timer.status==='ready' || (automatic && (timer.status!=='running' || !done))) return null;
  const end=timer.status==='running' && done ? timer.anchor+timer.goal-timer.accrued : Math.max(now,timer.startedAt+spent);
  const { mode, id, taskId, title, category }=timer;
  const entry=mode!=='break' && spent>0 ? {mode,id,taskId,title,category,start:timer.startedAt,end,ms:spent} : null;
  const nextMode=(mode==='focus' && done)?'break':mode==='break'?'focus':mode;
  return {entry, timer:readyTimer(nextMode,settings,taskId),done};
}

export function addSession(planner, session) {
  if (!session || planner.sessions.some(item=>item.id===session.id)) return false;
  planner.sessions=[session,...planner.sessions].sort((a,b)=>b.end-a.end).slice(0,historyLimit);
  return true;
}

export function weekFocus(sessions, day) {
  const days=weekOf(day), totals=Object.fromEntries(days.map(date=>[date,0]));
  let count=0;
  for (const session of sessions) {
    const date=dayAt(session.end);
    if (!Object.hasOwn(totals,date)) continue;
    totals[date]+=session.ms;
    count++;
  }
  const sum=Object.values(totals).reduce((total,ms)=>total+ms,0);
  return {days,totals,count,sum,today:totals[day]||0};
}

export function shortDuration(ms) {
  if (ms<=0) return '0 phút';
  if (ms<minuteMs) return Math.max(1,Math.floor(ms/1000))+' giây';
  return durationLabel(Math.floor(ms/minuteMs));
}
