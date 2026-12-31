// Turns pasted text, saved HTML, JSON or the bookmarklet capture into job drafts.
import {cleanLink} from '../app/core.js';
import {normalizeJob} from './career-model.js';
import {cleanText, decodeEntities, findEmail, fold, htmlToText, looksLikeHtml, parseAllowance, parseDay, parseEmploymentType, parseExperience,
  parseSalary, parseWorkMode, requirementsOf, salaryValue, squeeze} from './career-text.js';

const maxInput = 3_000_000;
const plain = value => looksLikeHtml(String(value??'')) || /&lt;\/?[a-z]/i.test(String(value??'')) ? htmlToText(value) : cleanText(value);

/** Adds facts that the text states explicitly to whatever the source already gave us. */
export function completeJob(input) {
  const description = plain(input.description), title = squeeze(decodeEntities(input.title));
  const all = [title, input.location, description].filter(Boolean).join('\n');
  const salary = input.salary ?? parseSalary(description);
  // Feeds label most interns "full-time"; the title is the better evidence.
  const named = parseEmploymentType(title,description);
  const employmentType = named==='internship' || !input.employmentType || input.employmentType==='unknown' ? named : input.employmentType;
  const pay = input.allowance && input.allowance!=='unknown' ? {state:input.allowance, text:input.allowanceText||''} :
    employmentType==='internship' ? parseAllowance(description,salary) : {state:'unknown',text:''};
  const labelled = pattern => description.split('\n').find(line=>pattern.test(fold(line)) && parseDay(line)) || '';
  return normalizeJob({...input, title, description, location:squeeze(input.location).replace(/(?:\s*,)+/g,',').replace(/^,\s*|,$/g,''), salary, employmentType, allowance:pay.state, allowanceText:pay.text,
    requirements:input.requirements || requirementsOf(description),
    workMode:input.workMode && input.workMode!=='unknown' ? input.workMode : parseWorkMode(input.location,title,description),
    experience:input.experience ?? parseExperience(description),
    deadline:parseDay(input.deadline) || parseDay(labelled(/han (?:nop|cuoi|chot)|deadline|apply (?:before|by)|closing date/)),
    postedAt:parseDay(input.postedAt) || parseDay(labelled(/ngay dang|posted (?:on|date)|date posted/)),
    email:input.email || findEmail(description),
    contact:input.contact || squeeze(description.split('\n').find(line=>/^(?:nguoi lien he|lien he|contact(?: person)?|recruiter|hr)\s*:/.test(fold(line).replace(/^[-•\s]+/,''))) || '').slice(0,200),
    level:input.level || (/\b(?:fresher|junior|entry.level)\b|moi tot nghiep/.exec(fold(all))?.[0] || '')});
}

const names = value => Array.isArray(value) ? value : value == null ? [] : [value];
function postalText(place) {
  if (typeof place === 'string') return place;
  const address = place?.address ?? place;
  if (typeof address === 'string') return address;
  return [address?.streetAddress,address?.addressLocality,address?.addressRegion,address?.addressCountry?.name ?? address?.addressCountry].filter(x=>typeof x==='string' && x).join(', ');
}
const units = {YEAR:'year',MONTH:'month',HOUR:'hour'};
const kinds = {FULL_TIME:'fulltime',PART_TIME:'parttime',INTERN:'internship',CONTRACTOR:'contract',TEMPORARY:'contract'};

/** schema.org JobPosting, the structured data that job boards publish for search engines. */
export function fromJobPosting(ld, pageUrl='') {
  const base = ld.baseSalary, value = base?.value ?? base;
  const min = Number(value?.minValue ?? value?.value ?? 0), max = Number(value?.maxValue ?? value?.value ?? 0);
  const salary = base && salaryValue(min||0,max||0,squeeze(base.currency||value?.currency||'VND').slice(0,8),'',units[value?.unitText]||'');
  const months = Number(ld.experienceRequirements?.monthsOfExperience);
  const remote = names(ld.jobLocationType).some(x=>/telecommute/i.test(x));
  const body = [ld.description, ld.responsibilities && 'Trách nhiệm\n'+names(ld.responsibilities).join('\n'),
    ld.qualifications && 'Yêu cầu\n'+names(ld.qualifications).map(x=>x?.name??x).join('\n'),
    ld.skills && 'Kỹ năng: '+names(ld.skills).map(x=>x?.name??x).join(', ')].filter(Boolean).map(plain).join('\n\n');
  const location = [...new Set([...names(ld.jobLocation).map(postalText), ...(remote?names(ld.applicantLocationRequirements).map(x=>x?.name||''):[])].map(squeeze).filter(Boolean))].join(' · ');
  return {title:ld.title, company:squeeze(decodeEntities(ld.hiringOrganization?.name ?? (typeof ld.hiringOrganization==='string'?ld.hiringOrganization:''))), description:body, location, salary:salary||null,
    workMode:remote?'remote':'unknown', employmentType:names(ld.employmentType).map(x=>kinds[x]).find(Boolean)||'unknown',
    experience:Number.isFinite(months)&&months>0?{min:Math.round(months/12*100)/100,max:null,text:months+' tháng kinh nghiệm'}:null,
    postedAt:ld.datePosted, deadline:ld.validThrough, url:cleanLink(ld.url)||cleanLink(pageUrl), reliability:'imported',
    externalId:squeeze(ld.identifier?.value ?? '')};
}
function postings(value, depth=0) {
  if (!value || typeof value !== 'object' || depth > 4) return [];
  if (Array.isArray(value)) return value.slice(0,200).flatMap(item=>postings(item,depth+1));
  if (names(value['@type']).some(type=>/(^|\/)JobPosting$/.test(type))) return [value];
  return [...postings(value['@graph'],depth+1), ...postings(value.mainEntity,depth+1), ...(value.itemListElement?postings(names(value.itemListElement).map(x=>x?.item??x),depth+1):[])];
}
function ldBlocks(html) {
  const found = [];
  for (const [,raw] of html.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script\s*>/gi)) {
    // Boards often leave raw newlines inside JSON strings.
    for (const body of [raw, raw.replace(/[\u0000-\u001f]+/g,' ')]) { // eslint-disable-line no-control-regex
      try {found.push(...postings(JSON.parse(body)));break;} catch {}
    }
  }
  return found;
}

function fromText(text, url) {
  const lines = text.split('\n').map(line=>line.trim()).filter(Boolean);
  const label = pattern => {
    const row = lines.slice(0,60).find(line=>pattern.test(fold(line)));
    return row ? squeeze(row.slice(row.indexOf(':')+1)).slice(0,200) : '';
  };
  const title = label(/^[-•\s]*(?:vi tri(?: tuyen dung)?|chuc danh|position|job title|title|role)\s*:/) ||
    (lines[0]?.length <= 120 && !/[.!?]$/.test(lines[0]) ? lines[0] : '');
  const company = label(/^[-•\s]*(?:cong ty|company|doanh nghiep|employer)\s*:/) ||
    lines.slice(0,8).find(line=>line!==title && line.length<=120 && /^(?:cong ty|tap doan|ngan hang)\b|\b(?:jsc|co\.,? ?ltd|corporation|company limited)\b/.test(fold(line))) || '';
  return {title, company, description:text, url, reliability:'manual', salary:parseSalary(text),
    location:label(/^[-•\s]*(?:dia diem(?: lam viec)?|noi lam viec|location|work location|dia chi)\s*:/)};
}

/** @returns {{jobs:object[], warnings:string[]}} */
export function parseJobInput(input, pageUrl='') {
  const raw = String(input ?? '').trim(), url = cleanLink(String(pageUrl).trim());
  if (String(pageUrl).trim() && !url) throw Error('Liên kết tin tuyển dụng cần bắt đầu bằng https:// hoặc http://.');
  if (raw.length > maxInput) throw Error('Nội dung quá lớn. Chỉ dán phần mô tả công việc hoặc tệp dưới 3 MB.');
  if (!raw && !url) throw Error('Dán nội dung JD hoặc nhập liên kết tin tuyển dụng.');
  if (!raw) return {jobs:[completeJob({title:'',url,reliability:'manual'})], warnings:['Chỉ mới có liên kết. Bổ sung nội dung JD để lọc và chấm mức phù hợp.']};
  let drafts;
  if (/^[[{]/.test(raw)) {
    let data;
    try {data = JSON.parse(raw);} catch {throw Error('JSON không đọc được. Kiểm tra dấu ngoặc hoặc dán dạng văn bản.');}
    if (data?.format === 'lab-job-capture') {
      const page = cleanLink(data.url)||url, ld = postings(data.ld);
      drafts = ld.length ? ld.map(item=>fromJobPosting(item,page)) : [{...fromText(plain(data.text||''),page), title:squeeze(data.title).slice(0,200), reliability:'imported'}];
      if (!ld.length && !data.text) throw Error('Trang này không có dữ liệu tuyển dụng cấu trúc. Bôi đen nội dung JD rồi bấm lại dấu trang.');
    } else {
      const ld = postings(data);
      drafts = ld.length ? ld.map(item=>fromJobPosting(item,url)) : names(data?.jobs ?? data).slice(0,200).filter(item=>item && typeof item==='object').map(item=>({...item,
        id:undefined, status:'discovered', title:item.title||item.position||item.name, company:item.company?.name||item.company||item.company_name,
        description:item.description||item.content||item.text||'', url:item.url||item.link||url, reliability:'manual', history:[], sources:[]}));
      if (!drafts.some(item=>squeeze(item.title) || squeeze(item.description))) throw Error('JSON chưa có tin tuyển dụng nào với title hoặc description.');
    }
  } else if (looksLikeHtml(raw)) {
    const ld = ldBlocks(raw);
    if (ld.length) drafts = ld.map(item=>fromJobPosting(item,url));
    else {
      const heading = raw.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || raw.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '';
      drafts = [{...fromText(htmlToText(raw.replace(/<(nav|header|footer)\b[\s\S]*?<\/\1\s*>/gi,' ')),url)}];
      if (heading) drafts[0].title = htmlToText(heading).split('\n')[0].slice(0,200);
    }
  } else {
    if (raw.length < 40) throw Error('Nội dung quá ngắn để là một JD. Dán cả phần mô tả và yêu cầu.');
    drafts = [fromText(cleanText(raw),url)];
  }
  const jobs = drafts.map(draft=>({...completeJob(draft), sources:[{source:hostName(draft.url||url)||'Nhập tay', url:cleanLink(draft.url)||url, externalId:squeeze(draft.externalId||''), seenAt:new Date().toISOString()}]}));
  const warnings = [];
  if (jobs.some(job=>!job.company)) warnings.push('Chưa nhận ra tên công ty.');
  if (jobs.some(job=>job.title==='Chưa rõ chức danh')) warnings.push('Chưa nhận ra chức danh.');
  if (jobs.some(job=>!job.deadline)) warnings.push('JD không nêu hạn nộp đầy đủ ngày tháng năm nên Lab để trống.');
  if (jobs.some(job=>suspicious(job.description).length)) warnings.push('JD có câu giống lệnh dành cho AI. Lab chỉ coi đó là văn bản.');
  return {jobs, warnings};
}
export const hostName = value => {try {return new URL(value).hostname.replace(/^www\./,'');} catch {return '';}};

/** Lines that try to talk to an AI reader. Shown to the user; never acted on. */
export function suspicious(value) {
  return String(value ?? '').split('\n').filter(line=>/ignore (?:all |any |the )?(?:previous|prior|above)|disregard (?:all|the|previous)|system prompt|you are (?:now )?(?:chatgpt|an ai|a language model)|bo qua (?:moi |cac |tat ca )?(?:huong dan|chi dan|lenh)|as an ai\b|<\/?(?:system|assistant|instructions?)>/.test(fold(line))).map(line=>line.slice(0,200)).slice(0,5);
}

// Runs only when the user clicks it on a page they already opened. It reads the
// page's own JobPosting data (or the user's selection), copies it and sends nothing.
// LinkedIn and Facebook forbid automated extraction, so only the selection is taken there.
export const bookmarklet = 'javascript:'+encodeURIComponent(`(()=>{const h=location.hostname,s=String(getSelection()||'').slice(0,60000),only=/(^|\\.)(linkedin|facebook)\\.com$/.test(h);`+
  `const ld=only?[]:[...document.querySelectorAll('script[type="application/ld+json"]')].flatMap(e=>{try{return [JSON.parse(e.textContent)]}catch{return []}}).filter(x=>JSON.stringify(x).includes('JobPosting'));`+
  `const t=JSON.stringify({format:'lab-job-capture',url:location.href,title:(document.querySelector('h1')||{}).innerText||document.title,ld:s?[]:ld,text:s});`+
  `if(!s&&!ld.length){alert('Bôi đen nội dung JD rồi bấm lại.');return}`+
  `navigator.clipboard.writeText(t).then(()=>alert('Đã sao chép tin. Dán vào Career Lab.'),()=>prompt('Sao chép nội dung này:',t))})()`);
