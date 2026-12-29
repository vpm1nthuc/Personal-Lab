// Reads public job pages the way a careful visitor would: named agent, robots.txt first, slow, and no retry after a refusal.
import {completeJob, parseJobInput} from '../../../frontend/src/career/career-import.js';
import {fold, htmlToText} from '../../../frontend/src/career/career-text.js';

const agentName = 'PersonalAILab', userAgent = agentName + '/4 (personal job reader; low volume)';
const q = value => encodeURIComponent(value), dash = value => fold(value).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** listing: page to open for one keyword · links: finds job pages on it · each site publishes schema.org JobPosting on the job page itself. */
export const boards = [
  {id: 'uit', name: 'Diễn đàn UIT (Việc làm - thực tập)', once: true, listing: () => 'https://forum.uit.edu.vn/c/ho-tro-doi-song/viec-lam-thuc-tap/32.json', forum: true},
  {id: 'topcv', name: 'TopCV', listing: word => `https://www.topcv.vn/tim-viec-lam-${dash(word)}-tai-ho-chi-minh-kl2`, links: /https:\/\/www\.topcv\.vn\/viec-lam\/[a-z0-9-]+\/\d+\.html/g},
  {id: 'itviec', name: 'ITviec', listing: word => `https://itviec.com/it-jobs/${dash(word)}/ho-chi-minh-hcm`, links: /\/it-jobs\/[a-z0-9-]+-\d{4}(?=["?])/g, base: 'https://itviec.com'},
  {id: 'careerviet', name: 'CareerViet', listing: word => `https://careerviet.vn/viec-lam/${dash(word)}-tai-ho-chi-minh-kl8-vi.html`, links: /https:\/\/careerviet\.vn\/vi\/tim-viec-lam\/[a-z0-9-]+\.[0-9A-F]+\.html/g},
  {id: 'careerlink', name: 'CareerLink', listing: word => `https://www.careerlink.vn/tim-viec-lam-tai/ho-chi-minh/HCM?keyword=${q(word)}`, links: /\/tim-viec-lam\/[a-z0-9-]+\/\d+/g, base: 'https://www.careerlink.vn'},
  {id: 'jobsgo', name: 'JobsGO', listing: word => `https://jobsgo.vn/viec-lam-tai-ho-chi-minh.html?q=${q(word)}`, links: /https:\/\/jobsgo\.vn\/viec-lam\/[a-z0-9-]+-\d+\.html/g},
  {id: 'ybox', name: 'YBOX', once: true, listing: () => 'https://ybox.vn/tuyen-dung-viec-lam-tk-c1', links: /\/tuyen-dung\/hcm-[a-z0-9-]+-[0-9a-f]{24}/g, base: 'https://ybox.vn'},
];

/** The rules of robots.txt that apply to us: longest matching path wins, Allow wins a tie. */
export function robotsAllow(text, target) {
  const groups = [];let current = null, open = false;
  for (const raw of String(text).split(/\r?\n/)) {
    const [, key, value] = raw.replace(/#.*$/, '').match(/^\s*([A-Za-z-]+)\s*:\s*(.*?)\s*$/) || [];
    if (!key) continue;
    if (/^user-agent$/i.test(key)) {
      if (!open) groups.push(current = {agents: [], rules: []});
      current.agents.push(value.toLowerCase());open = true;
    } else {open = false;if (current && /^(dis)?allow$/i.test(key) && value) current.rules.push({allow: /^allow$/i.test(key), path: value});}
  }
  const own = groups.filter(group => group.agents.some(name => name !== '*' && agentName.toLowerCase().includes(name)));
  const rules = (own.length ? own : groups.filter(group => group.agents.includes('*'))).flatMap(group => group.rules);
  const url = new URL(target), where = url.pathname + url.search;
  const hit = rules.filter(rule => new RegExp('^' + rule.path.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\$$/, '§').replace(/\$/g, '\\$').replace('§', '$')).test(where))
    .sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow))[0];
  return !hit || hit.allow;
}

const challenge = /<title>\s*(?:just a moment|attention required|access denied)|id="challenge-form"|cf-turnstile-response/i;
/** @param {{request?:typeof fetch, wait?:number}} [options] */
export function createReader({request = fetch, wait = 4000} = {}) {
  const robots = new Map(), next = new Map(), closed = new Map();
  async function get(url, tries = 1) {
    const reply = await request(url, {headers: {'User-Agent': userAgent, 'Accept-Language': 'vi,en;q=0.8'}, redirect: 'follow', signal: AbortSignal.timeout(25e3)});
    if (reply.status >= 500 && tries) {await new Promise(done => setTimeout(done, wait * 2));return get(url, tries - 1);}
    return reply;
  }
  /** Reads one page. A refusal or a captcha closes the whole site for this run. */
  return async function read(url) {
    const {origin, host} = new URL(url);
    if (closed.has(host)) throw Error(closed.get(host));
    const turn = (next.get(host) || Promise.resolve()).then(() => new Promise(done => setTimeout(done, wait)));
    next.set(host, turn);await turn;
    if (closed.has(host)) throw Error(closed.get(host));
    if (!robots.has(host)) {
      const rules = await get(origin + '/robots.txt').catch(() => null);
      // No answer means we do not know the rules, so stay out. A plain 404 means there are none.
      if (!rules || rules.status >= 500) {closed.set(host, 'Chưa đọc được robots.txt của ' + host);throw Error(closed.get(host));}
      robots.set(host, rules.ok ? await rules.text() : '');
    }
    if (!robotsAllow(robots.get(host), url)) throw Error('robots.txt của ' + host + ' không cho đọc trang này');
    const reply = await get(url), body = await reply.text();
    if ([401, 403, 429].includes(reply.status) || challenge.test(body.slice(0, 20000))) {
      closed.set(host, `${host} từ chối đọc tự động (HTTP ${reply.status}), dừng nguồn này`);throw Error(closed.get(host));
    }
    if (!reply.ok) throw Error(`${host} trả về HTTP ${reply.status}`);
    return {body, url: reply.url || url};
  };
}

const wanted = /\b(?:ai|a\.i|llm|genai|agent(?:ic)?|automation|automate|tu dong hoa|rpa|n8n|power (?:platform|automate|apps)|chuyen doi so|digital transformation|digitalization|machine learning|ml|nlp|chatbot|prompt|copilot|data|python|forward deployed|solutions? engineer|it intern|thuc tap sinh it|software engineer|backend|full.?stack|developer|lap trinh)\b/;
const never = /\b(?:senior|sr|lead|leader|manager|principal|director|head|truong (?:phong|nhom)|quan ly|giam doc|designer|thiet ke|video|content|marketing|sales?|ke toan|telesales?|media|livestream|giao vien|tester|qa|qc|ios|android|embedded|nhung|c\+\+|firmware|business analyst|tu van tuyen sinh)\b/;
/** Cheap first look at a title, before opening the page. */
export const worthOpening = title => {const text = fold(title).replace(/-/g, ' ');return wanted.test(text) && !never.test(text);};

const titleOf = url => decodeURIComponent(new URL(url).pathname).split('/').filter(part => /[a-z]-[a-z]/.test(part)).pop() || '';

/** TopCV and others put only the first workplace in the structured data; the page itself lists all of them. */
export function extraPlaces(html) {
  const lines = htmlToText(html.replace(/<(script|style|nav|header|footer)\b[\s\S]*?<\/\1\s*>/gi, ' ')).split('\n').map(line => line.trim()).filter(Boolean);
  const start = lines.findIndex(line => /^dia diem lam viec\s*:?$/.test(fold(line)));
  if (start < 0) return [];
  const rest = lines.slice(start + 1, start + 14), end = rest.findIndex(line => /^(?:thoi gian|cach thuc|han nop|yeu cau|quyen loi|kinh nghiem|muc luong)/.test(fold(line)));
  return rest.slice(0, end < 0 ? 8 : end).map(line => line.replace(/^[-•:\s]+/, '')).filter(line => line.length > 3 && line.length < 200);
}

export function readPosting(html, url, source) {
  const {jobs} = parseJobInput(html, url);
  const job = jobs[0], places = extraPlaces(html);
  if (places.length && !/ho chi minh|hcm/.test(fold(job.location))) job.location = [job.location, ...places].join(' · ').slice(0, 300);
  return {...job, url, sources: [{...job.sources[0], source}]};
}

/** Pages opened on one site per run. What is left over is still new tomorrow. */
const perSite = 9;
/** Which titles deserve one of the few page views of a run: AI and automation first, beginner posts ahead of others. */
export function promise(title) {
  const text = ' ' + fold(title).replace(/-/g, ' ') + ' ';
  return (/ (?:ai|genai|llm|agentic|agent|automation|rpa|n8n|copilot|tu dong hoa) /.test(text) ? 4 : 0) + (/ (?:intern|internship|fresher|trainee|thuc tap|junior) /.test(text) ? 3 : 0) +
    (/ (?:chuyen doi so|digitalization|digital transformation|forward deployed) /.test(text) ? 2 : 0) + (/ (?:it) /.test(text) ? 1 : 0);
}

const day = value => String(value || '').slice(0, 10);
async function listBoard(board, words, read, since) {
  if (board.forum) {
    const topics = JSON.parse((await read(board.listing())).body).topic_list?.topics || [];
    return {total: topics.length, errors: [], links: topics.filter(topic => !topic.pinned && day(topic.created_at) >= since).map(topic => ({board, title: topic.title, topic, url: `https://forum.uit.edu.vn/t/${topic.slug}/${topic.id}`}))};
  }
  const links = new Map(), errors = [];
  for (const word of board.once ? [''] : words) {
    try {
      const page = await read(board.listing(word));
      for (const found of page.body.match(board.links) || []) {const url = found.startsWith('http') ? found : board.base + found;links.set(url, {board, url, title: titleOf(url)});}
    } catch (error) {errors.push(error.message);if (/từ chối|robots/.test(error.message)) break;}
  }
  return {total: links.size, errors, links: [...links.values()]};
}
async function openPost({board, url, topic}, read) {
  if (!board.forum) return readPosting((await read(url)).body, url, board.id);
  const data = JSON.parse((await read(url + '.json')).body), text = htmlToText(data.post_stream?.posts?.[0]?.cooked || '');
  if (text.length < 200) throw Error('Bài đăng chỉ có hình hoặc liên kết: ' + url);
  const local = /hcm|ho chi minh|\bq\.? ?\d|quan \d|dis(?:trict|\.)? ?\d|binh thanh|thu duc|tan binh/.test(fold(topic.title + ' ' + text));
  return {...completeJob({title: topic.title, company: '', description: text, location: local ? 'Hồ Chí Minh' : '', url, reliability: 'board'}),
    postedAt: day(topic.created_at), sources: [{source: board.id, url, externalId: String(topic.id), seenAt: new Date().toISOString()}]};
}

/**
 * Finds new posts. Every board is listed first, then only the most promising titles are opened.
 * Sites run side by side; requests to one site stay in a queue.
 * @param {{words:string[], off?:string[], limit?:number, seen?:(url:string)=>boolean, read?:Function, now?:number}} options
 */
export async function findJobs({words, off = [], limit = 24, seen = () => false, read = createReader(), now = Date.now()}) {
  const active = boards.filter(board => !off.includes(board.id)), since = new Date(now - 30 * 864e5).toISOString().slice(0, 10);
  const lists = await Promise.all(active.map(board => listBoard(board, words, read, since).catch(error => ({total: 0, errors: [error.message], links: []}))));
  const reports = active.map((board, i) => ({id: board.id, name: board.name, listed: lists[i].total, fresh: 0, opened: 0, errors: [...new Set(lists[i].errors)], jobs: []}));
  const fresh = lists.flatMap(list => list.links).filter(link => worthOpening(link.title) && !seen(link.url));
  for (const report of reports) report.fresh = fresh.filter(link => link.board.id === report.id).length;
  const opened = new Map(), fair = ({link}) => {const n = (opened.get(link.board.id) || 0) + 1;opened.set(link.board.id, n);return n <= perSite;};
  const chosen = fresh.map((link, order) => ({link, order, score: promise(link.title)})).sort((a, b) => b.score - a.score || a.order - b.order).filter(fair).slice(0, limit);
  await Promise.all(reports.map(async report => {
    for (const {link} of chosen.filter(item => item.link.board.id === report.id)) {
      try {report.jobs.push(await openPost(link, read));report.opened++;}
      catch (error) {if (!report.errors.includes(error.message)) report.errors.push(error.message);if (/từ chối/.test(error.message)) break;}
    }
  }));
  return reports;
}
