// Cosmopolitan Redbean Single-File Portable Server Bundle Exporter
// Packages a ready-to-zip Redbean bundle (.init.lua + lsqlite3 REST API + standalone
// browser workbench + 16-byte stack genomes + locked legibility specs + Pascal 3D JSON).

import { packStoredZip, triggerBlobDownload, type ZipEntry } from './handKitEngine';
import {
  encodeStackGenomeBytes,
  encodeStackGenomeCode,
  sharedAdaptiveStackHub,
} from './adaptiveStackGenome';
import {
  formatLockedSpecsMarkdown,
  loadLockedModeSpecs,
} from './legibilityEmpirics';
import { loadPsychophysicsTrials } from './psychophysicsStore';
import type { PascalSceneDocument } from './pascal3d/pascalSchema';
import type { VisualFilterSettings } from './visualFilters';
import type { PaperSkyVisualStyle } from './paperSky/CardAtlasShader';
import type { PhysicsProfileId } from './paperSky/physicsProfiles';
import type { WorldMapId } from './deckSystem';
import type { ViewportProjectionMode } from './spatialGlyphEngine';

export interface RedbeanBundlePayload {
  realm: 'paper-sky' | 'sanctuary' | 'pascal3d';
  worldMap: WorldMapId;
  projectionMode: ViewportProjectionMode;
  paperSkyStyle: PaperSkyVisualStyle;
  physicsProfile: PhysicsProfileId;
  visualFilter: VisualFilterSettings;
  pascalDoc: PascalSceneDocument;
}

const enc = new TextEncoder();

function buildInitLua(): string {
  return `-- Virginia Sylva · Cosmopolitan Redbean Portable Studio (.init.lua)
-- Runs natively on macOS, Linux, and Windows inside a single redbean.com binary.
-- Zero Node.js, zero external DB: uses Redbean's built-in Lua 5.4 + lsqlite3.

local sqlite3 = require('lsqlite3')
local db = sqlite3.open('sylva_studio.sqlite3')

db:exec([[
  CREATE TABLE IF NOT EXISTS genomes (
    code TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    hex16 TEXT NOT NULL,
    json_payload TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS legibility_specs (
    station_id TEXT PRIMARY KEY,
    station_code TEXT NOT NULL,
    station_title TEXT NOT NULL,
    computed_index INTEGER NOT NULL,
    json_payload TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS pascal_scenes (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    json_payload TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
]])

local function sendJson(status, obj)
  SetStatus(status)
  SetHeader('Content-Type', 'application/json; charset=utf-8')
  SetHeader('Cache-Control', 'no-store')
  Write(EncodeJson(obj))
end

local function seedFromZipAsset(tableName, assetPath, keyField)
  local count = 0
  for row in db:nrows('SELECT COUNT(*) AS c FROM ' .. tableName) do
    count = row.c
  end
  if count > 0 then return end
  local raw = LoadAsset(assetPath)
  if not raw then return end
  local ok, parsed = pcall(DecodeJson, raw)
  if not ok or type(parsed) ~= 'table' then return end
  local now = os.time()

  if tableName == 'genomes' and type(parsed.roster) == 'table' then
    local stmt = db:prepare('INSERT OR REPLACE INTO genomes VALUES (?, ?, ?, ?, ?)')
    for _, item in ipairs(parsed.roster) do
      stmt:bind_values(
        tostring(item.code or ''),
        tostring(item.name or 'Untitled'),
        tostring(item.hex16 or ''),
        EncodeJson(item),
        now
      )
      stmt:step()
      stmt:reset()
    end
    stmt:finalize()
  elseif tableName == 'legibility_specs' and type(parsed.specs) == 'table' then
    local stmt = db:prepare('INSERT OR REPLACE INTO legibility_specs VALUES (?, ?, ?, ?, ?, ?)')
    for _, item in pairs(parsed.specs) do
      stmt:bind_values(
        tostring(item.stationId or ''),
        tostring(item.stationCode or ''),
        tostring(item.stationTitle or ''),
        tonumber(item.computedIndex or 0),
        EncodeJson(item),
        now
      )
      stmt:step()
      stmt:reset()
    end
    stmt:finalize()
  elseif tableName == 'pascal_scenes' and parsed.id then
    local stmt = db:prepare('INSERT OR REPLACE INTO pascal_scenes VALUES (?, ?, ?, ?)')
    stmt:bind_values(
      tostring(parsed[keyField] or 'default'),
      tostring(parsed.name or 'Pascal 3D Scene'),
      raw,
      now
    )
    stmt:step()
    stmt:finalize()
  end
end

seedFromZipAsset('genomes', '/data/genomes.json', 'code')
seedFromZipAsset('legibility_specs', '/data/legibility-specs.json', 'stationId')
seedFromZipAsset('pascal_scenes', '/data/pascal-scene.json', 'id')

function OnHttpRequest()
  local path = GetPath()
  local method = GetMethod()

  if path == '/api/health' then
    return sendJson(200, {
      ok = true,
      engine = 'redbean-ape',
      sqlite = sqlite3.version(),
      timestamp = os.time(),
    })
  end

  if path == '/api/genomes' then
    if method == 'GET' then
      local items = {}
      for row in db:nrows('SELECT code, name, hex16, json_payload, updated_at FROM genomes ORDER BY updated_at DESC') do
        local ok, payload = pcall(DecodeJson, row.json_payload)
        table.insert(items, ok and payload or row)
      end
      return sendJson(200, { count = #items, items = items })
    elseif method == 'POST' then
      local body = GetBody()
      local ok, item = pcall(DecodeJson, body or '')
      if not ok or type(item) ~= 'table' or not item.code then
        return sendJson(400, { error = 'Expected JSON with code field' })
      end
      local stmt = db:prepare('INSERT OR REPLACE INTO genomes VALUES (?, ?, ?, ?, ?)')
      stmt:bind_values(
        tostring(item.code),
        tostring(item.name or 'Custom Stack'),
        tostring(item.hex16 or ''),
        EncodeJson(item),
        os.time()
      )
      stmt:step()
      stmt:finalize()
      return sendJson(200, { saved = true, code = item.code })
    end
  end

  if path == '/api/specs' then
    if method == 'GET' then
      local items = {}
      for row in db:nrows('SELECT station_id, station_code, station_title, computed_index, json_payload FROM legibility_specs ORDER BY station_code ASC') do
        local ok, payload = pcall(DecodeJson, row.json_payload)
        table.insert(items, ok and payload or row)
      end
      return sendJson(200, { count = #items, items = items })
    elseif method == 'POST' then
      local body = GetBody()
      local ok, item = pcall(DecodeJson, body or '')
      if not ok or type(item) ~= 'table' or not item.stationId then
        return sendJson(400, { error = 'Expected JSON with stationId field' })
      end
      local stmt = db:prepare('INSERT OR REPLACE INTO legibility_specs VALUES (?, ?, ?, ?, ?, ?)')
      stmt:bind_values(
        tostring(item.stationId),
        tostring(item.stationCode or ''),
        tostring(item.stationTitle or ''),
        tonumber(item.computedIndex or 0),
        EncodeJson(item),
        os.time()
      )
      stmt:step()
      stmt:finalize()
      return sendJson(200, { saved = true, stationId = item.stationId })
    end
  end

  if path == '/api/pascal' then
    if method == 'GET' then
      local items = {}
      for row in db:nrows('SELECT id, name, json_payload, updated_at FROM pascal_scenes ORDER BY updated_at DESC') do
        local ok, payload = pcall(DecodeJson, row.json_payload)
        table.insert(items, ok and payload or row)
      end
      return sendJson(200, { count = #items, items = items })
    elseif method == 'POST' then
      local body = GetBody()
      local ok, doc = pcall(DecodeJson, body or '')
      if not ok or type(doc) ~= 'table' or not doc.id then
        return sendJson(400, { error = 'Expected Pascal 3D JSON document with id' })
      end
      local stmt = db:prepare('INSERT OR REPLACE INTO pascal_scenes VALUES (?, ?, ?, ?)')
      stmt:bind_values(tostring(doc.id), tostring(doc.name or 'Scene'), EncodeJson(doc), os.time())
      stmt:step()
      stmt:finalize()
      return sendJson(200, { saved = true, id = doc.id })
    end
  end

  Route()
end
`;
}

function buildPortableIndexHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Virginia Sylva · Redbean Portable Studio</title>
<style>
  :root{--bg:#06080c;--panel:#0d1016;--ink:#f2ede2;--muted:#8e96a3;--accent:#f3c978;--mint:#8ee6a8;--rule:rgba(255,255,255,.16)}
  *{box-sizing:border-box}html,body{margin:0;min-height:100%;background:var(--bg);color:var(--ink);font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace}
  header{display:flex;justify-content:space-between;align-items:center;padding:14px 20px;border-bottom:1px solid var(--rule);background:#040609}
  h1{margin:0;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:var(--accent)}
  main{max-width:1180px;margin:0 auto;padding:20px;display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px}
  section{background:var(--panel);border:1px solid var(--rule);padding:14px;display:flex;flex-direction:column;gap:10px}
  h2{margin:0;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--mint);border-bottom:1px solid var(--rule);padding-bottom:6px}
  .row{display:flex;justify-content:space-between;gap:8px;padding:6px 8px;border:1px solid rgba(255,255,255,.1);background:#080a0f}
  .tag{color:var(--accent);font-weight:700}
  .muted{color:var(--muted)}
  button{background:var(--ink);color:#06080c;border:0;padding:6px 10px;font:700 10px ui-monospace,monospace;letter-spacing:.1em;text-transform:uppercase;cursor:pointer}
  button:hover{background:var(--accent)}
  pre{margin:0;max-height:240px;overflow:auto;background:#05070a;border:1px solid var(--rule);padding:8px;font-size:10px;color:#cdd6e4}
</style>
</head>
<body>
<header>
  <h1>VIRGINIA SYLVA · REDBEAN PORTABLE STUDIO</h1>
  <div id="status" class="muted">CHECKING /API/HEALTH…</div>
</header>
<main>
  <section>
    <h2>01 · 16-Byte Adaptive Stack Genomes (SQLite)</h2>
    <div id="genomes" class="muted">Loading…</div>
  </section>
  <section>
    <h2>02 · Locked Ideal Legibility Specs</h2>
    <div id="specs" class="muted">Loading…</div>
  </section>
  <section>
    <h2>03 · Pascal 3D Semantic Scene &amp; Visual Snapshot</h2>
    <div id="pascal" class="muted">Loading…</div>
    <pre id="snapshot"></pre>
  </section>
</main>
<script>
async function loadJson(apiUrl, fallbackUrl) {
  try {
    const r = await fetch(apiUrl);
    if (r.ok) return await r.json();
  } catch {}
  const f = await fetch(fallbackUrl);
  return await f.json();
}
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}
(async () => {
  const st = document.getElementById('status');
  try {
    const h = await (await fetch('/api/health')).json();
    st.textContent = 'LIVE REDBEAN · SQLITE ' + (h.sqlite || 'OK');
    st.style.color = '#8ee6a8';
  } catch {
    st.textContent = 'STATIC ARCHIVE MODE (DROP INTO REDBEAN.COM FOR LIVE SQLITE)';
  }

  const gData = await loadJson('/api/genomes', './data/genomes.json');
  const gWrap = document.getElementById('genomes');
  gWrap.textContent = '';
  const gItems = gData.items || gData.roster || [];
  gItems.forEach((g) => {
    const row = el('div', 'row');
    row.appendChild(el('span', 'tag', g.name || 'Stack'));
    row.appendChild(el('span', 'muted', g.code || ''));
    gWrap.appendChild(row);
  });

  const sData = await loadJson('/api/specs', './data/legibility-specs.json');
  const sWrap = document.getElementById('specs');
  sWrap.textContent = '';
  const sItems = sData.items || Object.values(sData.specs || {});
  if (!sItems.length) {
    sWrap.textContent = 'No locked specs yet. Run Experiential Tour (T) and lock ideal modes.';
  } else {
    sItems.forEach((s) => {
      const row = el('div', 'row');
      row.appendChild(el('span', 'tag', (s.stationCode || '') + ' ' + (s.stationTitle || '')));
      row.appendChild(el('span', 'muted', 'IDX ' + s.computedIndex + ' · ' + s.filterStyle));
      sWrap.appendChild(row);
    });
  }

  const pData = await loadJson('/api/pascal', './data/pascal-scene.json');
  const pWrap = document.getElementById('pascal');
  const scene = (pData.items && pData.items[0]) || pData;
  pWrap.textContent = (scene.name || 'Pascal Scene') + ' · ' + ((scene.nodes && scene.nodes.length) || 0) + ' semantic nodes';

  const snap = await (await fetch('./data/visual-snapshot.json')).json();
  document.getElementById('snapshot').textContent = JSON.stringify(snap, null, 2);
})();
</script>
</body>
</html>`;
}

function buildReadmeTxt(): string {
  return `VIRGINIA SYLVA · COSMOPOLITAN REDBEAN PORTABLE BUNDLE
=====================================================

Redbean (https://redbean.dev) is a single-file, cross-OS Actually Portable
Executable (APE) that runs natively on macOS, Linux, and Windows and doubles
as a ZIP archive containing web assets + Lua 5.4 + SQLite.

HOW TO TURN THIS BUNDLE INTO ONE SELF-CONTAINED EXECUTABLE:

  1. Unzip this archive into an empty folder (e.g., sylva-redbean/).
  2. Download redbean into that folder:
       curl -L https://redbean.dev/redbean-latest.com -o sylva.com
       chmod +x sylva.com
  3. Pack this folder (and optionally your Vite dist/ build) into sylva.com:
       zip -r sylva.com .init.lua index.html data/
  4. Run it anywhere (macOS / Linux / Windows):
       ./sylva.com
     Then open http://127.0.0.1:8080

INCLUDED LIVE SQLITE API ENDPOINTS (.init.lua):
  - GET / POST /api/genomes   (16-byte STK-... Adaptive Stack Genomes)
  - GET / POST /api/specs     (Locked Ideal Legibility Specs from Tour)
  - GET / POST /api/pascal    (Pascal 3D Semantic Architectural Scenes)
  - GET        /api/health    (Redbean + SQLite runtime check)
`;
}

export function exportRedbeanBundleZip(payload: RedbeanBundlePayload): {
  filename: string;
  bytes: number;
  fileCount: number;
} {
  const adaptiveSnap = sharedAdaptiveStackHub.getSnapshot();
  const lockedSpecs = loadLockedModeSpecs();
  const trials = loadPsychophysicsTrials();

  const activeBytes = encodeStackGenomeBytes(adaptiveSnap.genome);
  const activeHex = Array.from(activeBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  const genomesJson = JSON.stringify(
    {
      format: 'sylva-adaptive-stack-16b',
      exportedAt: new Date().toISOString(),
      active: {
        code: adaptiveSnap.code,
        hex16: activeHex,
        genome: adaptiveSnap.genome,
      },
      roster: adaptiveSnap.roster.map((entry) => {
        const bytes = encodeStackGenomeBytes(entry.genome);
        return {
          id: entry.id,
          name: entry.name,
          code: encodeStackGenomeCode(entry.genome),
          hex16: Array.from(bytes)
            .map((b) => b.toString(16).padStart(2, '0'))
            .join(''),
          genome: entry.genome,
        };
      }),
    },
    null,
    2,
  );

  const specsJson = JSON.stringify(
    {
      format: 'sylva-legibility-empirics-v1',
      exportedAt: new Date().toISOString(),
      lockedCount: Object.keys(lockedSpecs).length,
      specs: lockedSpecs,
      psychophysicsTrials: trials,
    },
    null,
    2,
  );

  const visualSnapshotJson = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      realm: payload.realm,
      worldMap: payload.worldMap,
      projectionMode: payload.projectionMode,
      paperSkyStyle: payload.paperSkyStyle,
      physicsProfile: payload.physicsProfile,
      visualFilter: payload.visualFilter,
    },
    null,
    2,
  );

  const entries: ZipEntry[] = [
    { name: '.init.lua', data: enc.encode(buildInitLua()) },
    { name: 'index.html', data: enc.encode(buildPortableIndexHtml()) },
    { name: 'README-REDBEAN.txt', data: enc.encode(buildReadmeTxt()) },
    { name: 'data/genomes.json', data: enc.encode(genomesJson) },
    { name: 'data/legibility-specs.json', data: enc.encode(specsJson) },
    {
      name: 'data/legibility-specs.md',
      data: enc.encode(formatLockedSpecsMarkdown(lockedSpecs)),
    },
    {
      name: 'data/pascal-scene.json',
      data: enc.encode(JSON.stringify(payload.pascalDoc, null, 2)),
    },
    { name: 'data/visual-snapshot.json', data: enc.encode(visualSnapshotJson) },
  ];

  const blob = packStoredZip(entries);
  const filename = `virginia-sylva-redbean-bundle.zip`;
  triggerBlobDownload(filename, blob);

  return {
    filename,
    bytes: blob.size,
    fileCount: entries.length,
  };
}
