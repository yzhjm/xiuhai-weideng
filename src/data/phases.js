/**
 * phases.js —— 修海微灯 · 相性（Phase）与共鸣（Resonance）
 * 8 条三相谱系：groupName 为组名，stages 为 3 段递进（等级 1/2/3 对应下标 0/1/2）。
 * foil: 'aspect' 属相（正向） / 'anomaly' 异相（反向）
 */

/** 8 条标准三相线 */
export const PHASES = {
  acid: {
    id: 'acid',
    groupName: '酸',
    color: '#a4c639',
    foil: 'aspect',
    stages: [
      { level: 1, name: '微酸', description: '轻度蚀性，施加酸蚀 +1 层，酸蚀结算 2× 融甲。', fx: { acidBonus: 1 } },
      { level: 2, name: '蚀浆', description: '蚀浆成滴，施加酸蚀 +2 层，酸蚀结算 2× 融甲。', fx: { acidBonus: 2 } },
      { level: 3, name: '融铁沸酸', description: '沸腾之酸，施加酸蚀 +3 层，酸蚀结算 2× 融甲。', fx: { acidBonus: 3 } }
    ]
  },
  iron: {
    id: 'iron',
    groupName: '铁',
    color: '#9aa5b1',
    foil: 'aspect',
    stages: [
      { level: 1, name: '裂肉锯齿', description: '锯齿入肉，所有攻击伤害 +1。', fx: { atkBonus: 1, pierce: 0 } },
      { level: 2, name: '断骨锯刃', description: '锯刃断骨，所有攻击伤害 +3。', fx: { atkBonus: 3, pierce: 0 } },
      { level: 3, name: '裂甲狂锯', description: '狂锯破甲，攻击 +5 且无视 3 点护甲。', fx: { atkBonus: 5, pierce: 3 } }
    ]
  },
  earth: {
    id: 'earth',
    groupName: '土',
    color: '#b08968',
    foil: 'aspect',
    stages: [
      { level: 1, name: '硬甲', description: '角质护体，卡牌获得护甲 +1。', fx: { blockBonus: 1, retainBlock: 0 } },
      { level: 2, name: '岩鳞', description: '岩鳞层叠，护甲 +2 且回合末保留 4 甲。', fx: { blockBonus: 2, retainBlock: 4 } },
      { level: 3, name: '玄石重垒', description: '重垒玄石，护甲 +4 且回合末保留 8 甲。', fx: { blockBonus: 4, retainBlock: 8 } }
    ]
  },
  flame: {
    id: 'flame',
    groupName: '焰',
    color: '#ff8a3d',
    foil: 'aspect',
    stages: [
      { level: 1, name: '微痕焰相', description: '灯明≥2 时每回合灼烧敌 2；焰/焚伤 +2。', fx: { turnBurn: 2, flameBonus: 2 } },
      { level: 2, name: '深铭焰相', description: '灯明≥2 时每回合灼烧敌 4；焰/焚伤 +4。', fx: { turnBurn: 4, flameBonus: 4 } },
      { level: 3, name: '炽辉焚相', description: '灯明≥2 时每回合灼烧敌 7；焰/焚伤 +6。', fx: { turnBurn: 7, flameBonus: 6 } }
    ]
  },
  wind: {
    id: 'wind',
    groupName: '风',
    color: '#7bd1c4',
    foil: 'aspect',
    stages: [
      { level: 1, name: '微风煞', description: '回合末留白≥2 时额外 +2 护甲。', fx: { blankBlock: 2, blankDraw: 0, blankAtk: 0 } },
      { level: 2, name: '裂风铁煞', description: '回合末留白≥2 时额外 +2 甲，下回合多抽 1 张。', fx: { blankBlock: 2, blankDraw: 1, blankAtk: 0 } },
      { level: 3, name: '断岳煞罡', description: '留白≥2 时 +2 甲、多抽 1 张，下回合首击 +4。', fx: { blankBlock: 2, blankDraw: 1, blankAtk: 4 } }
    ]
  },
  sense: {
    id: 'sense',
    groupName: '识',
    color: '#8fb8ff',
    foil: 'aspect',
    stages: [
      { level: 1, name: '辨腐', description: '破隙断纹时额外 +4 伤害。', fx: { breakBonus: 4, previewNext: false } },
      { level: 2, name: '溯腐', description: '破隙断纹 +8 伤；可预见敌人下下招意图。', fx: { breakBonus: 8, previewNext: true } },
      { level: 3, name: '洞浊', description: '破隙断纹 +14 伤；可预见敌人下下招意图。', fx: { breakBonus: 14, previewNext: true } }
    ]
  },
  phantom: {
    id: 'phantom',
    groupName: '幻',
    color: '#b79cff',
    foil: 'anomaly',
    stages: [
      { level: 1, name: '假萤幻光', description: '调暗 +2 护甲；每回合首击减伤 2。', fx: { dimBlock: 2, firstHitDR: 2 } },
      { level: 2, name: '迷雾幽光', description: '调暗 +4 护甲；每回合首击减伤 4。', fx: { dimBlock: 4, firstHitDR: 4 } },
      { level: 3, name: '镇魂明瞳', description: '调暗 +6 护甲；每回合首击减伤 6。', fx: { dimBlock: 6, firstHitDR: 6 } }
    ]
  },
  rust: {
    id: 'rust',
    groupName: '锈',
    color: '#c86b3c',
    foil: 'anomaly',
    stages: [
      { level: 1, name: '活锈丝', description: '敌行动后自动 +1 酸蚀；敌甲每回合衰减 +2。', fx: { counterAcid: 1, enemyBlockDecay: 2 } },
      { level: 2, name: '蚀铁蔓', description: '敌行动后自动 +2 酸蚀；敌甲每回合衰减 +4。', fx: { counterAcid: 2, enemyBlockDecay: 4 } },
      { level: 3, name: '返青断脉', description: '敌行动后自动 +3 酸蚀；敌甲每回合衰减 +6。', fx: { counterAcid: 3, enemyBlockDecay: 6 } }
    ]
  }
};

/** 5 组两两共鸣：pair 为两条相性线 id */
export const RESONANCES = [
  {
    id: 'acid_iron',
    name: '蚀骨断刃',
    pair: ['acid', 'iron'],
    description: '对带酸蚀的敌人攻击伤害 +30%。'
  },
  {
    id: 'earth_wind',
    name: '铁壁敛息',
    pair: ['earth', 'wind'],
    description: '回合结束每留白 1 格手牌，额外 +2 护甲。'
  },
  {
    id: 'sense_flame',
    name: '幽焰照疵',
    pair: ['sense', 'flame'],
    description: '破隙断纹时额外抽 1 张牌并回 1 灯油。'
  },
  {
    id: 'acid_rust',
    name: '腐铁生灰',
    pair: ['acid', 'rust'],
    description: '敌方酸蚀结算时额外削 2 甲并令饱足 +1。'
  },
  {
    id: 'phantom_wind',
    name: '静默孤灯',
    pair: ['phantom', 'wind'],
    description: '调暗灯火时 +4 护甲并进入静默不惊听灯。'
  }
];

/** 保存相性 id -> 相性对象 的索引 */
const PHASE_BY_ID = {};
for (const key of Object.keys(PHASES)) {
  PHASE_BY_ID[PHASES[key].id] = PHASES[key];
}

/**
 * 取某相性的当前阶段名。
 * @param {string} phaseId 相性 id，如 'acid'
 * @param {number} level 等级，>=3 取满相；<=1 取第一相
 * @returns {{level:number,name:string,description:string}|null}
 */
export function getPhaseStage(phaseId, level) {
  const phase = PHASE_BY_ID[phaseId];
  if (!phase) return null;
  const idx = Math.max(0, Math.min(phase.stages.length - 1, (Number(level) || 1) - 1));
  return phase.stages[idx];
}

/**
 * 由当前装配的相性 slots 计算已激活的共鸣列表。
 * slots 可为 id 数组，或 { id, level } 对象数组，亦可以是 { 相性id: 等级 } 映射。
 * @param {Array<string|object>|object} slots
 * @returns {Array<object>} 激活的共鸣定义（按 RESONANCES 顺序）
 */
export function getActiveResonances(slots) {
  const present = new Set();

  if (Array.isArray(slots)) {
    for (const slot of slots) {
      if (!slot) continue;
      const id = typeof slot === 'string' ? slot : slot.id || slot.phaseId;
      if (id) present.add(id);
    }
  } else if (slots && typeof slots === 'object') {
    for (const key of Object.keys(slots)) {
      if (slots[key] === 0 || slots[key] === false || slots[key] == null) continue;
      present.add(key);
    }
  }

  return RESONANCES.filter(r => present.has(r.pair[0]) && present.has(r.pair[1]));
}

export default {
  PHASES,
  RESONANCES,
  PHASE_BY_ID,
  getPhaseStage,
  getActiveResonances
};
