// Timesheets HCP extract (run in a pro.housecallpro.com tab). Input: window.__TS = {from:'YYYY-MM-DD', to:'YYYY-MM-DD', pros:{pro_uuid: person_id}, fix:{entryId:{start?,end?,note}}}
// Output: window.__TSOUT = [{id, person_id, work_date, job_no, customer, dept, start_t, end_t, note, flag}] ; returns a short summary.
(async () => {
  const T = window.__TS, tz = 'America/Vancouver';
  const get = async (u) => { const r = await fetch(u, { headers: { Accept: 'application/json' } }); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); };
  const loc = (iso) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso)).map(x => [x.type, x.value])); return { d: `${p.year}-${p.month}-${p.day}`, t: `${p.hour}:${p.minute}` }; };
  let jobs = []; for (let p = 1; p < 40; p++) { const j = await get('/alpha/jobs?page=' + p + '&page_size=100'); const d = j.data.data; if (!d || !d.length) break; jobs = jobs.concat(d); }
  const BU = { buu_7a62: 'I', buu_9f77: 'S', buu_ce1d: 'M' }, cust = {}, out = [], flags = [];
  const isStart = (t) => t === 'on_the_way' || t === 'job_time_started';
  const isEnd = (t) => /stop|finish|complete|pause/.test(t);
  for (const j of jobs) {
    for (const tr of (j.pro_time_trackers?.data || [])) {
      const person = T.pros[tr.pro_uuid]; if (!person) continue;
      const ev = (tr.time_tracking_history?.data || []).slice().sort((a, b) => a.timestamp < b.timestamp ? -1 : 1);
      const runs = []; let cur = null;
      for (const e of ev) {
        if (isStart(e.type)) { if (!cur) cur = { s: e.timestamp, omw: e.type === 'on_the_way' ? e.timestamp : null, st: e.type === 'job_time_started' ? e.timestamp : null, notes: [] }; else if (e.type === 'job_time_started' && !cur.st) cur.st = e.timestamp; }
        else if (isEnd(e.type) && cur) { cur.e = e.timestamp; runs.push(cur); cur = null; }
        if (e.note && cur) cur.notes.push(e.note); else if (e.note && runs.length) runs[runs.length - 1].notes.push(e.note);
      }
      if (cur) { cur.open = true; runs.push(cur); }
      runs.forEach((r, i) => {
        // RULE (Jacob 2026-12-30, Calvin OK): Jacob doesn't send On my way texts - Calvin does, and HCP starts the clock for everyone on the job.
        // For Jacob only, time starts at "Time started"; On my way is ignored (his drive comes from the map on the timesheet).
        let omwIgn = null; if (person === '83bc6d52-590d-480a-b552-e8aad48eb5b1' && r.omw && r.st && r.st > r.omw) { omwIgn = r.omw; r.s = r.st; r.omw = null; }
        const a = loc(r.s); if (a.d < T.from || a.d > T.to) return;
        const id = tr.id + ':' + i; const fx = (T.fix || {})[id] || {};
        // RULE (Calvin 2026-12-07): an HCP "Updated total job time" edit is the truth. Single-run trackers: end = Time started + edited total
        // (drive from On my way still counts), flagged with what the timer really showed. Applies to everyone in EDIT_WINS.
        const EDIT_WINS = new Set(['745d5dfa-4066-4252-991e-790367589436', '83bc6d52-590d-480a-b552-e8aad48eb5b1']);  // Calvin + Jacob (Calvin 2026-12-07)
        const edits = (tr.edit_history?.data || []).filter(e => e.duration_seconds).sort((x, y) => x.timestamp < y.timestamp ? -1 : 1);
        const lastEd = edits[edits.length - 1];
        const rawEndIso = r.e || new Date().toISOString(); let endIso = rawEndIso;
        const f = [];
        const fmt = (iso) => { const t = loc(iso).t.split(':'); let h = +t[0]; const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return h + ':' + t[1] + ' ' + ap; };
        const md = (iso) => new Date(iso).toLocaleDateString('en-CA', { timeZone: tz, month: 'short', day: 'numeric' });
        if (omwIgn) f.push('On my way ' + md(omwIgn) + ' ' + fmt(omwIgn) + ' not counted (Calvin sends those) - starts at Time started');
        const useEdit = lastEd && runs.length === 1 && EDIT_WINS.has(person);
        if (useEdit) {
          endIso = new Date(new Date(r.st || r.s).getTime() + lastEd.duration_seconds * 1000).toISOString();
          const tHrs = ((new Date(rawEndIso) - new Date(r.s)) / 3.6e6).toFixed(1), sHrs = ((new Date(endIso) - new Date(r.s)) / 3.6e6).toFixed(1);
          const ran = r.open ? 'timer still running from ' + fmt(r.s) : 'timer ran ' + fmt(r.s) + ' to ' + (loc(rawEndIso).d !== a.d ? md(rawEndIso) + ' ' : '') + fmt(rawEndIso) + ' (' + tHrs + ' h)';
          f.push('EDITED: ' + ran + '; job time edited in HCP to ' + (lastEd.duration_seconds / 3600).toFixed(2) + ' h on ' + md(lastEd.timestamp) + (lastEd.created_by_name ? ' by ' + lastEd.created_by_name.split(' ')[0] : '') + ' - sheet uses ' + fmt(r.s) + ' to ' + fmt(endIso) + ' (' + sHrs + ' h)' + (lastEd.note ? '. Note: ' + lastEd.note : ''));
        }
        const b = loc(endIso);
        if (r.open && !useEdit) f.push('timer still running');
        if (b.d !== a.d) f.push('runs past midnight');
        const hrs = (new Date(endIso) - new Date(r.s)) / 3.6e6;
        if (hrs > 10) f.push('over 10 h in one run');
        if (r.omw && r.st && (new Date(r.st) - new Date(r.omw)) > 2 * 3.6e6) f.push('long travel (' + ((new Date(r.st) - new Date(r.omw)) / 3.6e6).toFixed(1) + ' h on my way)');
        if (r.st && r.e && (new Date(r.e) - new Date(r.st)) < 120000 && r.omw && !useEdit) { const sec = Math.round((new Date(r.e) - new Date(r.st)) / 1000); f.push('job timer ran only ' + (sec < 60 ? sec + ' s' : Math.round(sec / 60) + ' min') + ' (started ' + fmt(r.st) + ', stopped ' + fmt(r.e) + '); on my way ' + fmt(r.omw) + '; no HCP edit - sheet counts the drive only, ' + fmt(r.s) + ' to ' + fmt(r.e) + ' (' + hrs.toFixed(1) + ' h)'); }
        const edIn = edits.filter(e => loc(e.timestamp).d >= T.from && loc(e.timestamp).d <= T.to);
        if (edIn.length && !useEdit) f.push('HCP total edited (' + edIn.map(e => (e.duration_seconds / 3600).toFixed(2) + ' h').join(', ') + ')' + (runs.length > 1 ? ' - job has several timer runs, edit not applied' : ''));
        // a corrected start (ts_fixes, from a time note) anchors the edited total: end = fixed start + edited job time
        const h12 = (hm) => { let h = +hm.slice(0, 2); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return h + ':' + hm.slice(3, 5) + ' ' + ap; };
        let endHM = fx.end || (b.d !== a.d ? '23:59' : b.t);
        if (useEdit && fx.start && !fx.end) { const m = (+fx.start.slice(0, 2)) * 60 + (+fx.start.slice(3, 5)) + Math.round(lastEd.duration_seconds / 60); endHM = m >= 1440 ? '23:59' : String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); f[0] = f[0].replace(/ - sheet uses .*?\)/, ' - sheet uses ' + h12(fx.start) + ' (corrected start from time note) to ' + h12(endHM) + ' (' + (lastEd.duration_seconds / 3600).toFixed(1) + ' h)'); }
        out.push({ id, person_id: person, work_date: a.d, job_no: j.invoice_number, customer_id: j.customer_id, job_id: j.id, start_t: fx.start || a.t, end_t: endHM, note: [fx.note, ...r.notes].filter(Boolean).join(' | ') || null, flag: f.join('; ') || null });
      });
    }
  }
  for (const o of out) {
    if (!(o.customer_id in cust)) { try { const c = await get('/alpha/customers/' + o.customer_id); cust[o.customer_id] = ((c.first_name || '') + ' ' + (c.last_name || '')).trim() || c.company || ''; } catch (e) { cust[o.customer_id] = ''; } }
    o.customer = cust[o.customer_id];
    try { const an = await (await fetch('/alpha/jobs/' + o.job_id + '/analytics', { headers: { Accept: 'application/json' } })).text(); o.dept = BU[(an.match(/buu_[0-9a-f]{4}/) || [''])[0]] || 'S'; if (!(an.match(/buu_[0-9a-f]{4}/))) o.flag = (o.flag ? o.flag + '; ' : '') + 'no business unit on the job (set to Service)'; } catch (e) { o.dept = 'S'; }
    delete o.customer_id; delete o.job_id;
  }
  window.__TSOUT = out;
  // delta vs what HQ already has (T.known = {id: sig}); one line per change: U~id~personKey~date~job~customer~dept~start~end~note~flag  or  D~id
  const cl = (s) => (s || '').replace(/[~\n]+/g, ' ').replace(/\s+/g, ' ').trim();
  const fnv = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16); };
  const sig = (o) => fnv([o.start_t, o.end_t, o.dept, o.job_no, cl(o.flag), cl(o.note)].join('|'));
  const known = Object.fromEntries(Object.entries(T.known || {}).map(([k, v]) => ['ptt_' + k, v])), seen = new Set(), lines = [];
  for (const o of out) { seen.add(o.id); if (known[o.id] !== sig(o)) lines.push(['U', o.id, o.person_id.slice(0, 8), o.work_date, o.job_no, o.customer, o.dept, o.start_t, o.end_t, cl(o.note), cl(o.flag)].join('~')); }
  for (const id of Object.keys(known)) if (!seen.has(id)) lines.push('D~' + id);
  window.__TSD = lines.join('\n');
  return out.length + ' entries; ' + lines.length + ' changes; ' + window.__TSD.length + ' chars (read window.__TSD in 900-char slices)';
})()
