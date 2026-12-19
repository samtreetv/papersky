// RoomWorldPhysics: Map-Native Perceptual Physics Solvers & 3-Way Camera Rig
// Powers the Destination Rooms (Masada Water, Nest Sky/Bird-POV, Rock-It Low-G Space)
// with shared analytic geometry & wave equations matching RoomWorldEngine.ts GLSL.

import type { WorldMapId } from './deckSystem';
import {
  DEFAULT_PHYSICS_TUNING,
  PhysicsSolverTuning,
} from './optical/opticalSchema';

export type RoomCameraMode = 'orbit' | 'explore' | 'zenith';

export interface RoomInputState {
  forward: number; // -1..1
  strafe: number; // -1..1
  actionPressed: boolean; // Space edge press (Kick Surface / Wingbeat / RCS Up)
  actionHeld: boolean; // Space held
  diveHeld: boolean; // Shift held (Underwater Dive / Bird Dive / RCS Down)
  stabilizePressed: boolean; // C press (Zero-G RCS Stabilize brake)
}

export interface RoomPhysicsTelemetry {
  worldMap: WorldMapId;
  cameraMode: RoomCameraMode;
  stateLabel: string;
  altitudeM: number;
  speedKt: number;
  submersion: number; // 0 = dry, >0 = submerged depth
  inThermal: boolean;
}

export interface RoomExplorerState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  roll: number;
  onSolid: boolean;
  submersion: number; // 0..1 visual underwater factor
  inThermal: boolean;
  wingbeatCooldown: number;
  splashX: number;
  splashZ: number;
  splashAge: number; // seconds since last water splash
  stateLabel: string;
}

export interface CameraBasis {
  pos: [number, number, number];
  fwd: [number, number, number];
  right: [number, number, number];
  up: [number, number, number];
  fovScale: number;
}

/**
 * Shared analytic water surface height for Masada (matches GLSL masadaWaterHeight exactly).
 */
export function masadaWaterHeight(x: number, z: number, t: number, wind: number): number {
  const amp = 0.08 + wind * 0.16;
  const sp = 0.9 + wind * 1.4;
  return (
    Math.sin(x * 0.55 + t * sp) * amp * 0.6 +
    Math.cos(z * 0.48 - t * sp * 0.82) * amp * 0.45 +
    Math.sin((x + z) * 0.32 + t * sp * 0.65) * amp * 0.25
  );
}

/**
 * Shared Masada plateau radius at azimuth angle (matches GLSL renderMasada mesa).
 */
export function masadaMesaRadius(x: number, z: number): number {
  const ang = Math.atan2(z, x);
  return 5.65 - 0.25 * Math.sin(ang * 5.0) - 0.15 * Math.cos(ang * 3.0);
}

/**
 * 4 sunlit rising thermal columns around the Nest eyrie (shared with GLSL thermal shimmer).
 */
export const NEST_THERMALS: ReadonlyArray<{ x: number; z: number; radius: number; lift: number }> = [
  { x: 9.2, z: -6.5, radius: 3.4, lift: 5.8 },
  { x: -10.4, z: -4.2, radius: 3.6, lift: 6.2 },
  { x: 4.5, z: 10.6, radius: 3.5, lift: 5.6 },
  { x: -7.2, z: 9.0, radius: 3.2, lift: 6.0 },
];

export function createInitialRoomExplorer(worldMap: WorldMapId): RoomExplorerState {
  if (worldMap === 'masada') {
    return {
      x: 0,
      y: 2.02,
      z: 3.4,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      pitch: -0.08,
      roll: 0,
      onSolid: true,
      submersion: 0,
      inThermal: false,
      wingbeatCooldown: 0,
      splashX: 0,
      splashZ: 0,
      splashAge: 10,
      stateLabel: 'MESA WALK',
    };
  }
  if (worldMap === 'nest') {
    return {
      x: 0,
      y: 2.35,
      z: 1.8,
      vx: 0,
      vy: 0,
      vz: -5.4,
      yaw: 0,
      pitch: -0.05,
      roll: 0,
      onSolid: false,
      submersion: 0,
      inThermal: false,
      wingbeatCooldown: 0,
      splashX: 0,
      splashZ: 0,
      splashAge: 10,
      stateLabel: 'SOARING',
    };
  }
  // rock-it
  return {
    x: 0,
    y: 1.65,
    z: 3.1,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: -0.05,
    roll: 0,
    onSolid: true,
    submersion: 0,
    inThermal: false,
    wingbeatCooldown: 0,
    splashX: 0,
    splashZ: 0,
    splashAge: 10,
    stateLabel: 'MAG DECK',
  };
}

/**
 * Steps the active destination world's map-native physics solver.
 */
export function stepRoomWorldPhysics(
  state: RoomExplorerState,
  worldMap: WorldMapId,
  input: RoomInputState,
  time: number,
  dt: number,
  wind: number,
  tuning: PhysicsSolverTuning = DEFAULT_PHYSICS_TUNING,
) {
  const gScale = Math.max(0.4, Math.min(2.0, tuning.gravityScale));
  const liftScale = Math.max(0.4, Math.min(2.0, tuning.liftOrBuoyancy));
  const gripScale = Math.max(0.4, Math.min(2.0, tuning.dragOrGrip));
  const windScale = Math.max(0.0, Math.min(1.5, tuning.windCoupling));

  state.splashAge = Math.min(12, state.splashAge + dt);
  if (state.wingbeatCooldown > 0) {
    state.wingbeatCooldown = Math.max(0, state.wingbeatCooldown - dt);
  }
  state.inThermal = false;

  const fwdX = -Math.sin(state.yaw);
  const fwdZ = -Math.cos(state.yaw);
  const rightX = Math.cos(state.yaw);
  const rightZ = -Math.sin(state.yaw);

  if (worldMap === 'masada') {
    // ── MASADA: Stepped Limestone Plateau + Archimedes Buoyancy + Animated Waves + Underwater Dive ──
    const r = Math.hypot(state.x, state.z);
    const mesaR = masadaMesaRadius(state.x, state.z);
    const waterY = masadaWaterHeight(state.x, state.z, time, wind);
    const eyeHeight = 1.45;
    const footY = state.y - eyeHeight;

    // Determine if above or on the limestone plateau (y ≈ 1.95)
    const overMesa = r < mesaR - 0.15;
    const wasSubmerged = state.submersion > 0.05;

    const wishX = fwdX * input.forward + rightX * input.strafe;
    const wishZ = fwdZ * input.forward + rightZ * input.strafe;
    const wishLen = Math.hypot(wishX, wishZ);
    const wx = wishLen > 0.01 ? wishX / wishLen : 0;
    const wz = wishLen > 0.01 ? wishZ / wishLen : 0;

    if (overMesa && footY >= 1.55) {
      // Walking on sun-baked stone plateau
      const moveSpd = 5.6;
      const accel = Math.min(1, dt * (wishLen > 0.05 ? 10.0 : 12.0) * gripScale);
      state.vx += (wx * moveSpd - state.vx) * accel;
      state.vz += (wz * moveSpd - state.vz) * accel;
      state.vy -= 17.5 * gScale * dt;

      if (state.onSolid && input.actionPressed) {
        state.vy = 6.8 * (0.85 + 0.15 * liftScale);
        state.onSolid = false;
      }

      state.x += state.vx * dt;
      state.y += state.vy * dt;
      state.z += state.vz * dt;

      const nextFootY = state.y - eyeHeight;
      if (nextFootY <= 1.96 && state.vy <= 0) {
        state.y = 1.96 + eyeHeight;
        state.vy = 0;
        state.onSolid = true;
      }
      state.submersion += (0 - state.submersion) * Math.min(1, dt * 8);
      state.roll += (-input.strafe * 0.04 - state.roll) * Math.min(1, dt * 8);
      state.stateLabel = r < 2.35 ? 'REFLECTING POOL' : state.onSolid ? 'MESA WALK' : 'LEAP';
    } else {
      // In open sea or airborne over water
      state.onSolid = false;
      const bodyCenterY = state.y - 0.55;
      const depth = waterY - bodyCenterY; // >0 when submerged

      if (depth > -0.35) {
        // Trigger splash ring when breaking into the water from above
        if (!wasSubmerged && state.vy < -2.2) {
          state.splashX = state.x;
          state.splashZ = state.z;
          state.splashAge = 0.0;
        }
        // Archimedes buoyancy proportional to displaced depth
        const clampedDepth = Math.max(0, Math.min(2.6, depth + 0.35));
        const buoyancyAccel = clampedDepth * 14.5 * liftScale;
        const diveForce = input.diveHeld ? -11.5 : 0.0;
        const surfaceKick = input.actionHeld ? 7.8 * liftScale : 0.0;
        if (input.actionPressed && depth < 0.85) {
          state.vy = Math.max(state.vy, 5.2 * liftScale);
          state.splashX = state.x;
          state.splashZ = state.z;
          state.splashAge = 0.0;
        }

        state.vy += (buoyancyAccel + diveForce + surfaceKick - 9.8 * gScale) * dt;
        // Quadratic water viscosity drag
        const vDrag = Math.pow(Math.max(0.06, 0.22 / gripScale), dt);
        state.vy *= vDrag;

        // Directional wave push + swimming propulsion
        const wavePushX = Math.cos(state.x * 0.55 + time * (0.9 + wind * 1.4)) * (0.55 + wind * 1.4) * windScale;
        const wavePushZ = -Math.sin(state.z * 0.48 - time * (0.75 + wind)) * (0.45 + wind * 1.1) * windScale;
        const swimSpd = input.diveHeld ? 5.2 : 4.4;
        state.vx += (wx * swimSpd + wavePushX - state.vx) * Math.min(1, dt * 4.5 * gripScale);
        state.vz += (wz * swimSpd + wavePushZ - state.vz) * Math.min(1, dt * 4.5 * gripScale);

        state.x += state.vx * dt;
        state.y += state.vy * dt;
        state.z += state.vz * dt;

        // Prevent sinking below seabed (-5.5m)
        if (state.y < -5.2) {
          state.y = -5.2;
          state.vy = Math.max(0, state.vy);
        }

        const eyeDepth = waterY - state.y;
        const targetSub = eyeDepth > 0 ? Math.min(1.0, 0.35 + eyeDepth * 0.45) : 0.0;
        state.submersion += (targetSub - state.submersion) * Math.min(1, dt * 10);
        state.roll += (-input.strafe * 0.07 + Math.sin(time * 1.8) * 0.025 - state.roll) * Math.min(1, dt * 5);
        state.stateLabel =
          eyeDepth > 0.08
            ? `SUBMERGED ${eyeDepth.toFixed(1)}M`
            : input.actionHeld
              ? 'SURFACE KICK'
              : 'BUOYANT SWIM';
      } else {
        // Falling toward sea
        state.vy -= 16.5 * gScale * dt;
        state.vx += wx * 4.0 * dt;
        state.vz += wz * 4.0 * dt;
        state.x += state.vx * dt;
        state.y += state.vy * dt;
        state.z += state.vz * dt;
        state.submersion += (0 - state.submersion) * Math.min(1, dt * 8);
        state.stateLabel = 'AIRBORNE';
      }

      // Soft stone cliff bounce if swimming into the mesa side wall while below rim
      const nextR = Math.hypot(state.x, state.z);
      const nextMesaR = masadaMesaRadius(state.x, state.z);
      if (nextR < nextMesaR + 0.35 && state.y - eyeHeight < 1.55) {
        const inv = 1 / Math.max(0.01, nextR);
        state.x = state.x * inv * (nextMesaR + 0.36);
        state.z = state.z * inv * (nextMesaR + 0.36);
      }
    }

    // Keep within scenic basin radius (32m)
    const dist = Math.hypot(state.x, state.z);
    if (dist > 32) {
      state.x = (state.x / dist) * 32;
      state.z = (state.z / dist) * 32;
    }
    return;
  }

  if (worldMap === 'nest') {
    // ── NEST: Bird-POV Aerodynamics — Pitch trades airspeed/altitude, Roll banks coordinated turns, Space = Wingbeat, Thermals ──
    const bankTarget = -input.strafe * 0.56;
    state.roll += (bankTarget - state.roll) * Math.min(1, dt * 5.2);
    // Coordinated aerodynamic turn proportional to bank roll
    state.yaw += state.roll * 1.48 * dt;

    // Pitch control via W/S (W pitches gently forward/dives for speed, S pulls nose up into glide)
    const pitchCmd = input.diveHeld ? -0.45 : -input.forward * 0.32;
    state.pitch = Math.max(-0.68, Math.min(0.62, state.pitch + pitchCmd * dt * 1.45));
    if (Math.abs(input.forward) < 0.05 && !input.diveHeld) {
      // Gentle trim back toward level horizon
      state.pitch += (-0.04 - state.pitch) * Math.min(1, dt * 1.1);
    }

    const dirX = -Math.sin(state.yaw) * Math.cos(state.pitch);
    const dirY = Math.sin(state.pitch);
    const dirZ = -Math.cos(state.yaw) * Math.cos(state.pitch);

    let speed = Math.hypot(state.vx, state.vy, state.vz);
    if (speed < 3.5) speed = 5.5;

    // Wingbeat impulse on Space
    let beating = false;
    if (input.actionPressed && state.wingbeatCooldown <= 0) {
      beating = true;
      state.wingbeatCooldown = 0.34;
      speed = Math.min(18.5, speed + 3.4 * liftScale);
      state.vy += 3.6 * liftScale;
      state.pitch = Math.min(0.45, state.pitch + 0.14);
    }

    // Energy conservation: diving builds airspeed, climbing trades speed for altitude
    const pitchAccel = -Math.sin(state.pitch) * 9.8 * gScale;
    const drag = (0.042 * speed * speed) * gripScale;
    const cruiseThrust = 2.6 * liftScale;
    speed = Math.max(4.4, Math.min(20.0, speed + (pitchAccel + cruiseThrust - drag) * dt));

    // Lift opposes gravity as speed^2
    const lift = Math.min(11.5, 0.14 * speed * speed * liftScale);
    const netVert = (lift - 9.2 * gScale) * 0.35;

    // Check 4 sunlit rising thermal columns
    let thermalBoost = 0;
    for (const th of NEST_THERMALS) {
      const d = Math.hypot(state.x - th.x, state.z - th.z);
      if (d < th.radius && state.y > -2.5 && state.y < 16.0) {
        state.inThermal = true;
        thermalBoost = th.lift * (1 - d / th.radius * 0.45) * liftScale;
        break;
      }
    }

    // Wind drift
    const windX = Math.cos(time * 0.25) * wind * 1.4 * windScale;
    const windZ = Math.sin(time * 0.18) * wind * 1.1 * windScale;

    state.vx = dirX * speed + windX;
    state.vy = dirY * speed + (netVert + thermalBoost) * dt * 6.0;
    state.vz = dirZ * speed + windZ;

    state.x += state.vx * dt;
    state.y += state.vy * dt;
    state.z += state.vz * dt;

    // Soft cloud deck floor bounce (-2.4m) & upper sky ceiling (18m)
    if (state.y < -2.2) {
      state.y = -2.2;
      state.pitch = Math.max(0.12, state.pitch);
      state.vy = Math.abs(state.vy) * 0.4 + 2.2;
    } else if (state.y > 18.0) {
      state.y = 18.0;
      state.pitch = Math.min(-0.08, state.pitch);
    }

    // Keep inside soaring sky sanctuary (radius 34m) with gentle bank-home nudge
    const dist = Math.hypot(state.x, state.z);
    if (dist > 34) {
      const toCenterYaw = Math.atan2(state.x, state.z);
      let diff = toCenterYaw - state.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      state.yaw += diff * Math.min(1, dt * 2.4);
    }

    state.submersion = 0;
    state.stateLabel = state.inThermal
      ? 'THERMAL LIFT'
      : beating
        ? 'WINGBEAT'
        : input.diveHeld || state.pitch < -0.25
          ? 'SWOOP DIVE'
          : 'BIRD SOAR';
    return;
  }

  // ── ROCK-IT: Low-G Orbital Space Platform + 3D Inertial Drift + RCS Thrusters + Monolith Gravity ──
  const octR = Math.max(
    Math.max(Math.abs(state.x), Math.abs(state.z)),
    (Math.abs(state.x) + Math.abs(state.z)) * 0.7071,
  );
  const rcsAccel = 6.2 * liftScale;

  // WASD fires horizontal RCS thrusters; Space = Up RCS, Shift = Down RCS
  const thrustX = (fwdX * input.forward + rightX * input.strafe) * rcsAccel;
  const thrustZ = (fwdZ * input.forward + rightZ * input.strafe) * rcsAccel;
  let thrustY = 0;
  if (input.actionHeld) thrustY += 6.4 * liftScale;
  if (input.diveHeld) thrustY -= 6.4 * liftScale;

  // Radial micro-gravity toward central octagonal slab & two orbiting monolith stones
  const toCenterDist = Math.hypot(state.x, state.y - 0.5, state.z);
  const slabPull = toCenterDist > 1.2 ? (2.2 * gScale) / (1.0 + toCenterDist * 0.14) : 0;
  const gx = (-state.x / Math.max(0.5, toCenterDist)) * slabPull;
  const gy = (-(state.y - 0.5) / Math.max(0.5, toCenterDist)) * slabPull - (octR < 4.9 ? 2.4 * gScale : 0.35 * gScale);
  const gz = (-state.z / Math.max(0.5, toCenterDist)) * slabPull;

  // Orbiting monolith stone #1 & #2 local micro-wells
  const oAng = time * 0.28;
  const s1x = Math.cos(oAng) * 6.8;
  const s1y = 0.9 + Math.sin(time * 1.1) * 0.35;
  const s1z = Math.sin(oAng) * 6.8;
  const d1 = Math.hypot(s1x - state.x, s1y - state.y, s1z - state.z);
  const s1Pull = d1 > 1.1 && d1 < 5.5 ? (1.8 * gScale) / (d1 * d1) : 0;

  state.vx += (thrustX + gx + (s1x - state.x) * s1Pull) * dt;
  state.vy += (thrustY + gy + (s1y - state.y) * s1Pull) * dt;
  state.vz += (thrustZ + gz + (s1z - state.z) * s1Pull) * dt;

  // Stabilize brake (C key or virtual Stabilize button) kills all 3D drift cleanly
  if (input.stabilizePressed) {
    state.vx *= 0.12;
    state.vy *= 0.12;
    state.vz *= 0.12;
  } else {
    // Vacuum near-zero damping (slightly stronger if standing on mag-deck)
    const damp = state.onSolid ? Math.pow(0.18, dt * gripScale) : Math.pow(0.86, dt * gripScale);
    state.vx *= damp;
    state.vy *= state.onSolid ? damp : Math.pow(0.88, dt * gripScale);
    state.vz *= damp;
  }

  // Cap max orbital drift speed
  const spd = Math.hypot(state.vx, state.vy, state.vz);
  if (spd > 13.5) {
    state.vx = (state.vx / spd) * 13.5;
    state.vy = (state.vy / spd) * 13.5;
    state.vz = (state.vz / spd) * 13.5;
  }

  state.x += state.vx * dt;
  state.y += state.vy * dt;
  state.z += state.vz * dt;

  // Octagonal slab magnetic deck floor (y = 0.28, eye = +1.35)
  state.onSolid = false;
  const nextOctR = Math.max(
    Math.max(Math.abs(state.x), Math.abs(state.z)),
    (Math.abs(state.x) + Math.abs(state.z)) * 0.7071,
  );
  if (nextOctR < 4.75 && state.y <= 1.66 && state.y >= 0.4 && state.vy <= 0.1) {
    state.y = 1.66;
    state.vy = 0;
    state.onSolid = true;
  }

  // Soft orbital tether at radius 24m
  const orbR = Math.hypot(state.x, state.y, state.z);
  if (orbR > 24) {
    const scale = 24 / orbR;
    state.x *= scale;
    state.y *= scale;
    state.z *= scale;
    state.vx *= -0.25;
    state.vy *= -0.25;
    state.vz *= -0.25;
  }

  state.submersion = 0;
  state.roll += (-input.strafe * 0.08 - state.roll) * Math.min(1, dt * 4);
  state.stateLabel = input.stabilizePressed
    ? 'STABILIZING'
    : thrustY > 0.5
      ? 'RCS THRUST +'
      : thrustY < -0.5
        ? 'RCS THRUST −'
        : state.onSolid
          ? 'MAG DECK'
          : 'ZERO-G DRIFT';
}

function normalize3(x: number, y: number, z: number): [number, number, number] {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

function cross3(
  a: [number, number, number],
  b: [number, number, number],
): [number, number, number] {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

/**
 * Computes the exact camera basis (pos, fwd, right, up, fovScale) for Orbit, Explore, or Zenith Top-View.
 */
export function computeRoomCameraBasis(
  mode: RoomCameraMode,
  worldMap: WorldMapId,
  orbitYaw: number,
  orbitPitch: number,
  explorer: RoomExplorerState,
): CameraBasis {
  if (mode === 'zenith') {
    // Pure Top-Down Cartographic Zenith View (also directly readable by our Tier B Zenith Decompiler!)
    const h = worldMap === 'masada' ? 17.5 : worldMap === 'nest' ? 14.5 : 16.5;
    const pos: [number, number, number] = [0.0, h, 0.02];
    const fwd = normalize3(0.0, -1.0, -0.0012);
    const right: [number, number, number] = [1.0, 0.0, 0.0];
    const up = normalize3(...cross3(right, fwd));
    return { pos, fwd, right, up, fovScale: 1.25 };
  }

  if (mode === 'explore') {
    const cp = Math.cos(explorer.pitch);
    const sp = Math.sin(explorer.pitch);
    const cy = Math.cos(explorer.yaw);
    const sy = Math.sin(explorer.yaw);
    const fwd = normalize3(-sy * cp, sp, -cy * cp);
    const worldUp: [number, number, number] = [0, 1, 0];
    const rawRight = normalize3(...cross3(fwd, worldUp));
    const rawUp = normalize3(...cross3(rawRight, fwd));

    // Apply subtle bank roll (pronounced in Nest Bird-POV!)
    const cr = Math.cos(explorer.roll);
    const sr = Math.sin(explorer.roll);
    const right: [number, number, number] = [
      rawRight[0] * cr + rawUp[0] * sr,
      rawRight[1] * cr + rawUp[1] * sr,
      rawRight[2] * cr + rawUp[2] * sr,
    ];
    const up: [number, number, number] = [
      rawUp[0] * cr - rawRight[0] * sr,
      rawUp[1] * cr - rawRight[1] * sr,
      rawUp[2] * cr - rawRight[2] * sr,
    ];
    const speed = Math.hypot(explorer.vx, explorer.vy, explorer.vz);
    const fovScale = worldMap === 'nest' ? Math.max(1.12, 1.38 - speed * 0.012) : 1.35;
    return {
      pos: [explorer.x, explorer.y, explorer.z],
      fwd,
      right,
      up,
      fovScale,
    };
  }

  // Default: Scenic Orbit around central sanctuary
  const dist = worldMap === 'nest' ? 7.8 : worldMap === 'rock-it' ? 9.4 : 9.8;
  const cp = Math.cos(orbitPitch);
  const sp = Math.sin(orbitPitch);
  const cy = Math.cos(orbitYaw);
  const sy = Math.sin(orbitYaw);
  const pos: [number, number, number] = [
    sy * cp * dist,
    sp * dist + (worldMap === 'masada' ? 3.2 : 2.1),
    cy * cp * dist,
  ];
  const target: [number, number, number] = [0.0, worldMap === 'masada' ? 1.5 : 0.4, 0.0];
  const fwd = normalize3(target[0] - pos[0], target[1] - pos[1], target[2] - pos[2]);
  const right = normalize3(...cross3(fwd, [0, 1, 0]));
  const up = normalize3(...cross3(right, fwd));
  return { pos, fwd, right, up, fovScale: 1.45 };
}
