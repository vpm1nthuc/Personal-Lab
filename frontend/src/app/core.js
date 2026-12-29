export const statuses=['Idea','Planning','In Progress','Testing','Completed','Archived'];
// Shown to people; the stored value stays the English key.
export const statusNames={Idea:'Ý tưởng',Planning:'Lên kế hoạch','In Progress':'Đang làm',Testing:'Đang thử nghiệm',Completed:'Hoàn thành',Archived:'Lưu trữ'};
const categoryNames={Research:'Nghiên cứu',Software:'Phần mềm',Industry:'Ngành AI','Vision & Edge':'Thị giác & Edge','LLM & Agents':'LLM & Agent','Web apps':'Ứng dụng web','Digital products':'Sản phẩm số','Developer tools':'Công cụ lập trình',Games:'Trò chơi',Other:'Khác',Services:'Dịch vụ','Finance research':'Nghiên cứu tài chính'};
export const categoryName=value=>Object.hasOwn(categoryNames,value)?categoryNames[value]:value;
export const weights={initialCost:10,maintenanceCost:8,automation:12,chatgptFit:8,mvpSpeed:8,lowOps:12,lowMarketing:10,riskControl:8,scalability:8,revenuePotential:6,recurrence:6,skillFit:4};
export function scoreOpportunity(scores,w=weights){const total=Object.values(w).reduce((a,b)=>a+b,0);if(total<=0||Object.entries(w).some(([k,v])=>!Number.isFinite(v)||v<0||!Number.isFinite(scores[k])||scores[k]<1||scores[k]>5))throw new Error('Điểm phải từ 1–5, trọng số không âm.');return Math.round(Object.entries(w).reduce((a,[k,v])=>a+scores[k]/5*v,0)/total*1000)/10;}
export function cleanLink(v){try{const u=new URL(String(v||''));return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:'';}catch{return '';}}
export function githubOwnerFromUrl(v){try{const u=new URL(v),b=u.pathname.split('/').filter(Boolean);return u.protocol==='https:'&&u.hostname==='github.com'&&!u.username&&!u.password&&b.length>=2&&/^[-\w.]+$/.test(b[0])&&/^[-\w.]+$/.test(b[1])?{owner:b[0],repo:b[1].replace(/\.git$/,'')}:null;}catch{return null;}}
export function canonical(v){const p=cleanLink(v);if(!p)return '';const u=new URL(p);for(const k of [...u.searchParams.keys()])if(/^utm_|^(fbclid|gclid)$/i.test(k))u.searchParams.delete(k);u.searchParams.sort();return u.origin+u.pathname.replace(/\/$/,'')+u.search;}
export const textOnly=v=>String(v||'').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
export function classify(title,summary='',fallback='Software'){const s=(title+' '+summary).toLowerCase();return /agent|llm|gpt|claude|language model|copilot|\brag\b/.test(s)?'LLM & Agents':/vision|onnx|opencv|edge ai/.test(s)?'Vision & Edge':/arxiv|research|inference|training|paper/.test(s)?'Research':/\bai\b|machine learning|model/.test(s)?'AI / ML':fallback;}
export function relevance(n,now=Date.now()){const t=(n.title+' '+(n.summary||'')).toLowerCase();const age=(now-Date.parse(n.date||''))/864e5;return Math.round((/\bai\b|llm|agent|model|inference|python|javascript|typescript|security|database|react|cloud|developer|research|code|software|gpu|onnx|api|multimodal/.test(t)?40:5)+(/release|open.source|launch|introduc|tutorial|benchmark|security/.test(t)?15:0)+(n.primary?10:0)+(Number.isFinite(age)&&age>=0?Math.max(0,25-age*2):0));}
export function mergeNews(lists,now=Date.now()){const seen=new Set();return lists.flat().filter(n=>{const key=canonical(n.url);if(!key||!n.title||seen.has(key)||Date.parse(n.date)>now+864e5)return false;seen.add(key);return true;}).map(n=>({...n,category:classify(n.title,n.summary,n.category),relevance:relevance(n,now)})).sort((a,b)=>b.relevance-a.relevance||(Date.parse(b.date)||0)-(Date.parse(a.date)||0)).slice(0,180);}
function repositoryKey(url) {
  const parsed = githubOwnerFromUrl(url);
  return parsed ? (parsed.owner + '/' + parsed.repo).toLowerCase() : canonical(url);
}
export function mergeRepos(local, incoming, deleted = []) {
  const blocked = new Set(deleted.map(url => repositoryKey(url) || url));
  const byRepo = new Map(incoming.map(repo => [repositoryKey(repo.repo) || repo.id, repo]));
  const byId = new Map(incoming.map(repo => [repo.id, repo]));
  const seen = new Set();
  const merged = local.map(project => {
    const key = repositoryKey(project.repo) || project.id;
    const fresh = byRepo.get(key) || byId.get(project.id);
    if (!fresh) return project;
    seen.add(fresh.id);
    const repo = key === repositoryKey(fresh.repo) ? project.repo : fresh.repo || project.repo;
    return {...fresh, ...project, repo, stars: fresh.stars,
      updatedAt: fresh.updatedAt, githubDescription: fresh.description, source: 'github',
      newUpdate: !!project.updatedAt && project.updatedAt !== fresh.updatedAt};
  });
  for (const [key, fresh] of byRepo) {
    if (seen.has(fresh.id) || blocked.has(key) || blocked.has(fresh.id)) continue;
    merged.push(fresh);
    seen.add(fresh.id);
  }
  return merged;
}
export function stale(p,now=Date.now()){const d=Date.parse(p.updatedAt||'');return Number.isFinite(d)&&now-d>30*864e5&&!['Archived','Completed'].includes(p.status);}
export function validateProject(p){if(!p||!p.id||typeof p.name!=='string'||!p.name.trim()||p.name.length>160||!statuses.includes(p.status)||!Array.isArray(p.tech)||p.tech.some(x=>typeof x!=='string'))throw new Error('Project không hợp lệ.');for(const k of ['url','docs'])if(p[k]&&!cleanLink(p[k]))throw new Error('Link project không hợp lệ.');if(p.repo&&!githubOwnerFromUrl(p.repo))throw new Error('Dùng GitHub URL owner/repo hợp lệ.');return p;}
