// Deterministic Route 2 ONAROOM Paper Sky Card Lobby + Live Uniform Deck Bar
// patcher and standalone vanilla Three.js r128 plugin builder.

import {
  ATLAS_COLS,
  ATLAS_ROWS,
  DECK_CARD_COUNT,
  DEFAULT_ONAROOM_LOBBY_STATE,
  ONAROOM_FORMATIONS,
  ONAROOM_MOODS,
  ONAROOM_STYLES,
  OnaroomLobbyState,
  PAPER_SKY_LOBBY_CARD_FS,
  PAPER_SKY_LOBBY_CARD_VS,
  PAPER_SKY_LOBBY_SKY_FS,
  PAPER_SKY_LOBBY_SKY_VS,
} from './onaroomPaperSkyLobby';

export interface OnaroomPatchResult {
  ok: boolean;
  html: string;
  hooksMatched: number;
  hooksTotal: number;
  injectedBytes: number;
  warnings: string[];
  details: { name: string; matched: boolean }[];
}

const PSKY_CSS = `
/* === ONAROOM PAPER SKY CARD LOBBY (ROUTE 2 — HOST UNIFORM DECK BAR) === */
#psky-bar{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:34;width:min(820px,calc(100vw - 24px));background:rgba(247,243,234,.96);color:#171614;border:1px solid rgba(23,22,20,.18);box-shadow:0 12px 34px rgba(14,18,28,.22);font:500 12px/1.25 system-ui,-apple-system,sans-serif;transition:transform .22s cubic-bezier(.16,1,.3,1),opacity .2s}
#psky-bar.dark{background:rgba(15,24,42,.95);color:#f3efe6;border-color:rgba(243,239,230,.18)}
#psky-bar.collapsed{transform:translate(-50%,calc(100% - 34px))}
#psky-bar .ps-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 12px;border-bottom:1px solid rgba(127,127,127,.18)}
#psky-bar .ps-title{display:flex;align-items:center;gap:8px;font-weight:700;letter-spacing:.01em;white-space:nowrap}
#psky-bar .ps-meta{font:600 11px ui-monospace,SFMono-Regular,Menlo,monospace;opacity:.7;white-space:nowrap}
#psky-bar .ps-acts{display:flex;align-items:center;gap:6px}
#psky-bar .ps-body{padding:9px 12px 11px;display:flex;flex-direction:column;gap:8px}
#psky-bar .ps-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
#psky-bar .ps-btn{height:30px;padding:0 10px;border:1px solid rgba(127,127,127,.28);background:transparent;color:inherit;font:600 11.5px/1 system-ui,sans-serif;cursor:pointer;white-space:nowrap;transition:background .15s,color .15s}
#psky-bar .ps-btn:hover{background:rgba(127,127,127,.14)}
#psky-bar .ps-btn.on{background:#171614;color:#f7f3ea;border-color:#171614}
#psky-bar.dark .ps-btn.on{background:#f2be22;color:#141821;border-color:#f2be22}
#psky-bar .ps-sw{display:inline-block;width:9px;height:9px;margin-right:6px;vertical-align:-1px;border:1px solid rgba(0,0,0,.22)}
#psky-bar .ps-sliders{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:2px}
#psky-bar .ps-sl{display:flex;align-items:center;gap:8px;font-size:11px}
#psky-bar .ps-sl label{min-width:74px;opacity:.78;white-space:nowrap}
#psky-bar .ps-sl input{flex:1;accent-color:#e6392e;cursor:pointer}
#psky-bar .ps-sl b{min-width:34px;text-align:right;font:600 11px ui-monospace,monospace}
#psky-guest{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:33;padding:7px 14px;background:rgba(247,243,234,.94);color:#171614;border:1px solid rgba(23,22,20,.16);font:600 11.5px/1.2 system-ui,sans-serif;white-space:nowrap;box-shadow:0 8px 24px rgba(14,18,28,.16)}
#psky-guest.dark{background:rgba(15,24,42,.94);color:#f3efe6;border-color:rgba(243,239,230,.18)}
@media (max-width:600px){#psky-bar .ps-sliders{grid-template-columns:1fr}#psky-bar .ps-meta{display:none}}
`;

/**
 * Generates the self-contained vanilla Three.js r128 JavaScript module injected into ONAROOM.
 * Can be exported directly as a drop-in patch script or embedded into the patched ONAROOM HTML.
 */
export function buildOnaroomPaperSkyRuntimeJs(
  initialState: OnaroomLobbyState = DEFAULT_ONAROOM_LOBBY_STATE,
): string {
  const stylesJson = JSON.stringify(
    ONAROOM_STYLES.map((s) => ({
      id: s.id,
      l: s.shortLabel,
      ps: s.pixelScale,
      d: s.dark ? 1 : 0,
      m: ONAROOM_MOODS.findIndex((m) => m.id === s.defaultMood),
      sw: s.swatch[1],
    })),
  );
  const moodsJson = JSON.stringify(
    ONAROOM_MOODS.map((m) => ({
      l: m.label,
      c: m.colors,
    })),
  );
  const formationsJson = JSON.stringify(ONAROOM_FORMATIONS.map((f) => f.label));

  return `
/* === ONAROOM PAPER SKY CARD LOBBY (ROUTE 2 — 6 STYLES + HOST UNIFORM DECK BAR) === */
const PSKY_STYLES = ${stylesJson};
const PSKY_MOODS = ${moodsJson};
const PSKY_FORMS = ${formationsJson};
const PSKY_SKY_VS = ${JSON.stringify(PAPER_SKY_LOBBY_SKY_VS)};
const PSKY_SKY_FS = ${JSON.stringify(PAPER_SKY_LOBBY_SKY_FS)};
const PSKY_CARD_VS = ${JSON.stringify(PAPER_SKY_LOBBY_CARD_VS)};
const PSKY_CARD_FS = ${JSON.stringify(PAPER_SKY_LOBBY_CARD_FS)};

let A_psky = null;
const PSKY = {
  on: false,
  st: ${initialState.styleIndex},
  fm: ${initialState.formationIndex},
  md: ${initialState.moodIndex},
  fl: ${initialState.faceUp ? 1 : 0},
  gr: ${Math.round(initialState.grain * 100) / 100},
  wv: ${Math.round(initialState.wave * 100) / 100},
  sd: ${initialState.dealSeed},
  v: 1,
  collapsed: false,
  group: null,
  skyMesh: null,
  skyMat: null,
  cards: null,
  cardMat: null,
  atlas: null,
  curFlip: ${initialState.faceUp ? 1 : 0},
  curPoses: null,
  goalPoses: null,
  hiddenObjs: new Set(),
  lastSend: 0,
  sendTimer: 0,
  built: false,
  uiDirty: true,
};

function pskyIsHost() {
  if (!room || !selfId || !OTHERS.size) return true;
  return hubId() === selfId;
}

function pskyPacket() {
  return {
    on: PSKY.on ? 1 : 0,
    st: PSKY.st,
    fm: PSKY.fm,
    md: PSKY.md,
    fl: PSKY.fl ? 1 : 0,
    gr: Math.round(PSKY.gr * 100) / 100,
    wv: Math.round(PSKY.wv * 100) / 100,
    sd: PSKY.sd,
    v: PSKY.v,
  };
}

function pskySend(immediate, targetPeer) {
  if (!A_psky || !pskyIsHost()) return;
  const sendNow = () => {
    PSKY.lastSend = performance.now();
    A_psky.send(pskyPacket(), targetPeer ? { target: targetPeer } : undefined).catch(() => {});
  };
  if (immediate || targetPeer) {
    clearTimeout(PSKY.sendTimer);
    sendNow();
    return;
  }
  const wait = Math.max(0, 100 - (performance.now() - PSKY.lastSend));
  if (wait === 0) {
    sendNow();
  } else {
    clearTimeout(PSKY.sendTimer);
    PSKY.sendTimer = setTimeout(sendNow, wait);
  }
}

function pskyPose(slot, total, fm, sd) {
  const frac = slot / Math.max(1, total);
  const seedShift = ((sd * 1.6180339) % 1) * TAU;
  const hRand = Math.sin(slot * 12.9898 + sd * 78.233) * 43758.5453;
  const jitter = hRand - Math.floor(hRand) - 0.5;
  if (fm === 1) {
    const spread = (frac - 0.5) * Math.PI * 1.32, tier = slot % 3, r = 34 + tier * 7.5;
    return [Math.sin(spread) * r, 3.2 + tier * 3.8 + Math.cos(spread * 1.6) * 2.2, -Math.cos(spread) * r + 8, -0.14 - tier * 0.05, -spread, -spread * 0.08, 1.08];
  }
  if (fm === 2) {
    const tier = slot % 2, idxT = Math.floor(slot / 2), cnt = Math.ceil(total / 2);
    const a = (idxT / cnt) * TAU + tier * 0.12 + seedShift * 0.15, r = tier === 0 ? 31 : 42;
    return [Math.sin(a) * r, tier === 0 ? 4.4 : 11.2, -Math.cos(a) * r, -0.06, -a, 0, tier === 0 ? 1.0 : 1.15];
  }
  if (fm === 3) {
    const col = slot % 9, row = Math.floor(slot / 9);
    return [(col - 4) * 9.5 + (row % 2 ? 4.2 : 0) + jitter * 1.8, 2.6 + row * 2.4 + Math.sin(col * 0.7 + seedShift) * 1.6, -22 - row * 9.5, -0.22, (col - 4) * -0.06, jitter * 0.08, 1.05];
  }
  const a = frac * TAU + seedShift * 0.25, waveRing = Math.sin(a * 3 + seedShift) * 3.2, r = 36 + (slot % 3) * 3.5;
  return [Math.sin(a) * r, 4.2 + (slot % 3) * 2.6 + waveRing * 0.45, -Math.cos(a) * r, -0.1, -a, jitter * 0.06, 1.04];
}

function pskyBuildAtlas() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const x = c.getContext('2d');
  const cw = 1024 / ${ATLAS_COLS}, ch = 1024 / ${ATLAS_ROWS};
  x.fillStyle = '#f8f4ea'; x.fillRect(0, 0, 1024, 1024);
  const suits = [['♠', '#182032', '#2c5bc4'], ['♥', '#cf342e', '#f07167'], ['♦', '#d85c28', '#f4b342'], ['♣', '#1a6b48', '#4cb584']];
  const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  for (let i = 0; i < 55; i++) {
    const col = i % ${ATLAS_COLS}, row = Math.floor(i / ${ATLAS_COLS});
    const x0 = col * cw + 5, y0 = row * ch + 5, w = cw - 10, h = ch - 10;
    x.save();
    x.fillStyle = i === 54 ? '#1e3564' : '#fbf8f0';
    x.strokeStyle = i === 54 ? '#f2cf78' : '#242936';
    x.lineWidth = 2.5;
    x.beginPath();
    if (x.roundRect) x.roundRect(x0, y0, w, h, 10); else x.rect(x0, y0, w, h);
    x.fill(); x.stroke();
    if (i < 52) {
      const s = suits[Math.floor(i / 13)], r = ranks[i % 13];
      x.fillStyle = s[2]; x.globalAlpha = 0.15; x.fillRect(x0 + 10, y0 + h * 0.34, w - 20, h * 0.32); x.globalAlpha = 1;
      x.fillStyle = s[1]; x.font = '700 22px system-ui,sans-serif'; x.textAlign = 'left'; x.textBaseline = 'top';
      x.fillText(r, x0 + 11, y0 + 9); x.font = '700 18px system-ui,sans-serif'; x.fillText(s[0], x0 + 11, y0 + 32);
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 44px system-ui,sans-serif';
      x.fillText(s[0], x0 + w * 0.5, y0 + h * 0.52);
      x.font = '700 16px system-ui,sans-serif'; x.textAlign = 'right'; x.textBaseline = 'bottom';
      x.fillText(r, x0 + w - 11, y0 + h - 9);
    } else if (i < 54) {
      const sun = i === 52, cx = x0 + w * 0.5, cy = y0 + h * 0.46;
      x.fillStyle = sun ? '#e94f37' : '#2659b8'; x.beginPath(); x.arc(cx, cy, 26, 0, TAU); x.fill();
      x.fillStyle = sun ? '#f5c249' : '#65c4a6'; x.beginPath(); x.arc(cx, cy, 13, 0, TAU); x.fill();
      x.fillStyle = '#182032'; x.font = '700 14px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(sun ? 'SOL' : 'SKY', cx, y0 + h - 18);
    } else {
      const cx = x0 + w * 0.5, cy = y0 + h * 0.5;
      x.strokeStyle = 'rgba(245,224,170,.48)'; x.lineWidth = 1.5; x.strokeRect(x0 + 10, y0 + 10, w - 20, h - 20);
      for (let d = 14; d <= 42; d += 14) {
        x.beginPath(); x.moveTo(cx, cy - d * 1.2); x.lineTo(cx + d * 0.82, cy); x.lineTo(cx, cy + d * 1.2); x.lineTo(cx - d * 0.82, cy); x.closePath(); x.stroke();
      }
      x.fillStyle = '#f2cf78'; x.beginPath(); x.arc(cx, cy, 5, 0, TAU); x.fill();
    }
    x.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

const _psDummy = new THREE.Object3D();
function pskyEnsureBuilt() {
  if (PSKY.built) return;
  PSKY.built = true;
  PSKY.group = new THREE.Group();
  PSKY.group.visible = false;
  PSKY.atlas = pskyBuildAtlas();

  const M = PSKY_MOODS[PSKY.md] || PSKY_MOODS[0];
  PSKY.skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(M.c[0]) },
      uMid: { value: new THREE.Color(M.c[1]) },
      uHor: { value: new THREE.Color(M.c[2]) },
      uPaper: { value: new THREE.Color(M.c[3]) },
      uStyle: { value: PSKY.st },
      uGrain: { value: PSKY.gr },
      uTime: { value: 0 },
    },
    vertexShader: PSKY_SKY_VS,
    fragmentShader: PSKY_SKY_FS,
  });
  PSKY.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 18), PSKY.skyMat);
  PSKY.skyMesh.renderOrder = -2;
  PSKY.group.add(PSKY.skyMesh);

  const cardGeo = new THREE.PlaneGeometry(3.5, 4.9, 1, 4);
  const idxArr = new Float32Array(${DECK_CARD_COUNT});
  const phArr = new Float32Array(${DECK_CARD_COUNT});
  for (let i = 0; i < ${DECK_CARD_COUNT}; i++) {
    idxArr[i] = i;
    phArr[i] = (i * 0.6180339) % 1;
  }
  cardGeo.setAttribute('aCardIdx', new THREE.InstancedBufferAttribute(idxArr, 1));
  cardGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phArr, 1));

  PSKY.cardMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uAtlas: { value: PSKY.atlas },
      uStyle: { value: PSKY.st },
      uGrain: { value: PSKY.gr },
      uTime: { value: 0 },
      uWave: { value: PSKY.wv },
      uFlip: { value: PSKY.curFlip },
    },
    vertexShader: PSKY_CARD_VS,
    fragmentShader: PSKY_CARD_FS,
  });
  PSKY.cards = new THREE.InstancedMesh(cardGeo, PSKY.cardMat, ${DECK_CARD_COUNT});
  PSKY.cards.frustumCulled = false;
  PSKY.group.add(PSKY.cards);
  scene.add(PSKY.group);

  PSKY.curPoses = [];
  PSKY.goalPoses = [];
  for (let i = 0; i < ${DECK_CARD_COUNT}; i++) {
    const p = pskyPose(i, ${DECK_CARD_COUNT}, PSKY.fm, PSKY.sd);
    PSKY.curPoses.push(p.slice());
    PSKY.goalPoses.push(p.slice());
  }
  pskyApplyMatrices(1);
}

function pskyRefreshGoals() {
  if (!PSKY.built) return;
  const order = [];
  for (let i = 0; i < ${DECK_CARD_COUNT}; i++) order.push(i);
  // Deterministic Fisher-Yates shuffle from dealSeed
  let s = (PSKY.sd * 9301 + 49297) % 233280;
  for (let i = order.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    const t = order[i]; order[i] = order[j]; order[j] = t;
  }
  const idxAttr = PSKY.cards.geometry.getAttribute('aCardIdx');
  for (let i = 0; i < ${DECK_CARD_COUNT}; i++) {
    idxAttr.array[i] = order[i];
    PSKY.goalPoses[i] = pskyPose(i, ${DECK_CARD_COUNT}, PSKY.fm, PSKY.sd);
  }
  idxAttr.needsUpdate = true;
}

function pskyApplyMatrices(alpha) {
  if (!PSKY.cards || !PSKY.curPoses) return;
  let moved = false;
  for (let i = 0; i < ${DECK_CARD_COUNT}; i++) {
    const c = PSKY.curPoses[i], g = PSKY.goalPoses[i];
    for (let k = 0; k < 7; k++) {
      const d = g[k] - c[k];
      if (Math.abs(d) > 0.001) { c[k] += d * alpha; moved = true; } else { c[k] = g[k]; }
    }
    _psDummy.position.set(c[0], c[1], c[2]);
    _psDummy.rotation.set(c[3], c[4], c[5]);
    _psDummy.scale.setScalar(c[6]);
    _psDummy.updateMatrix();
    PSKY.cards.setMatrixAt(i, _psDummy.matrix);
  }
  if (moved || alpha >= 1) PSKY.cards.instanceMatrix.needsUpdate = true;
}

function pskyApplyPixelRatio() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (PSKY.on) {
    const S = PSKY_STYLES[PSKY.st] || PSKY_STYLES[0];
    renderer.setPixelRatio(Math.max(0.35, dpr * S.ps));
  } else {
    renderer.setPixelRatio(dpr * 0.8);
  }
}

function pskyRestoreWorld() {
  if (PSKY.group) PSKY.group.visible = false;
  for (const o of PSKY.hiddenObjs) o.visible = true;
  PSKY.hiddenObjs.clear();
  pskyApplyPixelRatio();
  pskyRenderUI();
}

function pskyApplyView() {
  pskyEnsureBuilt();
  PSKY.group.visible = true;
  if (scene.background === LOBBG) scene.background = null;
  KEEP.clear();
  KEEP.add(PSKY.group);
  for (const A of [me, ...OTHERS.values()]) {
    for (const o of [A.sp, A.halo, A.label, A.bubble, A.ring]) if (o) KEEP.add(o);
  }
  for (const o of scene.children) {
    if (!KEEP.has(o) && !o.isCamera && !o.isLight) {
      if (o.visible) PSKY.hiddenObjs.add(o);
      o.visible = false;
    }
  }
}

function pskySetState(patch, fromNet) {
  const wasOn = PSKY.on;
  const prevFm = PSKY.fm, prevSd = PSKY.sd, prevSt = PSKY.st;
  if ('on' in patch) PSKY.on = !!patch.on;
  if ('st' in patch) PSKY.st = clamp(Math.round(patch.st), 0, PSKY_STYLES.length - 1);
  if ('fm' in patch) PSKY.fm = clamp(Math.round(patch.fm), 0, PSKY_FORMS.length - 1);
  if ('md' in patch) PSKY.md = clamp(Math.round(patch.md), 0, PSKY_MOODS.length - 1);
  if ('fl' in patch) PSKY.fl = patch.fl ? 1 : 0;
  if ('gr' in patch) PSKY.gr = clamp(+patch.gr || 0, 0, 1);
  if ('wv' in patch) PSKY.wv = clamp(+patch.wv || 0, 0, 1);
  if ('sd' in patch) PSKY.sd = clamp(Math.round(patch.sd), 0, 999);
  if (!fromNet) PSKY.v += 1;

  if (PSKY.on) {
    pskyEnsureBuilt();
    if (prevFm !== PSKY.fm || prevSd !== PSKY.sd) pskyRefreshGoals();
    if (!wasOn || prevSt !== PSKY.st) pskyApplyPixelRatio();
    const M = PSKY_MOODS[PSKY.md] || PSKY_MOODS[0];
    PSKY.skyMat.uniforms.uTop.value.set(M.c[0]);
    PSKY.skyMat.uniforms.uMid.value.set(M.c[1]);
    PSKY.skyMat.uniforms.uHor.value.set(M.c[2]);
    PSKY.skyMat.uniforms.uPaper.value.set(M.c[3]);
    PSKY.skyMat.uniforms.uStyle.value = PSKY.st;
    PSKY.skyMat.uniforms.uGrain.value = PSKY.gr;
    PSKY.cardMat.uniforms.uStyle.value = PSKY.st;
    PSKY.cardMat.uniforms.uGrain.value = PSKY.gr;
    PSKY.cardMat.uniforms.uWave.value = PSKY.wv;
    if (!wasOn) {
      closeCard();
      tip('Paper Sky Card Lobby · ' + PSKY_STYLES[PSKY.st].l, 2600);
    }
  } else if (wasOn) {
    pskyRestoreWorld();
    tip('Returned to ONAROOM world', 2000);
  }
  PSKY.uiDirty = true;
  pskyRenderUI();
  const btn = $('psky-hud-btn');
  if (btn) btn.classList.toggle('live', PSKY.on);
}

function pskyRecv(d, peerId) {
  if (!d || typeof d !== 'object') return;
  // Enforce Host / Hub-only authority when hub is known
  const currentHub = hubId();
  if (currentHub && currentHub !== selfId && peerId !== currentHub) return;
  const v = Number.isFinite(d.v) ? d.v : 0;
  if (v < PSKY.v && PSKY.on === !!d.on) return;
  PSKY.v = Math.max(PSKY.v, v);
  pskySetState(d, true);
}

function pskyToggleHost() {
  if (!pskyIsHost()) {
    tip('Only the room host can toggle Paper Sky Lobby', 2600);
    return;
  }
  pskySetState({ on: !PSKY.on }, false);
  pskySend(true);
}

function pskyFrame(dt) {
  if (!PSKY.on || !PSKY.built) return;
  PSKY.skyMesh.position.copy(camera.position);
  PSKY.skyMat.uniforms.uTime.value = time;
  PSKY.cardMat.uniforms.uTime.value = time;
  PSKY.curFlip = lerp(PSKY.curFlip, PSKY.fl ? 1 : 0, 1 - Math.exp(-dt * 7));
  PSKY.cardMat.uniforms.uFlip.value = PSKY.curFlip;
  pskyApplyMatrices(1 - Math.exp(-dt * 6.5));
  if (PSKY.uiDirty) pskyRenderUI();
}

function pskyRenderUI() {
  const bar = $('psky-bar'), guest = $('psky-guest');
  if (!bar || !guest) return;
  const host = pskyIsHost();
  const hudBtn = $('psky-hud-btn');
  if (hudBtn) hudBtn.hidden = !host;
  if (!started || !PSKY.on) {
    bar.hidden = true;
    guest.hidden = true;
    PSKY.uiDirty = false;
    return;
  }
  const S = PSKY_STYLES[PSKY.st] || PSKY_STYLES[0];
  if (!host) {
    bar.hidden = true;
    guest.hidden = false;
    guest.className = 'ui' + (S.d ? ' dark' : '');
    guest.textContent = 'Paper Sky Lobby · ' + S.l + ' · Host Controlled';
    PSKY.uiDirty = false;
    return;
  }
  guest.hidden = true;
  bar.hidden = false;
  bar.className = 'ui' + (S.d ? ' dark' : '') + (PSKY.collapsed ? ' collapsed' : '');
  const bytes = JSON.stringify(pskyPacket()).length;
  bar.innerHTML =
    '<div class="ps-head">' +
      '<div class="ps-title"><span>Paper Sky Card Lobby</span><span class="ps-meta">' + S.l + ' · ' + bytes + ' B sync · 2 draws</span></div>' +
      '<div class="ps-acts">' +
        '<button type="button" class="ps-btn" data-ps="collapse">' + (PSKY.collapsed ? 'Show Deck Bar' : 'Hide Bar') + '</button>' +
        '<button type="button" class="ps-btn" data-ps="exit">Exit Lobby</button>' +
      '</div>' +
    '</div>' +
    '<div class="ps-body">' +
      '<div class="ps-row">' +
        PSKY_STYLES.map((st, i) => '<button type="button" class="ps-btn' + (PSKY.st === i ? ' on' : '') + '" data-ps-st="' + i + '"><span class="ps-sw" style="background:' + st.sw + '"></span>' + st.l + '</button>').join('') +
      '</div>' +
      '<div class="ps-row">' +
        PSKY_FORMS.map((fm, i) => '<button type="button" class="ps-btn' + (PSKY.fm === i ? ' on' : '') + '" data-ps-fm="' + i + '">' + fm + '</button>').join('') +
        '<button type="button" class="ps-btn' + (PSKY.fl ? ' on' : '') + '" data-ps="flip">' + (PSKY.fl ? 'Faces Up' : 'Backs Up') + '</button>' +
        '<button type="button" class="ps-btn" data-ps="deal">Deal</button>' +
        PSKY_MOODS.map((md, i) => '<button type="button" class="ps-btn' + (PSKY.md === i ? ' on' : '') + '" data-ps-md="' + i + '" title="' + md.l + '"><span class="ps-sw" style="background:' + md.c[1] + ';margin-right:0"></span></button>').join('') +
      '</div>' +
      '<div class="ps-sliders">' +
        '<div class="ps-sl"><label>Dither / Grain</label><input type="range" min="0" max="1" step="0.02" value="' + PSKY.gr + '" data-ps-sl="gr"><b>' + Math.round(PSKY.gr * 100) + '%</b></div>' +
        '<div class="ps-sl"><label>Fabric Wave</label><input type="range" min="0" max="1" step="0.02" value="' + PSKY.wv + '" data-ps-sl="wv"><b>' + Math.round(PSKY.wv * 100) + '%</b></div>' +
      '</div>' +
    '</div>';
  PSKY.uiDirty = false;
}

(function pskyBindBar() {
  const bar = $('psky-bar');
  if (!bar) return;
  bar.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn || !pskyIsHost()) return;
    e.stopPropagation();
    if (btn.dataset.ps === 'collapse') { PSKY.collapsed = !PSKY.collapsed; pskyRenderUI(); return; }
    if (btn.dataset.ps === 'exit') { pskySetState({ on: false }, false); pskySend(true); return; }
    if (btn.dataset.ps === 'flip') { pskySetState({ fl: PSKY.fl ? 0 : 1 }, false); pskySend(true); return; }
    if (btn.dataset.ps === 'deal') { pskySetState({ sd: (PSKY.sd + 1) % 999 }, false); pskySend(true); return; }
    if (btn.dataset.psSt != null) {
      const i = +btn.dataset.psSt, S = PSKY_STYLES[i];
      pskySetState({ st: i, md: S && S.m >= 0 ? S.m : PSKY.md }, false);
      pskySend(true);
      return;
    }
    if (btn.dataset.psFm != null) { pskySetState({ fm: +btn.dataset.psFm }, false); pskySend(true); return; }
    if (btn.dataset.psMd != null) { pskySetState({ md: +btn.dataset.psMd }, false); pskySend(true); return; }
  });
  bar.addEventListener('input', e => {
    const el = e.target;
    if (!el || !el.dataset.psSl || !pskyIsHost()) return;
    const k = el.dataset.psSl, v = parseFloat(el.value);
    PSKY[k] = v;
    if (PSKY.built) {
      if (k === 'gr') { PSKY.skyMat.uniforms.uGrain.value = v; PSKY.cardMat.uniforms.uGrain.value = v; }
      if (k === 'wv') { PSKY.cardMat.uniforms.uWave.value = v; }
    }
    const b = el.nextElementSibling;
    if (b) b.textContent = Math.round(v * 100) + '%';
    pskySend(false);
  });
  bar.addEventListener('change', e => {
    const el = e.target;
    if (!el || !el.dataset.psSl || !pskyIsHost()) return;
    PSKY.v += 1;
    pskySend(true);
  });
})();
/* === END ONAROOM PAPER SKY CARD LOBBY === */
`;
}

/**
 * Deterministically patches an ONAROOM v20/v21 single-file HTML string to integrate
 * the Route 2 Paper Sky Card Lobby + Live Uniform Deck Bar + Host-Synced Trystero relay.
 */
export function patchOnaroomHtml(
  sourceHtml: string,
  initialState: OnaroomLobbyState = DEFAULT_ONAROOM_LOBBY_STATE,
): OnaroomPatchResult {
  let html = sourceHtml;
  const details: { name: string; matched: boolean }[] = [];
  const warnings: string[] = [];

  const applyHook = (name: string, target: string, replacement: string) => {
    const idx = html.indexOf(target);
    if (idx === -1) {
      details.push({ name, matched: false });
      warnings.push(`Hook "${name}" anchor was not found in this HTML file.`);
      return;
    }
    html = html.slice(0, idx) + replacement + html.slice(idx + target.length);
    details.push({ name, matched: true });
  };

  // 1. Scoped Deck Bar CSS
  applyHook('Deck Bar CSS', '</style>', `${PSKY_CSS}\n</style>`);

  // 2. Deck Bar + Guest Indicator DOM Mount
  applyHook(
    'Deck Bar DOM Mount',
    '<div id="tip" aria-live="polite"></div>',
    '<div id="psky-bar" class="ui" hidden></div>\n  <div id="psky-guest" class="ui" hidden></div>\n  <div id="tip" aria-live="polite"></div>',
  );

  // 3. Add 'psky' to Trystero hub relay allow-list
  applyHook(
    'Hub Relay Channel',
    "RELAYED: new Set(['hi', 'pos', 'say', 'cam', 'sky', 'scr', 'win'])",
    "RELAYED: new Set(['hi', 'pos', 'say', 'cam', 'sky', 'scr', 'win', 'psky'])",
  );

  // 4. Register A_psky action inside connect()
  applyHook(
    'Trystero Sync Action',
    "A_scr = mk('scr'); A_win = mk('win'); A_wins = room.makeAction('wins');",
    "A_scr = mk('scr'); A_win = mk('win'); A_wins = room.makeAction('wins'); A_psky = mk('psky'); A_psky.onMessage((d, { peerId }) => pskyRecv(d, peerId));",
  );

  // 5. Sync active Paper Sky Lobby state to newly joining peers
  applyHook(
    'Late-Joiner Host Sync',
    'const snap = winSnapshot(); if (snap.length) A_wins.send(snap, { target: peerId }).catch(() => {});',
    'const snap = winSnapshot(); if (snap.length) A_wins.send(snap, { target: peerId }).catch(() => {}); if (pskyIsHost() && (PSKY.on || PSKY.v > 1)) pskySend(true, peerId);',
  );

  // 6. Full-volume lobby calling when Paper Sky Card Lobby is active
  applyHook(
    'Full-Volume Lobby Voice',
    'function voiceGain(A) { if (!VOL.prox || LOBBY) return 1;',
    'function voiceGain(A) { if (!VOL.prox || LOBBY || PSKY.on) return 1;',
  );

  // 7. Add Paper Sky toggle inside Solar Settings menu
  applyHook(
    'Solar Menu Toggle',
    "{ p: 'moon', m: '🎨', w: 'sky', act: () => { closeSolar(); skyFan(true); } },",
    "{ p: 'moon', m: '🎨', w: 'sky', act: () => { closeSolar(); skyFan(true); } },\n    { p: 'saturn', m: '🃏', w: PSKY.on ? 'exit paper sky' : 'paper sky lobby', act: () => { closeSolar(); pskyToggleHost(); }, live: () => PSKY.on },",
  );

  // 8. Add compact host quick-toggle button to #hud
  applyHook(
    'Host HUD Button',
    "const mo = orbBtn(myCol, 48, '+', 'Menu (I)', () => toggleSolar()); mo.id = 'menuorb';",
    "const psb = orbBtn('saturn', 38, '🃏', 'Paper Sky Card Lobby (P · Host)', pskyToggleHost); psb.id = 'psky-hud-btn'; psb.hidden = !pskyIsHost(); h.appendChild(psb); const mo = orbBtn(myCol, 48, '+', 'Menu (I)', () => toggleSolar()); mo.id = 'menuorb';",
  );

  // 9. Keyboard shortcut P for host toggle
  applyHook(
    'Keyboard Shortcut (P)',
    "if (k === 'v') { toggleView(); return; }",
    "if (k === 'v') { toggleView(); return; }\n  if (k === 'p') { pskyToggleHost(); return; }",
  );

  // 10. Calm flat arena bounds when Paper Sky Card Lobby is active
  applyHook(
    'Arena Movement Bounds',
    'if (LOBBY && started) { pos.y = 3.2; mv.vy = 0; mv.speed = Math.min(mv.speed, 22); mv.hop = 0; const r = Math.hypot(pos.x, pos.z); if (r > 46) { pos.x *= 46 / r; pos.z *= 46 / r; } }',
    'if ((LOBBY || PSKY.on) && started) { pos.y = 3.2; mv.vy = 0; mv.speed = Math.min(mv.speed, 22); mv.hop = 0; const r = Math.hypot(pos.x, pos.z); if (r > 46) { pos.x *= 46 / r; pos.z *= 46 / r; } }',
  );

  // 11. Angled Paper Sky Card Lobby camera framing orbs + cards
  applyHook(
    'Card Arena Camera',
    "if (LOBBY && started) { camera.position.set(pos.x, 58, pos.z + .01); camera.up.set(Math.sin(mv.yaw), 0, -Math.cos(mv.yaw)); camera.lookAt(pos.x, 0, pos.z); camera.fov = 50; camera.updateProjectionMatrix(); camera.up.set(0, 1, 0); SCALE.orb = 2.6; SCALE.label = 2.6; }",
    "if (PSKY.on && started) { const ck = 1 - Math.exp(-dt * 4.2); camT.set(pos.x * 0.45 - Math.sin(mv.yaw) * 28, 16.5, pos.z * 0.45 + Math.cos(mv.yaw) * 28); look.set(pos.x * 0.35, 5.2, pos.z * 0.35); camera.position.lerp(camT, ck); camera.lookAt(look); camera.fov = lerp(camera.fov, 54, ck); camera.updateProjectionMatrix(); SCALE.orb = 1.65; SCALE.label = 1.65; }\n  else if (LOBBY && started) { camera.position.set(pos.x, 58, pos.z + .01); camera.up.set(Math.sin(mv.yaw), 0, -Math.cos(mv.yaw)); camera.lookAt(pos.x, 0, pos.z); camera.fov = 50; camera.updateProjectionMatrix(); camera.up.set(0, 1, 0); SCALE.orb = 2.6; SCALE.label = 2.6; }",
  );

  // 12. Skip heavy birds & hidden window redraws during Paper Sky calls
  applyHook(
    'Skip Heavy World Updates',
    'sky.position.copy(camera.position); skyFrame(dt); BIRDS(); hubFrame(dt);',
    'sky.position.copy(camera.position); if (!PSKY.on) { skyFrame(dt); BIRDS(); } hubFrame(dt);',
  );

  applyHook(
    'Lobby Frame Tick',
    'winFrame(dt); cardFrame(dt); tilesFrame(dt); solFrame(dt); landFrame(dt); syncTwins(); listen(); engineFrame(); netFrame(now);',
    'if (!PSKY.on) { winFrame(dt); syncTwins(); } else { pskyFrame(dt); } cardFrame(dt); tilesFrame(dt); solFrame(dt); landFrame(dt); listen(); engineFrame(); netFrame(now);',
  );

  // 13. Scene layer swap hook
  applyHook(
    '2-Draw Scene Layer Swap',
    'if (LOBBY) lobbyView();',
    'if (PSKY.on) pskyApplyView(); else if (LOBBY) lobbyView();',
  );

  // 14. Inject Paper Sky Runtime right before loop start
  const runtimeJs = buildOnaroomPaperSkyRuntimeJs(initialState);
  applyHook(
    'Paper Sky Runtime Module',
    'requestAnimationFrame(frame);',
    `${runtimeJs}\nrequestAnimationFrame(frame);`,
  );

  const hooksMatched = details.filter((d) => d.matched).length;
  const injectedBytes = new TextEncoder().encode(PSKY_CSS + runtimeJs).length;

  return {
    ok: hooksMatched === details.length,
    html,
    hooksMatched,
    hooksTotal: details.length,
    injectedBytes,
    warnings,
    details,
  };
}
