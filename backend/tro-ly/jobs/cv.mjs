// One-page A4 CV in the layout the user already sends out.
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {repoRoot} from '../core/home.mjs';

const esc = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const titles = {vi: {exp: 'Kinh nghiệm', projects: 'Dự án', skills: 'Kỹ năng', edu: 'Học vấn', honors: 'Thành tích', demo: 'Bản dùng thử'}, en: {exp: 'Experience', projects: 'Projects', skills: 'Technical Skills', edu: 'Education', honors: 'Honors', demo: 'Live demo'}};
const css = '@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;padding:11mm 13mm 8mm;border-top:1.4mm solid #d92027;font:10.2pt/1.4 "Noto Serif",Cambria,Georgia,serif;color:#111}h1{font-size:23pt;line-height:1.2;margin:0 0 1mm}h2{font-size:12.5pt;margin:3mm 0 1mm;padding-top:2.6mm;border-top:.3mm solid #ddd;text-transform:uppercase}p{margin:0}ul{margin:.4mm 0 0;padding-left:4mm}li{margin:.3mm 0}a{color:inherit}.r{display:flex;justify-content:space-between;gap:5mm}.r span{white-space:nowrap}.i{margin-bottom:1.9mm}.c span{margin-right:4mm}.k{margin-bottom:.8mm}.n{white-space:nowrap}';

export function cvPage(pack, profile, lang) {
  const t = titles[lang], me = profile.nguoi, job = profile.kinhNghiem[0], bullets = items => `<ul>${items.map(item => `<li>${esc(item.text)}</li>`).join('')}</ul>`;
  const show = url => url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  return `<!DOCTYPE html><html lang="${lang}"><meta charset="utf-8"><title>${esc(me.ten)} - CV</title><style>${css}</style>
<h1>${esc(me.ten)}</h1><p>${esc(pack.headline)}</p><p class="c"><span>${esc(me.thanhPho[lang])}</span><span><a href="mailto:${esc(me.email)}">${esc(me.email)}</a></span><span><a href="tel:${esc(me.dienThoai.replace(/\s/g, ''))}">${esc(me.dienThoai)}</a></span><span><a href="${esc(me.github)}">${esc(show(me.github))}</a></span><span><a href="${esc(me.linkedin)}">LinkedIn</a></span></p>
<h2>${t.exp}</h2><div class="r"><b>${esc(job.congTy[lang])}</b><span>${esc(job.noi[lang])}</span></div><div class="r"><span>${esc(job.viTri[lang])}</span><span>${esc(job.thoiGian[lang])}</span></div>${bullets(pack.experience)}
<h2>${t.projects}</h2>${pack.projects.map(project => {const item = profile.duAn.find(row => row.id === project.id);return `<div class="i"><div class="r"><span><b>${esc(item.ten[lang])}</b>${item.demo ? ` · <a href="${esc(item.demo)}">${t.demo}</a>` : ''}</span><span>${esc(item.nam)}</span></div><p>${esc(item.congNghe)} · <a class="n" href="https://github.com/${esc(item.repo)}">github.com/${esc(item.repo)}</a></p>${bullets(project.bullets)}</div>`;}).join('')}
<h2>${t.skills}</h2>${pack.skills.map(group => `<p class="k"><b>${esc(group.group)}:</b> ${esc(group.items.join(', '))}</p>`).join('')}
<h2>${t.edu}</h2><div class="r"><b>${esc(profile.hocVan.truong[lang])}</b><span>${esc(profile.hocVan.totNghiep[lang])}</span></div><p>${esc(profile.hocVan.bang[lang])}</p>
<h2>${esc(t.honors)}</h2><p>${esc(profile.thanhTich[lang])}</p></html>`;
}

/** The writer puts the most relevant line first, so an overfull page loses its last line in the longest list. */
export function trimOnce(pack) {
  const lists = [{items: pack.experience, min: 4}, ...pack.projects.map((project, i) => ({items: project.bullets, min: i ? 1 : 2}))].filter(row => row.items.length > row.min);
  if (lists.length) {lists.sort((a, b) => b.items.length - a.items.length)[0].items.pop();return true;}
  if (pack.projects.length > 2) {pack.projects.pop();return true;}
  return false;
}

const limit = 294;
export async function renderCv(pack, profile, lang, target, screenshot = '') {
  const {chromium} = await import(pathToFileURL(path.join(repoRoot, 'scripts/browser.mjs')).href);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport: {width: 794, height: 1123}, deviceScaleFactor: 1.5}), copy = structuredClone(pack);
    let height = 0, cut = 0;
    for (;;) {
      await page.setContent(cvPage(copy, profile, lang));
      await page.evaluate(() => document.fonts.ready);
      height = await page.evaluate(() => {document.body.style.width = '210mm';return document.body.scrollHeight * 25.4 / 96;});
      if (height < limit) break;
      if (!trimOnce(copy)) throw Error('CV không gọn được trong một trang.');
      cut++;
    }
    await page.pdf({path: target, preferCSSPageSize: true, printBackground: true});
    if (screenshot) await page.screenshot({path: screenshot, fullPage: true});
    return {height: Math.round(height), cut, pack: copy};
  } finally {await browser.close();}
}
