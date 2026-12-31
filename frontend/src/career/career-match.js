// Explainable matching between a job post and the candidate file. No model, no API.
// The score measures overlap with what is on file; it is not a chance of being hired.
import {fold, sections} from './career-text.js';
import {detectSkills, skillIdFor, skillLabel} from './career-skills.js';
import {weightNames} from './career-model.js';
import {cvProjects, declaredOnly, isBlocked, isOwnWork, counts, projectQuality, provenSkills} from './career-evidence.js';
import {screenJob} from './career-filter.js';

const importance = {required:1, body:.7, duty:.6, preferred:.4};
export function analyzeJd(job) {
  const weights = new Map(), rows = sections(job.description);
  const structured = rows.some(row=>row.mode==='required');
  const put = (id, weight, mode) => {const old = weights.get(id);if (!old || weight>old.weight) weights.set(id,{weight,mode});};
  for (const id of detectSkills(job.title).keys()) put(id,1,'required');
  for (const row of rows) {
    if (row.mode==='benefit' || row.mode==='about' || (structured && row.mode==='body')) continue;
    for (const id of detectSkills(row.text).keys()) put(id,importance[row.mode],row.mode);
  }
  if (!rows.length && job.requirements) for (const id of detectSkills(job.requirements).keys()) put(id,1,'required');
  const needs = rows.filter(row=>row.mode!=='benefit' && row.mode!=='about').map(row=>fold(row.text)).join('\n');
  const languages = [];
  if (/tieng anh|english|ielts|toeic|toefl/.test(needs)) languages.push('Tiếng Anh');
  if (/tieng nhat|japanese|\bjlpt\b|\bn[1-3]\b/.test(needs)) languages.push('Tiếng Nhật');
  if (/tieng han|korean|topik/.test(needs)) languages.push('Tiếng Hàn');
  if (/tieng trung|chinese|mandarin|\bhsk\b/.test(needs)) languages.push('Tiếng Trung');
  // "MS" alone means Microsoft far more often than a master's degree.
  const degree = /(?:\bphd\b|tien si|master'?s? (?:degree|or)|thac si)/.test(needs) && !/bachelor|dai hoc|cu nhan/.test(needs) ? 'advanced' :
    /tot nghiep dai hoc|bachelor|university degree|college degree|cu nhan|graduated|degree in/.test(needs) ? 'bachelor' : /sinh vien|final.year|undergraduate|student/.test(needs) ? 'student' : '';
  return {skills:[...weights].map(([id,value])=>({id,...value})).sort((a,b)=>b.weight-a.weight), languages, degree,
    itMajor:/computer science|information technology|cong nghe thong tin|cntt|khoa hoc may tinh|software engineering|related field|nganh lien quan|artificial intelligence/.test(needs)};
}

export const gapNames = {proven:'Đã có bằng chứng trong dự án', known:'Đã có kiến thức, chưa có dự án chứng minh', unknown:'Chưa có đủ thông tin xác nhận', none:'Chưa có kinh nghiệm theo hồ sơ'};
/** What the file says about one skill. Silence means "unknown", never "does not know". */
export function skillStatus(career) {
  const proven = provenSkills(career), ids = names => new Set(names.map(name=>skillIdFor(name)).filter(Boolean));
  const profile = career.profile, known = ids(profile.known), none = ids(profile.none), weak = declaredOnly(career);
  for (const block of [...profile.experience,...profile.projects]) for (const id of detectSkills(block.bullets.join('\n')).keys()) known.add(id);
  const status = id => proven.has(id) ? 'proven' : known.has(id) ? 'known' : none.has(id) ? 'none' : 'unknown';
  return {status, proven, weak, known};
}
const worth = {proven:1, known:.6, unknown:0, none:0};

function rankProjects(career, jd) {
  const wanted = new Map(jd.skills.map(skill=>[skill.id,skill.weight])), total = [...wanted.values()].reduce((a,b)=>a+b,0) || 1;
  const allowed = new Set(cvProjects(career).map(record=>record.projectId));
  return career.evidence.filter(record=>!isBlocked(record,career) && isOwnWork(record)).map(record=>{
    const hits = [...new Map(record.items.filter(item=>counts(item) && wanted.has(item.skill)).map(item=>[item.skill,item])).values()];
    const cover = hits.reduce((sum,item)=>sum+wanted.get(item.skill),0)/total, quality = projectQuality(record);
    return {id:record.projectId, name:record.name, repo:record.repo, demo:record.demo, allowed:allowed.has(record.projectId), cover, quality, score:cover*.8+cover*(quality.score/quality.total)*.2,
      hits:hits.sort((a,b)=>wanted.get(b.skill)-wanted.get(a.skill))};
  }).filter(item=>item.hits.length).sort((a,b)=>b.score-a.score);
}

/** Each part returns low/high in 0..1, or null when the post says nothing about it. */
function parts(job, career, jd, screen, status) {
  const total = jd.skills.reduce((sum,skill)=>sum+skill.weight,0), sum = value => total ? jd.skills.reduce((s,skill)=>s+skill.weight*value(skill),0)/total : 0;
  const projects = rankProjects(career,jd), years = career.profile.experienceMonths/12;
  const out = {technical:null, projects:null, experience:null, education:null, language:null, location:null};
  if (jd.skills.length) {
    out.technical = {low:sum(skill=>worth[status(skill.id)]), high:sum(skill=>status(skill.id)==='unknown'?worth.known:worth[status(skill.id)]), note:jd.skills.length+' kỹ năng nhận ra trong JD'};
    // Two projects together are how a junior candidate usually makes the case.
    const covered = new Set(projects.slice(0,2).flatMap(item=>item.hits.map(hit=>hit.skill)));
    const value = sum(skill=>covered.has(skill.id)?1:0);
    out.projects = {low:value, high:value, note:projects.length?'Dựa trên '+projects.slice(0,2).map(item=>item.name).join(', '):career.evidence.length?'Chưa có dự án nào khớp kỹ năng trong JD':'Chưa quét dự án GitHub nào'};
  }
  if (job.experience) {
    const short = Math.max(0,job.experience.min-years), value = Math.max(0,1-short/2.5);
    out.experience = {low:value, high:value, note:`JD cần ${job.experience.min} năm, hồ sơ có ${career.profile.experienceMonths} tháng`};
  } else if (job.employmentType==='internship' || /fresher|junior|entry|moi tot nghiep/.test(fold(job.level+' '+job.title))) out.experience = {low:1, high:1, note:'Tin dành cho Fresher/Junior/Thực tập'};
  if (jd.degree || jd.itMajor) {
    const it = /cong nghe thong tin|cntt|computer|software|\bai\b|tri tue nhan tao|information technology/.test(fold(career.profile.major)), degree = career.profile.degree;
    const low = jd.degree==='advanced' ? .3 : jd.degree==='bachelor' ? (degree==='graduated'?1:degree==='student'?.6:.7) : 1;
    out.education = {low:it?low:low*.5, high:it?(degree==='unknown'&&jd.degree!=='advanced'?1:low):low*.5, note:jd.degree==='bachelor'&&degree!=='graduated'?'JD cần bằng đại học; hồ sơ '+(degree==='student'?'đang học':'chưa ghi tình trạng tốt nghiệp'):jd.degree==='advanced'?'JD nêu bằng sau đại học':'Đúng nhóm ngành CNTT'};
  }
  if (jd.languages.length) {
    const spoken = career.profile.languages.map(fold), key = {'Tiếng Anh':/anh|english|ielts|toeic/,'Tiếng Nhật':/nhat|japan|jlpt/,'Tiếng Hàn':/han|korea|topik/,'Tiếng Trung':/trung|chinese|hsk/};
    const have = jd.languages.filter(name=>spoken.some(value=>key[name].test(value)));
    out.language = {low:have.length/jd.languages.length, high:spoken.length?have.length/jd.languages.length:1, note:have.length===jd.languages.length?'Hồ sơ có '+have.join(', '):'Chưa ghi trình độ '+jd.languages.filter(name=>!have.includes(name)).join(', ')};
  }
  if (screen.where!=='unknown') out.location = {low:screen.where==='yes'?1:0, high:screen.where==='yes'?1:0, note:screen.where==='yes'?'Đúng địa điểm hoặc hình thức đã chọn':'Ngoài phạm vi đã chọn'};
  return {out, projects};
}

export function matchJob(job, career, today) {
  const jd = analyzeJd(job), screen = screenJob(job,career.criteria,today), {status,proven,weak} = skillStatus(career);
  const {out, projects} = parts(job,career,jd,screen,status);
  const all = Object.values(career.weights).reduce((a,b)=>a+b,0) || 1;
  let low = 0, high = 0, used = 0;
  const detail = Object.entries(career.weights).map(([key,weight])=>{
    const part = out[key];
    if (part) {low += part.low*weight;high += part.high*weight;used += weight;}
    return {key, label:weightNames[key], weight, value:part?Math.round(part.low*100):null, note:part?.note||'JD không nêu, không tính vào điểm'};
  });
  // Without skills there is nothing to compare, so there is no score to show.
  const score = used && jd.skills.length ? Math.round(low/used*100) : null, best = score==null ? null : Math.round(high/used*100);
  const skills = jd.skills.map(skill=>({...skill, label:skillLabel(skill.id), status:status(skill.id), weak:weak.has(skill.id), evidence:(proven.get(skill.id)||[]).slice(0,3)}));
  const met = skills.filter(skill=>skill.status==='proven'||skill.status==='known'), gaps = skills.filter(skill=>skill.status!=='proven');
  const missing = skills.filter(skill=>skill.mode==='required' && (skill.status==='unknown'||skill.status==='none')).map(skill=>skill.label+(skill.status==='unknown'?' (chưa xác nhận trong hồ sơ)':''));
  if (job.experience && job.experience.min > career.profile.experienceMonths/12+.05) missing.push(`Kinh nghiệm ${job.experience.min} năm`);
  if (jd.degree==='bachelor' && career.profile.degree!=='graduated') missing.push('Bằng đại học'+(career.profile.degree==='unknown'?' (chưa xác nhận trong hồ sơ)':''));
  if (jd.degree==='advanced') missing.push('Bằng sau đại học');
  for (const name of jd.languages) if (!out.language || out.language.low<1) missing.push(name+' (chưa ghi trình độ)');
  const strengths = [...projects.slice(0,3).map(item=>`${item.name}: có mã nguồn dùng ${item.hits.slice(0,4).map(hit=>skillLabel(hit.skill)).join(', ')}`),
    ...(out.experience?.low===1 ? [out.experience.note] : [])];
  return {score, best, coverage:Math.round(used/all*100), detail, skills, met, gaps, missing:[...new Set(missing)], projects, strengths, screen, jd, verdict:verdict(score,screen,skills,missing,career)};
}

function verdict(score, screen, skills, missing, career) {
  const reasons = [];
  if (screen.excluded.length) return {code:'no', label:'Không nên ứng tuyển', reasons:screen.excluded};
  if (score==null) return {code:'info', label:'Chưa đủ dữ liệu', reasons:['Bổ sung nội dung JD để Lab nhận ra kỹ năng yêu cầu.']};
  const required = skills.filter(skill=>skill.mode==='required'), ok = required.filter(skill=>skill.status==='proven'||skill.status==='known').length;
  if (required.length) reasons.push(`Đáp ứng ${ok}/${required.length} kỹ năng bắt buộc nhận ra được`);
  if (missing.length) reasons.push('Cần xử lý: '+missing.slice(0,4).join(', '));
  reasons.push(...screen.confirm,...screen.notes);
  // One recognised skill can score 100 and still say very little.
  const thin = skills.length<2;
  if (thin) reasons.push('Chỉ nhận ra 1 kỹ năng trong JD, điểm chưa nói được nhiều. Đọc kỹ tin gốc.');
  const ratio = required.length ? ok/required.length : score/100;
  const code = score>=career.criteria.highScore && ratio>=.6 && !thin && !screen.confirm.length ? 'yes' : score>=40 || screen.confirm.length && score>=35 ? 'maybe' : 'low';
  return {code, label:{yes:'Nên ứng tuyển',maybe:'Cân nhắc',low:'Chưa phù hợp nhiều'}[code], reasons};
}
