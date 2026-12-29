// Project Evidence Registry: links a skill to files in a repository.
// A declared dependency is recorded but never counts as proof of the skill.
import {githubOwnerFromUrl} from '../app/core.js';
import {dayAt} from '../workspace/calendar.js';
import {decodeEntities, fold} from './career-text.js';
import {languageOf, skills, vendored} from './career-skills.js';
import {normalizeEvidence} from './career-model.js';

const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const manifests = /(^|\/)(?:package\.json|requirements[\w-]*\.txt|pyproject\.toml|environment\.ya?ml|pipfile|setup\.py)$/i;
const sourceFile = /\.(?:py|ipynb|[cm]?[jt]sx?)$/i;
const testPath = /(^|\/)(?:tests?|__tests__|e2e)\/.+\.(?:py|[cm]?[jt]sx?|java|cs)$|\.(?:test|spec)\.[cm]?[jt]sx?$|(^|\/)test_\w+\.py$/i;
const maxFile = 400_000, maxFiles = 30;

async function read(url, request, json) {
  const controller = new AbortController(), timer = setTimeout(()=>controller.abort(),15000);
  try {
    const response = await request(url,{signal:controller.signal,credentials:'omit',...(json?{headers:{Accept:'application/vnd.github+json'}}:{})});
    if (response.status===403 || response.status===429) throw Error('GitHub đã hết lượt gọi miễn phí trong giờ này. Thử lại sau.');
    if (response.status===404) throw Error('Repository không công khai hoặc đã đổi tên.');
    if (!response.ok) throw Error('GitHub trả HTTP '+response.status+'.');
    return json ? await response.json() : await response.text();
  } catch (error) {
    if (error?.name==='AbortError') throw Error('GitHub không trả lời trong 15 giây.');
    if (error instanceof TypeError) throw Error('Không kết nối được GitHub.');
    throw error;
  } finally {clearTimeout(timer);}
}

/** Module names actually imported by a Python, notebook, JavaScript or TypeScript file. */
export function importsOf(path, source) {
  let text = source;
  if (/\.ipynb$/i.test(path)) {
    try {text = JSON.parse(source).cells.filter(cell=>cell.cell_type==='code').map(cell=>[].concat(cell.source).join('')).join('\n');}
    catch {return new Set();}
  }
  const found = new Set();
  if (/\.(?:py|ipynb)$/i.test(path)) {
    for (const [,from,plain] of text.matchAll(/^[ \t]*(?:from[ \t]+([\w.]+)[ \t]+import|import[ \t]+([\w., \t]+))/gm))
      for (const name of (from||plain).split(',')) found.add(name.trim().split(/\s+/)[0]);
  } else for (const [,a,b] of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["']([^"']+)["']|\brequire\(\s*["']([^"']+)["']\s*\)/g)) found.add(a||b);
  return found;
}
const uses = (names, wanted) => [...names].some(name=>name===wanted || name.startsWith(wanted+'.') || name.startsWith(wanted+'/'));

function pickSources(files) {
  const usable = files.filter(file=>sourceFile.test(file.path) && file.size > 0 && file.size <= maxFile && !/\.(?:config|d)\.\w+$/.test(file.path));
  const rank = file => (testPath.test(file.path)?2:0)+(/(^|\/)(?:main|app|index|train|server|api|model|predict|inference|agent)\w*\.\w+$/i.test(file.path)?-2:0)+file.path.split('/').length*.2-Math.min(file.size,60000)/60000;
  const tests = usable.filter(file=>testPath.test(file.path)).slice(0,4);
  return [...new Set([...usable.sort((a,b)=>rank(a)-rank(b)).slice(0,maxFiles-tests.length),...tests])];
}

/** Four API calls per repository. File contents come from raw.githubusercontent.com, or from
 * jsDelivr's public GitHub mirror when the network blocks that host. */
export async function scanRepository(project, user, request=fetch, now=Date.now()) {
  const target = githubOwnerFromUrl(project.repo||'');
  if (!target) throw Error('Dự án chưa có URL GitHub.');
  const root = `https://api.github.com/repos/${target.owner}/${target.repo}`;
  const [info,tree,commits,people] = await Promise.all([read(root,request,true), read(root+'/git/trees/HEAD?recursive=1',request,true),
    read(root+'/commits?per_page=1',request,true).catch(()=>[]), read(root+'/contributors?per_page=100',request,true).catch(()=>null)]);
  const files = (tree.tree||[]).filter(item=>item.type==='blob' && typeof item.path==='string' && !vendored(item.path)).slice(0,20000);
  const sha = /^[a-f\d]{40}$/.test(commits[0]?.sha||'') ? commits[0].sha : 'HEAD';
  const encode = path => path.split('/').map(encodeURIComponent).join('/');
  const link = path => `https://github.com/${target.owner}/${target.repo}/blob/${sha}/${encode(path)}`;
  const hosts = [path=>`https://raw.githubusercontent.com/${target.owner}/${target.repo}/${sha}/${encode(path)}`,
    path=>`https://cdn.jsdelivr.net/gh/${target.owner}/${target.repo}@${sha}/${encode(path)}`];
  const readme = files.find(file=>/^readme(?:\.\w+)?$/i.test(file.path)) || files.find(file=>/^docs\/readme\.md$/i.test(file.path));
  const manifestFiles = files.filter(file=>manifests.test(file.path)).slice(0,6), chosen = pickSources(files);
  const paths = [...new Set([readme,...manifestFiles,...chosen].filter(Boolean).map(file=>file.path))], contents = new Map();
  let host = null;
  if (paths.length) for (const candidate of hosts) {
    try {contents.set(paths[0],await read(candidate(paths[0]),request,false));host = candidate;break;} catch {}
  }
  if (host) for (let i=1; i<paths.length; i+=8) await Promise.all(paths.slice(i,i+8).map(async path=>{
    try {contents.set(path,await read(host(path),request,false));} catch {}
  }));

  const items = [], add = (skill,kind,path) => {
    if (!items.some(item=>item.skill===skill && item.kind===kind)) items.push({skill,kind,path,url:link(path)});
  };
  const imported = chosen.map(file=>({path:file.path, names:importsOf(file.path,contents.get(file.path)||'')}));
  const declared = manifestFiles.map(file=>({path:file.path, text:fold(decodeEntities(contents.get(file.path)||''))}));
  for (const skill of skills) {
    const direct = imported.find(file=>skill.imports.some(name=>uses(file.names,name)));
    if (direct) add(skill.id,'code',direct.path);
    const config = files.find(file=>skill.files.some(pattern=>pattern.test(file.path) || pattern.test(file.path.toLowerCase())));
    if (config) add(skill.id,'config',config.path);
    if (!direct && !config) {
      const listed = declared.find(file=>skill.imports.some(name=>!name.includes(':') && new RegExp('(?:^|["\'\\s])'+escape(name.toLowerCase().replaceAll('_','-')).replace(/-/g,'[-_]')+'(?:["\'\\s<>=~!\\[;,]|$)','m').test(file.text)));
      if (listed) add(skill.id,'dependency',listed.path);
    }
  }
  const byLanguage = new Map();
  for (const file of files) {
    const language = languageOf(file.path) || (/\.ipynb$/.test(file.path)?'python':'');
    if (language && file.size>200) (byLanguage.get(language)||byLanguage.set(language,[]).get(language)).push(file);
  }
  for (const [language,list] of byLanguage) add(language,'code',list.sort((a,b)=>b.size-a.size)[0].path);
  const testFiles = files.filter(file=>testPath.test(file.path));
  if (testFiles.length) add('testing','test',testFiles[0].path);

  // Commits under the user's own account are the evidence for Git itself.
  const mine = Array.isArray(people) ? people.find(item=>fold(item.login)===fold(user))?.contributions ?? 0 : null;
  if (mine) items.push({skill:'git',kind:'config',path:mine+' commit của '+user,url:`https://github.com/${target.owner}/${target.repo}/commits?author=${encodeURIComponent(user)}`});
  const guide = fold(contents.get(readme?.path)||'');
  return normalizeEvidence({projectId:project.id, name:project.name, repo:project.repo, demo:project.url||info.homepage||'', fork:info.fork===true, commit:sha==='HEAD'?'':sha, scannedAt:new Date(now).toISOString(), commits:mine, items,
    stats:{files:files.length, unread:paths.length-contents.size, tests:testFiles.length, readme:guide.length>200, manifest:manifestFiles.length>0||files.some(file=>/\.(?:csproj|sln)$|(^|\/)(?:pom\.xml|go\.mod|cargo\.toml|build\.gradle)$/i.test(file.path)),
      runGuide:/(?:npm (?:run|install|ci|start)|pip install|python3? \S+\.py|docker(?:-| )compose|streamlit run|uvicorn|dotnet run|cai dat|huong dan chay|getting started|installation|how to run)/.test(guide),
      ci:files.some(file=>/^\.github\/workflows\/.+\.ya?ml$/.test(file.path)), deploy:files.some(file=>/(^|\/)(?:dockerfile|vercel\.json|netlify\.toml|wrangler\.toml|render\.yaml|fly\.toml|procfile|docker-compose\.ya?ml)$/i.test(file.path)),
      docs:files.some(file=>/^docs?\/.+\.(?:md|pdf)$/i.test(file.path)), license:!!info.license||files.some(file=>/^licen[cs]e/i.test(file.path)), lastCommit:commits[0]?.commit?.committer?.date?dayAt(Date.parse(commits[0].commit.committer.date)):''}});
}

/** Rescans replace what the scan found and keep everything the user wrote. */
export function mergeEvidence(old, fresh) {
  if (!old) return fresh;
  return {...fresh, demo:old.demo||fresh.demo, allowed:old.allowed, confirmed:old.confirmed, about:old.about, items:[...fresh.items,...old.items.filter(item=>item.kind==='user')]};
}

export const qualityChecks = [['readme','README có nội dung'],['runGuide','Có hướng dẫn chạy'],['manifest','Khai báo dependency'],['hasTests','Có kiểm thử'],['ci','Có CI'],['deploy','Có cấu hình triển khai'],['docs','Có tài liệu'],['demo','Có link demo']];
export function projectQuality(record) {
  const passed = qualityChecks.filter(([key])=>key==='hasTests'?record.stats.tests>0:key==='demo'?!!record.demo:record.stats[key]);
  return {score:passed.length, total:qualityChecks.length, passed:passed.map(([,label])=>label), missing:qualityChecks.filter(row=>!passed.includes(row)).map(([,label])=>label),
    ready:!!record.stats.readme && !!record.stats.runGuide};
}
export const isBlocked = (record, career) => career.blockedProjects.some(name=>{
  const word = fold(name).replace(/[^a-z0-9]/g,'');
  return word && [record.name,record.repo,record.projectId].some(value=>fold(value).replace(/[^a-z0-9]/g,'').includes(word));
});
/** Whose work is it? Own repository with own commits, or an explicit confirmation. */
export const isOwnWork = record => record.confirmed || (!record.fork && record.commits>0);
export const counts = item => item.kind==='code' || item.kind==='config' || item.kind==='test' || item.kind==='user';

/** @returns {Map<string,{project:object,item:object}[]>} */
export function provenSkills(career) {
  const found = new Map();
  for (const record of career.evidence) {
    if (isBlocked(record,career) || !isOwnWork(record)) continue;
    for (const item of record.items) if (counts(item)) (found.get(item.skill)||found.set(item.skill,[]).get(item.skill)).push({project:record,item});
  }
  return found;
}
export function declaredOnly(career) {
  const proven = provenSkills(career);
  return new Set(career.evidence.filter(record=>!isBlocked(record,career)).flatMap(record=>record.items.map(item=>item.skill)).filter(skill=>!proven.has(skill)));
}
/** Projects that may appear in a CV: allowed by the user, not blocked, own work. */
export const cvProjects = career => career.evidence.filter(record=>record.allowed && !isBlocked(record,career) && isOwnWork(record));
