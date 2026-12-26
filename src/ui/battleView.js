/* ==========================================================================
 * src/ui/battleView.js — Master Edition v2.0
 * 博物馆级暗黑铜版卡牌战斗舞台（纯浏览器 ESM，状态只读，交互走回调）。
 * ========================================================================== */

import { getCharacterEmblem, getEnemySvg, getBattleBackdropSvg, getCardKindSymbol, getBlankSlotSymbol, getStatSymbol, getPhaseSymbol, getItemSymbol } from '../art.js';

/** 2K 战斗背景原画挂载表（冷却恢复后可直接填入 'assets/bg/battle_act1.jpg' 等） */
const BATTLE_BG_IMGS = {
  1: 'assets/bg/battle_act1.jpg',
  2: 'assets/bg/battle_act2.jpg',
  3: 'assets/bg/battle_act3.jpg'
};
import { WEATHERS, SATIETY_TIERS, LAMP_TIERS } from '../data/constants.js';
import { PHASES, getActiveResonances, getPhaseStage } from '../data/phases.js';
import { CARDS, getCardView } from '../data/cards.js';
import { RELICS, CONSUMABLES } from '../data/relics.js';
import { computeCardPreview, previewMerge } from '../engine/combat.js';
import { isMuted } from '../audio.js';

let prevPlayerHpPct = 100;
let prevEnemyHpPct = 100;
let prevEnemyKey = '';

const KIND_LABELS = {
  atk: '攻击',
  acid: '酸蚀',
  skill: '防御',
  lamp: '控灯',
  stain: '污蚀'
};

const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
};

const num = (v, d = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const pct = (v, max) => {
  const m = num(max, 0);
  if (m <= 0) return 0;
  return clamp((num(v, 0) / m) * 100, 0, 100);
};

const esc = (s) =>
  String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function resolveWeather(ctx, B) {
  const raw = ctx.weather || B.weather || (ctx.run && ctx.run.weather) || 'fog_day';
  if (typeof raw === 'string') return WEATHERS[raw] || WEATHERS.fog_day;
  if (raw && raw.id && WEATHERS[raw.id]) return WEATHERS[raw.id];
  if (raw && raw.name) return raw;
  return WEATHERS.fog_day;
}

function resolveSatietyTier(val) {
  const s = num(val, 0);
  let best = SATIETY_TIERS[0] || { id: 0, name: '饥饿', min: 0, desc: '无额外加成' };
  for (const k of Object.keys(SATIETY_TIERS)) {
    const t = SATIETY_TIERS[k];
    if (t && s >= t.min && t.id >= best.id) best = t;
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* FX 反馈                                                             */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* FX 反馈 · 打击/受击/浮字/刀光/红暗角/回合横幅                         */
/* ------------------------------------------------------------------ */

function fxHost() {
  return document.getElementById('fx-layer') || document.body;
}

function centerRect(elNode, fallbackX, fallbackY) {
  if (elNode && typeof elNode.getBoundingClientRect === 'function') {
    const r = elNode.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      return {
        x: r.left + r.width / 2 + (Math.random() - 0.5) * Math.min(48, r.width * 0.28),
        y: r.top + r.height * 0.42 + (Math.random() - 0.5) * 20,
        cx: r.left + r.width / 2,
        cy: r.top + r.height / 2,
        w: r.width,
        h: r.height
      };
    }
  }
  return { x: fallbackX, y: fallbackY, cx: fallbackX, cy: fallbackY, w: 120, h: 120 };
}

function spawnFloatNum(x, y, text, cls) {
  const host = fxHost();
  if (!host || !text) return;
  const n = el('div', 'float-num ' + (cls || ''), esc(text));
  n.style.left = Math.round(x) + 'px';
  n.style.top = Math.round(y) + 'px';
  host.appendChild(n);
  setTimeout(() => { if (n.parentNode) n.parentNode.removeChild(n); }, 1050);
}

function spawnSlash(rect, heavy = false) {
  const host = fxHost();
  if (!host) return;
  const s = el('div', 'vfx-slash' + (heavy ? ' vfx-slash-heavy' : ''));
  s.style.left = Math.round(rect.cx) + 'px';
  s.style.top = Math.round(rect.cy) + 'px';
  s.style.setProperty('--ang', `${(-28 + (Math.random() - 0.5) * 28).toFixed(1)}deg`);
  host.appendChild(s);
  setTimeout(() => { if (s.parentNode) s.parentNode.removeChild(s); }, 360);
  if (heavy) {
    const s2 = el('div', 'vfx-slash vfx-slash-cross');
    s2.style.left = Math.round(rect.cx) + 'px';
    s2.style.top = Math.round(rect.cy) + 'px';
    s2.style.setProperty('--ang', `${(34 + (Math.random() - 0.5) * 18).toFixed(1)}deg`);
    host.appendChild(s2);
    setTimeout(() => { if (s2.parentNode) s2.parentNode.removeChild(s2); }, 380);
  }
}

function spawnAcidRing(rect) {
  const host = fxHost();
  if (!host) return;
  const ring = el('div', 'vfx-acid-ring');
  ring.style.left = Math.round(rect.cx) + 'px';
  ring.style.top = Math.round(rect.cy) + 'px';
  host.appendChild(ring);
  setTimeout(() => { if (ring.parentNode) ring.parentNode.removeChild(ring); }, 560);
}

function spawnVignette(cls, ms = 420) {
  const host = fxHost();
  if (!host) return;
  const v = el('div', cls);
  host.appendChild(v);
  setTimeout(() => { if (v.parentNode) v.parentNode.removeChild(v); }, ms);
}

function retriggerClass(node, cls, ms = 420) {
  if (!node) return;
  node.classList.remove(cls);
  void node.offsetWidth;
  node.classList.add(cls);
  setTimeout(() => node.classList.remove(cls), ms);
}

function spawnTurnRibbon(turn) {
  const host = fxHost();
  if (!host) return;
  const r = el('div', 'turn-ribbon', `第 ${esc(turn)} 回合`);
  host.appendChild(r);
  setTimeout(() => { if (r.parentNode) r.parentNode.removeChild(r); }, 980);
}

export function playFxBatch(container, events, onSfx) {
  if (typeof document === 'undefined' || !Array.isArray(events) || !events.length) return;
  const sfx = typeof onSfx === 'function' ? onSfx : () => {};
  const enemyBlock = container ? container.querySelector('.enemy-block') : null;
  const enemyArt = container ? container.querySelector('.enemy-art') : null;
  const playerBlock = container ? container.querySelector('.player-block') : null;
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 720;

  let enemyHitDelay = 0;
  let hasEnemyMove = false;
  let playedCardSfx = false;

  for (const ev of events) {
    if (!ev || !ev.type) continue;
    const type = ev.type;
    const p = ev.payload || {};

    if (type === 'play') {
      const k = (p.card && p.card.kind) || '';
      if (!playedCardSfx) {
        if (k === 'atk') sfx('slash');
        else if (k === 'acid') sfx('acid');
        else if (k === 'skill') sfx('guard');
        else if (k === 'lamp') sfx('wick');
        else sfx('draw');
        playedCardSfx = true;
      }
      continue;
    }

    if (type === 'enemyMove') {
      hasEnemyMove = true;
      retriggerClass(enemyBlock, 'enemy-lunge', 420);
      continue;
    }

    if (type === 'damage' && p.target === 'enemy') {
      const d = enemyHitDelay;
      enemyHitDelay += 90;
      setTimeout(() => {
        const er = centerRect(enemyArt || enemyBlock, vw * 0.78, vh * 0.36);
        const dmg = Number(p.amount) || 0;
        const blocked = Number(p.blocked) || 0;
        const heavy = dmg >= 12 || (Number(p.raw) || 0) >= 12;
        if (dmg > 0) {
          spawnSlash(er, heavy);
          spawnFloatNum(er.x, er.y, `-${dmg}`, heavy ? 'float-dmg float-dmg-big' : 'float-dmg');
          retriggerClass(enemyBlock, heavy ? 'enemy-hit-recoil-lg' : 'enemy-hit-recoil', 380);
          retriggerClass(enemyBlock, 'hit-flash', 320);
          sfx(heavy ? 'heavy_hit' : 'slash');
        } else if (blocked > 0) {
          spawnSlash(er, false);
          spawnFloatNum(er.x, er.y, `⛨ -${blocked}`, 'float-armor');
          retriggerClass(enemyBlock, 'enemy-hit-recoil', 280);
          sfx('block_absorb');
        }
      }, d);
      continue;
    }

    if (type === 'playerHit') {
      const delay = hasEnemyMove ? 140 : 40;
      setTimeout(() => {
        const pr = centerRect(playerBlock, vw * 0.16, vh * 0.28);
        const hpLoss = Number(p.hpLoss) || 0;
        const blocked = Number(p.blocked) || 0;
        if (hpLoss > 0) {
          spawnFloatNum(pr.x, pr.y, `-${hpLoss}`, hpLoss >= 12 ? 'float-player-hurt float-dmg-big' : 'float-player-hurt');
          retriggerClass(playerBlock, 'player-hit-recoil', 420);
          retriggerClass(container, 'stage-recoil', 340);
          spawnVignette('hurt-vignette', 440);
          sfx('player_hit');
        } else if (blocked > 0) {
          spawnFloatNum(pr.x, pr.y, `⛨ 格挡`, 'float-block-ok');
          retriggerClass(playerBlock, 'shield-ripple', 420);
          sfx('block_absorb');
        }
      }, delay);
      continue;
    }

    if (type === 'block' && p.target !== 'enemy') {
      const amt = Number(p.amount) || 0;
      if (amt > 0) {
        const pr = centerRect(playerBlock, vw * 0.16, vh * 0.28);
        spawnFloatNum(pr.x, pr.y - 12, `+${amt} ⛨`, 'float-shield');
      }
      if (!playedCardSfx) sfx('guard');
      continue;
    }

    if (type === 'heal') {
      const pr = centerRect(playerBlock, vw * 0.16, vh * 0.28);
      spawnFloatNum(pr.x, pr.y - 16, `+${Number(p.amount) || 0} ♥`, 'float-heal');
      sfx('heal');
      continue;
    }

    if (type === 'acid') {
      const er = centerRect(enemyArt || enemyBlock, vw * 0.78, vh * 0.36);
      spawnAcidRing(er);
      spawnFloatNum(er.x + 18, er.y - 20, `酸蚀`, 'float-acid');
      if (!playedCardSfx) sfx('acid');
      continue;
    }

    if (type === 'meltArmor') {
      const er = centerRect(enemyArt || enemyBlock, vw * 0.78, vh * 0.36);
      spawnAcidRing(er);
      spawnFloatNum(er.x, er.y - 34, `融甲!`, 'float-acid');
      sfx('acid');
      continue;
    }

    if (type === 'burn' || type === 'exhaust') {
      if (p.text) triggerFx(container, 'burn', p.text);
      sfx('burn');
      continue;
    }

    if (type === 'merge') {
      triggerFx(container, 'merge', p.text ? `合相 · ${p.text}` : '合相!');
      sfx('merge');
      continue;
    }

    if (type === 'break') {
      triggerFx(container, 'break', p.text || '✦ 破隙断纹!');
      sfx('break');
      continue;
    }

    if (type === 'phase2') {
      spawnVignette('phase2-vignette', 880);
      triggerFx(container, 'break', p.text || '首领进入二阶段！');
      sfx('phase2');
      continue;
    }

    if (type === 'alerted') {
      triggerFx(container, 'danger', '听灯惊动!');
      sfx('owl');
      continue;
    }

    if (type === 'light') {
      if (!playedCardSfx) sfx('wick');
      continue;
    }

    if (type === 'turnStart') {
      setTimeout(() => spawnTurnRibbon(p.turn || ''), hasEnemyMove ? 260 : 80);
      continue;
    }

    if (type === 'relic') {
      sfx('relic');
    }
  }
}

export function triggerFx(container, type, text) {
  if (typeof document === 'undefined') return null;
  const kind = String(type || 'info');

  if (container) {
    if (kind === 'damage' || kind === 'break' || kind === 'merge') {
      const target = container.querySelector('.enemy-block') || container;
      target.classList.remove('shake-sm', 'shake-lg', 'hit-flash');
      void target.offsetWidth;
      target.classList.add(kind === 'break' || kind === 'merge' ? 'shake-lg' : 'shake-sm', 'hit-flash');
      setTimeout(() => target.classList.remove('shake-sm', 'shake-lg', 'hit-flash'), 420);
    }
    if (kind === 'break') {
      const ring = el('div', 'break-shock-ring');
      container.appendChild(ring);
      setTimeout(() => ring.remove(), 550);
    }
  }

  const host = document.getElementById('fx-layer') || container;
  if (!host || !text) return null;
  const node = el('div', 'fx-burst fx-' + kind, esc(text));
  host.appendChild(node);
  setTimeout(() => { if (node.parentNode) node.parentNode.removeChild(node); }, 950);
  return node;
}

/* ------------------------------------------------------------------ */
/* 顶部 HUD                                                            */
/* ------------------------------------------------------------------ */

function buildHud(ctx, weather) {
  const B = ctx.battle || {};
  const run = ctx.run || {};
  const bar = el('div', 'hud-bar');
  bar.id = 'hud-bar';

  const meta = el(
    'div',
    'hud-meta',
    `<span class="hud-stat">第 <b>${num(run.actNum || (num(run.actIndex, 0) + 1), 1)}</b> 幕</span>
     <span class="hud-stat">回合 <b>${num(B.turn, 1)}</b></span>
     <span class="hud-stat hud-stat-yuan" title="燃元">${getStatSymbol('yuan')}<b>${num(run.yuan, 0)}</b></span>
     <span class="hud-stat hud-stat-ash" title="灰">${getStatSymbol('ash')}<b>${num(run.ash, 0)}</b></span>
     <span class="hud-stat hud-stat-curse${num(run.curse, 0) >= 2 ? ' hud-hot' : ''}" title="器晦">${getStatSymbol('curse')}<b>${num(run.curse, 0)}</b></span>`
  );
  bar.appendChild(meta);

  const seal = el(
    'div',
    'weather-seal',
    `<span class="seal-dot"></span><span class="seal-name">${esc(weather.name)}</span>`
  );
  seal.id = 'weather-seal';
  seal.title = weather.description || weather.desc || weather.name;
  bar.appendChild(seal);

  const relicBar = el('div', 'relic-bar');
  relicBar.id = 'relic-bar';
  const relics = Array.isArray(run.relics) ? run.relics : [];
  if (!relics.length) {
    relicBar.appendChild(el('span', 'relic-empty', '无遗物'));
  } else {
    relics.forEach((r) => {
      const id = typeof r === 'string' ? r : (r && r.id) || '';
      const def = RELICS[id] || {};
      const name = (typeof r === 'object' && r && r.name) || def.name || id;
      const chip = el('button', 'relic-chip', `${getItemSymbol(id)}<span>${esc(name)}</span>`);
      chip.type = 'button';
      chip.dataset.relicId = id;
      chip.title = `${name}：${def.desc || ''}`;
      chip.addEventListener('click', () => ctx.handlers && ctx.handlers.onRelicClick && ctx.handlers.onRelicClick(id));
      relicBar.appendChild(chip);
    });
  }
  bar.appendChild(relicBar);

  const tools = el('div', 'hud-tools');
  const mk = (label, key, extraCls) => {
    const b = el('button', 'hud-btn' + (extraCls ? ' ' + extraCls : ''), esc(label));
    b.type = 'button';
    b.dataset.action = key;
    b.addEventListener('click', () => {
      const h = ctx.handlers || {};
      if (typeof h[key] === 'function') h[key]();
    });
    return b;
  };
  tools.appendChild(mk('窥探', 'onPeek', 'hud-peek'));
  tools.appendChild(mk('牌组', 'onDeck'));
  tools.appendChild(mk('图鉴', 'onCodex'));
  tools.appendChild(mk('手札', 'onGuide'));
  const muteBtn = mk(isMuted() ? '已静音' : '声音', 'onMute', isMuted() ? 'is-muted' : '');
  muteBtn.title = '切换背景音乐与音效 [M]';
  tools.appendChild(muteBtn);
  tools.appendChild(mk('标题', 'onTitle'));
  bar.appendChild(tools);

  return bar;
}

/* ------------------------------------------------------------------ */
/* 左列：执灯者 · 状态 · 日志 · 消耗品                                 */
/* ------------------------------------------------------------------ */

function buildLeftColumn(ctx) {
  const run = ctx.run || {};
  const B = ctx.battle || {};
  const col = el('div', 'battle-col col-left');

  const you = el('div', 'player-block');
  you.appendChild(el('div', 'emblem-slot', getCharacterEmblem(run.characterId || run.character || 'linhe')));

  const hpMax = num(B.maxHp, num(run.maxHp, 62));
  const hp = clamp(num(B.hp, num(run.hp, hpMax)), 0, hpMax || 1);
  const vitals = el('div', 'vitals');
  vitals.appendChild(el('div', 'vitals-label', '执灯者 · 林禾'));
  vitals.appendChild(el('div', 'hp-line', `<span class="hp-icon">♥</span> <b>${hp}</b> <span class="hp-sep">/</span> ${hpMax}`));
  const curPlayerPct = pct(hp, hpMax);
  const startPlayerTrail = prevPlayerHpPct > curPlayerPct ? prevPlayerHpPct : curPlayerPct;
  const hpTrack = el('div', 'meter meter-hp');
  const hpTrail = el('i', 'meter-trail');
  hpTrail.style.width = startPlayerTrail + '%';
  const hpFill = el('i', 'meter-fill');
  hpFill.style.width = curPlayerPct + '%';
  hpTrack.appendChild(hpTrail);
  hpTrack.appendChild(hpFill);
  vitals.appendChild(hpTrack);
  prevPlayerHpPct = curPlayerPct;
  if (startPlayerTrail > curPlayerPct) {
    requestAnimationFrame(() => requestAnimationFrame(() => { hpTrail.style.width = curPlayerPct + '%'; }));
  }

  const pills = el('div', 'player-pills');
  const blockVal = num(B.block, 0);
  pills.appendChild(el('span', 'stat-pill pill-block' + (blockVal > 0 ? ' is-on' : ''), `护甲 ${blockVal}`));
  if (B.quietThisTurn) pills.appendChild(el('span', 'stat-pill pill-quiet', '静默'));
  if (B.doubleNextAtk) pills.appendChild(el('span', 'stat-pill pill-double', '下击×2'));
  if (num(B.blankSlots, 0) > 0) pills.appendChild(el('span', 'stat-pill pill-blank', `留白 ${B.blankSlots}`));
  if (num(B.reflect, 0) > 0) pills.appendChild(el('span', 'stat-pill pill-reflect', `反照 ${B.reflect}`));
  vitals.appendChild(pills);

  you.appendChild(vitals);
  col.appendChild(you);

  // 消耗品袋
  const bagHead = el('div', 'panel-subhead', '随身器物 · 点击使用');
  col.appendChild(bagHead);
  const bag = el('div', 'bag-tray');
  bag.id = 'bag-tray';
  const consumables = Array.isArray(run.consumables) ? run.consumables : [];
  for (let i = 0; i < 3; i++) {
    const id = consumables[i];
    const cDef = id ? CONSUMABLES[id] : null;
    const label = cDef ? cDef.name : (id ? String(id) : '空位');
    const bagInner = id
      ? `${getItemSymbol(id)}<span class="bag-name">${esc(label)}</span>`
      : '<span class="bag-empty-dot">·</span>';
    const slot = el('button', 'bag-slot' + (id ? ' filled' : ' empty'), bagInner);
    slot.type = 'button';
    slot.dataset.bagIdx = String(i);
    slot.disabled = !id;
    if (cDef) slot.title = `${cDef.name}：${cDef.desc || ''}`;
    slot.addEventListener('click', () => {
      if (ctx.handlers && typeof ctx.handlers.onUseConsumable === 'function') {
        ctx.handlers.onUseConsumable(i);
      }
    });
    bag.appendChild(slot);
  }
  col.appendChild(bag);

  // 战况浮动 ticker（只保留最新 2 行，露出左侧拱门与枯树原画）
  const logHost = el('div', 'combat-ticker');
  logHost.id = 'combat-log';
  const logs = Array.isArray(B.log) ? B.log : [];
  const tail = logs.slice(-2);
  if (!tail.length) {
    logHost.appendChild(el('p', 'log-line log-dim', '微火初燃，静待落子。'));
  } else {
    tail.forEach((line) => {
      const text = typeof line === 'string' ? line : (line && line.text) || '';
      const kind = (line && line.kind) || 'info';
      logHost.appendChild(el('p', 'log-line log-' + esc(kind), esc(text)));
    });
  }
  col.appendChild(logHost);

  return col;
}

/* ------------------------------------------------------------------ */
/* 中列：本命防风灯台 · 四档拨盘 · 蚀相槽 · 共振 · 饱足 · 油珠          */
/* ------------------------------------------------------------------ */

function buildCenterColumn(ctx) {
  const run = ctx.run || {};
  const B = ctx.battle || {};
  const col = el('div', 'battle-col col-center');

  const light = clamp(num(B.light, num(run.light, 1)), 0, 3);
  const tierInfo = LAMP_TIERS[light] || { name: '微灯', desc: '稳态照明' };
  const freeLeft = num(B.freeLightLeft, 0);

  // 灯台标本框（随灯明呼吸暖光/冷焰光晕）
  const frame = el('div', 'lamp-frame');
  frame.id = 'lamp-frame';
  frame.dataset.light = String(light);
  const img = document.createElement('img');
  img.id = 'lamp-img';
  img.className = 'lamp-img';
  img.src = 'assets/props/lamp.jpg';
  img.alt = '素坯粗铁防风灯';
  img.draggable = false;
  frame.appendChild(img);
  col.appendChild(frame);

  // 四档火焰拨盘
  const gauge = el('div', 'flame-gauge');
  const bDown = el('button', 'flame-step', '暗 -');
  bDown.type = 'button';
  bDown.disabled = light <= 0;
  bDown.title = freeLeft > 0 ? '免耗调暗灯火' : '消耗 1 灯油调暗灯火';
  bDown.addEventListener('click', () => ctx.handlers && ctx.handlers.onAdjustLight && ctx.handlers.onAdjustLight(-1));

  const fMid = el(
    'div',
    'flame-mid',
    `<span class="flame-name">${esc(tierInfo.name)}</span>
     <span class="flame-sub">${freeLeft > 0 ? '免耗拨灯 1/1' : '拨灯需 1 油'}</span>`
  );
  fMid.title = tierInfo.desc || '';

  const bUp = el('button', 'flame-step', '亮 +');
  bUp.type = 'button';
  bUp.disabled = light >= 3;
  bUp.title = freeLeft > 0 ? '免耗拨亮灯火' : '消耗 1 灯油拨亮灯火';
  bUp.addEventListener('click', () => ctx.handlers && ctx.handlers.onAdjustLight && ctx.handlers.onAdjustLight(1));

  gauge.appendChild(bDown);
  gauge.appendChild(fMid);
  gauge.appendChild(bUp);
  col.appendChild(gauge);

  // 3 枚蚀相槽
  const slotsWrap = el('div', 'phase-slots');
  slotsWrap.id = 'phase-slots';
  const lampSlots = Array.isArray(run.lampSlots) ? run.lampSlots : [null, null, null];
  for (let i = 0; i < 3; i++) {
    const s = lampSlots[i];
    const pDef = s && s.id ? PHASES[s.id] : null;
    const stage = s && s.id ? getPhaseStage(s.id, s.level || 1) : null;
    const slot = el(
      'div',
      'phase-slot' + (pDef ? ' filled' : ' empty'),
      pDef
        ? `${getPhaseSymbol(s.id)}<span class="ps-name">${esc(stage ? stage.name : pDef.groupName)}</span>
           <span class="ps-lv">${'●'.repeat(clamp(num(s.level, 1), 1, 3))}</span>`
        : '<span class="ps-empty-dot">·</span>'
    );
    if (stage) slot.title = `${pDef.groupName}系 Lv${s.level} · ${stage.name}：${stage.description}`;
    if (pDef) slot.style.setProperty('--phase-c', pDef.color || '#c9a462');
    slotsWrap.appendChild(slot);
  }
  col.appendChild(slotsWrap);

  // 双纹合相共振铭文条
  const resBar = el('div', 'resonance-bar');
  resBar.id = 'resonance-bar';
  const actives = getActiveResonances(lampSlots) || [];
  if (!actives.length) {
    resBar.classList.add('idle');
    resBar.appendChild(el('span', 'resonance-empty', '嵌双相触发共振'));
  } else {
    actives.forEach((r) => {
      const chip = el('span', 'resonance-chip', `✦ ${esc(r.name)}`);
      chip.title = r.description || r.name;
      resBar.appendChild(chip);
    });
  }
  col.appendChild(resBar);

  // 4 阶菌火饱足度条（0..10 刻度）
  const satiety = clamp(num(B.satiety, num(run.satiety, 0)), 0, 10);
  const satTier = resolveSatietyTier(satiety);
  const satBox = el('div', 'satiety-box');
  satBox.id = 'satiety-bar';
  satBox.dataset.tier = String(satTier.id);
  satBox.title = satTier.desc || '';
  satBox.appendChild(
    el('div', 'satiety-head', `<span>菌火 · <b>${esc(satTier.name)}</b></span><span class="sat-val">${satiety}/10</span>`)
  );
  const satTrack = el('div', 'meter meter-satiety');
  const satFill = el('i', 'meter-fill');
  satFill.style.width = pct(satiety, 10) + '%';
  satTrack.appendChild(satFill);
  satBox.appendChild(satTrack);
  satBox.appendChild(el('div', 'satiety-hint', esc(satTier.desc || '焚页/吞浊喂火')));
  col.appendChild(satBox);

  // 发光灯油珠 + 红线超频
  const oilMax = Math.max(1, num(B.oilMax, num(run.maxOil, 4)));
  const oil = Math.max(0, num(B.oil, oilMax));
  const oilRow = el('div', 'oil-row');
  const pips = [];
  for (let i = 0; i < Math.max(oilMax, oil); i++) {
    pips.push(`<i class="oil-pip${i < oil ? ' lit' : ''}"></i>`);
  }
  oilRow.appendChild(el('div', 'oil-pips', `${pips.join('')}<span class="oil-txt">${oil}/${oilMax}</span>`));

  const overdrive = el('button', 'overdrive-btn' + (B.overdriveUsed ? ' spent' : ''), '超频 -4♥/+2油');
  overdrive.type = 'button';
  overdrive.disabled = !!B.overdriveUsed || num(B.hp, 0) <= 4;
  overdrive.title = '每回合 1 次：损耗 4 生命换取 2 灯油与 1 饱足';
  overdrive.addEventListener('click', () => ctx.handlers && ctx.handlers.onOverdrive && ctx.handlers.onOverdrive());
  oilRow.appendChild(overdrive);
  col.appendChild(oilRow);

  return col;
}

/* ------------------------------------------------------------------ */
/* 右列：荒瘴异兽 · 意图旗标 · 血甲状态 · 特性标签                      */
/* ------------------------------------------------------------------ */

function formatIntentBanner(enemy) {
  if (enemy.stunned) {
    return { cls: 'intent-stun', icon: '✦', title: '破隙失衡', detail: '本回合无法行动' };
  }
  const it = enemy.intent;
  if (!it) return { cls: 'intent-idle', icon: '·', title: '静伺', detail: '' };
  const parts = [];
  if (it.dmg > 0) parts.push(it.hits > 1 ? `伤害 ${it.dmg}×${it.hits}` : `伤害 ${it.dmg}`);
  if (it.block) parts.push(`护甲 +${it.block}`);
  if (it.acid) parts.push(`酸蚀 +${it.acid}`);
  if (it.buffAtk) parts.push(`攻 +${it.buffAtk}`);
  if (it.stainCard) parts.push('塞污蚀');
  if (it.dimPlayer) parts.push(`压灯 -${it.dimPlayer}`);
  if (it.charge) {
    return {
      cls: 'intent-charge',
      icon: '⚡',
      title: `${it.name} · 蓄势可断`,
      detail: parts.join(' · ') + '（≥12伤或破隙卡打断）'
    };
  }
  return {
    cls: it.dmg > 0 ? 'intent-atk' : 'intent-def',
    icon: it.dmg > 0 ? '⚔' : '⛨',
    title: it.name,
    detail: parts.join(' · ')
  };
}

function buildRightColumn(ctx) {
  const run = ctx.run || {};
  const B = ctx.battle || {};
  const enemy = B.enemy || {};
  const col = el('div', 'battle-col col-right');

  const card = el('div', 'enemy-block');

  // 高辨识度意图旗标
  const ib = formatIntentBanner(enemy);
  const banner = el(
    'div',
    `intent-banner ${ib.cls}`,
    `<span class="intent-icon">${ib.icon}</span>
     <div class="intent-text"><b>${esc(ib.title)}</b><span>${esc(ib.detail)}</span></div>`
  );
  card.appendChild(banner);

  // 识相 Lv2+ 预见下一招
  const hasPreview = (Array.isArray(run.lampSlots) ? run.lampSlots : [])
    .some((s) => s && s.id === 'sense' && num(s.level, 1) >= 2);
  if (hasPreview && enemy.nextIntent) {
    card.appendChild(el('div', 'next-intent-hint', `识相预见 · 下招：${esc(enemy.nextIntent.name)}`));
  }

  // 无缝标本框怪物立绘
  const artWrap = el('div', 'enemy-art');
  const imgSrc = enemy.img || enemy.art || '';
  if (imgSrc) {
    const img = document.createElement('img');
    img.className = 'enemy-img';
    img.src = imgSrc;
    img.alt = enemy.name || '敌人';
    img.draggable = false;
    img.addEventListener('error', () => {
      artWrap.innerHTML = getEnemySvg(enemy.svgKey || enemy.id || 'rust_colossus');
    });
    artWrap.appendChild(img);
  } else {
    artWrap.innerHTML = getEnemySvg(enemy.svgKey || enemy.id || 'rust_colossus');
  }
  card.appendChild(artWrap);

  // 名字与特性
  const tierLabel = enemy.tier === 'boss' ? '首领' : (enemy.tier === 'elite' ? '精英' : '荒瘴');
  card.appendChild(el('div', 'enemy-name-row', `<span class="enemy-tier tier-${esc(enemy.tier || 'normal')}">${tierLabel}</span><span class="enemy-name">${esc(enemy.name || '无名之物')}</span>`));

  if (Array.isArray(enemy.traits) && enemy.traits.length) {
    card.appendChild(el('div', 'enemy-traits', enemy.traits.map((t) => `<span class="trait-pill">${esc(t)}</span>`).join('')));
  }

  // 血条
  const hpMax = Math.max(1, num(enemy.maxHp, num(enemy.hp, 1)));
  const hp = clamp(num(enemy.hp, hpMax), 0, hpMax);
  card.appendChild(el('div', 'enemy-hp-line', `<b>${hp}</b> / ${hpMax}${enemy.phase2Triggered ? ' <span class="p2-tag">二阶段</span>' : ''}${enemy.alerted ? ' <span class="alert-tag">已惊动!</span>' : ''}`));
  const eKey = `${enemy.id || ''}_${hpMax}`;
  if (eKey !== prevEnemyKey) { prevEnemyKey = eKey; prevEnemyHpPct = 100; }
  const curEnemyPct = pct(hp, hpMax);
  const startEnemyTrail = prevEnemyHpPct > curEnemyPct ? prevEnemyHpPct : curEnemyPct;
  const hpTrack = el('div', 'meter meter-enemy-hp');
  const hpTrail = el('i', 'meter-trail');
  hpTrail.style.width = startEnemyTrail + '%';
  const hpFill = el('i', 'meter-fill');
  hpFill.style.width = curEnemyPct + '%';
  hpTrack.appendChild(hpTrail);
  hpTrack.appendChild(hpFill);
  card.appendChild(hpTrack);
  prevEnemyHpPct = curEnemyPct;
  if (startEnemyTrail > curEnemyPct) {
    requestAnimationFrame(() => requestAnimationFrame(() => { hpTrail.style.width = curEnemyPct + '%'; }));
  }

  // 状态胶囊
  const statuses = el('div', 'enemy-statuses');
  if (num(enemy.block, 0) > 0) statuses.appendChild(el('span', 'stat-pill pill-block is-on', `护甲 ${enemy.block}`));
  if (num(enemy.acid, 0) > 0) {
    const p = el('span', 'stat-pill pill-acid', `酸蚀 ${enemy.acid}`);
    p.title = '回合结束 2× 融甲，余量直接扣血';
    statuses.appendChild(p);
  }
  if (num(enemy.burn, 0) > 0) {
    const p = el('span', 'stat-pill pill-burn', `灼烧 ${enemy.burn}`);
    p.title = '回合结束造成灼烧伤害并 -1 层';
    statuses.appendChild(p);
  }
  if (num(enemy.atkBuff, 0) > 0) statuses.appendChild(el('span', 'stat-pill pill-buff', `攻 +${enemy.atkBuff}`));
  if (!statuses.childNodes.length) statuses.appendChild(el('span', 'stat-pill pill-empty', '无异常'));
  card.appendChild(statuses);

  col.appendChild(card);
  return col;
}

/* ------------------------------------------------------------------ */
/* 底部 6 格 3D 炫彩手牌 + 动态数值预览 + 合相/焚页提示条              */
/* ------------------------------------------------------------------ */

function buildCardNode(card, idx, ctx) {
  if (!card) {
    const blank = el('div', 'card blank-slot');
    blank.dataset.slot = String(idx);
    blank.innerHTML = getBlankSlotSymbol();
    blank.title = '留白槽位';
    blank.setAttribute('aria-label', '留白槽位');
    return blank;
  }

  const run = ctx.run || {};
  const B = ctx.battle || {};
  let view = card;
  try { view = getCardView(card) || card; } catch (e) { view = card; }
  const def = CARDS[card.id] || {};
  const prev = computeCardPreview(run, B, card) || { cost: view.cost, baseCost: view.cost, dmg: 0, baseDmg: 0, block: 0, baseBlock: 0, acid: 0, baseAcid: 0, affordable: true };

  const name = view.name || card.name || def.name || card.id || '无名';
  const kind = view.kind || card.kind || def.kind || 'atk';
  const kindText = KIND_LABELS[kind] || kind;
  const artSrc = view.art || card.art || def.art || 'assets/cards/card_atk.jpg';
  const rawFoil = view.foil || card.foil || def.foil || 'default';
  const foil = (rawFoil === 'aspect' || rawFoil === 'anomaly' || rawFoil === 'default') ? rawFoil : 'default';
  const isPicked = Array.isArray(B.mergePick) && B.mergePick.includes(idx);

  // 动态描述：若数值被增幅/减费，以高亮显示
  let descHtml = esc(view.desc || card.desc || def.desc || '');
  if (prev.dmg > prev.baseDmg && prev.baseDmg > 0) {
    descHtml = descHtml.replace(`造成 ${prev.baseDmg}`, `造成 <b class="num-buff">${prev.dmg}</b>`);
  }
  if (prev.block > prev.baseBlock && prev.baseBlock > 0) {
    descHtml = descHtml.replace(`获得 ${prev.baseBlock}`, `获得 <b class="num-buff">${prev.block}</b>`);
  }
  if (prev.acid > prev.baseAcid && prev.baseAcid > 0) {
    descHtml = descHtml.replace(`${prev.baseAcid} 层酸蚀`, `<b class="num-buff">${prev.acid}</b> 层酸蚀`);
  }

  const classes = ['card'];
  if (card.upgraded) classes.push('upgraded');
  if (isPicked) classes.push('selected');
  if (!prev.affordable && !B.burnMode && !B.mergeMode) classes.push('cant-afford');
  if (B.burnMode) classes.push('mode-burn-target');
  if (B.mergeMode) classes.push('mode-merge-target');

  const node = el('button', classes.join(' '));
  node.type = 'button';
  node.dataset.slot = String(idx);
  node.dataset.cardId = card.id || '';
  node.dataset.tilt = '';
  node.dataset.foil = foil;

  const costCls = prev.cost < prev.baseCost ? 'card-cost is-reduced' : (!prev.affordable ? 'card-cost is-short' : 'card-cost');
  node.innerHTML =
    `<span class="${costCls}">${prev.cost != null ? esc(prev.cost) : '—'}</span>
     <span class="card-kind kind-${esc(kind)}" title="${esc(kindText)}" aria-label="${esc(kindText)}">${getCardKindSymbol(kind)}</span>
     <div class="card-art"><img src="${esc(artSrc)}" alt="${esc(name)}" loading="eager" draggable="false" /></div>
     <span class="card-title">${esc(name)}</span>
     <span class="card-desc">${descHtml}</span>`;

  node.addEventListener('click', () => {
    if (ctx.handlers && typeof ctx.handlers.onPlayCard === 'function') {
      ctx.handlers.onPlayCard(idx);
    }
  });
  return node;
}

function buildHandDock(ctx) {
  const B = ctx.battle || {};
  const dock = el('div', 'hand-dock');
  dock.id = 'hand-dock';

  // 合相 / 焚页实时指引条（选 1 张时实时预览可触发的具名合击）
  if (B.mergeMode) {
    const pick = Array.isArray(B.mergePick) ? B.mergePick : [];
    let bannerText = '【合相模式】请选择 2 张手牌触发具名合击（消耗 1 灯油，每回合 1 次）';
    if (pick.length === 1 && B.hand && B.hand[pick[0]]) {
      const a = B.hand[pick[0]];
      const names = [];
      for (let j = 0; j < B.hand.length; j++) {
        if (j === pick[0] || !B.hand[j]) continue;
        const m = previewMerge(a, B.hand[j]);
        if (m && m.name && !names.includes(m.name)) names.push(m.name);
      }
      bannerText = `已选「${esc(a.name)}」—— 再选 1 张触发：${names.slice(0, 3).map(esc).join(' / ') || '器纹合击'}`;
    }
    dock.appendChild(el('div', 'mode-banner mode-merge', bannerText));
  } else if (B.burnMode) {
    dock.appendChild(el('div', 'mode-banner mode-burn', '【焚页模式】请选择 1 张手牌焚除，换取 饱足+2 · 灯油+1（污蚀牌额外+1灰）'));
  }

  const hand = Array.isArray(B.hand) ? B.hand : [];
  const slots = el('div', 'hand-slots');
  for (let i = 0; i < 6; i++) {
    slots.appendChild(buildCardNode(hand[i] || null, i, ctx));
  }
  dock.appendChild(slots);

  const actions = el('div', 'dock-actions');
  const mkBtn = (label, cls, handlerName, disabled) => {
    const b = el('button', cls, label);
    b.type = 'button';
    b.disabled = !!disabled;
    b.addEventListener('click', () => {
      if (ctx.handlers && typeof ctx.handlers[handlerName] === 'function') {
        ctx.handlers[handlerName]();
      }
    });
    return b;
  };

  actions.appendChild(mkBtn(`抽牌 ${num(B.drawPile && B.drawPile.length, 0)}`, 'pile-btn', 'onDeck', false));
  actions.appendChild(mkBtn(`弃牌 ${num(B.discardPile && B.discardPile.length, 0)}`, 'pile-btn', 'onDeck', false));
  actions.appendChild(mkBtn(`焚除 ${num(B.exhaustPile && B.exhaustPile.length, 0)}`, 'pile-btn', 'onDeck', false));
  actions.appendChild(mkBtn(B.mergeMode ? '取消合相' : '合相 (1油)', 'action-btn action-merge' + (B.mergeMode ? ' is-active' : ''), 'onMerge', !!B.mergeUsed && !B.mergeMode));
  actions.appendChild(mkBtn(B.burnMode ? '取消焚页' : '焚页', 'action-btn action-burn' + (B.burnMode ? ' is-active' : ''), 'onBurn', !!B.burnUsed && !B.burnMode));
  actions.appendChild(mkBtn('结束回合 [E]', 'action-btn action-end-turn', 'onEndTurn', false));

  dock.appendChild(actions);
  return dock;
}

export function renderBattleView(container, ctx) {
  if (!container) return;
  const c = ctx || {};
  const B = c.battle || {};
  const weather = resolveWeather(c, B);
  const light = num(B.light, num(c.run && c.run.light, 1));
  const coldFlame = light === 0 || !!weather.coldMode;

  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.toggle('cold-flame-mode', coldFlame);
  }

  container.innerHTML = '';
  const root = el('div', 'battle-root');
  const actNum = clamp(num((c.run && (c.run.actNum || c.run.act || (num(c.run.actIndex, 0) + 1))) || 1, 1), 1, 3);
  const enemy = B.enemy || {};
  const wId = esc(weather.id || 'fog_day');

  // 类似《杀戮尖塔》的全屏横版战斗场景背景层（支持 2K 原画或铜版 SVG 兜底）
  const backdrop = el('div', 'battle-backdrop');
  backdrop.dataset.act = String(actNum);
  backdrop.dataset.light = String(clamp(light, 0, 3));
  backdrop.dataset.tier = enemy.tier || 'normal';
  backdrop.dataset.phase2 = enemy.phase2Triggered ? '1' : '0';

  const bgArt = el('div', 'backdrop-art');
  const bgUrl = BATTLE_BG_IMGS[actNum];
  if (bgUrl) {
    const img = document.createElement('img');
    img.className = 'backdrop-img';
    img.src = bgUrl;
    img.alt = '';
    img.draggable = false;
    img.addEventListener('error', () => { bgArt.innerHTML = getBattleBackdropSvg(actNum); });
    bgArt.appendChild(img);
  } else {
    bgArt.innerHTML = getBattleBackdropSvg(actNum);
  }
  backdrop.appendChild(bgArt);
  backdrop.appendChild(el('div', 'backdrop-mist'));
  backdrop.appendChild(el('div', 'backdrop-lantern-glow'));
  backdrop.appendChild(el('div', 'backdrop-vignette'));
  root.appendChild(backdrop);

  root.appendChild(el('div', `weather-fx weather-${wId}`));
  root.appendChild(buildHud(c, weather));

  const stage = el('div', 'battle-stage');
  stage.appendChild(buildLeftColumn(c));
  stage.appendChild(buildCenterColumn(c));
  stage.appendChild(buildRightColumn(c));
  root.appendChild(stage);

  root.appendChild(buildHandDock(c));
  container.appendChild(root);
  return root;
}

export default { renderBattleView, triggerFx, playFxBatch };
