/**
 * stageModals.js —— 修海微灯 · 阶段弹层（纯浏览器 ESM，无构建依赖）
 * 导出：renderDeckModal / renderVictoryModal / renderCampModal / renderShopModal
 *       renderEventModal / renderActTransitionModal / renderEndingModal / renderCodexModal
 * 所有卡牌统一走 buildCard()：.card[data-tilt][data-foil="default|aspect|anomaly"]
 */

import { CARDS, CARD_IDS, createCardInstance, getCardView } from '../data/cards.js';
import { PHASES, getPhaseStage } from '../data/phases.js';
import { RELICS } from '../data/relics.js';
import { ENEMIES } from '../data/enemies.js';
import { EVENTS } from '../data/events.js';
import { initTilt } from './tilt.js';
import { getCardKindSymbol, getStatSymbol, getPhaseSymbol, getItemSymbol, getNodeSymbol } from '../art.js';

/* ============================================================
   DOM / 文本工具
   ============================================================ */

const FOIL_SET = ['default', 'aspect', 'anomaly'];

export function esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normFoil(foil) {
  const f = String(foil || 'default').toLowerCase();
  return FOIL_SET.indexOf(f) >= 0 ? f : 'default';
}

function el(tag, cls, html) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (html != null) node.innerHTML = html;
  return node;
}

function button(label, cls, onClick, opts) {
  const o = opts || {};
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'btn ' + (cls || '');
  b.innerHTML = esc(label);
  if (o.disabled) b.disabled = true;
  if (o.dataset) {
    for (const k of Object.keys(o.dataset)) b.dataset[k] = o.dataset[k];
  }
  if (typeof onClick === 'function') {
    b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (o.disabled) return;
      onClick(ev);
    });
  }
  return b;
}

function clearNode(container) {
  if (!container) return;
  container.innerHTML = '';
}

/** 统一挂载：写入 container，随后重置倾斜交互 */
function mount(container, root) {
  clearNode(container);
  container.appendChild(root);
  try {
    initTilt();
  } catch (e) {
    /* 倾斜增强失败不影响功能 */
  }
  return root;
}

/* ============================================================
   阶段通用：角色资源状态条（牌桌之外的实时读数）
   ============================================================ */

export function buildRunStatusBar(run) {
  const r = run || {};
  const bar = el('div', 'modal-run-bar');
  const maxHp = r.maxHp != null ? r.maxHp : 0;
  const hp = r.hp != null ? r.hp : 0;
  const consumables = Array.isArray(r.consumables) ? r.consumables : [];
  const slottedCount = Array.isArray(r.slots)
    ? r.slots.filter(Boolean).length
    : Array.isArray(r.phases)
      ? r.phases.filter(Boolean).length
      : 0;

  const chips = [
    { key: 'hp', label: '生命', text: `${hp}/${maxHp}`, hot: maxHp > 0 && hp <= Math.ceil(maxHp * 0.3) },
    { key: 'yuan', label: '燃元', text: String(r.yuan != null ? r.yuan : 0) },
    { key: 'ash', label: '残蚀灰', text: String(r.ash != null ? r.ash : 0) },
    { key: 'curse', label: '器晦', text: String(r.curse != null ? r.curse : 0), hot: (r.curse || 0) >= 2 },
    { key: 'oil', label: '菌火饱足', text: `${r.satiety != null ? r.satiety : 0}/10` },
    { key: 'item', label: '随身器物', text: `${consumables.length}/3` },
    { key: 'phase', label: '已铭蚀相', text: `${slottedCount}/3` }
  ];

  for (const ch of chips) {
    const chip = el(
      'span',
      'modal-run-chip' + (ch.hot ? ' is-hot' : ''),
      getStatSymbol(ch.key) + `<span>${esc(ch.text)}</span>`
    );
    chip.title = ch.label;
    chip.dataset.stat = ch.key;
    bar.appendChild(chip);
  }
  return bar;
}

function modalShell(title, subtitle, bodyNode, footNodes, extraClass) {
  const root = el('div', 'modal-backdrop');
  const panel = el('div', 'modal-panel ' + (extraClass || ''));
  panel.appendChild(
    el(
      'header',
      'modal-head',
      `<h2 class="modal-title">${esc(title)}</h2>` +
        (subtitle ? `<p class="modal-subtitle">${esc(subtitle)}</p>` : '')
    )
  );
  const body = el('div', 'modal-body');
  body.appendChild(bodyNode);
  panel.appendChild(body);
  if (footNodes && footNodes.length) {
    const foot = el('footer', 'modal-foot');
    for (const n of footNodes) {
      if (n) foot.appendChild(n);
    }
    panel.appendChild(foot);
  }
  root.appendChild(panel);
  return root;
}

/* ============================================================
   卡牌视图（统一契约）
   ============================================================ */

const KIND_LABEL = {
  atk: '攻伐',
  lamp: '灯术',
  skill: '技艺',
  power: '相性',
  curse: '器晦',
  stain: '污痕'
};

/** 归一化任意卡牌来源 -> getCardView 结构 */
function toCardView(card) {
  if (!card) return null;
  try {
    if (typeof card === 'string') return getCardView(createCardInstance(card, false));
    return getCardView(card);
  } catch (e) {
    return {
      id: card.id || 'unknown',
      uid: card.uid || card.id || 'unknown',
      name: card.name || card.id || '无名',
      kind: card.kind || 'atk',
      cost: card.cost,
      desc: card.desc || '',
      foil: card.foil || 'default',
      rarity: card.rarity || 'common',
      upgraded: card.upgraded === true
    };
  }
}

/**
 * 构建一张卡：.card[data-tilt][data-foil]
 * @param {object|string} card 卡实例 / 卡 id
 * @param {object} opts { upgraded, selected, disabled, cost, onClick, tag, extraClass }
 */
export function buildCard(card, opts) {
  const o = opts || {};
  const v = toCardView(card) || {};
  const upgraded = o.upgraded === true || v.upgraded === true;
  const foil = normFoil(o.foil || v.foil);

  const cls = ['card'];
  if (upgraded) cls.push('upgraded');
  if (o.selected) cls.push('selected');
  if (o.disabled) cls.push('cant-afford');
  if (o.extraClass) cls.push(o.extraClass);

  const cost = o.cost !== undefined ? o.cost : v.cost;
  const kindLabel = KIND_LABEL[v.kind] || v.kind || '';
  const kindKey = String(v.kind || '').trim().toLowerCase() || 'default';
  const kindSymbol = getCardKindSymbol(kindKey);
  const name = (v.name || '无名') + (upgraded ? '+' : '');
  const artSrc = v.art || 'assets/cards/card_atk.jpg';

  const node = el(
    'div',
    cls.join(' '),
    `<span class="card-cost">${cost != null ? esc(cost) : '—'}</span>` +
      `<span class="card-kind kind-${esc(kindKey)}" title="${esc(kindLabel)}" aria-label="${esc(kindLabel)}">${kindSymbol}</span>` +
      `<div class="card-art"><img src="${esc(artSrc)}" alt="${esc(name)}" draggable="false" /></div>` +
      `<span class="card-title">${esc(name)}</span>` +
      `<span class="card-desc">${esc(v.desc || '')}</span>` +
      (o.tag ? `<span class="card-tag">${esc(o.tag)}</span>` : '')
  );
  node.dataset.tilt = 'true';
  node.dataset.foil = foil;
  node.dataset.cardId = v.id || '';
  if (v.uid) node.dataset.cardUid = v.uid;
  if (upgraded) node.dataset.upgraded = 'true';
  if (o.tag) node.dataset.tag = o.tag;
  if (o.disabled) node.dataset.disabled = 'true';

  if (typeof o.onClick === 'function') {
    node.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (o.disabled) return;
      node.classList.toggle('selected');
      o.onClick(v, node, ev);
    });
  }
  return node;
}

/** 卡牌网格容器 */
function cardGrid(cards, opts) {
  const o = opts || {};
  const grid = el('div', 'card-grid' + (o.extraClass ? ' ' + o.extraClass : ''));
  for (const c of cards || []) {
    const node = buildCard(c, Object.assign({}, o, o.perCard ? o.perCard(c) : {}));
    grid.appendChild(node);
  }
  if (!grid.children.length) {
    grid.appendChild(el('p', 'empty-hint', esc(o.emptyText || '空空如也。')));
  }
  return grid;
}

/* ============================================================
   1. 牌组弹层
   ============================================================ */

export function renderDeckModal(container, ctx = {}) {
  const deck = ctx.deck || (ctx.run && ctx.run.deck) || [];
  const onClose = ctx.onClose || (ctx.actions && ctx.actions.closeModal);

  const body = el('div', 'deck-body');
  body.appendChild(el('p', 'deck-count', `牌组共 ${deck.length} 张`));
  body.appendChild(cardGrid(deck, { extraClass: 'deck-grid' }));

  const foot = [button('收起', 'btn-ghost', onClose || (() => {}))];
  return mount(container, modalShell('灯囊牌组', '点牌可查看，倾身以观其纹', body, foot, 'modal-deck'));
}

/* ============================================================
   2. 战斗胜利弹层
   ============================================================ */

function lootRow(label, value, cls, iconHtml = '') {
  const icon = iconHtml ? `<span class="loot-icon">${iconHtml}</span>` : '';
  return el(
    'div',
    'loot-item ' + (cls || ''),
    `<span class="loot-label">${icon}${esc(label)}</span><span class="loot-value">${esc(value)}</span>`
  );
}

/** 2 选 1 阶段掉落（嵌相 / 饲相 / 洗相） */
function phaseDropName(phaseId, level) {
  const st = getPhaseStage(phaseId, level);
  const p = PHASES[phaseId];
  const group = p ? p.groupName : phaseId;
  return st ? `${group}·${st.name}` : String(phaseId || '');
}

export function renderVictoryModal(container, ctx = {}) {
  const c = ctx || {};
  const reward = c.reward || c.victory || {};
  const loot = reward.loot || reward;

  const yuan = loot.yuan != null ? loot.yuan : (c.yuan != null ? c.yuan : 0);
  const ash = loot.ash != null ? loot.ash : (c.ash != null ? c.ash : 0);

  const body = el('div', 'victory-body');

  /* —— 战利品 —— */
  const lootBox = el('div', 'victory-loot');
  lootBox.appendChild(lootRow('燃元', `+${yuan}`, 'loot-yuan', getStatSymbol('yuan')));
  lootBox.appendChild(lootRow('残蚀灰', `+${ash}`, 'loot-ash', getStatSymbol('ash')));
  const relicReward = loot.relicReward || loot.relic;
  if (relicReward) {
    const r = relicReward;
    const rid = typeof r === 'string' ? r : (r.id || '');
    const robj = typeof r === 'string' ? (RELICS[r] || {}) : r;
    const rName = robj.name || rid || '';
    const rDesc = robj.desc || robj.description || '';
    const rIcon = getItemSymbol(rid);
    lootBox.appendChild(
      lootRow(
        (reward.tier === 'boss' ? '首领遗物' : '精英遗物'),
        `${esc(rName)}${rDesc ? `<span class="loot-relic-desc">${esc(rDesc)}</span>` : ''}`,
        'loot-relic',
        rIcon
      )
    );
  }
  body.appendChild(lootBox);

  /* —— 3 选 1 卡牌 —— */
  const cardChoices = reward.cardChoices || reward.cards || c.cardChoices || [];
  if (cardChoices.length) {
    body.appendChild(el('h3', 'section-title', '择一入灯（三选一）'));
    const picked = { uid: null };
    const grid = el('div', 'card-grid victory-cards');
    for (const card of cardChoices) {
      const v = toCardView(card) || {};
      const node = buildCard(card, {
        onClick: () => {
          picked.uid = v.uid || v.id;
          for (const n of grid.children) n.classList.remove('selected');
          node.classList.add('selected');
          if (typeof c.onPickCard === 'function') c.onPickCard(v);
        }
      });
      grid.appendChild(node);
    }
    body.appendChild(grid);
  }

  /* —— 2 选 1 阶段掉落 —— */
  const phaseChoices = reward.phaseChoices || reward.phases || c.phaseChoices || [];
  const droppedPhase = reward.droppedPhase || (phaseChoices && phaseChoices[0]) || null;
  const absorbList = phaseChoices.length ? phaseChoices : (droppedPhase ? [droppedPhase] : []);
  if (absorbList.length) {
    body.appendChild(el('h3', 'section-title', '菌火吞相'));
    const wrap = el('div', 'choice-list victory-phases phase-absorb-list');
    for (const ph of absorbList) {
      const pid = typeof ph === 'string' ? ph : (ph.id || ph.phaseId);
      const lvl = (typeof ph === 'object' && ph && ph.level) || 1;
      const st = getPhaseStage(pid, lvl) || {};
      const pdef = PHASES[pid] || {};
      const groupName = pdef.groupName || pid || '';
      const stageName = st.name || '';
      const stageDesc = st.description || '';
      const canFeed = (c.run && Array.isArray(c.run.lampSlots) ? c.run.lampSlots : [])
        .some((s) => s && s.id === pid && ((s.level || 1) < 3));

      const head = el(
        'div',
        'phase-absorb-head',
        `<span class="phase-absorb-icon">${getPhaseSymbol(pid)}</span>` +
          `<span class="phase-absorb-name">${esc(groupName)}${stageName ? '·' + esc(stageName) : ''}</span>`
      );
      const desc = el('div', 'phase-absorb-desc', esc(stageDesc));
      const actions = el('div', 'phase-absorb-actions');

      const mkBtn = (label, cls, handler) => {
        const b = el('button', 'phase-action-btn ' + cls, label);
        b.type = 'button';
        b.addEventListener('click', (ev) => {
          ev.stopPropagation();
          for (const n of actions.querySelectorAll('.phase-action-btn')) {
            n.classList.remove('is-selected');
            n.classList.add('is-dim');
          }
          b.classList.remove('is-dim');
          b.classList.add('is-selected');
          handler();
        });
        return b;
      };

      const btnSocket = mkBtn('吞毒铭相 · 铭入灯槽', 'is-socket', () => {
        if (typeof c.onPickPhase === 'function') c.onPickPhase(pid, 'socket');
      });
      const btnFeed = mkBtn('同源饲相 · 免费进阶', 'is-feed' + (canFeed ? ' is-feed-ready' : ' is-locked'), () => {
        if (!canFeed) return;
        if (typeof c.onPickPhase === 'function') c.onPickPhase(pid, 'feed', undefined, { free: true });
      });
      if (!canFeed) {
        btnFeed.disabled = true;
      }
      const btnWash = mkBtn('全吞化灰 · 饱足+2 · 灰+1 · 生命+4', 'is-wash', () => {
        if (typeof c.onPickPhase === 'function') c.onPickPhase(pid, 'wash');
      });
      actions.appendChild(btnSocket);
      actions.appendChild(btnFeed);
      actions.appendChild(btnWash);

      const card = el('div', 'choice-row phase-absorb-card');
      card.dataset.tilt = 'true';
      card.dataset.foil = 'aspect';
      card.dataset.phaseId = pid || '';
      card.appendChild(head);
      card.appendChild(desc);
      card.appendChild(actions);
      wrap.appendChild(card);
    }
    body.appendChild(wrap);
  }

  const foot = [
    button('继续前行', 'btn-primary', () => {
      if (typeof c.onConfirm === 'function') c.onConfirm();
      else if (typeof c.onClose === 'function') c.onClose();
    })
  ];
  return mount(container, modalShell('灯未灭', '渊底之物已伏', body, foot, 'modal-victory'));
}

/* ============================================================
   3. 烘骨炭房（营地）
   ============================================================ */

export function renderCampModal(container, ctx = {}) {
  const c = ctx || {};
  const run = c.run || {};
  const maxHp = run.maxHp || c.maxHp || 60;
  const hp = run.hp != null ? run.hp : (c.hp != null ? c.hp : maxHp);
  const fishPact = run.fish_pact != null ? run.fish_pact : (c.fish_pact != null ? c.fish_pact : 0);
  const ash = run.ash != null ? run.ash : (c.ash != null ? c.ash : 0);
  const deck = run.deck || c.deck || [];
  const slots = run.slots || run.phases || c.slots || [];

  const healAmount = Math.round(maxHp * 0.3);
  const body = el('div', 'camp-body');
  body.appendChild(buildRunStatusBar(run));

  const stats = el(
    'div',
    'camp-stats',
    `<span class="stat">生命 ${esc(hp)}/${esc(maxHp)}</span>` +
      `<span class="stat">鱼约 ${esc(fishPact)}</span>` +
      `<span class="stat">骨灰 ${esc(ash)}</span>`
  );
  body.appendChild(stats);

  const choices = el('div', 'camp-choices');

  /* —— 选项 1：疗伤 —— */
  const healRow = el(
    'div',
    'choice-row camp-choice',
    `<span class="choice-badge">烘骨</span>` +
      `<span class="choice-main">疗伤：回复 30% 生命（+${esc(healAmount)}）并得 6 鱼约</span>`
  );
  healRow.dataset.tilt = 'true';
  healRow.addEventListener('click', () => {
    if (typeof c.onHeal === 'function') c.onHeal(healAmount, 6);
    else if (c.actions && c.actions.campHeal) c.actions.campHeal(healAmount, 6);
  });
  choices.appendChild(healRow);

  /* —— 选项 2：升级一张牌 —— */
  const upBox = el('div', 'camp-choice camp-upgrade');
  upBox.appendChild(el('h3', 'section-title', '磨灯：升级一张牌（+）'));
  upBox.appendChild(
    cardGrid(deck, {
      extraClass: 'camp-upgrade-grid',
      emptyText: '无可升级之牌。',
      onClick: (v) => {
        if (typeof c.onUpgrade === 'function') c.onUpgrade(v.uid || v.id);
        else if (c.actions && c.actions.campUpgrade) c.actions.campUpgrade(v.uid || v.id);
      }
    })
  );
  choices.appendChild(upBox);

  /* —— 选项 3：净化器晦 / 去除 1 层污痕 —— */
  const cleanseRow = el(
    'div',
    'choice-row camp-choice',
    `<span class="choice-badge">净灯</span>` +
      `<span class="choice-main">净化：移除 1 张器晦，并洗去 1 层污痕</span>`
  );
  cleanseRow.dataset.tilt = 'true';
  cleanseRow.addEventListener('click', () => {
    if (typeof c.onCleanse === 'function') c.onCleanse();
    else if (c.actions && c.actions.campCleanse) c.actions.campCleanse();
  });
  choices.appendChild(cleanseRow);

  /* —— 选项 4：饲相（消耗 1 骨灰）—— */
  const feedBox = el('div', 'camp-choice camp-feed');
  feedBox.appendChild(el('h3', 'section-title', '饲相：喂养已嵌之相（耗 1 骨灰）'));
  const feedList = el('div', 'choice-list camp-feed-list');
  const slotArr = Array.isArray(slots)
    ? slots
    : Object.keys(slots || {}).map((k) => ({ id: k, level: slots[k] }));
  for (const s of slotArr) {
    if (!s) continue;
    const pid = typeof s === 'string' ? s : (s.id || s.phaseId);
    if (!pid) continue;
    const lvl = (typeof s === 'object' && s && s.level) || 1;
    const st = getPhaseStage(pid, lvl) || {};
    const row = el(
      'div',
      'choice-row camp-feed-row',
      `<span class="choice-badge">饲相</span>` +
        `<span class="choice-main">${esc(phaseDropName(pid, lvl))}</span>` +
        `<span class="choice-desc">${esc(st.description || '')}</span>`
    );
    row.dataset.tilt = 'true';
    row.dataset.foil = 'aspect';
    row.dataset.phaseId = pid;
    row.addEventListener('click', () => {
      if (typeof c.onFeedPhase === 'function') c.onFeedPhase(pid, 1);
      else if (c.actions && c.actions.campFeedPhase) c.actions.campFeedPhase(pid, 1);
    });
    feedList.appendChild(row);
  }
  if (!feedList.children.length) {
    feedList.appendChild(el('p', 'empty-hint', '尚未嵌入任何相性。'));
  }
  feedBox.appendChild(feedList);
  choices.appendChild(feedBox);

  body.appendChild(choices);

  const foot = [
    button('离开炭房', 'btn-ghost', () => {
      if (typeof c.onClose === 'function') c.onClose();
    })
  ];
  return mount(container, modalShell('烘骨炭房', '火在这里不必省', body, foot, 'modal-camp'));
}

/* ============================================================
   4. 拾光施粥所（商店）
   ============================================================ */

export function renderShopModal(container, ctx = {}) {
  const c = ctx || {};
  const run = c.run || {};
  const yuan = run.yuan != null ? run.yuan : (c.yuan != null ? c.yuan : 0);
  const deck = run.deck || c.deck || [];
  const hasPact = Array.isArray(run.relics) && run.relics.includes('fish_pact');
  const rate = hasPact ? 0.75 : 1;
  const rawStock = c.goods || c.shop || run.shop || [];
  const items = Array.isArray(rawStock)
    ? rawStock
    : [
        ...(rawStock.cards || []),
        ...(rawStock.relics || []),
        ...(rawStock.consumables || [])
      ];

  const body = el('div', 'shop-body');
  body.appendChild(buildRunStatusBar(run));
  body.appendChild(
    el(
      'div',
      'shop-stats',
      `<span class="stat">燃元 <b>${esc(yuan)}</b></span>` +
        (hasPact ? '<span class="stat">鱼皮共油契 · 75折生效</span>' : '<span class="stat">持「鱼皮共油契」享 75 折</span>')
    )
  );

  body.appendChild(el('h3', 'section-title', '粥棚货架'));
  const grid = el('div', 'card-grid shop-grid');
  for (const item of items) {
    if (!item || item.sold) continue;
    const rawPrice = item.price != null ? item.price : (item.cost != null ? item.cost : 0);
    const price = Math.max(1, Math.round(rawPrice * rate));
    const afford = yuan >= price;
    const node = item.kind === 'card' || item.card
      ? buildCard(item.card || item, {
          disabled: !afford,
          extraClass: 'shop-card',
          onClick: () => {
            if (!afford) return;
            if (typeof c.onBuyItem === 'function') c.onBuyItem(item, price);
            else if (typeof c.onBuyCard === 'function') c.onBuyCard(item.card || item, price);
          }
        })
      : el(
          'div',
          'card shop-card' + (!afford ? ' is-disabled' : ''),
          `<div class="shop-item-icon" title="${item.kind === 'relic' ? '遗物' : '器物'}" aria-label="${item.kind === 'relic' ? '遗物' : '器物'}">${getItemSymbol(item.id || '')}</div>
           <span class="card-title">${esc(item.name || item.id)}</span>
           <span class="card-desc">${esc(item.desc || '')}</span>`
        );
    if (!(item.kind === 'card' || item.card)) {
      node.dataset.tilt = 'true';
      node.dataset.foil = item.foil || 'anomaly';
      node.addEventListener('click', () => {
        if (!afford) return;
        if (typeof c.onBuyItem === 'function') c.onBuyItem(item, price);
      });
    }
    const tag = el('span', 'shop-price' + (!afford ? ' is-expensive' : ''), `${esc(price)} 燃元`);
    node.appendChild(tag);
    grid.appendChild(node);
  }
  if (!grid.children.length) grid.appendChild(el('p', 'empty-hint', '今日货架已售罄。'));
  body.appendChild(grid);

  const removalPrice = c.removalPrice != null ? c.removalPrice : 18;
  const removalDiscounted = Math.max(1, Math.round(removalPrice * rate));
  body.appendChild(el('h3', 'section-title', `焚牌：付费移除 1 张牌（${removalDiscounted} 燃元）`));
  const canPay = yuan >= removalDiscounted;
  body.appendChild(
    cardGrid(deck, {
      extraClass: 'shop-remove-grid',
      disabled: !canPay,
      emptyText: '牌组为空。',
      onClick: (v) => {
        if (!canPay) return;
        if (typeof c.onRemoveCard === 'function') c.onRemoveCard(v.uid || v.id, removalDiscounted);
      }
    })
  );

  const foot = [
    button('离开粥所', 'btn-ghost', () => {
      if (typeof c.onClose === 'function') c.onClose();
    })
  ];
  return mount(container, modalShell('拾光施粥所', '一碗热粥，抵半程风霜', body, foot, 'modal-shop'));
}

/* ============================================================
   5. 事件弹层（含 3x3 沉瘴井·禁火阵 解谜）
   ============================================================ */

const PUZZLE_EVENT_ID = 'miasma_well';

/** 3x3 禁火阵：遇明火即爆燃，点击翻转十字邻域，令九眼尽灭（全暗）为解 */
function buildFireBanPuzzle(onSolved) {
  const N = 3;
  const grid = new Array(N * N).fill(false);
  /* 初始明火布局（对称可解：点击四角或中心即可快速熄灭） */
  const seed = [1, 0, 1, 0, 1, 0, 1, 0, 1];
  for (let i = 0; i < N * N; i++) grid[i] = seed[i] === 1;

  const wrap = el('div', 'puzzle-wrap');
  wrap.appendChild(el('p', 'puzzle-hint', '「沉瘴井遇明火即爆燃」—— 点击一处将翻转自身及上下左右，令九处明火尽数熄灭。'));
  const board = el('div', 'puzzle-grid');
  let solved = false;

  function allDark() {
    return grid.every((v) => v === false);
  }

  function toggle(idx) {
    const r = Math.floor(idx / N);
    const col = idx % N;
    const cells = [[r, col], [r - 1, col], [r + 1, col], [r, col - 1], [r, col + 1]];
    for (const [rr, cc] of cells) {
      if (rr < 0 || rr >= N || cc < 0 || cc >= N) continue;
      const i = rr * N + cc;
      grid[i] = !grid[i];
    }
  }

  function paint() {
    const nodes = board.children;
    for (let i = 0; i < nodes.length; i++) {
      const lit = grid[i] === true;
      nodes[i].classList.toggle('is-lit', lit);
      nodes[i].setAttribute('aria-pressed', lit ? 'true' : 'false');
      nodes[i].textContent = lit ? '火' : '灭';
    }
  }

  for (let i = 0; i < N * N; i++) {
    const cell = el('button', 'puzzle-cell');
    cell.type = 'button';
    cell.dataset.tilt = 'true';
    cell.dataset.foil = 'anomaly';
    cell.dataset.index = String(i);
    cell.addEventListener('click', () => {
      if (solved) return;
      toggle(i);
      paint();
      if (allDark()) {
        solved = true;
        board.classList.add('is-solved');
        wrap.appendChild(el('p', 'puzzle-solved', '✦ 九眼尽灭，瘴气退散！遗匣自井壁落下（获 +2 灰 · +12 燃元）。'));
        if (typeof onSolved === 'function') onSolved();
      }
    });
    board.appendChild(cell);
  }
  paint();
  wrap.appendChild(board);
  return wrap;
}

function resolveEvent(c, eventId) {
  if (c.event) return c.event;
  if (EVENTS && EVENTS[eventId]) return EVENTS[eventId];
  const key = eventId || c.eventId || c.id;
  if (key && EVENTS && EVENTS[key]) return EVENTS[key];
  if (c.eventId && EVENTS) return EVENTS[c.eventId];
  /* 兜底：按 id 线性查 */
  const all = Object.keys(EVENTS || {}).map((k) => EVENTS[k]);
  const found = all.find((e) => e && (e.id === key || e.id === eventId));
  return found || null;
}

export function renderEventModal(container, ctx = {}) {
  const c = ctx || {};
  const ev = resolveEvent(c, c.eventId || c.id);
  const eventId = (ev && ev.id) || c.eventId || c.id || '';

  const body = el('div', 'event-body');
  body.dataset.eventId = eventId;
  body.appendChild(buildRunStatusBar(c.run || {}));

  if (!ev) {
    body.appendChild(el('p', 'empty-hint', '此事无从考据。'));
    const foot = [button('离开', 'btn-ghost', () => c.onClose && c.onClose())];
    return mount(container, modalShell('无灯之事', '', body, foot, 'modal-event'));
  }

  if (ev.subtitle) body.appendChild(el('p', 'event-subtitle', esc(ev.subtitle)));
  body.appendChild(el('div', 'event-text', esc(ev.body || '').replace(/\n/g, '<br>')));

  const isPuzzle = eventId === PUZZLE_EVENT_ID || ev.puzzle === 'fire_ban' || ev.type === 'puzzle';
  const choiceList = el('div', 'choice-list event-choices');
  let puzzleDone = false;

  const runRef = c.run || {};

  function reqFailTag(req) {
    if (!req) return '';
    if (req.yuan != null && (runRef.yuan || 0) < req.yuan) return `燃元不足（需 ${req.yuan}）`;
    if (req.ash != null && (runRef.ash || 0) < req.ash) return `残蚀灰不足（需 ${req.ash}）`;
    if (req.relic && !(runRef.relics || []).includes(req.relic)) return '需特定遗物';
    return '';
  }

  function addChoices() {
    for (const ch of ev.choices || []) {
      const fail = reqFailTag(ch.req);
      const row = el(
        'div',
        'choice-row event-choice' + (fail ? ' is-disabled' : ''),
        `<span class="choice-main">${esc(ch.label || ch.id || '')}</span>` +
          (fail ? `<span class="choice-req-fail">${esc(fail)}</span>` : '') +
          (ch.desc ? `<span class="choice-desc">${esc(ch.desc)}</span>` : '')
      );
      row.dataset.tilt = 'true';
      row.dataset.choiceId = ch.id || '';
      if (fail) row.setAttribute('aria-disabled', 'true');
      row.addEventListener('click', () => {
        if (fail) return;
        if (typeof c.onChoice === 'function') c.onChoice(ch, ev);
        else if (c.actions && c.actions.eventChoice) c.actions.eventChoice(ch, ev);
      });
      choiceList.appendChild(row);
    }
    if (choiceList.children.length) body.appendChild(choiceList);
  }

  if (isPuzzle) {
    body.appendChild(
      buildFireBanPuzzle(() => {
        puzzleDone = true;
        choiceList.innerHTML = '';
        if (typeof c.onPuzzleSolved === 'function') c.onPuzzleSolved(ev);
        else if (c.actions && c.actions.eventPuzzleSolved) c.actions.eventPuzzleSolved(ev);
        addChoices();
      })
    );
  }

  if (!isPuzzle) addChoices();

  const foot = [
    button('就此别过', 'btn-ghost', () => {
      if (typeof c.onClose === 'function') c.onClose();
    })
  ];
  return mount(
    container,
    modalShell(ev.title || '途中之事', '', body, foot, 'modal-event' + (isPuzzle ? ' modal-puzzle' : ''))
  );
}

/* ============================================================
   6. 幕间过渡
   ============================================================ */

export function renderActTransitionModal(container, ctx = {}) {
  const c = ctx || {};
  const act = c.act || c.actIndex || 1;
  const title = c.title || `第 ${act} 幕`;
  const name = c.name || c.actName || '';

  const body = el('div', 'act-transition-body');
  body.appendChild(el('p', 'act-transition-line', esc(c.text || c.line || '灯焰矮了半寸，渊底更深一层。')));
  if (c.notes && c.notes.length) {
    const ul = el('ul', 'act-notes');
    for (const n of c.notes) ul.appendChild(el('li', '', esc(n)));
    body.appendChild(ul);
  }

  const foot = [
    button(c.confirmLabel || '继续下潜', 'btn-primary', () => {
      if (typeof c.onConfirm === 'function') c.onConfirm();
      else if (typeof c.onClose === 'function') c.onClose();
    })
  ];
  return mount(
    container,
    modalShell(name ? `${title} · ${name}` : title, c.subtitle || '', body, foot, 'modal-act-transition')
  );
}

/* ============================================================
   7. 结局弹层
   ============================================================ */

export function renderEndingModal(container, ctx = {}) {
  const c = ctx || {};
  const run = c.run || {};
  const ending = c.ending || run.ending || {};

  const body = el('div', 'ending-body');
  body.appendChild(el('h3', 'ending-title', esc(ending.title || c.title || '灯灭于此')));
  body.appendChild(el('p', 'ending-text', esc(ending.text || ending.description || c.text || '').replace(/\n/g, '<br>')));

  const stats = el('div', 'ending-stats');
  stats.appendChild(lootRow('深入幕数', run.act != null ? run.act : (c.act != null ? c.act : 1)));
  stats.appendChild(lootRow('所历之战', run.battles != null ? run.battles : (c.battles != null ? c.battles : 0)));
  stats.appendChild(lootRow('残余骨灰', run.ash != null ? run.ash : (c.ash != null ? c.ash : 0)));
  stats.appendChild(lootRow('残余沉渊币', run.yuan != null ? run.yuan : (c.yuan != null ? c.yuan : 0)));
  body.appendChild(stats);

  const foot = [
    button('回到水面', 'btn-primary', () => {
      if (typeof c.onConfirm === 'function') c.onConfirm();
      else if (typeof c.onClose === 'function') c.onClose();
    })
  ];
  return mount(container, modalShell(ending.title || '终局', '此灯归于渊底', body, foot, 'modal-ending'));
}

/* ============================================================
   8. 沉渊博物志（图鉴）
   ============================================================ */

const CODEX_TABS = [
  { id: 'enemies', label: '怪物' },
  { id: 'phases', label: '蚀相' },
  { id: 'relics', label: '遗物' },
  { id: 'cards', label: '卡牌' }
];

function codexCard(innerHtml, dataset, onClick) {
  const node = el('div', 'codex-card', innerHtml);
  node.dataset.tilt = 'true';
  node.dataset.foil = normFoil(dataset && dataset.foil);
  if (dataset) {
    for (const k of Object.keys(dataset)) {
      if (k === 'foil') continue;
      node.dataset[k] = dataset[k];
    }
  }
  if (typeof onClick === 'function') node.addEventListener('click', onClick);
  return node;
}

function buildCodexTab(tabId) {
  const grid = el('div', 'codex-grid codex-grid-' + tabId);

  if (tabId === 'enemies') {
    const list = Object.keys(ENEMIES || {}).map((k) => ENEMIES[k]);
    for (const e of list) {
      grid.appendChild(
        codexCard(
          `<span class="codex-name">${esc(e.name || e.id)}</span>` +
            `<span class="codex-meta">${esc(e.tier || '')} · 第${esc(e.act || 1)}幕</span>` +
            `<span class="codex-desc">${esc(e.desc || e.description || '')}</span>`,
          { foil: e.foil || 'anomaly', codexId: e.id || '' }
        )
      );
    }
  } else if (tabId === 'phases') {
    const list = Object.keys(PHASES || {}).map((k) => PHASES[k]);
    for (const p of list) {
      const stages = (p.stages || [])
        .map((s) => `<span class="codex-stage">Lv${esc(s.level)} ${esc(s.name)}</span>`)
        .join('');
      grid.appendChild(
        codexCard(
          `<span class="codex-name">${esc(p.groupName || p.id)}</span>` +
            `<span class="codex-desc">${stages}</span>`,
          { foil: p.foil || 'aspect', codexId: p.id || '' }
        )
      );
    }
  } else if (tabId === 'relics') {
    const list = Object.keys(RELICS || {}).map((k) => RELICS[k]);
    for (const r of list) {
      grid.appendChild(
        codexCard(
          `${getItemSymbol(r.id || '')}` +
            `<span class="codex-name">${esc(r.name || r.id)}</span>` +
            `<span class="codex-desc">${esc(r.desc || r.description || '')}</span>`,
          { foil: r.foil || 'aspect', codexId: r.id || '' }
        )
      );
    }
  } else {
    const ids = (CARD_IDS && CARD_IDS.length ? CARD_IDS : Object.keys(CARDS || {}));
    for (const id of ids) {
      let view = null;
      try {
        view = getCardView(createCardInstance(id, false));
      } catch (e) {
        view = null;
      }
      if (!view) continue;
      grid.appendChild(
        codexCard(
          `<span class="codex-name">${esc(view.name)}</span>` +
            `<span class="codex-meta">${esc(KIND_LABEL[view.kind] || view.kind || '')} · ${esc(view.cost)}</span>` +
            `<span class="codex-desc">${esc(view.desc || '')}</span>`,
          { foil: view.foil || 'default', codexId: view.id || '' }
        )
      );
    }
  }

  if (!grid.children.length) grid.appendChild(el('p', 'empty-hint', '此处尚无一物。'));
  return grid;
}

export function renderCodexModal(container, ctx = {}) {
  const c = ctx || {};
  let activeTab = c.tab || 'enemies';
  if (!CODEX_TABS.some((t) => t.id === activeTab)) activeTab = 'enemies';

  const body = el('div', 'codex-body');
  const tabsBar = el('div', 'codex-tabs');
  const content = el('div', 'codex-content');

  function paintTabs() {
    tabsBar.innerHTML = '';
    for (const t of CODEX_TABS) {
      const b = button(t.label, 'codex-tab' + (t.id === activeTab ? ' is-active' : ''), () => {
        activeTab = t.id;
        paintTabs();
        paintContent();
        if (typeof c.onTab === 'function') c.onTab(activeTab);
      });
      b.dataset.tab = t.id;
      tabsBar.appendChild(b);
    }
  }

  function paintContent() {
    content.innerHTML = '';
    content.appendChild(buildCodexTab(activeTab));
    try {
      initTilt();
    } catch (e) {
      /* noop */
    }
  }

  paintTabs();
  paintContent();
  body.appendChild(tabsBar);
  body.appendChild(content);

  const foot = [
    button('合卷', 'btn-ghost', () => {
      if (typeof c.onClose === 'function') c.onClose();
    })
  ];
  return mount(container, modalShell('沉渊博物志', '所见所历，皆录于此', body, foot, 'modal-codex'));
}

export function renderGuideModal(container, ctx = {}) {
  const c = ctx || {};
  const body = el('div', 'guide-body');

  /* ---- 符号速查：节点 / 牌型 / 属性 徽记对照 ---- */
  const legend = el('div', 'guide-legend');
  legend.appendChild(el('div', 'guide-legend-title', '符号速查'));
  const symbolGroups = [
    {
      label: '节点',
      items: [
        ['start', '起点'],
        ['battle', '战斗'],
        ['elite', '精英'],
        ['event', '事件'],
        ['camp', '营地'],
        ['shop', '商摊'],
        ['boss', '首领']
      ],
      render: (key) => getNodeSymbol(key)
    },
    {
      label: '牌型',
      items: [
        ['atk', '攻击'],
        ['skill', '守备'],
        ['acid', '酸蚀'],
        ['lamp', '灯烛'],
        ['stain', '污蚀']
      ],
      render: (key) => getCardKindSymbol(key)
    },
    {
      label: '属性',
      items: [
        ['hp', '生命'],
        ['yuan', '燃元'],
        ['ash', '灰烬'],
        ['curse', '器晦'],
        ['phase', '蚀相']
      ],
      render: (key) => getStatSymbol(key)
    }
  ];
  for (const group of symbolGroups) {
    const grid = el('div', 'guide-symbol-grid');
    for (const [key, label] of group.items) {
      const chip = el('span', 'guide-chip');
      chip.innerHTML = `${group.render(key)}<span>${esc(label)}</span>`;
      grid.appendChild(chip);
    }
    legend.appendChild(el('div', 'guide-legend-label', esc(group.label)));
    legend.appendChild(grid);
  }
  body.appendChild(legend);

  const rows = [
    ['灯明四档', '闷灯（隐匿不惊听灯）/ 微灯（稳态）/ 亮灯（攻击+2，惊动听灯怪）/ 炽辉（攻击+4，黑瘴夜受反噬）。每回合免耗拨灯 1 次，超出耗 1 油。'],
    ['破隙断纹', '敌方意图显示【⚡ 蓄势可断】时，打出破隙牌、「双刃重斩」合相、或单击 ≥12 伤即可打断，令其本回合失衡跳过攻击！'],
    ['合相（1油）', '每回合 1 次选 2 张手牌触发具名合击：攻+攻=双刃破隙 / 酸+任意=蚀浆融半甲 / 防+防=铁壁抽牌 / 灯+任意=炽辉饱足 / 污蚀+任意=吞浊化灰。'],
    ['焚页与菌火', '每回合 1 次焚除 1 张手牌换取 饱足+2 · 灯油+1（污蚀额外+1灰）。饱足 2=微温，4=饱足（每2回合+1油），7=炽燃（攻击+3且首击无视3甲）。'],
    ['酸蚀 2× 融甲', '敌方酸蚀回合末优先以 2 倍效率融化护甲，剩余直接扣血；酸雨季酸蚀 +2 且不衰减！'],
    ['手牌留白', '6 格手牌未填满即为「留白」，可触发白雾昼护甲、风相抽牌、铁壁敛息共振及执灰人残印减费。'],
    ['蚀相与共鸣', '战后可嵌入/饲相升阶（Lv1→3 均有独立被动！）；两系相邻嵌槽自动激活双纹合相共振。'],
    ['器晦压制', '器晦 ≥ 2 时每战塞入「器晦残屑」；可在烘骨炭房「炙烤压晦」或使用「净苔清瘴散」净化。']
  ];
  const grid = el('div', 'choice-list');
  for (const [k, v] of rows) {
    grid.appendChild(el('div', 'choice-row', `<span class="choice-main">${esc(k)}</span><span class="choice-desc">${esc(v)}</span>`));
  }
  body.appendChild(grid);
  const foot = [
    button('重播新手引导', 'btn-ghost', () => {
      if (typeof c.onReplayTutorial === 'function') c.onReplayTutorial();
    }),
    button('合上手札', 'btn-primary', () => c.onClose && c.onClose())
  ];
  return mount(container, modalShell('执灯手札', '《锈海微灯》核心规则与机制速览', body, foot, 'modal-guide'));
}

export default {
  renderDeckModal,
  renderVictoryModal,
  renderCampModal,
  renderShopModal,
  renderEventModal,
  renderActTransitionModal,
  renderEndingModal,
  renderCodexModal,
  renderGuideModal,
  buildCard
};
