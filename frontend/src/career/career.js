// Career Lab controller: owns UI state, dialogs, network calls and saving.
import {esc, link} from '../app/ui.js';
import {cleanLink, makeId} from '../app/store.js';
import {dayAt, isDay} from '../workspace/calendar.js';
import {beforeApply, afterApply, allowanceNames, careerIsNewer, companySources, cvProfiles, defaultWeights, degrees, employmentTypes, limits, normalizeCriteria, normalizeDoc, normalizeEvidence, normalizeJob, normalizeProfile,
  normalizeWeights, sourceTypes, stageName, weightNames, workModes} from './career-model.js';
import {bookmarklet, parseJobInput} from './career-import.js';
import {fetchSource, sourceDue} from './career-sources.js';
import {expireJobs, mergeJobs, urlKey, verifyListed} from './career-filter.js';
import {matchJob} from './career-match.js';
import {isOwnWork, mergeEvidence, provenSkills, qualityChecks, projectQuality, scanRepository} from './career-evidence.js';
import {auditCv, auditText, cvHtml, diffLines, docLines, docText, docxText, formatBlocks, masterDoc, parseBlocks, parseCv, tailorCv} from './career-cv.js';
import {approvalProblems, composeLinks, draftLetter, isEmail, letterContext, letterKinds, needsAttachment} from './career-letters.js';
import {adoptCalendar, dashboard, moveJob, stalePosts, suggestFollowUp, syncReminders, followDay, interviewTime} from './career-tracker.js';
import {buildPrompt, cacheKey, manualPrompt, promptVersion, runAnalysis, validateOutput} from './career-ai.js';
import {parseSalary, squeeze} from './career-text.js';
import {claudeModels, copyAndOpenClaude, defaultClaudeModel} from '../app/claude.js';
import {skillIdFor, skillLabel} from './career-skills.js';
import {act, aiProviders, careerPage, dialogHead, evidenceKinds, id, jobDialog, options, shortDate, viewFor} from './career-view.js';

const keyStore = 'lab:career:ai-key';
const $ = selector => document.querySelector(selector);
const field = (name, label, value='', extra='') => `<label class="form-field"><span>${label}</span><input name="${name}" value="${esc(value)}" ${extra}></label>`;
const area = (name, label, value='', rows=4, extra='') => `<label class="form-field"><span>${label}</span><textarea name="${name}" rows="${rows}" ${extra}>${esc(value)}</textarea></label>`;
const select = (name, label, items, value) => `<label class="form-field"><span>${label}</span><select name="${name}">${options(items,value)}</select></label>`;
const check = (name, label, on) => `<label class="inbox-check"><input type="checkbox" name="${name}" ${on?'checked':''}><span>${label}</span></label>`;
const grid = (...items) => `<div class="form-grid">${items.join('')}</div>`;
const help = text => `<p class="help-text">${text}</p>`;
const lines = value => String(value??'').split(/\n|,/).map(squeeze).filter(Boolean);
const rowsOf = value => String(value??'').split('\n').map(squeeze).filter(Boolean);
const errorLine = '<p class="planner-form-error" data-career-error role="alert" hidden></p>';

function download(content, name, type) {
  const href = URL.createObjectURL(new Blob([content],{type})), anchor = document.createElement('a');
  anchor.href = href;anchor.download = name;document.body.append(anchor);anchor.click();anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(href),60000);
}
const fileName = value => squeeze(value).normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').replace(/[^\w.-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,90)||'cv';

export function createCareer(app) {
  const ui = {query:'', bucket:'fit', mode:'all', source:'all', sort:'score', preset:'', limit:30, board:'table', prep:'', sourceIds:new Set()};
  let busy = false, scanning = '', lastRun = '', pending = null, letter = null, cvTab = 'preview', cache = {sig:[], map:new Map()};
  const career = () => app.state().career, today = () => dayAt(), job = key => career().jobs.find(item=>item.id===key);
  const view = () => viewFor(location.hash);
  const need = key => {const found = job(key);if (!found) throw Error('Tin này đã được xóa trên tab khác.');return found;};

  /** Applies one change, saves, and restores the previous state if saving fails. */
  function update(edit) {
    const state = app.state(), before = {career:state.career, tasks:state.tasks};
    state.career = {...state.career};
    try {
      edit(state.career,state);
      if (!app.save()) throw Error('Chưa lưu được. Trình duyệt có thể đã hết dung lượng: xuất JSON rồi dọn tin cũ.');
    } catch (error) {Object.assign(state,before);throw error;}
  }
  const putJob = next => update((data,state)=>{
    data.jobs = data.jobs.map(item=>item.id===next.id?normalizeJob({...next,updatedAt:new Date().toISOString()}):item);
    state.tasks = syncReminders(state.tasks,data.jobs.find(item=>item.id===next.id));
  });
  function matchOf(item) {
    const data = career(), sig = [data.criteria,data.weights,data.profile,data.evidence,data.blockedProjects,today()];
    if (sig.some((value,i)=>value!==cache.sig[i])) cache = {sig,map:new Map()};
    const hit = cache.map.get(item.id);
    if (hit?.job===item) return hit.match;
    const match = matchJob(item,data,today());
    cache.map.set(item.id,{job:item,match});
    return match;
  }
  const sourceName = key => career().sources.find(item=>item.id===key)?.name || key;
  const auditLetter = (text, item, interview=null) => auditText(text,career(),'Thư',[],letterContext(item,interview)+'\n'+(item.salary?.text||''));
  function context() {
    const data = career(), stats = dashboard(data,app.state().tasks,today(),matchOf,stamp=>dayAt(Date.parse(stamp)));
    ui.sourceIds = new Set(data.sources.map(item=>item.id));
    const size = JSON.stringify(app.state()).length;
    return {view:view(), assistant:app.assistant, ui, stats, match:matchOf, today:today(), tasks:app.state().tasks, projects:app.state().projects, busy, scanning, lastRun, proven:provenSkills(data), sourceName, auditLetter,
      storage:`Dữ liệu Lab ${size<1048576?Math.ceil(size/1024)+' KB':(size/1048576).toLocaleString('vi-VN',{maximumFractionDigits:1})+' MB'} trên trình duyệt này`, stale:stalePosts(data.jobs,matchOf,today()).length};
  }
  const newer = '<div class="cr-page"><h1>Career Lab</h1><p class="notice">Dữ liệu Career Lab được lưu bởi phiên bản Lab mới hơn. Bản này không sửa để tránh mất dữ liệu. Hãy mở bản Lab mới nhất.</p></div>';
  const page = () => careerIsNewer(career()) ? newer : careerPage(career(),context());
  function rerender(focus='') {
    if (app.active()!=='career') return;
    // A background refresh must not steal the caret from someone typing.
    const board = $('.cr-board')?.scrollLeft, held = document.activeElement?.closest?.('.cr-page') ? document.activeElement : null, caret = held?.id==='cr-query' ? held.selectionStart : null;
    // Rendering replaces the element that had focus (often the button that opened a dialog).
    const quote = value => globalThis.CSS.escape(value);
    if (!focus && held) focus = held.id ? '#'+quote(held.id) : held.dataset.action ? `.cr-page [data-action="${quote(held.dataset.action)}"]`+(held.dataset.id?`[data-id="${quote(held.dataset.id)}"]`:'') : '';
    app.render();
    if (board && $('.cr-board')) $('.cr-board').scrollLeft = board;
    if (focus) $(focus)?.focus({preventScroll:true});
    if (caret!=null) $('#cr-query')?.setSelectionRange(caret,caret);
  }
  function fail(error) {
    const line = $('#modal[open] [data-career-error]');
    if (line) {line.textContent = error.message;line.hidden = false;line.scrollIntoView({block:'nearest'});} else app.notify(error.message);
  }
  function wide(html) {app.modal(html);$('#modal').classList.add('wide');$('#modal').scrollTop = 0;}
  function form(title, body, name, submit='Lưu', back='') {
    app.modal(`<form id="career-${name}">${dialogHead(title,back)}<div class="modal-body">${body}${errorLine}</div><div class="modal-actions"><button class="btn btn-quiet" type="button" data-action="${back?'career:open':'closeModal'}" ${back?id(back):''}>Hủy</button><button class="btn btn-primary" type="submit">${submit}</button></div></form>`);
    $('#modal').scrollTop = 0;
    return $('#career-'+name);
  }

  function openJob(key) {
    let item = need(key);
    if (item.status==='discovered') {putJob(moveJob(item,'reviewed'));item = need(key);rerender();}
    wide(jobDialog(item,career(),context()));
  }

  // ── Sources ──
  async function refresh(silent=false) {
    if (busy) return;
    const due = career().sources.filter(item=>item.enabled && sourceDue(item,career().sourceStates[item.id]));
    if (!due.length) {
      if (!silent) app.notify(career().sources.some(item=>item.enabled)?'Các nguồn vừa được hỏi gần đây. Lab giãn cách để tôn trọng giới hạn của nguồn.':'Chưa bật nguồn nào.');
      return;
    }
    busy = true;rerender();
    let added = 0, seen = 0, failed = 0;
    try {
      await Promise.all(due.map(async source=>{
        const now = new Date().toISOString();
        let result = null, message = '';
        try {result = await fetchSource(source,career().criteria);} catch (error) {message = error.message;failed++;}
        update(data=>{
          if (result) {
            const merged = mergeJobs(verifyListed(data.jobs,source.id,result.openIds,now),result.jobs.map(normalizeJob),limits.jobs,now);
            data.jobs = merged.jobs;added += merged.added.length;seen += result.total;
            message = `${result.total} tin, ${result.jobs.length} hợp tiêu chí`+(merged.full?`, ${merged.full} tin chưa lưu vì đã đầy`:'');
          }
          data.sourceStates = {...data.sourceStates,[source.id]:{at:now,ok:!!result,message}};
        });
      }));
      lastRun = `Đã đọc ${seen.toLocaleString('vi-VN')} tin, thêm ${added} tin hợp tiêu chí.${failed?` ${failed} nguồn lỗi, xem trong Nguồn.`:''}`;
      if (!silent) app.notify(lastRun);
    } catch (error) {lastRun = '';fail(error);}
    finally {busy = false;rerender();}
  }
  function sourcesDialog() {
    const data = career();
    app.modal(`${dialogHead('Nguồn tuyển dụng')}<div class="modal-body">${help('Lab gọi thẳng API hoặc RSS công khai của nguồn, không cần đăng nhập. Tin luôn dẫn về trang gốc.')}
      <div>${data.sources.map(source=>{const status = data.sourceStates[source.id];return `<div class="cr-source"><label class="inbox-check"><input type="checkbox" data-career-source="${esc(source.id)}" ${source.enabled?'checked':''}><span><b>${esc(source.name)}</b> · ${companySources.has(source.type)?'Trang tuyển dụng, qua '+sourceTypes[source.type]:'Việc remote'}</span></label>${companySources.has(source.type)?act('Gỡ','dropSource',id(source.id),'text-btn'):''}<p>${status?`${shortDate(dayAt(Date.parse(status.at)))} · ${status.ok?'':'Lỗi: '}${esc(status.message)}`:'Chưa hỏi'}</p></div>`;}).join('')}</div>
      <form id="career-source"><h3>Thêm công ty</h3>${grid(select('type','Nền tảng',[...companySources].map(key=>[key,sourceTypes[key]]),'greenhouse'),field('token','Mã trong URL tuyển dụng','','required maxlength="100" placeholder="jobs.lever.co/ → mã"'))}${field('name','Tên công ty','','maxlength="120"')}${help('Ví dụ jobs.smartrecruiters.com/<b>Endava</b>, job-boards.greenhouse.io/<b>axon</b>. SmartRecruiters chỉ lấy tin tại Việt Nam.')}${errorLine}<button class="btn btn-quiet" type="submit">Thêm công ty</button></form>
      <h3>LinkedIn, ITviec, TopCV, VietnamWorks, JobsGO, JobOKO, Indeed, CareerViet, Facebook</h3><p>Các trang này cần đăng nhập, không có API công khai hoặc không cho phép đọc tự động. Mở tin rồi dán JD, hoặc dùng dấu trang dưới đây để sao chép tin đang xem.</p>
      <p><a class="btn btn-quiet" data-action="career:bookmarklet" href="${esc(bookmarklet)}">Lưu tin vào Lab</a></p>${help('Kéo nút này lên thanh dấu trang. Khi đang xem một tin, bôi đen JD rồi bấm. Nội dung chỉ vào clipboard, dán vào Thêm JD. Trên LinkedIn và Facebook, dấu trang chỉ lấy phần bạn bôi đen.')}</div>`);
  }

  // ── Import and edit ──
  function importDialog() {
    form('Thêm tin tuyển dụng',`${field('url','Liên kết tin (nếu có)','','type="url" maxlength="2000" placeholder="https://"')}${area('content','Nội dung JD, HTML, JSON hoặc dữ liệu từ dấu trang','',11,'placeholder="Dán toàn bộ mô tả và yêu cầu công việc"')}
      <label class="form-field"><span>Hoặc chọn tệp .txt, .html, .json</span><input type="file" name="file" accept=".txt,.md,.html,.htm,.json"></label>`,'import','Đọc tin');
  }
  async function submitImport(editor, data) {
    let content = data.content;
    if (data.file?.size) {
      if (data.file.size>3_000_000) throw Error('Chọn tệp dưới 3 MB.');
      content = await data.file.text();
    }
    const parsed = parseJobInput(content,data.url);
    if (parsed.jobs.length===1) {editDialog(parsed.jobs[0],parsed.warnings);return;}
    const result = mergeJobs(career().jobs,parsed.jobs,limits.jobs);
    update(next=>{next.jobs = result.jobs;});
    app.close();rerender();app.notify(`Đã thêm ${result.added.length} tin, gộp ${result.merged.length} tin trùng.`);
  }
  function editDialog(item, warnings=[]) {
    const stored = !!job(item.id);
    pending = item;
    const salary = item.salary ? item.salary.text || [item.salary.min,item.salary.max].filter(Boolean).join(' - ')+' '+item.salary.currency : '';
    form(stored?'Sửa tin tuyển dụng':'Kiểm tra trước khi lưu',`${warnings.length?`<ul class="notice">${warnings.map(text=>`<li>${esc(text)}</li>`).join('')}</ul>`:''}
      ${field('title','Chức danh',item.title==='Chưa rõ chức danh'?'':item.title,'required maxlength="240"')}${grid(field('company','Công ty',item.company,'maxlength="200"'),field('location','Địa điểm',item.location,'maxlength="300"'))}
      ${grid(select('workMode','Hình thức',Object.entries(workModes),item.workMode),select('employmentType','Loại hình',Object.entries(employmentTypes),item.employmentType))}
      ${grid(field('salary','Lương ghi trong tin',salary,'maxlength="160" placeholder="Ví dụ: 12 - 18 triệu/tháng. Để trống nếu không nêu"'),select('allowance','Trợ cấp thực tập',Object.entries(allowanceNames),item.allowance))}
      ${grid(field('experience','Số năm kinh nghiệm tối thiểu',item.experience?.min??'','type="number" min="0" max="30" step="any" placeholder="Để trống nếu không nêu"'),field('deadline','Hạn nộp',item.deadline,'type="date"'))}
      ${grid(field('postedAt','Ngày đăng',item.postedAt,'type="date"'),field('email','Email tuyển dụng',item.email,'maxlength="254"'))}${grid(field('contact','Người liên hệ',item.contact,'maxlength="240"'),field('url','Liên kết tin gốc',item.url,'type="url" maxlength="2000"'))}
      ${area('description','Nội dung JD',item.description,10,`maxlength="${limits.description}"`)}`,'job',stored?'Lưu':'Lưu tin',stored?item.id:'').dataset.id = item.id;
  }
  function submitJob(editor, data) {
    const stored = job(editor.dataset.id), base = stored || pending;
    if (!base) throw Error('Mở lại biểu mẫu nhập tin.');
    if (data.url && !cleanLink(data.url)) throw Error('Liên kết cần bắt đầu bằng https:// hoặc http://.');
    const pay = data.salary.trim(), salary = !pay ? null : pay===base.salary?.text ? base.salary : parseSalary('Lương: '+pay);
    if (pay && !salary) throw Error('Ghi lương bằng số và đơn vị, ví dụ 12 - 18 triệu hoặc 800 USD. Để trống nếu tin chỉ ghi thỏa thuận.');
    const years = data.experience==='' ? null : Number(data.experience);
    const next = normalizeJob({...base,...Object.fromEntries(['title','company','location','workMode','employmentType','allowance','deadline','postedAt','email','contact','url'].map(key=>[key,data[key]])),description:data.description,requirements:'',
      salary, experience:years==null?null:years===base.experience?.min?base.experience:{min:years,max:null,text:years+' năm (bạn nhập)'}, verifiedAt:new Date().toISOString(), closedAt:''});
    if (next.employmentType==='internship' && next.allowance==='unknown' && salary) next.allowance = 'paid';
    if (stored) {putJob(next);rerender();openJob(next.id);app.notify('Đã lưu tin.');return;}
    const result = mergeJobs(career().jobs,[next],limits.jobs);
    if (result.full) throw Error(`Đã đủ ${limits.jobs} tin. Dọn tin cũ trước khi thêm.`);
    update(data2=>{data2.jobs = result.jobs;});
    pending = null;rerender();openJob(result.added[0]||result.merged[0]);
    app.notify(result.merged.length?'Tin này đã có, Lab đã gộp thông tin mới.':'Đã thêm tin.');
  }
  function criteriaDialog() {
    const {criteria:c,weights:w,blockedProjects} = career();
    form('Tiêu chí tìm việc',`${area('primaryRoles','Vị trí ưu tiên cao (mỗi dòng một vị trí)',c.primaryRoles.join('\n'),6)}${area('secondaryRoles','Vị trí ưu tiên bổ sung',c.secondaryRoles.join('\n'),5)}
      ${grid(field('locations','Địa điểm',c.locations.join(', '),'maxlength="400"'),field('highScore','Phù hợp cao từ (điểm)',c.highScore,'type="number" min="1" max="100" required'))}<div>${check('remote','Nhận việc remote cho ứng viên Việt Nam',c.remote)}${check('hybrid','Nhận hybrid tại địa điểm đã chọn',c.hybrid)}${check('excludeUnpaid','Loại thực tập không lương',c.excludeUnpaid)}</div>
      ${grid(field('maxYears','Số năm yêu cầu phù hợp, tối đa',c.maxYears,'type="number" min="0" max="30" step="0.5" required'),field('stretchYears','Cân nhắc thêm, tối đa',c.stretchYears,'type="number" min="0" max="30" step="0.5" required'))}
      ${help('“Software Engineer” không bao gồm việc lập trình nhúng hoặc chỉ C++. Muốn nhận các tin này, thêm “Embedded Software Engineer” hoặc “C++ Developer” vào danh sách.')}
      ${area('excludedLevels','Cấp bậc loại trừ',c.excludedLevels.join(', '),2)}${area('excludedRoles','Vị trí loại trừ',c.excludedRoles.join(', '),3)}${area('blockedProjects','Dự án không bao giờ đưa vào CV',blockedProjects.join(', '),2)}
      <h3>Trọng số điểm phù hợp</h3><div class="cr-weights">${Object.keys(defaultWeights).map(key=>field('w_'+key,weightNames[key],w[key],'type="number" min="0" max="100" required')).join('')}</div>${help('Lab quy tổng về 100% và bỏ qua phần JD không nêu.')}`,'criteria','Lưu tiêu chí');
  }

  // ── Profile and evidence ──
  function profileDialog(profile=career().profile, note='') {
    const p = profile, me = p.personal, projects = p.projects;
    form('Hồ sơ gốc',`${note?`<p class="notice">${esc(note)}</p>`:''}${grid(field('name','Họ tên',me.name,'required maxlength="160"'),field('headline','Dòng giới thiệu ngắn',p.headline,'maxlength="200"'))}${grid(field('email','Email',me.email,'type="email"'),field('phone','Điện thoại',me.phone,'maxlength="40"'))}
      ${grid(field('location','Khu vực',me.location,'maxlength="200"'),field('github','GitHub',me.github,'type="url"'))}${grid(field('linkedin','LinkedIn',me.linkedin,'type="url"'),field('website','Website',me.website,'type="url"'))}
      ${grid(field('major','Chuyên ngành',p.major,'maxlength="200"'),select('degree','Tình trạng tốt nghiệp',Object.entries(degrees),p.degree))}${field('experienceMonths','Kinh nghiệm doanh nghiệp (tháng)',p.experienceMonths,'type="number" min="0" max="600" step="1" required')}
      ${area('summary','Tóm tắt',p.summary,3,'maxlength="2000"')}${area('experience','Kinh nghiệm: Công ty | Vai trò | Thời gian, rồi các dòng - việc đã làm',formatBlocks(p.experience,['company','role','period']),6)}${area('projects','Dự án: Tên | Vai trò | Thời gian, rồi các dòng - việc đã làm',formatBlocks(projects,['name','role','period']),6)}
      ${help('Tên dự án trùng với dự án đã quét thì CV dùng mô tả ở đây.')}${area('education','Học vấn: Trường | Bằng / ngành | Thời gian',formatBlocks(p.education,['school','degree','period']),3)}${area('certifications','Chứng chỉ (mỗi dòng một mục)',p.certifications.join('\n'),2)}${area('languages','Ngoại ngữ (ví dụ: Tiếng Anh | B2)',p.languages.join('\n'),2)}
      ${area('known','Kỹ năng bạn xác nhận đã có',p.known.join(', '),3)}${area('none','Công nghệ bạn chưa có kinh nghiệm',p.none.join(', '),2)}${help('Kỹ năng không ghi ở đây và không có trong dự án sẽ hiện là “chưa xác nhận”, không bị coi là không biết.')}`,'profile','Lưu hồ sơ');
  }
  function submitProfile(data) {
    const personal = Object.fromEntries(['name','email','phone','location','github','linkedin','website'].map(key=>[key,data[key].trim()]));
    for (const key of ['github','linkedin','website']) if (personal[key] && !cleanLink(personal[key])) throw Error('Liên kết '+key+' chưa hợp lệ.');
    const experience = parseBlocks(data.experience,['company','role','period']), projects = parseBlocks(data.projects,['name','role','period']);
    update(next=>{next.profile = normalizeProfile({...next.profile,personal,headline:data.headline,summary:data.summary,major:data.major,degree:data.degree,experienceMonths:Number(data.experienceMonths),experience,projects,
      education:parseBlocks(data.education,['school','degree','period']),certifications:rowsOf(data.certifications),languages:rowsOf(data.languages),known:lines(data.known),none:lines(data.none),updatedAt:new Date().toISOString()});});
    app.close();rerender();app.notify('Đã lưu hồ sơ trên thiết bị này.');
  }
  const importCvDialog = () => form('Nhập CV hiện có',`${area('content','Dán nội dung CV, JSON Resume hoặc JSON hồ sơ Lab','',10)}<label class="form-field"><span>Hoặc chọn tệp .docx, .txt, .html, .json</span><input type="file" name="file" accept=".docx,.txt,.md,.html,.htm,.json"></label>${help('Với PDF: mở tệp, chọn tất cả rồi dán vào đây. CV được đọc ngay trên máy, bạn xem lại từng mục trước khi lưu.')}`,'cv-import','Đọc CV');
  async function submitCvImport(data) {
    let content = data.content;
    if (data.file?.size) {
      if (data.file.size>5_000_000) throw Error('Chọn tệp dưới 5 MB.');
      if (/\.pdf$/i.test(data.file.name)) throw Error('Lab chưa đọc PDF trực tiếp. Mở PDF, sao chép nội dung rồi dán vào ô trên.');
      content = /\.docx$/i.test(data.file.name) ? await docxText(await data.file.arrayBuffer()) : await data.file.text();
    }
    const found = parseCv(content), old = career().profile, keep = (next,previous) => Array.isArray(next)?(next.length?next:previous):next||previous;
    const merged = {...old,...Object.fromEntries(['headline','summary','education','experience','projects','certifications','languages'].map(key=>[key,keep(found[key],old[key])])),experienceMonths:found.experienceMonths||old.experienceMonths,degree:found.degree==='unknown'?old.degree:found.degree,
      known:[...new Set([...old.known,...found.known])],personal:Object.fromEntries(Object.keys(old.personal).map(key=>[key,found.personal[key]||old.personal[key]]))};
    profileDialog(normalizeProfile(merged),'Đã đọc CV. Kiểm tra từng mục, việc tách phần có thể sai. Dữ liệu chỉ được lưu khi bạn bấm Lưu hồ sơ.');
  }
  function scanDialog() {
    const list = app.state().projects.filter(project=>project.repo), known = new Map(career().evidence.map(item=>[item.projectId,item]));
    if (!list.length) throw Error('Projects chưa có repository GitHub nào.');
    form('Chọn repository để quét',`${help('Mỗi repo tốn 4 lượt gọi GitHub, tối đa 60 lượt mỗi giờ khi không đăng nhập. Chọn những dự án bạn muốn dùng khi ứng tuyển.')}<div>${list.map(project=>check('p:'+esc(project.id),`${esc(project.name)}${known.has(project.id)?` · đã quét ${shortDate(dayAt(Date.parse(known.get(project.id).scannedAt)))}`:''}`,false)).join('')}</div>`,'scan','Quét');
  }
  async function scan(keys) {
    if (scanning) return;
    const failed = [];
    let done = 0;
    for (const key of keys.slice(0,14)) {
      const project = app.state().projects.find(item=>item.id===key);
      if (!project) continue;
      scanning = project.name;rerender();
      try {
        const fresh = await scanRepository(project,app.state().githubUser);
        update(data=>{const old = data.evidence.find(item=>item.projectId===key);data.evidence = [...data.evidence.filter(item=>item.projectId!==key),mergeEvidence(old,fresh)].slice(-limits.evidence);});
        done++;
      } catch (error) {
        failed.push(project.name+': '+error.message);
        if (/hết lượt/.test(error.message)) break;
      }
    }
    scanning = '';rerender();
    app.notify(failed.length?`Đã quét ${done} dự án. ${failed.join(' ')}`:`Đã quét ${done} dự án.`);
  }
  function evidenceDialog(key) {
    const record = career().evidence.find(item=>item.projectId===key);
    if (!record) return;
    const quality = projectQuality(record), about = record.about;
    form(record.name,`<p>${record.commits==null?'Chưa rõ số commit':record.commits+' commit của bạn'} · ${record.stats.files} tệp · ${record.stats.tests} tệp kiểm thử${record.stats.lastCommit?' · commit gần nhất '+shortDate(record.stats.lastCommit):''}</p>
      <p class="cr-skills">${qualityChecks.map(([,label])=>`<span class="cr-tag" data-tone="${quality.passed.includes(label)?'match':'excluded'}">${label}: ${quality.passed.includes(label)?'có':'chưa thấy'}</span>`).join('')}</p>
      ${area('goal','Bài toán thực tế dự án giải quyết',about.goal,2,'maxlength="1200"')}${grid(field('role','Vai trò của bạn',about.role,'maxlength="200"'),field('state','Mức độ hoàn thiện',about.state,'maxlength="80" placeholder="Ví dụ: chạy được, đang dùng"'))}
      ${area('work','Phần bạn trực tiếp làm (mỗi dòng một ý, dùng làm bullet CV)',about.work,4,'maxlength="3000"')}${grid(field('demo','Link demo',record.demo,'type="url"'),field('demoState','Khả năng chạy demo',about.demoState,'maxlength="80"'))}${field('tests','Kết quả kiểm thử thực tế',about.tests,'maxlength="300"')}
      ${check('confirmed',`Tôi xác nhận đã trực tiếp làm phần việc trên${record.fork?' trong repo fork này':''}`,record.confirmed)}
      <h3>Bằng chứng</h3><ul>${record.items.map(item=>`<li><b>${esc(skillLabel(item.skill))}</b> · ${evidenceKinds[item.kind]}: ${item.url?link(item.url,item.path||'Mở'):esc(item.note||item.path)}</li>`).join('')||'<li>Chưa có</li>'}</ul>
      ${area('extra','Kỹ năng khác bạn đã dùng trong dự án: Kỹ năng | bằng chứng hoặc liên kết',record.items.filter(item=>item.kind==='user').map(item=>skillLabel(item.skill)+' | '+(item.url||item.note)).join('\n'),2)}<div class="button-line">${act('Gỡ khỏi danh sách bằng chứng','dropEvidence',id(key),'btn btn-danger')}</div>`,'evidence').dataset.id = key;
  }
  function submitEvidence(key, data) {
    if (data.demo && !cleanLink(data.demo)) throw Error('Link demo chưa hợp lệ.');
    const extra = rowsOf(data.extra).map(row=>{
      const [name,...rest] = row.split('|').map(squeeze), skill = skillIdFor(name), proof = rest.join(' ');
      if (!skill) throw Error(`Lab chưa nhận ra kỹ năng “${name}”.`);
      if (!proof) throw Error(`Ghi bằng chứng cho ${name}: liên kết hoặc mô tả ngắn.`);
      return {skill,kind:'user',path:'',url:cleanLink(proof),note:cleanLink(proof)?'':proof};
    });
    if (data.confirmed && !data.work.trim()) throw Error('Ghi phần bạn trực tiếp làm trước khi xác nhận.');
    update(next=>{next.evidence = next.evidence.map(item=>{
      if (item.projectId!==key) return item;
      const record = normalizeEvidence({...item,demo:data.demo,confirmed:!!data.confirmed,about:{goal:data.goal,role:data.role,state:data.state,work:data.work,demoState:data.demoState,tests:data.tests},items:[...item.items.filter(row=>row.kind!=='user'),...extra]});
      return {...record,allowed:record.allowed && isOwnWork(record)};
    });});
    app.close();rerender();app.notify('Đã lưu bằng chứng dự án.');
  }

  // ── CV ──
  function guessProfile(item) {
    const text = (item?.title||'').toLowerCase();
    return /vision/.test(text)?'cv':/automation/.test(text)&&/qa|test/.test(text)?'qa':/qa|test/.test(text)?'qa':/automation/.test(text)?'automation':/machine learning|ml\b/.test(text)?'aiml':/\bai\b|llm|agent/.test(text)?'ai':/full.?stack/.test(text)?'fullstack':/back.?end/.test(text)?'backend':item?'software':'ai';
  }
  function cvDialog(jobId='') {
    const item = jobId?need(jobId):null, choices = career().jobs.filter(row=>['reviewed','interested','cv_prepared'].includes(row.status)||row.id===jobId);
    form('Tạo CV',`${select('jobId','Theo vị trí tuyển dụng',[['','CV chung, không theo tin cụ thể'],...choices.map(row=>[row.id,row.title+' · '+row.company])],jobId)}${grid(select('profile','Loại CV',cvProfiles.map(row=>[row.id,row.name]),guessProfile(item)),select('lang','Ngôn ngữ mục',[['en','Tiếng Anh'],['vi','Tiếng Việt']],'en'))}
      ${field('cvFile','Hoặc ghi tên tệp CV bạn đã làm riêng',item?.cvFile||'','maxlength="240" placeholder="CV-AI-Engineer.pdf"')}${help('Lab sắp xếp lại nội dung đã có trong hồ sơ, chọn tối đa 3 dự án được phép và không thêm điều mới. Nếu bạn dùng mẫu CV riêng, chép nội dung đã chỉnh vào mẫu rồi ghi tên tệp ở trên.')}`,'cv','Tiếp tục',jobId);
  }
  function submitCv(data) {
    const item = data.jobId?need(data.jobId):null;
    if (data.cvFile.trim() && data.cvFile.trim()!==item?.cvFile) {
      if (!item) throw Error('Chọn vị trí tuyển dụng để gắn tệp CV.');
      putJob({...(beforeApply.has(item.status)?moveJob(item,'cv_prepared',{note:'Dùng tệp CV riêng'}):item),cvFile:data.cvFile,cvId:''});
      rerender();openJob(item.id);return;
    }
    const role = cvProfiles.find(row=>row.id===data.profile), {doc} = tailorCv(career(),{profileId:data.profile,job:item,match:item?matchOf(item):null,lang:data.lang});
    const cv = {id:makeId(),name:`CV ${role.name}${item?.company?' – '+item.company:''}`,profile:data.profile,jobId:item?.id||'',lang:data.lang,createdAt:new Date().toISOString(),confirmed:[],doc:normalizeDoc(doc)};
    update(next=>{
      next.cvs = [cv,...next.cvs].slice(0,limits.cvs);
      if (item) next.jobs = next.jobs.map(row=>row.id===item.id?{...(beforeApply.has(row.status)?moveJob(row,'cv_prepared',{note:cv.name}):row),cvId:cv.id,cvFile:''}:row);
    });
    cvTab = 'preview';rerender();openCv(cv.id);
  }
  const getCv = key => {const cv = career().cvs.find(item=>item.id===key);if (!cv) throw Error('Bản CV này đã bị xóa.');return cv;};
  function openCv(key) {
    const cv = getCv(key), data = career(), item = job(cv.jobId), issues = auditCv(cv.doc,data,cv.confirmed), tips = item||cv.profile ? tailorCv(data,{profileId:cv.profile,job:item||null,match:item?matchOf(item):null,lang:cv.lang}).suggestions : [];
    const panes = {preview:'Xem trước', compare:'So với CV gốc', check:`Kiểm tra (${issues.length})`};
    wide(`${dialogHead(cv.name,item?.id||'')}<div class="modal-body cr-detail"><div class="planner-modes cr-toggle" style="max-width:460px" role="group" aria-label="Phần xem CV">${Object.entries(panes).map(([name,label])=>`<button type="button" data-action="career:cvTab" ${id(key)} data-tab="${name}" aria-pressed="${cvTab===name}">${label}</button>`).join('')}</div>
      ${cvTab==='preview'?'<iframe class="cr-cv-frame" title="Bản xem trước CV" sandbox="allow-same-origin allow-modals"></iframe>':cvTab==='compare'?`<div class="cr-diff">${diffLines(docLines(masterDoc(data,cv.lang)),docLines(cv.doc)).map(row=>`<p data-type="${row.type}">${{same:'  ',added:'+ ',removed:'− '}[row.type]}${esc(row.text)}</p>`).join('')}</div>`:
        `${issues.length?`<ul class="cr-issues">${issues.map(issue=>`<li><span><b>${esc(issue.where)}:</b> ${esc(issue.message)}</span>${issue.hard?'':act('Tôi xác nhận đúng','confirmIssue',`${id(key)} data-issue="${esc(issue.key)}"`,'text-btn')}</li>`).join('')}</ul>`:'<p>Mọi kỹ năng, số liệu và dự án trong CV đều có trong hồ sơ hoặc bằng chứng.</p>'}${tips.length?`<h3>Nên chỉnh</h3><ul>${tips.map(tip=>`<li>${esc(tip)}</li>`).join('')}</ul>`:''}`}
      ${issues.length&&cvTab!=='check'?`<p class="notice">Còn ${issues.length} mục chưa có bằng chứng. Xử lý trong Kiểm tra trước khi xuất.</p>`:''}
      <div class="button-line">${act('In / lưu PDF','printCv',id(key)+(issues.length?' disabled':''),'btn btn-primary')}${act('Sao chép văn bản','copyCv',id(key)+(issues.length?' disabled':''))}${act('Tải HTML','downloadCv',id(key)+(issues.length?' disabled':''))}${act('Sửa nội dung','editCv',id(key))}${act('Xóa bản CV','deleteCv',id(key),'btn btn-danger')}</div></div>`);
    const frame = $('.cr-cv-frame');
    if (frame) frame.srcdoc = cvHtml(cv.doc);
  }
  function editCvDialog(key) {
    const cv = getCv(key), doc = cv.doc;
    form('Sửa '+cv.name,`${field('name','Tên bản CV',cv.name,'required maxlength="200"')}${field('title','Chức danh trên CV',doc.title,'maxlength="200"')}${area('summary','Tóm tắt',doc.summary,4,'maxlength="3000"')}${area('skills','Kỹ năng: Nhóm: kỹ năng, kỹ năng',doc.skills.map(group=>group.name+': '+group.items.join(', ')).join('\n'),5)}
      ${area('projects','Dự án: Tên | Vai trò | Thời gian',formatBlocks(doc.projects,['name','role','period']),9)}${area('experience','Kinh nghiệm: Công ty | Vai trò | Thời gian',formatBlocks(doc.experience,['company','role','period']),7)}`,'cv-edit').dataset.id = key;
  }
  function submitCvEdit(key, data) {
    const cv = getCv(key), projects = parseBlocks(data.projects,['name','role','period']).map(item=>({...(cv.doc.projects.find(row=>row.name===item.name)||{projectId:'',tech:[],repo:'',demo:''}),...item}));
    const skillRows = rowsOf(data.skills).map(row=>{const cut = row.indexOf(':');return {name:cut>0?row.slice(0,cut):'Skills',items:row.slice(cut+1).split(',').map(squeeze).filter(Boolean)};});
    update(next=>{next.cvs = next.cvs.map(item=>item.id===key?{...item,name:squeeze(data.name)||item.name,doc:normalizeDoc({...item.doc,title:data.title,summary:data.summary,skills:skillRows,projects,experience:parseBlocks(data.experience,['company','role','period'])})}:item);});
    rerender();openCv(key);
  }
  function cleanCv(key) {
    const cv = getCv(key);
    if (auditCv(cv.doc,career(),cv.confirmed).length) throw Error('Xử lý các mục trong Kiểm tra trước khi xuất CV.');
    return cv;
  }

  // ── Letters ──
  const cvNameOf = item => career().cvs.find(cv=>cv.id===item.cvId)?.name || item.cvFile;
  function letterDialog(key, kind='', itemId='') {
    const item = need(key), interview = item.interviews.find(row=>row.id===itemId) || null, saved = item.draft && (!kind || kind===item.draft.kind) ? item.draft : null;
    const chosen = kind || saved?.kind || (afterApply.has(item.status)?'follow_vi':'apply_vi'), at = interview ? {...interview,...interviewTime(app.state().tasks,item,interview)} : null;
    letter = saved ? {...saved} : draftLetter({kind:chosen,job:item,career:career(),match:matchOf(item),cvName:cvNameOf(item)||'',interview:at});
    letter.interview = at;
    const mail = isEmail(chosen) && chosen!=='cover_en';
    const editor = form('Soạn email / tin nhắn',`${select('kind','Loại',Object.entries(letterKinds),chosen)}${mail?`${field('to','Người nhận',letter.to,'type="email" autocomplete="off" placeholder="Tin không công bố email"')}${field('subject','Tiêu đề',letter.subject,'maxlength="300"')}`:''}
      ${area('body','Nội dung',letter.body,14,`maxlength="${limits.letter}"`)}${needsAttachment(chosen)?`${field('attachment','CV cần đính kèm',letter.attachment,'maxlength="240" placeholder="Tạo hoặc chọn CV trước"')}${help('Lab không đính kèm tệp được. Bạn tự đính kèm CV trong Gmail trước khi bấm gửi.')}`:''}<div data-letter-audit></div>
      ${mail?`${check('approved','Tôi đã kiểm tra người nhận, nội dung và CV đính kèm',false)}<div class="button-line" data-compose></div>`:''}<div class="button-line">${act('Sao chép','copyLetter')}${needsAttachment(chosen)?act('Tôi đã gửi','applied',id(key)):''}</div>${help('Lab không gửi email hay tin nhắn. Bạn tự bấm gửi trong ứng dụng của mình.')}`,'letter','Lưu nháp',key);
    editor.dataset.id = key;editor.dataset.item = itemId;
    paintLetter(editor);
  }
  const readLetter = editor => {const data = Object.fromEntries(new FormData(editor));return {kind:data.kind,to:(data.to||'').trim(),subject:data.subject||'',body:data.body||'',attachment:data.attachment||'',approved:!!data.approved};};
  function paintLetter(editor) {
    const draft = readLetter(editor), item = job(editor.dataset.id);
    if (!item) return;
    const issues = auditLetter(draft.subject+'\n'+draft.body,item,letter?.interview), audit = editor.querySelector('[data-letter-audit]'), compose = editor.querySelector('[data-compose]');
    audit.innerHTML = issues.length?`<ul class="notice">${issues.map(issue=>`<li>${esc(issue.message)}</li>`).join('')}</ul>`:'';
    if (!compose) return;
    const problems = approvalProblems(draft,draft.approved), links = composeLinks(draft,draft.approved);
    compose.innerHTML = links ? `<a class="btn btn-primary" href="${esc(links.gmail)}" target="_blank" rel="noopener noreferrer">Mở bản nháp trong Gmail</a><a class="btn btn-quiet" href="${esc(links.mailto)}">Mở bằng ứng dụng mail</a>` : help(esc(problems[0]||''));
  }
  function submitLetter(editor) {
    const item = need(editor.dataset.id), draft = readLetter(editor), {approved, ...saved} = draft;
    putJob({...item,draft:{...saved,savedAt:new Date().toISOString()},...(draft.kind==='cover_en'?{coverLetter:draft.body}:{})});
    rerender();app.notify('Đã lưu nháp.');openJob(item.id);
  }

  // ── Tracking ──
  function appliedDialog(key, to='applied') {
    const item = need(key), data = career();
    form('Ghi nhận đã ứng tuyển',`<p>${esc(item.title)} · ${esc(item.company)}</p>${grid(field('appliedAt','Ngày bạn đã gửi',today(),`type="date" max="${today()}" required`),field('followUp','Nhắc follow-up',suggestFollowUp(today()),'type="date"'))}
      ${select('cvId','CV đã dùng',[['','Tệp riêng / không ghi'],...data.cvs.map(cv=>[cv.id,cv.name])],item.cvId)}${field('cvFile','Tên tệp CV đã gửi',item.cvFile,'maxlength="240"')}${check('confirmed','Tôi đã tự gửi hồ sơ cho nhà tuyển dụng',false)}`,'applied','Ghi nhận',key);
    Object.assign($('#career-applied').dataset,{id:key,to});
  }
  function submitApplied(editor, data) {
    const item = need(editor.dataset.id);
    if (data.appliedAt>today()) throw Error('Ngày ứng tuyển không thể ở tương lai.');
    const moved = moveJob(item,editor.dataset.to,{confirmed:!!data.confirmed,appliedAt:data.appliedAt,note:'Bạn xác nhận đã gửi hồ sơ'});
    putJob({...moved,cvId:data.cvId,cvFile:data.cvFile,followUp:data.followUp});
    app.close();rerender();app.notify(data.followUp?'Đã ghi nhận. Nhắc follow-up nằm trong lịch Workspace.':'Đã ghi nhận.');
  }
  function setStage(key, to) {
    const item = need(key);
    if (afterApply.has(to) && !item.appliedAt) {appliedDialog(key,to);rerender();return false;}
    putJob(moveJob(item,to));rerender(`[data-career-stage="${globalThis.CSS.escape(key)}"]`);app.notify(`${item.title}: ${stageName[to]}.`);
    return true;
  }
  function followDialog(key) {
    const item = need(key);
    form('Nhắc follow-up',`${field('followUp','Ngày nhắc',followDay(app.state().tasks,item)||suggestFollowUp(today()),'type="date"')}${help('Lưu thành một việc trong lịch Workspace. Xóa ngày để bỏ nhắc.')}`,'follow','Lưu',key).dataset.id = key;
  }
  function interviewDialog(key='', itemId='') {
    const choices = career().jobs.filter(row=>afterApply.has(row.status)||row.id===key), item = key?need(key):choices[0];
    if (!item) throw Error('Ghi nhận ứng tuyển cho một vị trí trước khi thêm lịch phỏng vấn.');
    const old = item.interviews.find(row=>row.id===itemId), at = old?interviewTime(app.state().tasks,item,old):{date:'',time:''};
    const editor = form(old?'Sửa lịch phỏng vấn':'Thêm lịch phỏng vấn',`${old||key?`<input type="hidden" name="jobId" value="${esc(item.id)}"><p>${esc(item.title)} · ${esc(item.company)}</p>`:select('jobId','Vị trí',choices.map(row=>[row.id,row.title+' · '+row.company]),item.id)}
      ${field('kind','Vòng',old?.kind||'','maxlength="80" placeholder="HR, kỹ thuật, cuối…"')}${grid(field('date','Ngày',at.date,'type="date" required'),field('time','Giờ',at.time,'type="time"'))}${grid(field('minutes','Thời lượng (phút)',old?.minutes||60,'type="number" min="5" max="600" required'),field('place','Địa điểm hoặc link họp',old?.place||'','maxlength="500"'))}
      ${area('notes','Ghi chú, người phỏng vấn, nội dung cần ôn',old?.notes||'',3,'maxlength="4000"')}${help('Lịch được lưu trong Workspace theo giờ Việt Nam, nhắc trước 1 giờ khi Lab đang mở.')}${old?act('Xóa lịch này','dropInterview',`${id(item.id)} data-item="${esc(itemId)}"`,'btn btn-danger'):''}`,'interview');
    editor.dataset.item = itemId;
  }
  function submitInterview(editor, data) {
    if (!isDay(data.date)) throw Error('Chọn ngày phỏng vấn hợp lệ.');
    const item = need(data.jobId), entry = {id:editor.dataset.item||makeId(),kind:data.kind,date:data.date,time:data.time,minutes:Number(data.minutes),place:data.place,notes:data.notes};
    putJob({...item,interviews:[...item.interviews.filter(row=>row.id!==entry.id),entry]});
    app.close();rerender();app.notify('Đã lưu lịch phỏng vấn vào Workspace.');
  }

  // ── AI ──
  const readKey = () => {try {return sessionStorage.getItem(keyStore)||'';} catch {return '';}};
  function aiDialog() {
    const ai = career().ai, used = career().aiUsage.filter(item=>item.at.slice(0,7)===new Date().toISOString().slice(0,7)), sum = key => used.reduce((total,item)=>total+(item[key]||0),0);
    form('Cài đặt AI (tùy chọn)',`<p>Career Lab chạy đầy đủ khi không có AI. Gói Claude Pro hay Max không bao gồm API: có gói thì dùng nút <b>Chép và mở Claude</b>, có API key từ <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener noreferrer">Claude Console</a> thì Lab gọi thẳng.</p>${select('provider','Nhà cung cấp',[['','Không dùng API'],...Object.entries(aiProviders)],ai.provider)}
      ${grid(field('model','Model chính',ai.model,`maxlength="160" list="career-models" placeholder="${defaultClaudeModel}"`),field('fallbackModel','Model dự phòng (tùy chọn)',ai.fallbackModel,'maxlength="160" list="career-models"'))}<datalist id="career-models">${claudeModels.map(([key,label])=>`<option value="${key}">${label}</option>`).join('')}</datalist>${field('baseUrl','Địa chỉ API (để trống nếu dùng mặc định)',ai.baseUrl,'type="url" placeholder="Cloudflare AI Gateway, OpenRouter hoặc máy chủ riêng"')}
      ${field('secret','API key cho phiên này','',`type="password" autocomplete="off" placeholder="${readKey()?'Đã có key. Để trống để giữ':'Chỉ giữ trong tab trình duyệt này'}"`)}${help('Key nằm trong sessionStorage, mất khi đóng tab, không vào backup hay mã nguồn. Ollama cần bật OLLAMA_ORIGINS cho địa chỉ Lab.')}
      ${grid(field('maxPerHour','Tối đa lượt gọi mỗi giờ',ai.maxPerHour,'type="number" min="1" max="200" required'),`<div class="form-field"><span>Đã dùng tháng này</span><p>${used.length} lượt · ${sum('input').toLocaleString('vi-VN')} token vào · ${sum('output').toLocaleString('vi-VN')} token ra${sum('cost')?` · khoảng ${sum('cost').toLocaleString('en-US',{maximumFractionDigits:4})} USD`:''}</p></div>`)}
      ${grid(field('inputPrice','Giá 1 triệu token vào (USD)',ai.inputPrice||'','type="number" min="0" step="any"'),field('outputPrice','Giá 1 triệu token ra (USD)',ai.outputPrice||'','type="number" min="0" step="any"'))}${check('consent','Tôi đồng ý gửi JD, kỹ năng, kinh nghiệm và mô tả dự án tới nhà cung cấp này khi bấm phân tích',ai.consent)}${help('Email, số điện thoại, địa chỉ và lịch sử ứng tuyển không được gửi.')}${readKey()?act('Xóa key khỏi phiên này','forgetKey','','text-btn'):''}`,'ai');
  }
  function submitAi(data) {
    if (data.baseUrl && !cleanLink(data.baseUrl)) throw Error('Địa chỉ API chưa hợp lệ.');
    const secret = data.secret.trim(), old = career().ai;
    if (secret && (/\s/.test(secret) || secret.length>600)) throw Error('Kiểm tra lại API key.');
    // A key belongs to one provider and address; never carry it over to another host.
    if (!secret && (data.provider!==old.provider || data.baseUrl.trim()!==old.baseUrl) && readKey()) sessionStorage.removeItem(keyStore);
    if (secret) sessionStorage.setItem(keyStore,secret);
    update(next=>{next.ai = {provider:data.provider,model:squeeze(data.model)||(data.provider==='claude'?defaultClaudeModel:''),fallbackModel:squeeze(data.fallbackModel),baseUrl:cleanLink(data.baseUrl),consent:!!data.consent,maxPerHour:Number(data.maxPerHour),inputPrice:Number(data.inputPrice)||0,outputPrice:Number(data.outputPrice)||0};});
    app.close();rerender();app.notify('Đã lưu cài đặt AI.');
  }
  function analyzeDialog(key) {
    const item = need(key), ai = career().ai, prompt = buildPrompt(item,matchOf(item),career());
    if (!item.description) throw Error('Bổ sung nội dung JD trước khi phân tích.');
    const editor = form('Phân tích bằng AI',`${ai.provider?`<p>Gọi ${esc(aiProviders[ai.provider])} · ${esc(ai.model||'chưa chọn model')}. Kết quả cùng JD và hồ sơ được dùng lại, không gọi lần hai.</p><div class="button-line">${act('Phân tích ngay','runAi',id(key),'btn btn-primary')}${act('Cài đặt AI','ai')}</div>`:`<p>Chưa cấu hình API. Chép prompt sang Claude rồi dán kết quả JSON về đây. ${act('Cài đặt AI','ai','','text-btn')}</p>`}
      ${area('prompt','Prompt (gồm JD, kỹ năng và mô tả dự án, không có thông tin liên hệ)',manualPrompt(prompt),8,'readonly')}<div class="button-line">${act('Chép và mở Claude','openClaude')}${act('Chỉ sao chép prompt','copyPrompt')}</div>${area('result','Dán kết quả JSON','',6)}`,'analysis','Lưu kết quả',key);
    editor.dataset.id = key;
  }
  const saveAnalysis = (key, result, provider, model, hash) => putJob({...need(key),analysis:{at:new Date().toISOString(),provider,model,prompt:promptVersion,key:hash,result}});
  async function runAi(key, button) {
    const item = need(key), ai = career().ai, prompt = buildPrompt(item,matchOf(item),career()), hash = cacheKey(ai,prompt);
    if (item.analysis?.key===hash) {openJob(key);app.notify('Dùng lại kết quả đã có cho đúng JD và hồ sơ này.');return;}
    button.disabled = true;button.textContent = 'Đang phân tích…';
    const record = log => log?.length && update(next=>{next.aiUsage = [...next.aiUsage,...log].slice(-limits.usage);});
    try {
      const result = await runAnalysis({ai,key:readKey(),prompt,usage:career().aiUsage});
      record(result.log);saveAnalysis(key,result.value,ai.provider,result.model,hash);rerender();
      if (button.isConnected) openJob(key);
      app.notify('Đã có kết quả phân tích.');
    } catch (error) {
      record(error.log);
      if (button.isConnected) {button.disabled = false;button.textContent = 'Thử lại';}
      throw error;
    }
  }

  const claudeReady = () => career().ai?.provider==='claude' && !!readKey();
  /** Sends exactly the text the user has just reviewed. Pressing the button is the consent. */
  async function askClaude(content) {
    if (!claudeReady()) throw Error('Chọn Claude API và nhập key trong Cài đặt AI trước.');
    const record = log => log?.length && update(next=>{next.aiUsage = [...next.aiUsage,...log].slice(-limits.usage);});
    try {
      const result = await runAnalysis({ai:{...career().ai,consent:true},key:readKey(),prompt:{system:'',user:content,label:'context'},usage:career().aiUsage,
        parse:value=>{if (!value.trim()) throw Error('Claude trả lời trống.');return value.trim();}});
      record(result.log);return {text:result.value,model:result.model};
    } catch (error) {record(error.log);throw error;}
  }

  const copy = (text, done='Đã sao chép.') => navigator.clipboard.writeText(text).then(()=>app.notify(done),()=>{throw Error('Trình duyệt chặn sao chép. Chọn nội dung và sao chép thủ công.');});
  const actions = {
    refresh:()=>refresh(), sources:sourcesDialog, import:importDialog, criteria:criteriaDialog, profile:()=>profileDialog(), importCv:importCvDialog, ai:aiDialog, scanPick:scanDialog,
    open:t=>openJob(t.dataset.id), edit:t=>editDialog(need(t.dataset.id)), cv:t=>cvDialog(t.dataset.id||''), openCv:t=>{cvTab = 'preview';openCv(t.dataset.id);}, editCv:t=>editCvDialog(t.dataset.id),
    letter:t=>letterDialog(t.dataset.id,t.dataset.kind||'',t.dataset.item||''), applied:t=>appliedDialog(t.dataset.id), followUp:t=>followDialog(t.dataset.id), interview:t=>interviewDialog(t.dataset.id||'',t.dataset.item||''),
    evidence:t=>evidenceDialog(t.dataset.id), scan:t=>scan([t.dataset.id]), analyze:t=>analyzeDialog(t.dataset.id), runAi:(t)=>runAi(t.dataset.id,t),
    preset:t=>{ui.preset = ui.preset===t.dataset.id?'':t.dataset.id;ui.limit = 30;rerender(`[data-action="career:preset"][data-id="${t.dataset.id}"]`);},
    showAll:()=>{Object.assign(ui,{query:'',bucket:'all',mode:'all',source:'all',preset:''});rerender('#cr-query');}, more:()=>{ui.limit += 30;rerender();},
    board:t=>{ui.board = t.dataset.id;rerender(`[data-action="career:board"][data-id="${t.dataset.id}"]`);},
    stage:t=>{if (setStage(t.dataset.id,t.dataset.to)) {if (closedAfter(t.dataset.to)) app.close();else openJob(t.dataset.id);}},
    bookmarklet:()=>app.notify('Kéo nút này lên thanh dấu trang của trình duyệt.'),
    cvTab:t=>{cvTab = t.dataset.tab;openCv(t.dataset.id);$(`[data-action="career:cvTab"][data-tab="${cvTab}"]`)?.focus();},
    confirmIssue:t=>{update(next=>{next.cvs = next.cvs.map(cv=>cv.id===t.dataset.id?{...cv,confirmed:[...new Set([...cv.confirmed,t.dataset.issue])]}:cv);});rerender();openCv(t.dataset.id);},
    printCv:t=>{cleanCv(t.dataset.id);const run = ()=>$('.cr-cv-frame')?.contentWindow.print();if ($('.cr-cv-frame')) run();else {cvTab = 'preview';openCv(t.dataset.id);$('.cr-cv-frame').addEventListener('load',run,{once:true});}},
    copyCv:t=>copy(docText(cleanCv(t.dataset.id).doc)), downloadCv:t=>{const cv = cleanCv(t.dataset.id);download(cvHtml(cv.doc),fileName(cv.name)+'.html','text/html;charset=utf-8');},
    deleteCv:t=>{
      const used = career().jobs.some(item=>item.cvId===t.dataset.id && item.appliedAt);
      if (!window.confirm(used?'Bản CV này đã dùng để ứng tuyển. Vẫn xóa?':'Xóa bản CV này?')) return;
      app.recovery();update(next=>{const cv = next.cvs.find(item=>item.id===t.dataset.id);next.cvs = next.cvs.filter(item=>item.id!==t.dataset.id);next.jobs = next.jobs.map(item=>item.cvId===t.dataset.id?{...item,cvId:'',cvFile:item.cvFile||(item.appliedAt?cv.name+' (đã xóa)':'')}:item);});app.close();rerender();
    },
    copyLetter:()=>{const draft = readLetter($('#career-letter'));return copy(draft.subject?draft.subject+'\n\n'+draft.body:draft.body);},
    useLetter:t=>{const item = need(t.dataset.id);putJob({...item,coverLetter:item.analysis.result.cover_letter,draft:{kind:'cover_en',to:'',subject:'',body:item.analysis.result.cover_letter,attachment:'',savedAt:new Date().toISOString()}});letterDialog(item.id,'cover_en');},
    openClaude:()=>copyAndOpenClaude($('#career-analysis [name="prompt"]').value).catch(()=>{throw Error('Trình duyệt chặn sao chép. Chọn prompt, sao chép thủ công rồi mở claude.ai.');}),
    copyPrompt:()=>copy($('#career-analysis [name="prompt"]').value), forgetKey:()=>{sessionStorage.removeItem(keyStore);aiDialog();app.notify('Đã xóa key.');},
    remove:t=>{
      const item = need(t.dataset.id);
      if (!window.confirm(item.appliedAt?'Xóa cả lịch sử ứng tuyển của tin này?':'Xóa tin này? Nguồn tự động có thể đưa tin về lại; chọn Bỏ qua nếu bạn không quan tâm.')) return;
      app.recovery();update((next,state)=>{next.jobs = next.jobs.filter(row=>row.id!==item.id);state.tasks = syncReminders(state.tasks,{...item,interviews:[],followUp:''});});app.close();rerender();app.notify('Đã xóa tin.');
    },
    prune:()=>{
      const old = new Set(stalePosts(career().jobs,matchOf,today()).map(item=>item.id));
      if (!old.size || !window.confirm(`Xóa ${old.size} tin hết hạn, bị loại hoặc quá 45 ngày mà bạn chưa đụng tới?`)) return;
      update(next=>{next.jobs = next.jobs.filter(item=>!old.has(item.id));});rerender();app.notify(`Đã dọn ${old.size} tin.`);
    },
    dropSource:t=>{update(next=>{next.sources = next.sources.filter(item=>item.id!==t.dataset.id);});sourcesDialog();rerender();},
    dropEvidence:t=>{if (!window.confirm('Gỡ dự án khỏi danh sách bằng chứng? Mô tả bạn đã ghi cũng bị xóa.')) return;app.recovery();update(next=>{next.evidence = next.evidence.filter(item=>item.projectId!==t.dataset.id);});app.close();rerender();},
    dropInterview:t=>{const item = need(t.dataset.id);putJob({...item,interviews:item.interviews.filter(row=>row.id!==t.dataset.item)});app.close();rerender();app.notify('Đã xóa lịch phỏng vấn.');},
  };
  const closedAfter = stage => ['withdrawn','rejected','expired'].includes(stage);
  const submits = {
    import:submitImport, job:submitJob, profile:(_,data)=>submitProfile(data), 'cv-import':(_,data)=>submitCvImport(data), evidence:(editor,data)=>submitEvidence(editor.dataset.id,data), cv:(_,data)=>submitCv(data), 'cv-edit':(editor,data)=>submitCvEdit(editor.dataset.id,data),
    letter:submitLetter, applied:submitApplied, interview:submitInterview, ai:(_,data)=>submitAi(data),
    follow:(editor,data)=>{putJob({...need(editor.dataset.id),followUp:data.followUp});app.close();rerender();app.notify(data.followUp?'Đã đặt nhắc trong lịch Workspace.':'Đã bỏ nhắc.');},
    scan:(_,data)=>{const keys = Object.keys(data).filter(key=>key.startsWith('p:')).map(key=>key.slice(2));if (!keys.length) throw Error('Chọn ít nhất một dự án.');app.close();return scan(keys);},
    analysis:(editor,data)=>{const result = validateOutput(data.result);saveAnalysis(editor.dataset.id,result,'manual','Claude (dán tay)','');rerender();openJob(editor.dataset.id);},
    criteria:(_,data)=>{
      const criteria = normalizeCriteria({primaryRoles:lines(data.primaryRoles),secondaryRoles:lines(data.secondaryRoles),locations:lines(data.locations),excludedLevels:lines(data.excludedLevels),excludedRoles:lines(data.excludedRoles),
        remote:!!data.remote,hybrid:!!data.hybrid,excludeUnpaid:!!data.excludeUnpaid,maxYears:Number(data.maxYears),stretchYears:Number(data.stretchYears),highScore:Number(data.highScore)});
      if (!criteria.primaryRoles.length && !criteria.secondaryRoles.length) throw Error('Nhập ít nhất một vị trí.');
      update(next=>{next.criteria = criteria;next.weights = normalizeWeights(Object.fromEntries(Object.keys(defaultWeights).map(key=>[key,Number(data['w_'+key])])));next.blockedProjects = lines(data.blockedProjects);});
      app.close();rerender();app.notify('Đã lưu tiêu chí và tính lại điểm.');
    },
    source:(_,data)=>{
      const token = data.token.trim().replace(/\/+$/,'').split('/').pop();
      if (!/^[\w.-]{1,100}$/.test(token)) throw Error('Nhập mã công ty trong URL trang tuyển dụng.');
      if (career().sources.some(item=>item.type===data.type && item.token.toLowerCase()===token.toLowerCase())) throw Error('Công ty này đã có trong danh sách.');
      update(next=>{next.sources = [...next.sources,{id:data.type+'-'+token,type:data.type,name:squeeze(data.name)||token,token,enabled:true}];});sourcesDialog();rerender();app.notify('Đã thêm. Bấm Tìm việc mới để đọc tin.');
    },
  };

  const guard = async work => {try {await work();} catch (error) {fail(error);}};
  document.addEventListener('submit',event=>{
    const editor = event.target, name = editor.id?.startsWith('career-') ? editor.id.slice(7) : '';
    if (!Object.hasOwn(submits,name)) return;
    event.preventDefault();
    if (editor.dataset.saving) return;
    editor.dataset.saving = 'yes';
    const line = editor.querySelector('[data-career-error]');
    if (line) line.hidden = true;
    void guard(()=>submits[name](editor,Object.fromEntries(new FormData(editor)))).finally(()=>{delete editor.dataset.saving;});
  });
  document.addEventListener('change',event=>{
    const target = event.target, {careerStage,careerAllow,careerSource,careerNotes} = target.dataset||{};
    void guard(()=>{
      if (['cr-bucket','cr-mode','cr-source','cr-sort'].includes(target.id)) {ui[target.id.slice(3)] = target.value;ui.preset = '';ui.limit = 30;rerender('#'+target.id);}
      if (target.id==='cr-prep') {ui.prep = target.value;rerender('#cr-prep');}
      if (careerStage) {const inDialog = !!target.closest('#modal');if (setStage(careerStage,target.value) && inDialog) openJob(careerStage);}
      if (careerAllow) {update(next=>{next.evidence = next.evidence.map(item=>item.projectId===careerAllow?{...item,allowed:target.checked}:item);});rerender(`[data-career-allow="${globalThis.CSS.escape(careerAllow)}"]`);}
      if (careerSource) update(next=>{next.sources = next.sources.map(item=>item.id===careerSource?{...item,enabled:target.checked}:item);});
      if (careerNotes) {putJob({...need(careerNotes),notes:target.value});app.notify('Đã lưu ghi chú.');}
      if (target.form?.id==='career-letter' && target.name==='kind') letterDialog(target.form.dataset.id,target.value,target.form.dataset.item);
      else if (target.form?.id==='career-letter') paintLetter(target.form);
    });
  });
  document.addEventListener('input',event=>{
    if (event.target.id==='cr-query') {ui.query = event.target.value;ui.limit = 30;rerender();}
    // Editing the text withdraws an earlier approval, so nobody opens a draft they have not re-read.
    if (event.target.form?.id==='career-letter' && ['to','subject','body','attachment'].includes(event.target.name)) {const box = event.target.form.elements.approved;if (box) box.checked = false;paintLetter(event.target.form);}
  });

  return {
    page,
    /** Puts a file the user sent by hand into the tracker, with a reminder a week later. */
    track(item) {
      const key = urlKey(item.url), old = career().jobs.find(row=>row.url && urlKey(row.url)===key), day = today();
      const base = old || normalizeJob({title:item.title,company:item.company,location:item.location,deadline:item.deadline,url:item.url,email:item.apply.email,description:item.summary,reliability:'board',sources:[{source:'assistant',url:item.url,externalId:'',seenAt:new Date().toISOString()}]});
      const moved = moveJob(base,'applied',{confirmed:true,appliedAt:day,note:'Bạn xác nhận đã gửi hồ sơ do trợ lý soạn'});
      const next = normalizeJob({...moved,cvFile:item.cv.split('/').pop()||moved.cvFile,coverLetter:item.letter,followUp:moved.followUp||suggestFollowUp(day)});
      update((data,state)=>{
        data.jobs = old ? data.jobs.map(row=>row.id===old.id?next:row) : [next,...data.jobs].slice(0,limits.jobs);
        state.tasks = syncReminders(state.tasks,next);
      });
    },
    claudeReady, askClaude, settings:aiDialog, handle:(command,target)=>{if (Object.hasOwn(actions,command)) void guard(()=>actions[command](target));},
    enter() {
      if (careerIsNewer(career())) return;
      const data = career(), jobs = expireJobs(adoptCalendar(data.jobs,app.state().tasks),today());
      if (jobs!==data.jobs) {try {update(next=>{next.jobs = jobs;});rerender();} catch (error) {fail(error);}}
      const last = Object.values(data.sourceStates).map(item=>Date.parse(item.at)||0);
      if (view()==='jobs' && Date.now()-Math.max(0,...last) > 12*3600e3) void refresh(true);
    },
    afterImport() {Object.assign(ui,{query:'',bucket:'fit',mode:'all',source:'all',preset:'',prep:''});lastRun = '';cache = {sig:[],map:new Map()};},
  };
}
