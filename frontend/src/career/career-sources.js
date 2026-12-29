// One adapter per source with a public, documented, no-login endpoint. Each adapter
// returns {list, detail?}: drafts, plus an optional second request for the full post.
import {completeJob} from './career-import.js';
import {decodeEntities, fold, htmlToText, squeeze, salaryValue} from './career-text.js';
import {companySources} from './career-model.js';
import {dayAt} from '../workspace/calendar.js';
import {matchesRole, screenJob} from './career-filter.js';

const api = async (url, request, format='json') => {
  const controller = new AbortController(), timer = setTimeout(()=>controller.abort(),20000);
  try {
    const response = await request(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
    if (response.status===404) throw Error('Không tìm thấy trang tuyển dụng với mã này.');
    if (!response.ok) throw Error('HTTP '+response.status+(response.status===429?' · nguồn yêu cầu giãn cách lần gọi':''));
    return format==='json' ? await response.json() : await response.text();
  } catch (error) {
    if (error?.name==='AbortError') throw Error('Nguồn không trả lời trong 20 giây.');
    if (error instanceof TypeError) throw Error('Mạng hoặc CORS chặn nguồn này. Dùng nhập thủ công.');
    if (error instanceof SyntaxError) throw Error('Nguồn trả dữ liệu không đúng định dạng.');
    throw error;
  } finally {clearTimeout(timer);}
};
const rows = (value, name) => {
  if (!Array.isArray(value)) throw Error(name+' trả dữ liệu không đúng định dạng.');
  return value;
};
const safeToken = value => {
  if (!/^[\w.-]{1,100}$/.test(value||'')) throw Error('Mã trang tuyển dụng chỉ gồm chữ, số, dấu chấm, gạch ngang.');
  return encodeURIComponent(value);
};
const types = {'full-time':'fulltime',fulltime:'fulltime',full_time:'fulltime','part-time':'parttime',parttime:'parttime',part_time:'parttime',
  internship:'internship',intern:'internship',contract:'contract',freelance:'contract',temporary:'contract',contractor:'contract'};
const typeOf = value => types[fold(value).replace(/\s/g,'')] || 'unknown';
const usd = (min,max,currency='USD',period='year') => salaryValue(Number(min)||0,Number(max)||0,currency||'USD','',period);
const between = (block, tag) => block.match(new RegExp('<'+tag+'\\b[^>]*>([\\s\\S]*?)</'+tag+'>'))?.[1].replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/,'$1').trim() || '';

export const adapters = {
  greenhouse:{home:'https://boards.greenhouse.io/', async list(source,request) {
    const token = safeToken(source.token), data = await api(`https://boards-api.greenhouse.io/v1/boards/${token}/jobs`,request);
    return rows(data?.jobs,'Greenhouse').map(job=>({externalId:String(job.id), title:job.title, company:job.company_name||source.name, location:job.location?.name,
      url:job.absolute_url, postedAt:job.first_published, deadline:job.application_deadline}));
  }, async detail(source,draft,request) {
    const job = await api(`https://boards-api.greenhouse.io/v1/boards/${safeToken(source.token)}/jobs/${encodeURIComponent(draft.externalId)}`,request);
    return {...draft, description:job.content||''};
  }},
  smartrecruiters:{home:'https://jobs.smartrecruiters.com/', async list(source,request) {
    const token = safeToken(source.token), found = [];
    // Vietnam only: these employers publish thousands of posts elsewhere.
    for (let offset=0; offset<300; offset+=100) {
      const data = await api(`https://api.smartrecruiters.com/v1/companies/${token}/postings?country=vn&limit=100&offset=${offset}`,request);
      found.push(...rows(data?.content,'SmartRecruiters'));
      if (found.length >= data.totalFound || !data.content.length) break;
    }
    return found.map(job=>({externalId:String(job.id), title:job.name, company:job.company?.name||source.name,
      location:job.location?.fullLocation||[job.location?.city,job.location?.country==='vn'?'Vietnam':job.location?.country].filter(Boolean).join(', '),
      workMode:job.location?.remote?'remote':job.location?.hybrid?'hybrid':'unknown', postedAt:job.releasedDate,
      employmentType:job.experienceLevel?.id==='internship'?'internship':typeOf(job.typeOfEmployment?.label), level:['entry_level','associate','internship'].includes(job.experienceLevel?.id)?job.experienceLevel.label:'',
      url:`https://jobs.smartrecruiters.com/${token}/${encodeURIComponent(job.id)}`}));
  }, async detail(source,draft,request) {
    const job = await api(`https://api.smartrecruiters.com/v1/companies/${safeToken(source.token)}/postings/${encodeURIComponent(draft.externalId)}`,request);
    const part = job.jobAd?.sections||{};
    return {...draft, url:job.postingUrl||draft.url, description:[part.jobDescription,part.qualifications,part.additionalInformation]
      .filter(x=>x?.text).map(x=>squeeze(x.title)+'\n'+htmlToText(x.text)).join('\n\n')};
  }},
  lever:{home:'https://jobs.lever.co/', async list(source,request) {
    const data = await api(`https://api.lever.co/v0/postings/${safeToken(source.token)}?mode=json`,request);
    return rows(data,'Lever').map(job=>({externalId:String(job.id), title:job.text, company:source.name, location:[job.categories?.location,job.country].filter(Boolean).join(', '), url:job.hostedUrl,
      workMode:{remote:'remote',hybrid:'hybrid',onsite:'onsite','on-site':'onsite'}[job.workplaceType]||'unknown', postedAt:job.createdAt, employmentType:typeOf(job.categories?.commitment),
      description:[job.descriptionPlain,...(job.lists||[]).map(x=>squeeze(x.text)+':\n'+htmlToText(x.content)),job.additionalPlain].filter(Boolean).join('\n\n')}));
  }},
  ashby:{home:'https://jobs.ashbyhq.com/', async list(source,request) {
    const data = await api(`https://api.ashbyhq.com/posting-api/job-board/${safeToken(source.token)}`,request);
    return rows(data?.jobs,'Ashby').filter(job=>job.isListed!==false).map(job=>({externalId:String(job.id), title:job.title, company:source.name,
      location:[job.location,...(job.secondaryLocations||[]).map(x=>x.location)].filter(Boolean).join(' · '), url:job.jobUrl, workMode:job.isRemote?'remote':fold(job.workplaceType)==='hybrid'?'hybrid':'unknown',
      postedAt:job.publishedAt, employmentType:typeOf(job.employmentType), description:job.descriptionPlain||job.descriptionHtml}));
  }},
  remotive:{home:'https://remotive.com/', every:6, async list(source,request) {
    const data = await api('https://remotive.com/api/remote-jobs',request);
    return rows(data?.jobs,'Remotive').map(job=>({externalId:String(job.id), title:job.title, company:job.company_name, location:job.candidate_required_location, workMode:'remote', url:job.url,
      postedAt:job.publication_date, employmentType:typeOf(job.job_type), description:job.description+(job.salary?'\nSalary: '+job.salary:'')}));
  }},
  jobicy:{home:'https://jobicy.com/', every:6, async list(source,request) {
    const data = await api('https://jobicy.com/api/v2/remote-jobs?count=50&industry=engineering',request);
    return rows(data?.jobs,'Jobicy').map(job=>({externalId:String(job.id), title:decodeEntities(job.jobTitle), company:decodeEntities(job.companyName), location:job.jobGeo, workMode:'remote', url:job.url,
      postedAt:job.pubDate, deadline:job.expiryDate, employmentType:typeOf([].concat(job.jobType||[])[0]), description:job.jobDescription,
      salary:usd(job.salaryMin,job.salaryMax,job.salaryCurrency,{yearly:'year',monthly:'month',hourly:'hour'}[job.salaryPeriod]||'')}));
  }},
  remoteok:{home:'https://remoteok.com/', every:6, async list(source,request) {
    const data = await api('https://remoteok.com/api',request);
    return rows(data,'Remote OK').filter(job=>job.id && job.position).map(job=>({externalId:String(job.id), title:decodeEntities(job.position), company:decodeEntities(job.company), location:job.location, workMode:'remote',
      url:job.url, postedAt:job.date, description:job.description, salary:usd(job.salary_min,job.salary_max)}));
  }},
  wwr:{home:'https://weworkremotely.com/', every:6, async list(source,request) {
    const xml = await api('https://weworkremotely.com/categories/remote-programming-jobs.rss',request,'text');
    const items = xml.match(/<item\b[\s\S]*?<\/item>/g);
    if (!items) throw Error('We Work Remotely trả dữ liệu không đúng định dạng.');
    return items.slice(0,150).map(item=>{
      const full = decodeEntities(between(item,'title')), split = full.indexOf(':'), url = decodeEntities(between(item,'link')||between(item,'guid'));
      return {externalId:url.split('/').pop(), title:split>0?full.slice(split+1):full, company:split>0?full.slice(0,split):'', location:decodeEntities(between(item,'region')), workMode:'remote',
        url, postedAt:between(item,'pubDate'), deadline:between(item,'expires_at'), employmentType:typeOf(between(item,'type')), description:decodeEntities(between(item,'description'))};
    });
  }},
};

async function pool(items, size, work) {
  const queue = items.map((item,index)=>({item,index})), out = new Array(items.length);
  await Promise.all(Array.from({length:Math.min(size,queue.length)},async()=>{
    for (let next=queue.shift(); next; next=queue.shift()) out[next.index] = await work(next.item);
  }));
  return out;
}

/** Fetches one source and keeps posts that fit a target role and break no rule.
 * `openIds` lists every id still on an employer's board, so a vanished post can be flagged. */
export async function fetchSource(source, criteria, request=fetch, now=Date.now()) {
  const adapter = adapters[source.type];
  if (!adapter) throw Error('Chưa hỗ trợ loại nguồn này.');
  const seenAt = new Date(now).toISOString(), today = dayAt(now), official = companySources.has(source.type), skipped = {};
  const passes = job => {
    const [reason] = screenJob(job,criteria,today).excluded;
    if (reason) {const label = reason.replace(/(ngày| từ).*$/,'').trim();skipped[label] = (skipped[label]||0)+1;}
    return !reason;
  };
  const build = ({externalId, ...fields}, notes='') => completeJob({...fields, discoveredAt:seenAt, verifiedAt:seenAt, reliability:official?'official':'board', notes,
    sources:[{source:source.id, url:fields.url, externalId, seenAt}]});
  const all = await adapter.list(source,request);
  // Title, place and level are screened first, so excluded posts never cost a second request.
  const relevant = all.filter(draft=>matchesRole(draft.title,criteria)).map(draft=>({draft,job:build(draft)})).filter(({job})=>passes(job)).slice(0,80);
  const detail = adapter.detail;
  const jobs = !detail ? relevant.map(({job})=>job) : (await pool(relevant,4,async ({draft,job})=>{
    try {return build(await detail(source,draft,request));}
    catch {return {...job, notes:'Chưa tải được nội dung đầy đủ. Mở tin gốc để kiểm tra.'};}
  })).filter(passes);
  return {jobs, total:all.length, skipped, openIds:official ? all.map(draft=>draft.externalId) : null};
}
export const sourceDue = (source, state, now=Date.now()) => !state?.at || now-Date.parse(state.at) >= (adapters[source.type]?.every||1)*3600e3;
