// Radar rules shared by the page and the background agent: topics, ranking by interest, and the shape of a digest.
import {canonical, cleanLink} from '../app/core.js';
import {fold} from '../career/career-text.js';

/** @type {[string,string,RegExp,number][]} id, label, pattern on folded text, starting weight for someone heading for AI automation */
const rows = [
  ['agents', 'AI Agent', /\bagent(?:s|ic)?\b|tool (?:calling|use)|function calling|multi.agent/, 3],
  ['automation', 'Tự động hóa quy trình', /\bautomat|workflow|\brpa\b|\bn8n\b|\bmake\.com\b|zapier|power automate|apps script|tu dong hoa/, 3],
  ['microsoft', 'Copilot Studio & Power Platform', /copilot studio|power (?:platform|automate|apps|fx)|dataverse|microsoft 365 copilot|sharepoint/, 3],
  ['mcp', 'MCP', /\bmcp\b|model context protocol/, 3],
  ['rag', 'RAG & tìm kiếm', /\brag\b|retrieval|embedding|vector (?:db|database|search|store)|rerank|knowledge base/, 2],
  ['evals', 'Đánh giá LLM', /\bevals?\b|benchmark|evaluat|red.?team|hallucinat/, 2],
  ['coding', 'Công cụ lập trình AI', /claude code|\bcodex\b|cursor|copilot (?:cli|chat|coding|agent)|coding (?:agent|assistant)|vibe cod/, 2],
  ['models', 'Model mới', /\b(?:gpt|claude|gemini|llama|qwen|mistral|deepseek|gemma|phi|grok|granite)[- ]?\d|new model|introducing .*model|open.?weights?/, 2],
  ['local', 'Model chạy trên máy', /ollama|llama\.cpp|vllm|local (?:llm|model)|on.device|gguf|quantiz/, 1],
  ['documents', 'Đọc tài liệu & OCR', /\bocr\b|document (?:ai|extraction|understanding|processing)|invoice|\bpdf\b|hoa don/, 2],
  ['security', 'An toàn AI & bảo mật', /prompt injection|security|vulnerab|jailbreak|guardrail|privacy|\bcve\b/, 1],
  ['business', 'Kiếm tiền & sản phẩm nhỏ', /pricing|monetiz|\bsaas\b|marketplace|indie|revenue|\bmrr\b|app store|affiliate|creator/, 1],
  ['cloud', 'Hạ tầng & triển khai', /docker|kubernetes|serverless|\bci\/cd\b|github actions|cloudflare|vercel|\bdeploy/, 0],
  ['ml', 'Học máy & nghiên cứu', /arxiv|training|reinforcement|diffusion|neural|fine.?tun|transformer|dataset/, 0],
  ['vision', 'Thị giác máy tính', /computer vision|object detection|\bonnx\b|image (?:model|generation)|video (?:model|generation)|multimodal/, 0],
  ['work', 'Việc làm & nghề AI', /\bjobs?\b|hiring|career|layoff|workforce|viec lam|tuyen dung/, 1],
];
export const topics = rows.map(([id, label]) => ({id, label}));
export const topicLabel = id => rows.find(row => row[0] === id)?.[1] || '';
export const topicsOf = value => {const text = fold(value);return rows.filter(row => row[2].test(text)).map(row => row[0]);};

// Sources every Lab already had before new defaults could be offered. A missing one was removed by the user.
const firstSources = ['openai', 'hf', 'github', 'google', 'msr', 'arxiv', 'cloudflare', 'hn', 'dev', 'anthropic', 'deepmind', 'trending'];
export const defaultRadar = () => ({interests: {}, votes: [], offered: [...firstSources]});
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export function normalizeRadar(input) {
  const raw = input && typeof input === 'object' && !Array.isArray(input) ? input : {}, known = new Set(rows.map(row => row[0]));
  const interests = Object.fromEntries(Object.entries(raw.interests && typeof raw.interests === 'object' ? raw.interests : {}).filter(([key, value]) => known.has(key) && Number.isFinite(value)).map(([key, value]) => [key, clamp(value, -5, 8)]));
  const votes = (Array.isArray(raw.votes) ? raw.votes : []).filter(item => cleanLink(item?.url) && [1, -1].includes(item.vote)).slice(-300)
    .map(item => ({url: cleanLink(item.url), title: String(item.title || '').slice(0, 240), vote: item.vote, topics: (Array.isArray(item.topics) ? item.topics : []).filter(id => known.has(id)), at: Number.isFinite(Date.parse(item.at)) ? item.at : ''}));
  return {interests, votes, offered: [...new Set([...firstSources, ...(Array.isArray(raw.offered) ? raw.offered : []).filter(item => typeof item === 'string')])].slice(0, 200)};
}
/** Adds default sources that arrived with an update, once each. An empty list was emptied on purpose and stays empty. */
export function offerSources(state, defaults) {
  const offered = new Set(state.radar.offered), fresh = defaults.filter(item => !offered.has(item.id));
  if (!fresh.length) return false;
  state.radar = {...state.radar, offered: [...offered, ...fresh.map(item => item.id)]};
  if (state.sources.length) state.sources = [...state.sources, ...fresh.filter(item => !state.sources.some(old => old.id === item.id || canonical(old.url) === canonical(item.url))).map(item => ({...item}))];
  return true;
}

/** One tap moves every topic of the story by one step. Tapping the same choice again takes it back. */
export function vote(radar, story, value, at = new Date().toISOString()) {
  const url = cleanLink(story.url), key = canonical(url), old = radar.votes.find(item => canonical(item.url) === key), next = old?.vote === value ? 0 : value;
  const ids = old?.topics.length ? old.topics : story.topics?.length ? story.topics : topicsOf(`${story.title} ${story.summary || ''}`), interests = {...radar.interests};
  for (const id of ids) interests[id] = clamp((interests[id] || 0) - (old?.vote || 0) + next, -5, 8);
  const votes = radar.votes.filter(item => item !== old);
  return normalizeRadar({...radar, interests, votes: next ? [...votes, {url, title: story.title, vote: next, topics: ids, at}] : votes});
}
export const voteOf = (radar, url) => {const key = canonical(cleanLink(url));return radar.votes.find(item => canonical(item.url) === key)?.vote || 0;};
export const weightOf = (id, interests = {}) => (rows.find(row => row[0] === id)?.[3] || 0) + (interests[id] || 0);

/** Higher is more worth reading for this person: strongest topics, then freshness, then first-hand sources. */
export function interestScore(item, interests = {}, now = Date.now()) {
  const weights = (item.topics || topicsOf(`${item.title} ${item.summary || ''}`)).map(id => weightOf(id, interests)).sort((a, b) => b - a);
  const best = (weights[0] || 0) * 10 + (weights[1] || 0) * 5 + (weights[2] || 0) * 2, age = (now - Date.parse(item.date || '')) / 864e5;
  // An unwanted topic outweighs a mildly liked one in the same story.
  const dislike = Math.min(0, ...weights) * 8;
  return Math.round(best + dislike + (Number.isFinite(age) && age >= 0 ? Math.max(0, 24 - age * 6) : 0) + (item.primary ? 6 : 0));
}
export const rankNews = (items, interests, now) => items.map(item => ({...item, topics: topicsOf(`${item.title} ${item.summary || ''}`)})).map(item => ({...item, relevance: interestScore(item, interests, now)}))
  .sort((a, b) => b.relevance - a.relevance || (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));

export const impacts = {high: 'Nên đọc', medium: 'Đáng biết', low: 'Lướt qua'};
export const actions = {learn: 'Học thêm', try: 'Thử ngay', know: 'Chỉ cần biết'};
const line = (value, max) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
const pick = (value, options, fallback) => Object.hasOwn(options, value) ? value : fallback;

/** Accepts a digest from any of the places it can come from; returns null when it is not one. */
export function normalizeDigest(input) {
  if (!input || typeof input !== 'object' || !/^\d{4}-\d\d-\d\d$/.test(input.date || '') || !Number.isFinite(Date.parse(input.generatedAt)) || !Array.isArray(input.items)) return null;
  const known = new Set(rows.map(row => row[0]));
  const items = input.items.map(item => ({url: cleanLink(item?.url), title: line(item?.title, 240), original: line(item?.original, 240), source: line(item?.source, 80), publishedAt: Number.isFinite(Date.parse(item?.publishedAt)) ? item.publishedAt : '',
    topics: (Array.isArray(item?.topics) ? item.topics : []).filter(id => known.has(id)), impact: pick(item?.impact, impacts, 'low'), action: pick(item?.action, actions, 'know'), what: line(item?.what, 700), why: line(item?.why, 500)})).filter(item => item.url && item.title && item.what).slice(0, 10);
  if (!items.length && !line(input.overview, 1200)) return null;
  return {date: input.date, generatedAt: input.generatedAt, by: line(input.by, 80), personal: input.personal === true, headline: line(input.headline, 200), overview: line(input.overview, 1200), items,
    learn: (Array.isArray(input.learn) ? input.learn : []).map(item => ({topic: line(item?.topic, 120), why: line(item?.why, 400), firstStep: line(item?.firstStep, 400), hours: Number.isFinite(item?.hours) ? clamp(item.hours, 0, 100) : 0, url: cleanLink(item?.url), from: item?.from === 'jobs' ? 'jobs' : 'news'})).filter(item => item.topic && item.firstStep).slice(0, 3),
    income: line(input.income, 500), skip: line(input.skip, 400), read: Number.isFinite(input.read) ? input.read : 0};
}
