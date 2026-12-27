// Homestar HQ - KPI maths in one place (v1 2026-12-27), so the KPIs tab, Sales > All and Business Development always show the same number. Moved unchanged out of kpinew.js; same maths as kpi.js (Classic).
export const TARGETS = { all: { net: .18, close: .45 }, installation: { gross: .42, net: .12, close: .45 }, service: { gross: .55, net: .18, close: .45 }, maintenance: { gross: .65, net: .25 } };
export function kpiCalc(projects, estimates, financials, wip) {
 const out = [];
 for (const period of [...new Set(financials.map(f => f.period))]) {
  const all = financials.find(f => f.period === period && f.dept === 'all'); if (!all) continue;
  const start = all.date_from, end = all.date_to;
  for (const dept of ['all', 'installation', 'service', 'maintenance']) {
   const f = financials.find(x => x.period === period && x.dept === dept) || {};
   const pj = projects.filter(p => p.completed >= start && p.completed <= end && Number(p.gross) > 0 && (dept === 'all' || p.dept === dept));
   const gross = pj.reduce((s, p) => s + Number(p.gross), 0);
   const es = estimates.filter(e => e.created >= start && e.created <= end && (dept === 'all' || e.dept === dept));
   const won = es.filter(e => e.result === 'won').length, lost = es.filter(e => String(e.result).startsWith('lost')).length;
   const days = (Date.parse(end) - Date.parse(start)) / 864e5 + 1;
   out.push({ key: dept + '/' + period, dept, period, revenue: f.income,
    gross_pct: (() => { const jp = projects.filter(p => p.completed >= start && p.completed <= end && (dept === 'all' || p.dept === dept)); const ww = (wip || []).filter(w => w.as_of >= start && w.as_of <= end && (dept === 'all' || w.dept === dept)); let rv = 0, cs = 0; jp.forEach(p => { rv += Number(p.gross); cs += Math.round(Number(p.materials) / 1.05 * 100) / 100 + Math.round(Number(p.other_cost) / 1.05 * 100) / 100 + Number(p.labour); }); ww.forEach(w => { rv += Number(w.billed_to_date); cs += Number(w.cost_to_date); }); return rv ? (rv - cs) / rv : null; })(),
    books_gross_pct: f.income ? (f.gross_adj != null ? f.gross_adj : f.gross) / f.income : null,
    net_pct: (() => { const nf = x => x == null || x.net == null && x.net_adj == null ? null : Number(x.net_adj != null ? x.net_adj : x.net); if (!f.income) return null; if (dept === 'all') return nf(f) / f.income; const adm = financials.find(x => x.period === period && x.dept === 'administration'), ns = financials.find(x => x.period === period && x.dept === 'not_specified'); const zero = financials.filter(x => x.period === period && ['installation', 'service', 'maintenance'].includes(x.dept) && !x.income).reduce((s, x) => s + (nf(x) || 0), 0); const pool = (nf(adm) || 0) + (nf(ns) || 0) + zero; return (nf(f) + pool * f.income / all.income) / f.income; })(),
    avg_ticket: pj.length ? gross / pj.length : null, jobs: pj.length, won, opps: won + lost, pending: es.filter(e => e.result === 'pending').length,
    close_pct: won + lost ? won / (won + lost) : null, agreements: 0, annual_pace: period === 'ytd' && f.income != null ? f.income / days * 365 : null, start, end });
  }
 }
 return out;
}
