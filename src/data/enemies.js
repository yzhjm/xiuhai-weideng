/**
 * enemies.js —— 修海微灯 · 敌方图鉴（14 名正典敌人 / 精锐 / 首领）
 * 纯浏览器 ES Module：仅使用 export const / export function。
 *
 * 字段说明：
 *  - tier: 'normal' | 'elite' | 'boss'
 *  - img: 立绘资源路径（缺失时回落 SVG），null 表示用 svgKey 程序化绘制
 *  - hearsLight: 是否"听灯"（升亮灯火会惊动它）
 *  - phasePool: 该敌人可触发的相性池
 *  - yuanMin/yuanMax: 击败后掉落燃元区间；ashDrop: 掉落灰烬数量
 *  - phase2HpRatio/phase2Text: 首领二阶段阈值与入场文本
 *  - moves[]: { id, name, dmg?, hits?, block?, acid?, stainCard?, charge?, noisy?, dimPlayer?, buffAtk?, desc }
 */

/** @type {Record<string, object>} 全部正典敌人 */
export const ENEMIES = {
  /* ===================== 第一幕 · 沉瘴井道 ===================== */

  sludge: {
    id: 'sludge',
    dropPhase: 'acid',
    name: '腐泥怪',
    tier: 'normal',
    act: 1,
    hp: 58,
    traits: ['软核畏酸', '蓄势重击'],
    img: 'assets/monsters/sludge.jpg',
    svgKey: 'sludge',
    phasePool: ['acid', 'rust'],
    yuanMin: 8,
    yuanMax: 12,
    ashDrop: 1,
    lore: '井底沉积了三十年的烂泥，忽然学会了呼吸。它的每一口气都是酸的。',
    moves: [
      { id: 'acidic_ooze', name: '酸蚀泥浆', dmg: 10, acid: 2, desc: '扑出一团酸泥，造成 10 点伤害并施加 2 层酸蚀。' },
      { id: 'toxic_swell', name: '毒性膨胀', block: 12, desc: '泥身鼓胀，获得 12 点护甲，腥臭在井道里久久不散。' },
      { id: 'mire_surge', name: '蓄涌泥潮', dmg: 16, charge: 1, desc: '蓄势后平推泥潮，造成 16 点伤害并自身获得 1 层充能。' }
    ]
  },

  ratbeast: {
    id: 'ratbeast',
    dropPhase: 'sense',
    name: '腐爪獢',
    tier: 'normal',
    act: 1,
    hp: 66,
    traits: ['群行叠攻', '利爪撕甲'],
    img: 'assets/monsters/ratbeast.jpg',
    svgKey: 'ratbeast',
    phasePool: ['iron', 'sense'],
    yuanMin: 9,
    yuanMax: 14,
    ashDrop: 1,
    lore: '獢者，短吻而利爪。腐爪獢从不独行，你听见一声，说明暗处还有四声。',
    moves: [
      { id: 'claw_slash', name: '腐爪撕削', dmg: 12, desc: '两爪交错，造成 12 点伤害，铁钩般的倒刺留在甲缝里。' },
      { id: 'pack_howl', name: '群嗥', buffAtk: 3, desc: '群嗥召伴，自身攻击 +3。' },
      { id: 'charged_pounce', name: '蓄力扑咬', dmg: 18, charge: 1, desc: '伏身后暴起，造成 18 点伤害并自身获得 1 层充能。' }
    ]
  },

  false_fireflies: {
    id: 'false_fireflies',
    dropPhase: 'phantom',
    name: '假萤群',
    tier: 'normal',
    act: 1,
    hp: 46,
    traits: ['伪光塞污', '多段刺击'],
    img: null,
    svgKey: 'fireflies',
    phasePool: ['phantom', 'wind'],
    yuanMin: 8,
    yuanMax: 13,
    ashDrop: 1,
    lore: '它们不是灯，只是学会了模仿灯。旅人追着这群萤火走进井底，就再没出来。',
    moves: [
      { id: 'lure_blink', name: '引灯闪烁', dmg: 6, stainCard: 'curse_shard', desc: '伪造灯火引你靠近，造成 6 点伤害，并将 1 张「器晦残屑」塞入你的牌堆。' },
      { id: 'swarm_sting', name: '群蜇', dmg: 6, hits: 2, desc: '细针般的口器连刺两下，每次造成 6 点伤害。' },
      { id: 'veil_guard', name: '萤纱护幕', block: 10, desc: '萤光结幕，获得 10 点护甲。' }
    ]
  },

  owl: {
    id: 'owl',
    dropPhase: 'wind',
    name: '听灯枭',
    tier: 'elite',
    act: 1,
    hp: 92,
    traits: ['听灯捕食', '熄灯压制'],
    img: 'assets/monsters/owl.jpg',
    svgKey: 'owl',
    hearsLight: true,
    phasePool: ['flame', 'wind'],
    yuanMin: 16,
    yuanMax: 22,
    ashDrop: 3,
    lore: '它没有眼睛。它听的是灯芯燃烧时的颤音——灯火越亮，它俯冲得越狠。',
    moves: [
      { id: 'silent_glide', name: '无声滑降', dmg: 13, desc: '羽翼不惊一尘，自暗处滑下，造成 13 点伤害。' },
      { id: 'noisy_dive', name: '喧噪俯冲', dmg: 19, noisy: true, desc: '尖啸着俯冲，造成 19 点伤害；羽声扰灯，令灯火颤动。' },
      { id: 'lantern_screech', name: '灯噪尖嘶', dmg: 9, dimPlayer: 1, desc: '对着灯罩尖嘶，造成 9 点伤害并令你的灯明 -1。' }
    ]
  },

  wraith: {
    id: 'wraith',
    dropPhase: 'earth',
    name: '白灰蚀骸',
    tier: 'elite',
    act: 1,
    hp: 86,
    traits: ['粉垩重甲', '破隙可断'],
    img: 'assets/monsters/wraith.jpg',
    svgKey: 'wraith',
    phasePool: ['sense', 'earth'],
    yuanMin: 18,
    yuanMax: 24,
    ashDrop: 3,
    lore: '石粉与骨灰混成的畸骸，走过的地面会留下一条白痕——那是它自己掉下的。',
    moves: [
      { id: 'ash_rake', name: '灰耙', dmg: 11, desc: '灰白五爪耙下，造成 11 点伤害。' },
      { id: 'chalk_armor', name: '粉垩凝甲', block: 12, desc: '骨粉覆体，获得 12 点护甲。' },
      { id: 'charged_ash_rend', name: '蓄势蚀骸撕', dmg: 16, charge: 1, desc: '凝灰成锥后猛撕，造成 16 点伤害并自身获得 1 层充能。' }
    ]
  },

  croc: {
    dropPhase: 'acid',
    id: 'croc',
    name: '涉水蚀鳄',
    tier: 'boss',
    act: 1,
    hp: 204,
    traits: ['铁背重甲', '半血狂怒', '酸涎侵蚀'],
    img: 'assets/monsters/croc.jpg',
    svgKey: 'croc',
    phasePool: ['acid', 'earth'],
    phase2HpRatio: 0.5,
    phase2Text: '黑水沸腾，铁背裂甲——蚀鳄进入狂怒二阶段！',
    yuanMin: 30,
    yuanMax: 40,
    ashDrop: 6,
    lore: '沉瘴井道的守门兽。它的背甲半是铁锈半是鳞，走过浅水时，井水会自己让开。',
    moves: [
      { id: 'iron_bite', name: '铁背咬合', dmg: 19, desc: '铁鳞叠出的巨颚闭合，造成 19 点伤害。' },
      { id: 'acid_spit', name: '酸涎喷吐', dmg: 13, acid: 3, desc: '喷出蚀液，造成 13 点伤害并施加 3 层酸蚀。' },
      { id: 'ridge_guard', name: '叠背守势', block: 20, desc: '伏低铁背，获得 20 点护甲。' },
      { id: 'blackwater_surge', name: '蓄势·黑水翻涌', dmg: 27, charge: 1, desc: '搅起黑水，造成 27 点伤害并自身获得 1 层充能。' }
    ]
  },

  /* ===================== 第二幕 · 黑水苇寨 / 百丈树冠 ===================== */

  mud_lizard: {
    dropPhase: 'earth',
    id: 'mud_lizard',
    name: '涉泥长脚蜥',
    tier: 'normal',
    act: 2,
    hp: 76,
    traits: ['泥浪碾压', '破隙可断'],
    img: null,
    svgKey: 'mud_lizard',
    phasePool: ['earth', 'acid'],
    yuanMin: 12,
    yuanMax: 18,
    ashDrop: 2,
    lore: '长脚踩在稀泥上，却从不陷下去。它走过的位置，两年后才会有水。',
    moves: [
      { id: 'mire_stride', name: '泥足踏行', dmg: 12, desc: '长脚一踏，泥浪涌来，造成 12 点伤害。' },
      { id: 'whip_tail', name: '甩尾', dmg: 15, desc: '尾巴甩过甲面，造成 15 点伤害。' },
      { id: 'charged_mud_crush', name: '蓄势·泥浆碾压', dmg: 20, charge: 1, desc: '蓄势后整片泥潭压下，造成 20 点伤害并自身获得 1 层充能。' }
    ]
  },

  swamp_frog: {
    dropPhase: 'acid',
    id: 'swamp_frog',
    name: '毒沼泥蛙',
    tier: 'normal',
    act: 2,
    hp: 72,
    traits: ['酸鸣腐甲', '寒颤塞污'],
    img: null,
    svgKey: 'swamp_frog',
    phasePool: ['acid', 'sense'],
    yuanMin: 12,
    yuanMax: 17,
    ashDrop: 2,
    lore: '它的鸣叫像有人在沼泽里低声念咒。事实上，确实有东西在念。',
    moves: [
      { id: 'acid_croak', name: '酸鸣', dmg: 11, acid: 2, desc: '振鸣喷酸，造成 11 点伤害并施加 2 层酸蚀。' },
      { id: 'bloat_guard', name: '鼓胀护体', block: 14, desc: '喉囊鼓胀，获得 14 点护甲。' },
      { id: 'spore_spit', name: '孢弹', dmg: 9, stainCard: 'damp_chill', desc: '吐出黏孢，造成 9 点伤害，并将 1 张「潮骨寒颤」塞入你的牌堆。' }
    ]
  },

  shadow_apes: {
    dropPhase: 'wind',
    id: 'shadow_apes',
    name: '皮影猿群',
    tier: 'normal',
    act: 2,
    hp: 78,
    traits: ['听灯捕食', '影击连挠'],
    img: 'assets/monsters/shadow_apes.jpg',
    svgKey: 'shadow_apes',
    hearsLight: true,
    phasePool: ['wind', 'phantom'],
    yuanMin: 13,
    yuanMax: 19,
    ashDrop: 2,
    lore: '灯影打在树皮上，影子就会站起来。皮影猿群只存在于有灯的地方。',
    moves: [
      { id: 'multi_scratch', name: '群影乱挠', dmg: 7, hits: 2, desc: '数只影子同时扑上，造成 7 点伤害，共 2 次。' },
      { id: 'knock_taunt', name: '敲影挑衅', dmg: 6, stainCard: 'damp_chill', desc: '敲击灯影，造成 6 点伤害，并将 1 张「潮骨寒颤」塞入你的牌堆。' },
      { id: 'shadow_leap', name: '影跃', dmg: 15, desc: '借影腾跃，自侧翼扑击，造成 15 点伤害。' }
    ]
  },

  face_beast: {
    dropPhase: 'phantom',
    id: 'face_beast',
    name: '蚀化人面兽',
    tier: 'elite',
    act: 2,
    hp: 118,
    traits: ['拟面熄灯', '破隙可断'],
    img: 'assets/monsters/face_beast.jpg',
    svgKey: 'face_beast',
    phasePool: ['phantom', 'rust'],
    yuanMin: 24,
    yuanMax: 32,
    ashDrop: 4,
    lore: '它长着一张戴过的面具——不，是这张脸把戴过它的人推出了水面。',
    moves: [
      { id: 'mask_mimic', name: '拟面', dmg: 14, desc: '学着你的表情扑来，造成 14 点伤害。' },
      { id: 'mournful_shriek', name: '哀号', dmg: 10, dimPlayer: 1, desc: '面皮撕裂般哀号，造成 10 点伤害并令你的灯明 -1。' },
      { id: 'charged_face_rend', name: '蓄势·裂面撕', dmg: 22, charge: 1, desc: '面具崩开时暴起，造成 22 点伤害并自身获得 1 层充能。' }
    ]
  },

  canopy_hive: {
    dropPhase: 'acid',
    id: 'canopy_hive',
    name: '悬冠母巢',
    tier: 'boss',
    act: 2,
    hp: 292,
    traits: ['酸雾孢雨', '厚壁合巢', '半血狂怒'],
    img: 'assets/monsters/canopy_hive.jpg',
    svgKey: 'canopy_hive',
    phasePool: ['acid', 'rust'],
    phase2HpRatio: 0.5,
    phase2Text: '百丈树冠震颤，母巢裂开——酸雾孢子倾泻而下！',
    yuanMin: 40,
    yuanMax: 52,
    ashDrop: 8,
    lore: '挂在百丈树冠下的悬巢，比船还大。它孵化的是雾，不是虫。',
    moves: [
      { id: 'spore_rain', name: '孢雨', dmg: 19, acid: 3, desc: '抖落酸雾孢子，造成 19 点伤害并施加 3 层酸蚀。' },
      { id: 'hive_fortify', name: '巢壁加固', block: 26, desc: '巢壁层层合拢，获得 26 点护甲。' },
      { id: 'brood_swarm', name: '幼群倾巢', dmg: 13, hits: 2, desc: '幼群倾巢而出，造成 13 点伤害，共 2 次。' },
      { id: 'charged_canopy_burst', name: '蓄势·树冠爆裂', dmg: 35, charge: 1, desc: '整片树冠鼓胀后炸裂，造成 35 点伤害并自身获得 1 层充能。' }
    ]
  },

  /* ===================== 第三幕 · 返青禁渊 ===================== */

  rust_golem: {
    id: 'rust_golem',
    dropPhase: 'rust',
    name: '活锈铁傀',
    tier: 'normal',
    act: 3,
    hp: 108,
    traits: ['活锈塞污', '重甲夯击'],
    img: null,
    svgKey: 'rust_golem',
    phasePool: ['rust', 'iron'],
    yuanMin: 18,
    yuanMax: 26,
    ashDrop: 3,
    lore: '古帝国炉工留下的铁傀，锈了三百年，还认得"守炉"两个字。',
    moves: [
      { id: 'iron_slam', name: '铁臂夯击', dmg: 15, stainCard: 'rust_sludge', desc: '铁臂夯下，造成 15 点伤害，并将 1 张「活锈淤泥」塞入你的牌堆。' },
      { id: 'rust_carapace', name: '锈甲合壳', block: 18, desc: '锈甲闭合，获得 18 点护甲。' },
      { id: 'charged_slag_crush', name: '蓄势·熔渣碾压', dmg: 24, charge: 1, desc: '炉渣自腹中滚出，造成 24 点伤害并自身获得 1 层充能。' }
    ]
  },

  rebloom_vine: {
    dropPhase: 'rust',
    id: 'rebloom_vine',
    name: '返青蚀藤',
    tier: 'elite',
    act: 3,
    hp: 146,
    traits: ['缠藤塞污', '活体厚壁'],
    img: null,
    svgKey: 'rebloom_vine',
    phasePool: ['rust', 'earth'],
    yuanMin: 32,
    yuanMax: 42,
    ashDrop: 5,
    lore: '"返青"二字写错了：它返的不是春，是铁。藤蔓过处，铁器重新长叶。',
    moves: [
      { id: 'bind_lash', name: '缠缚抽击', dmg: 16, stainCard: 'rebloom_vine', desc: '藤蔓抽打，造成 16 点伤害，并将 1 张「返青缠藤」塞入你的牌堆。' },
      { id: 'living_wall', name: '活体壁障', block: 22, desc: '藤身盘成壁障，获得 22 点护甲。' },
      { id: 'charged_root_choke', name: '蓄势·根缢', dmg: 26, charge: 1, desc: '根须自地底绞上，造成 26 点伤害并自身获得 1 层充能。' }
    ]
  },

  abyss_colossus: {
    id: 'abyss_colossus',
    dropPhase: 'flame',
    name: '镇渊古灯骸',
    tier: 'boss',
    act: 3,
    hp: 380,
    traits: ['活体林规', '切换黑瘴', '半血终幕'],
    img: null,
    svgKey: 'abyss_colossus',
    phasePool: ['flame', 'rust'],
    phase2HpRatio: 0.5,
    phase2Text: '古碑裂响，死灯重燃——返青禁渊开启活体林规终幕！',
    yuanMin: 60,
    yuanMax: 80,
    ashDrop: 12,
    lore: '它不是怪物，是一盏灯的骨骸。古帝国用它镇住渊底，如今它自己成了渊。',
    moves: [
      { id: 'dead_lantern_swing', name: '死灯横挥', dmg: 28, desc: '提着一具熄灯横挥，造成 28 点伤害。' },
      { id: 'ash_decree', name: '灰律敕令', dmg: 21, acid: 3, desc: '骨碑上的旧律折成灰刃，造成 21 点伤害并施加 3 层酸蚀。' },
      { id: 'rust_bloom', name: '锈花绽放', block: 32, desc: '锈甲绽开如花，获得 32 点护甲。' },
      { id: 'charged_abyssal_flare', name: '蓄势·渊底焰爆', dmg: 43, charge: 1, desc: '渊底余火倒灌，造成 43 点伤害并自身获得 1 层充能。' }
    ]
  }
};

/** 供外部直接索引的 key 列表 */
export const ENEMY_IDS = Object.keys(ENEMIES);

/**
 * 按幕数与等级筛选敌人。
 * @param {number} actNum 幕序号（1 / 2 / 3）
 * @param {string} [tier] 等级 'normal' | 'elite' | 'boss'，缺省返回该幕全部
 * @returns {Array<object>} 敌人定义数组
 */
export function getEnemiesByActAndTier(actNum, tier) {
  const act = Math.max(1, Number(actNum) || 1);
  const out = [];
  for (let i = 0; i < ENEMY_IDS.length; i++) {
    const enemy = ENEMIES[ENEMY_IDS[i]];
    if (!enemy) continue;
    if (enemy.act !== act) continue;
    if (tier && enemy.tier !== tier) continue;
    out.push(enemy);
  }
  return out;
}

export default {
  ENEMIES,
  ENEMY_IDS,
  getEnemiesByActAndTier
};