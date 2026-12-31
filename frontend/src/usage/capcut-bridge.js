const projectId = 'capcut-revenue-engine';
const maxBytes = 1_048_576;
const fields = ['title','objective','criteria','priority'];
const keys = ['externalKey','title','detail','priority','acceptance','dependencyKeys','updatedAt'];
const priorities = {P0:3,P1:2,P2:1};
const taskKey = value => typeof value === 'string' && /^capcut:[\w:-]{1,110}$/.test(value);
const plain = value => typeof value === 'object' && value !== null && !Array.isArray(value);
const time = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value) &&
  Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : '';
const line = (value,limit) => typeof value === 'string' && value.trim() && value.trim().length <= limit ? value.trim() : '';
const exactKeys = (object, allowed) => Object.keys(object).length === allowed.length && allowed.every(key => Object.hasOwn(object,key));
const taskId = externalKey => 'capcut-engine:' + externalKey;

export function parseCapCutExport(source) {
  if (typeof source !== 'string' || new TextEncoder().encode(source).length > maxBytes)
    throw Error('Tệp CapCut phải là JSON dưới hoặc bằng 1 MiB.');
  const payload = JSON.parse(source);
  if (!plain(payload) || !exactKeys(payload,['schemaVersion','source','generatedAt','tasks']) || payload.schemaVersion !== 1 ||
      payload.source !== 'capcut-engine' || !time(payload.generatedAt) || !Array.isArray(payload.tasks) || payload.tasks.length > 100)
    throw Error('Chọn tệp tác vụ CapCut Revenue Engine v1 đã xuất từ Đề xuất.');
  const duplicates = new Set();
  const seen = new Set();
  for (const row of payload.tasks) {
    if (!taskKey(row?.externalKey)) continue;
    if (seen.has(row.externalKey)) duplicates.add(row.externalKey);
    seen.add(row.externalKey);
  }
  return payload.tasks.map((row,index) => {
    const key = taskKey(row?.externalKey) ? row.externalKey : '';
    const label = key ? line(row.title,240) || key : 'Dòng ' + (index + 1);
    const invalid = message => ({index,key,label,error:message});
    if (!key || !plain(row) || !exactKeys(row,keys)) return invalid('Các trường không khớp hợp đồng tác vụ CapCut.');
    if (duplicates.has(key)) return invalid('Mã tác vụ xuất hiện nhiều lần.');
    const detail = line(row.detail,4000);
    const title = line(row.title,240);
    const acceptance = line(row.acceptance,4000);
    const at = time(row.updatedAt);
    if (!title || !detail || !acceptance || !at || !Object.hasOwn(priorities,row.priority))
      return invalid('Thiếu tiêu đề, mô tả, ưu tiên, tiêu chí hoặc thời điểm hợp lệ.');
    const deps = row.dependencyKeys;
    if (!Array.isArray(deps) || deps.length > 50 || deps.some(dep => !taskKey(dep) || dep === key) || new Set(deps).size !== deps.length)
      return invalid('Phụ thuộc sai định dạng, trùng lặp hoặc trỏ đến chính tác vụ.');
    return {index,key,label,at,dependencyKeys:[...deps].sort(),
      upstream:{title,objective:detail,criteria:acceptance,priority:priorities[row.priority]}};
  });
}

export function normalizeCapCutLink(value) {
  if (!plain(value) || !taskKey(value.key) || !time(value.at) || !plain(value.upstream)) return undefined;
  const {title,objective,criteria,priority} = value.upstream;
  if (!line(title,240) || !line(objective,4000) || !line(criteria,4000) || !Object.values(priorities).includes(priority)) return undefined;
  const deps = value.dependencyKeys;
  if (!Array.isArray(deps) || deps.length > 50 || deps.some(dep => !taskKey(dep) || dep === value.key) ||
      new Set(deps).size !== deps.length) return undefined;
  return {key:value.key,at:time(value.at),dependencyKeys:[...deps].sort(),upstream:{title,objective,criteria,priority}};
}

function revisionFor(task,row) {
  const prior = task.capcutBridge;
  if (row.at < prior.at) return {status:'older',message:'Đã có bản mới hơn trong Lab.'};
  if (row.at === prior.at) {
    const same = fields.every(name => prior.upstream[name] === row.upstream[name]) &&
      JSON.stringify(prior.dependencyKeys) === JSON.stringify(row.dependencyKeys);
    return same ? {status:'same',message:'Đã nhập bản này.'} : {status:'blocked',message:'Cùng thời điểm cập nhật nhưng nội dung khác nhau.'};
  }
  const upstreamChanges = fields.filter(name => prior.upstream[name] !== row.upstream[name]);
  const safe = upstreamChanges.filter(name => task[name] === prior.upstream[name]);
  const preserved = upstreamChanges.filter(name => !safe.includes(name));
  if (JSON.stringify(prior.dependencyKeys) !== JSON.stringify(row.dependencyKeys)) preserved.push('dependencies');
  return {status:'update',safe,preserved,message:'Áp dụng thay đổi từ nguồn và giữ chỉnh sửa trong Lab.'};
}

export function planCapCutImport(usage, rows, selectedKeys) {
  const selected = new Set(selectedKeys ?? rows.filter(row => !row.error).map(row => row.key));
  const previous = new Map();
  const ambiguous = new Set();
  const used = new Set();
  for (const task of usage.tasks) {
    used.add(task.id);
    const key = task.capcutBridge?.key;
    if (!key) continue;
    if (previous.has(key)) ambiguous.add(key);
    previous.set(key,task);
  }
  const byKey = new Map(rows.filter(row => !row.error).map(row => [row.key,row]));
  const checked = new Map();
  const inspect = (key, visiting) => {
    if (ambiguous.has(key)) return 'Có nhiều tác vụ Lab cùng mã CapCut.';
    if (previous.has(key)) return '';
    if (visiting.has(key)) return 'Phụ thuộc tạo vòng lặp.';
    if (checked.has(key)) return checked.get(key);
    const row = byKey.get(key);
    if (!row || !selected.has(key)) return 'Thiếu tác vụ phụ thuộc ' + key + '.';
    if (used.has(taskId(key))) return 'ID này đã được một tác vụ khác sử dụng.';
    const trail = new Set([...visiting,key]);
    for (const dependency of row.dependencyKeys) {
      const error = inspect(dependency,trail);
      if (error) {
        checked.set(key,error);
        return error;
      }
    }
    checked.set(key,'');
    return '';
  };
  const plan = rows.map(row => {
    if (row.error) return {...row,status:'blocked',message:row.error};
    if (!selected.has(row.key)) return {...row,status:'skipped'};
    const error = inspect(row.key,new Set());
    if (error) return {...row,status:'blocked',message:error};
    const old = previous.get(row.key);
    return old ? {...row,id:old.id,...revisionFor(old,row)}
      : {...row,id:taskId(row.key),status:'add',message:'Tạo tác vụ BACKLOG.'};
  });
  if (plan.some(row => row.status==='blocked' && !row.error && selected.has(row.key))) return {plan,changed:0,usage};
  const additions = plan.filter(row => row.status === 'add');
  const updates = plan.filter(row => row.status === 'update');
  const changed = additions.length + updates.length;
  if (!changed) return {plan,changed,usage};
  if (usage.tasks.length + additions.length > 1500) throw Error('AI Usage đã đạt giới hạn số tác vụ.');
  const addProject = additions.length && !usage.projects.some(project => project.id === projectId);
  if (addProject && usage.projects.length >= 500) throw Error('AI Usage đã đạt giới hạn số dự án.');
  const metadata = row => ({key:row.key,at:row.at,dependencyKeys:row.dependencyKeys,upstream:row.upstream});
  const updateMap = new Map(updates.map(row => [row.id,row]));
  const projects = addProject ? [...usage.projects,{id:projectId,name:'CapCut Revenue Engine'}] : usage.projects;
  const tasks = usage.tasks.map(task => {
    const row = updateMap.get(task.id);
    if (!row) return task;
    const updates = Object.fromEntries(row.safe.map(field => [field,row.upstream[field]]));
    return {...task,...updates,capcutBridge:metadata(row)};
  });
  for (const row of additions) tasks.push({
    ...row.upstream,id:row.id,projectId,status:'BACKLOG',created:row.at,updated:row.at,
    capcutBridge:metadata(row),dependencies:row.dependencyKeys.map(key => previous.get(key)?.id ?? taskId(key))
  });
  return {plan,changed,usage:{...usage,projects,tasks}};
}
