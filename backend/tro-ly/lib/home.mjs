// Where the agent keeps private data. Nothing in this folder may ever live inside the public repository.
import fs from 'node:fs';
import path from 'node:path';

export const repoRoot = path.resolve(import.meta.dirname, '../../..');
export const home = path.resolve(process.env.LAB_AGENT_HOME || path.join(repoRoot, '../ung-tuyen/tro-ly'));

export const defaults = Object.freeze({
  nguong: 8,
  tuKhoa: ['ai automation', 'ai engineer', 'ai intern', 'thực tập ai', 'ai agent', 'chuyển đổi số'],
  // These two answer automated readers with a refusal, so they stay off. Use their job alert emails or the Lab bookmark instead.
  nguonTat: ['itviec', 'jobsgo'],
  toiDaTinDoc: 24,
  toiDaCham: 12,
  toiDaHoSo: 5,
  tranhCongTy: [],
  // Sending to an employer without a person looking first stays off unless the user turns it on.
  tuDongGui: false,
  toiDaTuGui: 2,
  // How often the assistant looks for jobs while the computer is on. It stays silent unless something is worth reading.
  quetMoiGio: 4,
  // Also ask a search engine once a day for public Facebook and LinkedIn posts (needs the free Gemini key).
  timWeb: true,
  thongKeTuan: true,
  thongKeThang: true,
  emailBaoCao: true,
  radar: true,
  ngachThuNhap: true,
  model: {cham: 'sonnet', viet: 'opus', soat: 'opus', radar: 'sonnet', ngach: 'sonnet', mail: 'haiku'},
});

const inside = (child, parent) => {
  const rel = path.relative(parent, child);
  return !rel || (!rel.startsWith('..') && !path.isAbsolute(rel));
};
/** @param {string} dir */
export function checkHome(dir = home) {
  if (inside(dir, repoRoot)) throw Error('Thư mục dữ liệu riêng không được nằm trong repo công khai: ' + dir);
  fs.mkdirSync(dir, {recursive: true});
  return dir;
}

export const file = (...parts) => path.join(home, ...parts);
export function readJson(name, fallback) {
  const full = path.isAbsolute(name) ? name : file(name);
  if (!fs.existsSync(full)) return fallback;
  return JSON.parse(fs.readFileSync(full, 'utf8'));
}
/** Writes beside the target first, so a crash never leaves half a file. */
export function writeJson(name, value) {
  const full = path.isAbsolute(name) ? name : file(name), temp = full + '.tmp';
  fs.mkdirSync(path.dirname(full), {recursive: true});
  fs.writeFileSync(temp, JSON.stringify(value, null, 2) + '\n');
  fs.renameSync(temp, full);
}

export function loadConfig() {
  const saved = readJson('cau-hinh.json', {});
  return {...defaults, ...saved, model: {...defaults.model, ...saved.model}};
}

export const alive = pid => {try {process.kill(pid, 0);return true;} catch (error) {return error.code === 'EPERM';}};
/** One run at a time. A lock whose program is gone, or that is older than three hours, belongs to a run that died. */
export function lock(now = Date.now()) {
  const full = file('dang-chay.lock');
  if (fs.existsSync(full) && now - fs.statSync(full).mtimeMs < 3 * 3600e3 && alive(Number(fs.readFileSync(full, 'utf8')) || process.pid)) throw Error('Trợ lý đang chạy ở cửa sổ khác.');
  fs.writeFileSync(full, String(process.pid));
  return () => fs.rmSync(full, {force: true});
}

export const today = (now = Date.now()) => new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short'}).format(now);
export const slug = value => String(value).normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
