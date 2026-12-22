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
export const sysFor = (unit, kind) => (kind === 'F' ? null : kind === 'E' ? n(unit.sysCfmE) : n(unit.sysCfm));
// target CFM per terminal id. unit.basis: scaled (design x multiplier) | mid | heat | cool (room loads) | design (no change). rooms = [{ id, name, heat, cool, larger }]
export function targets(unit, rooms) {
  const out = {}, info = {};
  for (const kind of Object.keys(KINDS)) {
    const T = secOf(unit, kind); if (!T.length) continue;
    const design = sum(T, t => t.design), sys = sysFor(unit, kind), basis = unit.basis || 'scaled';
    let raw = new Map(T.map(t => [t.id, N0(t.design)])), used = basis;
    if (kind === 'S' && ['mid', 'heat', 'cool'].includes(basis)) {
      const byRoom = {}; T.forEach(t => { if (t.room) (byRoom[t.room] = byRoom[t.room] || []).push(t); });
      if (T.every(t => t.room && (rooms || []).some(r => r.id === t.room && n(r.heat) != null && n(r.cool) != null))) {
        for (const id in byRoom) { const r = rooms.find(x => x.id === id), g = byRoom[id], ds = sum(g, t => t.design); const want = basis === 'heat' ? N0(r.heat) : basis === 'cool' ? N0(r.cool) : (N0(r.heat) + N0(r.cool)) / 2; g.forEach(t => raw.set(t.id, ds ? want * N0(t.design) / ds : want / g.length)); }
      } else used = 'scaled';
    }
    const tot = [...raw.values()].reduce((a, b) => a + b, 0); const k = used === 'design' || !sys || !tot ? 1 : sys / tot;
    T.forEach(t => { out[t.id] = raw.get(t.id) * k; });
    info[kind] = { design, sys, k, used, fallback: used !== basis, total: tot * k };
  }
  return { t: out, info };
}
export const TOL = 10;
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
// Rooms for HRV grilles that are not named on the drawing (Calvin 2026-12-22): 1) the HRV checklist where only one grille fits, 2) the supply register in the same room on the drawing. Typed-in rooms are never touched; guesses are redone whenever something new is read.
function guessHrvRooms(P, hrv) {
  const ah = P.units.filter(u => u.type === 'ah'), hv = P.units.filter(u => u.type === 'hrv'); const sup = new Map(ah.flatMap(u => u.terminals.filter(t => t.kind === 'S').map(t => [t.id, t])));
  hv.forEach(u => {
    u.terminals.forEach(t => { if (t.areaGuess) { t.area = ''; delete t.areaGuess; delete t.areaNote; } });
    let L = u.terminals.filter(t => !t.area && !t.areaSet); const put = (t, area, why) => { if (t.area || t.areaSet) return; t.area = area; t.areaGuess = true; if (why) t.areaNote = why; L = L.filter(x => x !== t); };
    const near = (t) => (t.near || []).map(n => ({ ...n, s: sup.get(n.id) })).filter(n => n.s && n.s.area), same = (t) => near(t).filter(n => !n.w);
    if (hrv && hv.length === 1) {
      const S = L.filter(t => t.kind === 'S'); if (S.length === 1 && hrv.supply.length === 1) put(S[0], hrv.supply[0].area);
      // every grille takes its checklist slot, typed-in ones included, so editing one room never moves another
      let E = u.terminals.filter(t => t.kind === 'E'), Z = [...hrv.exhaust]; const typed = E.filter(t => t.area);
      if (E.length && E.length === Z.length) { const te = sum(E, t => t.design), tz = sum(Z, z => z.cfm); const fix = (t, z, why) => { put(t, z.area, why); E = E.filter(x => x !== t); Z = Z.filter(x => x !== z); };
        typed.forEach(t => { const z = Z.find(z => matchRoom(z.area, [{ id: 'x', name: t.area }])); if (z) fix(t, z); });
        if (te && tz) for (const z of [...Z]) { const m = E.filter(t => Math.abs(N0(t.design) / te - z.cfm / tz) < 0.02); if (m.length === 1 && Z.filter(q => q.cfm === z.cfm).length === 1) fix(m[0], z); }
        const pairs = []; E.forEach(t => same(t).forEach(n => Z.forEach(z => { if (matchRoom(z.area, [{ id: 'x', name: n.s.area }])) pairs.push([n.d, t, z, n]); })));
        pairs.sort((a, b) => a[0] - b[0]).forEach(([, t, z, n]) => { if (E.includes(t) && Z.includes(z)) fix(t, z, seen(n)); }); if (E.length === 1 && Z.length === 1) fix(E[0], Z[0], 'The only checklist room left. Check it.'); }
    }
    L.slice().forEach(t => { const c = same(t); if (!c.length) { if (near(t).length && t.near.every(n => n.w)) t.areaNote = 'No supply register in this room. Type the room in.'; else delete t.areaNote; return; }
      const a = c[0], o = c.find(n => n.s.area !== a.s.area && n.d < a.d * 1.6), R = o && a.s.room && a.s.room === o.s.room && (P.rooms || []).find(r => r.id === a.s.room); put(t, R ? R.name : a.s.area, seen(a)); });
  });
}
const seen = (n) => (n.w === 0 ? `Same room as supply ${n.s.code} on the drawing.` : `Nearest supply is ${n.s.code}. Check it.`);
export function fillFromReads(P) {
  const { duct, cfm, hrv } = P.reads || {}; const set = (o, k, v) => { if ((o[k] == null || o[k] === '') && v != null && v !== '') o[k] = v; };
  if (cfm) { P.rooms = P.rooms && P.rooms.length ? P.rooms : cfm.rooms.map(r => ({ id: r.id, name: r.name, heat: r.heat, cool: r.cool, larger: r.larger })); }
  const ah = P.units.filter(u => u.type === 'ah'), hv = P.units.filter(u => u.type === 'hrv');
  if (duct && ah.length) duct.runs.forEach(d => { const c = ah.flatMap(u => u.terminals.filter(t => t.code === d.code)); if (c.length === 1) { if (!c[0].areaSet) set(c[0], 'area', d.area); set(c[0], 'size', d.size); set(c[0], 'design', d.cfm); } });
  if (duct && ah.length === 1) duct.returns.forEach(d => { const t = ah[0].terminals.find(x => x.code === d.code); if (t) { if (!t.areaSet) set(t, 'area', d.area); set(t, 'size', d.grille); } });
  const sys = (cfm && (cfm.heatCfm || cfm.coolCfm)) || (duct && duct.cfm); if (ah.length === 1) { set(ah[0], 'sysCfm', sys); set(ah[0].sheet, 'fan_des', sys); }
  if (hrv && hv.length === 1) { const s = hv[0].sheet; set(s, 'make', hrv.make); set(s, 'model', hrv.model); set(s, 'fan_des', hrv.cfm); set(s, 'esp_des', hrv.esp); }
  (P.units || []).forEach(u => u.type === 'ah' && u.terminals.forEach(t => { if (!t.room && t.kind === 'S') t.room = matchRoom(t.area, P.rooms); }));
  guessHrvRooms(P, hrv);
}
export function crossCheck(P) {
  const { duct, cfm, hrv } = P.reads || {}, F = []; const ok = (m) => F.push({ ok: true, m }), bad = (m) => F.push({ ok: false, m }); const ah = P.units.filter(u => u.type === 'ah'), hv = P.units.filter(u => u.type === 'hrv');
  if (duct && ah.length) { let good = 0; const all = ah.flatMap(u => u.terminals.filter(t => t.kind === 'S'));
    duct.runs.forEach(d => { const t = all.filter(x => x.code === d.code); if (!t.length) return bad(`${d.code} (${d.area}, ${d.cfm} CFM) is on the duct sizing sheet but not in your terminals.`); if (t.length > 1) return; const e = []; if (n(t[0].design) !== d.cfm) e.push(`${t[0].design || 'no'} CFM here, ${d.cfm} on duct sizing`); if (d.size && t[0].size && t[0].size !== d.size) e.push(`${t[0].size} here, ${d.size} on duct sizing`); if (e.length) bad(`${d.code}: ${e.join('; ')}.`); else good++; });
    all.filter(t => !duct.runs.some(d => d.code === t.code)).forEach(t => bad(`${t.code} is in your terminals but not on the duct sizing sheet.`));
    if (good) ok(`${good} of ${duct.runs.length} supply runs match the duct sizing sheet (size and CFM).`);
    if (ah.length === 1) duct.returns.forEach(d => { const t = ah[0].terminals.find(x => x.code === d.code); if (t && n(t.design) !== d.cfm) bad(`${d.code}: ${t.design} CFM on the drawing, ${d.cfm} on duct sizing.`); }); }
  if (cfm && ah.length === 1) { const S = ah[0].terminals.filter(t => t.kind === 'S'); let good = 0; (P.rooms || []).forEach(r => { const g = S.filter(t => t.room === r.id), s = sum(g, t => t.design); if (!g.length) bad(`${r.name}: no terminal linked to this room.`); else if (Math.abs(s - r.larger) > 1) bad(`${r.name}: terminals add to ${s} CFM, worksheet says ${r.larger}.`); else good++; }); if (good) ok(`${good} of ${P.rooms.length} rooms add up to the CFM worksheet.`); }
  if (hrv && hv.length === 1) { const e = sum(hv[0].terminals.filter(t => t.kind === 'E'), t => t.design), x = sum(hrv.exhaust, t => t.cfm); if (e && x && Math.abs(e - x) > 1) bad(`${hv[0].tag}: exhaust adds to ${e} CFM on the drawing, ${x} CFM (max) on the HRV checklist. Balance at the speed your drawing is based on.`); if (hrv.required && e && e < hrv.required) bad(`${hv[0].tag}: ${e} CFM exhaust is under the ${hrv.required} CFM required.`); }
  return F;
}
export function summary(P) {
  const w = (k, c) => ({ S: 'supply', R: 'return', E: 'exhaust', F: 'fresh air' }[k]) + (c === 1 ? ' terminal' : ' terminals');
  return P.units.map(u => ({ u, lines: Object.keys(KINDS).map(k => { const T = secOf(u, k); if (!T.length) return null; const g = {}; T.forEach(t => { const z = t.size || 'no size'; (g[z] = g[z] || []).push(t); }); return { k, count: T.length, total: sum(T, t => t.design), text: `${T.length} ${w(k, T.length)}, ${sum(T, t => t.design)} CFM`, sizes: Object.entries(g).sort((a, b) => parseFloat(b[0]) - parseFloat(a[0])).map(([z, l]) => `${l.length} × ${z}`).join(', ') }; }).filter(Boolean) }));
}
