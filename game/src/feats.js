// Job: the fifteen FEATS of PHASEWELL: names, live predicates over the run ledger, unlock bookkeeping
// and the small localStorage save the menu reads its checkmarks and BEST numbers from. Ten feats teach
// the loop; the final five reward surviving a double front, an eight-tile bridge, an anchorstone
// ceiling, a core taken within five seconds of the front, and reaching the Mirror Seam.

export const FEATS = [
  { id: 'rider', name: 'FIRST RIDER', note: 'survive a wavefront', test: (s) => s.riders >= 1 },
  { id: 'core', name: 'FIRST LIGHT', note: 'take a sun-core', test: (s) => s.cores >= 1 },
  { id: 'chain3', name: 'TRIPLE WAVE', note: 'reach chain x3', test: (s) => s.bestChain >= 3 },
  { id: 'dig60', name: 'SIXTY STRIKES', note: 'mine 60 blocks', test: (s) => s.mined >= 60 },
  { id: 'place20', name: 'OWN GROUND', note: 'place 20 blocks', test: (s) => s.placed >= 20 },
  { id: 'dissolve', name: 'OWN MEDICINE', note: 'dissolve a hollower', test: (s) => s.hollowers >= 1 },
  { id: 'clear', name: 'SHELF CLEARED', note: 'reach a new depth', test: (s) => s.depthsCleared >= 1 },
  { id: 'midwave', name: 'MID-WAVE CATCH', note: 'take a core in the front', test: (s, f) => f.coreInWave === true },
  { id: 'bridge', name: 'PART-TIME BRIDGE', note: 'stand on your own build', test: (s, f) => f.crossedBridge === true },
  { id: 'clean4', name: 'CLEAN DESCENT', note: 'reach depth 4, zero collapses', test: (s) => s.deepest >= 4 && s.collapses === 0 },
  { id: 'twinSurvive', name: 'TWIN SURVIVOR', note: 'survive a double wavefront', test: (s, f) => f.survivedDoubleWave === true },
  { id: 'bridge8', name: 'EIGHT-SPAN', note: 'bridge 8 tiles in one run', test: (s, f) => f.bridge8 === true },
  { id: 'ceiling', name: 'ANCHOR ROOF', note: 'place an anchorstone ceiling', test: (s, f) => f.anchorCeiling === true },
  { id: 'core5s', name: 'SEAM SNIPE', note: 'take a core within 5s of the front', test: (s, f) => f.core5s === true },
  { id: 'mirror', name: 'MIRROR WALK', note: 'reach The Mirror Seam', test: (s) => s.deepest >= 5 },
];

const STORE_KEY = 'phasewell.save.v3';
const DEPTH_COUNT = 5;

export function blankSave() {
  return {
    feats: {},
    best: {},
    cleared: new Array(DEPTH_COUNT).fill(false),
    runs: 0,
    bestScore: 0,
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return blankSave();
    const data = JSON.parse(raw);
    const save = blankSave();
    if (!data || typeof data !== 'object') return save;
    if (data.feats && typeof data.feats === 'object') {
      for (const feat of FEATS) if (data.feats[feat.id]) save.feats[feat.id] = true;
    }
    if (data.best && typeof data.best === 'object') {
      for (const [id, value] of Object.entries(data.best)) {
        if (Number.isFinite(Number(value))) save.best[id] = Number(value);
      }
    }
    if (Array.isArray(data.cleared)) save.cleared = data.cleared.map(Boolean).slice(0, DEPTH_COUNT);
    while (save.cleared.length < DEPTH_COUNT) save.cleared.push(false);
    save.runs = Math.max(0, Number(data.runs) || 0);
    save.bestScore = Math.max(0, Number(data.bestScore) || 0);
    return save;
  } catch {
    return blankSave();
  }
}

export function persistSave(save) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(save));
  } catch {
    // Private mode: the run still plays, only the checkmarks are forgotten.
  }
}

// Check the ledger against every feat and return only the ones this call newly earned.
export function evaluateFeats(stats, flags, save, cycle = 1) {
  const earned = [];
  for (const feat of FEATS) {
    if (save.feats[feat.id]) continue;
    if (feat.test(stats, flags, cycle)) {
      save.feats[feat.id] = true;
      earned.push(feat);
    }
  }
  if (earned.length) persistSave(save);
  return earned;
}

export function featCount(save) {
  return FEATS.reduce((total, feat) => total + (save.feats && save.feats[feat.id] ? 1 : 0), 0);
}

export function clearSave() {
  try {
    localStorage.removeItem(STORE_KEY);
  } catch {
    // Nothing to do when storage is unavailable.
  }
}
