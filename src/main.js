import * as Constants from './data/constants.js';
import * as Phases from './data/phases.js';
import * as Cards from './data/cards.js';
import * as Enemies from './data/enemies.js';
import * as Relics from './data/relics.js';
import * as Events from './data/events.js';
import * as Save from './engine/save.js';
import * as MapGen from './engine/mapGen.js';
import * as Combat from './engine/combat.js';
import * as Art from './art.js';
import * as Audio from './audio.js';
import * as Tilt from './ui/tilt.js';
import * as TitleView from './ui/titleView.js';
import * as MapView from './ui/mapView.js';
import * as BattleView from './ui/battleView.js';
import * as StageModals from './ui/stageModals.js';
import { playCg } from './ui/cgOverlay.js';
import { maybeRunTutorial, resetTutorial } from './ui/tutorialCoach.js';

/* ------------------------------------------------------------------
 * DOM 缓存
 * ------------------------------------------------------------------ */
const $ = (id) => document.getElementById(id);
const els = {};
let booted = false;

/* ------------------------------------------------------------------
 * 全局会话状态
 * ------------------------------------------------------------------ */
const S = {
  screen: 'title',      // 'title' | 'map' | 'battle' | 'ending'
  run: null,            // createRunState() 产物
  map: null,            // 当前幕地图
  battle: null,         // 当前战斗状态
  node: null,           // 当前所在节点
  peekMode: false,
  selectedNodeId: null,
  hoveredNodeId: null,
  lastFx: null,
  fxQueue: [],
  modal: null,          // { kind, ctx }
  meta: null,
  ascension: 0,
  characterId: 'linhe',
  busy: false,
  ended: false,
  introCgActive: false,
};

const MODAL_KINDS = {
  deck: StageModals.renderDeckModal,
  camp: StageModals.renderCampModal,
  shop: StageModals.renderShopModal,
  event: StageModals.renderEventModal,
  actTransition: StageModals.renderActTransitionModal,
  ending: StageModals.renderEndingModal,
  codex: StageModals.renderCodexModal,
  guide: StageModals.renderGuideModal,
  victory: StageModals.renderVictoryModal,
  puzzle: StageModals.renderPuzzleModal,
};

/* ------------------------------------------------------------------
 * 小工具
 * ------------------------------------------------------------------ */
function rng() {
  return Math.random();
}

function sfx(name) {
  try {
    if (Audio && typeof Audio.playSfx === 'function') Audio.playSfx(name);
  } catch (e) { /* noop */ }
}

function warmAudio() {
  try {
    if (Audio && typeof Audio.warmAudio === 'function') Audio.warmAudio();
  } catch (e) { /* noop */ }
}

function setBgm(scene, opts) {
  try {
    if (Audio && typeof Audio.setBgmScene === 'function') {
      Audio.setBgmScene(scene, opts || {});
    }
  } catch (e) { /* noop */ }
}

function battleBgmKey(B) {
  const enemy = B && B.enemy;
  if (!enemy) return 'battle';
  if (enemy.tier === 'boss') return enemy.phase2Triggered ? 'boss_p2' : 'boss';
  if (enemy.tier === 'elite') return 'elite';
  return 'battle';
}

function pulseRelic(id) {
  try {
    const fx = els.fx;
    if (!fx) return;
    const n = document.createElement('div');
    n.className = 'relic-pulse';
    n.dataset.relicId = id || '';
    fx.appendChild(n);
    setTimeout(() => { try { n.remove(); } catch (e) {} }, 600);
  } catch (e) { /* noop */ }
}

function pushFx(type, text) {
  const label = typeof text === 'string'
    ? text
    : (text && typeof text.text === 'string' ? text.text : '');
  if (!label) return;
  S.lastFx = { type: type || 'info', text: label };
  try {
    if (BattleView && typeof BattleView.triggerFx === 'function') {
      BattleView.triggerFx(els.battle, type || 'info', label);
    }
  } catch (e) { /* noop */ }
}

/* ------------------------------------------------------------------
 * 存档
 * ------------------------------------------------------------------ */
function readMeta() {
  try {
    if (Save && typeof Save.loadMeta === 'function') return Save.loadMeta() || {};
  } catch (e) { /* noop */ }
  return {};
}

function persistMeta(meta) {
  try {
    if (Save && typeof Save.saveMeta === 'function') Save.saveMeta(meta);
  } catch (e) { /* noop */ }
}

function persistRun() {
  if (!S.run) return;
  try {
    if (Save && typeof Save.saveRun === 'function') Save.saveRun(S.run);
  } catch (e) { /* noop */ }
}

function dropRun() {
  try {
    if (Save && typeof Save.clearRun === 'function') Save.clearRun();
  } catch (e) { /* noop */ }
}

function hasSaved() {
  try {
    if (Save && typeof Save.hasSavedRun === 'function') return !!Save.hasSavedRun();
    if (Save && typeof Save.loadRun === 'function') return !!Save.loadRun();
  } catch (e) { /* noop */ }
  return false;
}

/* ------------------------------------------------------------------
 * 屏幕路由
 * ------------------------------------------------------------------ */
function setScreen(name) {
  S.screen = name;
  const map = {
    title: els.title,
    map: els.map,
    battle: els.battle,
  };
  Object.keys(map).forEach((k) => {
    const el = map[k];
    if (!el) return;
    const on = k === name;
    el.classList.toggle('is-active', on);
    el.hidden = !on;
    el.style.display = on ? '' : 'none';
    el.setAttribute('aria-hidden', on ? 'false' : 'true');
  });
}

function clearModals() {
  if (els.modal) els.modal.innerHTML = '';
  S.modal = null;
}

function openModal(kind, ctx) {
  const fn = MODAL_KINDS[kind];
  if (typeof fn !== 'function' || !els.modal) {
    console.warn('[main] 未知模态: ' + kind);
    return;
  }
  S.modal = { kind, ctx: ctx || {} };
  els.modal.innerHTML = '';
  try {
    fn(els.modal, ctx || {});
  } catch (e) {
    console.error('[main] 模态渲染失败 ' + kind, e);
    return;
  }
  try { if (MapGen && typeof MapGen.setEnemyTable === 'function') MapGen.setEnemyTable(Enemies.ENEMIES); } catch (e) { /* noop */ }
  try { if (Tilt && typeof Tilt.initTilt === 'function') Tilt.initTilt(); } catch (e) { /* noop */ }
}

function closeModal() {
  clearModals();
  if (S.screen === 'battle' && S.battle) renderBattle();
  else if (S.screen === 'map') renderMap();
  else renderTitle();
}

/* ------------------------------------------------------------------
 * 标题画面
 * ------------------------------------------------------------------ */
function renderTitle() {
  if (!els.title) return;
  S.screen = 'title';
  setScreen('title');
  clearModals();
  setBgm('title');
  const meta = S.meta || {};
  TitleView.renderTitleView(els.title, {
    unlockedCharacters: meta.unlockedCharacters || ['linhe'],
    selectedCharacter: S.characterId,
    activeCharacter: S.characterId,
    run: S.run,
    ascension: S.ascension,
    hasSave: hasSaved(),
    onSelectCharacter: (id) => { S.characterId = id || 'linhe'; renderTitle(); },
    onSelectAscension: (n) => { S.ascension = Math.max(0, Number(n) || 0); renderTitle(); },
    onNewExpedition: () => { warmAudio(); startNewRun(); },
    onResume: () => { warmAudio(); resumeRun(); },
    onOpenCodex: () => openCodex(),
    onOpenGuide: () => openGuide(),
  });
  try { if (MapGen && typeof MapGen.setEnemyTable === 'function') MapGen.setEnemyTable(Enemies.ENEMIES); } catch (e) { /* noop */ }
  try { if (Tilt && typeof Tilt.initTilt === 'function') Tilt.initTilt(); } catch (e) { /* noop */ }
}

function startNewRun() {
  S.meta = S.meta || readMeta();
  const run = Combat.createRunState({
    characterId: S.characterId,
    ascension: S.ascension,
    meta: S.meta,
    rng,
  });
  S.run = run;
  S.ended = false;
  S.node = null;
  S.battle = null;
  S.peekMode = false;
  S.selectedNodeId = null;
  persistRun();
  buildActMap(1);
  setScreen('map');
  renderMap();
  sfx('start');
  S.introCgActive = true;
  try {
    const cgPromise = playCg('intro', { act: 1, kicker: '外瘴区 · 启程', title: '灰石渡 · 启灯入瘴', sub: '灯焰不灭，雾路可寻。' });
    const afterCg = () => {
      S.introCgActive = false;
      setTimeout(() => { if (S.screen === 'map' && !S.modal) maybeRunTutorial('map'); }, 120);
    };
    if (cgPromise && typeof cgPromise.then === 'function') cgPromise.then(afterCg, afterCg);
    else afterCg();
  } catch (e) {
    S.introCgActive = false;
    setTimeout(() => { if (S.screen === 'map' && !S.modal) maybeRunTutorial('map'); }, 400);
  }
}

function resumeRun() {
  let run = null;
  try {
    if (Save && typeof Save.loadRun === 'function') run = Save.loadRun();
  } catch (e) { run = null; }
  if (!run) { startNewRun(); return; }
  S.run = run;
  S.ended = false;
  S.battle = null;
  S.peekMode = false;
  S.selectedNodeId = run.currentNodeId || null;
  const actNum = run.act || run.actNum || 1;
  run.act = actNum;
  run.actNum = actNum;
  run.actIndex = actNum - 1;
  buildActMap(actNum);
  setScreen('map');
  renderMap();
}

function openCodex() {
  const meta = S.meta || readMeta();
  openModal('codex', {
    meta,
    battles: meta.battles || [],
    run: S.run,
    tab: 'cards',
    onTab: (t) => { if (S.modal) S.modal.ctx.tab = t; },
    onClose: () => closeModal(),
  });
}

/* ------------------------------------------------------------------
 * 地图
 * ------------------------------------------------------------------ */
function buildActMap(actNum) {
  const n = Math.max(1, Math.min(3, Number(actNum) || 1));
  const actIdx = n - 1;
  const seed = (S.run && S.run.seed) ? `${S.run.seed}_act${n}` : `seed_${Date.now()}_act${n}`;
  let map = null;
  try {
    if (MapGen && typeof MapGen.setEnemyTable === 'function') {
      MapGen.setEnemyTable(Enemies.ENEMIES);
    }
    if (MapGen && typeof MapGen.generateActMap === 'function') {
      map = MapGen.generateActMap(actIdx, seed, S.run ? S.run.ascension : S.ascension);
    } else if (MapGen && typeof MapGen.generateMap === 'function') {
      map = MapGen.generateMap(n, rng);
    }
  } catch (e) {
    console.error('[main] 地图生成失败', e);
    map = null;
  }
  if (map && !map.actNum) map.actNum = n;
  if (map && !map.actId) map.actId = 'act' + n;
  S.map = map;
  return map;
}

function openGuide() {
  openModal('guide', {
    onClose: () => closeModal(),
    onReplayTutorial: () => {
      resetTutorial();
      closeModal();
      setTimeout(() => {
        if (S.screen === 'battle' && S.battle) maybeRunTutorial('battle', { force: true });
        else if (S.screen === 'map') maybeRunTutorial('map', { force: true });
      }, 160);
    },
  });
}

function renderMap() {
  if (!els.map) return;
  setScreen('map');
  if (!S.peekMode) {
    const actNum = (S.run && (S.run.actNum || S.run.act || ((S.run.actIndex || 0) + 1))) || 1;
    setBgm('map', { act: actNum });
  }
  if (S.map && S.run && !S.run.currentNodeId && S.map.startId) {
    const startNode = (S.map.nodes || []).find((n) => n.id === S.map.startId);
    if (startNode) startNode.visited = true;
    S.run.currentNodeId = S.map.startId;
    S.map.currentNodeId = S.map.startId;
  }
  MapView.renderMapView(els.map, {
    map: S.map,
    state: S.run || {},
    run: S.run,
    selectedNodeId: S.selectedNodeId,
    hoveredNodeId: S.hoveredNodeId,
    peekMode: S.peekMode,
    onExitPeek: () => {
      S.peekMode = false;
      if (S.battle) renderBattle();
      else renderMap();
    },
    onOpenDeck: () => openModal('deck', { run: S.run, deck: (S.run && S.run.deck) || [], onClose: () => closeModal() }),
    onOpenCodex: () => openCodex(),
    onOpenGuide: () => openGuide(),
    onBackToTitle: () => { persistRun(); renderTitle(); },
    onInspectNode: (node) => { S.selectedNodeId = node && node.id; },
    onEnterNode: (node) => enterNode(node),
  });
  try { if (MapGen && typeof MapGen.setEnemyTable === 'function') MapGen.setEnemyTable(Enemies.ENEMIES); } catch (e) { /* noop */ }
  try { if (Tilt && typeof Tilt.initTilt === 'function') Tilt.initTilt(); } catch (e) { /* noop */ }
  if (!S.peekMode && !S.introCgActive) {
    setTimeout(() => {
      if (S.screen === 'map' && !S.modal) maybeRunTutorial('map');
    }, 220);
  }
}

function enterNode(node) {
  if (!node || !S.run) return;
  S.node = node;
  S.selectedNodeId = node.id;
  if (S.run) S.run.currentNodeId = node.id;
  persistRun();

  const type = String(node.type || 'battle').toLowerCase();

  if (type === 'battle' || type === 'elite' || type === 'boss') {
    startBattleFor(node);
    return;
  }
  if (type === 'event' || type === 'puzzle') {
    openEventNode(node);
    return;
  }
  if (type === 'camp') { openCamp(); return; }
  if (type === 'shop') { openShop(); return; }
  if (type === 'start') { sfx('click'); return; }

  // 未知类型 → 兜底当普通战斗
  startBattleFor(node);
}

function startBattleFor(node) {
  const enemyId = node && (node.enemyId || node.enemy || node.id);
  let B = null;
  try {
    B = Combat.startBattle(S.run, enemyId, null, makeCombatCb());
  } catch (e) {
    console.error('[main] 开始战斗失败', e, enemyId);
    pushFx('error', '战斗初始化失败');
    return;
  }
  S.battle = B;
  if (S.run) S.run.battle = B;
  S.screen = 'battle';
  renderBattle();
  sfx('battle_start');
  try {
    const isBoss = String((node && node.type) || '').toLowerCase() === 'boss' || (S.battle && S.battle.enemy && S.battle.enemy.tier === 'boss');
    if (isBoss) {
      const e = S.battle && S.battle.enemy;
      const actNum = (S.run && S.run.actNum) || 1;
      if (e) {
        playCg('boss', {
          act: actNum,
          bg: 'assets/bg/battle_act' + actNum + '.jpg',
          portrait: e.img || null,
          kicker: '镇守现身',
          title: e.name,
          sub: (Enemies.ENEMIES[e.id] && Enemies.ENEMIES[e.id].lore) || '',
        });
      }
      sfx('phase2');
    }
  } catch (err) { /* noop */ }
  persistRun();
}

/* ------------------------------------------------------------------
 * 战斗
 * ------------------------------------------------------------------ */
function renderBattle() {
  if (!els.battle || !S.battle) return;
  setScreen('battle');
  setBgm(battleBgmKey(S.battle));
  BattleView.renderBattleView(els.battle, {
    run: S.run || {},
    battle: S.battle,
    weather: S.battle.weather || (S.run && S.run.weather) || {},
    handlers: makeBattleHandlers(),
  });
  try { if (MapGen && typeof MapGen.setEnemyTable === 'function') MapGen.setEnemyTable(Enemies.ENEMIES); } catch (e) { /* noop */ }
  try { if (Tilt && typeof Tilt.initTilt === 'function') Tilt.initTilt(); } catch (e) { /* noop */ }
  if (S.battle && S.battle.turn === 1 && !S.modal) {
    setTimeout(() => {
      if (S.screen === 'battle' && S.battle && !S.modal) maybeRunTutorial('battle');
    }, 260);
  }
}

function makeCombatCb(fxBatch) {
  return {
    onSfx: (name) => sfx(name),
    onFx: (type, payload) => {
      if (Array.isArray(fxBatch)) fxBatch.push({ type, payload });
      if (type === 'phase2') setBgm('boss_p2');
    },
    onRelic: (id) => {
      pulseRelic(id);
      if (Array.isArray(fxBatch)) fxBatch.push({ type: 'relic', payload: { id } });
    },
    onVictory: () => { /* handled after action resolution */ },
    onDefeat: () => { /* handled after action resolution */ },
  };
}

function makeBattleHandlers() {
  return {
    onPlayCard: (idx) => {
      if (S.battle && S.battle.burnMode) {
        S.battle.burnMode = false;
        doAction((cb) => Combat.burnCard(S.run, S.battle, idx, cb));
        return;
      }
      if (S.battle && S.battle.mergeMode) {
        const pick = Array.isArray(S.battle.mergePick) ? S.battle.mergePick : [];
        if (!pick.includes(idx)) pick.push(idx);
        S.battle.mergePick = pick;
        if (pick.length >= 2) {
          S.battle.mergeMode = false;
          const [a, b] = pick;
          S.battle.mergePick = [];
          doAction((cb) => Combat.mergeCards(S.run, S.battle, a, b, cb));
        } else {
          sfx('click');
          renderBattle();
        }
        return;
      }
      doAction((cb) => Combat.playCard(S.run, S.battle, idx, cb));
    },
    onAdjustLight: (delta) => doAction((cb) => Combat.adjustLight(S.run, S.battle, delta, cb)),
    onOverdrive: () => doAction((cb) => Combat.triggerOverdrive(S.run, S.battle, cb)),
    onUseConsumable: (i) => doAction((cb) => Combat.useConsumable(S.run, S.battle, i, cb)),
    onMerge: () => {
      if (!S.battle || S.battle.mergeUsed) return;
      S.battle.burnMode = false;
      S.battle.mergeMode = !S.battle.mergeMode;
      S.battle.mergePick = [];
      pushFx('info', S.battle.mergeMode ? '选 2 张手牌合相' : '取消合相');
      renderBattle();
    },
    onBurn: () => {
      if (!S.battle || S.battle.burnUsed) return;
      S.battle.mergeMode = false;
      S.battle.mergePick = [];
      S.battle.burnMode = !S.battle.burnMode;
      pushFx('info', S.battle.burnMode ? '选 1 张手牌焚页' : '取消焚页');
      renderBattle();
    },
    onEndTurn: () => endTurnAction(),
    onPeek: () => { S.peekMode = true; renderMap(); },
    onDeck: () => openModal('deck', { run: S.run, deck: (S.run && S.run.deck) || [], onClose: () => closeModal() }),
    onCodex: () => openCodex(),
    onGuide: () => openGuide(),
    onMute: () => {
      try { if (Audio && typeof Audio.toggleMute === 'function') Audio.toggleMute(); } catch (e) {}
      sfx('click');
      renderBattle();
    },
    onTitle: () => { persistRun(); renderTitle(); },
    onRelicClick: (id) => { pulseRelic(id); sfx('relic'); },
    onPhaseSlotClick: (i) => { pushFx('info', '灯槽 ' + (i + 1)); sfx('click'); },
  };
}

function doAction(fn) {
  if (S.busy) return;
  if (!S.run || !S.battle) return;
  S.busy = true;
  const fxBatch = [];
  const cb = makeCombatCb(fxBatch);
  try {
    fn(cb);
  } catch (e) {
    console.error('[main] 战斗动作异常', e);
    pushFx('error', '动作异常');
  } finally {
    S.busy = false;
  }
  persistRun();
  if (!S.battle) return;

  const hp = Number(S.battle.hp);
  const enemyHp = Number(S.battle.enemy && S.battle.enemy.hp);
  const defeated = Number.isFinite(enemyHp) && enemyHp <= 0;
  const dead = Number.isFinite(hp) && hp <= 0;

  if (defeated) {
    renderBattle();
    try { if (BattleView.playFxBatch) BattleView.playFxBatch(els.battle, fxBatch, sfx); } catch (e) {}
    setTimeout(() => { if (!S.ended && S.battle) onVictory(); }, 340);
    return;
  }
  if (dead) {
    renderBattle();
    try { if (BattleView.playFxBatch) BattleView.playFxBatch(els.battle, fxBatch, sfx); } catch (e) {}
    setTimeout(() => { if (!S.ended && S.battle) onDefeat(); }, 380);
    return;
  }
  renderBattle();
  try { if (BattleView.playFxBatch) BattleView.playFxBatch(els.battle, fxBatch, sfx); } catch (e) {}
}

function endTurnAction() {
  doAction((cb) => Combat.endTurn(S.run, S.battle, cb));
}

function onVictory() {
  const defeatedEnemyId = S.battle && S.battle.enemyId;
  let rewards = null;
  try {
    rewards = Combat.generateVictoryRewards(S.run, S.battle, rng);
  } catch (e) { rewards = { yuan: 0, ash: 0, cardChoices: [], phaseChoices: [], relicReward: null }; }
  if (S.node) { S.node.visited = true; S.node.cleared = true; }
  if (defeatedEnemyId && Save.recordEncounter) { try { Save.recordEncounter(defeatedEnemyId); } catch (e) {} }
  if (rewards && rewards.relicReward && S.run && Array.isArray(S.run.relics)) {
    const rid = rewards.relicReward.id;
    if (rid && !S.run.relics.includes(rid)) {
      S.run.relics.push(rid);
      if (Save.recordRelic) { try { Save.recordRelic(rid); } catch (e) {} }
    }
  }
  S.battle = null;
  if (S.run) {
    S.run.battle = null;
    S.run.battles = S.run.kills || 0;
  }
  S.meta = readMeta();
  persistRun();
  setBgm('silent');
  sfx('victory');

  openModal('victory', {
    run: S.run,
    victory: rewards,
    yuan: rewards.yuan || 0,
    ash: rewards.ash || 0,
    cardChoices: rewards.cardChoices || [],
    phaseChoices: rewards.phaseChoices || [],
    droppedPhase: rewards.droppedPhase || null,
    relicReward: rewards.relicReward || null,
    onPickCard: (c) => {
      if (c && S.run && Array.isArray(S.run.deck)) {
        const inst = Cards.createCardInstance(c.id || c, !!c.upgraded);
        S.run.deck.push(inst);
        if (Save.recordCard) { try { Save.recordCard(inst.id); } catch (e) {} }
      }
      persistRun();
    },
    onPickPhase: (p, action, slotIdx, opts) => {
      const pid = p && (p.id || p);
      try { Combat.applyPhaseChoice(S.run, pid, action || 'socket', slotIdx, opts); } catch (e) {}
      if (pid && Save.recordPhase) { try { Save.recordPhase(pid); } catch (e) {} }
      persistRun();
    },
    onConfirm: () => { closeModal(); advanceAfterNode(); },
    onClose: () => { closeModal(); advanceAfterNode(); },
  });
  setTimeout(() => {
    if (S.modal && S.modal.kind === 'victory') maybeRunTutorial('victory');
  }, 240);
}

function onDefeat() {
  S.ended = true;
  S.battle = null;
  setBgm('silent');
  sfx('defeat');
  const meta = S.meta || readMeta();
  try {
    if (Save && typeof Save.recordRunEnd === 'function') Save.recordRunEnd(S.run, false, meta);
  } catch (e) { /* noop */ }
  persistMeta(meta);
  openEnding(false);
}

function advanceAfterNode() {
  const node = S.node;
  const isBoss = node && String(node.type || '').toLowerCase() === 'boss';
  if (isBoss) {
    const act = (S.run && (S.run.act || S.run.actNum)) || 1;
    if (act >= 3) { openEnding(true); return; }
    openActTransition(act + 1);
    return;
  }
  renderMap();
}

function openActTransition(nextAct) {
  let healed = 0;
  if (S.run) {
    const maxHp = S.run.maxHp || 65;
    const curHp = S.run.hp || 0;
    healed = Math.max(0, Math.round((maxHp - curHp) * 0.45));
    S.run.hp = Math.min(maxHp, curHp + healed);
    S.run.act = nextAct;
    S.run.actNum = nextAct;
    S.run.actIndex = nextAct - 1;
    persistRun();
  }
  const actMeta = (Constants.ACTS && Constants.ACTS['act' + nextAct]) || {};
  try { playCg('act', { act: nextAct, kicker: '深潜入幕', title: actMeta.name || ('第 ' + nextAct + ' 幕'), sub: actMeta.description || '' }); } catch (e) {}
  const notes = [
    healed > 0
      ? `渡幕休整：回复 ${healed} 点生命（${S.run ? S.run.hp : 0}/${S.run ? S.run.maxHp : 65}）`
      : `生命已满（${S.run ? S.run.hp : 0}/${S.run ? S.run.maxHp : 65}）`,
    `解锁第 ${nextAct} 幕高阶卡池与 ${nextAct} 阶蚀相`
  ];
  const proceed = () => {
    buildActMap(nextAct);
    S.node = null;
    S.selectedNodeId = null;
    persistRun();
    closeModal();
    renderMap();
  };
  openModal('actTransition', {
    act: nextAct,
    actIndex: nextAct - 1,
    name: actMeta.name || '',
    subtitle: actMeta.shortName || '',
    text: actMeta.description || '灯焰矮了半寸，渊底更深一层。',
    notes,
    run: S.run,
    onConfirm: proceed,
    onClose: proceed,
  });
}

function openEnding(win) {
  S.ended = true;
  const meta = S.meta || readMeta();
  try {
    if (Save && typeof Save.recordRunEnd === 'function') Save.recordRunEnd(S.run, !!win, meta);
  } catch (e) { /* noop */ }
  persistMeta(meta);
  dropRun();
  try {
    playCg('ending', {
      win: !!win,
      act: 3,
      kicker: win ? '终局 · 归途' : '终局 · 陨灭',
      title: win ? '灯归水面' : '灯沉渊底',
      sub: win ? '你带着那盏灯走出了锈海。' : '光在雾里熄灭，但水面记得它。',
    });
  } catch (e) {}
  const runRef = S.run;
  openModal('ending', {
    run: runRef,
    ending: {
      title: win ? '灯归水面' : '灯沉渊底',
      subtitle: win ? '你带着那盏灯走出了锈海。' : '光在雾里熄灭，但水面记得它。',
      line: win ? '锈海微灯 · 终' : '锈海微灯 · 未竟',
    },
    onConfirm: () => { clearModals(); S.run = null; S.map = null; renderTitle(); },
    onClose: () => { clearModals(); S.run = null; S.map = null; renderTitle(); },
  });
}

/* ------------------------------------------------------------------
 * 节点型模态：营地 / 商店 / 事件
 * ------------------------------------------------------------------ */
function openCamp() {
  setBgm('camp');
  openModal('camp', {
    run: S.run,
    hp: S.run ? S.run.hp : 0,
    maxHp: S.run ? S.run.maxHp : 0,
    deck: (S.run && S.run.deck) || [],
    onHeal: (amt) => {
      if (!S.run) return;
      S.run.hp = Math.min(S.run.maxHp, S.run.hp + (Number(amt) || 0));
      persistRun();
    },
    onUpgrade: (card) => {
      if (S.run && card && Array.isArray(S.run.deck)) {
        const i = S.run.deck.indexOf(card);
        if (i >= 0 && !card.upgraded) {
          const up = Cards.createCardInstance(card.id, true);
          up.uid = card.uid || up.uid;
          S.run.deck[i] = up;
        }
      }
      persistRun();
    },
    onCleanse: () => {
      if (!S.run) return;
      S.run.curse = Math.max(0, (S.run.curse || 0) - 1);
      if (Array.isArray(S.run.deck)) {
        const sIdx = S.run.deck.findIndex((c) => c && (c.kind === 'stain' || c.rarity === 'stain'));
        if (sIdx >= 0) S.run.deck.splice(sIdx, 1);
      }
      persistRun();
    },
    onFeedPhase: (p) => { try { Combat.applyPhaseChoice(S.run, p && (p.id || p), 'feed'); } catch (e) {} persistRun(); },
    onClose: () => { closeModal(); advanceAfterNode(); },
    onConfirm: () => { closeModal(); advanceAfterNode(); },
  });
}

function openShop() {
  setBgm('shop');
  const actNum = (S.run && (S.run.actNum || S.run.act || (S.run.actIndex || 0) + 1)) || 1;
  const stock = (typeof MapGen.generateShopStock === 'function')
    ? MapGen.generateShopStock(actNum, (S.run && S.run.relics) || [], rng)
    : { cards: [], relics: [], consumables: [] };
  const refresh = () => openModal('shop', {
    run: S.run,
    yuan: (S.run && S.run.yuan) || 0,
    ash: (S.run && S.run.ash) || 0,
    goods: stock,
    deck: (S.run && S.run.deck) || [],
    removalPrice: 18,
    onBuyItem: (item, price) => {
      if (!S.run || !item || item.sold) return;
      if ((S.run.yuan || 0) < price) return;
      S.run.yuan -= price;
      item.sold = true;
      if (item.kind === 'card') {
        S.run.deck.push(Cards.createCardInstance(item.id || (item.card && item.card.id), false));
      } else if (item.kind === 'relic') {
        if (!S.run.relics.includes(item.id)) S.run.relics.push(item.id);
        if (Save.recordRelic) { try { Save.recordRelic(item.id); } catch (e) {} }
      } else if (item.kind === 'item') {
        if (S.run.consumables.length < 3) S.run.consumables.push(item.id);
      }
      sfx('relic');
      persistRun();
      refresh();
    },
    onRemoveCard: (uidOrId, price) => {
      if (!S.run || (S.run.yuan || 0) < price) return;
      const idx = S.run.deck.findIndex((c) => c.uid === uidOrId || c.id === uidOrId);
      if (idx >= 0) {
        S.run.deck.splice(idx, 1);
        S.run.yuan -= price;
        sfx('burn');
        persistRun();
        refresh();
      }
    },
    onClose: () => {
      if (S.node) { S.node.visited = true; S.node.cleared = true; }
      persistRun();
      closeModal();
      advanceAfterNode();
    },
  });
  refresh();
}

function openEventNode(node) {
  const actNum = (S.run && (S.run.act || S.run.actNum)) || 1;
  const rawId = node && (node.eventId || node.id);
  let ev = (rawId && Events.EVENTS && Events.EVENTS[rawId]) ? Events.EVENTS[rawId] : null;
  if (!ev && Events.EVENTS) {
    const all = Object.values(Events.EVENTS);
    ev = all.find((e) => e && e.id === rawId)
      || (node && node.type === 'puzzle' ? all.find((e) => e && e.type === 'puzzle') : null)
      || (typeof Events.getEventsByAct === 'function' ? Events.getEventsByAct(actNum)[0] : null)
      || all[0]
      || null;
  }
  const eventId = (ev && ev.id) || rawId || 'miasma_well';
  openModal('event', {
    run: S.run,
    eventId,
    event: ev,
    onChoice: (choice) => {
      if (!choice) return;
      // 需求校验：未满足则直接拒绝（不发奖励、不关闭弹窗）
      const req = choice.req;
      if (req && S.run) {
        if (req.yuan != null && (S.run.yuan || 0) < req.yuan) {
          pushFx('warn', '需要 ' + req.yuan + ' 灯钱');
          return;
        }
        if (req.ash != null && (S.run.ash || 0) < req.ash) {
          pushFx('warn', '需要 ' + req.ash + ' 余灰');
          return;
        }
        if (req.relic) {
          const owned = Array.isArray(S.run.relics) && S.run.relics.includes(req.relic);
          if (!owned) {
            const rid = String(req.relic);
            const r = Relics.RELICS && Relics.RELICS[rid];
            pushFx('warn', '需要遗物：' + ((r && r.name) || rid));
            return;
          }
        }
      }
      if (typeof choice.effect === 'function') { try { choice.effect(S.run); } catch (e) {} }
      const fx = choice.fx;
      if (fx && S.run) {
        if (fx.yuan) S.run.yuan = Math.max(0, (S.run.yuan || 0) + fx.yuan);
        if (fx.ash) S.run.ash = Math.max(0, (S.run.ash || 0) + fx.ash);
        if (fx.maxHp) {
          S.run.maxHp = Math.max(1, (S.run.maxHp || 65) + fx.maxHp);
          S.run.hp = Math.max(1, Math.min(S.run.maxHp, (S.run.hp || 0)));
        }
        if (fx.hp) S.run.hp = Math.max(1, Math.min(S.run.maxHp || 65, (S.run.hp || 0) + fx.hp));
        if (fx.heal) S.run.hp = Math.min(S.run.maxHp || 65, (S.run.hp || 0) + fx.heal);
        if (fx.curse) S.run.curse = Math.max(0, (S.run.curse || 0) + fx.curse);
        if (fx.satiety) S.run.satiety = Math.max(0, Math.min(10, (S.run.satiety || 0) + fx.satiety));
        if (fx.light) S.run.light = Math.max(0, Math.min(3, (S.run.light || 1) + fx.light));
        if (fx.item) {
          if (!Array.isArray(S.run.consumables)) S.run.consumables = [];
          if (S.run.consumables.length < 3) S.run.consumables.push(fx.item);
        }
        if (fx.randomRelic) {
          if (!Array.isArray(S.run.relics)) S.run.relics = [];
          let got = null;
          try {
            if (Relics && typeof Relics.getRandomRelic === 'function') {
              got = Relics.getRandomRelic(S.run.relics, rng);
            }
          } catch (e) { got = null; }
          const gid = got && (got.id || got);
          if (gid && !S.run.relics.includes(gid)) {
            S.run.relics.push(gid);
            if (Save.recordRelic) { try { Save.recordRelic(gid); } catch (e) {} }
          }
        }
        if (fx.upgradeRandom) {
          if (Array.isArray(S.run.deck)) {
            const idxs = [];
            S.run.deck.forEach((c, i) => {
              if (!c) return;
              if (c.upgraded) return;
              if (c.kind === 'stain' || c.rarity === 'stain') return;
              idxs.push(i);
            });
            if (idxs.length) {
              const pick = idxs[Math.floor(rng() * idxs.length) % idxs.length];
              const c = S.run.deck[pick];
              try {
                const up = Cards.createCardInstance(c.id || c, true);
                if (up) {
                  if (c.uid != null) up.uid = c.uid;
                  S.run.deck[pick] = up;
                }
              } catch (e) { /* noop */ }
            }
          }
        }
        if (fx.removeStain) {
          if (Array.isArray(S.run.deck)) {
            const si = S.run.deck.findIndex((c) => c && (c.kind === 'stain' || c.rarity === 'stain'));
            if (si >= 0) S.run.deck.splice(si, 1);
          }
        }
      }
      if (node) { node.visited = true; node.cleared = true; }
      persistRun();
      closeModal();
      advanceAfterNode();
    },
    onPuzzleSolved: () => {
      if (S.run) { S.run.ash = (S.run.ash || 0) + 2; S.run.yuan = (S.run.yuan || 0) + 12; }
      if (node) { node.visited = true; node.cleared = true; }
      persistRun();
      closeModal();
      advanceAfterNode();
    },
    onClose: () => {
      if (node) node.visited = true;
      persistRun();
      closeModal();
      advanceAfterNode();
    },
    onConfirm: () => {
      if (node) { node.visited = true; node.cleared = true; }
      persistRun();
      closeModal();
      advanceAfterNode();
    },
  });
}

/* ------------------------------------------------------------------
 * 键盘
 * ------------------------------------------------------------------ */
function onKeyDown(ev) {
  const key = String(ev.key || '').toLowerCase();
  if (key === 'escape') {
    if (S.modal) { closeModal(); ev.preventDefault(); return; }
    if (S.screen === 'battle') return;
    if (S.screen === 'map') { persistRun(); renderTitle(); ev.preventDefault(); }
    return;
  }
  if (key === 'm') {
    try { if (Audio && typeof Audio.toggleMute === 'function') Audio.toggleMute(); } catch (e) {}
    sfx('click');
    if (S.screen === 'battle' && S.battle && !S.modal) renderBattle();
    return;
  }
  if (key === 'c') { openCodex(); return; }
  if (key === 'd') {
    if (S.run) {
      pushFx('info', '牌库 ' + ((S.run.deck && S.run.deck.length) || 0) + ' 张');
      sfx('click');
    }
    return;
  }
  if (S.screen === 'battle' && S.battle && !S.modal) {
    const h = makeBattleHandlers();
    if (/^[1-6]$/.test(key)) {
      const idx = Number(key) - 1;
      if (S.battle.hand && S.battle.hand[idx]) { h.onPlayCard(idx); ev.preventDefault(); }
      return;
    }
    if (key === 'q') { h.onAdjustLight(-1); ev.preventDefault(); return; }
    if (key === 'w') { h.onAdjustLight(1); ev.preventDefault(); return; }
    if (key === 'f') { h.onMerge(); ev.preventDefault(); return; }
    if (key === 'b') { h.onBurn(); ev.preventDefault(); return; }
    if (key === 'e' || key === ' ') { endTurnAction(); ev.preventDefault(); return; }
  }
}

/* ------------------------------------------------------------------
 * QA 钩子
 * ------------------------------------------------------------------ */
function gotoAct(n) {
  const act = Math.max(1, Math.min(3, Number(n) || 1));
  if (!S.run) { S.meta = S.meta || readMeta(); S.run = Combat.createRunState({ characterId: S.characterId, ascension: S.ascension, meta: S.meta, rng }); }
  S.run.act = act;
  S.run.actNum = act;
  S.battle = null;
  S.node = null;
  S.ended = false;
  buildActMap(act);
  setScreen('map');
  renderMap();
  persistRun();
  return act;
}

function enterBossBattle() {
  const act = (S.run && (S.run.act || S.run.actNum)) || 1;
  const map = S.map || buildActMap(act);
  let bossNode = null;
  try {
    const nodes = (map && (map.nodes || map.floors)) || [];
    const flat = Array.isArray(nodes) ? nodes.flat(3) : Object.values(nodes);
    bossNode = flat.find((n) => n && String(n.type || '').toLowerCase() === 'boss') || null;
  } catch (e) { bossNode = null; }
  if (!bossNode) bossNode = { id: 'boss_' + act, type: 'boss', enemyId: 'boss_act' + act };
  S.node = bossNode;
  startBattleFor(bossNode);
  return !!S.battle;
}

function forceSave() {
  persistRun();
  return true;
}

/* ------------------------------------------------------------------
 * 启动
 * ------------------------------------------------------------------ */
function boot() {
  if (booted) return;
  booted = true;

  els.title = $('title-screen');
  els.map = $('map-screen');
  els.battle = $('battle-screen');
  els.modal = $('modal-root');
  els.fx = $('fx-layer');

  S.meta = readMeta();
  S.characterId = (S.run && S.run.characterId) || 'linhe';
  S.ascension = (S.meta && S.meta.ascension) || 0;

  try { if (MapGen && typeof MapGen.setEnemyTable === 'function') MapGen.setEnemyTable(Enemies.ENEMIES); } catch (e) { /* noop */ }
  try { if (Tilt && typeof Tilt.initTilt === 'function') Tilt.initTilt(); } catch (e) { /* noop */ }
  document.addEventListener('keydown', onKeyDown);

  window.__XIUHAI__ = {
    getState: () => ({
      screen: S.screen,
      run: S.run,
      map: S.map,
      battle: S.battle,
      node: S.node,
      modal: S.modal ? S.modal.kind : null,
      ended: S.ended,
      ascension: S.ascension,
      characterId: S.characterId,
    }),
    gotoAct,
    enterBossBattle,
    openCamp,
    openShop,
    openEvent: (node) => openEventNode(node || { id: 'qa_event', type: 'event' }),
    openCodex,
    forceSave,
    startNewRun,
    endTurn: endTurnAction,
    playCg,
  };

  renderTitle();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}

export default { boot, getState: () => S };
