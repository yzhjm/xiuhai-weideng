/**
 * save.js —— 修海微灯 · 存档与图鉴进度（localStorage 持久化）
 *
 * 纯浏览器 ES Module：不依赖任何引擎/UI 代码，可被 Node 直接 import 用于测试
 * （无 localStorage 时自动退化为内存存储，不抛错）。
 *
 * 两个键：
 *  - RUN_KEY  = 'xiuhai_full_v1_run'   进行中的一局（可续跑）
 *  - META_KEY = 'xiuhai_full_v1_meta'  跨局永久进度（图鉴 / 历史 / 解锁）
 */

import { GAME_VERSION } from '../data/constants.js';

/** 进行中的存档键 */
export const RUN_KEY = 'xiuhai_full_v1_run';

/** 永久进度键 */
export const META_KEY = 'xiuhai_full_v1_meta';

/** 存档结构版本（与 GAME_VERSION 同步，用于版本不匹配时丢弃旧 run） */
export const SAVE_VERSION = GAME_VERSION;

/* ------------------------------------------------------------------ */
/* 存储后端：优先 localStorage，缺失时回落到内存 Map                     */
/* ------------------------------------------------------------------ */

const memoryStore = new Map();

function getStore() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      const ls = globalThis.localStorage;
      // 触探一次，避免 Safari 隐私模式等抛出 SecurityError
      const probe = '__probe__' + Date.now();
      ls.setItem(probe, '1');
      ls.removeItem(probe);
      return ls;
    }
  } catch (err) {
    // 落到内存后端
  }
  return null;
}

function rawGet(key) {
  const store = getStore();
  if (store) {
    try {
      return store.getItem(key);
    } catch (err) {
      // 忽略，尝试内存后端
    }
  }
  return memoryStore.has(key) ? memoryStore.get(key) : null;
}

function rawSet(key, value) {
  const store = getStore();
  if (store) {
    try {
      store.setItem(key, value);
      return true;
    } catch (err) {
      // 配额已满等，退化为内存后端，保证不崩
    }
  }
  memoryStore.set(key, value);
  return false;
}

function rawRemove(key) {
  const store = getStore();
  if (store) {
    try {
      store.removeItem(key);
    } catch (err) {
      // ignore
    }
  }
  memoryStore.delete(key);
}

/* ------------------------------------------------------------------ */
/* 永久进度（meta）                                                     */
/* ------------------------------------------------------------------ */

/**
 * 默认永久进度。每次调用都返回全新对象，避免外部改动默认值。
 * @returns {object}
 */
export function createDefaultMeta() {
  return {
    totalRuns: 0,
    wins: 0,
    bestAct: 1,
    bestLayer: 0,
    maxAscension: 0,
    totalKills: 0,
    encounteredEnemies: [],
    unlockedPhases: [],
    ownedRelicsSeen: [],
    seenCards: [],
    history: []
  };
}

/** 只保留数组型字段的字符串元素 */
function toIdArray(value) {
  if (!Array.isArray(value)) return [];
  const out = [];
  for (let i = 0; i < value.length; i++) {
    const item = value[i];
    if (item == null) continue;
    const str = typeof item === 'string' ? item : String(item);
    if (str && out.indexOf(str) === -1) out.push(str);
  }
  return out;
}

function toFiniteNumber(value, fallback) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

/** 把任意（可能残缺/损坏的）对象规整成合法 meta */
function normalizeMeta(raw) {
  const base = createDefaultMeta();
  if (!raw || typeof raw !== 'object') return base;

  base.totalRuns = Math.max(0, Math.floor(toFiniteNumber(raw.totalRuns, 0)));
  base.wins = Math.max(0, Math.floor(toFiniteNumber(raw.wins, 0)));
  base.bestAct = Math.max(1, Math.floor(toFiniteNumber(raw.bestAct, 1)));
  base.bestLayer = Math.max(0, Math.floor(toFiniteNumber(raw.bestLayer, 0)));
  base.maxAscension = Math.max(0, Math.floor(toFiniteNumber(raw.maxAscension, 0)));
  base.totalKills = Math.max(0, Math.floor(toFiniteNumber(raw.totalKills, 0)));

  base.encounteredEnemies = toIdArray(raw.encounteredEnemies);
  base.unlockedPhases = toIdArray(raw.unlockedPhases);
  base.ownedRelicsSeen = toIdArray(raw.ownedRelicsSeen);
  base.seenCards = toIdArray(raw.seenCards);

  base.history = Array.isArray(raw.history)
    ? raw.history.filter(entry => entry && typeof entry === 'object').slice(-50)
    : [];

  return base;
}

/**
 * 读取永久进度；缺失或损坏时返回全新默认值。
 * @returns {object}
 */
export function loadMeta() {
  const text = rawGet(META_KEY);
  if (!text) return createDefaultMeta();
  try {
    const parsed = JSON.parse(text);
    return normalizeMeta(parsed);
  } catch (err) {
    // 损坏的存档：直接返回默认值，不覆盖旧数据（等下次 saveMeta 覆写）
    return createDefaultMeta();
  }
}

/**
 * 写入永久进度。
 * @param {object} meta
 * @returns {boolean} 是否成功写入持久化后端
 */
export function saveMeta(meta) {
  try {
    const safe = normalizeMeta(meta);
    return rawSet(META_KEY, JSON.stringify(safe));
  } catch (err) {
    return false;
  }
}

/** 读取 → 修改 → 写回 的统一小工具 */
function mutateMeta(mutator) {
  const meta = loadMeta();
  try {
    mutator(meta);
  } catch (err) {
    // 修改过程中的异常不应污染存档
    return meta;
  }
  saveMeta(meta);
  return meta;
}

function pushUnique(list, id) {
  if (!id) return;
  const str = typeof id === 'string' ? id : String(id);
  if (str && list.indexOf(str) === -1) list.push(str);
}

/** 记录一次敌人遭遇（写入敌方图鉴） */
export function recordEncounter(enemyId) {
  if (!enemyId) return loadMeta();
  return mutateMeta(meta => {
    pushUnique(meta.encounteredEnemies, enemyId);
  });
}

/** 记录一条相性解锁（写入相性图鉴） */
export function recordPhase(phaseId) {
  if (!phaseId) return loadMeta();
  return mutateMeta(meta => {
    pushUnique(meta.unlockedPhases, phaseId);
  });
}

/** 记录一件遗物（写入遗物图鉴） */
export function recordRelic(relicId) {
  if (!relicId) return loadMeta();
  return mutateMeta(meta => {
    pushUnique(meta.ownedRelicsSeen, relicId);
  });
}

/** 记录一张见过的牌（写入牌库图鉴） */
export function recordCard(cardId) {
  if (!cardId) return loadMeta();
  return mutateMeta(meta => {
    pushUnique(meta.seenCards, cardId);
  });
}

/**
 * 记录一局结束，并更新最佳成绩 / 历史。
 * @param {{won?:boolean, act?:number, layer?:number, kills?:number, ascension?:number, score?:number, date?:string|number}} result
 * @returns {object} 更新后的 meta
 */
export function recordRunEnd(result) {
  const info = result && typeof result === 'object' ? result : {};
  const won = !!info.won;
  const act = Math.max(1, Math.floor(toFiniteNumber(info.act, 1)));
  const layer = Math.max(0, Math.floor(toFiniteNumber(info.layer, 0)));
  const kills = Math.max(0, Math.floor(toFiniteNumber(info.kills, 0)));
  const ascension = Math.max(0, Math.floor(toFiniteNumber(info.ascension, 0)));
  const score = toFiniteNumber(info.score, 0);
  const date = info.date != null ? info.date : new Date().toISOString();

  return mutateMeta(meta => {
    meta.totalRuns += 1;
    if (won) meta.wins += 1;
    meta.totalKills += kills;
    if (act > meta.bestAct) meta.bestAct = act;
    if (layer > meta.bestLayer) meta.bestLayer = layer;
    if (ascension > meta.maxAscension) meta.maxAscension = ascension;

    meta.history.push({ won, act, layer, kills, ascension, score, date });
    if (meta.history.length > 50) {
      meta.history = meta.history.slice(-50);
    }
  });
}

/* ------------------------------------------------------------------ */
/* 进行中的一局（run state）                                            */
/* ------------------------------------------------------------------ */

/**
 * 保存进行中的一局。
 * @param {object} runState 任意可 JSON 序列化的局面对象
 * @returns {boolean} 是否成功写入
 */
export function saveRun(runState) {
  try {
    if (!runState || typeof runState !== 'object') return false;
    const payload = {
      version: SAVE_VERSION,
      savedAt: Date.now(),
      state: runState
    };
    return rawSet(RUN_KEY, JSON.stringify(payload));
  } catch (err) {
    // 循环引用 / 不可序列化 等
    return false;
  }
}

/**
 * 读取进行中的一局。版本不匹配或数据损坏时返回 null。
 * @returns {object|null}
 */
export function loadRun() {
  const text = rawGet(RUN_KEY);
  if (!text) return null;
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object') return null;

    // 兼容两种形态：{version, savedAt, state} 或直接就是 runState
    if (parsed.state && typeof parsed.state === 'object') {
      if (parsed.version && parsed.version !== SAVE_VERSION) return null;
      return parsed.state;
    }
    if (parsed.version && parsed.version !== SAVE_VERSION) return null;
    return parsed;
  } catch (err) {
    return null;
  }
}

/** 清除进行中的一局（开局 / 灭灯 / 通关后调用） */
export function clearRun() {
  rawRemove(RUN_KEY);
  return true;
}

/** 是否存在可续跑的存档 */
export function hasSavedRun() {
  return loadRun() !== null;
}

export default {
  RUN_KEY,
  META_KEY,
  SAVE_VERSION,
  createDefaultMeta,
  loadMeta,
  saveMeta,
  recordEncounter,
  recordPhase,
  recordRelic,
  recordCard,
  recordRunEnd,
  saveRun,
  loadRun,
  clearRun,
  hasSavedRun
};
