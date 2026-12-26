/**
 * events.js —— 修海微灯 · 跨幕交互事件与谜题
 * 纯浏览器 ES Module：仅使用 export const / export function。
 *
 * 事件结构：
 * { id, act, title, type, subtitle, body, choices: [ { id, label, desc, req?, outcomeText, fx } ] }
 * fx 可含：yuan / ash / hp / maxHp / heal / curse / satiety / upgradeRandom / randomRelic / addCard / removeStain / item
 */

/** @type {Record<string, object>} 8 个正典事件 */
export const EVENTS = {
  /* ===================== 第一幕 ===================== */

  miasma_well: {
    id: 'miasma_well',
    act: 1,
    title: '沉瘴井',
    type: 'puzzle',
    subtitle: '禁火阵 · 3×3 覆眼',
    body: '井口浮着一层不沉的瘴气。井壁九方石眼皆明，呈灯阵之形——阵上刻着一行小字：\n「熄灯者过井，明灯者入瘴。」\n你只需按下石眼，令九眼尽灭。每按一处，其自身与上下左右四邻皆翻转。',
    choices: [
      {
        id: 'solve',
        label: '按阵熄九眼',
        desc: '在 3×3 禁火阵中翻转十字邻域，令九处明火尽数熄灭（得遗物 +2 灰）。',
        outcomeText: '最后一方石眼暗下去时，瘴气像被吸走一样沉回井底。木匣从石缝里落下，铁扣咯一声弹开。',
        fx: { randomRelic: true, ash: 2, satiety: 1 }
      },
      {
        id: 'force',
        label: '以灯硬闯',
        desc: '不熄灯，强行掀开瘴幕过井（消耗 3 灯油，受创）。',
        req: { oil: 3 },
        outcomeText: '灯罩烫得发红，瘴气被燎开一道窄缝。你从缝里挤过去，筋络里尽是灼意。',
        fx: { hp: -6, oil: -3, yuan: 12 }
      },
      {
        id: 'leave',
        label: '绕井而行',
        desc: '不入禁火阵，贴着井沿走开。',
        outcomeText: '你贴着井沿绕行，瘴气在背后低声叹气，却没有追上来。',
        fx: {}
      }
    ]
  },

  scrap_yard: {
    id: 'scrap_yard',
    act: 1,
    title: '公家废灯场',
    type: 'event',
    subtitle: '炉灰与旧灯芯堆成的小丘',
    body: '半塌的炉墙后面是一片废灯场——锈灯罩、断灯芯、熔了半截的铁架，堆得比人还高。\n墙上钉着一块公家木牌："废灯归公，取者自辩。"木牌下面已经有人用炭画了个笑脸。',
    choices: [
      {
        id: 'search_relics',
        label: '翻捡灯堆',
        desc: '在废灯里翻找还能用的旧物（得遗物，沾一手锈）。',
        outcomeText: '你把灯罩一层层掀开，指尖磨破了皮。堆底压着一件被灰埋住的东西，锈得看不出原样，但还完整。',
        fx: { randomRelic: true, hp: -3, ash: 1 }
      },
      {
        id: 'buy_oil',
        label: '买油（换封魂蜡筒）',
        desc: '花 8 燃元换 1 枚封魂蜡筒（战时 +2 灯油抽 2 牌），饱足 +2。',
        req: { yuan: 8 },
        outcomeText: '看堆的老头掀开罐盖闻了闻："陈的，但烧得着。"他不肯还价，也不肯多说一句话。',
        fx: { yuan: -8, item: 'wax_tube', satiety: 2 }
      },
      {
        id: 'melt_scrap',
        label: '熔废铁',
        desc: '把碎铁架熔了换成灰渣（得灰 +3，饱足 -1）。',
        outcomeText: '熔炉只剩一小截余温。铁架化开时腾起一股苦烟，你咳了半天，手里多了三捧灰。',
        fx: { ash: 3, satiety: -1 }
      }
    ]
  },

  black_gate: {
    id: 'black_gate',
    act: 1,
    title: '黑灯卡子',
    type: 'event',
    subtitle: '验印抉择',
    body: '井道收束成一道铁栅，栅上挂着七盏全黑的灯——那是"卡子"：过路的灯都得验印。\n栅后站着一个披烂袍的验印人，看不清脸。他伸出手，掌心朝上，什么都没说。',
    choices: [
      {
        id: 'pay_toll',
        label: '交 10 燃元',
        desc: '按规矩交过路钱，安全通过。',
        req: { yuan: 10 },
        outcomeText: '十枚燃元落进他掌心，像落进井里，一声回响也没有。铁栅吱呀抬起一尺，刚好够你低头钻过去。',
        fx: { yuan: -10 }
      },
      {
        id: 'show_pact',
        label: '出示鱼皮共油契',
        desc: '亮出黑水渡的共油契，验印人应会放行。',
        req: { relic: 'fish_pact' },
        outcomeText: '验印人盯着鱼皮看了很久，忽然把七盏黑灯里的一盏拨亮。铁栅整个升了起来——"共油的人，不收钱。"',
        fx: { satiety: 1, ash: 1 }
      },
      {
        id: 'flare_lamp',
        label: '亮灯硬闯',
        desc: '把灯提到最亮，强行照穿卡子（惊动守卡精锐）。',
        outcomeText: '灯明暴涨的一瞬，七盏黑灯齐齐回头。铁栅炸开，栅后的东西也醒了——它比你想象的更高兴。',
        fx: { hp: -8, yuan: 16, item: 'acid_bomb' }
      }
    ]
  },

  lampless_village: {
    id: 'lampless_village',
    act: 1,
    title: '无灯村',
    type: 'event',
    subtitle: '半蚀者的交易',
    body: '村落里一盏灯也没有。屋舍窗洞大开，里面坐着的人皮肤半透，能看见底下的经络在慢慢流——他们是"半蚀者"：灯灭得太久，人也就半只脚踏进了泥里。\n其中一个抬起头："我们换东西。你要什么，我们都有；代价，你付得起就行。"',
    choices: [
      {
        id: 'trade_hp',
        label: '以 12 点生命换一件遗物',
        desc: '割肉换物：受 12 点伤害，得一遗物。',
        outcomeText: '他伸出半透的手按在你胸口，像按在一块湿泥上。有什么东西从你身上被取走了，他另一只手递过来一件凉物。',
        fx: { hp: -12, randomRelic: true, ash: 2 }
      },
      {
        id: 'trade_curse',
        label: '以 1 层器晦换一次牌艺精进',
        desc: '承接一桩晦气，令随机一张牌升级。',
        outcomeText: '他在你灯罩上抹了一道灰。灯焰矮了一截，但你心里那张练了千百遍的牌，忽然通了。',
        fx: { curse: 1, upgradeRandom: true }
      },
      {
        id: 'leave_quiet',
        label: '安静离开',
        desc: '什么也不换，悄悄退出村子。',
        outcomeText: '你退回村外，风声响起来才发现自己一直屏着呼吸。身后没有人挽留——那更让人不自在。',
        fx: { satiety: 1 }
      }
    ]
  },

  /* ===================== 第二幕 ===================== */

  relay_fire: {
    id: 'relay_fire',
    act: 2,
    title: '拾光教 · 递残火',
    type: 'event',
    subtitle: '一排跪坐的熄灯人',
    body: '苇寨外圈跪着一排人，人人面前一盏熄灯。教中人称"拾光教"：他们不点自己的灯，只等别人路过时把残火递过去。\n首位的老者仰起脸："执灯的，你的火还有余。递一点，能照半寨。"',
    choices: [
      {
        id: 'feed_flame',
        label: '递出残火',
        desc: '分出灯火，令灯明 -1，得遗物与祝福。',
        outcomeText: '你压低灯罩，一缕火苗跳过去，落在最前面那盏灯里。往后一盏接一盏，火气在人群里传下去——传到尽头时，老者把一样东西放回你手里。',
        fx: { randomRelic: true, satiety: 1, oil: -1 }
      },
      {
        id: 'take_ash',
        label: '取灯灰',
        desc: '不递火，收走他们灯里的余灰（得灰 +2）。',
        outcomeText: '你没伸手递火，倒是换了个方向，把灯底积灰刮走。老者没有阻拦，只是把眼睛闭上了。',
        fx: { ash: 2, curse: 1 }
      },
      {
        id: 'buy_blessing',
        label: '以 14 燃元换祝福',
        desc: '买一盏拾光教的新灯芯，回 10 点生命。',
        req: { yuan: 14 },
        outcomeText: '老者接过燃元，随手点了盏灯替你照路。光不亮，但照过的地方，疼都轻了些。',
        fx: { yuan: -14, heal: 10 }
      }
    ]
  },

  reed_ferry: {
    id: 'reed_ferry',
    act: 2,
    title: '黑水苇寨 · 沼鳍渡舟',
    type: 'event',
    subtitle: '渡舟只收三种代价',
    body: '苇寨的渡舟是用沼鳍的脊骨扎成的，浮在黑水上一动不动。撑篙的渔娘戴着半面鱼皮："过水可以，三样挑一样给。"\n她竖起三根手指：钱、灯、或者记得。',
    choices: [
      {
        id: 'pay_toll',
        label: '交 16 燃元',
        desc: '用燃元抵渡资，安稳过水（得遗物）。',
        req: { yuan: 16 },
        outcomeText: '渔娘把燃元数了两遍才让开船位。舟行至水心，她忽然开口："钱是这三种里最好付的——你运气不错。"',
        fx: { yuan: -16, randomRelic: true }
      },
      {
        id: 'give_light',
        label: '以灯火抵渡资',
        desc: '熄一段灯火抵账，本场饱足 -1，但免于寒病。',
        outcomeText: '她伸手把灯罩压低一寸，脸凑近火苗吸了一口。你听见火在退，像退潮。',
        fx: { satiety: -1, ash: 2, item: 'liver_paste' }
      },
      {
        id: 'risk_crossing',
        label: '不付，硬闯',
        desc: '涉水自渡，冻伤换自由（受 9 伤，得灰 +3）。',
        outcomeText: '你踏进黑水，水冷得像刀。上岸时牙关咬得发酸——但渡舟在背后，渔娘在背后，什么都追不上来。',
        fx: { hp: -9, ash: 3, yuan: 10 }
      }
    ]
  },

  /* ===================== 第三幕 ===================== */

  ghost_shoal: {
    id: 'ghost_shoal',
    act: 3,
    title: '鬼门滩 · 白帆船残货',
    type: 'event',
    subtitle: '搁浅的沉船与未散的水手',
    body: '滩上搁着半条白帆船，龙骨朝天，货舱还封着。船边站着几个半湿的人影——是水手，散不了，也不肯散。\n其中一个抬手指向前方："渊就在前头。你要是过得去，舱里的东西你拿去；要是过不去，你留下的也算我们的。"',
    choices: [
      {
        id: 'open_hold',
        label: '开舱取货',
        desc: '撬开货舱，得一遗物，但受船骨割伤（受 8 伤）。',
        outcomeText: '舱盖裂开，里面压着两样东西：一件完好的旧物，和一股扑面的寒气。你抓住旧物时，铁皮划开了手臂。',
        fx: { hp: -8, randomRelic: true, ash: 2 }
      },
      {
        id: 'burn_for_them',
        label: '替他们点火',
        desc: '以灯油为水手送一程（消耗 2 灯油，得灰与饱足）。',
        req: { oil: 2 },
        outcomeText: '你倒出两罐灯油浇在龙骨上。火一起，人影们齐齐朝你低头，而后散入海风——风里带着米香。',
        fx: { oil: -2, ash: 3, satiety: 2 }
      },
      {
        id: 'strip_stele',
        label: '撬船骨换铁',
        desc: '拆船骨换铁料（得灰 +2、燃元 +18，器晦 +1）。',
        outcomeText: '你把龙骨一节节劈开，铁钉锈得发红。人影在一旁看着，没拦；只是你的灯罩上，也开始泛红了。',
        fx: { ash: 2, yuan: 18, curse: 1 }
      }
    ]
  },

  rebloom_stele: {
    id: 'rebloom_stele',
    act: 3,
    title: '返青古碑',
    type: 'event',
    subtitle: '活体林规试炼',
    body: '渊底立着一块石碑，碑文在缓慢地长——字与字之间抽出锈色的藤芽。碑上写着活体林规的最后一条：\n「灯入者，自择其律。律既立，不得再改。」\n碑前摊着三条基座，三种律各占一方。',
    choices: [
      {
        id: 'law_of_fire',
        label: '立「燃律」',
        desc: '以火为律：删除一张污渍牌，得攻击类消耗品。',
        outcomeText: '你把手按在碑上"燃"字。藤芽缩了一寸，碑面蒸出热气，一张污渍从你身上被灼成飞灰。',
        fx: { removeStain: true, item: 'white_jade_vial' }
      },
      {
        id: 'law_of_ash',
        label: '立「灰律」',
        desc: '以灰为律：得灰 +4，并承一桩晦气。',
        outcomeText: '碑上的"灰"字自己动了动。你掌心里多出四捧冷灰，而灯罩内侧，浮起一道洗不掉的纹。',
        fx: { ash: 4, curse: 1 }
      },
      {
        id: 'law_of_rebloom',
        label: '立「返青律」',
        desc: '以返青为律：随机一张牌升级，饱足 +2。',
        outcomeText: '藤芽顺着基座爬上你的灯。灯焰没变亮，倒是显得更老、更沉——有些牌，忽然懂了它自己。',
        fx: { upgradeRandom: true, satiety: 2, addCard: 'rebloom_vine' }
      }
    ]
  }
};

/** 全部事件 id 列表 */
export const EVENT_IDS = Object.keys(EVENTS);

/**
 * 按幕数取得可用事件。
 * @param {number} actNum 幕序号（1 / 2 / 3）
 * @returns {Array<object>} 该幕事件定义数组
 */
export function getEventsByAct(actNum) {
  const act = Math.max(1, Number(actNum) || 1);
  const out = [];
  for (let i = 0; i < EVENT_IDS.length; i++) {
    const event = EVENTS[EVENT_IDS[i]];
    if (!event) continue;
    if (event.act !== act) continue;
    out.push(event);
  }
  return out;
}

export default {
  EVENTS,
  EVENT_IDS,
  getEventsByAct
};