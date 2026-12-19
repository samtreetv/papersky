// VortexThreeRig: Reusable Single-Draw-Call Three.js 3D Kinetic Card Vortex Rig
// Mounted natively inside Pascal3DEngine's Three.js scene AND in SanctuaryVortexStage.
// Zero per-frame heap allocations; shares sharedVortexMenuHub + VortexAtlasBakery.

import * as THREE from 'three';
import {
  VORTEX_CARD_COUNT,
  sharedVortexMenuHub,
} from './vortexMenuKernel';

const THREE_VORTEX_VS = /* glsl */ `
  attribute vec4 aVortexMeta; // x=slot, y=hover, z=active, w=alpha

  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying float vFace;
  varying vec4 vMeta;

  void main() {
    vUv = uv;
    vMeta = aVortexMeta;
    // BoxGeometry front (+Z) and back (-Z) faces have abs(normal.z) > 0.5
    vFace = step(0.5, abs(normal.z));

    vec4 localPos = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      mat4 instMat = instanceMatrix;
      vec4 wp = modelMatrix * instMat * localPos;
      vNormalW = normalize(mat3(modelMatrix) * mat3(instMat) * normal);
    #else
      vec4 wp = modelMatrix * localPos;
      vNormalW = normalize(mat3(modelMatrix) * normal);
    #endif

    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const THREE_VORTEX_FS = /* glsl */ `
  uniform sampler2D uVortexAtlas;
  uniform float uNegativePolarity;

  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying float vFace;
  varying vec4 vMeta;

  void main() {
    float alpha = vMeta.w;
    if (alpha < 0.02) discard;

    float slot = floor(vMeta.x + 0.5);
    float hover = vMeta.y;
    float active = vMeta.z;

    float col = mod(slot, 8.0);
    float row = floor(slot / 8.0);
    // Three.js CanvasTexture has flipY=true by default: row 0 is at top (v near 1.0)
    float u = (col + vUv.x) / 8.0;
    float v = 1.0 - (row + (1.0 - vUv.y)) / 4.0;
    vec2 tileUv = vec2(u, v);

    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(vec3(0.35, 0.72, 0.58));

    float ndl = 0.78 + 0.25 * max(dot(N, L), 0.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.5);

    vec3 accentCol = uNegativePolarity > 0.5
      ? vec3(0.95, 0.78, 0.43)
      : vec3(0.76, 0.19, 0.16);
    vec3 edgeCol = uNegativePolarity > 0.5
      ? vec3(0.24, 0.27, 0.34)
      : vec3(0.84, 0.78, 0.67);

    vec3 baseCol;
    if (vFace > 0.5) {
      baseCol = texture2D(uVortexAtlas, tileUv).rgb * ndl;
    } else {
      baseCol = mix(edgeCol, accentCol, max(active * 0.65, hover * 0.85)) * ndl;
    }

    float edgeMask = max(
      smoothstep(0.45, 0.5, abs(vUv.x - 0.5)),
      smoothstep(0.46, 0.5, abs(vUv.y - 0.5))
    );
    baseCol += accentCol * (hover * 0.26 + active * 0.10) * (0.35 + edgeMask * 1.1 + fresnel * 0.85);

    gl_FragColor = vec4(baseCol, alpha * 0.96);
  }
`;

export class VortexThreeRig {
  public readonly mesh: THREE.InstancedMesh;
  private readonly geometry: THREE.BoxGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly atlasTex: THREE.CanvasTexture;
  private readonly metaAttr: THREE.InstancedBufferAttribute;
  private atlasVersion = -1;

  // Zero-alloc scratch objects
  private readonly _raycaster = new THREE.Raycaster();
  private readonly _ndc = new THREE.Vector2();
  private readonly _camPos = new THREE.Vector3();
  private readonly _camRight = new THREE.Vector3();
  private readonly _camUp = new THREE.Vector3();
  private readonly _camFwd = new THREE.Vector3();

  constructor(maxAnisotropy = 4) {
    this.atlasTex = new THREE.CanvasTexture(sharedVortexMenuHub.bakery.canvas);
    this.atlasTex.colorSpace = THREE.SRGBColorSpace;
    this.atlasTex.minFilter = THREE.LinearFilter;
    this.atlasTex.magFilter = THREE.LinearFilter;
    this.atlasTex.anisotropy = Math.min(8, maxAnisotropy);
    this.atlasTex.generateMipmaps = false;

    this.geometry = new THREE.BoxGeometry(1, 1, 1);
    const metaArray = new Float32Array(VORTEX_CARD_COUNT * 4);
    this.metaAttr = new THREE.InstancedBufferAttribute(metaArray, 4);
    this.metaAttr.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('aVortexMeta', this.metaAttr);

    this.material = new THREE.ShaderMaterial({
      vertexShader: THREE_VORTEX_VS,
      fragmentShader: THREE_VORTEX_FS,
      uniforms: {
        uVortexAtlas: { value: this.atlasTex },
        uNegativePolarity: { value: 0 },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.FrontSide,
    });

    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, VORTEX_CARD_COUNT);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 950;
    this.mesh.visible = false;
  }

  public update(dt: number, camera: THREE.PerspectiveCamera, elapsed: number): void {
    camera.updateMatrixWorld();
    const e = camera.matrixWorld.elements;
    this._camRight.set(e[0], e[1], e[2]).normalize();
    this._camUp.set(e[4], e[5], e[6]).normalize();
    // Three.js camera looks down -Z in local space
    this._camFwd.set(-e[8], -e[9], -e[10]).normalize();
    this._camPos.setFromMatrixPosition(camera.matrixWorld);

    sharedVortexMenuHub.step(
      dt,
      this._camPos.x,
      this._camPos.y,
      this._camPos.z,
      this._camRight.x,
      this._camRight.y,
      this._camRight.z,
      this._camUp.x,
      this._camUp.y,
      this._camUp.z,
      this._camFwd.x,
      this._camFwd.y,
      this._camFwd.z,
      elapsed,
    );

    if (!sharedVortexMenuHub.isActiveOrAnimating()) {
      this.mesh.visible = false;
      return;
    }

    const ver = sharedVortexMenuHub.ensureAtlasBaked();
    if (ver !== this.atlasVersion) {
      this.atlasTex.needsUpdate = true;
      this.atlasVersion = ver;
    }

    (this.mesh.instanceMatrix.array as Float32Array).set(sharedVortexMenuHub.instanceMatrices);
    this.mesh.instanceMatrix.needsUpdate = true;

    (this.metaAttr.array as Float32Array).set(sharedVortexMenuHub.instanceMeta);
    this.metaAttr.needsUpdate = true;

    this.material.uniforms.uNegativePolarity.value = sharedVortexMenuHub.isNegativePolarity()
      ? 1.0
      : 0.0;
    this.mesh.visible = true;
  }

  public pickNdc(ndcX: number, ndcY: number, camera: THREE.PerspectiveCamera) {
    this._ndc.set(ndcX, ndcY);
    this._raycaster.setFromCamera(this._ndc, camera);
    const o = this._raycaster.ray.origin;
    const d = this._raycaster.ray.direction;
    return sharedVortexMenuHub.pickRay(o.x, o.y, o.z, d.x, d.y, d.z, ndcX, ndcY);
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.atlasTex.dispose();
  }
}
