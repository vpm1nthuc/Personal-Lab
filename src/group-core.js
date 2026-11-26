// The original Python assistant's group URL, topic, confidence and review contracts.
const facebookHosts = new Set(['facebook.com', 'www.facebook.com', 'm.facebook.com', 'mbasic.facebook.com', 'web.facebook.com']);
const groupPattern = /^[a-z0-9_.-]{1,100}$/i;
const postPattern = /^(?:\d{1,35}|pfbid[0-9A-Za-z]{1,140})$/;
export const statusNames = Object.freeze({
  received:'Chờ phân tích', needs_text:'Cần nội dung', ready:'Có bình luận', review:'Cần xem lại',
  skipped:'Ngoài chủ đề', ai_error:'Cần thử lại AI', reply_sent:'Đã gửi email · chờ đối chiếu',
  reply_uncertain:'Cần đối chiếu việc gửi', confirmed:'Bạn xác nhận đã đăng', archived:'Đã lưu trữ'
});
const sentStates = new Set(['reply_sent', 'reply_uncertain']);
const localFinal = new Set(['confirmed','archived']);
export const maxPosts = 400;

function field(value, max, label, required = false) {
  if (value == null) value = '';
  if (typeof value !== 'string' || value.length > max || value.includes('\0') || (required && !value.trim())) {
    throw Error('Kiểm tra ' + label + ' (tối đa ' + max + ' ký tự).');
  }
  return value.trim();
}

export function groupLink(value, wantPost = false) {
  let url;
  try { url = new URL(value); } catch { throw Error('Cần liên kết đầy đủ bắt đầu bằng https://www.facebook.com/groups/.'); }
  if (url.protocol !== 'https:' || !facebookHosts.has(url.hostname) || url.username || url.password || url.port) throw Error('Cần liên kết nhóm từ facebook.com.');
  const match = /^\/groups\/([^/]+)(?:\/(?:posts|permalink)\/([^/]+))?\/?$/.exec(url.pathname);
  const key = match?.[1].toLowerCase(), post = match?.[2] || url.searchParams.get('multi_permalinks');
  if (!key || !groupPattern.test(key) || key === '.' || key === '..' || (wantPost ? !postPattern.test(post || '') : !!post)) {
    throw Error(wantPost ? 'Mở bài gốc rồi sao chép link /groups/…/posts/… hoặc /permalink/….' : 'Dùng link trang chủ của một nhóm, dạng /groups/tên-nhóm/.');
  }
  const base = 'https://www.facebook.com/groups/' + key + '/';
  return {key, id:post ? key + '/' + post : key, url:post ? base + 'posts/' + post + '/' : base};
}

export function groupRule(value) {
  if (!value || !groupPattern.test(value.key || '')) throw Error('Mã nhóm không hợp lệ.');
  const {key} = groupLink('https://www.facebook.com/groups/' + value.key + '/');
  const threshold = Number(value.threshold ?? 80);
  if (!Number.isInteger(threshold) || threshold < 0 || threshold > 100) throw Error('Ngưỡng phù hợp phải từ 0 đến 100.');
  return { key, name:field(value.name || key,100,'tên nhóm',true), topic:field(value.topic,800,'chủ đề',true),
    guidance:field(value.guidance,800,'cách trả lời'), threshold, active:value.active !== false, autoReply:value.autoReply === true };
}

function postValue(value, fromBackup = false) {
  const {id,key,url} = groupLink(value?.url, true);
  const text = field(value.text,12000,'nội dung bài');
  const date = value.date || value.created_at || new Date().toISOString();
  if (!Number.isFinite(Date.parse(date))) throw Error('Thời điểm bài viết không hợp lệ.');
  const status = value.status || (text ? 'received' : 'needs_text');
  if (!Object.hasOwn(statusNames,status)) throw Error('Trạng thái bài không hợp lệ.');
  const confidence = Number.isInteger(value.confidence) && value.confidence >= 0 && value.confidence <= 100 ? value.confidence : null;
  return {id,key,url,text,date:new Date(date).toISOString(),status,confidence,
    source:['facebook-email','imported'].includes(value.source)?value.source:'manual',
    draft:field(value.draft,2400,'bình luận'),analysis:field(value.analysis,1000,'phân tích'),
    edited:fromBackup && value.edited === true};
}

export function normalizeInbox(value = {groups:[],posts:[]}) {
  if (!value || !Array.isArray(value.groups) || !Array.isArray(value.posts) || value.groups.length > 40 || value.posts.length > maxPosts) throw Error('Hộp thư nhóm không hợp lệ hoặc quá lớn.');
  const groups = value.groups.map(groupRule), keys = new Set(groups.map(g=>g.key));
  const posts = value.posts.map(post=>postValue(post,true));
  if (keys.size !== groups.length || new Set(posts.map(p=>p.id)).size !== posts.length || posts.some(p=>!keys.has(p.key))) throw Error('Hộp thư có nhóm trùng, bài trùng hoặc bài chưa gắn nhóm.');
  const dismissed=value.dismissed;
  if(dismissed!==undefined&&(!Array.isArray(dismissed)||dismissed.length>400||dismissed.some(id=>typeof id!=='string'||id.length>250)))throw Error('Danh sách bài đã xóa không hợp lệ.');
  return dismissed?.length ? {groups,posts,dismissed:[...new Set(dismissed)]} : {groups,posts};
}

export function mergePosts(inbox, values, channel = 'manual') {
  if (!Array.isArray(values) || values.length > maxPosts) throw Error('Danh sách bài nhận không hợp lệ.');
  const received = values.map(input => postValue(channel !== 'manual'
    ? {...input,source:channel==='bridge'?'facebook-email':'imported'} : {url:input.url,text:input.text,date:input.date || input.created_at}));
  const active = new Set(inbox.groups.filter(group=>group.active).map(group=>group.key));
  const map = new Map(inbox.posts.map(post=>[post.id,post]));
  const added = [], dismissed=new Set(inbox.dismissed||[]);
  for (const entry of received) {
    if(channel!=='manual' && dismissed.has(entry.id))continue;
    if (!active.has(entry.key)) {
      if (channel === 'bridge') continue;
      throw Error('Hãy thêm hoặc bật nhóm của bài này trước.');
    }
    const prev = map.get(entry.id);
    if (!prev) {
      map.set(entry.id,entry);
      added.push(entry.id);
    } else if (channel !== 'manual') {
      if(channel==='archive'&&prev.source!=='imported')continue;
      if (sentStates.has(entry.status) && !localFinal.has(prev.status)) {
        map.set(entry.id,prev.edited?{...prev,status:entry.status,source:entry.source}:{...entry});
      } else if (!prev.edited && !localFinal.has(prev.status) && !sentStates.has(prev.status) &&
          (['received','needs_text','ai_error'].includes(prev.status) || !['received','needs_text','ai_error'].includes(entry.status))) {
        map.set(entry.id,entry);
      }
    } else if (prev.status === 'needs_text' && entry.text) {
      map.set(entry.id,{...entry,source:prev.source,edited:true});
      added.push(entry.id);
    }
  }
  if (map.size > maxPosts) throw Error('Hộp thư đã đầy (400 bài). Xuất bản sao rồi dọn các bài đã xử lý.');
  inbox.posts = [...map.values()].sort((a,b) => b.date.localeCompare(a.date));
  return added;
}

export function bridgeUrl(value) {
  let url;
  try { url=new URL(value); } catch { throw Error('Cần URL /exec của web app Google Apps Script.'); }
  if (url.origin !== 'https://script.google.com' || url.username || url.password || !/^\/macros\/s\/[A-Za-z0-9_-]+\/exec\/?$/.test(url.pathname) || url.search || url.hash) {
    throw Error('URL phải có dạng https://script.google.com/macros/s/…/exec.');
  }
  return url.href;
}

export function readAIResult(content, threshold) {
  let result;
  try { result=JSON.parse(String(content).trim().replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/g,'')); } catch { throw Error('AI chưa trả được kết quả JSON. Bạn có thể thử lại.'); }
  if (!result || typeof result.relevant !== 'boolean' || typeof result.manual_review !== 'boolean' ||
    !Number.isInteger(result.confidence) || result.confidence<0 || result.confidence>100 ||
    typeof result.analysis!=='string' || typeof result.draft!=='string') throw Error('Kết quả AI thiếu điểm, phân tích hoặc bản nháp.');
  const analysis=field(result.analysis,1000,'phân tích AI',true);
  const fit=result.relevant && result.confidence>=threshold;
  const draft=fit ? field(result.draft,2400,'bản nháp AI',true) : '';
  return {analysis,draft,confidence:result.confidence,status:fit ? (result.manual_review ? 'review':'ready') : 'skipped'};
}
