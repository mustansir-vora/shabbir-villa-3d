import { EXISTING_ITEMS, DATA_VERSION } from './data.js';

const KEY = 'villa3d.designs.v1', AUTO = 'villa3d.autosave.v1';
const safe = (fn, d) => { try { return fn(); } catch { return d; } };

// ── compact state for share links: only what differs from the existing garden ──
const baseById = new Map(EXISTING_ITEMS.map(i => [i.id, i]));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export function packState(st, extra = {}) {
  const keep = [], items = [];
  for (const it of st.items) { const b = baseById.get(it.id); if (b && same(b, it)) keep.push(it.id); else items.push(it); }
  const gone = EXISTING_ITEMS.filter(b => !st.items.find(i => i.id === b.id)).map(b => b.id);
  return { v: 1, keep: undefined, gone, items, ops: st.ops, ...extra };
}
export function unpackState(p) {
  const gone = new Set(p.gone || []); const items = EXISTING_ITEMS.filter(b => !gone.has(b.id)).map(b => ({ ...b }));
  const map = new Map(items.map(i => [i.id, i]));
  for (const it of p.items || []) { if (map.has(it.id)) Object.assign(map.get(it.id), it); else { items.push({ ...it }); } }
  return { v: 1, items, ops: p.ops || [], h: p.h, d: p.d };
}

const b64u = (bytes) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const bin = atob(s); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; };
async function pipe(bytes, stream) { const rs = new Blob([bytes]).stream().pipeThrough(stream); return new Uint8Array(await new Response(rs).arrayBuffer()); }

export async function encodeShare(obj) {
  const raw = new TextEncoder().encode(JSON.stringify(obj));
  if (typeof CompressionStream !== 'undefined') return 'z' + b64u(await pipe(raw, new CompressionStream('deflate-raw')));
  return 'r' + b64u(raw);
}
export async function decodeShare(s) {
  const kind = s[0], bytes = unb64u(s.slice(1));
  const raw = kind === 'z' ? await pipe(bytes, new DecompressionStream('deflate-raw')) : bytes;
  return JSON.parse(new TextDecoder().decode(raw));
}

// ── local designs ──────────────────────────────────────────────────────────────
export function listDesigns() { return safe(() => JSON.parse(localStorage.getItem(KEY) || '[]'), []); }
export function saveDesign(name, state, extra, thumb) {
  const all = listDesigns(); const id = 'd' + Date.now().toString(36);
  all.unshift({ id, name, savedAt: Date.now(), state, extra, thumb }); safe(() => localStorage.setItem(KEY, JSON.stringify(all.slice(0, 24))));
  return id;
}
export function overwriteDesign(id, state, extra, thumb) { const all = listDesigns(); const d = all.find(x => x.id === id); if (!d) return false; Object.assign(d, { state, extra, thumb, savedAt: Date.now() }); safe(() => localStorage.setItem(KEY, JSON.stringify(all))); return true; }
export function deleteDesign(id) { safe(() => localStorage.setItem(KEY, JSON.stringify(listDesigns().filter(d => d.id !== id)))); }
export function autosave(state, extra) { safe(() => localStorage.setItem(AUTO, JSON.stringify({ state, extra, t: Date.now(), dv: DATA_VERSION }))); }
export function loadAutosave() { const a = safe(() => JSON.parse(localStorage.getItem(AUTO) || 'null'), null); return a && a.dv === DATA_VERSION ? a : null; }
export function clearAutosave() { safe(() => localStorage.removeItem(AUTO)); }

export function downloadText(name, text, type = 'application/json') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
