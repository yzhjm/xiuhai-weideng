/**
 * art.js —— 修海微灯 · 铜版蚀刻风向量插画库
 * 全部为零外链的纯 SVG 字符串；不依赖任何运行时框架，浏览器直接可用。
 * 风格：单色/双色铜版蚀刻（copperplate etching）——细密排线、描金圆环、古灯意象。
 */

const DEFS_COMMON = `
  <defs>
    <linearGradient id="ah-brass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f4e3b2"/>
      <stop offset="45%" stop-color="#cfa75a"/>
      <stop offset="100%" stop-color="#7c5a22"/>
    </linearGradient>
    <linearGradient id="ah-glass" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fdf3c9"/>
      <stop offset="60%" stop-color="#e9c56d"/>
      <stop offset="100%" stop-color="#a9762c"/>
    </linearGradient>
    <radialGradient id="ah-glow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffe9a3" stop-opacity="0.85"/>
      <stop offset="55%" stop-color="#e0a942" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#e0a942" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="ah-iron" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#6d757d"/>
      <stop offset="50%" stop-color="#3d454c"/>
      <stop offset="100%" stop-color="#191d21"/>
    </linearGradient>
    <linearGradient id="ah-rust" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#8c5a3b"/>
      <stop offset="55%" stop-color="#5b3623"/>
      <stop offset="100%" stop-color="#2c1a12"/>
    </linearGradient>
    <pattern id="ah-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
      <line x1="0" y1="0" x2="0" y2="5" stroke="#c9a86a" stroke-width="0.6" opacity="0.42"/>
    </pattern>
    <pattern id="ah-hatch-fine" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(-32)">
      <line x1="0" y1="0" x2="0" y2="3" stroke="#d8bb84" stroke-width="0.45" opacity="0.33"/>
    </pattern>
    <pattern id="ah-vine" width="12" height="12" patternUnits="userSpaceOnUse">
      <path d="M0 12 C 3 8, 3 4, 7 2 M7 12 C 9 9, 10 6, 12 5" fill="none" stroke="#7fa35a" stroke-width="0.8" opacity="0.5"/>
    </pattern>
  </defs>`;

function wrap(viewBox, inner, extraClass = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="xMidYMid meet" class="art-svg ${extraClass}" role="img">${DEFS_COMMON}${inner}</svg>`;
}

/* ===================================================================== */
/* 角色徽记 —— 星盘/古灯意象的铜版徽章（绝无人脸、绝无火柴人）             */
/* ===================================================================== */

const EMBLEMS = {};

/* ---------- 林鹤 · 守灯人：多层浑天星盘 + 粗铁防风灯剪影 ---------- */
EMBLEMS.linhe = wrap('0 0 200 200', `
  <g transform="translate(100 100)">
    <circle r="92" fill="none" stroke="url(#ah-brass)" stroke-width="1.2" opacity="0.85"/>
    <circle r="86" fill="none" stroke="#8a6a30" stroke-width="0.6" stroke-dasharray="2 5"/>
    <circle r="78" fill="url(#ah-hatch-fine)" opacity="0.5"/>
    <circle r="78" fill="none" stroke="url(#ah-brass)" stroke-width="0.9"/>

    <!-- 外层刻度环：60 分格 -->
    <g stroke="#d9bd83" stroke-width="0.7">
      ${Array.from({ length: 60 }, (_, i) => {
        const a = (i * 6 * Math.PI) / 180;
        const long = i % 5 === 0;
        const r1 = long ? 78 : 82;
        const r2 = 86;
        return `<line x1="${(Math.cos(a) * r1).toFixed(2)}" y1="${(Math.sin(a) * r1).toFixed(2)}" x2="${(Math.cos(a) * r2).toFixed(2)}" y2="${(Math.sin(a) * r2).toFixed(2)}" opacity="${long ? 0.95 : 0.45}"/>`;
      }).join('')}
    </g>

    <!-- 中间同心环 -->
    <circle r="62" fill="none" stroke="url(#ah-brass)" stroke-width="1.6"/>
    <circle r="57" fill="none" stroke="#a8843f" stroke-width="0.6" stroke-dasharray="1 4"/>
    <circle r="46" fill="none" stroke="url(#ah-brass)" stroke-width="1"/>

    <!-- 星盘指针（斜向双针） -->
    <g stroke="url(#ah-brass)" fill="none">
      <line x1="-58" y1="18" x2="58" y2="-18" stroke-width="1.2"/>
      <line x1="-30" y1="-46" x2="30" y2="46" stroke-width="0.8" opacity="0.8"/>
      <polygon points="58,-18 48,-18 52,-12" fill="#e6c985" stroke="none"/>
      <polygon points="-30,-46 -24,-40 -30,-36" fill="#e6c985" stroke="none"/>
    </g>

    <!-- 灯焰光晕 -->
    <circle cy="6" r="46" fill="url(#ah-glow)"/>

    <!-- 粗铁防风灯剪影（中央主体） -->
    <g transform="translate(0 8)">
      <!-- 提梁 -->
      <path d="M-16 -40 C -16 -62, 16 -62, 16 -40" fill="none" stroke="url(#ah-iron)" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M-16 -40 C -16 -60, 16 -60, 16 -40" fill="none" stroke="#cfd6dc" stroke-width="0.7" opacity="0.55"/>
      <!-- 顶盖 -->
      <path d="M-20 -36 L20 -36 L15 -46 L-15 -46 Z" fill="url(#ah-iron)" stroke="#0d1114" stroke-width="0.8"/>
      <path d="M-12 -46 L12 -46 L8 -53 L-8 -53 Z" fill="url(#ah-iron)" stroke="#0d1114" stroke-width="0.8"/>
      <circle cy="-57" r="4.2" fill="none" stroke="url(#ah-iron)" stroke-width="2.4"/>
      <!-- 灯室玻璃 -->
      <path d="M-18 -36 L18 -36 L22 24 L-22 24 Z" fill="url(#ah-glass)" stroke="#0d1114" stroke-width="1"/>
      <path d="M-18 -36 L18 -36 L22 24 L-22 24 Z" fill="url(#ah-hatch)" opacity="0.6"/>
      <!-- 防风铁栏 -->
      <g stroke="#1b2026" stroke-width="1.5" opacity="0.9">
        <line x1="-11" y1="-34" x2="-13" y2="22"/>
        <line x1="-4" y1="-34" x2="-5" y2="22"/>
        <line x1="4" y1="-34" x2="5" y2="22"/>
        <line x1="11" y1="-34" x2="13" y2="22"/>
      </g>
      <!-- 灯焰 -->
      <path d="M0 -28 C 9 -14, 11 2, 0 12 C -11 2, -9 -14, 0 -28 Z" fill="#fff4c2" opacity="0.96"/>
      <path d="M0 -18 C 5 -9, 6 1, 0 7 C -6 1, -5 -9, 0 -18 Z" fill="#f0b541"/>
      <path d="M0 -10 C 2.4 -5, 2.8 0, 0 3 C -2.8 0, -2.4 -5, 0 -10 Z" fill="#fffdf0"/>
      <!-- 底座 -->
      <path d="M-24 24 L24 24 L20 34 L-20 34 Z" fill="url(#ah-iron)" stroke="#0d1114" stroke-width="0.9"/>
      <path d="M-20 34 L20 34 L16 40 L-16 40 Z" fill="#242b31" stroke="#0d1114" stroke-width="0.7"/>
      <rect x="-3" y="-6" width="6" height="30" fill="#2a3138" opacity="0.75"/>
    </g>

    <!-- 四角铜钉 -->
    <g fill="url(#ah-brass)">
      <circle cx="0" cy="-86" r="3"/>
      <circle cx="0" cy="86" r="3"/>
      <circle cx="-86" cy="0" r="3"/>
      <circle cx="86" cy="0" r="3"/>
    </g>
  </g>
`, 'emblem emblem-linhe');

/* ---------- 周明微 · 测绘执灯者：象限仪 + 测绘微镜天体准星 ---------- */
EMBLEMS.zhoumingwei = wrap('0 0 200 200', `
  <g transform="translate(100 100)">
    <circle r="92" fill="none" stroke="url(#ah-brass)" stroke-width="1.1" opacity="0.8"/>
    <circle r="84" fill="url(#ah-hatch-fine)" opacity="0.45"/>
    <circle r="84" fill="none" stroke="#b4915a" stroke-width="0.8"/>

    <!-- 象限仪扇形 -->
    <path d="M0 0 L0 -80 A80 80 0 0 1 69.3 40 Z" fill="none" stroke="url(#ah-brass)" stroke-width="1.6"/>
    <path d="M0 0 L0 -70 A70 70 0 0 1 60.6 35 Z" fill="none" stroke="#a8843f" stroke-width="0.7" stroke-dasharray="3 3"/>
    <g stroke="#d9bd83" stroke-width="0.7">
      ${Array.from({ length: 19 }, (_, i) => {
        const a = (i * 5 * Math.PI) / 180;
        const long = i % 3 === 0;
        const r1 = long ? 80 : 84;
        const r2 = 88;
        return `<line x1="${(Math.cos(a) * r1).toFixed(2)}" y1="${(Math.sin(a) * r1).toFixed(2)}" x2="${(Math.cos(a) * r2).toFixed(2)}" y2="${(Math.sin(a) * r2).toFixed(2)}" opacity="${long ? 0.95 : 0.4}"/>`;
      }).join('')}
    </g>

    <!-- 十字准星 -->
    <g stroke="url(#ah-brass)" stroke-width="1">
      <line x1="-72" y1="0" x2="72" y2="0"/>
      <line x1="0" y1="-72" x2="0" y2="72"/>
      <circle r="34" fill="none" stroke-width="1.2"/>
      <circle r="22" fill="none" stroke-width="0.7" stroke-dasharray="2 4"/>
    </g>

    <!-- 测绘微镜筒身 -->
    <g transform="rotate(-38)">
      <rect x="-9" y="-64" width="18" height="88" rx="4" fill="url(#ah-iron)" stroke="#0d1114" stroke-width="1"/>
      <rect x="-11" y="-70" width="22" height="12" rx="3" fill="url(#ah-brass)" stroke="#3a2a10" stroke-width="0.8"/>
      <rect x="-11" y="18" width="22" height="10" rx="3" fill="url(#ah-brass)" stroke="#3a2a10" stroke-width="0.8"/>
      <rect x="-13" y="-52" width="26" height="6" rx="2" fill="#cfa75a" stroke="#3a2a10" stroke-width="0.6"/>
      <g stroke="#cfd6dc" stroke-width="0.6" opacity="0.5">
        <line x1="-6" y1="-36" x2="-6" y2="12"/>
        <line x1="0" y1="-36" x2="0" y2="12"/>
        <line x1="6" y1="-36" x2="6" y2="12"/>
      </g>
      <circle cy="-40" r="7" fill="url(#ah-glass)" stroke="#3a2a10" stroke-width="0.9"/>
      <circle cy="-40" r="3" fill="#fffdf0" stroke="none" opacity="0.9"/>
    </g>

    <!-- 中心灯芯点 -->
    <circle r="9" fill="url(#ah-glow)"/>
    <circle r="3.4" fill="#ffe9a3"/>
  </g>
`, 'emblem emblem-zhoumingwei');

/* ---------- 赵石头 · 拾遗者：断残刃 + 拾遗徽记 ---------- */
EMBLEMS.zhaoshitou = wrap('0 0 200 200', `
  <g transform="translate(100 100)">
    <circle r="92" fill="none" stroke="#9a9482" stroke-width="1.1" opacity="0.7"/>
    <circle r="82" fill="url(#ah-hatch-fine)" opacity="0.4"/>
    <circle r="82" fill="none" stroke="#6c6558" stroke-width="0.8"/>

    <!-- 齿轮状拾遗环 -->
    <g stroke="#8a836f" stroke-width="1">
      ${Array.from({ length: 16 }, (_, i) => {
        const a = (i * 22.5 * Math.PI) / 180;
        const r1 = 82;
        const r2 = 90;
        return `<line x1="${(Math.cos(a) * r1).toFixed(2)}" y1="${(Math.sin(a) * r1).toFixed(2)}" x2="${(Math.cos(a) * r2).toFixed(2)}" y2="${(Math.sin(a) * r2).toFixed(2)}"/>`;
      }).join('')}
    </g>

    <!-- 断残刃（斜置，刃口有崩缺） -->
    <g transform="rotate(-42)">
      <path d="M0 -76 L16 -58 L14 -40 L18 -28 L12 -10 L14 6 L-12 6 L-16 -12 L-11 -30 L-15 -44 L-13 -60 Z"
            fill="url(#ah-iron)" stroke="#0d1114" stroke-width="1"/>
      <path d="M0 -76 L16 -58 L14 -40 L18 -28 L12 -10 L14 6 L-12 6 L-16 -12 L-11 -30 L-15 -44 L-13 -60 Z"
            fill="url(#ah-hatch)" opacity="0.55"/>
      <!-- 刃脊 -->
      <line x1="0" y1="-72" x2="0" y2="4" stroke="#dfe6ec" stroke-width="0.9" opacity="0.7"/>
      <!-- 护手 -->
      <rect x="-26" y="6" width="52" height="9" rx="3" fill="url(#ah-rust)" stroke="#1c0f08" stroke-width="0.8"/>
      <!-- 握柄缠布 -->
      <rect x="-7" y="15" width="14" height="40" rx="3" fill="#4b3a2b" stroke="#1c0f08" stroke-width="0.8"/>
      <g stroke="#a88c68" stroke-width="0.9" opacity="0.75">
        <line x1="-7" y1="22" x2="7" y2="26"/>
        <line x1="-7" y1="30" x2="7" y2="34"/>
        <line x1="-7" y1="38" x2="7" y2="42"/>
        <line x1="-7" y1="46" x2="7" y2="50"/>
      </g>
      <!-- 尾环 -->
      <circle cy="60" r="7" fill="none" stroke="url(#ah-rust)" stroke-width="2.6"/>
    </g>

    <!-- 拾遗小挂件：钥匙与铜环 -->
    <g transform="translate(46 34) rotate(20)" stroke="url(#ah-brass)" fill="none" stroke-width="1.6">
      <circle r="8"/>
      <line x1="0" y1="8" x2="0" y2="30"/>
      <line x1="0" y1="22" x2="8" y2="22"/>
      <line x1="0" y1="28" x2="6" y2="28"/>
    </g>

    <!-- 灯芯微光 -->
    <circle cy="0" r="26" fill="url(#ah-glow)" opacity="0.7"/>
    <circle r="2.6" fill="#ffe9a3"/>
  </g>
`, 'emblem emblem-zhaoshitou');

let astrolabeCount = 0;

/**
 * 取角色铜版徽记 SVG。
 * @param {string} characterId 'linhe' | 'zhoumingwei' | 'zhaoshitou'
 * @returns {string} SVG 字符串
 */
export function getCharacterEmblem(characterId) {
  const key = String(characterId || '').toLowerCase();
  const svg = EMBLEMS[key] || EMBLEMS.linhe;
  astrolabeCount += 1;
  return `<div class="emblem-frame" data-emblem="${key}" data-index="${astrolabeCount}">${svg}</div>`;
}

/* ===================================================================== */
/* 敌人铜版蚀刻图 —— 5 个无位图敌人 + 锈巨像兜底                         */
/* ===================================================================== */

const ENEMY_SVGS = {};

/* ---------- 虚焰萤群 ---------- */
ENEMY_SVGS.fireflies = wrap('0 0 240 200', `
  <rect width="240" height="200" fill="#0d1014"/>
  <rect width="240" height="200" fill="url(#ah-hatch)" opacity="0.35"/>
  <circle cx="120" cy="100" r="96" fill="url(#ah-glow)" opacity="0.55"/>

  <!-- 沼塘地面线 -->
  <path d="M0 168 C 40 156, 70 174, 110 164 C 150 154, 190 172, 240 160 L240 200 L0 200 Z" fill="#141a1c"/>
  <path d="M0 168 C 40 156, 70 174, 110 164 C 150 154, 190 172, 240 160" fill="none" stroke="#4c5a3c" stroke-width="1" opacity="0.7"/>

  <!-- 芦苇 -->
  <g stroke="#3f4a33" stroke-width="1.6" fill="none">
    <path d="M22 166 C 20 130, 26 108, 20 86"/>
    <path d="M38 168 C 44 138, 40 116, 46 96"/>
    <path d="M212 162 C 214 130, 208 110, 216 90"/>
    <path d="M198 164 C 190 136, 196 118, 188 100"/>
  </g>

  <!-- 萤群光圈 -->
  ${[ [78,72,16],[112,54,10],[146,70,14],[98,96,12],[132,104,16],[66,116,11],[160,120,12],[118,138,9],[84,148,10],[172,86,9] ].map(([cx,cy,r],i)=>`
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#ah-glow)" opacity="${(0.5 + (i%3)*0.14).toFixed(2)}"/>
    <circle cx="${cx}" cy="${cy}" r="${(r*0.3).toFixed(1)}" fill="#fff6cf"/>
    <circle cx="${cx}" cy="${cy}" r="${(r*0.16).toFixed(1)}" fill="#ffffff"/>
  `).join('')}

  <!-- 几只可辨识的萤体（翼与腹节） -->
  ${[ [112,54],[146,70],[98,96] ].map(([cx,cy])=>`
    <g transform="translate(${cx} ${cy})">
      <ellipse cx="-8" cy="-6" rx="9" ry="4" fill="#e6d79a" opacity="0.55" transform="rotate(-24)"/>
      <ellipse cx="8" cy="-6" rx="9" ry="4" fill="#e6d79a" opacity="0.55" transform="rotate(24)"/>
      <ellipse cy="0" rx="3.6" ry="6.4" fill="#2c2f22" stroke="#c9c07a" stroke-width="0.5"/>
      <circle cy="7" r="2.4" fill="#fff2b0"/>
      <line x1="-3" y1="-5" x2="-7" y2="-10" stroke="#9a955f" stroke-width="0.6"/>
      <line x1="3" y1="-5" x2="7" y2="-10" stroke="#9a955f" stroke-width="0.6"/>
    </g>
  `).join('')}

  <!-- 边框 -->
  <rect x="4" y="4" width="232" height="192" fill="none" stroke="#8a6a30" stroke-width="1" opacity="0.6"/>
  <rect x="9" y="9" width="222" height="182" fill="none" stroke="#5c4620" stroke-width="0.6" opacity="0.5"/>
`, 'enemy enemy-fireflies');

/* ---------- 涉泥长脚蜥 ---------- */
ENEMY_SVGS.mud_lizard = wrap('0 0 240 200', `
  <rect width="240" height="200" fill="#0e1210"/>
  <rect width="240" height="200" fill="url(#ah-hatch-fine)" opacity="0.3"/>

  <!-- 泥沼 -->
  <path d="M0 150 C 50 140, 90 162, 130 152 C 170 142, 205 158, 240 148 L240 200 L0 200 Z" fill="#161d15"/>

  <!-- 腿（四条长脚，关节折角） -->
  <g stroke="#7c8a63" stroke-width="3.2" fill="none" stroke-linecap="round">
    <path d="M96 108 L82 128 L74 158"/>
    <path d="M136 106 L152 126 L160 156"/>
    <path d="M112 118 L98 140 L92 164"/>
    <path d="M156 114 L172 138 L178 160"/>
  </g>
  <g stroke="#39422c" stroke-width="1.2" fill="none" stroke-linecap="round">
    <path d="M96 108 L82 128 L74 158"/>
    <path d="M136 106 L152 126 L160 156"/>
    <path d="M112 118 L98 140 L92 164"/>
    <path d="M156 114 L172 138 L178 160"/>
  </g>

  <!-- 躯干 -->
  <path d="M78 96 C 88 74, 118 64, 148 70 C 176 76, 194 92, 196 106 C 198 120, 178 128, 154 128 C 126 128, 96 124, 82 114 C 74 108, 74 100, 78 96 Z"
        fill="url(#ah-hatch)" stroke="#aab57f" stroke-width="1.4"/>
  <path d="M78 96 C 88 74, 118 64, 148 70 C 176 76, 194 92, 196 106 C 198 120, 178 128, 154 128 C 126 128, 96 124, 82 114 C 74 108, 74 100, 78 96 Z"
        fill="#2a3323" opacity="0.72"/>

  <!-- 背脊棘 -->
  <g fill="#8b955f" stroke="#2c3320" stroke-width="0.7">
    <path d="M96 78 L104 62 L112 80 Z"/>
    <path d="M120 72 L130 54 L139 74 Z"/>
    <path d="M146 72 L157 55 L164 77 Z"/>
    <path d="M168 80 L180 66 L184 88 Z"/>
  </g>

  <!-- 鳞片排线 -->
  <g stroke="#93a06a" stroke-width="0.7" opacity="0.55">
    ${Array.from({ length: 8 }, (_, i) => `<path d="M${88 + i * 13} ${86 + (i % 3) * 6} q 7 6 0 12" fill="none"/>`).join('')}
    ${Array.from({ length: 6 }, (_, i) => `<path d="M${96 + i * 15} ${104 + (i % 2) * 5} q 7 6 0 12" fill="none"/>`).join('')}
  </g>

  <!-- 头（细长，无眼窝细节，仅两枚细裂眼） -->
  <path d="M196 104 C 210 100, 222 104, 226 110 C 228 114, 222 118, 212 118 C 202 118, 194 114, 192 110 Z" fill="#39442c" stroke="#aab57f" stroke-width="1.2"/>
  <line x1="212" y1="108" x2="218" y2="108" stroke="#ffe07a" stroke-width="1.6" stroke-linecap="round"/>

  <!-- 长尾 -->
  <path d="M80 112 C 56 116, 34 126, 16 140 C 34 134, 58 128, 82 124 Z" fill="#2d3624" stroke="#8b955f" stroke-width="1"/>
  <path d="M80 112 C 56 116, 34 126, 16 140" fill="none" stroke="#8b955f" stroke-width="1.2"/>

  <!-- 泥点飞溅 -->
  <g fill="#55603c" opacity="0.7">
    <circle cx="58" cy="158" r="3"/>
    <circle cx="86" cy="168" r="2.2"/>
    <circle cx="188" cy="156" r="3.4"/>
    <circle cx="206" cy="170" r="2"/>
  </g>

  <rect x="4" y="4" width="232" height="192" fill="none" stroke="#7d6a3a" stroke-width="1" opacity="0.55"/>
`, 'enemy enemy-mud-lizard');

/* ---------- 毒沼泥蛙 ---------- */
ENEMY_SVGS.swamp_frog = wrap('0 0 240 200', `
  <rect width="240" height="200" fill="#0d1210"/>
  <rect width="240" height="200" fill="url(#ah-hatch)" opacity="0.3"/>

  <!-- 水面 -->
  <path d="M0 156 C 46 148, 84 166, 124 156 C 168 146, 200 162, 240 152 L240 200 L0 200 Z" fill="#151d16"/>
  <g stroke="#3c4a34" stroke-width="0.9" opacity="0.7">
    <path d="M14 168 q 16 -5 32 0" fill="none"/>
    <path d="M176 160 q 18 -5 36 0" fill="none"/>
  </g>

  <!-- 后腿 -->
  <path d="M66 140 C 40 132, 30 148, 42 160 C 54 170, 84 166, 92 152 Z" fill="#2b3825" stroke="#93a56a" stroke-width="1.2"/>
  <path d="M174 138 C 198 130, 212 148, 198 162 C 184 172, 156 166, 148 150 Z" fill="#2b3825" stroke="#93a56a" stroke-width="1.2"/>

  <!-- 身体 -->
  <path d="M60 122 C 68 92, 104 76, 124 76 C 150 76, 184 92, 190 122 C 194 146, 156 158, 124 158 C 92 158, 56 146, 60 122 Z"
        fill="#26301f" stroke="#a4b577" stroke-width="1.4"/>
  <path d="M60 122 C 68 92, 104 76, 124 76 C 150 76, 184 92, 190 122 C 194 146, 156 158, 124 158 C 92 158, 56 146, 60 122 Z"
        fill="url(#ah-hatch)" opacity="0.5"/>

  <!-- 背部毒囊 -->
  <g fill="#40542c" stroke="#c2cd8a" stroke-width="0.8">
    <ellipse cx="104" cy="92" rx="11" ry="8"/>
    <ellipse cx="138" cy="90" rx="12" ry="8"/>
    <ellipse cx="121" cy="106" rx="13" ry="9"/>
  </g>
  <g fill="#b9d16a" opacity="0.55">
    <circle cx="104" cy="92" r="3.4"/>
    <circle cx="138" cy="90" r="3.6"/>
    <circle cx="121" cy="106" r="4"/>
  </g>

  <!-- 头部（宽扁）+ 双眼 -->
  <path d="M78 138 C 92 124, 156 124, 170 138 C 176 148, 150 154, 124 154 C 98 154, 72 148, 78 138 Z"
        fill="#1d2418" stroke="#a4b577" stroke-width="1.2"/>
  <circle cx="100" cy="112" r="10" fill="#f2f7c8" stroke="#2b3320" stroke-width="1.4"/>
  <circle cx="148" cy="112" r="10" fill="#f2f7c8" stroke="#2b3320" stroke-width="1.4"/>
  <ellipse cx="100" cy="113" rx="3.2" ry="5" fill="#161c10"/>
  <ellipse cx="148" cy="113" rx="3.2" ry="5" fill="#161c10"/>
  <circle cx="101.6" cy="110.4" r="1.2" fill="#ffffff"/>
  <circle cx="149.6" cy="110.4" r="1.2" fill="#ffffff"/>

  <!-- 口裂 -->
  <path d="M88 140 C 106 146, 142 146, 160 140" fill="none" stroke="#0b0f0a" stroke-width="2"/>
  <path d="M92 144 C 108 152, 140 152, 156 144" fill="none" stroke="#7d9a45" stroke-width="1" opacity="0.8"/>

  <!-- 毒液滴落 -->
  <g fill="#b9d16a" opacity="0.85">
    <circle cx="120" cy="172" r="2.6"/>
    <circle cx="132" cy="180" r="1.8"/>
    <circle cx="112" cy="184" r="1.6"/>
  </g>

  <rect x="4" y="4" width="232" height="192" fill="none" stroke="#7d6a3a" stroke-width="1" opacity="0.55"/>
`, 'enemy enemy-swamp-frog');

/* ---------- 活锈铁傀 ---------- */
ENEMY_SVGS.rust_golem = wrap('0 0 240 220', `
  <rect width="240" height="220" fill="#0c0e10"/>
  <rect width="240" height="220" fill="url(#ah-hatch)" opacity="0.32"/>

  <!-- 地面 -->
  <path d="M0 186 C 60 176, 96 192, 140 184 C 176 178, 210 190, 240 182 L240 220 L0 220 Z" fill="#14171a"/>

  <!-- 双腿 -->
  <g fill="url(#ah-rust)" stroke="#1a0f09" stroke-width="1.3">
    <rect x="86" y="132" width="26" height="56" rx="4"/>
    <rect x="130" y="132" width="26" height="56" rx="4"/>
    <rect x="80" y="176" width="38" height="14" rx="3"/>
    <rect x="124" y="176" width="38" height="14" rx="3"/>
  </g>

  <!-- 躯干（锈蚀铁箱） -->
  <path d="M74 78 L166 78 L176 140 L64 140 Z" fill="url(#ah-iron)" stroke="#0d1114" stroke-width="1.6"/>
  <path d="M74 78 L166 78 L176 140 L64 140 Z" fill="url(#ah-hatch)" opacity="0.55"/>

  <!-- 锈斑 -->
  <g fill="#8c5a3b" opacity="0.7">
    <path d="M84 96 C 96 90, 108 98, 100 108 C 92 116, 80 108, 84 96 Z"/>
    <path d="M140 106 C 152 100, 164 110, 156 122 C 146 130, 136 118, 140 106 Z"/>
    <path d="M104 126 C 116 120, 126 130, 118 138 L104 136 Z"/>
  </g>

  <!-- 核心熔炉窗 -->
  <rect x="106" y="96" width="28" height="28" rx="4" fill="#1a1410" stroke="#cfa75a" stroke-width="1.2"/>
  <rect x="106" y="96" width="28" height="28" rx="4" fill="url(#ah-glow)"/>
  <g stroke="#0c0e10" stroke-width="1.6">
    <line x1="113" y1="96" x2="113" y2="124"/>
    <line x1="120" y1="96" x2="120" y2="124"/>
    <line x1="127" y1="96" x2="127" y2="124"/>
  </g>
  <circle cx="120" cy="110" r="5" fill="#ffe9a3"/>

  <!-- 铆钉 -->
  <g fill="#cfa75a">
    <circle cx="82" cy="86" r="2.2"/><circle cx="158" cy="86" r="2.2"/>
    <circle cx="76" cy="132" r="2.2"/><circle cx="164" cy="132" r="2.2"/>
  </g>

  <!-- 左臂 -->
  <g fill="url(#ah-rust)" stroke="#1a0f09" stroke-width="1.3">
    <rect x="40" y="82" width="22" height="62" rx="5" transform="rotate(8 51 113)"/>
    <rect x="30" y="140" width="34" height="26" rx="5"/>
  </g>

  <!-- 右臂（垂下的铁链） -->
  <g fill="url(#ah-rust)" stroke="#1a0f09" stroke-width="1.3">
    <rect x="178" y="82" width="22" height="62" rx="5" transform="rotate(-8 189 113)"/>
    <rect x="176" y="140" width="34" height="26" rx="5"/>
  </g>
  <g fill="none" stroke="#9aa5b1" stroke-width="1.4">
    <circle cx="192" cy="172" r="5"/>
    <circle cx="192" cy="182" r="5"/>
    <circle cx="192" cy="192" r="5"/>
  </g>

  <!-- 头（低矮，仅两点火光） -->
  <path d="M104 78 L136 78 L132 54 L108 54 Z" fill="url(#ah-iron)" stroke="#0d1114" stroke-width="1.2"/>
  <line x1="112" y1="66" x2="118" y2="66" stroke="#ffe07a" stroke-width="2" stroke-linecap="round"/>
  <line x1="124" y1="66" x2="130" y2="66" stroke="#ffe07a" stroke-width="2" stroke-linecap="round"/>

  <rect x="4" y="4" width="232" height="212" fill="none" stroke="#7d6a3a" stroke-width="1" opacity="0.55"/>
`, 'enemy enemy-rust-golem');

/* ---------- 返青蚀藤 ---------- */
ENEMY_SVGS.rebloom_vine = wrap('0 0 240 220', `
  <rect width="240" height="220" fill="#0b0f0c"/>
  <rect width="240" height="220" fill="url(#ah-vine)" opacity="0.5"/>

  <!-- 基底腐泥 -->
  <path d="M0 192 C 48 182, 86 200, 128 190 C 168 182, 206 198, 240 190 L240 220 L0 220 Z" fill="#12180f"/>

  <!-- 主干藤蔓 -->
  <g fill="none" stroke-linecap="round">
    <path d="M120 196 C 116 160, 132 140, 120 112 C 110 88, 128 68, 118 40" stroke="#3f5a2a" stroke-width="9"/>
    <path d="M120 196 C 116 160, 132 140, 120 112 C 110 88, 128 68, 118 40" stroke="#8bbd5a" stroke-width="3.2"/>
    <path d="M120 196 C 116 160, 132 140, 120 112 C 110 88, 128 68, 118 40" stroke="#d8f0b0" stroke-width="1" opacity="0.6"/>
  </g>

  <!-- 分枝 -->
  <g fill="none" stroke="#6a9a45" stroke-width="4" stroke-linecap="round">
    <path d="M118 150 C 90 142, 76 156, 60 148"/>
    <path d="M126 128 C 152 122, 166 136, 182 128"/>
    <path d="M116 92 C 92 86, 80 96, 66 88"/>
    <path d="M124 76 C 148 70, 160 82, 176 74"/>
  </g>
  <g fill="none" stroke="#a7d176" stroke-width="1.4" opacity="0.8">
    <path d="M118 150 C 90 142, 76 156, 60 148"/>
    <path d="M126 128 C 152 122, 166 136, 182 128"/>
    <path d="M116 92 C 92 86, 80 96, 66 88"/>
    <path d="M124 76 C 148 70, 160 82, 176 74"/>
  </g>

  <!-- 蚀叶 -->
  <g fill="#24401c" stroke="#9fd47a" stroke-width="1">
    <path d="M60 148 C 44 138, 44 122, 58 116 C 68 128, 70 140, 60 148 Z"/>
    <path d="M182 128 C 198 118, 200 102, 186 96 C 176 108, 174 120, 182 128 Z"/>
    <path d="M66 88 C 50 78, 52 62, 66 58 C 76 70, 78 80, 66 88 Z"/>
    <path d="M176 74 C 192 66, 196 50, 182 44 C 172 56, 170 66, 176 74 Z"/>
    <path d="M118 40 C 108 26, 112 12, 122 8 C 132 20, 132 32, 118 40 Z"/>
  </g>
  <g stroke="#c8eaa0" stroke-width="0.6" opacity="0.65" fill="none">
    <path d="M60 148 C 54 138, 54 130, 58 116"/>
    <path d="M182 128 C 188 118, 190 110, 186 96"/>
    <path d="M66 88 C 60 78, 60 70, 66 58"/>
    <path d="M176 74 C 182 64, 186 56, 182 44"/>
  </g>

  <!-- 蚀孔 -->
  <g fill="#0b0f0c">
    <circle cx="70" cy="132" r="3"/>
    <circle cx="174" cy="112" r="2.6"/>
    <circle cx="80" cy="74" r="2.4"/>
  </g>

  <!-- 返青孢子 -->
  <g fill="#c7f08a" opacity="0.8">
    <circle cx="96" cy="60" r="2"/>
    <circle cx="150" cy="98" r="1.8"/>
    <circle cx="112" cy="30" r="1.6"/>
    <circle cx="196" cy="150" r="1.8"/>
  </g>

  <rect x="4" y="4" width="232" height="212" fill="none" stroke="#7d6a3a" stroke-width="1" opacity="0.55"/>
`, 'enemy enemy-rebloom-vine');

/* ---------- 镇渊古灯骸（锈巨像兜底 · Act3 Boss） ---------- */
const COLOSSUS = wrap('0 0 260 320', `
  <rect width="260" height="320" fill="#080a0c"/>
  <rect width="260" height="320" fill="url(#ah-hatch)" opacity="0.3"/>
  <circle cx="130" cy="150" r="150" fill="url(#ah-glow)" opacity="0.34"/>

  <!-- 渊底基座 -->
  <path d="M0 286 C 54 272, 96 292, 140 282 C 184 272, 220 288, 260 280 L260 320 L0 320 Z" fill="#101316"/>
  <g stroke="#39424a" stroke-width="0.9" fill="none" opacity="0.6">
    <path d="M18 298 C 62 288, 104 302, 148 294"/>
    <path d="M138 306 C 172 300, 204 310, 240 302"/>
  </g>

  <!-- 背后的巨大铜环（古灯之背光） -->
  <g transform="translate(130 138)" fill="none" stroke="url(#ah-brass)">
    <circle r="104" stroke-width="1.6" opacity="0.85"/>
    <circle r="94" stroke-width="0.8" stroke-dasharray="3 7" opacity="0.7"/>
    <circle r="80" stroke-width="1" opacity="0.6"/>
    ${Array.from({ length: 32 }, (_, i) => {
      const a = (i * 11.25 * Math.PI) / 180;
      const long = i % 4 === 0;
      const r1 = long ? 104 : 109;
      const r2 = 114;
      return `<line x1="${(Math.cos(a) * r1).toFixed(1)}" y1="${(Math.sin(a) * r1).toFixed(1)}" x2="${(Math.cos(a) * r2).toFixed(1)}" y2="${(Math.sin(a) * r2).toFixed(1)}" stroke-width="${long ? 1.1 : 0.6}" opacity="${long ? 0.9 : 0.4}"/>`;
    }).join('')}
  </g>

  <!-- 双腿（巨柱） -->
  <g fill="url(#ah-iron)" stroke="#080a0c" stroke-width="1.6">
    <path d="M92 196 L128 196 L124 286 L78 286 Z"/>
    <path d="M132 196 L168 196 L182 286 L136 286 Z"/>
  </g>
  <g fill="#20262b" stroke="#080a0c" stroke-width="1">
    <rect x="72" y="280" width="56" height="16" rx="4"/>
    <rect x="132" y="280" width="56" height="16" rx="4"/>
  </g>
  <g stroke="#565f66" stroke-width="0.8" opacity="0.55" fill="none">
    <path d="M94 210 L86 276"/><path d="M110 210 L108 276"/>
    <path d="M150 210 L148 276"/><path d="M164 210 L174 276"/>
  </g>

  <!-- 躯干 -->
  <path d="M78 104 L182 104 L194 200 L66 200 Z" fill="url(#ah-iron)" stroke="#080a0c" stroke-width="1.8"/>
  <path d="M78 104 L182 104 L194 200 L66 200 Z" fill="url(#ah-hatch)" opacity="0.6"/>

  <!-- 肋骨状铁条 -->
  <g stroke="#6d757d" stroke-width="2" fill="none" opacity="0.5">
    <path d="M84 120 C 130 132, 132 132, 178 120"/>
    <path d="M80 140 C 130 152, 132 152, 180 140"/>
    <path d="M76 160 C 130 172, 132 172, 186 160"/>
    <path d="M74 180 C 130 192, 132 192, 188 180"/>
  </g>

  <!-- 熔炉炉栅（胸口，幽光） -->
  <rect x="106" y="126" width="48" height="54" rx="5" fill="#14100c" stroke="url(#ah-brass)" stroke-width="1.3"/>
  <rect x="106" y="126" width="48" height="54" rx="5" fill="url(#ah-glow)"/>
  <g stroke="#0a0c0e" stroke-width="2.4">
    <line x1="116" y1="126" x2="116" y2="180"/>
    <line x1="130" y1="126" x2="130" y2="180"/>
    <line x1="144" y1="126" x2="144" y2="180"/>
  </g>
  <g stroke="#0a0c0e" stroke-width="2">
    <line x1="106" y1="144" x2="154" y2="144"/>
    <line x1="106" y1="162" x2="154" y2="162"/>
  </g>
  <circle cx="130" cy="153" r="8" fill="#ffe9a3"/>
  <circle cx="130" cy="153" r="3.4" fill="#fffdf0"/>

  <!-- 锈斑与裂纹 -->
  <g fill="#8c5a3b" opacity="0.72">
    <path d="M86 150 C 96 144, 104 152, 96 162 C 88 168, 80 160, 86 150 Z"/>
    <path d="M168 132 C 180 128, 188 138, 180 148 C 170 154, 164 142, 168 132 Z"/>
    <path d="M150 184 C 162 180, 170 188, 162 194 L148 192 Z"/>
  </g>
  <g stroke="#0a0c0e" stroke-width="1" fill="none" opacity="0.8">
    <path d="M92 112 L100 132 L94 148"/>
    <path d="M170 116 L162 138 L172 156"/>
  </g>

  <!-- 左肩巨甲 -->
  <path d="M52 100 C 62 84, 88 82, 96 100 C 100 118, 88 134, 68 134 C 52 134, 46 116, 52 100 Z"
        fill="url(#ah-iron)" stroke="#080a0c" stroke-width="1.6"/>
  <g fill="#cfa75a"><circle cx="66" cy="104" r="2.4"/><circle cx="82" cy="118" r="2.4"/><circle cx="62" cy="124" r="2.4"/></g>

  <!-- 右肩巨甲 -->
  <path d="M208 100 C 198 84, 172 82, 164 100 C 160 118, 172 134, 192 134 C 208 134, 214 116, 208 100 Z"
        fill="url(#ah-iron)" stroke="#080a0c" stroke-width="1.6"/>
  <g fill="#cfa75a"><circle cx="194" cy="104" r="2.4"/><circle cx="178" cy="118" r="2.4"/><circle cx="198" cy="124" r="2.4"/></g>

  <!-- 左臂 + 巨型残铁钩 -->
  <path d="M54 118 C 36 140, 32 176, 44 208 L64 204 C 54 176, 56 148, 70 130 Z" fill="url(#ah-rust)" stroke="#080a0c" stroke-width="1.4"/>
  <path d="M44 208 C 30 226, 34 252, 54 258 C 62 260, 66 250, 58 244 C 46 240, 46 224, 62 214 Z" fill="url(#ah-rust)" stroke="#080a0c" stroke-width="1.4"/>

  <!-- 右臂 + 古灯灯座（举灯） -->
  <path d="M206 118 C 224 140, 228 168, 218 192 L198 188 C 206 168, 204 148, 190 130 Z" fill="url(#ah-rust)" stroke="#080a0c" stroke-width="1.4"/>
  <g transform="translate(212 208)">
    <circle r="34" fill="url(#ah-glow)" opacity="0.8"/>
    <path d="M-14 -16 L14 -16 L18 16 L-18 16 Z" fill="url(#ah-glass)" stroke="#080a0c" stroke-width="1.2"/>
    <g stroke="#12161a" stroke-width="1.4">
      <line x1="-8" y1="-14" x2="-9" y2="14"/>
      <line x1="0" y1="-14" x2="0" y2="14"/>
      <line x1="8" y1="-14" x2="9" y2="14"/>
    </g>
    <path d="M0 -12 C 7 -4, 8 4, 0 10 C -8 4, -7 -4, 0 -12 Z" fill="#ffe9a3"/>
    <path d="M0 -4 C 3 0, 3 4, 0 7 C -3 4, -3 0, 0 -4 Z" fill="#fffdf0"/>
    <path d="M-16 -16 L16 -16 L11 -26 L-11 -26 Z" fill="url(#ah-brass)" stroke="#080a0c" stroke-width="1"/>
    <path d="M-18 16 L18 16 L14 24 L-14 24 Z" fill="url(#ah-brass)" stroke="#080a0c" stroke-width="1"/>
  </g>

  <!-- 头（低伏的铁冠，无面） -->
  <path d="M100 104 L160 104 L152 62 L108 62 Z" fill="url(#ah-iron)" stroke="#080a0c" stroke-width="1.6"/>
  <g fill="none" stroke="url(#ah-brass)" stroke-width="1.4">
    <path d="M108 62 L116 44 L124 62"/>
    <path d="M126 62 L134 40 L142 62"/>
    <path d="M144 62 L152 46 L160 62"/>
  </g>
  <g stroke="#ffe07a" stroke-width="2.6" stroke-linecap="round">
    <line x1="118" y1="84" x2="126" y2="84"/>
    <line x1="136" y1="84" x2="144" y2="84"/>
  </g>
  <circle cx="132" cy="94" r="4" fill="#ffdf8a" opacity="0.85"/>

  <!-- 缠身爬藤 -->
  <g fill="none" stroke="#4e7a34" stroke-width="4" stroke-linecap="round" opacity="0.9">
    <path d="M66 196 C 88 214, 108 200, 96 224"/>
    <path d="M170 132 C 196 128, 206 152, 186 166"/>
    <path d="M76 120 C 92 112, 104 118, 100 132"/>
  </g>
  <g fill="none" stroke="#a9d878" stroke-width="1.2" opacity="0.85">
    <path d="M66 196 C 88 214, 108 200, 96 224"/>
    <path d="M170 132 C 196 128, 206 152, 186 166"/>
    <path d="M76 120 C 92 112, 104 118, 100 132"/>
  </g>
  <g fill="#2f5220" stroke="#a9d878" stroke-width="0.8">
    <path d="M100 216 C 88 208, 88 196, 100 192 C 108 202, 110 210, 100 216 Z"/>
    <path d="M186 160 C 196 152, 200 140, 190 134 C 182 144, 180 152, 186 160 Z"/>
  </g>

  <!-- 渊底雾气 -->
  <g fill="#2b3238" opacity="0.4">
    <ellipse cx="60" cy="292" rx="52" ry="12"/>
    <ellipse cx="200" cy="296" rx="56" ry="12"/>
  </g>

  <rect x="4" y="4" width="252" height="312" fill="none" stroke="#8a6a30" stroke-width="1.1" opacity="0.6"/>
  <rect x="10" y="10" width="240" height="300" fill="none" stroke="#5c4620" stroke-width="0.6" opacity="0.5"/>
`, 'enemy enemy-rust-colossus');

ENEMY_SVGS.rust_colossus = COLOSSUS;
ENEMY_SVGS.abyss_colossus = COLOSSUS;
ENEMY_SVGS.colossus = COLOSSUS;
ENEMY_SVGS.default = wrap('0 0 240 200', `
  <rect width="240" height="200" fill="#0d1014"/>
  <rect width="240" height="200" fill="url(#ah-hatch)" opacity="0.35"/>
  <circle cx="120" cy="100" r="70" fill="url(#ah-glow)" opacity="0.5"/>
  <g fill="none" stroke="url(#ah-brass)" stroke-width="1.4">
    <circle cx="120" cy="100" r="56"/>
    <circle cx="120" cy="100" r="40" stroke-dasharray="3 6"/>
    <path d="M64 100 L176 100"/><path d="M120 44 L120 156"/>
  </g>
  <circle cx="120" cy="100" r="8" fill="#ffe9a3"/>
`, 'enemy enemy-default');

/**
 * 取敌人铜版蚀刻 SVG。
 * @param {string} svgKey 敌人 svg 键（如 'fireflies' / 'mud_lizard' / 'rust_colossus'）
 * @returns {string} SVG 字符串
 */
export function getEnemySvg(svgKey) {
  const raw = String(svgKey || '').toLowerCase();
  const alias = raw === 'false_fireflies' ? 'fireflies'
    : raw === 'firefly' ? 'fireflies'
    : raw; 
  const svg = ENEMY_SVGS[alias] || ENEMY_SVGS.default;
  return `<div class="enemy-art-inner" data-svg-key="${alias}">${svg}</div>`;
}

/**
 * 16:9 全屏横版铜版战斗场景背景（类似《杀戮尖塔》全景竞技场构图）
 * 三幕各自拥有独立地貌、透视地面、中景构筑、远山雾层与铜版排线肌理。
 * @param {number} actNum 1 / 2 / 3
 * @returns {string} SVG 字符串
 */
export function getBattleBackdropSvg(actNum) {
  const act = Math.max(1, Math.min(3, Number(actNum) || 1));

  if (act === 2) {
    // 第二幕：中瘴区 · 悬冠雨海与毒沼谷
    return `<svg class="battle-bg-svg bg-act-2" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="bg2-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#222723"/>
          <stop offset="48%" stop-color="#3e453b"/>
          <stop offset="76%" stop-color="#2f352c"/>
          <stop offset="100%" stop-color="#181c18"/>
        </linearGradient>
        <linearGradient id="bg2-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#2b312a"/>
          <stop offset="45%" stop-color="#1c211d"/>
          <stop offset="100%" stop-color="#111511"/>
        </linearGradient>
        <radialGradient id="bg2-mist" cx="50%" cy="54%" r="55%">
          <stop offset="0%" stop-color="#b6c0ac" stop-opacity="0.32"/>
          <stop offset="60%" stop-color="#6e7866" stop-opacity="0.14"/>
          <stop offset="100%" stop-color="#0c0e0c" stop-opacity="0"/>
        </radialGradient>
        <pattern id="bg2-hatch" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
          <line x1="0" y1="0" x2="0" y2="12" stroke="#0b0d0b" stroke-width="0.9" stroke-opacity="0.34"/>
        </pattern>
      </defs>
      <rect width="1280" height="720" fill="url(#bg2-sky)"/>
      <ellipse cx="640" cy="390" rx="680" ry="260" fill="url(#bg2-mist)"/>
      <!-- 远景巨冠与雨雾剪影 -->
      <path d="M0 320 L0 190 C90 210 170 150 260 195 C350 140 430 220 540 205 C640 165 730 230 850 185 C970 140 1070 215 1190 170 L1280 200 L1280 340 Z" fill="#1b1f1b" opacity="0.88"/>
      <g stroke="#2a3029" stroke-width="1.4" opacity="0.58">
        <path d="M180 180 L172 470 M205 182 L212 465 M440 202 L434 452 M860 188 L866 458 M1080 182 L1074 475"/>
      </g>
      <!-- 沼泽黑水与水平倒影排线 -->
      <rect x="0" y="420" width="1280" height="300" fill="url(#bg2-water)"/>
      <g stroke="#9ca891" stroke-width="1" opacity="0.42">
        <line x1="80" y1="448" x2="340" y2="448"/><line x1="920" y1="454" x2="1190" y2="454"/>
        <line x1="20" y1="482" x2="260" y2="482"/><line x1="980" y1="488" x2="1240" y2="488"/>
        <line x1="120" y1="528" x2="380" y2="528"/><line x1="860" y1="534" x2="1180" y2="534"/>
      </g>
      <!-- 透视木石栈道（前景作战平台） -->
      <polygon points="180,720 470,432 810,432 1100,720" fill="#332e26" stroke="#968e74" stroke-width="1.8"/>
      <polygon points="180,720 470,432 810,432 1100,720" fill="url(#bg2-hatch)"/>
      <g stroke="#a89f84" stroke-width="1.2" opacity="0.62">
        <line x1="450" y1="452" x2="830" y2="452"/>
        <line x1="422" y1="480" x2="858" y2="480"/>
        <line x1="386" y1="516" x2="894" y2="516"/>
        <line x1="340" y1="560" x2="940" y2="560"/>
        <line x1="286" y1="612" x2="994" y2="612"/>
        <line x1="224" y1="672" x2="1056" y2="672"/>
      </g>
      <!-- 两侧垂挂古木气根与毒沼芦苇 -->
      <g fill="#181c18" stroke="#7c8671" stroke-width="1.2">
        <path d="M0 0 L240 0 C220 90 165 180 120 265 C90 325 75 420 95 540 L0 610 Z"/>
        <path d="M1280 0 L1040 0 C1065 100 1110 175 1155 270 C1190 340 1205 430 1185 550 L1280 620 Z"/>
      </g>
      <g fill="none" stroke="#8f9a83" stroke-width="1.3" opacity="0.78">
        <path d="M210 0 C200 110 218 190 202 290"/>
        <path d="M268 0 C252 80 272 150 258 240"/>
        <path d="M1018 0 C1032 95 1012 180 1026 278"/>
        <path d="M960 0 C976 75 954 140 968 228"/>
        <path d="M145 530 C138 475 152 430 132 385"/>
        <path d="M172 538 C178 485 162 448 184 405"/>
        <path d="M1110 538 C1118 482 1102 440 1126 392"/>
        <path d="M1140 530 C1132 478 1148 438 1134 398"/>
      </g>
      <!-- 栈道木桩 -->
      <g fill="#1c1914" stroke="#5c5646" stroke-width="1">
        <rect x="448" y="408" width="10" height="44"/>
        <rect x="822" y="408" width="10" height="44"/>
        <rect x="374" y="468" width="14" height="62"/>
        <rect x="892" y="468" width="14" height="62"/>
        <rect x="278" y="548" width="18" height="84"/>
        <rect x="984" y="548" width="18" height="84"/>
      </g>
    </svg>`;
  }

  if (act === 3) {
    // 第三幕：深瘴区 · 返青禁渊（古帝国铁柱残殿）
    return `<svg class="battle-bg-svg bg-act-3" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="bg3-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#221c1a"/>
          <stop offset="46%" stop-color="#463832"/>
          <stop offset="72%" stop-color="#302622"/>
          <stop offset="100%" stop-color="#181311"/>
        </linearGradient>
        <radialGradient id="bg3-abyss" cx="50%" cy="46%" r="52%">
          <stop offset="0%" stop-color="#cfa080" stop-opacity="0.34"/>
          <stop offset="55%" stop-color="#85563e" stop-opacity="0.16"/>
          <stop offset="100%" stop-color="#0b0908" stop-opacity="0"/>
        </radialGradient>
        <pattern id="bg3-hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
          <line x1="0" y1="0" x2="0" y2="10" stroke="#080605" stroke-width="0.9" stroke-opacity="0.38"/>
        </pattern>
      </defs>
      <rect width="1280" height="720" fill="url(#bg3-sky)"/>
      <ellipse cx="640" cy="340" rx="580" ry="260" fill="url(#bg3-abyss)"/>
      <!-- 远处禁渊巨型拱门与古碑 -->
      <path d="M430 430 L430 175 C430 92 520 58 640 58 C760 58 850 92 850 175 L850 430 L790 430 L790 190 C790 130 725 106 640 106 C555 106 490 130 490 190 L490 430 Z" fill="#27201d" stroke="#a88d74" stroke-width="1.8" opacity="0.86"/>
      <path d="M510 430 L510 210 C510 154 568 130 640 130 C712 130 770 154 770 210 L770 430" fill="none" stroke="#856b54" stroke-width="1" stroke-dasharray="6 8" opacity="0.45"/>
      <!-- 断碑与古帝国铭纹环 -->
      <circle cx="640" cy="285" r="96" fill="none" stroke="#c9a684" stroke-width="1.3" opacity="0.52"/>
      <circle cx="640" cy="285" r="68" fill="none" stroke="#a68566" stroke-width="1" stroke-dasharray="3 6" opacity="0.5"/>
      <g stroke="#7a624c" stroke-width="1.2" opacity="0.28">
        <line x1="640" y1="168" x2="640" y2="402"/>
        <line x1="524" y1="285" x2="756" y2="285"/>
      </g>
      <!-- 透视裂石祭台地面 -->
      <polygon points="0,720 0,510 380,425 900,425 1280,510 1280,720" fill="#312924" stroke="#a68f78" stroke-width="1.8"/>
      <polygon points="0,720 0,510 380,425 900,425 1280,510 1280,720" fill="url(#bg3-hatch)"/>
      <g stroke="#b29980" stroke-width="1" opacity="0.56">
        <line x1="380" y1="425" x2="120" y2="720"/>
        <line x1="510" y1="425" x2="360" y2="720"/>
        <line x1="640" y1="425" x2="640" y2="720"/>
        <line x1="770" y1="425" x2="920" y2="720"/>
        <line x1="900" y1="425" x2="1160" y2="720"/>
        <line x1="250" y1="454" x2="1030" y2="454"/>
        <line x1="120" y1="502" x2="1160" y2="502"/>
        <line x1="0" y1="566" x2="1280" y2="566"/>
        <line x1="0" y1="644" x2="1280" y2="644"/>
      </g>
      <!-- 两侧蚀铁巨柱 -->
      <g fill="#1f1916" stroke="#9c826a" stroke-width="1.8">
        <rect x="74" y="0" width="96" height="580"/>
        <rect x="54" y="542" width="136" height="36"/>
        <rect x="1110" y="0" width="96" height="580"/>
        <rect x="1090" y="542" width="136" height="36"/>
        <rect x="242" y="40" width="58" height="456" opacity="0.9"/>
        <rect x="980" y="40" width="58" height="456" opacity="0.9"/>
      </g>
      <!-- 铁柱腐蚀裂纹与返青蚀藤 -->
      <g fill="none" stroke="#b88b68" stroke-width="1.4" opacity="0.74">
        <path d="M98 110 C138 148 112 200 150 245 C124 285 154 335 128 415"/>
        <path d="M1182 88 C1140 132 1172 195 1132 252 C1162 308 1126 368 1152 440"/>
        <path d="M268 140 C248 205 288 265 256 355"/>
        <path d="M1006 160 C1028 228 986 286 1018 370"/>
      </g>
    </svg>`;
  }

  // 第一幕：外瘴区 · 枯骨林带与残垣谷道
  return `<svg class="battle-bg-svg bg-act-1" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="bg1-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#25221d"/>
        <stop offset="46%" stop-color="#474137"/>
        <stop offset="72%" stop-color="#38332b"/>
        <stop offset="100%" stop-color="#1c1915"/>
      </linearGradient>
      <radialGradient id="bg1-mist" cx="50%" cy="48%" r="54%">
        <stop offset="0%" stop-color="#cfc6b2" stop-opacity="0.34"/>
        <stop offset="56%" stop-color="#857c6a" stop-opacity="0.14"/>
        <stop offset="100%" stop-color="#0d0b09" stop-opacity="0"/>
      </radialGradient>
      <pattern id="bg1-hatch" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(-32)">
        <line x1="0" y1="0" x2="0" y2="12" stroke="#090806" stroke-width="0.9" stroke-opacity="0.34"/>
      </pattern>
    </defs>
    <rect width="1280" height="720" fill="url(#bg1-sky)"/>
    <ellipse cx="640" cy="350" rx="640" ry="260" fill="url(#bg1-mist)"/>
    <!-- 远山谷脊 -->
    <path d="M0 390 L130 278 L250 328 L390 228 L520 315 L640 245 L775 322 L920 218 L1060 308 L1185 248 L1280 310 L1280 460 L0 460 Z" fill="#302b24" opacity="0.82"/>
    <path d="M0 422 L175 348 L340 392 L485 330 L640 378 L805 322 L980 388 L1145 338 L1280 380 L1280 470 L0 470 Z" fill="#26221c" opacity="0.94"/>
    <!-- 中景残破石拱桥与断墙 -->
    <g fill="#2a251f" stroke="#9c917c" stroke-width="1.6" opacity="0.86">
      <path d="M460 442 L460 280 L500 268 L500 442 Z"/>
      <path d="M780 442 L780 292 L822 276 L822 442 Z"/>
      <path d="M495 316 C565 258 715 258 785 316 L785 338 C715 288 565 288 495 338 Z"/>
      <rect x="330" y="348" width="90" height="92"/>
      <rect x="860" y="336" width="96" height="104"/>
    </g>
    <!-- 透视碎石战斗平台 -->
    <polygon points="0,720 0,488 400,428 880,428 1280,488 1280,720" fill="#322d26" stroke="#9e927c" stroke-width="1.8"/>
    <polygon points="0,720 0,488 400,428 880,428 1280,488 1280,720" fill="url(#bg1-hatch)"/>
    <!-- 石板透视线与裂缝 -->
    <g stroke="#afa289" stroke-width="1" opacity="0.56">
      <line x1="400" y1="428" x2="140" y2="720"/>
      <line x1="520" y1="428" x2="390" y2="720"/>
      <line x1="640" y1="428" x2="640" y2="720"/>
      <line x1="760" y1="428" x2="890" y2="720"/>
      <line x1="880" y1="428" x2="1140" y2="720"/>
      <line x1="210" y1="458" x2="1070" y2="458"/>
      <line x1="70" y1="504" x2="1210" y2="504"/>
      <line x1="0" y1="568" x2="1280" y2="568"/>
      <line x1="0" y1="644" x2="1280" y2="644"/>
    </g>
    <!-- 左侧与右侧枯骨古树框架 -->
    <g fill="#1a1713" stroke="#857964" stroke-width="1.6">
      <path d="M0 720 L0 0 L84 0 C74 110 92 210 124 300 C152 378 134 490 198 588 C218 618 228 656 264 720 Z"/>
      <path d="M1280 720 L1280 0 L1196 0 C1208 118 1188 224 1154 316 C1126 392 1144 496 1082 590 C1060 622 1052 658 1018 720 Z"/>
    </g>
    <g fill="none" stroke="#968973" stroke-width="2" stroke-linecap="round" opacity="0.85">
      <path d="M98 168 C178 148 238 118 312 64"/>
      <path d="M188 132 C226 154 274 162 328 150"/>
      <path d="M114 272 C192 248 242 252 308 220"/>
      <path d="M1182 152 C1102 134 1038 108 962 56"/>
      <path d="M1084 124 C1048 148 1002 156 946 146"/>
      <path d="M1164 264 C1084 238 1034 242 968 214"/>
    </g>
    <!-- 远林枯枝 -->
    <g stroke="#6e6453" stroke-width="1.2" opacity="0.72">
      <path d="M290 442 L286 330 M286 368 L264 338 M288 356 L310 330"/>
      <path d="M990 442 L994 318 M994 358 L1018 330 M992 346 L968 320"/>
    </g>
  </svg>`;
}

/** 牌型图标外壳（15x15 线性蚀刻风） */
const _cardKindShell = (inner) =>
  `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

/**
 * 取指定牌型的几何线稿徽记（铜版蚀刻风）
 * @param {string} kind 牌型键：atk/skill/acid/lamp/stain/curse/relic/item
 * @returns {string} 内联 SVG 字符串
 */
export function getCardKindSymbol(kind) {
  const k = String(kind || '').trim().toLowerCase();
  const shapes = {
    // 交叉刃/矛头 + 菱形柄
    atk: '<path d="M5 19 L13 5"/><path d="M19 19 L11 5"/><path d="M11 5 L12 9 L13 5 L12 8.4 Z"/><path d="M5 19 L8 18.2"/><path d="M19 19 L16 18.2"/><path d="M9.6 14.6 L14.4 14.6"/>',
    // 铆钉盾牌 + 中央纵脊
    skill: '<path d="M12 3.4 L19 6 V12.4 C19 16.4 16 19.4 12 20.6 C8 19.4 5 16.4 5 12.4 V6 Z"/><path d="M12 5.6 V18.6"/><circle cx="7.6" cy="8.2" r="0.8"/><circle cx="16.4" cy="8.2" r="0.8"/>',
    // 腐蚀水滴 + 内部气泡/高光弧
    acid: '<path d="M12 3.4 C12 3.4 18.4 10.4 18.4 14.2 A6.4 6.4 0 0 1 5.6 14.2 C5.6 10.4 12 3.4 12 3.4 Z"/><path d="M9.4 14.6 A2.6 2.6 0 0 0 12.4 16.8" opacity="0.85"/><circle cx="14.2" cy="12.6" r="1.1"/>',
    // 灯笼火焰菱形 + 四道微光
    lamp: '<path d="M12 6.4 L15 11.6 L12 17 L9 11.6 Z"/><path d="M12 8.8 V14.6"/><path d="M12 3.2 V4.8"/><path d="M12 18.8 V20.4"/><path d="M4.6 11.6 H6.4"/><path d="M17.6 11.6 H19.4"/>',
    // 锯齿裂纹荆棘 / 瘴气印记
    stain: '<path d="M12 3.2 L14 8 L19.4 7 L15.6 11 L19 15.8 L13.6 15 L12 20.8 L10 15.6 L4.8 16.6 L8.6 11.6 L4.4 7.4 L9.8 8 Z"/><path d="M12 7.6 V13.4"/><path d="M10.4 10.4 L13.6 12.4"/>',
    // 黄铜星盘环 + 内四角星
    relic: '<circle cx="12" cy="12" r="8.4"/><circle cx="12" cy="12" r="5.4"/><path d="M12 6.2 L13 11 L17.8 12 L13 13 L12 17.8 L11 13 L6.2 12 L11 11 Z"/>',
    // 塞口炼金瓶
    item: '<path d="M9.6 3.8 H14.4"/><path d="M10.4 3.8 V7.6 L7.6 11 V18.4 A2.2 2.2 0 0 0 9.8 20.6 H14.2 A2.2 2.2 0 0 0 16.4 18.4 V11 L13.6 7.6 V3.8"/><path d="M8.4 14.6 H15.6"/><circle cx="11.4" cy="16.8" r="1.1"/>',
    // 兜底：菱形符文
    default: '<path d="M12 3.4 L20.6 12 L12 20.6 L3.4 12 Z"/><path d="M12 8.4 V15.6"/>'
  };
  if (k === 'curse') return _cardKindShell(shapes.stain);
  return _cardKindShell(shapes[k] || shapes.default);
}

/**
 * 留白手牌槽位的极简黄铜印章徽记（虚点外环 + 内菱形 + 中心点）
 * @returns {string} 内联 SVG 字符串
 */
export function getBlankSlotSymbol() {
  return `<svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" aria-hidden="true">`
    + `<circle cx="16" cy="16" r="12.4" stroke-width="1" stroke-dasharray="1.6 3.2" opacity="0.62"/>`
    + `<path d="M16 8.6 L23.4 16 L16 23.4 L8.6 16 Z" stroke-width="0.9" opacity="0.42"/>`
    + `<circle cx="16" cy="16" r="1.15" fill="currentColor" stroke="none" opacity="0.72"/>`
    + `</svg>`;
}

/* ===================================================================== */
/* 蚀刻几何线稿小徽记 —— 节点 / 属性 / 阶段 / 道具                               */
/* ===================================================================== */

/** 统一线稿外壳：24 格视窗、无填充、描边 currentColor */
const _glyphShell = (size, inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

/** 兜底菱形符文 */
const _RUNE_DIAMOND = '<path d="M12 3.4 L20.6 12 L12 20.6 L3.4 12 Z"/><path d="M12 8.4 V15.6"/>';

const NODE_GLYPHS = {
  // 起点：古旧防风提灯
  start: '<path d="M8.6 7.4 H15.4 L14.2 4.8 H9.8 Z"/><path d="M9.8 4.8 C9.8 2.8 14.2 2.8 14.2 4.8"/><path d="M8.6 7.4 V15.4 L10.2 17.6 H13.8 L15.4 15.4 V7.4"/><path d="M12 9.4 C13.4 11 13.4 13 12 14.4 C10.6 13 10.6 11 12 9.4 Z"/><path d="M7.4 17.6 H16.6 L15.8 20.4 H8.2 Z"/>',
  // 战斗：交叉双刃
  battle: '<path d="M4.6 19.4 L15.6 5.4"/><path d="M19.4 19.4 L8.4 5.4"/><path d="M8.4 5.4 L9.8 8.2 L11 5.4"/><path d="M15.6 5.4 L14.2 8.2 L13 5.4"/><path d="M8.4 14.8 H15.6"/><path d="M4.6 19.4 L7.4 18.2"/><path d="M19.4 19.4 L16.6 18.2"/>',
  // 精英：带角冠冕 / 颅冠
  elite: '<path d="M6 9.6 L4.4 4.6 L8.6 7.2 L12 3.8 L15.4 7.2 L19.6 4.6 L18 9.6 Z"/><path d="M6.4 9.6 V13.4 C6.4 16.8 9 19.6 12 20.4 C15 19.6 17.6 16.8 17.6 13.4 V9.6"/><circle cx="10" cy="13.4" r="0.9"/><circle cx="14" cy="13.4" r="0.9"/><path d="M10.4 17 L12 18.4 L13.6 17"/>',
  // 事件：四角罗盘星
  event: '<path d="M12 3.2 L13.8 10.2 L20.8 12 L13.8 13.8 L12 20.8 L10.2 13.8 L3.2 12 L10.2 10.2 Z"/><circle cx="12" cy="12" r="1.6"/>',
  // 营地：交叠木柴上的暖焰
  camp: '<path d="M12 4.6 C12 4.6 16.6 9.4 16.6 13.6 A4.6 4.6 0 0 1 7.4 13.6 C7.4 9.4 12 4.6 12 4.6 Z"/><path d="M12 10.4 C13.6 12 13.4 14.2 12 15.6 C10.6 14.2 10.4 12 12 10.4 Z"/><path d="M4.4 19.6 L19.6 17.2"/><path d="M4.4 17.2 L19.6 19.6"/>',
  // 商摊：均衡黄铜天平
  shop: '<path d="M12 4.6 V19.4"/><path d="M7.4 19.4 H16.6"/><path d="M4.6 7.6 H19.4"/><path d="M4.6 7.6 L2.6 12.4 H6.6 Z"/><path d="M19.4 7.6 L17.4 12.4 H21.4 Z"/><circle cx="12" cy="4.6" r="1.3"/>',
  // 首领：加冕深渊之眼 / 獠牙冠
  boss: '<path d="M12 3.4 L14.6 8.2 L19.6 6.4 L18.2 11.2 L18.6 13"/><path d="M4.6 13 L5 11.2 L3.6 6.4 L8.6 8.2 L12 3.4"/><path d="M4.6 13 C7.4 16.4 9.6 18.6 12 18.6 C14.4 18.6 16.6 16.4 19.4 13 Z"/><circle cx="12" cy="13.8" r="1.9"/><path d="M8.4 20.6 L9.6 18.2"/><path d="M15.6 20.6 L14.4 18.2"/>',
  // 兜底：菱形符文
  default: _RUNE_DIAMOND
};

/**
 * 节点类型线稿徽记（20x20 蚀刻几何）
 * @param {string} type start/battle/elite/event/camp/shop/boss
 * @returns {string}
 */
export function getNodeSymbol(type) {
  const k = String(type || '').trim().toLowerCase();
  return _glyphShell(20, NODE_GLYPHS[k] || NODE_GLYPHS.default);
}

const STAT_GLYPHS = {
  // 生命：心形
  hp: '<path d="M12 20 C12 20 4.2 15.2 4.2 9.8 A4 4 0 0 1 12 7.6 A4 4 0 0 1 19.8 9.8 C19.8 15.2 12 20 12 20 Z"/>',
  // 铜钱：六边孔方 + 中心点
  yuan: '<path d="M12 3.6 L19.2 7.8 V16.2 L12 20.4 L4.8 16.2 V7.8 Z"/><circle cx="12" cy="12" r="1.7"/>',
  // 灰烬：晶菱形
  ash: '<path d="M12 3.4 L17.4 9.6 L12 20.6 L6.6 9.6 Z"/><path d="M6.6 9.6 H17.4"/><path d="M12 3.4 V20.6"/>',
  // 瘴：裂眼
  curse: '<path d="M3.6 12 C6.4 7.6 9.2 6.4 12 6.4 C14.8 6.4 17.6 7.6 20.4 12 C17.6 16.4 14.8 17.6 12 17.6 C9.2 17.6 6.4 16.4 3.6 12 Z"/><circle cx="12" cy="12" r="2.4"/><path d="M12 6.4 L10.4 10 L13.4 13 L11.6 17.6"/>',
  // 护体：盾
  block: '<path d="M12 3.6 L19 6.4 V12.4 C19 16.6 16 19.6 12 20.6 C8 19.6 5 16.6 5 12.4 V6.4 Z"/>',
  // 灯油：油滴
  oil: '<path d="M12 3.6 C12 3.6 18 10.4 18 14 A6 6 0 0 1 6 14 C6 10.4 12 3.6 12 3.6 Z"/><path d="M9.4 14.6 A2.6 2.6 0 0 0 12.2 16.8"/>',
  // 光：焰菱形 + 光芒
  light: '<path d="M12 7.4 L15.2 12 L12 16.6 L8.8 12 Z"/><path d="M12 3.2 V5"/><path d="M12 19 V20.8"/><path d="M4.4 12 H6.2"/><path d="M17.8 12 H19.6"/><path d="M6.6 6.6 L8 8"/><path d="M16 16 L17.4 17.4"/>',
  // 相：三孔同心环
  phase: '<circle cx="12" cy="12" r="8.4"/><circle cx="12" cy="12" r="4.4"/><circle cx="12" cy="6" r="1"/><circle cx="6.8" cy="15.6" r="1"/><circle cx="17.2" cy="15.6" r="1"/>',
  // 兜底：小圆
  default: '<circle cx="12" cy="12" r="7.4"/>'
};

/**
 * 属性线稿徽记（14x14 蚀刻几何）
 * @param {string} key hp/yuan/ash/curse/block/oil/light/phase
 * @returns {string}
 */
export function getStatSymbol(key) {
  const k = String(key || '').trim().toLowerCase();
  return _glyphShell(14, STAT_GLYPHS[k] || STAT_GLYPHS.default);
}

const PHASE_GLYPHS = {
  // 酸雨：腐蚀水滴 + 内泡
  acid: '<path d="M12 3.4 C12 3.4 18.2 10.2 18.2 14 A6.2 6.2 0 0 1 5.8 14 C5.8 10.2 12 3.4 12 3.4 Z"/><circle cx="14" cy="12.8" r="1.2"/><circle cx="9.6" cy="15.4" r="0.9"/>',
  // 铁潮：锯齿刃 / 獠牙
  iron: '<path d="M4.6 17.6 L19.4 6.4 L16 12.4 L18.6 13.4 L14.6 15.6 L16.4 17.6 Z"/><path d="M5.4 17.6 L8.6 13.8 L10.4 15.6 L12.4 11.8"/>',
  // 土：多面石六边盾
  earth: '<path d="M12 3.6 L19 7.6 V14 L12 20.4 L5 14 V7.6 Z"/><path d="M5 7.6 L12 10.8 L19 7.6"/><path d="M12 10.8 V20.4"/>',
  // 焰：层叠炉焰
  flame: '<path d="M12 3.2 C12 3.2 17.6 8.6 17.6 13.4 A5.6 5.6 0 0 1 6.4 13.4 C6.4 8.6 12 3.2 12 3.2 Z"/><path d="M12 8.6 C14.4 11 14 14.4 12 16.2 C10 14.4 9.6 11 12 8.6 Z"/><path d="M12 13.2 V16.4"/>',
  // 风：旋刃
  wind: '<path d="M3.6 8.4 H14.4 A3.2 3.2 0 1 0 11.2 5.2"/><path d="M3.6 12.6 H18.4"/><path d="M3.6 16.8 H13.4 A3 3 0 1 1 10.4 19.8"/>',
  // 感：菌丝之眼 / 网络
  sense: '<circle cx="12" cy="12" r="3.4"/><path d="M12 8.6 V4.4"/><path d="M15.2 13.6 L19 15.8"/><path d="M8.8 13.6 L5 15.8"/><path d="M4.4 6.6 L7.4 8.8"/><path d="M19.6 6.6 L16.6 8.8"/>',
  // 幻：月牙雾眼
  phantom: '<path d="M4.4 12 C4.4 7.8 8.4 4.6 13 4.6 C15.4 4.6 17.6 5.6 19 7.2 C16.6 7.6 14.8 9.6 14.8 12 C14.8 14.4 16.6 16.4 19 16.8 C17.6 18.4 15.4 19.4 13 19.4 C8.4 19.4 4.4 16.2 4.4 12 Z"/><circle cx="9.4" cy="12" r="1.4"/>',
  // 锈：裂藤铁轮
  rust: '<circle cx="12" cy="12" r="7.6"/><circle cx="12" cy="12" r="2.6"/><path d="M12 4.4 V9.4"/><path d="M19.6 12 H14.6"/><path d="M12 14.6 V19.6"/><path d="M4.4 12 H9.4"/><path d="M16.8 7.2 L13.8 10.2"/><path d="M7.2 16.8 L10.2 13.8"/>',
  // 兜底：菱形符文
  default: _RUNE_DIAMOND
};

/**
 * 天候 / 阶段线稿徽记（20x20 蚀刻几何）
 * @param {string} phaseId acid/iron/earth/flame/wind/sense/phantom/rust
 * @returns {string}
 */
export function getPhaseSymbol(phaseId) {
  const k = String(phaseId || '').trim().toLowerCase();
  return _glyphShell(20, PHASE_GLYPHS[k] || PHASE_GLYPHS.default);
}

/** 黄铜星徽（道具兜底） */
const _BRASS_STAR = '<path d="M12 3.2 L14.4 9.6 L21.2 10 L15.8 14 L17.6 20.6 L12 16.8 L6.4 20.6 L8.2 14 L2.8 10 L9.6 9.6 Z"/>';

const ITEM_GLYPHS = {
  /* ---------- 消耗品 ---------- */
  // 静音瓶：塞口暗瓶
  mute_vial: '<path d="M9.8 3.6 H14.2"/><path d="M10.6 3.6 V7.2 L8 10.6 V18.2 A2.2 2.2 0 0 0 10.2 20.4 H13.8 A2.2 2.2 0 0 0 16 18.2 V10.6 L13.4 7.2 V3.6"/><path d="M8.6 14.4 H15.4"/>',
  // 酸爆瓶：圆烧瓶 + 溅射
  acid_bomb: '<circle cx="11.4" cy="14.6" r="5.6"/><path d="M9.6 9.2 V5.6 H13.2 V9.2"/><path d="M17.4 4.6 L19.6 6.8"/><path d="M18.6 9.4 H21"/><circle cx="10.4" cy="14" r="1.2"/>',
  // 肝膏：陶罐
  liver_paste: '<path d="M7.4 8.4 H16.6 L15.6 19.8 A1.6 1.6 0 0 1 14 21.2 H10 A1.6 1.6 0 0 1 8.4 19.8 Z"/><path d="M6.4 8.4 H17.6"/><path d="M9.4 12.6 H14.6"/><path d="M9.8 16 H14.2"/>',
  // 蜡管：密封筒管
  wax_tube: '<path d="M7.6 6.6 H16.4 V19.4 H7.6 Z"/><path d="M7.6 9.6 H16.4"/><path d="M7.6 16.4 H16.4"/><circle cx="12" cy="13" r="1.4"/>',
  // 苔粉：叶 + 研钵
  moss_powder: '<path d="M12 3.6 C15.6 5.4 17 8.6 16 12 C12.6 12.6 9.8 10.4 9.6 7.4 C9.6 5.8 10.6 4.4 12 3.6 Z"/><path d="M5.6 13.4 H18.4 C18.4 17.6 15.6 20.6 12 20.6 C8.4 20.6 5.6 17.6 5.6 13.4 Z"/><path d="M12 12 V16.4"/>',
  // 白玉瓶：细颈玉瓶
  white_jade_vial: '<path d="M10.4 3.4 H13.6 V6.4 L16.6 10.4 C17.6 11.8 18 13 18 14.6 A6 6 0 0 1 6 14.6 C6 13 6.4 11.8 7.4 10.4 L10.4 6.4 Z"/><path d="M7.6 14.4 H16.4"/>',

  /* ---------- 遗物 ---------- */
  // 铁灯芯：灯芯 + 铁环
  iron_wick: '<circle cx="12" cy="13.4" r="6.4"/><path d="M12 7 V4.4"/><path d="M12 10 C13.8 12 13.6 14.6 12 16.4 C10.4 14.6 10.2 12 12 10 Z"/>',
  // 猎犬哨：骨笛
  hound_whistle: '<path d="M4.6 15.4 L17.6 6.4"/><circle cx="17.6" cy="6.4" r="2.4"/><circle cx="5.4" cy="19" r="2"/><path d="M10.4 9.4 L12 12.6"/><path d="M13.6 7.2 L15.4 10.2"/>',
  // 鸮镜：椭圆骨镜
  owl_mirror: '<ellipse cx="12" cy="12" rx="7.4" ry="8.6"/><circle cx="9.6" cy="11" r="1.7"/><circle cx="14.4" cy="11" r="1.7"/><path d="M12 11.6 V13.4"/><path d="M12 16.4 V18.6"/>',
  // 鱼契：鱼鳞印
  fish_pact: '<path d="M3.6 12 C6.4 7.4 9.6 6.6 12 6.6 C15 6.6 18 8.4 20.4 12 C18 15.6 15 17.4 12 17.4 C9.6 17.4 6.4 16.6 3.6 12 Z"/><path d="M8.6 9.4 C10.4 12 10.4 12 8.6 14.6"/><path d="M12.4 8.4 C14.2 11.4 14.2 12.6 12.4 15.6"/><circle cx="17.2" cy="11.4" r="0.9"/>',
  // 苔面具：呼吸面罩
  moss_mask: '<path d="M5.4 8.6 C5.4 5.6 8 4.2 12 4.2 C16 4.2 18.6 5.6 18.6 8.6 V13 C18.6 17 15.6 20 12 20 C8.4 20 5.4 17 5.4 13 Z"/><circle cx="9.4" cy="10.8" r="1.6"/><circle cx="14.6" cy="10.8" r="1.6"/><path d="M12 12.6 V15.6"/><path d="M9.4 16.8 H14.6"/>',
  // 废灯芯：扭丝灯芯
  scrap_wick: '<path d="M7.4 20 C7.4 15.4 16.6 14.6 16.6 10 C16.6 6.6 13.4 5.4 12 3.4"/><path d="M11.4 18.6 C11.4 15.4 17.6 14.4 17.6 10"/><circle cx="12" cy="3.2" r="1.2"/>',
  // 倒钩锚：带倒钩锚
  barbed_anchor: '<circle cx="12" cy="5" r="2"/><path d="M12 7 V20.4"/><path d="M7.4 10.6 H16.6"/><path d="M5.4 15.4 C5.4 18.6 8.4 20.6 12 20.6 C15.6 20.6 18.6 18.6 18.6 15.4"/><path d="M5.4 15.4 L8.4 17"/><path d="M18.6 15.4 L15.6 17"/>',
  // 晶镜：六棱棱镜
  crystal_mirror: '<path d="M12 3.4 L19 8.4 L16.4 19.4 H7.6 L5 8.4 Z"/><path d="M5 8.4 H19"/><path d="M12 3.4 V19.4"/><path d="M8.6 8.4 L10.4 19.4"/><path d="M15.4 8.4 L13.6 19.4"/>',
  // 影叩：门环
  shadow_knocker: '<path d="M7.4 3.6 H16.6 V9.4 H7.4 Z"/><circle cx="12" cy="14.6" r="5.6"/><circle cx="12" cy="9.4" r="1.4"/><path d="M12 9.4 V11.4"/>',
  // 守灰印：方形灰印
  ash_keeper_seal: '<path d="M4.6 5.4 H19.4 V18.6 H4.6 Z"/><path d="M7.6 8.4 H16.4 V15.6 H7.6 Z"/><circle cx="12" cy="12" r="1.8"/>',
  // 魂蜡匣：蜡封遗物匣
  soul_wax_box: '<path d="M4.6 9.4 H19.4 V19.4 H4.6 Z"/><path d="M4.6 9.4 L7.4 5.4 H16.6 L19.4 9.4"/><path d="M12 9.4 V19.4"/><circle cx="12" cy="13.4" r="1.8"/>',
  // 帝国炉：齿轮 + 白焰
  empire_furnace: '<circle cx="12" cy="14.4" r="4.6"/><path d="M12 9.8 V7"/><path d="M16 11.6 L18.2 10"/><path d="M8 11.6 L5.8 10"/><path d="M12 12.6 C14.4 14.4 14 17.6 12 19.2 C10 17.6 9.6 14.4 12 12.6 Z"/><path d="M12 3.2 L13.5 5.2 H10.5 Z"/>',

  /* ---------- 兜底：黄铜星徽 ---------- */
  default: _BRASS_STAR
};

/**
 * 道具（消耗品 / 遗物）线稿徽记（16x16 蚀刻几何）
 * @param {string} id 道具 id
 * @returns {string}
 */
export function getItemSymbol(id) {
  const k = String(id || '').trim().toLowerCase();
  return _glyphShell(16, ITEM_GLYPHS[k] || ITEM_GLYPHS.default);
}

/** 所有已注册的敌人 svg 键 */
export const ENEMY_SVG_KEYS = Object.keys(ENEMY_SVGS);

/** 所有已注册的角色徽记键 */
export const EMBLEM_KEYS = Object.keys(EMBLEMS);

/** 汇总导出的 svg 表（只读副本） */
export const ART_SVGS = Object.freeze({
  emblems: { ...EMBLEMS },
  enemies: { ...ENEMY_SVGS }
});

export default {
  ART_SVGS,
  EMBLEM_KEYS,
  ENEMY_SVG_KEYS,
  getCharacterEmblem,
  getEnemySvg,
  getBattleBackdropSvg,
  getCardKindSymbol,
  getBlankSlotSymbol,
  getNodeSymbol,
  getStatSymbol,
  getPhaseSymbol,
  getItemSymbol
};
