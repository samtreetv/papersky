# Universal Asset & Sprite Generation Rubric
**Purpose:** A lightweight, model-agnostic contract for generating character sprites, card assets, props, and world textures that integrate cleanly into 3D WebGL, 16-Ink Oklab, Inverse Polarity, and 2D Spatial-Glyph runtimes—without arbitrary artistic limits.

---

## 1. Core Principle: Contract vs. Freedom

### Keep Strict (Integration Mechanics Only)
1. **Clean Alpha Isolation:** Subjects (characters, props, icons) must sit on a 100% transparent background (`RGBA PNG` or `WebP`), with no baked rectangular frame, drop shadow, or checkerboard pattern.
2. **Consistent Anchor / Pivot:** Every frame in a sprite set must share the exact same canvas dimensions and pivot point so animations never jitter when played.
3. **Predictable Naming & Grid Layout:** Use uniform cell spacing for sheets and lowercase kebab-case filenames (`hero-idle.png`, `card-ace-spades.png`).
4. **Shader-Ready Value Separation:** Maintain clear silhouette contrast (dark/mid/light value separation) so the asset remains legible even if re-graded by live shaders (16-ink Oklab dither, 1-bit monochrome, Blueprint, or Negative-Space Inverse Polarity).

### Keep Open (No Arbitrary Limits)
- **Art Style & Medium:** Pixel art, hand-inked, watercolor, oil impasto, vector, 3D pre-rendered, photographic collage, or minimalist glyph—all are valid.
- **Resolution:** Generate at whatever native detail suits the style; use clean multiples only when targeting pixel-crisp scaling.
- **Color Palette:** Use any palette you want unless the prompt asks for a *neutral grayscale albedo* (for live engine tinting).
- **Frame Count:** Use as few as 1 static frame or as many frames as the motion requires (2, 4, 6, 8, 12+).

---

## 2. Character & Entity Sprites

| Field | Integration Standard | Notes / Flexibility |
| :--- | :--- | :--- |
| **Format** | `PNG` (lossless RGBA) or `WebP` (lossless) | Transparent background (`alpha = 0`) outside silhouette |
| **Layout** | Single image OR horizontal strip (`N` frames left-to-right, equal cell width) | Multi-row sheets allowed if paired with sidecar JSON (`cols`, `rows`) |
| **Pivot / Anchor** | **Bottom-center** (`x = 0.5`, `y = 1.0`) for grounded characters; **center** (`0.5, 0.5`) for flyers/orbiters | Keep feet/base aligned to the exact same pixel row across all frames |
| **Safe Padding** | At least `6–10%` transparent margin around the subject | Prevents edge bleeding during bilinear filtering or shader outlines |
| **Lighting** | Soft, neutral, or top-front ambient light; **no cast ground shadow** baked into the PNG | Engine generates dynamic shadows & atmosphere per world |
| **Facing Direction** | Default facing **right** (`+X`) or **front-3/4** | Engine mirrors horizontally for left unless asymmetric art is supplied |
| **Sprite-Stacking (Optional)** | Vertical or horizontal slice strip, bottom slice first | Useful for voxel / 2.5D card-stack rotation shaders |
| **2D Glyph Fallback (Optional)** | 1 single Unicode character (e.g., `@`, `V`, `◊`, `▲`) | Used automatically when viewport switches to 1-byte `64×24` 2D mode |

**Recommended Action Tags (generate only what is needed):**
`idle`, `move`, `jump`, `fall`, `glide`, `swim`, `action`, `interact`

---

## 3. Card Assets & Deck Atlases

| Field | Integration Standard | Notes / Flexibility |
| :--- | :--- | :--- |
| **Aspect Ratio** | **`8 : 11`** (native tile `128 × 176` px) | Any resolution preserving `8:11` works cleanly (`256×352`, `512×704`, `1024×1408`) |
| **Safe Inner Margin** | Keep essential symbols/typography inside the inner **`84%`** (`8%` margin on all sides) | Prevents clipping under 3D tilt, card fans, and hairline borders |
| **Corner Transparency** | Square corners OR subtle uniform corner radius (`<= 4%` of width) | Avoid baking heavy drop shadows or glowing outer auras |
| **Single Card vs. Full Atlas** | Individual card PNGs **OR** `8 × 7` atlas grid (`54` cards: indices `0–51` deck faces, `52` card back, `53` summit/wild card) | Atlas cell order: left-to-right, top-to-bottom, zero gutter gap |
| **Surface Contrast** | Separate foreground motif cleanly from card stock background | Ensures legibility under both normal parchment and Negative-Space Inverse Polarity (`I`) |

---

## 4. Props, Tiles & World Backdrops

- **World Props (trees, ruins, objects):** Same rules as Character Sprites (transparent RGBA, bottom-center pivot, no baked ground shadow, neutral ambient shading).
- **Tileable Surfaces (terrain, water, stone, paper grain):** Square power-of-two preferred (`256²`, `512²`, `1024²`), seamless on both X and Y edges.
- **Sky / Room Backdrops:** Standard landscape `16:9` / `2:1` equirectangular images, or point-cloud/splat assets (`.ply`, `.splat`).
- **4-Material Tagging (for 2D & Physics Integration):** Tag every world asset with one primary material class:
  - `0` — **Void** (negative space, empty sky, passable air)
  - `1` — **Solid** (stone, wood, terrain, collidable architecture)
  - `2` — **Fluid** (water, wave, mist, buoyant volume)
  - `3` — **Air** (thermal updraft, wind ribbon, kinetic particle)

---

## 5. Multi-Mode Visual Survival Checklist

Before accepting a generated asset, check these 4 quick criteria:
1. **Silhouette Test:** Shrink to `32px` tall or view as pure black-on-white—is the subject still immediately recognizable?
2. **Inverse Polarity Test:** Invert luminance (light ↔ dark)—does negative space remain clean without stray opaque background boxes?
3. **Quantization Test:** Reduce to 16 colors (Oklab dither) or monochrome—do key features hold together without turning into muddy noise?
4. **Pivot Stability Test:** Flip rapidly between frames—does the anchor point stay locked without hopping?

---

## 6. Optional Drop-In Sidecar Manifest (`asset.json`)

When a generating model can output JSON alongside an image or sheet, include this minimal manifest so any engine can ingest the asset automatically with zero hand-tuning:

```json
{
  "id": "forest-wanderer",
  "category": "character",
  "file": "forest-wanderer-strip.png",
  "frameWidth": 128,
  "frameHeight": 128,
  "cols": 4,
  "rows": 1,
  "pivot": [0.5, 1.0],
  "materialClass": 1,
  "glyphFallback": "@",
  "certainty": "documented",
  "animations": {
    "idle": { "from": 0, "to": 1, "fps": 4, "loop": true },
    "move": { "from": 0, "to": 3, "fps": 8, "loop": true }
  }
}
```

- `category`: `"character" | "card" | "prop" | "tile" | "backdrop"`
- `materialClass`: `0` (void) | `1` (solid) | `2` (fluid) | `3` (air)
- `certainty` (optional provenance tag): `"documented" | "reconstructed" | "unknown"`

---

## 7. Copy-Paste Prompt Wrapper for Other Models

Paste this directly into any image, sprite, or code-generation model and fill in the brackets:

> **Asset Generation Brief:**
> Create a `[character sprite / 8:11 playing card / world prop]` depicting `[SUBJECT]` in `[YOUR DESIRED STYLE]`.
> **Integration requirements only (no other stylistic restrictions):**
> - Transparent background (`alpha = 0`), no border frame, no cast ground shadow.
> - Center horizontally with pivot at `[bottom-center for grounded / center for floating / full-bleed 8:11 with 8% inner safe margin for cards]`.
> - Keep strong value separation and clean silhouette readability so it survives downscaling, 16-ink dithering, and light/dark polarity inversion.
> - If generating multiple frames, use a uniform horizontal strip with identical cell size and locked anchor point across all frames.
> - Optionally return a compact JSON sidecar (`frameWidth`, `frameHeight`, `cols`, `rows`, `pivot`, `materialClass`, `glyphFallback`).

---

## 8. Future Roadmap (Archived Spec): General Parametric Multi-Archetype Procedural Foundry

*Status: Intentionally deferred from live runtime to keep the core engine lightweight and focused; preserved here as the canonical blueprint for future expansion.*

### Concept
Generalize the Hand Kit **smooth-min tapered capsule heightfield (`smin` + box-blur normal shading + subsurface scatter)** beyond hands into a reusable parametric generator capable of authoring **complete characters, botanical silhouettes, instruments, birds, and world props** purely from compact skeleton JSON definitions—emitting 100% rubric-compliant sprite packs on demand.

### Pipeline Architecture
1. **Archetype Rig Schema (`rig.json`):**
   - Each archetype (`biped`, `bird`, `tree`, `instrument`, `prop`) defines named limb/volume chains of tapered 3D capsules `[x, y, z, radius]` plus semantic material IDs (`skin/bark`, `cloth/foliage`, `metal/accent`, `highlight`).
   - Named pose tables (`idle`, `move`, `jump`, `interact`, `rest`) interpolate linearly between joint coordinates with a locked pivot anchor (`[0.5, 1.0]` grounded or `[0.5, 0.5]` aerial).
2. **Unified 2.5D Heightfield & Style Finishing Passes:**
   - One pure deterministic evaluator computes `(height, edgeAlpha, materialTag)` per pixel, then applies any engine finish without re-authoring art:
     - **Clean Alpha** (full-precision shaded RGBA PNG + optional soft contact shadow)
     - **OpenDoc / 16-Ink Oklab Dither** (perceptual palette quantization + Interleaved Gradient Noise)
     - **Pointillism 1.0 Dots** (blue-noise dot stipple on transparent or chroma backdrop)
     - **1-Byte 2D Spatial-Glyph Sampler** (`64×64` cached height + normal field feeding `64×24` locked 1-byte cells directly)
3. **Zero-Friction Export Bundle (`.zip`):**
   - Individual pose × angle transparent PNGs (or `#00b140` chroma key)
   - Uniform `contact-sheet.png` matching Section 2 grid rules
   - Auto-generated `asset.json` sidecar manifest matching Section 6 (ready for instant drop-in to WebGL, 16-Ink Oklab, or 2D Glyph runtimes)
   - Optional deterministic H.264 MP4 / alpha PNG-sequence loop via WebCodecs + `mp4-muxer`.

