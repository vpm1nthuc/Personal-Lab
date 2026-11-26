import {defaultState, backupSnapshot} from './store.js';

export function publishableState(state, includePrivate = false) {
  const clean = backupSnapshot(state);
  if (includePrivate) return clean;
  const projects = clean.projects.filter(project => !project.private).map(project => ({
    id:project.id, name:project.name, description:project.description || '', category:project.category || 'Project',
    status:project.status, tech:project.tech, entryType:project.entryType, asset:project.asset,
    repo:project.repo || '', url:project.url || '', docs:project.docs || '', cover:project.cover || '',
    html:project.html || '', notes:'', next:'', updatedAt:project.updatedAt || ''
  }));
  return {...defaultState(projects),theme:clean.theme,githubUser:clean.githubUser,
    catalogRevision:clean.catalogRevision};
}

export function bakeHtml(template, data) {
  const marker=/<script id="lab-baked-data" type="application\/json">[^<]*<\/script>/;
  if (!marker.test(template)) throw Error('Bản tải về chưa đúng định dạng.');
  const json=JSON.stringify(data).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
  return template.replace(marker,()=>'<script id="lab-baked-data" type="application/json">'+json+'</script>');
}

export async function exportPortable(state, includePrivate) {
  let html=globalThis.__labTemplate;
  if (!html) {
    const response=await fetch('./portable/index.html');
    if (!response.ok) throw Error('Chưa tải được bản HTML đóng gói. Hãy thử lại.');
    html=await response.text();
  }
  const result=bakeHtml(html,publishableState(state,includePrivate));
  const url=URL.createObjectURL(new Blob([result],{type:'text/html;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;link.download='index.html';document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
