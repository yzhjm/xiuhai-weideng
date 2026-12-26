/**
 * mapGen.js —— 修海微灯 · 种子化分支地图生成器
 *
 * 纯浏览器 ES Module：不依赖 DOM / localStorage，可在 Node 中直接 import 做测试。
 *
 * 地图结构：7 层（layer 0..6）平面有向图
 *   layer 0 : 起点（1 个，type 'start'）
 *   layer 1 : 遭遇层（2~3 个）
 *   layer 2 : 分岔层（3 个）
 *   layer 3 : 分岔层（3 个）
 *   layer 4 : 汇合层（2~3 个）
 *   layer 5 : 营地层（2 个，至少 1 个 camp）+ 商摊
 *   layer 6 : 首领（1 个，type 'boss'）
 *
 * 所有边均为「同层按 y 排序后的相邻连接」，保证平面不交叉；
 * 并强制：每个节点至少有 1 条入边与 1 条出边（起点只有出边、首领只有入边）。
 */

import { ACTS, WEATHERS, ASCENSIONS, NODE_TYPES } from '../data/constants.js';
import { EVENTS, EVENT_IDS } from '../data/events.js';
import { getRewardPool } from '../data/cards.js';
import { RELICS, CONSUMABLES } from '../data/relics.js';

/* ------------------------------------------------------------------ */
/* 确定性 PRNG（mulberry32）                                            */
/* ------------------------------------------------------------------ */

/**
 * 由种子字符串/数字创建一个确定性伪随机数发生器。
 * @param {string|number} seed
 * @returns {() => number} 返回 [0,1) 区间的函数
 */
export function createRng(seed) {
  // 把任意种子折叠成 32 位整数
  let h = 2166136261 >>> 0;
  const str = String(seed == null ? '' : seed);
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  let state = (h >>> 0) || 0x9e3779b9;

  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** [min, max] 闭区间整数 */
function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** 数组洗牌（返回新数组） */
function shuffled(list, rng) {
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/* ------------------------------------------------------------------ */
/* 各幕节点名池                                                         */
/* ------------------------------------------------------------------ */

const TYPED_NAMES = {
  1: {
    battle: ['旧灰窑', '暗巷', '枯骨桩', '毒溪浅滩', '荒雾石桥', '塌窑坡', '灰苇沟'],
    elite: ['熄灯冢', '雾夜枯林', '残桩林心'],
    camp: ['烘骨炭房', '干窑余温'],
    shop: ['拾光施粥所', '渡口货担']
  },
  2: {
    battle: ['断桥苇滩', '荧光菌沼', '毒雾溪口', '腐叶苔阶', '悬木暗沟', '泥潭栈道'],
    elite: ['树冠暗哨', '面具沼心'],
    camp: ['悬岩炭窖', '干苔树屋'],
    shop: ['沼民货摊', '苇寨换油铺']
  },
  3: {
    battle: ['返青石阶', '活锈铁桥', '苍白根廊', '断碑雾坪', '枯火外阶'],
    elite: ['枯火祭坛', '根脉禁心'],
    camp: ['古窑余烬', '残碑火塘'],
    shop: ['无名渡栈', '白帆残摊']
  }
};

const NAME_POOLS = {
  1: TYPED_NAMES[1].battle,
  2: TYPED_NAMES[2].battle,
  3: TYPED_NAMES[3].battle
};

/** 各幕 BOSS 节点名（若 ACTS 未提供则回落） */
const BOSS_NODE_NAMES = {
  1: '镇井老鳄',
  2: '悬冠巢母',
  3: '返青禁渊巨影'
};

/** 各幕起点节点名（ACTS 未提供 startName 时回落） */
const START_NODE_NAMES = {
  1: '入外瘴区',
  2: '入悬木林带',
  3: '入返青禁渊'
};

/** 名称池按「关键词 → 天候覆盖」匹配 */
const WEATHER_HINTS = [
  { keys: ['夜', '熄灯', '黑灯', '暗哨', '暗巷'], weather: 'black_miasma' },
  { keys: ['毒', '酸', '菌沼', '毒溪', '苇'], weather: 'acid_rain' },
  { keys: ['霜', '枯', '灰', '骨'], weather: 'ash_frost' },
  { keys: ['返青', '锈', '余烬', '根'], weather: 'rebloom_tide' }
];

/** 各幕默认天候（无覆盖时） */
const DEFAULT_WEATHER = {
  1: 'fog_day',
  2: 'acid_rain',
  3: 'black_miasma'
};

/* ------------------------------------------------------------------ */
/* 坐标常量（避免牌匾重叠）                                             */
/* ------------------------------------------------------------------ */

const X_MIN = 0.08;
const X_MAX = 0.92;
const Y_MIN = 0.18;
const Y_MAX = 0.82;

/** 归一化坐标：层位 → x，纵向序号 → y */
function layerX(layer) {
  const layers = 7;
  const t = layer / (layers - 1);
  return X_MIN + (X_MAX - X_MIN) * t;
}

/** 同一层内 n 个节点均匀铺开（留足纵向间距） */
function slotY(index, total) {
  if (total <= 1) return (Y_MIN + Y_MAX) / 2;
  const usable = Y_MAX - Y_MIN;
  const step = usable / total;
  return Y_MIN + step * (index + 0.5);
}

/* ------------------------------------------------------------------ */
/* 节点工厂                                                             */
/* ------------------------------------------------------------------ */

let nodeCounter = 0;

function makeNode(layer, index, total, type, actNum, name, extra, rng) {
  let x = layerX(layer);
  let y = slotY(index, total);
  if (rng && layer >= 1 && layer <= 5) {
    x += (rng() - 0.5) * 0.026;
    y += (rng() - 0.5) * 0.064;
    y = Math.max(0.15, Math.min(0.85, y));
  }
  const node = Object.assign(
    {
      id: 'n' + layer + '_' + index,
      layer,
      index,
      type,
      name,
      x,
      y,
      edges: [],
      visited: false,
      cleared: false,
      act: actNum
    },
    extra || {}
  );
  nodeCounter += 1;
  return node;
}

/** 按节点类型取专属原著地名，彻底杜绝“烘骨炭房是战斗”的错乱 */
function makeTypedNamePicker(actNum, rng) {
  const byType = TYPED_NAMES[actNum] || TYPED_NAMES[1];
  const pools = {};
  const cursors = {};
  for (const t of Object.keys(byType)) {
    pools[t] = shuffled(byType[t], rng);
    cursors[t] = 0;
  }
  return function pickFor(type) {
    const p = pools[type] || pools.battle;
    const c = cursors[type] || 0;
    cursors[type] = c + 1;
    if (c < p.length) return p[c];
    return p[c % p.length] + '·岔' + (c + 1);
  };
}

/** 生成商店货架（4 卡 + 2 未拥有遗物 + 3 消耗品） */
export function generateShopStock(actNum, ownedRelics, rng) {
  const rand = typeof rng === 'function' ? rng : Math.random;
  const owned = new Set(Array.isArray(ownedRelics) ? ownedRelics : []);
  const cardPool = shuffled(getRewardPool(Math.max(1, Math.min(3, Number(actNum) || 1))), rand);
  const cards = cardPool.slice(0, 4).map((c) => {
    const basePrice = c.rarity === 'rare' ? 32 : (c.rarity === 'uncommon' ? 22 : 14);
    return { kind: 'card', id: c.id, name: c.name, card: c, price: basePrice, sold: false };
  });
  const relicPool = shuffled(
    Object.values(RELICS).filter((r) => r && !r.starter && r.price > 0 && !owned.has(r.id)),
    rand
  );
  const relics = relicPool.slice(0, 2).map((r) => ({
    kind: 'relic', id: r.id, name: r.name, desc: r.desc, foil: r.foil, price: r.price, sold: false
  }));
  const consPool = shuffled(Object.values(CONSUMABLES).filter(Boolean), rand);
  const consumables = consPool.slice(0, 3).map((it) => ({
    kind: 'item', id: it.id, name: it.name, desc: it.desc, price: it.price || 10, sold: false
  }));
  return { cards, relics, consumables };
}

/* ------------------------------------------------------------------ */
/* 名称分配                                                             */
/* ------------------------------------------------------------------ */

/**
 * 为某一幕抽一批不重复的名字；池子用尽则加后缀。
 */
function makeNamePicker(actNum, rng) {
  const pool = shuffled(NAME_POOLS[actNum] || NAME_POOLS[1], rng);
  let cursor = 0;
  return function pick() {
    if (cursor < pool.length) {
      const name = pool[cursor];
      cursor += 1;
      return name;
    }
    const base = pool[(cursor - pool.length) % pool.length] || '无名处';
    cursor += 1;
    return base + '·岔' + cursor;
  };
}

/** 根据节点名推断天候覆盖（返回 null 表示不覆盖） */
function weatherForName(name) {
  if (!name) return null;
  for (let i = 0; i < WEATHER_HINTS.length; i++) {
    const hint = WEATHER_HINTS[i];
    for (let k = 0; k < hint.keys.length; k++) {
      if (name.indexOf(hint.keys[k]) !== -1) return hint.weather;
    }
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* 事件 / 战斗 / 精英选材                                               */
/* ------------------------------------------------------------------ */

/** 该幕可用的事件与谜题 id */
function pickActEvents(actNum, rng) {
  const ids = EVENT_IDS.filter(id => EVENTS[id] && EVENTS[id].act === actNum);
  return shuffled(ids, rng);
}

/** 该幕可用敌人 id（按 tier 分流） */
function pickActEnemies(actNum, tier) {
  const out = [];
  for (const key of Object.keys(ENEMY_TABLE)) {
    const enemy = ENEMY_TABLE[key];
    if (!enemy) continue;
    if (enemy.act === actNum && enemy.tier === tier) out.push(enemy.id);
  }
  return out;
}

/** 延迟注入的敌人表（由 setEnemyTable 提供，避免硬依赖循环） */
let ENEMY_TABLE = {};

/**
 * 注入敌人表。默认从 '../data/enemies.js' 懒加载失败时使用空表。
 * @param {object} table
 */
export function setEnemyTable(table) {
  ENEMY_TABLE = table && typeof table === 'object' ? table : {};
}

/* ------------------------------------------------------------------ */
/* 层级节点类型蓝图                                                      */
/* ------------------------------------------------------------------ */

/**
 * 决定每层节点数与类型，并返回「类型 -> 数量」预算。
 */
function buildLayerPlan(actNum, ascension, rng) {
  const highAsc = (Number(ascension) || 0) >= 3;
  const eliteCount = highAsc ? 2 : 1;

  // 每层节点数：layer1: 2~3, layer2: 3, layer3: 3, layer4: 2~3, layer5: 2
  const counts = [
    1,
    randInt(rng, 2, 3),
    3,
    3,
    randInt(rng, 2, 3),
    2,
    1
  ];

  // 生成中间各层的类型序列（layer 1..5）
  const plans = [];
  plans.push(['start']);

  for (let layer = 1; layer <= 5; layer++) {
    const n = counts[layer];
    const row = [];
    for (let i = 0; i < n; i++) {
      // 基础权重：战斗为主
      const roll = rng();
      if (layer === 1) {
        row.push(roll < 0.65 ? 'battle' : 'event');
      } else if (layer === 2 || layer === 3) {
        if (roll < 0.55) row.push('battle');
        else if (roll < 0.78) row.push('event');
        else if (roll < 0.9) row.push('elite');
        else row.push('shop');
      } else if (layer === 4) {
        if (roll < 0.5) row.push('battle');
        else if (roll < 0.78) row.push('elite');
        else row.push('event');
      } else {
        // layer 5：营地优先
        if (roll < 0.5) row.push('camp');
        else if (roll < 0.8) row.push('shop');
        else row.push('battle');
      }
    }
    plans.push(row);
  }

  plans.push(['boss']);

  /* --- 强制平衡校验 --- */

  // 收集所有中间层节点索引
  const middleSlots = [];
  for (let layer = 1; layer <= 5; layer++) {
    for (let i = 0; i < plans[layer].length; i++) {
      middleSlots.push([layer, i]);
    }
  }

  const countType = type => {
    let n = 0;
    for (let layer = 1; layer <= 5; layer++) {
      for (let i = 0; i < plans[layer].length; i++) {
        if (plans[layer][i] === type) n += 1;
      }
    }
    return n;
  };

  const countGroup = () => {
    let n = 0;
    for (let layer = 1; layer <= 5; layer++) {
      for (let i = 0; i < plans[layer].length; i++) {
        const t = plans[layer][i];
        if (t === 'event') n += 1;
      }
    }
    return n;
  };

  /** 找一个可被替换的槽位（优先级从高到低） */
  const findReplaceable = (wantedCurrent) => {
    const order = wantedCurrent || ['battle', 'event', 'shop', 'elite', 'camp'];
    for (let oi = 0; oi < order.length; oi++) {
      for (let si = 0; si < middleSlots.length; si++) {
        const [layer, i] = middleSlots[si];
        if (layer === 5) continue; // 第 5 层只留 camp/shop
        if (plans[layer][i] === order[oi]) return [layer, i];
      }
    }
    return null;
  };

  // 1) layer5 至少 1 个 camp
  let campOn5 = 0;
  for (let i = 0; i < plans[5].length; i++) {
    if (plans[5][i] === 'camp') campOn5 += 1;
  }
  if (campOn5 < 1) {
    plans[5][randInt(rng, 0, plans[5].length - 1)] = 'camp';
  }

  // 2) 至少 1 个 shop
  if (countType('shop') < 1) {
    const slot = findReplaceable(['battle', 'event', 'elite']);
    if (slot) plans[slot[0]][slot[1]] = 'shop';
    else plans[5][0] = plans[5][0] === 'camp' ? plans[5][1] : plans[5][0] = 'shop';
  }

  // 3) 至少 1 个 elite（ascension>=3 时 2 个）
  let eliteNow = countType('elite');
  let guard = 0;
  while (eliteNow < eliteCount && guard < 40) {
    guard += 1;
    const slot = findReplaceable(['battle', 'event']);
    if (!slot) break;
    const [layer, i] = slot;
    if (plans[layer][i] === 'elite') continue;
    plans[layer][i] = 'elite';
    eliteNow = countType('elite');
  }

  // 4) 至少 2 个 event
  let evNow = countGroup();
  guard = 0;
  while (evNow < 2 && guard < 40) {
    guard += 1;
    const slot = findReplaceable(['battle', 'shop', 'elite']);
    if (!slot) break;
    const [layer, i] = slot;
    if (plans[layer][i] === 'event') continue;
    plans[layer][i] = 'event';
    evNow = countGroup();
  }

  return plans;
}

/* ------------------------------------------------------------------ */
/* 主生成函数                                                           */
/* ------------------------------------------------------------------ */

/**
 * 生成一幕的完整分支地图。
 *
 * @param {number} actIndex 0 / 1 / 2
 * @param {string|number} seed 种子
 * @param {number} [ascension=0] 灯阶
 * @returns {object} { actIndex, actNum, actId, seed, weather, mapBg, nodes, layers, startId, bossId }
 */
export function generateActMap(actIndex, seed, ascension = 0) {
  const idx = Math.max(0, Math.min(2, Math.floor(Number(actIndex) || 0)));
  const actNum = idx + 1;
  const actId = 'act' + actNum;
  const actDef = ACTS[actId] || ACTS.act1;
  const asc = Math.max(0, Math.floor(Number(ascension) || 0));

  // 种子掺入幕数，保证同一 seed 在不同幕得到不同布局
  const rng = createRng(String(seed) + '::act' + actNum + '::asc' + asc);

  const plans = buildLayerPlan(actNum, asc, rng);
  const pickTyped = makeTypedNamePicker(actNum, rng);
  const nonPuzzleEventIds = pickActEvents(actNum, rng).filter((id) => {
    const ev = EVENTS[id];
    return ev && ev.type !== 'puzzle';
  });
  let evCursor = 0;

  /* ---------- 建节点 ---------- */
  const layers = [];
  for (let layer = 0; layer < plans.length; layer++) {
    const rowTypes = plans[layer];
    const total = rowTypes.length;
    const row = [];

    for (let i = 0; i < total; i++) {
      const type = rowTypes[i];
      let name;
      let extra = {};

      if (type === 'start') {
        name = actDef.startName
          || START_NODE_NAMES[actNum]
          || ('入' + (actDef.shortName || actDef.name || '外瘴区'));
        extra = { type: 'start' };
      } else if (type === 'boss') {
        name = actDef.bossNodeName || BOSS_NODE_NAMES[actNum] || '镇守';
        extra = {
          type: 'boss',
          enemyId: actDef.boss || actDef.bossId || actDef.bossEnemyId || null,
          isBoss: true
        };
      } else if (type === 'event') {
        if (evCursor < nonPuzzleEventIds.length) {
          const evId = nonPuzzleEventIds[evCursor];
          evCursor += 1;
          const evObj = EVENTS[evId];
          name = evObj ? evObj.title : pickTyped('battle');
          extra = { type: 'event', eventId: evId };
        } else {
          // 该幕事件池已用尽，转为遭遇战避免同幕重复事件
          const pool = pickActEnemies(actNum, 'normal');
          name = pickTyped('battle');
          extra = {
            type: 'battle',
            enemyId: pool.length ? pool[Math.floor(rng() * pool.length)] : null
          };
        }
      } else if (type === 'camp') {
        name = pickTyped('camp');
        extra = { type: 'camp' };
      } else if (type === 'shop') {
        name = pickTyped('shop');
        extra = { type: 'shop' };
      } else {
        name = pickTyped(type);
        if (type === 'elite') {
          const pool = pickActEnemies(actNum, 'elite');
          extra = {
            type: 'elite',
            enemyId: pool.length ? pool[Math.floor(rng() * pool.length)] : null
          };
        } else if (type === 'battle') {
          const pool = pickActEnemies(actNum, 'normal');
          extra = {
            type: 'battle',
            enemyId: pool.length ? pool[Math.floor(rng() * pool.length)] : null
          };
        } else {
          extra = { type: type };
        }
      }

      const node = makeNode(layer, i, total, type, actNum, name, extra, rng);

      // 偶尔挂天候覆盖
      const hint = weatherForName(name);
      if (hint && rng() < 0.75) {
        node.weatherOverride = hint;
      }

      row.push(node);
    }

    layers.push(row);
  }

  /* ---------- 连边（平面不交叉） ---------- */
  for (let layer = 0; layer < layers.length - 1; layer++) {
    const from = layers[layer];
    const to = layers[layer + 1];
    if (!from.length || !to.length) continue;

    // 上一层已按 y 升序（slotY 单调递增）
    const usedByFrom = new Array(from.length).fill(0);
    const incoming = new Array(to.length).fill(0);

    const byY = (a, b) => a.y - b.y;
    from.sort(byY);
    to.sort(byY);

    // 1) 先保证下一层每个节点至少有 1 条入边：为每个 to 连最近的 from
    for (let j = 0; j < to.length; j++) {
      // 找到 y 上最近的 from（按比例映射，保证单调、不交叉）
      const ratio = to.length === 1 ? 0.5 : j / (to.length - 1);
      let i = Math.round(ratio * (from.length - 1));
      i = Math.max(0, Math.min(from.length - 1, i));

      from[i].edges.push(to[j].id);
      usedByFrom[i] += 1;
      incoming[j] += 1;
    }

    // 2) 保证每个 from 至少 1 条出边：未出边的节点连到最近 to
    for (let i = 0; i < from.length; i++) {
      if (usedByFrom[i] > 0) continue;
      const ratio = from.length === 1 ? 0.5 : i / (from.length - 1);
      let j = Math.round(ratio * (to.length - 1));
      j = Math.max(0, Math.min(to.length - 1, j));
      const targetId = to[j].id;
      if (from[i].edges.indexOf(targetId) === -1) {
        from[i].edges.push(targetId);
        usedByFrom[i] += 1;
        incoming[j] += 1;
      }
    }

    // 3) 追加 1 条「相邻」额外边以增加分岔（仍保持平面：相邻索引）
    for (let i = 0; i < from.length; i++) {
      if (usedByFrom[i] >= 2) continue;
      if (i + 1 < from.length) {
        // 找下一个节点已连的目标，尝试拓宽
        const neighborTargets = from[i + 1].edges;
        for (let k = 0; k < neighborTargets.length; k++) {
          if (from[i].edges.indexOf(neighborTargets[k]) === -1) {
            from[i].edges.push(neighborTargets[k]);
            usedByFrom[i] += 1;
            break;
          }
        }
      }
    }
  }

  /* ---------- 扁平节点表 ---------- */
  const nodes = [];
  for (let layer = 0; layer < layers.length; layer++) {
    for (let i = 0; i < layers[layer].length; i++) {
      nodes.push(layers[layer][i]);
    }
  }

  const startId = layers[0][0].id;
  const bossId = layers[layers.length - 1][0].id;

  // 天候：本幕默认，否则回落到白雾昼
  const weatherId = DEFAULT_WEATHER[actNum] || 'fog_day';
  const weather = WEATHERS[weatherId] || WEATHERS.fog_day;

  return {
    actIndex: idx,
    actNum,
    actId,
    seed,
    ascension: asc,
    weather,
    mapBg: actDef.mapBg || null,
    nodes,
    layers,
    startId,
    bossId
  };
}

/* ------------------------------------------------------------------ */
/* 可达性查询                                                           */
/* ------------------------------------------------------------------ */

/**
 * 计算从当前位置可前往的节点 id 列表。
 *
 * 规则：
 *  - 若 currentNodeId 为空（尚未出发），只能前往起点。
 *  - 若当前位置是起点或已通关节点，返回其出边中「未被标记为已访问」的目标；
 *    若全部已访问，仍返回全部出边（允许回溯重玩以容错）。
 *
 * @param {object} map 由 generateActMap 生成的地图
 * @param {Array<string>|Set<string>} visitedIds 已访问节点 id
 * @param {string|null} currentNodeId 当前所在节点 id
 * @returns {Array<string>} 可前往节点 id
 */
export function getReachableNodeIds(map, visitedIds, currentNodeId) {
  if (!map || !Array.isArray(map.nodes)) return [];

  const visited = visitedIds instanceof Set
    ? visitedIds
    : new Set(Array.isArray(visitedIds) ? visitedIds : []);

  if (!currentNodeId) {
    return map.startId ? [map.startId] : [];
  }

  const node = map.nodes.find(n => n.id === currentNodeId);
  if (!node) return [];
  if (!Array.isArray(node.edges) || !node.edges.length) return [];

  const fresh = node.edges.filter(id => !visited.has(id));
  return fresh.length ? fresh : node.edges.slice();
}

/** 节点类型是否属于战斗类（供 UI / 引擎判断） */
export function isCombatNode(node) {
  if (!node) return false;
  return node.type === 'battle' || node.type === 'elite' || node.type === 'boss';
}

/** 节点类型显示名（回落 NODE_TYPES） */
export function getNodeTypeName(type) {
  const def = NODE_TYPES[type];
  return def ? def.name : type;
}

export default {
  createRng,
  generateActMap,
  generateShopStock,
  getReachableNodeIds,
  setEnemyTable,
  isCombatNode,
  getNodeTypeName
};
