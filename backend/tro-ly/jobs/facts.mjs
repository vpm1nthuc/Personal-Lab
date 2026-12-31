// The fact file: every sentence of a CV or letter must come from here. Project facts are checked against GitHub on each run.
import {fold} from '../../../frontend/src/career/career-text.js';
import {readJson} from '../core/home.mjs';

const encode = path => path.split('/').map(encodeURIComponent).join('/');
/** Some networks cannot resolve raw.githubusercontent.com. The CDN copy has no request limit but can lag by some hours; the API is exact but allows 60 reads an hour. */
async function readFile(repo, path, request) {
  const read = async (url, headers = {}) => {
    try {const reply = await request(url, {headers, signal: AbortSignal.timeout(20e3)});return reply.ok ? {text: await reply.text()} : {status: reply.status};}
    catch (error) {return {error: error.message};}
  };
  const direct = await read(`https://raw.githubusercontent.com/${repo}/HEAD/${encode(path)}`);
  if (direct.text !== undefined || direct.status === 404) return direct;
  const copy = await read(`https://cdn.jsdelivr.net/gh/${repo}@HEAD/${encode(path)}`);
  return copy.text !== undefined ? copy : read(`https://api.github.com/repos/${repo}/contents/${encode(path)}`, {Accept: 'application/vnd.github.raw+json'});
}

/** Opens the files each project fact points to. A fact whose proof is gone, or not merged yet, is left out of this run. */
export async function verifyFacts(profile, request = fetch) {
  const pages = new Map(), projects = new Map(profile.duAn.map(item => [item.id, item]));
  const open = (repo, path) => pages.get(repo + '/' + path) || pages.set(repo + '/' + path, readFile(repo, path, request)).get(repo + '/' + path);
  const facts = [], dropped = [];
  await Promise.all(profile.duKien.map(async (fact, order) => {
    if (!fact.bangChung) {
      if (fact.xacNhan) facts.push({...fact, order, source: 'Bạn xác nhận'});else dropped.push({id: fact.id, why: 'chưa có bằng chứng hoặc xác nhận'});
      return;
    }
    const repo = projects.get(fact.nhom)?.repo, links = [];
    for (const proof of fact.bangChung) {
      const page = repo ? await open(repo, proof.path) : {error: 'thiếu repo'};
      if (!page.text?.includes(proof.co)) {dropped.push({id: fact.id, why: page.text ? `không còn thấy "${proof.co}" trong ${proof.path}` : `không đọc được ${proof.path} (${page.status || page.error})`, network: !page.text && page.status !== 404});return;}
      links.push(`https://github.com/${repo}/blob/HEAD/${proof.path}`);
    }
    facts.push({...fact, order, source: 'GitHub', links});
  }));
  // A network failure must not quietly turn into "this person has no projects".
  if (dropped.filter(item => item.network).length > 3) throw Error('GitHub không trả lời, chưa kiểm được bằng chứng. Dừng để không chấm sai.');
  return {facts: facts.sort((a, b) => a.order - b.order), dropped};
}

export function loadProfile() {
  const profile = readJson('ho-so.json', null);
  if (!profile) throw Error('Chưa có ho-so.json trong thư mục dữ liệu riêng.');
  return profile;
}
export const factList = (facts, lang = 'vi') => facts.map(fact => `[${fact.id}] ${fact[lang]} (${fact.tu.join(', ')})`).join('\n');

const plain = value => fold(value).replace(/[^a-z0-9+#.]+/g, ' ');
/** Everything the facts let us say, as one searchable text. */
export const vocabulary = (profile, facts) => plain([...facts.flatMap(fact => [fact.vi, fact.en, ...fact.tu]), ...profile.duAn.filter(item => facts.some(fact => fact.nhom === item.id)).map(item => item.congNghe)].join(' ; '));
export const known = (term, words) => {const text = plain(term).trim();return !!text && (' ' + words + ' ').includes(' ' + text + ' ');};
