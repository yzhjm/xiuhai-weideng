/**
 * cgOverlay.js —— 修海微灯 · 全屏过场演出层（纯浏览器 ESM，零依赖）
 *
 * 导出：playCg(kind, opts) -> Promise<void>
 *       default { playCg }
 *
 * 设计约定：
 *  - 直接挂载到 document.body（绝不进入 #modal-root），避免与模态栈互相顶掉。
 *  - z-index: 200，位于 #fx-layer 之上。
 *  - 自动淡出（0.38s）或 点击 / 空格 / Esc 跳过。
 *  - 所有 RAF / 监听 / DOM 节点在收尾时安全释放。
 */

/* ============================================================
   常量
   ============================================================ */

const Z_INDEX = 200;
const FADE_MS = 380;
const DEFAULT_DURATION = 2600;
const DEFAULT_BOSS_DURATION = 2400;

/** 各 kind 的默认底图 */
function resolveBg(kind, opts) {
  const o = opts || {};
  if (kind === 'boss') return o.bg || `assets/bg/battle_act${o.act || 1}.jpg`;
  if (kind === 'act') return o.bg || `assets/bg/battle_act${o.act || 2}.jpg`;
  if (kind === 'ending') return o.bg || 'assets/bg/battle_act3.jpg';
  return o.bg || 'assets/bg/battle_act1.jpg';
}

/** 字幕默认文案 */
function resolveCaption(kind, opts) {
  const o = opts || {};
  const act = o.act || 1;
  const win = o.result !== 'loss' && o.win !== false;

  if (kind === 'boss') {
    return {
      kicker: o.kicker || '镇守现身',
      title: o.title || o.bossName || '无名镇守',
      sub: o.sub || o.lore || '雾里浮起一盏不属于你的灯。'
    };
  }
  if (kind === 'act') {
    return {
      kicker: o.kicker || '深潜入幕',
      title: o.title || o.actName || `第 ${act} 幕 · 瘴气渐浓`,
      sub: o.sub || '更深的锈色，在雾底缓慢呼吸。'
    };
  }
  if (kind === 'ending') {
    return {
      kicker: o.kicker || '终局',
      title: o.title || (win ? '灯归水面' : '灯沉渊底'),
      sub: o.sub || (win ? '灯还亮着，海面收下了它。' : '最后一缕灯芯，散进锈海。')
    };
  }
  return {
    kicker: o.kicker || '外瘴区 · 启程',
    title: o.title || '灰石渡 · 启灯入瘴',
    sub: o.sub || '一盏灯、一片雾、六格手牌。'
  };
}

/* ============================================================
   样式注入（幂等，仅注入一次）
   ============================================================ */

const STYLE_ID = 'cg-overlay-style';

const CSS_TEXT = `
.cg-overlay {
  position: fixed;
  inset: 0;
  z-index: ${Z_INDEX};
  overflow: hidden;
  background: #060504;
  opacity: 0;
  transition: opacity ${FADE_MS}ms ease;
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
}
.cg-overlay.cg-in { opacity: 1; }
.cg-overlay.cg-out { opacity: 0; }

.cg-bg {
  position: absolute;
  inset: 0;
  background-position: center;
  background-size: cover;
  background-repeat: no-repeat;
  transform: scale(1.04);
  transform-origin: center;
  animation: cgKenBurns var(--cg-kb-dur, 5200ms) ease-out forwards;
  will-change: transform;
}
@keyframes cgKenBurns {
  from { transform: scale(1.04); }
  to   { transform: scale(1.12); }
}

.cg-vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(120% 95% at 50% 42%, rgba(0,0,0,0) 38%, rgba(6,5,4,0.72) 100%),
    linear-gradient(to top, rgba(6,5,4,0.92) 0%, rgba(6,5,4,0.28) 38%, rgba(6,5,4,0.10) 62%, rgba(6,5,4,0.55) 100%);
}

.cg-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

/* --- 镇守立绘 --- */
.cg-portrait {
  position: absolute;
  left: 50%;
  top: 46%;
  transform: translate(-50%, -50%);
  max-height: 62vh;
  max-width: min(46vw, 520px);
  object-fit: contain;
  padding: 6px;
  background: rgba(11,10,8,0.55);
  border: 1px solid var(--brass, #c9a462);
  box-shadow:
    0 0 0 1px rgba(240,207,136,0.22) inset,
    0 0 42px rgba(201,164,98,0.30),
    0 22px 60px rgba(0,0,0,0.78);
  animation: cgPortraitIn 620ms cubic-bezier(0.16, 0.84, 0.30, 1) both;
  filter: contrast(1.06) saturate(0.94);
}
@keyframes cgPortraitIn {
  from { opacity: 0; transform: translate(-50%, -46%) scale(0.955); }
  to   { opacity: 1; transform: translate(-50%, -50%) scale(1); }
}

/* --- 题字字幕 --- */
.cg-caption {
  position: absolute;
  left: 50%;
  bottom: clamp(38px, 9vh, 96px);
  transform: translateX(-50%);
  width: min(860px, 88vw);
  padding: 16px 30px 18px;
  text-align: center;
  background: linear-gradient(
    to bottom,
    rgba(11,10,8,0.20),
    rgba(11,10,8,0.72)
  );
  border-top: 1px solid rgba(201,164,98,0.46);
  border-bottom: 1px solid rgba(201,164,98,0.22);
  box-shadow: 0 0 32px rgba(0,0,0,0.62) inset;
  animation: cgCaptionIn 700ms cubic-bezier(0.16, 0.84, 0.30, 1) 120ms both;
}
@keyframes cgCaptionIn {
  from { opacity: 0; transform: translateX(-50%) translateY(16px); }
  to   { opacity: 1; transform: translateX(-50%) translateY(0); }
}

.cg-kicker {
  font-family: var(--font-sans, system-ui, sans-serif);
  font-size: 12px;
  letter-spacing: 0.44em;
  text-indent: 0.44em;
  text-transform: uppercase;
  color: var(--brass, #c9a462);
  opacity: 0.9;
  margin-bottom: 10px;
}

.cg-title {
  font-family: var(--font-serif, Georgia, serif);
  font-size: clamp(26px, 4.2vw, 46px);
  line-height: 1.24;
  font-weight: 500;
  letter-spacing: 0.14em;
  text-indent: 0.14em;
  color: var(--ink, #e8dfc8);
  text-shadow: 0 0 26px rgba(201,164,98,0.34), 0 3px 18px rgba(0,0,0,0.9);
}

.cg-sub {
  margin-top: 12px;
  font-family: var(--font-serif, Georgia, serif);
  font-size: clamp(13px, 1.35vw, 16px);
  letter-spacing: 0.10em;
  color: var(--ink-dim, #a99b80);
  opacity: 0.92;
}

/* --- 跳过提示 --- */
.cg-skip {
  position: absolute;
  right: 20px;
  bottom: 18px;
  font-family: var(--font-sans, system-ui, sans-serif);
  font-size: 11px;
  letter-spacing: 0.22em;
  color: var(--brass-dim, #7c6438);
  opacity: 0.78;
  animation: cgSkipPulse 2.4s ease-in-out infinite;
}
@keyframes cgSkipPulse {
  0%, 100% { opacity: 0.42; }
  50%      { opacity: 0.92; }
}

@media (prefers-reduced-motion: reduce) {
  .cg-bg { animation: none; transform: scale(1.06); }
  .cg-portrait, .cg-caption, .cg-skip { animation: none; }
}
`;

function injectStyle() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS_TEXT;
  (document.head || document.documentElement).appendChild(style);
}

/* ============================================================
   粒子系统
   ============================================================ */

const TAU = Math.PI * 2;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

/** 依 kind 构建粒子与绘制策略 */
function createParticleSystem(kind, opts, width, height) {
  const win = !(opts && (opts.result === 'loss' || opts.win === false));

  if (kind === 'boss') {
    /* 高速暗色碎屑 + 低空不祥雾霭 */
    const shards = [];
    const count = clampCount(width, height, 130);
    for (let i = 0; i < count; i++) {
      shards.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: rand(-190, -50),
        vy: rand(30, 130),
        len: rand(7, 22),
        w: rand(1, 2.4),
        a: rand(0.14, 0.46)
      });
    }
    const mistBands = [
      { y: height * 0.78, h: height * 0.30, a: 0.30, sp: 0.012 },
      { y: height * 0.88, h: height * 0.26, a: 0.42, sp: 0.020 }
    ];

    return {
      step(dt, t) {
        for (const s of shards) {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          if (s.x < -30) { s.x = width + rand(0, 40); s.y = rand(-20, height); }
          if (s.y > height + 30) { s.y = rand(-20, 0); s.x = rand(0, width + 40); }
        }
        for (const m of mistBands) m.a = 0.26 + Math.sin(t * m.sp * 60) * 0.10;
      },
      draw(ctx) {
        /* 低空雾霭 */
        for (const m of mistBands) {
          const g = ctx.createLinearGradient(0, m.y - m.h * 0.5, 0, m.y + m.h * 0.5);
          g.addColorStop(0, 'rgba(20,17,13,0)');
          g.addColorStop(0.5, `rgba(38,30,22,${m.a.toFixed(3)})`);
          g.addColorStop(1, 'rgba(11,10,8,0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, m.y - m.h * 0.5, width, m.h);
        }
        /* 暗色碎屑 */
        ctx.lineCap = 'round';
        for (const s of shards) {
          const nx = s.vx, ny = s.vy;
          const mag = Math.hypot(nx, ny) || 1;
          ctx.strokeStyle = `rgba(24,19,14,${s.a.toFixed(3)})`;
          ctx.lineWidth = s.w;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x - (nx / mag) * s.len, s.y - (ny / mag) * s.len);
          ctx.stroke();
        }
      }
    };
  }

  if (kind === 'act') {
    /* 斜向酸雨 / 灰烬条纹 + 雾带 */
    const streaks = [];
    const count = clampCount(width, height, 190);
    const angle = -0.34;
    for (let i = 0; i < count; i++) {
      streaks.push({
        x: Math.random() * (width + 240) - 120,
        y: Math.random() * height,
        v: rand(340, 780),
        len: rand(14, 46),
        w: rand(0.8, 1.9),
        a: rand(0.08, 0.30),
        acid: Math.random() < 0.24
      });
    }
    const fog = [
      { y: height * 0.30, h: height * 0.34, a: 0.16, ph: 0.4 },
      { y: height * 0.62, h: height * 0.40, a: 0.22, ph: 1.7 },
      { y: height * 0.90, h: height * 0.32, a: 0.30, ph: 3.1 }
    ];

    return {
      step(dt, t) {
        const cs = Math.cos(angle), sn = Math.sin(angle);
        for (const s of streaks) {
          s.x += s.v * cs * dt;
          s.y += s.v * sn * dt;
          if (s.y > height + 60) { s.y = rand(-120, -20); s.x = rand(-120, width); }
          if (s.x > width + 80) { s.x = rand(-120, 0); s.y = rand(-60, height * 0.5); }
        }
        for (const f of fog) f.a = 0.15 + Math.sin(t * 0.5 + f.ph) * 0.07;
      },
      draw(ctx) {
        for (const f of fog) {
          const g = ctx.createLinearGradient(0, f.y - f.h * 0.5, 0, f.y + f.h * 0.5);
          g.addColorStop(0, 'rgba(120,128,118,0)');
          g.addColorStop(0.5, `rgba(120,128,118,${f.a.toFixed(3)})`);
          g.addColorStop(1, 'rgba(120,128,118,0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, f.y - f.h * 0.5, width, f.h);
        }
        ctx.lineCap = 'round';
        for (const s of streaks) {
          ctx.strokeStyle = s.acid
            ? `rgba(121,168,122,${(s.a * 1.25).toFixed(3)})`
            : `rgba(206,198,180,${s.a.toFixed(3)})`;
          ctx.lineWidth = s.w;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x + Math.cos(angle) * s.len, s.y + Math.sin(angle) * s.len);
          ctx.stroke();
        }
      }
    };
  }

  if (kind === 'ending') {
    /* 胜：缓慢上升的金色余烬 / 负：缓缓坠落的灰烬 */
    const motes = [];
    const count = clampCount(width, height, 150);
    for (let i = 0; i < count; i++) {
      motes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        v: rand(14, 52),
        r: rand(1.0, 3.2),
        a: rand(0.18, 0.68),
        ph: Math.random() * TAU,
        sway: rand(8, 30)
      });
    }

    return {
      step(dt, t) {
        for (const m of motes) {
          if (win) {
            m.y -= m.v * dt;
            if (m.y < -14) { m.y = height + rand(0, 30); m.x = Math.random() * width; }
          } else {
            m.y += m.v * dt;
            if (m.y > height + 14) { m.y = rand(-30, 0); m.x = Math.random() * width; }
          }
          m.x += Math.sin(t * 0.6 + m.ph) * m.sway * dt;
          if (m.x < -20) m.x = width + 20;
          if (m.x > width + 20) m.x = -20;
        }
      },
      draw(ctx) {
        for (const m of motes) {
          const rgb = win ? '240,207,136' : '168,164,152';
          const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 4.2);
          g.addColorStop(0, `rgba(${rgb},${m.a.toFixed(3)})`);
          g.addColorStop(1, `rgba(${rgb},0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r * 4.2, 0, TAU);
          ctx.fill();
        }
      }
    };
  }

  /* default: 'intro' —— 飘散灰雾 + 上升的暖色灯烬 */
  const ash = [];
  const ashCount = clampCount(width, height, 120);
  for (let i = 0; i < ashCount; i++) {
    ash.push({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: rand(-14, 14),
      vy: rand(-8, 16),
      r: rand(0.7, 2.2),
      a: rand(0.08, 0.26),
      ph: Math.random() * TAU
    });
  }
  const embers = [];
  const emberCount = clampCount(width, height, 46);
  for (let i = 0; i < emberCount; i++) {
    embers.push({
      x: Math.random() * width,
      y: Math.random() * height,
      v: rand(22, 66),
      r: rand(0.9, 2.4),
      a: rand(0.26, 0.74),
      ph: Math.random() * TAU,
      sway: rand(6, 22)
    });
  }
  const mist = { y: height * 0.58, h: height * 0.46, a: 0.22 };

  return {
    step(dt, t) {
      for (const p of ash) {
        p.x += (p.vx + Math.sin(t * 0.5 + p.ph) * 10) * dt;
        p.y += p.vy * dt;
        if (p.y > height + 12) { p.y = -12; p.x = Math.random() * width; }
        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;
      }
      for (const e of embers) {
        e.y -= e.v * dt;
        e.x += Math.sin(t * 0.8 + e.ph) * e.sway * dt;
        if (e.y < -16) { e.y = height + rand(0, 40); e.x = Math.random() * width; }
      }
      mist.a = 0.19 + Math.sin(t * 0.42) * 0.06;
    },
    draw(ctx) {
      /* 灰雾 */
      const g = ctx.createLinearGradient(0, mist.y - mist.h * 0.5, 0, mist.y + mist.h * 0.5);
      g.addColorStop(0, 'rgba(150,148,140,0)');
      g.addColorStop(0.5, `rgba(150,148,140,${mist.a.toFixed(3)})`);
      g.addColorStop(1, 'rgba(150,148,140,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, mist.y - mist.h * 0.5, width, mist.h);

      /* 灰雾颗粒 */
      for (const p of ash) {
        ctx.fillStyle = `rgba(198,192,178,${p.a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, TAU);
        ctx.fill();
      }
      /* 暖色灯烬 */
      for (const e of embers) {
        const gr = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.r * 5);
        gr.addColorStop(0, `rgba(240,207,136,${e.a.toFixed(3)})`);
        gr.addColorStop(1, 'rgba(240,207,136,0)');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r * 5, 0, TAU);
        ctx.fill();
      }
    }
  };
}

function clampCount(w, h, base) {
  const area = Math.max(1, w * h);
  const ref = 1440 * 900;
  return Math.max(28, Math.round(base * Math.min(1.6, area / ref)));
}

/* ============================================================
   主入口
   ============================================================ */

export function playCg(kind, opts = {}) {
  const type = kind || 'intro';
  const o = opts || {};

  /* 无 DOM 环境（如 node 冒烟）安全退化 */
  if (typeof document === 'undefined' || !document.body) {
    return Promise.resolve();
  }

  injectStyle();

  const duration = typeof o.duration === 'number'
    ? o.duration
    : (type === 'boss' ? DEFAULT_BOSS_DURATION : DEFAULT_DURATION);

  return new Promise((resolve) => {
    let settled = false;
    let rafId = 0;
    let dismissTimer = 0;
    let removeTimer = 0;
    let startedAt = 0;
    let lastT = 0;
    let running = false;

    /* ---------- 结构 ---------- */
    const overlay = document.createElement('div');
    overlay.className = 'cg-overlay';
    overlay.setAttribute('role', 'presentation');
    overlay.dataset.kind = type;

    const bg = document.createElement('div');
    bg.className = 'cg-bg';
    const bgUrl = resolveBg(type, o);
    if (bgUrl) bg.style.backgroundImage = `url("${bgUrl}")`;
    bg.style.setProperty('--cg-kb-dur', `${Math.round(duration + FADE_MS)}ms`);
    overlay.appendChild(bg);

    let portraitNode = null;
    if (o.portrait) {
      portraitNode = document.createElement('img');
      portraitNode.className = 'cg-portrait';
      portraitNode.src = o.portrait;
      portraitNode.alt = o.portraitAlt || '';
      portraitNode.draggable = false;
      overlay.appendChild(portraitNode);
    }

    const canvas = document.createElement('canvas');
    canvas.className = 'cg-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    overlay.appendChild(canvas);

    const vignette = document.createElement('div');
    vignette.className = 'cg-vignette';
    vignette.setAttribute('aria-hidden', 'true');
    overlay.appendChild(vignette);

    const cap = resolveCaption(type, o);
    const caption = document.createElement('div');
    caption.className = 'cg-caption';
    const kicker = document.createElement('div');
    kicker.className = 'cg-kicker';
    kicker.textContent = cap.kicker;
    const title = document.createElement('div');
    title.className = 'cg-title';
    title.textContent = cap.title;
    const sub = document.createElement('div');
    sub.className = 'cg-sub';
    sub.textContent = cap.sub;
    caption.appendChild(kicker);
    caption.appendChild(title);
    if (cap.sub) caption.appendChild(sub);
    overlay.appendChild(caption);

    const skip = document.createElement('div');
    skip.className = 'cg-skip';
    skip.textContent = '点击或按空格跳过';
    overlay.appendChild(skip);

    document.body.appendChild(overlay);

    /* ---------- Canvas 初始化 ---------- */
    const ctx = canvas.getContext('2d');
    let W = 0;
    let H = 0;
    let dpr = 1;
    let system = null;

    function resize() {
      W = overlay.clientWidth || window.innerWidth || 1280;
      H = overlay.clientHeight || window.innerHeight || 720;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      system = createParticleSystem(type, o, W, H);
    }

    resize();
    window.addEventListener('resize', resize);

    /* ---------- 动画循环 ---------- */
    function frame(now) {
      if (!running) return;
      if (!startedAt) startedAt = now;
      const t = (now - startedAt) / 1000;
      const dt = Math.min(0.05, lastT ? (now - lastT) / 1000 : 0.016);
      lastT = now;

      if (ctx && system) {
        ctx.clearRect(0, 0, W, H);
        system.step(dt, t);
        system.draw(ctx);
      }
      rafId = requestAnimationFrame(frame);
    }

    function startLoop() {
      if (running) return;
      running = true;
      lastT = 0;
      startedAt = 0;
      rafId = requestAnimationFrame(frame);
    }

    function stopLoop() {
      running = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    /* ---------- 清理 ---------- */
    function cleanup() {
      stopLoop();
      if (dismissTimer) { clearTimeout(dismissTimer); dismissTimer = 0; }
      if (removeTimer) { clearTimeout(removeTimer); removeTimer = 0; }
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKeyDown, true);
      overlay.removeEventListener('click', onSkip);
      overlay.removeEventListener('pointerdown', onSkip);
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    }

    function finish() {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    }

    /* ---------- 淡出 / 跳过 ---------- */
    function dismiss() {
      if (settled) return;
      if (dismissTimer) { clearTimeout(dismissTimer); dismissTimer = 0; }
      stopLoop();
      overlay.classList.remove('cg-in');
      overlay.classList.add('cg-out');
      overlay.style.pointerEvents = 'none';
      removeTimer = setTimeout(finish, FADE_MS + 40);
    }

    function onSkip(ev) {
      if (ev) {
        ev.preventDefault();
        ev.stopPropagation();
      }
      dismiss();
    }

    function onKeyDown(ev) {
      const k = ev.key;
      if (k === ' ' || k === 'Spacebar' || k === 'Space' || k === 'Escape' || k === 'Esc' || k === 'Enter') {
        ev.preventDefault();
        ev.stopPropagation();
        dismiss();
      }
    }

    overlay.addEventListener('click', onSkip);
    overlay.addEventListener('pointerdown', onSkip);
    window.addEventListener('keydown', onKeyDown, true);

    /* ---------- 启动 ---------- */
    /* 强制一次重排，保证 opacity 过渡生效 */
    void overlay.offsetWidth;
    overlay.classList.add('cg-in');
    startLoop();

    dismissTimer = setTimeout(dismiss, Math.max(0, duration));
  });
}

export default { playCg };
