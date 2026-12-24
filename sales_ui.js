// Homestar HQ - Sales section: shared look + small helpers (v1 2026-12-24)
export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const money = (v) => (v < 0 ? '-$' : '$') + Math.abs(Math.round(v || 0)).toLocaleString('en-CA');
export const short = (v) => { const a = Math.abs(v || 0), s = v < 0 ? '-$' : '$'; return a >= 1e6 ? s + (a / 1e6).toFixed(a % 1e6 ? 2 : 0).replace(/0$/, '') + 'M' : a >= 1e3 ? s + Math.round(a / 1e3) + 'k' : s + Math.round(a); };
export const up = (n) => Math.ceil((n || 0) - 0.001).toLocaleString('en-CA');
export const pct = (v) => isFinite(v) ? Math.round(v * 100) + '%' : '–';
export const today = () => new Date(Date.now() - 7 * 36e5).toISOString().slice(0, 10);   // B.C. = UTC-7 all year
export const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const fmtDay = (d, o) => d ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-CA', Object.assign({ timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }, o || {})) : '';
export const safeUrl = (u) => /^https?:\/\//i.test(String(u || '')) ? u : '';
export const CSS = `
:host{display:block;color:var(--ink);font-family:var(--body);font-size:15px;line-height:1.45;
 --c1:#2596BE;--c2:#D9772E;--c3:#7c5cd6;--plan:#94a3b8;--good:#2f8a52;--bad:#c93c37;--mid:#a86f08}
:host(.dark){--c1:#2a9cc4;--c2:#d0752f;--c3:#8d70e0;--plan:#7c8ba1;--good:#6abf8a;--bad:#f9a8a8;--mid:#e5b130}
*{box-sizing:border-box}h1,h2,h3,p{margin:0}button,input,select,textarea{font:inherit;color:inherit}
h2{font-family:var(--display);font-size:22px;font-weight:900}h3{font-size:16px;font-weight:800}
.muted{color:var(--muted)}.sm{font-size:13px}.xs{font-size:12px}
.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.grow{flex:1;min-width:0}.sp{justify-content:space-between}
.panel{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:16px;margin:0 0 14px;min-width:0}
.panel>.row:first-child{margin-bottom:12px}
.b{border:1px solid var(--line);background:var(--surface);border-radius:8px;padding:8px 14px;font-weight:700;font-size:14px;cursor:pointer;text-decoration:none;color:var(--ink);display:inline-flex;align-items:center;gap:6px;min-height:38px}
.b:hover{border-color:var(--accent)}.b.p{background:var(--accent);border-color:var(--accent);color:var(--accent-ink,#fff)}.b.s{padding:5px 10px;font-size:13px;min-height:32px}.b.d{color:var(--bad)}.b:disabled{opacity:.5;cursor:default}
.b.hcp{background:#1777d3;border-color:#1777d3;color:#fff}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.seg{display:inline-flex;gap:4px;background:var(--sunk);border:1px solid var(--line);border-radius:999px;padding:4px;max-width:100%;overflow-x:auto}
.seg button{border:0;background:none;border-radius:999px;padding:7px 14px;font-weight:700;font-size:14px;cursor:pointer;color:var(--muted);white-space:nowrap}.seg button.on{background:var(--accent);color:var(--accent-ink,#fff)}
.pill{display:inline-block;font-size:12px;font-weight:700;border-radius:999px;padding:2px 10px;background:var(--sunk);color:var(--muted);white-space:nowrap}
.pill.g{background:color-mix(in srgb,var(--good) 15%,transparent);color:var(--good)}.pill.r{background:color-mix(in srgb,var(--bad) 15%,transparent);color:var(--bad)}.pill.o{background:color-mix(in srgb,var(--mid) 16%,transparent);color:var(--mid)}.pill.a{background:color-mix(in srgb,var(--accent) 15%,transparent);color:var(--accent)}
.note{border-radius:10px;padding:10px 13px;font-size:14px;margin:0 0 14px;background:color-mix(in srgb,var(--accent) 10%,var(--surface));border:1px solid color-mix(in srgb,var(--accent) 30%,transparent)}
.note.o{background:color-mix(in srgb,#f79009 11%,var(--surface));border-color:color-mix(in srgb,#f79009 38%,transparent)}
label.f{display:block;font-size:13px;font-weight:700;color:var(--muted);min-width:0}label.f>input,label.f>select,label.f>textarea{display:block;margin-top:4px}
input:not([type=checkbox]):not([type=radio]),select,textarea{width:100%;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:9px 10px;font-size:15px;font-weight:400;color:var(--ink)}
textarea{min-height:110px;resize:vertical;line-height:1.45}input[type=checkbox]{width:18px;height:18px;accent-color:var(--accent)}
.fg{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr))}.fg .w{grid-column:1/-1}
.err{color:var(--bad);font-size:14px;font-weight:700}
.empty{color:var(--muted);padding:14px 2px}
.toast{position:fixed;left:50%;bottom:84px;transform:translateX(-50%);z-index:90;background:#1f2937;color:#fff;border-radius:999px;padding:10px 18px;font-size:14px;font-weight:600;max-width:92vw}
@media(max-width:600px){.panel{padding:13px}h2{font-size:20px}}
`;
export function toast(root, msg) { root.querySelectorAll('.toast').forEach(x => x.remove()); const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; root.appendChild(t); setTimeout(() => t.remove(), 5000); }
export function darkWatch(host) { const f = () => { const bg = getComputedStyle(host).getPropertyValue('--surface').trim(); const h = bg.replace('#', ''); const n = h.length === 3 ? h.split('').map(x => x + x).join('') : h; host.classList.toggle('dark', parseInt(n.slice(0, 2), 16) < 90); }; f(); const m = new MutationObserver(f); m.observe(document.documentElement, { attributes: true }); return () => m.disconnect(); }
