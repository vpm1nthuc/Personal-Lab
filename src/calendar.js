export const calendarZone = 'Asia/Ho_Chi_Minh';
export const minuteMs = 60_000;
const dayMs = 1440 * minuteMs;
const offsetMs = 420 * minuteMs;
const dayFormat = new Intl.DateTimeFormat('vi-VN', {
  timeZone: calendarZone, weekday: 'long', day: 'numeric', month: 'long'
});
const clockFormat = new Intl.DateTimeFormat('vi-VN', {
  timeZone: calendarZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

export const activityGroups = Object.freeze({
  study: 'Học tập', research: 'Nghiên cứu', work: 'Công việc', health: 'Sức khỏe', personal: 'Cá nhân'
});
export const repeatOptions = Object.freeze({
  none: 'Một lần', daily: 'Hằng ngày', weekdays: 'Thứ Hai đến thứ Sáu', weekly: 'Hằng tuần'
});
export const stageLabels = Object.freeze({todo:'Cần làm', doing:'Đang làm', done:'Hoàn thành'});
export const calendarMin = '1900-01-01';
export const calendarMax = '2099-12-31';

export function isDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      value < calendarMin || value > calendarMax) return false;
  const at = Date.parse(value+'T00:00:00Z');
  return Number.isFinite(at) && new Date(at).toISOString().startsWith(value);
}

export function isClock(value) {
  return typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function dayAt(at = Date.now()) {
  return new Date(at + offsetMs).toISOString().slice(0,10);
}

export function timeAt(at = Date.now()) {
  return clockFormat.format(at);
}

export function timeOn(day, time = '00:00') {
  return Date.parse(day+'T'+time+':00+07:00');
}

export function shiftDay(day, step) {
  return dayAt(timeOn(day) + step * dayMs);
}

export function shortDay(day) {
  return day.slice(8,10)+'/'+day.slice(5,7);
}

export function compactDate(day) {
  const weekday=['CN','T2','T3','T4','T5','T6','T7'][new Date(day+'T12:00:00Z').getUTCDay()];
  return weekday+', '+shortDay(day);
}

export function longDay(day) {
  const label = dayFormat.format(timeOn(day,'12:00'));
  return label[0].toLocaleUpperCase('vi-VN')+label.slice(1);
}

export function weekOf(day) {
  const weekday = new Date(day+'T00:00:00Z').getUTCDay();
  const monday = shiftDay(day, -((weekday + 6) % 7));
  return Array.from({length:7}, (_, index) => shiftDay(monday, index));
}

export function durationLabel(minutes) {
  if (minutes < 1) return '0 phút';
  const hours = Math.floor(minutes / 60), rest = minutes % 60;
  if (!hours) return rest+' phút';
  return hours+' giờ'+(rest ? ' '+rest+' phút' : '');
}

/** @param {any} input */
export function normalizeSchedule(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('Lịch hoạt động không hợp lệ.');
  const {date='', time='', category='personal', repeat='none', until='', doneDates=[]} = input;
  if (!Object.hasOwn(activityGroups,category)) throw Error('Nhóm hoạt động không hợp lệ.');
  if (!Object.hasOwn(repeatOptions,repeat)) throw Error('Kiểu lặp không hợp lệ.');
  if (date !== '' && !isDay(date)) throw Error('Chọn ngày hợp lệ từ 1900 đến 2099.');
  if (time !== '' && (!date || !isClock(time))) throw Error('Cần có ngày và giờ bắt đầu hợp lệ.');
  if (repeat!=='none' && !date) throw Error('Chọn ngày bắt đầu cho lịch lặp.');
  if (until !== '' && (!isDay(until) || repeat==='none' || until<date)) throw Error('Ngày kết thúc lặp phải từ ngày bắt đầu trở đi.');
  const minutes = input.minutes ?? (time ? 30 : 0);
  if (!Number.isInteger(minutes) || minutes<0 || minutes>1440 || (time && minutes===0))
    throw Error('Nhập thời lượng từ 1 đến 1.440 phút.');
  const reminder = input.reminder ?? null;
  if (reminder!==null && (!time || ![0,5,10,15,30,60].includes(reminder))) throw Error('Nhắc lịch cần giờ bắt đầu cụ thể.');
  if (!Array.isArray(doneDates) || doneDates.length>4000 || doneDates.some(day=>!isDay(day))) throw Error('Danh sách lần hoàn thành không hợp lệ.');
  return {date,time,minutes:time?minutes:0,category,repeat,until,reminder,doneDates:repeat==='none'?[]:[...new Set(doneDates)]};
}

export function occursOn(schedule, day) {
  const {date, repeat, until} = schedule;
  if (!date || day < date || (until && day>until)) return false;
  if (repeat==='none') return day===date;
  if (repeat==='daily') return true;
  const weekday = new Date(day+'T00:00:00Z').getUTCDay();
  if (repeat==='weekdays') return weekday>=1 && weekday<=5;
  return (timeOn(day)-timeOn(date)) % (7*dayMs) === 0;
}

export function occurrence(task, date) {
  const schedule = task.schedule;
  if (!schedule || !occursOn(schedule,date)) return null;
  const completed= schedule.doneDates.includes(date);
  if (task.stage==='done' && schedule.repeat!=='none' && !completed) return null;
  const start = timeOn(date,schedule.time||'00:00');
  const end = start+(schedule.time?schedule.minutes*minuteMs:dayMs);
  return {task,date,start,end, allDay:!schedule.time,
    done:task.stage==='done'||completed};
}

export function agendaFor(tasks, date, category='all') {
  const previous = shiftDay(date,-1), dayStart = timeOn(date);
  const entries = [];
  for (const task of tasks) {
    if (!task.schedule?.date || (category!=='all' && task.schedule.category!==category)) continue;
    const ongoing = occurrence(task,previous);
    if (ongoing && !ongoing.allDay && ongoing.end>dayStart) entries.push(ongoing);
    const item = occurrence(task,date);
    if (item) entries.push(item);
  }
  return entries.sort((a,b) => Number(b.allDay)-Number(a.allDay) || a.start-b.start ||
    a.task.title.localeCompare(b.task.title,'vi'));
}

export function currentAndNext(tasks, now = Date.now()) {
  const day = dayAt(now);
  const today = agendaFor(tasks,day).filter(item=>!item.done && !item.allDay);
  const current = today.find(item => item.start<=now && now<item.end);
  let next = today.find(item=>item.start>now);
  for (let offset=1; !next && offset<=7; offset++) {
    const date = shiftDay(day,offset);
    next = agendaFor(tasks,date).find(item=>item.date===date && !item.done && !item.allDay);
  }
  return {current,next};
}

export function overlappingIds(entries) {
  const flagged = new Set();
  let latest;
  for (const current of entries.filter(item=>!item.allDay && !item.done)) {
    if (latest && current.start<latest.end) {
      flagged.add(occurrenceId(latest));
      flagged.add(occurrenceId(current));
    }
    if (!latest || current.end>latest.end) latest=current;
  }
  return flagged;
}

export function occurrenceId(item) {
  return item.task.id + '/' + item.date;
}

export function dayMinutes(entries, day) {
  const dayStart=timeOn(day), dayEnd=dayStart+dayMs;
  let end=dayStart, busy=0;
  for (const item of entries.filter(item=>!item.allDay)) {
    const until=Math.min(dayEnd,item.end);
    const after=Math.max(end,item.start);
    if (until>after) busy+=until-after;
    end=Math.max(end,until);
  }
  return busy/minuteMs;
}

export function changeCompletion(task, day, done) {
  if (task.schedule?.repeat && task.schedule.repeat!=='none') {
    const item=occurrence(task,day);
    if (!item || task.stage==='done') return false;
    const dates=new Set(task.schedule.doneDates);
    if (done) {
      if (!dates.has(day) && dates.size>=4000) throw Error('Chuỗi đã giữ 4.000 ngày hoàn thành. Hãy tạo chuỗi mới từ ngày hiện tại.');
      dates.add(day);
    } else dates.delete(day);
    task.schedule.doneDates=[...dates];
  } else task.stage=done?'done':'todo';
  return true;
}

const icalText = value => String(value??'').replace(/\\/g,'\\\\').replace(/\r\n|\n|\r/g,'\\n')
  .replace(/[,;]/g,char=>'\\'+char).replace(/\p{Cc}/gu,'');
const compactDay = day => day.replaceAll('-','');
const compactTime = at => new Date(at).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');

function foldLine(line) {
  const encoder = new globalThis.TextEncoder();
  let folded='', bytes=0;
  for (const c of line) {
    const size=encoder.encode(c).length;
    if (bytes+size>75) {folded+='\r\n ';bytes=1;}
    folded+=c;
    bytes+=size;
  }
  return folded;
}

export function toICalendar(items, generatedAt = Date.now()) {
  const calendar=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Personal AI Lab//Workspace Calendar//VI','CALSCALE:GREGORIAN'];
  const seen=new Set(), stamp=compactTime(generatedAt);
  for (const item of items) {
    const {task,date,start,end,allDay}=item, id=occurrenceId(item);
    if (item.done || seen.has(id)) continue;
    seen.add(id);
    calendar.push('BEGIN:VEVENT','UID:'+encodeURIComponent(id)+'@personal-ai-lab',
      'DTSTAMP:'+stamp,'SUMMARY:'+icalText(task.title),'CATEGORIES:'+icalText(activityGroups[task.schedule.category]));
    if (task.detail) calendar.push('DESCRIPTION:'+icalText(task.detail));
    if (allDay) calendar.push('DTSTART;VALUE=DATE:'+compactDay(date),'DTEND;VALUE=DATE:'+compactDay(shiftDay(date,1)));
    else calendar.push('DTSTART:'+compactTime(start),'DTEND:'+compactTime(end));
    if (!allDay && task.schedule.reminder!==null) {
      const lead=task.schedule.reminder;
      calendar.push('BEGIN:VALARM','TRIGGER:'+(lead?'-':'')+'PT'+lead+'M',
        'ACTION:DISPLAY','DESCRIPTION:'+icalText(task.title),'END:VALARM');
    }
    calendar.push('END:VEVENT');
  }
  return [...calendar,'END:VCALENDAR'].map(foldLine).join('\r\n')+'\r\n';
}
