// Homestar HQ - Sales section: shared look + small helpers (v2 2026-12-24)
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
:host{--tg:color-mix(in srgb,var(--plan) 38%,transparent)}
.hd{display:flex;gap:12px 16px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin:0 0 6px}.hd h2{line-height:1.15}
.goal{color:var(--muted);font-size:14px;margin:0 0 18px;max-width:78ch}
.ctl{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.ctl select{width:auto;padding:8px 12px;font-weight:700;font-size:14px;border-radius:999px;background-color:var(--surface)}
.ctl input[type=search]{width:220px;border-radius:999px;padding:8px 14px;font-size:14px;background:var(--surface)}
.stp{display:inline-flex;align-items:center;gap:2px;border:1px solid var(--line);border-radius:999px;padding:3px;background:var(--surface)}.stp button{border:0;background:none;width:30px;height:30px;border-radius:50%;cursor:pointer;font-size:16px;color:var(--ink)}.stp button:disabled{opacity:.3;cursor:default}.stp b{min-width:92px;text-align:center;font-size:14px}
.pair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;margin:0 0 10px}@media(max-width:700px){.pair{grid-template-columns:minmax(0,1fr)}}
.meter{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:18px 20px;border-top:4px solid var(--mc);min-width:0}.meter.sold{--mc:var(--c1)}.meter.inv{--mc:var(--c2)}
.mh{display:flex;gap:4px 8px;align-items:baseline;flex-wrap:wrap}.mh b{font-size:16px;font-weight:800}.mh span{font-size:13px;color:var(--muted)}
.mv{font-family:var(--display);font-size:40px;font-weight:900;line-height:1.1;margin:10px 0 12px;font-variant-numeric:tabular-nums}@media(max-width:600px){.mv{font-size:34px}}
.track{height:10px;border-radius:5px;background:var(--sunk);overflow:hidden}.track i{display:block;height:100%;background:var(--mc,var(--c1));border-radius:5px}
.mf{display:flex;gap:4px 14px;justify-content:space-between;flex-wrap:wrap;font-size:14px;margin-top:10px}
.stat{font-weight:800}.stat.g{color:var(--good)}.stat.o{color:var(--mid)}.stat.r{color:var(--bad)}
.gapline{font-size:14px;color:var(--muted);margin:0 2px 28px;max-width:86ch}.gapline b{color:var(--ink)}
.h3r{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 10px}.h3r .muted{font-size:13px}
.path{display:flex;align-items:stretch;margin:0 0 8px}
.ps{flex:1;min-width:0;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:12px 14px}.ps .k{font-size:13px;font-weight:700;color:var(--muted)}.ps .v{font-family:var(--display);font-size:26px;font-weight:900;line-height:1.2;font-variant-numeric:tabular-nums}.ps .t{font-size:13px;color:var(--muted)}.ps .track{height:5px;margin-top:8px}
.pc{flex:none;width:96px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;font-size:12px;color:var(--muted);line-height:1.25;padding:0 4px}.pc b{font-size:14px;color:var(--ink)}.pc:after{content:"→";font-size:16px}
.mob{display:none}@media(max-width:820px){.path{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}.pc{display:none}.mob{display:block}}
.blk{margin:0 0 28px}
.sec{border-top:1px solid var(--line)}.sec.last{border-bottom:1px solid var(--line)}
.sec>summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:10px;padding:15px 4px;font-size:16px}.sec>summary::-webkit-details-marker{display:none}
.sec>summary .cv,.gh .cv{color:var(--muted);font-size:18px;transition:transform .15s;width:14px;flex:none}.sec[open]>summary .cv{transform:rotate(90deg)}
.sec>summary b{font-weight:800}.sec>summary .sum{margin-left:auto;color:var(--muted);font-size:14px;text-align:right}
.sb{padding:2px 4px 22px}
.how p{max-width:72ch;margin:0 0 10px}.how dl{margin:14px 0 0;display:grid;grid-template-columns:max-content minmax(0,1fr);gap:8px 16px;font-size:14px;max-width:80ch}.how dt{font-weight:800}.how dd{margin:0;color:var(--muted)}
.calc{display:grid;gap:6px;margin:12px 0;font-size:15px;max-width:640px}.calc div{display:flex;justify-content:space-between;gap:12px;padding:9px 12px;background:var(--sunk);border-radius:8px}.calc b{font-variant-numeric:tabular-nums;text-align:right}
svg .pk{cursor:pointer}
.split{height:14px;border-radius:7px;background:var(--sunk);overflow:hidden}.split i{display:block;height:100%;background:var(--c1)}
.dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--muted);margin-right:7px;vertical-align:1px}.dot.g{background:var(--good)}.dot.a{background:var(--accent)}
.kind{font-size:13px;font-weight:700;color:var(--muted);margin:14px 0 0}.chan:first-of-type{border-top:0}
.dl{font-size:12px;font-weight:700;margin-left:6px}.dl.g{color:var(--good)}.dl.r{color:var(--bad)}
.sp2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px;margin-top:14px}@media(max-width:700px){.sp2{grid-template-columns:minmax(0,1fr)}}
@media(prefers-reduced-motion:reduce){.cv{transition:none!important}}
`;
export function toast(root, msg) { root.querySelectorAll('.toast').forEach(x => x.remove()); const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; root.appendChild(t); setTimeout(() => t.remove(), 5000); }
export function darkWatch(host) { const f = () => { const bg = getComputedStyle(host).getPropertyValue('--surface').trim(); const h = bg.replace('#', ''); const n = h.length === 3 ? h.split('').map(x => x + x).join('') : h; host.classList.toggle('dark', parseInt(n.slice(0, 2), 16) < 90); }; f(); const m = new MutationObserver(f); m.observe(document.documentElement, { attributes: true }); return () => m.disconnect(); }
