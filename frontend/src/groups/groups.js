import {assetUrl} from '../app/assets.js';
import {esc} from '../app/ui.js';
import {groupLink, groupRule, mergePosts, bridgeUrl, statusNames} from './group-core.js';
import {analyzePost} from './group-ai.js';

const localKey = 'lab:groups:connection:v1';
const modelKey = 'lab:groups:local-ai:v1';
const waiting = new Set(['received','needs_text','ai_error']);
const ready = new Set(['ready','review']);
const sent = new Set(['reply_sent','reply_uncertain','confirmed']);
const bridgeFile = './assets/group-inbox/mail-bridge.gs';
const pythonFile = './assets/group-inbox/Facebook_Comment_Assistant.zip';
const btn = (text,action,id='',style='btn btn-quiet',extra='') => '<button type="button" class="'+style+'" data-action="inbox:'+action+'" data-id="'+esc(id)+'" '+extra+'>'+esc(text)+'</button>';
const ext = (text,href) => '<a class="text-link" target="_blank" rel="noopener noreferrer" href="'+esc(href)+'">'+esc(text)+'</a>';
const dateLabel = value => value && Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleString('vi-VN',{dateStyle:'short',timeStyle:'short'}) : 'Chưa có';
const input = (label,name,value='',opts='') => '<label class="form-field"><span>'+esc(label)+'</span><input name="'+name+'" value="'+esc(value)+'" '+opts+'></label>';
const area = (label,name,value='',opts='') => '<label class="form-field"><span>'+esc(label)+'</span><textarea name="'+name+'" '+opts+'>'+esc(value)+'</textarea></label>';
const check = (name,text,checked=false) => '<label class="inbox-check"><input type="checkbox" name="'+name+'" '+(checked?'checked':'')+'><span>'+esc(text)+'</span></label>';
const codeValid = key => /^[a-zA-Z0-9_-]{32,128}$/.test(key);
function secretCode() {
  return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(32)), x=>x.toString(16).padStart(2,'0')).join('');
}

export async function fetchBridge(endpoint, key, action, options={}, request=fetch) {
  const url=bridgeUrl(endpoint);
  if (!codeValid(key)) throw Error('Mã ghép nối cần 32–128 ký tự.');
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),35000);
  try {
    const response=await request(url,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',
      headers:{'Content-Type':'text/plain;charset=UTF-8'},cache:'no-store',signal:controller.signal,
      body:JSON.stringify({...options,action,key})});
    if (!response.ok) throw Error('Bộ nhận trả HTTP '+response.status+'.');
    if (!(response.headers.get('content-type')||'').includes('json')) throw Error('Bộ nhận chưa trả JSON. Kiểm tra URL /exec, quyền Web app và mã ghép nối.');
    const data=await response.json();
    if (data.ok!==true) throw Error(String(data.error || 'Bộ nhận từ chối yêu cầu.').slice(0,240));
    if (data.version!==1 || !Array.isArray(data.posts)) throw Error('Bộ nhận chưa đúng phiên bản Hộp thư nhóm.');
    return data;
  } catch (error) {
    if (error.name==='AbortError' || error instanceof TypeError) throw Error('Chưa liên lạc được với bộ nhận. Bạn có thể mở web app riêng để kiểm tra hoặc xuất hộp thư.');
    throw error;
  } finally {clearTimeout(timer);}
}

function readPair() {
  try {
    const v=JSON.parse(localStorage.getItem(localKey)||'{}');
    if (v.endpoint) bridgeUrl(v.endpoint);
    if (v.key && !codeValid(v.key)) return {};
    return v;
  } catch {return {};}
}

function listMatches(post, group, filter) {
  if (group && group !== post.key) return false;
  if (filter==='wait') return waiting.has(post.status);
  if (filter==='ready') return ready.has(post.status);
  if (filter==='sent') return sent.has(post.status);
  return filter==='all' || post.status===filter;
}

function form(title, id, contents, submit) {
  return '<form id="'+id+'"><div class="modal-title"><h2 id="modal-title">'+esc(title)+'</h2>'+btn('×','close','','icon-btn','aria-label="Đóng"')+'</div>'+
    '<div class="modal-body inbox-form">'+contents+'<p role="alert" class="ib-error" data-ib-error hidden></p></div>'+
    (submit?'<div class="modal-actions">'+btn('Hủy','close')+'<button class="btn btn-primary" type="submit">'+esc(submit)+'</button></div>':'')+'</form>';
}

export function createGroupInbox(app) {
  let pair=readPair(), scope='', filter='all', shown=12, syncJob=null, configureQueue=Promise.resolve();
  let cloudBusy=0, rank=0;
  const analyzing=new Set();
  const box=()=>app.state().groupInbox;
  const getRule=key=>box().groups.find(group=>group.key===key);
  const getPost=id=>box().posts.find(post=>post.id===id);
  const current=()=>app.active()==='groups';
  const redraw=()=>{if(current()) app.render();};
  const savePair=()=>{localStorage.setItem(localKey,JSON.stringify(pair));};
  const getAI=()=>{try{return sessionStorage.getItem(modelKey)||'';}catch{return '';}};
  const formError=error=>{
    const tip=document.querySelector('dialog[open] [data-ib-error]');
    if (tip) {tip.textContent=error.message;tip.hidden=false;}
    else app.notify(error.message);
  };
  function groupRow(g) {
    return '<li><div><strong>'+esc(g.name)+'</strong><small>'+esc(g.topic)+'</small></div>'+
      btn(g.active?'Sửa':'Tạm dừng · Sửa','rule',g.key,'text-btn','aria-label="Sửa '+esc(g.name)+'"')+'</li>';
  }
  function postcard(post) {
    const r=getRule(post.key);
    return '<article class="ib-post"><div class="ib-post-meta"><b>'+esc(r?.name||post.key)+'</b><time datetime="'+esc(post.date)+'">'+esc(dateLabel(post.date))+'</time></div>'+
      '<p class="ib-snippet">'+esc(post.text||'Thông báo chỉ có liên kết. Mở bài để bổ sung nội dung.')+'</p>'+
      '<div class="ib-post-foot"><span class="ib-tag" data-tone="'+(ready.has(post.status)?'ready':sent.has(post.status)?'sent':'neutral')+'">'+esc(statusNames[post.status])+'</span>'+
      btn(ready.has(post.status)?'Xem bình luận':'Xem bài','open',post.id,'text-btn')+'</div></article>';
  }
  function page() {
    const inbox=box(), groups=inbox.groups;
    if (!groups.some(g=>g.key===scope)) scope='';
    const visible=inbox.posts.filter(p=>listMatches(p,scope,filter));
    const info=pair.verified ? (pair.dirty?'Thay đổi nhóm chưa đồng bộ':pair.lastError?'Bộ nhận cần kiểm tra':pair.lastRun?'Đã nhận dữ liệu từ Gmail':'Đã ghép · chờ lần quét đầu') : 'Chưa kết nối Gmail';
    return '<section class="section-intro ib-head"><div><div class="eyebrow">Facebook · AI Lab</div><h1>Hộp thư nhóm</h1><p>Nhận bài theo chủ đề và soạn bình luận cho đúng cuộc trò chuyện.</p></div><div class="actions">'+btn('Thêm nhóm','rule','','btn btn-primary')+btn('Kết nối','setup')+'</div></section>'+
      '<div class="ib-layout"><section class="panel ib-feed"><div class="ib-title"><h2>Bài viết</h2>'+btn('Nhập bài','import','','btn btn-quiet',groups.some(g=>g.active)?'':'disabled')+'</div>'+
      '<div class="ib-filters"><label>Nhóm<select id="ib-scope"><option value="">Tất cả nhóm</option>'+groups.map(g=>'<option value="'+esc(g.key)+'" '+(scope===g.key?'selected':'')+'>'+esc(g.name)+'</option>').join('')+'</select></label>'+
      '<label>Trạng thái<select id="ib-filter">'+[['all','Tất cả'],['wait','Chờ xử lý'],['ready','Có bình luận'],['sent','Đã gửi / đối chiếu'],['skipped','Ngoài chủ đề'],['archived','Đã lưu trữ']].map(([v,t])=>'<option value="'+v+'" '+(filter===v?'selected':'')+'>'+t+'</option>').join('')+'</select></label></div>'+
      (visible.length?'<div class="ib-list">'+visible.slice(0,shown).map(postcard).join('')+'</div>'+(visible.length>shown?btn('Xem thêm bài','more'):''):
        '<div class="ib-empty"><div class="ib-inbox-art" aria-hidden="true"><i></i><i></i><i></i></div><h3>'+(groups.length?'Chưa có bài trong mục này':'Theo dõi nhóm đầu tiên')+'</h3><p>'+(groups.length?'Bài từ thông báo email khớp với nhóm sẽ xuất hiện ở đây sau khi kết nối. Bạn cũng có thể nhập một bài để soạn ngay.':'Thêm liên kết nhóm và mô tả bài bạn quan tâm. Hộp thư dùng tiêu chí đó để phân tích bài mới.')+'</p>'+
          (groups.length?btn('Nhập bài viết','import'):btn('Thêm nhóm đầu tiên','rule'))+'</div>')+'</section>'+
      '<aside class="ib-aside"><section class="panel"><h2>Nguồn nhận bài</h2><div class="ib-state"><i class="'+(pair.verified&&!pair.lastError&&!pair.dirty?'on':'')+'"></i>'+esc(info)+'</div>'+
      (pair.verified?'<p>Lần quét Gmail gần nhất<br><b>'+esc(dateLabel(pair.lastRun))+'</b></p>'+(pair.lastError?'<p role="status">'+esc(pair.lastError)+'</p>':'')+btn(cloudBusy?'Đang đồng bộ…':'Đồng bộ ngay','sync','','btn btn-quiet',cloudBusy?'disabled':''):
      '<p>Bộ nhận cá nhân kiểm tra email thông báo Facebook khoảng 5 phút một lần, kể cả khi bạn đóng Lab.</p>'+btn('Thiết lập bộ nhận','setup'))+'</section>'+
      '<section class="panel"><h2>Nhóm của bạn <small>'+groups.length+'</small></h2>'+(groups.length?'<ul class="ib-rules">'+groups.map(groupRow).join('')+'</ul>':'<p>Khi thiết lập Gmail, dùng mã nhóm trong liên kết bài gốc của email Facebook.</p>')+'</section>'+
      '<details class="panel ib-details"><summary>Cách nhận và gửi bình luận</summary><p>Trong từng nhóm Facebook, bật thông báo cho tất cả bài viết và bật email cho hoạt động nhóm. Hộp thư nhận được những thư Facebook thực sự gửi có đường dẫn bài gốc. Thư chỉ có trích đoạn sẽ cần bạn bổ sung nội dung.</p><p>Meta đã ngừng Groups API cho hồ sơ cá nhân. Khi điều kiện trả lời qua email của chính Facebook không có, bạn sao chép bình luận và mở bài để gửi. Việc đã gửi email và việc đã thấy bình luận trên Facebook có trạng thái riêng.</p>'+
      ext('Tài liệu của Meta','https://developers.facebook.com/docs/graph-api/changelog/version19.0/')+'<p>Bản Python gốc có Ollama, Gemini, SQLite và luồng dành cho Page quản lý.</p><a class="text-link" download="Facebook_Comment_Assistant.zip" href="'+esc(assetUrl(pythonFile))+'">Tải dự án Python gốc</a></details></aside></div>';
  }
  function ruleDialog(id) {
    const g=getRule(id)||{};
    app.modal(form(id?'Cài đặt nhóm':'Thêm nhóm Facebook','ib-rule',
      input('Liên kết nhóm','groupurl',id?'https://www.facebook.com/groups/'+id+'/':'','required type="url" placeholder="https://www.facebook.com/groups/…" '+(id?'readonly':''))+
      '<p class="help-text">Nếu thông báo email dùng ID số của nhóm, hãy dùng /groups/ID-số/ để bộ nhận khớp được bài.</p>'+input('Tên hiển thị','name',g.name,'maxlength="100" placeholder="Tên nhóm trên Facebook"')+
      area('Chủ đề cần theo dõi','topic',g.topic,'required maxlength="800" rows="2" placeholder="Ví dụ: bài tuyển thực tập AI tại TP.HCM"')+
      area('Cách bạn muốn bình luận','guidance',g.guidance,'maxlength="800" rows="2" placeholder="Ví dụ: xưng mình, hỏi về thời gian và phạm vi công việc"')+
      input('Điểm phù hợp tối thiểu (0–100)','threshold',g.threshold??80,'type="number" min="0" max="100" required')+
      check('active','Nhận bài từ nhóm này',g.active!==false)+
      check('autoReply','Tự trả lời bằng email khi chính thông báo của Facebook cung cấp địa chỉ và mời trả lời bài đó',g.autoReply)+
      '<p class="help-text">Chỉ áp dụng cho thư mới, đủ nội dung và đạt ngưỡng sau khi bật. Facebook có thể chỉ cung cấp nút mở bài. Nếu tài khoản không nhận được dạng thư này, bình luận chờ bạn gửi trên Facebook.</p>'+(id?btn('Gỡ nhóm khỏi hộp thư','removeRule',id,'text-btn'):''), 'Lưu nhóm'));
    document.querySelector('#ib-rule').dataset.edit=id;
  }
  function postDialog(id) {
    const post=getPost(id); if(!post) return;
    const r=getRule(post.key);
    const allowsAI=!sent.has(post.status)&&post.status!=='archived';
    app.modal(form(r?.name||post.key,'ib-edit',
      '<span class="ib-tag">'+esc(statusNames[post.status])+'</span><p class="help-text">'+
      esc(post.source==='facebook-email'?'Email thông báo Facebook':post.source==='imported'?'Bản nhập từ tệp':'Nhập trên thiết bị')+' · '+esc(dateLabel(post.date))+'</p>'+
      area('Nội dung bài','body',post.text,'rows="4" maxlength="12000" required')+
      (post.analysis?'<div class="ib-analysis"><b>Phân tích'+(post.confidence==null?'':' · '+post.confidence+'/100')+'</b><p>'+esc(post.analysis)+'</p></div>':'')+
      area('Bình luận của bạn','draft',post.draft,'rows="3" maxlength="2400"')+
      '<div class="button-line">'+(allowsAI?btn(analyzing.has(id)?'Đang phân tích…':'Phân tích bằng AI','analyze',id,'btn btn-quiet',analyzing.has(id)?'disabled':''):'')+
      btn('Sao chép bình luận','copy',id)+ext('Mở bài Facebook',post.url)+'</div>'+
      (post.status==='reply_sent'||post.status==='reply_uncertain'?'<p class="help-text">Kiểm tra bài gốc trước khi gửi thêm để tránh trùng bình luận.</p>':'')+
      '<div class="button-line">'+(post.status==='confirmed'?'':btn('Tôi đã thấy bình luận trên Facebook','confirm',id,'text-btn'))+
      (post.status==='archived'?btn('Xóa bản lưu trên máy','deleteArchived',id,'text-btn'):btn('Lưu trữ','archive',id,'text-btn'))+'</div>', 'Lưu chỉnh sửa'));
    document.querySelector('#ib-edit').dataset.id=id;
  }
  function importDialog() {
    if (!box().groups.some(g=>g.active)) {ruleDialog('');return;}
    app.modal(form('Nhập bài nhóm','ib-import',
      input('Liên kết bài gốc','url','','type="url" placeholder="https://www.facebook.com/groups/…/posts/…"')+
      area('Nội dung bài','body','','rows="4" maxlength="12000"')+
      '<details><summary>Nhập nhiều bài từ JSON</summary>'+area('Danh sách hoặc đối tượng có trường posts','batch','','rows="4" maxlength="1000000"')+
      '<p class="help-text">Định dạng của dự án cũ gồm url, text và created_at (tùy chọn). Bạn cũng có thể dán JSON xuất từ bộ nhận cá nhân.</p></details>', 'Nhập vào hộp thư'));
  }
  function setupDialog() {
    const key=pair.key || secretCode();
    app.modal(form('Kết nối hộp thư','ib-setup',
      '<h3>AI soạn bình luận</h3>'+input('Khóa OpenRouter miễn phí','aiKey','','type="password" autocomplete="off" spellcheck="false" placeholder="'+(getAI()||pair.aiReady?'Đã có khóa · để trống để giữ':'sk-or-…')+'"')+
      '<p class="help-text">Dùng bộ định tuyến openrouter/free trong hạn mức của tài khoản. Khi bật, AI nhận nội dung bài, chủ đề và hướng dẫn. Khóa dùng trên Lab được giữ trong phiên trình duyệt. Bộ nhận chỉ lưu khóa riêng khi bạn bấm lưu kết nối với tùy chọn bên dưới.</p>'+
      check('cloudAI','Cho bộ nhận tự phân tích thư mới bằng OpenRouter',!!pair.aiReady)+
      check('notifyMatches','Gửi tóm tắt vào Gmail của tôi khi AI tìm thấy bài phù hợp',!!pair.notifyMatches)+
      '<h3>Nhận bài khi đóng điện thoại</h3><ol class="ib-steps"><li>Thêm nhóm trong Lab. Trên Facebook, bật thông báo tất cả bài và email cho nhóm.</li>'+
      '<li>Mở '+ext('Google Apps Script','https://script.google.com/home')+', tạo dự án, dán mã bộ nhận và chạy <code>installBridge_</code> bằng tài khoản Gmail nhận thông báo.</li>'+
      '<li>Chọn <strong>Deploy → New deployment → Web app</strong>, chạy dưới tài khoản của bạn, quyền truy cập <strong>Anyone</strong>. Dán URL /exec bên dưới rồi lưu. Yêu cầu đọc và cấu hình bộ nhận cần mã ghép nối.</li></ol>'+
      input('Mã ghép nối riêng','pairKey',key,'type="password" minlength="32" maxlength="128" autocomplete="off"')+
      '<div class="button-line">'+btn('Sao chép mã Apps Script','scriptCopy')+btn('Tải Code.gs','scriptFile')+'</div>'+
      input('URL Web app /exec','endpoint',pair.endpoint||'','type="url" placeholder="https://script.google.com/macros/s/…/exec"')+
      (pair.endpoint?'<div class="button-line">'+ext('Mở bộ nhận riêng',bridgeUrl(pair.endpoint))+btn('Đọc cài đặt từ Gmail','pullConfig','','text-btn')+btn('Ngắt kết nối và dừng nhận','disconnect','','text-btn')+'</div>':'')+
      '<p class="help-text">Bạn có thể dùng AI và nhập bài ngay khi chỉ điền khóa OpenRouter. Mã ghép nối cấp quyền vào hộp thư riêng của bạn, chỉ dán vào dự án Apps Script của chính bạn.</p>', 'Lưu kết nối'));
  }

  function redrawPageOrPost(id) {
    redraw();
    // An open draft is an editor. Background synchronization must never replace it.
    const editor=document.querySelector('#modal[open] #ib-edit');
    if(!id || editor?.dataset.id!==id) return;
    if(editor.dataset.dirty==='yes'){
      const control=editor.querySelector('[data-action="inbox:analyze"]');
      if(control){control.disabled=false;control.textContent='Phân tích bằng AI';}
      app.notify('Đã giữ phần bạn đang nhập. Bản phân tích đã lưu trong hộp thư.');
    }else postDialog(id);
  }

  async function runAI(id, automatic=false) {
    const post=getPost(id), rule=post && getRule(post.key), key=getAI();
    if (!post || !rule?.active || analyzing.has(id)) return;
    if (!key) {
      if (!automatic) throw Error('Mở Kết nối và lưu khóa OpenRouter cho phiên này.');
      return;
    }
    if (!post.text || sent.has(post.status) || post.status==='archived') return;
    analyzing.add(id);
    const text=post.text,draft=post.draft;
    try {
      const result=await analyzePost(post,rule,key);
      const fresh=getPost(id);
      if (fresh === post && fresh.text===text && fresh.draft===draft && !sent.has(fresh.status) && !localFinalStatus(fresh.status)) {
        Object.assign(fresh,result); app.save();
      }
    } catch(error) {
      if (getPost(id)===post && !sent.has(post.status) && !localFinalStatus(post.status)) {
        post.status='ai_error'; post.analysis=String(error.message).slice(0,480); app.save();
      }
      if (!automatic) app.notify(error.message);
    } finally {analyzing.delete(id);redrawPageOrPost(automatic?'':id);}
  }
  function localFinalStatus(status) {return status==='archived'||status==='confirmed';}
  function wireRules() {
    return box().groups.filter(g=>g.active).map(({key,topic,guidance,threshold,autoReply})=>({key,topic,guidance,threshold,autoReply}));
  }
  function adoptConfiguration(data) {
    const existing=new Map(box().groups.map(rule=>[rule.key,rule]));
    const installed=new Set();
    const rules=(data.rules || []).map(remote=>{
      const local=existing.get(remote.key);installed.add(remote.key);
      return groupRule({...remote,name:local?.name || remote.key,active:true});
    });
    for(const local of existing.values())if(!installed.has(local.key))rules.push({...local,active:false});
    if(rules.length>40)throw Error('Hai thiết bị có tổng cộng hơn 40 nhóm. Xuất bản sao và gỡ các nhóm cũ trước khi ghép.');
    box().groups=rules;app.save();
  }
  async function configure(p=pair, aiKey='') {
    const payload={groups:wireRules(),provider:p.aiReady?'openrouter':'none',notifyMatches:!!p.notifyMatches,expectedRevision:p.configRevision};
    if (aiKey&&p.aiReady) payload.aiKey=aiKey;
    return fetchBridge(p.endpoint,p.key,'configure',payload);
  }
  async function applyRules() {
    if (!pair.verified) return;
    const version=++rank;
    if(pair.importPending){pair.dirty=true;savePair();app.notify('Hãy mở Kết nối và lưu để áp dụng danh sách nhóm vừa nhập cho Gmail.');return;}
    pair.dirty=true;savePair();
    configureQueue=configureQueue.catch(()=>{}).then(async()=>{
      if(version!==rank || !pair.verified) return;
      try {
        const connected=pair, result=await configure(connected);
        if(pair===connected && Number.isInteger(result.configRevision))pair.configRevision=result.configRevision;
        if(version===rank) {pair.dirty=false;pair.lastError='';savePair();}
      } catch(error) {
        if(version===rank) {pair.lastError=error.message;savePair();app.notify('Thay đổi nhóm chỉ mới lưu trên máy. '+error.message);}
      }
      redraw();
    });
    await configureQueue;
  }
  async function sync(manual=false) {
    if (!pair.verified || syncJob) return syncJob;
    const endpoint=pair.endpoint, key=pair.key, before=box();
    syncJob=(async()=>{
      cloudBusy++;if(manual) redraw();
      try {
        if(manual && pair.dirty && !pair.importPending) await applyRules();
        const data=await fetchBridge(endpoint,key,'sync');
        if(pair.endpoint!==endpoint || pair.key!==key || before!==box()) return;
        const added=mergePosts(box(),data.posts,'bridge');
        pair.lastRun=data.lastRun;pair.lastError=data.lastError || (pair.dirty?'Cần gửi lại cấu hình nhóm.':''); savePair();app.save();
        if(added.length)app.notify('Hộp thư vừa nhận '+added.length+' bài.');
        else if(manual)app.notify(pair.lastError || 'Đã đồng bộ. Chưa có bài mới.');
      } catch(error) {
        if(pair.endpoint===endpoint) {pair.lastError=error.message;savePair();}
        if(manual)app.notify(error.message);
      } finally {cloudBusy--;syncJob=null;redraw();}
    })();return syncJob;
  }
  async function submit(formEl) {
    const data=Object.fromEntries(new FormData(formEl));
    if(formEl.id==='ib-rule') {
      const {key}=groupLink(data.groupurl), old=getRule(key);
      if(old && !formEl.dataset.edit) throw Error('Nhóm này đã có trong hộp thư.');
      if(!old && box().groups.length>=40) throw Error('Hộp thư chứa tối đa 40 nhóm.');
      const next=groupRule({...data,key,autoReply:!!data.autoReply,active:!!data.active});
      if(old) Object.assign(old,next); else box().groups.push(next);
      app.save();app.close();redraw();app.notify('Đã lưu nhóm '+next.name+'.');await applyRules();
    } else if (formEl.id==='ib-import') {
      let entries,channel='manual';
      if(data.batch?.trim()) {
        const parsed=JSON.parse(data.batch);
        entries=Array.isArray(parsed)?parsed:parsed?.posts;
        if(parsed?.version===1 && parsed?.ok===true) channel='archive';
      } else {
        if(!data.body.trim()) throw Error('Nhập nội dung bài hoặc dán JSON.');
        entries=[{url:data.url,text:data.body}];
      }
      const added=mergePosts(box(),entries,channel);
      app.save();app.close();redraw();
      app.notify(added.length?'Đã nhận '+added.length+' bài.':'Đã đối chiếu. Các bài đã có trong hộp thư.');
      if(channel==='manual') for(const id of added) await runAI(id,true);
    } else if(formEl.id==='ib-edit') {
      const post=getPost(formEl.dataset.id); if(!post)return;
      post.text=data.body.trim();post.draft=data.draft.trim();post.edited=true;
      if(!sent.has(post.status) && !localFinalStatus(post.status)) post.status=post.draft?'review':'received';
      app.save();app.close();redraw();app.notify('Đã lưu chỉnh sửa trên thiết bị.');
    } else if(formEl.id==='ib-setup') {
      const endpoint=data.endpoint.trim(), aiKey=data.aiKey.trim();
      if(pair.verified && endpoint && (bridgeUrl(endpoint)!==pair.endpoint || data.pairKey.trim()!==pair.key)) throw Error('Ngắt kết nối bộ nhận cũ trước khi ghép bộ nhận khác.');
      if(data.notifyMatches && (!data.cloudAI || !endpoint))throw Error('Bật AI chạy ở bộ nhận và ghép Gmail để nhận tóm tắt.');
      if(!endpoint && pair.verified) throw Error('Dùng nút Ngắt kết nối để dừng bộ nhận cũ.');
      if(aiKey && (aiKey.length>512 || /\s/.test(aiKey))) throw Error('Kiểm tra lại khóa OpenRouter.');
      if (endpoint) {
        if(!data.cloudAI && box().groups.some(g=>g.active && g.autoReply)) app.notify('Tự trả lời cần AI chạy ở bộ nhận.');
        const candidate={...pair,endpoint:bridgeUrl(endpoint),key:data.pairKey.trim(),aiReady:!!data.cloudAI,notifyMatches:!!data.notifyMatches};
        const probe=await fetchBridge(candidate.endpoint,candidate.key,'probe');
        if(!probe.installed) throw Error('Cần chạy installBridge_ trong Apps Script trước.');
        if(!pair.verified && Array.isArray(probe.rules) && (probe.rules.length || probe.aiReady)){
          adoptConfiguration(probe);
          pair={endpoint:candidate.endpoint,key:candidate.key,verified:true,dirty:false,
            configRevision:probe.configRevision,aiReady:!!probe.aiReady,notifyMatches:!!probe.notifyMatches,
            lastRun:probe.lastRun,lastError:probe.lastError||''};
          if(aiKey)sessionStorage.setItem(modelKey,aiKey);
          savePair();app.close();redraw();app.notify('Đã ghép với bộ nhận đang hoạt động và tải đúng cài đặt từ Gmail.');
          return sync();
        }
        candidate.configRevision=pair.verified?pair.configRevision:probe.configRevision;
        if(candidate.aiReady && !aiKey && !getAI() && !probe.aiReady) throw Error('Nhập khóa OpenRouter để bật AI ở bộ nhận.');
        await configureQueue.catch(()=>{});
        const configured=await configure(candidate,aiKey || (!probe.aiReady?getAI():''));
        pair={...candidate,verified:true,dirty:false,importPending:false,configRevision:configured.configRevision,lastRun:configured.lastRun,lastError:configured.lastError||''};
      } else {
        if(data.cloudAI) throw Error('Dán URL bộ nhận trước khi bật AI chạy nền.');
        if(!codeValid(data.pairKey.trim())) throw Error('Mã ghép nối phải có từ 32 đến 128 ký tự.');
        pair={key:data.pairKey.trim(),verified:false};
      }
      if(aiKey)sessionStorage.setItem(modelKey,aiKey);
      savePair();app.close();redraw();app.notify('Đã lưu kết nối.');if(pair.verified) await sync();
    }
  }
  async function personalScript(copy) {
    const setup=document.querySelector('#ib-setup');
    const key=setup.elements.pairKey.value.trim();
    if(!codeValid(key)) throw Error('Mã ghép nối cần 32–128 ký tự chữ, số, gạch ngang hoặc gạch dưới.');
    const response=await fetch(assetUrl(bridgeFile),{cache:'no-cache'});
    if(!response.ok) throw Error('Chưa tải được mã bộ nhận.');
    const template=await response.text();
    if(!template.includes('__LAB_PAIR_KEY__')) throw Error('Tệp bộ nhận không hợp lệ.');
    const code=template.replace('__LAB_PAIR_KEY__',key);
    if(!pair.verified){pair.key=key;savePair();}
    if(copy) {
      try{await navigator.clipboard.writeText(code);app.notify('Đã chép mã. Dán vào dự án Apps Script của bạn.');}
      catch{
        let copyField=setup.querySelector('[name="manualScript"]');
        if(!copyField){
          const label=document.createElement('label');label.className='form-field';label.textContent='Mã bộ nhận cá nhân';
          copyField=document.createElement('textarea');copyField.name='manualScript';copyField.rows=4;copyField.readOnly=true;
          label.append(copyField);setup.querySelector('.inbox-form').append(label);
        }
        copyField.value=code;copyField.focus();copyField.select();
        app.notify('Mã đã được chọn. Chạm giữ và chọn Sao chép.');
      }
    }
    else {
      const file=URL.createObjectURL(new Blob([code],{type:'text/plain;charset=utf-8'}));
      const a=document.createElement('a');a.download='Code.gs';a.href=file;a.click();setTimeout(()=>URL.revokeObjectURL(file),30000);
    }
  }
  async function action(code, id) {
    if(code==='rule') return ruleDialog(id);
    if(code==='setup')return setupDialog();
    if(code==='open')return postDialog(id);
    if(code==='import')return importDialog();
    if(code==='close')return app.close();
    if(code==='more'){shown+=12;return redraw();}
    if(code==='sync')return sync(true);
    if(code==='scriptCopy'||code==='scriptFile')return personalScript(code==='scriptCopy');
    if(code==='pullConfig'){
      await configureQueue.catch(()=>{});
      const data=await fetchBridge(pair.endpoint,pair.key,'probe');
      if(!Array.isArray(data.rules))throw Error('Bộ nhận cần cập nhật mã Apps Script.');
      adoptConfiguration(data);pair={...pair,configRevision:data.configRevision,aiReady:!!data.aiReady,notifyMatches:!!data.notifyMatches,dirty:false,importPending:false,lastError:data.lastError||''};
      savePair();setupDialog();redraw();app.notify('Đã đọc cài đặt hiện tại từ Gmail.');return;
    }
    if(code==='removeRule'){
      const rule=getRule(id);if(!rule || !window.confirm('Gỡ '+rule.name+' và bài của nhóm khỏi hộp thư trên thiết bị?'))return;
      box().groups=box().groups.filter(g=>g.key!==id);box().posts=box().posts.filter(p=>p.key!==id);
      app.save();app.close();redraw();await applyRules();return;
    }
    if(code==='disconnect'){
      if(!window.confirm('Dừng theo dõi tất cả nhóm trên bộ nhận và quên kết nối trên thiết bị này?')) return;
      await configureQueue.catch(()=>{});
      await fetchBridge(pair.endpoint,pair.key,'configure',{groups:[],provider:'none',notifyMatches:false,expectedRevision:pair.configRevision});
      rank++;pair={};localStorage.removeItem(localKey);sessionStorage.removeItem(modelKey);app.close();redraw();return;
    }
    const post=getPost(id);if(!post)return;
    const editor=document.querySelector('#ib-edit');
    if(code==='analyze'){
      if(!editor.elements.body.value.trim())throw Error('Bổ sung nội dung bài trước.');
      if(post.status==='needs_text' && post.text===editor.elements.body.value.trim())throw Error('Thông báo chỉ có trích đoạn. Dán nội dung từ bài gốc trước khi phân tích.');
      if(!getAI())throw Error('Mở Kết nối và lưu khóa OpenRouter trên thiết bị trước.');
      post.text=editor.elements.body.value.trim();post.draft=editor.elements.draft.value.trim();post.edited=true;delete editor.dataset.dirty;app.save();
      editor.querySelector('[data-action="inbox:analyze"]').disabled=true;
      return runAI(id);
    }
    if(code==='copy') {
      const draft=editor.elements.draft;
      if(!draft.value.trim())throw Error('Chưa có bình luận để sao chép.');
      try {await navigator.clipboard.writeText(draft.value);app.notify('Đã sao chép bình luận.');} catch {draft.focus();draft.select();throw Error('Đã chọn bản nháp. Dùng lệnh Sao chép của trình duyệt.');}
    }
    if(code==='deleteArchived'&&post.status==='archived'){
      if(!window.confirm('Xóa bài đã lưu trữ khỏi thiết bị? Bài trên Facebook vẫn giữ nguyên.'))return;
      box().posts=box().posts.filter(p=>p.id!==id);
      // Remember local dismissals so the next bridge poll cannot restore an old record.
      box().dismissed=[...new Set([...(box().dismissed||[]),id])].slice(-400);
      app.save();app.close();redraw();return;
    }
    if(code==='confirm'||code==='archive') {
      if(code==='confirm'&&!window.confirm('Bạn đã nhìn thấy bình luận của mình trên đúng bài Facebook này?'))return;
      post.draft=editor.elements.draft.value.trim();post.edited=true;post.status=code==='confirm'?'confirmed':'archived';app.save();app.close();redraw();
    }
  }
  document.addEventListener('input',event=>{const editor=event.target.closest('#ib-edit');if(editor)editor.dataset.dirty='yes';});
  document.addEventListener('change',event=>{
    const el=event.target;
    if(el.id==='ib-scope'){scope=el.value;shown=12;redraw();}
    if(el.id==='ib-filter'){filter=el.value;shown=12;redraw();}
  });
  document.addEventListener('submit',event=>{
    const f=event.target;if(!f.id?.startsWith('ib-'))return;
    event.preventDefault();
    if(f.dataset.working==='yes')return;
    f.dataset.working='yes';
    const button=f.querySelector('[type="submit"]');if(button)button.disabled=true;
    submit(f).catch(formError).finally(()=>{delete f.dataset.working;if(button)button.disabled=false;});
  });
  function enter(){ if(current() && !document.hidden) void sync(); }
  setInterval(enter,60000);
  document.addEventListener('visibilitychange',enter);
  window.addEventListener('focus',enter);
  return {page,enter,afterImport(){
    rank++;
    if(pair.verified){pair.dirty=true;pair.importPending=true;savePair();}
    scope='';filter='all';shown=12;
  },handle(code,id){void action(code,id).catch(formError);}};
}
