import {parseCapCutExport, planCapCutImport} from './capcut-bridge.js';
import {esc} from '../app/ui.js';

const addressKey = 'lab-capcut-engine-url';
const defaultAddress = 'http://127.0.0.1:8765';
const choices = new Set(['add','update']);
const labels = {add:'Tạo mới',update:'Cập nhật',same:'Đã nhập',older:'Bản cũ',blocked:'Cần đối chiếu',skipped:'Bỏ qua'};
const names = {title:'tiêu đề',objective:'mô tả',criteria:'tiêu chí',priority:'ưu tiên',dependencies:'phụ thuộc'};

export function capcutAddress(value) {
  if (typeof value !== 'string' || value.length > 512) return '';
  let url;
  try { url = new URL(value.trim()); } catch { return ''; }
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) return '';
  const loopback = ['127.0.0.1','localhost','[::1]'].includes(url.hostname);
  return url.protocol === 'https:' || (url.protocol === 'http:' && loopback) ? url.origin : '';
}

export function createCapCutBridge(api) {
  let rows = [];
  const address = () => {
    try { return capcutAddress(localStorage.getItem(addressKey)) || defaultAddress; }
    catch { return defaultAddress; }
  };
  const open = () => api.form('Nhập tác vụ CapCut', `<p>Mở Đề xuất trong engine rồi chọn Xuất việc đã duyệt. Chọn tệp để xem trước từng tác vụ.</p>
    <label class="form-field"><span>Tệp tác vụ CapCut JSON</span><input type="file" name="file" accept=".json,application/json" required></label>`,
  'capcut-file-form','Xem trước');
  const changes = row => [
    row.safe?.length && 'Cập nhật ' + row.safe.map(key => names[key]).join(', '),
    row.preserved?.length && 'Giữ ' + row.preserved.map(key => names[key]).join(', ')
  ].filter(Boolean).join(' · ');
  const describe = row => `<strong>${esc(row.label)}</strong> <span class="tag">${esc(labels[row.status])}</span>
    <p>${esc(row.message)}${changes(row) ? ' ' + esc(changes(row)) : ''}</p>
    ${row.upstream ? `<details><summary>Nội dung nguồn</summary><p>${esc(row.upstream.objective)}</p>
      <p>Tiêu chí · ${esc(row.upstream.criteria)}</p>
      ${row.dependencyKeys.length ? `<p>Phụ thuộc · ${esc(row.dependencyKeys.join(', '))}</p>` : ''}</details>` : ''}`;
  function preview(usage, warning = '') {
    const {plan} = planCapCutImport(usage,rows);
    const body = plan.map(row => `<div class="source-row"><div>${describe(row)}</div>
      ${choices.has(row.status) ? `<label class="inbox-check"><input type="checkbox" name="task" value="${esc(row.key)}" checked>
        <span>Chọn nhập ${esc(row.label)}</span></label>` : ''}</div>`).join('');
    if (!plan.some(row => choices.has(row.status))) {
      api.form('Xem trước tác vụ CapCut',body || '<p>Tệp chưa có tác vụ đã duyệt.</p>','capcut-empty-form','Đóng');
      return;
    }
    api.form('Xem trước tác vụ CapCut',`${warning ? `<p role="alert" class="notice">${esc(warning)}</p>` : ''}
      <p>Chọn các dòng muốn nhập. Các việc mới vào BACKLOG trong AI Usage.</p>${body}`,
      'capcut-apply-form','Nhập mục đã chọn');
  }
  const handle = action => {
    if (action === 'import') return open();
    if (action === 'settings') return api.form('Địa chỉ engine CapCut',
      `<p>Dùng địa chỉ engine trên máy này hoặc HTTPS riêng đã cấu hình cho iPhone.</p>
      <label class="form-field"><span>Địa chỉ engine</span><input name="url" type="url" value="${esc(address())}" required></label>`,
      'capcut-address-form');
  };
  async function submit(form) {
    const data = new FormData(form);
    const submit = form.querySelector('button[type=submit]');
    form.querySelector('[data-capcut-error]')?.remove();
    submit.disabled = true;
    try {
      switch (form.id) {
        case 'capcut-address-form': {
          const value = capcutAddress(data.get('url'));
          if (!value) throw Error('Dùng HTTPS hoặc HTTP trên localhost, chỉ nhập phần địa chỉ và cổng.');
          localStorage.setItem(addressKey,value);
          api.close();
          api.render();
          api.notify('Đã lưu địa chỉ engine trên trình duyệt này.');
          break;
        }
        case 'capcut-file-form': {
          const file = data.get('file');
          if (!file?.size || file.size > 1_048_576) throw Error('Chọn tệp JSON tối đa 1 MiB.');
          const text = await file.text();
          if (!form.isConnected) break;
          rows = parseCapCutExport(text);
          preview(api.usage());
          break;
        }
        case 'capcut-apply-form': {
          const selected = data.getAll('task');
          if (!selected.length) throw Error('Chọn ít nhất một tác vụ.');
          const result = api.apply(usage => planCapCutImport(usage,rows,selected));
          if (!result.changed && result.plan.some(row => row.status === 'blocked' && selected.includes(row.key))) {
            preview(api.usage(),'Có phụ thuộc chưa chọn hoặc xung đột. Xem lại các dòng trước khi nhập.');
            return;
          }
          api.close();
          api.render();
          api.notify(result.changed ? 'Đã nhập ' + result.changed + ' tác vụ CapCut vào AI Usage.' : 'Danh sách đã được nhập.');
          break;
        }
        case 'capcut-empty-form': api.close(); break;
      }
    } catch (error) {
      const message = document.createElement('p');
      message.setAttribute('role','alert');
      message.className = 'notice';
      message.dataset.capcutError = '';
      message.textContent = error instanceof SyntaxError ? 'Tệp CapCut không đọc được dưới dạng JSON.' : error.message;
      form.querySelector('.modal-body').prepend(message);
    } finally { submit.disabled = false; }
  }
  const panel = () => `<section class="panel"><div class="panel-head"><h2>CapCut Revenue Engine</h2></div>
    <p>Mở engine cục bộ để chuẩn bị gói và theo dõi video. Nhập việc đã duyệt vào AI Usage khi cần.</p>
    <div class="button-line">
      <a class="btn btn-primary" href="${esc(address())}" target="_blank" rel="noopener noreferrer">Mở engine CapCut</a>
      <button type="button" class="btn btn-quiet" data-action="capcut:import">Nhập tác vụ CapCut</button>
      <button type="button" class="btn btn-quiet" data-action="capcut:settings">Địa chỉ engine</button>
      <a class="text-link" href="#/usage?view=workflow">Workflow Center</a>
    </div></section>`;
  return {handle,submit,panel};
}
