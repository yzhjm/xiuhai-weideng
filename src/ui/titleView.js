/**
 * titleView.js —— 修海微灯 · 标题（归档博物馆式战役入口）
 * 纯 DOM 渲染函数；不持有持久状态，全部数据来自 ctx。
 */

import { CHARACTERS, GAME_VERSION } from '../data/constants.js';
import { getCharacterEmblem } from '../art.js';
import { playSfx } from '../audio.js';

/** 标题页仅展示的三盏魂器（严格限定，禁止出现 药商 / 守冢人） */
const VESSEL_ORDER = ['linhe', 'zhoumingwei', 'zhaoshitou'];

const VESSEL_FOIL = {
  linhe: 'default',
  zhoumingwei: 'default',
  zhaoshitou: 'anomaly'
};

const ASCENSION_OPTIONS = [
  { level: 0, name: '灯阶零', hint: '常态下潜' },
  { level: 1, name: '灯阶一', hint: '灯油渐浊' },
  { level: 2, name: '灯阶二', hint: '瘴气加压' },
  { level: 3, name: '灯阶三', hint: '深潜绝境' }
];

function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function readSavedRun(ctx) {
  if (ctx && ctx.savedRun) return ctx.savedRun;
  if (ctx && typeof ctx.getSavedRun === 'function') {
    try { return ctx.getSavedRun(); } catch (e) { return null; }
  }
  return null;
}

function actOfRun(run) {
  if (!run) return null;
  const actNum = run.actNum != null ? run.actNum : (run.act || 1);
  return { actNum };
}

function renderVesselCard(id, activeCharacter, unlockedIds) {
  const c = CHARACTERS[id];
  if (!c) return '';
  const locked = !unlockedIds.has(id);
  const selected = !locked && activeCharacter === id;
  const foil = VESSEL_FOIL[id] || 'default';
  const special = c.specialName
    ? `<span class="char-special">${escapeHtml(c.specialName)}</span>`
    : '<span class="char-special char-special-none">素灯无铭器</span>';

  return `
    <button
      type="button"
      class="char-card${selected ? ' is-selected' : ''}${locked ? ' is-locked' : ''}"
      data-action="select-character"
      data-character="${escapeHtml(id)}"
      ${locked ? 'disabled aria-disabled="true"' : ''}
      data-tilt
      data-foil="${escapeHtml(foil)}"
      aria-pressed="${selected ? 'true' : 'false'}"
      aria-label="${escapeHtml(c.name + ' · ' + c.title + (locked ? '（未解锁）' : ''))}"
    >
      <span class="char-foil-layer" aria-hidden="true"></span>
      <span class="char-emblem">${getCharacterEmblem(id)}</span>
      <span class="char-name">${escapeHtml(c.name)}</span>
      <span class="char-title">${escapeHtml(c.title)}</span>
      ${special}
      <span class="char-lamp">${escapeHtml(c.lampName || '')}</span>
      <span class="char-desc">${escapeHtml(c.description || '')}</span>
      ${locked ? '<span class="char-lock-seal">未启</span>' : ''}
    </button>
  `;
}

/**
 * 渲染标题页。
 * @param {HTMLElement} container
 * @param {object} ctx
 */
export function renderTitleView(container, ctx = {}) {
  if (!container) return;

  const unlockedList = ctx.unlockedCharacters
    || (ctx.meta && ctx.meta.unlockedCharacters)
    || ['linhe'];
  const unlockedIds = unlockedList instanceof Set ? unlockedList : new Set(unlockedList);

  const activeCharacter = ctx.activeCharacter
    || ctx.selectedCharacter
    || (ctx.run && ctx.run.characterId)
    || 'linhe';

  const ascension = Number(ctx.ascension || (ctx.run && ctx.run.ascension) || 0);
  const run = readSavedRun(ctx);
  const hasSave = ctx.hasSave != null ? !!ctx.hasSave : !!run;
  const actInfo = actOfRun(run);
  const actNum = actInfo ? actInfo.actNum : 1;
  const layer = run && run.layer != null ? run.layer : null;
  const resumeLabel = layer != null
    ? `续燃前途 · 第 ${actNum} 幕 · 层 ${layer}`
    : `续燃前途 · 第 ${actNum} 幕`;

  const meta = ctx.meta || {};
  const runCount = meta.runCount != null ? meta.runCount : (meta.totalRuns != null ? meta.totalRuns : 0);
  const bestAct = meta.bestAct != null ? meta.bestAct : (meta.highestAct || 0);
  const encounterCount = meta.encounters
    ? (Array.isArray(meta.encounters) ? meta.encounters.length : Object.keys(meta.encounters).length)
    : 0;

  const cardsHtml = VESSEL_ORDER
    .filter((id) => !!CHARACTERS[id])
    .map((id) => renderVesselCard(id, activeCharacter, unlockedIds))
    .join('');

  const ascHtml = ASCENSION_OPTIONS.map((opt) => `
    <button
      type="button"
      class="asc-pill${ascension === opt.level ? ' is-active' : ''}"
      data-action="select-ascension"
      data-ascension="${opt.level}"
      title="${escapeHtml(opt.hint)}"
      aria-pressed="${ascension === opt.level ? 'true' : 'false'}"
    >${escapeHtml(opt.name)}</button>
  `).join('');

  container.innerHTML = `
    <section class="title-view" data-view="title">
      <header class="title-header archival-header">
        <p class="title-kicker">沉渊博物档案 · 卷 ${escapeHtml(GAME_VERSION)}</p>
        <h1 class="title-main">锈海微灯</h1>
        <p class="title-sub">灯不灭，人不亡。</p>
      </header>

      <div class="title-body">
        <div class="title-actions">
          ${hasSave ? `
            <button type="button" class="btn btn-primary btn-resume" data-action="resume-run">
              <span class="btn-glyph" aria-hidden="true">✦</span>${escapeHtml(resumeLabel)}
            </button>
          ` : ''}
          <button type="button" class="btn ${hasSave ? 'btn-ghost' : 'btn-primary'} btn-new" data-action="new-expedition">
            <span class="btn-glyph" aria-hidden="true">⌘</span>新启远征
          </button>
        </div>

        <div class="title-ascension">
          <span class="asc-label">灯阶</span>
          <div class="asc-pills" role="group" aria-label="灯阶难度">${ascHtml}</div>
        </div>

        <div class="vessel-section">
          <h2 class="vessel-heading">魂器 · 可选之灯</h2>
          <div class="vessel-cards">${cardsHtml}</div>
        </div>

        <div class="title-footer-strip">
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn btn-codex" data-action="open-codex">沉渊博物志</button>
            <button type="button" class="btn btn-ghost" data-action="open-guide">执灯手札</button>
          </div>
          <div class="meta-stats" aria-label="档案统计">
            <span class="meta-stat"><b>${escapeHtml(runCount)}</b> 次远征</span>
            <span class="meta-sep" aria-hidden="true">·</span>
            <span class="meta-stat">最远 <b>第 ${escapeHtml(bestAct)} 幕</b></span>
            <span class="meta-sep" aria-hidden="true">·</span>
            <span class="meta-stat">已录 <b>${escapeHtml(encounterCount)}</b> 类遭遇</span>
          </div>
        </div>
      </div>
    </section>
  `;

  container.onclick = (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const action = el.getAttribute('data-action');

    if (action === 'select-character') {
      const id = el.getAttribute('data-character');
      if (!unlockedIds.has(id)) return;
      playSfx('click');
      if (typeof ctx.onSelectCharacter === 'function') ctx.onSelectCharacter(id);
      return;
    }
    if (action === 'select-ascension') {
      const level = Number(el.getAttribute('data-ascension'));
      playSfx('click');
      if (typeof ctx.onSelectAscension === 'function') ctx.onSelectAscension(level);
      return;
    }
    if (action === 'new-expedition') {
      playSfx('wick');
      if (typeof ctx.onNewExpedition === 'function') ctx.onNewExpedition();
      return;
    }
    if (action === 'resume-run') {
      playSfx('wick');
      if (typeof ctx.onResume === 'function') ctx.onResume();
      return;
    }
    if (action === 'open-codex') {
      playSfx('click');
      if (typeof ctx.onOpenCodex === 'function') ctx.onOpenCodex();
      return;
    }
    if (action === 'open-guide') {
      playSfx('click');
      if (typeof ctx.onOpenGuide === 'function') ctx.onOpenGuide();
      return;
    }
  };
}

export default { renderTitleView };
