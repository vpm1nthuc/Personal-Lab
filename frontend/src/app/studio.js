import {assetUrl} from './assets.js';
import {esc} from './ui.js';
import {coverPathFor, isGame} from './catalog.js';
import {stale, statusNames} from './core.js';
import {claudeLinks} from './claude.js';

export function studioIcon(id, size = 18) {
  return `<svg class="studio-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><use href="${globalThis.__labAsset ? '' : './assets/studio/lucide.svg'}#${id}"></use></svg>`;
}

const plusProject = `<button class="btn btn-hero-secondary" type="button" data-action="addProject" aria-label="Thêm dự án">${studioIcon('plus',17)}Thêm dự án</button>`;

const wordmark = `<a class="brand" href="#/repos" aria-label="Personal AI Lab, trang chủ"><span class="studio-brand-mark" aria-hidden="true"><svg viewBox="0 0 30 30" width="28" height="28" fill="none"><path d="M6 21.4v-10L14.9 20l8.9-8.6v10" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/><path d="m13.6 8.5 1.4-2.4 1.4 2.4" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg></span><b>Personal AI Lab<span class="brand-period">.</span></b></a>`;
const routeNames = {repos:'Dự án & trò chơi', radar:'Tech Radar', income:'AI Income', workspace:'Workspace', groups:'Hộp thư nhóm',usage:'AI Usage & Workflow',career:'Career Lab'};
const mobileNames = {repos:'Dự án',radar:'Radar',income:'Thu nhập',workspace:'Workspace',groups:'Hộp thư',career:'Việc làm'};

function navigation(tabs, active) {
  return tabs.map(([id, label]) => `<a href="#/${esc(id)}" class="nav-item${active === id ? ' selected' : ''}" aria-label="${esc(id === 'groups' ? 'Hộp thư nhóm' : label)}"${active === id ? ' aria-current="page"' : ''}>
    <span class="nav-icon">${studioIcon(id, 20)}</span><span class="nav-full">${esc(routeNames[id] || label)}</span><span class="nav-short" aria-hidden="true">${esc(mobileNames[id] || label)}</span>
  </a>`).join('');
}

export function studioShell(tabs, active, state, body, overlay = '') {
  const label = routeNames[active] || 'Personal AI Lab';
  const dark = state.theme === 'dark';
  return `<div class="layout studio-shell"><a class="studio-skip" href="#main">Đi đến nội dung</a>
    <aside class="sidebar">${wordmark}<nav aria-label="Điều hướng">${navigation(tabs, active === 'usage' ? 'workspace' : active)}</nav>
       <div class="side-footer"><a class="studio-byline" href="https://github.com/vpm1nthuc" target="_blank" rel="noopener noreferrer"><span class="studio-avatar" aria-hidden="true">MT</span><span><strong>Minh Thức</strong><small>@vpm1nthuc</small></span>${studioIcon('out',15)}</a></div>
    </aside>
    <div class="main-shell"><header class="topbar"><div class="mobile-wordmark">${wordmark}</div>
      <div class="studio-breadcrumb"><span>Phòng Lab</span>${studioIcon('chevron',14)}<strong>${esc(label)}</strong></div>
      <div class="top-actions"><button class="icon-btn studio-theme" type="button" data-action="theme" aria-label="Đổi giao diện" title="${dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}">${studioIcon(dark ? 'sun' : 'moon',19)}</button>
      <a class="top-chat" href="${claudeLinks.chat}" target="_blank" rel="noopener noreferrer">Claude ${studioIcon('out',14)}</a></div>
    </header><main id="main" tabindex="-1" data-page="${esc(active)}">${body}</main>
    <footer class="site-footer studio-footer"><span>Personal AI Lab</span><span>Vũ Phạm Minh Thức</span></footer></div>${overlay}</div>`;
}

export function studioIntro(title, subtitle, content, actions) {
  return `<div class="section-intro"><div><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div>${actions ? '<div class="actions">' + actions + '</div>' : ''}</div>${content}`;
}

const gameTypes = {chess:'Cờ vua', 'dream-town':'Cờ bàn', 'bong-vong':'Bóng đá', 'tram-do':'Dò mìn', 'ga-dem':'Phòng thủ', 'day-may':'Học máy'};

function projectCover(project, game, id) {
  const inbox = project.asset === 'group-inbox';
  const genre = game ? (gameTypes[project.asset] || 'Trò chơi') : (project.category || 'Dự án');
  const src = inbox ? './assets/studio/inbox.svg' : coverPathFor(project);
  const action = game || inbox ? 'launch' : 'projectDetail';
  const label = game ? 'Chơi ' : inbox ? 'Mở ' : 'Chi tiết ';
  return `<button type="button" class="project-cover studio-cover" data-action="${action}" data-id="${id}" aria-label="${label}${esc(project.name)}">
    <img src="${esc(assetUrl(src))}" alt="" loading="lazy" decoding="async">
    <span class="studio-genre">${studioIcon(game ? 'game' : 'code',13)}${esc(genre)}</span>
    <span class="cover-launch" aria-hidden="true">${studioIcon(game ? 'play' : 'out',20)}</span>
  </button>`;
}

export function studioProjectCard(p, helpers) {
  const {button, date, link, limit} = helpers;
  const game = isGame(p), id = esc(p.id);
  const actionId = `data-id="${id}"`;
  const status = [
    !game && p.status && `<span class="studio-status">${esc(statusNames[p.status] || p.status)}</span>`,
    p.fork && '<span>Fork</span>',
    p.private && '<span>Riêng tư</span>',
    stale(p) && '<span>Cần xem lại</span>',
    p.newUpdate && '<span>Cập nhật mới</span>'
  ].filter(Boolean).join('');
  const technologies = (p.tech || []).slice(0, 3).map(t => `<span>${esc(t)}</span>`).join('');
  const sources = [
    link(p.repo, 'Mã nguồn'), !game && link(p.url, 'Mở sản phẩm'), link(p.docs, 'Tài liệu')
  ].filter(Boolean).join('');
  const canLaunch = Boolean(p.html || p.asset || (game && p.url));
  const edit = button(studioIcon('more',20), 'projectEdit', 'mini studio-edit', `${actionId} aria-label="Sửa ${esc(p.name)}" title="Sửa dự án"`);
  const detail = button('Chi tiết', 'projectDetail', canLaunch ? 'text-btn studio-detail' : 'btn studio-detail', actionId);
  const launch = canLaunch ? button(studioIcon(game ? 'play' : 'go',15) + (game ? 'Chơi ngay' : p.asset === 'group-inbox' ? 'Mở hộp thư' : 'Chạy ứng dụng'), 'launch', 'btn card-launch', actionId) : '';
  const metrics = [p.updatedAt && 'GitHub ' + date(p.updatedAt), p.stars != null && '★ ' + Number(p.stars)].filter(Boolean).join(' · ');
  return `<article class="project-card illustrated-card studio-card">
    ${projectCover(p, game, id)}
    <div class="studio-card-body">
      <div class="studio-card-heading"><h3>${esc(p.name)}</h3>${edit}</div>
      <p class="studio-description">${esc(limit(p.description || p.githubDescription, 230) || 'Chưa có mô tả.')}</p>
      ${status || technologies ? '<div class="chips studio-chips">' + status + technologies + '</div>' : ''}
      ${p.next ? '<p class="studio-next"><b>Tiếp theo</b> ' + esc(limit(p.next, 110)) + '</p>' : ''}
      ${metrics ? '<small class="studio-card-meta">' + esc(metrics) + '</small>' : ''}
      <div class="studio-card-actions">${launch}${detail}${sources}</div>
    </div>
  </article>`;
}

function homeHero() {
  return `<section class="studio-hero" aria-labelledby="studio-name"><div class="studio-hero-art" aria-hidden="true"></div>
    <div class="studio-hero-copy"><span class="studio-location">${studioIcon('pin',14)}TP. Hồ Chí Minh, Việt Nam</span>
      <h1 id="studio-name">Vũ Phạm <span>Minh Thức</span></h1>
      <p>AI/ML Engineer <span aria-hidden="true">·</span> LLM &amp; AI Agents</p>
      <div class="hero-actions"><button class="btn btn-hero-primary" type="button" data-action="showProjects">${studioIcon('folder',18)}Xem dự án${studioIcon('go',16)}</button>${plusProject}</div>
    </div></section>`;
}

function collectionSection({id, all, visible}, expanded, card) {
  const games = id === 'games';
  const count = all.length;
  const expand = count > 3 ? `<button class="btn collection-more" type="button" data-action="expandCatalog" data-group="${id}" aria-expanded="${Boolean(expanded[id])}" aria-controls="grid-${id}">${expanded[id] ? 'Thu gọn' : 'Xem tất cả'}${studioIcon(expanded[id] ? 'collapse' : 'go',16)}</button>` : '';
  return `<section class="catalog-section" id="catalog-${id}" aria-labelledby="title-${id}">
    <div class="catalog-heading"><div class="collection-title"><span class="collection-mark">${studioIcon(games ? 'game' : 'folder',22)}</span><h2 id="title-${id}" tabindex="-1">${games ? 'Góc trò chơi' : 'Dự án AI & GitHub'}</h2><span class="collection-count">${count}</span></div>${expand}</div>
    <div class="project-grid catalog-grid" id="grid-${id}">${visible.map(card).join('') || '<p class="empty">Chưa có mục phù hợp. Hãy thử từ khóa hoặc bộ lọc khác.</p>'}</div>
  </section>`;
}

export function studioHome({groups, expanded, card, projects, statuses, status, category, query, syncing, githubSyncAt, date, today = ''}) {
  const option = (value, current, label = value) => `<option value="${esc(value)}"${current === value ? ' selected' : ''}>${esc(label)}</option>`;
  const categories = [...new Set(projects.map(p => p.category).filter(Boolean))];
  return `${homeHero()}${today}<div class="studio-toolbar toolbar" aria-label="Bộ lọc dự án">
    <label class="search">${studioIcon('search',19)}<input id="project-query" aria-label="Tìm dự án" type="search" placeholder="Tìm game, dự án, công nghệ…" value="${esc(query)}"></label>
    <select id="project-status" aria-label="Lọc trạng thái"><option value="all">Mọi trạng thái</option>${statuses.map(v => option(v,status,statusNames[v])).join('')}</select>
    <select id="project-category" aria-label="Lọc lĩnh vực"><option value="all">Mọi lĩnh vực</option>${categories.map(v => option(v,category)).join('')}</select>
  </div>${groups.map(g => collectionSection(g,expanded,card)).join('')}
  <div class="studio-source-tools"><div><span class="studio-source-symbol">${studioIcon('git',20)}</span><div><strong>Nguồn GitHub</strong><small>${githubSyncAt ? 'Đồng bộ gần nhất ' + esc(date(githubSyncAt)) : 'Đồng bộ các dự án công khai'}</small></div></div>
    <div class="studio-sync-actions"><button type="button" class="btn btn-quiet" data-action="syncGithub"${syncing ? ' disabled' : ''}>${studioIcon('sync',15)}${syncing ? 'Đang đồng bộ…' : 'Đồng bộ GitHub'}</button><button type="button" class="text-btn" data-action="githubUser">Kết nối GitHub</button><button type="button" class="text-btn" data-action="restoreProjects">Khôi phục dự án gốc</button></div></div>`;
}

export function enableStudioMotion() {
  let frame;
  document.addEventListener('click', event => {
    if (/** @type {Element} */(event.target).closest('.studio-skip')) {
      event.preventDefault();
      document.getElementById('main')?.focus();
    }
  });
  window.addEventListener('hashchange', () => {
    if (frame) window.cancelAnimationFrame(frame);
    frame = window.requestAnimationFrame(() => {
      const main = document.getElementById('main');
      if (!main) return;
      window.scrollTo({top:0, behavior:'instant'});
      main.focus({preventScroll:true});
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        main.animate?.([{opacity:.45,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}], {duration:285,easing:'cubic-bezier(0,0,.3,1)'});
      }
    });
  });
}

