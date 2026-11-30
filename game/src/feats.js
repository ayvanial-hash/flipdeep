// Job: the twelve FEATS of PHASEWELL: their names, live predicates over the run ledger, unlock
// notifications, and the small persistence layer (localStorage) the menu reads its checkmarks from.

export const FEATS = [
  { id: 'rider', name: 'FIRST RIDER', note: 'survive a wavefront', test: (s) => s.riders >= 1 },
  { id: 'core', name: 'FIRST LIGHT', note: 'take a sun-core', test: (s) => s.cores >= 1 },
  { id: 'chain3', name: 'TRIPLE WAVE', note: 'reach chain x3', test: (s) => s.bestChain >= 3 },
  { id: 'dig60', name: 'SIXTY STRIKES', note: 'mine 60 blocks', test: (s) => s.mined >= 60 },
  { id: 'place20', name: 'OWN GROUND', note: 'place 20 blocks', test: (s) => s.placed >= 20 },
  { id: 'dissolve', name: 'OWN MEDICINE', note: 'dissolve a hollower', test: (s) => s.hollowers >= 1 },
  { id: 'clear', name: 'SHELF CLEARED', note: 'clear one depth', test: (s) => s.depthsCleared >= 1 },
  { id: 'double', name: 'TWIN FRONT', note: 'ride the Last Seam double front', test: (s, f) => f.survivedDouble === true },
  { id: 'midwave', name: 'MID-WAVE CATCH', note: 'take a core in the front', test: (s, f) => f.coreInWave === true },
  { id: 'bridge', name: 'PART-TIME BRIDGE', note: 'stand on your own build', test: (s, f) => f.crossedBridge === true },
  { id: 'clean4', name: 'CLEAN DESCENT', note: 'reach depth 4, zero collapses', test: (s) => s.deepest >= 4 && s.collapses === 0 },
  { id: 'early', name: 'EARLY LIGHT', note: 'all cores before cycle 6', test: (s, f, cycle) => s.cores >= 6 && cycle < 6 },
];

const KEY = 'phasewell.save.v1';

export function blankSave() {
  return {
    feats: {},
    best: {},
    cleared: [false, false, false, false],
    runs: 0,
    bestScore: 0,
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return blankSave();
    const data = JSON.parse(raw);
    const save = blankSave();
    if (data && typeof data === 'object') {
      if (data.feats && typeof data.feats === 'object') {
        for (const f of FEATS) if (data.feats[f.id]) save.feats[f.id] = true;
      }
      if (data.best && typeof data.best === 'object') {
        for (const [k, v] of Object.entries(data.best)) {
          if (Number.isFinite(Number(v))) save.best[k] = Number(v);
        }
      }
      if (Array.isArray(data.cleared)) save.cleared = data.cleared.map(Boolean).slice(0, 4);
      while (save.cleared.length < 4) save.cleared.push(false);
      save.runs = Math.max(0, Number(data.runs) || 0);
      save.bestScore = Math.max(0, Number(data.bestScore) || 0);
    }
    return save;
  } catch {
    return blankSave();
  }
}

export function persistSave(save) {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode: the run still plays */ }
}

// Check every feat against the live ledger; returns the ones newly earned by this call.
export function evaluateFeats(stats, flags, save, cycle = 1) {
  const earned = [];
  for (const f of FEATS) {
    if (save.feats[f.id]) continue;
    if (f.test(stats, flags, cycle)) {
      save.feats[f.id] = true;
      earned.push(f);
    }
  }
  if (earned.length) persistSave(save);
  return earned;
}

export function featCount(save) {
  return FEATS.reduce((n, f) => n + (save.feats && save.feats[f.id] ? 1 : 0), 0);
}

export function clearSave() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}
