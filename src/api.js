import {assetUrl} from './assets.js';
import {cleanLink,githubOwnerFromUrl,textOnly,mergeNews,classify} from './core.js';export {githubOwnerFromUrl};
export async function getJson(url,text=false){const c=new AbortController(),timer=setTimeout(()=>c.abort(),10000);try{const r=await fetch(url,{signal:c.signal,headers:{Accept:text?'application/rss+xml,application/atom+xml,text/xml':'application/json'}});if(!r.ok)throw new Error(`HTTP ${r.status}${[403,429].includes(r.status)?' · hết lượt gọi hoặc thiếu quyền':''}`);return text?await r.text():await r.json();}catch(e){if(e.name==='AbortError')throw new Error('Kết nối quá 10 giây.');if(e instanceof TypeError)throw new Error('Mạng hoặc CORS chặn nguồn; mở nguồn gốc hoặc dùng bản tổng hợp.');throw e;}finally{clearTimeout(timer);}}
export function normalizeRepo(r){return {id:'gh-'+r.id,name:r.name,description:r.description||'',category:r.language||'Software',status:'In Progress',repo:r.html_url,url:cleanLink(r.homepage),tech:[r.language,...(r.topics||[])].filter(Boolean).slice(0,10),updatedAt:r.pushed_at||r.updated_at||'',stars:r.stargazers_count||0,fork:r.fork===true,source:'github',notes:'',next:'',docs:''};}
export async function fetchPublicGithubRepos(user){if(!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(user))throw new Error('Username GitHub không hợp lệ.');let out=[];for(let page=1;page<=3;page++){const a=await getJson(`https://api.github.com/users/${encodeURIComponent(user)}/repos?sort=updated&per_page=100&page=${page}`);if(!Array.isArray(a))throw new Error('GitHub trả dữ liệu không hợp lệ.');out.push(...a);if(a.length<100)break;}return out.map(normalizeRepo);}
export async function fetchGithubMeta(url){const p=githubOwnerFromUrl(url);if(!p)throw new Error('GitHub URL không hợp lệ.');return normalizeRepo(await getJson(`https://api.github.com/repos/${p.owner}/${p.repo}`));}
export async function fetchRepoDetails(url){const p=githubOwnerFromUrl(url);if(!p)throw new Error('Repo không hợp lệ.');const root=`https://api.github.com/repos/${p.owner}/${p.repo}`;const rs=await Promise.allSettled([getJson(root+'/commits?per_page=1'),getJson(root+'/readme')]);return {commit:rs[0].status==='fulfilled'?rs[0].value[0]:null,readme:rs[1].status==='fulfilled'?new TextDecoder().decode(Uint8Array.from(atob(rs[1].value.content||''),c=>c.charCodeAt(0))).slice(0,200000):'',errors:rs.filter(r=>r.status==='rejected').map(r=>r.reason.message),at:new Date().toISOString()};}
export function parseFeed(xml,s){const root=new DOMParser().parseFromString(xml,'text/xml');if(root.querySelector('parsererror'))throw new Error('RSS/Atom không hợp lệ.');return [...root.querySelectorAll('item,entry')].slice(0,25).map(n=>{const get=k=>n.getElementsByTagName(k)[0]?.textContent||'',link=[...n.getElementsByTagName('link')].find(l=>!l.getAttribute('rel')||l.getAttribute('rel')==='alternate');return {title:textOnly(get('title')),url:cleanLink(link?.getAttribute('href')||get('link')),date:get('pubDate')||get('published')||get('updated'),summary:textOnly(get('description')||get('summary')).slice(0,220),source:s.title,primary:!!s.primary};}).filter(n=>n.title&&n.url);}
export async function syncSource(s){let items=[];if(s.type==='manual')return {items,status:'manual',message:'Lưu link, cập nhật thủ công.'};if(s.type==='github'){const p=githubOwnerFromUrl(s.url);if(!p)throw new Error('Nguồn releases cần GitHub repository URL.');items=(await getJson(`https://api.github.com/repos/${p.owner}/${p.repo}/releases?per_page=12`)).filter(r=>!r.draft).map(r=>({title:p.repo+': '+(r.name||r.tag_name),url:r.html_url,date:r.published_at,summary:textOnly(r.body).slice(0,220),primary:true}));}else if(s.type==='devto'){const tag=new URL(s.url).searchParams.get('tag')||'ai';items=(await getJson('https://dev.to/api/articles?tag='+encodeURIComponent(tag)+'&per_page=25')).map(n=>({title:n.title,url:n.url,date:n.published_at,summary:n.description||''}));}else if(s.type==='hn'){const ids=await getJson('https://hacker-news.firebaseio.com/v0/topstories.json');const rs=await Promise.allSettled(ids.slice(0,30).map(i=>getJson('https://hacker-news.firebaseio.com/v0/item/'+i+'.json')));items=rs.filter(x=>x.status==='fulfilled'&&x.value?.title&&!x.value.dead&&!x.value.deleted).map(x=>({title:x.value.title,url:x.value.url||'https://news.ycombinator.com/item?id='+x.value.id,date:new Date(x.value.time*1000).toISOString(),summary:'Cộng đồng Hacker News · '+(x.value.score||0)+' điểm; chưa xác minh độc lập.'}));}else items=parseFeed(await getJson(s.url,true),s);const at=new Date().toISOString();return {items:items.map(n=>({...n,source:s.title,sourceId:s.id,category:classify(n.title,n.summary,s.category),origin:'Đọc trực tiếp',fetchedAt:at})),status:'ok',message:items.length+' mục',at};}
// These sites do not let a browser read their feed, so asking them only costs a timeout.
// Their stories come from the snapshot, which GitHub Actions builds outside the browser.
const snapshotHosts = new Set(['openai.com','huggingface.co','github.blog','research.google','www.microsoft.com','export.arxiv.org','blog.cloudflare.com',
  'blog.modelcontextprotocol.io','blog.n8n.io','blog.google','simonwillison.net']);
export function snapshotOnly(source) {
  const link = cleanLink(source?.url);
  return source?.type === 'rss' && !!link && snapshotHosts.has(new URL(link).hostname);
}
/** Refreshed every morning by GitHub Actions on its own branch, so new stories need no new deployment. */
export const remoteData = 'https://raw.githubusercontent.com/vpm1nthuc/Personal-Lab/radar-data/';
// Some Vietnamese networks cannot resolve raw.githubusercontent.com. This copy may lag by up to twelve hours.
const remoteCopy = 'https://cdn.jsdelivr.net/gh/vpm1nthuc/Personal-Lab@radar-data/';
const readSnapshot = address => getJson(address).then(copy => Array.isArray(copy?.items) && Number.isFinite(Date.parse(copy.generatedAt)) ? copy : null, () => null);
/** Snapshot stories arrive first through onSnapshot; the result adds the live sources. */
export async function fetchNews(sources = [], onSnapshot = _early => {}) {
  const active = sources.filter(source => source.type !== 'manual' && source.enabled !== false);
  const live = active.filter(source => !snapshotOnly(source));
  const activeIds = new Set(active.map(source => source.id));
  const byName = new Map(active.map(source => [source.title, source]));
  const reading = Promise.allSettled(live.map(syncSource));
  const remote = active.length ? readSnapshot(remoteData + 'news.json').then(copy => copy || readSnapshot(remoteCopy + 'news.json')) : null;
  const storiesOf = snapshot => (snapshot?.items || []).flatMap(item => {
    const sourceId = item.sourceId || byName.get(item.source)?.id;
    return activeIds.has(sourceId) ? [{...item, sourceId, origin: 'Bản tổng hợp'}] : [];
  });
  const statesOf = (stored, snapshotTime) => Object.fromEntries(sources.map(source => {
    if (source.enabled === false) return [source.id, {status: 'disabled', message: 'Nguồn đã tắt'}];
    if (!activeIds.has(source.id)) return [source.id, {status: 'manual', message: 'Link thủ công'}];
    if (!snapshotOnly(source)) return [source.id, {status: 'loading', message: 'Đang đọc trực tiếp'}];
    const count = stored.filter(item => item.sourceId === source.id).length;
    return [source.id, count ? {status: 'snapshot', message: count + ' mục từ bản tổng hợp', at: snapshotTime} :
      {status: 'error', message: 'Trang này không cho trình duyệt đọc và bản tổng hợp chưa có tin.'}];
  }));
  // The copy that ships with the page shows at once; the fresher one replaces it when it has arrived.
  const bundled = active.length ? await readSnapshot(assetUrl('./data/news.json')) : null, early = storiesOf(bundled);
  if (early.length) onSnapshot({items: mergeNews([early]), okSources: 0, snapshotTime: bundled.generatedAt, sourceStates: statesOf(early, bundled.generatedAt), live: false});
  const lists = [], results = await reading, latest = await remote;
  const snapshot = latest && (!bundled || Date.parse(latest.generatedAt) > Date.parse(bundled.generatedAt)) ? latest : bundled;
  const snapshotTime = snapshot?.generatedAt || null, stored = storiesOf(snapshot), sourceStates = statesOf(stored, snapshotTime);
  results.forEach((result, index) => {
    const source = live[index];
    if (result.status === 'fulfilled') {
      const {status, message, at, items} = result.value;
      sourceStates[source.id] = {status, message, at};
      lists.push(items);
    } else {
      sourceStates[source.id] = {status: 'error', message: result.reason?.message || 'Nguồn tạm thời không khả dụng.'};
    }
  });
  const okSources = results.filter(result => result.status === 'fulfilled').length;
  return {items: mergeNews([...lists, stored]), okSources, snapshotTime, sourceStates, live: okSources > 0};
}
