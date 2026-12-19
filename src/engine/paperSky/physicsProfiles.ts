// Distinct Mathematical Physics Solvers for Paper Sky.
// Each profile runs its own genuine dynamics branch in KinematicController.ts:
//   - glide  (Airfoil):   Cl(alpha)*v^2 aerodynamic lift, induced drag, dive-energy flare
//   - arcade (Quantized): Variable jump-cut, crisp apex hang-time, instant stop, 8-way snap dash
//   - moon   (Orbital):   Low-G inertia, rechargeable thruster bursts, soft bounce restitution, card micro-gravity
//   - skate  (Carving):   Anisotropic edge grip, lateral-to-forward carve pumps, slope boost

import {
  DEFAULT_PHYSICS_TUNING,
  PhysicsSolverTuning,
} from '../optical/opticalSchema';

export type { PhysicsSolverTuning };
export { DEFAULT_PHYSICS_TUNING };

export type PhysicsProfileId = 'glide' | 'arcade' | 'moon' | 'skate';
export type PhysicsSolverKind = 'airfoil' | 'quantized' | 'orbital' | 'carving';

export interface PhysicsProfile {
  id: PhysicsProfileId;
  solverKind: PhysicsSolverKind;
  solverTitle: string;
  solverEquation: string;
  code: string;
  label: string;
  shortLabel: string;
  accentHex: string;
  feelNote: string;
  gravityUp: number;
  gravityDown: number;
  glideGravity: number;
  diveGravity: number;
  terminalFall: number;
  glideSinkCap: number;
  canGlide: boolean;
  jumpImpulse: number;
  airJumpBase: number;
  airJumpDecay: number;
  maxJumps: number;
  moveSpeed: number;
  groundAccel: number;
  groundDrag: number;
  airAccel: number;
  airDrag: number;
  maxAirSpeed: number;
  dashSpeed: number;
  dashDuration: number;
  dashCooldown: number;
  slideAccel: number;
  slideMaxSpeed: number;
  updraftMult: number;
  landingDamp: number;
  bankScale: number;
}

export const PHYSICS_PROFILES: PhysicsProfile[] = [
  {
    id: 'glide',
    solverKind: 'airfoil',
    solverTitle: 'Airfoil Lift & Induced Drag',
    solverEquation: 'L = Cl(α)·v² · Dive Energy → Upward Flare',
    code: 'P1',
    label: 'Paper Glide',
    shortLabel: 'GLIDE',
    accentHex: '#7bb5dd',
    feelNote: 'Airspeed-squared wing lift, dive-swoop flare & thermal banking',
    gravityUp: 19.5,
    gravityDown: 15.5,
    glideGravity: 6.2,
    diveGravity: 27.0,
    terminalFall: -9.8,
    glideSinkCap: -2.05,
    canGlide: true,
    jumpImpulse: 10.8,
    airJumpBase: 9.6,
    airJumpDecay: 0.7,
    maxJumps: 3,
    moveSpeed: 9.8,
    groundAccel: 14.0,
    groundDrag: 14.0,
    airAccel: 21.0,
    airDrag: 0.44,
    maxAirSpeed: 13.8,
    dashSpeed: 20.5,
    dashDuration: 0.24,
    dashCooldown: 0.68,
    slideAccel: 18.0,
    slideMaxSpeed: 18.5,
    updraftMult: 1.0,
    landingDamp: 0.78,
    bankScale: 1.0,
  },
  {
    id: 'arcade',
    solverKind: 'quantized',
    solverTitle: 'Quantized 8-Bit Platformer',
    solverEquation: 'Variable Jump-Cut · Apex Hang · 8-Way Snap Dash',
    code: 'P2',
    label: '8-Bit Arcade',
    shortLabel: 'ARCADE',
    accentHex: '#8bac0f',
    feelNote: 'Tap/hold variable jump cut, crisp apex hang & zero-drift stops',
    gravityUp: 26.8,
    gravityDown: 23.0,
    glideGravity: 23.0,
    diveGravity: 32.0,
    terminalFall: -14.5,
    glideSinkCap: -13.5,
    canGlide: false,
    jumpImpulse: 13.0,
    airJumpBase: 11.4,
    airJumpDecay: 0.5,
    maxJumps: 2,
    moveSpeed: 11.0,
    groundAccel: 34.0,
    groundDrag: 38.0,
    airAccel: 28.0,
    airDrag: 0.24,
    maxAirSpeed: 13.6,
    dashSpeed: 24.0,
    dashDuration: 0.16,
    dashCooldown: 0.44,
    slideAccel: 20.0,
    slideMaxSpeed: 19.5,
    updraftMult: 1.12,
    landingDamp: 0.86,
    bankScale: 0.72,
  },
  {
    id: 'moon',
    solverKind: 'orbital',
    solverTitle: 'Low-G Orbital & Thruster',
    solverEquation: '0.52g Inertia · RCS Vertical Jet · Soft Bounce',
    code: 'P3',
    label: 'Moon Drift',
    shortLabel: 'MOON',
    accentHex: '#c4b0ff',
    feelNote: 'Low-G inertia, hold-Space RCS lift jet & elastic card landings',
    gravityUp: 10.2,
    gravityDown: 8.0,
    glideGravity: 3.4,
    diveGravity: 19.0,
    terminalFall: -5.8,
    glideSinkCap: -1.15,
    canGlide: true,
    jumpImpulse: 8.9,
    airJumpBase: 8.2,
    airJumpDecay: 0.45,
    maxJumps: 4,
    moveSpeed: 8.8,
    groundAccel: 8.8,
    groundDrag: 6.2,
    airAccel: 15.8,
    airDrag: 0.68,
    maxAirSpeed: 13.6,
    dashSpeed: 17.8,
    dashDuration: 0.30,
    dashCooldown: 0.62,
    slideAccel: 13.5,
    slideMaxSpeed: 16.0,
    updraftMult: 1.28,
    landingDamp: 0.90,
    bankScale: 1.25,
  },
  {
    id: 'skate',
    solverKind: 'carving',
    solverTitle: 'Anisotropic Edge-Grip Carving',
    solverEquation: 'Low Forward Drag · Lateral Edge → Carve Pump',
    code: 'P4',
    label: 'Card Skate',
    shortLabel: 'SKATE',
    accentHex: '#f26a56',
    feelNote: 'Edge-grip carving pumps forward speed & carries ollie momentum',
    gravityUp: 18.8,
    gravityDown: 16.2,
    glideGravity: 8.4,
    diveGravity: 27.5,
    terminalFall: -11.4,
    glideSinkCap: -3.1,
    canGlide: true,
    jumpImpulse: 11.2,
    airJumpBase: 9.8,
    airJumpDecay: 0.65,
    maxJumps: 3,
    moveSpeed: 13.4,
    groundAccel: 6.8,
    groundDrag: 1.85,
    airAccel: 15.5,
    airDrag: 0.78,
    maxAirSpeed: 18.8,
    dashSpeed: 23.0,
    dashDuration: 0.22,
    dashCooldown: 0.54,
    slideAccel: 26.5,
    slideMaxSpeed: 24.5,
    updraftMult: 1.05,
    landingDamp: 0.97,
    bankScale: 1.55,
  },
];

export function getPhysicsProfile(id: PhysicsProfileId): PhysicsProfile {
  return PHYSICS_PROFILES.find((p) => p.id === id) ?? PHYSICS_PROFILES[0];
}

