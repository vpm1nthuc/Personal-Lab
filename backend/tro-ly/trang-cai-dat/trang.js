/* Setup page. The one-time pass comes in the address after #, which browsers never send to a server. */
const pass = location.hash.slice(1) || sessionStorage.getItem('pass') || '';
sessionStorage.setItem('pass', pass);history.replaceState(null, '', '/');
const $ = selector => document.querySelector(selector);
let now = {};
async function call(path, body) {
  const reply = await fetch(path, {method: body ? 'POST' : 'GET', headers: {'x-lab-pass': pass}, body: body ? JSON.stringify(body) : undefined}).catch(() => {throw Error('Trang cài đặt đã tắt. Mở lại file "1. Cai dat.cmd".');});
  const data = await reply.json();
  if (data.state) paint(data.state);
  if (!reply.ok) throw Error(data.error || 'Chưa làm được.');
  return data;
}
function tell(id, text, bad = false) {const box = $('#' + id + ' .say');box.textContent = text;box.dataset.bad = String(bad);}
function paint(state) {
  now = state;
  const mark = (id, done, text) => {$('#' + id).dataset.done = String(done);$('#' + id + ' h2 span').textContent = text;};
  mark('gemini', state.gemini, state.gemini ? 'Đã có' : 'Chưa có');mark('groq', state.groq, state.groq ? 'Đã có' : 'Nên có');
  mark('telegram', state.chat, state.chat ? 'Đã nối @' + state.bot : state.telegram ? 'Chờ bấm Start' : 'Chưa nối');
  mark('hub', state.hub, state.hub ? 'Đã nối' : 'Chưa nối');mark('run', state.running, state.running ? 'Đang chạy' : 'Đang tắt');
  $('#open-bot').hidden = !state.start;if (state.start) $('#open-bot').href = state.start;
  $('#power').textContent = state.running ? 'Tắt trợ lý' : 'Chạy trợ lý';$('#auto').textContent = state.auto ? 'Tắt tự chạy khi mở máy' : 'Tự chạy khi mở máy';$('#folder').textContent = state.folder;
}
async function press(button, id, work) {
  button.disabled = true;tell(id, 'Đang làm…');
  try {tell(id, await work());} catch (error) {tell(id, error.message, true);} finally {button.disabled = false;}
}
let waiting = 0;
/** After the token is saved, wait for the user to press Start in Telegram. */
function listen() {
  clearInterval(waiting);let left = 100;
  waiting = setInterval(async () => {
    if (!left-- || now.chat) {clearInterval(waiting);return;}
    try {const {message} = await call('/chat', {});if (message) {clearInterval(waiting);tell('telegram', message);}} catch (error) {clearInterval(waiting);tell('telegram', error.message, true);}
  }, 3000);
}
for (const button of document.querySelectorAll('[data-step]')) button.addEventListener('click', () => press(button, button.dataset.step, async () => {
  const input = button.parentElement.querySelector('input'), {message} = await call('/' + button.dataset.step, {value: input.value});
  if (button.dataset.step !== 'hub') input.value = '';
  if (button.dataset.step === 'telegram') listen();
  return message;
}));
$('#copy').addEventListener('click', event => press(event.currentTarget, 'hub', async () => {const {code} = await call('/script');await navigator.clipboard.writeText(code);return 'Đã chép mã. Mở Apps Script và dán vào.';}));
$('#power').addEventListener('click', event => press(event.currentTarget, 'run', async () => (await call(now.running ? '/off' : '/on', {})).message));
$('#auto').addEventListener('click', event => press(event.currentTarget, 'run', async () => (await call('/auto', {value: !now.auto})).message));
setInterval(() => {if (document.visibilityState === 'visible') call('/state').then(paint).catch(() => {});}, 5000);
call('/state').then(paint).catch(error => tell('gemini', error.message, true));
