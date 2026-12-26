/**
 * audio.js —— 锈海微灯 · 零依赖 Web Audio 场景配乐与分层打击音效引擎
 *
 * 特性：
 *  - 零外部音频文件；首次用户交互自动解锁 AudioContext 并启动待播场景配乐。
 *  - 独立 bgmBus（暖低通 + 洞穴感回声）与 sfxBus（直通主控，确保瞬态打击感干净利落）。
 *  - 9 种场景配乐：title / map (支持 1–3 幕音高变奏) / camp / shop / battle / elite / boss / boss_p2 / silent。
 *  - 分层打击/受击/格挡/破隙/二阶段音效预设，兼容原有 playSfx / toggleMute / isMuted / warmAudio。
 */

let ctx = null;
let muted = false;
let master = null;
let bgmBus = null;
let sfxBus = null;
let bgmGain = null;
let delayNode = null;
let delayFeedback = null;

let currentBgm = 'silent';
let currentBgmKey = 'silent';
let desiredBgm = null;
let desiredOpts = {};
let bgmTimer = null;
let bgmStep = 0;
let unlockBound = false;

const MASTER_VOL = 0.16;
const BGM_VOL = 0.56;
const SFX_VOL = 0.96;

function bindAutoUnlock() {
  if (unlockBound || typeof window === 'undefined') return;
  unlockBound = true;
  const unlock = () => {
    const c = getCtx();
    if (c && c.state === 'running' && desiredBgm && desiredBgm !== 'silent' && !bgmTimer) {
      startLoop(desiredBgm, desiredOpts);
    }
    if (c && c.state === 'running') {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    }
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

function getCtx() {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : MASTER_VOL;
      master.connect(ctx.destination);

      // SFX 总线：直通 master，保持锋利瞬态
      sfxBus = ctx.createGain();
      sfxBus.gain.value = SFX_VOL;
      sfxBus.connect(master);

      // BGM 总线：暖低通 + 轻微洞穴回声，营造铜版深渊氛围
      bgmBus = ctx.createGain();
      bgmBus.gain.value = BGM_VOL;

      bgmGain = ctx.createGain();
      bgmGain.gain.value = 1;

      const warmLp = ctx.createBiquadFilter();
      warmLp.type = 'lowpass';
      warmLp.frequency.value = 2350;
      warmLp.Q.value = 0.7;

      const wet = ctx.createGain();
      wet.gain.value = 0.24;
      delayNode = ctx.createDelay(1.0);
      delayNode.delayTime.value = 0.34;
      delayFeedback = ctx.createGain();
      delayFeedback.gain.value = 0.26;
      const fbFilter = ctx.createBiquadFilter();
      fbFilter.type = 'lowpass';
      fbFilter.frequency.value = 1400;

      bgmGain.connect(warmLp);
      warmLp.connect(bgmBus);
      warmLp.connect(delayNode);
      delayNode.connect(fbFilter);
      fbFilter.connect(delayFeedback);
      delayFeedback.connect(delayNode);
      fbFilter.connect(wet);
      wet.connect(bgmBus);
      bgmBus.connect(master);
    } catch (e) {
      ctx = null;
      master = null;
      bgmBus = null;
      sfxBus = null;
      bgmGain = null;
    }
  }
  if (ctx && ctx.state === 'suspended') {
    try { ctx.resume(); } catch (e) { /* 忽略自动播放策略拦截 */ }
  }
  return ctx;
}

bindAutoUnlock();

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (master && ctx) {
    try {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(muted ? 0 : MASTER_VOL, now + 0.08);
    } catch (e) {
      try { master.gain.value = muted ? 0 : MASTER_VOL; } catch (_) { /* noop */ }
    }
  }
  return muted;
}

export function getCurrentBgm() {
  return currentBgm;
}

/* --------------------- 合成原语 --------------------- */

function tone({ freq = 440, to = null, dur = 0.16, type = 'sine', gain = 0.5, delay = 0, curve = 'exp', detune = 0, bus = null }) {
  const c = getCtx();
  if (!c || muted) return;
  const dest = bus || sfxBus || master;
  if (!dest) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  if (detune) osc.detune.setValueAtTime(detune, t0);
  osc.frequency.setValueAtTime(Math.max(20, freq), t0);
  if (to != null) {
    if (curve === 'exp') osc.frequency.exponentialRampToValueAtTime(Math.max(18, to), t0 + dur);
    else osc.frequency.linearRampToValueAtTime(Math.max(18, to), t0 + dur);
  }
  const atk = Math.min(0.025, dur * 0.3);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + atk);
  g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  osc.connect(g);
  g.connect(dest);
  osc.start(t0);
  osc.stop(t0 + dur + 0.03);
}

function padTone({ freq = 146.83, dur = 2.4, type = 'triangle', gain = 0.12, lp = 900, detune = 0 }) {
  const c = getCtx();
  if (!c || muted || !bgmGain) return;
  const t0 = c.currentTime;
  const osc = c.createOscillator();
  const f = c.createBiquadFilter();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (detune) osc.detune.setValueAtTime(detune, t0);
  f.type = 'lowpass';
  f.frequency.setValueAtTime(lp, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.45, dur * 0.25));
  g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  osc.connect(f);
  f.connect(g);
  g.connect(bgmGain);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise({ dur = 0.16, gain = 0.3, delay = 0, hp = 600, lp = 6000, sweep = null, bus = null }) {
  const c = getCtx();
  if (!c || muted) return;
  const dest = bus || sfxBus || master;
  if (!dest) return;
  const t0 = c.currentTime + delay;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const hpF = c.createBiquadFilter();
  hpF.type = 'highpass';
  hpF.frequency.value = hp;
  const lpF = c.createBiquadFilter();
  lpF.type = 'lowpass';
  lpF.frequency.value = lp;
  if (sweep) {
    lpF.frequency.setValueAtTime(lp, t0);
    lpF.frequency.exponentialRampToValueAtTime(Math.max(120, sweep), t0 + dur);
  }
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  src.connect(hpF);
  hpF.connect(lpF);
  lpF.connect(g);
  g.connect(dest);
  src.start(t0);
  src.stop(t0 + dur + 0.03);
}

/* --------------------- 拟真拟音（Foley）原语 --------------------- */

let driveCurve = null;
let driveNode = null;
let driveAmount = -1;

/**
 * 软削波饱和器（暖模拟“推劲”），缓存复用，避免刺耳的 8-bit 硬削波。
 * @param {number} [amount=24]
 * @returns {WaveShaperNode|null}
 */
function makeDrive(amount = 24) {
  const c = getCtx();
  if (!c || muted) return null;
  const a = Math.max(1, amount);
  if (driveNode && driveAmount === a) return driveNode;
  try {
    const n = 1024;
    const curve = new Float32Array(n);
    const k = a;
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / (n - 1) - 1;
      curve[i] = Math.tanh(k * x) / Math.tanh(k);
    }
    driveCurve = curve;
    const shaper = c.createWaveShaper();
    shaper.curve = curve;
    shaper.oversample = '2x';
    driveNode = shaper;
    driveAmount = a;
    return shaper;
  } catch (e) {
    return null;
  }
}

/**
 * 带通噪声：空气呼啸、铁器刮擦、骨骼碎裂、干纸翻动。
 * 噪声源带自然起音 + 指数衰减，按频段做带通扫频。
 * @param {{dur?:number,freq?:number,toFreq?:number|null,q?:number,gain?:number,delay?:number}} [o]
 */
function bpNoise({ dur = 0.12, freq = 1800, toFreq = null, q = 1.1, gain = 0.3, delay = 0 } = {}) {
  const c = getCtx();
  if (!c || muted) return;
  const dest = sfxBus || master;
  if (!dest) return;
  const t0 = c.currentTime + delay;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  const atk = Math.max(1, Math.floor(len * 0.06));
  for (let i = 0; i < len; i++) {
    const env = i < atk ? i / atk : Math.pow(1 - (i - atk) / Math.max(1, len - atk), 1.7);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = Math.max(0.2, q);
  bp.frequency.setValueAtTime(Math.max(30, freq), t0);
  if (toFreq != null) {
    bp.frequency.exponentialRampToValueAtTime(Math.max(30, toFreq), t0 + dur);
  }
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0004, gain), t0 + Math.min(0.008, dur * 0.25));
  g.gain.exponentialRampToValueAtTime(0.0006, t0 + dur);
  src.connect(bp);
  bp.connect(g);
  g.connect(dest);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

/**
 * 非谐金属共鸣：正弦分音 + 错峰短指数衰减，模拟锻钢 / 熟铁 / 青铜的真实振鸣。
 * @param {number[]} freqs
 * @param {number} [dur=0.18]
 * @param {number} [gain=0.3]
 * @param {number} [delay=0]
 */
function metalPing(freqs = [1200], dur = 0.18, gain = 0.3, delay = 0) {
  const c = getCtx();
  if (!c || muted) return;
  const dest = sfxBus || master;
  if (!dest) return;
  const list = Array.isArray(freqs) ? freqs : [freqs];
  list.forEach((f, i) => {
    const d = delay + i * Math.min(0.006, dur * 0.06);
    const t0 = c.currentTime + d;
    const partialDur = dur * Math.pow(0.78, i);
    const partialGain = gain * Math.pow(0.82, i);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(Math.max(30, f), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, f * 0.995), t0 + partialDur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0003, partialGain), t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0004, t0 + partialDur);
    osc.connect(g);
    g.connect(dest);
    osc.start(t0);
    osc.stop(t0 + partialDur + 0.02);
  });
}

/**
 * 过驱低频冲击体：正弦下扫经软削波，形成厚实“闷拳”而非塑料方波。
 * @param {{freq?:number,to?:number,dur?:number,gain?:number,delay?:number,drive?:number}} [o]
 */
function subThump({ freq = 110, to = 38, dur = 0.16, gain = 0.34, delay = 0, drive = 24 } = {}) {
  const c = getCtx();
  if (!c || muted) return;
  const dest = sfxBus || master;
  if (!dest) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(Math.max(20, freq), t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(18, to), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0004, gain), t0 + Math.min(0.008, dur * 0.3));
  g.gain.exponentialRampToValueAtTime(0.0006, t0 + dur);
  osc.connect(g);
  const shaper = makeDrive(drive);
  if (shaper) {
    g.connect(shaper);
    shaper.connect(dest);
  } else {
    g.connect(dest);
  }
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function midiToFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

/* --------------------- 场景配乐编排器 --------------------- */

function drumKick(gain = 0.28, pitch = 110, end = 38, dur = 0.22) {
  tone({ freq: pitch, to: end, dur, type: 'sine', gain, bus: bgmGain });
  noise({ dur: 0.045, gain: gain * 0.25, hp: 180, lp: 1100, bus: bgmGain });
}

function drumRim(gain = 0.1) {
  noise({ dur: 0.055, gain, hp: 1200, lp: 3800, sweep: 900, bus: bgmGain });
  tone({ freq: 420, to: 210, dur: 0.05, type: 'triangle', gain: gain * 0.6, bus: bgmGain });
}

function bellNote(midi, dur = 1.1, gain = 0.09) {
  const f = midiToFreq(midi);
  tone({ freq: f, dur, type: 'sine', gain, bus: bgmGain });
  tone({ freq: f * 2, dur: dur * 0.55, type: 'triangle', gain: gain * 0.28, bus: bgmGain });
}

function pluckNote(midi, dur = 0.32, gain = 0.11, type = 'triangle') {
  tone({ freq: midiToFreq(midi), dur, type, gain, bus: bgmGain });
}

function bassPulse(midi, dur = 0.28, gain = 0.19) {
  const f = midiToFreq(midi);
  tone({ freq: f, dur, type: 'sawtooth', gain: gain * 0.45, bus: bgmGain });
  tone({ freq: f * 0.5, dur: dur * 1.1, type: 'sine', gain: gain * 0.72, bus: bgmGain });
}

const BGM_SCENES = {
  title: {
    // 古铜孤灯：68 BPM · D Dorian 稀疏铜钟与暖低音长音
    bpm: 68,
    steps: 16,
    tick(s) {
      if (s === 0) {
        padTone({ freq: midiToFreq(38), dur: 4.8, type: 'sine', gain: 0.16, lp: 420 });
        padTone({ freq: midiToFreq(50), dur: 4.6, type: 'triangle', gain: 0.08, lp: 720, detune: -5 });
        padTone({ freq: midiToFreq(57), dur: 4.2, type: 'triangle', gain: 0.06, lp: 900, detune: 5 });
        noise({ dur: 1.8, gain: 0.032, hp: 300, lp: 1200, sweep: 620, bus: bgmGain });
      }
      if (s === 8) {
        padTone({ freq: midiToFreq(43), dur: 4.6, type: 'sine', gain: 0.14, lp: 420 });
        padTone({ freq: midiToFreq(53), dur: 4.2, type: 'triangle', gain: 0.07, lp: 800, detune: 4 });
      }
      const mel = { 0: 62, 3: 69, 6: 65, 10: 64, 13: 67 };
      if (mel[s]) bellNote(mel[s], 1.5, 0.085);
    }
  },

  map: {
    // 雾林拓荒：76 BPM · 按幕数递降半音，逐层深潜更阴冷
    bpm: 76,
    steps: 16,
    tick(s, opts) {
      const actShift = opts.act === 3 ? -3 : (opts.act === 2 ? -2 : 0);
      if (s % 4 === 0) drumKick(0.16, 86, 42, 0.18);
      if (s % 8 === 6) drumRim(0.065);
      if (s === 0) padTone({ freq: midiToFreq(38 + actShift), dur: 3.4, type: 'triangle', gain: 0.1, lp: 500 });
      if (s === 8) padTone({ freq: midiToFreq(41 + actShift), dur: 3.2, type: 'triangle', gain: 0.09, lp: 520 });
      const arp = [62, 0, 65, 0, 69, 0, 64, 0, 62, 0, 60, 0, 57, 60, 62, 0];
      if (arp[s]) pluckNote(arp[s] + actShift, 0.42, 0.09, 'triangle');
      if (s === 12 && Math.random() > 0.35) bellNote(74 + actShift, 1.0, 0.055);
    }
  },

  camp: {
    // 烘骨炭房：60 BPM · 温暖和弦 + 随机余烬噼啪声
    bpm: 60,
    steps: 16,
    tick(s) {
      if (s === 0) {
        padTone({ freq: midiToFreq(50), dur: 4.5, type: 'sine', gain: 0.12, lp: 640 });
        padTone({ freq: midiToFreq(53), dur: 4.2, type: 'triangle', gain: 0.06, lp: 780, detune: -4 });
        padTone({ freq: midiToFreq(57), dur: 4.2, type: 'triangle', gain: 0.06, lp: 780, detune: 4 });
        padTone({ freq: midiToFreq(64), dur: 3.8, type: 'sine', gain: 0.04, lp: 960 });
      }
      if (s === 8) {
        padTone({ freq: midiToFreq(48), dur: 4.4, type: 'sine', gain: 0.11, lp: 620 });
        padTone({ freq: midiToFreq(55), dur: 4.0, type: 'triangle', gain: 0.055, lp: 760 });
        padTone({ freq: midiToFreq(60), dur: 3.8, type: 'sine', gain: 0.045, lp: 900 });
      }
      if (Math.random() < 0.42) {
        noise({ dur: 0.025 + Math.random() * 0.03, gain: 0.055 + Math.random() * 0.04, delay: Math.random() * 0.18, hp: 2200, lp: 6800, bus: bgmGain });
      }
      if (s === 4 || s === 12) bellNote(s === 4 ? 69 : 65, 1.8, 0.05);
    }
  },

  shop: {
    // 拾光施粥：82 BPM · 轻快 G Dorian 拨弦与铜铃
    bpm: 82,
    steps: 16,
    tick(s) {
      const bass = [43, 0, 0, 43, 46, 0, 48, 0, 43, 0, 0, 43, 50, 0, 48, 0];
      if (bass[s]) pluckNote(bass[s], 0.28, 0.12, 'triangle');
      const mel = [67, 0, 70, 72, 0, 74, 0, 70, 67, 0, 69, 0, 65, 0, 67, 0];
      if (mel[s]) bellNote(mel[s], 0.45, 0.068);
      if (s % 4 === 2) drumRim(0.05);
    }
  },

  battle: {
    // 荒瘴交锋：110 BPM · D Phrygian 紧绷鼓点与铁弦脉冲
    bpm: 110,
    steps: 16,
    tick(s) {
      if (s === 0 || s === 6 || s === 8 || s === 14) drumKick(0.26, 118, 40, 0.19);
      if (s === 4 || s === 12) drumRim(0.11);
      if (s % 2 === 1) noise({ dur: 0.035, gain: 0.038, hp: 4200, lp: 9200, bus: bgmGain });
      const bass = [38, 38, 0, 39, 38, 0, 43, 0, 38, 38, 0, 45, 43, 0, 39, 0];
      if (bass[s]) bassPulse(bass[s], 0.22, 0.17);
      const ost = [62, 0, 63, 62, 0, 65, 0, 62, 62, 0, 69, 0, 65, 63, 62, 0];
      if (ost[s]) pluckNote(ost[s], 0.18, 0.075, 'sawtooth');
      if (s === 0) padTone({ freq: midiToFreq(50), dur: 1.9, type: 'sawtooth', gain: 0.05, lp: 580 });
    }
  },

  elite: {
    // 危瘴压境：120 BPM · C# Phrygian 急促切分与铜管暗涌
    bpm: 120,
    steps: 16,
    tick(s) {
      if (s === 0 || s === 3 || s === 6 || s === 8 || s === 11 || s === 14) drumKick(0.29, 126, 38, 0.17);
      if (s === 4 || s === 12 || s === 15) drumRim(0.13);
      if (s % 2 === 1) noise({ dur: 0.03, gain: 0.048, hp: 4400, lp: 9500, bus: bgmGain });
      const bass = [37, 37, 0, 38, 37, 37, 42, 0, 37, 0, 44, 0, 43, 42, 38, 37];
      if (bass[s]) bassPulse(bass[s], 0.2, 0.19);
      const lead = { 0: 61, 3: 62, 6: 66, 8: 68, 12: 67, 14: 62 };
      if (lead[s]) bellNote(lead[s], 0.42, 0.08);
      if (s === 0 || s === 8) padTone({ freq: midiToFreq(s === 0 ? 49 : 50), dur: 1.6, type: 'sawtooth', gain: 0.068, lp: 740 });
    }
  },

  boss: {
    // 沉渊镇兽：126 BPM · C Phrygian Dominant 战鼓进行曲与哥特钟声
    bpm: 126,
    steps: 16,
    tick(s) {
      if (s === 0 || s === 2 || s === 6 || s === 8 || s === 10 || s === 14) drumKick(0.34, 134, 34, 0.2);
      if (s === 4 || s === 12) drumRim(0.15);
      if (s % 2 === 1) noise({ dur: 0.032, gain: 0.052, hp: 3800, lp: 9200, bus: bgmGain });
      const bass = [36, 36, 36, 37, 36, 36, 40, 0, 36, 36, 43, 0, 41, 40, 37, 36];
      if (bass[s]) bassPulse(bass[s], 0.19, 0.22);
      if (s === 0) {
        padTone({ freq: midiToFreq(48), dur: 1.8, type: 'sawtooth', gain: 0.085, lp: 820, detune: -5 });
        padTone({ freq: midiToFreq(55), dur: 1.8, type: 'sawtooth', gain: 0.065, lp: 820, detune: 5 });
      }
      const theme = { 0: 60, 4: 64, 6: 67, 8: 68, 12: 67, 14: 64 };
      if (theme[s]) bellNote(theme[s], 0.62, 0.095);
    }
  },

  boss_p2: {
    // 终幕狂怒：138 BPM · 双倍战鼓与急促铜钟警鸣
    bpm: 138,
    steps: 16,
    tick(s) {
      if (s % 2 === 0) drumKick(0.36, 142, 32, 0.16);
      if (s === 3 || s === 4 || s === 11 || s === 12 || s === 15) drumRim(0.16);
      noise({ dur: 0.028, gain: s % 2 === 0 ? 0.04 : 0.06, hp: 3600, lp: 9800, bus: bgmGain });
      const bass = [36, 36, 37, 36, 40, 36, 43, 41, 36, 36, 44, 43, 41, 40, 37, 36];
      bassPulse(bass[s], 0.16, 0.23);
      if (s === 0 || s === 8) {
        padTone({ freq: midiToFreq(s === 0 ? 48 : 49), dur: 1.35, type: 'sawtooth', gain: 0.1, lp: 1050, detune: -6 });
        padTone({ freq: midiToFreq(s === 0 ? 55 : 56), dur: 1.35, type: 'sawtooth', gain: 0.08, lp: 1050, detune: 6 });
      }
      const alarm = { 0: 72, 2: 73, 6: 76, 8: 72, 10: 79, 14: 76 };
      if (alarm[s]) bellNote(alarm[s], 0.36, 0.09);
    }
  }
};

function stopLoop() {
  if (bgmTimer) {
    clearInterval(bgmTimer);
    bgmTimer = null;
  }
}

function startLoop(scene, opts = {}) {
  stopLoop();
  const def = BGM_SCENES[scene];
  if (!def) {
    currentBgm = 'silent';
    currentBgmKey = 'silent';
    return;
  }
  const c = getCtx();
  currentBgm = scene;
  currentBgmKey = scene === 'map' ? `map_${opts.act || 1}` : scene;
  if (!c || c.state !== 'running') return;

  bgmStep = 0;
  const stepMs = (60 / def.bpm / 2) * 1000; // 8分音符步进
  const runTick = () => {
    if (muted || !ctx || ctx.state !== 'running') return;
    try { def.tick(bgmStep % def.steps, opts); } catch (e) { /* 配乐异常绝不阻断玩法 */ }
    bgmStep += 1;
  };
  runTick();
  bgmTimer = setInterval(runTick, stepMs);
}

/**
 * 切换背景音乐场景（同场景不重复重启）。
 * @param {'title'|'map'|'camp'|'shop'|'battle'|'elite'|'boss'|'boss_p2'|'silent'} sceneName
 * @param {{act?:number}} [opts]
 */
export function setBgmScene(sceneName, opts = {}) {
  const next = BGM_SCENES[sceneName] ? sceneName : 'silent';
  const nextKey = next === 'map' ? `map_${opts.act || 1}` : next;
  desiredBgm = next;
  desiredOpts = opts || {};

  if (next === 'silent') {
    stopLoop();
    currentBgm = 'silent';
    currentBgmKey = 'silent';
    return currentBgm;
  }

  if (currentBgmKey === nextKey && bgmTimer) return currentBgm;
  startLoop(next, desiredOpts);
  return currentBgm;
}

/* --------------------- 分层打击 / 交互音效预设 --------------------- */

const SFX = {
  click() {
    // 干羊皮纸 / 木面轻敲：短促高通噪声 + 柔和三角体，无刺耳蜂鸣
    noise({ dur: 0.022, gain: 0.1, hp: 2800, lp: 9000 });
    tone({ freq: 320, to: 140, dur: 0.05, type: 'triangle', gain: 0.22 });
  },
  draw() {
    // 档案纸干燥翻动
    bpNoise({ dur: 0.08, freq: 1800, toFreq: 3400, q: 0.9, gain: 0.2 });
    noise({ dur: 0.05, gain: 0.08, hp: 3000, lp: 9000 });
  },
  start() {
    noise({ dur: 0.32, gain: 0.28, hp: 500, lp: 3800, sweep: 1100 });
    tone({ freq: 196, to: 392, dur: 0.38, type: 'triangle', gain: 0.28 });
    tone({ freq: 587.33, dur: 0.52, type: 'sine', gain: 0.2, delay: 0.14 });
  },
  battle_start() {
    tone({ freq: 130, to: 46, dur: 0.34, type: 'sine', gain: 0.42 });
    noise({ dur: 0.14, gain: 0.32, hp: 1600, lp: 7400, sweep: 1200, delay: 0.04 });
    tone({ freq: 293.66, to: 220, dur: 0.28, type: 'sawtooth', gain: 0.16, delay: 0.05 });
  },
  wick() {
    tone({ freq: 320, to: 720, dur: 0.18, type: 'triangle', gain: 0.3 });
    noise({ dur: 0.2, gain: 0.2, hp: 900, lp: 4200, sweep: 1400 });
  },
  slash() {
    // 扫空气流 + 锻钢切片分音 + 饱和低频冲劲
    bpNoise({ dur: 0.15, freq: 2600, toFreq: 780, q: 1.3, gain: 0.34 });
    metalPing([1920, 2840, 4210], 0.095, 0.2);
    subThump({ freq: 74, to: 30, dur: 0.13, gain: 0.26, drive: 22 });
  },
  heavy_hit() {
    // 重劈气流 + 双段错峰骨裂噪声 + 深潜膜震 + 钢鸣
    bpNoise({ dur: 0.2, freq: 1900, toFreq: 420, q: 1.0, gain: 0.4 });
    bpNoise({ dur: 0.09, freq: 620, toFreq: 240, q: 1.6, gain: 0.3, delay: 0.015 });
    bpNoise({ dur: 0.1, freq: 300, toFreq: 140, q: 1.4, gain: 0.26, delay: 0.06 });
    subThump({ freq: 56, to: 24, dur: 0.26, gain: 0.44, drive: 28 });
    metalPing([1320, 2190, 3410], 0.16, 0.18, 0.02);
  },
  player_hit() {
    // 闷皮 / 骨肉撞击：饱和低频 + 砾石碎响 + 钝铁碰撞
    subThump({ freq: 94, to: 28, dur: 0.22, gain: 0.42, drive: 26 });
    noise({ dur: 0.16, gain: 0.34, hp: 140, lp: 780, sweep: 300 });
    metalPing([420, 690], 0.14, 0.14, 0.03);
  },
  block_absorb() {
    // 锻铁盾牌真实铿锵 + 清脆金属瞬态
    metalPing([540, 1210, 1980, 3150], 0.24, 0.26);
    noise({ dur: 0.04, gain: 0.2, hp: 3600, lp: 9800 });
    bpNoise({ dur: 0.06, freq: 2600, toFreq: 4200, q: 1.4, gain: 0.16 });
  },
  acid() {
    // 腐蚀嘶鸣 + 10 个错峰微气泡
    bpNoise({ dur: 0.34, freq: 1200, toFreq: 2900, q: 0.9, gain: 0.26 });
    for (let i = 0; i < 10; i++) {
      const f0 = 280 + Math.random() * 180;
      tone({
        freq: f0,
        to: f0 + 180 + Math.random() * 260,
        dur: 0.035 + Math.random() * 0.03,
        type: 'sine',
        gain: 0.1 + Math.random() * 0.08,
        delay: Math.random() * 0.3
      });
    }
  },
  guard() {
    // 厚皮铁甲支撑闷响 + 轻盾鸣
    subThump({ freq: 128, to: 54, dur: 0.2, gain: 0.34, drive: 20 });
    bpNoise({ dur: 0.14, freq: 900, toFreq: 320, q: 1.1, gain: 0.24 });
    metalPing([480, 920], 0.15, 0.16, 0.02);
  },
  burn() {
    // 暖流余烬呼啸 + 5 处随机爆裂
    bpNoise({ dur: 0.36, freq: 420, toFreq: 1100, q: 0.8, gain: 0.3 });
    for (let i = 0; i < 5; i++) {
      noise({
        dur: 0.02 + Math.random() * 0.025,
        gain: 0.1 + Math.random() * 0.09,
        hp: 2200,
        lp: 7600,
        delay: Math.random() * 0.32
      });
    }
  },
  merge() {
    // 深沉青铜钟和弦 + 低频泛音涌起
    metalPing([293.66, 440, 659.25], 0.62, 0.26);
    subThump({ freq: 96, to: 58, dur: 0.42, gain: 0.2, drive: 14 });
    tone({ freq: 146.83, dur: 0.5, type: 'sine', gain: 0.14, delay: 0.06 });
  },
  break() {
    // 石裂锐响 + 深潜下坠 + 暗青铜钟
    bpNoise({ dur: 0.16, freq: 3200, toFreq: 900, q: 1.2, gain: 0.36 });
    bpNoise({ dur: 0.12, freq: 1400, toFreq: 380, q: 1.5, gain: 0.3, delay: 0.03 });
    noise({ dur: 0.06, gain: 0.2, hp: 4200, lp: 11000, delay: 0.01 });
    subThump({ freq: 70, to: 24, dur: 0.28, gain: 0.42, drive: 26 });
    metalPing([196, 311, 587], 0.42, 0.2, 0.04);
  },
  phase2() {
    // 压抑低鸣青铜战号 + 低频隆隆噪声
    tone({ freq: 98, to: 73.42, dur: 0.95, type: 'sawtooth', gain: 0.2 });
    metalPing([146.83, 220, 293.66], 0.9, 0.22, 0.04);
    bpNoise({ dur: 0.8, freq: 220, toFreq: 110, q: 0.7, gain: 0.24 });
    subThump({ freq: 88, to: 46, dur: 0.5, gain: 0.24, drive: 16 });
  },
  heal() {
    tone({ freq: 392, dur: 0.16, type: 'sine', gain: 0.22 });
    tone({ freq: 493.88, dur: 0.2, type: 'sine', gain: 0.22, delay: 0.08 });
    tone({ freq: 659.25, dur: 0.28, type: 'triangle', gain: 0.2, delay: 0.16 });
  },
  owl() {
    tone({ freq: 300, to: 260, dur: 0.36, type: 'sine', gain: 0.28 });
    tone({ freq: 260, to: 210, dur: 0.42, type: 'sine', gain: 0.22, delay: 0.42 });
  },
  hit() {
    // 干脆闷击：饱和低频 + 低带通噪声
    subThump({ freq: 110, to: 38, dur: 0.14, gain: 0.34, drive: 24 });
    bpNoise({ dur: 0.11, freq: 620, toFreq: 260, q: 1.2, gain: 0.3 });
  },
  relic() {
    tone({ freq: 523.25, dur: 0.16, type: 'triangle', gain: 0.24 });
    tone({ freq: 659.25, dur: 0.18, type: 'triangle', gain: 0.22, delay: 0.1 });
    tone({ freq: 783.99, dur: 0.3, type: 'sine', gain: 0.2, delay: 0.2 });
  },
  victory() {
    const seq = [392, 523.25, 659.25, 783.99];
    seq.forEach((f, i) => tone({ freq: f, dur: 0.32, type: 'triangle', gain: 0.24, delay: i * 0.13 }));
    tone({ freq: 1046.5, dur: 0.56, type: 'sine', gain: 0.16, delay: 0.54 });
  },
  defeat() {
    const seq = [392, 329.63, 261.63, 196];
    seq.forEach((f, i) => tone({ freq: f, dur: 0.36, type: 'sine', gain: 0.26, delay: i * 0.16 }));
    noise({ dur: 0.65, gain: 0.16, hp: 300, lp: 1600, sweep: 420, delay: 0.5 });
  },
  upgrade() {
    tone({ freq: 587.33, to: 880, dur: 0.26, type: 'triangle', gain: 0.24 });
    tone({ freq: 880, dur: 0.26, type: 'sine', gain: 0.18, delay: 0.16 });
  }
};

/**
 * 播放一个程序化音效。
 * @param {string} name
 */
export function playSfx(name) {
  const key = String(name || '').toLowerCase();
  const fn = SFX[key];
  if (!fn) return;
  try { fn(); } catch (e) { /* 音效失败绝不阻断玩法 */ }
}

/** 预激活音频上下文（并在有待播场景时立即起播） */
export function warmAudio() {
  const c = getCtx();
  if (c && c.state === 'running' && desiredBgm && desiredBgm !== 'silent' && !bgmTimer) {
    startLoop(desiredBgm, desiredOpts);
  }
}

export default {
  isMuted,
  toggleMute,
  playSfx,
  warmAudio,
  setBgmScene,
  getCurrentBgm,
  SFX_NAMES: Object.keys(SFX),
  BGM_SCENES: Object.keys(BGM_SCENES)
};
