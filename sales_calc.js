// Homestar HQ - sales plan maths (v1 2026-12-24, Calvin). Same formulas as the Breakthrough Academy Master Business Plan, 'SP' tabs:
//   $ booked = year goal x month %  ·  jobs = $ / average job  ·  estimates = jobs / sales ratio  ·  leads = estimates / lead conversion
export const DEPTS = [['installation', 'Installation'], ['service', 'Service'], ['maintenance', 'Maintenance']];
export const KEYS = ['leads', 'estimates', 'jobs', 'booked'];
export const months = (fy) => Array.from({ length: 12 }, (_, i) => { const y = +fy - 1 + (i > 6 ? 1 : 0), m = ((5 + i) % 12) + 1; return `${y}-${String(m).padStart(2, '0')}-01`; });
const zero = () => ({ leads: 0, estimates: 0, jobs: 0, booked: 0, revenue: 0 });
export const from$ = (d, p) => { const jobs = p.avg > 0 ? d / p.avg : 0, estimates = p.ratio > 0 ? jobs / p.ratio : 0, leads = p.lead > 0 ? estimates / p.lead : 0; return { leads, estimates, jobs, booked: d }; };
export function calc(fy, data, rows, dept) { const M = months(fy), ds = dept === 'all' ? DEPTS.map(d => d[0]) : [dept];
  const act = {}; let last = -1; rows.forEach(r => { const i = M.indexOf(String(r.month).slice(0, 10)); if (i < 0) return; last = Math.max(last, i); const a = act[i] = act[i] || {}; a[r.dept] = r; });
  const out = M.map((m, i) => { const plan = zero(), need = zero(), a = zero(); ds.forEach(d => { const p = data.sales[d] || { goal: 0 }, sp = (data.salesPct[d] || []), rp = (data.revPct[d] || []);
      const b = from$((p.goal || 0) * (sp[i] || 0) / 100, p); KEYS.forEach(k => plan[k] += b[k]); plan.revenue += (data.revenue[d] || 0) * (rp[i] || 0) / 100;
      // catch-up: what is left of the goal, spread over the months still open, same month weights
      if (i > last) { const left = (tot, key) => { let done = 0; for (let j = 0; j <= last; j++) done += +((act[j] || {})[d] || {})[key] || 0; return Math.max(0, tot - done); }; const w = (arr) => { let s = 0; for (let j = last + 1; j < 12; j++) s += arr[j] || 0; return s ? (arr[i] || 0) / s : 0; };
        const n = from$(left(p.goal || 0, 'booked') * w(sp), p); KEYS.forEach(k => need[k] += n[k]); need.revenue += left(data.revenue[d] || 0, 'revenue') * w(rp); }
      const x = (act[i] || {})[d]; if (x) ['leads', 'estimates', 'jobs', 'booked', 'revenue'].forEach(k => a[k] += +x[k] || 0); });
    if (dept === 'all') { const o = data.revenue.other || 0; plan.revenue += o * ((data.revPct.installation || [])[i] || 0) / 100; }
    return { m, i, plan, need, act: i <= last ? a : null }; });
  const sum = (sel, n = 12) => { const t = zero(); out.slice(0, n).forEach(r => { const v = sel(r); if (v) Object.keys(t).forEach(k => t[k] += v[k]); }); return t; };
  return { rows: out, last, goal: sum(r => r.plan), planYtd: sum(r => r.plan, last + 1), ytd: sum(r => r.act), need: sum(r => r.need), left: 11 - last }; }
export const rates = (t) => ({ avg: t.jobs ? t.booked / t.jobs : 0, ratio: t.estimates ? t.jobs / t.estimates : 0, lead: t.leads ? t.estimates / t.leads : 0 });
export const light = (a, p) => !p ? '' : a >= p * 0.995 ? 'g' : a >= p * 0.85 ? 'o' : 'r';
