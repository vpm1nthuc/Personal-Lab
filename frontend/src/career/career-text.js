// Plain-text extraction for job posts. Everything returned here is text: the UI
// escapes it on render, so markup in a job post can never become live HTML.
import {dayAt, isDay} from '../workspace/calendar.js';

const entities = {amp:'&', lt:'<', gt:'>', quot:'"', apos:"'", nbsp:' ', ndash:'–', mdash:'—', bull:'•',
  hellip:'…', rsquo:'’', lsquo:'‘', ldquo:'“', rdquo:'”', middot:'·'};

/** Lower-case text without Vietnamese accents, for matching only.
 * @param {unknown} value */
export const fold = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu,'')
  .replace(/[đĐ]/g,'d').toLowerCase();

export const squeeze = value => String(value ?? '').replace(/\s+/g,' ').trim();

export function decodeEntities(value) {
  return String(value ?? '').replace(/&(#x[\da-f]{1,6}|#\d{1,7}|[a-z]+);/gi,(whole,code)=>{
    if (code[0] !== '#') return entities[code.toLowerCase()] ?? whole;
    const point = /^#x/i.test(code) ? parseInt(code.slice(2),16) : Number(code.slice(1));
    return point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff) ? String.fromCodePoint(point) : '';
  });
}

export const looksLikeHtml = value => /<\/?(?:p|div|li|ul|ol|br|span|h[1-6]|strong|em|b|a|table|section|article|body|html|script|img)\b[^>]*>/i.test(value);

export function htmlToText(value) {
  let source = String(value ?? '');
  // Some feeds (Greenhouse) deliver the markup itself entity-encoded.
  if (!looksLikeHtml(source) && /&lt;\/?[a-z]/i.test(source)) source = decodeEntities(source);
  const text = source
    .replace(/<!--[\s\S]*?(?:-->|$)/g,' ')
    .replace(/<(script|style|noscript|template|svg|iframe|object|head)\b[\s\S]*?(?:<\/\1\s*>|$)/gi,' ')
    .replace(/<li\b[^>]*>/gi,'\n- ')
    .replace(/<br\s*\/?>|<\/(?:p|div|li|ul|ol|h[1-6]|tr|section|article|header|footer)\s*>/gi,'\n')
    .replace(/<h[1-6]\b[^>]*>/gi,'\n')
    .replace(/<\/?[a-z][^>]*>/gi,' ');
  return cleanText(decodeEntities(text));
}

export function cleanText(value) {
  return String(value ?? '').replace(/\r\n?/g,'\n').replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,'')
    .replace(/[^\S\n]+/g,' ').replace(/ *\n */g,'\n').replace(/\n-\s*\n+/g,'\n- ').replace(/\n{3,}/g,'\n\n').trim();
}

/** Returns YYYY-MM-DD, or '' when the source does not give a complete date.
 * @param {unknown} value */
export function parseDay(value) {
  if (value == null || value === '') return '';
  if (typeof value === 'number') {
    const at = value < 1e11 ? value*1000 : value;
    return at > 0 && at < 4.1e12 ? dayAt(at) : '';
  }
  const text = squeeze(value);
  if (isDay(text)) return text;
  if (/^\d{4}-\d{2}-\d{2}T/.test(text)) {
    const at = Date.parse(text);
    return Number.isFinite(at) ? dayAt(at) : '';
  }
  const local = text.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/);
  if (local) {
    const day = [local[3], local[2].padStart(2,'0'), local[1].padStart(2,'0')].join('-');
    return isDay(day) ? day : '';
  }
  const iso = text.match(/\b\d{4}-\d{2}-\d{2}\b/);
  if (iso) return isDay(iso[0]) ? iso[0] : '';
  if (/[a-z]{3}/i.test(text) && /\b(?:19|20)\d{2}\b/.test(text)) {
    // Without a time the engine reads local midnight; noon keeps the calendar day in Vietnam.
    const hasTime = /\d:\d\d/.test(text);
    const at = Date.parse(text.replace(/(\d)(st|nd|rd|th)\b/gi,'$1')+(hasTime?'':' 12:00 UTC'));
    if (Number.isFinite(at)) return dayAt(at);
  }
  return '';
}

const amount = raw => {
  let text = raw.replace(/\s/g,'');
  if (/^\d{1,3}(?:[.,]\d{3})+$/.test(text)) text = text.replace(/[.,]/g,'');
  return Number(text.replace(',','.'));
};
const num = '(\\d{1,3}(?:[.,]\\d{3})+|\\d+(?:[.,]\\d+)?)';
const dash = '\\s*(?:-|–|—|~|den|toi|to)\\s*';
const cap = '(len den|len toi|up to|upto|toi da|tu|from|>=?)?\\s*';
const vnd = '\\d{1,3}(?:[.,]\\d{3}){2,}';
const patterns = {
  millionRange:new RegExp(num+'\\s*(?:trieu|tr|m)?'+dash+num+'\\s*(?:trieu|tr\\b|m vnd|mil)'),
  million:new RegExp(cap+num+'\\s*(?:trieu|tr\\b|m vnd)'),
  usdRange:new RegExp('(?:\\$|usd)\\s*'+num+'\\s*(k)?'+dash+'(?:\\$|usd)?\\s*'+num+'\\s*(k)?'),
  usdRangeAfter:new RegExp(num+'\\s*(k)?'+dash+num+'\\s*(k)?\\s*(?:\\$|usd)'),
  usd:new RegExp(cap+'(?:\\$|usd)\\s*'+num+'\\s*(k)?'),
  usdAfter:new RegExp(cap+num+'\\s*(k)?\\s*(?:\\$|usd)'),
  vndRange:new RegExp('('+vnd+')\\s*(?:vnd|dong|d\\b|₫)?'+dash+'('+vnd+')'),
  vnd:new RegExp(cap+'('+vnd+')\\s*(?:vnd|dong|d\\b|₫)'),
};
const salaryWord = /luong|salary|thu nhap|compensation|remuneration|\bpay\b|tro cap|stipend|allowance|phu cap/;

/** A budget for training, meals, travel… is a benefit, not pay. A line that also names a salary is still read.
 * @param {unknown} value */
export function isPerk(value) {
  const text = fold(value), money = 'budget|allowance|stipend|fund|reimburse\\w*|credit|subsidy|support|ngan sach|kinh phi|ho tro|phu cap|tro cap';
  const topic = 'learning|training|education|courses?|conferences?|certifications?|books?|equipment|home.?office|wellness|wellbeing|fitness|gym|health|travel|transport\\w*|commut\\w*|parking|meals?|lunch|phone|internet|hoc tap|dao tao|khoa hoc|chung chi|hoi thao|thiet bi|laptop|suc khoe|du lich|di lai|xang xe|gui xe|an trua|com trua|dien thoai';
  return !/luong|salary|thu nhap|base pay|compensation/.test(text) && new RegExp(`\\b(?:${topic})\\b.{0,40}\\b(?:${money})\\b|\\b(?:${money})\\b.{0,40}\\b(?:${topic})\\b`).test(text);
}

/** Reads a salary only when the post states a number with a currency. Never estimates.
 * @param {unknown} value */
export function parseSalary(value) {
  for (const original of String(value ?? '').split(/\n/)) {
    const line = squeeze(original), text = fold(line);
    if (!/\d/.test(text) || (!salaryWord.test(text) && line.length > 70)) continue;
    if (/doanh thu|revenue|von dieu le|funding|thuong|bonus/.test(text) && !/luong|salary|thu nhap|tro cap/.test(text)) continue;
    if (isPerk(text)) continue;
    let m;
    if ((m = text.match(patterns.millionRange))) return salaryValue(amount(m[1])*1e6, amount(m[2])*1e6, 'VND', line);
    if ((m = text.match(patterns.million))) return oneSided(m[1], amount(m[2])*1e6, 'VND', line);
    if ((m = text.match(patterns.usdRange) || text.match(patterns.usdRangeAfter)))
      return salaryValue(amount(m[1])*(m[2]||m[4]?1000:1), amount(m[3])*(m[4]?1000:1), 'USD', line);
    if ((m = text.match(patterns.usd) || text.match(patterns.usdAfter))) return oneSided(m[1], amount(m[2])*(m[3]?1000:1), 'USD', line);
    if ((m = text.match(patterns.vndRange))) return salaryValue(amount(m[1]), amount(m[2]), 'VND', line);
    if ((m = text.match(patterns.vnd))) return oneSided(m[1], amount(m[2]), 'VND', line);
  }
  return null;
}
function periodOf(line) {
  const text = fold(line);
  return /\/ ?(?:year|yr|nam)|per year|per annum|annual|yearly|moi nam/.test(text) ? 'year' :
    /\/ ?(?:hour|hr|gio)|per hour|hourly|moi gio/.test(text) ? 'hour' :
    /\/ ?(?:month|thang)|per month|monthly|moi thang|hang thang/.test(text) ? 'month' : '';
}
export function salaryValue(min, max, currency, line='', period='') {
  if (![min,max].every(n=>Number.isFinite(n) && n >= 0) || (!min && !max) || (max && min > max)) return null;
  return {min:min||0, max:max||0, currency, period:period||periodOf(line), text:squeeze(line).slice(0,160)};
}
function oneSided(word, value, currency, line) {
  return /len|up|toi da/.test(word||'') ? salaryValue(0,value,currency,line) :
    word ? salaryValue(value,0,currency,line) : salaryValue(value,value,currency,line);
}

/** paid / unpaid / unknown. A meal or parking allowance does not make an internship paid.
 * @param {unknown} value */
export function parseAllowance(value, salary=null) {
  let evidence = '';
  for (const original of String(value ?? '').split(/\n|(?<=[.;])\s/)) {
    const text = fold(original);
    if (/khong (?:co |duoc |ho tro )*(?:luong|tro cap|phu cap)|\bunpaid\b|no (?:salary|allowance|stipend)|without pay/.test(text))
      return {state:'unpaid', text:squeeze(original).slice(0,160)};
    if (/an trua|com trua|gui xe|lunch|meal|parking|dien thoai|phone/.test(text)) continue;
    if (/tro cap|stipend|allowance|phu cap|luong/.test(text) && parseSalary(original))
      return {state:'paid', text:squeeze(original).slice(0,160)};
    if (/(?:co|duoc|nhan) (?:ho tro )?(?:tro cap|luong) (?:hang thang|thuc tap|moi thang)|monthly (?:allowance|stipend)|(?<!un)paid internship|thuc tap co luong/.test(text))
      evidence ||= squeeze(original).slice(0,160);
  }
  if (evidence || salary) return {state:'paid', text:evidence || salary.text || ''};
  return {state:'unknown', text:''};
}

/** The most demanding explicit minimum, or null if the post never states one.
 * @param {unknown} value */
export function parseExperience(value) {
  const found = [];
  const n = raw => Number(raw.replace(',','.'));
  for (const original of String(value ?? '').split(/\n|(?<=[.;!?])\s/)) {
    const text = fold(original), line = squeeze(original).slice(0,160);
    if (!/kinh nghiem|experience|\bexp\b|\byoe\b/.test(text)) continue;
    if (/chung toi|cong ty (?:co|voi|da)|we have|our (?:company|team|firm)|founded|thanh lap/.test(text)) continue;
    if (/khong (?:yeu cau|can) kinh nghiem|chua co kinh nghiem|no (?:prior )?experience (?:is )?(?:required|needed)|without experience/.test(text)) {
      found.push({min:0,max:0,text:line});
      continue;
    }
    const range = text.match(/(\d+(?:[.,]\d)?)\s*(?:-|–|—|den|to|~)\s*(\d+(?:[.,]\d)?)\+?\s*(?:nam|years?|yrs?|yoe)/);
    const one = text.match(/(\d+(?:[.,]\d)?)\s*\+?\s*(?:nam|years?|yrs?|yoe)/);
    const months = text.match(/(\d+)\s*\+?\s*(?:thang|months?)/);
    if (range && n(range[2]) <= 25) found.push({min:n(range[1]), max:n(range[2]), text:line});
    else if (one && n(one[1]) <= 25) {
      const upper = /duoi|less than|under|up to|toi da/.test(text);
      found.push({min:upper?0:n(one[1]), max:upper?n(one[1]):null, text:line});
    } else if (months) found.push({min:Math.round(Number(months[1])/12*100)/100, max:null, text:line});
  }
  return found.sort((a,b)=>b.min-a.min)[0] || null;
}

export function parseWorkMode(...values) {
  for (const value of values) {
    const text = fold(value);
    if (!text) continue;
    if (/hybrid|lam viec ket hop/.test(text)) return 'hybrid';
    if (/(?:khong|no|not) (?:ho tro |lam viec |support )?(?:remote|tu xa)/.test(text)) return 'onsite';
    if (/\bremote\b|tu xa|work from home|\bwfh\b|telecommut/.test(text)) return 'remote';
    if (/on-?site|tai van phong|in-office|at (?:the )?office/.test(text)) return 'onsite';
  }
  return 'unknown';
}

export function parseEmploymentType(title, text='') {
  const head = fold(title), body = fold(text);
  if (/\bintern(?:ship)?\b|thuc tap/.test(head)) return 'internship';
  if (/part.?time|ban thoi gian/.test(head)) return 'parttime';
  if (/contract|freelance|cong tac vien/.test(head)) return 'contract';
  if (/full.?time|toan thoi gian/.test(body)) return 'fulltime';
  if (/chuong trinh thuc tap|vi tri thuc tap|internship program/.test(body)) return 'internship';
  if (/part.?time|ban thoi gian/.test(body)) return 'parttime';
  return 'unknown';
}

const emailSource = '[a-z0-9][a-z0-9._%+-]{0,63}@(?:[a-z0-9-]{1,63}\\.)+[a-z]{2,24}';
export function findEmail(value) {
  const all = String(value ?? '').match(new RegExp(emailSource,'gi')) || [];
  return all.find(mail=>!/no-?reply|support@|privacy|legal@|sentry/i.test(mail)) || '';
}
export const validEmail = value => {
  const text = String(value ?? '').trim();
  return new RegExp('^'+emailSource+'$','i').test(text) ? text : '';
};

/** @type {[string,RegExp][]} */
const headings = [
  ['preferred', /^(?:nice to have|preferred|bonus|(?:it'?s )?a plus|good to have|plus(?:es| points?)?|uu tien|diem cong|loi the)\b|nice to have|preferred (?:qualifications|skills)|la (?:mot )?loi the|uu tien ung vien/],
  ['required', /yeu cau|requirement|qualification|must have|what (?:you(?:'ll|’ll)? (?:need|bring)|we(?:'re|’re)? look)|who you are|your (?:skills|profile|background)|tieu chi|ky nang|\bskills\b|ban can co|about you/],
  ['benefit', /quyen loi|phuc loi|benefit|che do|what we offer|perks|why (?:join|you)|dai ngo|luong thuong/],
  ['duty', /mo ta cong viec|job description|responsibilit|nhiem vu|trach nhiem|what you(?:'ll|’ll)? do|your role|cong viec chinh|key tasks|the role/],
  ['about', /ve chung toi|about (?:us|the company|the team)|gioi thieu|who we are|company description|cach thuc ung tuyen|how to apply|dia diem|\blocation\b|thoi gian lam viec|\bcontact\b|lien he|additional information/],
];
function headingOf(line) {
  const text = fold(line).replace(/^[\s#*•\-–\d.)(]+/,'').replace(/[*:\s]+$/,'');
  if (!text || text.length > 64 || /[.,;]\s/.test(text)) return '';
  return headings.find(([,pattern])=>pattern.test(text))?.[0] || '';
}

/** Splits a job post into lines tagged required / preferred / duty / benefit / about / body. */
export function sections(description) {
  let mode = 'body';
  const rows = [];
  for (const raw of String(description ?? '').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const bullet = /^[-•*+]\s/.test(line), heading = !bullet || /:$/.test(line) ? headingOf(line) : '';
    if (heading) {mode = heading; continue;}
    const text = fold(line);
    // "Requirements: Python, SQL" keeps its content on the heading line.
    const inline = line.match(/^([^:]{3,40}):\s+(.{3,})$/), inlineMode = inline ? headingOf(inline[1]) : '';
    const own = /nice to have|la (?:mot )?loi the|uu tien|preferred|\ba plus\b|diem cong/.test(text) ? 'preferred' :
      /bat buoc|\bmust\b|\brequired\b/.test(text) ? 'required' : '';
    rows.push({mode:own || inlineMode || mode, text:line});
  }
  return rows;
}
export const requirementsOf = description => sections(description).filter(row=>row.mode==='required'||row.mode==='preferred')
  .map(row=>row.text).join('\n').slice(0,6000);

/** A github.com link or an address is not a claim about a skill or a figure. */
export const withoutLinks = value => String(value ?? '').replace(/(?:https?:\/\/|www\.|\b(?:github|gitlab|linkedin)\.com\/)[^\s"<>]+|[^\s"<>@]+@[^\s"<>@]+\.\w+/gi,' ');
export function hashText(value) {
  let a = 0x811c9dc5, b = 0x1b873593;
  const text = String(value ?? '');
  for (let i=0;i<text.length;i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a^c,0x01000193);
    b = Math.imul(b^c,0x5bd1e995) ^ (b>>>13);
  }
  return (a>>>0).toString(36)+(b>>>0).toString(36);
}
