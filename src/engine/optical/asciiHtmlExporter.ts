// Multi-Runtime Room Compiler: Manifests any Room Recipe into a standalone, zero-dependency,
// single-file HTML ASCII Micro-World (< 15 KB) with a purpose-built ~50-line 2D Perceptual
// Cell-Physics engine tailored directly to a monospace character grid.

import {
  DeckRecipe,
  encodeDeckCode,
  getColorPaletteMeta,
  getStructuralEngineMeta,
  getWorldMapMeta,
} from '../deckSystem';
import {
  DEFAULT_ONAROOM_SCHEMA,
  DEFAULT_PHYSICS_TUNING,
  OpticalSchema,
  PhysicsSolverTuning,
  computeSchemaFingerprint,
  formatSchemaFingerprint,
} from './opticalSchema';

export function buildStandaloneAsciiWorldHtml(
  recipe: DeckRecipe,
  tuning: PhysicsSolverTuning = DEFAULT_PHYSICS_TUNING,
  schema: OpticalSchema = DEFAULT_ONAROOM_SCHEMA,
): string {
  const pal = getColorPaletteMeta(recipe.palette);
  const eng = getStructuralEngineMeta(recipe.engine);
  const map = getWorldMapMeta(recipe.worldMap);
  const deckCode = encodeDeckCode(recipe);
  const fp = formatSchemaFingerprint(computeSchemaFingerprint(schema));

  const bg = pal.dark ? pal.threads[0] : pal.threads[3];
  const fg = pal.dark ? pal.threads[3] : pal.threads[0];
  const mid = pal.threads[1];
  const accent = pal.threads[2];

  const payloadJson = JSON.stringify({
    world: recipe.worldMap,
    worldName: map.name,
    element: map.element,
    engine: eng.shortLabel,
    palette: pal.shortLabel,
    weather: recipe.weather,
    timeOfDay: recipe.timeOfDay,
    wind: recipe.wind,
    deckCode,
    schemaFingerprint: fp,
    gravity: tuning.gravityScale,
    lift: tuning.liftOrBuoyancy,
    grip: tuning.dragOrGrip,
    windCoupling: tuning.windCoupling,
  });

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${map.name} · 1-Byte 2D Spatial-Glyph World (${deckCode})</title>
<style>
  :root { --bg:${bg}; --fg:${fg}; --mid:${mid}; --acc:${accent}; }
  body.inv { --bg:${fg}; --fg:${bg}; }
  * { box-sizing:border-box; margin:0; padding:0; }
  html,body { width:100%; height:100%; background:var(--bg); color:var(--fg); font-family:ui-monospace,SFMono-Regular,"IBM Plex Mono",Menlo,monospace; overflow:hidden; transition:background .15s,color .15s; }
  .wrap { display:flex; flex-direction:column; width:100%; height:100%; padding:12px 16px; gap:8px; }
  header,footer { display:flex; align-items:center; justify-content:space-between; gap:10px; font-size:11px; letter-spacing:.06em; text-transform:uppercase; border-bottom:1px solid color-mix(in srgb,var(--fg) 22%,transparent); padding-bottom:7px; flex-wrap:wrap; font-variant-numeric:tabular-nums; }
  footer { border-bottom:none; border-top:1px solid color-mix(in srgb,var(--fg) 22%,transparent); padding-bottom:0; padding-top:7px; opacity:.88; }
  .stage { flex:1; display:flex; align-items:center; justify-content:center; position:relative; overflow:hidden; }
  pre { font-size:clamp(10px,1.95vw,18px); line-height:1.12; letter-spacing:.08em; user-select:none; white-space:pre; }
  .acc { color:var(--acc); font-weight:700; }
  .btns { display:flex; gap:5px; flex-wrap:wrap; }
  button { background:transparent; color:var(--fg); border:1px solid color-mix(in srgb,var(--fg) 35%,transparent); padding:3px 8px; font:inherit; font-size:10px; cursor:pointer; }
  button.on,button:hover { background:var(--fg); color:var(--bg); }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div><span class="acc">${map.name}</span> · ${map.element} · 64×24 1B GRAMMAR (${deckCode})</div>
    <div id="bytes">1,536 B RAW · SCHEMA ${fp}</div>
  </header>
  <main class="stage"><pre id="grid" aria-label="Playable 1-Byte Spatial-Glyph World"></pre></main>
  <footer>
    <div id="hud">WASD Move · Space Action · Shift Dive · 1-4 Mode · I Invert · R Reset</div>
    <div class="btns">
      <button id="m1" class="on">1 Grammar</button>
      <button id="m2">2 Braille</button>
      <button id="m3">3 Contour</button>
      <button id="m4">4 Certainty</button>
      <button id="bi">Invert (I)</button>
      <button id="br">Reset (R)</button>
    </div>
  </footer>
</div>
<script>
const CFG = ${payloadJson};
const W = 64, H = 24, N = W * H;
const gridEl = document.getElementById('grid');
const hudEl = document.getElementById('hud');
const bytesEl = document.getElementById('bytes');
const keys = new Set();
let mode = 1, inv = false;
const cur = new Uint8Array(N), prev = new Uint8Array(N);

function setMode(m){
  mode = m;
  for(let k=1;k<=4;k++) document.getElementById('m'+k).classList.toggle('on', k===m);
}
function toggleInv(){
  inv = !inv;
  document.body.classList.toggle('inv', inv);
  document.getElementById('bi').classList.toggle('on', inv);
}
for(let k=1;k<=4;k++) document.getElementById('m'+k).onclick = () => setMode(k);
document.getElementById('bi').onclick = toggleInv;
document.getElementById('br').onclick = () => reset();

window.addEventListener('keydown', e => {
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if(e.code==='KeyR') reset();
  if(e.code==='KeyI') toggleInv();
  if(e.code==='Digit1') setMode(1);
  if(e.code==='Digit2') setMode(2);
  if(e.code==='Digit3') setMode(3);
  if(e.code==='Digit4') setMode(4);
});
window.addEventListener('keyup', e => keys.delete(e.code));

// Locked 1-byte cell packer: [7..4 q4 density][3..2 material: 0 void,1 solid,2 fluid,3 air][1..0 tag: 0 unk,1 rec,2 doc,3 entity]
const pack = (q4, mat, tag) => ((Math.max(0,Math.min(15,q4)) & 15) << 4) | ((mat & 3) << 2) | (tag & 3);
const SOLID = ['─','╱','│','╲','┼','▓','█'];
const AIR = [' ','·','∘','^','›','»'];
const CERT = ['○','◐','●','@'];

const P = { x: W/2, y: H*0.44, vx: 0, vy: 0, onGround: false, t: 0 };
function reset(){ P.x = W/2; P.y = CFG.world==='masada'?H*0.36:H*0.44; P.vx=0; P.vy=0; }
reset();

let last = performance.now();
function step(now){
  const dt = Math.min(0.05, (now - last)/1000); last = now; P.t += dt;
  const ax = (keys.has('KeyD')||keys.has('ArrowRight')?1:0) - (keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
  const ay = (keys.has('KeyS')||keys.has('ArrowDown')?1:0) - (keys.has('KeyW')||keys.has('ArrowUp')?1:0);
  const space = keys.has('Space'), shift = keys.has('ShiftLeft')||keys.has('ShiftRight');

  if(CFG.world === 'masada') {
    const seaY = Math.floor(H * 0.58);
    const waterLine = seaY + Math.sin(P.x * 0.24 + P.t * (1.8 + CFG.wind*2.5)) * 1.1;
    const onMesa = Math.abs(P.x - W/2) < 11 && P.y <= seaY - 3;
    P.vx += (ax * 24 + CFG.wind * 2.4 * CFG.windCoupling) * dt;
    if(onMesa) { P.vy += 24 * CFG.gravity * dt; P.vx *= Math.pow(0.08, dt * CFG.grip); if(space && P.onGround) P.vy = -12 * CFG.lift; }
    else if(P.y > waterLine - 0.5) {
      P.vy += (11 * CFG.gravity - Math.max(0, P.y - waterLine) * 18 * CFG.lift) * dt;
      if(space) P.vy -= 20 * CFG.lift * dt;
      if(shift) P.vy += 22 * dt;
      P.vx *= Math.pow(0.18, dt * CFG.grip); P.vy *= Math.pow(0.24, dt);
    } else P.vy += 22 * CFG.gravity * dt;
    P.x += P.vx * dt; P.y += P.vy * dt;
    if(Math.abs(P.x - W/2) < 11 && P.y > seaY - 3.5 && P.y < seaY - 1.2 && P.vy >= 0){ P.y = seaY - 3.5; P.vy = 0; P.onGround = true; } else P.onGround = false;
  } else if(CFG.world === 'nest') {
    const thermal = Math.abs(((P.x - 14) % 22 + 22) % 22 - 11) < 3.2 ? 1 : 0;
    P.vx += (ax * 21 + CFG.wind * 4.0 * CFG.windCoupling) * dt;
    P.vy += (7.2 * CFG.gravity - (space ? 18*CFG.lift : 0) - thermal * 10 * CFG.lift + (shift ? 13 : 0)) * dt;
    P.vx *= Math.pow(0.42, dt * CFG.grip); P.vy *= Math.pow(0.45, dt);
    P.x += P.vx * dt; P.y += P.vy * dt;
  } else if(CFG.world === 'rock-it') {
    const dx = W/2 - P.x, dy = H/2 - P.y, dist = Math.hypot(dx, dy) + 1.5;
    P.vx += (ax * 14 + (dx/dist) * 3.6 * CFG.gravity) * dt;
    P.vy += (ay * 14 + (dy/dist) * 3.6 * CFG.gravity + (space?-11:0) + (shift?11:0)) * dt;
    const damp = Math.pow(0.76, dt * CFG.grip); P.vx *= damp; P.vy *= damp;
    P.x += P.vx * dt; P.y += P.vy * dt;
  } else {
    const groundY = H - 5;
    P.vx += (ax * 28 + Math.sin(P.t*1.3)*CFG.wind*3.0*CFG.windCoupling) * dt;
    P.vy += 28 * CFG.gravity * dt;
    if(space && P.onGround) P.vy = -13 * CFG.lift;
    P.vx *= Math.pow(0.06, dt * CFG.grip);
    P.x += P.vx * dt; P.y += P.vy * dt;
    if(P.y >= groundY){ P.y = groundY; P.vy = 0; P.onGround = true; } else P.onGround = false;
  }
  P.x = ((P.x % W) + W) % W; P.y = Math.max(1, Math.min(H - 2, P.y));

  // Populate locked 1-byte cell buffer
  for(let y=0;y<H;y++){
    for(let x=0;x<W;x++){
      let q4 = 0, mat = 0, tag = 0;
      if(CFG.world==='rock-it'){
        const s = Math.sin(x*12.989 + y*78.233)*43758.5453;
        if(s - Math.floor(s) > 0.964){ q4 = 4; mat = 3; tag = 1; }
        if(Math.abs(x-W/2)<7 && Math.abs(y-H/2)<2){ q4 = 13; mat = 1; tag = 2; }
        if(Math.abs(Math.hypot(x-W/2,(y-H/2)*2)-14)<1.1){ q4 = 7; mat = 3; tag = 1; }
      } else if(CFG.world==='masada'){
        const seaY = Math.floor(H*0.58) + Math.round(Math.sin(x*0.24 + P.t*(1.8+CFG.wind*2.5)));
        if(y >= seaY){ q4 = y===seaY ? 12 : 6 + ((x+y+Math.floor(P.t*3))%5); mat = 2; tag = y===seaY ? 2 : 1; }
        if(Math.abs(x-W/2)<11 && y>=Math.floor(H*0.58)-3 && y<Math.floor(H*0.58)+1){ q4 = 14; mat = 1; tag = 2; }
      } else if(CFG.world==='nest'){
        if(y > H-6){ q4 = 5 + ((x + Math.floor(P.t*(3+CFG.wind*6))) % 7); mat = 2; tag = 1; }
        if(Math.abs(((x-14)%22+22)%22-11)<2 && (y+Math.floor(P.t*6))%3===0){ q4 = 9; mat = 3; tag = 1; }
        if(Math.abs(x-W/2)<6 && y===Math.floor(H*0.56)){ q4 = 13; mat = 1; tag = 2; }
      } else {
        if(y === H-4){ q4 = 12; mat = 1; tag = 2; }
        else if(y > H-4){ q4 = 5 + ((x+y)%4); mat = 1; tag = 1; }
        if((x===12||x===50) && y>=H-9 && y<=H-5){ q4 = y===H-5 ? 14 : 10; mat = 1; tag = 2; }
        if(y < H-6 && ((x*5 + Math.floor(P.t*(2+CFG.wind*8)) + y*11) % 41 === 0)){ q4 = 5; mat = 3; tag = 1; }
      }
      if(CFG.weather==='rain' && (x*3+y*7+Math.floor(P.t*16))%37===0){ q4 = 8; mat = 2; tag = 1; }
      if(CFG.weather==='snow' && (x*5+y*11+Math.floor(P.t*5))%43===0){ q4 = 6; mat = 3; tag = 1; }
      cur[y*W + x] = pack(q4, mat, tag);
    }
  }
  const px = Math.max(0, Math.min(W-1, Math.round(P.x)));
  const py = Math.max(0, Math.min(H-1, Math.round(P.y)));
  cur[py*W + px] = pack(15, 1, 3);

  // Dirty-cell delta count & predetermined grammar decode
  let dirty = 0;
  const lines = new Array(H);
  for(let y=0;y<H;y++){
    let row = '';
    for(let x=0;x<W;x++){
      const idx = y*W + x;
      const b = cur[idx];
      if(b !== prev[idx]){ dirty++; prev[idx] = b; }
      const q4 = (b >> 4) & 15, mat = (b >> 2) & 3, tag = b & 3;
      if(tag === 3){ row += CFG.world==='nest'?'V':CFG.world==='rock-it'?'◊':'@'; continue; }
      if(mode === 4){
        row += q4 < 2 ? ' ' : CERT[tag];
      } else if(mode === 2){
        if(q4 < 2){ row += ' '; continue; }
        const mask = ((q4 > 2 ? 1:0) | (q4 > 4 ? 8:0) | (q4 > 6 ? 2:0) | (q4 > 8 ? 16:0) | (q4 > 10 ? 4:0) | (q4 > 12 ? 32:0) | (q4 > 13 ? 64:0) | (q4 > 14 ? 128:0));
        row += String.fromCharCode(0x2800 + mask);
      } else if(mode === 3){
        row += q4 < 2 ? ' ' : SOLID[(x + y + (q4 >> 1)) % SOLID.length];
      } else {
        if(mat === 0 || q4 < 2) row += ' ';
        else if(mat === 1) row += SOLID[Math.min(SOLID.length-1, (q4 >> 1) + ((x+y)%2))];
        else if(mat === 2) row += String.fromCharCode(0x2800 + ((q4 * 15 + ((x*7+y*13+Math.floor(P.t*4))&15)) & 0xff));
        else row += AIR[Math.min(AIR.length-1, Math.floor(q4/3))];
      }
    }
    lines[y] = row;
  }
  gridEl.textContent = lines.join('\\n');
  bytesEl.textContent = N + ' B RAW · ' + (dirty*2) + ' B Δ/FR · MODE ' + mode + (inv?' · INV':'');
  hudEl.textContent = CFG.worldName + ' · POS ' + px + ',' + py + ' · SPD ' + Math.hypot(P.vx,P.vy).toFixed(1) + ' · WASD + SPACE + 1-4 + I';
  requestAnimationFrame(step);
}
requestAnimationFrame(step);
</script>
</body>
</html>`;
}

export function downloadStandaloneAsciiWorldHtml(
  recipe: DeckRecipe,
  tuning: PhysicsSolverTuning = DEFAULT_PHYSICS_TUNING,
  schema: OpticalSchema = DEFAULT_ONAROOM_SCHEMA,
) {
  const html = buildStandaloneAsciiWorldHtml(recipe, tuning, schema);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `onaroom-ascii-${recipe.worldMap}-${encodeDeckCode(recipe).toLowerCase()}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
