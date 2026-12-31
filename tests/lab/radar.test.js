import test from 'node:test';
import assert from 'node:assert/strict';
import {interestScore, normalizeDigest, normalizeRadar, offerSources, rankNews, topicsOf, vote, voteOf} from '../../frontend/src/assistant/radar.js';
import {applyDecisions, normalizeLab, openFile} from '../../frontend/src/assistant/agent-link.js';
import {assistantView, digestPanel, todayStrip} from '../../frontend/src/assistant/agent-view.js';
import {defaultState, validateBackup} from '../../frontend/src/app/store.js';

const now = Date.parse('2026-12-29T03:00:00Z'), story = (title, extra = {}) => ({url: 'https://x.dev/' + encodeURIComponent(title), title, summary: '', source: 'X', date: '2026-12-28T03:00:00Z', ...extra});

test('Saying "interested" moves similar stories up, saying "less" moves them down, and a second tap undoes it', () => {
  assert.deepEqual(topicsOf('New MCP server for Copilot Studio').sort(), ['mcp', 'microsoft']);
  const vision = story('Computer vision on the edge'), agent = story('Agentic workflow in n8n');
  let radar = normalizeRadar();
  assert.equal(rankNews([vision, agent], radar.interests, now)[0].title, agent.title);
  const before = interestScore(vision, radar.interests, now);
  radar = vote(radar, vision, 1);
  assert.ok(interestScore(vision, radar.interests, now) > before);
  assert.equal(voteOf(radar, vision.url), 1);
  radar = vote(radar, vision, 1);
  assert.equal(voteOf(radar, vision.url), 0);
  assert.equal(interestScore(vision, radar.interests, now), before);
  for (let i = 0; i < 5; i++) radar = vote(radar, story('Agentic workflow ' + i), -1);
  assert.equal(rankNews([vision, agent], radar.interests, now)[0].title, vision.title);
});

test('Interests survive a backup, broken values are dropped, and new default sources are offered once', () => {
  const state = defaultState();
  state.radar = vote(state.radar, story('MCP server'), 1);
  const copy = validateBackup({format: 'personal-ai-lab-backup', data: JSON.parse(JSON.stringify(state))});
  assert.equal(copy.radar.interests.mcp, 1);
  assert.deepEqual(normalizeRadar({interests: {mcp: 99, hack: 3, rag: 'x'}, votes: [{url: 'javascript:1', vote: 1}, {url: 'https://a.b', vote: 7}]}).interests, {mcp: 8});
  const old = {sources: [{id: 'openai', title: 'OpenAI', url: 'https://openai.com/news/rss.xml'}], radar: normalizeRadar()}, defaults = [...old.sources, {id: 'hf', url: 'https://huggingface.co/blog/feed.xml'}, {id: 'mcp', url: 'https://blog.modelcontextprotocol.io/index.xml'}];
  assert.equal(offerSources(old, defaults), true);
  assert.deepEqual(old.sources.map(item => item.id), ['openai', 'mcp']);
  old.sources.pop();
  assert.equal(offerSources(old, defaults), false);
  assert.equal(old.sources.length, 1);
  const emptied = {sources: [], radar: normalizeRadar()};
  offerSources(emptied, defaults);
  assert.deepEqual(emptied.sources, []);
});

const digest = {date: '2026-12-29', generatedAt: '2026-12-29T00:10:00Z', by: 'Claude', personal: true, headline: 'Agent <mới>', overview: 'Tóm tắt.', read: 40, items: [{url: 'https://x.dev/1', title: 'Tin <1>', source: 'X', publishedAt: '2026-12-28', impact: 'high', action: 'try', topics: ['mcp'], what: 'Có gì mới.', why: 'Liên quan.'}], learn: [{topic: 'n8n', why: 'Hay đòi', firstStep: 'Dựng thử', hours: 2, url: '', from: 'jobs'}], income: '', skip: ''};
test('The digest panel escapes its text, says when it is old, and falls back to a plain list', () => {
  const ctx = {today: '2026-12-29', planned: new Set(), picks: [], loading: false}, radar = normalizeRadar(), html = digestPanel(normalizeDigest(digest), radar, ctx);
  assert.match(html, /Agent &lt;mới&gt;/);
  assert.match(html, /Hôm nay/);
  assert.match(digestPanel(normalizeDigest(digest), radar, {...ctx, today: '2026-12-30'}), /Bản gần nhất, ngày 29\/12\/2026/);
  assert.match(digestPanel(null, radar, {...ctx, picks: rankNews([story('MCP server')], {}, now)}), /Chưa có bản tóm tắt cho hôm nay/);
  assert.equal(normalizeDigest({...digest, items: [{...digest.items[0], url: 'javascript:alert(1)'}]}).items.length, 0);
  assert.equal(normalizeDigest({hello: 1}), null);
});

const item = {key: 'k', stage: 'ready', title: 'AI <Intern>', company: 'Sao Mai', url: 'https://x.vn/1', deadline: '2026-12-31', score: 8.8, raw: 8.8, requirements: [{text: 'Python', kind: 'must', match: 'strong', factIds: ['f1'], note: ''}], apply: {method: 'portal'}, letter: 'Kính gửi', cv: 'ho-so/a/cv.pdf', passed: true, missing: [], asks: [], stops: [], redFlags: []};
const file = {format: 'personal-lab-agent', version: 1, threshold: 8, run: {at: '2026-12-29T00:00:00Z', sources: []}, ready: [item, {...item, key: 'j', draftUrl: 'https://evil.com/'}], near: [], sent: [], low: [], facts: {f1: {text: 'Có Python', source: 'GitHub', links: ['https://github.com/a/b', 'javascript:1']}}};
test('The agent file is read as data: wrong files are refused, links are checked, decisions move cards', () => {
  assert.throws(() => normalizeLab({}), /không phải file lab\.json/);
  assert.throws(() => normalizeLab({...file, version: 2}), /phiên bản khác/);
  const lab = normalizeLab(file);
  assert.equal(lab.ready[1].draftUrl, '');
  assert.deepEqual(lab.facts.f1.links, ['https://github.com/a/b']);
  const html = assistantView(applyDecisions(lab, {}), {status: 'linked', linked: true, today: '2026-12-29'});
  assert.match(html, /AI &lt;Intern&gt;/);
  assert.match(html, /còn 2 ngày/);
  assert.match(html, /Có bằng chứng/);
  const after = applyDecisions(lab, {k: {decision: 'sent', at: '2026-12-29T02:00:00Z'}, j: {decision: 'skipped', at: ''}});
  assert.deepEqual([after.ready.length, after.sent.length, after.skipped.length], [0, 1, 1]);
  assert.match(todayStrip(lab, normalizeDigest(digest), '2026-12-29'), /2 hồ sơ chờ bạn duyệt/);
  assert.equal(todayStrip(null, null, '2026-12-29'), '');
  assert.match(assistantView(null, {status: 'none', canLink: true}), /Chọn thư mục của trợ lý/);
});

test('A path from the agent file cannot leave the linked folder', async () => {
  const folder = {getDirectoryHandle: async () => folder, getFileHandle: async name => ({getFile: async () => name})};
  assert.equal(await openFile(folder, 'ho-so/a/cv.pdf'), 'cv.pdf');
  for (const bad of ['../secret.pdf', 'a/../../b', '/etc/passwd', 'a\\..\\b', '']) await assert.rejects(openFile(folder, bad), /không hợp lệ/);
});
