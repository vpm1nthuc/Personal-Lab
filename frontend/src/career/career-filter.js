// Rule-based screening against the user's criteria, and duplicate detection.
import {canonical} from '../app/core.js';
import {fold, squeeze} from './career-text.js';
import {closedStages, beforeApply} from './career-model.js';

const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const hasWord = (folded, term) => {
  const word = fold(term).trim();
  const pattern = word==='senior' ? '(?:senior|sr)' : escape(word).replace(/[\s-]+/g,'[\\s-]*');
  return !!word && new RegExp('(?<![a-z0-9])'+pattern+'(?![a-z0-9])').test(folded);
};
const beginner = /\b(?:junior|fresher|intern(?:ship)?|entry.?level|graduate|trainee)\b|thuc tap|moi tot nghiep/;

// Roles are matched by meaning rather than exact title: "Backend Developer (Python)"
// and "Python Backend Engineer" both satisfy "Python Backend Developer".
const same = {developer:'eng',engineer:'eng',programmer:'eng',dev:'eng',engineering:'eng',swe:'software eng','lap trinh vien':'eng','ky su':'eng',
  'machine learning':'ml','artificial intelligence':'ai','tri tue nhan tao':'ai','generative ai':'genai','gen ai':'genai','large language model':'llm','full stack':'fullstack','full-stack':'fullstack',
  'back end':'backend','back-end':'backend','phan mem':'software','thi giac may tinh':'computer vision',tester:'qa eng',sdet:'qa automation eng',test:'qa','quality assurance':'qa',qc:'qa',agentic:'agent',agents:'agent','thuc tap sinh':'intern'};
const synonyms = Object.entries(same).sort((a,b)=>b[0].length-a[0].length).map(([from,to])=>[new RegExp('\\b'+from.replace(/[ -]/g,'[ -]')+'\\b','g'),to]);
export function titleTokens(value) {
  let text = fold(value).replace(/c\+\+/g,'cpp').replace(/c#/g,'csharp').replace(/\.net/g,'dotnet').replace(/ai\/ml|ml\/ai/g,'ai ml');
  for (const [pattern,to] of synonyms) text = text.replace(pattern,String(to));
  return new Set(text.replace(/[^a-z0-9]+/g,' ').trim().split(' ').filter(Boolean));
}
// "Software Engineer" on its own should not bring in embedded and C++ openings. A role that
// names the field ("Embedded Software Engineer") still does, and so does a title that also
// names a web or AI stack.
const deviceField = ['embedded','firmware','cpp','bootloader','autosar','rtos','telematics','hmi','fpga','plc','nhung'];
const otherStack = ['python','backend','fullstack','web','cloud','data','java','ai','ml','llm','genai'];
const deviceOnly = tokens => deviceField.some(word=>tokens.has(word)) && !otherStack.some(word=>tokens.has(word));
const optional = new Set(['applied','application']);
function roleFits(tokens, role) {
  const need = [...titleTokens(role)].filter(word=>!optional.has(word));
  // A tester of AI products is a QA opening, not an AI engineering one.
  if (tokens.has('qa') && !need.includes('qa')) return false;
  if (deviceOnly(tokens) && need.every(word=>word==='software'||word==='eng')) return false;
  return need.length>0 && need.every(word=>tokens.has(word) || (word==='eng' && tokens.has('intern') && !tokens.has('analyst')) ||
    (word==='ai' && (tokens.has('genai')||tokens.has('llm'))) || (word==='genai' && tokens.has('llm')));
}
export function rolePriority(title, criteria) {
  const tokens = titleTokens(title);
  return criteria.primaryRoles.some(role=>roleFits(tokens,role)) ? 'primary' : criteria.secondaryRoles.some(role=>roleFits(tokens,role)) ? 'secondary' : '';
}
export const matchesRole = (title, criteria) => !!rolePriority(title,criteria);

/** @type {[string,RegExp][]} */
const cityAliases = [['ho chi minh',/ho chi minh|\bhcmc?\b|tp\.? ?hcm|sai ?gon|thu duc|quan \d|district \d/],['ha noi',/ha ?noi|\bhn\b|cau giay|nam tu liem/],['da nang',/da ?nang/]];
function inLocation(folded, wanted) {
  const name = fold(wanted).replace(/^(?:thanh pho|tp\.?)\s*/,''), alias = cityAliases.find(([city])=>name.includes(city));
  return alias ? /** @type {RegExp} */(alias[1]).test(folded) : folded.includes(name);
}
const openToVietnam = /viet ?nam|\bvn\b|\basia\b|apac|asia.pacific|south.?east asia|\bsea\b|worldwide|anywhere|global|any(?: country| location)|toan cau/;
const otherRegion = /\b(?:usa?|u\.s\.|united states|canada|mexico|north america|latin america|latam|south america|argentina|brazil|colombia|chile|europe|emea|eu|uk|united kingdom|ireland|germany|france|spain|portugal|poland|romania|ukraine|greece|czech(?:ia| republic)|serbia|turkiye|bulgaria|hungary|croatia|austria|belgium|denmark|norway|finland|estonia|latvia|lithuania|peru|uruguay|costa rica|bangladesh|sri lanka|hong kong|netherlands|italy|sweden|switzerland|israel|turkey|africa|kenya|nigeria|egypt|india|pakistan|philippines|indonesia|australia|new zealand|japan|korea|china|taiwan|singapore|malaysia|thailand|americas?|oceania|middle east|uae|new york|california|texas|london|berlin)\b/;

/** Remote posts often limit the countries they hire from. */
export function remoteEligibility(job) {
  const place = fold(job.location).replace(/\bremote\b|tu xa/g,' ');
  if (openToVietnam.test(place)) return 'yes';
  if (otherRegion.test(place)) return 'no';
  // A named place we do not recognise is a question for the recruiter, not a yes.
  if (/[a-z]{3}/.test(place)) return 'unknown';
  const text = fold(job.description);
  if (/(?:must (?:be|reside|live)|only|authorized to work|based) (?:\w+ ){0,3}(?:in )?(?:the )?(?:us|u\.s\.|usa|united states|canada|uk|united kingdom|eu|europe)\b|(?:us|u\.s\.|usa|uk|eu)[- ](?:only|based|citizens?)/.test(text)) return 'no';
  if (/work from anywhere|hire (?:globally|worldwide)|fully distributed worldwide|toan cau/.test(text)) return 'yes';
  return 'unknown';
}

export function daysLeft(job, today) {
  return job.deadline ? Math.round((Date.parse(job.deadline)-Date.parse(today))/864e5) : null;
}

/** match → fits, stretch → worth a look, confirm → a fact is missing, excluded → breaks a rule. */
export function screenJob(job, criteria, today) {
  const title = fold(job.title), excluded = [], confirm = [], notes = [];
  const priority = rolePriority(job.title,criteria);
  const level = criteria.excludedLevels.find(word=>hasWord(title,word));
  if (level) {
    if (beginner.test(title)) confirm.push(`Chức danh vừa ghi ${level} vừa nhận cấp Junior/Fresher`);
    else excluded.push('Cấp bậc '+level);
  }
  const role = criteria.excludedRoles.find(word=>hasWord(title,word));
  if (role && !(role==='Designer' && priority)) excluded.push('Vị trí loại trừ: '+role);
  if (!priority && !role && deviceOnly(titleTokens(job.title))) excluded.push('Lập trình nhúng/C++, ngoài các vị trí đã chọn');
  else if (!priority && !role) notes.push('Chức danh ngoài danh sách ưu tiên');

  if (job.deadline && job.deadline < today) excluded.push('Đã hết hạn ngày '+job.deadline.split('-').reverse().join('/'));
  else if (job.status==='expired') excluded.push('Đã đánh dấu hết hạn');
  else if (job.closedAt) excluded.push('Không còn trên trang tuyển dụng');

  const place = fold(job.location), near = criteria.locations.some(name=>inLocation(place,name));
  let where = 'unknown';
  if (job.workMode==='remote') {
    if (!criteria.remote && !near) {excluded.push('Remote đang tắt trong tiêu chí');where='no';}
    else {
      const eligible = near ? 'yes' : remoteEligibility(job);
      where = eligible;
      if (eligible==='no') excluded.push('Remote không nhận ứng viên tại Việt Nam');
      if (eligible==='unknown') confirm.push('Chưa rõ có nhận ứng viên tại Việt Nam');
    }
  } else if (!place) confirm.push('Chưa rõ địa điểm');
  else if (near) {
    where = 'yes';
    if (job.workMode==='hybrid' && !criteria.hybrid) {excluded.push('Hybrid đang tắt trong tiêu chí');where='no';}
  } else {excluded.push('Ngoài địa điểm đã chọn');where='no';}

  let stretch = false;
  const years = job.experience?.min;
  if (years > criteria.stretchYears) excluded.push(`Yêu cầu từ ${years} năm kinh nghiệm`);
  else if (years > criteria.maxYears) {stretch = true;notes.push(`Yêu cầu ${years} năm, cần kỹ năng và dự án đủ mạnh`);}

  if (job.employmentType==='internship') {
    if (job.allowance==='unpaid' && criteria.excludeUnpaid) excluded.push('Thực tập không lương');
    if (job.allowance==='unknown') confirm.push('Chưa rõ trợ cấp thực tập');
  }
  return {bucket:excluded.length?'excluded':confirm.length?'confirm':stretch?'stretch':'match', priority, where, excluded, confirm, notes};
}
export const bucketNames = {match:'Đạt tiêu chí', stretch:'Cân nhắc thêm', confirm:'Cần xác nhận', excluded:'Bị loại'};

const hostIds = [
  ['linkedin',/(^|\.)linkedin\.com$/,url=>url.searchParams.get('currentJobId')||url.pathname.match(/\/jobs\/view\/(?:.*-)?(\d{6,})/)?.[1]],
  ['indeed',/(^|\.)indeed\.com$/,url=>url.searchParams.get('jk')||url.searchParams.get('vjk')],
  ['itviec',/(^|\.)itviec\.com$/,url=>url.pathname.match(/-(\d{3,})\/?$/)?.[1]],
  ['topcv',/(^|\.)topcv\.vn$/,url=>url.pathname.match(/\/(\d{4,})\.html$/)?.[1]||url.pathname.match(/-j(\d{4,})\.html$/)?.[1]],
  ['vietnamworks',/(^|\.)vietnamworks\.com$/,url=>url.pathname.match(/-(\d{5,})(?:-jv|-jd)?\/?$/)?.[1]],
  ['careerviet',/(^|\.)careerviet\.vn$/,url=>url.pathname.match(/\.([0-9A-F]{6,})\.html$/i)?.[1]],
  ['smartrecruiters',/(^|\.)smartrecruiters\.com$/,url=>url.pathname.match(/\/(\d{9,})/)?.[1]],
  ['greenhouse',/(^|\.)greenhouse\.io$/,url=>url.pathname.match(/\/jobs\/(\d+)/)?.[1]||url.searchParams.get('gh_jid')],
];
/** A stable key for a post: platform + job id when the URL has one, otherwise the cleaned URL. */
export function urlKey(value) {
  const clean = canonical(value);
  if (!clean) return '';
  const url = new URL(clean);
  for (const [name,host,read] of hostIds) if (/** @type {RegExp} */(host).test(url.hostname)) {
    const id = /** @type {Function} */(read)(url);
    if (id) return name+':'+String(id).toLowerCase();
  }
  for (const key of [...url.searchParams.keys()]) if (/^(?:ref|refid|source|src|trackingid|trk|from|oga|gh_src|lever-source)$/i.test(key)) url.searchParams.delete(key);
  return url.hostname.replace(/^www\./,'')+url.pathname.replace(/\/$/,'').toLowerCase()+url.search;
}
const companyKey = value => fold(value).replace(/\b(?:cong ty|tnhh|co phan|cp|jsc|ltd|llc|inc|corp(?:oration)?|company|limited|group|viet ?nam|vietnam|co|tap doan|mtv|mot thanh vien)\b/g,' ').replace(/[^a-z0-9]+/g,'');
const placeKey = job => job.workMode==='remote' ? 'remote' : String(cityAliases.find(([,pattern])=>/** @type {RegExp} */(pattern).test(fold(job.location)))?.[0] || fold(job.location).replace(/[^a-z]+/g,'').slice(0,20));
const noise = new Set(['urgent','hot','new','gap','tuyen','dung','vn','vietnam','remote','hybrid','onsite','hcm','hcmc','hn','up','to','salary','m','f','d','x','the','at','in','for','and','of','a']);
const coreTokens = title => new Set([...titleTokens(squeeze(title).replace(/\([^)]*(?:hcm|ho chi minh|hanoi|remote|salary|upto|luong)[^)]*\)/gi,' '))].filter(word=>!noise.has(word)));

/** Compares one incoming job with a stored one.
 * same: one post or cross-posting · repost: the same opening published again · related: similar but distinct */
export function compareJobs(old, next) {
  const keys = job => new Set([urlKey(job.url),...job.sources.map(item=>urlKey(item.url)),...job.sources.map(item=>item.externalId?item.source+'#'+item.externalId:'')].filter(Boolean));
  const a = keys(old), b = keys(next);
  if ([...b].some(key=>a.has(key))) return 'same';
  const company = companyKey(old.company);
  if (!company || company!==companyKey(next.company)) return '';
  const left = coreTokens(old.title), right = coreTokens(next.title);
  // "AI Engineer" and "Senior AI Engineer" differ by one word but are different openings.
  if (!left.size || left.size!==right.size || ![...left].every(word=>right.has(word))) return '';
  const place = placeKey(old), other = placeKey(next);
  if (place && other && place!==other) return '';
  const platforms = job => new Set(job.sources.map(item=>item.source).filter(Boolean));
  const shared = [...platforms(next)].some(name=>platforms(old).has(name));
  if (!shared) return closedStages.has(old.status) || old.closedAt ? 'repost' : 'same';
  // Two ids on one platform: a repost only if the first one has ended or is clearly older.
  const gap = old.postedAt && next.postedAt ? (Date.parse(next.postedAt)-Date.parse(old.postedAt))/864e5 : 0;
  return closedStages.has(old.status) || old.closedAt || gap >= 21 ? 'repost' : 'related';
}

/** Adds fetched or imported jobs, merging duplicates into the stored record. */
export function mergeJobs(stored, incoming, max=600, now=new Date().toISOString()) {
  const jobs = [...stored], added = [], merged = [], full = [];
  for (const next of incoming) {
    let kind = '', index = -1;
    jobs.forEach((old,i)=>{
      const result = compareJobs(old,next);
      if (result && (!kind || result==='same' && kind!=='same')) {kind = result;index = i;}
    });
    if (kind==='same') {jobs[index] = combine(jobs[index],next,now);merged.push(jobs[index].id);continue;}
    if (jobs.length >= max) {full.push(next);continue;}
    const entry = {...next, repostOf:kind==='repost'?jobs[index].id:'', relatedTo:kind==='related'?jobs[index].id:'',
      history:[{at:now,from:'',to:next.status,note:kind==='repost'?'Đăng lại từ một tin đã có':kind==='related'?'Giống một tin khác nhưng mã tin riêng':'Thêm vào Career Lab'}]};
    jobs.unshift(entry);added.push(entry.id);
  }
  return {jobs, added, merged, full:full.length};
}
function combine(old, next, now) {
  const job = {...old}, sources = old.sources.map(item=>({...item}));
  for (const item of next.sources) {
    const known = sources.find(row=>row.source===item.source && (row.externalId===item.externalId || urlKey(row.url)===urlKey(item.url)));
    if (known) known.seenAt = item.seenAt||known.seenAt;
    else sources.push(item);
  }
  // A stored fact wins; an empty field takes the new one. Before review the longer post text wins.
  for (const key of ['company','location','postedAt','deadline','url','email','contact','salary','experience','requirements','level','allowanceText'])
    if (!job[key] && next[key]) job[key] = next[key];
  for (const key of ['workMode','employmentType','allowance']) if (job[key]==='unknown') job[key] = next[key];
  if (!job.description || (job.status==='discovered' && next.description.length > job.description.length)) {
    job.description = next.description;job.requirements = next.requirements||job.requirements;
  }
  if (next.verifiedAt) {job.verifiedAt = next.verifiedAt;job.closedAt = '';}
  return {...job, sources, updatedAt:now};
}

/** Re-checks stored posts against the employer's full list: still open, or gone since `now`. */
export function verifyListed(jobs, sourceId, openIds, now) {
  if (!openIds) return jobs;
  const open = new Set(openIds);
  return jobs.map(job=>{
    const own = job.sources.filter(item=>item.source===sourceId && item.externalId);
    if (!own.length) return job;
    if (own.some(item=>open.has(item.externalId))) return {...job, verifiedAt:now, closedAt:''};
    return job.closedAt ? job : {...job, closedAt:now, updatedAt:now};
  });
}
/** A stated deadline that has passed closes jobs the user has not applied to. */
export function expireJobs(jobs, today, now=new Date().toISOString()) {
  let changed = false;
  const next = jobs.map(job=>{
    if (!beforeApply.has(job.status) || !job.deadline || job.deadline >= today) return job;
    changed = true;
    return {...job, status:'expired', updatedAt:now, history:[...job.history,{at:now,from:job.status,to:'expired',note:'Hạn nộp trong tin đã qua'}]};
  });
  return changed ? next : jobs;
}
