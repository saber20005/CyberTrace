import { progressKey } from "./progressScope.js";
const STORAGE_KEY = "cybertrace_xp";
// Storage-failure fallback must never leak a balance across account scopes.
const sessionXP = new Map();
const pendingWrites = new Set();

// Career-ladder levels for a security analyst. Adjust thresholds as more
// investigations get added — these assume ~30-70 XP per case.
export const LEVELS = [
  { level: 1, title: "متدرب أمني", minXP: 0 },
  { level: 2, title: "محلل مبتدئ", minXP: 500 },
  { level: 3, title: "محلل أمن سيبراني", minXP: 1000 },
  { level: 4, title: "محلل أول", minXP: 1500 },
  { level: 5, title: "خبير استجابة للحوادث", minXP: 2000 },
  { level: 6, title: "صائد التهديدات", minXP: 2500 },
];

export function getXP() {
  const key = progressKey(STORAGE_KEY);
  try {
    const raw = localStorage.getItem(key);
    const value = raw === null ? 0 : Number(raw);
    const stored = Number.isSafeInteger(value) && value >= 0 ? value : 0;
    // A successful cloud merge may persist a newer balance after an earlier
    // quota failure. Keep unsaved awards, while accepting that owner's higher
    // persisted value before calculating the next award.
    const xp = pendingWrites.has(key) ? Math.max(sessionXP.get(key) ?? 0, stored) : stored;
    sessionXP.set(key, xp);
    if (pendingWrites.has(key) && stored >= xp) pendingWrites.delete(key);
    return xp;
  } catch {
    // Keep the current owner session usable when browser storage is unavailable.
    return sessionXP.get(key) ?? 0;
  }
}

function setXP(value) {
  const key = progressKey(STORAGE_KEY);
  sessionXP.set(key, value);
  try {
    localStorage.setItem(key, String(value));
    pendingWrites.delete(key);
  } catch {
    pendingWrites.add(key);
  }
}

export function getLevelInfo(xp) {
  let current = LEVELS[0];
  let next = LEVELS[1] || null;

  for (let i = 0; i < LEVELS.length; i++) {
    if (xp >= LEVELS[i].minXP) {
      current = LEVELS[i];
      next = LEVELS[i + 1] || null;
    }
  }

  const floor = current.minXP;
  const ceiling = next ? next.minXP : floor;
  const span = ceiling - floor || 1;
  const progress = next
    ? Math.min(100, Math.max(0, Math.round(((xp - floor) / span) * 100)))
    : 100;

  return {
    level: current.level,
    title: current.title,
    xp,
    next,
    progress,
    xpForNext: next ? ceiling - xp : 0,
  };
}

// Adds XP, persists it, and reports whether the user crossed a level threshold.
export function addXP(amount) {
  const previousXP = getXP();
  const points = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  const newXP = Math.min(Number.MAX_SAFE_INTEGER, previousXP + points);
  setXP(newXP);
  if (typeof window !== "undefined") window.dispatchEvent(new Event("cybertrace-progress-changed"));

  const previousLevel = getLevelInfo(previousXP);
  const newLevel = getLevelInfo(newXP);

  return {
    previousXP,
    newXP,
    previousLevel,
    newLevel,
    leveledUp: newLevel.level > previousLevel.level,
  };
}
