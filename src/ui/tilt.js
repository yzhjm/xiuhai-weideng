/**
 * tilt.js —— 修海微灯 · 卡牌 3D 倾斜（Tilt）与镭射箔光（Foil）交互
 * 实现来源：code_artifact_1.html initCardTilt()，以单一全局委托监听器覆盖所有 [data-tilt] 元素。
 */

let bound = false;
let activeCard = null;

const TILT_SELECTOR = '[data-tilt]';

function clamp01(n) {
  return Math.max(0, Math.min(1, n));
}

function resetCard(card) {
  if (!card) return;
  card.classList.remove('is-tilting');
  card.style.removeProperty('--mx');
  card.style.removeProperty('--my');
  card.style.removeProperty('--rx');
  card.style.removeProperty('--ry');
  card.style.removeProperty('--foil-angle');
}

function findCard(target) {
  if (!target || typeof target.closest !== 'function') return null;
  return target.closest(TILT_SELECTOR);
}

function handleMove(e) {
  const card = findCard(e.target);
  if (!card) {
    if (activeCard) {
      resetCard(activeCard);
      activeCard = null;
    }
    return;
  }
  if (activeCard && activeCard !== card) resetCard(activeCard);
  activeCard = card;

  const rect = card.getBoundingClientRect();
  if (!rect || rect.width <= 0 || rect.height <= 0) return;

  const px = clamp01((e.clientX - rect.left) / rect.width);
  const py = clamp01((e.clientY - rect.top) / rect.height);

  const rx = ((0.5 - py) * 12).toFixed(2);
  const ry = ((px - 0.5) * 12).toFixed(2);
  const angle = Math.round(90 + (px - 0.5) * 90 + (py - 0.5) * 40);

  card.classList.add('is-tilting');
  card.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
  card.style.setProperty('--my', (py * 100).toFixed(1) + '%');
  card.style.setProperty('--rx', rx + 'deg');
  card.style.setProperty('--ry', ry + 'deg');
  card.style.setProperty('--foil-angle', angle + 'deg');
}

function handleLeave(e) {
  if (activeCard && (!e.target || activeCard.contains(e.target))) {
    resetCard(activeCard);
    activeCard = null;
  }
}

/** 清空并复位所有正在倾斜的卡面（切屏/切页时调用） */
export function resetAllTilts() {
  if (activeCard) {
    resetCard(activeCard);
    activeCard = null;
  }
  if (typeof document === 'undefined') return;
  document.querySelectorAll(TILT_SELECTOR).forEach((el) => resetCard(el));
}

/** 初始化全局委托的卡牌倾斜交互。幂等，可重复调用。 */
export function initTilt() {
  if (bound || typeof document === 'undefined') return;
  bound = true;

  document.addEventListener('pointermove', handleMove, { passive: true, capture: true });
  document.addEventListener('pointerleave', handleLeave, { passive: true, capture: true });
  document.addEventListener('pointercancel', handleLeave, { passive: true, capture: true });
  document.addEventListener('pointerdown', handleMove, { passive: true, capture: true });

  window.addEventListener('blur', resetAllTilts);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) resetAllTilts();
  });
}

export default {
  initTilt,
  resetAllTilts
};
