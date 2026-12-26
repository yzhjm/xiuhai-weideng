/**
 * mapView.js —— 修海微灯 · 幕内路线图（SVG 贝塞尔连线 + 铜章节点 + 检查器）
 * 关键约束：
 *  - 背景图优先 ctx.map.mapBg；act2/act3 缺图时优雅回退到 act1_map.jpg 并施加不同 CSS 滤镜，零 404。
 *  - 敌方节点一律显示 getPhaseStage(phaseId, 1).name（如「微酸」「辨腐」），绝不显示原始 groupName。
 */

import { ACTS, NODE_TYPES, WEATHERS } from '../data/constants.js';
import { getPhaseStage } from '../data/phases.js';
import { ENEMIES } from '../data/enemies.js';
import { getEnemySvg, getNodeSymbol, getStatSymbol } from '../art.js';
import { playSfx } from '../audio.js';

const FALLBACK_MAP_BG = 'assets/maps/act1_map.jpg';

const NODE_FALLBACK_PHASE = {
  battle: 'acid',
  elite: 'iron',
  boss: 'earth'
};

function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function pct(v) {
  const n = Number(v);
  if (!isFinite(n)) return '0%';
  return (n * 100).toFixed(2) + '%';
}

function bgClassFor(actId) {
  if (actId === 'act2') return 'map-bg-act2';
  if (actId === 'act3') return 'map-bg-act3';
  return 'map-bg-act1';
}

function resolveMapBg(map, actId) {
  const raw = map && map.mapBg;
  if (actId === 'act2' || actId === 'act3') return FALLBACK_MAP_BG;
  if (raw) return raw;
  return FALLBACK_MAP_BG;
}

function nodeTypeInfo(type) {
  return NODE_TYPES[type] || { id: type, name: type || '未知', description: '' };
}

function isReachable(node, map, state) {
  if (!node) return false;
  if (state && typeof state.isNodeReachable === 'function') {
    try { return !!state.isNodeReachable(node); } catch (e) { /* 继续回退 */ }
  }
  if (node.visited) return false;
  const currentId = state && state.currentNodeId
    ? state.currentNodeId
    : (map.currentNodeId || map.currentId || null);
  if (!currentId) return node.layer === 0 || (map.startId && node.id === map.startId);
  const cur = (map.nodes || []).find((n) => n.id === currentId);
  if (!cur) return false;
  return Array.isArray(cur.edges) && cur.edges.indexOf(node.id) !== -1;
}

function enemyDisplayNames() {
  const out = {};
  for (const e of Object.values(ENEMIES)) {
    if (e && e.id) out[e.id] = e.name;
  }
  return out;
}

/** 敌方节点只显示 Lv1 相性阶段名（如 微酸 / 辨腐），绝不显示组名。 */
function phaseStageLabel(phaseId) {
  const pid = phaseId || NODE_FALLBACK_PHASE.battle;
  const st = getPhaseStage(pid, 1);
  if (st && st.name) return st.name;
  return '未知相性';
}

function phaseIdOfNode(node) {
  if (node && node.phaseId) return node.phaseId;
  if (node && node.enemyId && ENEMIES[node.enemyId] && ENEMIES[node.enemyId].phaseId) {
    return ENEMIES[node.enemyId].phaseId;
  }
  return NODE_FALLBACK_PHASE[node && node.type] || 'acid';
}

function edgePath(from, to) {
  const x1 = Number(from.x) || 0;
  const y1 = Number(from.y) || 0;
  const x2 = Number(to.x) || 0;
  const y2 = Number(to.y) || 0;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const bow = (y2 - y1) * 0.16;
  const cy = my - bow;
  return `M ${(x1 * 1000).toFixed(1)} ${(y1 * 1000).toFixed(1)} Q ${(mx * 1000).toFixed(1)} ${(cy * 1000).toFixed(1)} ${(x2 * 1000).toFixed(1)} ${(y2 * 1000).toFixed(1)}`;
}

function renderEdges(map, state) {
  const nodes = map.nodes || [];
  const byId = {};
  nodes.forEach((n) => { byId[n.id] = n; });

  const parts = [];
  for (const from of nodes) {
    const edges = Array.isArray(from.edges) ? from.edges : [];
    for (const eid of edges) {
      const to = byId[eid];
      if (!to) continue;
      const d = edgePath(from, to);

      const targetReachable = isReachable(to, map, state);
      const traversed = !!(from.visited && to.visited);
      let cls = 'map-edge-locked';
      if (targetReachable) cls = 'map-edge-reachable';
      else if (traversed) cls = 'map-edge-visited';

      parts.push(`<path class="map-edge ${cls}" d="${d}" fill="none" vector-effect="non-scaling-stroke" />`);
    }
  }
  return `<svg class="map-edges" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">${parts.join('')}</svg>`;
}

function renderNodes(map, state) {
  const nodes = map.nodes || [];
  const currentId = (state && state.currentNodeId) || map.currentNodeId || null;

  return nodes.map((node) => {
    const info = nodeTypeInfo(node.type);
    const reachable = isReachable(node, map, state);
    const isCurrent = node.id === currentId;
    const cls = [
      'map-node',
      `map-node-${escapeHtml(node.type)}`,
      reachable ? 'is-reachable' : '',
      node.visited ? 'is-visited' : '',
      node.cleared ? 'is-cleared' : '',
      isCurrent ? 'is-current' : ''
    ].filter(Boolean).join(' ');

    const label = node.name || info.name || '';
    const glyph = getNodeSymbol(node.type);
    return `
      <button
        type="button"
        class="${cls}"
        style="left:${pct(node.x)};top:${pct(node.y)};"
        data-action="node"
        data-node-id="${escapeHtml(node.id)}"
        data-node-type="${escapeHtml(node.type)}"
        ${reachable ? '' : 'data-reachable="false"'}
      >
        <span class="map-node-medallion" aria-hidden="true">
          <span class="medallion-ring"></span>
          <span class="medallion-glyph" title="${escapeHtml(info.name || node.type)}">${glyph}</span>
        </span>
        <span class="map-node-label">${escapeHtml(label)}</span>
      </button>
    `;
  }).join('');
}

function renderInspector(node, map, state) {
  if (!node) {
    return `
      <div class="inspector-empty">
        <p class="inspector-hint">将指针移向铜章查看敌情与地貌，或点击散发灯晕的可抵达节点启程。</p>
      </div>
    `;
  }

  const info = nodeTypeInfo(node.type);
  const enemyObj = node.enemyId ? ENEMIES[node.enemyId] : null;
  const isCombat = node.type === 'battle' || node.type === 'elite' || node.type === 'boss';
  const phaseLabel = isCombat ? phaseStageLabel(phaseIdOfNode(node)) : null;
  const reachable = isReachable(node, map, state);
  const wOverride = node.weatherOverride ? WEATHERS[node.weatherOverride] : null;

  const thumbHtml = isCombat && enemyObj
    ? `<div class="inspector-thumb">${enemyObj.img
        ? `<img src="${escapeHtml(enemyObj.img)}" alt="${escapeHtml(enemyObj.name)}" />`
        : getEnemySvg(enemyObj.svgKey || enemyObj.id || 'rust_colossus')}</div>`
    : '';
  const traitsHtml = enemyObj && Array.isArray(enemyObj.traits) && enemyObj.traits.length
    ? `<div class="inspector-traits">${enemyObj.traits.map((t) => `<span class="trait-pill">${escapeHtml(t)}</span>`).join('')}</div>`
    : '';

  return `
    <div class="inspector-card">
      <p class="inspector-type">${escapeHtml(info.label || info.name || node.type)}${enemyObj ? ` · HP ${escapeHtml(enemyObj.hp)}` : ''}</p>
      <h3 class="inspector-name">${escapeHtml(node.name || info.name)}</h3>
      ${thumbHtml}
      ${isCombat ? `<p class="inspector-phase"><span class="phase-chip">可凝蚀相 · ${escapeHtml(phaseLabel)}</span></p>` : ''}
      ${enemyObj ? `<p class="inspector-enemy">遭遇：${escapeHtml(enemyObj.name)}</p>` : ''}
      ${traitsHtml}
      ${wOverride ? `<p class="inspector-enemy">局部天时：${escapeHtml(wOverride.name)}</p>` : ''}
      <p class="inspector-desc">${escapeHtml((enemyObj && enemyObj.lore) || info.description || node.description || '')}</p>
      <p class="inspector-state">${reachable ? '✦ 灯火可达 · 可启程踏入' : (node.visited ? '已踏过此处' : '迷雾封锁 · 尚未接通')}</p>
      ${reachable ? `<button type="button" class="btn btn-primary inspector-enter-btn" data-action="enter-node" data-node-id="${escapeHtml(node.id)}">启程踏入</button>` : ''}
    </div>
  `;
}

/**
 * 渲染地图页。
 * @param {HTMLElement} container
 * @param {object} ctx
 */
export function renderMapView(container, ctx = {}) {
  if (!container) return;
  const map = ctx.map;
  if (!map) {
    container.innerHTML = '<section class="map-view map-empty"><p>尚无地图。</p></section>';
    return;
  }

  const state = ctx.state || ctx;
  const actId = map.actId || `act${map.actNum || 1}`;
  const actDef = ACTS[actId] || { name: actId, shortName: actId, order: map.actNum || 1 };
  const weather = map.weather || WEATHERS[map.weatherId] || { name: '未知天象', description: '' };
  const bg = resolveMapBg(map, actId);
  const bgCls = bgClassFor(actId);

  const focusId = ctx.selectedNodeId || ctx.hoveredNodeId || null;
  const focusNode = focusId ? (map.nodes || []).find((n) => n.id === focusId) : null;

  const legend = Object.values(NODE_TYPES)
    .filter((t) => t.id !== 'puzzle')
    .map((t) => `
    <span class="legend-item legend-${escapeHtml(t.id)}" title="${escapeHtml(t.description || t.name)}">
      <span class="legend-icon" aria-hidden="true">${getNodeSymbol(t.id)}</span><span class="legend-label">${escapeHtml(t.name)}</span>
    </span>
  `).join('');

  const runObj = ctx.run || ctx.state || {};
  const filledSlots = Array.isArray(runObj.lampSlots) ? runObj.lampSlots.filter(Boolean).length : 0;
  const statsStrip = `
    <div class="map-run-stats">
      <span class="map-stat-chip" title="生命：灯火未熄之数">${getStatSymbol('hp')}<b>${escapeHtml(runObj.hp != null ? runObj.hp : 62)}/${escapeHtml(runObj.maxHp != null ? runObj.maxHp : 62)}</b></span>
      <span class="map-stat-chip" title="燃元：可点燃的灯火余资">${getStatSymbol('yuan')}<b>${escapeHtml(runObj.yuan != null ? runObj.yuan : 0)}</b></span>
      <span class="map-stat-chip" title="灰烬：拾得的余烬残料">${getStatSymbol('ash')}<b>${escapeHtml(runObj.ash != null ? runObj.ash : 0)}</b></span>
      <span class="map-stat-chip" title="器晦：器物所积的瘴晦">${getStatSymbol('curse')}<b class="${(runObj.curse || 0) >= 2 ? 'curse-hot' : ''}">${escapeHtml(runObj.curse || 0)}</b></span>
      <span class="map-stat-chip" title="蚀相：已凝蚀相（三阶）">${getStatSymbol('phase')}<b>${filledSlots}/3</b></span>
    </div>
  `;

  container.innerHTML = `
    <section class="map-view" data-view="map" data-act="${escapeHtml(actId)}">
      <div class="map-bg-layer ${bgCls}" style="background-image:url('${escapeHtml(bg)}')" aria-hidden="true"></div>

      <header class="map-topbar">
        <button type="button" class="btn btn-ghost btn-sm btn-back" data-action="back-title">◀ 归档</button>
        <div class="map-act-title">
          <h2>${escapeHtml(actDef.name || actId)}</h2>
          <p class="map-act-sub">第 ${escapeHtml(map.actNum || actDef.order || 1)} 幕 · ${escapeHtml(actDef.shortName || '')}</p>
        </div>
        ${statsStrip}
        <button type="button" class="btn btn-ghost btn-sm" data-action="open-deck">牌组</button>
        <button type="button" class="btn btn-ghost btn-sm" data-action="open-codex">图鉴</button>
        <button type="button" class="btn btn-ghost btn-sm" data-action="open-guide">手札</button>
        <button type="button" class="weather-seal" data-action="weather-info" aria-expanded="false">
          <span class="weather-seal-glyph" aria-hidden="true">◈</span>
          <span class="weather-seal-name">${escapeHtml(weather.name || '白雾昼')}</span>
        </button>
        ${ctx.peekMode ? '<button type="button" class="btn btn-ghost btn-sm btn-peek-return" data-action="exit-peek">⤺ 返回战斗</button>' : ''}
      </header>

      <div class="weather-popover" hidden>
        <h4>${escapeHtml(weather.name || '天象')}</h4>
        <p>${escapeHtml(weather.description || '天象影响灯火与视野。')}</p>
      </div>

      <div class="map-stage">
        <div class="map-canvas">
          ${renderEdges(map, state)}
          <div class="map-nodes">${renderNodes(map, state)}</div>
        </div>
        <aside id="map-inspector" class="map-inspector" aria-live="polite">
          ${renderInspector(focusNode, map, state)}
        </aside>
      </div>

      <footer class="map-legend">${legend}</footer>
    </section>
  `;

  const nodesById = {};
  (map.nodes || []).forEach((n) => { nodesById[n.id] = n; });

  const inspectorEl = container.querySelector('#map-inspector');
  const popoverEl = container.querySelector('.weather-popover');
  const sealBtn = container.querySelector('.weather-seal');

  const paintInspector = (node) => {
    if (inspectorEl) inspectorEl.innerHTML = renderInspector(node, map, state);
  };

  container.onpointerover = (e) => {
    const el = e.target.closest('[data-node-id]');
    if (!el) return;
    const node = nodesById[el.getAttribute('data-node-id')];
    if (node) paintInspector(node);
  };
  container.onpointerout = (e) => {
    const el = e.target.closest('[data-node-id]');
    if (!el) return;
    const selected = ctx.selectedNodeId ? nodesById[ctx.selectedNodeId] : null;
    paintInspector(selected || null);
  };

  container.onclick = (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const action = el.getAttribute('data-action');

    if (action === 'weather-info') {
      if (popoverEl) {
        const open = popoverEl.hasAttribute('hidden');
        if (open) popoverEl.removeAttribute('hidden');
        else popoverEl.setAttribute('hidden', '');
        if (sealBtn) sealBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        playSfx('click');
      }
      return;
    }
    if (action === 'exit-peek') {
      playSfx('click');
      if (typeof ctx.onExitPeek === 'function') ctx.onExitPeek();
      return;
    }
    if (action === 'back-title') {
      playSfx('click');
      if (typeof ctx.onBackToTitle === 'function') ctx.onBackToTitle();
      return;
    }
    if (action === 'open-deck') {
      playSfx('click');
      if (typeof ctx.onOpenDeck === 'function') ctx.onOpenDeck();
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
    if (action === 'enter-node') {
      const node = nodesById[el.getAttribute('data-node-id')];
      if (node && isReachable(node, map, state)) {
        playSfx('wick');
        if (typeof ctx.onEnterNode === 'function') ctx.onEnterNode(node);
      }
      return;
    }
    if (action === 'node') {
      const node = nodesById[el.getAttribute('data-node-id')];
      if (!node) return;
      paintInspector(node);
      if (isReachable(node, map, state)) {
        playSfx('wick');
        if (typeof ctx.onEnterNode === 'function') ctx.onEnterNode(node);
      } else {
        playSfx('click');
        if (typeof ctx.onInspectNode === 'function') ctx.onInspectNode(node);
      }
      return;
    }
  };
}

export default { renderMapView };
