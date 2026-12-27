// Homestar HQ - marketing maths (v1 2026-12-27, Calvin). No screen code here, so it can be tested on its own.
// Leads, estimates, jobs and their lead source: Housecall Pro, read every hour into board/pipe_feed. Sold dollars and marketing spend: board/mk_sources, written when a month is closed.
// SOLD follows the final rule (2026-12-24): job total before GST, dated when the job was created, CleanBC rebate added back, claim jobs left out.
export const STREAMS = [
  ['web', 'Website and SEO', ['website', 'lead form', 'contact form', 'online search', 'online estimator', 'seo']],
  ['google', 'Google profile and ads', ['google', 'google local services', 'google business profile', 'google ads']],
  ['family', 'Referrals: friends and family', ['friends or family', 'referral']],
  ['trade', 'Referrals: trades and partners', ['new leaf electric', 'sunset plumbing', 'kelsey savage', 'avalanche heat pumps', 'steadfast electric']],
  ['social', 'Social media', ['instagram', 'facebook', 'tiktok', 'reddit', 'social media', 'meta ads', 'facebook ads']],
  ['door', 'Door-to-door', ['door to door', 'door-to-door', 'door knocking']],
  ['hanger', 'Door hangers', ['door hanger', 'door hangers']],
  ['sign', 'Lawn signs', ['lawn sign', 'lawn signs', 'yard sign']],
  ['van', 'Van', ['local van', 'van']],
  ['cold', 'Cold outreach', ['cold outreach']],
];
const clean = (s) => String(s || '').trim();
export const streamOf = (s) => { const k = clean(s).toLowerCase(); if (!k || k === 'unknown') return 'none'; const h = STREAMS.find(x => x[2].includes(k)); return h ? h[0] : 'other'; };
export const monOf = (t) => new Date(Date.parse(t) - 7 * 36e5).toISOString().slice(0, 7);   // B.C. = UTC-7 all year
const base = (n) => String(n || '').split('-')[0];
export function prepare(feed, doc) {
  const ok = (k) => (feed && feed[k] && feed[k].ok !== false && Array.isArray(feed[k].rows)) ? feed[k].rows : null, J = ok('jobs'), E = ok('est'), L = ok('leads'), claim = new Set((doc && doc.claim_customers) || []), real = (J || []).filter(j => !claim.has(j.customer_id));
  const byNo = new Map(real.map(j => [String(j.job_no), j]));
  // everything else the same customer is filed under, to suggest a source where a job has none
  const hint = new Map(), add = (c, s) => { s = clean(s); if (!c || !s) return; if (!hint.has(c)) hint.set(c, new Set()); hint.get(c).add(s); };
  real.forEach(j => add(j.customer_id, j.src)); (E || []).forEach(e => add(e.customer_id, e.src)); (L || []).forEach(l => add(l.customer_id, l.source));
  const nm = (j) => j ? [j.first, j.last].filter(Boolean).join(' ').trim() || j.company || '' : '', mk = (o, j) => ({ ...o, name: nm(j) || o.name || '', src: clean(j && j.src) || (o.src === 'Unknown' ? '' : clean(o.src)), id: (j && j.job_id) || '', hint: j && hint.has(j.customer_id) ? [...hint.get(j.customer_id)] : [] });
  const closed = ((doc && doc.jobs) || []).map(x => mk({ no: x.job, name: x.name, m: String(x.date).slice(0, 7), sold: +x.sold, src: x.src }, byNo.get(String(x.job).split('+')[0])));
  // the open month: one line per job number, dated to its first piece, $0 jobs left out. No dollars until the month is closed.
  const through = String((doc && doc.through) || '').slice(0, 7), first = new Map(); real.filter(j => j.total > 0).forEach(j => { const b = base(j.job_no), p = first.get(b); if (!p || j.created_at < p.created_at) first.set(b, j); });
  const live = [...first.entries()].map(([b, j]) => ({ b, j, m: monOf(j.created_at) })).filter(x => x.m > through).map(x => mk({ no: x.b, m: x.m, sold: null, src: '' }, x.j));
  // new customer = the month of their first job above $0 in Housecall Pro
  const cust = new Map(); real.filter(j => j.total > 0).forEach(j => { const p = cust.get(j.customer_id); if (!p || j.created_at < p.created_at) cust.set(j.customer_id, j); });
  return { ready: !!(J && E && L), at: feed && feed.at, through, jobs: closed.concat(live), leads: (L || []).map(l => ({ m: monOf(l.created_at), src: clean(l.source) })), est: (E || []).map(e => ({ m: monOf(e.created_at), src: clean(e.src) })), fresh: [...cust.values()].map(j => ({ m: monOf(j.created_at), src: clean(j.src) })), spend: ((doc && doc.spend) || []).map(s => ({ ...s, amt: +s.amt })) };
}
// months = ['2026-06', …]; closed = every month in it is closed, so sold dollars and spend are final
export function tally(D, months) {
  const S = new Set(months), inP = (a) => a.filter(x => S.has(x.m)), jobs = inP(D.jobs), leads = inP(D.leads), est = inP(D.est), fresh = inP(D.fresh), spendRows = inP(D.spend), closed = months.length > 0 && months.every(m => m <= D.through);
  const sum = (a, k) => a.reduce((t, x) => t + (+x[k] || 0), 0), sold = closed ? sum(jobs, 'sold') : null, spend = closed ? sum(spendRows, 'amt') : null, known = jobs.filter(j => j.src);
  const row = (id, name) => { const f = (a) => a.filter(x => streamOf(x.src) === id), j = f(jobs), names = new Map(); const put = (a, k) => a.forEach(x => { const n = x.src || 'No source recorded'; if (!names.has(n)) names.set(n, { name: n, leads: 0, est: 0, jobs: 0, fresh: 0, sold: 0 }); const o = names.get(n); o[k]++; if (k === 'jobs') o.sold += x.sold || 0; }); put(f(leads), 'leads'); put(f(est), 'est'); put(j, 'jobs'); put(f(fresh), 'fresh');
    const sp = spendRows.filter(x => x.stream === id); return { id, name, leads: f(leads).length, est: f(est).length, jobs: j.length, fresh: f(fresh).length, sold: closed ? sum(j, 'sold') : null, spend: closed ? sum(sp, 'amt') : null, parts: [...names.values()].sort((a, b) => b.sold - a.sold || b.jobs - a.jobs || b.leads - a.leads) }; };
  const rows = STREAMS.map(s => row(s[0], s[1])); const o = row('other', 'Other'); if (o.leads || o.est || o.jobs) rows.push(o); rows.sort((a, b) => (b.sold || 0) - (a.sold || 0) || b.jobs - a.jobs || b.leads - a.leads || b.est - a.est);
  return { closed, sold, spend, spendRows, jobs: jobs.length, leads: leads.length, est: est.length, fresh: fresh.length, rows, none: row('none', 'No source recorded'), missing: jobs.filter(j => !j.src).sort((a, b) => (b.sold || 0) - (a.sold || 0)), knownJobs: known.length, knownSold: closed ? sum(known, 'sold') : null, cac: spend && fresh.length ? spend / fresh.length : null, cpl: spend && leads.length ? spend / leads.length : null, cpj: spend && jobs.length ? spend / jobs.length : null };
}
