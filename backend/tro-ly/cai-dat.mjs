// Opens the setup page on this computer only. Keys go straight into the private folder; nothing is uploaded anywhere else.
import {execFile, spawn} from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {checkHome, home, repoRoot} from './core/home.mjs';
import {createSetup} from './core/setup.mjs';
import {askStop, running, start} from './core/watch.mjs';

process.chdir(repoRoot);checkHome();
const setup = createSetup(), pass = crypto.randomBytes(24).toString('base64url'), port = Number(process.env.LAB_SETUP_PORT || 4199), origin = `http://127.0.0.1:${port}`;
const shortcut = path.join(process.env.APPDATA || '', 'Microsoft/Windows/Start Menu/Programs/Startup/Personal Lab - Tro ly.lnk');
const state = () => ({...setup.state(), running: running(), auto: fs.existsSync(shortcut), folder: home});
const autostart = on => new Promise((done, fail) => execFile('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(repoRoot, 'backend/tro-ly/tu-chay.ps1'), ...(on ? [] : ['-Go'])], {windowsHide: true}, error => error ? fail(Error('Windows không cho tạo lối tắt: ' + error.message)) : done()));
const wait = ms => new Promise(done => setTimeout(done, ms));
const extra = {
  async on() {start();for (let i = 0; i < 100 && !running(); i++) await wait(300);if (!running()) throw Error('Trợ lý chưa chạy được. Mở file "2. Mo tro ly.cmd" để xem lỗi.');return 'Trợ lý đang chạy ở nền.';},
  async off() {askStop();return 'Trợ lý sẽ tắt sau việc hiện tại.';},
  async auto({value}) {await autostart(!!value);return value ? 'Trợ lý sẽ tự chạy khi bạn mở máy.' : 'Đã tắt tự chạy.';},
};

const send = (res, code, body, type = 'application/json; charset=utf-8') => {res.writeHead(code, {'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"});res.end(body);};
const page = name => fs.readFileSync(path.join(repoRoot, 'backend/tro-ly/trang-cai-dat', name), 'utf8');
http.createServer(async (req, res) => {
  // Other sites open in the same browser may knock on this port: the exact host and the one-time pass keep them out.
  if (req.headers.host !== `127.0.0.1:${port}`) return send(res, 403, '{}');
  const url = new URL(req.url, origin);
  if (req.method === 'GET' && url.pathname === '/') return send(res, 200, page('index.html'), 'text/html; charset=utf-8');
  if (req.method === 'GET' && url.pathname === '/trang.js') return send(res, 200, page('trang.js'), 'text/javascript; charset=utf-8');
  if (req.headers['x-lab-pass'] !== pass) return send(res, 403, JSON.stringify({error: 'Trang này đã cũ. Mở lại từ file "1. Cai dat.cmd".'}));
  try {
    if (req.method === 'GET' && url.pathname === '/state') return send(res, 200, JSON.stringify(state()));
    if (req.method === 'GET' && url.pathname === '/script') return send(res, 200, JSON.stringify({code: setup.script()}));
    if (req.method !== 'POST') return send(res, 404, '{}');
    let body = '';
    for await (const chunk of req) {body += chunk;if (body.length > 20000) return send(res, 413, '{}');}
    const step = url.pathname.slice(1), data = body ? JSON.parse(body) : {}, message = Object.hasOwn(extra, step) ? await extra[step](data) : await setup.run(step, data);
    send(res, 200, JSON.stringify({message, state: state()}));
  } catch (error) {send(res, 400, JSON.stringify({error: error.message, state: state()}));}
}).listen(port, '127.0.0.1', () => {
  const link = `${origin}/#${pass}`;
  console.log('Trang cài đặt đang mở trong trình duyệt. Đóng cửa sổ này khi làm xong.\nNếu trình duyệt không tự mở: ' + link);
  if (!process.env.LAB_SETUP_QUIET) spawn(process.platform === 'win32' ? 'explorer.exe' : 'xdg-open', [link], {detached: true, stdio: 'ignore'}).on('error', () => {}).unref();
}).on('error', error => {console.error(error.code === 'EADDRINUSE' ? 'Trang cài đặt đã mở ở cửa sổ khác. Đóng cửa sổ đó rồi mở lại.' : error.message);process.exitCode = 1;});
