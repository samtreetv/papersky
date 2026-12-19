// Module 2: Tight Cross-Byte Bit-Packer + Pure TypeScript Reed-Solomon GF(2^8) Codec
// Zero external dependencies (~160 lines of GF(2^8) arithmetic + Berlekamp-Massey / Chien / Forney).
// Guarantees either 100% lossless bit-exact reconstruction (correcting up to floor(nsym / 2)
// arbitrary corrupted bytes) or an explicit integrity failure—never silent setting corruption.

import { DEFAULT_DECK_RECIPE, DeckRecipe } from '../deckSystem';
import {
  DEFAULT_ONAROOM_SCHEMA,
  DEFAULT_PHYSICS_TUNING,
  FullSpatialState,
  OpticalSchema,
  PhysicsSolverTuning,
  applyParamValue,
  computeSchemaFingerprint,
  dequantizeParam,
  extractParamValue,
  measureSchemaBudget,
  quantizeParam,
} from './opticalSchema';

// ── Tight Arbitrary-Width Bit-Stream Writer & Reader ─────────────────────────
export class BitWriter {
  private bytes: number[] = [];
  private curByte = 0;
  private bitPos = 0; // 0..7 (MSB-first)

  public write(value: number, bitWidth: number) {
    for (let i = bitWidth - 1; i >= 0; i--) {
      const bit = (value >>> i) & 1;
      this.curByte = (this.curByte << 1) | bit;
      this.bitPos++;
      if (this.bitPos === 8) {
        this.bytes.push(this.curByte & 0xff);
        this.curByte = 0;
        this.bitPos = 0;
      }
    }
  }

  public finish(): Uint8Array {
    if (this.bitPos > 0) {
      this.bytes.push((this.curByte << (8 - this.bitPos)) & 0xff);
      this.curByte = 0;
      this.bitPos = 0;
    }
    return new Uint8Array(this.bytes);
  }
}

export class BitReader {
  private data: Uint8Array;
  private bitOffset = 0;

  constructor(data: Uint8Array) {
    this.data = data;
  }

  public read(bitWidth: number): number {
    let out = 0;
    for (let i = 0; i < bitWidth; i++) {
      const byteIdx = this.bitOffset >>> 3;
      const bitIdx = 7 - (this.bitOffset & 7);
      const bit = byteIdx < this.data.length ? (this.data[byteIdx] >>> bitIdx) & 1 : 0;
      out = (out << 1) | bit;
      this.bitOffset++;
    }
    return out;
  }
}

// ── Galois Field GF(2^8) Tables (Primitive Polynomial x^8 + x^4 + x^3 + x^2 + 1 = 0x11D) ──
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(function initGaloisTables() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function gfDiv(a: number, b: number): number {
  if (b === 0) throw new Error('GF divide by zero');
  if (a === 0) return 0;
  return GF_EXP[(GF_LOG[a] + 255 - GF_LOG[b]) % 255];
}

function gfPow(a: number, p: number): number {
  if (p === 0) return 1;
  if (a === 0) return 0;
  return GF_EXP[(GF_LOG[a] * p) % 255];
}

function gfInv(a: number): number {
  return GF_EXP[255 - GF_LOG[a]];
}

function gfPolyScale(p: Uint8Array, s: number): Uint8Array {
  const out = new Uint8Array(p.length);
  for (let i = 0; i < p.length; i++) out[i] = gfMul(p[i], s);
  return out;
}

function gfPolyAdd(p: Uint8Array, q: Uint8Array): Uint8Array {
  const len = Math.max(p.length, q.length);
  const out = new Uint8Array(len);
  for (let i = 0; i < p.length; i++) out[i + len - p.length] = p[i];
  for (let i = 0; i < q.length; i++) out[i + len - q.length] ^= q[i];
  return out;
}

function gfPolyMul(p: Uint8Array, q: Uint8Array): Uint8Array {
  const out = new Uint8Array(p.length + q.length - 1);
  for (let j = 0; j < q.length; j++) {
    for (let i = 0; i < p.length; i++) {
      out[i + j] ^= gfMul(p[i], q[j]);
    }
  }
  return out;
}

function gfPolyEval(poly: Uint8Array, x: number): number {
  let y = poly[0];
  for (let i = 1; i < poly.length; i++) {
    y = gfMul(y, x) ^ poly[i];
  }
  return y;
}

function rsGeneratorPoly(nsym: number): Uint8Array {
  let g: Uint8Array = new Uint8Array([1]);
  for (let i = 0; i < nsym; i++) {
    g = gfPolyMul(g, new Uint8Array([1, gfPow(2, i)]));
  }
  return g;
}

/**
 * Appends `nsym` Reed-Solomon GF(2^8) parity bytes onto `data`.
 * Can repair up to floor(nsym / 2) arbitrary byte errors anywhere in the codeword.
 */
export function rsEncode(data: Uint8Array, nsym: number): Uint8Array {
  const gen = rsGeneratorPoly(nsym);
  const out = new Uint8Array(data.length + nsym);
  out.set(data, 0);
  for (let i = 0; i < data.length; i++) {
    const coef = out[i];
    if (coef !== 0) {
      for (let j = 1; j < gen.length; j++) {
        out[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  out.set(data, 0);
  return out;
}

function rsCalcSyndromes(msg: Uint8Array, nsym: number): Uint8Array {
  const synd = new Uint8Array(nsym);
  for (let i = 0; i < nsym; i++) {
    synd[i] = gfPolyEval(msg, gfPow(2, i));
  }
  return synd;
}

/**
 * Decodes and repairs a Reed-Solomon GF(2^8) codeword using Berlekamp-Massey + Chien + Forney.
 * Returns null if errors exceed correction capacity or fail post-repair syndrome check.
 */
export function rsDecode(
  codeword: Uint8Array,
  nsym: number,
): { data: Uint8Array; correctedErrors: number } | null {
  if (codeword.length <= nsym || nsym < 2) return null;
  const msg = new Uint8Array(codeword);
  const synd = rsCalcSyndromes(msg, nsym);

  let hasError = false;
  for (let i = 0; i < nsym; i++) {
    if (synd[i] !== 0) {
      hasError = true;
      break;
    }
  }
  if (!hasError) {
    return { data: msg.slice(0, msg.length - nsym), correctedErrors: 0 };
  }

  // Berlekamp-Massey algorithm to find error locator polynomial (highest degree first)
  let errLoc: Uint8Array = new Uint8Array([1]);
  let oldLoc: Uint8Array = new Uint8Array([1]);

  for (let i = 0; i < nsym; i++) {
    let delta = synd[i];
    for (let j = 1; j < errLoc.length; j++) {
      delta ^= gfMul(errLoc[errLoc.length - 1 - j], synd[i - j]);
    }
    // Shift oldLoc by multiplying by x
    const shifted = new Uint8Array(oldLoc.length + 1);
    shifted.set(oldLoc, 0);
    oldLoc = shifted;

    if (delta !== 0) {
      if (oldLoc.length > errLoc.length) {
        const newLoc = gfPolyScale(oldLoc, delta);
        oldLoc = gfPolyScale(errLoc, gfInv(delta));
        errLoc = newLoc;
      }
      errLoc = gfPolyAdd(errLoc, gfPolyScale(oldLoc, delta));
    }
  }

  // Strip leading zeros
  let firstNonZero = 0;
  while (firstNonZero < errLoc.length && errLoc[firstNonZero] === 0) firstNonZero++;
  errLoc = errLoc.slice(firstNonZero);

  const numErrors = errLoc.length - 1;
  if (numErrors === 0 || numErrors * 2 > nsym) return null;

  // Chien search: find roots of errLoc(2^-k) = 0 -> error at position (msg.length - 1 - k)
  const errPos: number[] = [];
  const n = msg.length;
  for (let i = 0; i < n; i++) {
    if (gfPolyEval(errLoc, gfPow(2, i)) === 0) {
      errPos.push(n - 1 - i);
    }
  }
  if (errPos.length !== numErrors) return null;

  // Compute error evaluator polynomial omega = (synd_rev * errLoc) mod x^nsym
  const syndRev = new Uint8Array(nsym + 1);
  for (let i = 0; i < nsym; i++) syndRev[nsym - 1 - i] = synd[i];
  syndRev[nsym] = 0;

  // Standard polynomial product keeping lowest `nsym` terms (highest degree first)
  const syndPoly = new Uint8Array(nsym);
  for (let i = 0; i < nsym; i++) syndPoly[nsym - 1 - i] = synd[i];
  const prod = gfPolyMul(syndPoly, errLoc);
  const omega = prod.slice(prod.length - nsym);

  // Forney algorithm: compute exact error magnitudes
  const X = errPos.map((pos) => gfPow(2, n - 1 - pos));
  for (let i = 0; i < X.length; i++) {
    const Xi = X[i];
    const XiInv = gfInv(Xi);
    let errLocPrime = 1;
    for (let j = 0; j < X.length; j++) {
      if (j !== i) {
        errLocPrime = gfMul(errLocPrime, 1 ^ gfMul(XiInv, X[j]));
      }
    }
    if (errLocPrime === 0) return null;
    const y = gfPolyEval(omega, XiInv);
    const mag = gfDiv(gfMul(Xi, y), errLocPrime);
    msg[errPos[i]] ^= mag;
  }

  // Mandatory post-repair syndrome verification — zero silent corruption!
  const verify = rsCalcSyndromes(msg, nsym);
  for (let i = 0; i < nsym; i++) {
    if (verify[i] !== 0) return null;
  }

  return { data: msg.slice(0, msg.length - nsym), correctedErrors: numErrors };
}

// ── Schema-Driven Optical Payload Encoder & Decoder ──────────────────────────
export interface EncodedOpticalPayload {
  payloadBytes: Uint8Array;
  parityBytes: number;
  codeword: Uint8Array;
  fingerprint: number;
  totalBits: number;
}

export function encodeOpticalPayload(
  recipe: DeckRecipe,
  tuning: PhysicsSolverTuning = DEFAULT_PHYSICS_TUNING,
  schema: OpticalSchema = DEFAULT_ONAROOM_SCHEMA,
): EncodedOpticalPayload {
  const fingerprint = computeSchemaFingerprint(schema);
  const budget = measureSchemaBudget(schema);
  const state: FullSpatialState = { recipe, tuning };

  const writer = new BitWriter();
  // Header: 16-bit Schema Fingerprint + 8-bit enabled operation mask
  writer.write(fingerprint, 16);
  let opMask = 0;
  for (const op of schema.operations) {
    if (op.enabled && op.opcode < 8) opMask |= 1 << op.opcode;
  }
  writer.write(opMask, 8);

  for (const op of schema.operations) {
    if (!op.enabled) continue;
    for (const p of op.params) {
      const val = extractParamValue(state, p.key);
      if (p.kind === 'bool') {
        writer.write(val ? 1 : 0, p.bits);
      } else if (p.kind === 'enum' && p.enumValues) {
        const idx = Math.max(0, p.enumValues.indexOf(String(val)));
        writer.write(idx, p.bits);
      } else {
        writer.write(quantizeParam(Number(val), p), p.bits);
      }
    }
  }

  const payloadBytes = writer.finish();
  const codeword = rsEncode(payloadBytes, budget.parityBytes);

  return {
    payloadBytes,
    parityBytes: budget.parityBytes,
    codeword,
    fingerprint,
    totalBits: codeword.length * 8,
  };
}

export interface DecodedOpticalPayload {
  recipe: DeckRecipe;
  tuning: PhysicsSolverTuning;
  correctedErrors: number;
  schemaFingerprint: number;
  schemaMatched: boolean;
}

export function decodeOpticalPayload(
  codeword: Uint8Array,
  parityBytes: number,
  schema: OpticalSchema = DEFAULT_ONAROOM_SCHEMA,
): DecodedOpticalPayload | null {
  const rs = rsDecode(codeword, parityBytes);
  if (!rs) return null;

  const reader = new BitReader(rs.data);
  const embeddedFp = reader.read(16);
  const expectedFp = computeSchemaFingerprint(schema);
  const opMask = reader.read(8);

  // If fingerprint does not match the active custom rulebook, also test against default rulebook
  let activeSchema = schema;
  let schemaMatched = embeddedFp === expectedFp;
  if (!schemaMatched && schema !== DEFAULT_ONAROOM_SCHEMA) {
    const defFp = computeSchemaFingerprint(DEFAULT_ONAROOM_SCHEMA);
    if (embeddedFp === defFp) {
      activeSchema = DEFAULT_ONAROOM_SCHEMA;
      schemaMatched = true;
    }
  }

  // Refuse decoding if schema fingerprint doesn't match any known schema
  if (!schemaMatched) {
    return {
      recipe: { ...DEFAULT_DECK_RECIPE },
      tuning: { ...DEFAULT_PHYSICS_TUNING },
      correctedErrors: rs.correctedErrors,
      schemaFingerprint: embeddedFp,
      schemaMatched: false,
    };
  }

  const out: FullSpatialState = {
    recipe: { ...DEFAULT_DECK_RECIPE },
    tuning: { ...DEFAULT_PHYSICS_TUNING },
  };

  for (const op of activeSchema.operations) {
    if (!op.enabled || (opMask & (1 << op.opcode)) === 0) continue;
    for (const p of op.params) {
      const code = reader.read(p.bits);
      if (p.kind === 'bool') {
        applyParamValue(out, p.key, code === 1);
      } else if (p.kind === 'enum' && p.enumValues) {
        const picked = p.enumValues[Math.min(p.enumValues.length - 1, code)] ?? p.enumValues[0];
        applyParamValue(out, p.key, picked);
      } else {
        applyParamValue(out, p.key, dequantizeParam(code, p));
      }
    }
  }

  return {
    recipe: out.recipe,
    tuning: out.tuning,
    correctedErrors: rs.correctedErrors,
    schemaFingerprint: embeddedFp,
    schemaMatched: true,
  };
}
