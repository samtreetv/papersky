// D4N1A Edition — Exporters:
//   1. Printable HTML Architectural Receipt (Top-down SVG Blueprint + Compressed Media & Reference Sheet)
//   2. Layered ONAROOM Single-File HTML Patcher (#room~d4n1a-... shareable layer + Call Priority Governor)

import {
  ATLAS_COLS,
  ATLAS_ROWS,
  D4N1A_CARD_FS,
  ONAROOM_MOODS,
  ONAROOM_STYLES,
  PAPER_SKY_LOBBY_CARD_VS,
  PAPER_SKY_LOBBY_SKY_FS,
  PAPER_SKY_LOBBY_SKY_VS,
} from '../onaroomPaperSkyLobby';
import {
  D4N1A_CARD_INKS,
  D4N1A_CHAIN_TOOLS,
  D4N1A_CURATED_ASSET_GUIDE,
  D4N1A_RING_PATTERNS,
  D4N1A_TOWERS,
  D4n1aCallGovernorState,
  D4n1aChain,
  D4n1aDropInAsset,
  D4n1aVisualNodes,
  buildLayeredRoomHash,
  computeD4n1aStructurePoses,
} from './d4n1aTypes';
import { VIRGINIA_ITEMS, isInstrumentId } from '../../data/virginiaTrees';

export interface D4n1aReceiptParams {
  roomCode: string;
  shareHash: string;
  visuals: D4n1aVisualNodes;
  governor: D4n1aCallGovernorState;
  chains: D4n1aChain[];
  dropInAssets: D4n1aDropInAsset[];
  sessionNotes?: string;
}

export interface D4n1aPatchResult {
  ok: boolean;
  html: string;
  hooksMatched: number;
  hooksTotal: number;
  injectedBytes: number;
  warnings: string[];
  details: { name: string; matched: boolean }[];
}

function escHtml(input: string): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates a self-contained, print-ready Architectural Blueprint Receipt (.html)
 * styled in D4N1A Cobalt Blue Garamond on archival negative-space paper.
 */
export function buildD4n1aReceiptHtml(params: D4n1aReceiptParams): string {
  const { roomCode, shareHash, visuals, governor, chains, dropInAssets, sessionNotes } = params;
  const styleMeta = ONAROOM_STYLES[visuals.styleIndex] ?? ONAROOM_STYLES[0];
  const moodMeta = ONAROOM_MOODS[visuals.paletteIndex] ?? ONAROOM_MOODS[0];
  const towerMeta = D4N1A_TOWERS.find((t) => t.id === visuals.towerId) ?? D4N1A_TOWERS[0];
  const ringMeta = D4N1A_RING_PATTERNS.find((r) => r.id === visuals.ringPattern) ?? D4N1A_RING_PATTERNS[0];
  const inkMeta = D4N1A_CARD_INKS[visuals.cardInkIndex] ?? D4N1A_CARD_INKS[0];
  const timestamp = new Date().toLocaleString();

  const poses = computeD4n1aStructurePoses(visuals.towerId, visuals.ringPattern, visuals.seed, visuals.cardScale);
  const scaleCoord = (v: number) => Math.round(v * 10) / 10;

  const structureSvg = poses
    .map((p) => {
      const deg = Math.round((-p.ry * 180) / Math.PI);
      const isRing = p.kind === 'ring';
      const w = Math.max(1.8, Math.round(3.0 * p.scale * 10) / 10);
      return `<rect x="${scaleCoord(p.x - w * 0.5)}" y="${scaleCoord(p.z - 0.55)}" width="${w}" height="1.1" fill="${
        isRing ? '#FFFFFF' : '#183A8A'
      }" fill-opacity="${isRing ? '0.95' : '0.78'}" stroke="#183A8A" stroke-width="0.35" transform="rotate(${deg} ${scaleCoord(p.x)} ${scaleCoord(p.z)})" />`;
    })
    .join('\n');

  const assetsSvg = dropInAssets
    .map((a) => {
      const meta = VIRGINIA_ITEMS.find((v) => v.id === a.assetId);
      const label = meta?.commonName ?? a.assetId;
      const isInstrument = isInstrumentId(a.assetId);
      const symbol = isInstrument
        ? `<rect x="${scaleCoord(a.x - 2.2)}" y="${scaleCoord(a.z - 1.4)}" width="4.4" height="2.8" fill="#183A8A" stroke="#FFFFFF" stroke-width="0.4" />`
        : `<circle cx="${scaleCoord(a.x)}" cy="${scaleCoord(a.z)}" r="2.6" fill="#E8F0E8" stroke="#183A8A" stroke-width="0.6" /><circle cx="${scaleCoord(a.x)}" cy="${scaleCoord(a.z)}" r="0.6" fill="#183A8A" />`;
      return `${symbol}<text x="${scaleCoord(a.x)}" y="${scaleCoord(a.z + 5.2)}" text-anchor="middle" font-size="3.2" fill="#183A8A" font-family="EB Garamond, Garamond, serif">${escHtml(label)}</text>`;
    })
    .join('\n');

  const chainsSvg = chains
    .map((ch, idx) => {
      const startX = scaleCoord(Math.sin(ch.anchorAngle) * 24.5);
      const startZ = scaleCoord(Math.cos(ch.anchorAngle) * 24.5);
      const pts = ch.pathPoints.length > 0 ? ch.pathPoints : [[startX, 3.5, startZ + 18] as [number, number, number]];
      const poly = [`${startX},${startZ}`, ...pts.map((pt) => `${scaleCoord(pt[0])},${scaleCoord(pt[2])}`)].join(' ');
      const tip = pts[pts.length - 1];
      const stepsSvg = pts
        .map(
          (pt) =>
            `<rect x="${scaleCoord(pt[0] - 1.6)}" y="${scaleCoord(pt[2] - 2.1)}" width="3.2" height="4.2" fill="#FFFFFF" stroke="#183A8A" stroke-width="0.45" />`,
        )
        .join('');
      const toolMeta = D4N1A_CHAIN_TOOLS.find((t) => t.id === ch.activeTool);
      return `
        <polyline points="${poly}" fill="none" stroke="#183A8A" stroke-width="0.7" stroke-dasharray="1.8 1.2" />
        ${stepsSvg}
        <rect x="${scaleCoord(tip[0] - 3.6)}" y="${scaleCoord(tip[2] - 3.6)}" width="7.2" height="7.2" fill="#183A8A" />
        <text x="${scaleCoord(tip[0])}" y="${scaleCoord(tip[2] + 1.2)}" text-anchor="middle" font-size="3.4" fill="#FFFFFF" font-family="IBM Plex Mono, monospace">${idx + 1}</text>
        <text x="${scaleCoord(tip[0])}" y="${scaleCoord(tip[2] + 7.4)}" text-anchor="middle" font-size="3.5" font-weight="600" fill="#183A8A" font-family="EB Garamond, Garamond, serif">${escHtml(ch.label)}</text>
        <text x="${scaleCoord(tip[0])}" y="${scaleCoord(tip[2] + 10.6)}" text-anchor="middle" font-size="2.6" fill="#183A8A" opacity="0.72" font-family="system-ui, sans-serif">${escHtml(toolMeta?.shortLabel ?? ch.activeTool)}</text>
      `;
    })
    .join('\n');

  const totalImages = chains.reduce((acc, c) => acc + c.images.length, 0);
  const totalImageKb = chains.reduce(
    (acc, c) => acc + c.images.reduce((s, img) => s + img.compressedKb, 0),
    0,
  );

  const chainsHtml =
    chains.length === 0
      ? `<p class="muted">No persistent sky Chains were anchored during this session. Jump 3+ floating cards beyond the perimeter ring to anchor Chains with media docks.</p>`
      : chains
          .map((ch, idx) => {
            const toolMeta = D4N1A_CHAIN_TOOLS.find((t) => t.id === ch.activeTool);
            const tip = ch.pathPoints[ch.pathPoints.length - 1] ?? [0, 0, 0];

            const imagesBlock =
              ch.images.length > 0
                ? `<div class="media-grid">
                    ${ch.images
                      .map(
                        (img) => `
                      <figure class="media-item">
                        <img src="${img.dataUrl}" alt="${escHtml(img.name)}" />
                        <figcaption>
                          <strong>${escHtml(img.name)}</strong>
                          <span>${img.width}×${img.height} · ${img.originalKb} KB → ${img.compressedKb} KB</span>
                          ${img.caption ? `<p>${escHtml(img.caption)}</p>` : ''}
                        </figcaption>
                      </figure>`,
                      )
                      .join('')}
                  </div>`
                : '';

            const snapshotsEntries = Object.entries(ch.boardSnapshots).filter(([, v]) => Boolean(v));
            const snapshotsBlock =
              snapshotsEntries.length > 0
                ? `<div class="media-grid">
                    ${snapshotsEntries
                      .map(
                        ([key, dataUrl]) => `
                      <figure class="media-item">
                        <img src="${dataUrl}" alt="${escHtml(key)} snapshot" />
                        <figcaption><strong>${escHtml(key.toUpperCase())} SNAPSHOT</strong></figcaption>
                      </figure>`,
                      )
                      .join('')}
                  </div>`
                : '';

            const pinBlock =
              ch.pins.length > 0
                ? `<div class="subblock">
                    <h4>Pinboard Notes (${ch.pins.length} pins · ${ch.pinLinks.length} string connections)</h4>
                    <ul>
                      ${ch.pins
                        .map(
                          (p) =>
                            `<li><span class="pin-dot" style="background:${p.pinColor}"></span> ${escHtml(p.text)}</li>`,
                        )
                        .join('')}
                    </ul>
                    ${
                      ch.pinLinks.length > 0
                        ? `<p class="mono">String topology: ${ch.pinLinks
                            .map((lnk) => {
                              const a = ch.pins.find((p) => p.id === lnk.fromId)?.text.slice(0, 24) ?? 'Pin';
                              const b = ch.pins.find((p) => p.id === lnk.toId)?.text.slice(0, 24) ?? 'Pin';
                              return `(${escHtml(a)} — ${escHtml(b)})`;
                            })
                            .join(' · ')}</p>`
                        : ''
                    }
                  </div>`
                : '';

            const embedsBlock =
              ch.youtubeId || ch.archiveItem
                ? `<div class="subblock">
                    <h4>Embedded External References</h4>
                    <ul>
                      ${
                        ch.youtubeId
                          ? `<li><strong>YouTube:</strong> <a href="https://www.youtube.com/watch?v=${escHtml(ch.youtubeId)}" target="_blank" rel="noreferrer">https://www.youtube.com/watch?v=${escHtml(ch.youtubeId)}</a></li>`
                          : ''
                      }
                      ${
                        ch.archiveItem
                          ? `<li><strong>Internet Archive:</strong> <a href="https://archive.org/details/${encodeURIComponent(ch.archiveItem.identifier)}" target="_blank" rel="noreferrer">${escHtml(ch.archiveItem.title)}</a> (${escHtml(ch.archiveItem.creator)} · ${escHtml(ch.archiveItem.mediatype)})</li>`
                          : ''
                      }
                    </ul>
                  </div>`
                : '';

            return `
              <article class="chain-card">
                <div class="chain-head">
                  <div>
                    <span class="chain-num">CHAIN 0${idx + 1}</span>
                    <h3>${escHtml(ch.label)}</h3>
                  </div>
                  <div class="mono">
                    ${escHtml(toolMeta?.label ?? ch.activeTool)} · ${ch.jumpSteps} steps · (${Math.round(tip[0])}, ${Math.round(tip[2])})
                  </div>
                </div>
                ${ch.notes ? `<p class="chain-notes">${escHtml(ch.notes)}</p>` : ''}
                ${embedsBlock}
                ${imagesBlock}
                ${snapshotsBlock}
                ${pinBlock}
              </article>
            `;
          })
          .join('\n');

  const assetsListHtml = dropInAssets
    .map((a) => {
      const meta = VIRGINIA_ITEMS.find((v) => v.id === a.assetId);
      const guide = D4N1A_CURATED_ASSET_GUIDE.find((g) => g.id === a.assetId);
      return `<tr>
        <td>${escHtml(meta?.commonName ?? a.assetId)}</td>
        <td>${escHtml(guide?.role ?? meta?.category ?? 'Asset')}</td>
        <td class="mono">(${a.x.toFixed(1)}, ${a.z.toFixed(1)})</td>
        <td>${escHtml(guide?.howItWorks ?? '')}</td>
      </tr>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>D4N1A Architectural Receipt · ${escHtml(roomCode)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;0,600;1,400&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet" />
<style>
  :root { --ink: #183A8A; --paper: #FAF9F5; --sheet: #FFFFFF; --rule: rgba(24, 58, 138, 0.22); }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 36px 24px 64px; background: var(--paper); color: var(--ink); font-family: "EB Garamond", Garamond, Georgia, serif; line-height: 1.5; }
  .sheet { max-width: 960px; margin: 0 auto; background: var(--sheet); border: 1px solid var(--rule); padding: 40px 44px; }
  header { display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; border-bottom: 1px solid var(--ink); padding-bottom: 18px; margin-bottom: 28px; }
  h1 { margin: 0; font-size: 38px; font-weight: 500; letter-spacing: 0.08em; line-height: 1; }
  .subtitle { font-size: 16px; font-style: italic; opacity: 0.78; margin-top: 6px; }
  .meta-col { text-align: right; font-family: "IBM Plex Mono", monospace; font-size: 11px; line-height: 1.65; }
  .print-btn { margin-top: 8px; padding: 5px 12px; border: 1px solid var(--ink); background: transparent; color: var(--ink); font-family: "EB Garamond", serif; font-size: 14px; cursor: pointer; }
  .print-btn:hover { background: var(--ink); color: #fff; }
  h2 { font-size: 13px; font-family: "IBM Plex Mono", monospace; text-transform: uppercase; letter-spacing: 0.18em; font-weight: 500; margin: 32px 0 14px; padding-bottom: 6px; border-bottom: 1px solid var(--rule); }
  .bp-grid { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(240px, 0.9fr); gap: 28px; align-items: start; }
  .bp-frame { border: 1px solid var(--rule); background: #FDFCF9; padding: 14px; }
  .bp-frame svg { width: 100%; height: auto; display: block; }
  .manifest { border-top: 1px solid var(--rule); }
  .manifest-row { display: flex; justify-content: space-between; gap: 12px; padding: 7px 0; border-bottom: 1px solid rgba(24,58,138,0.11); font-size: 15px; }
  .manifest-row span:first-child { opacity: 0.68; }
  .mono { font-family: "IBM Plex Mono", monospace; font-size: 11.5px; }
  table { width: 100%; border-collapse: collapse; font-size: 15px; }
  th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid rgba(24,58,138,0.14); }
  th { font-family: "IBM Plex Mono", monospace; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.14em; opacity: 0.68; font-weight: 500; }
  .chain-card { border: 1px solid var(--rule); padding: 18px 20px; margin-bottom: 18px; page-break-inside: avoid; }
  .chain-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; border-bottom: 1px solid rgba(24,58,138,0.14); padding-bottom: 8px; margin-bottom: 12px; }
  .chain-num { font-family: "IBM Plex Mono", monospace; font-size: 10.5px; letter-spacing: 0.16em; opacity: 0.65; display: block; }
  .chain-head h3 { margin: 2px 0 0; font-size: 22px; font-weight: 500; }
  .chain-notes { font-size: 16px; margin: 0 0 12px; white-space: pre-wrap; }
  .media-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 14px; margin: 12px 0; }
  .media-item { margin: 0; border: 1px solid rgba(24,58,138,0.18); padding: 8px; background: var(--paper); }
  .media-item img { width: 100%; height: 150px; object-fit: contain; background: #fff; display: block; border: 1px solid rgba(24,58,138,0.1); }
  .media-item figcaption { margin-top: 7px; font-size: 13px; line-height: 1.35; }
  .media-item figcaption strong { display: block; font-weight: 600; word-break: break-word; }
  .media-item figcaption span { font-family: "IBM Plex Mono", monospace; font-size: 10.5px; opacity: 0.7; }
  .media-item figcaption p { margin: 4px 0 0; font-style: italic; }
  .subblock { margin-top: 12px; }
  .subblock h4 { margin: 0 0 6px; font-family: "IBM Plex Mono", monospace; font-size: 11px; text-transform: uppercase; letter-spacing: 0.14em; opacity: 0.72; }
  .subblock ul { margin: 0; padding-left: 18px; font-size: 15px; }
  .pin-dot { display: inline-block; width: 8px; height: 8px; border-radius: 99px; margin-right: 4px; vertical-align: middle; }
  .muted { font-style: italic; opacity: 0.72; }
  a { color: var(--ink); }
  footer { margin-top: 36px; padding-top: 14px; border-top: 1px solid var(--rule); display: flex; justify-content: space-between; font-family: "IBM Plex Mono", monospace; font-size: 10.5px; opacity: 0.72; }
  @media (max-width: 720px) { .bp-grid { grid-template-columns: 1fr; } .sheet { padding: 24px 20px; } header { flex-direction: column; align-items: flex-start; } .meta-col { text-align: left; } }
  @media print { body { background: #fff; padding: 0; } .sheet { border: none; padding: 12px; max-width: none; } .print-btn { display: none; } }
</style>
</head>
<body>
  <main class="sheet">
    <header>
      <div>
        <h1>D4N1A</h1>
        <div class="subtitle">Sky Architecture Blueprint &amp; Compressed Media Receipt</div>
      </div>
      <div class="meta-col">
        <div>ROOM: ${escHtml(roomCode)}</div>
        <div>LAYER HASH: ${escHtml(shareHash)}</div>
        <div>EXPORTED: ${escHtml(timestamp)}</div>
        <button class="print-btn" onclick="window.print()">Print / Save PDF</button>
      </div>
    </header>

    <h2>01 · Architectural Plan Blueprint (Top-Down Elevation)</h2>
    <section class="bp-grid">
      <div class="bp-frame">
        <svg viewBox="-90 -90 180 180" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="d4grid" width="15" height="15" patternUnits="userSpaceOnUse">
              <path d="M 15 0 L 0 0 0 15" fill="none" stroke="#183A8A" stroke-opacity="0.1" stroke-width="0.35" />
            </pattern>
          </defs>
          <rect x="-90" y="-90" width="180" height="180" fill="url(#d4grid)" />
          <line x1="-88" y1="0" x2="88" y2="0" stroke="#183A8A" stroke-opacity="0.18" stroke-width="0.35" />
          <line x1="0" y1="-88" x2="0" y2="88" stroke="#183A8A" stroke-opacity="0.18" stroke-width="0.35" />
          <circle cx="0" cy="0" r="18.5" fill="#F8F6F0" stroke="#183A8A" stroke-width="0.55" stroke-opacity="0.65" />
          <circle cx="0" cy="0" r="24.5" fill="none" stroke="#183A8A" stroke-width="0.45" stroke-dasharray="2 1.6" stroke-opacity="0.55" />
          <circle cx="0" cy="0" r="55" fill="none" stroke="#183A8A" stroke-width="0.35" stroke-dasharray="1 2.4" stroke-opacity="0.35" />
          ${structureSvg}
          ${assetsSvg}
          ${chainsSvg}
          <g transform="translate(72, -74)">
            <line x1="0" y1="9" x2="0" y2="-6" stroke="#183A8A" stroke-width="0.7" />
            <polygon points="0,-9 -2.2,-4 2.2,-4" fill="#183A8A" />
            <text x="0" y="14" text-anchor="middle" font-size="3.6" fill="#183A8A" font-family="IBM Plex Mono, monospace">N</text>
          </g>
          <g transform="translate(-82, 79)">
            <line x1="0" y1="0" x2="40" y2="0" stroke="#183A8A" stroke-width="0.8" />
            <line x1="0" y1="-2" x2="0" y2="2" stroke="#183A8A" stroke-width="0.8" />
            <line x1="20" y1="-1.5" x2="20" y2="1.5" stroke="#183A8A" stroke-width="0.6" />
            <line x1="40" y1="-2" x2="40" y2="2" stroke="#183A8A" stroke-width="0.8" />
            <text x="0" y="5.5" font-size="3" fill="#183A8A" font-family="IBM Plex Mono, monospace">0</text>
            <text x="20" y="5.5" text-anchor="middle" font-size="3" fill="#183A8A" font-family="IBM Plex Mono, monospace">20m</text>
            <text x="40" y="5.5" text-anchor="end" font-size="3" fill="#183A8A" font-family="IBM Plex Mono, monospace">40m</text>
          </g>
        </svg>
      </div>

      <div class="manifest">
        <div class="manifest-row"><span>Visual Seed</span><span class="mono">#${visuals.seed}</span></div>
        <div class="manifest-row"><span>Visual Mode</span><span>${escHtml(styleMeta.label)}</span></div>
        <div class="manifest-row"><span>Sky Palette</span><span>${escHtml(moodMeta.label)}</span></div>
        <div class="manifest-row"><span>Central Tower</span><span>${escHtml(towerMeta.label)}</span></div>
        <div class="manifest-row"><span>Card Ring</span><span>${escHtml(ringMeta.label)}</span></div>
        <div class="manifest-row"><span>Card Ink</span><span>${escHtml(inkMeta.label)}</span></div>
        <div class="manifest-row"><span>Grain / Wave</span><span class="mono">${Math.round(visuals.grain * 100)}% / ${Math.round(visuals.wave * 100)}%</span></div>
        <div class="manifest-row"><span>Call Budget</span><span class="mono">${governor.targetFps} fps · ${governor.videoMaxKbps} kbps</span></div>
        <div class="manifest-row"><span>Anchored Chains</span><span class="mono">${chains.length}</span></div>
        <div class="manifest-row"><span>Compressed Media</span><span class="mono">${totalImages} files · ${totalImageKb} KB</span></div>
      </div>
    </section>

    ${sessionNotes ? `<h2>02 · Session Notes</h2><p class="chain-notes">${escHtml(sessionNotes)}</p>` : ''}

    <h2>${sessionNotes ? '03' : '02'} · Drop-In Clearing Inventory</h2>
    <table>
      <thead>
        <tr><th>Asset</th><th>Library Category</th><th>Clearing Position</th><th>Notes</th></tr>
      </thead>
      <tbody>
        ${assetsListHtml}
      </tbody>
    </table>

    <h2>${sessionNotes ? '04' : '03'} · Anchored Sky Chains &amp; Compressed Media Sheet</h2>
    ${chainsHtml}

    <footer>
      <span>D4N1A EDITION · PAPER SKY ARCHITECTURE RECEIPT</span>
      <span>SELF-CONTAINED ARCHIVAL HTML · READY FOR PRINT OR OFFLINE STORAGE</span>
    </footer>
  </main>
</body>
</html>`;
}

// ============================================================================
// LAYERED ONAROOM SINGLE-FILE HTML PATCHER (D4N1A SKY LAYER + CALL GOVERNOR)
// ============================================================================

const D4N1A_ONAROOM_CSS = `
/* === D4N1A EDITION — LAYERED SKY ARCHITECTURE + CALL PRIORITY GOVERNOR === */
@import url('https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;0,600;1,400&display=swap');
#d4n1a-bar{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:35;width:min(860px,calc(100vw - 24px));background:#FAF9F5;color:#183A8A;border:1px solid rgba(24,58,138,.28);font:500 14.5px/1.3 "EB Garamond",Garamond,Georgia,serif;transition:transform .22s ease}
#d4n1a-bar.collapsed{transform:translate(-50%,calc(100% - 36px))}
#d4n1a-bar .d4-hd{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:7px 14px;border-bottom:1px solid rgba(24,58,138,.16);background:#FFFFFF}
#d4n1a-bar .d4-title{font-size:17px;letter-spacing:.08em;font-weight:600;white-space:nowrap}
#d4n1a-bar .d4-meta{font:500 11px ui-monospace,SFMono-Regular,Menlo,monospace;opacity:.68;white-space:nowrap}
#d4n1a-bar .d4-body{padding:10px 14px 12px;display:flex;flex-direction:column;gap:8px}
#d4n1a-bar .d4-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
#d4n1a-bar .d4-btn{height:28px;padding:0 10px;border:1px solid rgba(24,58,138,.28);background:#FFFFFF;color:#183A8A;font:500 14px/1 "EB Garamond",Garamond,Georgia,serif;cursor:pointer;white-space:nowrap}
#d4n1a-bar .d4-btn:hover{background:rgba(24,58,138,.07)}
#d4n1a-bar .d4-btn.on{background:#183A8A;color:#FAF9F5;border-color:#183A8A}
#d4n1a-bar .d4-btn.warn{border-color:#C93B2B;color:#C93B2B}
#d4n1a-bar .d4-btn.warn.on{background:#C93B2B;color:#FFFFFF}
@media (max-width:640px){#d4n1a-bar .d4-meta{display:none}}
`;

function buildOnaroomD4n1aRuntimeJs(initialVisuals: D4n1aVisualNodes): string {
  const stylesJson = JSON.stringify(
    ONAROOM_STYLES.map((s) => ({
      l: s.shortLabel,
      ps: s.pixelScale,
      m: ONAROOM_MOODS.findIndex((m) => m.id === s.defaultMood),
    })),
  );
  const moodsJson = JSON.stringify(ONAROOM_MOODS.map((m) => ({ l: m.label, c: m.colors })));
  const towersJson = JSON.stringify(D4N1A_TOWERS.map((t) => ({ id: t.id, l: t.shortLabel })));

  return `
/* === D4N1A EDITION — LAYERED SKY ARCHITECTURE & CALL PRIORITY RUNTIME === */
const D4_STYLES = ${stylesJson};
const D4_MOODS = ${moodsJson};
const D4_TOWERS = ${towersJson};
const D4_RINGS = ['halo', 'double', 'spiral', 'staggered'];
const D4_SKY_VS = ${JSON.stringify(PAPER_SKY_LOBBY_SKY_VS)};
const D4_SKY_FS = ${JSON.stringify(PAPER_SKY_LOBBY_SKY_FS)};
const D4_CARD_VS = ${JSON.stringify(PAPER_SKY_LOBBY_CARD_VS)};
const D4_CARD_FS = ${JSON.stringify(D4N1A_CARD_FS)};

const D4_SCALES = [0.72, 1.0, 1.42];
const D4_SCALE_LABELS = ['S', 'M', 'L'];
let A_d4n1a = null;
const D4 = {
  on: Boolean(D4_INIT_LAYER),
  st: D4_INIT_LAYER ? D4_INIT_LAYER.st : ${initialVisuals.styleIndex},
  md: D4_INIT_LAYER ? D4_INIT_LAYER.md : ${initialVisuals.paletteIndex},
  tw: D4_INIT_LAYER ? D4_INIT_LAYER.tw : ${Math.max(0, D4N1A_TOWERS.findIndex((t) => t.id === initialVisuals.towerId))},
  rg: D4_INIT_LAYER ? D4_INIT_LAYER.rg : ${Math.max(0, D4N1A_RING_PATTERNS.findIndex((r) => r.id === initialVisuals.ringPattern))},
  cs: D4_INIT_LAYER ? D4_INIT_LAYER.cs : ${initialVisuals.cardScale === 'S' ? 0 : initialVisuals.cardScale === 'L' ? 2 : 1},
  gr: ${Math.round(initialVisuals.grain * 100) / 100},
  wv: ${Math.round(initialVisuals.wave * 100) / 100},
  sd: D4_INIT_LAYER ? D4_INIT_LAYER.sd : ${initialVisuals.seed},
  fl: 0,
  flipCur: 1,
  vs: 0,
  fpsCap: 0,
  v: 1,
  collapsed: false,
  built: false,
  group: null,
  skyMesh: null,
  skyMat: null,
  vsSkyMat: null,
  cards: null,
  cardMat: null,
  vsCardMat: null,
  atlas: null,
  backAtlas: null,
  chainsGroup: null,
  chains: [],
  curPoses: null,
  goalPoses: null,
  hiddenObjs: new Set(),
  lastDraw: 0,
  uiDirty: true,
};

function d4HashString() {
  const twCodes = ['p', 's', 'r', 'z', 'c', 'm', 'k'];
  const twC = twCodes[D4.tw] || 'p';
  const rgC = (D4_RINGS[D4.rg] || 'halo')[0];
  const scC = (D4_SCALE_LABELS[D4.cs] || 'M').toLowerCase();
  return '#' + CODE + '~d4n1a-' + twC + rgC + scC + '-' + D4.st + '-' + D4.md + '-' + D4.sd;
}

function d4Packet() {
  return { on: D4.on ? 1 : 0, st: D4.st, md: D4.md, tw: D4.tw, rg: D4.rg, cs: D4.cs, gr: D4.gr, wv: D4.wv, sd: D4.sd, fl: D4.fl, vs: D4.vs, ch: D4.chains, v: D4.v };
}

function d4Send(targetPeer) {
  if (!A_d4n1a) return;
  A_d4n1a.send(d4Packet(), targetPeer ? { target: targetPeer } : undefined).catch(() => {});
}

function d4CapVideoSenders() {
  if (!room || typeof room.getPeers !== 'function') return;
  const peers = room.getPeers();
  const peerCount = OTHERS.size + 1;
  const maxBps = (D4.vs || peerCount >= 3) ? 380000 : 580000;
  const maxFps = D4.vs ? 12 : 15;
  for (const id in peers) {
    const pc = peers[id];
    if (!pc || typeof pc.getSenders !== 'function') continue;
    for (const sender of pc.getSenders()) {
      if (!sender.track || sender.track.kind !== 'video') continue;
      try {
        const params = sender.getParameters();
        if (!params.encodings || !params.encodings.length) params.encodings = [{}];
        params.encodings[0].maxBitrate = maxBps;
        params.encodings[0].maxFramerate = maxFps;
        sender.setParameters(params).catch(() => {});
      } catch (e) {}
    }
  }
}

function d4TargetFps() {
  if (!D4.on) return 60;
  if (D4.vs) return 15;
  if (D4.fpsCap > 0) return D4.fpsCap;
  const peers = OTHERS.size + 1;
  if (peers >= 4 || scrStream) return 20;
  if (peers >= 3) return 30;
  return 60;
}

function d4StructurePoses(twIdx, rgIdx, sd, csIdx) {
  const out = [];
  const sm = D4_SCALES[csIdx] || 1.0;
  const N = 36;
  if (twIdx === 0) {
    for (let i = 0; i < N; i++) {
      const f = i / N, a = f * TAU;
      let r = 23.2, y = 3.2, rx = -0.14;
      if (rgIdx === 1) { r = i % 2 ? 26.8 : 20.6; y = i % 2 ? 6.4 : 2.6; }
      else if (rgIdx === 2) { r = 19.8 + f * 10.2; y = 2.2 + f * 8.4; rx = -0.18; }
      else if (rgIdx === 3) { r = 22 + (i % 3) * 2.4; y = 2.6 + Math.sin(a * 4 + sd) * 2.4; }
      out.push([Math.sin(a) * r, y, -Math.cos(a) * r, rx, -a, 0, 1.04 * sm]);
    }
  } else if (twIdx === 1) {
    const per = [11, 9, 7, 5, 4];
    for (let t = 0; t < per.length; t++) {
      const n = per[t], r = 10.0 - t * 1.65, y = 3.4 + t * 4.55;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + t * 0.36;
        out.push([Math.sin(a) * r, y, -Math.cos(a) * r, -0.07, -a, 0, (1.06 - t * 0.08) * sm]);
      }
    }
  } else if (twIdx === 2) {
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; out.push([Math.sin(a) * 12.2, 4.5, -Math.cos(a) * 12.2, 0, -a, 0, 1.1 * sm]); }
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + 0.14; out.push([Math.sin(a) * 10.4, 11.2, -Math.cos(a) * 10.4, -0.14, -a, 0, 0.98 * sm]); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; out.push([Math.sin(a) * 5.6, 16.4, -Math.cos(a) * 5.6, -0.68, -a, 0, 0.95 * sm]); }
  } else if (twIdx === 3) {
    const lvs = [[11.6, 4, 2.9, 1.04], [8.2, 3, 7.6, 0.96], [5.0, 2, 12.2, 0.9]];
    for (const lv of lvs) for (let s = 0; s < 4; s++) for (let k = 0; k < lv[1]; k++) {
      const u = ((k + 0.5) / lv[1] - 0.5) * 2 * lv[0];
      const p = s === 0 ? [u, -lv[0], 0] : s === 1 ? [lv[0], u, -Math.PI / 2] : s === 2 ? [-u, lv[0], Math.PI] : [-lv[0], -u, Math.PI / 2];
      out.push([p[0], lv[2], p[1], -0.18, p[2], 0, lv[3] * sm]);
    }
  } else if (twIdx === 4) {
    for (let ar = 0; ar < 2; ar++) {
      const rot = ar * (Math.PI / 2);
      for (let i = 0; i < 18; i++) {
        const u = i / 17, th = Math.PI * u, lx = Math.cos(th) * 13.0, ly = 2.6 + Math.sin(th) * 15.2;
        out.push([lx * Math.cos(rot), ly, lx * Math.sin(rot), 0, -rot, (u - 0.5) * Math.PI * 0.86, 0.98 * sm]);
      }
    }
  } else if (twIdx === 5) {
    for (let i = 0; i < N; i++) {
      const th = (i / N) * TAU, tw = th * 0.5, r = 14.8 + Math.cos(th * 2) * 2.6;
      out.push([Math.sin(th) * r, 9.2 + Math.sin(th * 2) * 3.8 + Math.sin(tw) * 1.4, -Math.cos(th) * r, Math.sin(tw) * 0.85, -th, Math.cos(tw) * 0.42, (0.94 + Math.cos(th * 2) * 0.1) * sm]);
    }
  } else {
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; out.push([Math.sin(a) * 15.2, 3.4, -Math.cos(a) * 15.2, -0.34, -a, (i % 2 ? -0.18 : 0.18), 1.06 * sm]); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + Math.PI / 12; out.push([Math.sin(a) * 10.6, 9.8, -Math.cos(a) * 10.6, 0.36, -a, (i % 2 ? 0.22 : -0.22), 1.0 * sm]); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; out.push([Math.sin(a) * 5.2, 16.0 + (i % 2) * 1.4, -Math.cos(a) * 5.2, -0.58, -a, 0, 0.88 * sm]); }
  }
  return out;
}

function d4BuildAtlas() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024;
  const x = c.getContext('2d'), cw = 1024 / ${ATLAS_COLS}, ch = 1024 / ${ATLAS_ROWS};
  x.fillStyle = '#F7F4EC'; x.fillRect(0, 0, 1024, 1024);
  const emotes = ['XD', 'XP', ':P', 'o_O', '>:(', 'T_T', 'UwU', ':D', '^.^', ':3', 'OwO', '<3'];
  const inks = ['#29579A', '#B85060', '#2C3D52', '#5A4D8F', '#2C7568', '#A4742A'];
  const washes = ['rgba(182,210,238,0.28)', 'rgba(244,198,194,0.26)', 'rgba(196,210,224,0.24)', 'rgba(208,196,236,0.28)', 'rgba(186,224,212,0.26)', 'rgba(246,228,178,0.28)'];
  for (let i = 0; i < 55; i++) {
    const col = i % ${ATLAS_COLS}, row = Math.floor(i / ${ATLAS_COLS});
    const x0 = col * cw + 4, y0 = row * ch + 4, w = cw - 8, h = ch - 8, cx = x0 + w * 0.5, cy = y0 + h * 0.5;
    x.save(); x.beginPath(); x.rect(x0, y0, w, h); x.clip();
    if (i < 52) {
      const em = emotes[i % emotes.length], ink = inks[i % inks.length], wash = washes[i % washes.length];
      x.fillStyle = '#FAF8F2'; x.fillRect(x0, y0, w, h);
      const rg = x.createRadialGradient(x0 + w * 0.25, y0 + h * 0.2, 4, cx, cy, Math.max(w, h) * 0.72);
      rg.addColorStop(0, wash); rg.addColorStop(1, 'rgba(250,248,242,0)');
      x.fillStyle = rg; x.fillRect(x0, y0, w, h);
      x.strokeStyle = '#C9D3DF'; x.lineWidth = 2.2; x.strokeRect(x0 + 1, y0 + 1, w - 2, h - 2);
      x.strokeStyle = ink; x.globalAlpha = 0.3; x.lineWidth = 1.4; x.strokeRect(x0 + 6, y0 + 6, w - 12, h - 12); x.globalAlpha = 1;
      x.fillStyle = ink; x.font = '900 14px "Courier New",monospace'; x.textAlign = 'left'; x.textBaseline = 'top';
      x.fillText(em, x0 + 10, y0 + 9);
      x.save(); x.translate(x0 + w - 10, y0 + h - 9); x.rotate(Math.PI); x.fillText(em, 0, 0); x.restore();
      x.fillStyle = ink; x.font = '900 26px "Courier New",monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(em, cx, cy);
    } else if (i < 54) {
      x.fillStyle = '#FAF8F1'; x.fillRect(x0, y0, w, h);
      x.strokeStyle = '#4B74AA'; x.lineWidth = 3.5; x.strokeRect(x0 + 4, y0 + 4, w - 8, h - 8);
      x.fillStyle = '#29579A'; x.font = '900 20px "Courier New",monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(i === 52 ? '★ XD ★' : '★ XP ★', cx, cy);
    } else {
      x.fillStyle = '#6C8BB2'; x.fillRect(x0, y0, w, h);
    }
    x.restore();
  }
  const tex = new THREE.CanvasTexture(c); tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true;
  return tex;
}

function d4MonetDabs(x, bx, by, bw, bh, pals, n, rw, rh, a0, seed) {
  let s = seed | 0;
  const rn = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  x.save();
  for (let k = 0; k < n; k++) {
    x.save();
    x.translate(bx + rn() * bw, by + rn() * bh);
    x.rotate((rn() - 0.5) * 0.5);
    x.globalAlpha = a0 * (0.55 + rn() * 0.65);
    x.fillStyle = pals[Math.floor(rn() * pals.length)];
    x.beginPath();
    x.ellipse(0, 0, rw * (0.5 + rn()), rh * (0.5 + rn()), 0, 0, TAU);
    x.fill();
    x.restore();
  }
  x.restore();
}

function d4BuildBackAtlas() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024;
  const x = c.getContext('2d'), cw = 256, ch = 256;
  x.fillStyle = '#F3EFE6'; x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 16; i++) {
    const col = i % 4, row = Math.floor(i / 4);
    const x0 = col * cw + 6, y0 = row * ch + 6, w = cw - 12, h = ch - 12, cx = x0 + w * 0.5, cy = y0 + h * 0.5;
    x.save(); x.beginPath(); x.rect(x0, y0, w, h); x.clip();
    const isRug = i >= 12 && i <= 14;
    const m = i % 6;
    if (isRug) {
      x.fillStyle = i === 13 ? '#EFE6D8' : '#F4F0E8'; x.fillRect(x0, y0, w, h);
      x.fillStyle = i === 13 ? '#D6C8DA' : '#A9C4DC'; x.fillRect(x0 + 6, y0 + 6, w - 12, h - 12);
      x.fillStyle = i === 13 ? '#F2DFB8' : '#F6F2EA'; x.fillRect(x0 + 24, y0 + 24, w - 48, h - 48);
      d4MonetDabs(x, x0 + 24, y0 + 24, w - 48, h - 48, ['#D8E6F2', '#EBE4F2', '#F7EAD6', '#E2EEE8'], 28, 12, 6, 0.36, 900 + i * 31);
      x.strokeStyle = '#C9B594'; x.lineWidth = 4; x.strokeRect(x0 + 24, y0 + 24, w - 48, h - 48);
      x.fillStyle = i === 13 ? '#A393BC' : '#8FB2D6';
      x.beginPath(); x.moveTo(cx, y0 + 48); x.lineTo(x0 + w - 48, cy); x.lineTo(cx, y0 + h - 48); x.lineTo(x0 + 48, cy); x.closePath(); x.fill();
      x.fillStyle = '#F2DEC8'; x.beginPath(); x.arc(cx, cy, 22, 0, TAU); x.fill();
      x.fillStyle = '#E59A8E'; x.beginPath(); x.arc(cx, cy, 9, 0, TAU); x.fill();
    } else if (m === 0) {
      const g = x.createLinearGradient(x0, y0, x0, y0 + h);
      g.addColorStop(0, '#96B2CF'); g.addColorStop(0.5, '#E9C9C2'); g.addColorStop(1, '#58789C');
      x.fillStyle = g; x.fillRect(x0, y0, w, h);
      d4MonetDabs(x, x0, y0, w, h * 0.55, ['#A4B9D6', '#D8C5D4', '#F6D4B2', '#E8C4C0'], 42, 16, 6, 0.38, 100 + i * 17);
      x.fillStyle = '#F38258'; x.beginPath(); x.arc(x0 + w * 0.66, y0 + h * 0.34, w * 0.12, 0, TAU); x.fill();
      d4MonetDabs(x, x0, y0 + h * 0.54, w, h * 0.46, ['#6485A8', '#89A8C4', '#B4C6DB', '#F48D62', '#FAD9A8'], 54, 18, 4, 0.48, 200 + i * 19);
    } else if (m === 1) {
      const g = x.createLinearGradient(x0, y0, x0, y0 + h);
      g.addColorStop(0, '#7AA5C4'); g.addColorStop(0.5, '#648FB0'); g.addColorStop(1, '#4C6E94');
      x.fillStyle = g; x.fillRect(x0, y0, w, h);
      d4MonetDabs(x, x0, y0, w, h, ['#8FB8D6', '#9A96C7', '#7DB5AD', '#C5D8E8', '#B6D4C4'], 65, 16, 6, 0.42, 300 + i * 23);
      for (const [lx, ly] of [[0.28, 0.32], [0.7, 0.36], [0.46, 0.56], [0.3, 0.76], [0.72, 0.72]]) {
        x.fillStyle = '#5E9880'; x.beginPath(); x.ellipse(x0 + w * lx, y0 + h * ly, 24, 11, 0.1, 0, TAU); x.fill();
        x.fillStyle = '#F4B6C4'; x.beginPath(); x.arc(x0 + w * lx, y0 + h * ly - 4, 10, 0, TAU); x.fill();
        x.fillStyle = '#F6DF8E'; x.beginPath(); x.arc(x0 + w * lx, y0 + h * ly - 4, 4, 0, TAU); x.fill();
      }
    } else if (m === 2) {
      const g = x.createLinearGradient(x0, y0, x0, y0 + h);
      g.addColorStop(0, '#B8D4E8'); g.addColorStop(0.52, '#E4EEF6'); g.addColorStop(0.53, '#9EB87E'); g.addColorStop(1, '#799968');
      x.fillStyle = g; x.fillRect(x0, y0, w, h);
      d4MonetDabs(x, x0, y0, w, h * 0.52, ['#F6F2E8', '#C6D9EA', '#D6CFE4'], 36, 18, 7, 0.46, 400 + i * 29);
      d4MonetDabs(x, x0, y0 + h * 0.5, w, h * 0.5, ['#CDD894', '#86A670', '#DFD28A'], 48, 12, 5, 0.48, 450 + i * 29);
      for (let p = 0; p < 22; p++) {
        const px = x0 + ((p * 47) % (w - 28)) + 14, py = y0 + h * 0.55 + ((p * 29) % Math.floor(h * 0.38));
        x.fillStyle = p % 2 ? '#DF6B63' : '#EB887A'; x.beginPath(); x.arc(px, py, 5.5, 0, TAU); x.fill();
      }
    } else if (m === 3) {
      const g = x.createLinearGradient(x0, y0, x0, y0 + h);
      g.addColorStop(0, '#A8C2DC'); g.addColorStop(0.5, '#D8C8DC'); g.addColorStop(1, '#F5DEC0');
      x.fillStyle = g; x.fillRect(x0, y0, w, h);
      d4MonetDabs(x, x0, y0, w, h, ['#F5DFC0', '#C7BAD8', '#9EB8D6', '#EAB9AA', '#F7ECD6'], 72, 14, 7, 0.44, 500 + i * 37);
      x.fillStyle = 'rgba(136,128,166,0.34)';
      x.beginPath(); x.arc(cx, y0 + h * 0.62, w * 0.24, Math.PI, TAU); x.lineTo(cx + w * 0.24, y0 + h); x.lineTo(cx - w * 0.24, y0 + h); x.fill();
    } else if (m === 4) {
      const g = x.createLinearGradient(x0, y0, x0, y0 + h);
      g.addColorStop(0, '#96AED0'); g.addColorStop(0.55, '#F5CBA0'); g.addColorStop(1, '#7884AC');
      x.fillStyle = g; x.fillRect(x0, y0, w, h);
      d4MonetDabs(x, x0, y0, w, h * 0.65, ['#F6CC8A', '#E89B8E', '#B69CC4', '#FAE2A6'], 46, 16, 6, 0.44, 600 + i * 41);
      x.fillStyle = '#E6B668'; x.beginPath(); x.moveTo(x0 + w * 0.16, y0 + h * 0.78); x.quadraticCurveTo(cx, y0 + h * 0.26, x0 + w * 0.84, y0 + h * 0.78); x.fill();
      d4MonetDabs(x, x0, y0 + h * 0.72, w, h * 0.28, ['#7883AC', '#A795B8', '#D9B58E'], 38, 16, 4, 0.5, 650 + i * 41);
    } else {
      const g = x.createLinearGradient(x0, y0, x0, y0 + h);
      g.addColorStop(0, '#A8C8DE'); g.addColorStop(0.5, '#C8DFD4'); g.addColorStop(1, '#749EB6');
      x.fillStyle = g; x.fillRect(x0, y0, w, h);
      d4MonetDabs(x, x0, y0, w, h, ['#7BA37E', '#B5CF99', '#8CB5C4', '#9E97C9', '#F2D4DC'], 64, 14, 7, 0.42, 700 + i * 43);
      x.strokeStyle = '#6D9E86'; x.lineWidth = 8; x.beginPath(); x.arc(cx, y0 + h * 0.86, w * 0.46, Math.PI * 1.15, Math.PI * 1.85); x.stroke();
      x.strokeStyle = '#9BC2A8'; x.lineWidth = 3; x.beginPath(); x.arc(cx, y0 + h * 0.76, w * 0.46, Math.PI * 1.15, Math.PI * 1.85); x.stroke();
    }
    x.strokeStyle = isRug ? 'rgba(138,162,190,0.72)' : 'rgba(92,118,154,0.52)'; x.lineWidth = 6; x.strokeRect(x0, y0, w, h);
    x.strokeStyle = 'rgba(250,247,238,0.85)'; x.lineWidth = 2; x.strokeRect(x0 + 5, y0 + 5, w - 10, h - 10);
    x.restore();
  }
  const tex = new THREE.CanvasTexture(c); tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true;
  return tex;
}

const _d4Dummy = new THREE.Object3D();
function d4EnsureBuilt() {
  if (D4.built) return;
  D4.built = true;
  D4.group = new THREE.Group(); D4.group.visible = false;
  D4.atlas = d4BuildAtlas();
  D4.backAtlas = d4BuildBackAtlas();
  const M = D4_MOODS[D4.md] || D4_MOODS[0];
  D4.skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: new THREE.Color(M.c[0]) }, uMid: { value: new THREE.Color(M.c[1]) }, uHor: { value: new THREE.Color(M.c[2]) }, uPaper: { value: new THREE.Color(M.c[3]) }, uStyle: { value: D4.st }, uGrain: { value: D4.gr }, uTime: { value: 0 } },
    vertexShader: D4_SKY_VS, fragmentShader: D4_SKY_FS,
  });
  D4.vsSkyMat = new THREE.MeshBasicMaterial({ color: '#F7F6F1', side: THREE.BackSide, depthWrite: false });
  D4.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(950, 28, 16), D4.skyMat);
  D4.skyMesh.renderOrder = -2;
  D4.group.add(D4.skyMesh);

  // Sunlit meadow & dressed limestone terrace platform
  const plinth = new THREE.Mesh(new THREE.CircleGeometry(18.5, 48), new THREE.MeshLambertMaterial({ color: '#7b925c', side: THREE.DoubleSide }));
  plinth.rotation.x = -Math.PI / 2; plinth.position.y = 0.02; D4.group.add(plinth);
  const stoneBorder = new THREE.Mesh(new THREE.RingGeometry(15.8, 18.6, 64), new THREE.MeshLambertMaterial({ color: '#c8bfb0', side: THREE.DoubleSide }));
  stoneBorder.rotation.x = -Math.PI / 2; stoneBorder.position.y = 0.04; D4.group.add(stoneBorder);
  const earthRim = new THREE.Mesh(new THREE.CylinderGeometry(18.6, 17.2, 1.5, 48), new THREE.MeshLambertMaterial({ color: '#8f8574' }));
  earthRim.position.y = -0.76; D4.group.add(earthRim);

  // Signature pink blossom center tree
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.46, 3.8, 8), new THREE.MeshLambertMaterial({ color: '#4a3130' }));
  trunk.position.y = 1.9; D4.group.add(trunk);
  const blA = new THREE.MeshLambertMaterial({ color: '#f09eb9' }), blB = new THREE.MeshLambertMaterial({ color: '#fad0df' }), blC = new THREE.MeshLambertMaterial({ color: '#d46b90' });
  [[0,5.5,0,2.2,blB],[-1.8,4.7,0.9,1.55,blA],[1.9,4.8,-0.8,1.6,blA],[0.3,4.6,-1.7,1.45,blC],[-0.5,5.0,1.7,1.45,blB],[0.2,6.3,0.1,1.3,blB]].forEach(([bx,by,bz,br,bm]) => {
    const p = new THREE.Mesh(new THREE.IcosahedronGeometry(br, 1), bm); p.position.set(bx, by, bz); p.scale.set(1.18, 0.62, 1.12); D4.group.add(p);
  });

  const cardGeo = new THREE.PlaneGeometry(3.2, 4.5, 1, 3);
  const idxArr = new Float32Array(72), phArr = new Float32Array(72);
  for (let i = 0; i < 72; i++) { idxArr[i] = i % 54; phArr[i] = (i * 0.6180339) % 1; }
  cardGeo.setAttribute('aCardIdx', new THREE.InstancedBufferAttribute(idxArr, 1));
  cardGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phArr, 1));
  D4.cardMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uAtlas: { value: D4.atlas }, uBackAtlas: { value: D4.backAtlas }, uStyle: { value: D4.st }, uGrain: { value: D4.gr }, uTime: { value: 0 }, uWave: { value: D4.wv }, uFlip: { value: 1 } },
    vertexShader: D4_CARD_VS, fragmentShader: D4_CARD_FS,
  });
  D4.vsCardMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF', side: THREE.DoubleSide });
  D4.cards = new THREE.InstancedMesh(cardGeo, D4.cardMat, 72); D4.cards.frustumCulled = false;
  D4.group.add(D4.cards);

  D4.chainsGroup = new THREE.Group();
  D4.group.add(D4.chainsGroup);
  scene.add(D4.group);

  D4.curPoses = Array.from({ length: 72 }, () => [0, -100, 0, 0, 0, 0, 0.001]);
  D4.goalPoses = Array.from({ length: 72 }, () => [0, -100, 0, 0, 0, 0, 0.001]);
  d4RefreshGoals();
  d4ApplyMatrices(1);
}

function d4RefreshGoals() {
  if (!D4.built) return;
  const poses = d4StructurePoses(D4.tw, D4.rg, D4.sd, D4.cs);
  for (let i = 0; i < 72; i++) D4.goalPoses[i] = i < poses.length ? poses[i] : [0, -120, 0, 0, 0, 0, 0.001];
}

function d4RebuildChains() {
  if (!D4.chainsGroup) return;
  while (D4.chainsGroup.children.length) D4.chainsGroup.remove(D4.chainsGroup.children[0]);
  const stepGeo = new THREE.BoxGeometry(3.4, 0.14, 4.6);
  const stepMat = new THREE.MeshBasicMaterial({ color: '#FAF9F5' });
  const dockMat = new THREE.MeshBasicMaterial({ color: '#183A8A' });
  for (const ch of D4.chains) {
    const a = ch.a || 0, steps = ch.n || 4;
    for (let s = 1; s <= steps; s++) {
      const r = 26 + s * 7.8;
      const m = new THREE.Mesh(stepGeo, stepMat);
      m.position.set(Math.sin(a) * r, 3.2 + s * 0.9, Math.cos(a) * r);
      m.rotation.y = a;
      D4.chainsGroup.add(m);
    }
    const rTip = 26 + steps * 7.8;
    const dock = new THREE.Mesh(new THREE.BoxGeometry(6, 4, 0.3), dockMat);
    dock.position.set(Math.sin(a) * rTip, 6.2 + steps * 0.9, Math.cos(a) * rTip);
    dock.rotation.y = a;
    D4.chainsGroup.add(dock);
  }
}

function d4ApplyMatrices(alpha) {
  if (!D4.cards || !D4.curPoses) return;
  for (let i = 0; i < 72; i++) {
    const c = D4.curPoses[i], g = D4.goalPoses[i];
    for (let k = 0; k < 7; k++) c[k] += (g[k] - c[k]) * alpha;
    _d4Dummy.position.set(c[0], c[1], c[2]); _d4Dummy.rotation.set(c[3], c[4], c[5]); _d4Dummy.scale.setScalar(c[6]);
    _d4Dummy.updateMatrix(); D4.cards.setMatrixAt(i, _d4Dummy.matrix);
  }
  D4.cards.instanceMatrix.needsUpdate = true;
}

function d4ApplyPixelRatio() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (D4.on) {
    const S = D4_STYLES[D4.st] || D4_STYLES[0];
    renderer.setPixelRatio(Math.max(0.35, dpr * (D4.vs ? 0.45 : S.ps)));
  } else {
    renderer.setPixelRatio(dpr * 0.8);
  }
}

function d4ApplyView() {
  d4EnsureBuilt();
  D4.group.visible = true;
  if (scene.background === LOBBG) scene.background = null;
  KEEP.clear(); KEEP.add(D4.group);
  for (const A of [me, ...OTHERS.values()]) for (const o of [A.sp, A.halo, A.label, A.bubble, A.ring]) if (o) KEEP.add(o);
  for (const o of scene.children) if (!KEEP.has(o) && !o.isCamera && !o.isLight) { if (o.visible) D4.hiddenObjs.add(o); o.visible = false; }
}

function d4RestoreWorld() {
  if (D4.group) D4.group.visible = false;
  for (const o of D4.hiddenObjs) o.visible = true;
  D4.hiddenObjs.clear();
  d4ApplyPixelRatio();
  d4RenderUI();
}

function d4SetState(patch, fromNet) {
  const wasOn = D4.on;
  if ('on' in patch) D4.on = !!patch.on;
  if ('st' in patch) D4.st = clamp(Math.round(patch.st), 0, D4_STYLES.length - 1);
  if ('md' in patch) D4.md = clamp(Math.round(patch.md), 0, D4_MOODS.length - 1);
  if ('tw' in patch) D4.tw = clamp(Math.round(patch.tw), 0, D4_TOWERS.length - 1);
  if ('rg' in patch) D4.rg = clamp(Math.round(patch.rg), 0, D4_RINGS.length - 1);
  if ('cs' in patch) D4.cs = clamp(Math.round(patch.cs), 0, 2);
  if ('gr' in patch) D4.gr = clamp(+patch.gr || 0.5, 0, 1);
  if ('wv' in patch) D4.wv = clamp(+patch.wv || 0.25, 0, 1);
  if ('sd' in patch) D4.sd = Math.max(1, Math.round(patch.sd));
  if ('fl' in patch) D4.fl = patch.fl ? 1 : 0;
  if ('vs' in patch) D4.vs = patch.vs ? 1 : 0;
  if (Array.isArray(patch.ch)) D4.chains = patch.ch.slice(0, 12);
  if (!fromNet) D4.v += 1;

  if (D4.on) {
    d4EnsureBuilt();
    d4RefreshGoals();
    d4RebuildChains();
    d4ApplyPixelRatio();
    d4CapVideoSenders();
    const M = D4_MOODS[D4.md] || D4_MOODS[0];
    D4.skyMat.uniforms.uTop.value.set(M.c[0]); D4.skyMat.uniforms.uMid.value.set(M.c[1]);
    D4.skyMat.uniforms.uHor.value.set(M.c[2]); D4.skyMat.uniforms.uPaper.value.set(M.c[3]);
    D4.skyMat.uniforms.uStyle.value = D4.st; D4.skyMat.uniforms.uGrain.value = D4.gr;
    D4.cardMat.uniforms.uStyle.value = D4.st; D4.cardMat.uniforms.uGrain.value = D4.gr; D4.cardMat.uniforms.uWave.value = D4.vs ? 0 : D4.wv;
    D4.skyMesh.material = D4.vs ? D4.vsSkyMat : D4.skyMat;
    D4.cards.material = D4.vs ? D4.vsCardMat : D4.cardMat;
    if (!wasOn) tip('D4N1A Sky Layer · ' + D4_TOWERS[D4.tw].l + ' · ' + D4_STYLES[D4.st].l, 2600);
  } else if (wasOn) {
    d4RestoreWorld();
    tip('Returned to ONAROOM', 2000);
  }
  D4.uiDirty = true;
  d4RenderUI();
}

function d4Recv(d) {
  if (!d || typeof d !== 'object') return;
  const v = Number.isFinite(d.v) ? d.v : 0;
  if (v < D4.v && D4.on === !!d.on) return;
  D4.v = Math.max(D4.v, v);
  d4SetState(d, true);
}

function d4RandomizeAll() {
  const sd = Math.floor(1000 + Math.random() * 8999);
  d4SetState({
    st: Math.floor(Math.random() * D4_STYLES.length),
    md: Math.floor(Math.random() * D4_MOODS.length),
    tw: Math.floor(Math.random() * D4_TOWERS.length),
    rg: Math.floor(Math.random() * D4_RINGS.length),
    gr: Math.round((0.18 + Math.random() * 0.75) * 20) / 20,
    wv: Math.round(Math.random() * 0.8 * 20) / 20,
    sd,
    vs: 0,
  }, false);
  d4Send();
}

function d4AnchorChainHere() {
  const a = Math.atan2(pos.x, pos.z) || (D4.chains.length * 1.45);
  const next = D4.chains.concat([{ a: Math.round(a * 100) / 100, n: 4, l: 'Chain ' + (D4.chains.length + 1) }]);
  d4SetState({ ch: next }, false);
  d4Send();
  tip('Anchored Sky Chain ' + next.length, 2000);
}

function d4ExportReceipt() {
  const html = '<!doctype html><html><head><meta charset="utf-8"><title>D4N1A Receipt · ' + CODE + '</title>' +
    '<style>body{font-family:Garamond,Georgia,serif;color:#183A8A;background:#FAF9F5;padding:36px;max-width:760px;margin:auto}h1{letter-spacing:.08em}table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid rgba(24,58,138,.2);padding:8px;text-align:left}</style></head>' +
    '<body><h1>D4N1A RECEIPT</h1><p>Room: <b>' + CODE + '</b> · Layer Link: <code>' + d4HashString() + '</code></p>' +
    '<p>Tower: ' + D4_TOWERS[D4.tw].l + ' · Ring: ' + D4_RINGS[D4.rg] + ' · Style: ' + D4_STYLES[D4.st].l + ' · Seed #' + D4.sd + '</p>' +
    '<h2>Anchored Chains (' + D4.chains.length + ')</h2><table><tr><th>Label</th><th>Angle</th><th>Steps</th></tr>' +
    D4.chains.map(c => '<tr><td>' + c.l + '</td><td>' + c.a + ' rad</td><td>' + c.n + '</td></tr>').join('') +
    '</table></body></html>';
  const blob = new Blob([html], { type: 'text/html' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'd4n1a-receipt-' + CODE + '.html'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function d4Toggle() {
  d4SetState({ on: !D4.on }, false);
  d4Send();
}

function d4Frame(dt) {
  if (!D4.on || !D4.built) return;
  D4.skyMesh.position.copy(camera.position);
  D4.skyMat.uniforms.uTime.value = time;
  D4.cardMat.uniforms.uTime.value = time;
  const targetFlip = D4.fl ? -1 : 1;
  D4.flipCur += (targetFlip - D4.flipCur) * (1 - Math.exp(-dt * 8.0));
  D4.cardMat.uniforms.uFlip.value = D4.flipCur;
  d4ApplyMatrices(1 - Math.exp(-dt * 6.5));
  if (D4.uiDirty) d4RenderUI();
}

function d4RenderUI() {
  const bar = $('d4n1a-bar');
  if (!bar) return;
  if (!started || !D4.on) { bar.hidden = true; D4.uiDirty = false; return; }
  bar.hidden = false;
  bar.className = 'ui' + (D4.collapsed ? ' collapsed' : '');
  const fps = d4TargetFps();
  bar.innerHTML =
    '<div class="d4-hd">' +
      '<div class="d4-title">D4N1A</div>' +
      '<div class="d4-meta">' + D4_TOWERS[D4.tw].l + ' · ' + D4_STYLES[D4.st].l + ' · #' + D4.sd + ' · ' + fps + ' fps cap</div>' +
      '<div class="d4-row">' +
        '<button type="button" class="d4-btn" data-d4="link">Copy Layer Link</button>' +
        '<button type="button" class="d4-btn" data-d4="receipt">Receipt</button>' +
        '<button type="button" class="d4-btn" data-d4="collapse">' + (D4.collapsed ? 'Expand' : 'Hide') + '</button>' +
        '<button type="button" class="d4-btn" data-d4="exit">Exit Sky</button>' +
      '</div>' +
    '</div>' +
    '<div class="d4-body">' +
      '<div class="d4-row">' +
        D4_TOWERS.map((t, i) => '<button type="button" class="d4-btn' + (D4.tw === i ? ' on' : '') + '" data-d4-tw="' + i + '">' + t.l + '</button>').join('') +
        D4_SCALE_LABELS.map((lb, i) => '<button type="button" class="d4-btn' + (D4.cs === i ? ' on' : '') + '" data-d4-cs="' + i + '">' + lb + '</button>').join('') +
        '<button type="button" class="d4-btn' + (D4.fl ? ' on' : '') + '" data-d4="flip">Flip</button>' +
        '<button type="button" class="d4-btn" data-d4="rand">Randomize</button>' +
        '<button type="button" class="d4-btn" data-d4="chain">+ Chain (' + D4.chains.length + ')</button>' +
      '</div>' +
      '<div class="d4-row">' +
        D4_STYLES.map((s, i) => '<button type="button" class="d4-btn' + (D4.st === i ? ' on' : '') + '" data-d4-st="' + i + '">' + s.l + '</button>').join('') +
        '<button type="button" class="d4-btn warn' + (D4.vs ? ' on' : '') + '" data-d4="vs">' + (D4.vs ? 'Voice-Safe ON' : 'Voice-Safe Floor') + '</button>' +
      '</div>' +
    '</div>';
  D4.uiDirty = false;
}

(function d4BindBar() {
  const bar = $('d4n1a-bar');
  if (!bar) return;
  bar.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    e.stopPropagation();
    const act = b.dataset.d4;
    if (act === 'collapse') { D4.collapsed = !D4.collapsed; d4RenderUI(); return; }
    if (act === 'exit') { d4SetState({ on: false }, false); d4Send(); return; }
    if (act === 'flip') { d4SetState({ fl: D4.fl ? 0 : 1 }, false); d4Send(); return; }
    if (act === 'rand') { d4RandomizeAll(); return; }
    if (act === 'chain') { d4AnchorChainHere(); return; }
    if (act === 'vs') { d4SetState({ vs: D4.vs ? 0 : 1 }, false); d4Send(); return; }
    if (act === 'receipt') { d4ExportReceipt(); return; }
    if (act === 'link') {
      const url = location.origin + location.pathname + d4HashString();
      if (navigator.clipboard) navigator.clipboard.writeText(url).catch(() => {});
      location.hash = d4HashString();
      tip('Copied D4N1A Layer Link', 2400);
      return;
    }
    if (b.dataset.d4Tw != null) { d4SetState({ tw: +b.dataset.d4Tw }, false); d4Send(); return; }
    if (b.dataset.d4Cs != null) { d4SetState({ cs: +b.dataset.d4Cs }, false); d4Send(); return; }
    if (b.dataset.d4St != null) {
      const i = +b.dataset.d4St, S = D4_STYLES[i];
      d4SetState({ st: i, md: S && S.m >= 0 ? S.m : D4.md, vs: 0 }, false);
      d4Send();
    }
  });
})();
/* === END D4N1A EDITION LAYER === */
`;
}

export function patchOnaroomWithD4n1aLayer(
  sourceHtml: string,
  initialVisuals: D4n1aVisualNodes,
): D4n1aPatchResult {
  let html = sourceHtml;
  const details: { name: string; matched: boolean }[] = [];
  const warnings: string[] = [];

  const applyHook = (name: string, target: string, replacement: string) => {
    const idx = html.indexOf(target);
    if (idx === -1) {
      details.push({ name, matched: false });
      warnings.push(`Hook "${name}" anchor not found in ONAROOM HTML.`);
      return;
    }
    html = html.slice(0, idx) + replacement + html.slice(idx + target.length);
    details.push({ name, matched: true });
  };

  applyHook('D4N1A Garamond CSS', '</style>', `${D4N1A_ONAROOM_CSS}\n</style>`);
  applyHook(
    'D4N1A Bar Mount',
    '<div id="tip" aria-live="polite"></div>',
    '<div id="d4n1a-bar" class="ui" hidden></div>\n  <div id="tip" aria-live="polite"></div>',
  );
  applyHook(
    'Layered Room Hash Parser',
    "let CODE = (location.hash || '').slice(1).toLowerCase();",
    "const _rawHash = (location.hash || '').slice(1).toLowerCase(); const _d4Parts = _rawHash.split('~d4n1a-'); let CODE = _d4Parts[0] || ''; const D4_INIT_LAYER = (() => { if (!_d4Parts[1]) return null; const p = _d4Parts[1].split('-'); const tMap = { p: 0, s: 1, r: 2, z: 3, c: 4, m: 5, k: 6 }, rMap = { h: 0, d: 1, s: 2, t: 3 }, sMap = { s: 0, m: 1, l: 2 }; return { tw: tMap[(p[0] || 'p')[0]] || 0, rg: rMap[(p[0] || 'ph')[1]] || 0, cs: sMap[(p[0] || 'phm')[2]] ?? 1, st: clamp(parseInt(p[1], 10) || 1, 0, 5), md: clamp(parseInt(p[2], 10) || 0, 0, 5), sd: parseInt(p[3], 10) || 4102 }; })();",
  );
  applyHook(
    'Hub Relay Channel (d4n1a)',
    "RELAYED: new Set(['hi', 'pos', 'say', 'cam', 'sky', 'scr', 'win'])",
    "RELAYED: new Set(['hi', 'pos', 'say', 'cam', 'sky', 'scr', 'win', 'd4n1a'])",
  );
  applyHook(
    'Trystero D4N1A Sync Action',
    "A_scr = mk('scr'); A_win = mk('win'); A_wins = room.makeAction('wins');",
    "A_scr = mk('scr'); A_win = mk('win'); A_wins = room.makeAction('wins'); A_d4n1a = mk('d4n1a'); A_d4n1a.onMessage((d) => d4Recv(d));",
  );
  applyHook(
    'Late-Joiner D4N1A Sync',
    'const snap = winSnapshot(); if (snap.length) A_wins.send(snap, { target: peerId }).catch(() => {});',
    'const snap = winSnapshot(); if (snap.length) A_wins.send(snap, { target: peerId }).catch(() => {}); if (D4.on || D4.v > 1) d4Send(peerId); setTimeout(d4CapVideoSenders, 1200);',
  );
  applyHook(
    'Full-Volume D4N1A Voice',
    'function voiceGain(A) { if (!VOL.prox || LOBBY) return 1;',
    'function voiceGain(A) { if (!VOL.prox || LOBBY || D4.on) return 1;',
  );
  applyHook(
    'Solar Menu D4N1A Toggle',
    "{ p: 'moon', m: '🎨', w: 'sky', act: () => { closeSolar(); skyFan(true); } },",
    "{ p: 'moon', m: '🎨', w: 'sky', act: () => { closeSolar(); skyFan(true); } },\n    { p: 'saturn', m: '🏛', w: D4.on ? 'exit d4n1a sky' : 'd4n1a sky layer', act: () => { closeSolar(); d4Toggle(); }, live: () => D4.on },",
  );
  applyHook(
    'HUD D4N1A Button',
    "const mo = orbBtn(myCol, 48, '+', 'Menu (I)', () => toggleSolar()); mo.id = 'menuorb';",
    "const d4b = orbBtn('saturn', 38, 'D4', 'D4N1A Sky Layer (D)', d4Toggle); d4b.id = 'd4n1a-hud-btn'; h.appendChild(d4b); const mo = orbBtn(myCol, 48, '+', 'Menu (I)', () => toggleSolar()); mo.id = 'menuorb';",
  );
  applyHook(
    'D4N1A Camera Framing',
    "if (LOBBY && started) { camera.position.set(pos.x, 58, pos.z + .01); camera.up.set(Math.sin(mv.yaw), 0, -Math.cos(mv.yaw)); camera.lookAt(pos.x, 0, pos.z); camera.fov = 50; camera.updateProjectionMatrix(); camera.up.set(0, 1, 0); SCALE.orb = 2.6; SCALE.label = 2.6; }",
    "if (D4.on && started) { const ck = 1 - Math.exp(-dt * 4.2); camT.set(pos.x * 0.55 - Math.sin(mv.yaw) * 32, 18.5, pos.z * 0.55 + Math.cos(mv.yaw) * 32); look.set(pos.x * 0.35, 6.0, pos.z * 0.35); camera.position.lerp(camT, ck); camera.lookAt(look); camera.fov = lerp(camera.fov, 52, ck); camera.updateProjectionMatrix(); SCALE.orb = 1.65; SCALE.label = 1.65; }\n  else if (LOBBY && started) { camera.position.set(pos.x, 58, pos.z + .01); camera.up.set(Math.sin(mv.yaw), 0, -Math.cos(mv.yaw)); camera.lookAt(pos.x, 0, pos.z); camera.fov = 50; camera.updateProjectionMatrix(); camera.up.set(0, 1, 0); SCALE.orb = 2.6; SCALE.label = 2.6; }",
  );
  applyHook(
    'Skip Heavy World Updates',
    'sky.position.copy(camera.position); skyFrame(dt); BIRDS(); hubFrame(dt);',
    'sky.position.copy(camera.position); if (!D4.on) { skyFrame(dt); BIRDS(); } hubFrame(dt);',
  );
  applyHook(
    'D4N1A Frame Tick',
    'winFrame(dt); cardFrame(dt); tilesFrame(dt); solFrame(dt); landFrame(dt); syncTwins(); listen(); engineFrame(); netFrame(now);',
    'if (!D4.on) { winFrame(dt); syncTwins(); } else { d4Frame(dt); } cardFrame(dt); tilesFrame(dt); solFrame(dt); landFrame(dt); listen(); engineFrame(); netFrame(now);',
  );
  applyHook(
    'D4N1A Scene Swap',
    'if (LOBBY) lobbyView();',
    'if (D4.on) d4ApplyView(); else if (LOBBY) lobbyView();',
  );
  applyHook(
    'Adaptive FPS Render Guard',
    'renderer.render(scene, camera);',
    'const _d4MinMs = 1000 / d4TargetFps(); if (!D4.on || (now - D4.lastDraw) >= _d4MinMs - 1) { D4.lastDraw = now; renderer.render(scene, camera); }',
  );

  const runtimeJs = buildOnaroomD4n1aRuntimeJs(initialVisuals);
  applyHook(
    'D4N1A Runtime Module',
    'requestAnimationFrame(frame);',
    `${runtimeJs}\nif (D4.on) { d4SetState({ on: 1 }, true); }\nrequestAnimationFrame(frame);`,
  );

  const hooksMatched = details.filter((d) => d.matched).length;
  const injectedBytes = new TextEncoder().encode(D4N1A_ONAROOM_CSS + runtimeJs).length;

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

export function buildD4n1aSharePreviewUrl(roomCode: string, visuals: D4n1aVisualNodes): string {
  const hash = buildLayeredRoomHash(roomCode, visuals);
  if (typeof window !== 'undefined') {
    return `${window.location.origin}${window.location.pathname}${hash}`;
  }
  return `https://onaroom.example/index.html${hash}`;
}

export interface D4n1aClaudeGuideParams extends D4n1aReceiptParams {
  residentsCount?: number;
}

/**
 * Generates a Claude / Claude Code–optimized, zero-placeholder integration guide
 * (`D4N1A-ONAROOM-CLAUDE-INTEGRATION.md`) tailored specifically for
 * `https://github.com/samtreetv/ONAROOM`.
 */
export function buildD4n1aClaudeIntegrationGuide(params: D4n1aClaudeGuideParams): string {
  const { roomCode, shareHash, visuals, governor, chains, dropInAssets, residentsCount = 0 } = params;
  const styleMeta = ONAROOM_STYLES[visuals.styleIndex] ?? ONAROOM_STYLES[0];
  const moodMeta = ONAROOM_MOODS[visuals.paletteIndex] ?? ONAROOM_MOODS[0];
  const towerMeta = D4N1A_TOWERS.find((t) => t.id === visuals.towerId) ?? D4N1A_TOWERS[0];
  const ringMeta = D4N1A_RING_PATTERNS.find((r) => r.id === visuals.ringPattern) ?? D4N1A_RING_PATTERNS[0];
  const runtimeJs = buildOnaroomD4n1aRuntimeJs(visuals).trim();
  const cssBlock = D4N1A_ONAROOM_CSS.trim();
  const exportedAt = new Date().toISOString();

  const snapshotJson = JSON.stringify(
    {
      roomCode,
      shareHash,
      exportedAt,
      visuals: {
        styleIndex: visuals.styleIndex,
        styleLabel: styleMeta.label,
        paletteIndex: visuals.paletteIndex,
        paletteLabel: moodMeta.label,
        towerId: visuals.towerId,
        towerLabel: towerMeta.label,
        ringPattern: visuals.ringPattern,
        ringLabel: ringMeta.label,
        cardScale: visuals.cardScale,
        grain: visuals.grain,
        wave: visuals.wave,
        seed: visuals.seed,
        voiceSafe: visuals.voiceSafe,
      },
      cardPalette: {
        inside: 'Pure XD / XP emote typography in Claude Monet Giverny pigment inks (zero playing-card suits)',
        outside: '16-tile Claude Monet Giverny impressionist gallery (Impression Sunrise, Nymphéas, Japanese Footbridge, Poppies, Rouen Mist, Haystacks, Monet-washed Oushak weaves)',
      },
      callPriority: {
        targetFps: governor.targetFps,
        pixelScaleCap: governor.pixelScaleCap,
        videoMaxKbps: governor.videoMaxKbps,
        videoMaxFps: governor.videoMaxFps,
        opusAudioKbps: 32,
      },
      chainsCount: chains.length,
      dropInAssetsCount: dropInAssets.length,
      residentsCount,
    },
    null,
    2,
  );

  return `# D4N1A → ONAROOM Integration Package (Claude-Optimized)

> **Target Repository:** \`https://github.com/samtreetv/ONAROOM\`
> **Generated:** ${exportedAt}
> **Active Snapshot:** \`${shareHash}\` (${towerMeta.label} · ${styleMeta.label} · Card Scale ${visuals.cardScale} · Monet Outside / XD-XP Inside)

---

## Quick-Start Prompt for Claude / Claude Code

Copy and paste the prompt below directly into Claude Code inside your \`samtreetv/ONAROOM\` repository after placing this file at the repo root:

\`\`\`text
Read D4N1A-ONAROOM-CLAUDE-INTEGRATION.md and integrate the D4N1A Sky Layer into this ONAROOM repository.
1. Inspect the repo structure first (check whether ONAROOM is a single HTML file like index.html / index2.html or split into modules).
2. Apply all 15 hooks in <onaroom_hooks>. If an exact anchor string has been refactored, follow the behavioral fallback instruction for that hook without breaking existing ONAROOM lobby, voice, video, or Trystero sync.
3. Inject the complete <css_payload> and <runtime_payload> verbatim — do NOT omit or abbreviate the Monet outside atlas, XD/XP inside atlas, dual-sided GLSL shaders, 7-formation 36-card engine, or Call Priority Governor.
4. Preserve all invariants in <invariants>, then run every check in <verification_checklist> and report a concise diff summary.
\`\`\`

---

<repo_target>
Repository: https://github.com/samtreetv/ONAROOM
Integration Mode: Non-destructive additive layer toggled via HUD button ("D4"), Solar menu ("d4n1a sky layer"), or layered URL hash \`#<room>~d4n1a-<t><r><s>-<style>-<mood>-<seed>\`.
Dependencies Added: ZERO new npm packages. Uses ONAROOM's existing Three.js (\`THREE\`), Trystero (\`room.makeAction\`), and DOM utilities (\`$\`, \`clamp\`, \`lerp\`, \`TAU\`, \`tip\`).
</repo_target>

---

<invariants>
1. **Call-First Protection (NON-NEGOTIABLE):**
   - Audio Opus voice stays at full volume inside D4N1A (\`voiceGain\` returns \`1\` when \`D4.on\` is true).
   - Video \`RTCRtpSender\` encodings are capped dynamically (\`580 kbps @ 15 fps\` normal; \`380 kbps @ 12 fps\` when \`Voice-Safe\` is active or \`>= 3\` peers).
   - Adaptive render pacing caps WebGL draw calls to \`60 fps\` (1–2 peers), \`30 fps\` (3 peers), \`20 fps\` (4+ peers or screen share), and \`15 fps\` in \`Voice-Safe\` mode.
   - Zero extra WebGL render targets / FBOs / post-processing passes — all paper grain, palette quantization, and wave curvature run in single-pass GLSL shaders.
2. **Card Ethos (Dual-Sided Monet + XD/XP):**
   - **Inside faces** (\`uAtlas\`): Pure **XD / XP** emote typography in Monet Giverny pigment inks on sunlit linen paper. **ZERO playing-card suits (no hearts, spades, diamonds, clubs).**
   - **Outside backs** (\`uBackAtlas\`): 16-tile **Claude Monet Giverny** impressionist palette (Impression Sunrise, Water Lilies, Japanese Footbridge, Argenteuil Poppies, Rouen Mist, Sunset Haystacks, Monet-washed Oushak rugs) with soft misty-cerulean & linen frames.
   - **Unified 36-Card Deck**: One \`THREE.InstancedMesh\` (72 max slots, 36 active morphing cards) smoothly lerps across all 7 formations (\`Perimeter\`, \`Spire\`, \`Rotunda\`, \`Ziggurat\`, \`Cloister\`, \`Möbius\`, \`Crown\`), supports \`S / M / L\` scaling, and \`Flip\` (smooth \`uFlip\` transition between XD/XP inward and Monet inward).
3. **UI Ethos:**
   - Archival Cobalt Blue Garamond (\`#183A8A\` on \`#FAF9F5\` / \`#FFFFFF\`), 1px hairline borders, zero pill badges, zero \`backdrop-filter\` blur over WebGL.
4. **URL & Room Compatibility:**
   - Standard ONAROOM links (\`#myroom\`) work identically to before.
   - Layered links (\`#myroom~d4n1a-phm-1-0-4102\`) join the exact same parent Trystero room \`myroom\` while automatically entering the D4N1A Sky Layer with matching seed, style, formation, and card scale.
</invariants>

---

<current_snapshot>
\`\`\`json
${snapshotJson}
\`\`\`
</current_snapshot>

---

<onaroom_hooks>
Apply these 15 hooks in order. If \`samtreetv/ONAROOM\` uses \`index.html\` or modular JS files instead of monolithic \`index2.html\`, locate the matching subsystem described in each **Fallback** note and wire the same behavior.

### Hook 1 — D4N1A Garamond CSS
- **Anchor:** \`</style>\`
- **Action:** Insert the full \`<css_payload>\` immediately before \`</style>\` (or into the main stylesheet).
- **Fallback:** Import a \`d4n1a.css\` file containing \`<css_payload>\`.

### Hook 2 — D4N1A Floating Top Bar Mount
- **Anchor:** \`<div id="tip" aria-live="polite"></div>\`
- **Replace with:**
\`\`\`html
<div id="d4n1a-bar" class="ui" hidden></div>
  <div id="tip" aria-live="polite"></div>
\`\`\`
- **Fallback:** Mount \`<div id="d4n1a-bar" class="ui" hidden></div>\` inside \`<body>\` alongside the existing HUD/toast container.

### Hook 3 — Layered Room Hash Parser (\`#room~d4n1a-...\`)
- **Anchor:** \`let CODE = (location.hash || '').slice(1).toLowerCase();\`
- **Replace with:**
\`\`\`js
const _rawHash = (location.hash || '').slice(1).toLowerCase();
const _d4Parts = _rawHash.split('~d4n1a-');
let CODE = _d4Parts[0] || '';
const D4_INIT_LAYER = (() => {
  if (!_d4Parts[1]) return null;
  const p = _d4Parts[1].split('-');
  const tMap = { p: 0, s: 1, r: 2, z: 3, c: 4, m: 5, k: 6 };
  const rMap = { h: 0, d: 1, s: 2, t: 3 };
  const sMap = { s: 0, m: 1, l: 2 };
  return {
    tw: tMap[(p[0] || 'p')[0]] || 0,
    rg: rMap[(p[0] || 'ph')[1]] || 0,
    cs: sMap[(p[0] || 'phm')[2]] ?? 1,
    st: clamp(parseInt(p[1], 10) || 1, 0, 5),
    md: clamp(parseInt(p[2], 10) || 0, 0, 5),
    sd: parseInt(p[3], 10) || 4102,
  };
})();
\`\`\`
- **Fallback:** Wherever ONAROOM reads the room code from \`location.hash\` (or URL query), split on \`~d4n1a-\` first so the base room code stays clean for Trystero signaling and \`D4_INIT_LAYER\` holds the decoded layer spec.

### Hook 4 — Hub Relay Allowlist (\`d4n1a\`)
- **Anchor:** \`RELAYED: new Set(['hi', 'pos', 'say', 'cam', 'sky', 'scr', 'win'])\`
- **Replace with:** \`RELAYED: new Set(['hi', 'pos', 'say', 'cam', 'sky', 'scr', 'win', 'd4n1a'])\`
- **Fallback:** If ONAROOM uses a relay/action allowlist, add \`'d4n1a'\`.

### Hook 5 — Trystero \`d4n1a\` Sync Channel
- **Anchor:** \`A_scr = mk('scr'); A_win = mk('win'); A_wins = room.makeAction('wins');\`
- **Replace with:**
\`\`\`js
A_scr = mk('scr'); A_win = mk('win'); A_wins = room.makeAction('wins');
A_d4n1a = mk('d4n1a'); A_d4n1a.onMessage((d) => d4Recv(d));
\`\`\`
- **Fallback:** Inside the Trystero room initialization function, create a \`'d4n1a'\` data channel (using \`mk('d4n1a')\` or \`room.makeAction('d4n1a')\`) and route incoming payloads to \`d4Recv(d)\`.

### Hook 6 — Late-Joiner Sync + Video Bitrate Cap
- **Anchor:** \`const snap = winSnapshot(); if (snap.length) A_wins.send(snap, { target: peerId }).catch(() => {});\`
- **Replace with:**
\`\`\`js
const snap = winSnapshot(); if (snap.length) A_wins.send(snap, { target: peerId }).catch(() => {});
if (D4.on || D4.v > 1) d4Send(peerId);
setTimeout(d4CapVideoSenders, 1200);
\`\`\`
- **Fallback:** Inside \`room.onPeerJoin(peerId)\`, send the current D4N1A packet to \`peerId\` if \`D4.on || D4.v > 1\`, and schedule \`d4CapVideoSenders()\`.

### Hook 7 — Full-Volume Voice Inside D4N1A
- **Anchor:** \`function voiceGain(A) { if (!VOL.prox || LOBBY) return 1;\`
- **Replace with:** \`function voiceGain(A) { if (!VOL.prox || LOBBY || D4.on) return 1;\`
- **Fallback:** In spatial audio / proximity attenuation logic, return gain \`1\` whenever \`D4.on\` is true so peers talking across the sky card formations stay crisp.

### Hook 8 — Solar Menu D4N1A Entry
- **Anchor:** \`{ p: 'moon', m: '🎨', w: 'sky', act: () => { closeSolar(); skyFan(true); } },\`
- **Replace with:**
\`\`\`js
{ p: 'moon', m: '🎨', w: 'sky', act: () => { closeSolar(); skyFan(true); } },
{ p: 'saturn', m: '🏛', w: D4.on ? 'exit d4n1a sky' : 'd4n1a sky layer', act: () => { closeSolar(); d4Toggle(); }, live: () => D4.on },
\`\`\`
- **Fallback:** Add a toggle item in ONAROOM's main menu calling \`d4Toggle()\`.

### Hook 9 — HUD Quick-Toggle Orb (\`D4\`)
- **Anchor:** \`const mo = orbBtn(myCol, 48, '+', 'Menu (I)', () => toggleSolar()); mo.id = 'menuorb';\`
- **Replace with:**
\`\`\`js
const d4b = orbBtn('saturn', 38, 'D4', 'D4N1A Sky Layer (D)', d4Toggle); d4b.id = 'd4n1a-hud-btn'; h.appendChild(d4b);
const mo = orbBtn(myCol, 48, '+', 'Menu (I)', () => toggleSolar()); mo.id = 'menuorb';
\`\`\`
- **Fallback:** Add a compact \`D4\` button in the bottom HUD calling \`d4Toggle()\`.

### Hook 10 — D4N1A Architectural Camera Framing
- **Anchor:**
\`\`\`js
if (LOBBY && started) { camera.position.set(pos.x, 58, pos.z + .01); camera.up.set(Math.sin(mv.yaw), 0, -Math.cos(mv.yaw)); camera.lookAt(pos.x, 0, pos.z); camera.fov = 50; camera.updateProjectionMatrix(); camera.up.set(0, 1, 0); SCALE.orb = 2.6; SCALE.label = 2.6; }
\`\`\`
- **Replace with:**
\`\`\`js
if (D4.on && started) {
  const ck = 1 - Math.exp(-dt * 4.2);
  camT.set(pos.x * 0.55 - Math.sin(mv.yaw) * 32, 18.5, pos.z * 0.55 + Math.cos(mv.yaw) * 32);
  look.set(pos.x * 0.35, 6.0, pos.z * 0.35);
  camera.position.lerp(camT, ck); camera.lookAt(look);
  camera.fov = lerp(camera.fov, 52, ck); camera.updateProjectionMatrix();
  SCALE.orb = 1.65; SCALE.label = 1.65;
} else if (LOBBY && started) { camera.position.set(pos.x, 58, pos.z + .01); camera.up.set(Math.sin(mv.yaw), 0, -Math.cos(mv.yaw)); camera.lookAt(pos.x, 0, pos.z); camera.fov = 50; camera.updateProjectionMatrix(); camera.up.set(0, 1, 0); SCALE.orb = 2.6; SCALE.label = 2.6; }
\`\`\`
- **Fallback:** When \`D4.on && started\`, orbit/follow the player smoothly around the 36-card plaza at height ~18.5 looking toward \`(pos.x * 0.35, 6.0, pos.z * 0.35)\`.

### Hook 11 — Pause Heavy Default World Sky & Birds While in D4N1A
- **Anchor:** \`sky.position.copy(camera.position); skyFrame(dt); BIRDS(); hubFrame(dt);\`
- **Replace with:** \`sky.position.copy(camera.position); if (!D4.on) { skyFrame(dt); BIRDS(); } hubFrame(dt);\`

### Hook 12 — D4N1A Per-Frame Tick
- **Anchor:** \`winFrame(dt); cardFrame(dt); tilesFrame(dt); solFrame(dt); landFrame(dt); syncTwins(); listen(); engineFrame(); netFrame(now);\`
- **Replace with:** \`if (!D4.on) { winFrame(dt); syncTwins(); } else { d4Frame(dt); } cardFrame(dt); tilesFrame(dt); solFrame(dt); landFrame(dt); listen(); engineFrame(); netFrame(now);\`

### Hook 13 — Scene Isolation Swap
- **Anchor:** \`if (LOBBY) lobbyView();\`
- **Replace with:** \`if (D4.on) d4ApplyView(); else if (LOBBY) lobbyView();\`
- **Note:** \`d4ApplyView()\` hides unrelated scene meshes into \`D4.hiddenObjs\` while keeping all peer avatars (\`me\` and \`OTHERS\`), lights, cameras, and \`D4.group\` visible; \`d4RestoreWorld()\` restores them cleanly on exit.

### Hook 14 — Adaptive FPS Render Guard
- **Anchor:** \`renderer.render(scene, camera);\`
- **Replace with:**
\`\`\`js
const _d4MinMs = 1000 / d4TargetFps();
if (!D4.on || (now - D4.lastDraw) >= _d4MinMs - 1) { D4.lastDraw = now; renderer.render(scene, camera); }
\`\`\`

### Hook 15 — Mount Complete D4N1A Runtime Module
- **Anchor:** \`requestAnimationFrame(frame);\`
- **Action:** Insert the entire \`<runtime_payload>\` + \`if (D4.on) { d4SetState({ on: 1 }, true); }\` immediately before \`requestAnimationFrame(frame);\`.
</onaroom_hooks>

---

<css_payload>
\`\`\`css
${cssBlock}
\`\`\`
</css_payload>

---

<runtime_payload>
\`\`\`js
${runtimeJs}
if (D4.on) { d4SetState({ on: 1 }, true); }
\`\`\`
</runtime_payload>

---

<verification_checklist>
After integrating D4N1A into \`samtreetv/ONAROOM\`, verify every item:
1. **Default ONAROOM unaffected:** Opening \`#testroom\` loads standard ONAROOM with zero console errors and all existing meshes intact.
2. **Instant Toggle & Restore:** Clicking the HUD \`D4\` button enters D4N1A Sky Layer cleanly (sunlit meadow terrace, pink blossom centerpiece, 36 morphing cards); clicking \`Exit Sky\` restores every hidden ONAROOM mesh and resets pixel ratio.
3. **Monet Outside / XD-XP Inside:** Inspecting the cards shows crisp XD/XP emotes facing inward and Claude Monet Giverny impressionist paintings/Oushak weaves facing outward; clicking \`Flip\` smoothly animates \`uFlip\` to show Monet inward.
4. **7 Formations & S/M/L Scale:** Clicking \`Perimeter\`, \`Spire\`, \`Rotunda\`, \`Ziggurat\`, \`Cloister\`, \`Möbius\`, \`Crown\` smoothly morphs the single 36-card instanced deck; \`S\`, \`M\`, \`L\` scales cleanly.
5. **Layered URL Round-Trip:** Clicking \`Copy Layer Link\` produces \`#<room>~d4n1a-...\` and opening that URL in a second tab joins the same Trystero room directly inside the matching D4N1A configuration.
6. **Call Priority Governor:** Clicking \`Voice-Safe Floor\` switches to flat archival materials, drops pixel ratio to 45%, caps FPS to 15, and lowers video sender bitrate to 380 kbps while keeping Opus voice at full volume.
7. **Receipt Export:** Clicking \`Receipt\` downloads a clean Cobalt Blue Garamond HTML summary of the active D4N1A room and anchored Chains.
</verification_checklist>
`;
}

