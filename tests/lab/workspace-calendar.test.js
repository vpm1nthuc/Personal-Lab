import test from 'node:test';
import assert from 'node:assert/strict';
import {agendaFor, changeCompletion, currentAndNext, dayAt, dayMinutes, isDay, normalizeSchedule,
  occurrence, occurrenceId, overlappingIds, shiftDay, timeAt, timeOn, toICalendar, weekOf} from '../../frontend/src/workspace/calendar.js';
import {addSession, defaultPlanner, elapsed, finishTimer, legacyTimer, pauseTimer, reading,
  readyTimer, startTimer, weekFocus} from '../../frontend/src/workspace/focus.js';
import {backupSnapshot, defaultState, validateBackup} from '../../frontend/src/app/store.js';
import {publishableState} from '../../frontend/src/app/portable.js';
import {workspacePage, workspaceViewFor} from '../../frontend/src/workspace/workspace.js';

const date = '2026-11-23';
const now = timeOn(date,'10:00');

function task(id, options = {}, stage = 'todo') {
  return {id,title:id,stage,schedule:normalizeSchedule({date,...options})};
}

test('Ngày và tuần dùng giờ Việt Nam ngay cả khi thiết bị ở UTC', () => {
  assert.equal(dayAt(Date.parse('2026-11-22T16:59:59Z')), '2026-11-22');
  assert.equal(dayAt(Date.parse('2026-11-22T17:00:00Z')), date);
  assert.equal(timeAt(Date.parse('2026-11-22T17:00:00Z')), '00:00');
  assert.deepEqual(weekOf('2027-01-01'), [
    '2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03'
  ]);
  assert.equal(shiftDay('2028-02-28',1),'2028-02-29');
  assert.equal(isDay('2027-02-29'),false);
});

test('Lịch lặp giữ lần hoàn thành riêng, bỏ qua cuối tuần và tôn trọng hạn dừng', () => {
  const daily=task('daily',{repeat:'daily',until:'2026-11-24'});
  assert.equal(changeCompletion(daily,date,true),true);
  assert.equal(daily.stage,'todo');
  assert.equal(occurrence(daily,date).done,true);
  assert.equal(occurrence(daily,'2026-11-24').done,false);
  assert.equal(occurrence(daily,'2026-11-25'),null);
  assert.equal(changeCompletion(daily,'2026-11-24',true),true);
  daily.stage='done';
  assert.equal(occurrence(daily,'2026-11-24').done,true);
  const weekly=task('weekly',{repeat:'weekly'});
  assert.equal(occurrence(weekly,'2026-11-29'),null);
  assert.ok(occurrence(weekly,'2026-11-30'));
  const weekdays=task('weekdays',{repeat:'weekdays'});
  assert.equal(occurrence(weekdays,'2026-11-28'),null);
  assert.ok(occurrence(weekdays,'2026-11-30'));
  weekdays.stage='done';
  assert.equal(occurrence(weekdays,'2026-11-30'),null);
  for (const options of [{date:'2026-02-29'},{date:'',repeat:'weekly'},{time:'00:30',minutes:0},{reminder:10}])
    assert.throws(()=>task('bad',options));
});

test('Các khung giờ qua nửa đêm xuất hiện đúng hai ngày và thời lượng trùng chỉ được tính một lần', () => {
  const late=task('Đọc bài',{time:'23:30',minutes:90,category:'research'});
  const early=task('Ghi chú',{date:'2026-11-24',time:'00:45',minutes:60,category:'research'});
  const items=agendaFor([late,early],'2026-11-24');
  assert.equal(items.length,2);
  assert.deepEqual([...overlappingIds(items)],[occurrenceId(items[0]),occurrenceId(items[1])]);
  assert.equal(dayMinutes(items,'2026-11-24'),105);
  assert.equal(dayMinutes(agendaFor([late,early],date),date),30);
  assert.equal(agendaFor([late,early],date,'work').length,0);
});

test('Lịch sắp tới tránh việc đã bắt đầu hoặc hoàn thành, kể cả khi hai khung giờ chồng lên nhau', () => {
  const reading=task('Đọc',{time:'09:50',minutes:40});
  const short=task('Tin nhắn',{time:'09:55',minutes:3});
  const done=task('Đã xong',{time:'10:30',minutes:15},'done');
  const next=task('Học',{date:'2026-11-24',time:'08:00'});
  const result=currentAndNext([reading,short,done,next],now);
  assert.equal(result.current.task.id,reading.id);
  assert.equal(result.next.task.id,next.id);
});

test('File ICS có giờ UTC chính xác, ngày cả ngày, cảnh báo và escape văn bản đúng chuẩn', () => {
  const timed=task('Bắt đầu; chú ý, tiếng Việt\nEND:VEVENT',{time:'23:55',minutes:20,reminder:10});
  timed.detail='Một nội dung dài có dấu, '.repeat(20);
  const allDay=task('Cả ngày');
  const done=task('Không xuất',{time:'08:15',minutes:30},'done');
  const entries=[...agendaFor([allDay,timed,done],date),...agendaFor([timed],'2026-11-24')];
  const file=toICalendar(entries,now);
  assert.equal((file.match(/^BEGIN:VEVENT\r$/gm)||[]).length,2);
  assert.doesNotMatch(file,/Không xuất/);
  assert.match(file,/DTSTART;VALUE=DATE:20261123\r\nDTEND;VALUE=DATE:20261124/);
  assert.match(file,/DTSTART:20261123T165500Z\r\nDTEND:20261123T171500Z/);
  assert.match(file,/TRIGGER:-PT10M/);
  assert.match(file.replaceAll('\r\n ',''),/SUMMARY:Bắt đầu\\; chú ý\\, tiếng Việt\\nEND:VEVENT/);
  assert.ok(file.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
});

test('Pomodoro tính thời gian theo mốc thực, loại phần tạm dừng và lưu đủ một phiên khi quay lại muộn', () => {
  const plan=defaultPlanner(), study=task('WakeGuard',{category:'study'});
  const live=startTimer(readyTimer('focus',plan.settings,study.id,2),{now,id:'first',task:study});
  const paused=pauseTimer(live,now+20_000);
  assert.equal(elapsed(paused,now+9_000_000),20_000);
  const resumed=startTimer(paused,{now:now+120_000,id:'ignore'});
  assert.equal(reading(resumed,now+150_000).text,'01:10');
  assert.equal(finishTimer(resumed,plan.settings,now+219_999,true),null);
  const result=finishTimer(resumed,plan.settings,now+3_600_000,true);
  assert.equal(result.entry.ms,120_000);
  assert.equal(result.entry.end,now+220_000);
  assert.equal(result.entry.category,'study');
  assert.equal(result.timer.mode,'break');
  assert.equal(result.timer.taskId,study.id);
  assert.equal(addSession(plan,result.entry),true);
  assert.equal(addSession(plan,result.entry),false);
  assert.equal(weekFocus(plan.sessions,date).today,120_000);
});

test('Bấm giờ lưu phần đã chạy và phiên nghỉ không cộng vào lịch sử tập trung', () => {
  const plan=defaultPlanner();
  const live=startTimer(readyTimer('stopwatch',plan.settings),{now,id:'stopwatch'});
  assert.equal(reading(live,now+125_000).text,'02:05');
  const entry=finishTimer(pauseTimer(live,now+125_000),plan.settings,now+360_000).entry;
  assert.equal(entry.ms,125_000);
  const resting=startTimer(readyTimer('break',plan.settings),{now,id:'rest'});
  const finished=finishTimer(resting,plan.settings,now+300_000,true);
  assert.equal(finished.entry,null);
  assert.equal(finished.timer.mode,'focus');
});

test('Dữ liệu cũ đọc được, bản sao cá nhân giữ lịch và tạm dừng phiên đang chạy, bản công khai giữ riêng lịch', () => {
  const old={version:3,projects:[],tasks:[{id:'old',title:'Giữ việc cũ',stage:'doing'}]};
  const restored=validateBackup(old);
  assert.equal(restored.tasks[0].schedule.date,'');
  restored.tasks[0].schedule=normalizeSchedule({date,category:'research',time:'09:00',minutes:40});
  const former=legacyTimer({running:true,remaining:600,end:now+120_000},restored.planner.settings,now,'legacy');
  assert.equal(reading(former,now).text,'02:00');
  restored.planner.timer=former;
  const backup=backupSnapshot(restored,now);
  assert.equal(backup.planner.timer.status,'paused');
  assert.equal(reading(backup.planner.timer,now+700_000).text,'02:00');
  assert.deepEqual(backup.tasks,restored.tasks);
  assert.equal(restored.planner.timer.status,'running');
  const published=publishableState(restored);
  assert.equal(published.tasks.length,0);
  assert.equal(published.planner.sessions.length,0);
  assert.equal(published.planner.timer.status,'ready');
});

test('Workspace có link trực tiếp sang Lịch, Tập trung và kho dữ liệu, không render HTML thô từ tên việc', () => {
  const state=defaultState();
  state.tasks.push(task('<b>Việc</b>',{time:'10:15'}));
  const today=workspacePage(state,{now});
  assert.match(today, /<h2>Lịch hôm nay<\/h2>/);
  assert.match(today, /&lt;b&gt;Việc&lt;\/b&gt;/);
  assert.match(workspacePage(state,{view:'calendar',now}), /Tải lịch tuần \(\.ics\)/);
  assert.match(workspacePage(state,{view:'library',now}), /aria-label="Ghi chú cá nhân"/);
  assert.equal(workspaceViewFor('#/workspace?view=focus'),'focus');
  assert.equal(workspaceViewFor('#/workspace?view=garbage'),'today');
});
