// Career Lab data: defaults, limits and normalisation for state.career.
// The slice carries its own schema number, so the Lab backup stays at version 3:
// an older Lab build keeps the unknown key untouched and a rollback loses nothing.
import {cleanLink} from '../app/core.js';
import {isClock, isDay} from '../workspace/calendar.js';
import {cleanText, isPerk, parseSalary, squeeze, validEmail} from './career-text.js';
import {validateOutput} from './career-ai.js';

export const careerSchema = 1;
export const limits = {jobs:600, description:12000, letter:8000, notes:4000, history:200, cvs:80, evidence:100, usage:300};

export const stages = [
  ['discovered','Mới phát hiện'], ['reviewed','Đã xem'], ['interested','Quan tâm'], ['cv_prepared','Đã chuẩn bị CV'],
  ['applied','Đã ứng tuyển'], ['hr_screening','HR sàng lọc'], ['assessment','Bài đánh giá'],
  ['technical_interview','Phỏng vấn kỹ thuật'], ['final_interview','Phỏng vấn cuối'], ['offer','Offer'],
  ['rejected','Bị từ chối'], ['withdrawn','Đã rút'], ['expired','Hết hạn'],
];
export const stageName = Object.freeze(Object.fromEntries(stages));
export const beforeApply = new Set(['discovered','reviewed','interested','cv_prepared']);
export const afterApply = new Set(['applied','hr_screening','assessment','technical_interview','final_interview','offer']);
export const closedStages = new Set(['rejected','withdrawn','expired']);

export const workModes = {onsite:'Tại văn phòng', hybrid:'Hybrid', remote:'Remote', unknown:'Chưa rõ'};
export const employmentTypes = {fulltime:'Toàn thời gian', parttime:'Bán thời gian', internship:'Thực tập', contract:'Hợp đồng / Freelance', unknown:'Chưa rõ'};
export const allowanceNames = {paid:'Có trợ cấp', unpaid:'Không lương', unknown:'Chưa rõ trợ cấp'};
export const reliabilityNames = {official:'Trang tuyển dụng chính thức', board:'Nền tảng việc làm', imported:'Trích từ trang bạn đã mở', manual:'Nhập tay'};

export const defaultWeights = Object.freeze({technical:35, projects:25, experience:15, education:10, language:5, location:10});
export const weightNames = {technical:'Kỹ năng kỹ thuật', projects:'Mức liên quan của dự án', experience:'Kinh nghiệm', education:'Học vấn', language:'Ngoại ngữ', location:'Địa điểm & hình thức'};

export const defaultCriteria = () => ({
  primaryRoles:['AI Engineer','AI Agent Engineer','AI Automation Engineer','Applied AI Engineer','Generative AI Engineer','LLM Engineer','AI Application Developer','Machine Learning Engineer'],
  secondaryRoles:['Python Backend Developer','Software Engineer','Full-stack Developer','Data Engineer','Computer Vision Engineer','QA Automation Engineer'],
  locations:['Hồ Chí Minh'], remote:true, hybrid:true, maxYears:1, stretchYears:2,
  excludedLevels:['Senior','Lead','Manager','Principal','Staff','Head of','Director','Trưởng phòng','Trưởng nhóm','Quản lý'],
  excludedRoles:['IT Support','Technical Support','Support Engineer','Helpdesk','Help desk','Service desk','AI Art','AI Artist','AI Content Creator','AI Video Editor','Prompt Artist','Designer'],
  excludeUnpaid:true, highScore:65,
});

// Sources that answer a plain browser request. Each one is off-limits to nothing
// but its own public endpoint; login-walled boards use manual import instead.
export const defaultSources = () => [
  {id:'remotive', type:'remotive', name:'Remotive', token:'', enabled:true},
  {id:'jobicy', type:'jobicy', name:'Jobicy', token:'', enabled:true},
  {id:'remoteok', type:'remoteok', name:'Remote OK', token:'', enabled:true},
  {id:'wwr', type:'wwr', name:'We Work Remotely', token:'', enabled:true},
  {id:'endava', type:'smartrecruiters', name:'Endava', token:'Endava', enabled:true},
  {id:'bosch', type:'smartrecruiters', name:'Bosch', token:'BoschGroup', enabled:true},
  {id:'grab', type:'smartrecruiters', name:'Grab', token:'Grab', enabled:true},
  {id:'axon', type:'greenhouse', name:'Axon', token:'axon', enabled:true},
];
export const sourceTypes = {greenhouse:'Greenhouse', lever:'Lever', ashby:'Ashby', smartrecruiters:'SmartRecruiters',
  remotive:'Remotive', jobicy:'Jobicy', remoteok:'Remote OK', wwr:'We Work Remotely'};
export const companySources = new Set(['greenhouse','lever','ashby','smartrecruiters']);

export const cvProfiles = [
  {id:'ai', name:'AI Engineer', focus:['llm','rag','agents','python','ml','dl','pytorch','mcp','langchain','vectordb']},
  {id:'automation', name:'AI Automation Engineer', focus:['automation','agents','llm','appsscript','python','javascript','rest','mcp','prompt']},
  {id:'aiml', name:'AI/ML Engineer', focus:['ml','dl','python','pytorch','tensorflow','sklearn','pandas','statistics','mlops','nlp']},
  {id:'cv', name:'Computer Vision Engineer', focus:['cv','opencv','mediapipe','dl','pytorch','onnx','edge','python']},
  {id:'backend', name:'Backend Developer', focus:['python','rest','fastapi','django','flask','nodejs','sql','postgres','docker','redis','microservices']},
  {id:'software', name:'Software Engineer', focus:['oop','dsa','javascript','typescript','python','java','csharp','sql','git','testing']},
  {id:'fullstack', name:'Full-stack Developer', focus:['javascript','typescript','react','nextjs','nodejs','htmlcss','rest','sql','docker']},
  {id:'qa', name:'QA Automation Engineer', focus:['testing','playwright','seleniumqa','apitest','manualtest','cicd','python','javascript']},
];

export const aiProviders = {claude:'Claude API', gemini:'Gemini API', openai:'API tương thích OpenAI', ollama:'Ollama (máy cá nhân)'};
export const defaultAi = () => ({provider:'', baseUrl:'', model:'', fallbackModel:'', consent:false, maxPerHour:10, inputPrice:0, outputPrice:0});

export const defaultProfile = () => ({
  personal:{name:'Vũ Phạm Minh Thức', email:'', phone:'', location:'Thành phố Hồ Chí Minh', website:'', github:'https://github.com/vpm1nthuc', linkedin:''},
  headline:'', summary:'', experienceMonths:0, degree:'unknown', major:'',
  education:[], experience:[], projects:[], certifications:[], languages:[], known:[], none:[], updatedAt:'',
});

export function defaultCareer() {
  return {schema:careerSchema, criteria:defaultCriteria(), weights:{...defaultWeights}, sources:defaultSources(), sourceStates:{},
    blockedProjects:['Nico Tells'], profile:defaultProfile(), jobs:[], cvs:[], evidence:[], ai:defaultAi(), aiUsage:[]};
}

const text = (value, max=400) => typeof value === 'string' || typeof value === 'number' ? squeeze(value).slice(0,max) : '';
const long = (value, max) => typeof value === 'string' ? cleanText(value).slice(0,max) : '';
const list = value => Array.isArray(value) ? value : [];
const words = (value, max=60) => [...new Set(list(value).map(item=>text(item,120)).filter(Boolean))].slice(0,max);
const num = (value, min, max, fallback) => Number.isFinite(value) ? Math.min(max,Math.max(min,value)) : fallback;
const pick = (value, options, fallback) => typeof value === 'string' && Object.hasOwn(options,value) ? value : fallback;
const day = value => isDay(value) ? value : '';
const stamp = value => typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : '';
const object = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const newId = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);

function salary(value) {
  const {min, max, currency} = object(value);
  if (![min,max].every(n=>Number.isFinite(n) && n >= 0) || (!min && !max)) return null;
  return {min, max, currency:text(currency,8)||'VND', period:pick(value.period,{year:1,month:1,hour:1},''), text:text(value.text,160)};
}
function experience(value) {
  if (!Number.isFinite(value?.min)) return null;
  return {min:value.min, max:Number.isFinite(value.max)?value.max:null, text:text(value.text,160)};
}

function normalizeAnalysis(value) {
  try {return value ? {at:stamp(value.at), provider:text(value.provider,40), model:text(value.model,160), prompt:text(value.prompt,40), key:text(value.key,80), result:validateOutput(value.result)} : null;}
  catch {return null;}
}

/** Coerces one job. Missing facts stay empty; nothing is guessed here. */
export function normalizeJob(input) {
  const raw = object(input), id = text(raw.id,200) || newId();
  const discoveredAt = stamp(raw.discoveredAt) || new Date().toISOString();
  return {
    id, company:text(raw.company,200), title:text(raw.title,240) || 'Chưa rõ chức danh', description:long(raw.description,limits.description),
    requirements:long(raw.requirements,6000), location:text(raw.location,300), workMode:pick(raw.workMode,workModes,'unknown'),
    employmentType:pick(raw.employmentType,employmentTypes,'unknown'), level:text(raw.level,80), experience:experience(raw.experience),
    // Earlier versions could store a training budget as the salary. Read the post again in that case.
    salary:salary(isPerk(raw.salary?.text) ? parseSalary(raw.description) : raw.salary),
    allowance:pick(raw.allowance,allowanceNames,'unknown'), allowanceText:text(raw.allowanceText,160),
    postedAt:day(raw.postedAt), deadline:day(raw.deadline), discoveredAt, verifiedAt:stamp(raw.verifiedAt), closedAt:stamp(raw.closedAt),
    url:cleanLink(raw.url), email:validEmail(raw.email), contact:text(raw.contact,240), reliability:pick(raw.reliability,reliabilityNames,'manual'),
    sources:list(raw.sources).slice(0,20).map(item=>({source:text(item?.source,80), url:cleanLink(item?.url), externalId:text(item?.externalId,200), seenAt:stamp(item?.seenAt)})),
    status:pick(raw.status,stageName,'discovered'), notes:long(raw.notes,limits.notes), repostOf:text(raw.repostOf,200), relatedTo:text(raw.relatedTo,200),
    cvId:text(raw.cvId,200), cvFile:text(raw.cvFile,240), appliedAt:day(raw.appliedAt), coverLetter:long(raw.coverLetter,limits.letter),
    draft:raw.draft ? {kind:text(raw.draft.kind,40), to:validEmail(raw.draft.to), subject:text(raw.draft.subject,300), body:long(raw.draft.body,limits.letter),
      attachment:text(raw.draft.attachment,240), savedAt:stamp(raw.draft.savedAt)} : null,
    interviews:list(raw.interviews).slice(0,40).filter(item=>item && typeof item==='object').map(item=>({id:text(item.id,200)||newId(), kind:text(item.kind,80),
      date:day(item.date), time:isClock(item.time)?item.time:'', minutes:Math.round(num(item.minutes,5,600,60)), place:text(item.place,500), notes:long(item.notes,4000)})),
    followUp:day(raw.followUp),
    history:list(raw.history).slice(-limits.history).map(item=>({at:stamp(item?.at), from:text(item?.from,40), to:text(item?.to,40), note:text(item?.note,400)})).filter(item=>item.at),
    analysis:normalizeAnalysis(raw.analysis),
    updatedAt:stamp(raw.updatedAt) || discoveredAt,
  };
}

export const evidenceKinds = {code:'Mã nguồn', config:'Cấu hình', test:'Kiểm thử', dependency:'Chỉ khai báo dependency', user:'Bạn xác nhận'};
export function normalizeEvidence(input) {
  const raw = object(input), stats = object(raw.stats), about = object(raw.about);
  return {
    projectId:text(raw.projectId,512), name:text(raw.name,200), repo:cleanLink(raw.repo), demo:cleanLink(raw.demo), fork:raw.fork===true, commit:text(raw.commit,64), scannedAt:stamp(raw.scannedAt),
    commits:Number.isInteger(raw.commits)&&raw.commits>=0?raw.commits:null, allowed:raw.allowed===true, confirmed:raw.confirmed===true,
    stats:{files:num(stats.files,0,1e6,0), unread:num(stats.unread,0,1e6,0), tests:num(stats.tests,0,1e6,0), readme:stats.readme===true, runGuide:stats.runGuide===true, manifest:stats.manifest===true,
      ci:stats.ci===true, deploy:stats.deploy===true, docs:stats.docs===true, license:stats.license===true, lastCommit:day(stats.lastCommit)},
    items:list(raw.items).slice(0,300).filter(item=>item?.skill && Object.hasOwn(evidenceKinds,item.kind)).map(item=>({skill:text(item.skill,40), kind:item.kind,
      path:text(item.path,400), url:cleanLink(item.url), note:text(item.note,400)})),
    about:{goal:long(about.goal,1200), role:text(about.role,200), work:long(about.work,3000), state:text(about.state,80), demoState:text(about.demoState,80), tests:text(about.tests,300)},
  };
}

function blocks(value, fields) {
  return list(value).slice(0,40).map(item=>({...Object.fromEntries(fields.map(key=>[key,text(item?.[key],300)])),
    bullets:list(item?.bullets).map(line=>text(line,600)).filter(Boolean).slice(0,20)}));
}
export const degrees = {unknown:'Chưa nêu', student:'Đang học', graduated:'Đã tốt nghiệp'};
export function normalizeProfile(input) {
  const raw = object(input), base = defaultProfile(), personal = object(raw.personal);
  return {
    personal:{name:text(personal.name ?? base.personal.name,160), email:validEmail(personal.email), phone:text(personal.phone,40),
      location:text(personal.location ?? base.personal.location,200), website:cleanLink(personal.website),
      github:cleanLink(personal.github ?? base.personal.github), linkedin:cleanLink(personal.linkedin)},
    headline:text(raw.headline,200), summary:long(raw.summary,2000), experienceMonths:Math.round(num(raw.experienceMonths,0,600,base.experienceMonths)),
    degree:pick(raw.degree,degrees,'unknown'), major:text(raw.major ?? base.major,200),
    education:blocks(raw.education,['school','degree','period']), experience:blocks(raw.experience,['company','role','period']),
    projects:blocks(raw.projects,['name','role','period','projectId']), certifications:words(raw.certifications,40), languages:words(raw.languages,20),
    known:words(raw.known,120), none:words(raw.none,120), updatedAt:stamp(raw.updatedAt),
  };
}

export function normalizeDoc(input) {
  const raw = object(input);
  return {lang:raw.lang==='vi'?'vi':'en', name:text(raw.name,160), title:text(raw.title,200), contact:words(raw.contact,12), summary:long(raw.summary,3000),
    skills:list(raw.skills).slice(0,20).map(group=>({name:text(group?.name,80), items:words(group?.items,60)})), experience:blocks(raw.experience,['company','role','period']),
    projects:blocks(raw.projects,['projectId','name','role','period']).map((item,i)=>({...item, tech:words(raw.projects[i]?.tech,20), repo:cleanLink(raw.projects[i]?.repo), demo:cleanLink(raw.projects[i]?.demo)})),
    education:blocks(raw.education,['school','degree','period']), certifications:words(raw.certifications,40), languages:words(raw.languages,20)};
}

export function normalizeCriteria(input) {
  const raw = object(input), base = defaultCriteria();
  const maxYears = num(raw.maxYears,0,30,base.maxYears);
  return {...Object.fromEntries(['primaryRoles','secondaryRoles','locations','excludedLevels','excludedRoles'].map(key=>[key,Array.isArray(raw[key])?words(raw[key],80):base[key]])),
    remote:raw.remote!==false, hybrid:raw.hybrid!==false, maxYears, stretchYears:Math.max(maxYears,num(raw.stretchYears,0,30,base.stretchYears)),
    excludeUnpaid:raw.excludeUnpaid!==false, highScore:num(raw.highScore,1,100,base.highScore)};
}
export function normalizeWeights(input) {
  const raw = object(input), next = Object.fromEntries(Object.entries(defaultWeights).map(([key,value])=>[key,num(raw[key],0,100,value)]));
  return Object.values(next).some(value=>value>0) ? next : {...defaultWeights};
}
export function normalizeCareer(input) {
  if (input == null) return defaultCareer();
  if (typeof input !== 'object' || Array.isArray(input)) throw Error('Dữ liệu Career Lab không hợp lệ.');
  // Written by a newer Lab: hand it back unchanged instead of dropping fields.
  if (Number.isInteger(input.schema) && input.schema > careerSchema) return input;
  for (const [key,max] of /** @type {[string,number][]} */([['jobs',3000],['cvs',1000],['evidence',1000]]))
    if (input[key] != null && (!Array.isArray(input[key]) || input[key].length > max)) throw Error('Danh sách Career Lab "'+key+'" không hợp lệ.');
  const ids = new Set(), base = defaultCareer(), ai = object(input.ai);
  const unique = item => {if (ids.has(item.id)) item.id = newId(); ids.add(item.id); return item;};
  return {
    schema:careerSchema, criteria:normalizeCriteria(input.criteria), weights:normalizeWeights(input.weights),
    sources:Array.isArray(input.sources) ? input.sources.slice(0,60).filter(item=>item && Object.hasOwn(sourceTypes,item.type)).map(item=>({id:text(item.id,120)||newId(),
      type:item.type, name:text(item.name,120)||sourceTypes[item.type], token:text(item.token,120), enabled:item.enabled!==false})) : base.sources,
    sourceStates:Object.fromEntries(Object.entries(object(input.sourceStates)).slice(0,80).map(([key,item])=>[key,{at:stamp(item?.at), ok:item?.ok===true, message:text(item?.message,240)}])),
    blockedProjects:Array.isArray(input.blockedProjects) ? words(input.blockedProjects,60) : base.blockedProjects,
    profile:normalizeProfile(input.profile), jobs:list(input.jobs).map(normalizeJob).map(unique),
    cvs:list(input.cvs).filter(item=>item?.doc && typeof item.doc==='object').map(item=>unique({id:text(item.id,200)||newId(), name:text(item.name,200)||'CV', profile:text(item.profile,40), jobId:text(item.jobId,200),
      lang:item.lang==='vi'?'vi':'en', createdAt:stamp(item.createdAt)||new Date().toISOString(), confirmed:words(item.confirmed,200), doc:normalizeDoc(item.doc)})),
    evidence:list(input.evidence).map(normalizeEvidence).filter(item=>item.projectId),
    ai:{provider:pick(ai.provider,aiProviders,''), baseUrl:cleanLink(ai.baseUrl), model:text(ai.model,160), fallbackModel:text(ai.fallbackModel,160), consent:ai.consent===true,
      maxPerHour:Math.round(num(ai.maxPerHour,1,200,10)), inputPrice:num(ai.inputPrice,0,10000,0), outputPrice:num(ai.outputPrice,0,10000,0)},
    aiUsage:list(input.aiUsage).slice(-limits.usage).map(item=>({at:stamp(item?.at), provider:text(item?.provider,40), model:text(item?.model,160), ok:item?.ok===true,
      input:Number.isFinite(item?.input)?item.input:null, output:Number.isFinite(item?.output)?item.output:null, cost:Number.isFinite(item?.cost)?item.cost:null, prompt:text(item?.prompt,40)})).filter(item=>item.at),
  };
}
export const careerIsNewer = career => Number.isInteger(career?.schema) && career.schema > careerSchema;
