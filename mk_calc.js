// Homestar HQ - marketing maths (v4 2026-12-27, Calvin: "if that first job has been within our fiscal year, they are a lead that was won"; v3 same day: "cost per lead, we want it to be accurate"). No screen code here, so it can be tested on its own.
// Leads, estimates, jobs and their lead source: Housecall Pro, read every hour into board/pipe_feed. Sold dollars and marketing spend: board/mk_sources, written when a month is closed.
// SOLD follows the final rule (2026-12-24): job total before GST, dated when the job was created, CleanBC rebate added back, claim jobs left out.
// LEAD = one new person or household, counted once, in the month their customer profile was made in Housecall Pro. The Leads list there holds only about half of them, because most were entered straight as customers.
//   Left out: a profile that shares an address, email or phone with an older one (dup), nameless phone-number profiles, and the ids in mk_sources.not_leads (suppliers, partners, spam, tests). mk_sources.not_dup = ids that only look like a repeat (a homeowner whose address a builder was filed under).
//   A lead whose profile was deleted later still counts, from the Leads list.
//   WON LEADS (Calvin 2026-12-27): somebody whose profile is older than June 1 but whose FIRST job is inside this fiscal year counts too, in the month of that first job. Profiles tagged Repeat Customer and never New customer stay out: they were customers before Housecall Pro.
// NEW CUSTOMER = first job above $0 in the period, and not one of those repeat customers from the old system (profile from before OLD_BEFORE) or a not_leads id.
export const LEADS_FROM = '2026-06', OLD_BEFORE = '2025-09-01';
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
  const ok = (k) => (feed && feed[k] && feed[k].ok !== false && Array.isArray(feed[k].rows)) ? feed[k].rows : null, own = new Set((doc && doc.not_dup) || []), J = ok('jobs'), E = ok('est'), L = ok('leads'), U = (ok('cust') || []).map(c => own.has(c.id) ? { ...c, dup: '' } : c), skip = new Set((doc && doc.not_leads) || []), claim = new Set((doc && doc.claim_customers) || []), real = (J || []).filter(j => !claim.has(j.customer_id));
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
  const by = new Map(U.map(c => [c.id, c])), srcOf = (id, s) => clean(s) || (hint.has(id) ? [...hint.get(id)][0] : ''), key = (s) => clean(s).toLowerCase().replace(/[^a-z0-9]/g, ''), names = new Set(U.map(c => key(c.name)));
  const people = U.filter(c => !c.dup && !skip.has(c.id) && /\p{L}/u.test(c.name || '') && monOf(c.created_at) >= LEADS_FROM).map(c => ({ id: c.id, name: c.name, m: monOf(c.created_at), src: srcOf(c.id, c.src) }));
  const lost = (L || []).filter(l => !l.customer_id && !l.same && l.display && !skip.has(l.lead) && !names.has(key(l.display)) && monOf(l.created_at) >= LEADS_FROM).map(l => ({ id: l.lead, name: l.display, m: monOf(l.created_at), src: clean(l.source) }));
  const T = new Map(); real.forEach(j => { const t = T.get(j.customer_id) || { n: 0, r: 0 }; (j.tags || []).forEach(x => { if (/^new customer$/i.test(x)) t.n = 1; if (/^repeat customer$/i.test(x)) t.r = 1; }); T.set(j.customer_id, t); });
  const repeat = (id) => { const t = T.get(id); return !!t && !!t.r && !t.n; }, one = new Map(); real.filter(j => !/cancel/i.test(j.work_status || '')).forEach(j => { const p = one.get(j.customer_id); if (!p || j.created_at < p.created_at) one.set(j.customer_id, j); });
  const won = U.filter(c => !c.dup && !skip.has(c.id) && monOf(c.created_at) < LEADS_FROM && one.has(c.id) && monOf(one.get(c.id).created_at) >= LEADS_FROM && !repeat(c.id)).map(c => ({ id: c.id, name: c.name, m: monOf(one.get(c.id).created_at), src: srcOf(c.id, c.src), won: true }));
  const old = (id) => { const c = by.get(id); return !!c && (c.created_at < OLD_BEFORE || (!!c.dup && (by.get(c.dup) || {}).created_at < OLD_BEFORE)); };
  return { ready: !!(J && E && L && U.length), at: feed && feed.at, through, jobs: closed.concat(live), leads: people.concat(lost, won), est: (E || []).map(e => ({ m: monOf(e.created_at), src: clean(e.src) })), fresh: [...cust.values()].filter(j => !(old(j.customer_id) && repeat(j.customer_id)) && !skip.has(j.customer_id)).map(j => ({ id: j.customer_id, m: monOf(j.created_at), src: clean(j.src) })), spend: ((doc && doc.spend) || []).map(s => ({ ...s, amt: +s.amt })) };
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
