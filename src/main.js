import {createUsage} from './ai-usage.js';
import {normalizeUsage} from './ai-usage-core.js';
import {createCapCutBridge} from './capcut-ui.js';
import {assetUrl} from './assets.js';
import {copyAndOpenClaude} from './claude.js';
import {exportPortable} from './portable.js';
import {createGroupInbox} from './groups.js';
import {studioShell,studioHome,studioIntro,studioProjectCard,enableStudioMotion} from './studio.js';
import {isGame,partitionCatalog,migrateCatalog,assetPaths} from './catalog.js';
import {statuses,canonical,mergeRepos} from './core.js';
import {research} from './data.js';
import {incomePage as incomeView,detailHtml,evidenceHtml} from './income.js';
import {createWorkspace} from './workspace-controller.js';
import {createCareer} from './career.js';
import {opportunities,promptTemplates,categories,communityFindings} from './data.js';
import {defaultState,readState,writeState,cleanLink,validateBackup,backupSnapshot,downloadJson,makeId, storageKey, quarantineKey, quarantineUnreadable} from './store.js';
import {fetchNews,fetchPublicGithubRepos,githubOwnerFromUrl,fetchGithubMeta,fetchRepoDetails,syncSource} from './api.js';

const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const url=v=>esc(cleanLink(v));
const date=v=>{try{return v?new Date(v).toLocaleDateString('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric'}):'—'}catch{return '—'}};
const timeAgo=v=>{if(!v)return 'Chưa rõ';const n=Date.now()-Date.parse(v);if(!Number.isFinite(n))return 'Chưa rõ';const d=Math.floor(n/864e5);return d<1?'Hôm nay':`${d} ngày trước`};
const limit=(s,n=170)=>{const x=String(s||'');return x.length>n?x.slice(0,n-1)+'…':x};
const link=(href,label,klass='text-link')=>/^#\/[a-z]+$/.test(href)?`<a class="${klass}" href="${esc(href)}">${esc(label)} </a>`:cleanLink(href)?`<a class="${klass}" href="${url(href)}" target="_blank" rel="noopener noreferrer">${esc(label)} </a>`:'';
const tabs=[['repos','Projects'],['radar','Tech Radar'],['income','AI Income'],['workspace','Workspace'],['career','Career Lab'],['groups','Hộp thư nhóm']];
let restored, readError, quarantined=false;
try { restored = readState(); } catch (error) { readError = error; }
// Set the broken record aside even when nothing else could be restored: a later import replaces it.
try { quarantined = quarantineUnreadable(); } catch (error) { readError ??= error; }
if(!restored){
 const embedded=document.getElementById('lab-baked-data')?.textContent;
 if(embedded && embedded.trim()!=='null'){try{restored=validateBackup(JSON.parse(embedded));}catch(error){readError=error;}}
}
let state = restored || defaultState();
let initialized = false;
let seedProjects=[];
let catalogExpanded={games:false,repos:false};
let active=(location.hash.replace(/^#\/?/,'').split('?')[0])||'repos';
const existsRoute=id=>id==='usage'||tabs.some(t=>t[0]===id);
if(!existsRoute(active))active='repos';
let projectStatus='all',projectCategory='all',savedOnly=false,pendingImport=null,contextText='';
let projectQuery='',newsCategory='Tất cả',newsQuery='',news={items:[],okSources:0,loading:false,error:'',lastLoaded:null,snapshotTime:null,live:false,sourceStates:{}},syncing=false;
let earningFilter='Tất cả',toastTimer,newsLimit=20;

const workspace=createWorkspace({state:()=>state,active:()=>active,ready:()=>initialized,
  save,render,notify,form:formShell,modal,close:closeModal,recovery});
const usage=createUsage({state:()=>state,active:()=>active,ready:()=>initialized,save,render,notify,form:formShell,modal,close:closeModal,backup:()=>backupSnapshot(state)});
const career=createCareer({state:()=>state,active:()=>active,ready:()=>initialized,save,render,notify,form:formShell,modal,close:closeModal,recovery,context:doPrompt});
const capcut=createCapCutBridge({usage:()=>state.aiUsage,form:formShell,close:closeModal,render,notify,apply:project=>{
 if(!initialized||readError)throw Error('Lab cần đọc được dữ liệu hiện tại trước khi nhập.');
 const latest=readState()??state;
 const result=project(latest.aiUsage);
 if(result.changed){
   const next={...latest,aiUsage:normalizeUsage(result.usage,true)};
   writeState(next);
   state=next;
 }
 return result;
}});
const inbox=createGroupInbox({state:()=>state,active:()=>active,save,render,notify,modal,close:closeModal});
function save(){
 if(!initialized) return false;
 if(readError){notify('Chưa lưu: dữ liệu cũ không đọc được. Vào Workspace → Kho làm việc để nhập bản sao lưu.');return false;}
 try{writeState(state);return true;}catch(e){notify('Chưa lưu được trên thiết bị. '+e.message);return false;}
}
/** The downloaded single-file Lab has no CSP header, so srcdoc still works there. */
function runHtmlApp(frame,html){
 if(globalThis.__labAsset){frame.srcdoc=html;return;}
 frame.addEventListener('load',()=>frame.contentWindow.postMessage({labApp:html},'*'),{once:true});
 frame.src='/assets/app-runner.html';
}
function notify(msg){const t=$('#toast');t.textContent=msg;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,3700)}
function asLink(v){return cleanLink(v)||''}
function countIncome(){return state.ideas.reduce((a,x)=>a+(Number(x.revenue)||0),0)}
function totalExpense(){return state.ideas.reduce((a,x)=>a+(Number(x.cost)||0),0)}
function button(label,action,cls='btn',extra=''){return `<button type="button" class="${cls}" data-action="${action}" ${extra}>${label}</button>`}
function container(title,subtitle,content,actions=''){return studioIntro(title,subtitle,content,actions)}
function externalBox(title,description,href){return `<div class="external-box"><strong>${esc(title)}</strong><span>${esc(description)}</span>${link(href,'Mở nguồn')}</div>`}
function shell(){return studioShell(tabs,active,state,content(),workspace.dock())}
function content(){return ({dashboard:dashboardPage,repos:reposPage,radar:radarPage,income:incomePage,workspace:workspacePage,groups:inbox.page,usage:usage.page,career:career.page})[active]()}
function render(){document.documentElement.dataset.theme=state.theme;$('#app').innerHTML=shell()}
function dashboardPage(){const latest=news.items.slice(0,3);return container('Không gian làm việc','Project, thông tin AI và thử nghiệm tạo thu nhập — tập trung trong một nơi.',`<div class="metric-grid"><div class="metric"><span>PROJECTS / REPOS</span><strong>${state.projects.length}</strong><small>Đang quản lý trong Lab</small></div><div class="metric"><span>AI SIGNALS</span><strong>${news.items.length||'—'}</strong><small>${news.lastLoaded?'Đã truy vấn tin mới':'Đang chờ dữ liệu'}</small></div><div class="metric"><span>INCOME EXPERIMENTS</span><strong>${state.ideas.length}</strong><small>Ý tưởng đã chọn để thử nghiệm</small></div><div class="metric"><span>REVENUE (TỰ NHẬP)</span><strong>${Math.round(countIncome()).toLocaleString('vi-VN')}</strong><small>VND · chưa trừ chi phí</small></div></div><div class="two-col"><section class="panel"><div class="panel-head"><div><div class="eyebrow">FOCUS</div><h2>Ưu tiên của Lab</h2></div>${link('#/income','Nghiên cứu thu nhập')}</div><div class="focus-card"><div class="tag">RECOMMENDED</div><h3>Thử một web utility / sản phẩm số có nhu cầu thật</h3><p>Tạo mẫu bằng Claude, đo nhu cầu trước khi dành nhiều thời gian. Ưu tiên sản phẩm có thể bán hoặc dùng nhiều lần.</p>${button('Tạo prompt đánh giá ý tưởng','prompt:validate','btn btn-primary')}</div></section><section class="panel"><div class="panel-head"><div><div class="eyebrow">LATEST</div><h2>AI & Tech Radar</h2></div>${link('#/radar','Xem tin')}</div>${latest.length?latest.map(n=>newsRow(n)).join(''):'<p class="empty">Đang tải nguồn tin. Bạn có thể mở Radar để làm mới.</p>'}</section></div><section class="panel"><div class="panel-head"><div><div class="eyebrow">PROJECT SNAPSHOT</div><h2>Dự án gần đây</h2></div>${link('#/repos','Quản lý')}</div><div class="project-tiles">${state.projects.slice(0,3).map(p=>`<div class="tile"><small>${esc(p.category||'Project')}</small><h3>${esc(p.name)}</h3><p>${esc(limit(p.description,100))}</p>${link(p.repo||p.url,'Mở project')}</div>`).join('')||'<p class="empty">Chưa có project.</p>'}</div></section>`) }
function projectCard(p){return studioProjectCard(p,{button,date,link,limit})}
function reposPage(){
 const items=state.projects.filter(p=>[p.name,p.description,p.category,...p.tech||[]].join(' ').toLowerCase().includes(projectQuery.toLowerCase())&&(projectStatus==='all'||p.status===projectStatus)&&(projectCategory==='all'||p.category===projectCategory));
 return studioHome({
  groups:partitionCatalog(items,catalogExpanded),expanded:catalogExpanded,card:projectCard,
  projects:state.projects,statuses,status:projectStatus,category:projectCategory,query:projectQuery,
  syncing,githubSyncAt:state.githubSyncAt,date
 });
}
function newsRow(n){const saved=state.saved.some(x=>x.url===n.url);return `<article class="news-row"><div class="news-meta">${esc(n.source)} · ${date(n.date)} <span class="tag">${esc(n.origin||'Chưa xác minh')}</span></div>${link(n.url,n.title,'news-title')}<p>${esc(limit(n.summary,220))}</p><div class="news-actions"><span class="tag">${esc(n.category)}</span>${button(saved?'Đã lưu':'Đọc sau','saveArticle','text-btn','data-url="'+url(n.url)+'"')}${button('Gắn project','linkArticle','text-btn','data-url="'+url(n.url)+'"')}${button('Hỏi Claude','researchNews','text-btn','data-url="'+url(n.url)+'" data-title="'+esc(n.title)+'"')}</div></article>`}
function radarPage(){const filtered=news.items.filter(n=>(newsCategory==='Tất cả'||n.category===newsCategory)&&[n.title,n.summary,n.source].join(' ').toLowerCase().includes(newsQuery.toLowerCase())&&(!savedOnly||state.saved.some(x=>x.url===n.url)));return container('Less noise. More signal.','AI, mã nguồn mở và kỹ thuật hữu ích. Nguồn gốc rõ ràng, cập nhật thực tế.',`<div class="toolbar"><label class="search"><span>⌕</span><input id="news-query" aria-label="Tìm tin" type="search" placeholder="Tìm model, thư viện, chủ đề…" value="${esc(newsQuery)}"></label>${button(news.loading?'Đang tải…':'Làm mới Radar','refreshNews','btn btn-primary',news.loading?'disabled':'')}${button(savedOnly?'Đang xem đã lưu':'Đọc sau ('+state.saved.length+')','toggleSaved','btn btn-quiet')}${button('Quản lý nguồn','sourceList','btn btn-quiet')}</div><div class="filter-row">${categories.map(c=>button(esc(c),'filterNews','chip-btn '+(c===newsCategory?'on':''),'data-id="'+esc(c)+'"')).join('')}</div><div class="news-status">${news.items.length} tín hiệu · ${news.okSources||0} nguồn live · Snapshot ${date(news.snapshotTime)} · Truy vấn ${date(news.lastLoaded)}${news.error?' · '+esc(news.error):''}</div><div class="news-layout"><section class="panel news-feed"><div class="panel-head"><h2>Tín hiệu đáng chú ý</h2><small>Điểm liên quan & độ mới</small></div>${filtered.slice(0,newsLimit).map(newsRow).join('')||'<p class="empty">Chưa có tin phù hợp. Thử đổi bộ lọc hoặc làm mới.</p>'}${filtered.length>newsLimit?button('Xem thêm tín hiệu','moreNews'):''}</section><aside class="side-column"><section class="panel"><div class="eyebrow">READ TO ACT</div><h2>Ưu tiên ứng dụng.</h2><p>Từ khóa kỹ thuật, tính ứng dụng, độ mới và nguồn gốc tạo điểm ưu tiên. Đây là heuristic, không phải AI xác minh bài viết.</p><p>Live API/RSS = vừa đọc nguồn. Snapshot = bản khi build. Cache = lần tải trên máy. Trích đoạn giữ ngôn ngữ gốc.</p>${button('Tóm tắt tiếng Việt với Claude','briefing','btn btn-primary')}</section><section class="panel"><div class="panel-head"><h2>Nguồn đang theo dõi</h2>${button('+ Nguồn','addSource')}</div>${state.sources.slice(0,8).map(x=>externalBox(x.title,(news.sourceStates?.[x.id]?.status||x.type),x.url)).join('')}</section></aside></div>`)}

function incomePage(){return incomeView(state,earningFilter,capcut.panel())}
function workspacePage(){return `<section class="panel usage-launcher"><div><h2>AI Usage &amp; Workflow Center</h2><p>Theo dõi hạn mức Claude, chuẩn bị prompt và điều phối các phiên phát triển dự án.</p></div><a class="btn btn-primary" href="#/usage">Mở AI Usage</a></section>`+workspace.page()}
function modal(html){const dlg=$('#modal');dlg.classList.remove('wide','game-modal');$('#modal-content').innerHTML=html;if(!dlg.open)dlg.showModal()}
function closeModal(){const dialog=$('#modal');if(dialog.open)dialog.close()}
$('#modal').addEventListener('close', () => {
 const dialog = $('#modal');
 if (!dialog.open && dialog.classList.contains('game-modal')) {
   // Remove the iframe so a closed game stops running timers and sound.
   $('#modal-content').replaceChildren();
 }
});
function field(name,label,value='',type='text',required=false){return `<label class="form-field"><span>${esc(label)}</span><input name="${name}" type="${type}" value="${esc(value)}" ${type==='number'?'step="any" min="0"':''} ${required?'required':''} ${type==='url'?'placeholder="https://..."':''} maxlength="800"></label>`}
function textfield(name,label,value=''){return `<label class="form-field"><span>${esc(label)}</span><textarea name="${name}" rows="4" maxlength="2500000">${esc(value)}</textarea></label>`}
function formShell(title,body,formId,submit='Lưu'){modal(`<form id="${formId}"><div class="modal-title"><h2 id="modal-title">${esc(title)}</h2>${button('×','closeModal','icon-btn','aria-label="Đóng"')}</div><div class="modal-body">${body}</div><div class="modal-actions"><button class="btn btn-quiet" type="button" data-action="closeModal">Hủy</button><button class="btn btn-primary" type="submit">${esc(submit)}</button></div></form>`)}
function projectForm(id){const p=state.projects.find(x=>x.id===id)||{name:'',description:'',category:'Web',status:'Idea',repo:'',url:'',tech:[],notes:''};formShell(id?'Sửa project':'Thêm project',`${field('name','Tên project',p.name,'text',true)}<div class="form-grid"><label class="form-field"><span>Bộ sưu tập</span><select name="entryType"><option value="project" ${!isGame(p)?'selected':''}>GitHub Project / Công cụ</option><option value="game" ${isGame(p)?'selected':''}>Game</option></select></label><label class="form-field"><span>Ảnh minh họa</span><select name="cover"><option value="">Tự động theo nội dung</option>${[['town','Phố Mộng Mơ'],['chess','Cờ vua chibi'],['football','Sân bóng neon'],['sonar','Trạm Dò dưới biển'],['rail','Vườn Nhà'],['vision','Edge AI / Camera'],['mood','Mood / Nhật ký'],['code','Code / Repository']].map(([k,v])=>`<option value="${k}" ${p.cover===k?'selected':''}>${v}</option>`).join('')}</select></label></div>${button('Lấy metadata GitHub','prefillRepo','btn btn-quiet')}${textfield('description','Mô tả',p.description)}<div class="form-grid">${field('category','Nhóm',p.category)}<label class="form-field"><span>Trạng thái</span><select name="status">${statuses.map(s=>`<option ${p.status===s?'selected':''}>${s}</option>`).join('')}</select></label></div>${field('repo','GitHub URL',p.repo,'url')}${field('url','Demo URL',p.url,'url')}${field('tech','Công nghệ (phân cách dấu phẩy)',(p.tech||[]).join(', '))}${textfield('next','Việc cần tiếp tục',p.next||'')}${field('docs','Documentation URL',p.docs||'','url')}${textfield('notes','Ghi chú riêng',p.notes||'')}${textfield('html','HTML app / game · sandbox',p.html||'')}${id?button('Xóa project','deleteProject','btn btn-danger','data-id="'+esc(id)+'"'):''}`,'project-form');$('#project-form').dataset.id=id||'';}
function sourceForm(id){const x=state.sources.find(a=>a.id===id)||{title:'',url:'',type:'rss',category:'AI / ML'};formShell(id?'Sửa nguồn':'Thêm nguồn',`${field('title','Tên nguồn',x.title,'text',true)}${field('url','URL nguồn',x.url,'url',true)}<label class="form-field"><span>Cách truy xuất</span><select name="type">${[['rss','RSS / Atom · tùy CORS'],['github','GitHub repository releases'],['hn','Hacker News API'],['devto','DEV API'],['manual','Link thủ công']].map(([k,l])=>`<option value="${k}" ${x.type===k?'selected':''}>${l}</option>`).join('')}</select></label>${field('category','Lĩnh vực',x.category)}<label class="inbox-check"><input type="checkbox" name="enabled" ${x.enabled!==false?'checked':''}><span>Bật nguồn trong Tech Radar</span></label><p class="help-text">RSS thêm trên máy được thử trực tiếp. Muốn chạy lịch, export feeds.json và commit data/feeds.json. Facebook/Threads/Reddit không được tự quét; chọn thủ công.</p>${id?button('Xóa nguồn','deleteSource','btn btn-danger','data-id="'+esc(id)+'"'):''}`,'source-form');$('#source-form').dataset.id=id||'';}
function ideaForm(id,opportunity){const p=state.ideas.find(x=>x.id===id)||{title:opportunity?.title||'',status:'idea',cost:0,revenue:0,details:opportunity?.stopRule||''};formShell(id?'Cập nhật thử nghiệm':'Tạo thử nghiệm',`${field('title','Tên thử nghiệm',p.title,'text',true)}<label class="form-field"><span>Giai đoạn</span><select name="status">${['idea','validating','building','launched','stopped'].map(s=>`<option value="${s}" ${s===p.status?'selected':''}>${s}</option>`).join('')}</select></label><div class="form-grid">${field('cost','Chi phí (VND)',p.cost,'number')}${field('revenue','Doanh thu (VND)',p.revenue,'number')}</div>${field('startedAt','Ngày bắt đầu thực tế',(p.startedAt||'').slice(0,10),'date')}${field('hours','Số giờ thực tế',p.hours||0,'number')}${textfield('completed','Việc đã hoàn thành',p.completed||'')}${textfield('details','Kế hoạch / kết quả',p.details)}${textfield('lessons','Bài học / bằng chứng / receipts',p.lessons||'')}${textfield('decision','Quyết định tiếp tục / dừng',p.decision||'')}${id?button('Xóa thử nghiệm','deleteIdea','btn btn-danger','data-id="'+esc(id)+'"'):''}`,'idea-form');$('#idea-form').dataset.id=id||'';}
function doPrompt(text){contextText=text;const ready=career.claudeReady();modal(`<div class="modal-title"><h2 id="modal-title">Làm việc với Claude</h2>${button('×','closeModal','icon-btn','aria-label="Đóng"')}</div><div class="modal-body"><p>Kiểm tra và sửa nội dung trước khi gửi. ${ready?'Bấm <b>Gửi tới Claude</b> để nhận câu trả lời tại đây, tính phí theo API key của bạn.':'Chép và mở Claude, dán vào khung chat rồi lưu câu trả lời về Workspace.'}</p><textarea id="context-text" aria-label="Context đã chuẩn bị" rows="12">${esc(text)}</textarea><div class="button-line">${ready?button('Gửi tới Claude','askClaude','btn btn-primary'):''}${button('Chép và mở Claude','openClaude',ready?'btn btn-quiet':'btn btn-primary')}${button('Chỉ sao chép','copyContext')}${button('Tải context .md','downloadContext')}${button('Lưu câu trả lời','document')}${ready?'':button('Kết nối Claude API','claudeSettings','text-btn')}</div><div id="claude-answer" aria-live="polite"></div></div>`)}
async function askClaude(control){
 const box=$('#context-text'),text=box.value.trim(),slot=$('#claude-answer');
 if(!text){notify('Nhập nội dung trước khi gửi.');return;}
 control.disabled=true;control.textContent='Claude đang trả lời…';slot.textContent='';
 try{
   const answer=await career.askClaude(text);
   if(!slot.isConnected){keepAnswer(text,answer.text);notify('Claude đã trả lời. Câu trả lời nằm trong Kho làm việc.');return;}
   slot.innerHTML=`<label class="form-field"><span>Câu trả lời của ${esc(answer.model)}</span><textarea id="claude-text" rows="14" readonly>${esc(answer.text)}</textarea></label>${button('Lưu vào Workspace','saveAnswer','btn btn-primary')}`;
 }catch(error){if(slot.isConnected)slot.innerHTML=`<p class="notice" role="alert">${esc(error.message)}</p>`;else notify(error.message);}
 finally{control.disabled=false;control.textContent='Gửi tới Claude';}
}
function keepAnswer(question,text){
 const at=new Date().toISOString(),heading=question.split('\n').map(line=>line.replace(/^#+\s*/,'').trim()).find(Boolean)||'';
 state.documents.unshift({id:makeId(),title:'Claude · '+limit(heading,80),text,createdAt:at,updatedAt:at});return save();
}
async function syncGithub(silent=false){
 if(syncing) return;
 const owner=state.githubUser, initial=state;
 syncing=true;
 if(active==='repos'&&!silent)render();
 try{
   const repos=await fetchPublicGithubRepos(owner);
   if(state!==initial||state.githubUser!==owner)return;
   state.projects=mergeRepos(state.projects,repos,state.deletedRepos);
   state.githubSyncAt=Date.now();save();
   if(!silent)notify('Đã đồng bộ '+repos.length+' repository công khai.');
 }catch(e){if(!silent)notify('GitHub: '+e.message);}
 finally{
   syncing=false;
   if(active==='repos')renderCatalogUpdate();
   if(state.githubUser!==owner || (state!==initial && !state.githubSyncAt))void syncGithub(true);
 }
}
function renderCatalogUpdate(){
 const field=$('#project-query'), focused=field && document.activeElement===field;
 const start=focused?field.selectionStart:null, end=focused?field.selectionEnd:null;
 render();
 if(focused){const next=$('#project-query');next?.focus({preventScroll:true});next?.setSelectionRange(start,end);}
}
let newsGeneration=0;
const sourceFingerprint=()=>JSON.stringify(state.sources.map(({id,title,type,url,enabled,category})=>[id,title,type,url,enabled!==false,category]));
function invalidateNews(){
 newsGeneration++;news.lastLoaded=null;news.loading=false;news.items=[];news.sourceStates={};news.error='';
 try{localStorage.removeItem('lab-v3-news');}catch{}
 if(active==='radar')void loadNews();
}
async function loadNews(force=false){
 if(news.loading || (!force && news.lastLoaded && Date.now()-news.lastLoaded<15*60*1000))return;
 const generation=newsGeneration, signature=sourceFingerprint();
 news.loading=true;news.error='';if(active==='radar')render();
 try{
   const n=await fetchNews(state.sources);
   if(generation!==newsGeneration||signature!==sourceFingerprint())return;
   news={...news,...n,loading:false,lastLoaded:Date.now(),signature,error:n.items.length?'':'Chưa nhận được bản tin mới.'};
   try{localStorage.setItem('lab-v3-news',JSON.stringify(news));}catch{}
 }catch(e){if(generation!==newsGeneration)return;news.loading=false;news.error='Không tải được tin. '+e.message;}
 if(active==='radar'){
   const input=$('#news-query'),focus=input && document.activeElement===input;
   const start=focus?input.selectionStart:0, end=focus?input.selectionEnd:0;
   render();
   if(focus){const target=$('#news-query');target?.focus({preventScroll:true});target?.setSelectionRange(start,end);}
 }
}
function handle(action,target){
 if(action.startsWith('capcut:')){capcut.handle(action.slice(7));return;}
 if(action.startsWith('usage:')){void usage.handle(action.slice(6),target);return;}
 if(action.startsWith('career:')){career.handle(action.slice(7),target);return;}
 if(action.startsWith('planner:')){workspace.handle(action.slice(8),target);return;}
 if(action.startsWith('inbox:')){inbox.handle(action.slice(6),target.dataset.id||'');return;}
 if(extraHandle(action,target))return;
 const id=target.dataset.id;
 if(action.startsWith('prompt:')){const p=promptTemplates.find(x=>x.id===action.slice(7));if(p)doPrompt(p.text);return;}
switch(action){
case 'theme':state.theme=state.theme==='dark'?'light':'dark';save();render();break;
case 'addProject':projectForm();break;
case 'projectEdit':projectForm(id);break;
case 'deleteProject':if(confirm('Xóa project khỏi Lab?')){recovery();const p=state.projects.find(x=>x.id===id);if(p?.repo)state.deletedRepos.push(canonical(p.repo));state.projects=state.projects.filter(p=>p.id!==id);save();closeModal();render()}break;
case 'syncGithub':syncGithub(false);break;
case 'githubUser':formShell('Kết nối GitHub',field('user','Tên GitHub (public)',state.githubUser,'text',true)+'<p>Public sync không cần key, giới hạn lượt gọi của GitHub. Không nhập PAT vào Lab. Repo private dùng export workflow trong repo PRIVATE rồi nhập JSON metadata.</p>'+button('Nhập metadata repo riêng tư','importPrivate')+'<a class="text-link" href="'+esc(assetUrl('./docs/PRIVATE_GITHUB.md'))+'" target="_blank">Hướng dẫn an toàn</a>','github-form');break;
case 'filterNews':newsCategory=id;render();break;
case 'refreshNews':loadNews(true);break;
case 'filterIncome':earningFilter=id;render();break;
case 'startIdea':ideaForm(null,opportunities.find(x=>x.id===id));break;
case 'oppPrompt':{const o=opportunities.find(x=>x.id===id);if(o)doPrompt(`Hãy lập một kế hoạch thí nghiệm thực tế cho hướng: ${o.title}. Mức vốn mục tiêu 0đ. Bước đầu: ${o.first}. Nghiên cứu bằng nguồn cập nhật và phản biện về nhu cầu, phân phối, vận hành, cạnh tranh và rủi ro. Chỉ đề xuất mục tiêu kiểm chứng, không hứa hẹn thu nhập.`);break}
case 'addIdea':ideaForm();break;
case 'editIdea':ideaForm(id);break;
case 'deleteIdea':if(confirm('Xóa thử nghiệm?')){state.ideas=state.ideas.filter(i=>i.id!==id);save();closeModal();render()}break;
case 'addSource':sourceForm();break;case 'editSource':sourceForm(id);break;
case 'deleteSource':if(confirm('Xóa nguồn đã lưu?')){recovery();state.sources=state.sources.filter(s=>s.id!==id);invalidateNews();save();closeModal();render()}break;
case 'saveNotes':state.notes=$('#notes').value;save();notify('Đã lưu ghi chú vào trình duyệt.');break;
case 'portable':{
 modal('<div class="modal-title"><h2 id="modal-title">Xuất Lab thành index.html</h2>'+button('×','closeModal','icon-btn','aria-label="Đóng"')+'</div><div class="modal-body"><p>File gồm giao diện, ảnh bìa, trò chơi và các dự án công khai hiện tại. Bạn có thể mở trực tiếp bằng trình duyệt hoặc đưa lên host tĩnh.</p><label class="inbox-check"><input id="include-personal" type="checkbox"><span>Đóng gói dữ liệu cá nhân gồm lịch, phiên tập trung, dự án riêng, ghi chú, Hộp thư nhóm và Career Lab (CV, lịch sử ứng tuyển). Ai có file cũng đọc được các mục này.</span></label><p class="help-text">Khóa AI và mã ghép Gmail chỉ ở thiết bị hoặc ở bộ nhận riêng.</p>'+button('Tải index.html','downloadPortable','btn btn-primary')+'</div>');break;
}
case 'downloadPortable':{
 const privateData=$('#include-personal').checked;target.disabled=true;
 exportPortable(state,privateData).then(()=>{if(target.isConnected)closeModal();notify('Đã tạo index.html.');}).catch(error=>notify(error.message)).finally(()=>{if(target.isConnected)target.disabled=false;});break;
}
case 'export':downloadJson(backupSnapshot(state),'personal-ai-lab-backup.json');notify('Đã xuất backup JSON.');break;
case 'import':$('#backup-file').dataset.mode='backup';$('#backup-file').click();break;case 'importPrivate':$('#backup-file').dataset.mode='private';$('#backup-file').click();break;
case 'restoreProjects':if(confirm('Thêm lại các project ban đầu còn thiếu?')){const missing=seedProjects.filter(seed=>!state.projects.some(x=>x.id===seed.id||(seed.repo&&canonical(x.repo)===canonical(seed.repo))));state.projects.push(...globalThis.structuredClone(missing));const restoredRepos=new Set(missing.map(p=>canonical(p.repo)).filter(Boolean));state.deletedRepos=state.deletedRepos.filter(url=>!restoredRepos.has(canonical(url)));save();render()}break;
case 'researchNews':doPrompt(`Hãy nghiên cứu thông tin được đề cập trong bài này: ${target.dataset.title}. Nguồn gốc: ${target.dataset.url}. Kiểm tra ngày công bố và các nguồn độc lập, sau đó giải thích tác động thực tế cho sinh viên IT chuyên AI và gợi ý 1 thử nghiệm phù hợp. Không bịa nội dung nếu chưa đọc được nguồn.`);break;
case 'closeModal':closeModal();break;
}}

document.addEventListener('click',e=>{const el=e.target.closest('[data-action]');if(el){e.preventDefault();try{handle(el.dataset.action,el)}catch(err){notify(err.message)}}});
document.addEventListener('submit',e=>{const form=e.target;if(!['project-form','source-form','idea-form','github-form'].includes(form.id))return;e.preventDefault();const d=Object.fromEntries(new FormData(form));if(form.id==='project-form'){
 if(!d.name?.trim())return notify('Thiếu tên project');if(d.repo&&!asLink(d.repo)||d.url&&!asLink(d.url))return notify('URL phải bắt đầu với https:// hoặc http://');const id=form.dataset.id;const original=state.projects.find(x=>x.id===id);const data={...(original||{}),id:id||makeId(),name:d.name.trim(),description:d.description||'',entryType:d.entryType||'project',cover:d.cover||'',category:d.category||'Project',status:d.status,repo:d.repo||'',url:d.url||'',tech:(d.tech||'').split(',').map(t=>t.trim()).filter(Boolean),notes:d.notes||'',next:d.next||'',docs:d.docs||'',html:d.html||'',updatedAt:original?.updatedAt||form.dataset.githubDate||'',localEditedAt:new Date().toISOString()};try{validateNewProject(data)}catch(error){notify(error.message);return}if(original)Object.assign(original,data);else state.projects.unshift(data);
}else if(form.id==='source-form'){
 if(!asLink(d.url))return notify('URL không hợp lệ');const x={id:form.dataset.id||makeId(),title:d.title.trim(),url:asLink(d.url),type:d.type,enabled:!!d.enabled,category:d.category||'Software'};const old=state.sources.find(x=>x.id===form.dataset.id);if(old)Object.assign(old,x);else state.sources.push(x);invalidateNews();
}else if(form.id==='idea-form'){
 if(![Number(d.cost),Number(d.revenue),Number(d.hours)].every(x=>Number.isFinite(x)&&x>=0))return notify('Thu/chi không được âm');const id=form.dataset.id;const old=state.ideas.find(x=>x.id===id),data={id:id||makeId(),title:d.title.trim(),status:d.status,cost:Number(d.cost)||0,revenue:Number(d.revenue)||0,details:d.details||'',hours:Number(d.hours)||0,startedAt:d.startedAt||'',completed:d.completed||'',lessons:d.lessons||'',decision:d.decision||'',createdAt:old?.createdAt||new Date().toISOString()};if(old)Object.assign(old,data);else state.ideas.unshift(data);
}else if(form.id==='github-form'){
 if(!/^[a-z\d-]{1,39}$/i.test(d.user))return notify('Tên GitHub không hợp lệ');state.githubUser=d.user;state.githubSyncAt=0;if(!syncing)void syncGithub(true);
}else return;
 save();closeModal();render();notify('Đã lưu thay đổi.');});
document.addEventListener('input',e=>{if(e.target.id==='notes'){state.notes=e.target.value;save();}if(e.target.id==='project-query'){const cursor=e.target.selectionStart;projectQuery=e.target.value;render();const field=$('#project-query');field?.focus();field?.setSelectionRange(cursor,cursor)}if(e.target.id==='news-query'){const cursor=e.target.selectionStart;newsQuery=e.target.value;render();const field=$('#news-query');field?.focus();field?.setSelectionRange(cursor,cursor)}});
function onRoute(){
 const requested=location.hash.replace(/^#\/?/,'').split('?')[0];
 active=existsRoute(requested)?requested:'repos';
 if(!initialized)return;
 closeModal();render();
 if(active==='radar')void loadNews();
 if(active==='groups')inbox.enter();
 if(active==='career')career.enter();
 if(active==='usage')void usage.tick(true);
}
window.addEventListener('hashchange',onRoute);
async function start(){
 try{
   const response=await fetch(assetUrl('./data/seed-projects.json'));
   if(!response.ok)throw Error('HTTP '+response.status);
   seedProjects=await response.json();
   if(!restored)state=defaultState(seedProjects);
   migrateCatalog(state,seedProjects);
 }catch(e){notify('Chưa đọc được danh mục ban đầu. '+e.message);}
 initialized=true;
 if(readError)notify('Dữ liệu cũ chưa đọc được. Hãy mở Workspace để nhập bản sao lưu. Bản lỗi vẫn được giữ và tải về được.');
 else if(seedProjects.length)save();
 if(quarantined && !readError)notify('Bản lưu chính bị lỗi nên Lab dùng bản khôi phục gần nhất. Bản lỗi vẫn được giữ. Vào Workspace → Kho làm việc để tải về.');
 if(!readError)workspace.migrateClock();
 try{
   const cache=JSON.parse(localStorage.getItem('lab-v3-news')||'null');
   if(cache?.signature===sourceFingerprint() && Array.isArray(cache.items))
     news={...cache,loading:false,items:cache.items.map(x=>({...x,origin:'Cache'}))};
 }catch{}
 onRoute();
 if(globalThis.__labAsset && /^[A-Z0-9]{4,8}$/i.test(new URL(location.href).searchParams.get('room')||'')){
   const entry=state.projects.find(p=>p.asset==='chess');
   if(entry)handle('launch',{dataset:{id:entry.id}});
 }
 if(!state.githubSyncAt||Date.now()-state.githubSyncAt>12*3600e3)void syncGithub(true);
}
enableStudioMotion();
usage.start();
start();
function validateNewProject(p){if(!p.name.trim()||p.name.length>160||!statuses.includes(p.status))throw new Error('Project không hợp lệ');if(p.repo&&!githubOwnerFromUrl(p.repo))throw new Error('Repo cần URL github.com/owner/repo');if(p.docs&&!cleanLink(p.docs))throw new Error('Docs URL không hợp lệ');}
function recovery(){if(!readError)localStorage.setItem('lab-v3-recovery',JSON.stringify(state))}
const contextFor=(kind,data)=>`# Personal AI Lab · Phiên làm việc\n\nYêu cầu: ${kind}.\nNguồn lực: sinh viên IT/AI, Python/JavaScript/TypeScript, đang dùng Claude, vốn bổ sung 0đ. Gói Claude không bao gồm API. Ưu tiên ít vận hành, không nhiều agents.\n\nContext do người dùng chọn:\n${typeof data==='string'?data:JSON.stringify(data,null,2)}\n\nTrả lời tiếng Việt. Dùng nguồn cập nhật, URL và ngày; phân biệt nguồn chính thức, tự công bố và giả định. Không bịa doanh thu hoặc dữ liệu thiếu. Nêu bước tiếp theo, thí nghiệm, tiêu chí dừng. Không tự gửi tin, mua dịch vụ hay giao dịch thật.`;
function sourceList(){modal(`<div class="modal-title"><h2 id="modal-title">Nguồn & trạng thái đồng bộ</h2>${button('×','closeModal','icon-btn','aria-label="Đóng"')}</div><div class="modal-body"><div class="button-line">${button('+ Thêm nguồn','addSource')}${button('Xuất feeds.json','exportSources')}</div><p>RSS tùy CORS; snapshot định kỳ cần cấu hình GitHub. Lỗi nguồn không được xem là tin mới.</p>${state.sources.map(x=>`<div class="source-row"><div><b>${esc(x.title)}</b><small>${esc(x.type)} · ${esc(news.sourceStates?.[x.id]?.status||'Chờ truy xuất')}</small><small>${esc(news.sourceStates?.[x.id]?.message||'')}</small>${link(x.url,'Mở nguồn')}</div><div class="button-line">${x.type!=='manual'&&x.enabled!==false?button('Refresh','refreshSource','btn',`data-id="${esc(x.id)}"`):''}${button('Sửa','editSource','btn',`data-id="${esc(x.id)}"`)}</div></div>`).join('')}</div>`)}
function projectDetail(id){const p=state.projects.find(x=>x.id===id);if(!p)return;const d=p.details;modal(`<div class="modal-title"><h2 id="modal-title">${esc(p.name)}</h2>${button('×','closeModal','icon-btn','aria-label="Đóng"')}</div><div class="modal-body"><span class="tag">${esc(p.status)}</span><p>${esc(p.description)}</p><div class="button-line">${link(p.repo,'Repository')}${link(p.url,'Mở sản phẩm')}${link(p.docs,'Tài liệu')}${button('Sửa project','projectEdit','btn',`data-id="${esc(id)}"`)}</div><h3>Việc cần tiếp tục</h3><p class="prewrap">${esc(p.next||'Chưa ghi')}</p><h3>Ghi chú riêng</h3><p class="prewrap">${esc(p.notes||'Chưa có')}</p><div class="button-line">${button('Phân tích với Claude','projectContext','btn btn-primary',`data-id="${esc(id)}"`)}${button('Lên lịch cho dự án','planner:scheduleProject','btn btn-quiet',`data-id="${esc(id)}"`)}${p.repo?button('Lấy commit & README','repoDetails','btn',`data-id="${esc(id)}"`):''}</div>${p.repo?`<h3>Commit gần nhất</h3>${d?.commit?link(d.commit.html_url,d.commit.sha.slice(0,8))+'<p>'+esc(d.commit.commit?.message)+'</p>':'<p>Chưa lấy commit.</p>'}<h3>README</h3>${d?.readme?'<pre class="readme">'+esc(d.readme)+'</pre>':'<p>Chưa lấy README.</p>'}${d?.errors?.length?'<p class="notice">'+esc(d.errors.join(' · '))+'</p>':''}`:''}<h3>Nghiên cứu liên quan</h3>${state.saved.filter(x=>x.projectId===id).map(x=>'<p>'+link(x.url,x.title)+'</p>').join('')||'<p>Gắn bài viết từ Tech Radar.</p>'}</div>`);$('#modal').classList.add('wide')}
function editRecord(type,id){const lists={prompt:'prompts',document:'documents',opportunity:'opportunityNotes'};const p=state[lists[type]].find(x=>x.id===id)||{};let body=field('title','Tiêu đề',p.title||'','text',true);body+=textfield('text',type==='prompt'?'Nội dung prompt':'Nội dung Markdown / kết quả',p.text||'');if(type==='prompt')body+=textfield('notes','Failure cases / ghi chú',p.notes||'')+'<label class="form-field"><span><input type="checkbox" name="addTest"> Ghi bài đánh giá thủ công</span></label>'+textfield('actual','Đầu ra quan sát','')+'<label class="form-field"><span>Kết quả</span><select name="pass"><option value="true">Đạt</option><option value="false">Chưa đạt</option></select></label>';else body+=field('url','URL nguồn',p.url||'','url');if(type==='document')body+=`<label class="form-field"><span>Project liên quan</span><select name="projectId"><option value="">Không liên kết</option>${state.projects.map(x=>`<option value="${esc(x.id)}" ${p.projectId===x.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>`;if(type==='opportunity')body+=field('status','Giai đoạn',p.status||'Research');if(p.id)body+=button('Xóa mục','deleteRecord','btn btn-danger',`data-type="${type}" data-id="${esc(id)}"`);formShell('Lưu '+{prompt:'prompt',document:'tài liệu',opportunity:'cơ hội'}[type],body,'record-form');$('#record-form').dataset.id=p.id||'';$('#record-form').dataset.type=type;}
function importModal(){modal(`<div class="modal-title"><h2 id="modal-title">Nhập bản sao lưu</h2>${button('×','closeModal','icon-btn','aria-label="Đóng"')}</div><div class="modal-body"><p>Chọn file JSON hoặc dán nội dung. Bản hiện tại được giữ để khôi phục.</p><textarea id="import-text" rows="9" aria-label="Nội dung JSON sao lưu"></textarea><div class="button-line">${button('Kiểm tra bản nhập','parseImport','btn btn-primary')}${button('Chọn file JSON','chooseBackup')}</div></div>`)}
function reviewImport(value){pendingImport=validateBackup(value);modal(`<div class="modal-title"><h2 id="modal-title">Xác nhận nhập dữ liệu</h2>${button('×','closeModal','icon-btn','aria-label="Đóng"')}</div><div class="modal-body"><p>${pendingImport.projects.length} dự án, ${pendingImport.tasks.length} công việc và hoạt động, ${pendingImport.planner.sessions.length} phiên tập trung. Bản trước được lưu riêng.</p>${button('Nhập dữ liệu','confirmImport','btn btn-primary')}</div>`)}
function mvp(){modal(`<div class="modal-title"><h2 id="modal-title">Thử nghiệm CSV audit ·14ngày</h2>${button('×','closeModal','icon-btn','aria-label="Đóng"')}</div><div class="modal-body"><span class="tag">Đề xuất · chưa thực hiện</span><h3>Giới hạn20giờ,0đ bổ sung</h3><ol><li>Ngày1–2(3h): lưu10nhu cầu cóURL, hỏi ai làm và tần suất, giải pháp hiện tại.</li><li>Ngày3–4(3h): sample report và CSV synthetic, mời5người thử tự nguyện.</li><li>Ngày5–8(8h):5checks quyết định(schema,null,duplicate,range,group overlap giữa split); không tuyên bố phát hiện mọi leakage.</li><li>Ngày9–10(3h):Claude hỗ trợ code/tests/README; con người review edge cases, metric và license.</li><li>Ngày11–14(3h): thử offer$9–19(giả thuyết) sau khi đủ eligibility/KYC; đo tiền thực nhận, giờ và phản hồi.</li></ol><h3>Tiếp tục khi</h3><p>≥5người đúng nhóm,≥3thấy hữu ích,≥2giao dịch hoặc cam kết mua rõ,≥2muốn dùng lại. Cam kết không tính là doanh thu.</p><h3>Dừng/đổi ngách khi</h3><p>10trao đổi đúng segment không ai cần lặp hoặc trả tiền. Các ngưỡng là giả định thử nghiệm, không benchmark thị trường.</p><div class="button-line">${button('Tạo thử nghiệm','startIdea','btn btn-primary','data-id="csv-utility"')}${button('Lập MVP với Claude','oppAction','btn','data-id="csv-utility" data-kind="Thiết kế MVP14ngày"')}</div></div>`)}
function extraHandle(action,t){const id=t.dataset.id;switch(action){
case 'expandCatalog':{
 const group=t.dataset.group;
 catalogExpanded[group]=!catalogExpanded[group];
 render();
 const section=document.getElementById('catalog-'+group);
 section.querySelector('[data-action="expandCatalog"]')?.focus({preventScroll:true});
 if(catalogExpanded[group]&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
   [...section.querySelectorAll('.illustrated-card')].slice(3,9).forEach((card,i)=>{
     card.animate?.([{transform:'translateY(8px)',opacity:.4},{transform:'translateY(0)',opacity:1}],{
       duration:230,delay:i*28,easing:'ease-out'
     });
   });
 }
 return true;
}
case 'projectDetail':projectDetail(id);return true;
case 'prefillRepo':{const f=$('#project-form');t.disabled=true;fetchGithubMeta(f.elements.repo.value).then(p=>{for(const k of ['name','description','category'])f.elements[k].value=p[k];f.elements.tech.value=p.tech.join(', ');f.dataset.githubDate=p.updatedAt;notify('Đã lấy metadata thật.')}).catch(e=>notify(e.message)).finally(()=>{if(t.isConnected)t.disabled=false});return true}
case 'repoDetails':{const p=state.projects.find(x=>x.id===id);t.disabled=true;fetchRepoDetails(p.repo).then(d=>{p.details=d;save();if(t.isConnected&&$('#modal').open)projectDetail(id)}).catch(e=>{notify(e.message);t.disabled=false});return true}
case 'projectContext':doPrompt(contextFor('Phân tích repository và kế hoạch phát triển',state.projects.find(x=>x.id===id)));return true;
case 'sourceList':sourceList();return true;
case 'refreshSource':{
 const source=state.sources.find(entry=>entry.id===id);
 if(!source||source.enabled===false)return true;
 const generation=newsGeneration;t.disabled=true;
 syncSource(source).then(async result=>{
   if(generation!==newsGeneration)return;
   const {mergeNews}=await import('./core.js');if(generation!==newsGeneration)return;
   const {items,...info}=result;news.sourceStates??={};news.sourceStates[id]=info;
   news.items=mergeNews([items,news.items.filter(item=>item.sourceId!==id)]);
   if(active==='radar')render();
   if(t.isConnected&&$('#modal').open)sourceList();
 }).catch(error=>{
   if(generation!==newsGeneration)return;
   news.sourceStates??={};news.sourceStates[id]={status:'error',message:error.message};
   notify(error.message);if(t.isConnected&&$('#modal').open)sourceList();
 });return true;
}
case 'exportSources':downloadJson(state.sources,'feeds.json');return true;
case 'toggleSaved':savedOnly=!savedOnly;render();return true;
case 'moreNews':newsLimit+=20;render();return true;
case 'saveArticle':{const a=news.items.find(x=>x.url===t.dataset.url);if(a&&!state.saved.some(x=>x.url===a.url)){state.saved.push({...a,id:makeId(),projectId:''});save();render()}notify('Bài đã lưu trong Workspace.');return true}
case 'removeSaved':state.saved=state.saved.filter(x=>x.id!==id);save();render();return true;
case 'linkArticle':{const a=news.items.find(x=>x.url===t.dataset.url);if(!a)return true;formShell('Gắn bài vào project',`<p>${esc(a.title)}</p><label class="form-field"><span>Project</span><select name="projectId">${state.projects.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></label>`,'article-form');$('#article-form').dataset.url=a.url;return true}
case 'briefing':doPrompt(contextFor('Mở nguồn, kiểm tra ngày và tóm tắt8tin quan trọng bằng tiếng Việt; tác động và1thử nghiệm',news.items.slice(0,8).map(({title,url,date})=>({title,url,date}))));return true;
case 'oppDetail':{const o=opportunities.find(x=>x.id===id);modal(`<div class="modal-title"><h2 id="modal-title">${esc(o.title)}</h2>${button('×','closeModal','icon-btn','aria-label="Đóng"')}</div><div class="modal-body">${detailHtml(o)}</div>`);$('#modal').classList.add('wide');return true}
case 'oppAction':doPrompt(contextFor(t.dataset.kind,opportunities.find(x=>x.id===id)));return true;
case 'scoring':modal(`<div class="modal-title"><h2 id="modal-title">Phương pháp chấm điểm</h2>${button('×','closeModal','icon-btn','aria-label="Đóng"')}</div><div class="modal-body"><p>Σ(điểm1–5/5 × trọng số). Tổng100%. Cao hơn thuận lợi hơn. Chi phí/ops dựa chính sách, phân phối/risk dựa case, fit từ kỹ năng của bạn. Đây vẫn là suy luận, không mô hình dự báo đã hiệu chỉnh.</p>${research.criteria.map(c=>`<div class="score-row"><b>${esc(c.label)}</b><span>${c.weight}%</span></div>`).join('')}<p>1=bất lợi rõ;3=khả thi có điều kiện;5=rất khớp nguồn lực. Tiềm năng doanh thu chỉ so sánh cấu trúc, không dự báo số tiền. Chênh lệch<5điểm coi như ngang nhau.</p>${button('Tải bảng điểm JSON','exportScoring')}</div>`);return true;
case 'exportScoring':downloadJson({criteria:research.criteria,opportunities},'opportunity-scoring.json');return true;
case 'evidence':modal(`<div class="modal-title"><h2 id="modal-title">Nguồn nghiên cứu</h2>${button('×','closeModal','icon-btn','aria-label="Đóng"')}</div><div class="modal-body">${evidenceHtml(research.evidence)}</div>`);$('#modal').classList.add('wide');return true;
case 'mvp':mvp();return true;
case 'customOpp':editRecord('opportunity',id);return true;
case 'promptForm':editRecord('prompt',id);return true;
case 'document':editRecord('document',id);return true;
case 'task':workspace.editTask(id);return true;
case 'deleteRecord':{const map={prompt:'prompts',document:'documents',opportunity:'opportunityNotes'};recovery();state[map[t.dataset.type]]=state[map[t.dataset.type]].filter(x=>x.id!==id);save();closeModal();render();return true}
case 'useSavedPrompt':doPrompt(state.prompts.find(x=>x.id===id).text);return true;
case 'starterPrompts':state.prompts.push(...promptTemplates.map(p=>({id:makeId(),title:p.label,text:p.text,notes:'Prompt mẫu · chưa đánh giá',tests:[]})));save();render();return true;
case 'workspaceContext':doPrompt(contextFor('Tiếp tục công việc và ưu tiên bước tiếp theo',{notes:state.notes,tasks:state.tasks.filter(t=>t.stage!=='done'),documents:state.documents}));return true;
case 'askClaude':void askClaude(t);return true;
case 'claudeSettings':career.settings();return true;
case 'saveAnswer':if(keepAnswer($('#context-text').value,$('#claude-text').value)!==false){closeModal();render();notify('Đã lưu câu trả lời vào Kho làm việc.');}return true;
case 'openClaude':copyAndOpenClaude($('#context-text').value).then(()=>notify('Đã sao chép. Dán vào Claude.'),()=>{notify('Chọn và sao chép từ ô nội dung, rồi mở claude.ai.');$('#context-text')?.select()});return true;
case 'copyContext':{const value=$('#context-text')?.value||contextText;navigator.clipboard.writeText(value).then(()=>notify('Đã sao chép.')).catch(()=>{notify('Chọn và sao chép từ ô context.');$('#context-text')?.select()});return true}
case 'downloadContext':{const u=URL.createObjectURL(new Blob([$('#context-text')?.value||contextText],{type:'text/markdown;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download='lab-context.md';a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);return true}
case 'import':importModal();return true;
case 'chooseBackup':$('#backup-file').dataset.mode='backup';$('#backup-file').click();return true;
case 'parseImport':try{reviewImport(JSON.parse($('#import-text').value))}catch(e){notify(e.message)}return true;
case 'confirmImport':{
 if(!pendingImport)return true;
 recovery();
 const imported=migrateCatalog(backupSnapshot(pendingImport),seedProjects);
 try{writeState(imported);}catch(error){notify('Chưa thể nhập dữ liệu. '+error.message);return true;}
 state=imported;pendingImport=null;readError=null;invalidateNews();inbox.afterImport();workspace.afterImport();career.afterImport();
 closeModal();render();notify('Đã nhập dữ liệu.');return true;
}
case 'restoreBackup':{const x=localStorage.getItem('lab-v3-recovery');if(x)reviewImport(JSON.parse(x));else notify('Chưa có bản khôi phục.');return true}
case 'exportUnreadable':{const raw=localStorage.getItem(quarantineKey);if(!raw)return notify('Không có bản lỗi nào.'),true;const u=URL.createObjectURL(new Blob([raw],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download='personal-ai-lab-backup-unreadable.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);return true;}
case 'exportLegacy':downloadJson(state.legacy,'lab-legacy-data.json');return true;
case 'launch':{const p=state.projects.find(x=>x.id===id);if(!p)return true;if(p.asset==='group-inbox'){closeModal();location.hash='/groups';return true;}const builtIn=Object.prototype.hasOwnProperty.call(assetPaths,p.asset)?assetUrl(assetPaths[p.asset]):null;const external=!builtIn&&!p.html?cleanLink(p.url):'';modal(`<div class="modal-title"><h2 id="modal-title">${esc(p.name)}</h2><div class="row">${external?link(external,'Mở tab riêng') :builtIn?`<a class="text-link" href="${builtIn}" target="_blank" rel="noopener">Mở tab riêng</a>`:''}${button('×','closeModal','icon-btn','aria-label="Đóng game"')}</div></div><div class="modal-body">${external?'<p class="embed-note">Nếu trang chặn nhúng, chọn “Mở tab riêng”.</p>':''}<iframe id="app-frame" class="app-frame" title="${esc(p.name)}" ${builtIn?'src="'+builtIn+'"':'sandbox="allow-scripts allow-forms allow-modals allow-popups allow-downloads"'+(external?' src="'+esc(external)+'"':'')} allow="fullscreen; web-share; clipboard-write; screen-wake-lock" allowfullscreen></iframe></div>`);$('#modal').classList.add('wide','game-modal');if(!builtIn&&!external)runHtmlApp($('#app-frame'),p.html||'');return true}
}return false}
document.addEventListener('submit',e=>{const f=e.target;if(!['record-form','article-form'].includes(f.id))return;e.preventDefault();const d=Object.fromEntries(new FormData(f));try{if(f.id==='article-form'){const a=news.items.find(x=>x.url===f.dataset.url),old=state.saved.find(x=>x.url===f.dataset.url);if(old)old.projectId=d.projectId;else state.saved.push({...a,id:makeId(),projectId:d.projectId});}else{const type=f.dataset.type,map={prompt:'prompts',document:'documents',opportunity:'opportunityNotes'},list=state[map[type]],old=list.find(x=>x.id===f.dataset.id),next={...old,...d,id:old?.id||makeId(),updatedAt:new Date().toISOString()};if(!d.title.trim())throw new Error('Thiếu tiêu đề');if(d.url&&!cleanLink(d.url))throw new Error('URL không hợp lệ');if(type==='prompt'){next.tests=old?.tests||[];if(d.addTest){if(!d.actual.trim())throw new Error('Thiếu quan sát bài thử');next.tests.push({actual:d.actual,pass:d.pass==='true',date:new Date().toISOString()})}}if(old)Object.assign(old,next);else list.push(next);}save();closeModal();render();notify('Đã lưu.');}catch(err){notify(err.message)}});
document.addEventListener('change',async e=>{if(e.target.id==='project-status'){projectStatus=e.target.value;render()}if(e.target.id==='project-category'){projectCategory=e.target.value;render()}if(e.target.id==='backup-file'){const f=e.target.files[0];if(!f)return;try{if(f.size>16000000)throw new Error('Chọn file dưới16MB');const value=JSON.parse(await f.text());if(e.target.dataset.mode==='private'){const a=value.repositories||value;if(!Array.isArray(a)||a.length>500)throw new Error('Metadata không hợp lệ');const next=JSON.parse(JSON.stringify(state));for(const r of a){const repo=r.html_url||r.repo;if(!githubOwnerFromUrl(repo))throw new Error('Private repo URL không hợp lệ');if(!next.projects.some(p=>canonical(p.repo)===canonical(repo)))next.projects.push({id:makeId(),name:r.name,repo,description:r.description||'',tech:[r.language].filter(Boolean),status:'In Progress',category:r.language||'Private',private:true,notes:'',next:'',url:'',docs:'',updatedAt:r.pushed_at||''})}reviewImport(next)}else reviewImport(value)}catch(err){notify('Không nhập được: '+err.message)}finally{e.target.value=''}}});
// All writes persist at the point of editing. Closing a stale tab must not
// write an old timer or calendar over updates from another open tab.
window.addEventListener('storage',event=>{
 if(event.key!==storageKey || !event.newValue || !initialized || readError)return;
 try{
   const next=validateBackup(JSON.parse(event.newValue));
   if(Date.parse(next.lastEdited)<Date.parse(state.lastEdited))return;
   const dockChanged=state.planner.timer.status!==next.planner.timer.status;
   state=next;
   if((active==='workspace'||active==='usage'||active==='career'||dockChanged)&&!$('#modal').open&&
      !document.activeElement?.matches('input,textarea,select'))render();
   else workspace.repaint();
 }catch{}
});

document.addEventListener('submit',event=>{if(event.target.id==='usage-form'){event.preventDefault();void usage.submit(event.target)}});
document.addEventListener('submit',event=>{if(/^capcut-(address|file|apply|empty)-form$/.test(event.target.id)){event.preventDefault();void capcut.submit(event.target)}});
document.addEventListener('change',event=>usage.change(event.target));
