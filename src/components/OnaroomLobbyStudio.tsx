// Live interactive ONAROOM Paper Sky Card Lobby preview studio and
// one-click patched single-file ONAROOM HTML exporter (Route 2).

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Download,
  FileCode2,
  Shuffle,
  Upload,
  X,
} from 'lucide-react';
import {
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
  buildPaperSkyLobbyAtlasCanvas,
  computeCardFormationPose,
  measureOnaroomPacketBytes,
} from '../engine/onaroomPaperSkyLobby';
import {
  OnaroomPatchResult,
  buildOnaroomPaperSkyRuntimeJs,
  patchOnaroomHtml,
} from '../engine/onaroomPatcher';

export interface OnaroomLobbyStudioProps {
  open: boolean;
  onClose: () => void;
  playSfx?: (kind: 'tick' | 'pop' | 'open' | 'back') => void;
}

const DEFAULT_ONAROOM_URL = './assets/aistudio/index2_79012050.html';

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function makeRadialOrbTexture(innerHex: string, outerHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const x = c.getContext('2d');
  if (x) {
    const g = x.createRadialGradient(54, 48, 4, 64, 64, 60);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.28, innerHex);
    g.addColorStop(0.72, outerHex);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHaloTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const x = c.getContext('2d');
  if (x) {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.45, 'rgba(255,255,255,0)');
    g.addColorStop(0.56, 'rgba(255,255,255,0.65)');
    g.addColorStop(0.75, 'rgba(255,255,255,0.2)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeNameTagTexture(label: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const x = c.getContext('2d');
  if (x) {
    x.font = '700 28px system-ui, -apple-system, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = '#0c1018';
    x.fillText(label, 130, 34);
    x.fillStyle = accent;
    x.fillText(label, 128, 32);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export const OnaroomLobbyStudio: React.FC<OnaroomLobbyStudioProps> = ({
  open,
  onClose,
  playSfx,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [lobbyState, setLobbyState] = useState<OnaroomLobbyState>(DEFAULT_ONAROOM_LOBBY_STATE);
  const stateRef = useRef<OnaroomLobbyState>(lobbyState);
  stateRef.current = lobbyState;

  const [roleView, setRoleView] = useState<'host' | 'guest'>('host');
  const [barCollapsed, setBarCollapsed] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [sourceHtml, setSourceHtml] = useState<string | null>(null);
  const [sourceName, setSourceName] = useState<string>('ONAROOM v21 (attached)');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [copiedPlugin, setCopiedPlugin] = useState(false);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeStyle = ONAROOM_STYLES[lobbyState.styleIndex] ?? ONAROOM_STYLES[0];
  const isDarkUi = lobbyState.active && activeStyle.dark;
  const packetBytes = useMemo(() => measureOnaroomPacketBytes(lobbyState), [lobbyState]);

  // Load attached ONAROOM HTML source once when opened
  useEffect(() => {
    if (!open || sourceHtml !== null) return;
    let cancelled = false;
    fetch(DEFAULT_ONAROOM_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((txt) => {
        if (!cancelled) {
          setSourceHtml(txt);
          setLoadError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError('Could not load default ONAROOM HTML. Load your local ONAROOM index.html below.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, sourceHtml]);

  const patchPreview: OnaroomPatchResult | null = useMemo(() => {
    if (!sourceHtml) return null;
    return patchOnaroomHtml(sourceHtml, lobbyState);
  }, [sourceHtml, lobbyState]);

  const updateLobby = useCallback(
    (patch: Partial<OnaroomLobbyState>) => {
      setLobbyState((prev) => ({
        ...prev,
        ...patch,
        version: prev.version + 1,
      }));
    },
    [],
  );

  // Keyboard Escape to close studio
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        playSfx?.('back');
        onClose();
      } else if (e.key.toLowerCase() === 'h' && !e.metaKey && !e.ctrlKey) {
        setBarCollapsed((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, playSfx]);

  // Isolated Three.js WebGL preview mounting (exact 2-draw-call Paper Sky engine + 4 call orbs)
  useEffect(() => {
    if (!open) return;
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(54, 1, 0.5, 2500);
    camera.position.set(0, 17, 36);

    // ── GROUP A: PAPER SKY CARD LOBBY (EXACTLY 2 DRAW CALLS) ──
    const pskyGroup = new THREE.Group();
    const atlasCanvas = buildPaperSkyLobbyAtlasCanvas();
    const atlasTex = new THREE.CanvasTexture(atlasCanvas);
    atlasTex.colorSpace = THREE.SRGBColorSpace;
    atlasTex.minFilter = THREE.LinearFilter;
    atlasTex.magFilter = THREE.LinearFilter;
    atlasTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const initMood = ONAROOM_MOODS[stateRef.current.moodIndex] ?? ONAROOM_MOODS[0];
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTop: { value: new THREE.Color(initMood.colors[0]) },
        uMid: { value: new THREE.Color(initMood.colors[1]) },
        uHor: { value: new THREE.Color(initMood.colors[2]) },
        uPaper: { value: new THREE.Color(initMood.colors[3]) },
        uStyle: { value: stateRef.current.styleIndex },
        uGrain: { value: stateRef.current.grain },
        uTime: { value: 0 },
      },
      vertexShader: PAPER_SKY_LOBBY_SKY_VS,
      fragmentShader: PAPER_SKY_LOBBY_SKY_FS,
    });
    const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 18), skyMat);
    skyMesh.renderOrder = -2;
    pskyGroup.add(skyMesh);

    const cardGeo = new THREE.PlaneGeometry(3.5, 4.9, 1, 4);
    const cardIdxArr = new Float32Array(DECK_CARD_COUNT);
    const phaseArr = new Float32Array(DECK_CARD_COUNT);
    for (let i = 0; i < DECK_CARD_COUNT; i++) {
      cardIdxArr[i] = i;
      phaseArr[i] = (i * 0.6180339) % 1;
    }
    const cardIdxAttr = new THREE.InstancedBufferAttribute(cardIdxArr, 1);
    cardGeo.setAttribute('aCardIdx', cardIdxAttr);
    cardGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phaseArr, 1));

    const cardMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uAtlas: { value: atlasTex },
        uStyle: { value: stateRef.current.styleIndex },
        uGrain: { value: stateRef.current.grain },
        uTime: { value: 0 },
        uWave: { value: stateRef.current.wave },
        uFlip: { value: stateRef.current.faceUp ? 1 : 0 },
      },
      vertexShader: PAPER_SKY_LOBBY_CARD_VS,
      fragmentShader: PAPER_SKY_LOBBY_CARD_FS,
    });

    const cardsMesh = new THREE.InstancedMesh(cardGeo, cardMat, DECK_CARD_COUNT);
    cardsMesh.frustumCulled = false;
    pskyGroup.add(cardsMesh);
    scene.add(pskyGroup);

    // ── GROUP B: NORMAL ONAROOM WORLD PREVIEW (Shown when Host exits Paper Sky Lobby) ──
    const normalGroup = new THREE.Group();
    const normSkyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color('#295fd1') },
        mid: { value: new THREE.Color('#6199ed') },
        hor: { value: new THREE.Color('#cce0f7') },
      },
      vertexShader: 'varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `
        uniform vec3 top; uniform vec3 mid; uniform vec3 hor; varying vec3 vD;
        void main(){
          float y = clamp(abs(vD.y), 0.0, 1.0);
          vec3 c = mix(hor, mid, smoothstep(0.0, 0.22, y));
          c = mix(c, top, smoothstep(0.22, 0.85, y));
          if (vD.y < 0.0) c *= vec3(0.84, 0.89, 0.96);
          gl_FragColor = vec4(c, 1.0);
        }
      `,
    });
    const normSky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), normSkyMat);
    normalGroup.add(normSky);

    const floorGeo = new THREE.CircleGeometry(140, 64);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshBasicMaterial({
      color: '#9ec1f4',
      transparent: true,
      opacity: 0.72,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    normalGroup.add(floorMesh);

    const ringGeo = new THREE.RingGeometry(44, 46, 64);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = 0.08;
    normalGroup.add(ringMesh);

    const winGeo = new THREE.PlaneGeometry(16, 10);
    const winMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const w = new THREE.Mesh(winGeo, winMat);
      w.position.set(Math.sin(a) * 66, 9, -Math.cos(a) * 66);
      w.rotation.y = -a;
      normalGroup.add(w);
    }
    scene.add(normalGroup);

    // ── 4 SIMULATED ONAROOM PARTICIPANT ORBS (Always visible in both modes) ──
    const haloTex = makeHaloTexture();
    const orbSpecs = [
      { name: 'You (Host)', inner: '#8cc4ff', outer: '#2c62d8', angle: 0.2, radius: 11, talkFreq: 1.4 },
      { name: 'Sam', inner: '#ffb5a8', outer: '#e8443a', angle: 1.85, radius: 13.5, talkFreq: 2.1 },
      { name: 'Ari', inner: '#aef2bf', outer: '#28ad52', angle: 3.55, radius: 12.2, talkFreq: 1.1 },
      { name: 'Jules', inner: '#fff1a6', outer: '#e5b219', angle: 5.05, radius: 10.5, talkFreq: 1.75 },
    ];
    const orbSprites: {
      sp: THREE.Sprite;
      halo: THREE.Sprite;
      tag: THREE.Sprite;
      tex: THREE.CanvasTexture;
      tagTex: THREE.CanvasTexture;
      angle: number;
      radius: number;
      talkFreq: number;
      phase: number;
    }[] = [];

    orbSpecs.forEach((spec, idx) => {
      const tex = makeRadialOrbTexture(spec.inner, spec.outer);
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }),
      );
      sp.scale.setScalar(4.4);
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: haloTex,
          color: spec.outer,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          opacity: 0.25,
        }),
      );
      halo.scale.setScalar(7.6);
      const tagTex = makeNameTagTexture(spec.name, '#ffff66');
      const tag = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tagTex, transparent: true, depthWrite: false }),
      );
      tag.scale.set(6.4, 1.6, 1);
      scene.add(sp, halo, tag);
      orbSprites.push({
        sp,
        halo,
        tag,
        tex,
        tagTex,
        angle: spec.angle,
        radius: spec.radius,
        talkFreq: spec.talkFreq,
        phase: idx * 1.7,
      });
    });

    // Card pose interpolation state (zero allocations in frame loop)
    const curPoses: number[][] = [];
    const goalPoses: number[][] = [];
    for (let i = 0; i < DECK_CARD_COUNT; i++) {
      const p = computeCardFormationPose(
        i,
        DECK_CARD_COUNT,
        stateRef.current.formationIndex,
        stateRef.current.dealSeed,
      );
      const arr = [p.x, p.y, p.z, p.rx, p.ry, p.rz, p.scale];
      curPoses.push(arr.slice());
      goalPoses.push(arr.slice());
    }
    const _dummy = new THREE.Object3D();
    const _camGoal = new THREE.Vector3();
    const _lookGoal = new THREE.Vector3(0, 5.2, 0);

    let lastFormation = stateRef.current.formationIndex;
    let lastSeed = stateRef.current.dealSeed;
    let lastStyle = -1;
    let lastActive = !stateRef.current.active;
    let curFlip = stateRef.current.faceUp ? 1 : 0;

    // Smooth interactive orbit controls via pointer drag
    let yaw = 0;
    let yawTarget = 0;
    let pitch = 0.28;
    let pitchTarget = 0.28;
    let dragX = 0;
    let dragY = 0;
    let dragging = false;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      dragX = e.clientX;
      dragY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      yawTarget -= (e.clientX - dragX) * 0.0065;
      pitchTarget = Math.max(0.08, Math.min(0.85, pitchTarget + (e.clientY - dragY) * 0.0045));
      dragX = e.clientX;
      dragY = e.clientY;
    };
    const onUp = () => {
      dragging = false;
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const refreshGoals = (fm: number, sd: number) => {
      const order = Array.from({ length: DECK_CARD_COUNT }, (_, i) => i);
      let s = (sd * 9301 + 49297) % 233280;
      for (let i = order.length - 1; i > 0; i--) {
        s = (s * 9301 + 49297) % 233280;
        const j = Math.floor((s / 233280) * (i + 1));
        const tmp = order[i];
        order[i] = order[j];
        order[j] = tmp;
      }
      for (let i = 0; i < DECK_CARD_COUNT; i++) {
        cardIdxArr[i] = order[i];
        const p = computeCardFormationPose(i, DECK_CARD_COUNT, fm, sd);
        goalPoses[i][0] = p.x;
        goalPoses[i][1] = p.y;
        goalPoses[i][2] = p.z;
        goalPoses[i][3] = p.rx;
        goalPoses[i][4] = p.ry;
        goalPoses[i][5] = p.rz;
        goalPoses[i][6] = p.scale;
      }
      cardIdxAttr.needsUpdate = true;
    };

    const syncPixelRatio = (st: OnaroomLobbyState) => {
      const baseDpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      const scale = st.active ? (ONAROOM_STYLES[st.styleIndex]?.pixelScale ?? 0.8) : 0.8;
      renderer.setPixelRatio(Math.max(0.35, baseDpr * scale));
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
    };

    syncPixelRatio(stateRef.current);
    const onResize = () => syncPixelRatio(stateRef.current);
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      try {
        renderer.compile(scene, camera);
      } catch {
        // Ignore optional pre-warm failure
      }
    }

    let disposed = false;
    let frameId = 0;
    let prevNow = performance.now();
    let elapsed = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (st === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - prevNow) / 1000));
      prevNow = now;
      elapsed += dt;

      const st = stateRef.current;

      if (st.formationIndex !== lastFormation || st.dealSeed !== lastSeed) {
        lastFormation = st.formationIndex;
        lastSeed = st.dealSeed;
        refreshGoals(st.formationIndex, st.dealSeed);
      }
      if (st.styleIndex !== lastStyle || st.active !== lastActive) {
        lastStyle = st.styleIndex;
        lastActive = st.active;
        syncPixelRatio(st);
      }

      pskyGroup.visible = st.active;
      normalGroup.visible = !st.active;

      const mood = ONAROOM_MOODS[st.moodIndex] ?? ONAROOM_MOODS[0];
      skyMat.uniforms.uTop.value.set(mood.colors[0]);
      skyMat.uniforms.uMid.value.set(mood.colors[1]);
      skyMat.uniforms.uHor.value.set(mood.colors[2]);
      skyMat.uniforms.uPaper.value.set(mood.colors[3]);
      skyMat.uniforms.uStyle.value = st.styleIndex;
      skyMat.uniforms.uGrain.value = st.grain;
      skyMat.uniforms.uTime.value = elapsed;

      curFlip = THREE.MathUtils.damp(curFlip, st.faceUp ? 1 : 0, 7, dt);
      cardMat.uniforms.uStyle.value = st.styleIndex;
      cardMat.uniforms.uGrain.value = st.grain;
      cardMat.uniforms.uWave.value = st.wave;
      cardMat.uniforms.uTime.value = elapsed;
      cardMat.uniforms.uFlip.value = curFlip;

      // Update instanced card transforms smoothly
      const poseAlpha = 1 - Math.exp(-dt * 6.5);
      for (let i = 0; i < DECK_CARD_COUNT; i++) {
        const c = curPoses[i];
        const g = goalPoses[i];
        for (let k = 0; k < 7; k++) {
          c[k] += (g[k] - c[k]) * poseAlpha;
        }
        _dummy.position.set(c[0], c[1], c[2]);
        _dummy.rotation.set(c[3], c[4], c[5]);
        _dummy.scale.setScalar(c[6]);
        _dummy.updateMatrix();
        cardsMesh.setMatrixAt(i, _dummy.matrix);
      }
      cardsMesh.instanceMatrix.needsUpdate = true;

      // Animate 4 participant call orbs with gentle speech halo pulses
      for (let i = 0; i < orbSprites.length; i++) {
        const o = orbSprites[i];
        const a = o.angle + elapsed * 0.14;
        const ox = Math.sin(a) * o.radius;
        const oz = Math.cos(a) * o.radius;
        const oy = 3.8 + Math.sin(elapsed * 1.9 + o.phase) * 0.45;
        const voice = Math.max(0, Math.sin(elapsed * o.talkFreq + o.phase * 2.1));
        const talk = voice * voice * voice;
        o.sp.position.set(ox, oy, oz);
        o.sp.scale.setScalar(4.3 * (1 + talk * 0.14));
        o.halo.position.set(ox, oy, oz);
        o.halo.scale.setScalar(6.2 + talk * 4.5);
        (o.halo.material as THREE.SpriteMaterial).opacity = 0.14 + talk * 0.58;
        o.tag.position.set(ox, oy + 3.2, oz);
      }

      // Gentle auto-orbit unless dragging
      if (!dragging) yawTarget += dt * 0.08;
      yaw = THREE.MathUtils.damp(yaw, yawTarget, 5.5, dt);
      pitch = THREE.MathUtils.damp(pitch, pitchTarget, 5.5, dt);

      const dist = st.active ? 44 : 54;
      _camGoal.set(
        Math.sin(yaw) * Math.cos(pitch) * dist,
        6 + Math.sin(pitch) * dist * 0.85,
        Math.cos(yaw) * Math.cos(pitch) * dist,
      );
      camera.position.lerp(_camGoal, 1 - Math.exp(-dt * 5.2));
      camera.lookAt(_lookGoal);
      skyMesh.position.copy(camera.position);
      normSky.position.copy(camera.position);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      atlasTex.dispose();
      haloTex.dispose();
      cardGeo.dispose();
      cardMat.dispose();
      skyMesh.geometry.dispose();
      skyMat.dispose();
      normSky.geometry.dispose();
      normSkyMat.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      winGeo.dispose();
      winMat.dispose();
      for (const o of orbSprites) {
        o.tex.dispose();
        o.tagTex.dispose();
        (o.sp.material as THREE.SpriteMaterial).dispose();
        (o.halo.material as THREE.SpriteMaterial).dispose();
        (o.tag.material as THREE.SpriteMaterial).dispose();
      }
      renderer.dispose();
    };
  }, [open]);

  if (!open) return null;

  const surfaceClass = isDarkUi
    ? 'bg-[#0e192d]/95 text-[#f4efe4] border-[#f4efe4]/18'
    : 'bg-[#f7f3ea]/96 text-[#171614] border-[#171614]/18';
  const mutedInk = isDarkUi ? 'text-[#f4efe4]/68' : 'text-[#171614]/64';
  const btnIdle = isDarkUi
    ? 'border-[#f4efe4]/22 text-[#f4efe4] hover:bg-[#f4efe4]/12'
    : 'border-[#171614]/22 text-[#171614] hover:bg-[#171614]/8';
  const btnActive = isDarkUi
    ? 'bg-[#f2be22] text-[#111622] border-[#f2be22]'
    : 'bg-[#171614] text-[#f7f3ea] border-[#171614]';

  const handleDownloadPatchedHtml = () => {
    if (!patchPreview || !patchPreview.ok) return;
    playSfx?.('open');
    triggerDownload('onaroom-papersky-lobby.html', patchPreview.html, 'text/html;charset=utf-8');
    setDownloadNotice('Downloaded onaroom-papersky-lobby.html');
    window.setTimeout(() => setDownloadNotice(null), 3200);
  };

  const handleDownloadPluginJs = () => {
    playSfx?.('pop');
    const js = buildOnaroomPaperSkyRuntimeJs(lobbyState);
    triggerDownload('onaroom-papersky-plugin.js', js, 'text/javascript;charset=utf-8');
    setDownloadNotice('Downloaded onaroom-papersky-plugin.js');
    window.setTimeout(() => setDownloadNotice(null), 3200);
  };

  const handleCopyPluginJs = async () => {
    playSfx?.('pop');
    const js = buildOnaroomPaperSkyRuntimeJs(lobbyState);
    try {
      await navigator.clipboard.writeText(js);
      setCopiedPlugin(true);
      window.setTimeout(() => setCopiedPlugin(false), 2000);
    } catch {
      handleDownloadPluginJs();
    }
  };

  const handleCustomHtmlUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSourceHtml(reader.result);
        setSourceName(file.name);
        setLoadError(null);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-[92] overflow-hidden select-none"
      role="dialog"
      aria-label="ONAROOM Paper Sky Card Lobby Studio"
    >
      {/* Full-bleed isolated WebGL preview canvas */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing" />

      {/* ── TOP MINIMAL 3-ZONE BAR (Title · Host/Guest Perspective · Export/Close) ── */}
      <header className="pointer-events-none fixed top-3 inset-x-4 z-20 flex items-center justify-between gap-4">
        <div
          className={`pointer-events-auto px-3.5 py-2 border flex items-center gap-3 ${surfaceClass}`}
        >
          <span className="text-[13px] font-semibold tracking-tight whitespace-nowrap">
            ONAROOM Paper Sky Lobby
          </span>
          <span className={`hidden sm:inline text-[11.5px] font-mono tabular-nums whitespace-nowrap ${mutedInk}`}>
            {lobbyState.active
              ? `${activeStyle.shortLabel} · 2 draws · ${packetBytes} B sync · ${activeStyle.fillSavingsPct}% less fill`
              : 'Standard ONAROOM World'}
          </span>
        </div>

        {/* Center perspective switch: Host vs Guest */}
        <div className={`pointer-events-auto p-1 border flex items-center gap-1 ${surfaceClass}`}>
          <button
            type="button"
            onClick={() => {
              playSfx?.('tick');
              setRoleView('host');
            }}
            className={`px-3 h-7 text-[11.5px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              roleView === 'host' ? btnActive : 'opacity-75 hover:opacity-100'
            }`}
          >
            Host / Hub View
          </button>
          <button
            type="button"
            onClick={() => {
              playSfx?.('tick');
              setRoleView('guest');
            }}
            className={`px-3 h-7 text-[11.5px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              roleView === 'guest' ? btnActive : 'opacity-75 hover:opacity-100'
            }`}
          >
            Guest View
          </button>
        </div>

        {/* Right primary action: Export + Close */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playSfx?.('open');
              setExportOpen((v) => !v);
            }}
            className={`h-9 px-3.5 border text-[12px] font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
              exportOpen ? btnActive : surfaceClass
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export ONAROOM</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playSfx?.('back');
              onClose();
            }}
            aria-label="Close ONAROOM Studio"
            className={`w-9 h-9 border flex items-center justify-center cursor-pointer transition-colors ${surfaceClass}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ── EXPORT DRAWER (Drops cleanly from top-right only when toggled) ── */}
      {exportOpen && (
        <section
          className={`fixed top-15 right-4 z-30 w-[min(420px,calc(100vw-32px))] border p-4 shadow-2xl flex flex-col gap-3 ${surfaceClass}`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[13.5px] font-semibold tracking-tight">
              Patched ONAROOM Single-File Export
            </h2>
            <button
              type="button"
              onClick={() => setExportOpen(false)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="Hide export panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className={`text-[12px] leading-relaxed ${mutedInk}`}>
            Injects the 2-draw-call Paper Sky Card Lobby, 6 visual styles, host-only Trystero relay
            sync, and collapsible Uniform Deck Bar directly into ONAROOM with your current preset as
            default.
          </p>

          <div className={`border-y py-2.5 flex flex-col gap-1.5 text-[11.5px] font-mono tabular-nums ${isDarkUi ? 'border-[#f4efe4]/14' : 'border-[#171614]/12'}`}>
            <div className="flex items-center justify-between">
              <span className={mutedInk}>Source File</span>
              <span className="truncate max-w-[230px] font-medium">{sourceName}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className={mutedInk}>Hooks Verified</span>
              <span className="font-semibold">
                {patchPreview
                  ? `${patchPreview.hooksMatched} / ${patchPreview.hooksTotal} ${patchPreview.ok ? 'ready' : 'partial'}`
                  : loadError
                    ? 'Awaiting file'
                    : 'Loading...'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className={mutedInk}>Injected Footprint</span>
              <span>
                {patchPreview
                  ? `${(patchPreview.injectedBytes / 1024).toFixed(1)} KB · 0 extra WebGL contexts`
                  : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className={mutedInk}>Sync Packet Size</span>
              <span>{packetBytes} B (host-only · 10 Hz cap)</span>
            </div>
          </div>

          {loadError && <p className="text-[11.5px] text-amber-600">{loadError}</p>}
          {patchPreview && !patchPreview.ok && (
            <p className="text-[11.5px] text-amber-600">
              {patchPreview.warnings[0] ?? 'Some ONAROOM hooks did not match.'}
            </p>
          )}
          {downloadNotice && (
            <div className="text-[11.5px] font-medium">{downloadNotice}</div>
          )}

          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={!patchPreview?.ok}
              onClick={handleDownloadPatchedHtml}
              className={`h-10 px-4 border text-[12px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${btnActive}`}
            >
              <Download className="w-4 h-4" />
              <span>Download Patched ONAROOM index.html</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadPluginJs}
                className={`h-9 px-3 border text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${btnIdle}`}
              >
                <FileCode2 className="w-3.5 h-3.5" />
                <span>Plugin JS</span>
              </button>
              <button
                type="button"
                onClick={handleCopyPluginJs}
                className={`h-9 px-3 border text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${btnIdle}`}
              >
                {copiedPlugin ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPlugin ? 'Copied JS' : 'Copy JS'}</span>
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".html,text/html"
              onChange={handleCustomHtmlUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`h-8 px-3 border text-[11.5px] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${btnIdle}`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Load Custom ONAROOM HTML to Patch</span>
            </button>
          </div>
        </section>
      )}

      {/* ── BOTTOM COLLAPSIBLE LIVE UNIFORM DECK BAR (Exact ONAROOM Host/Guest Experience) ── */}
      {roleView === 'guest' ? (
        <div
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 px-4 py-2 border text-[12px] font-medium whitespace-nowrap shadow-lg ${surfaceClass}`}
        >
          {lobbyState.active
            ? `Paper Sky Lobby · ${activeStyle.label} · Synced from Room Host`
            : 'Standard ONAROOM Room · Host controls Paper Sky Lobby'}
        </div>
      ) : (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(860px,calc(100vw-24px))] flex flex-col items-center">
          {/* Collapse / Expand tab */}
          <button
            type="button"
            onClick={() => {
              playSfx?.('tick');
              setBarCollapsed((v) => !v);
            }}
            className={`px-3.5 h-7 border border-b-0 text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${surfaceClass}`}
          >
            {barCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>{barCollapsed ? 'Show Uniform Deck Bar (H)' : 'Hide Deck Bar (H)'}</span>
          </button>

          {!barCollapsed && (
            <div className={`w-full border px-3.5 py-3 shadow-2xl flex flex-col gap-2.5 ${surfaceClass}`}>
              {/* Row 1: Host Mode Toggle + 6 Ultra-Efficient Styles */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      playSfx?.('pop');
                      updateLobby({ active: !lobbyState.active });
                    }}
                    className={`h-8 px-3 border text-[11.5px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      lobbyState.active ? btnActive : btnIdle
                    }`}
                  >
                    {lobbyState.active ? 'Paper Sky Lobby: On' : 'Switch to Paper Sky Lobby'}
                  </button>

                  {lobbyState.active &&
                    ONAROOM_STYLES.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          playSfx?.('tick');
                          const defaultMoodIdx = ONAROOM_MOODS.findIndex(
                            (m) => m.id === st.defaultMood,
                          );
                          updateLobby({
                            styleIndex: st.index,
                            moodIndex: defaultMoodIdx >= 0 ? defaultMoodIdx : lobbyState.moodIndex,
                          });
                        }}
                        title={`${st.label} — ${st.note} (${st.fillSavingsPct}% less fill)`}
                        className={`h-8 px-2.5 border text-[11.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                          lobbyState.styleIndex === st.index ? btnActive : btnIdle
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 shrink-0 border border-black/25"
                          style={{ backgroundColor: st.swatch[1] }}
                        />
                        <span>{st.shortLabel}</span>
                      </button>
                    ))}
                </div>

                <span className={`text-[11px] font-mono tabular-nums whitespace-nowrap ${mutedInk}`}>
                  {lobbyState.active ? activeStyle.note : 'Mirror floor · 9 windows · birds active'}
                </span>
              </div>

              {/* Row 2: Formation, Flip, Deal & Mood Swatches (Zero-Rebake Uniforms Only) */}
              {lobbyState.active && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {ONAROOM_FORMATIONS.map((fm) => (
                        <button
                          key={fm.id}
                          type="button"
                          onClick={() => {
                            playSfx?.('tick');
                            updateLobby({ formationIndex: fm.index });
                          }}
                          className={`h-7 px-2.5 border text-[11.5px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                            lobbyState.formationIndex === fm.index ? btnActive : btnIdle
                          }`}
                        >
                          {fm.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          playSfx?.('pop');
                          updateLobby({ faceUp: !lobbyState.faceUp });
                        }}
                        className={`h-7 px-2.5 border text-[11.5px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          lobbyState.faceUp ? btnActive : btnIdle
                        }`}
                      >
                        {lobbyState.faceUp ? 'Faces Up' : 'Backs Up'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playSfx?.('pop');
                          updateLobby({ dealSeed: (lobbyState.dealSeed + 1) % 999 });
                        }}
                        className={`h-7 px-2.5 border text-[11.5px] font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${btnIdle}`}
                      >
                        <Shuffle className="w-3 h-3" />
                        <span>Deal</span>
                      </button>
                    </div>

                    {/* Sky / Paper Mood Swatches */}
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[11px] mr-0.5 ${mutedInk}`}>Sky</span>
                      {ONAROOM_MOODS.map((md) => (
                        <button
                          key={md.id}
                          type="button"
                          title={md.label}
                          aria-label={`Sky mood ${md.label}`}
                          onClick={() => {
                            playSfx?.('tick');
                            updateLobby({ moodIndex: md.index });
                          }}
                          className={`w-6 h-6 border flex items-center justify-center cursor-pointer transition-transform ${
                            lobbyState.moodIndex === md.index
                              ? 'scale-110 ring-1 ring-current'
                              : 'opacity-80 hover:opacity-100'
                          }`}
                          style={{
                            background: `linear-gradient(180deg, ${md.colors[0]} 0%, ${md.colors[1]} 55%, ${md.colors[2]} 100%)`,
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Row 3: Zero-Rebake Uniform Sliders (Grain / Dither & Fabric Wave) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-0.5">
                    <label className="flex items-center gap-2.5 text-[11.5px]">
                      <span className={`w-24 shrink-0 ${mutedInk}`}>Dither / Grain</span>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        value={lobbyState.grain}
                        onChange={(e) => updateLobby({ grain: parseFloat(e.target.value) })}
                        className="flex-1 accent-[#e6392e] cursor-pointer"
                      />
                      <span className="w-9 text-right font-mono tabular-nums text-[11px]">
                        {Math.round(lobbyState.grain * 100)}%
                      </span>
                    </label>
                    <label className="flex items-center gap-2.5 text-[11.5px]">
                      <span className={`w-24 shrink-0 ${mutedInk}`}>Fabric Wave</span>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        value={lobbyState.wave}
                        onChange={(e) => updateLobby({ wave: parseFloat(e.target.value) })}
                        className="flex-1 accent-[#e6392e] cursor-pointer"
                      />
                      <span className="w-9 text-right font-mono tabular-nums text-[11px]">
                        {Math.round(lobbyState.wave * 100)}%
                      </span>
                    </label>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
