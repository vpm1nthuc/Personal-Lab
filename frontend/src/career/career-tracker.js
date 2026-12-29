// Application workflow, reminders in the existing Workspace calendar, and dashboard figures.
import {isClock, isDay, normalizeSchedule, shiftDay} from '../workspace/calendar.js';
import {afterApply, beforeApply, closedStages, stageName} from './career-model.js';
import {daysLeft} from './career-filter.js';

/** Moves a job to another stage. Reaching "applied" needs the user's explicit confirmation. */
export function moveJob(job, to, {now=new Date().toISOString(), note='', confirmed=false, appliedAt=''}={}) {
  if (!Object.hasOwn(stageName,to)) throw Error('Trạng thái không hợp lệ.');
  if (job.status===to) return job;
  if (afterApply.has(to) && !job.appliedAt) {
    if (!confirmed) throw Error('Xác nhận bạn đã tự gửi hồ sơ trước khi ghi Đã ứng tuyển.');
    if (!isDay(appliedAt)) throw Error('Nhập ngày đã ứng tuyển.');
  }
  return {...job, status:to, appliedAt:job.appliedAt||(afterApply.has(to)?appliedAt:''), updatedAt:now, history:[...job.history,{at:now,from:job.status,to,note}]};
}

export const steps = [['discover','Phát hiện'],['verify','Xác minh'],['match','Chấm điểm'],['review','Xem xét'],['cv','Chuẩn bị CV'],['draft','Soạn hồ sơ'],['approve','Bạn duyệt & gửi'],['track','Theo dõi']];
/** Where one job stands in Discover → … → Track, and the single next thing to do. */
export function workflow(job, match, today) {
  const at = (key, action, hint) => ({index:steps.findIndex(([id])=>id===key), key, action, hint});
  if (closedStages.has(job.status)) return {index:steps.length, key:'closed', action:'', hint:stageName[job.status]};
  if (afterApply.has(job.status)) return !job.followUp && job.status==='applied' ? at('track','followUp','Đặt ngày follow-up') : at('track','interview','Cập nhật kết quả hoặc thêm lịch phỏng vấn');
  if (!job.description) return at('verify','edit','Bổ sung nội dung JD');
  // Once the user has chosen to pursue a post, an open question no longer blocks the CV step.
  if (match.screen.confirm.length && (job.status==='discovered' || job.status==='reviewed')) return at('verify','edit',match.screen.confirm[0]);
  if (match.score==null) return at('match','edit','JD chưa có kỹ năng nào nhận ra được');
  if (job.status==='discovered' || job.status==='reviewed') return at('review','interested','Quyết định có theo đuổi vị trí này không');
  if (!job.cvId && !job.cvFile) return at('cv','cv','Tạo bản CV cho vị trí này');
  if (!job.draft) return at('draft','letter','Soạn email ứng tuyển');
  const left = daysLeft(job,today);
  return at('approve','letter',left!=null&&left<=3?`Còn ${left} ngày. Kiểm tra và gửi hồ sơ`:'Kiểm tra người nhận, nội dung và CV rồi tự gửi');
}

const taskId = (job, key) => 'career-'+job.id+'-'+key;
export const followTask = (tasks, job) => tasks.find(task=>task.id===taskId(job,'follow'));
export const interviewTask = (tasks, job, interview) => tasks.find(task=>task.id===taskId(job,interview.id));
/** The Workspace task is the calendar entry. If the user moves it there, that date wins. */
export function interviewTime(tasks, job, interview) {
  const schedule = interviewTask(tasks,job,interview)?.schedule;
  return schedule?.date ? {date:schedule.date, time:schedule.time, onCalendar:true} : {date:interview.date, time:interview.time, onCalendar:false};
}
export const followDay = (tasks, job) => followTask(tasks,job)?.schedule?.date || job.followUp;

/** Writes interviews and the follow-up of one job into Workspace tasks; removes the ones no longer needed. */
export function syncReminders(tasks, job) {
  const prefix = taskId(job,''), wanted = new Map(), over = closedStages.has(job.status), label = [job.title,job.company].filter(Boolean).join(' · ').slice(0,130);
  for (const item of job.interviews) if (isDay(item.date)) wanted.set(taskId(job,item.id),{title:'Phỏng vấn: '+label, detail:[item.kind,item.place,item.notes].filter(Boolean).join('\n').slice(0,1900),
    schedule:normalizeSchedule({date:item.date, time:isClock(item.time)?item.time:'', minutes:item.time?item.minutes:0, category:'work', reminder:item.time?60:null})});
  if (isDay(job.followUp) && !over) wanted.set(taskId(job,'follow'),{title:'Follow-up: '+label, detail:'Hỏi tiến độ hồ sơ đã gửi.', schedule:normalizeSchedule({date:job.followUp,category:'work'})});
  const next = tasks.filter(task=>!task.id.startsWith(prefix) || wanted.has(task.id)).map(task=>wanted.has(task.id) ? {...task,...wanted.get(task.id)} : task);
  for (const [id,value] of wanted) if (!next.some(task=>task.id===id)) next.unshift({id, stage:'todo', projectId:'', sourceUrl:job.url, ...value});
  return next;
}
/** Copies dates the user changed in Workspace back to the job, so a later save cannot undo them. */
export function adoptCalendar(jobs, tasks) {
  let changed = false;
  const next = jobs.map(job=>{
    const follow = followTask(tasks,job)?.schedule?.date, interviews = job.interviews.map(item=>{
      const schedule = interviewTask(tasks,job,item)?.schedule;
      return schedule?.date && (schedule.date!==item.date || schedule.time!==item.time) ? {...item,date:schedule.date,time:schedule.time,minutes:schedule.minutes||item.minutes} : item;
    });
    if ((!follow || follow===job.followUp) && interviews.every((item,i)=>item===job.interviews[i])) return job;
    changed = true;
    return {...job, interviews, followUp:follow||job.followUp};
  });
  return changed ? next : jobs;
}

const responded = new Set(['hr_screening','assessment','technical_interview','final_interview','offer','rejected']);
export const gotResponse = job => responded.has(job.status) || job.history.some(item=>responded.has(item.to));
/** All figures come from stored jobs. A rate without applications stays null. */
export function dashboard(career, tasks, today, matchOf, dayOf) {
  const open = career.jobs.filter(job=>beforeApply.has(job.status)), scored = open.map(job=>({job,match:matchOf(job)})), usable = scored.filter(({match})=>match.screen.bucket!=='excluded');
  const applied = career.jobs.filter(job=>job.appliedAt), answered = applied.filter(gotResponse), high = usable.filter(({match})=>match.score!=null && match.score>=career.criteria.highScore);
  const demand = new Map(), base = usable.filter(({match})=>match.score!=null && match.score>=40);
  for (const {match} of base) for (const skill of match.skills) {
    const row = demand.get(skill.id) || {id:skill.id,label:skill.label,status:skill.status,count:0};
    row.count++;demand.set(skill.id,row);
  }
  const interviews = career.jobs.filter(job=>!closedStages.has(job.status)).flatMap(job=>job.interviews.map(item=>({job,item,...interviewTime(tasks,job,item)}))).filter(row=>row.date>=today).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  return {
    today:usable.filter(({job})=>dayOf(job.discoveredAt)===today).map(row=>row.job), high:high.map(row=>row.job),
    expiring:usable.filter(({job})=>{const left = daysLeft(job,today);return left!=null && left>=0 && left<=7;}).map(row=>row.job),
    unclear:open.filter(job=>job.employmentType==='internship' && job.allowance==='unknown'), applied, answered, interviews,
    follow:career.jobs.filter(job=>afterApply.has(job.status) && followDay(tasks,job) && followDay(tasks,job)<=today && followTask(tasks,job)?.stage!=='done'),
    rate:applied.length?Math.round(answered.length/applied.length*100):null, demand:[...demand.values()].sort((a,b)=>b.count-a.count).slice(0,10), demandBase:base.length,
  };
}
export const suggestFollowUp = appliedAt => isDay(appliedAt) ? shiftDay(appliedAt,7) : '';

/** Discovered posts the user never touched and that are no longer worth keeping. */
export function stalePosts(jobs, matchOf, today) {
  return jobs.filter(job=>job.status==='expired' || (job.status==='discovered' && !job.cvId && !job.draft && !job.interviews.length &&
    (matchOf(job).screen.bucket==='excluded' || job.closedAt || Date.parse(today)-Date.parse(job.verifiedAt||job.discoveredAt) > 45*864e5))).filter(job=>!job.appliedAt);
}
