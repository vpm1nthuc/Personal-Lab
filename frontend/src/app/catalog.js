export const assetPaths = Object.freeze({
  'group-inbox':'./assets/group-inbox/index.html',
  chess: './assets/goc-co.html',
  'dream-town': './assets/dream-town/index.html',
  'bong-vong': './assets/bong-vong/index.html',
  'tram-do': './assets/tram-do/index.html',
  'ga-dem': './assets/ga-dem/index.html',
  'day-may': './assets/day-may/index.html',
});
const gameCovers = new Map([['chess','chess'], ['dream-town','town'], ['bong-vong','football'], ['tram-do','sonar'], ['ga-dem','rail'], ['day-may','neuron']]);
const storyCovers = new Set(['chess', 'town', 'football', 'sonar']);
const allCovers = new Set([...gameCovers.values(), 'vision', 'mood', 'code']);

export function isGame(project) {
  if (project.entryType) return project.entryType === 'game';
  return gameCovers.has(project.asset) || project.id === 'chess' ||
    /game|cờ vua|cờ tỉ phú|bóng đá/i.test(project.category || '');
}

export function coverFor(project) {
  if (gameCovers.has(project.asset)) return gameCovers.get(project.asset);
  if (allCovers.has(project.cover)) return project.cover;
  if (isGame(project)) return 'chess';
  if (/wake|driver|vision|opencv|edge/i.test([project.name, project.category, ...(project.tech || [])].join(' '))) return 'vision';
  if (/mood|nlp|sentiment/i.test(project.name)) return 'mood';
  return 'code';
}

export function coverPathFor(project) {
  const cover = coverFor(project);
  return './assets/covers/' + cover + (storyCovers.has(cover) ? '-story.webp' : '.svg');
}

const aiWork = /\b(?:ai|ml|llm|rag|nlp)\b|machine learning|deep learning|computer vision|pytorch|tensorflow|scikit|mediapipe|onnx|opencv/i;
export const isAiProject = project => aiWork.test([project.name, project.category, ...(project.tech || [])].join(' '));

/** Projects come before games, and AI work leads the projects; otherwise the stored order holds. */
export function partitionCatalog(items, expanded = {}) {
  return ['repos', 'games'].map(id => {
    const all = items.filter(project => isGame(project) === (id === 'games'));
    if (id === 'repos') all.sort((a, b) => Number(isAiProject(b)) - Number(isAiProject(a)));
    return { id, all, visible: expanded[id] ? all : all.slice(0, 3) };
  });
}

export function migrateCatalog(state, seeds) {
  for (const [revision, id] of [[4, 'dream-town'], [7, 'bong-vong']]) {
    if ((state.catalogRevision || 0) >= revision) continue;
    const seed = seeds.find(project => project.id === id);
    if (!seed) continue;
    if (!state.projects.some(project => project.id === id)) {
      state.projects.unshift(globalThis.structuredClone(seed));
    }
    state.catalogRevision = revision;
  }
  if ((state.catalogRevision || 0) < 8 && seeds.some(project => project.asset === 'chess')) {
    const chess = state.projects.find(project => project.id === 'chess');
    const html = typeof chess?.html === 'string' ? chess.html : '';
    // Older Lab editions stored the bundled Góc Cờ in the project's HTML field.
    if (chess && !chess.asset && html.includes('<title>Góc Cờ · Cờ vua pastel</title>') &&
        html.includes('id="chess-lib"') && html.includes('goc-co-pro-lobby')) {
      chess.asset = 'chess';
    }
    state.catalogRevision = 8;
  }
  for (const [revision, id] of [[9, 'tram-do'], [10, 'ga-dem']]) {
    if ((state.catalogRevision || 0) >= revision) continue;
    const seed = seeds.find(project => project.id === id);
    if (!seed) continue;
    if (!state.projects.some(project => project.id === id)) {
      state.projects.unshift(globalThis.structuredClone(seed));
    }
    state.catalogRevision = revision;
  }
  if ((state.catalogRevision || 0) < 11) {
    const entry = state.projects.find(project => project.id === 'ga-dem');
    const seed = seeds.find(project => project.id === 'ga-dem');
    if (entry && seed && entry.asset === 'ga-dem') {
      if (entry.name === 'Ga Đêm') entry.name = seed.name;
      if (entry.description === 'Mèo và Chuột giữ năm đường ray trước đội máy Hắc Tụ. Chọn sáu đồng đội, thu Điện và dùng tàu cứu hộ. Ba màn chiến dịch và chế độ vô tận.') entry.description = seed.description;
    }
    if (seed) state.catalogRevision = 11;
  }
  if ((state.catalogRevision || 0) < 12) {
    const entry = seeds.find(project => project.id === 'facebook-comment-assistant');
    if (entry) {
      if (!state.projects.some(project => project.id === entry.id)) state.projects.unshift(globalThis.structuredClone(entry));
      state.catalogRevision = 12;
    }
  }
  if ((state.catalogRevision || 0) < 13) {
    const entry = seeds.find(project => project.id === 'day-may');
    if (entry) {
      if (!state.projects.some(project => project.id === entry.id)) state.projects.unshift(globalThis.structuredClone(entry));
      const puzzle = state.projects.find(project => project.id === 'bong-vong');
      if (puzzle?.description) puzzle.description = puzzle.description.replace(' 8 màn, có gợi ý', ' 18 màn, có gợi ý');
      state.catalogRevision = 13;
    }
  }
  return state;
}
