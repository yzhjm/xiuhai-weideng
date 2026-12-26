/**
 * constants.js —— 修海微灯 · 全局静态数据表
 * 纯数据模块，不依赖任何引擎/UI 代码，可在 Node 与浏览器中安全加载。
 */

export const GAME_VERSION = '1.0.0';

/**
 * 可操控角色
 * unlocked: 初始是否解锁
 * lampName / lampTier: 初始灯器
 */
export const CHARACTERS = {
  linhe: {
    id: 'linhe',
    name: '林禾',
    title: '灰石渡执灯者',
    unlocked: true,
    lampName: '素坯粗铁防风灯',
    lampTier: 0,
    specialName: null,
    description: '枯骨林带最后一位守灯人，以素坯粗铁防风灯独行于外瘴。'
  },
  zhoumingwei: {
    id: 'zhoumingwei',
    name: '周明薇',
    title: '测绘执灯者',
    unlocked: false,
    lampName: '执灯者手灯',
    lampTier: 1,
    specialName: '铭器·测绘微镜',
    description: '看透瘴雾走向的测绘者，随身铭器·测绘微镜可辨浊溯流。'
  },
  zhaoshitou: {
    id: 'zhaoshitou',
    name: '赵石头',
    title: '拾遗者',
    unlocked: false,
    lampName: '拾遗者驼灯',
    lampTier: 1,
    specialName: '拾遗器·残刃',
    description: '在残骸中翻拣生机的拾遗者，手持拾遗器·残刃。'
  }
};

/**
 * 章节 / 幕（3 幕深潜）
 * layers: 该幕可下潜的层数
 */
export const ACTS = {
  act1: {
    id: 'act1',
    name: '外瘴区·枯骨林带',
    shortName: '外瘴区',
    order: 1,
    layers: 7,
    boss: 'croc',
    mapBg: 'assets/maps/act1_map.jpg',
    description: '枯骨林带，瘴气最薄之处，亦是所有灯火熄灭之始。'
  },
  act2: {
    id: 'act2',
    name: '中瘴区·悬冠雨海与毒沼谷',
    shortName: '中瘴区',
    order: 2,
    layers: 7,
    boss: 'canopy_hive',
    mapBg: 'assets/maps/act1_map.jpg',
    description: '悬冠雨海浸骨，毒沼谷沉腐，酸雨终年不歇。'
  },
  act3: {
    id: 'act3',
    name: '深瘴区·返青禁渊',
    shortName: '深瘴区',
    order: 3,
    layers: 7,
    boss: 'abyss_colossus',
    mapBg: 'assets/maps/act1_map.jpg',
    description: '返青禁渊，瘴气返生之底，巨影盘踞，灯火难存。'
  }
};

/**
 * 天候
 * coldMode: 是否进入失温判定（寒冷类天候）
 */
export const WEATHERS = {
  fog_day: {
    id: 'fog_day',
    name: '白雾昼',
    coldMode: false,
    lampDrain: 1,
    visibility: 0.6,
    description: '白雾昼行，视线晦暗，灯火缓慢消耗。'
  },
  black_miasma: {
    id: 'black_miasma',
    name: '黑瘴夜',
    coldMode: true,
    lampDrain: 2,
    visibility: 0.25,
    description: '黑瘴夜临，寒气侵骨，需持续保灯火驱寒。'
  },
  acid_rain: {
    id: 'acid_rain',
    name: '酸雨季',
    coldMode: false,
    lampDrain: 2,
    visibility: 0.5,
    description: '酸雨蚀铁，灯罩外的铁皮最先唱起哀歌。'
  },
  ash_frost: {
    id: 'ash_frost',
    name: '枯眠灰霜',
    coldMode: true,
    lampDrain: 2,
    visibility: 0.4,
    description: '枯眠灰霜覆骨，生机与体温一同沉眠。'
  },
  rebloom_tide: {
    id: 'rebloom_tide',
    name: '返青潮',
    coldMode: true,
    lampDrain: 3,
    visibility: 0.3,
    description: '返青潮涌，瘴气倒灌，是最深的寒与最烈的侵蚀。'
  }
};

/** 灯火档位 */
export const LAMP_TIERS = {
  0: { id: 0, name: '闷灯', min: 0, light: 0, description: '灯火闷沉，仅余一丝暖意。' },
  1: { id: 1, name: '微灯', min: 1, light: 1, description: '微灯摇曳，勉强照见脚前。' },
  2: { id: 2, name: '亮灯', min: 2, light: 2, description: '亮灯稳燃，驱得半丈瘴雾。' },
  3: { id: 3, name: '炽辉', min: 3, light: 3, description: '炽辉如昼，寒瘴退避三舍。' }
};

/** 饱足档位 */
export const SATIETY_TIERS = {
  0: { id: 0, name: '饥饿', min: 0, description: '饥饿交迫，体力迅速流失。' },
  1: { id: 1, name: '微温', min: 2, description: '腹中微温，尚可支撑。' },
  2: { id: 2, name: '饱足', min: 4, description: '饱足有力，步履稳当。' },
  3: { id: 3, name: '炽燃', min: 7, description: '炽燃之胃，寒不侵身。' }
};

/** 灯阶（难度 / 周目） */
export const ASCENSIONS = {
  0: { id: 0, name: '灯阶零', level: 0, description: '初始灯阶，无额外侵蚀。' },
  1: { id: 1, name: '灯阶一', level: 1, description: '灯油渐浊，敌人略强。' },
  2: { id: 2, name: '灯阶二', level: 2, description: '瘴气加压，容错更低。' },
  3: { id: 3, name: '灯阶三', level: 3, description: '深潜绝境，一息之差即灭灯。' }
};

/** 节点类型 */
export const NODE_TYPES = {
  start: { id: 'start', name: '起点', icon: 'start', description: '下潜入口。' },
  battle: { id: 'battle', name: '战斗', icon: 'battle', description: '遭遇瘴化生物。' },
  elite: { id: 'elite', name: '精英', icon: 'elite', description: '强悍个体，回报更丰。' },
  event: { id: 'event', name: '事件', icon: 'event', description: '不期而遇的抉择。' },
  puzzle: { id: 'puzzle', name: '谜题', icon: 'puzzle', description: '需要辨伪与推演的机关。' },
  camp: { id: 'camp', name: '营地', icon: 'camp', description: '安营休整，修灯烤火。' },
  shop: { id: 'shop', name: '商摊', icon: 'shop', description: '以所拾换所需。' },
  boss: { id: 'boss', name: '首领', icon: 'boss', description: '本幕镇守。' }
};

export default {
  GAME_VERSION,
  CHARACTERS,
  ACTS,
  WEATHERS,
  LAMP_TIERS,
  SATIETY_TIERS,
  ASCENSIONS,
  NODE_TYPES
};
