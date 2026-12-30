// Connects the agent's folder to the pages: reads results, records decisions and interests, hands sent files to the Career tracker.
import {allowed, applyDecisions, canLink, keep, normalizeLab, openFile, pickFolder, readFolder, recall, writeDecisions} from './agent-link.js';
import {assistantView, digestPanel, incomePanel, interestPanel, todayStrip, voteButtons} from './agent-view.js';
import {dayAt, normalizeSchedule} from '../workspace/calendar.js';
import {reportPage} from './report-view.js';
import {rankNews, vote, normalizeRadar} from './radar.js';
import {makeId} from '../app/store.js';

/** @param {{state:()=>any, save:()=>boolean, active:()=>string, render:()=>void, notify:(text:string)=>void, track:(item:any)=>void, startIdea:(idea:any)=>void, stories:()=>any[]}} app */
export function createAgent(app) {
  let period = 'week', folder = null, status = 'none', lab = null, decisions = {}, error = '', lastRead = 0;
  const radar = () => app.state().radar, today = () => dayAt(), view = () => lab && applyDecisions(lab, decisions);
  const digest = () => lab?.radar || null;
  const planned = () => new Set(app.state().tasks.map(task => task.title.replace(/^Học: /, '')));
  const show = () => {if (['career', 'radar', 'repos', 'income', 'workspace'].includes(app.active()) && !document.querySelector('#modal[open]')) app.render();};
  const need = key => {const item = [...lab?.ready || [], ...lab?.near || [], ...lab?.sent || []].find(row => row.key === key);if (!item) throw Error('Hồ sơ này không còn trong lần chạy mới nhất.');return item;};

  async function read() {
    lab = await readFolder(folder);status = 'linked';error = '';lastRead = Date.now();
    await keep('lab', lab).catch(() => {});
  }
  async function restore() {
    try {
      [folder, lab, decisions] = [await recall('folder') || null, await recall('lab') || null, await recall('decisions') || {}];
      if (folder) {if (await allowed(folder)) await read();else status = 'locked';}
      else if (lab) status = 'copy';
    } catch (problem) {error = problem.message;}
    show();
  }
  /** Decisions are kept in this browser first, so nothing is lost when the folder is closed. */
  async function record(key, decision) {
    decisions = {...decisions, [key]: {decision, at: new Date().toISOString()}};
    await keep('decisions', decisions);await pushOut();
  }
  async function pushOut() {
    if (!folder || status !== 'linked') return;
    try {await writeDecisions(folder, decisions, radar());} catch (problem) {app.notify('Đã nhớ trên trình duyệt nhưng chưa ghi được vào thư mục trợ lý. ' + problem.message);}
  }
  function setRadar(next) {
    const state = app.state(), before = state.radar;
    state.radar = next;
    if (!app.save()) {state.radar = before;return;}
    app.render();void pushOut();
  }
  const copy = (value, done) => navigator.clipboard.writeText(value).then(() => app.notify(done), () => {throw Error('Trình duyệt chặn sao chép. Mở phần xem thư và chép thủ công.');});

  const actions = {
    async link() {
      folder = await pickFolder();await read();await keep('folder', folder);await pushOut();app.render();app.notify('Đã nối với trợ lý.');
    },
    async unlock() {
      if (!await allowed(folder, true)) throw Error('Chưa được phép đọc thư mục.');
      await read();await pushOut();app.render();
    },
    async reload() {if (status === 'linked') await read();app.render();app.notify(status === 'linked' ? 'Đã đọc kết quả mới nhất.' : 'Chọn thư mục của trợ lý để đọc kết quả mới.');},
    async openCv(target) {
      if (status !== 'linked') throw Error('Chọn thư mục của trợ lý để mở CV.');
      // The tab must open inside the click, before any waiting.
      const tab = window.open('', '_blank');
      try {
        const file = await openFile(folder, need(target.dataset.key).cv), href = URL.createObjectURL(new Blob([file], {type: 'application/pdf'}));
        if (tab) tab.location.href = href;else window.location.assign(href);
        setTimeout(() => URL.revokeObjectURL(href), 600000);
      } catch (problem) {tab?.close();throw problem;}
    },
    copyLetter: target => {const item = need(target.dataset.key);return copy(item.letter, 'Đã chép thư.');},
    copyZalo: target => copy(need(target.dataset.key).zalo, 'Đã chép. Dán vào Zalo và gửi kèm file CV.'),
    async sent(target) {
      const item = need(target.dataset.key);
      if (!window.confirm(`Ghi nhận bạn đã nộp hồ sơ ${item.title} cho ${item.company}?`)) return;
      app.track(item);await record(item.key, 'sent');app.render();app.notify('Đã ghi vào mục Theo dõi, nhắc hỏi lại sau 7 ngày.');
    },
    async skip(target) {const item = need(target.dataset.key);await record(item.key, 'skipped');app.render();app.notify('Đã bỏ qua. Nháp trong Gmail (nếu có) vẫn còn, bạn xóa khi cần.');},
    async undo(target) {
      const {[target.dataset.key]: gone, ...rest} = decisions;
      if (!gone) return;
      decisions = {...rest, [target.dataset.key]: {decision: '', at: new Date().toISOString()}};
      await keep('decisions', decisions);await pushOut();app.render();
    },
    vote(target) {
      const story = digest()?.items.find(item => item.url === target.dataset.url) || app.stories().find(item => item.url === target.dataset.url);
      if (story) setRadar(vote(radar(), story, Number(target.dataset.value)));
    },
    topic(target) {
      const now = radar().interests[target.dataset.id] || 0, {[target.dataset.id]: _old, ...rest} = radar().interests;
      setRadar(normalizeRadar({...radar(), interests: now ? rest : {...rest, [target.dataset.id]: 3}}));
    },
    idea(target) {const item = lab?.income?.ideas[Number(target.dataset.index)];if (item) app.startIdea(item);},
    period(target) {period = target.dataset.id;app.render();},
    learn(target) {
      const item = digest()?.learn[Number(target.dataset.index)], state = app.state();
      if (!item || planned().has(item.topic)) return;
      state.tasks = [{id: makeId(), title: 'Học: ' + item.topic, detail: [item.why, 'Bước đầu: ' + item.firstStep, item.url].filter(Boolean).join('\n'), stage: 'todo', ...(item.url ? {sourceUrl: item.url} : {}), schedule: normalizeSchedule()}, ...state.tasks];
      app.save();app.render();app.notify('Đã thêm vào Workspace.');
    },
  };
  const guard = async work => {try {await work();} catch (problem) {if (problem?.name !== 'AbortError') {error = problem.message;app.notify(problem.message);show();}}};
  document.addEventListener('change', event => {
    const input = /** @type {HTMLInputElement} */(event.target);
    if (!input.matches?.('[data-agent-file]') || !input.files?.[0]) return;
    void guard(async () => {
      const file = input.files[0];
      if (file.size > 8e6) throw Error('File lớn hơn 8 MB, không phải lab.json.');
      lab = normalizeLab(JSON.parse(await file.text()));status = 'copy';error = '';await keep('lab', lab);app.render();
    });
  });
  // The agent may have finished while this tab was in the background.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && status === 'linked' && Date.now() - lastRead > 60e3 && !document.activeElement?.matches('input,textarea,select')) void guard(async () => {await read();show();});
  });

  return {
    start() {void restore();},
    assistant: () => assistantView(view(), {status, canLink: canLink(), linked: status === 'linked', error, today: today()}),
    digest: loading => digestPanel(digest(), radar(), {today: today(), planned: planned(), loading, picks: rankNews(app.stories(), radar().interests).slice(0, 5)}),
    interests: () => interestPanel(radar()), votes: story => voteButtons(radar(), story),
    income: () => incomePanel(lab?.income), report: () => reportPage(lab?.reports, period),
    strip: () => todayStrip(view(), digest(), today()), waiting: () => view()?.ready.length || 0,
    handle: (command, target) => {if (Object.hasOwn(actions, command)) void guard(() => actions[command](target));},
  };
}
