// Homestar HQ - Air Balancing core (v1.0, 2026-12-22, Calvin): pure maths + readers for Calvin's own PDFs. No DOM, so it can be tested in node.
// Readers take pages = [{ w, h, items:[{ s, x, y, w, h, color, note }] }] in PDF points, y measured from the TOP. note = markup (FreeText) box.
export const KINDS = { S: 'Supply', R: 'Return', E: 'Exhaust', F: 'Fresh air' };
export const n = (v) => { if (v == null || v === '') return null; const x = parseFloat(String(v).replace(/[,\s]/g, '')); return isFinite(x) ? x : null; };
const N0 = (v) => n(v) || 0;
export const uid = () => Math.random().toString(36).slice(2, 9);
const tidy = (s) => String(s || '').replace(/[\r\n]+/g, ' ').replace(/[\u201c\u201d\u2033]/g, '"').replace(/[\u2018\u2019\u2032]/g, "'").replace(/''/g, '"').replace(/\s+/g, ' ').trim();

// ---------- traverse (log-Tchebycheff factors from Calvin's Duct Traverse sheet) ----------
const ROUND = { 6: [0.032, 0.135, 0.321, 0.679, 0.865, 0.968], 8: [0.021, 0.117, 0.184, 0.345, 0.655, 0.816, 0.883, 0.979], 10: [0.019, 0.077, 0.153, 0.217, 0.361, 0.639, 0.783, 0.847, 0.923, 0.981] };
const RECT = { 5: [0.074, 0.288, 0.5, 0.712, 0.926], 6: [0.061, 0.235, 0.437, 0.563, 0.765, 0.939], 7: [0.053, 0.203, 0.366, 0.5, 0.634, 0.797, 0.947] };
export const roundFactors = (d) => (d <= 10 ? ROUND[6] : d < 14 ? ROUND[8] : ROUND[10]);
export const rectFactors = (d) => (d <= 30 ? RECT[5] : d < 36 ? RECT[6] : RECT[7]);
export const vel = (vp) => { const x = n(vp); return x == null || x < 0 ? null : 4005 * Math.sqrt(x); };
const avg = (a) => (a.length ? a.reduce((p, c) => p + c, 0) / a.length : null);
// t = { shape:'round'|'rect', d, w, h, method:'lines'|'grid', vp:{ 'r-c': '0.05' } }.  round: 2 lines (90 deg apart). rect lines: line a across W, line b across H. grid: every W point x every H point.
export function traverse(t) {
  const vp = t.vp || {}; const need = [], v = []; let area = null, out = { lines: [] };
  const read = (k) => { need.push(k); const x = vel(vp[k]); if (x != null) v.push(x); return x; };
  if (t.shape === 'round') {
    const d = n(t.d); if (!d) return { ready: false, total: 0, done: 0, lines: [] };
    area = Math.PI * Math.pow(d / 2 / 12, 2); const f = roundFactors(d);
    out.points = f.map((k, i) => ({ i: i + 1, depth: d * k, a: read(`${i}-0`), b: read(`${i}-1`) }));
    out.avg = avg(v);
  } else {
    const W = n(t.w), H = n(t.h); if (!W || !H) return { ready: false, total: 0, done: 0, lines: [] };
    area = W * H / 144; out.eq = Math.sqrt(4 * W * H / Math.PI);
    out.wp = rectFactors(W).map((k, i) => ({ i: i + 1, depth: W * k })); out.hp = rectFactors(H).map((k, i) => ({ i: i + 1, depth: H * k }));
    if (t.method === 'grid') { out.wp.forEach((_, c) => out.hp.forEach((__, r) => read(`${r}-${c}`))); out.avg = avg(v); }
    else {
      const a = out.wp.map((p, i) => (p.v = read(`a-${i}`))).filter(x => x != null), b = out.hp.map((p, i) => (p.v = read(`b-${i}`))).filter(x => x != null);
      out.va = avg(a); out.vb = avg(b); out.avg = out.va != null && out.vb != null ? (out.va + out.vb) / 2 : (out.va ?? out.vb);
    }
  }
  return Object.assign(out, { ready: true, area, total: need.length, done: v.length, complete: v.length === need.length, cfm: out.avg == null ? null : out.avg * area });
}

// ---------- balancing ----------
export const secOf = (unit, kind) => (unit.terminals || []).filter(t => t.kind === kind);
export const sum = (a, f) => a.reduce((p, c) => p + N0(f(c)), 0);
// airflow the terminals must add up to, per section
// an HRV's supplies can be marked Supply or Fresh air: together they are the HRV's supply side
export const supSide = (unit, t) => t.kind === 'S' || (unit.type === 'hrv' && t.kind === 'F');
export const sysFor = (unit, kind) => (kind === 'F' && unit.type !== 'hrv' ? null : kind === 'E' ? n(unit.sysCfmE) : n(unit.sysCfm));
// target CFM per terminal id. unit.basis: scaled (design x multiplier) | mid | heat | cool (room loads) | design (no change). rooms = [{ id, name, heat, cool, larger }]
export function targets(unit, rooms) {
  const out = {}, info = {};
  for (const kind of Object.keys(KINDS)) {
    const T = secOf(unit, kind); if (!T.length) continue;
    const design = sum(T, t => t.design), sys = sysFor(unit, kind), basis = unit.basis || 'scaled';
    let raw = new Map(T.map(t => [t.id, N0(t.design)])), used = basis, loose = [];
    if (kind === 'S' && ['mid', 'heat', 'cool'].includes(basis)) {
      const byRoom = {}; const on = (t) => t.room && (rooms || []).some(r => r.id === t.room && n(r.heat) != null && n(r.cool) != null); loose = T.filter(t => !on(t)); T.filter(on).forEach(t => { (byRoom[t.room] = byRoom[t.room] || []).push(t); });
      if (loose.length < T.length) {   // a supply that isn't on the worksheet (added by hand) keeps its own design CFM
        for (const id in byRoom) { const r = rooms.find(x => x.id === id), g = byRoom[id], ds = sum(g, t => t.design); const want = basis === 'heat' ? N0(r.heat) : basis === 'cool' ? N0(r.cool) : (N0(r.heat) + N0(r.cool)) / 2; g.forEach(t => raw.set(t.id, ds ? want * N0(t.design) / ds : want / g.length)); }
      } else used = 'scaled';
    }
    const side = unit.type === 'hrv' && (kind === 'S' || kind === 'F') ? sum((unit.terminals || []).filter(t => supSide(unit, t)), t => t.design) : null;
    const base = side == null ? design : side, tot = side == null ? [...raw.values()].reduce((a, b) => a + b, 0) : side; const k = used === 'design' || !sys || !tot ? 1 : sys / tot;
    T.forEach(t => { out[t.id] = raw.get(t.id) * k; });
    info[kind] = { design: base, sys, k, used, fallback: used !== basis, loose: used === basis ? loose : [], total: tot * k };
  }
  return { t: out, info };
}
export const TOL = 10;
// Return air % on the equipment sheet (Calvin 2026-12-23): 100% until an outdoor / fresh air CFM is typed, then (fan total - outdoor air) / fan total.
// Fan total: design column = design fan total, else the airflow the unit delivers; actual column = measured fan total, else the design one.
// ONE fan airflow per air handler (Calvin 2026-12-23: a value shown in two places must be the same value). The Equipment sheet's Fan total
// (design, measured) IS the airflow the Air terminals targets scale to: measured when there is one, else design; or his latest full-round hood total when he picks that.
// unit.sysCfm is only the worked-out copy the maths and the report read. HRVs keep their own exhaust / supply airflow boxes.
export const hoodLatest = (u) => { const L = secOf(u, 'S'); if (L.length < 2) return null; for (let r = nRounds(u) - 1; r >= 0; r--) { const h = hoodTotal(L, r); if (h != null) return { v: Math.round(h), r }; } return null; };
export function unitAir(u) { const s = u.sheet || {}; if (u.useHood) { const h = hoodLatest(u); if (h) return { v: h.v, src: 'hood', r: h.r }; } if (n(s.fan_act) != null) return { v: n(s.fan_act), src: 'act' }; if (n(s.fan_des) != null) return { v: n(s.fan_des), src: 'des' }; return { v: null, src: '' }; }
export function syncAir(u) { if (u.type === 'hrv') return u; u.sheet = u.sheet || {}; const a = unitAir(u); u.sysCfm = a.v == null ? '' : String(a.v); return u; }
// projects saved before the link: the airflow typed on Air terminals becomes the design fan total; a hood-total snapshot becomes 'use my hood total'
export function linkAir(u) { if (u.type === 'hrv') return u; const s = u.sheet = u.sheet || {}; if (!u.airLinked) { u.airLinked = 1; const sys = n(u.sysCfm); if (sys != null) { if (n(s.fan_des) == null && sys !== n(s.fan_act)) s.fan_des = String(u.sysCfm); else if (sys !== n(s.fan_des) && sys !== n(s.fan_act)) { const L = secOf(u, 'S'); if (Array.from({ length: nRounds(u) }, (_, r) => hoodTotal(L, r)).some(h => h != null && Math.round(h) === Math.round(sys))) u.useHood = true; } } } return syncAir(u); }
// Outdoor / fresh air an air handler gets = the HRV supplies ducted into it (the terminal's area names the unit, e.g. 'Fan Coil'). Typed value wins; clear = automatic.
const FEED = /\b(fan ?coil|fcu|air ?handler|ahu|furnace|return( air)?( duct| plenum)?)\b/i, flat = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
export function oaFeeds(units, u) { if (!units || u.type === 'hrv') return []; const one = units.filter(x => x.type !== 'hrv').length === 1, tag = flat(u.tag); return units.filter(x => x.type === 'hrv').flatMap(h => (h.terminals || []).filter(t => supSide(h, t) && t.area && (flat(t.area) === tag || (one && FEED.test(t.area)))).map(t => ({ t, h }))); }
export function oaVal(units, u, col) { const typed = n((u.sheet || {})['oa_' + col]); if (typed != null) return { v: typed, typed: true }; const F = oaFeeds(units, u); if (!F.length) return { v: null, from: F }; if (col === 'des') return { v: sum(F.map(x => x.t), t => t.design), from: F }; const vals = F.map(({ t, h }) => n((t.r || [])[lastRound(h)])); return { v: vals.every(v => v != null) ? vals.reduce((a, b) => a + b, 0) : null, from: F }; }
export function raPct(u, col, units) { const s = u.sheet || {}, des = n(s.fan_des) ?? n(u.sysCfm), fan = col === 'act' ? (n(s.fan_act) ?? des) : des, oa = oaVal(units, u, col).v; if (!oa) return 100; if (!fan) return null; return Math.max(0, (fan - oa) / fan * 100); }
export const raTxt = (u, col, units) => { const v = raPct(u, col, units); return v == null ? '–' : Math.round(v) + '%'; };
// the sides of a unit that get a hood total: [kind, terminals, airflow field, word]
export const sideOf = (u) => (u.type === 'hrv' ? [['S', (u.terminals || []).filter(t => supSide(u, t)), 'sysCfm', 'supply'], ['E', secOf(u, 'E'), 'sysCfmE', 'exhaust']] : [['S', secOf(u, 'S'), 'sysCfm', 'supply']]).filter(x => x[1].length);
export const hoodTotal = (L, r) => (L.length && L.every(t => n((t.r || [])[r]) != null) ? sum(L, t => t.r[r]) : null);
// HRV: measured supply against measured exhaust, once both sides are fully read
export function hrvBalance(u, r) { if (u.type !== 'hrv') return null; const s = hoodTotal((u.terminals || []).filter(t => supSide(u, t)), r), e = hoodTotal(secOf(u, 'E'), r); if (s == null || e == null || !Math.max(s, e)) return null; const gap = Math.abs(s - e) / Math.max(s, e) * 100; return { s, e, gap, ok: gap <= TOL + 1e-9 }; }
// One round of one section. dev = how far a terminal sits from the average of everything read so far; a flow hood that reads low or high by the same % cancels out.
export function round(terms, tg, r) {
  const rows = terms.map(t => ({ t, target: tg[t.id] || 0, m: n((t.r || [])[r]) }));
  const got = rows.filter(x => x.m != null && x.target > 0); const M = got.reduce((a, x) => a + x.m, 0), TT = got.reduce((a, x) => a + x.target, 0);
  const all = TT ? M / TT : null;
  rows.forEach(x => { x.pct = x.m != null && x.target ? x.m / x.target : null; x.pd = x.m != null && n(x.t.design) ? x.m / n(x.t.design) : null; x.aim = all != null ? x.target * all : null; x.dev = x.pct != null && all ? (x.pct / all - 1) * 100 : null; });
  const d = rows.filter(x => x.dev != null); const low = d.length > 1 ? d.reduce((a, b) => (b.dev < a.dev ? b : a)) : null;
  d.forEach(x => { x.state = Math.abs(x.dev) <= 5 ? 'ok' : Math.abs(x.dev) <= TOL + 1e-9 ? 'near' : x.dev > 0 ? 'high' : 'low'; });
  return { rows, all, M, TT, done: got.length, count: terms.length, worst: d.length ? Math.max(...d.map(x => Math.abs(x.dev))) : null, low, complete: terms.length > 0 && got.length === terms.length, pass: terms.length > 0 && got.length === terms.length && d.every(x => Math.abs(x.dev) <= TOL + 1e-9) };
}
export const nRounds = (unit) => Math.max(1, unit.rounds || 1, ...(unit.terminals || []).map(t => { let k = 0; (t.r || []).forEach((v, i) => { if (n(v) != null) k = i + 1; }); return k; }));
export const lastRound = (unit) => { let k = 0; (unit.terminals || []).forEach(t => (t.r || []).forEach((v, i) => { if (n(v) != null) k = Math.max(k, i); })); return k; };
// heating performance score = delivered Btu/h / rated output (Calvin's sheet: dT x CFM x 1.08)
export function score(unit) {
  const S = secOf(unit, 'S'), R = secOf(unit, 'R'); const temps = (a) => a.map(t => n(t.temp)).filter(x => x != null);
  const s = avg(temps(S)), r = avg(temps(R)), lr = lastRound(unit), hood = sum(S, t => (t.r || [])[lr]), meas = n((unit.sheet || {}).fan_act);
  const cfm = unit.scoreCfm === 'unit' && meas ? meas : hood; const dt = s != null && r != null ? s - r : null; const btu = dt != null && cfm ? dt * cfm * 1.08 : null, rated = n(unit.rated);
  return { s, r, dt, hood, meas, cfm, btu, rated, score: btu != null && rated ? btu / rated : null };
}
export const esp = (sh) => { const a = n(sh.sp_suc_act), b = n(sh.sp_dis_act); return a == null && b == null ? null : Math.abs(a || 0) + Math.abs(b || 0); };

// ---------- room names ----------
const WORD = [[/\b(primary|master)\s+(bed\w*|suite)\b/g, 'bed'], [/\bbed\s*rooms?\b|\bbdrm\b|\bbedrm\b|\bbr\b/g, 'bed'], [/\bbath\s*rooms?\b|\bwash\s*room\b|\bwc\b|\bensuite\b|\bpowder( room)?\b/g, 'bath'], [/\bliving\s*(room|rm)?\b|\blr\b/g, 'living'], [/\bdining\s*(room|rm)?\b/g, 'dining'], [/\bkitch(en)?\b/g, 'kitchen'], [/\bw\.?i\.?c\.?\b|\bwalk[- ]in( closet)?\b/g, 'wic'], [/\bmech(anical)?\s*(room|rm)?\b/g, 'mech'], [/\blaundry\s*(room|rm)?\b/g, 'laundry'], [/\bfamily\s*(room|rm)?\b/g, 'family'], [/\brec(reation)?\s*(room|rm)?\b/g, 'rec']];
const keyOf = (s) => { let t = ' ' + tidy(s).toLowerCase().replace(/[^a-z0-9. ]/g, ' ') + ' '; WORD.forEach(([a, b]) => { t = t.replace(a, b); }); const m = t.match(/(\d+)/); return { base: t.replace(/\d+/g, ' ').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim(), num: m ? +m[1] : 1 }; };
export function matchRoom(area, rooms) {
  if (!tidy(area)) return ''; const a = String(area).split(/[\/&+]/).map(keyOf).filter(k => k.base); if (!a.length) return '';
  for (const r of rooms || []) { const ks = String(r.name).split(/[\/&+]/).map(keyOf); if (ks.some(k => k.base === a[0].base && k.num === a[0].num)) return r.id; }
  return '';
}

// ---------- readers ----------
const CODE = /^(SA|RA|EA|EX|FA|OA|S|R|E|F)[-\s.#]?(\d{1,2}[A-Z]?)(?=\s|$|[:\-(,])/i;
const kindOf = (c) => ({ S: 'S', R: 'R', E: 'E', F: 'F', O: 'F' }[c[0].toUpperCase()]);
export const UNIT = /^(HRV|ERV|FCU|AHU|AH|RTU|MUA|DOAS|FAU|FURNACE|FURN|FC|AIR HANDLER|FAN COIL)[-\s#]?(\d{0,2}[A-Z]?)$/i;
export const isHrv = (tag) => /^(HRV|ERV)/i.test(tag || '');
export function parseTerminal(text) {
  const s = tidy(text); const m = s.match(CODE); if (!m) return null; const rest = s.slice(m[0].length);
  const cfm = rest.match(/(\d+(?:\.\d+)?)\s*cfm/i), rect = rest.match(/(\d+(?:\.\d+)?)\s*"?\s*[x\u00d7]\s*(\d+(?:\.\d+)?)/i), rd = rest.match(/(\d+(?:\.\d+)?)\s*(?:"|in\b|\u00f8|\u2300)/i);
  if (!cfm && !rect && !rd) return null;
  return { code: (m[1][0].toUpperCase() === 'O' ? 'F' : m[1][0].toUpperCase()) + m[2].toUpperCase(), kind: kindOf(m[1]), size: rect ? `${rect[1]}x${rect[2]}` : rd ? rd[1] + '"' : '', design: cfm ? cfm[1] : '' };
}
const hue = (c) => { if (!c) return null; const [r, g, b] = c.map(x => x / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; if (d < 0.18) return null; let h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; return h < 0 ? h + 360 : h; };
const hueGap = (a, b) => { const d = Math.abs(a - b); return Math.min(d, 360 - d); };
// group loose text into label blocks (flattened drawings); markup boxes stay whole
function blocks(pg) {
  const out = pg.items.filter(i => i.note && tidy(i.s)).map(i => ({ s: tidy(i.s), x: i.x, y: i.y, w: i.w, h: i.h, color: i.color }));
  const loose = pg.items.filter(i => !i.note && tidy(i.s)).map(i => ({ ...i, s: tidy(i.s) })); const used = new Set();
  loose.forEach((a, ia) => { if (used.has(ia) || !(CODE.test(a.s) || UNIT.test(a.s))) return; used.add(ia); const g = [a]; const box = () => ({ x: Math.min(...g.map(i => i.x)), y: Math.min(...g.map(i => i.y)), r: Math.max(...g.map(i => i.x + i.w)), b: Math.max(...g.map(i => i.y + i.h)) });
    if (!UNIT.test(a.s)) for (let pass = 0; pass < 4; pass++) loose.forEach((b, ib) => { if (used.has(ib) || CODE.test(b.s) || UNIT.test(b.s)) return; const k = box(), lh = a.h || 8; if (b.y >= k.y - lh * 0.4 && b.y <= k.b + lh * 0.9 && b.x + b.w >= k.x - lh * 1.2 && b.x <= k.r + lh * 1.1 && b.y - a.y < lh * 3.2 && /\d|cfm|["x]|-/i.test(b.s) && b.s.length < 18) { g.push(b); used.add(ib); } });
    const k = box(); g.sort((p, q) => (Math.abs(p.y - q.y) > (a.h || 8) * 0.5 ? p.y - q.y : p.x - q.x)); out.push({ s: g.map(i => i.s).join(' '), x: k.x, y: k.y, w: k.r - k.x, h: k.b - k.y, color: a.color }); });
  return out;
}
export function readBlueprint(pages) {
  const terms = [], units = [], notes = [];
  pages.forEach((pg, p) => blocks(pg).forEach(b => {
    const u = b.s.match(UNIT); const rel = { p, x: b.x / pg.w, y: b.y / pg.h, w: b.w / pg.w, h: b.h / pg.h };
    if (u) { units.push({ tag: b.s.toUpperCase(), hue: hue(b.color), box: rel }); return; }
    const t = parseTerminal(b.s); if (t) terms.push({ ...t, hue: hue(b.color), box: rel });
  }));
  const seen = {}; const U = units.filter(u => { if (seen[u.tag]) return false; return (seen[u.tag] = true); });
  const mid = (b) => [b.x + b.w / 2, b.y + b.h / 2, b.p]; const dist = (a, b) => { const [x, y, p] = mid(a), [i, j, q] = mid(b); return Math.hypot(x - i, y - j) + (p === q ? 0 : 5); };
  terms.forEach(t => {
    const cand = U.map((u, i) => ({ i, gap: t.hue != null && u.hue != null ? hueGap(t.hue, u.hue) : null, d: dist(t.box, u.box), hrv: isHrv(u.tag) }));
    const same = cand.filter(c => c.gap != null && c.gap < 28); let pick = null;
    if (same.length === 1) pick = same[0];
    else if (same.length > 1) { const k = same.filter(c => (t.kind === 'E' || t.kind === 'F') === c.hrv); pick = (k.length ? k : same).sort((a, b) => a.d - b.d)[0]; t.check = 'Two units share this colour. Check the unit.'; }
    else if (cand.length) { const k = cand.filter(c => (t.kind === 'E' || t.kind === 'F') === c.hrv); pick = (k.length ? k : cand).sort((a, b) => a.d - b.d)[0]; if (cand.length > 1) t.check = 'No colour match. Check the unit.'; }
    t.unit = pick ? pick.i : -1;
  });
  if (terms.some(t => t.unit < 0)) { const need = (f, tag) => { const L = terms.filter(t => t.unit < 0 && f(t)); if (L.length) { U.push({ tag, guessed: true, box: null }); L.forEach(t => { t.unit = U.length - 1; }); notes.push(`No equipment tag found on the drawing, so ${tag} was added. Rename it if needed.`); } }; need(t => t.kind === 'E' || t.kind === 'F', 'HRV'); need(() => true, 'AHU'); }
  const by = {}; terms.forEach(t => { const k = t.unit + t.code; (by[k] = by[k] || []).push(t); }); Object.values(by).forEach(l => { if (l.length > 1) { l.forEach(t => { t.check = `${t.code} is on the drawing twice for this unit.`; }); } });
  const ord = { S: 0, R: 1, E: 2, F: 3 }; terms.sort((a, b) => a.unit - b.unit || ord[a.kind] - ord[b.kind] || parseInt(a.code.slice(1)) - parseInt(b.code.slice(1)));
  return { units: U, terminals: terms, notes };
}
// text lines, left to right
export function lines(pg, tol = 3) {
  const it = pg.items.filter(i => tidy(i.s)).map(i => ({ s: tidy(i.s), x: i.x, y: i.y + i.h / 2, w: i.w })).sort((a, b) => a.y - b.y || a.x - b.x); const L = [];
  it.forEach(i => { const l = L.find(k => Math.abs(k.y - i.y) <= tol); if (l) l.i.push(i); else L.push({ y: i.y, i: [i] }); });
  return L.map(l => ({ y: l.y, i: l.i.sort((a, b) => a.x - b.x) })).map(l => ({ ...l, s: tidy(l.i.map(i => i.s).join(' ')) }));
}
export function readDuctSizing(pages) {
  const out = { runs: [], returns: [], cfm: null, total: null };
  pages.forEach(pg => lines(pg).forEach(({ s }) => {
    let m = s.match(/S\/?A Available from (?:Furnace|Appliance)[^0-9]*(\d+)/i); if (m) out.cfm = +m[1];
    m = s.match(/Total S\/?A CFM:?\s*(\d+)/i); if (m) out.total = +m[1];
    m = s.match(/(?:^|\s)([SE]\d{1,2}[A-Z]?)\s+(.+?)\s+(?:(\d)\s+)?(\d{1,4})\s+(\d{1,5})\s+(R\d+)\s+(.*)$/);
    if (m) { const sz = m[7].match(/(\d+(?:\.\d)?)\s*(?:"|')?\s*\u00f8/), rg = m[7].match(/(\d+)\s*x\s*(\d+)/); out.runs.push({ code: m[1], area: m[2], floor: m[3] || '', cfm: +m[4], ret: m[6], size: sz ? sz[1] + '"' : '', register: rg ? `${rg[1]}x${rg[2]}` : '' }); return; }
    m = s.match(/^(R\d+)\s+(.+?)\s+(\d{2,5})\s+(\d)\s+(.*)$/); if (m && /[a-z]/i.test(m[2])) { const g = m[5].match(/(\d+)\s*"?\s*x\s*(\d+)\s*"?\s*$/); out.returns.push({ code: m[1], area: m[2], cfm: +m[3], floor: m[4], grille: g ? `${g[1]}x${g[2]}` : '' }); }
  }));
  return out.runs.length ? out : null;
}
export function readCfmSheet(pages) {
  const out = { rooms: [], heatCfm: null, coolCfm: null, client: '', address: '', phone: '' };
  pages.forEach(pg => {
    const L = lines(pg), txt = L.map(l => l.s).join('\n'); const cool = /Heat Gain Summary/i.test(txt), heat = /Heat Loss Summary/i.test(txt); if (!cool && !heat) return;
    L.forEach(({ s }) => { const m = s.match(/^(\d{1,2})\s+(.+?)\s+([\d,]+)\s+(0?\.\d+)\s+(\d+)\b(?:\s*CFM)?(.*)$/); if (!m || !/[a-z]/i.test(m[2])) return;
      let r = out.rooms.find(x => x.no === +m[1]); if (!r) out.rooms.push(r = { id: 'r' + m[1], no: +m[1], name: m[2], heat: null, cool: null, larger: null });
      if (cool) { r.cool = +m[5]; r.gain = +m[3].replace(/,/g, ''); } else { r.heat = +m[5]; r.loss = +m[3].replace(/,/g, ''); const k = m[6].match(/(\d+)\s*$/); if (k) r.larger = +k[1]; } });
    const flat = pg.items.map(i => ({ ...i, s: tidy(i.s) })).filter(i => i.s); const lab = flat.find(i => (cool ? /Appliance Cooling CFM/i : /Appliance Heating CFM/i).test(i.s));
    if (lab) { const v = flat.filter(i => /^\d{2,5}$/.test(i.s) && i.y > lab.y - 2 && i.y - lab.y < 45 && i.x > lab.x - 30 && i.x < lab.x + 260).sort((a, b) => a.y - b.y || a.x - b.x)[0]; if (v) out[cool ? 'coolCfm' : 'heatCfm'] = +v.s; }
    if (heat) { const under = (re) => { const l = flat.find(i => re.test(i.s)); const v = l && flat.filter(i => i !== l && i.y > l.y && i.y - l.y < 24 && Math.abs(i.x - l.x) < 14).sort((a, b) => a.y - b.y)[0]; return v ? v.s : ''; }; out.client = under(/^Client$/i); out.address = under(/^Job Address$/i); out.phone = under(/^PH$/i); }
  });
  out.rooms.forEach(r => { if (r.larger == null) r.larger = Math.max(r.heat || 0, r.cool || 0); });
  return out.rooms.length ? out : null;
}
export function readHrv(pages) {
  const pg = pages.find(p => /SYSTEM DESIGN CHECKLIST/i.test(p.items.map(i => i.s).join(' '))); if (!pg) return null;
  const it = pg.items.map(i => ({ ...i, s: tidy(i.s), cy: i.y + i.h / 2 })).filter(i => i.s), notes = it.filter(i => i.note);
  const right = (re, max = 140) => { const l = it.find(i => !i.note && re.test(i.s)); if (!l) return ''; const v = notes.filter(i => Math.abs(i.cy - l.cy) < 9 && i.x > l.x && i.x - (l.x + l.w) < max).sort((a, b) => a.x - b.x)[0]; return v ? v.s : ''; };
  const out = { make: right(/^Make:/i), model: right(/^Model:/i), cfm: n(right(/^Appliance Air Flow/i, 200)), esp: n(right(/^External Static/i, 200)), required: null, exhaust: [], supply: [] };
  const rq = it.find(i => /PRINCIPAL SYSTEM VENTILATION/i.test(i.s)); if (rq) { const v = notes.find(i => /cfm/i.test(i.s) && Math.abs(i.cy - rq.cy) < 14); if (v) out.required = n(v.s); }
  const top = it.find(i => /^HRV EXHAUST/i.test(i.s)); const T = top ? notes.filter(i => i.cy > top.cy + 12) : [];
  T.filter(i => !/^\d/.test(i.s)).forEach(a => { const v = T.find(i => /^\d+(\.\d+)?\s*cfm/i.test(i.s) && Math.abs(i.cy - a.cy) < 6 && i.x > a.x && (i.x < pg.w / 2) === (a.x < pg.w / 2)); if (v) out[a.x < pg.w / 2 ? 'exhaust' : 'supply'].push({ area: a.s, cfm: n(v.s) }); });
  return out.make || out.model || out.exhaust.length ? out : null;
}
export function readHeatLoss(pages) {
  const all = pages.flatMap(p => lines(p).map(l => l.s)); if (!/Heat Loss/i.test(all.join(' '))) return null;
  const tot = all.filter(s => /^TOTAL BUILDING/i.test(s)).map(s => (s.match(/[\d,]+/g) || []).map(x => +x.replace(/,/g, '')));
  return tot.length ? { loss: tot[0][tot[0].length - 1] || null, sensible: tot[1] ? tot[1][tot[1].length - 2] : null, gain: tot[1] ? tot[1][tot[1].length - 1] : null } : null;
}
// what kind of document is this? (so a file dropped in the wrong slot still lands right)
export function sniff(pages) { const s = pages.slice(0, 2).map(p => p.items.map(i => i.s).join(' ')).join(' '); return /DUCT SIZING PROGRAM/i.test(s) ? 'duct' : /CFM Distribution Worksheet/i.test(s) ? 'cfm' : /HRV\s*[\u2013-]\s*SYSTEM DESIGN CHECKLIST/i.test(s) ? 'hrv' : /Heat Loss & Heat Gain Calculator/i.test(s) ? 'loss' : ''; }

// ---------- merge what was read into a project ----------
// P.reads = { blueprint, duct, cfm, hrv, loss }. Fills blanks; never overwrites something typed in. Returns the list of cross-check findings.
export const newUnit = (tag, type) => ({ id: uid(), tag, type: type || (isHrv(tag) ? 'hrv' : 'ah'), sheet: {}, terminals: [], basis: 'scaled', rounds: 1 });
export const newTerm = (kind, code) => ({ id: uid(), kind, code: code || '', size: '', ak: '', design: '', area: '', room: '', r: [], temp: '' });
// grille symbol for each label: nearest small same-colour circle/square on the drawing (the label itself is often drawn in the next room)
export function placeGrilles(b, pages) {
  const at = (t) => ({ x: t.box.x + t.box.w / 2, y: t.box.y + t.box.h / 2 }); b.terminals.forEach(t => { if (t.box) t.pos = at(t); });
  pages.forEach((pg, p) => { const big = Math.max(pg.w, pg.h), text = pg.items.map(i => ({ x: i.x + i.w / 2, y: i.y + i.h / 2 })); const S = (pg.shapes || []).filter(s => Math.max(s.w, s.h) < big * 0.045 && !text.some(q => Math.abs(q.x - s.x) < s.w / 2 && Math.abs(q.y - s.y) < s.h / 2)); const pairs = [];
    b.terminals.forEach(t => { if (!t.box || t.box.p !== p || t.hue == null) return; S.forEach(s => { const h = hue(s.color); if (h == null || hueGap(h, t.hue) > 28) return; const d = Math.hypot(t.pos.x * pg.w - s.x, t.pos.y * pg.h - s.y); if (d < big * 0.1) pairs.push([d, t, s]); }); });
    const T = new Set(), U = new Set(); pairs.sort((x, y) => x[0] - y[0]).forEach(([, t, s]) => { if (T.has(t) || U.has(s)) return; T.add(t); U.add(s); t.pos = { x: s.x / pg.w, y: s.y / pg.h }; }); });
}
// for every HRV grille: each supply register on the same page, how far away it is and how many walls are between (null = walls could not be read)
export function sightLines(b, pages, walls) {
  b.terminals.forEach(t => { if (!t.pos || !b.units[t.unit] || !isHrv(b.units[t.unit].tag)) return; t.near = b.terminals.map((s, i) => { if (s.kind !== 'S' || !s.pos || s.box.p !== t.box.p || isHrv(b.units[s.unit].tag)) return null; const pg = pages[t.box.p], w = walls[t.box.p]; return { i, d: Math.hypot((s.pos.x - t.pos.x) * pg.w, (s.pos.y - t.pos.y) * pg.h) / pg.w, w: w && w.ok ? w.between(t.pos.x, t.pos.y, s.pos.x, s.pos.y) : null }; }).filter(Boolean).sort((x, y) => x.d - y.d); });
}
// SOURCE OF TRUTH (Calvin 2026-12-22): duct sizing sheet / HRV checklist > drawing, for room, size and CFM. The drawing is the check. With no checklist the drawing is used as is.
// On a terminal: src = what the checklist says, dw = what the drawing says, lock = { area|size|design: true } when Calvin typed it (typed always wins).
const F3 = ['area', 'size', 'design']; const locked = (t, k) => !!(t.lock && t.lock[k]);
const own = (t, k, v) => { if (v == null || v === '') return; (t.src = t.src || {})[k] = String(v); if (!locked(t, k)) t[k] = String(v); };
const differ = (k, a, b) => (a == null || a === '' || b == null || b === '' ? false : k === 'design' ? n(a) !== n(b) : k === 'area' ? !matchRoom(a, [{ id: 'x', name: b }]) : String(a).replace(/\s/g, '').toLowerCase() !== String(b).replace(/\s/g, '').toLowerCase());
const say = (k, v) => (k === 'design' ? `${v} CFM` : v);
// lines shown under a terminal when the sources disagree
export function sourceNotes(t, u) { const nm = u.type === 'hrv' ? 'HRV checklist' : 'Duct sizing'; return F3.map(k => { const c = (t.src || {})[k], d = (t.dw || {})[k]; if (locked(t, k) && differ(k, t[k], c)) return { k, use: true, m: `You typed ${say(k, t[k])}. ${nm} says ${say(k, c)}.` }; if (!locked(t, k) && differ(k, d, c)) return { k, m: `Drawing says ${say(k, d)}. Using ${say(k, c)} from the ${nm === 'Duct sizing' ? 'duct sizing sheet' : nm}.` }; return null; }).filter(Boolean); }
// HRV grille rooms: 1) checklist slot where only one grille fits, 2) checklist room that has a supply register in the same room as the grille, 3) no checklist: the room of the supply register it shares a room with.
function hrvRooms(P, hrv) {
  const ah = P.units.filter(u => u.type === 'ah'), hv = P.units.filter(u => u.type === 'hrv'); const sup = new Map(ah.flatMap(u => u.terminals.filter(t => t.kind === 'S').map(t => [t.id, t])));
  hv.forEach(u => {
    u.terminals.forEach(t => { delete t.areaNote; if (t.areaGuess) { if (!locked(t, 'area')) t.area = ''; delete t.areaGuess; } });
    const near = (t) => (t.near || []).map(q => ({ ...q, s: sup.get(q.id) })).filter(q => q.s && q.s.area), same = (t) => near(t).filter(q => !q.w); const drawn = (t) => N0((t.dw || {}).design || t.design);
    const guess = (t, area, why) => { if (locked(t, 'area') || t.area) return; t.area = area; t.areaGuess = true; t.areaNote = why; };
    if (hrv && hv.length === 1) {
      const fixZ = (t, z, why) => { if (!locked(t, 'area')) { t.area = ''; t.areaGuess = true; if (why) t.areaNote = why; } own(t, 'area', z.area); own(t, 'design', z.cfm); };
      // a grille Calvin added himself that isn't on the checklist (e.g. HRV supply to the fan coil) doesn't take up a checklist slot
      const pool = (k, Z) => { const L = u.terminals.filter(t => (k === 'S' ? supSide(u, t) : t.kind === k)); const drew = L.some(t => t.dw); return L.length > Z.length ? L.filter(t => (!drew || t.dw || (locked(t, 'area') && t.area)) && !(locked(t, 'area') && !Z.some(z => matchRoom(z.area, [{ id: 'x', name: t.area }])))) : L; };
      const S = pool('S', hrv.supply); if (S.length === 1 && hrv.supply.length === 1) fixZ(S[0], hrv.supply[0]);
      let Z = [...hrv.exhaust], E = pool('E', Z); const even = E.length === Z.length, te = sum(E, drawn), tz = sum(Z, z => z.cfm); const fix = (t, z, why) => { fixZ(t, z, why); E = E.filter(x => x !== t); Z = Z.filter(x => x !== z); };
      E.filter(t => t.area).forEach(t => { const z = Z.find(z => matchRoom(z.area, [{ id: 'x', name: t.area }])); if (z) fix(t, z); });
      if (even && te && tz) for (const z of [...Z]) { const m = E.filter(t => Math.abs(drawn(t) / te - z.cfm / tz) < 0.02); if (m.length === 1 && Z.filter(q => q.cfm === z.cfm).length === 1) fix(m[0], z); }
      const pairs = []; E.forEach(t => same(t).forEach(q => Z.forEach(z => { if (matchRoom(z.area, [{ id: 'x', name: q.s.area }])) pairs.push([q.d, t, z, q]); })));
      pairs.sort((x, y) => x[0] - y[0]).forEach(([, t, z, q]) => { if (E.includes(t) && Z.includes(z)) fix(t, z, seen(q)); }); if (even && E.length === 1 && Z.length === 1) fix(E[0], Z[0], 'The only checklist room left. Check it.');
    }
    u.terminals.filter(t => !t.area && !locked(t, 'area')).forEach(t => { const c = same(t); if (!c.length) { if (near(t).length && t.near.every(q => q.w)) t.areaNote = 'No supply register in this room. Type the room in.'; return; }
      const x = c[0], o = c.find(q => q.s.area !== x.s.area && q.d < x.d * 1.6), R = o && x.s.room && x.s.room === o.s.room && (P.rooms || []).find(r => r.id === x.s.room); guess(t, R ? R.name : x.s.area, seen(x)); });
  });
}
const seen = (q) => (q.w === 0 ? `Same room as supply ${q.s.code} on the drawing.` : `Nearest supply is ${q.s.code}. Check it.`);
// Calvin 2026-12-22: list stays grouped supply, return, exhaust, fresh air, then by number (S2 before S10), then by room
const cmp = (a, b) => (!a - !b) || String(a).localeCompare(String(b), 'en', { numeric: true, sensitivity: 'base' });
export const order = (u) => { const o = { S: 0, R: 1, E: 2, F: 3 }; u.terminals.sort((a, b) => o[a.kind] - o[b.kind] || cmp((a.code || '').trim(), (b.code || '').trim()) || cmp(a.area || '', b.area || '')); return u; };
export function fillFromReads(P) {
  const { duct, cfm, hrv } = P.reads || {}; const set = (o, k, v) => { if ((o[k] == null || o[k] === '') && v != null && v !== '') o[k] = v; }; const skip = P.skip || [], no = P.noAuto || {};
  if (cfm) { P.rooms = P.rooms && P.rooms.length ? P.rooms : cfm.rooms.map(r => ({ id: r.id, name: r.name, heat: r.heat, cool: r.cool, larger: r.larger })); }
  // back to what the drawing says, then the checklists go on top
  P.units.forEach(u => u.terminals.forEach(t => { delete t.src; if (t.dw) F3.forEach(k => { if (!locked(t, k)) t[k] = t.dw[k] || ''; }); }));
  // no drawing: build the unit from the checklist
  if (duct && !no.ah && !P.units.some(u => u.type === 'ah')) P.units.push({ ...newUnit('AHU', 'ah'), auto: true });
  if (hrv && hrv.exhaust.length && !no.hrv && !P.units.some(u => u.type === 'hrv')) P.units.push({ ...newUnit('HRV', 'hrv'), auto: true });
  const ah = P.units.filter(u => u.type === 'ah'), hv = P.units.filter(u => u.type === 'hrv');
  const put = (d, kind, size) => { let c = ah.flatMap(u => u.terminals.filter(t => t.code === d.code && t.kind === kind)); if (!c.length && ah.length === 1 && !skip.includes(d.code)) { const t = { ...newTerm(kind, d.code), auto: true }; ah[0].terminals.push(t); order(ah[0]); c = [t]; } if (c.length !== 1) return; own(c[0], 'area', d.area); own(c[0], 'size', size); own(c[0], 'design', d.cfm); };
  if (duct) { duct.runs.filter(d => d.code[0] === 'S').forEach(d => put(d, 'S', d.size)); duct.returns.forEach(d => put(d, 'R', d.grille)); }
  if (hrv && hv.length === 1 && hv[0].auto && !hv[0].terminals.length) [['E', hrv.exhaust], ['S', hrv.supply]].forEach(([k, l]) => l.forEach((z, i) => hv[0].terminals.push({ ...newTerm(k, k + (i + 1)), auto: true, area: z.area, design: String(z.cfm) })));
  const sys = (cfm && (cfm.heatCfm || cfm.coolCfm)) || (duct && duct.cfm); if (ah.length === 1) { set(ah[0], 'sysCfm', sys); set(ah[0].sheet, 'fan_des', sys); }
  if (hrv && hv.length === 1) { const s = hv[0].sheet; set(s, 'make', hrv.make); set(s, 'model', hrv.model); set(s, 'fan_des', hrv.cfm); set(s, 'esp_des', hrv.esp); }
  ah.forEach(u => u.terminals.forEach(t => { t.room = t.kind === 'S' ? matchRoom(t.area, P.rooms) : ''; }));
  hrvRooms(P, hrv);
  // checklist taken out again: drop what only it had added
  P.units.forEach(u => { u.terminals = u.terminals.filter(t => !t.auto || t.src || t.lock || (t.r || []).some(v => n(v) != null)); order(u); syncAir(u); });
}
export function crossCheck(P) {
  const { duct, cfm, hrv } = P.reads || {}, F = []; const ok = (m) => F.push({ ok: true, m }), bad = (m) => F.push({ ok: false, m }); const ah = P.units.filter(u => u.type === 'ah'), hv = P.units.filter(u => u.type === 'hrv');
  if (P.units.some(u => u.terminals.some(t => t.read && t.area && !(t.src || {}).area && !locked(t, 'area')))) bad('Room names were read off the drawing as a picture. Look them over, or add the duct sizing sheet.');
  if (duct && ah.length) { let good = 0; const all = ah.flatMap(u => u.terminals), drawn = all.some(t => t.dw); const runs = duct.runs.filter(d => d.code[0] === 'S').map(d => [d, 'S', d.size]).concat(duct.returns.map(d => [d, 'R', d.grille]));
    runs.forEach(([d, kind, size]) => { const c = all.filter(t => t.code === d.code && t.kind === kind); if (!c.length) return bad(`${d.code} (${d.area}, ${d.cfm} CFM) is on the duct sizing sheet but you removed it here.`); if (c.length > 1) return bad(`${d.code} is on two units, so the duct sizing sheet can't be matched to it.`); const t = c[0]; if (!drawn) return; if (!t.dw) return bad(`${d.code} (${d.area}) is on the duct sizing sheet but not on the drawing. Added it.`);
      const e = [['size', size], ['design', d.cfm], ['area', d.area]].filter(([k, v]) => differ(k, t.dw[k], v)); if (e.length) bad(`${d.code}: drawing says ${e.map(([k]) => say(k, t.dw[k])).join(', ')}. Using ${e.map(([k, v]) => say(k, v)).join(', ')} from duct sizing.`); else good++; });
    all.filter(t => t.kind === 'S' && t.dw && !duct.runs.some(d => d.code === t.code)).forEach(t => bad(`${t.code} is on the drawing but not on the duct sizing sheet.`));
    if (!drawn) ok(`${runs.length} terminals taken from the duct sizing sheet. No drawing to check them against.`); else if (good) ok(`${good} of ${runs.length} terminals on the drawing match the duct sizing sheet.`); }
  if (cfm && ah.length === 1) { const S = ah[0].terminals.filter(t => t.kind === 'S'); let good = 0; (P.rooms || []).forEach(r => { const g = S.filter(t => t.room === r.id), s = sum(g, t => t.design); if (!g.length) bad(`${r.name}: no terminal linked to this room.`); else if (Math.abs(s - r.larger) > 1) bad(`${r.name}: terminals add to ${s} CFM, worksheet says ${r.larger}.`); else good++; }); if (good) ok(`${good} of ${P.rooms.length} rooms add up to the CFM worksheet.`); }
  if (hrv && hv.length === 1) { const u = hv[0], T = u.terminals, drawn = T.some(t => t.dw); [['E', 'exhaust'], ['S', 'supply']].forEach(([k, w]) => { const L = T.filter(t => (k === 'S' ? supSide(u, t) : t.kind === k) && t.src && t.dw); if (!L.length) return; const d = sum(L, t => t.dw.design), c = sum(L, t => t.src.design); if (Math.abs(d - c) > 1) bad(`${u.tag} ${w}: ${d} CFM on the drawing, ${c} on the HRV checklist. Using the checklist.`); else ok(`${u.tag} ${w} matches the HRV checklist, ${c} CFM.`); });
    hrv.exhaust.filter(z => !T.some(t => t.src && t.src.area === z.area && t.kind === 'E')).forEach(z => bad(`${z.area} (${z.cfm} CFM exhaust) is on the HRV checklist but no grille is matched to it.`)); if (drawn) T.filter(t => t.kind === 'E' && !t.src && !locked(t, 'area')).forEach(t => bad(`${t.code} isn't matched to a room on the HRV checklist.`));
    const e = sum(T.filter(t => t.kind === 'E'), t => t.design); if (hrv.required && e && e < hrv.required) bad(`${u.tag}: ${e} CFM exhaust is under the ${hrv.required} CFM required.`); }
  hv.forEach(u => { const T = u.terminals, s = sum(T.filter(t => supSide(u, t)), t => t.design), e = sum(T.filter(t => t.kind === 'E'), t => t.design); if (T.filter(t => supSide(u, t)).length > 1 && s && e) { if (Math.abs(s - e) > e * 0.1) bad(`${u.tag}: supply adds to ${s} CFM and exhaust to ${e}. They should be within 10% of each other.`); else ok(`${u.tag}: supply ${s} CFM and exhaust ${e} CFM are balanced on paper.`); } });
  return F;
}
export function summary(P) {
  const w = (k, c) => ({ S: 'supply', R: 'return', E: 'exhaust', F: 'fresh air' }[k]) + (c === 1 ? ' terminal' : ' terminals');
  return P.units.map(u => ({ u, lines: Object.keys(KINDS).map(k => { const T = secOf(u, k); if (!T.length) return null; const g = {}; T.forEach(t => { const z = t.size || 'no size'; (g[z] = g[z] || []).push(t); }); return { k, count: T.length, total: sum(T, t => t.design), text: `${T.length} ${w(k, T.length)}, ${sum(T, t => t.design)} CFM`, sizes: Object.entries(g).sort((a, b) => parseFloat(b[0]) - parseFloat(a[0])).map(([z, l]) => `${l.length} × ${z}`).join(', ') }; }).filter(Boolean) }));
}
