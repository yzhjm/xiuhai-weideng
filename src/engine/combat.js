/**
 * combat.js —— 修海微灯 · 战斗引擎（纯浏览器 ES Module）
 *
 * 设计原则：
 *  - 纯逻辑、零 DOM、零 Node 内置模块，仅用 export const / export function。
 *  - 所有可变状态集中在 run（长程状态）与 B（单场战斗状态）两个普通对象里，
 *    便于存档序列化与 UI 只读渲染。
 *  - 所有对外可见的「事件」通过 callbacks 回调（onLog / onFx / onRelic）通知 UI，
 *    引擎自身不做任何渲染。
 */

import { CHARACTERS, WEATHERS, SATIETY_TIERS, ASCENSIONS } from '../data/constants.js';
import { PHASES, getActiveResonances } from '../data/phases.js';
import { STARTER_DECK, CARDS, getRewardPool, createCardInstance } from '../data/cards.js';
import { ENEMIES } from '../data/enemies.js';
import { RELICS, getRandomRelic } from '../data/relics.js';

/* ==========================================================================
 * 基础常量
 * ========================================================================== */

/** 手牌格位上限（留白 = 空着的格位） */
export const HAND_SLOTS = 6;
/** 每回合基础抽牌数 */
export const DRAW_PER_TURN = 5;
/** 灯明上下限 */
export const LIGHT_MIN = 0;
export const LIGHT_MAX = 3;

/** 灯明档位对攻击的额外伤害（灯明 2:+2，灯明 3:+4） */
const LIGHT_TIER_BONUS = { 0: 0, 1: 0, 2: 2, 3: 4 };

/* ==========================================================================
 * 小工具
 * ========================================================================== */

/** 深拷贝（数据全部为纯 JSON 结构，足够安全） */
function deepCopy(obj) {
  return JSON.parse(JSON.stringify(obj));
}

/** 夹逼 */
function clamp(v, lo, hi) {
  const n = Number(v) || 0;
  return n < lo ? lo : (n > hi ? hi : n);
}

/** 安全调用回调 */
function emit(cb, name, ...args) {
  if (cb && typeof cb[name] === 'function') {
    try { cb[name](...args); } catch (e) { /* 回调异常不得影响战斗推进 */ }
  }
}

/** 统一日志出口 */
function log(cb, msg) {
  emit(cb, 'onLog', msg);
}

function logPush(B, cb, msg, kind = 'info') {
  if (B && Array.isArray(B.log)) {
    B.log.push({ text: msg, kind });
    if (B.log.length > 60) B.log.splice(0, B.log.length - 60);
  }
  log(cb, msg);
}

/** 统一特效出口 */
function fx(cb, type, payload) {
  emit(cb, 'onFx', type, payload);
}

/** 遗物触发通知 */
function relic(cb, relicId, text) {
  emit(cb, 'onRelic', relicId, text);
}

/** run 是否持有某遗物 */
function hasRelic(run, id) {
  return Array.isArray(run.relics) && run.relics.indexOf(id) !== -1;
}

/** 当前激活的共鸣 id 集合 */
function activeResonanceIds(run) {
  const list = getActiveResonances(run.lampSlots || []);
  const set = new Set();
  for (let i = 0; i < list.length; i++) set.add(list[i].id);
  return set;
}

/** 是否处于某种共鸣中 */
function hasResonance(run, id) {
  return activeResonanceIds(run).has(id);
}

/** 取卡牌实例（兜底：允许直接传 id 字符串） */
function cardOf(cardOrId) {
  if (!cardOrId) return null;
  if (typeof cardOrId === 'string') return createCardInstance(cardOrId, false);
  return cardOrId;
}

/** 取卡牌 fx（合并升级后的数值） */
function cardFx(card) {
  if (!card) return {};
  if (card.fx && typeof card.fx === 'object') return card.fx;
  const def = CARDS[card.id];
  return def ? (card.upgraded ? def.upgraded.fx : def.fx) : {};
}

/** 卡牌是否属于污渍牌 */
function isStain(card) {
  if (!card) return false;
  const def = CARDS[card.id];
  return card.kind === 'stain' || (def ? def.rarity === 'stain' : false);
}

/** 洗牌（Fisher–Yates，可注入 rng） */
function shuffle(arr, rng) {
  const rand = typeof rng === 'function' ? rng : Math.random;
  for (let i = arr.length - 1; i > 0; i--) {
    let r = Number(rand());
    if (!Number.isFinite(r)) r = 0;
    r = Math.abs(r) % 1;
    const j = Math.floor(r * (i + 1));
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}

/** 生成唯一 uid */
let UID_SEQ = 0;
function nextUid(id) {
  UID_SEQ += 1;
  return id + ':u' + UID_SEQ.toString(36);
}

/** 汇总当前灯槽内所有单个蚀相的实时被动 */
export function getPhasePassives(run) {
  const out = {
    acidBonus: 0, atkBonus: 0, pierce: 0,
    blockBonus: 0, retainBlock: 0,
    turnBurn: 0, flameBonus: 0,
    blankBlock: 0, blankDraw: 0, blankAtk: 0,
    breakBonus: 0, previewNext: false,
    dimBlock: 0, firstHitDR: 0,
    counterAcid: 0, enemyBlockDecay: 0
  };
  const slots = (run && Array.isArray(run.lampSlots)) ? run.lampSlots : [];
  for (const s of slots) {
    if (!s || !s.id) continue;
    const p = PHASES[s.id];
    if (!p || !Array.isArray(p.stages)) continue;
    const idx = clamp((Number(s.level) || 1) - 1, 0, p.stages.length - 1);
    const fxObj = p.stages[idx] && p.stages[idx].fx;
    if (!fxObj) continue;
    for (const k of Object.keys(fxObj)) {
      if (typeof fxObj[k] === 'boolean') out[k] = out[k] || fxObj[k];
      else if (typeof fxObj[k] === 'number') out[k] = (out[k] || 0) + fxObj[k];
    }
  }
  return out;
}

/** 预览两张牌合相将触发的具名战术合击 */
export function previewMerge(cardA, cardB) {
  if (!cardA || !cardB) return null;
  const kA = cardA.kind || (CARDS[cardA.id] && CARDS[cardA.id].kind) || 'atk';
  const kB = cardB.kind || (CARDS[cardB.id] && CARDS[cardB.id].kind) || 'atk';
  const cSum = (Number(cardA.cost) || 0) + (Number(cardB.cost) || 0);
  if (isStain(cardA) || isStain(cardB)) {
    return { id: 'purge_stain', name: '吞浊化灰', dmg: 6, block: 0, acid: 0, satiety: 2, ash: 1, exhaustStain: true, desc: '焚除污蚀 + 6伤 + 饱足+2 + 残蚀灰+1' };
  }
  if (kA === 'atk' && kB === 'atk') {
    return { id: 'twin_slash', name: '双刃重斩', dmg: 11 + cSum * 2, block: 0, acid: 0, breaks: true, desc: (11 + cSum * 2) + '伤 · 破隙断纹' };
  }
  if (kA === 'acid' || kB === 'acid') {
    return { id: 'acid_temper', name: '蚀浆淬锋', dmg: 7 + cSum * 2, block: 0, acid: 4, halfArmor: true, desc: (7 + cSum * 2) + '伤 + 4酸蚀 · 融半甲' };
  }
  if (kA === 'skill' && kB === 'skill') {
    return { id: 'iron_wall', name: '铁壁合垒', dmg: 0, block: 10 + cSum * 2, acid: 0, draw: 1, desc: (10 + cSum * 2) + '护甲 + 抽1张' };
  }
  if (kA === 'lamp' || kB === 'lamp') {
    return { id: 'blaze_flare', name: '炽辉耀燃', dmg: 8 + cSum * 2, block: 0, acid: 0, light: 1, satiety: 2, desc: (8 + cSum * 2) + '伤 + 灯明+1 + 饱足+2' };
  }
  return { id: 'vessel_strike', name: '器纹合击', dmg: 9 + cSum * 2, block: 4, acid: 0, desc: (9 + cSum * 2) + '伤 + 4护甲' };
}

/** 实时计算手牌的动态费用/伤害/护甲/酸蚀预览 */
export function computeCardPreview(run, B, card) {
  if (!card) return null;
  const def = CARDS[card.id] || {};
  const f = cardFx(card);
  const pp = getPhasePassives(run);
  const baseCost = Number(card.cost != null ? card.cost : def.cost) || 0;
  let cost = baseCost;
  if (B && hasRelic(run, 'ash_keeper_seal') && B.cardsPlayedThisTurn === 0 && B.blankSlots >= 2 && cost > 0) {
    cost = Math.max(0, cost - 1);
  }
  const baseDmg = Number(f.dmg) || 0;
  let dmg = baseDmg;
  if (dmg > 0 && B) {
    if (f.perLightBonus) dmg += B.light * (Number(f.perLightBonus) || 0);
    if (f.bonusPerAsh) dmg += (run.ash || 0) * (Number(f.bonusPerAsh) || 0);
    if (f.bonusPerExhaust) dmg += (B.exhaustThisTurn || 0) * (Number(f.bonusPerExhaust) || 0);
    dmg += LIGHT_TIER_BONUS[B.light] || 0;
    dmg += pp.atkBonus || 0;
    if (card.kind === 'lamp' || f.burn) dmg += pp.flameBonus || 0;
    dmg += B.baseAtkBonus || 0;
    if (!B.firstAtkDone && B.nextTurnAtkBonus) dmg += B.nextTurnAtkBonus;
    if (getSatietyTier(B.satiety).id >= 3) dmg += 3;
    if (hasResonance(run, 'acid_iron') && B.enemy && B.enemy.acid > 0) dmg = Math.round(dmg * 1.3);
    if (f.vsAcidBonus && B.enemy && B.enemy.acid > 0) dmg += Number(f.vsAcidBonus) || 0;
    if (f.consumeAcidDmg && B.enemy) dmg += B.enemy.acid * (Number(f.consumeAcidDmg) || 0);
    if (B.doubleNextAtk) dmg *= 2;
  }
  const baseBlock = Number(f.block) || 0;
  let block = baseBlock > 0 ? baseBlock + (pp.blockBonus || 0) : 0;
  if (f.blankBlock && B) block += (B.blankSlots || 0) * (Number(f.blankBlock) || 0);
  const baseAcid = Number(f.acid || f.applyAcid) || 0;
  const acid = baseAcid > 0 ? baseAcid + (pp.acidBonus || 0) : 0;
  const affordable = !card.unplayable && (!B || cost <= B.oil);
  return { cost, baseCost, dmg, baseDmg, block, baseBlock, acid, baseAcid, affordable };
}

/* ==========================================================================
 * 1) 长程运行状态
 * ========================================================================== */

/**
 * 创建一次完整下潜的初始状态。
 * @param {{characterId?:string, ascension?:number, seed?:number}} [opts]
 * @returns {object} run state
 */
export function createRunState(opts) {
  const o = opts || {};
  const characterId = o.characterId || 'linhe';
  const character = CHARACTERS[characterId] || CHARACTERS.linhe;
  const ascension = clamp(o.ascension === undefined ? 0 : o.ascension, 0, 3);
  const asc = ASCENSIONS[ascension] || ASCENSIONS[0];
  const seed = o.seed === undefined || o.seed === null ? Date.now() : o.seed;

  // 初始牌组：STARTER_DECK 中的每一项都是一张卡牌实例
  const deck = [];
  for (let i = 0; i < STARTER_DECK.length; i++) {
    const id = STARTER_DECK[i];
    const inst = createCardInstance(id, false);
    inst.uid = nextUid(id);
    deck.push(inst);
  }

  return {
    // —— 世界与进度 ——
    character: character.id,
    characterId: character.id,
    ascension: ascension,
    ascensionName: asc.name,
    seed: seed,
    actIndex: 0,          // 0..2 对应三幕
    actNum: 1,
    map: null,            // 由 mapGen / main 挂载
    currentNodeId: null,
    visitedIds: [],
    weather: 'fog_day',

    // —— 资源 ——
    hp: 65,
    maxHp: 65,
    oil: 3,
    maxOil: 3,
    yuan: 18,
    ash: 1,
    curse: ascension >= 2 ? (ascension === 3 ? 2 : 1) : 0, // 器晦层数
    satiety: 0,           // 0..10
    light: 1,             // 0..3

    // —— 牌组与持有物 ——
    deck: deck,
    relics: ['iron_wick'],
    consumables: ['mute_vial', 'acid_bomb'],
    lampSlots: [null, null, null], // 每格 { id: phaseId, level: 1..3 }

    // —— 统计 ——
    kills: 0,
    turnsTotal: 0,
    score: 0,
    startedAt: Date.now()
  };
}

/* ==========================================================================
 * 2) 饱足档位
 * ========================================================================== */

/**
 * 由饱足值取档位（0 饥饿 / 1 微温 / 2 饱足 / 3 炽燃）。
 * SATIETY_TIERS 以 min 阈值递增，取满足 satiety >= min 的最大档。
 * @param {number} satiety
 * @returns {object} SATIETY_TIERS 中的一项
 */
export function getSatietyTier(satiety) {
  const s = Number(satiety) || 0;
  let best = SATIETY_TIERS[0];
  for (const key of Object.keys(SATIETY_TIERS)) {
    const tier = SATIETY_TIERS[key];
    if (!tier) continue;
    if (s >= tier.min && tier.id >= best.id) best = tier;
  }
  return best;
}

/* ==========================================================================
 * 战斗状态辅助
 * ========================================================================== */

/** 灯阶对敌人生命 / 攻击的缩放 */
function ascensionScale(ascension) {
  const lv = clamp(ascension, 0, 3);
  const hpMuls = [1.0, 1.12, 1.24, 1.38];
  return {
    hpMul: hpMuls[lv],
    atkBonus: lv,
    startOilPenalty: 0
  };
}

/** 取敌人的某条招式 */
function moveAt(enemyDef, idx) {
  if (!enemyDef || !Array.isArray(enemyDef.moves) || enemyDef.moves.length === 0) return null;
  const i = ((idx % enemyDef.moves.length) + enemyDef.moves.length) % enemyDef.moves.length;
  return enemyDef.moves[i];
}

/** 根据敌人当前状态计算下一次意图对象 */
function buildIntent(enemyState, enemyDef) {
  const mv = moveAt(enemyDef, enemyState.moveIdx);
  if (!mv) return null;
  const dmg = mv.dmg ? Math.max(0, mv.dmg + (enemyState.atkBuff || 0)) : 0;
  return {
    id: mv.id,
    name: mv.name,
    dmg: dmg,
    hits: mv.hits || 1,
    block: mv.block || 0,
    acid: mv.acid || 0,
    burn: mv.burn || 0,
    stainCard: mv.stainCard || null,
    charge: mv.charge ? 1 : 0,
    noisy: mv.noisy === true,
    dimPlayer: mv.dimPlayer || 0,
    buffAtk: mv.buffAtk || 0,
    desc: mv.desc || ''
  };
}

/** 从抽牌堆抽 n 张入手牌（处理洗牌、满手、污渍抽到效果） */
function drawCards(run, B, n, cb) {
  const count = Math.max(0, Number(n) || 0);
  for (let i = 0; i < count; i++) {
    // 手牌格位已满则不再抽（留白机制由此产生）
    if (B.hand.length >= HAND_SLOTS) break;

    if (B.drawPile.length === 0) {
      if (B.discardPile.length === 0) break; // 牌堆全空
      B.drawPile = shuffle(B.discardPile.slice(), Math.random);
      B.discardPile = [];
      log(cb, '弃牌堆重洗入抽牌堆。');
    }

    const card = B.drawPile.pop();
    if (!card) break;

    // —— 抽到时的污渍效果 ——
    if (isStain(card)) {
      const cf = cardFx(card);

      // 吸瘴蓝藓防毒面罩：每场首次抽到污蚀牌自动焚除并抽 1 张
      if (!B.firstStainExhausted && hasRelic(run, 'moss_mask')) {
        B.firstStainExhausted = true;
        B.exhaustPile.push(card);
        relic(cb, 'moss_mask', '吸瘴蓝藓防毒面罩：首次污蚀牌自动焚除并抽 1 张。');
        fx(cb, 'exhaust', { card: card });
        drawCards(run, B, 1, cb);
        continue;
      }

      // 器晦残屑：抽到时灯明 -1
      if (cf.onDrawLight) {
        B.light = clamp(B.light + cf.onDrawLight, LIGHT_MIN, LIGHT_MAX);
        fx(cb, 'light', { light: B.light });
      }
    }

    B.hand.push(card);
    fx(cb, 'draw', { card: card });
  }
  syncBlankSlots(B);
}

/** 同步留白格位数量（UI 渲染用） */
function syncBlankSlots(B) {
  B.blankSlots = Math.max(0, HAND_SLOTS - B.hand.length);
  return B.blankSlots;
}

/** 对敌人造成伤害（处理护甲、格挡、死亡） */
function damageEnemy(run, B, amount, opts, cb) {
  const o = opts || {};
  const enemy = B.enemy;
  if (!enemy || B.over) return 0;

  const raw = Math.max(0, Math.floor(Number(amount) || 0));
  let dmg = raw;
  let blocked = 0;
  if (dmg <= 0) return 0;

  // 无视护甲
  if (!o.ignoreBlock) {
    // 饱足炽燃：本回合首次攻击无视 3 点护甲
    if (o.firstAtkIgnore && !B.firstAtkDone) {
      const eaten = Math.min(enemy.block, 3);
      enemy.block -= eaten;
    }
    blocked = Math.min(enemy.block, dmg);
    enemy.block -= blocked;
    dmg -= blocked;
  }

  enemy.hp -= dmg;
  if (enemy.hp < 0) enemy.hp = 0;

  fx(cb, 'damage', { target: 'enemy', amount: dmg, blocked, raw });

  // —— 首领二阶段转换 ——
  checkBossPhase2(run, B, cb);

  return dmg;
}

/** 首领血量跌破阈值时进入二阶段 */
function checkBossPhase2(run, B, cb) {
  const enemy = B.enemy;
  const def = enemy && enemy._def;
  if (!def || !def.phase2HpRatio) return;
  if (enemy.phase2Triggered) return;
  if (enemy.hp <= 0) return;
  if (enemy.hp <= enemy.maxHp * def.phase2HpRatio) {
    enemy.phase2Triggered = true;
    enemy.atkBuff = (enemy.atkBuff || 0) + 2;
    if (enemy.id === 'abyss_colossus') {
      B.weather = 'black_miasma';
      B.weatherDef = WEATHERS.black_miasma;
      B.light = Math.min(B.light, 1);
      logPush(B, cb, '镇渊古灯骸：活体林规改易天时为【黑瘴夜】，灯明压制为 1！', 'danger');
    }
    logPush(B, cb, def.phase2Text || '首领进入第二阶段！', 'danger');
    fx(cb, 'phase2', { enemyId: enemy.id, text: def.phase2Text || '' });
  }
}

/** 玩家受到伤害（护甲先扣，无护甲则掉血） */
function damagePlayer(run, B, amount, cb) {
  const raw = Math.max(0, Math.floor(Number(amount) || 0));
  let dmg = raw;
  if (dmg <= 0) return 0;
  const blocked = Math.min(B.block, dmg);
  B.block -= blocked;
  dmg -= blocked;
  if (dmg > 0) {
    B.hp = Math.max(0, B.hp - dmg);
    run.hp = B.hp;
    fx(cb, 'damage', { target: 'player', amount: dmg, blocked, raw });
  }
  fx(cb, 'playerHit', { raw, blocked, hpLoss: dmg });
  return dmg;
}

/** 玩家回复生命（不超过 maxHp） */
function healPlayer(run, B, amount, cb) {
  const n = Math.max(0, Math.floor(Number(amount) || 0));
  if (n <= 0) return 0;
  const before = B.hp;
  B.hp = Math.min(run.maxHp, B.hp + n);
  run.hp = B.hp;
  const gained = B.hp - before;
  if (gained > 0) fx(cb, 'heal', { amount: gained });
  return gained;
}

/** 增加灯明（含听灯怪惊动判定） */
function raiseLight(run, B, delta, cb) {
  const before = B.light;
  B.light = clamp(B.light + delta, LIGHT_MIN, LIGHT_MAX);
  fx(cb, 'light', { light: B.light });
  if (B.light > before) checkHearsLight(run, B, cb);
  return B.light;
}

/** 升亮灯火是否惊动「听灯」怪 */
function checkHearsLight(run, B, cb) {
  const enemy = B.enemy;
  const def = enemy && enemy._def;
  if (!def || !def.hearsLight) return false;
  if (enemy.alerted) return false;
  if (B.quietThisTurn) return false;                      // 留白 / 静默态不惊动
  if (hasResonance(run, 'phantom_wind')) return false;     // 静默孤灯共鸣

  // 公家废灯芯：每回合首次升亮不惊动
  if (hasRelic(run, 'scrap_wick') && !B.firstLightUpDone) {
    B.firstLightUpDone = true;
    relic(cb, 'scrap_wick', '公家废灯芯：首次升亮灯火未被听灯怪察觉。');
    return false;
  }

  B.firstLightUpDone = true;
  enemy.alerted = true;
  enemy.atkBuff = (enemy.atkBuff || 0) + 1;
  log(cb, def.name + ' 听见了灯芯的颤音，攻击 +1！');
  fx(cb, 'alerted', { enemyId: enemy.id });
  return true;
}

/* ==========================================================================
 * 3) 开始战斗
 * ========================================================================== */

/**
 * 开始一场战斗。
 * @param {object} run 长程运行状态
 * @param {string} enemyId 敌人 id
 * @param {string} [weatherOverride] 覆盖本场天候（缺省用 run.weather）
 * @param {object} [callbacks] { onLog, onFx, onRelic }
 * @returns {object} 战斗状态 B
 */
export function startBattle(run, enemyId, weatherOverride, callbacks) {
  const cb = callbacks || {};
  const def = ENEMIES[enemyId];
  if (!def) throw new Error('[combat] 未知敌人 id: ' + enemyId);

  const weatherId = weatherOverride || run.weather || 'fog_day';
  const weather = WEATHERS[weatherId] || WEATHERS.fog_day;
  const asc = ascensionScale(run.ascension);

  // —— 敌人实例（深拷贝定义，按灯阶缩放） ——
  const maxHp = Math.round(def.hp * asc.hpMul);
  const enemy = {
    id: def.id,
    name: def.name,
    tier: def.tier,
    act: def.act,
    hp: maxHp,
    maxHp: maxHp,
    block: 0,
    acid: 0,
    burn: 0,
    atkBuff: asc.atkBonus,
    moveIdx: 0,
    intent: null,
    nextIntent: null,
    charging: false,
    stunned: false,
    phase2Triggered: false,
    alerted: false,
    img: def.img || null,
    svgKey: def.svgKey || null,
    hearsLight: !!def.hearsLight,
    traits: Array.isArray(def.traits) ? def.traits.slice() : [],
    _def: deepCopy(def)
  };
  enemy.intent = buildIntent(enemy, enemy._def);
  enemy.nextIntent = buildIntent({ ...enemy, moveIdx: enemy.moveIdx + 1 }, enemy._def);

  // —— 战斗状态 ——
  const startOil = Math.max(2, run.maxOil - asc.startOilPenalty);
  const B = {
    enemyId: def.id,
    enemy: enemy,
    weather: weatherId,
    weatherDef: weather,

    drawPile: [],
    hand: [],
    discardPile: [],
    exhaustPile: [],
    blankSlots: HAND_SLOTS,
    log: [],

    turn: 1,
    hp: run.hp,
    maxHp: run.maxHp,
    oil: startOil,
    oilMax: run.maxOil,
    light: clamp(run.light, LIGHT_MIN, LIGHT_MAX),
    freeLightLeft: 1,
    firstManualLightDone: false,
    block: 0,
    satiety: clamp(run.satiety, 0, 10),
    nextTurnOil: 0,
    nextTurnDraw: 0,
    nextTurnAtkBonus: 0,

    cardsPlayedThisTurn: 0,
    exhaustThisTurn: 0,
    firstAtkDone: false,
    firstHitTaken: false,
    firstLightUpDone: false,
    firstBurnDone: false,
    firstStainExhausted: false,
    overdriveUsed: false,
    mergeUsed: false,
    mergeMode: false,
    mergePick: [],
    burnUsed: false,
    burnMode: false,
    quietThisTurn: false,
    reflect: 0,
    doubleNextAtk: false,
    baseAtkBonus: 0,

    over: false,
    result: null
  };

  // —— 洗牌（全部牌组实例深拷贝进抽牌堆 + 器晦塞入残屑） ——
  const deckCopy = run.deck.map(c => Object.assign({}, c, { fx: Object.assign({}, c.fx || {}) }));
  const curseShards = Math.floor((run.curse || 0) / 2);
  for (let i = 0; i < curseShards; i++) {
    const sh = createCardInstance('curse_shard', false);
    sh.uid = nextUid('curse_shard');
    deckCopy.push(sh);
  }
  B.drawPile = shuffle(deckCopy, Math.random);

  // —— 战斗开始遗物 ——
  if (hasRelic(run, 'empire_furnace')) {
    B.oil += 1;
    relic(cb, 'empire_furnace', '古帝国·地脉炉徽章：第 1 回合额外 +1 灯油。');
    logPush(B, cb, '地脉炉徽章：起手灯油 +1', 'relic');
  }
  if (hasRelic(run, 'crystal_mirror')) {
    B.block += 6;
    relic(cb, 'crystal_mirror', '晶能护心镜：战斗开始获得 6 点护甲。');
    logPush(B, cb, '晶能护心镜：起手护甲 +6', 'relic');
  }
  if (hasRelic(run, 'iron_wick')) {
    B.block += 2;
    relic(cb, 'iron_wick', '素坯粗铁灯芯：首回合 +2 护甲。');
  }
  if (hasRelic(run, 'soul_wax_box')) {
    B.satiety = clamp(B.satiety + 1, 0, 10);
    relic(cb, 'soul_wax_box', '封魂古蜡匣：战斗开始饱足 +1。');
  }

  logPush(B, cb, `遭遇 ${def.name}（${weather.name}）${curseShards ? ` · 器晦塞入 ${curseShards} 残屑` : ''}`, 'info');

  // —— 起手抽牌（黑瘴夜 + 灯明<=1 抽 6 张） ——
  let opening = DRAW_PER_TURN;
  if (weatherId === 'black_miasma' && B.light <= 1) opening = 6;
  drawCards(run, B, opening, cb);

  // 把战斗态同步回 run
  run.hp = B.hp;

  return B;
}

/* ==========================================================================
 * 4) 出牌
 * ========================================================================== */

/**
 * 打出手牌。
 * @param {object} run
 * @param {object} B
 * @param {number} handIdx 手牌下标
 * @param {object} [callbacks]
 * @returns {boolean} 是否成功打出
 */
export function playCard(run, B, handIdx, callbacks) {
  const cb = callbacks || {};
  if (B.over) return false;
  const idx = Number(handIdx);
  if (!Number.isInteger(idx) || idx < 0 || idx >= B.hand.length) return false;

  const card = B.hand[idx];
  if (!card) return false;
  if (card.unplayable) {
    log(cb, card.name + ' 无法直接打出。');
    return false;
  }

  // —— 灯油消耗判定（含执灰人残印减费） ——
  let cost = Number(card.cost) || 0;
  if (
    hasRelic(run, 'ash_keeper_seal') &&
    B.cardsPlayedThisTurn === 0 &&
    B.blankSlots >= 2 &&
    cost > 0
  ) {
    cost = Math.max(0, cost - 1);
    relic(cb, 'ash_keeper_seal', '执灰人残印：本回合首张牌费用 -1。');
  }
  if (cost > B.oil) {
    log(cb, '灯油不足，无法打出 ' + card.name + '。');
    return false;
  }

  B.oil -= cost;
  B.cardsPlayedThisTurn += 1;

  // 手牌移除
  B.hand.splice(idx, 1);
  syncBlankSlots(B);

  logPush(B, cb, '打出 ' + card.name + '。', 'play');
  fx(cb, 'play', { card: card });

  const f = cardFx(card);
  const pp = getPhasePassives(run);
  const isAttack = f.dmg !== undefined && (Number(f.dmg) || 0) > 0;

  // —— 非攻击类即时效果（先结算增益，再结算伤害） ——
  if (f.block) {
    const extra = (B.quietThisTurn && f.quietBonusBlock) ? f.quietBonusBlock : 0;
    const gainedBlock = (Number(f.block) || 0) + extra + (pp.blockBonus || 0);
    B.block += gainedBlock;
    fx(cb, 'block', { block: B.block, amount: gainedBlock });
  }
  if (f.blankBlock) {
    B.blankSlots = Math.max(0, HAND_SLOTS - B.hand.length);
    const bGain = B.blankSlots * (Number(f.blankBlock) || 0);
    B.block += bGain;
    fx(cb, 'block', { block: B.block, amount: bGain });
  }
  if (f.light) raiseLight(run, B, Number(f.light) || 0, cb);
  if (f.oil) { B.oil += Number(f.oil) || 0; fx(cb, 'oil', { oil: B.oil }); }
  if (f.heal) healPlayer(run, B, f.heal, cb);
  if (f.reflect) { B.reflect += Number(f.reflect) || 0; }
  if (f.doubleNextAtk) { B.doubleNextAtk = true; }
  if (f.nextTurnOil) { B.nextTurnOil += Number(f.nextTurnOil) || 0; }
  if (f.satiety) { B.satiety = clamp(B.satiety + (Number(f.satiety) || 0), 0, 10); }
  if (f.quiet) { B.quietThisTurn = true; }
  if (f.reduceCurse) {
    run.curse = Math.max(0, (run.curse || 0) - (Number(f.reduceCurse) || 0));
  }
  if (f.cleanseStain) cleanseStainFromHand(run, B, f.cleanseStain, cb);
  if (f.meltArmor && B.enemy) {
    B.enemy.block = 0;
    fx(cb, 'meltArmor', { enemyId: B.enemy.id });
  }

  // —— 攻击结算 ——
  let didBreak = false;
  if (isAttack) {
    let baseDmg = Number(f.dmg) || 0;

    // 每点灯明加成
    if (f.perLightBonus) baseDmg += B.light * (Number(f.perLightBonus) || 0);
    // 每张灰页加成
    if (f.bonusPerAsh) baseDmg += (run.ash || 0) * (Number(f.bonusPerAsh) || 0);
    // 每张本回合已消耗牌加成
    if (f.bonusPerExhaust) baseDmg += B.exhaustThisTurn * (Number(f.bonusPerExhaust) || 0);
    // 灯明档位加成
    baseDmg += LIGHT_TIER_BONUS[B.light] || 0;
    // 单蚀相被动加成
    baseDmg += pp.atkBonus || 0;
    if (card.kind === 'lamp' || f.burn) baseDmg += pp.flameBonus || 0;
    if (!B.firstAtkDone && B.nextTurnAtkBonus) {
      baseDmg += B.nextTurnAtkBonus;
      B.nextTurnAtkBonus = 0;
    }
    // 全局攻击加成（消耗品 / 遗物）
    baseDmg += B.baseAtkBonus || 0;

    // 饱足炽燃：+3 且首次攻击无视 3 点护甲
    const tier = getSatietyTier(B.satiety);
    let firstAtkIgnore = false;
    if (tier.id >= 3) {
      baseDmg += 3;
      if (!B.firstAtkDone) firstAtkIgnore = true;
    }

    // 蚀骨断刃共鸣：对带酸蚀的敌人 +30%
    if (hasResonance(run, 'acid_iron') && B.enemy.acid > 0) {
      baseDmg = Math.round(baseDmg * 1.3);
    }

    // 酸蚀敌人加成
    if (f.vsAcidBonus && B.enemy.acid > 0) baseDmg += Number(f.vsAcidBonus) || 0;

    // 吞噬酸蚀
    if (f.consumeAcidDmg) {
      baseDmg += B.enemy.acid * (Number(f.consumeAcidDmg) || 0);
      B.enemy.acid = 0;
    }

    // 蓄势翻倍
    if (B.doubleNextAtk) {
      baseDmg *= 2;
      B.doubleNextAtk = false;
    }

    // —— 破隙断纹：打断蓄势并令敌方本回合失衡跳过攻击 ——
    const intent = B.enemy.intent;
    if (intent && intent.charge && !B.enemy.stunned && (f.breaks || f.breaksCharge || baseDmg >= 12)) {
      didBreak = true;
      B.enemy.charging = false;
      B.enemy.stunned = true;
      B.enemy.intent = Object.assign({}, intent, { charge: 0 });
      baseDmg += (Number(f.breakBonus) || 0) + (pp.breakBonus || 0);
      if (hasRelic(run, 'barbed_anchor')) {
        baseDmg += 10;
        relic(cb, 'barbed_anchor', '倒刺长铁锚：破隙断纹额外 +10 伤害。');
      }
      if (hasResonance(run, 'sense_flame')) {
        B.oil += 1;
        drawCards(run, B, 1, cb);
        fx(cb, 'oil', { oil: B.oil });
      }
      logPush(B, cb, '破隙断纹！打断了 ' + B.enemy.name + ' 的蓄势（本回合失衡跳过攻击）！', 'break');
      fx(cb, 'break', { enemyId: B.enemy.id, text: '破隙断纹!' });
    }

    // 铁相 Lv3 无视 3 点护甲
    const effectivePierce = pp.pierce || 0;
    if (effectivePierce > 0 && B.enemy.block > 0 && !f.ignoreBlock) {
      B.enemy.block = Math.max(0, B.enemy.block - effectivePierce);
    }

    // 多段伤害
    const hits = Math.max(1, Number(f.hits) || 1);
    for (let h = 0; h < hits; h++) {
      if (B.enemy.hp <= 0) break;
      damageEnemy(run, B, baseDmg, {
        ignoreBlock: f.ignoreBlock === true,
        firstAtkIgnore: firstAtkIgnore && h === 0
      }, cb);
    }
    B.firstAtkDone = true;
  }

  // —— 附加异常状态 ——
  if (B.enemy && B.enemy.hp > 0) {
    if (f.acid) {
      const aAdd = (Number(f.acid) || 0) + (pp.acidBonus || 0);
      B.enemy.acid += aAdd;
      fx(cb, 'acid', { enemyId: B.enemy.id, acid: B.enemy.acid });
    }
    if (f.applyAcid) {
      const aAdd = (Number(f.applyAcid) || 0) + (pp.acidBonus || 0);
      B.enemy.acid += aAdd;
      fx(cb, 'acid', { enemyId: B.enemy.id, acid: B.enemy.acid });
    }
    if (f.burn) {
      B.enemy.burn += Number(f.burn) || 0;
      if (!B.firstBurnDone) B.firstBurnDone = true;
      fx(cb, 'burn', { enemyId: B.enemy.id, burn: B.enemy.burn });
    }
    if (f.charge && !didBreak) {
      B.enemy.charging = true;
    }
  }

  // —— 抽牌 ——
  if (f.draw) drawCards(run, B, f.draw, cb);

  // —— 牌张去向 ——
  if (card.exhaust || f.exhaust === true) {
    B.exhaustPile.push(card);
    B.exhaustThisTurn += 1;
    fx(cb, 'exhaust', { card: card });
  } else {
    B.discardPile.push(card);
  }

  // —— 返青潮：本回合第 4 张牌打出时敌方获得增益 ——
  if (B.weather === 'rebloom_tide' && B.cardsPlayedThisTurn === 4 && B.enemy && B.enemy.hp > 0) {
    B.enemy.block += 4;
    B.enemy.atkBuff = (B.enemy.atkBuff || 0) + 1;
    B.enemy.intent = buildIntent(B.enemy, B.enemy._def);
    log(cb, '返青潮涌：' + B.enemy.name + ' 护甲 +4，攻击 +1。');
    fx(cb, 'weather', { weather: 'rebloom_tide' });
  }

  // —— 胜利判定 ——
  if (B.enemy.hp <= 0) {
    finishBattleVictory(run, B, cb);
  }

  return true;
}

/** 洗炼手牌中的污渍（移除并消耗） */
function cleanseStainFromHand(run, B, count, cb) {
  let left = Math.max(0, Number(count) || 0);
  for (let i = B.hand.length - 1; i >= 0 && left > 0; i--) {
    if (!isStain(B.hand[i])) continue;
    const card = B.hand.splice(i, 1)[0];
    B.exhaustPile.push(card);
    B.exhaustThisTurn += 1;
    left -= 1;
    fx(cb, 'exhaust', { card: card });
  }
  syncBlankSlots(B);
}

/* ==========================================================================
 * 5) 调灯
 * ========================================================================== */

/**
 * 调整灯明。
 * @param {object} run
 * @param {object} B
 * @param {number} delta 正为升亮，负为调暗
 * @param {object} [callbacks]
 * @returns {number} 调整后的灯明
 */
export function adjustLight(run, B, delta, callbacks) {
  const cb = callbacks || {};
  if (B.over) return B.light;
  const d = Number(delta) || 0;
  if (d === 0) return B.light;

  const target = clamp(B.light + d, LIGHT_MIN, LIGHT_MAX);
  if (target === B.light) return B.light;

  // 每回合 1 次免费手动调灯，超出消耗 1 灯油
  if ((B.freeLightLeft || 0) > 0) {
    B.freeLightLeft -= 1;
  } else if (B.oil > 0) {
    B.oil -= 1;
    logPush(B, cb, '消耗 1 灯油手动拨灯。', 'info');
  } else {
    logPush(B, cb, '灯油不足，本回合已无免耗调灯机会。', 'warn');
    return B.light;
  }

  const pp = getPhasePassives(run);
  if (hasRelic(run, 'iron_wick') && !B.firstManualLightDone) {
    B.firstManualLightDone = true;
    B.block += 1;
    relic(cb, 'iron_wick', '素坯粗铁灯芯：首次拨灯额外 +1 护甲。');
  }

  if (d < 0) {
    const before = B.light;
    B.light = target;
    fx(cb, 'light', { light: B.light });
    logPush(B, cb, '调暗灯火至【' + ['闷灯', '微灯', '亮灯', '炽辉'][B.light] + '】。', 'info');

    // 幻相单相被动：调暗 +2/+4/+6 护甲
    if (B.light < before && pp.dimBlock > 0) {
      B.block += pp.dimBlock;
      fx(cb, 'block', { block: B.block });
    }
    // 听灯枭骨镜：调暗灯火 +3 护甲
    if (B.light < before && hasRelic(run, 'owl_mirror')) {
      B.block += 3;
      relic(cb, 'owl_mirror', '听灯枭骨镜：调暗灯火获得 3 点护甲。');
      fx(cb, 'block', { block: B.block });
    }
    // 静默孤灯共鸣：调暗时 +4 护甲并进入静默
    if (B.light < before && hasResonance(run, 'phantom_wind')) {
      B.block += 4;
      B.quietThisTurn = true;
      fx(cb, 'block', { block: B.block });
      logPush(B, cb, '静默孤灯：调暗灯火，护甲 +4 并进入静默态。', 'relic');
    }
  } else {
    raiseLight(run, B, d, cb);
    logPush(B, cb, '拨亮灯火至【' + ['闷灯', '微灯', '亮灯', '炽辉'][B.light] + '】。', 'info');
  }

  return B.light;
}

/* ==========================================================================
 * 6) 合相
 * ========================================================================== */

/**
 * 合相：每回合一次，将两张手牌合并为一次合击。
 * @param {object} run
 * @param {object} B
 * @param {number} idxA 手牌下标 A
 * @param {number} idxB 手牌下标 B
 * @param {object} [callbacks]
 * @returns {boolean} 是否成功合相
 */
export function mergeCards(run, B, idxA, idxB, callbacks) {
  const cb = callbacks || {};
  if (B.over) return false;
  if (B.mergeUsed) {
    logPush(B, cb, '本回合已经合相过了。', 'warn');
    return false;
  }
  if ((B.oil || 0) < 1) {
    logPush(B, cb, '合相需消耗 1 点灯油。', 'warn');
    return false;
  }

  const a = Number(idxA);
  const b = Number(idxB);
  if (!Number.isInteger(a) || !Number.isInteger(b)) return false;
  if (a === b) return false;
  if (a < 0 || b < 0 || a >= B.hand.length || b >= B.hand.length) return false;

  const cardA = B.hand[a];
  const cardB = B.hand[b];
  if (!cardA || !cardB) return false;

  const combo = previewMerge(cardA, cardB);
  const pp = getPhasePassives(run);

  // 扣 1 灯油并从手牌移除
  B.oil -= 1;
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  B.hand.splice(hi, 1);
  B.hand.splice(lo, 1);
  syncBlankSlots(B);

  B.mergeUsed = true;
  B.mergeMode = false;
  B.mergePick = [];

  let dmg = (combo.dmg || 0) + (combo.dmg > 0 ? (pp.atkBonus || 0) : 0);

  // 皮影敲门扣：每次合相额外 6 点伤害
  if (hasRelic(run, 'shadow_knocker')) {
    dmg += 6;
    relic(cb, 'shadow_knocker', '皮影敲门扣：合相额外造成 6 点伤害。');
  }

  // 双刃重斩可直接破隙打断！
  if (combo.breaks && B.enemy && B.enemy.intent && B.enemy.intent.charge && !B.enemy.stunned) {
    B.enemy.charging = false;
    B.enemy.stunned = true;
    B.enemy.intent = Object.assign({}, B.enemy.intent, { charge: 0 });
    dmg += (pp.breakBonus || 0) + (hasRelic(run, 'barbed_anchor') ? 10 : 0);
    if (hasResonance(run, 'sense_flame')) { B.oil += 1; drawCards(run, B, 1, cb); }
    logPush(B, cb, '合相破隙断纹！打断了 ' + B.enemy.name + ' 的蓄势！', 'break');
    fx(cb, 'break', { enemyId: B.enemy.id, text: '合相破隙!' });
  }

  if (combo.halfArmor && B.enemy) {
    B.enemy.block = Math.floor((B.enemy.block || 0) * 0.5);
  }
  if (combo.acid && B.enemy) {
    B.enemy.acid += combo.acid + (pp.acidBonus || 0);
  }
  if (combo.light) {
    raiseLight(run, B, combo.light, cb);
  }
  if (combo.satiety) {
    B.satiety = clamp(B.satiety + combo.satiety, 0, 10);
  }
  if (combo.ash) {
    run.ash = (run.ash || 0) + combo.ash;
  }
  if (combo.block) {
    B.block += combo.block + (pp.blockBonus || 0);
    fx(cb, 'block', { block: B.block });
  }
  if (combo.draw) {
    drawCards(run, B, combo.draw, cb);
  }
  if (dmg > 0 && B.enemy && B.enemy.hp > 0) {
    damageEnemy(run, B, dmg, {}, cb);
  }

  logPush(B, cb, `合相【${combo.name}】：${cardA.name} + ${cardB.name}（${combo.desc}）`, 'merge');
  fx(cb, 'merge', { cards: [cardA, cardB], dmg: dmg, text: combo.name });

  for (const c of [cardA, cardB]) {
    if (c.exhaust || (combo.exhaustStain && isStain(c))) {
      B.exhaustPile.push(c);
      B.exhaustThisTurn += 1;
    } else {
      B.discardPile.push(c);
    }
  }

  if (B.enemy && B.enemy.hp <= 0) {
    finishBattleVictory(run, B, cb);
  }

  return combo;
}

/* ==========================================================================
 * 7) 焚页
 * ========================================================================== */

/**
 * 焚页：每回合一次，永久焚除一张手牌换取资源。
 * @param {object} run
 * @param {object} B
 * @param {number} handIdx 手牌下标
 * @param {object} [callbacks]
 * @returns {boolean}
 */
export function burnCard(run, B, handIdx, callbacks) {
  const cb = callbacks || {};
  if (B.over) return false;
  if (B.burnUsed) {
    logPush(B, cb, '本回合已经焚页过了。', 'warn');
    return false;
  }

  const idx = Number(handIdx);
  if (!Number.isInteger(idx) || idx < 0 || idx >= B.hand.length) return false;

  const card = B.hand.splice(idx, 1)[0];
  if (!card) return false;
  syncBlankSlots(B);

  B.burnUsed = true;
  B.burnMode = false;
  B.exhaustPile.push(card);
  B.exhaustThisTurn += 1;

  // 饱足 +2，灯油 +1
  B.satiety = clamp(B.satiety + 2, 0, 10);
  B.oil += 1;

  const pp = getPhasePassives(run);
  if (pp.flameBonus > 0 && B.enemy && B.enemy.hp > 0) {
    damageEnemy(run, B, pp.flameBonus, {}, cb);
    logPush(B, cb, `焰相焚页：额外灼烧 ${B.enemy.name} ${pp.flameBonus} 伤。`, 'burn');
  }

  // 污渍牌额外 +1 灰烬
  if (isStain(card)) {
    run.ash = (run.ash || 0) + 1;
  }

  // 封魂古蜡匣：首次焚页抽 1 张
  if (hasRelic(run, 'soul_wax_box') && !B.firstBurnDone) {
    B.firstBurnDone = true;
    relic(cb, 'soul_wax_box', '封魂古蜡匣：首次焚页抽 1 张牌。');
    drawCards(run, B, 1, cb);
  }

  // 饱足 >= 1 时获得 1 点护甲
  if (B.satiety >= 1) {
    B.block += 1;
    fx(cb, 'block', { block: B.block });
  }

  logPush(B, cb, '焚页：' + card.name + '（饱足+2，灯油+1）', 'burn');
  fx(cb, 'exhaust', { card: card });
  fx(cb, 'burn', { card: card, text: '焚页!' });

  if (B.enemy && B.enemy.hp <= 0) finishBattleVictory(run, B, cb);
  return true;
}

/* ==========================================================================
 * 8) 超频
 * ========================================================================== */

/**
 * 超频：每回合一次，以 4 点生命换取 2 灯油与 1 饱足。
 * @returns {boolean}
 */
export function triggerOverdrive(run, B, callbacks) {
  const cb = callbacks || {};
  if (B.over) return false;
  if (B.overdriveUsed) {
    log(cb, '本回合已经超频过了。');
    return false;
  }
  if (B.hp <= 4) {
    log(cb, '生命不足以支付超频代价。');
    return false;
  }

  B.overdriveUsed = true;
  B.hp -= 4;
  run.hp = B.hp;
  B.oil += 2;
  B.satiety = clamp(B.satiety + 1, 0, 10);

  log(cb, '超频：失去 4 点生命，灯油 +2，饱足 +1。');
  fx(cb, 'overdrive', { hp: B.hp, oil: B.oil });

  return true;
}

/* ==========================================================================
 * 9) 使用消耗品
 * ========================================================================== */

/**
 * 使用一件消耗品。
 * @param {object} run
 * @param {object} B
 * @param {number} bagIdx consumables 数组下标
 * @param {object} [callbacks]
 * @returns {boolean}
 */
export function useConsumable(run, B, bagIdx, callbacks) {
  const cb = callbacks || {};
  if (!Array.isArray(run.consumables)) return false;
  const idx = Number(bagIdx);
  if (!Number.isInteger(idx) || idx < 0 || idx >= run.consumables.length) return false;

  const id = run.consumables[idx];
  if (!id) return false;

  switch (id) {
    case 'mute_vial': {
      // 本回合静音且灯明 -1，获得 6 护甲
      B.quietThisTurn = true;
      adjustLight(run, B, -1, cb);
      B.block += 6;
      fx(cb, 'block', { block: B.block });
      log(cb, '哑油闭声瓶：进入静音，灯明 -1，护甲 +6。');
      break;
    }
    case 'acid_bomb': {
      // 6 点伤害并施加 6 层酸蚀
      if (B.enemy && B.enemy.hp > 0) {
        damageEnemy(run, B, 6, {}, cb);
        B.enemy.acid += 6;
        fx(cb, 'acid', { enemyId: B.enemy.id, acid: B.enemy.acid });
      }
      log(cb, '沸酸泥弹：造成 6 点伤害并施加 6 层酸蚀。');
      break;
    }
    case 'liver_paste': {
      healPlayer(run, B, 14, cb);
      log(cb, '炙烤肝膏：回复 14 点生命。');
      break;
    }
    case 'wax_tube': {
      B.oil += 2;
      fx(cb, 'oil', { oil: B.oil });
      drawCards(run, B, 2, cb);
      log(cb, '封魂蜡筒：灯油 +2，抽 2 张牌。');
      break;
    }
    case 'moss_powder': {
      // 清除手牌中全部污蚀牌，器晦 -1
      cleanseStainFromHand(run, B, 99, cb);
      run.curse = Math.max(0, (run.curse || 0) - 1);
      log(cb, '净苔清瘴散：清除全部污蚀牌，器晦 -1。');
      break;
    }
    case 'white_jade_vial': {
      healPlayer(run, B, 8, cb);
      B.baseAtkBonus += 2;
      log(cb, '白玉净油：回复 8 生命，本场战斗攻击 +2。');
      break;
    }
    default: {
      log(cb, '未知消耗品：' + id);
      return false;
    }
  }

  // 消耗
  run.consumables.splice(idx, 1);
  fx(cb, 'consumable', { id: id });

  if (B.enemy && B.enemy.hp <= 0) {
    finishBattleVictory(run, B, cb);
  }

  return true;
}

/* ==========================================================================
 * 10) 结束回合
 * ========================================================================== */

/**
 * 结束玩家回合，结算敌方行动并进入下一回合。
 * @param {object} run
 * @param {object} B
 * @param {object} [callbacks]
 * @returns {'victory'|'defeat'|'ongoing'}
 */
export function endTurn(run, B, callbacks) {
  const cb = callbacks || {};
  if (B.over) return B.result || 'ongoing';

  syncBlankSlots(B);
  const pp = getPhasePassives(run);

  /* ---------- 1. 留白格位加成 ---------- */
  if (B.weather === 'fog_day' && B.blankSlots >= 2) {
    B.block += 2;
    fx(cb, 'block', { block: B.block });
  }
  if (hasResonance(run, 'earth_wind') && B.blankSlots > 0) {
    B.block += B.blankSlots * 2;
    fx(cb, 'block', { block: B.block });
  }
  if (B.blankSlots >= 2) {
    if (pp.blankBlock > 0) B.block += pp.blankBlock;
    if (pp.blankDraw > 0) B.nextTurnDraw = (B.nextTurnDraw || 0) + pp.blankDraw;
    if (pp.blankAtk > 0) B.nextTurnAtkBonus = (B.nextTurnAtkBonus || 0) + pp.blankAtk;
  }

  /* ---------- 2. 天候回合结束效果 ---------- */
  if (B.weather === 'black_miasma') {
    if (B.light >= 3) {
      damagePlayer(run, B, 2, cb);
      logPush(B, cb, '黑瘴夜：灯火过亮，受 2 点瘴灼。', 'danger');
    } else if (B.light <= 1) {
      B.block += 3;
      fx(cb, 'block', { block: B.block });
      logPush(B, cb, '黑瘴夜：灯火低垂，护甲 +3。', 'info');
    }
  }
  if (B.weather === 'ash_frost' && B.oil === 0) {
    run.curse = (run.curse || 0) + 1;
    logPush(B, cb, '枯眠灰霜：灯油耗尽，器晦 +1。', 'danger');
  }

  /* ---------- 3. 手牌污渍惩罚 ---------- */
  for (const c of B.hand) {
    if (!isStain(c)) continue;
    const cf = cardFx(c);
    if (c.id === 'rust_sludge' || cf.endTurnDmg === 2) {
      damagePlayer(run, B, 2, cb);
    }
    if (c.id === 'rebloom_vine') {
      damagePlayer(run, B, 2, cb);
      if (B.enemy) {
        B.enemy.block += 3;
        fx(cb, 'block', { target: 'enemy', block: B.enemy.block });
      }
    }
  }

  /* ---------- 4. 敌方酸蚀（2× 融甲） / 灼烧结算 ---------- */
  const enemy = B.enemy;
  if (enemy && enemy.hp > 0) {
    if (enemy.acid > 0) {
      let acidPower = enemy.acid + (B.weather === 'acid_rain' ? 2 : 0);
      let armorMelted = 0;
      if (enemy.block > 0) {
        armorMelted = Math.min(enemy.block, acidPower * 2);
        enemy.block -= armorMelted;
        acidPower = Math.max(0, acidPower - Math.ceil(armorMelted / 2));
      }
      const dealt = acidPower > 0 ? damageEnemy(run, B, acidPower, { ignoreBlock: true }, cb) : 0;
      logPush(B, cb, `${enemy.name} 酸蚀结算：${armorMelted ? `融甲 ${armorMelted} ` : ''}${dealt ? `扣血 ${dealt}` : ''}`, 'acid');
      if (B.weather !== 'acid_rain') enemy.acid = Math.max(0, enemy.acid - 1);
      else enemy.acid = Math.max(0, enemy.acid - 0); // 酸雨季酸蚀不衰减！
      if (hasResonance(run, 'acid_rust')) {
        enemy.block = Math.max(0, enemy.block - 2);
        B.satiety = clamp(B.satiety + 1, 0, 10);
      }
    }
    if (enemy.hp > 0 && enemy.burn > 0) {
      const bDmg = enemy.burn + (B.weather === 'ash_frost' ? 3 : 0);
      damageEnemy(run, B, bDmg, {}, cb);
      logPush(B, cb, `${enemy.name} 受灼烧 ${bDmg} 点伤害。`, 'burn');
      enemy.burn = Math.max(0, enemy.burn - 1);
    }
  }

  // 敌人可能已被 DOT 打死
  if (enemy && enemy.hp <= 0) {
    finishBattleVictory(run, B, cb);
    return 'victory';
  }

  /* ---------- 5. 敌方意图结算 ---------- */
  if (enemy && enemy.hp > 0 && enemy.stunned) {
    enemy.stunned = false;
    logPush(B, cb, `${enemy.name} 破隙失衡，本回合无法行动！`, 'break');
    fx(cb, 'break', { enemyId: enemy.id, text: '失衡跳过!' });
  } else if (enemy && enemy.hp > 0 && enemy.intent) {
    const intent = enemy.intent;
    const hits = Math.max(1, Number(intent.hits) || 1);

    if (intent.dmg > 0) {
      for (let h = 0; h < hits; h++) {
        let hitDmg = intent.dmg;
        if (!B.firstHitTaken && pp.firstHitDR > 0) {
          hitDmg = Math.max(0, hitDmg - pp.firstHitDR);
          B.firstHitTaken = true;
        }
        damagePlayer(run, B, hitDmg, cb);
        // 反照伤害
        if (B.reflect > 0 && enemy.hp > 0) {
          damageEnemy(run, B, B.reflect, {}, cb);
        }
      }
    }

    if (intent.block) {
      enemy.block += intent.block;
      fx(cb, 'block', { target: 'enemy', block: enemy.block });
    }
    if (intent.acid) {
      run.curse = (run.curse || 0) + 1;
      logPush(B, cb, enemy.name + ' 的酸涎腐蚀灯器，器晦 +1。', 'danger');
    }
    if (intent.buffAtk) {
      enemy.atkBuff = (enemy.atkBuff || 0) + intent.buffAtk;
    }
    if (intent.charge) {
      enemy.charging = true;
    }
    if (intent.dimPlayer) {
      B.light = clamp(B.light - intent.dimPlayer, LIGHT_MIN, LIGHT_MAX);
      fx(cb, 'light', { light: B.light });
    }
    // 污渍牌塞入弃牌堆
    if (intent.stainCard && CARDS[intent.stainCard]) {
      const stain = createCardInstance(intent.stainCard, false);
      stain.uid = nextUid(intent.stainCard);
      B.discardPile.push(stain);
      logPush(B, cb, enemy.name + ' 塞入「' + stain.name + '」。', 'danger');
    }

    // 锈相单相被动：敌行动后自动叠酸蚀
    if (pp.counterAcid > 0 && enemy.hp > 0) {
      enemy.acid += pp.counterAcid;
    }

    logPush(B, cb, enemy.name + ' 施展「' + intent.name + '」。', 'enemy');
    fx(cb, 'enemyMove', { intent: intent });
  }

  /* ---------- 6. 玩家败北判定 ---------- */
  if (B.hp <= 0) {
    B.hp = 0;
    run.hp = 0;
    B.over = true;
    B.result = 'defeat';
    log(cb, '灯灭……你倒在了 ' + (enemy ? enemy.name : '瘴气') + ' 面前。');
    fx(cb, 'defeat', {});
    return 'defeat';
  }

  if (enemy && enemy.hp <= 0) {
    finishBattleVictory(run, B, cb);
    return 'victory';
  }

  /* ---------- 7. 进入下一回合 ---------- */
  advanceTurn(run, B, cb);

  return 'ongoing';
}

/** 推进到下一回合 */
function advanceTurn(run, B, cb) {
  B.turn += 1;
  run.turnsTotal = (run.turnsTotal || 0) + 1;

  const pp = getPhasePassives(run);

  // 土相 Lv2/3 保留护甲
  B.block = Math.min(B.block, pp.retainBlock || 0);
  B.reflect = 0;
  B.cardsPlayedThisTurn = 0;
  B.exhaustThisTurn = 0;
  B.firstAtkDone = false;
  B.firstHitTaken = false;
  B.firstLightUpDone = false;
  B.firstManualLightDone = false;
  B.firstBurnDone = false;
  B.freeLightLeft = 1;
  B.overdriveUsed = false;
  B.mergeUsed = false;
  B.mergeMode = false;
  B.mergePick = [];
  B.burnUsed = false;
  B.burnMode = false;
  B.quietThisTurn = false;

  // 灯油回复
  let oil = run.maxOil;
  if (B.nextTurnOil) {
    oil += B.nextTurnOil;
    B.nextTurnOil = 0;
  }
  // 饱足 >= 2 时每两回合额外 +1 灯油
  if (B.satiety >= 2 && B.turn % 2 === 0) {
    oil += 1;
  }
  B.oil = oil;
  B.oilMax = run.maxOil;

  // 敌方推进意图 + 锈相护甲衰减
  const enemy = B.enemy;
  if (enemy) {
    if (pp.enemyBlockDecay > 0 && enemy.block > 0) {
      enemy.block = Math.max(0, enemy.block - pp.enemyBlockDecay);
    }
    enemy.moveIdx = (enemy.moveIdx + 1) % Math.max(1, enemy._def.moves.length);
    enemy.intent = buildIntent(enemy, enemy._def);
    enemy.nextIntent = buildIntent({ ...enemy, moveIdx: enemy.moveIdx + 1 }, enemy._def);
    enemy.alerted = false;

    // 焰相：灯明>=2 时回合开始灼烧敌人
    if (pp.turnBurn > 0 && B.light >= 2 && enemy.hp > 0) {
      enemy.burn = (enemy.burn || 0) + pp.turnBurn;
      logPush(B, cb, `焰相灼烧：${enemy.name} 灼烧 +${pp.turnBurn}`, 'burn');
    }
  }

  // 手牌全部弃掉，重新抽 5 张（风相留白额外抽牌）
  while (B.hand.length > 0) {
    const c = B.hand.pop();
    B.discardPile.push(c);
  }
  syncBlankSlots(B);

  const drawCount = DRAW_PER_TURN + (B.nextTurnDraw || 0);
  B.nextTurnDraw = 0;
  drawCards(run, B, drawCount, cb);

  fx(cb, 'turnStart', { turn: B.turn });
  logPush(B, cb, '—— 第 ' + B.turn + ' 回合 ——', 'turn');
}

/** 战斗胜利结算 */
function finishBattleVictory(run, B, cb) {
  if (B.over) return;
  B.over = true;
  B.result = 'victory';

  const enemy = B.enemy;
  run.kills = (run.kills || 0) + 1;

  // 基础燃元 / 灰烬掉落
  let yuan = 0;
  let ashDrop = 0;
  if (enemy && enemy._def) {
    const def = enemy._def;
    const lo = def.yuanMin || 0;
    const hi = def.yuanMax || lo;
    yuan = Math.floor(lo + Math.random() * (Math.max(lo, hi) - lo + 1));
    if (hasRelic(run, 'hound_whistle')) {
      yuan = Math.round(yuan * 1.25);
      relic(cb, 'hound_whistle', '腐獢嗅骨哨：燃元收益 +25%。');
    }
    ashDrop = def.ashDrop || 0;
    run.ash = (run.ash || 0) + ashDrop;
  }
  B.lootYuan = yuan;
  B.lootAsh = ashDrop;
  run.yuan = (run.yuan || 0) + yuan;
  run.score = (run.score || 0) + yuan;

  // 战斗结束把 hp 写回 run
  run.hp = B.hp;
  run.satiety = B.satiety;
  run.light = B.light;

  log(cb, '战斗胜利！获得 ' + yuan + ' 燃元。');
  fx(cb, 'victory', { yuan: yuan });
}

/* ==========================================================================
 * 11) 胜利奖励
 * ========================================================================== */

/**
 * 生成战斗胜利后的奖励。
 * @param {object} run
 * @param {object} B
 * @param {function(): number} [rng]
 * @returns {{yuan:number, ash:number, cardChoices:Array<object>, phaseChoices:Array<object>, relicReward:object|null}}
 */
export function generateVictoryRewards(run, B, rng) {
  const rand = typeof rng === 'function' ? rng : Math.random;
  const enemyDef = (B && B.enemy && B.enemy._def) ? B.enemy._def : null;
  const tier = enemyDef ? enemyDef.tier : 'normal';

  // —— 燃元 / 灰烬（优先复用结算值，避免二次掷骰不一致） ——
  let yuan = 0;
  let ash = 0;
  if (B && B.lootYuan !== undefined) {
    yuan = B.lootYuan;
    ash = B.lootAsh || 0;
  } else if (enemyDef) {
    const lo = enemyDef.yuanMin || 0;
    const hi = enemyDef.yuanMax || lo;
    let r = Number(rand());
    if (!Number.isFinite(r)) r = 0;
    r = Math.abs(r) % 1;
    yuan = Math.floor(lo + r * (Math.max(lo, hi) - lo + 1));
    if (hasRelic(run, 'hound_whistle')) yuan = Math.round(yuan * 1.25);
    ash = enemyDef.ashDrop || 0;
  }

  // —— 正典主相（每名敌人固定掉落的相性） ——
  const primaryPhaseId = (enemyDef && enemyDef.dropPhase)
    || (enemyDef && Array.isArray(enemyDef.phasePool) && enemyDef.phasePool[0])
    || 'acid';

  // —— 卡牌三选一（按当前幕的奖励池；至少 1 张贴合敌人的生态亲和） ——
  const actNum = clamp((run.actIndex || 0) + 1, 1, 3);
  const pool = getRewardPool(actNum).slice();
  const cardChoices = [];
  while (cardChoices.length < 3 && pool.length > 0) {
    let r = Number(rand());
    if (!Number.isFinite(r)) r = 0;
    r = Math.abs(r) % 1;
    const i = Math.floor(r * pool.length);
    cardChoices.push(pool.splice(i, 1)[0]);
  }
  // 生态亲和：酸/锈 → 蚀(acid)；铁/土 → 技/攻；焰/幻 → 灯(lamp)；风/识 → 攻/技
  const AFFINITY = {
    acid: ['acid'],
    rust: ['acid'],
    iron: ['skill', 'atk'],
    earth: ['skill', 'atk'],
    flame: ['lamp'],
    phantom: ['lamp'],
    wind: ['atk', 'skill'],
    sense: ['atk', 'skill']
  };
  const affinityKinds = AFFINITY[primaryPhaseId] || [];
  if (cardChoices.length > 0 && affinityKinds.length > 0) {
    const hasAffinity = cardChoices.some(function (c) {
      return c && affinityKinds.indexOf(c.kind) !== -1;
    });
    if (!hasAffinity) {
      // 从奖励池中找一张亲和卡替换第 0 张（并把它放回池中避免丢失）
      for (let i = 0; i < pool.length; i++) {
        const cand = pool[i];
        if (cand && affinityKinds.indexOf(cand.kind) !== -1) {
          const replaced = cardChoices[0];
          cardChoices[0] = cand;
          pool.splice(i, 1);
          if (replaced) pool.push(replaced);
          break;
        }
      }
    }
  }

  // —— 相性掉落：主相固定，首领额外可掉落池中第二相（等级按幕数 1/2/3） ——
  const phaseChoices = [];
  const phaseLevel = clamp(actNum, 1, 3);
  const phasePool = enemyDef && Array.isArray(enemyDef.phasePool) ? enemyDef.phasePool.slice() : [];

  // 构造一个相性掉落对象（含群名/颜色/等级/三段式当前段名与描述）
  function makeDroppedPhase(pid) {
    const p = PHASES[pid];
    if (!p) return null;
    const stageIdx = clamp(phaseLevel - 1, 0, 2);
    const stages = Array.isArray(p.stages) ? p.stages : [];
    const stage = stages[stageIdx] || stages[stages.length - 1] || {};
    return {
      id: p.id || pid,
      groupName: p.groupName,
      color: p.color,
      level: phaseLevel,
      name: p.name || p.groupName,
      stageName: stage.name || '',
      stageDesc: stage.description || stage.desc || ''
    };
  }

  const droppedPhase = makeDroppedPhase(primaryPhaseId);
  if (droppedPhase) phaseChoices.push(droppedPhase);

  // 首领且相性池多于一条：额外给出第二相（随机/确定性兜底）
  if (droppedPhase && tier === 'boss' && phasePool.length > 1) {
    const spares = phasePool.filter(function (pid) { return pid !== primaryPhaseId; });
    if (spares.length > 0) {
      let r = Number(rand());
      if (!Number.isFinite(r)) r = 0;
      r = Math.abs(r) % 1;
      const secondary = makeDroppedPhase(spares[Math.floor(r * spares.length)]);
      if (secondary) phaseChoices.push(secondary);
    }
  }

  // —— 遗物奖励：普通怪无，精锐 / 首领必得未拥有遗物 ——
  let relicReward = null;
  if (tier === 'elite' || tier === 'boss') {
    const got = getRandomRelic(run.relics || [], rand);
    if (got) relicReward = got;
  }

  return {
    yuan: yuan,
    ash: ash,
    cardChoices: cardChoices,
    droppedPhase: droppedPhase,
    phaseChoices: phaseChoices,
    relicReward: relicReward
  };
}

/* ==========================================================================
 * 12) 相性装配
 * ========================================================================== */

/**
 * 处理一次相性选择结果。
 *  action: 'socket' 装入/替换灯槽 | 'feed' 喂养升级 | 'wash' 半吞转化
 * @param {object} run
 * @param {string} phaseId 相性 id
 * @param {'socket'|'feed'|'wash'} action
 * @param {number} [slotIdx] 灯槽下标（socket 时使用）
 * @param {{free?: boolean}} [opts] 选项：free 为真时喂养不消耗灰烬（胜利奖励场景）
 * @returns {object|boolean} 成功返回结果描述对象，失败返回 false
 */
export function applyPhaseChoice(run, phaseId, action, slotIdx, opts) {
  if (!run || !phaseId) return false;
  const phase = PHASES[phaseId];
  if (!phase) return false;

  if (!Array.isArray(run.lampSlots)) run.lampSlots = [null, null, null];

  /* ---------- 装入灯槽 ---------- */
  if (action === 'socket') {
    let idx = Number(slotIdx);
    if (!Number.isInteger(idx) || idx < 0 || idx >= run.lampSlots.length) {
      // 未指定槽位：优先找空槽
      idx = run.lampSlots.indexOf(null);
      if (idx === -1) idx = 0; // 全满则替换 0 号
    }

    // 若该相性已在别的槽位，先清掉旧位置避免重复
    for (let i = 0; i < run.lampSlots.length; i++) {
      const s = run.lampSlots[i];
      if (s && s.id === phaseId && i !== idx) run.lampSlots[i] = null;
    }

    const prev = run.lampSlots[idx];
    // 若替换的是同名相性，保留其等级
    const level = (prev && prev.id === phaseId) ? prev.level : 1;
    run.lampSlots[idx] = { id: phaseId, level: level };

    return { action: 'socket', slotIdx: idx, phaseId: phaseId, level: level, replaced: prev || null };
  }

  /* ---------- 喂养升级 ---------- */
  if (action === 'feed') {
    // 找到该相性的灯槽
    let target = -1;
    for (let i = 0; i < run.lampSlots.length; i++) {
      const s = run.lampSlots[i];
      if (s && s.id === phaseId) { target = i; break; }
    }
    if (target === -1) return false;

    const slot = run.lampSlots[target];
    if (slot.level >= 3) return false; // 已满相

    const free = !!(opts && opts.free) || (run.ash || 0) <= 0;
    if (!free) {
      run.ash -= 1;
    }
    slot.level += 1;

    return {
      action: 'feed',
      slotIdx: target,
      phaseId: phaseId,
      level: slot.level,
      cost: free ? 0 : 1
    };
  }

  /* ---------- 半吞（洗相 / 全吞化灰） ---------- */
  if (action === 'wash') {
    run.satiety = clamp((run.satiety || 0) + 2, 0, 10);
    run.ash = (run.ash || 0) + 1;
    // 菌火饱眠余韵：全吞化灰后余火回护，回复 4 点生命
    const maxHp = Number(run.maxHp) > 0 ? Number(run.maxHp) : 65;
    const hpBefore = Number(run.hp) || 0;
    const hpAfter = Math.min(maxHp, hpBefore + 4);
    run.hp = hpAfter;

    return {
      action: 'wash',
      phaseId: phaseId,
      satiety: run.satiety,
      ash: run.ash,
      healed: hpAfter - hpBefore
    };
  }

  return false;
}

/* ==========================================================================
 * 默认导出（便于整体引入）
 * ========================================================================== */

export default {
  HAND_SLOTS,
  DRAW_PER_TURN,
  LIGHT_MIN,
  LIGHT_MAX,
  createRunState,
  getSatietyTier,
  getPhasePassives,
  previewMerge,
  computeCardPreview,
  startBattle,
  playCard,
  adjustLight,
  mergeCards,
  burnCard,
  triggerOverdrive,
  useConsumable,
  endTurn,
  generateVictoryRewards,
  applyPhaseChoice
};
