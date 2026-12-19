// RoomWorldEngine: Playable Procedural WebGL2 Destination World Renderer
// Renders the 3 selectable Video-Game Worlds with full Map-Native Physics & 3-Way Camera Rig:
//   - 'masada'  (Water: Stepped stone plateau + Archimedes buoyancy, waves, splash ripples, underwater dive)
//   - 'nest'    (Sky / Bird-POV: Woven timber eyrie + airfoil soaring, bank turns, wingbeats, rising thermals)
//   - 'rock-it' (Space: Octagonal monolith slab + 3D zero-G drift, RCS thrusters, radial gravity, stabilize brake)
// Supports Orbit, Explore (playable 6-DOF), and Top View / Zenith (overhead cartographic view for Tier B decompilation).

import { WeatherMode } from '../data/virginiaTrees';
import { WorldMapId, paletteToIndex } from './deckSystem';
import {
  DEFAULT_PHYSICS_TUNING,
  PhysicsSolverTuning,
} from './optical/opticalSchema';
import {
  PAPER_SKY_FILTER_FS,
  PAPER_SKY_FILTER_VS,
  PAPER_SKY_STYLE_INDEX,
  PaperSkyVisualStyle,
  SHARED_VISUAL_STYLE_GLSL,
} from './paperSky/CardAtlasShader';
import {
  CameraBasis,
  RoomCameraMode,
  RoomExplorerState,
  RoomPhysicsTelemetry,
  computeRoomCameraBasis,
  createInitialRoomExplorer,
  stepRoomWorldPhysics,
} from './roomWorldPhysics';
import {
  DEFAULT_VISUAL_FILTER,
  VisualFilterSettings,
  buildGlyphRampAtlas,
  colorTintToIndex,
  filterStyleToIndex,
  getGlyphAtlasKey,
  motionFxToIndex,
} from './visualFilters';

const WORLD_VS = `#version 300 es
precision highp float;
const vec2 POS[4] = vec2[4](
  vec2(-1.0, -1.0),
  vec2( 1.0, -1.0),
  vec2(-1.0,  1.0),
  vec2( 1.0,  1.0)
);
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const WORLD_FS = `#version 300 es
precision highp float;
precision highp int;

in vec2 vUv;
out vec4 outColor;

uniform vec2 uRes;
uniform float uTime;
uniform int uMapId;          // 1=masada, 2=nest, 3=rock-it
uniform vec3 uCamPos;
uniform vec3 uCamFwd;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uFovScale;
uniform float uTimeOfDay;    // 0..24
uniform int uWeather;        // 0=clear, 1=mist, 2=rain, 3=snow
uniform float uWind;         // 0..1
uniform int uVisualStyle;    // 0..12
uniform float uSubmersion;   // 0..1 Masada underwater depth blend
uniform vec2 uSplashPos;     // Masada splash XZ
uniform float uSplashAge;    // seconds since last splash

${SHARED_VISUAL_STYLE_GLSL}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i + vec2(0.0, 0.0)), hash12(i + vec2(1.0, 0.0)), u.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * noise2(p);
    p = mat2(0.8, 0.6, -0.6, 0.8) * p * 2.05;
    a *= 0.5;
  }
  return s;
}

float bayer4(ivec2 p) {
  int idx = (p.x & 3) + (p.y & 3) * 4;
  if (idx == 0) return 0.0 / 16.0;
  if (idx == 1) return 8.0 / 16.0;
  if (idx == 2) return 2.0 / 16.0;
  if (idx == 3) return 10.0 / 16.0;
  if (idx == 4) return 12.0 / 16.0;
  if (idx == 5) return 4.0 / 16.0;
  if (idx == 6) return 14.0 / 16.0;
  if (idx == 7) return 6.0 / 16.0;
  if (idx == 8) return 3.0 / 16.0;
  if (idx == 9) return 11.0 / 16.0;
  if (idx == 10) return 1.0 / 16.0;
  if (idx == 11) return 9.0 / 16.0;
  if (idx == 12) return 15.0 / 16.0;
  if (idx == 13) return 7.0 / 16.0;
  if (idx == 14) return 13.0 / 16.0;
  return 5.0 / 16.0;
}

// Shared analytic Masada wave height (matches roomWorldPhysics.ts masadaWaterHeight)
float masadaWaveH(vec2 xz) {
  float amp = 0.08 + uWind * 0.16;
  float sp = 0.9 + uWind * 1.4;
  return sin(xz.x * 0.55 + uTime * sp) * amp * 0.6
       + cos(xz.y * 0.48 - uTime * sp * 0.82) * amp * 0.45
       + sin((xz.x + xz.y) * 0.32 + uTime * sp * 0.65) * amp * 0.25;
}

vec3 computeSkyColor(vec3 rd, float dayFrac, vec3 sunDir) {
  float dayAmt = smoothstep(0.18, 0.34, dayFrac) * (1.0 - smoothstep(0.72, 0.88, dayFrac));
  float duskAmt = smoothstep(0.16, 0.27, dayFrac) * (1.0 - smoothstep(0.28, 0.42, dayFrac))
                + smoothstep(0.64, 0.76, dayFrac) * (1.0 - smoothstep(0.78, 0.90, dayFrac));

  vec3 dayTop = vec3(0.27, 0.58, 0.86);
  vec3 dayHor = vec3(0.84, 0.91, 0.96);
  vec3 nightTop = vec3(0.03, 0.05, 0.13);
  vec3 nightHor = vec3(0.10, 0.14, 0.24);
  vec3 duskHor = vec3(0.94, 0.56, 0.38);

  vec3 top = mix(nightTop, dayTop, dayAmt);
  vec3 hor = mix(nightHor, dayHor, dayAmt);
  hor = mix(hor, duskHor, clamp(duskAmt * 0.85, 0.0, 1.0));

  float h = clamp(rd.y * 1.15 + 0.08, 0.0, 1.0);
  vec3 col = mix(hor, top, pow(h, 0.65));

  float sunDot = max(dot(rd, sunDir), 0.0);
  col += vec3(1.0, 0.93, 0.78) * pow(sunDot, 42.0) * (0.45 + dayAmt * 0.55);
  col += vec3(1.0, 0.78, 0.55) * pow(sunDot, 5.0) * 0.18 * (dayAmt + duskAmt);
  return col;
}

// ── WORLD 1: MASADA (Water: Sun-baked stone plateau + reflective buoyant sea + underwater dive) ──
vec3 renderMasada(vec3 ro, vec3 rd, vec3 sunDir, float dayFrac, out float edgeOut) {
  edgeOut = 0.0;
  vec3 sky = computeSkyColor(rd, dayFrac, sunDir);
  vec3 col = sky;

  // Distant terraced desert cliffs across the water
  float az = atan(rd.z, rd.x);
  float ridgeH = 0.055 + 0.048 * sin(az * 3.0 + 0.8) + 0.025 * fbm(vec2(az * 4.0, 1.2));
  if (rd.y > -0.01 && rd.y < ridgeH) {
    float band = floor((ridgeH - rd.y) * 32.0) / 32.0;
    vec3 cliff = mix(vec3(0.76, 0.53, 0.38), vec3(0.54, 0.34, 0.25), band * 1.6);
    float haze = smoothstep(0.0, ridgeH, rd.y);
    col = mix(cliff, sky * 0.92 + vec3(0.10, 0.07, 0.04), 0.42 + haze * 0.25);
    edgeOut = smoothstep(0.004, 0.0, abs(rd.y - ridgeH));
  }

  // Animated water basin plane around y = masadaWaveH(xz)
  float bestT = 1e6;
  bool underwater = uSubmersion > 0.12;
  if (!underwater && rd.y < -0.002) {
    float approxY = masadaWaveH(ro.xz + rd.xz * max(0.0, -ro.y / rd.y));
    float tW = (approxY - ro.y) / rd.y;
    if (tW > 0.0 && tW < bestT) {
      bestT = tW;
      vec3 hit = ro + rd * tW;
      float wSpeed = 0.4 + uWind * 1.6;
      vec2 wUv = hit.xz * 0.34 + vec2(uTime * wSpeed * 0.35, -uTime * wSpeed * 0.22);
      float w1 = fbm(wUv);
      float w2 = fbm(wUv * 1.9 - vec2(uTime * 0.24, uTime * 0.18));
      // Analytic wave slope + concentric splash ripple ring
      float dSplash = length(hit.xz - uSplashPos);
      float splashRadius = uSplashAge * 3.4;
      float splashRing = exp(-uSplashAge * 1.35) * exp(-abs(dSplash - splashRadius) * 2.8) * sin((dSplash - splashRadius) * 9.0);
      vec3 n = normalize(vec3((w1 - 0.5) * 0.24 + splashRing * 0.22, 1.0, (w2 - 0.5) * 0.24 + splashRing * 0.22));
      vec3 reflDir = reflect(rd, n);
      vec3 reflSky = computeSkyColor(vec3(reflDir.x, abs(reflDir.y), reflDir.z), dayFrac, sunDir);
      float fres = pow(1.0 - max(dot(-rd, n), 0.0), 3.6);
      vec3 waterDeep = mix(vec3(0.06, 0.18, 0.25), vec3(0.11, 0.36, 0.44), 0.45 + dayFrac * 0.25);
      float spec = pow(max(dot(reflDir, sunDir), 0.0), 64.0);
      vec3 waterCol = mix(waterDeep, reflSky, clamp(0.24 + fres * 0.72, 0.0, 0.94));
      waterCol += vec3(1.0, 0.92, 0.76) * spec * 1.1;
      float distCenter = length(hit.xz);
      float foam = smoothstep(7.8, 6.2, distCenter) * (0.4 + 0.6 * sin(distCenter * 6.5 - uTime * 2.8));
      foam = max(foam, abs(splashRing) * 0.95);
      waterCol = mix(waterCol, vec3(0.93, 0.95, 0.96), clamp(foam * 0.58, 0.0, 0.72));
      float fog = 1.0 - exp(-tW * 0.011);
      col = mix(waterCol, sky, clamp(fog, 0.0, 0.92));
      edgeOut = max(edgeOut, foam * 0.42);
    }
  } else if (underwater) {
    // Underwater seabed & sun-dappled Snell's window looking upward
    vec3 aquaDeep = vec3(0.04, 0.24, 0.32);
    vec3 aquaLight = vec3(0.18, 0.56, 0.64);
    float upGlow = smoothstep(-0.35, 0.85, rd.y);
    float caustic = fbm(rd.xz * 4.5 + vec2(uTime * 0.55, -uTime * 0.38));
    col = mix(aquaDeep, aquaLight, upGlow) + vec3(0.28, 0.76, 0.82) * pow(caustic, 2.4) * 0.35 * max(0.2, upGlow);
    if (rd.y < -0.02) {
      float tBed = (-5.5 - ro.y) / rd.y;
      if (tBed > 0.0 && tBed < 45.0) {
        vec3 bed = ro + rd * tBed;
        float sand = fbm(bed.xz * 0.8 + vec2(uTime * 0.25, 0.0));
        vec3 sandCol = mix(vec3(0.18, 0.38, 0.42), vec3(0.45, 0.66, 0.64), sand);
        col = mix(sandCol, aquaDeep, 1.0 - exp(-tBed * 0.075));
      }
    }
  }

  // Sun-baked Masada limestone plateau cylinder/terrace centered at (0, -5..1.95, 0)
  float t = 0.0;
  for (int i = 0; i < 42; i++) {
    vec3 p = ro + rd * t;
    float rad = length(p.xz) + 0.25 * sin(atan(p.z, p.x) * 5.0) + 0.15 * cos(atan(p.z, p.x) * 3.0);
    float dMesa = max(rad - 5.9 + max(0.0, p.y) * 0.28, p.y - 1.95);
    dMesa = max(dMesa, -p.y - 5.6);
    float ang = atan(p.z, p.x);
    float sector = abs(fract(ang / 0.785398) - 0.5);
    float dPillar = max(abs(length(p.xz) - 4.75) - 0.28, abs(p.y - 2.45) - 0.52);
    dPillar = max(dPillar, (sector - 0.14) * 3.4);
    float d = min(dMesa, dPillar);
    if (d < 0.015 && t < bestT) {
      bestT = t;
      vec3 hit = p;
      vec2 e = vec2(0.03, 0.0);
      float gx = (length(hit.xz + e.xy) - length(hit.xz - e.xy));
      float gz = (length(hit.xz + e.yx) - length(hit.xz - e.yx));
      vec3 n = (hit.y > 1.88 && length(hit.xz) < 5.3)
        ? vec3(0.0, 1.0, 0.0)
        : normalize(vec3(gx, 0.35, gz));
      float ndl = max(dot(n, sunDir), 0.0);
      float strata = 0.5 + 0.5 * sin(hit.y * 9.5 + noise2(hit.xz * 1.4) * 2.5);
      vec3 limestone = mix(vec3(0.78, 0.62, 0.45), vec3(0.91, 0.81, 0.66), strata * 0.65);
      if (hit.y > 1.88 && length(hit.xz) < 2.4) {
        vec3 rDir = reflect(rd, vec3(0.0, 1.0, 0.0));
        limestone = mix(vec3(0.16, 0.48, 0.56), computeSkyColor(rDir, dayFrac, sunDir), 0.62);
        edgeOut = smoothstep(0.14, 0.0, abs(length(hit.xz) - 2.35));
      } else {
        vec2 tile = abs(fract(hit.xz * 0.75) - 0.5);
        float seam = smoothstep(0.46, 0.5, max(tile.x, tile.y));
        limestone *= (1.0 - seam * 0.14);
        edgeOut = max(edgeOut, seam * 0.45 + smoothstep(0.2, 0.0, abs(hit.y - 1.92)));
      }
      vec3 lit = limestone * (0.42 + ndl * 0.72);
      if (underwater) {
        lit = mix(lit * vec3(0.45, 0.85, 0.92), vec3(0.05, 0.28, 0.36), 1.0 - exp(-t * 0.08));
      }
      col = lit;
      break;
    }
    t += max(0.08, d * 0.72);
    if (t > 44.0) break;
  }

  // Soft aquatic attenuation veil when submerged
  if (uSubmersion > 0.01) {
    vec3 tint = vec3(0.08, 0.42, 0.52);
    col = mix(col, col * vec3(0.58, 0.92, 0.98) + tint * 0.24, uSubmersion * 0.68);
  }

  return col;
}

// ── WORLD 2: NEST (Bird-POV / Sky: Woven timber eyrie + soaring clouds + 4 sunlit thermal columns) ──
vec3 renderNest(vec3 ro, vec3 rd, vec3 sunDir, float dayFrac, out float edgeOut) {
  edgeOut = 0.0;
  vec3 sky = computeSkyColor(rd, dayFrac, sunDir);
  vec3 col = sky;

  // Multi-layered sunlit cloud deck below the eyrie
  if (rd.y < 0.06) {
    float cPlane = (-4.2 - ro.y) / min(-0.025, rd.y - 0.03);
    vec2 cUv = (ro.xz + rd.xz * cPlane) * 0.055 + vec2(uTime * (0.04 + uWind * 0.12), uTime * 0.02);
    float cloudA = fbm(cUv);
    float cloudB = fbm(cUv * 2.3 + vec2(3.1, -1.7));
    float puff = smoothstep(0.32, 0.76, cloudA * 0.65 + cloudB * 0.35);
    vec3 cloudShade = mix(vec3(0.55, 0.68, 0.80), vec3(0.98, 0.96, 0.92), puff);
    float horizonFade = smoothstep(-0.02, -0.35, rd.y);
    col = mix(sky, cloudShade, horizonFade * (0.65 + puff * 0.35));
    edgeOut = smoothstep(0.06, 0.0, abs(puff - 0.52)) * 0.28 * horizonFade;
  }

  // Soaring wind-ribbon birds in the distance
  float birdAz = atan(rd.z, rd.x) + uTime * 0.12;
  float birdBand = abs(rd.y - (0.08 + 0.04 * sin(birdAz * 3.0 + uTime)));
  float birdDot = smoothstep(0.012, 0.002, birdBand) * smoothstep(0.92, 0.99, sin(birdAz * 14.0));
  col = mix(col, vec3(0.14, 0.16, 0.22), birdDot * 0.7);

  // Subtle sunlit rising thermal shimmer wisps at the 4 thermal coordinates
  vec2 thermals[4] = vec2[4](
    vec2(9.2, -6.5),
    vec2(-10.4, -4.2),
    vec2(4.5, 10.6),
    vec2(-7.2, 9.0)
  );
  float thermalGlow = 0.0;
  for (int k = 0; k < 4; k++) {
    vec2 toTh = thermals[k] - ro.xz;
    float proj = dot(toTh, normalize(rd.xz + vec2(1e-4, 0.0)));
    if (proj > 1.0 && proj < 38.0) {
      vec3 pNear = ro + rd * proj;
      float dAxis = length(pNear.xz - thermals[k]);
      if (dAxis < 3.4 && pNear.y > -3.0 && pNear.y < 14.0) {
        float spiral = 0.5 + 0.5 * sin(pNear.y * 2.2 - uTime * 4.5 + atan(pNear.z - thermals[k].y, pNear.x - thermals[k].x) * 3.0);
        thermalGlow += (1.0 - dAxis / 3.4) * spiral * 0.18;
      }
    }
  }
  col += vec3(1.0, 0.94, 0.78) * clamp(thermalGlow, 0.0, 0.42);

  // Woven Timber & Card-Reed Nest Bowl centered at (0, 0.4, 0)
  float t = 0.0;
  for (int i = 0; i < 42; i++) {
    vec3 p = ro + rd * t;
    float r = length(p.xz);
    float ang = atan(p.z, p.x);
    float weave = sin(ang * 14.0 + p.y * 9.0) * 0.14 + cos(ang * 9.0 - p.y * 6.0) * 0.09;
    float bowlRim = max(abs(r - (4.1 + (p.y - 0.2) * 0.65 + weave)) - 0.55, abs(p.y - 0.75) - 1.15);
    float floorDisc = max(r - 4.0, abs(p.y + 0.15) - 0.28);
    float d = min(bowlRim, floorDisc);
    if (d < 0.018) {
      vec3 hit = p;
      float twig = 0.5 + 0.5 * sin(ang * 22.0 + hit.y * 14.0 + noise2(hit.xz * 3.0) * 3.0);
      vec3 cedar = mix(vec3(0.38, 0.25, 0.14), vec3(0.76, 0.58, 0.36), twig);
      if (length(hit.xz) < 3.1 && hit.y < 0.22) {
        cedar = mix(vec3(0.86, 0.78, 0.60), vec3(0.94, 0.89, 0.76), fbm(hit.xz * 2.8));
      }
      vec3 n = normalize(vec3(hit.x * 0.25, 0.9, hit.z * 0.25));
      float ndl = max(dot(n, sunDir), 0.0);
      col = cedar * (0.45 + ndl * 0.68);
      edgeOut = max(edgeOut, smoothstep(0.18, 0.0, abs(twig - 0.5)) * 0.55);
      break;
    }
    t += max(0.08, d * 0.7);
    if (t > 38.0) break;
  }

  return col;
}

// ── WORLD 3: ROCK-IT (Space: Suspended monolith platform in deep orbital starfield) ──
vec3 renderRockIt(vec3 ro, vec3 rd, vec3 sunDir, out float edgeOut) {
  edgeOut = 0.0;
  vec3 col = mix(vec3(0.02, 0.03, 0.08), vec3(0.06, 0.08, 0.19), clamp(rd.y * 0.5 + 0.5, 0.0, 1.0));
  vec2 starUv = vec2(atan(rd.z, rd.x) * 42.0, asin(clamp(rd.y, -1.0, 1.0)) * 42.0);
  vec2 sc = floor(starUv);
  float sRnd = hash12(sc);
  if (sRnd > 0.955) {
    float tw = 0.65 + 0.35 * sin(uTime * 3.2 + sRnd * 90.0);
    float dStar = length(fract(starUv) - 0.5);
    col += vec3(0.88, 0.93, 1.0) * smoothstep(0.28, 0.02, dStar) * tw;
  }

  vec3 planetCenter = vec3(0.0, -24.0, -28.0);
  float planetR = 21.5;
  vec3 oc = ro - planetCenter;
  float b = dot(oc, rd);
  float c = dot(oc, oc) - planetR * planetR;
  float disc = b * b - c;
  if (disc > 0.0) {
    float tp = -b - sqrt(disc);
    if (tp > 0.0) {
      vec3 phit = ro + rd * tp;
      vec3 pn = normalize(phit - planetCenter);
      float ndl = max(dot(pn, sunDir), 0.0);
      float band = fbm(vec2(atan(pn.z, pn.x) * 2.5 + uTime * 0.03, pn.y * 5.0));
      vec3 pCol = mix(vec3(0.11, 0.19, 0.38), vec3(0.45, 0.58, 0.85), band);
      float rim = pow(1.0 - max(dot(pn, -rd), 0.0), 3.2);
      col = pCol * (0.18 + ndl * 0.92) + vec3(0.42, 0.68, 1.0) * rim * 0.95;
      edgeOut = max(edgeOut, rim * 0.85);
    }
  }

  float t = 0.0;
  for (int i = 0; i < 46; i++) {
    vec3 p = ro + rd * t;
    vec2 ap = abs(p.xz);
    float octR = max(max(ap.x, ap.y), (ap.x + ap.y) * 0.7071);
    float slab = max(octR - 4.8, abs(p.y + 0.1) - 0.38);
    float oAng = uTime * 0.28;
    vec3 s1 = p - vec3(cos(oAng) * 6.8, 0.9 + sin(uTime * 1.1) * 0.35, sin(oAng) * 6.8);
    vec3 s2 = p - vec3(cos(oAng + 2.3) * 7.4, 1.4 + cos(uTime * 0.9) * 0.4, sin(oAng + 2.3) * 7.4);
    float dStones = min(length(s1) - 0.68, length(s2) - 0.55);
    float d = min(slab, dStones);
    if (d < 0.015) {
      vec3 hit = p;
      bool isSlab = slab < dStones;
      if (isSlab) {
        vec2 g = abs(fract(hit.xz * 0.85) - 0.5);
        float gridLine = smoothstep(0.44, 0.49, max(g.x, g.y));
        float rimGlow = smoothstep(4.2, 4.78, octR);
        vec3 basalt = mix(vec3(0.14, 0.16, 0.24), vec3(0.25, 0.28, 0.38), step(0.15, hit.y));
        col = mix(basalt, vec3(0.54, 0.66, 1.0), gridLine * 0.52 + rimGlow * 0.82);
        edgeOut = max(edgeOut, clamp(gridLine + rimGlow, 0.0, 1.0));
      } else {
        vec3 n = normalize(hit);
        float ndl = max(dot(n, sunDir), 0.0);
        col = vec3(0.42, 0.46, 0.62) * (0.32 + ndl * 0.85) + vec3(0.28, 0.36, 0.75) * 0.25;
        edgeOut = max(edgeOut, 0.55);
      }
      break;
    }
    t += max(0.08, d * 0.75);
    if (t > 44.0) break;
  }

  return col;
}

void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  ndc.x *= uRes.x / max(1.0, uRes.y);

  vec3 ro = uCamPos;
  vec3 rd = normalize(uCamFwd * uFovScale + uCamRight * ndc.x + uCamUp * ndc.y);

  float dayFrac = mod(uTimeOfDay, 24.0) / 24.0;
  float sunAng = (dayFrac - 0.25) * 6.2831853;
  vec3 sunDir = normalize(vec3(cos(sunAng) * 0.7, max(0.12, sin(sunAng) * 0.85 + 0.18), -0.55));

  float edgeHint = 0.0;
  vec3 col;
  if (uMapId == 1) {
    col = renderMasada(ro, rd, sunDir, dayFrac, edgeHint);
  } else if (uMapId == 2) {
    col = renderNest(ro, rd, sunDir, dayFrac, edgeHint);
  } else {
    col = renderRockIt(ro, rd, sunDir, edgeHint);
  }

  // Per-map Weather Atmosphere Overlay
  if (uWeather == 1) {
    float mist = smoothstep(0.35, -0.35, rd.y) * 0.42;
    col = mix(col, vec3(0.84, 0.88, 0.92), mist);
  } else if (uWeather == 2) {
    vec2 rUv = vUv * vec2(58.0, 18.0) + vec2(uTime * (2.5 + uWind * 4.0), uTime * 9.5);
    float streak = smoothstep(0.93, 0.99, hash12(floor(rUv))) * smoothstep(0.4, 0.0, abs(fract(rUv.x) - 0.5));
    col = mix(col * 0.86, vec3(0.82, 0.90, 0.98), streak * 0.55);
  } else if (uWeather == 3) {
    vec2 sUv = vUv * vec2(28.0, 22.0) + vec2(sin(uTime + vUv.y * 4.0) * (0.4 + uWind), uTime * 2.2);
    float flake = smoothstep(0.90, 0.98, hash12(floor(sUv))) * smoothstep(0.35, 0.05, length(fract(sUv) - 0.5));
    col = mix(col, vec3(0.97, 0.98, 1.0), flake * 0.8);
  }

  // Layer 1 Structural Engine Styles
  vec2 fragPx = vUv * uRes;
  float dither = bayer4(ivec2(floor(fragPx))) - 0.5;
  float l = dot(col, vec3(0.299, 0.587, 0.114));

  if (uVisualStyle == 0) {
    col = floor(col * 11.0 + dither * 0.72) / 11.0;
  } else if (uVisualStyle == 1) {
    vec2 rotUv = mat2(0.866, -0.5, 0.5, 0.866) * (fragPx * 0.34);
    float dotMask = smoothstep(0.08, 0.46, length(fract(rotUv) - 0.5) + (l - 0.54) * 0.72);
    col = mix(mix(vec3(0.15, 0.14, 0.18), col * 0.85, 0.55), mix(vec3(0.96, 0.94, 0.89), col, 0.52), dotMask);
  } else if (uVisualStyle == 2) {
    float hatch = step(0.45, fract((fragPx.x + fragPx.y) * 0.22));
    col = mix(vec3(0.15, 0.16, 0.20), vec3(0.95, 0.935, 0.90), smoothstep(0.20, 0.88, l + hatch * 0.08));
    col = mix(col, vec3(0.12, 0.13, 0.16), edgeHint * 0.72);
  } else if (uVisualStyle == 3) {
    float stroke = sin(fragPx.x * 0.12 + sin(fragPx.y * 0.08) * 2.2) * 0.035;
    col = pow(clamp(col + vec3(0.04, 0.02, -0.02) + stroke, 0.0, 1.0), vec3(0.92));
  } else if (uVisualStyle == 4) {
    vec2 grid = abs(fract(fragPx / 34.0 - 0.5) - 0.5) / 0.035;
    float gLine = 1.0 - min(min(grid.x, grid.y), 1.0);
    vec3 bp = mix(vec3(0.06, 0.15, 0.38), vec3(0.16, 0.38, 0.72), smoothstep(0.18, 0.92, l));
    col = mix(bp, vec3(0.86, 0.95, 1.0), clamp(gLine * 0.16 + edgeHint * 0.72, 0.0, 1.0));
  } else if (uVisualStyle >= 5) {
    col = applyExtendedVisualStyle(col, fragPx, dither, edgeHint, 0.0, uVisualStyle);
  }

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s) ?? 'RoomWorldEngine shader error';
    gl.deleteShader(s);
    throw new Error(log);
  }
  return s;
}

function createProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): WebGLProgram {
  const vs = compile(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc);
  const p = gl.createProgram()!;
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(p) ?? 'RoomWorldEngine link error';
    gl.deleteProgram(p);
    throw new Error(log);
  }
  return p;
}

function weatherToIndex(w: WeatherMode): number {
  if (w === 'mist') return 1;
  if (w === 'rain') return 2;
  if (w === 'snow') return 3;
  return 0;
}

function mapToIndex(m: WorldMapId): number {
  if (m === 'masada') return 1;
  if (m === 'nest') return 2;
  if (m === 'rock-it') return 3;
  return 1;
}

export interface RoomWorldParams {
  worldMap: WorldMapId;
  visualStyle: PaperSkyVisualStyle;
  visualFilter: VisualFilterSettings;
  timeOfDay: number;
  weather: WeatherMode;
  wind: number;
  physicsTuning?: PhysicsSolverTuning;
  cameraMode?: RoomCameraMode;
}

export class RoomWorldEngine {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private worldProg!: WebGLProgram;
  private filterProg!: WebGLProgram;
  private emptyVao!: WebGLVertexArrayObject;

  private fbo: WebGLFramebuffer | null = null;
  private colorTex: WebGLTexture | null = null;
  private fboW = 0;
  private fboH = 0;

  private glyphAtlasTex: WebGLTexture | null = null;
  private glyphAtlasCount = 10;
  private loadedGlyphKey: string | null = null;

  private params: RoomWorldParams;
  private physicsTuning: PhysicsSolverTuning;
  private cameraMode: RoomCameraMode;
  private explorer: RoomExplorerState;
  private curCam: CameraBasis;

  private orbitYaw = 0.35;
  private orbitPitch = 0.22;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;

  private keys = new Set<string>();
  private actionQueued = false;
  private virtualActionHeld = false;
  private virtualDiveHeld = false;
  private stabilizeQueued = false;

  private onTelemetry?: (t: RoomPhysicsTelemetry) => void;
  private telemetryTimer = 0;

  private rafId = 0;
  private elapsed = 0;
  private lastTs = 0;
  private disposed = false;
  private contextLost = false;

  constructor(
    canvas: HTMLCanvasElement,
    initial: RoomWorldParams,
    onTelemetry?: (t: RoomPhysicsTelemetry) => void,
  ) {
    this.canvas = canvas;
    this.onTelemetry = onTelemetry;
    this.params = {
      ...initial,
      visualFilter: { ...DEFAULT_VISUAL_FILTER, ...initial.visualFilter },
    };
    this.physicsTuning = { ...DEFAULT_PHYSICS_TUNING, ...(initial.physicsTuning ?? {}) };
    this.cameraMode = initial.cameraMode ?? 'orbit';
    this.explorer = createInitialRoomExplorer(initial.worldMap);
    this.curCam = computeRoomCameraBasis(
      this.cameraMode,
      this.params.worldMap,
      this.orbitYaw,
      this.orbitPitch,
      this.explorer,
    );

    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      throw new Error('WebGL2 unavailable for RoomWorldEngine');
    }
    this.gl = gl;

    this.initGL();
    this.attachEvents();
    this.resize();
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.frame);
  }

  private initGL() {
    const gl = this.gl;
    this.worldProg = createProgram(gl, WORLD_VS, WORLD_FS);
    this.filterProg = createProgram(gl, PAPER_SKY_FILTER_VS, PAPER_SKY_FILTER_FS);
    this.emptyVao = gl.createVertexArray()!;
    this.fbo = null;
    this.colorTex = null;
    this.fboW = 0;
    this.fboH = 0;
    this.glyphAtlasTex = null;
    this.loadedGlyphKey = null;
    this.ensureGlyphAtlas(this.params.visualFilter);
  }

  private ensureGlyphAtlas(vf: VisualFilterSettings) {
    const key = getGlyphAtlasKey(vf.glyphSet, vf.customGlyphs);
    if (this.loadedGlyphKey === key && this.glyphAtlasTex) return;
    const gl = this.gl;
    const atlas = buildGlyphRampAtlas(vf.glyphSet, 32, vf.customGlyphs);
    this.glyphAtlasCount = atlas.count;
    this.loadedGlyphKey = key;
    if (!this.glyphAtlasTex) {
      this.glyphAtlasTex = gl.createTexture()!;
    }
    gl.bindTexture(gl.TEXTURE_2D, this.glyphAtlasTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas.canvas);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  private ensureFbo(w: number, h: number) {
    if (this.fbo && this.fboW === w && this.fboH === h) return;
    const gl = this.gl;
    if (this.fbo) gl.deleteFramebuffer(this.fbo);
    if (this.colorTex) gl.deleteTexture(this.colorTex);

    this.fboW = w;
    this.fboH = h;
    this.colorTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.colorTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    this.fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.colorTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  public updateParams(next: Partial<RoomWorldParams>) {
    const mapChanged = next.worldMap && next.worldMap !== this.params.worldMap;
    this.params = {
      ...this.params,
      ...next,
      visualFilter: next.visualFilter
        ? { ...this.params.visualFilter, ...next.visualFilter }
        : this.params.visualFilter,
    };
    if (next.physicsTuning) {
      this.physicsTuning = { ...next.physicsTuning };
    }
    if (next.cameraMode) {
      this.cameraMode = next.cameraMode;
    }
    if (mapChanged && next.worldMap) {
      this.explorer = createInitialRoomExplorer(next.worldMap);
    }
    this.ensureGlyphAtlas(this.params.visualFilter);
  }

  public setCameraMode(mode: RoomCameraMode) {
    this.cameraMode = mode;
  }

  public setPhysicsTuning(tuning: PhysicsSolverTuning) {
    this.physicsTuning = { ...tuning };
  }

  public triggerPrimaryAction(held?: boolean) {
    this.actionQueued = true;
    if (held !== undefined) this.virtualActionHeld = held;
    if (this.cameraMode !== 'explore') {
      this.cameraMode = 'explore';
    }
  }

  public setVirtualActionHeld(held: boolean) {
    this.virtualActionHeld = held;
    if (held) this.actionQueued = true;
  }

  public setVirtualDiveHeld(held: boolean) {
    this.virtualDiveHeld = held;
  }

  public triggerStabilize() {
    this.stabilizeQueued = true;
  }

  public resetExplorer() {
    this.explorer = createInitialRoomExplorer(this.params.worldMap);
  }

  public captureCanvas(): HTMLCanvasElement {
    if (!this.disposed && !this.contextLost) {
      this.render();
    }
    return this.canvas;
  }

  private frame = (now: number) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.frame);
    if (this.contextLost) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
    this.lastTs = now;
    this.elapsed += dt;

    if (this.cameraMode === 'orbit') {
      if (!this.dragging) {
        this.orbitYaw += dt * (this.params.worldMap === 'nest' ? 0.14 : 0.065);
      }
    } else if (this.cameraMode === 'explore') {
      let forward = 0;
      let strafe = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;

      const actionHeld = this.keys.has('Space') || this.virtualActionHeld;
      const diveHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualDiveHeld;

      stepRoomWorldPhysics(
        this.explorer,
        this.params.worldMap,
        {
          forward,
          strafe,
          actionPressed: this.actionQueued,
          actionHeld,
          diveHeld,
          stabilizePressed: this.stabilizeQueued,
        },
        this.elapsed,
        dt,
        this.params.wind,
        this.physicsTuning,
      );
      this.actionQueued = false;
      this.stabilizeQueued = false;
    }

    // Smooth camera interpolation across Orbit / Explore / Zenith
    const targetCam = computeRoomCameraBasis(
      this.cameraMode,
      this.params.worldMap,
      this.orbitYaw,
      this.orbitPitch,
      this.explorer,
    );
    const lerp = Math.min(1, dt * (this.cameraMode === 'explore' ? 14.0 : 6.5));
    for (let i = 0; i < 3; i++) {
      this.curCam.pos[i] += (targetCam.pos[i] - this.curCam.pos[i]) * lerp;
      this.curCam.fwd[i] += (targetCam.fwd[i] - this.curCam.fwd[i]) * lerp;
      this.curCam.right[i] += (targetCam.right[i] - this.curCam.right[i]) * lerp;
      this.curCam.up[i] += (targetCam.up[i] - this.curCam.up[i]) * lerp;
    }
    this.curCam.fovScale += (targetCam.fovScale - this.curCam.fovScale) * lerp;

    // Re-normalize camera basis vectors after lerp
    const norm = (v: [number, number, number]) => {
      const l = Math.hypot(v[0], v[1], v[2]) || 1;
      v[0] /= l;
      v[1] /= l;
      v[2] /= l;
    };
    norm(this.curCam.fwd);
    norm(this.curCam.right);
    norm(this.curCam.up);

    this.telemetryTimer += dt;
    if (this.telemetryTimer >= 0.1) {
      this.telemetryTimer = 0;
      const speed = Math.hypot(this.explorer.vx, this.explorer.vy, this.explorer.vz);
      this.onTelemetry?.({
        worldMap: this.params.worldMap,
        cameraMode: this.cameraMode,
        stateLabel:
          this.cameraMode === 'zenith'
            ? 'TOP VIEW'
            : this.cameraMode === 'orbit'
              ? 'ORBIT'
              : this.explorer.stateLabel,
        altitudeM: Math.round(this.explorer.y * 10) / 10,
        speedKt: Math.round(speed * 1.94),
        submersion: this.explorer.submersion,
        inThermal: this.explorer.inThermal,
      });
    }

    this.render();
  };

  private render() {
    const gl = this.gl;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    if (cw === 0 || ch === 0) return;

    const pixelScale = this.params.visualStyle === 'pixel' ? 0.5 : 0.72;
    const rw = Math.max(240, Math.round(cw * pixelScale));
    const rh = Math.max(160, Math.round(ch * pixelScale));
    this.ensureFbo(rw, rh);

    // Pass 1: Procedural World Render into FBO
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, rw, rh);
    gl.useProgram(this.worldProg);
    gl.bindVertexArray(this.emptyVao);
    gl.uniform2f(gl.getUniformLocation(this.worldProg, 'uRes'), rw, rh);
    gl.uniform1f(gl.getUniformLocation(this.worldProg, 'uTime'), this.elapsed);
    gl.uniform1i(gl.getUniformLocation(this.worldProg, 'uMapId'), mapToIndex(this.params.worldMap));
    gl.uniform3fv(gl.getUniformLocation(this.worldProg, 'uCamPos'), this.curCam.pos);
    gl.uniform3fv(gl.getUniformLocation(this.worldProg, 'uCamFwd'), this.curCam.fwd);
    gl.uniform3fv(gl.getUniformLocation(this.worldProg, 'uCamRight'), this.curCam.right);
    gl.uniform3fv(gl.getUniformLocation(this.worldProg, 'uCamUp'), this.curCam.up);
    gl.uniform1f(gl.getUniformLocation(this.worldProg, 'uFovScale'), this.curCam.fovScale);
    gl.uniform1f(gl.getUniformLocation(this.worldProg, 'uTimeOfDay'), this.params.timeOfDay);
    gl.uniform1i(gl.getUniformLocation(this.worldProg, 'uWeather'), weatherToIndex(this.params.weather));
    gl.uniform1f(gl.getUniformLocation(this.worldProg, 'uWind'), this.params.wind);
    gl.uniform1i(
      gl.getUniformLocation(this.worldProg, 'uVisualStyle'),
      PAPER_SKY_STYLE_INDEX[this.params.visualStyle] ?? 0,
    );
    gl.uniform1f(
      gl.getUniformLocation(this.worldProg, 'uSubmersion'),
      this.cameraMode === 'explore' ? this.explorer.submersion : 0.0,
    );
    gl.uniform2f(
      gl.getUniformLocation(this.worldProg, 'uSplashPos'),
      this.explorer.splashX,
      this.explorer.splashZ,
    );
    gl.uniform1f(gl.getUniformLocation(this.worldProg, 'uSplashAge'), this.explorer.splashAge);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Pass 2: Detached Palette + Live Optical Lens Post-Process Blit
    const vf = this.params.visualFilter;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, cw, ch);
    gl.useProgram(this.filterProg);
    gl.bindVertexArray(this.emptyVao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.colorTex);
    gl.uniform1i(gl.getUniformLocation(this.filterProg, 'uSceneTex'), 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.glyphAtlasTex);
    gl.uniform1i(gl.getUniformLocation(this.filterProg, 'uGlyphAtlas'), 1);

    gl.uniform2f(gl.getUniformLocation(this.filterProg, 'uCanvasRes'), cw, ch);
    gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uDpr'), dpr);
    gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uTime'), this.elapsed);
    gl.uniform1i(gl.getUniformLocation(this.filterProg, 'uFilterStyle'), filterStyleToIndex(vf.style));
    gl.uniform1i(gl.getUniformLocation(this.filterProg, 'uColorTint'), colorTintToIndex(vf.colorTint));
    gl.uniform1i(gl.getUniformLocation(this.filterProg, 'uPalette'), paletteToIndex(vf.palette));
    gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uDensity'), vf.density);
    gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uGlow'), vf.glow);
    gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uGlowThreshold'), vf.glowThreshold ?? 0.7);
    gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uUnderImage'), vf.underImage ?? 0.16);
    gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uExposure'), vf.exposure ?? 0);
    gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uContrast'), vf.contrast ?? 1.0);
    gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uGamma'), vf.gamma ?? 1.0);
    gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uDetail'), vf.detail ?? 0);
    gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uInvert'), vf.invert ? 1.0 : 0.0);
    gl.uniform1i(gl.getUniformLocation(this.filterProg, 'uMotion'), motionFxToIndex(vf.motion ?? 'none'));
    gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uGlyphCount'), this.glyphAtlasCount);
    gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uShimmer'), vf.shimmer ? 1.0 : 0.0);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
  }

  public resize = () => {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(240, Math.round(rect.width * dpr));
    const h = Math.max(160, Math.round(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const isFresh = !this.keys.has(e.code);
    this.keys.add(e.code);
    if (
      this.cameraMode === 'orbit' &&
      (e.code === 'KeyW' || e.code === 'KeyA' || e.code === 'KeyS' || e.code === 'KeyD')
    ) {
      // Pressing WASD organically wakes Explore Physics!
      this.cameraMode = 'explore';
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (isFresh) this.actionQueued = true;
    } else if (e.code === 'KeyC' && isFresh) {
      this.stabilizeQueued = true;
    } else if (e.code === 'KeyR' && isFresh) {
      this.resetExplorer();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.dragging = true;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.canvas.setPointerCapture(e.pointerId);
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    if (this.cameraMode === 'explore') {
      this.explorer.yaw -= dx * 0.0058;
      this.explorer.pitch = Math.max(-0.85, Math.min(0.82, this.explorer.pitch - dy * 0.0046));
    } else {
      this.orbitYaw -= dx * 0.0065;
      this.orbitPitch = Math.max(-0.22, Math.min(0.68, this.orbitPitch + dy * 0.0048));
    }
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };

  private handlePointerUp = (e: PointerEvent) => {
    this.dragging = false;
    if (this.canvas.hasPointerCapture(e.pointerId)) {
      this.canvas.releasePointerCapture(e.pointerId);
    }
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = () => {
    this.contextLost = false;
    this.initGL();
    this.resize();
  };

  private attachEvents() {
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerUp);
    this.canvas.addEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerUp);
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);

    const gl = this.gl;
    if (this.fbo) gl.deleteFramebuffer(this.fbo);
    if (this.colorTex) gl.deleteTexture(this.colorTex);
    if (this.glyphAtlasTex) gl.deleteTexture(this.glyphAtlasTex);
    gl.deleteVertexArray(this.emptyVao);
    gl.deleteProgram(this.worldProg);
    gl.deleteProgram(this.filterProg);
  }
}

