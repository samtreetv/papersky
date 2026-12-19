// D4N1A Edition — Chain Dock Workbench
// 8 Information-System Window Modes inside a crisp negative-space Cobalt Blue Garamond sheet:
//   1. image-sheet : Uploaded-image primary workbench (auto-compressed <= 800px / <90KB) + MS Paint brush & text stamp
//   2. youtube     : Privacy-enhanced youtube-nocookie.com embed + shared room notes
//   3. archive     : Live Internet Archive (archive.org) search + direct embed player
//   4. whiteboard  : Pure white surface with thick dry-erase marker strokes (6/10/16px) & marker text
//   5. smartboard  : Light cobalt blueprint grid canvas with Frame, Arrow, Callout, Sketch & Image Stamp
//   6. pinboard    : Draggable sticky notes with color pins + SVG catenary connecting strings
//   7. chalkboard  : Matte monochrome slate (#171B22) with textured chalk dust scribbles & felt eraser
//   8. projector   : Real getDisplayMedia() screen share capped to Call Priority Governor budget

import React, { useEffect, useRef, useState } from 'react';
import {
  D4N1A_CHAIN_TOOLS,
  D4n1aArchiveItem,
  D4n1aCallGovernorState,
  D4n1aChain,
  D4n1aChainToolId,
  D4n1aPinItem,
  D4n1aPinLink,
  D4n1aUploadedImage,
  compressUploadedImageFile,
  extractYouTubeId,
} from '../engine/d4n1a/d4n1aTypes';

export interface D4n1aChainDockProps {
  chain: D4n1aChain;
  governor: D4n1aCallGovernorState;
  onUpdateChain: (patch: Partial<D4n1aChain>) => void;
  onProjectorStateChange: (active: boolean) => void;
  onDeleteChain: (chainId: string) => void;
  onClose: () => void;
}

type SmartTool = 'frame' | 'arrow' | 'callout' | 'sketch';

const GARAMOND_STYLE = { fontFamily: '"EB Garamond", Georgia, serif' };

export const D4n1aChainDock: React.FC<D4n1aChainDockProps> = ({
  chain,
  governor,
  onUpdateChain,
  onProjectorStateChange,
  onDeleteChain,
  onClose,
}) => {
  // ── Shared board / image-sheet state ─────────────────────────────────────
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const startPtRef = useRef<{ x: number; y: number } | null>(null);
  const baseImageDataRef = useRef<ImageData | null>(null);

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [selectedImageId, setSelectedImageId] = useState<string | null>(
    chain.images[0]?.id ?? null,
  );

  // Brush / tool parameters
  const [paintColor, setPaintColor] = useState('#183A8A');
  const [paintWidth, setPaintWidth] = useState(5);
  const [stampText, setStampText] = useState('');
  const [markerColor, setMarkerColor] = useState('#183A8A');
  const [markerSize, setMarkerSize] = useState(10);
  const [markerEraser, setMarkerEraser] = useState(false);
  const [smartTool, setSmartTool] = useState<SmartTool>('frame');
  const [smartCalloutText, setSmartCalloutText] = useState('Note');
  const [chalkSize, setChalkSize] = useState(8);
  const [chalkEraser, setChalkEraser] = useState(false);

  // YouTube state
  const [ytInput, setYtInput] = useState(chain.youtubeUrl);

  // Internet Archive search state
  const [archiveQuery, setArchiveQuery] = useState('architecture film');
  const [archiveMediaFilter, setArchiveMediaFilter] = useState<'all' | 'movies' | 'texts' | 'audio' | 'image'>('all');
  const [archiveResults, setArchiveResults] = useState<D4n1aArchiveItem[]>([]);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  // Pinboard drag & string connect state
  const pinBoardRef = useRef<HTMLDivElement | null>(null);
  const [draggingPinId, setDraggingPinId] = useState<string | null>(null);
  const [connectFromPinId, setConnectFromPinId] = useState<string | null>(null);
  const [stringColor, setStringColor] = useState<'#C93B2B' | '#183A8A'>('#C93B2B');

  // Projector screen-share state
  const projectorVideoRef = useRef<HTMLVideoElement | null>(null);
  const projectorStreamRef = useRef<MediaStream | null>(null);
  const [projectorActive, setProjectorActive] = useState(false);
  const [projectorError, setProjectorError] = useState<string | null>(null);

  const activeTool = chain.activeTool;

  // Sync local YouTube input when switching Chains
  useEffect(() => {
    setYtInput(chain.youtubeUrl);
    setSelectedImageId(chain.images[0]?.id ?? null);
  }, [chain.id]);

  // Clean up screen-share stream on unmount
  useEffect(() => {
    return () => {
      if (projectorStreamRef.current) {
        projectorStreamRef.current.getTracks().forEach((t) => t.stop());
        projectorStreamRef.current = null;
        onProjectorStateChange(false);
      }
    };
  }, [onProjectorStateChange]);

  // ── Canvas initialization / restore for 2D drawing tools ─────────────────
  const isCanvasTool =
    activeTool === 'image-sheet' ||
    activeTool === 'whiteboard' ||
    activeTool === 'smartboard' ||
    activeTool === 'chalkboard';

  const drawCanvasBackground = (ctx: CanvasRenderingContext2D, tool: D4n1aChainToolId, w: number, h: number) => {
    if (tool === 'chalkboard') {
      ctx.fillStyle = '#171B22';
      ctx.fillRect(0, 0, w, h);
      // Subtle matte slate grain
      ctx.fillStyle = 'rgba(255,255,255,0.025)';
      for (let i = 0; i < 420; i++) {
        ctx.fillRect((i * 197) % w, (i * 131) % h, 2, 1);
      }
    } else if (tool === 'smartboard') {
      ctx.fillStyle = '#FAF9F5';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(24,58,138,0.12)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= w; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, h);
        ctx.stroke();
      }
      for (let y = 0; y <= h; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(w, y + 0.5);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
    }
  };

  useEffect(() => {
    if (!isCanvasTool) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    drawCanvasBackground(ctx, activeTool, w, h);

    const saved = chain.boardSnapshots[activeTool as 'image-sheet' | 'whiteboard' | 'smartboard' | 'chalkboard'];
    if (saved) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, w, h);
      };
      img.src = saved;
    } else if (activeTool === 'image-sheet' && chain.images.length > 0) {
      const target = chain.images.find((im) => im.id === selectedImageId) ?? chain.images[0];
      if (target) {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min((w - 36) / img.naturalWidth, (h - 36) / img.naturalHeight, 1);
          const dw = img.naturalWidth * scale;
          const dh = img.naturalHeight * scale;
          ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
        };
        img.src = target.dataUrl;
      }
    }
  }, [chain.id, activeTool]);

  const persistCanvasSnapshot = () => {
    if (!isCanvasTool || !canvasRef.current) return;
    const key = activeTool as 'image-sheet' | 'whiteboard' | 'smartboard' | 'chalkboard';
    let dataUrl = canvasRef.current.toDataURL('image/webp', 0.72);
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.74);
    }
    onUpdateChain({
      boardSnapshots: {
        ...chain.boardSnapshots,
        [key]: dataUrl,
      },
    });
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const drawChalkDab = (ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, erase: boolean) => {
    if (erase) {
      ctx.fillStyle = '#171B22';
      ctx.beginPath();
      ctx.arc(x, y, radius * 2.1, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const grains = Math.max(10, Math.round(radius * 2.5));
    for (let i = 0; i < grains; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.sqrt(Math.random()) * radius;
      const gx = x + Math.cos(ang) * dist;
      const gy = y + Math.sin(ang) * dist;
      ctx.fillStyle = `rgba(241, 240, 234, ${0.28 + Math.random() * 0.45})`;
      ctx.fillRect(gx, gy, 1.8, 1.8);
    }
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);

    // Optional text stamp on click when text input has content
    if (activeTool === 'image-sheet' && stampText.trim()) {
      ctx.fillStyle = paintColor;
      ctx.font = '600 22px "EB Garamond", Georgia, serif';
      ctx.fillText(stampText.trim(), pt.x, pt.y);
      setStampText('');
      persistCanvasSnapshot();
      return;
    }
    if (activeTool === 'whiteboard' && stampText.trim()) {
      ctx.fillStyle = markerColor;
      ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(stampText.trim(), pt.x, pt.y);
      setStampText('');
      persistCanvasSnapshot();
      return;
    }
    if (activeTool === 'smartboard' && smartTool === 'callout') {
      const txt = smartCalloutText.trim() || 'Callout';
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#183A8A';
      ctx.lineWidth = 1.5;
      const boxW = Math.max(110, txt.length * 10 + 28);
      ctx.fillRect(pt.x, pt.y - 18, boxW, 34);
      ctx.strokeRect(pt.x, pt.y - 18, boxW, 34);
      ctx.fillStyle = '#183A8A';
      ctx.font = '500 17px "EB Garamond", Georgia, serif';
      ctx.fillText(txt, pt.x + 12, pt.y + 4);
      persistCanvasSnapshot();
      return;
    }

    drawingRef.current = true;
    lastPtRef.current = pt;
    startPtRef.current = pt;

    if (activeTool === 'smartboard' && (smartTool === 'frame' || smartTool === 'arrow')) {
      baseImageDataRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
    } else if (activeTool === 'chalkboard') {
      drawChalkDab(ctx, pt.x, pt.y, chalkSize, chalkEraser);
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !canvasRef.current || !lastPtRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = getCanvasPoint(e);
    const prev = lastPtRef.current;

    if (activeTool === 'smartboard' && (smartTool === 'frame' || smartTool === 'arrow') && startPtRef.current && baseImageDataRef.current) {
      ctx.putImageData(baseImageDataRef.current, 0, 0);
      const s = startPtRef.current;
      ctx.strokeStyle = '#183A8A';
      ctx.lineWidth = 2;
      if (smartTool === 'frame') {
        ctx.fillStyle = 'rgba(24,58,138,0.04)';
        ctx.fillRect(s.x, s.y, pt.x - s.x, pt.y - s.y);
        ctx.strokeRect(s.x, s.y, pt.x - s.x, pt.y - s.y);
      } else {
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
        const ang = Math.atan2(pt.y - s.y, pt.x - s.x);
        const head = 12;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x - head * Math.cos(ang - 0.45), pt.y - head * Math.sin(ang - 0.45));
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x - head * Math.cos(ang + 0.45), pt.y - head * Math.sin(ang + 0.45));
        ctx.stroke();
      }
      return;
    }

    if (activeTool === 'chalkboard') {
      const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
      const steps = Math.max(1, Math.ceil(dist / 2.2));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        drawChalkDab(ctx, prev.x + (pt.x - prev.x) * t, prev.y + (pt.y - prev.y) * t, chalkSize, chalkEraser);
      }
      lastPtRef.current = pt;
      return;
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (activeTool === 'whiteboard') {
      ctx.strokeStyle = markerEraser ? '#FFFFFF' : markerColor;
      ctx.lineWidth = markerEraser ? markerSize * 2.4 : markerSize;
    } else if (activeTool === 'smartboard') {
      ctx.strokeStyle = '#183A8A';
      ctx.lineWidth = 2.4;
    } else {
      ctx.strokeStyle = paintColor;
      ctx.lineWidth = paintWidth;
    }

    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPtRef.current = pt;
  };

  const handleCanvasPointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPtRef.current = null;
    startPtRef.current = null;
    baseImageDataRef.current = null;
    persistCanvasSnapshot();
  };

  const clearCurrentCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawCanvasBackground(ctx, activeTool, canvas.width, canvas.height);
    persistCanvasSnapshot();
  };

  const stampImageOntoCanvas = (imgRecord: D4n1aUploadedImage) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      const maxW = canvas.width - 48;
      const maxH = canvas.height - 48;
      const sc = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight, 1);
      const dw = img.naturalWidth * sc;
      const dh = img.naturalHeight * sc;
      const dx = (canvas.width - dw) / 2;
      const dy = (canvas.height - dh) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.strokeStyle = 'rgba(24,58,138,0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(dx, dy, dw, dh);
      persistCanvasSnapshot();
    };
    img.src = imgRecord.dataUrl;
  };

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setUploadError(null);
    try {
      const compressedList: D4n1aUploadedImage[] = [];
      for (const file of Array.from(files).slice(0, 6)) {
        if (!file.type.startsWith('image/')) continue;
        const comp = await compressUploadedImageFile(file);
        compressedList.push(comp);
      }
      if (compressedList.length === 0) {
        setUploadError('Select an image file (PNG, JPG, WebP, or GIF).');
      } else {
        const nextImages = [...compressedList, ...chain.images];
        onUpdateChain({ images: nextImages });
        setSelectedImageId(compressedList[0].id);
        if (activeTool === 'image-sheet' || activeTool === 'smartboard') {
          stampImageOntoCanvas(compressedList[0]);
        }
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Image compression failed.');
    } finally {
      setUploading(false);
    }
  };

  // ── Internet Archive live search ─────────────────────────────────────────
  const runArchiveSearch = async () => {
    const q = archiveQuery.trim();
    if (!q) return;
    setArchiveLoading(true);
    setArchiveError(null);
    try {
      const mediaClause = archiveMediaFilter === 'all' ? '' : ` AND mediatype:${archiveMediaFilter}`;
      const url =
        `https://archive.org/advancedsearch.php?q=${encodeURIComponent(`(${q})${mediaClause}`)}` +
        `&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=mediatype&fl[]=year&rows=10&page=1&output=json`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Archive.org responded ${res.status}`);
      const json = await res.json();
      const docs = (json?.response?.docs ?? []) as Record<string, unknown>[];
      const mapped: D4n1aArchiveItem[] = docs
        .filter((d) => typeof d.identifier === 'string')
        .map((d) => ({
          identifier: String(d.identifier),
          title: Array.isArray(d.title) ? String(d.title[0]) : String(d.title ?? d.identifier),
          creator: Array.isArray(d.creator) ? String(d.creator[0]) : String(d.creator ?? 'Internet Archive'),
          mediatype: String(d.mediatype ?? 'item'),
          year: String(d.year ?? ''),
        }));
      setArchiveResults(mapped);
      if (mapped.length === 0) {
        setArchiveError('No matching public items found on Internet Archive.');
      }
    } catch {
      setArchiveError('Could not reach archive.org search right now. You can still paste an identifier below.');
    } finally {
      setArchiveLoading(false);
    }
  };

  // ── Pinboard handlers ────────────────────────────────────────────────────
  const addPinNote = (imageDataUrl?: string) => {
    const colors: D4n1aPinItem['pinColor'][] = ['#183A8A', '#C93B2B', '#1F7A52', '#B47B1B'];
    const idx = chain.pins.length;
    const newPin: D4n1aPinItem = {
      id: `pin-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      x: 0.16 + ((idx * 0.21) % 0.62),
      y: 0.18 + ((Math.floor(idx / 3) * 0.26) % 0.56),
      text: imageDataUrl ? 'Uploaded visual reference' : `Idea ${idx + 1}`,
      pinColor: colors[idx % colors.length],
      imageDataUrl,
    };
    onUpdateChain({ pins: [...chain.pins, newPin] });
  };

  const handlePinBoardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingPinId || !pinBoardRef.current) return;
    const rect = pinBoardRef.current.getBoundingClientRect();
    const nx = Math.max(0.08, Math.min(0.9, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.1, Math.min(0.88, (e.clientY - rect.top) / rect.height));
    onUpdateChain({
      pins: chain.pins.map((p) => (p.id === draggingPinId ? { ...p, x: nx, y: ny } : p)),
    });
  };

  const handlePinClickForString = (pinId: string) => {
    if (!connectFromPinId) {
      setConnectFromPinId(pinId);
      return;
    }
    if (connectFromPinId === pinId) {
      setConnectFromPinId(null);
      return;
    }
    const exists = chain.pinLinks.some(
      (l) =>
        (l.fromId === connectFromPinId && l.toId === pinId) ||
        (l.fromId === pinId && l.toId === connectFromPinId),
    );
    if (!exists) {
      const nextLink: D4n1aPinLink = {
        id: `link-${Date.now()}`,
        fromId: connectFromPinId,
        toId: pinId,
        color: stringColor,
      };
      onUpdateChain({ pinLinks: [...chain.pinLinks, nextLink] });
    }
    setConnectFromPinId(null);
  };

  // ── Projector screen share ───────────────────────────────────────────────
  const startProjectorShare = async () => {
    setProjectorError(null);
    try {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        throw new Error('Screen projection is not supported in this browser context.');
      }
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          frameRate: { ideal: governor.videoMaxFps, max: governor.videoMaxFps },
          width: { ideal: 1280, max: 1440 },
        },
        audio: false,
      });
      projectorStreamRef.current = stream;
      setProjectorActive(true);
      onProjectorStateChange(true);

      const track = stream.getVideoTracks()[0];
      if (track) {
        track.onended = () => {
          projectorStreamRef.current = null;
          setProjectorActive(false);
          onProjectorStateChange(false);
        };
      }
      if (projectorVideoRef.current) {
        projectorVideoRef.current.srcObject = stream;
      }
    } catch (err) {
      setProjectorError(err instanceof Error ? err.message : 'Screen share was cancelled or blocked.');
    }
  };

  const stopProjectorShare = () => {
    if (projectorStreamRef.current) {
      projectorStreamRef.current.getTracks().forEach((t) => t.stop());
      projectorStreamRef.current = null;
    }
    if (projectorVideoRef.current) {
      projectorVideoRef.current.srcObject = null;
    }
    setProjectorActive(false);
    onProjectorStateChange(false);
  };

  useEffect(() => {
    if (activeTool === 'projector' && projectorActive && projectorVideoRef.current && projectorStreamRef.current) {
      projectorVideoRef.current.srcObject = projectorStreamRef.current;
    }
  }, [activeTool, projectorActive]);

  const activeToolMeta = D4N1A_CHAIN_TOOLS.find((t) => t.id === activeTool) ?? D4N1A_CHAIN_TOOLS[0];

  return (
    <aside
      aria-label={`Chain Dock: ${chain.label}`}
      className="fixed top-[56px] right-4 bottom-[66px] z-30 w-[min(560px,calc(100vw-32px))] bg-[#FAF9F5] border border-[#183A8A]/25 text-[#183A8A] flex flex-col pointer-events-auto"
    >
      {/* Top Header */}
      <div className="px-5 py-3.5 border-b border-[#183A8A]/18 flex items-center justify-between gap-3 bg-[#FFFFFF]">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] uppercase tracking-[0.14em] text-[#4A63A3]" style={GARAMOND_STYLE}>
            Anchored Chain · {chain.jumpSteps} Cards Outward · {Math.round((chain.anchorAngle * 180) / Math.PI)}°
          </div>
          <input
            type="text"
            value={chain.label}
            onChange={(e) => onUpdateChain({ label: e.target.value })}
            aria-label="Chain title"
            className="w-full bg-transparent text-[22px] leading-tight text-[#183A8A] focus:outline-none border-b border-transparent focus:border-[#183A8A]/40"
            style={GARAMOND_STYLE}
          />
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onDeleteChain(chain.id)}
            className="text-[13px] text-[#7A4A4A] hover:underline cursor-pointer"
            style={GARAMOND_STYLE}
          >
            Remove
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 border border-[#183A8A]/35 text-[14px] hover:bg-[#183A8A] hover:text-[#FAF9F5] transition-colors cursor-pointer"
            style={GARAMOND_STYLE}
          >
            Close Dock
          </button>
        </div>
      </div>

      {/* 8-Mode Underline Navigation Strip (Zero Pills) */}
      <div className="px-4 pt-2 border-b border-[#183A8A]/15 flex items-center gap-4 overflow-x-auto bg-[#FAF9F5]">
        {D4N1A_CHAIN_TOOLS.map((tool) => {
          const active = tool.id === activeTool;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => onUpdateChain({ activeTool: tool.id })}
              className={`pb-2 text-[14.5px] whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                active
                  ? 'border-[#183A8A] text-[#183A8A] font-semibold'
                  : 'border-transparent text-[#4A63A3] hover:text-[#183A8A]'
              }`}
              style={GARAMOND_STYLE}
            >
              {tool.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Mode Description Bar */}
      <div className="px-5 py-2 border-b border-[#183A8A]/12 flex items-center justify-between gap-2 text-[13.5px] text-[#4A63A3] bg-[#FFFFFF]">
        <span style={GARAMOND_STYLE}>{activeToolMeta.summary}</span>
        <span className="font-mono text-[10px] text-[#4A63A3] shrink-0">
          {chain.images.length} img · {chain.pins.length} pins
        </span>
      </div>

      {/* Main Tool Workspace */}
      <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 flex flex-col gap-4">
        {/* ── MODE 1: IMAGE & PAINT SHEET (Primary Use Case) ── */}
        {activeTool === 'image-sheet' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#183A8A]/14 pb-3">
              <label className="px-3.5 py-1.5 border border-[#183A8A] bg-[#183A8A] text-[#FAF9F5] text-[14px] cursor-pointer hover:bg-[#10296A] transition-colors" style={GARAMOND_STYLE}>
                {uploading ? 'Compressing…' : 'Upload Images (≤ 800px / <90 KB)'}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    void handleUploadFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
              <div className="flex items-center gap-2">
                {(['#183A8A', '#C93B2B', '#171B22', '#1F7A52'] as const).map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Ink ${hex}`}
                    onClick={() => setPaintColor(hex)}
                    className={`w-5 h-5 border cursor-pointer ${
                      paintColor === hex ? 'border-[#183A8A] ring-1 ring-[#183A8A] ring-offset-1' : 'border-[#183A8A]/30'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <select
                  value={paintWidth}
                  onChange={(e) => setPaintWidth(Number(e.target.value))}
                  aria-label="Brush thickness"
                  className="border border-[#183A8A]/25 bg-[#FFFFFF] px-2 py-1 text-[13px] text-[#183A8A]"
                  style={GARAMOND_STYLE}
                >
                  <option value={2}>Fine</option>
                  <option value={5}>Pen</option>
                  <option value={10}>Marker</option>
                </select>
                <button
                  type="button"
                  onClick={clearCurrentCanvas}
                  className="px-2.5 py-1 border border-[#183A8A]/28 text-[13px] hover:bg-[#183A8A]/8 cursor-pointer"
                  style={GARAMOND_STYLE}
                >
                  Clear
                </button>
              </div>
            </div>

            {uploadError && (
              <div className="text-[13px] text-[#9E2B2B]" style={GARAMOND_STYLE}>
                {uploadError}
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={stampText}
                onChange={(e) => setStampText(e.target.value)}
                placeholder="Type text, then click canvas to stamp Garamond label…"
                className="flex-1 px-3 py-1.5 bg-[#FFFFFF] border border-[#183A8A]/25 text-[14px] text-[#183A8A] placeholder:text-[#4A63A3]/70 focus:outline-none focus:border-[#183A8A]"
                style={GARAMOND_STYLE}
              />
            </div>

            <div className="border border-[#183A8A]/25 bg-[#FFFFFF]">
              <canvas
                ref={canvasRef}
                width={680}
                height={380}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                className="w-full aspect-[17/9.5] block touch-none cursor-crosshair"
              />
            </div>

            {/* Compressed Uploaded Image Tray */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-[13px] text-[#4A63A3]" style={GARAMOND_STYLE}>
                <span>Uploaded Media Sheet ({chain.images.length}) — click any thumbnail to place on sheet</span>
                <span className="font-mono text-[10px]">
                  {chain.images.reduce((s, im) => s + im.compressedKb, 0)} KB total
                </span>
              </div>
              {chain.images.length === 0 ? (
                <div className="p-4 border border-dashed border-[#183A8A]/25 text-[14px] text-[#4A63A3] text-center bg-[#FFFFFF]" style={GARAMOND_STYLE}>
                  Drop or upload reference photographs, sketches, or screenshots. Each image is auto-compressed below 90 KB so P2P room calls stay unobstructed.
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2.5">
                  {chain.images.map((im) => (
                    <div
                      key={im.id}
                      className={`border bg-[#FFFFFF] p-1.5 flex flex-col gap-1 ${
                        selectedImageId === im.id ? 'border-[#183A8A]' : 'border-[#183A8A]/20'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedImageId(im.id);
                          stampImageOntoCanvas(im);
                        }}
                        className="cursor-pointer block w-full overflow-hidden bg-[#FAF9F5]"
                        title="Place on paint sheet"
                      >
                        <img src={im.dataUrl} alt={im.name} className="w-full h-20 object-contain" />
                      </button>
                      <div className="text-[12px] truncate text-[#183A8A]" style={GARAMOND_STYLE}>
                        {im.name}
                      </div>
                      <div className="flex items-center justify-between font-mono text-[9.5px] text-[#4A63A3]">
                        <span>{im.compressedKb}KB</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateChain({ images: chain.images.filter((item) => item.id !== im.id) })
                          }
                          className="text-[#8B3A3A] hover:underline cursor-pointer"
                        >
                          remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* ── MODE 2: YOUTUBE EMBED ── */}
        {activeTool === 'youtube' && (
          <div className="flex flex-col gap-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={ytInput}
                onChange={(e) => setYtInput(e.target.value)}
                placeholder="Paste YouTube URL or 11-character video ID…"
                className="flex-1 px-3 py-1.5 bg-[#FFFFFF] border border-[#183A8A]/28 text-[14.5px] text-[#183A8A] placeholder:text-[#4A63A3]/70 focus:outline-none focus:border-[#183A8A]"
                style={GARAMOND_STYLE}
              />
              <button
                type="button"
                onClick={() => {
                  const id = extractYouTubeId(ytInput);
                  onUpdateChain({ youtubeUrl: ytInput, youtubeId: id });
                }}
                className="px-4 py-1.5 border border-[#183A8A] bg-[#183A8A] text-[#FAF9F5] text-[14px] cursor-pointer hover:bg-[#10296A]"
                style={GARAMOND_STYLE}
              >
                Embed
              </button>
            </div>
            {chain.youtubeId ? (
              <div className="border border-[#183A8A]/25 bg-[#0E1320]">
                <iframe
                  title={`YouTube embed for ${chain.label}`}
                  src={`https://www.youtube-nocookie.com/embed/${chain.youtubeId}?rel=0`}
                  className="w-full aspect-video block"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <div className="p-8 border border-[#183A8A]/20 bg-[#FFFFFF] text-center text-[15px] text-[#4A63A3]" style={GARAMOND_STYLE}>
                Paste any YouTube watch link, share link, or video ID to open a privacy-enhanced room viewport.
              </div>
            )}
          </div>
        )}

        {/* ── MODE 3: INTERNET ARCHIVE SEARCH + EMBED ── */}
        {activeTool === 'archive' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={archiveQuery}
                onChange={(e) => setArchiveQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void runArchiveSearch();
                }}
                placeholder="Search Internet Archive (films, books, audio, scans)…"
                className="flex-1 min-w-[180px] px-3 py-1.5 bg-[#FFFFFF] border border-[#183A8A]/28 text-[14.5px] text-[#183A8A] focus:outline-none focus:border-[#183A8A]"
                style={GARAMOND_STYLE}
              />
              <select
                value={archiveMediaFilter}
                onChange={(e) => setArchiveMediaFilter(e.target.value as typeof archiveMediaFilter)}
                className="px-2.5 py-1.5 bg-[#FFFFFF] border border-[#183A8A]/25 text-[14px] text-[#183A8A]"
                style={GARAMOND_STYLE}
              >
                <option value="all">All Media</option>
                <option value="movies">Films</option>
                <option value="texts">Books / Texts</option>
                <option value="audio">Audio</option>
                <option value="image">Images</option>
              </select>
              <button
                type="button"
                onClick={() => void runArchiveSearch()}
                className="px-4 py-1.5 border border-[#183A8A] bg-[#183A8A] text-[#FAF9F5] text-[14px] cursor-pointer hover:bg-[#10296A]"
                style={GARAMOND_STYLE}
              >
                {archiveLoading ? 'Searching…' : 'Search'}
              </button>
            </div>

            {archiveError && (
              <div className="text-[13.5px] text-[#9E2B2B]" style={GARAMOND_STYLE}>
                {archiveError}
              </div>
            )}

            {chain.archiveItem && (
              <div className="border border-[#183A8A]/25 bg-[#FFFFFF] flex flex-col">
                <div className="px-3 py-2 border-b border-[#183A8A]/15 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[15px] font-medium truncate" style={GARAMOND_STYLE}>
                      {chain.archiveItem.title}
                    </div>
                    <div className="text-[12px] text-[#4A63A3] truncate" style={GARAMOND_STYLE}>
                      {chain.archiveItem.creator} · {chain.archiveItem.mediatype} {chain.archiveItem.year}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateChain({ archiveItem: null })}
                    className="text-[12.5px] text-[#4A63A3] hover:underline cursor-pointer shrink-0"
                    style={GARAMOND_STYLE}
                  >
                    Unload
                  </button>
                </div>
                <iframe
                  title={`Internet Archive: ${chain.archiveItem.title}`}
                  src={`https://archive.org/embed/${encodeURIComponent(chain.archiveItem.identifier)}`}
                  className="w-full aspect-video block bg-[#121620]"
                  allowFullScreen
                />
              </div>
            )}

            {archiveResults.length > 0 && (
              <div className="flex flex-col divide-y divide-[#183A8A]/12 border border-[#183A8A]/20 bg-[#FFFFFF]">
                {archiveResults.map((item) => (
                  <button
                    key={item.identifier}
                    type="button"
                    onClick={() => onUpdateChain({ archiveItem: item })}
                    className="px-3.5 py-2.5 text-left hover:bg-[#183A8A]/6 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-[14.5px] text-[#183A8A] truncate" style={GARAMOND_STYLE}>
                        {item.title}
                      </div>
                      <div className="text-[12px] text-[#4A63A3] truncate" style={GARAMOND_STYLE}>
                        {item.creator} · {item.mediatype} {item.year ? `(${item.year})` : ''}
                      </div>
                    </div>
                    <span className="text-[12.5px] text-[#183A8A] underline shrink-0" style={GARAMOND_STYLE}>
                      Embed
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── MODE 4: WHITEBOARD (Thick Dry-Erase Marker) ── */}
        {activeTool === 'whiteboard' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {(['#183A8A', '#C93B2B', '#1F7A52', '#171B22'] as const).map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => {
                      setMarkerColor(hex);
                      setMarkerEraser(false);
                    }}
                    className={`w-6 h-6 border cursor-pointer ${
                      !markerEraser && markerColor === hex ? 'ring-1 ring-[#183A8A] ring-offset-1 border-[#183A8A]' : 'border-[#183A8A]/30'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                {([6, 10, 16] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => {
                      setMarkerSize(sz);
                      setMarkerEraser(false);
                    }}
                    className={`px-2 py-0.5 border text-[13px] cursor-pointer ${
                      !markerEraser && markerSize === sz
                        ? 'border-[#183A8A] bg-[#183A8A] text-[#FAF9F5]'
                        : 'border-[#183A8A]/25 bg-[#FFFFFF] text-[#183A8A]'
                    }`}
                    style={GARAMOND_STYLE}
                  >
                    {sz}px
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMarkerEraser((v) => !v)}
                  className={`px-2.5 py-1 border text-[13px] cursor-pointer ${
                    markerEraser ? 'border-[#183A8A] bg-[#183A8A] text-[#FAF9F5]' : 'border-[#183A8A]/25 bg-[#FFFFFF]'
                  }`}
                  style={GARAMOND_STYLE}
                >
                  Eraser
                </button>
                <button
                  type="button"
                  onClick={clearCurrentCanvas}
                  className="px-2.5 py-1 border border-[#183A8A]/25 bg-[#FFFFFF] text-[13px] cursor-pointer"
                  style={GARAMOND_STYLE}
                >
                  Wipe Board
                </button>
              </div>
            </div>

            <input
              type="text"
              value={stampText}
              onChange={(e) => setStampText(e.target.value)}
              placeholder="Dry-erase marker text — type here, then click board to write bold heading…"
              className="px-3 py-1.5 bg-[#FFFFFF] border border-[#183A8A]/25 text-[14px] text-[#183A8A] focus:outline-none focus:border-[#183A8A]"
              style={GARAMOND_STYLE}
            />

            <div className="border border-[#183A8A]/25 bg-[#FFFFFF]">
              <canvas
                ref={canvasRef}
                width={680}
                height={380}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                className="w-full aspect-[17/9.5] block touch-none cursor-crosshair"
              />
            </div>
          </div>
        )}

        {/* ── MODE 5: SMARTBOARD (Structured Canvas Tool) ── */}
        {activeTool === 'smartboard' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {(
                  [
                    ['frame', 'Frame'],
                    ['arrow', 'Arrow'],
                    ['callout', 'Callout'],
                    ['sketch', 'Sketch'],
                  ] as [SmartTool, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSmartTool(id)}
                    className={`px-3 py-1 border text-[13.5px] cursor-pointer ${
                      smartTool === id
                        ? 'border-[#183A8A] bg-[#183A8A] text-[#FAF9F5]'
                        : 'border-[#183A8A]/25 bg-[#FFFFFF] text-[#183A8A]'
                    }`}
                    style={GARAMOND_STYLE}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                {chain.images[0] && (
                  <button
                    type="button"
                    onClick={() => stampImageOntoCanvas(chain.images[0])}
                    className="px-2.5 py-1 border border-[#183A8A]/35 bg-[#FFFFFF] text-[13px] cursor-pointer"
                    style={GARAMOND_STYLE}
                  >
                    Stamp Photo
                  </button>
                )}
                <button
                  type="button"
                  onClick={clearCurrentCanvas}
                  className="px-2.5 py-1 border border-[#183A8A]/25 bg-[#FFFFFF] text-[13px] cursor-pointer"
                  style={GARAMOND_STYLE}
                >
                  Reset Grid
                </button>
              </div>
            </div>

            {smartTool === 'callout' && (
              <input
                type="text"
                value={smartCalloutText}
                onChange={(e) => setSmartCalloutText(e.target.value)}
                placeholder="Callout box label (click grid to place)…"
                className="px-3 py-1.5 bg-[#FFFFFF] border border-[#183A8A]/25 text-[14px] text-[#183A8A] focus:outline-none focus:border-[#183A8A]"
                style={GARAMOND_STYLE}
              />
            )}

            <div className="border border-[#183A8A]/25 bg-[#FAF9F5]">
              <canvas
                ref={canvasRef}
                width={680}
                height={380}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                className="w-full aspect-[17/9.5] block touch-none cursor-crosshair"
              />
            </div>
          </div>
        )}

        {/* ── MODE 6: PINBOARD (Sticky Notes + Pins + Strings) ── */}
        {activeTool === 'pinboard' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => addPinNote()}
                  className="px-3 py-1 border border-[#183A8A] bg-[#183A8A] text-[#FAF9F5] text-[13.5px] cursor-pointer"
                  style={GARAMOND_STYLE}
                >
                  + Sticky Note
                </button>
                {chain.images[0] && (
                  <button
                    type="button"
                    onClick={() => addPinNote(chain.images[0].dataUrl)}
                    className="px-3 py-1 border border-[#183A8A]/30 bg-[#FFFFFF] text-[13.5px] cursor-pointer"
                    style={GARAMOND_STYLE}
                  >
                    + Pin Photo
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 text-[13px]" style={GARAMOND_STYLE}>
                <span className="text-[#4A63A3]">String:</span>
                <button
                  type="button"
                  onClick={() => setStringColor('#C93B2B')}
                  className={`px-2 py-0.5 border cursor-pointer ${
                    stringColor === '#C93B2B' ? 'border-[#C93B2B] text-[#C93B2B] font-semibold' : 'border-[#183A8A]/20 text-[#4A63A3]'
                  }`}
                >
                  Red
                </button>
                <button
                  type="button"
                  onClick={() => setStringColor('#183A8A')}
                  className={`px-2 py-0.5 border cursor-pointer ${
                    stringColor === '#183A8A' ? 'border-[#183A8A] text-[#183A8A] font-semibold' : 'border-[#183A8A]/20 text-[#4A63A3]'
                  }`}
                >
                  Cobalt
                </button>
                {chain.pinLinks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onUpdateChain({ pinLinks: [] })}
                    className="text-[#7A4A4A] hover:underline cursor-pointer"
                  >
                    Clear Strings
                  </button>
                )}
              </div>
            </div>

            <div className="text-[12.5px] text-[#4A63A3]" style={GARAMOND_STYLE}>
              {connectFromPinId
                ? 'Click a second pinhead to tie a connecting string between notes (or click the same pin to cancel).'
                : 'Drag any note body to reposition. Click two pinheads sequentially to connect them with string.'}
            </div>

            <div
              ref={pinBoardRef}
              onPointerMove={handlePinBoardPointerMove}
              onPointerUp={() => setDraggingPinId(null)}
              onPointerLeave={() => setDraggingPinId(null)}
              className="relative w-full h-[320px] border border-[#183A8A]/25 bg-[#F4F1E8] overflow-hidden select-none"
            >
              {/* SVG Catenary Strings */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 1000 600" preserveAspectRatio="none">
                {chain.pinLinks.map((lnk) => {
                  const a = chain.pins.find((p) => p.id === lnk.fromId);
                  const b = chain.pins.find((p) => p.id === lnk.toId);
                  if (!a || !b) return null;
                  const x1 = a.x * 1000;
                  const y1 = a.y * 600;
                  const x2 = b.x * 1000;
                  const y2 = b.y * 600;
                  const mx = (x1 + x2) / 2;
                  const sag = Math.min(60, Math.hypot(x2 - x1, y2 - y1) * 0.14);
                  const my = (y1 + y2) / 2 + sag;
                  return (
                    <path
                      key={lnk.id}
                      d={`M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`}
                      fill="none"
                      stroke={lnk.color}
                      strokeWidth="2.4"
                      strokeOpacity="0.82"
                    />
                  );
                })}
              </svg>

              {chain.pins.map((pin) => {
                const isSource = connectFromPinId === pin.id;
                return (
                  <div
                    key={pin.id}
                    style={{ left: `${pin.x * 100}%`, top: `${pin.y * 100}%` }}
                    onPointerDown={(e) => {
                      if ((e.target as HTMLElement).tagName === 'TEXTAREA' || (e.target as HTMLElement).tagName === 'BUTTON') {
                        return;
                      }
                      setDraggingPinId(pin.id);
                    }}
                    className="absolute -translate-x-1/2 -translate-y-3 w-[138px] bg-[#FFFFFF] border border-[#183A8A]/28 p-2 shadow-[0_2px_6px_rgba(24,58,138,0.08)] cursor-grab active:cursor-grabbing"
                  >
                    {/* Clickable Pinhead */}
                    <div className="flex items-center justify-between mb-1">
                      <button
                        type="button"
                        onClick={() => handlePinClickForString(pin.id)}
                        title="Click pinhead to tie string to another note"
                        className={`w-3.5 h-3.5 rounded-full border border-[#FFFFFF] cursor-pointer ${
                          isSource ? 'ring-2 ring-[#183A8A]' : ''
                        }`}
                        style={{ backgroundColor: pin.pinColor }}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateChain({
                            pins: chain.pins.filter((p) => p.id !== pin.id),
                            pinLinks: chain.pinLinks.filter((l) => l.fromId !== pin.id && l.toId !== pin.id),
                          })
                        }
                        className="text-[11px] text-[#4A63A3] hover:text-[#9E2B2B] cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                    {pin.imageDataUrl && (
                      <img src={pin.imageDataUrl} alt="" className="w-full h-14 object-cover mb-1 border border-[#183A8A]/12" />
                    )}
                    <textarea
                      value={pin.text}
                      onChange={(e) =>
                        onUpdateChain({
                          pins: chain.pins.map((p) => (p.id === pin.id ? { ...p, text: e.target.value } : p)),
                        })
                      }
                      rows={2}
                      className="w-full resize-none bg-transparent text-[13px] leading-snug text-[#183A8A] focus:outline-none"
                      style={GARAMOND_STYLE}
                    />
                  </div>
                );
              })}

              {chain.pins.length === 0 && (
                <div className="absolute inset-0 flex items-center justify-center text-[15px] text-[#4A63A3] px-6 text-center" style={GARAMOND_STYLE}>
                  Add sticky notes or pinned photos, then connect their pinheads with red or cobalt strings.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── MODE 7: CHALKBOARD (Monochrome Slate + Chalk Scribbles) ── */}
        {activeTool === 'chalkboard' && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {([5, 9, 14] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => {
                      setChalkSize(sz);
                      setChalkEraser(false);
                    }}
                    className={`px-2.5 py-1 border text-[13px] cursor-pointer ${
                      !chalkEraser && chalkSize === sz
                        ? 'border-[#183A8A] bg-[#183A8A] text-[#FAF9F5]'
                        : 'border-[#183A8A]/25 bg-[#FFFFFF] text-[#183A8A]'
                    }`}
                    style={GARAMOND_STYLE}
                  >
                    Chalk {sz === 5 ? 'Fine' : sz === 9 ? 'Stick' : 'Broad'}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setChalkEraser((v) => !v)}
                  className={`px-2.5 py-1 border text-[13px] cursor-pointer ${
                    chalkEraser ? 'border-[#183A8A] bg-[#183A8A] text-[#FAF9F5]' : 'border-[#183A8A]/25 bg-[#FFFFFF]'
                  }`}
                  style={GARAMOND_STYLE}
                >
                  Felt Eraser
                </button>
                <button
                  type="button"
                  onClick={clearCurrentCanvas}
                  className="px-2.5 py-1 border border-[#183A8A]/25 bg-[#FFFFFF] text-[13px] cursor-pointer"
                  style={GARAMOND_STYLE}
                >
                  Dust Slate
                </button>
              </div>
            </div>

            <div className="border border-[#183A8A]/35 bg-[#171B22]">
              <canvas
                ref={canvasRef}
                width={680}
                height={380}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                className="w-full aspect-[17/9.5] block touch-none cursor-crosshair"
              />
            </div>
          </div>
        )}

        {/* ── MODE 8: PROJECTOR (Call-Safe Screen Share) ── */}
        {activeTool === 'projector' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[13.5px] text-[#4A63A3]" style={GARAMOND_STYLE}>
                Governor ceiling: ≤ {governor.videoMaxKbps} kbps · {governor.videoMaxFps} fps (voice stays prioritized)
              </div>
              {projectorActive ? (
                <button
                  type="button"
                  onClick={stopProjectorShare}
                  className="px-3.5 py-1.5 border border-[#9E2B2B] text-[#9E2B2B] text-[14px] cursor-pointer hover:bg-[#9E2B2B] hover:text-[#FAF9F5]"
                  style={GARAMOND_STYLE}
                >
                  Stop Projection
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void startProjectorShare()}
                  className="px-3.5 py-1.5 border border-[#183A8A] bg-[#183A8A] text-[#FAF9F5] text-[14px] cursor-pointer hover:bg-[#10296A]"
                  style={GARAMOND_STYLE}
                >
                  Share Screen to Projector
                </button>
              )}
            </div>

            {projectorError && (
              <div className="text-[13.5px] text-[#9E2B2B]" style={GARAMOND_STYLE}>
                {projectorError}
              </div>
            )}

            <div className="border border-[#183A8A]/25 bg-[#111520] aspect-video flex items-center justify-center overflow-hidden">
              {projectorActive ? (
                <video
                  ref={projectorVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="px-8 text-center text-[15px] text-[#C8D4F0]" style={GARAMOND_STYLE}>
                  Start a screen share to project a window, tab, or canvas into this Chain Dock while the Call Priority Governor automatically paces WebGL rendering.
                </div>
              )}
            </div>
          </div>
        )}

        {/* Shared Chain Notes (Included in Architectural Receipt Export) */}
        <div className="pt-3 border-t border-[#183A8A]/14 flex flex-col gap-1.5">
          <label className="text-[12.5px] uppercase tracking-[0.1em] text-[#4A63A3]" style={GARAMOND_STYLE}>
            Chain Architectural Notes (Exported to Receipt)
          </label>
          <textarea
            value={chain.notes}
            onChange={(e) => onUpdateChain({ notes: e.target.value })}
            rows={2}
            placeholder="Record decisions, references, or spatial notes for this Chain…"
            className="w-full px-3 py-2 bg-[#FFFFFF] border border-[#183A8A]/20 text-[14.5px] text-[#183A8A] placeholder:text-[#4A63A3]/70 focus:outline-none focus:border-[#183A8A] resize-y"
            style={GARAMOND_STYLE}
          />
        </div>
      </div>
    </aside>
  );
};
