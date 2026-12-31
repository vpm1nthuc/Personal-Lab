// Master CV import, tailored versions, fact checking and comparison.
import {fold, htmlToText, looksLikeHtml, cleanText, squeeze, findEmail, hashText, withoutLinks} from './career-text.js';
import {detectSkills, skillGroups, skillById, skillIdFor, skillLabel} from './career-skills.js';
import {cvProfiles, degrees, normalizeProfile} from './career-model.js';
import {cvProjects, isBlocked} from './career-evidence.js';
import {skillStatus} from './career-match.js';
import {cleanLink} from '../app/core.js';

const labels = {
  vi:{summary:'Tóm tắt', skills:'Kỹ năng kỹ thuật', experience:'Kinh nghiệm', projects:'Dự án', education:'Học vấn', certifications:'Chứng chỉ', languages:'Ngoại ngữ', source:'Mã nguồn', demo:'Demo'},
  en:{summary:'Summary', skills:'Technical skills', experience:'Experience', projects:'Projects', education:'Education', certifications:'Certifications', languages:'Languages', source:'Source', demo:'Demo'},
};
const groupsEn = {lang:'Languages', ai:'AI / ML', data:'Data', web:'Backend & Web', infra:'Infrastructure', test:'Testing', practice:'Engineering'};

/** "Company | Role | Period" followed by "- bullet" lines, the format used by the CV editor. */
export function parseBlocks(value, fields) {
  const out = [];
  for (const raw of String(value ?? '').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (/^[-•*]\s+/.test(line)) {if (out.length) out.at(-1).bullets.push(line.replace(/^[-•*]\s+/,''));continue;}
    const cells = line.split('|').map(squeeze);
    out.push({...Object.fromEntries(fields.map((key,i)=>[key,cells[i]||''])), bullets:[]});
  }
  return out;
}
export const formatBlocks = (items, fields) => items.map(item=>{
  const cells = fields.map(key=>item[key]||'');
  while (cells.length>1 && !cells.at(-1)) cells.pop();
  return [cells.join(' | '),...item.bullets.map(line=>'- '+line)].join('\n');
}).join('\n\n');

/** Reads word/document.xml out of a .docx without a library. */
export async function docxText(buffer) {
  const bytes = new Uint8Array(buffer), view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let end = bytes.length-22;
  while (end >= 0 && view.getUint32(end,true) !== 0x06054b50) end--;
  if (end < 0) throw Error('Tệp .docx không hợp lệ.');
  let at = view.getUint32(end+16,true);
  for (let n=view.getUint16(end+10,true); n>0 && at+46 <= bytes.length && view.getUint32(at,true)===0x02014b50; n--) {
    const method = view.getUint16(at+10,true), packed = view.getUint32(at+20,true), size = view.getUint32(at+24,true);
    const nameLength = view.getUint16(at+28,true), skip = view.getUint16(at+30,true)+view.getUint16(at+32,true), start = view.getUint32(at+42,true);
    if (new TextDecoder().decode(bytes.subarray(at+46,at+46+nameLength)) === 'word/document.xml') {
      if (size > 20_000_000) throw Error('Tệp .docx quá lớn.');
      const from = start+30+view.getUint16(start+26,true)+view.getUint16(start+28,true), data = bytes.slice(from,from+packed);
      const xml = method===0 ? new TextDecoder().decode(data) : await new Response(new Blob([data]).stream().pipeThrough(new globalThis.DecompressionStream('deflate-raw'))).text();
      return htmlToText(xml.replace(/<w:p\b[^>]*\/>/g,'<br>').replace(/<w:numPr>[\s\S]*?<\/w:numPr>/g,'§').replace(/<w:tab\/>/g,' ').replace(/<w:br[^>]*\/>/g,'<br>')
        .replace(/<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g,(_,inner)=>'<div>'+(inner.includes('§')?'- ':'')+inner.replace(/§/g,'').replace(/<w:instrText[\s\S]*?<\/w:instrText>/g,'').replace(/<\/?[^>]+>/g,'')+'</div>'));
    }
    at += 46+nameLength+skip;
  }
  throw Error('Không tìm thấy nội dung văn bản trong tệp .docx.');
}

/** @type {[string,RegExp][]} */
const cvHeadings = [['summary',/^(?:tom tat|gioi thieu|muc tieu(?: nghe nghiep)?|summary|objective|career objective|about me|profile)$/],['education',/^(?:hoc van|education)$/],
  ['experience',/^(?:kinh nghiem(?: lam viec)?|(?:work |professional )?experience|employment)$/],['projects',/^(?:du an(?: ca nhan| noi bat)?|(?:personal |academic |selected |key )?projects?)$/],
  ['skills',/^(?:ky nang(?: ky thuat| chuyen mon)?|(?:technical )?skills?)$/],['certifications',/^(?:chung chi|certifi(?:cations?|cates?)|awards?)$/],['languages',/^(?:ngoai ngu|ngon ngu|languages?)$/]];
/** Splits a pasted CV into the editor's sections. The user reviews every field before it is saved. */
export function parseCv(value) {
  const raw = String(value ?? '').trim();
  if (raw.length < 30) throw Error('Nội dung CV quá ngắn.');
  if (raw[0]==='{') {
    let data;
    try {data = JSON.parse(raw);} catch {throw Error('JSON CV không đọc được.');}
    if (data.basics) data = fromJsonResume(data);
    if (!data.personal && !data.experience && !data.projects) throw Error('JSON chưa đúng cấu trúc hồ sơ hoặc JSON Resume.');
    return normalizeProfile(data);
  }
  const text = looksLikeHtml(raw) ? htmlToText(raw) : cleanText(raw), parts = {head:[]};
  let mode = 'head';
  for (const line of text.split('\n')) {
    const key = cvHeadings.find(([,pattern])=>pattern.test(fold(line).replace(/[^a-z ]/g,'').trim()))?.[0];
    if (key) {mode = key;parts[key] ??= [];} else parts[mode].push(line);
  }
  const rows = key => (parts[key]||[]).map(line=>line.trim()).filter(Boolean);
  const links = text.match(/(?:https?:\/\/|(?:www\.)?(?:github|linkedin)\.com\/)[^\s)|,]+/gi)?.map(link=>/^http/i.test(link)?link:'https://'+link) || [];
  const grouped = key => {
    const items = [];
    for (const line of rows(key)) {
      if (/^[-•*+▪●]\s*/.test(line) && items.length) items.at(-1).bullets.push(line.replace(/^[-•*+▪●]\s*/,''));
      else if (items.length && line.length > 110) items.at(-1).bullets.push(line);
      else {
        const cells = line.replace(/^[-•*+▪●]\s*/,'').split(/\s+[|–—]\s+|\s*\|\s*/).map(squeeze).filter(Boolean);
        items.push({cells, bullets:[]});
      }
    }
    return items;
  };
  const map = (key, fields) => grouped(key).map(item=>({...Object.fromEntries(fields.map((name,i)=>[name,item.cells[i]||''])), bullets:item.bullets}));
  const name = rows('head').find(line=>line.length<60 && !/[@\d:/]/.test(line)) || '';
  const months = text.match(/(\d{1,2})\s*(?:tháng|months?)/i);
  return normalizeProfile({personal:{...(name?{name}:{}), email:findEmail(text), phone:text.match(/(?:\+84|\b0)[\d .-]{8,13}\d/)?.[0]||'',
      ...(links.find(x=>/github\.com/i.test(x))?{github:links.find(x=>/github\.com/i.test(x))}:{}), linkedin:links.find(x=>/linkedin\.com/i.test(x))||'', website:links.find(x=>!/github|linkedin/i.test(x))||''},
    summary:rows('summary').join('\n'), education:map('education',['school','degree','period']), experience:map('experience',['company','role','period']), projects:map('projects',['name','role','period']),
    certifications:rows('certifications').map(line=>line.replace(/^[-•*]\s*/,'')), languages:rows('languages').map(line=>line.replace(/^[-•*]\s*/,'')),
    known:[...detectSkills(rows('skills').join('\n')).keys()].map(skillLabel), ...(months && Number(months[1])<=60 ? {experienceMonths:Number(months[1])} : {})});
}
function fromJsonResume(data) {
  const period = item => [item.startDate,item.endDate].filter(Boolean).join(' – '), profile = name => data.basics.profiles?.find(item=>fold(item.network)===name)?.url;
  return {personal:{name:data.basics.name, email:data.basics.email, phone:data.basics.phone, location:data.basics.location?.city, website:data.basics.url, github:profile('github'), linkedin:profile('linkedin')},
    headline:data.basics.label, summary:data.basics.summary, education:(data.education||[]).map(x=>({school:x.institution,degree:[x.studyType,x.area].filter(Boolean).join(' '),period:period(x),bullets:x.courses})),
    experience:(data.work||[]).map(x=>({company:x.name,role:x.position,period:period(x),bullets:x.highlights})), projects:(data.projects||[]).map(x=>({name:x.name,role:'',period:period(x),bullets:[x.description,...(x.highlights||[])].filter(Boolean)})),
    certifications:(data.certificates||[]).map(x=>[x.name,x.issuer].filter(Boolean).join(' | ')), languages:(data.languages||[]).map(x=>[x.language,x.fluency].filter(Boolean).join(' | ')),
    known:(data.skills||[]).flatMap(x=>[x.name,...(x.keywords||[])]).filter(Boolean)};
}

const contactOf = p => [p.email,p.phone,p.location,p.github,p.linkedin,p.website].filter(Boolean);
const projectFor = (record, profile) => profile.projects.find(item=>item.projectId===record.projectId || fold(item.name)===fold(record.name));
function projectEntry(record, profile, order) {
  const written = projectFor(record,profile), about = record.about;
  const bullets = written?.bullets.length ? written.bullets : [about.goal,...about.work.split('\n')].map(line=>line.replace(/^[-•]\s*/,'').trim()).filter(Boolean);
  const tech = [...new Set(record.items.filter(item=>item.kind!=='dependency').map(item=>item.skill))].sort((a,b)=>order(a)-order(b)).slice(0,8).map(skillLabel);
  return {projectId:record.projectId, name:record.name, role:written?.role||about.role, period:written?.period||'', tech, bullets, repo:record.repo, demo:record.demo};
}

/** The master CV: everything on file, in the order the user wrote it. */
export function masterDoc(career, lang='en') {
  const profile = career.profile;
  return {lang, name:profile.personal.name, title:profile.headline, contact:contactOf(profile.personal), summary:profile.summary, skills:groupSkills(confirmedSkills(career),lang,()=>0),
    experience:structuredClone(profile.experience), projects:cvProjects(career).map(record=>projectEntry(record,profile,()=>0)), education:educationOf(profile), certifications:[...profile.certifications], languages:[...profile.languages]};
}
const educationOf = profile => profile.education.length ? structuredClone(profile.education) : profile.major ? [{school:'',degree:profile.major,period:profile.degree==='unknown'?'':degrees[profile.degree],bullets:[]}] : [];
export function confirmedSkills(career) {
  const {proven,known} = skillStatus(career);
  return [...new Set([...proven.keys(),...known])];
}
function groupSkills(ids, lang, order) {
  const groups = new Map();
  for (const id of [...ids].sort((a,b)=>order(a)-order(b))) {
    const key = skillById(id)?.group || 'practice';
    (groups.get(key)||groups.set(key,[]).get(key)).push(skillLabel(id));
  }
  return [...groups].map(([key,items])=>({name:(lang==='vi'?skillGroups:groupsEn)[key],items}));
}

/** Reorders and selects existing facts for one role and post. It never writes a new claim. */
export function tailorCv(career, {profileId='ai', job=null, match=null, lang='en'}={}) {
  const role = cvProfiles.find(item=>item.id===profileId)||cvProfiles[0], profile = career.profile;
  const wanted = [...(match?.jd.skills.map(skill=>skill.id)||[]),...role.focus], order = id => {const i = wanted.indexOf(id);return i<0?999:i;};
  const confirmed = confirmedSkills(career), relevant = confirmed.filter(id=>order(id)<999), rank = match ? new Map(match.projects.map((item,i)=>[item.id,i])) : new Map();
  const candidates = cvProjects(career).map(record=>({record, fit:rank.has(record.projectId)?rank.get(record.projectId):50-record.items.filter(item=>role.focus.includes(item.skill)).length}))
    .sort((a,b)=>a.fit-b.fit).slice(0,3).map(({record})=>record);
  const score = line => [...detectSkills(line).keys()].reduce((sum,id)=>sum+(order(id)<999?1:0),0), sortBullets = list => list.map((line,i)=>({line,i,s:score(line)})).sort((a,b)=>b.s-a.s||a.i-b.i).map(item=>item.line);
  // Only skills with files behind them may be described as project work.
  const {proven} = skillStatus(career), top = relevant.filter(id=>proven.has(id)).slice(0,4).map(skillLabel), months = profile.experienceMonths;
  const own = squeeze(profile.summary), facts = lang==='vi' ?
    `Ứng tuyển ${role.name}${months?`, có ${months} tháng kinh nghiệm thực tập`:''}${top.length?`. Đã dùng ${top.join(', ')} trong dự án cá nhân`:''}.` :
    `${role.name} candidate${months?` with ${months} months of internship experience`:''}${top.length?`. Hands-on project work with ${top.join(', ')}`:''}.`;
  const doc = {lang, name:profile.personal.name, title:role.name, contact:contactOf(profile.personal), summary:own?own+' '+facts:facts, skills:groupSkills(confirmed,lang,order),
    experience:profile.experience.map(item=>({...item,bullets:sortBullets(item.bullets)})), projects:candidates.map(record=>{const entry = projectEntry(record,profile,order);return {...entry,bullets:sortBullets(entry.bullets)};}),
    education:educationOf(profile), certifications:[...profile.certifications], languages:[...profile.languages]};
  return {doc, suggestions:suggest(career,doc,match,job)};
}
function suggest(career, doc, match, job) {
  const out = [];
  for (const project of doc.projects) {
    if (!project.bullets.length) out.push(`Dự án ${project.name} chưa có mô tả. Ghi mục tiêu và phần bạn trực tiếp làm trong Hồ sơ → Dự án.`);
    const record = career.evidence.find(item=>item.projectId===project.projectId), written = detectSkills(project.bullets.join('\n'));
    const hidden = (match?.skills||[]).filter(skill=>skill.weight>=.6 && !written.has(skill.id)).map(skill=>({skill,item:record?.items.find(item=>item.skill===skill.id && item.kind!=='dependency')})).filter(row=>row.item);
    if (hidden.length) out.push(`${project.name}: JD cần ${hidden.slice(0,3).map(row=>row.skill.label).join(', ')}, có trong ${hidden[0].item.path||'xác nhận của bạn'} nhưng bullet chưa nhắc tới.`);
  }
  if (!doc.projects.length) out.push('Chưa có dự án nào được phép đưa vào CV. Quét repository rồi bật “Cho phép dùng trong CV”.');
  const unknown = (match?.skills||[]).filter(skill=>skill.mode==='required' && skill.status==='unknown').map(skill=>skill.label);
  if (unknown.length) out.push('Nếu bạn thật sự có '+unknown.slice(0,5).join(', ')+', hãy xác nhận trong Hồ sơ. Lab không tự thêm.');
  const vietnamese = /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệịỉĩọỏốồổỗộớờởỡợụủũứừửữựỳỵỷỹ]/i, mixed = [['tóm tắt',[doc.summary]],['kinh nghiệm',doc.experience.flatMap(item=>[item.role,...item.bullets])],['dự án',doc.projects.flatMap(item=>[item.role,...item.bullets])],['học vấn',doc.education.map(item=>item.degree)],['ngoại ngữ',doc.languages]]
    .filter(([,lines])=>lines.some(line=>vietnamese.test(line||''))).map(([name])=>name);
  if (doc.lang==='en' && mixed.length) out.push('CV tiếng Anh còn phần tiếng Việt: '+mixed.join(', ')+'. Bấm Sửa nội dung để dịch.');
  if (job && !doc.contact.some(item=>item.includes('@'))) out.push('CV chưa có email liên hệ.');
  return out;
}

export function docLines(doc) {
  const l = labels[doc.lang]||labels.en, block = (item,keys) => [keys.map(key=>item[key]).filter(Boolean).join(' | '),...item.bullets.map(line=>'- '+line)];
  return [doc.name,doc.title,doc.contact.join(' · '),'','# '+l.summary,doc.summary,'','# '+l.skills,...doc.skills.map(group=>group.name+': '+group.items.join(', ')),
    ...(doc.experience.length?['','# '+l.experience,...doc.experience.flatMap(item=>block(item,['role','company','period']))]:[]),
    ...(doc.projects.length?['','# '+l.projects,...doc.projects.flatMap(item=>[...block(item,['name','role','period']),...(item.tech.length?[item.tech.join(', ')]:[]),...[item.repo,item.demo].filter(Boolean)])]:[]),
    ...(doc.education.length?['','# '+l.education,...doc.education.flatMap(item=>block(item,['school','degree','period']))]:[]),
    ...(doc.certifications.length?['','# '+l.certifications,...doc.certifications]:[]),...(doc.languages.length?['','# '+l.languages,...doc.languages]:[])].filter(line=>line!==undefined);
}
export const docText = doc => docLines(doc).join('\n').replace(/\n{3,}/g,'\n\n').trim();

/** Line-by-line comparison (longest common subsequence). */
export function diffLines(before, after) {
  const a = before.filter(Boolean), b = after.filter(Boolean), table = Array.from({length:a.length+1},()=>new Uint16Array(b.length+1));
  for (let i=a.length-1;i>=0;i--) for (let j=b.length-1;j>=0;j--) table[i][j] = a[i]===b[j] ? table[i+1][j+1]+1 : Math.max(table[i+1][j],table[i][j+1]);
  const out = [];
  let i = 0, j = 0;
  while (i<a.length || j<b.length) {
    if (i<a.length && j<b.length && a[i]===b[j]) {out.push({type:'same',text:a[i]});i++;j++;}
    else if (j>=b.length || (i<a.length && table[i+1][j]>=table[i][j+1])) out.push({type:'removed',text:a[i++]});
    else out.push({type:'added',text:b[j++]});
  }
  return out;
}

const numbersIn = value => (withoutLinks(value).match(/\d+(?:[.,]\d+)*\s*%?/g)||[]).map(item=>item.replace(/\s/g,'').replace(/[.,]$/,''));
/** Everything the user has written or confirmed, used as the only allowed source of claims. */
function factBase(career) {
  const profile = career.profile, written = [JSON.stringify(profile),...career.evidence.filter(record=>!isBlocked(record,career)).map(record=>JSON.stringify([record.name,record.about,record.stats.tests,record.items.map(item=>item.note)]))].join('\n');
  return {numbers:new Set(numbersIn(written)), skills:new Set([...confirmedSkills(career),...detectSkills([profile.headline,profile.summary,...profile.certifications].join('\n')).keys()])};
}
export const issueKey = (kind, value) => kind+':'+hashText(fold(value));

/** Flags claims with no source on file. `confirmed` holds the ones the user has vouched for. */
export function auditText(text, career, where='Nội dung', confirmed=[], allowed='') {
  const base = factBase(career), given = {skills:new Set(detectSkills(allowed).keys()), numbers:new Set(numbersIn(allowed))}, issues = [];
  for (const id of detectSkills(text).keys()) if (!base.skills.has(id) && !given.skills.has(id)) issues.push({key:issueKey('skill',id),where,message:`${skillLabel(id)} chưa có bằng chứng hoặc xác nhận trong hồ sơ.`});
  for (const value of new Set(numbersIn(text))) if (!base.numbers.has(value) && !given.numbers.has(value)) issues.push({key:issueKey('number',value),where,message:`Số liệu “${value}” không có trong hồ sơ gốc.`});
  return issues.filter(issue=>!confirmed.includes(issue.key));
}
export function auditCv(doc, career, confirmed=[]) {
  /** @type {{key:string,where:string,message:string,hard?:boolean}[]} */
  const issues = [];
  const profile = career.profile, allowed = new Set(cvProjects(career).map(record=>record.projectId));
  const block = (kind,value,where,message) => issues.push({key:issueKey(kind,value),where,message,hard:kind==='project'});
  if (fold(doc.name)!==fold(profile.personal.name)) block('name',doc.name,'Thông tin','Tên khác với hồ sơ gốc.');
  for (const value of doc.contact) if (!contactOf(profile.personal).includes(value)) block('contact',value,'Thông tin',`Liên hệ “${value}” không có trong hồ sơ gốc.`);
  for (const group of doc.skills) for (const item of group.items) {
    const id = skillIdFor(item);
    if (id ? !factBase(career).skills.has(id) : !profile.known.some(name=>fold(name)===fold(item))) block('skill',id||item,'Kỹ năng',`${item} chưa có bằng chứng hoặc xác nhận trong hồ sơ.`);
  }
  for (const project of doc.projects) if (!allowed.has(project.projectId)) block('project',project.projectId||project.name,'Dự án',`${project.name} không nằm trong danh sách được phép dùng.`);
  for (const item of doc.experience) if (!profile.experience.some(row=>fold(row.company)===fold(item.company) && fold(row.role)===fold(item.role) && row.period===item.period)) block('experience',item.company+item.role+item.period,'Kinh nghiệm',`${[item.role,item.company,item.period].filter(Boolean).join(' · ')} không có trong hồ sơ gốc.`);
  for (const item of doc.education) if (!educationOf(profile).some(row=>fold(row.school)===fold(item.school) && fold(row.degree)===fold(item.degree) && row.period===item.period)) block('education',item.school+item.degree+item.period,'Học vấn',`${[item.school,item.degree].filter(Boolean).join(' · ')} không có trong hồ sơ gốc.`);
  for (const item of doc.certifications) if (!profile.certifications.some(row=>fold(row)===fold(item))) block('certificate',item,'Chứng chỉ',`${item} không có trong hồ sơ gốc.`);
  for (const item of doc.languages) if (!profile.languages.some(row=>fold(row)===fold(item))) block('language',item,'Ngoại ngữ',`${item} không có trong hồ sơ gốc.`);
  issues.push(...auditText(doc.summary,career,'Tóm tắt'));
  for (const item of [...doc.experience,...doc.projects]) issues.push(...auditText(item.bullets.join('\n'),career,item.company||item.name));
  return [...new Map(issues.map(issue=>[issue.key,issue])).values()].filter(issue=>issue.hard || !confirmed.includes(issue.key));
}

const esc = value => String(value ?? '').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
/** One-column, text-only A4 page: readable by people and by applicant-tracking parsers. */
export function cvHtml(doc) {
  const l = labels[doc.lang]||labels.en, link = value => cleanLink(value) ? `<a href="${esc(cleanLink(value))}">${esc(value.replace(/^https?:\/\/(?:www\.)?/,'').replace(/\/$/,''))}</a>` : esc(value);
  const section = (title, body) => body ? `<section><h2>${esc(title)}</h2>${body}</section>` : '', bullets = list => list.length ? `<ul>${list.map(line=>`<li>${esc(line)}</li>`).join('')}</ul>` : '';
  const entry = (main, sub, period, list, extra='') => `<article><header><b>${esc(main)}</b>${sub?` · ${esc(sub)}`:''}${period?`<span>${esc(period)}</span>`:''}</header>${extra}${bullets(list)}</article>`;
  return `<!doctype html><html lang="${doc.lang==='vi'?'vi':'en'}"><head><meta charset="utf-8"><title>CV ${esc(doc.name)}</title><style>
@page{size:A4;margin:14mm 15mm}*{box-sizing:border-box}body{font:10.5pt/1.42 "Segoe UI",Arial,"Helvetica Neue",sans-serif;color:#1b1f1e;background:#fff;margin:0 auto;max-width:186mm;padding:12px}
h1{font-size:20pt;line-height:1.15;margin:0}.role{font-size:12pt;margin:2px 0 5px;color:#254f40}.contact{margin:0;display:flex;flex-wrap:wrap;gap:1px 14px}a{color:inherit}
h2{font-size:11.5pt;margin:13px 0 5px;padding-bottom:2px;border-bottom:1px solid #8a9a93;break-after:avoid}p{margin:0 0 4px}article{margin:0 0 7px;break-inside:avoid}
header{display:block}header span{float:right;color:#44504b}ul{margin:2px 0 0;padding-left:17px}li{margin:1px 0}.tech{color:#37433e}@media print{body{padding:0;max-width:none}}</style></head><body>
<h1>${esc(doc.name)}</h1>${doc.title?`<p class="role">${esc(doc.title)}</p>`:''}<p class="contact">${doc.contact.map(value=>`<span>${link(value)}</span>`).join('')}</p>
${section(l.summary,doc.summary&&`<p>${esc(doc.summary)}</p>`)}${section(l.skills,doc.skills.map(group=>`<p><b>${esc(group.name)}:</b> ${esc(group.items.join(', '))}</p>`).join(''))}
${section(l.experience,doc.experience.map(item=>entry(item.role||item.company,item.role?item.company:'',item.period,item.bullets)).join(''))}
${section(l.projects,doc.projects.map(item=>entry(item.name,item.role,item.period,item.bullets,`<p class="tech">${esc(item.tech.join(', '))}${item.repo?` · ${l.source}: ${link(item.repo)}`:''}${item.demo?` · ${l.demo}: ${link(item.demo)}`:''}</p>`)).join(''))}
${section(l.education,doc.education.map(item=>entry(item.school||item.degree,item.school?item.degree:'',item.period,item.bullets)).join(''))}
${section(l.certifications,bullets(doc.certifications))}${section(l.languages,bullets(doc.languages.map(item=>item.replace(/\s*\|\s*/g,' – '))))}</body></html>`;
}
