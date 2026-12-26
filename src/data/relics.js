/**
 * relics.js —— 修海微灯 · 遗物与消耗品
 * 纯浏览器 ES Module：仅使用 export const / export function。
 *
 * RELICS：12 件正典遗物，foil 区分 'anomaly'（异相 · 冷铁）与 'aspect'（属相 · 油膜）。
 * CONSUMABLES：6 件正典消耗品。
 */

/** @type {Record<string, object>} 12 件正典遗物 */
export const RELICS = {
  iron_wick: {
    id: 'iron_wick',
    name: '素坯粗铁灯芯',
    foil: 'anomaly',
    icon: 'assets/relics/iron_wick.png',
    price: 0,
    starter: true,
    desc: '战斗首回合 +2 护甲；每回合首次手动调灯额外 +1 护甲（每回合免耗调灯 1 次）。',
    lore: '粗铁随手搓成的芯子，不值钱，但烧得久。所有执灯人都是从这里开始的。'
  },

  empire_furnace: {
    id: 'empire_furnace',
    name: '古帝国·地脉炉徽章',
    foil: 'aspect',
    icon: 'assets/relics/empire_furnace.png',
    price: 45,
    desc: '每场战斗第 1 回合开始额外 +1 灯油。',
    lore: '炉徽背面刻着半句话："地脉不熄，则……"后面被磨平了。'
  },

  owl_mirror: {
    id: 'owl_mirror',
    name: '听灯枭骨镜',
    foil: 'anomaly',
    icon: 'assets/relics/owl_mirror.png',
    price: 38,
    desc: '调暗灯火时获得 +3 护甲。',
    lore: '一片磨薄的枭骨，映不出人影，只映得出火光的方向。'
  },

  barbed_anchor: {
    id: 'barbed_anchor',
    name: '倒刺长铁锚',
    foil: 'aspect',
    icon: 'assets/relics/barbed_anchor.png',
    price: 42,
    desc: '破隙断纹时额外造成 10 点伤害。',
    lore: '锚齿上还缠着一段黑水苇寨的缆绳，早已经成了铁的一部分。'
  },

  moss_mask: {
    id: 'moss_mask',
    name: '吸瘴蓝藓防毒面罩',
    foil: 'anomaly',
    icon: 'assets/relics/moss_mask.png',
    price: 40,
    desc: '每场首次抽到污蚀牌时自动焚除并抽 1 张。',
    lore: '蓝藓是活着的。它吃瘴气，也吃你呼出的盐。'
  },

  crystal_mirror: {
    id: 'crystal_mirror',
    name: '晶能护心镜',
    foil: 'aspect',
    icon: 'assets/relics/crystal_mirror.png',
    price: 44,
    desc: '战斗开始获得 6 点护甲。',
    lore: '镜面结着六棱晶，据说是某一代女炉主的护心之器。'
  },

  fish_pact: {
    id: 'fish_pact',
    name: '黑水渡·鱼皮共油契',
    foil: 'anomaly',
    icon: 'assets/relics/fish_pact.png',
    price: 0,
    desc: '商店价格 -25%，营地回血额外 +6。',
    lore: '鱼皮上以血画契：灯油同煎，灯火同照。渡口的人都认这张皮。'
  },

  scrap_wick: {
    id: 'scrap_wick',
    name: '公家废灯芯',
    foil: 'anomaly',
    icon: 'assets/relics/scrap_wick.png',
    price: 36,
    desc: '每回合首次升亮灯火不惊动听灯怪。',
    lore: '灯芯里掺了炉灰，烧起来声息极轻——听灯的东西会以为灯没动。'
  },

  ash_keeper_seal: {
    id: 'ash_keeper_seal',
    name: '执灰人残印',
    foil: 'aspect',
    icon: 'assets/relics/ash_keeper_seal.png',
    price: 43,
    desc: '每回合打出的第 1 张牌若留白 ≥2，费用 -1（下回合生效或实时提示）。',
    lore: '印只剩半枚，指腹按上去会发热，像有人在底下回握。'
  },

  hound_whistle: {
    id: 'hound_whistle',
    name: '腐獢嗅骨哨',
    foil: 'anomaly',
    icon: 'assets/relics/hound_whistle.png',
    price: 35,
    desc: '战后燃元收益 +25%。',
    lore: '獢骨哨一响，燃元会自己从尸骸里浮出来，聚成一小堆。'
  },

  shadow_knocker: {
    id: 'shadow_knocker',
    name: '皮影敲门扣',
    foil: 'aspect',
    icon: 'assets/relics/shadow_knocker.png',
    price: 41,
    desc: '每次触发合相时对敌方造成 6 点伤害。',
    lore: '扣环敲在灯罩上的节奏，恰好是皮影猿群起舞的拍子。'
  },

  soul_wax_box: {
    id: 'soul_wax_box',
    name: '封魂古蜡匣',
    foil: 'aspect',
    icon: 'assets/relics/soul_wax_box.png',
    price: 46,
    desc: '战斗开始菌火饱足度 +1 且首次焚页抽 1 张。',
    lore: '匣中蜡封未启，闻之如雨后炊烟——里面封的从来不是魂，是饱。'
  }
};

/** @type {Record<string, object>} 6 件正典消耗品 */
export const CONSUMABLES = {
  mute_vial: {
    id: 'mute_vial',
    name: '哑油闭声瓶',
    icon: 'assets/consumables/mute_vial.png',
    price: 8,
    desc: '本回合静音且灯明 -1，获得 6 护甲。'
  },

  acid_bomb: {
    id: 'acid_bomb',
    name: '沸酸泥弹',
    icon: 'assets/consumables/acid_bomb.png',
    price: 10,
    desc: '造成 6 点伤害并施加 6 层酸蚀。'
  },

  liver_paste: {
    id: 'liver_paste',
    name: '炙烤肝膏',
    icon: 'assets/consumables/liver_paste.png',
    price: 9,
    desc: '回复 14 点生命。'
  },

  wax_tube: {
    id: 'wax_tube',
    name: '封魂蜡筒',
    icon: 'assets/consumables/wax_tube.png',
    price: 12,
    desc: '立刻获得 2 灯油并抽 2 张牌。'
  },

  moss_powder: {
    id: 'moss_powder',
    name: '净苔清瘴散',
    icon: 'assets/consumables/moss_powder.png',
    price: 11,
    desc: '清除手牌中全部污蚀牌，器晦 -1。'
  },

  white_jade_vial: {
    id: 'white_jade_vial',
    name: '白玉净油',
    icon: 'assets/consumables/white_jade_vial.png',
    price: 16,
    desc: '回复 8 生命，本场战斗攻击 +2。'
  }
};

/** 全部遗物 id 列表 */
export const RELIC_IDS = Object.keys(RELICS);

/** 全部消耗品 id 列表 */
export const CONSUMABLE_IDS = Object.keys(CONSUMABLES);

/**
 * 取得尚未拥有的遗物池。
 * @param {Array<string>} [ownedIds] 已拥有遗物 id 数组
 * @returns {Array<object>} 可获取遗物定义数组
 */
export function getRelicPool(ownedIds) {
  const owned = new Set(Array.isArray(ownedIds) ? ownedIds : []);
  const pool = [];
  for (let i = 0; i < RELIC_IDS.length; i++) {
    const id = RELIC_IDS[i];
    if (owned.has(id)) continue;
    pool.push(RELICS[id]);
  }
  return pool;
}

/**
 * 从遗物池中随机抽一件。
 * @param {Array<string>} [ownedIds] 已拥有遗物 id 数组
 * @param {function(): number} [rng] 随机源，默认 Math.random
 * @returns {object|null} 随机遗物定义；池空时返回 null
 */
export function getRandomRelic(ownedIds, rng) {
  const pool = getRelicPool(ownedIds);
  if (pool.length === 0) return null;
  const rand = typeof rng === 'function' ? rng : Math.random;
  let r = Number(rand());
  if (!Number.isFinite(r)) r = 0;
  r = Math.abs(r) % 1;
  const idx = Math.min(pool.length - 1, Math.floor(r * pool.length));
  return pool[idx];
}

export default {
  RELICS,
  CONSUMABLES,
  RELIC_IDS,
  CONSUMABLE_IDS,
  getRelicPool,
  getRandomRelic
};