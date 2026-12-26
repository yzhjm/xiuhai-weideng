/**
 * cards.js —— 修海微灯 · 卡牌数据表
 * 纯浏览器 ES Module，不依赖任何引擎 / UI / Node 内置模块。
 * 42 张正典卡（初始牌构成 10 张 + 奖励/商摊/成长 28 张 + 污渍 4 张）。
 */

/** 初始牌组构成（id + 数量） */
export const STARTER_DECK = [
  'bone_blade', 'bone_blade', 'bone_blade',
  'iron_guard', 'iron_guard', 'iron_guard',
  'wick_up',
  'wick_down',
  'crude_acid',
  'silent_step'
];

/** 卡牌美术资源 */
const ART = {
  atk: 'assets/cards/card_atk.jpg',
  skill: 'assets/cards/card_skill.jpg',
  lamp: 'assets/cards/card_lamp.jpg',
  acid: 'assets/cards/card_acid.jpg',
  stain: 'assets/cards/card_stain.jpg'
};

/** 箔面：酸 / 稀有 -> 属相油膜；灯 / 污渍 -> 异相冷铁；普通攻防 -> 素面古铜 */
function foilOf(kind, rarity) {
  if (rarity === 'stain' || kind === 'lamp') return 'anomaly';
  if (kind === 'acid' || rarity === 'rare') return 'aspect';
  return 'default';
}

/** 规格构造器：把纸面规格展开为正典卡对象 */
function C(spec) {
  const base = spec.base || {};
  const upg = spec.upg || {};
  const kind = spec.kind;
  const rarity = spec.rarity || 'common';
  const foil = spec.foil || foilOf(kind, rarity);
  const upgradedName = upg.name || (spec.name + '+');
  const upgradedCost = upg.cost !== undefined ? upg.cost : spec.cost;
  return {
    id: spec.id,
    name: spec.name,
    kind: kind,
    cost: spec.cost,
    art: spec.art || ART[kind] || ART.atk,
    foil: foil,
    rarity: rarity,
    actMin: spec.actMin === undefined ? 1 : spec.actMin,
    desc: spec.desc,
    fx: Object.assign({}, base),
    exhaust: spec.exhaust === true,
    unplayable: spec.unplayable === true,
    upgraded: {
      name: upgradedName,
      cost: upgradedCost,
      desc: upg.desc || spec.desc,
      fx: Object.assign({}, base, upg.fx || {})
    }
  };
}

const SPECS = [
  /* ---------- 初始牌（6 种 / 10 张） ---------- */
  {
    id: 'bone_blade', name: '拆骨短刃', kind: 'atk', cost: 1, rarity: 'common',
    desc: '造成 6 点伤害。',
    base: { dmg: 6 },
    upg: { desc: '造成 9 点伤害。', fx: { dmg: 9 } }
  },
  {
    id: 'iron_guard', name: '铁皮防风护', kind: 'skill', cost: 1, rarity: 'common',
    desc: '获得 5 点护甲。',
    base: { block: 5 },
    upg: { desc: '获得 8 点护甲。', fx: { block: 8 } }
  },
  {
    id: 'wick_up', name: '拧亮灯芯', kind: 'lamp', cost: 0, rarity: 'common',
    desc: '灯明 +1，抽 1 张牌。',
    base: { light: 1, draw: 1 },
    upg: { desc: '灯明 +1，抽 2 张牌。', fx: { light: 1, draw: 2 } }
  },
  {
    id: 'wick_down', name: '掐暗灯火', kind: 'lamp', cost: 0, rarity: 'common',
    desc: '灯明 -1，获得 4 点护甲。',
    base: { light: -1, block: 4 },
    upg: { desc: '灯明 -1，获得 7 点护甲。', fx: { light: -1, block: 7 } }
  },
  {
    id: 'crude_acid', name: '粗制酸囊', kind: 'acid', cost: 1, rarity: 'common',
    desc: '造成 4 点伤害，施加 3 层酸蚀。',
    base: { dmg: 4, acid: 3 },
    upg: { desc: '造成 6 点伤害，施加 5 层酸蚀。', fx: { dmg: 6, acid: 5 } }
  },
  {
    id: 'silent_step', name: '静默步', kind: 'skill', cost: 1, rarity: 'common',
    desc: '获得 4 点护甲，灯明 -1，抽 1 张牌。',
    base: { block: 4, light: -1, draw: 1 },
    upg: { desc: '获得 6 点护甲，灯明 -1，抽 1 张牌。', fx: { block: 6, light: -1, draw: 1 } }
  },

  /* ---------- 第 1 幕奖励池（14 张） ---------- */
  {
    id: 'acid_sprayer', name: '沸酸喷壶', kind: 'acid', cost: 1, rarity: 'common', actMin: 1,
    desc: '造成 5 点伤害，施加 4 层酸蚀。',
    base: { dmg: 5, acid: 4 },
    upg: { desc: '造成 7 点伤害，施加 6 层酸蚀。', fx: { dmg: 7, acid: 6 } }
  },
  {
    id: 'iron_wedge', name: '断纹铁楔', kind: 'atk', cost: 1, rarity: 'common', actMin: 1,
    desc: '造成 7 点伤害。若敌方有破隙，额外造成 6 点伤害；并使其获得 1 层充能。',
    base: { dmg: 7, breakBonus: 6, breaks: true, charge: 1 },
    upg: { desc: '造成 10 点伤害。若敌方有破隙，额外造成 8 点伤害；并使其获得 1 层充能。', fx: { dmg: 10, breakBonus: 8, breaks: true, charge: 1 } }
  },
  {
    id: 'ember_burn', name: '余烬灼烧', kind: 'lamp', cost: 1, rarity: 'common', actMin: 1,
    desc: '造成 6 点伤害，施加 3 层焚页，饱足 +1。',
    base: { dmg: 6, burn: 3, satiety: 1 },
    upg: { desc: '造成 8 点伤害，施加 5 层焚页，饱足 +1。', fx: { dmg: 8, burn: 5, satiety: 1 } }
  },
  {
    id: 'lead_ward', name: '铅衬重盾', kind: 'skill', cost: 2, rarity: 'common', actMin: 1,
    desc: '获得 13 点护甲。',
    base: { block: 13 },
    upg: { desc: '获得 17 点护甲。', fx: { block: 17 } }
  },
  {
    id: 'spore_sip', name: '孢子浅啜', kind: 'skill', cost: 0, rarity: 'uncommon', actMin: 1,
    desc: '获得 1 份灯油，饱足 +1。消耗。',
    base: { oil: 1, satiety: 1 },
    exhaust: true,
    upg: { desc: '获得 2 份灯油，饱足 +1。消耗。', fx: { oil: 2, satiety: 1 } }
  },
  {
    id: 'quiet_breath', name: '借影敛息', kind: 'skill', cost: 1, rarity: 'common', actMin: 1,
    desc: '获得 6 点护甲；本回合留白 +3（留白额外提供护甲）。',
    base: { block: 6, blankBlock: 3 },
    upg: { desc: '获得 8 点护甲；本回合留白 +4。', fx: { block: 8, blankBlock: 4 } }
  },
  {
    id: 'heavy_oil', name: '重油倾注', kind: 'lamp', cost: 1, rarity: 'uncommon', actMin: 1,
    desc: '获得 2 份灯油，灯明 +1。',
    base: { oil: 2, light: 1 },
    upg: { desc: '获得 3 份灯油，灯明 +2。', fx: { oil: 3, light: 2 } }
  },
  {
    id: 'acid_burst', name: '蚀浆爆囊', kind: 'acid', cost: 2, rarity: 'uncommon', actMin: 1,
    desc: '造成 8 点伤害，施加 7 层酸蚀，并熔蚀敌方全部护甲。',
    base: { dmg: 8, acid: 7, meltArmor: true },
    upg: { desc: '造成 11 点伤害，施加 9 层酸蚀，并熔蚀敌方全部护甲。', fx: { dmg: 11, acid: 9, meltArmor: true } }
  },
  {
    id: 'folding_bolt', name: '折叠铁弩', kind: 'atk', cost: 1, rarity: 'common', actMin: 1,
    desc: '造成 4 点伤害 2 次。',
    base: { dmg: 4, hits: 2 },
    upg: { desc: '造成 6 点伤害 2 次。', fx: { dmg: 6, hits: 2 } }
  },
  {
    id: 'ash_reap', name: '拾灰割礼', kind: 'atk', cost: 1, rarity: 'uncommon', actMin: 1,
    desc: '造成 5 点伤害，每有 1 张灰页额外 +2 伤害，抽 1 张牌。',
    base: { dmg: 5, bonusPerAsh: 2, draw: 1 },
    upg: { desc: '造成 7 点伤害，每有 1 张灰页额外 +3 伤害，抽 1 张牌。', fx: { dmg: 7, bonusPerAsh: 3, draw: 1 } }
  },
  {
    id: 'lantern_eye', name: '微灯照隙', kind: 'lamp', cost: 1, rarity: 'uncommon', actMin: 1,
    desc: '抽 2 张牌，施加 2 层酸蚀，并令敌方获得 1 层充能。',
    base: { draw: 2, applyAcid: 2, breaks: true, charge: 1 },
    upg: { desc: '抽 3 张牌，施加 3 层酸蚀，并令敌方获得 1 层充能。', fx: { draw: 3, applyAcid: 3, breaks: true, charge: 1 } }
  },
  {
    id: 'co_oil_pact', name: '共油薪火', kind: 'lamp', cost: 1, rarity: 'uncommon', actMin: 1,
    desc: '获得 5 点护甲，1 份灯油，抽 1 张牌。',
    base: { block: 5, oil: 1, draw: 1 },
    upg: { desc: '获得 8 点护甲，1 份灯油，抽 1 张牌。', fx: { block: 8, oil: 1, draw: 1 } }
  },
  {
    id: 'moss_filter', name: '蓝藓滤息', kind: 'skill', cost: 1, rarity: 'common', actMin: 1,
    desc: '获得 7 点护甲，洗炼 1 张污渍。',
    base: { block: 7, cleanseStain: 1 },
    upg: { desc: '获得 9 点护甲，洗炼 2 张污渍。', fx: { block: 9, cleanseStain: 2 } }
  },
  {
    id: 'bamboo_frog', name: '哨鸣萤蛙', kind: 'lamp', cost: 0, rarity: 'common', actMin: 1,
    desc: '造成 3 点伤害，抽 1 张牌，进入留白态。',
    base: { dmg: 3, draw: 1, quiet: true },
    upg: { desc: '造成 5 点伤害，抽 1 张牌，进入留白态。', fx: { dmg: 5, draw: 1, quiet: true } }
  },

  /* ---------- 第 2 幕奖励池（10 张） ---------- */
  {
    id: 'half_swallow', name: '半吞洗相', kind: 'skill', cost: 1, rarity: 'uncommon', actMin: 2,
    desc: '饱足 +2，获得 5 点护甲，抽 1 张牌。',
    base: { satiety: 2, block: 5, draw: 1 },
    upg: { desc: '饱足 +2，获得 7 点护甲，抽 2 张牌。', fx: { satiety: 2, block: 7, draw: 2 } }
  },
  {
    id: 'fungi_devour', name: '菌火吞毒', kind: 'acid', cost: 1, rarity: 'rare', actMin: 2,
    desc: '造成 6 点伤害，吞噬敌方全部酸蚀并每层额外 +3 伤害，饱足 +2。',
    base: { dmg: 6, consumeAcidDmg: 3, satiety: 2 },
    upg: { desc: '造成 8 点伤害，吞噬敌方全部酸蚀并每层额外 +4 伤害，饱足 +2。', fx: { dmg: 8, consumeAcidDmg: 4, satiety: 2 } }
  },
  {
    id: 'black_anchor', name: '黑水铁锚', kind: 'atk', cost: 2, rarity: 'rare', actMin: 2,
    desc: '造成 14 点伤害。若敌方有破隙，额外造成 10 点伤害；并使其获得 1 层充能。',
    base: { dmg: 14, breaks: true, charge: 1, breakBonus: 10 },
    upg: { desc: '造成 18 点伤害。若敌方有破隙，额外造成 13 点伤害；并使其获得 1 层充能。', fx: { dmg: 18, breaks: true, charge: 1, breakBonus: 13 } }
  },
  {
    id: 'double_canister', name: '双腔蜡筒', kind: 'skill', cost: 1, rarity: 'uncommon', actMin: 2,
    desc: '获得 9 点护甲，下回合获得 1 份灯油。',
    base: { block: 9, nextTurnOil: 1 },
    upg: { desc: '获得 12 点护甲，下回合获得 2 份灯油。', fx: { block: 12, nextTurnOil: 2 } }
  },
  {
    id: 'bone_saw', name: '裂骨锯刃', kind: 'atk', cost: 1, rarity: 'uncommon', actMin: 2,
    desc: '造成 9 点伤害；若敌方有酸蚀，额外造成 5 点伤害。',
    base: { dmg: 9, vsAcidBonus: 5 },
    upg: { desc: '造成 12 点伤害；若敌方有酸蚀，额外造成 7 点伤害。', fx: { dmg: 12, vsAcidBonus: 7 } }
  },
  {
    id: 'mute_shroud', name: '哑油闭幕', kind: 'skill', cost: 1, rarity: 'uncommon', actMin: 2,
    desc: '获得 8 点护甲，灯明 -2，进入留白态。',
    base: { block: 8, light: -2, quiet: true },
    upg: { desc: '获得 11 点护甲，灯明 -2，进入留白态。', fx: { block: 11, light: -2, quiet: true } }
  },
  {
    id: 'lamp_spear', name: '执灯突刺', kind: 'atk', cost: 1, rarity: 'common', actMin: 2,
    desc: '造成 6 点伤害，每点灯明额外 +3 伤害。',
    base: { dmg: 6, perLightBonus: 3 },
    upg: { desc: '造成 8 点伤害，每点灯明额外 +4 伤害。', fx: { dmg: 8, perLightBonus: 4 } }
  },
  {
    id: 'ash_furnace', name: '炭房淬火', kind: 'lamp', cost: 1, rarity: 'uncommon', actMin: 2,
    desc: '造成 7 点伤害，饱足 +1，获得 4 点护甲。',
    base: { dmg: 7, satiety: 1, block: 4 },
    upg: { desc: '造成 10 点伤害，饱足 +1，获得 6 点护甲。', fx: { dmg: 10, satiety: 1, block: 6 } }
  },
  {
    id: 'white_jade_oil', name: '白玉净燃', kind: 'lamp', cost: 0, rarity: 'rare', actMin: 2,
    desc: '获得 2 份灯油，回复 3 点生命。消耗。',
    base: { oil: 2, heal: 3 },
    exhaust: true,
    upg: { desc: '获得 3 份灯油，回复 5 点生命。消耗。', fx: { oil: 3, heal: 5 } }
  },
  {
    id: 'mirror_glare', name: '骨镜反照', kind: 'skill', cost: 1, rarity: 'uncommon', actMin: 2,
    desc: '获得 8 点护甲，本回合反照 5 点伤害。',
    base: { block: 8, reflect: 5 },
    upg: { desc: '获得 11 点护甲，本回合反照 7 点伤害。', fx: { block: 11, reflect: 7 } }
  },
  {
    id: 'brine_needle', name: '卤水细针', kind: 'acid', cost: 1, rarity: 'common', actMin: 2,
    desc: '造成 5 点伤害，施加 3 层酸蚀，抽 1 张牌。',
    base: { dmg: 5, acid: 3, draw: 1 },
    upg: { desc: '造成 7 点伤害，施加 5 层酸蚀，抽 1 张牌。', fx: { dmg: 7, acid: 5, draw: 1 } }
  },
  {
    id: 'tallow_wall', name: '脂蜡护墙', kind: 'skill', cost: 1, rarity: 'common', actMin: 2,
    desc: '获得 7 点护甲，若处于留白态则额外获得 4 点护甲。',
    base: { block: 7, quietBonusBlock: 4 },
    upg: { desc: '获得 9 点护甲，若处于留白态则额外获得 6 点护甲。', fx: { block: 9, quietBonusBlock: 6 } }
  },

  /* ---------- 第 3 幕奖励池（4 张） ---------- */
  {
    id: 'rebloom_reverse', name: '返青逆脉', kind: 'atk', cost: 2, rarity: 'rare', actMin: 3,
    desc: '造成 16 点伤害，无视敌方护甲。',
    base: { dmg: 16, ignoreBlock: true },
    upg: { desc: '造成 21 点伤害，无视敌方护甲。', fx: { dmg: 21, ignoreBlock: true } }
  },
  {
    id: 'blazing_purge', name: '炽辉破瘴', kind: 'lamp', cost: 2, rarity: 'rare', actMin: 3,
    desc: '造成 12 点伤害，灯明 +2，施加 5 层焚页，并熔蚀敌方全部护甲。',
    base: { dmg: 12, light: 2, burn: 5, meltArmor: true },
    upg: { desc: '造成 16 点伤害，灯明 +2，施加 7 层焚页，并熔蚀敌方全部护甲。', fx: { dmg: 16, light: 2, burn: 7, meltArmor: true } }
  },
  {
    id: 'abyss_seal', name: '镇渊残印', kind: 'skill', cost: 2, rarity: 'rare', actMin: 3,
    desc: '获得 18 点护甲，抽 1 张牌，压制 1 层器晦。',
    base: { block: 18, draw: 1, reduceCurse: 1 },
    upg: { desc: '获得 23 点护甲，抽 2 张牌，压制 2 层器晦。', fx: { block: 23, draw: 2, reduceCurse: 2 } }
  },
  {
    id: 'soul_wax', name: '封魂淬相', kind: 'skill', cost: 1, rarity: 'rare', actMin: 3,
    desc: '获得 10 点护甲，下一张攻击牌伤害翻倍。',
    base: { block: 10, doubleNextAtk: true },
    upg: { desc: '获得 13 点护甲，下一张攻击牌伤害翻倍且费用 -1。', fx: { block: 13, doubleNextAtk: true, nextAtkCostDown: 1 } }
  },
  {
    id: 'tide_cut', name: '潮汐断页', kind: 'atk', cost: 1, rarity: 'uncommon', actMin: 3,
    desc: '造成 8 点伤害；本回合每消耗过 1 张牌，额外 +4 伤害。',
    base: { dmg: 8, bonusPerExhaust: 4 },
    upg: { desc: '造成 11 点伤害；本回合每消耗过 1 张牌，额外 +5 伤害。', fx: { dmg: 11, bonusPerExhaust: 5 } }
  },
  {
    id: 'abyss_lamp', name: '渊底残灯', kind: 'lamp', cost: 1, rarity: 'rare', actMin: 3,
    desc: '灯明 +1，抽 2 张牌，获得 1 份灯油，并压制 1 层器晦。',
    base: { light: 1, draw: 2, oil: 1, reduceCurse: 1 },
    upg: { desc: '灯明 +2，抽 2 张牌，获得 2 份灯油，并压制 1 层器晦。', fx: { light: 2, draw: 2, oil: 2, reduceCurse: 1 } }
  },

  /* ---------- 污渍牌（4 张） ---------- */
  {
    id: 'rust_sludge', name: '活锈淤泥', kind: 'stain', cost: 1, rarity: 'stain', actMin: 1,
    desc: '无法使用，仅可消耗移除。回合结束时若仍在手牌，造成 2 点伤害。',
    base: { endTurnDmg: 2, selfDmg: 2 },
    exhaust: true,
    unplayable: false,
    upg: { name: '活锈淤泥', desc: '无法使用，仅可消耗移除。回合结束时若仍在手牌，造成 2 点伤害。' }
  },
  {
    id: 'damp_chill', name: '潮骨寒颤', kind: 'stain', cost: 2, rarity: 'stain', actMin: 1,
    desc: '占用 1 格手牌。焚除时可令菌火饱足 +1。',
    base: { cleanseSatiety: 1 },
    exhaust: true,
    upg: { name: '潮骨寒颤', desc: '占用 1 格手牌。焚除时可令菌火饱足 +1。' }
  },
  {
    id: 'curse_shard', name: '器晦残屑', kind: 'stain', cost: 0, rarity: 'stain', actMin: 1,
    desc: '抽到时灯明 -1。可焚除。',
    base: { onDrawLight: -1 },
    exhaust: true,
    upg: { name: '器晦残屑', desc: '抽到时灯明 -1。可焚除。' }
  },
  {
    id: 'rebloom_vine', name: '返青缠藤', kind: 'stain', cost: 1, rarity: 'stain', actMin: 1,
    desc: '回合结束时若仍在手牌，自己受 2 点伤害并令敌方获得 3 点护甲。',
    base: { endTurnDmg: 2, endTurnEnemyBlock: 3 },
    exhaust: true,
    upg: { name: '返青缠藤', desc: '回合结束时若仍在手牌，自己受 2 点伤害并令敌方获得 3 点护甲。' }
  }
];

/** 全部 42 张正典卡：{ [id]: CardDef } */
export const CARDS = {};
for (let i = 0; i < SPECS.length; i++) {
  const card = C(SPECS[i]);
  CARDS[card.id] = card;
}

/** 供外部直接索引的 key 列表 */
export const CARD_IDS = Object.keys(CARDS);

/**
 * 取得指定幕可用的奖励池（不含初始牌，不含污渍牌）。
 * @param {number} actIndex 幕序号 1 / 2 / 3（缺省按 1 处理）
 * @returns {Array<object>} 符合 actMin <= actIndex 的卡牌定义数组
 */
export function getRewardPool(actIndex) {
  const act = Math.max(1, Number(actIndex) || 1);
  const starter = new Set(STARTER_DECK);
  const pool = [];
  for (const id of CARD_IDS) {
    const card = CARDS[id];
    if (!card) continue;
    if (card.rarity === 'stain') continue;
    if (starter.has(id)) continue;
    if ((card.actMin || 1) > act) continue;
    pool.push(card);
  }
  return pool;
}

/**
 * 创建一张卡牌实例（战斗 / 牌组中流转用）。
 * @param {string} id 卡牌 id
 * @param {boolean} [upgraded=false] 是否已升级
 * @returns {object} 卡牌实例
 */
export function createCardInstance(id, upgraded = false) {
  const def = CARDS[id];
  if (!def) {
    throw new Error('[cards] 未知卡牌 id: ' + id);
  }
  const up = upgraded === true;
  const fxSource = up ? def.upgraded.fx : def.fx;
  return {
    uid: id + (up ? ':up' : ':0'),
    id: def.id,
    name: up ? def.upgraded.name : def.name,
    kind: def.kind,
    cost: up ? def.upgraded.cost : def.cost,
    art: def.art,
    foil: up && def.foil !== 'anomaly' ? 'aspect' : def.foil,
    rarity: def.rarity,
    actMin: def.actMin,
    desc: up ? def.upgraded.desc : def.desc,
    fx: Object.assign({}, fxSource),
    exhaust: def.exhaust === true,
    unplayable: def.unplayable === true,
    upgraded: up
  };
}

/**
 * 把卡牌实例展开为可渲染的视图数据（升级卡自动升级箔面，异相保持异相）。
 * @param {object|string} cardInst 卡牌实例或卡牌 id
 * @returns {object} 视图对象
 */
export function getCardView(cardInst) {
  const inst = typeof cardInst === 'string' ? createCardInstance(cardInst, false) : (cardInst || {});
  const def = CARDS[inst.id] || null;
  const up = inst.upgraded === true;
  const upgradedFlag = up && inst.foil !== 'anomaly' && (def ? def.foil !== 'anomaly' : true);
  return {
    id: inst.id,
    uid: inst.uid || inst.id,
    name: inst.name || (def ? def.name : ''),
    kind: inst.kind || (def ? def.kind : 'atk'),
    cost: inst.cost !== undefined ? inst.cost : (def ? def.cost : 0),
    desc: inst.desc || (def ? def.desc : ''),
    art: inst.art || (def ? def.art : ART.atk),
    foil: upgradedFlag ? 'aspect' : (inst.foil || (def ? def.foil : 'default')),
    rarity: inst.rarity || (def ? def.rarity : 'common'),
    actMin: inst.actMin !== undefined ? inst.actMin : (def ? def.actMin : 1),
    fx: inst.fx ? Object.assign({}, inst.fx) : (def ? Object.assign({}, def.fx) : {}),
    exhaust: inst.exhaust === true,
    unplayable: inst.unplayable === true,
    upgraded: up
  };
}

export default {
  STARTER_DECK,
  CARDS,
  CARD_IDS,
  getRewardPool,
  createCardInstance,
  getCardView
};
