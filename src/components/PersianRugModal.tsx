// PersianRugModal: Non-blocking right-docked Side Folio Drawer strictly inheriting active cardTheme.
// Never overtakes the fullscreen viewport — the live 3D sky/room remains visible and interactive beside it.
// Tabs:
//   1) Rug & Export: Live Persian Rug Canvas (with embedded Module 3 2-bit luminance Reed-Solomon matrix),
//      Save Rug PNG, Save Receipt Strip PNG, Manifest Standalone HTML ASCII Micro-World, Copy Room Link & Deck Code.
//   2) Rulebook: Module 1 Schema & Opcode Designer (toggle opcodes, edit 2/4/5-bit widths & Linear/Log curves,
//      live Shannon/RS parity budget & 16-bit Schema Fingerprint).
//   3) Scan: Upload / Drop / Cmd+V Paste or 12-char Deck Code with live Tier A Homography + RS / Tier B Zenith diagnostics.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DeckRecipe,
  buildRoomShareUrl,
  decodeDeckCode,
  encodeDeckCode,
  getColorPaletteMeta,
  getStructuralEngineMeta,
  getWorldMapMeta,
} from '../engine/deckSystem';
import { downloadStandaloneAsciiWorldHtml } from '../engine/optical/asciiHtmlExporter';
import { downloadOpticalReceiptPng } from '../engine/optical/opticalGridRenderer';
import {
  DEFAULT_PHYSICS_TUNING,
  EditableBitWidth,
  OpticalSchema,
  PhysicsSolverTuning,
  QuantCurve,
  computeSchemaFingerprint,
  createDefaultOnaroomSchema,
  formatSchemaFingerprint,
  measureSchemaBudget,
} from '../engine/optical/opticalSchema';
import { PaperSkyVisualStyle } from '../engine/paperSky/CardAtlasShader';
import {
  UnifiedOpticalDecodeResult,
  decodeOpticalScreenshot,
  downloadPersianRugPng,
  renderPersianRugCard,
} from '../engine/persianRugCard';
import { getVisualFilterMeta } from '../engine/visualFilters';
import { getPlayingCardTheme } from './playingCardThemes';

type FolioTab = 'export' | 'rulebook' | 'scan';

export interface PersianRugModalProps {
  open: boolean;
  recipe: DeckRecipe;
  paperSkyStyle: PaperSkyVisualStyle;
  physicsTuning: PhysicsSolverTuning;
  schema: OpticalSchema;
  roomCode?: string | null;
  onChangeSchema: (next: OpticalSchema) => void;
  onCaptureLiveCanvas?: () => HTMLCanvasElement | null;
  onClose: () => void;
  onLoadRecipe: (
    recipe: DeckRecipe,
    enterRoom: boolean,
    tuning?: PhysicsSolverTuning | null,
  ) => void;
}

export const PersianRugModal: React.FC<PersianRugModalProps> = ({
  open,
  recipe,
  paperSkyStyle,
  physicsTuning,
  schema,
  roomCode,
  onChangeSchema,
  onCaptureLiveCanvas,
  onClose,
  onLoadRecipe,
}) => {
  const previewWrapRef = useRef<HTMLDivElement | null>(null);
  const rugCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<FolioTab>('export');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusIsError, setStatusIsError] = useState(false);
  const [lastDecode, setLastDecode] = useState<UnifiedOpticalDecodeResult | null>(null);

  const cardTheme = useMemo(() => getPlayingCardTheme(paperSkyStyle), [paperSkyStyle]);
  const deckCode = encodeDeckCode(recipe);
  const shareUrl = buildRoomShareUrl(recipe, roomCode);
  const engineMeta = getStructuralEngineMeta(recipe.engine);
  const paletteMeta = getColorPaletteMeta(recipe.palette);
  const lensMeta = getVisualFilterMeta(recipe.lens);
  const mapMeta = getWorldMapMeta(recipe.worldMap);

  const budget = useMemo(() => measureSchemaBudget(schema), [schema]);
  const fingerprint = useMemo(
    () => formatSchemaFingerprint(computeSchemaFingerprint(schema)),
    [schema],
  );

  useEffect(() => {
    if (!open || tab !== 'export' || !previewWrapRef.current) return;
    const canvas = renderPersianRugCard(recipe, roomCode, physicsTuning, schema);
    rugCanvasRef.current = canvas;
    canvas.className = 'w-full h-auto max-h-[34vh] object-contain border';
    canvas.style.borderColor = cardTheme.innerRule;
    const host = previewWrapRef.current;
    host.innerHTML = '';
    host.appendChild(canvas);
  }, [open, tab, recipe, roomCode, physicsTuning, schema, cardTheme.innerRule]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const btnStyle = (active: boolean): React.CSSProperties =>
    active
      ? {
          backgroundColor: cardTheme.activeBg,
          color: cardTheme.activeInk,
          borderColor: cardTheme.activeBg,
        }
      : {
          backgroundColor: cardTheme.subtleBg,
          color: cardTheme.ink,
          borderColor: cardTheme.subtleBorder,
        };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedUrl(true);
      setStatusIsError(false);
      setStatusMsg('Room URL copied — opening it boots straight into this Room.');
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setStatusIsError(true);
      setStatusMsg('Clipboard blocked — copy the Deck Code below.');
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(deckCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownloadReceipt = () => {
    const liveCanvas = onCaptureLiveCanvas?.() ?? rugCanvasRef.current;
    downloadOpticalReceiptPng(recipe, physicsTuning, schema, liveCanvas, roomCode);
    setStatusIsError(false);
    setStatusMsg(`Saved ${budget.recommendedGridN}×${budget.recommendedGridN} optical receipt strip (RS-${budget.parityBytes}B).`);
  };

  const handleDownloadAsciiWorld = () => {
    downloadStandaloneAsciiWorldHtml(recipe, physicsTuning, schema);
    setStatusIsError(false);
    setStatusMsg(`Manifested standalone HTML ASCII world for ${mapMeta.name}.`);
  };

  const handleDecodeCode = () => {
    const decoded = decodeDeckCode(codeInput);
    if (!decoded) {
      setStatusIsError(true);
      setStatusMsg('Checksum invalid. Enter a 12-character code (XXXX-XXXX-XXXX).');
      return;
    }
    setStatusIsError(false);
    setStatusMsg('Deck code verified — entering Room.');
    onLoadRecipe(decoded, true, DEFAULT_PHYSICS_TUNING);
    onClose();
  };

  const handleFileSelected = async (file: File | null | undefined) => {
    if (!file) return;
    setStatusIsError(false);
    setStatusMsg('Scanning 4-corner registration fiducials & homography grid...');
    const res = await decodeOpticalScreenshot(file, schema);
    setLastDecode(res);
    if (!res.recipe) {
      setStatusIsError(true);
      setStatusMsg(res.error ?? 'No optical matrix or recognizable world geometry found.');
      return;
    }
    setStatusIsError(false);
    setStatusMsg(res.summary);
    onLoadRecipe(res.recipe, true, res.tuning ?? DEFAULT_PHYSICS_TUNING);
  };

  const toggleOperation = (opcode: number) => {
    const nextOps = schema.operations.map((op) =>
      op.opcode === opcode ? { ...op, enabled: !op.enabled } : op,
    );
    // Keep at least one operation active
    if (!nextOps.some((op) => op.enabled)) return;
    onChangeSchema({ ...schema, operations: nextOps });
  };

  const updateParamBits = (opcode: number, key: string, bits: EditableBitWidth) => {
    onChangeSchema({
      ...schema,
      operations: schema.operations.map((op) =>
        op.opcode !== opcode
          ? op
          : {
              ...op,
              params: op.params.map((p) => (p.key === key ? { ...p, bits } : p)),
            },
      ),
    });
  };

  const updateParamCurve = (opcode: number, key: string, curve: QuantCurve) => {
    onChangeSchema({
      ...schema,
      operations: schema.operations.map((op) =>
        op.opcode !== opcode
          ? op
          : {
              ...op,
              params: op.params.map((p) => (p.key === key ? { ...p, curve } : p)),
            },
      ),
    });
  };

  return (
    <aside
      role="dialog"
      aria-label="Optical Rug & Rulebook Folio"
      style={{
        backgroundColor: cardTheme.stockBg,
        color: cardTheme.ink,
        borderColor: cardTheme.border,
      }}
      className="fixed top-14 right-3.5 bottom-4 z-[55] w-[min(410px,calc(100vw-1.75rem))] pointer-events-auto flex flex-col border shadow-xl backdrop-blur-md overflow-hidden"
    >
      {/* Header */}
      <div
        style={{ borderColor: cardTheme.innerRule }}
        className="px-4 py-3 border-b flex items-center justify-between gap-2 shrink-0"
      >
        <div className="min-w-0">
          <h2 className="font-display text-base leading-tight truncate">
            Optical Folio · {mapMeta.name}
          </h2>
          <div
            style={{ color: cardTheme.mutedInk }}
            className="font-mono text-[10px] mt-0.5 tabular-nums truncate"
          >
            {deckCode} · Schema {fingerprint} · {budget.recommendedGridN}×{budget.recommendedGridN}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          style={btnStyle(false)}
          className="px-2.5 py-1 border text-[11px] font-mono uppercase whitespace-nowrap cursor-pointer shrink-0"
        >
          Close
        </button>
      </div>

      {/* 3-Tab Single-Line Switcher */}
      <div
        style={{ borderColor: cardTheme.innerRule }}
        className="grid grid-cols-3 border-b shrink-0"
      >
        {(
          [
            { id: 'export', label: 'Rug & Export' },
            { id: 'rulebook', label: 'Rulebook' },
            { id: 'scan', label: 'Scan' },
          ] as { id: FolioTab; label: string }[]
        ).map((t, idx) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            style={{
              backgroundColor: tab === t.id ? cardTheme.activeBg : 'transparent',
              color: tab === t.id ? cardTheme.activeInk : cardTheme.ink,
              borderColor: cardTheme.innerRule,
            }}
            className={`py-2 text-[11px] font-mono uppercase tracking-[0.06em] whitespace-nowrap cursor-pointer transition-colors ${
              idx < 2 ? 'border-r' : ''
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3.5">
        {tab === 'export' && (
          <>
            {/* Live Persian Rug Canvas (with embedded Module 3 2-bit luminance optical matrix) */}
            <div ref={previewWrapRef} className="w-full flex justify-center" />

            {/* Compact Pattern Key (Zero pills — inline tabular metadata) */}
            <div
              style={{ borderColor: cardTheme.innerRule, backgroundColor: cardTheme.subtleBg }}
              className="p-3 border flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase">
                <span style={{ color: cardTheme.mutedInk }}>Woven Spec</span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="font-semibold underline underline-offset-2 cursor-pointer tabular-nums"
                >
                  {copiedCode ? 'Copied' : deckCode}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11.5px]">
                <div className="truncate">
                  <span style={{ color: cardTheme.mutedInk }} className="font-mono text-[9.5px] block">
                    ENGINE
                  </span>
                  <span>{engineMeta.shortLabel}</span>
                </div>
                <div className="truncate">
                  <span style={{ color: cardTheme.mutedInk }} className="font-mono text-[9.5px] block">
                    PALETTE
                  </span>
                  <span>{paletteMeta.shortLabel}</span>
                </div>
                <div className="truncate">
                  <span style={{ color: cardTheme.mutedInk }} className="font-mono text-[9.5px] block">
                    OPTICAL LENS
                  </span>
                  <span>{lensMeta.shortLabel}</span>
                </div>
                <div className="truncate">
                  <span style={{ color: cardTheme.mutedInk }} className="font-mono text-[9.5px] block">
                    WORLD MAP
                  </span>
                  <span>
                    {mapMeta.name} · {mapMeta.element}
                  </span>
                </div>
              </div>
            </div>

            {/* Primary Exports */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => downloadPersianRugPng(recipe, roomCode, physicsTuning, schema)}
                style={btnStyle(true)}
                className="px-3 py-2 border text-[11.5px] font-semibold whitespace-nowrap cursor-pointer"
              >
                Save Rug PNG
              </button>
              <button
                type="button"
                onClick={handleDownloadReceipt}
                style={btnStyle(false)}
                className="px-3 py-2 border text-[11.5px] font-medium whitespace-nowrap cursor-pointer"
              >
                Receipt Strip PNG
              </button>
              <button
                type="button"
                onClick={handleDownloadAsciiWorld}
                style={btnStyle(false)}
                className="col-span-2 px-3 py-2 border text-[11.5px] font-medium whitespace-nowrap cursor-pointer"
              >
                Manifest HTML ASCII World (.html)
              </button>
              <button
                type="button"
                onClick={handleCopyUrl}
                style={btnStyle(false)}
                className="col-span-2 px-3 py-1.5 border text-[11px] font-mono uppercase whitespace-nowrap cursor-pointer"
              >
                {copiedUrl ? 'Shareable Room Link Copied' : 'Copy Shareable Room Link'}
              </button>
            </div>
          </>
        )}

        {tab === 'rulebook' && (
          <>
            {/* Live Shannon / Reed-Solomon Bit-Budget Summary */}
            <div
              style={{ borderColor: cardTheme.innerRule, backgroundColor: cardTheme.subtleBg }}
              className="p-3 border flex flex-col gap-1"
            >
              <div className="flex items-center justify-between font-mono text-[10px] uppercase">
                <span>Schema Fingerprint</span>
                <span className="font-bold tabular-nums">{fingerprint}</span>
              </div>
              <div
                style={{ color: cardTheme.mutedInk }}
                className="font-mono text-[10px] tabular-nums leading-relaxed"
              >
                {budget.paramBits + budget.headerBits} bits ({budget.payloadBytes}B payload +{' '}
                {budget.parityBytes}B RS parity) · {budget.recommendedGridN}×
                {budget.recommendedGridN} 2-bit luminance grid
              </div>
              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => onChangeSchema(createDefaultOnaroomSchema())}
                  style={btnStyle(false)}
                  className="px-2 py-0.5 border font-mono text-[9.5px] uppercase cursor-pointer"
                >
                  Reset Default Rulebook
                </button>
              </div>
            </div>

            {/* Operation Slots & Per-Parameter Bit-Width / Curve Controls */}
            <div className="flex flex-col gap-2.5">
              {schema.operations.map((op) => (
                <div
                  key={op.opcode}
                  style={{
                    borderColor: op.enabled ? cardTheme.subtleBorder : cardTheme.innerRule,
                    opacity: op.enabled ? 1 : 0.55,
                  }}
                  className="p-2.5 border flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.04em]">
                      0{op.opcode} · {op.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleOperation(op.opcode)}
                      style={btnStyle(op.enabled)}
                      className="px-2 py-0.5 border font-mono text-[9.5px] uppercase cursor-pointer"
                    >
                      {op.enabled ? 'On' : 'Off'}
                    </button>
                  </div>

                  {op.enabled && (
                    <div className="flex flex-col gap-1.5">
                      {op.params.map((p) => (
                        <div
                          key={p.key}
                          style={{ borderColor: cardTheme.innerRule }}
                          className="pt-1.5 border-t flex items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="min-w-0">
                            <div className="truncate">{p.label}</div>
                            <div
                              style={{ color: cardTheme.mutedInk }}
                              className="font-mono text-[9.5px] tabular-nums"
                            >
                              {p.bits}b · {p.kind === 'number' ? `${p.min}..${p.max}` : p.kind}
                            </div>
                          </div>

                          {p.editableBits ? (
                            <div className="flex items-center gap-1 shrink-0">
                              {([2, 4, 5] as EditableBitWidth[]).map((bw) => (
                                <button
                                  key={bw}
                                  type="button"
                                  onClick={() => updateParamBits(op.opcode, p.key, bw)}
                                  style={btnStyle(p.bits === bw)}
                                  className="px-1.5 py-0.5 border font-mono text-[9.5px] cursor-pointer tabular-nums"
                                >
                                  {bw}b
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() =>
                                  updateParamCurve(
                                    op.opcode,
                                    p.key,
                                    p.curve === 'linear' ? 'log' : 'linear',
                                  )
                                }
                                style={btnStyle(p.curve === 'log')}
                                className="px-1.5 py-0.5 border font-mono text-[9.5px] uppercase cursor-pointer"
                              >
                                {p.curve === 'log' ? 'Log' : 'Lin'}
                              </button>
                            </div>
                          ) : (
                            <span
                              style={{ color: cardTheme.mutedInk }}
                              className="font-mono text-[9.5px] uppercase shrink-0"
                            >
                              Fixed
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {tab === 'scan' && (
          <>
            {/* Dropzone / Upload / Clipboard Paste */}
            <div
              style={{ borderColor: cardTheme.border, backgroundColor: cardTheme.subtleBg }}
              className="p-3.5 border border-dashed flex flex-col gap-2"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void handleFileSelected(e.dataTransfer.files?.[0]);
              }}
            >
              <div className="text-[12px] font-semibold">
                Decode Rug, Receipt Strip, or Top-View Screenshot
              </div>
              <p
                style={{ color: cardTheme.mutedInk }}
                className="text-[11px] leading-relaxed"
              >
                Drop an image here, upload below, or press Cmd/Ctrl+V anywhere in the app. Tier A locks onto the 4-corner 2-bit optical matrix with Reed-Solomon repair; Tier B infers raw Top-View world captures.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => void handleFileSelected(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                style={btnStyle(true)}
                className="self-start px-3 py-1.5 border text-[11px] font-semibold whitespace-nowrap cursor-pointer"
              >
                Upload Screenshot PNG
              </button>
            </div>

            {/* Live Decoder Diagnostics */}
            {lastDecode && (
              <div
                style={{ borderColor: cardTheme.innerRule, backgroundColor: cardTheme.subtleBg }}
                className="p-3 border flex flex-col gap-1 font-mono text-[10px] tabular-nums"
              >
                <div className="uppercase font-semibold">
                  Tier:{' '}
                  {lastDecode.tier === 'optical-codec'
                    ? 'A · Closed-System Optical Lock'
                    : lastDecode.tier === 'legacy-rug-hem'
                      ? 'A · Legacy Rug Hem'
                      : lastDecode.tier === 'zenith-inference'
                        ? 'B · Zenith First-Principles Inference'
                        : 'No Match'}
                </div>
                <div style={{ color: cardTheme.mutedInk }}>
                  Anchors {lastDecode.anchorsLocked}/4 · RS repaired {lastDecode.correctedErrors}B · Rot{' '}
                  {lastDecode.rotationDeg}° · Conf {Math.round(lastDecode.confidence * 100)}%
                </div>
                {lastDecode.schemaFingerprint && (
                  <div style={{ color: cardTheme.mutedInk }}>
                    Schema {lastDecode.schemaFingerprint} ·{' '}
                    {lastDecode.schemaMatched ? 'Matched active rulebook' : 'Rulebook mismatch'}
                  </div>
                )}
              </div>
            )}

            {/* Manual 12-Character Deck Code */}
            <div
              style={{ borderColor: cardTheme.innerRule, backgroundColor: cardTheme.subtleBg }}
              className="p-3 border flex flex-col gap-2"
            >
              <label htmlFor="deck-code-input" className="text-[11.5px] font-semibold">
                Or Enter 12-Character Deck Code
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="deck-code-input"
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="XXXX-XXXX-XXXX"
                  style={{
                    borderColor: cardTheme.subtleBorder,
                    backgroundColor: cardTheme.stockBackBg,
                    color: cardTheme.ink,
                  }}
                  className="flex-1 min-w-0 border px-2.5 py-1.5 font-mono text-[11.5px] uppercase tracking-widest focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleDecodeCode}
                  style={btnStyle(true)}
                  className="px-3 py-1.5 border text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                >
                  Load
                </button>
              </div>
            </div>
          </>
        )}

        {statusMsg && (
          <div
            style={{
              borderColor: statusIsError ? cardTheme.suitRed : cardTheme.border,
              color: statusIsError ? cardTheme.suitRed : cardTheme.ink,
              backgroundColor: cardTheme.subtleBg,
            }}
            className="text-[11px] px-3 py-2 border leading-snug"
          >
            {statusMsg}
          </div>
        )}
      </div>
    </aside>
  );
};
