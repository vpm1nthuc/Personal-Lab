import {cleanLink} from './core.js';
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const button=(label,action,extra='')=>`<button class="btn btn-quiet" type="button" data-action="${action}" ${extra}>${label}</button>`;
export const link=(url,label)=>cleanLink(url)?`<a class="text-link" target="_blank" rel="noopener noreferrer" href="${esc(cleanLink(url))}">${esc(label)}</a>`:'';
export const money=v=>Number(v||0).toLocaleString('vi-VN')+' ₫';
export const attrs=id=>`data-id="${esc(id)}"`;
