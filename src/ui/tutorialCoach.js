/**
 * tutorialCoach.js —— 修海微灯 · 新手分阶段引导教练（纯浏览器 ESM，零依赖）
 *
 * 导出：maybeRunTutorial(stage, opts) / resetTutorial() / isTutorialActive()
 *       default { maybeRunTutorial, resetTutorial, isTutorialActive }
 *
 * 设计约定：
 *  - 进度持久化于 localStorage['xiuhai_tutorial_v1']，读写全包 try/catch
 *    （受限存储 / Node 冒烟测试下静默降级为内存态）。
 *  - 直接挂到 document.body，z-index: 190，不进入 #modal-root。
 *  - 关闭时释放全部监听与 DOM 节点。
 */

/* ============================================================
   常量
   ============================================================ */

const STORAGE_KEY = 'xiuhai_tutorial_v1';
const STYLE_ID = 'tut-coach-style';
const Z_INDEX = 190;

const DEFAULT_FLAGS = { map: false, battle: false, victory: false, skipped: false };

const SPOT_PAD = 6;      // 聚光圈外扩
const EDGE_GAP = 16;     // 卡片与视口边缘最小间距
const CARD_GAP = 14;     // 卡片与聚光圈间距

/** 三阶段脚本 */
const STAGES = {
  map: [
    {
      selector: '.map-node.is-reachable, .map-node.reachable, .map-node',
      title: '① 选路启程',
      body: '发光铜章是你此刻可前往的地点。图标区分战斗 / 精英 / 事件 / 营地 / 商摊 / 首领；悬停或点选可预览敌情与奖励。'
    }
  ],
  battle: [
    {
      selector: '.intent-banner',
      title: '① 敌方意图与破隙',
      body: '先看怪物这回合要打多少伤害或叠多少甲。遇到「蓄势可断」时，用 ≥12 点伤害或破隙牌可直接打断令它跳过本回合！'
    },
    {
      selector: '#hand-dock, .hand-dock',
      title: '② 灯油出牌与留白',
      body: '每回合 3 点灯油（可按 1–6 或点击出牌）。没抽满的空槽叫「留白」，配合特定牌与蚀相还能加甲或减费。'
    },
    {
      selector: '.flame-gauge',
      title: '③ 四档拨灯（每回合免费 1 次）',
      body: '拨至亮灯/炽辉，所有攻击 +2/+4；但面对「听灯」怪时会惊动它增攻，此时调暗灯火更稳妥。'
    },
    {
      selector: '.dock-actions',
      title: '④ 合相 · 焚页 · 菌火饱足',
      body: '「合相」耗 1 油合并 2 张手牌触发具名合击；「焚页」烧掉 1 张废牌换 +1 灯油与 +2 饱足，喂满「炽燃」全伤 +3！'
    }
  ],
  victory: [
    {
      selector: '.phase-absorb-card, .modal-victory',
      title: '⑤ 菌火吞相',
      body: '每只异兽死后凝结本源蚀相：可「吞毒铭相」装入灯槽、已有同源时免费「同源饲相」进阶，或「全吞化灰」换饱足与回血。'
    }
  ]
};

/* ============================================================
   持久化
   ============================================================ */

let memoryFlags = null; // localStorage 不可用时的兜底

function readFlags() {
  try {
    const raw = globalThis.localStorage && globalThis.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return { ...DEFAULT_FLAGS, ...parsed };
      }
    }
    return { ...DEFAULT_FLAGS };
  } catch (e) {
    if (!memoryFlags) memoryFlags = { ...DEFAULT_FLAGS };
    return { ...memoryFlags };
  }
}

function writeFlags(flags) {
  memoryFlags = { ...flags };
  try {
    globalThis.localStorage && globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(flags));
  } catch (e) {
    /* 受限存储：静默降级为内存态 */
  }
}

function markStageDone(stage) {
  if (!stage || !(stage in DEFAULT_FLAGS) || stage === 'skipped') return;
  const flags = readFlags();
  flags[stage] = true;
  writeFlags(flags);
}

function markSkipped() {
  const flags = readFlags();
  flags.skipped = true;
  writeFlags(flags);
}

/** 清除全部引导进度，使引导可重播 */
export function resetTutorial() {
  memoryFlags = { ...DEFAULT_FLAGS };
  try {
    globalThis.localStorage && globalThis.localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    /* 忽略 */
  }
  closeCoach();
  return { ...DEFAULT_FLAGS };
}

/* ============================================================
   样式注入（幂等）
   ============================================================ */

const CSS_TEXT = `
.tut-layer {
  position: fixed;
  inset: 0;
  z-index: ${Z_INDEX};
  pointer-events: auto;
  background: transparent;
  font-family: inherit;
}

.tut-spotlight {
  position: fixed;
  box-sizing: border-box;
  border: 2px solid rgba(240, 207, 136, 0.9);
  border-radius: 12px;
  box-shadow: 0 0 0 9999px rgba(6, 5, 4, 0.62), 0 0 18px rgba(240, 207, 136, 0.45);
  pointer-events: none;
  transition: top 200ms ease, left 200ms ease, width 200ms ease, height 200ms ease;
  animation: tutSpotPulse 1600ms ease-in-out infinite;
}
@keyframes tutSpotPulse {
  0%, 100% { border-color: rgba(240, 207, 136, 0.92); box-shadow: 0 0 0 9999px rgba(6, 5, 4, 0.62), 0 0 16px rgba(240, 207, 136, 0.35); }
  50%      { border-color: rgba(255, 232, 176, 1);      box-shadow: 0 0 0 9999px rgba(6, 5, 4, 0.62), 0 0 26px rgba(240, 207, 136, 0.7); }
}

.tut-card {
  position: fixed;
  box-sizing: border-box;
  width: 336px;
  max-width: calc(100vw - 32px);
  padding: 14px 16px 12px;
  border-radius: 12px;
  border: 1px solid rgba(240, 207, 136, 0.55);
  background: linear-gradient(165deg, rgba(38, 30, 21, 0.97), rgba(20, 16, 11, 0.98));
  box-shadow: 0 14px 40px rgba(0, 0, 0, 0.66), inset 0 1px 0 rgba(240, 207, 136, 0.16);
  color: #efe3c8;
  pointer-events: auto;
  transition: top 200ms ease, left 200ms ease;
}

.tut-badge {
  display: inline-block;
  font-size: 11px;
  letter-spacing: 0.1em;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid rgba(240, 207, 136, 0.42);
  background: rgba(240, 207, 136, 0.10);
  color: #f0cf88;
}

.tut-title {
  margin: 8px 0 6px;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: #f6d99c;
}

.tut-body {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.65;
  color: #d9cbad;
}

.tut-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tut-btn {
  font-family: inherit;
  font-size: 12.5px;
  padding: 7px 14px;
  border-radius: 8px;
  cursor: pointer;
  transition: filter 140ms ease, transform 140ms ease, background 140ms ease;
}
.tut-btn:hover { filter: brightness(1.14); }
.tut-btn:active { transform: translateY(1px); }

.tut-btn-ghost {
  background: transparent;
  border: 1px solid rgba(240, 207, 136, 0.28);
  color: #b9ab8c;
}
.tut-btn-ghost:hover { color: #e2d3b2; border-color: rgba(240, 207, 136, 0.5); }

.tut-btn-primary {
  background: linear-gradient(170deg, #e2b764, #b98a37);
  border: 1px solid rgba(255, 226, 160, 0.6);
  color: #20160a;
  font-weight: 700;
}
`;

function ensureStyle() {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS_TEXT;
  document.head.appendChild(style);
}

/* ============================================================
   运行态
   ============================================================ */

let active = null; // { stage, steps, index, layer, spot, card, onKey, onResize }

/** 引导是否正在展示 */
export function isTutorialActive() {
  return !!active;
}

/** 取视口尺寸（Node / 无 window 下兜底 1280×720） */
function viewport() {
  const w = (typeof window !== 'undefined' && window.innerWidth) || 1280;
  const h = (typeof window !== 'undefined' && window.innerHeight) || 720;
  return { w, h };
}

/** 找到目标元素；找不到返回 null（不抛错） */
function findTarget(selector) {
  if (typeof document === 'undefined' || !selector) return null;
  try {
    const list = document.querySelectorAll(selector);
    for (const node of list) {
      const r = node.getBoundingClientRect();
      // 跳过尺寸为 0 的隐藏节点
      if (r.width > 0 && r.height > 0) return node;
    }
    return list.length ? list[0] : null;
  } catch (e) {
    return null;
  }
}

/** 计算聚光圈矩形 */
function computeSpotRect(selector) {
  const { w, h } = viewport();
  const target = findTarget(selector);
  if (!target) {
    // 目标缺失：聚光圈收缩到视口中上部，不崩溃
    const size = Math.min(w, h) * 0.28;
    return { x: (w - size) / 2, y: h * 0.16, w: size, h: size, missing: true };
  }
  const r = target.getBoundingClientRect();
  let x = r.left - SPOT_PAD;
  let y = r.top - SPOT_PAD;
  let rw = r.width + SPOT_PAD * 2;
  let rh = r.height + SPOT_PAD * 2;

  // 防止聚光圈超出视口
  x = Math.max(4, Math.min(x, w - 8));
  y = Math.max(4, Math.min(y, h - 8));
  rw = Math.min(rw, w - x - 4);
  rh = Math.min(rh, h - y - 4);

  return { x, y, w: Math.max(24, rw), h: Math.max(24, rh), missing: false };
}

/** 计算卡片位置：优先下方，无空间则上方，最后严格夹在视口内 */
function computeCardPosition(spot, cardH, cardW) {
  const { w, h } = viewport();
  const maxLeft = Math.max(EDGE_GAP, w - EDGE_GAP - cardW);
  const left = Math.max(EDGE_GAP, Math.min(spot.x + spot.w / 2 - cardW / 2, maxLeft));

  const belowRoom = h - EDGE_GAP - (spot.y + spot.h + CARD_GAP);
  const aboveRoom = spot.y - CARD_GAP - EDGE_GAP;

  let top;
  if (belowRoom >= cardH) {
    top = spot.y + spot.h + CARD_GAP;
  } else if (aboveRoom >= cardH) {
    top = spot.y - CARD_GAP - cardH;
  } else {
    // 上下都不够：选空间更大的一侧，再夹住
    top = belowRoom >= aboveRoom
      ? spot.y + spot.h + CARD_GAP
      : spot.y - CARD_GAP - cardH;
  }

  const maxTop = Math.max(EDGE_GAP, h - EDGE_GAP - cardH);
  top = Math.max(EDGE_GAP, Math.min(top, maxTop));

  return { left, top };
}

/** 布局（首次渲染与 resize 复用） */
function layout() {
  if (!active) return;
  const { spot, card } = active;
  const step = active.steps[active.index];
  if (!step) return;

  const rect = computeSpotRect(step.selector);
  spot.style.left = `${rect.x}px`;
  spot.style.top = `${rect.y}px`;
  spot.style.width = `${rect.w}px`;
  spot.style.height = `${rect.h}px`;

  const cardRect = card.getBoundingClientRect();
  const cardW = cardRect.width || 336;
  const cardH = cardRect.height || 168;
  const pos = computeCardPosition(rect, cardH, cardW);
  card.style.left = `${pos.left}px`;
  card.style.top = `${pos.top}px`;
}

/** 渲染当前步骤内容 */
function paintStep() {
  if (!active) return;
  const { card, steps, index } = active;
  const step = steps[index];
  if (!step) return;

  const isLast = index === steps.length - 1;

  card.innerHTML = `
    <span class="tut-badge">${index + 1} / ${steps.length}</span>
    <h3 class="tut-title"></h3>
    <p class="tut-body"></p>
    <div class="tut-foot">
      <button type="button" class="tut-btn tut-btn-ghost" data-tut="skip">跳过全部引导</button>
      <button type="button" class="tut-btn tut-btn-primary" data-tut="next">${isLast ? '知道了' : '下一步'}</button>
    </div>
  `;
  card.querySelector('.tut-title').textContent = step.title;
  card.querySelector('.tut-body').textContent = step.body;

  const skipBtn = card.querySelector('[data-tut="skip"]');
  const nextBtn = card.querySelector('[data-tut="next"]');
  if (skipBtn) skipBtn.addEventListener('click', onSkipAll);
  if (nextBtn) nextBtn.addEventListener('click', onAdvance);

  layout();
}

/** 下一步 / 我知道了 */
function onAdvance() {
  if (!active) return;
  if (active.index < active.steps.length - 1) {
    active.index += 1;
    paintStep();
    return;
  }
  // 最后一步：标记该阶段完成
  markStageDone(active.stage);
  closeCoach();
}

/** 跳过全部引导 */
function onSkipAll() {
  markSkipped();
  closeCoach();
}

/** 关闭并释放资源 */
function closeCoach() {
  if (!active) return;
  const { layer, onKey, onResize } = active;
  if (typeof document !== 'undefined' && onKey) document.removeEventListener('keydown', onKey, true);
  if (typeof window !== 'undefined' && onResize) window.removeEventListener('resize', onResize);
  if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
  active = null;
}

/** 键盘：Esc 关闭当前阶段，Space / Enter 前进 */
function handleKey(e) {
  if (!active) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    closeCoach();
    return;
  }
  if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter') {
    e.preventDefault();
    e.stopPropagation();
    onAdvance();
  }
}

/* ============================================================
   对外主入口
   ============================================================ */

/**
 * 若该阶段尚未完成且未跳过，则启动引导。
 * @param {'map'|'battle'|'victory'} stage
 * @param {{ force?: boolean }} opts force=true 时无视已完成/跳过标记
 */
export function maybeRunTutorial(stage, opts = {}) {
  const steps = STAGES[stage];
  if (!steps || !steps.length) return false;
  if (typeof document === 'undefined' || !document.body) return false;

  const flags = readFlags();
  const force = opts && opts.force === true;
  if (!force && (flags.skipped || flags[stage])) return false;

  // 若已有引导在跑，先清掉，避免叠层
  closeCoach();
  ensureStyle();

  const layer = document.createElement('div');
  layer.className = 'tut-layer';

  const spot = document.createElement('div');
  spot.className = 'tut-spotlight';

  const card = document.createElement('div');
  card.className = 'tut-card';

  layer.appendChild(spot);
  layer.appendChild(card);
  document.body.appendChild(layer);

  const onKey = (e) => handleKey(e);
  const onResize = () => layout();

  active = { stage, steps, index: 0, layer, spot, card, onKey, onResize };

  document.addEventListener('keydown', onKey, true);
  if (typeof window !== 'undefined') window.addEventListener('resize', onResize);

  paintStep();
  return true;
}

export default { maybeRunTutorial, resetTutorial, isTutorialActive };
