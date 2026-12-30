// Homestar HQ - Timesheets (v32 2026-12-30 Jacob: start/end set on the board's hours bar (board/hours_edits) clip/fill that day; v30 2026-12-07 Jacob: calendar Office = solid slate, 'needs help' yellows follow light/dark theme; v29 2026-12-07 Jacob: filed sheets also show the calendar (read-only until Edit & re-file); v28 2026-12-07 Jacob: calendar review + day editor + 'Needs your help' list (mockups/timesheet-calendar-mock.html), Jacob's sheets only; v27 2026-12-07 Jacob: office<->job drive is the same both ways - one answer (or the morning map time) covers the drive back too; v26 2026-12-07: map lookup retries addresses without unit # and postal code; v25 2026-12-07 Jacob: always a drive to AND from jobs; drives merge into the job's own row; map times used automatically, asked only when there's no map time; Board Check's board/job_addresses (HCP job + site addresses) used first; v24 2026-12-07: job-address lookup skips Customers fields that aren't lists (one bad record stopped the whole lookup); v23 2026-12-07 Jacob: map drive-time suggestions - one saved 'Working from' address + job addresses from Customers / schedule, OpenStreetMap route, 'Use N min' buttons; v22 2026-12-07 Jacob: a long gap between jobs can be 'Back to office' = drive back (charged to the job he left) + Office + drive out (charged to the next job); v21 2026-12-07 Jacob: before the first job = Office from 8:00, then he's asked only how long the drive to the job was (No drive / 10-45 min / other) - the drive comes off the end of the Office row; v20 2026-12-07 Jacob: his day starts 8:00; gap before the first job is always asked, gaps between jobs <=30 min = auto Travel to the next job, >30 min asked (Travel / Office / Split); Office still tops the day up to 8 h after the last job; Send waits until every gap is answered; v19 2026-11-25 Jacob: optional New-layout look - mountTimesheets(root,{...,look:'new',css}) adds the New header/CSS, Pay dates label, no emoji, bank + sick side by side; logic unchanged; v13 2026-11-24: SICK DAYS - a row can be 'Pay as: Sick day (paid)' (Sick column in the Excel, not dept/regular hours, note in the Notes column); BC 5 paid sick days per calendar year counter; Banked hours tab = 'Bank & sick days' with an Everyone-style person picker, bank + sick sections; edit reasons now print in the Excel Notes column (Calvin); v12 2026-11-24: History has an Everyone / per-person filter (Calvin); v11 2026-11-23: Jacob's 8 h day - every weekday is topped up to 8 h with an Office row (8 h minus field time; a weekday with no HCP time gets a flagged 8 h Office row to remove if he was off); v10 2026-11-21: Excel EMPLOYEE box = the person's HQ name (was always the template's Calvin Windsor) - server ts-file + this fallback (Calvin); v9 2026-11-21: History flag / to-look-at chips open a quick dialog; new Payroll dates tab (Calvin); v8 2026-11-21: History = clickable list (pay period, Filed tag, warnings/flags); tap opens a preview of every row and hours, with Edit & re-file, Excel and Delete inside (Calvin); v7 2026-11-21: freshness check before Generate; v6 2026-11-21: owner Delete in History (ts-file delete); v5 2026-11-21: server filing via Edge Function ts-file, no Microsoft sign-in; phone row list; v4 2026-11-20: edit & re-file as REVISED, verification column; v3: manual row edits with reasons, banked-hours drill-down + owner bank adjust; v2: instant filing via Microsoft Graph; v1 same day, Calvin). mountTimesheets(root, {sb, me, people})
// Data: time_entries (HCP time, synced by Claude), pay_periods, timesheets (sent/filed), bank_ledger (banked hours vault), sick_leave (paid sick days, kept in step with sheets by a DB trigger).
const SICK_DAYS = 5;   // BC ESA s.49.1: 5 paid sick days per calendar year (after 90 days), no carry-over
// Rules (Timesheets\00 TIMESHEETS README.md): start = first of On my way / Time started; each row rounds to 0.1 h (Excel ROUND half up);
// never over 80 h: the excess is trimmed off rows on the longest days and BANKED at 1.5x; under 80 h with a bank balance -> offer to draw.
const DEPT = { I: 'Install', S: 'Service', M: 'Maintenance', O: 'Office' };
const DEPT_X = { I: 'I - Install', S: 'S - Service', M: 'M - Maintenance', O: 'O - Office' };
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mins = (t) => { const [h, m] = String(t).slice(0, 5).split(':').map(Number); return h * 60 + m; };
const hm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const t12 = (t) => { const m = mins(t); const h = Math.floor(m / 60); return ((h % 12) || 12) + ':' + String(m % 60).padStart(2, '0') + (h < 12 ? ' AM' : ' PM'); };
const rh = (m) => Math.round(m / 6) / 10;                 // row hours, 0.1 h half up (exact on whole minutes)
const f1 = (n) => (Math.round(n * 10) / 10).toFixed(1);
const D = (iso) => new Date(iso + 'T12:00:00');
const fmtD = (iso, o) => D(iso).toLocaleDateString('en-CA', o || { weekday: 'short', month: 'short', day: 'numeric' });
const addDays = (iso, n) => { const d = D(iso); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const todayIso = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Vancouver' }).format(new Date());
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'June', 'July', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];
const MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const fileName = (first, p, rev = 0) => { const pd = D(p.pay_date), s = D(p.start_date), e = D(p.end_date);
  return `${first} ${MONL[pd.getMonth()]} ${pd.getDate()}, ${pd.getFullYear()} - ${MON[s.getMonth()]} ${s.getDate()} - ${MON[e.getMonth()]} ${e.getDate()}${rev ? ' - REVISED' + (rev > 1 ? ' ' + rev : '') : ''}.xlsx`; };
export const folderOf = (p) => { const pd = D(p.pay_date); return `Harlow Bookkeeping\\Timesheets\\${pd.getFullYear()}\\${String(pd.getMonth() + 1).padStart(2, '0')}. ${MONL[pd.getMonth()]}`; };

// Pure: build the timesheet from entries. Returns rows (sorted), totals, and the >80 trim plan.
export function build(entries, cap = 80) {
  const rows = entries.map(e => ({ id: e.id, date: e.work_date, job: e.job_no, customer: e.customer || '', dept: e.dept, s: mins(e.start_t), e: mins(e.end_t), note: e.note || '', flag: e.flag || '', edited: !!e.edited, reason: e.reason || '', manual: !!e.manual, sick: !!e.sick, gap: e.gap || '', gapId: e.gapId || '', gapStart: !!e.gapStart, nj: e.nj || '', nc: e.nc || '', pj: e.pj || '', pc: e.pc || '', gapEnd: !!e.gapEnd, drives: e.drives || null }))
    .filter(r => r.e > r.s).sort((a, b) => (a.date + hm(a.s)).localeCompare(b.date + hm(b.s)));
  const tot = (rs) => Math.round(rs.reduce((a, r) => a + rh(r.e - r.s) * 10, 0)) / 10;
  const raw = tot(rows); const bank = [];
  if (raw > cap) {
    let need = Math.round((raw - cap) * 10);               // tenths of an hour
    const day = (d) => rows.filter(r => r.date === d).reduce((a, r) => a + rh(r.e - r.s), 0);
    const pass = (onlyLong) => {
      while (need > 0) {
        const days = [...new Set(rows.map(r => r.date))].map(d => [d, day(d)]).filter(([, h]) => !onlyLong || h > 8.0001).sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]));
        if (!days.length) return;
        const [d, h] = days[0]; const room = onlyLong ? Math.round((h - 8) * 10) : need;
        const r = rows.filter(x => x.date === d && !x.sick && rh(x.e - x.s) > 0.1).sort((a, b) => b.e - a.e)[0]; if (!r) return;
        const take = Math.min(need, room, Math.round(rh(r.e - r.s) * 10) - 1); if (take <= 0) return;
        const before = r.e; r.e -= take * 6; need -= take;
        bank.push({ date: d, job: r.job, customer: r.customer, dept: r.dept, hours: take / 10, from: hm(before), to: hm(r.e) });
      }
    };
    pass(true); pass(false);
  }
  const byDept = { I: 0, S: 0, M: 0, O: 0 }; rows.filter(r => !r.sick).forEach(r => byDept[r.dept] = Math.round((byDept[r.dept] + rh(r.e - r.s)) * 10) / 10);
  return { rows, raw, total: tot(rows), byDept, bank, sick: tot(rows.filter(r => r.sick)) };
}

const CSS = `
:host{display:block;color:var(--ink);font-family:var(--body);font-size:15px;line-height:1.45}
*{box-sizing:border-box}
h2{font-family:var(--display);font-size:26px;margin:4px 0 2px}h3{font-family:var(--display);font-size:18px;margin:0 0 8px}
.muted{color:var(--muted)}.small{font-size:13px}
a.back{color:var(--brand);text-decoration:none;font-weight:600}
.tabs{display:flex;gap:6px;margin:12px 0;flex-wrap:wrap}
.tabs button{font:inherit;font-weight:600;border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:999px;padding:8px 14px;cursor:pointer;min-height:40px}
.tabs button[aria-pressed=true]{background:var(--brand);border-color:var(--brand);color:var(--accent-ink)}
.card{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:14px;min-width:0;margin-bottom:12px;max-width:1100px}
.hello{font-family:var(--display);font-size:22px;font-weight:600}
.row2{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-top:10px}
label.f{display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--muted);min-width:0}
select,input{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:9px 10px;width:100%;min-width:0}
.btn{font:inherit;font-weight:700;border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:10px;padding:11px 18px;cursor:pointer;min-height:44px}
.btn.pri{background:var(--brand);border-color:var(--brand);color:var(--accent-ink)}
.btn.go{background:var(--brand2);border-color:var(--brand2);color:#1a1200;font-size:17px;width:100%;margin-top:12px}
.btn[disabled]{opacity:.5;cursor:default}
.acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin:8px 0}
.tile{background:var(--sunk);border-radius:10px;padding:10px}.tile b{display:block;font-family:var(--display);font-size:24px}.tile span{font-size:12px;color:var(--muted)}
.tile.big{background:var(--brand);color:var(--accent-ink)}.tile.big span{color:inherit;opacity:.85}
.tl{display:flex;flex-direction:column;margin-top:10px;border:1px solid var(--line);border-radius:10px;overflow:hidden}
.tday{display:flex;justify-content:space-between;gap:8px;background:var(--sunk);font-weight:700;padding:8px 12px;font-size:14px}
.te{display:grid;grid-template-columns:1fr auto;gap:2px 10px;padding:9px 12px;border-top:1px solid var(--line)}
.tm{min-width:0}.tj{font-size:14.5px;overflow-wrap:anywhere}.tt{font-size:13px;color:var(--muted);margin-top:2px}
.th{display:flex;flex-direction:column;align-items:flex-end;gap:4px}.th b{font-family:var(--display);font-size:18px}
.th .ed{margin-top:0;font-size:12.5px;white-space:nowrap}
.tn{grid-column:1/-1}
.scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;max-width:100%}
table{border-collapse:collapse;width:100%;min-width:560px;font-size:14px}
th,td{text-align:left;padding:7px 8px;border-bottom:1px solid var(--line);vertical-align:top}
th{font-size:12px;color:var(--muted);font-weight:600;text-transform:uppercase;letter-spacing:.03em}
td.n,th.n{text-align:right;white-space:nowrap}
tr.day td{background:var(--sunk);font-weight:700}
tr.day td .dh{float:right}
.pill{display:inline-block;border-radius:999px;padding:1px 8px;font-size:12px;font-weight:700;background:var(--sunk)}
.pill.sk{background:#ffe0e0;color:#9c1f1f}.pill.I{background:#dbe7ff;color:#123e9c}.pill.S{background:#ffe9d2;color:#8a4500}.pill.M{background:#d9f3e6;color:#1d6b45}.pill.O{background:#e9e4ff;color:#4b3aa6}
.flag{color:var(--warn);font-size:12.5px;margin-top:2px}.note{color:var(--muted);font-size:12.5px;margin-top:2px}
.trim{color:var(--hot);font-size:12.5px}
.cal-leg{display:flex;gap:12px;flex-wrap:wrap;font-size:11.5px;color:var(--muted);margin:10px 0 4px}.cal-leg span{display:inline-flex;gap:5px;align-items:center}.cal-leg i{width:14px;height:10px;border-radius:3px;display:inline-block}
.cal-leg .lo{background:#64748b;border:1px solid #64748b}.cal-leg .ld{background:repeating-linear-gradient(135deg,#9bb 0 3px,#dee 3px 6px)}.cal-leg .la{background:color-mix(in srgb,#e0a800 22%,var(--surface));border:1.5px dashed #c7930f}.cal-leg .lb{border:1px dashed var(--hot)}
.cal-wk{margin-top:10px}.cal-wh{display:flex;justify-content:space-between;font-size:12px;font-weight:800;color:var(--muted);letter-spacing:.05em;text-transform:uppercase;margin:6px 2px}
.cal-sc{overflow-x:auto;-webkit-overflow-scrolling:touch}.cal{display:grid;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--surface);min-width:max-content;width:100%}
.cal-h0{border-bottom:1px solid var(--line)}.cal-h{padding:7px 6px;border-bottom:1px solid var(--line);border-left:1px solid var(--line);font-size:12px;font-weight:800;cursor:pointer;display:flex;justify-content:space-between;gap:4px;align-items:center;flex-wrap:wrap}
.cal-h small{color:var(--muted);font-weight:700}.cal-h.need{background:color-mix(in srgb,#e0a800 22%,var(--surface));border-bottom:2px solid #c7930f;color:var(--ink)}.cal-h .hb{font-size:10.5px;background:#c7930f;color:#fff;border-radius:999px;padding:1px 7px}.cal-h .ov{font-size:10.5px;color:var(--hot)}
.cal-t{position:relative;border-right:1px solid var(--line)}.cal-t div{position:absolute;right:4px;font-size:10px;color:var(--muted);transform:translateY(-50%)}
.cal-d{position:relative;border-left:1px solid var(--line);cursor:pointer}.cal-d.need{box-shadow:inset 0 0 0 2px rgba(199,147,15,.55);background:color-mix(in srgb,#e0a800 7%,transparent)}.cal-d:hover{background:color-mix(in srgb,var(--brand) 5%,transparent)}
.cal-d .hl{position:absolute;left:0;right:0;border-top:1px dashed color-mix(in srgb,var(--line) 70%,transparent)}.cal-d .hl.d8{border-top:1.5px solid color-mix(in srgb,var(--brand) 45%,transparent)}
.cb{position:absolute;left:3px;right:3px;border-radius:6px;padding:2px 5px;font-size:10.5px;font-weight:700;color:#fff;overflow:hidden;line-height:1.2;background:var(--c)}.cb span{position:relative}.cb small{display:block;font-weight:400;position:relative}
.cb .dv{position:absolute;left:0;right:0;background:repeating-linear-gradient(135deg,rgba(255,255,255,.55) 0 5px,rgba(255,255,255,.15) 5px 10px)}
.cb.off{background:#64748b;color:#fff;border:1px solid #64748b}.cb.ask{background:color-mix(in srgb,#e0a800 22%,var(--surface));color:var(--ink);border:1.5px dashed #c7930f}.cb.bk{background:repeating-linear-gradient(135deg,rgba(217,83,79,.18) 0 4px,transparent 4px 8px);border:1px dashed var(--hot);color:var(--hot)}
.cal-help{margin-top:14px;border:1.5px solid #c7930f;border-radius:14px;background:color-mix(in srgb,#e0a800 10%,var(--surface));padding:12px;color:var(--ink)}.cal-help h4{margin:0 0 2px;font-size:15px;color:#c7930f}.cal-help .muted{color:var(--muted)}
.cal-hr{display:flex;gap:10px;align-items:center;border:1px solid color-mix(in srgb,#c7930f 40%,var(--line));border-radius:10px;padding:8px 11px;margin-top:7px;background:var(--surface);color:var(--ink);cursor:pointer}.cal-hr b{min-width:96px}.cal-hr ul{margin:0;padding-left:16px;flex:1;font-size:12.5px}.cal-hr li{border:0!important;padding:0!important;margin:0 0 2px!important;background:none!important;display:list-item!important;box-shadow:none!important;min-height:0!important}.cal-hr li.bl{font-weight:700}.cal-hr span{font-weight:800;color:var(--brand);font-size:12.5px}
.cal-ok{margin-top:14px;border:1.5px solid var(--ok);border-radius:14px;padding:12px;color:var(--ok);font-weight:800}
.sheet.dayed{max-width:800px;max-height:92vh;overflow:auto}.dh2{display:flex;gap:10px;align-items:flex-start}.dh2 h3{margin:0}.dh2 .btn{margin:0 0 0 auto;min-height:34px;padding:4px 10px}
.dstrip{position:relative;height:34px;border:1px solid var(--line);border-radius:8px;margin:12px 0 2px;overflow:hidden}.dstrip i{position:absolute;top:3px;bottom:3px;border-radius:5px;background:var(--c);color:#fff;font-size:10px;font-weight:700;font-style:normal;padding:2px 4px;overflow:hidden;white-space:nowrap}
.dstrip i.o{background:#64748b;color:#fff;border:1px solid #64748b}.dstrip i.d{background:repeating-linear-gradient(135deg,color-mix(in srgb,var(--c) 55%,transparent) 0 5px,color-mix(in srgb,var(--c) 25%,transparent) 5px 10px);color:var(--ink)}.dstrip i.q{background:color-mix(in srgb,#e0a800 22%,var(--surface));border:1.5px dashed #c7930f}
.dtick{position:relative;height:14px;font-size:10px;color:var(--muted)}.dtick span{position:absolute;transform:translateX(-50%)}
.dq{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}.dq button{font:inherit;font-size:12.5px;font-weight:700;border:1px solid var(--line);border-radius:999px;padding:6px 12px;background:var(--bg);color:var(--ink);cursor:pointer}
.dtab{overflow-x:auto}.dtab table{min-width:600px}.dtab th{font-size:11px}.dtab td{vertical-align:middle;padding:5px}.dtab input,.dtab select{font:inherit;font-size:13px;padding:6px 7px;border:1px solid var(--line);border-radius:7px;background:var(--bg);color:var(--ink);width:100%}
.dtab tr.q td{background:color-mix(in srgb,#e0a800 12%,var(--surface))}.dhrs{font-weight:800;text-align:right;white-space:nowrap}.ddel{font:inherit;border:0;background:none;color:var(--hot);font-weight:800;cursor:pointer;font-size:15px}
.dmin{display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin-top:4px}.dmin button{font:inherit;font-size:11px;font-weight:700;border:1px solid #c7930f;color:var(--ink);border-radius:6px;padding:2px 7px;background:var(--surface);cursor:pointer}.dmin input{width:62px!important;padding:3px 6px!important;font-size:12px!important}.dmin span{font-size:11px;color:var(--muted)}
.dfoot{display:flex;gap:8px;align-items:center;margin-top:12px;flex-wrap:wrap}.dfoot b{font-size:17px;margin-right:4px}.dfoot input{flex:1;min-width:200px;font:inherit;padding:9px 10px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)}.dfoot .btn{margin-top:0}

.mapb{margin-top:6px;font-size:12.5px;display:flex;gap:6px;align-items:center;flex-wrap:wrap}.mapb .btn{margin-top:0;min-height:30px;padding:4px 10px;font-size:12.5px}.pill.gq{background:#fff1c2;color:#7a5600}.gapb{display:flex;gap:6px;margin-top:6px;flex-wrap:wrap}.gapb .btn{margin-top:0;min-height:34px;padding:6px 14px}.gaps[hidden]{display:none}.gaps{display:flex;gap:8px;align-items:flex-end;margin-top:6px;flex-wrap:wrap}.gaps input{width:70px;margin-left:6px;font:inherit;padding:6px 8px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)}.gaps .btn{margin-top:0;min-height:34px}.gapc{margin-top:4px;font:inherit;font-size:12px;font-weight:700;color:var(--brand);background:none;border:0;padding:0;cursor:pointer}
.warn{border:1px solid var(--warn);background:color-mix(in srgb,var(--warn) 12%,transparent);border-radius:10px;padding:10px 12px;margin:10px 0}
.good{border:1px solid var(--ok);background:color-mix(in srgb,var(--ok) 12%,transparent);border-radius:10px;padding:10px 12px;margin:10px 0}
.bankbox{border:1px solid var(--brand);background:color-mix(in srgb,var(--brand) 10%,transparent);border-radius:10px;padding:12px;margin:10px 0}
.load{display:flex;flex-direction:column;align-items:center;gap:14px;padding:34px 10px;text-align:center}
.logo{position:relative;width:110px;height:110px}
.logo img{position:absolute;inset:18px;width:74px;height:74px;animation:pulse 1.4s ease-in-out infinite}
.logo svg{position:absolute;inset:0;animation:spin 1.6s linear infinite}
.logo svg circle{fill:none;stroke:var(--brand2);stroke-width:6;stroke-linecap:round;stroke-dasharray:90 250}
.steps{font-family:var(--display);font-size:19px;min-height:28px}
.bar{width:220px;height:6px;border-radius:6px;background:var(--sunk);overflow:hidden}.bar i{display:block;height:100%;background:var(--brand);width:0;transition:width .5s}
@keyframes spin{to{transform:rotate(360deg)}}@keyframes pulse{50%{transform:scale(1.08)}}
@keyframes pop{from{transform:scale(.6);opacity:0}to{transform:scale(1);opacity:1}}
.done{font-size:46px;animation:pop .35s ease-out}
.modal{position:fixed;inset:0;background:rgba(10,14,25,.55);display:grid;place-items:center;padding:16px;z-index:50}
.sheet{background:var(--surface);color:var(--ink);border-radius:14px;padding:18px;max-width:420px;width:100%;border:1px solid var(--line)}
.stepper{display:flex;gap:8px;align-items:center;margin:10px 0}.stepper input{text-align:center;font-size:22px;font-weight:700}
.stepper button{width:48px;height:48px;font-size:22px;flex:none}
.err{color:var(--hot);font-weight:600;margin-top:6px}
br.mob,span.mob{display:none}
.hl{display:flex;flex-direction:column;gap:8px}
.curp{border-color:var(--brand);box-shadow:0 0 0 1px var(--brand) inset}
.hopen{font:inherit;color:inherit;text-align:left;width:100%;cursor:pointer}.hopen:hover{border-color:var(--brand)}.chev{font-size:22px;line-height:1;color:var(--muted);align-self:center}
.linkb{font:inherit;background:none;border:0;color:var(--brand);padding:0;cursor:pointer;font-weight:700}
.hrow{border:1px solid var(--line);border-radius:10px;padding:10px 12px;background:var(--bg);display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}
.ht{display:flex;flex-direction:column;min-width:0}.ht b{font-family:var(--display);font-size:17px}
.ha{display:flex;flex-wrap:wrap;gap:6px}
.chipb{font:inherit;font-size:13px;font-weight:700;border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:999px;padding:5px 11px;white-space:nowrap;cursor:pointer}
.chipb.ok{color:var(--ok);border-color:color-mix(in srgb,var(--ok) 45%,var(--line))}.chipb.bad{color:var(--hot);border-color:color-mix(in srgb,var(--hot) 45%,var(--line))}
.ed{font:inherit;border:1px solid var(--line);background:var(--bg);color:var(--brand);border-radius:8px;padding:2px 8px;margin-top:4px;cursor:pointer}
.pill.ed-p{background:#fff1c2;color:#7a5200}
button.tile{font:inherit;color:inherit;border:0;text-align:left;cursor:pointer}
.blist{display:flex;flex-direction:column;gap:6px;margin-top:6px}
.bl{display:flex;align-items:center;gap:10px;width:100%;text-align:left;font:inherit;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:10px 12px;cursor:pointer}
.bl .bh{font-family:var(--display);font-size:20px;font-weight:700;min-width:84px}.bh.pos{color:var(--ok)}.bh.neg{color:var(--hot)}
.bl .bt{flex:1;min-width:0}.bl .chev{color:var(--muted);font-size:22px}
.kv{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px solid var(--line);font-size:14px}.kv span{color:var(--muted)}.kv b{text-align:right;font-weight:600}
.sheet{max-height:90vh;overflow:auto}
@media(max-width:600px){.btn{flex:1}.dc{display:none}span.mob{display:inline-block;margin-top:3px}br.mob{display:inline}table{min-width:0}th,td{padding:7px 5px}}
`;

export function mountTimesheets(root, { sb, me, people, look, css }) {
  const NL = look === 'new';   // v19 (Jacob 2026-11-25): New layout look (toolsnew.js passes look:'new' + css). Same logic and data; Classic unchanged.
  const ic = (s) => NL ? '' : s;   // emoji shown in Classic only
  const all = !!me.sees_all_timesheets;
  const team = (people || []).filter(p => p.active !== false && (all || p.id === me.id));
  const first = (p) => (p?.name || '').split(' ')[0];
  const S = { server: null, msMsg: '', fileErr: '', fileStep: '', tab: 'gen', person: me.id, period: null, periods: [], phase: 'pick', res: null, draw: null, bal: 0, ledger: [], err: '', sheet: null, synced: null, sick: [], histWho: (() => { try { return localStorage.getItem('ts_hwho') || 'all'; } catch (x) { return 'all'; } })() };
  root.innerHTML = NL ? `<style>${CSS}</style><style>${css || ''}</style><a class="back" href="#/tools">‹ Tools</a><div class="top"><h1>Timesheets</h1><div class="sub">Build, file and track your pay-period hours</div></div><div id="tabs" class="tabs"></div><div id="body" class="ts-gen"></div><div id="modal"></div>` : `<style>${CSS}</style><a class="back" href="#/tools">← Tools</a><h2>Timesheets</h2><div id="tabs" class="tabs"></div><div id="body"></div><div id="modal"></div>`;
  const body = root.getElementById('body'), tabsEl = root.getElementById('tabs'), modal = root.getElementById('modal');
  let dead = false, poll = null;
  const personName = (id) => (people.find(p => p.id === id) || {}).name || 'Someone';

  function drawTabs() {
    tabsEl.innerHTML = [['gen', 'Generate'], ['hist', 'History'], ['bank', 'Bank & sick days'], ['dates', NL ? 'Pay dates' : 'Payroll dates']].map(([k, l]) => `<button aria-pressed="${S.tab === k}" data-tab="${k}">${l}</button>`).join('');
  }
  tabsEl.onclick = (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; S.tab = b.dataset.tab; drawTabs(); draw(); };

  async function loadPeriods() {
    const { data, error } = await sb.from('pay_periods').select('*').order('start_date');
    if (error) throw error; S.periods = data || [];
    const lim = addDays(todayIso(), 1); const past = S.periods.filter(p => p.end_date <= lim);
    S.period = (past[past.length - 1] || S.periods[0] || {}).start_date;
  }
  const P = () => S.periods.find(p => p.start_date === S.period);
  async function loadBank(pid) {
    const { data } = await sb.from('bank_ledger').select('*').eq('person_id', pid).order('created_at');
    S.ledger = data || []; S.bal = Math.round(S.ledger.reduce((a, l) => a + Number(l.hours), 0) * 100) / 100;
  }
  async function loadSick(pid) {
    const { data } = await sb.from('sick_leave').select('*').eq('person_id', pid).order('work_date');
    S.sick = data || [];
  }
  // paid sick days used in a calendar year (a sick row = 1 day; hand adjustments are stored as 8 h per day); skip = this sheet's own lines
  const sickDays = (list, yr, skip) => Math.round((list || []).filter(l => String(l.work_date).slice(0, 4) === String(yr) && (!skip || l.timesheet_id !== skip))
    .reduce((a, l) => a + (l.kind === 'used' ? 1 : Number(l.hours) / 8), 0) * 100) / 100;
  async function loadSheet(pid, start) {
    const { data } = await sb.from('timesheets').select('*').eq('person_id', pid).eq('period_start', start).maybeSingle();
    S.sheet = data || null;
  }

  // ---------- Generate ----------
  function drawPick() {
    const p = P(); const who = people.find(x => x.id === S.person) || me;
    const opts = S.periods.slice().reverse().filter(x => x.start_date <= addDays(todayIso(), 14)).slice(0, 30)
      .map(x => `<option value="${x.start_date}" ${x.start_date === S.period ? 'selected' : ''}>${fmtD(x.start_date, { month: 'short', day: 'numeric' })} – ${fmtD(x.end_date, { month: 'short', day: 'numeric', year: 'numeric' })}  (paid ${fmtD(x.pay_date, { month: 'short', day: 'numeric' })})</option>`).join('');
    body.innerHTML = `<div class="card"><div class="hello">Welcome, ${esc(first(me))}${ic(' 👋')}</div>
      <div class="muted">${S.person === me.id ? "Let's build your timesheet." : `Building ${esc(first(who))}'s timesheet.`} I've picked the pay period for today; change it if you need a different one.</div>
      <div class="row2">${all ? `<label class="f">Employee<select data-person>${team.map(t => `<option value="${t.id}" ${t.id === S.person ? 'selected' : ''}>${esc(t.name)}${t.id === me.id ? ' (you)' : ''}</option>`).join('')}</select></label>` : ''}
        <label class="f">Pay period<select data-period>${opts}</select></label></div>
      ${p ? `<div class="small muted" style="margin-top:8px">Sat ${fmtD(p.start_date, { month: 'short', day: 'numeric' })} to Fri ${fmtD(p.end_date, { month: 'short', day: 'numeric' })} · payday ${fmtD(p.pay_date, { weekday: 'long', month: 'short', day: 'numeric' })}</div>` : ''}
      ${S.sheet && S.sheet.status === 'filed' ? `<div class="good">Already filed ${new Date(S.sheet.filed_at).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' })}: <b>${esc(S.sheet.file_name)}</b>.${S.sheet.revision ? ` (revision ${S.sheet.revision})` : ''} <button class="btn" data-revise style="min-height:34px;padding:6px 12px;margin-left:6px">✎ Edit &amp; re-file</button></div>` : ''}
      <button class="btn go" data-go>Generate timesheet</button>
      <div class="small muted" style="margin-top:10px">${S.server ? 'Sending saves straight to Harlow Bookkeeping — no sign-in needed.' : `${S.msMsg ? esc(S.msMsg) : 'Sending saves straight to Harlow with your Microsoft sign-in.'} ${S.msMsg && S.msMsg.startsWith('✅') ? '' : '<button class="btn" data-mstest style="min-height:34px;padding:6px 12px;margin-left:6px">Connect Microsoft</button>'}`}</div>
      ${S.err ? `<div class="err">${esc(S.err)}</div>` : ''}</div>`;
  }
  // Freshness check (Calvin 2026-11-21): before generating, say when HCP time was last pulled if the pay period isn't fully pulled yet.
  const ptParts = (d) => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Vancouver', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
  const ptTime = (d) => d.toLocaleTimeString('en-CA', { timeZone: 'America/Vancouver', hour: 'numeric', minute: '2-digit' });
  function nextPull(now) {   // hourly sync runs at :25, 6:25 AM - 9:25 PM Pacific; the pull lands a few minutes later
    const t = ptParts(now); const h = +t.hour, m = +t.minute;
    if (h < 6 || (h === 6 && m < 25)) return 'about 6:30 AM';
    if (h > 21 || (h === 21 && m >= 25)) return 'about 6:30 AM tomorrow';
    const nh = m < 25 ? h : h + 1; return `about ${((nh % 12) || 12)}:30 ${nh < 12 ? 'AM' : 'PM'}`;
  }
  async function preGenerate() {
    const p = P(); const now = new Date();
    const { data: sy } = await sb.from('time_entries').select('synced_at').eq('person_id', S.person).order('synced_at', { ascending: false }).limit(1);
    const last = sy && sy[0] ? new Date(sy[0].synced_at) : null;
    const lp = last ? ptParts(last) : null; const lastDay = lp ? `${lp.year}-${lp.month}-${lp.day}` : '';
    const covered = last && lastDay > p.end_date;   // a pull ran after the last day of the period ended
    if (covered) return generate();
    const ago = last ? Math.round((now - last) / 60000) : null;
    const agoTxt = ago == null ? 'never' : ago < 60 ? `${ago} min ago` : `${Math.floor(ago / 60)} h ${ago % 60} min ago`;
    const stale = ago == null || ago > 100;
    const lastTxt = last ? `${fmtD(lastDay, { weekday: 'short', month: 'short', day: 'numeric' })} at ${ptTime(last)}` : 'never';
    modal.innerHTML = `<div class="modal"><div class="sheet"><h3>Heads up: HCP time last pulled ${esc(agoTxt)}</h3>
      <div class="kv"><span>Last pull</span><b>${esc(lastTxt)}</b></div><div class="kv"><span>Next pull</span><b>${esc(nextPull(now))}</b></div>
      <div class="warn small">Anything tracked in Housecall Pro after ${last ? esc(ptTime(last)) : 'the last pull'} won't be on this timesheet yet${p.end_date >= `${ptParts(now).year}-${ptParts(now).month}-${ptParts(now).day}` ? ', and this pay period is still running' : ''}. If you've worked since then, wait for the next pull.${stale ? '<br><b>The hourly pull looks behind</b> — Calvin\'s laptop may be off.' : ''}</div>
      <div class="small muted" style="margin-top:6px">If anything is missed, the hourly check still catches HCP time that isn't on a sent sheet and flags it for Edit &amp; re-file.</div>
      <div class="acts"><button class="btn" data-x>I'll wait</button><button class="btn pri" data-gonow>Generate anyway</button></div></div></div>`;
    modal.onclick = (e) => {
      if (e.target.closest('[data-x]') || e.target === modal.firstElementChild) { modal.innerHTML = ''; return; }
      if (e.target.closest('[data-gonow]')) { modal.innerHTML = ''; generate(); }
    };
  }
  async function generate() {
    S.err = ''; S.phase = 'load'; const steps = ['Reading Housecall Pro time…', 'Checking notes and corrections…', 'Applying the 80-hour rule…', 'Checking your banked hours…', 'Building your timesheet…'];
    body.innerHTML = `<div class="card load"><div class="logo"><svg viewBox="0 0 110 110"><circle cx="55" cy="55" r="48"/></svg><img src="./icon-192.png" alt=""></div><div class="steps" id="st">${steps[0]}</div><div class="bar"><i id="bar"></i></div></div>`;
    const st = root.getElementById('st'), bar = root.getElementById('bar'); let i = 0;
    const tick = setInterval(() => { i = Math.min(i + 1, steps.length - 1); if (st) st.textContent = steps[i]; if (bar) bar.style.width = (20 + i * 20) + '%'; }, 650);
    const p = P();
    const [q] = await Promise.all([
      sb.from('time_entries').select('*').eq('person_id', S.person).gte('work_date', p.start_date).lte('work_date', p.end_date),
      loadBank(S.person), loadSick(S.person), loadSheet(S.person, p.start_date), loadHrEd(S.person), new Promise(r => setTimeout(r, 3300))]);
    clearInterval(tick); if (dead) return;
    if (q.error) { S.phase = 'pick'; S.err = "Couldn't read the time entries: " + q.error.message; return draw(); }
    const { data: sy } = await sb.from('time_entries').select('synced_at').eq('person_id', S.person).order('synced_at', { ascending: false }).limit(1);
    S.synced = sy && sy[0] ? sy[0].synced_at : null;
    S.removed = []; S.entries = q.data || []; S.edits = { upd: {}, del: [], add: [], gaps: {}, days: {} }; S.res = build(eff()); S.draw = null; S.noDraw = false; S.phase = 'res'; S.drive = {}; loadDrive();
    body.innerHTML = `<div class="card load"><div class="done">✅</div><div class="steps">Timesheet ready</div></div>`;
    setTimeout(() => { if (!dead) draw(); }, 900);
  }
  // v32 2026-12-30 (Jacob): start/end he set on the hours bar on his board (board/hours_edits {"YYYY-MM-DD":{s,e,at}}).
  async function loadHrEd(pid) { S.hrEd = {}; try { const { data } = await sb.from('board_docs').select('data').eq('collection', 'board').eq('doc_id', 'hours_edits').eq('owner_id', pid).maybeSingle(); S.hrEd = (data && data.data) || {}; } catch (e) {} }
  // ---------- Manual edits (kept on top of the HCP time; every change needs a reason and is marked 'edited') ----------
  function eff() {
    const E = S.edits || { upd: {}, del: [], add: [] };
    const base = [...S.entries.filter(e => !E.del.includes(e.id)).map(e => E.upd[e.id] ? { ...e, ...E.upd[e.id], edited: true } : e), ...E.add];
    const fill = officeFill(base).filter(e => !E.del.includes(e.id)).map(e => E.upd[e.id] ? { ...e, ...E.upd[e.id], edited: true } : e);
    const rows = base.map(e => ({ ...e })); const extra = [];
    fill.forEach(r => { const tg = r.into && !r.edited ? rows.find(x => x.id === r.into) : null;   // v25: a drive is part of its job
      if (!tg) { extra.push(r); return; }
      if (r.side === 'before') tg.start_t = r.start_t; else tg.end_t = r.end_t;
      tg.note = (tg.note ? tg.note + ' | ' : '') + r.note; tg.drives = [...(tg.drives || []), { gapId: r.gapId, min: r.mins, side: r.side, src: r.src }]; });
    let out = [...rows, ...extra]; const DO = E.days || {};   // v28: a day saved in the day editor replaces that whole day
    Object.entries(DO).forEach(([d, list]) => { out = out.filter(r => r.work_date !== d).concat(list.map((r, i) => ({ ...r, id: 'day:' + d + ':' + i, work_date: d, edited: true, manual: true }))); });
    // v32: a start/end set on the hours bar clips that day's rows to it and fills Office before/after (a day edited in the day editor wins)
    const pp = P(); Object.entries(S.hrEd || {}).forEach(([d, o]) => { if (!o || !o.s || !o.e || DO[d] || !pp || d < pp.start_date || d > pp.end_date) return;
      const s = mins(o.s), e = mins(o.e); if (!(e > s)) return; const why = `Start/end set on the hours bar (${o.s}–${o.e})`;
      const day = out.filter(r => r.work_date === d).sort((a, b) => mins(a.start_t) - mins(b.start_t)); const kept = [];
      day.forEach(r => { const a = Math.max(s, mins(r.start_t)), b = Math.min(e, mins(r.end_t)); if (b <= a) return; const cut = a !== mins(r.start_t) || b !== mins(r.end_t);
        kept.push(cut ? { ...r, start_t: hm(a), end_t: hm(b), edited: true, reason: why } : r); });
      const off = (id, a, b) => ({ id, work_date: d, job_no: 'Office', customer: '', dept: 'O', start_t: hm(a), end_t: hm(b), edited: true, manual: true, reason: why, note: 'Office' }); const add = [];
      if (!kept.length) add.push(off('hrb:' + d, s, e)); else { const f = mins(kept[0].start_t), l = Math.max(...kept.map(r => mins(r.end_t))); if (f > s) add.push(off('hrb:' + d + ':a', s, f)); if (l < e) add.push(off('hrb:' + d + ':b', l, e)); }
      out = out.filter(r => r.work_date !== d).concat(kept, add); });
    return out;
  }
  // Calvin 2026-11-23: Jacob works 8 h a day, 5 days a week; whatever isn't field time is Office.
  // v20 2026-12-07 (Jacob): his day starts at 8:00. Office runs from 8:00 until the first job - but that start gap is ALWAYS asked
  // (Travel / Office / Split). Between jobs: a gap of 30 min or less = Travel automatically, charged to the job he drove to;
  // over 30 min = asked (Travel / Office / Split - split = travel at the end of the gap, office before it). After the last job,
  // Office tops the day up to 8 h like before. A weekday with no HCP time still gets a flagged 8 h Office row.
  // Answers live in S.edits.gaps; Send waits until every gap is answered. Edit or remove any of these rows like any row.
  const OFFICE_DAY = 8, DAY_START = 8 * 60, AUTO_TRAVEL = 30, END_GUESS = 15;
  // v25 2026-12-07 (Jacob): there is ALWAYS a drive to and from jobs, and every drive is part of the job (merged into the job's row, not its own row).
  // Morning: Office 8:00 -> drive -> first job (drive = his answer, else the map time automatically; asked only when there's no map time).
  // End of day: drive back from the last job (his answer, else the map time; asked when there's none - shown as 15 min until answered), then Office tops up to 8 h.
  // A job whose HCP note already says travel/returned keeps its own time (no extra drive). Gaps between jobs: <=30 min = drive to the next job; longer = asked.
  const officeFill = (list) => {
    const who = people.find(x => x.id === S.person) || {};
    if (!/^jacob\b/i.test(String(who.name || '')) && String(who.email || '').toLowerCase() !== 'office@homestarhvac.ca') return [];
    const p = P(); if (!p || S.revise) return [];   // revising: the filed rows already hold the Office fill (and any removed days stay removed)
    const G = (S.edits && S.edits.gaps) || {}; const DR = S.drive || {}; const out = []; const len = (r) => mins(r.end_t) - mins(r.start_t);
    const hasTravel = (e) => /travel|returned|drove/i.test(String(e.note || ''));
    // v27 (Jacob): a drive between the office and a job is the same both ways - once he gives it (or the map has it) for a job, the other direction uses it too
    const JD = {}; Object.values(G).forEach(a => { if (!a || a.t === 'ask') return;
      if (a.t === 'split' && +a.tr) { const j = a.nj || a.pj; if (j && !JD[j]) JD[j] = +a.tr; }
      if (a.t === 'office3') { if (a.pj && +a.back) JD[a.pj] = JD[a.pj] || +a.back; if (a.nj && +a.tr) JD[a.nj] = JD[a.nj] || +a.tr; } });
    const ans = (id, mapKey, job, mapAlt) => { const a = G[id]; if (a && a.t === 'ask') return null; if (a) return { ...a, src: 'you' };
      if (job && JD[job]) return { t: 'split', tr: JD[job], src: 'you' };
      const m = (mapAlt && mapAlt()) || (DR[id] && DR[id][mapKey]); return m ? { t: 'split', tr: m, src: 'map' } : null; };
    for (let d = p.start_date; d <= p.end_date; d = addDays(d, 1)) {
      const wd = D(d).getDay(); if (wd === 0 || wd === 6) continue;
      const rs = list.filter(e => e.work_date === d && len(e) > 0).sort((a, b) => mins(a.start_t) - mins(b.start_t));
      const jobs = rs.filter(e => !e.sick); const add = [];
      const drive = (id, j, s, e, side, src, txt) => ({ id, work_date: d, job_no: j.job_no, customer: j.customer || '', dept: j.dept, start_t: hm(s), end_t: hm(e), auto: true, gapId: id, into: j.id, side, mins: e - s, src, note: txt });
      const office = (id, s, e, note, gapId) => ({ id, work_date: d, job_no: 'Office', customer: '', dept: 'O', start_t: hm(s), end_t: hm(e), auto: true, gap: gapId ? 'ans' : '', gapId: gapId || '', note });
      if (jobs.length && jobs.length === rs.length) {
        const f = jobs[0]; const jx0 = { nj: f.job_no, nc: f.customer || '', pj: '', pc: '' };
        // morning
        const g0 = mins(f.start_t) - DAY_START, id0 = 'gap:' + d + ':0';
        if (g0 >= 6) {
          if (hasTravel(f)) add.push(office(id0 + ':o', DAY_START, mins(f.start_t), 'Office from 8:00'));
          else { const a = ans(id0, 'out', f.job_no);
            if (!a) add.push({ ...jx0, id: id0, work_date: d, job_no: 'Office', customer: '', dept: 'O', start_t: hm(DAY_START), end_t: hm(mins(f.start_t)), auto: true, gap: 'ask', gapStart: true, gapId: id0, flag: `How long was the drive to ${f.job_no}?`, note: 'Office from 8:00 - the drive comes off the end of it and goes on the job' });
            else { const t = Math.max(0, Math.min(g0, Math.round(+a.tr || 0))); const e0 = mins(f.start_t);
              if (g0 - t > 0) add.push(office(id0 + ':o', DAY_START, e0 - t, 'Office from 8:00'));
              if (t > 0) add.push(drive(id0, f, e0 - t, e0, 'before', a.src, `incl. ${t} min drive to the job (${a.src === 'map' ? 'map time' : 'you'})`)); } }
        }
        // between jobs
        let end = mins(f.end_t), pv = f;
        jobs.slice(1).forEach((j, i) => { const s = mins(j.start_t); const g = s - end; const id = (g <= AUTO_TRAVEL ? 'trv:' : 'gap:') + d + ':' + (i + 1);
          const jx = { nj: j.job_no, nc: j.customer || '', pj: pv.job_no, pc: pv.customer || '' };
          if (g > 0 && g <= AUTO_TRAVEL) add.push(drive(id, j, end, s, 'before', 'auto', `incl. ${g} min drive from ${pv.job_no}`));
          else if (g > 0) { const a = G[id] && G[id].t !== 'ask' ? G[id] : null;
            if (!a) add.push({ ...jx, id, work_date: d, job_no: 'Gap', customer: `${g} min before ${j.job_no}`, dept: 'O', start_t: hm(end), end_t: hm(s), auto: true, gap: 'ask', gapId: id, flag: 'Travel, Office, a split, or back to the office? Pick below', note: `${g} min between jobs` });
            else if (a.t === 'travel') add.push(drive(id, j, end, s, 'before', 'you', `incl. ${g} min drive from ${pv.job_no}`));
            else if (a.t === 'office') add.push(office(id + ':o', end, s, 'Office between jobs (you picked Office)', id));
            else if (a.t === 'office3') { const bk = Math.max(0, Math.min(g, Math.round(+a.back || 0))), t2 = Math.max(0, Math.min(g - bk, Math.round(+a.tr || 0)));
              if (bk > 0) add.push(drive(id + ':b', pv, end, end + bk, 'after', 'you', `incl. ${bk} min drive back to the office`));
              if (g - bk - t2 > 0) add.push(office(id + ':o', end + bk, s - t2, 'Office between jobs', id));
              if (t2 > 0) add.push(drive(id, j, s - t2, s, 'before', 'you', `incl. ${t2} min drive from the office`)); }
            else { const t = Math.max(0, Math.min(g, Math.round(+a.tr || 0)));
              if (g - t > 0) add.push(office(id + ':o', end, s - t, `Office (split: ${g - t} min office / ${t} min drive)`, id));
              if (t > 0) add.push(drive(id, j, s - t, s, 'before', 'you', `incl. ${t} min drive to the job`)); } }
          if (mins(j.end_t) >= end) pv = j; end = Math.max(end, mins(j.end_t)); });
        // end of day: drive back from the last job
        const idE = 'end:' + d;
        if (!hasTravel(pv)) { const a = ans(idE, 'back', pv.job_no, () => (jobs[0].job_no === pv.job_no && DR['gap:' + d + ':0'] && DR['gap:' + d + ':0'].out) || 0);
          if (!a) add.push({ nj: '', nc: '', pj: pv.job_no, pc: pv.customer || '', id: idE, work_date: d, job_no: pv.job_no, customer: pv.customer || '', dept: pv.dept, start_t: hm(end), end_t: hm(end + END_GUESS), auto: true, gap: 'ask', gapEnd: true, gapId: idE, flag: `How long was the drive back from ${pv.job_no}?`, note: `Showing ${END_GUESS} min until you answer` });
          else { const t = Math.max(0, Math.round(+a.tr || 0)); if (t > 0) add.push(drive(idE, pv, end, end + t, 'after', a.src, `incl. ${t} min drive back (${a.src === 'map' ? 'map time' : 'you'})`)); } }
      }
      out.push(...add);
      const have = [...rs, ...add].reduce((a, e) => a + len(e), 0);
      const need = Math.round((OFFICE_DAY * 60 - have) / 6) * 6; if (need <= 0) continue;
      const last = rs.length ? Math.max(...[...rs, ...add].map(e => mins(e.end_t))) : null;
      const s = rs.length ? last : DAY_START; const e = Math.min(s + need, 24 * 60 - 1); if (e <= s) continue;
      out.push({ id: 'off:' + d, work_date: d, job_no: 'Office', customer: '', dept: 'O', start_t: hm(s), end_t: hm(e), auto: true,
        note: rs.length ? `Office: ${OFFICE_DAY} h day minus ${(have / 60).toFixed(1)} h jobs + drives` : `Office: full ${OFFICE_DAY} h day (no HCP time)`,
        flag: rs.length ? '' : 'No Housecall Pro time this weekday - remove this Office row if Jacob was off' });
    }
    return out;
  };
  // v23 2026-12-07 (Jacob): MAP DRIVE TIMES. One 'Working from' address (saved on his board as board/timesheet {from}); job addresses come from the
  // Customers records (job # in visits / installs / service calls, then customer name) or his schedule copy. Drive time = OpenStreetMap
  // (Nominatim geocode + OSRM route), rounded up to 5 min, shown as a suggestion on each drive question - he still picks/confirms.
  // Multi-site company jobs (e.g. Sercon 2456-xx) get no suggestion (the customer address is the company's office, not the house).
  async function loadFrom() {
    if (S.fromAddr != null) return;
    try { const { data } = await sb.from('board_docs').select('data').eq('collection', 'board').eq('doc_id', 'timesheet').eq('owner_id', me.id).maybeSingle(); S.fromAddr = (data && data.data && data.data.from) || ''; }
    catch (e) { S.fromAddr = ''; }
    if (!S.fromAddr) { try { S.fromAddr = localStorage.getItem('ts_from') || ''; } catch (e) {} }
  }
  async function saveFrom(v) {
    S.fromAddr = v; try { localStorage.setItem('ts_from', v); } catch (e) {}
    try { const { error } = await sb.rpc('board_merge', { p_owner: me.id, p_collection: 'board', p_doc: 'timesheet', p_patch: { from: v } }); if (error) throw error; } catch (e) {}
  }
  async function loadJobAddrs() {
    if (S.jobAddr) return; S.jobAddr = { job: {}, cust: {}, hcp: {} };
    try { const { data } = await sb.from('board_docs').select('data').eq('collection', 'board').eq('doc_id', 'job_addresses').eq('owner_id', me.id).maybeSingle(); Object.assign(S.jobAddr.hcp, (data && data.data && data.data.jobs) || {}); } catch (e) {}
    try {
      const { data } = await sb.from('board_docs').select('data').eq('collection', 'customers').is('owner_id', null).limit(1000);
      (data || []).forEach(({ data: c }) => { try { if (!c || c.removed || !c.address) return; const a = String(c.address);
        if (c.name) S.jobAddr.cust[String(c.name).toLowerCase().trim()] = a;
        ['visits', 'installs', 'serviceCalls', 'jobs'].forEach(k => (Array.isArray(c[k]) ? c[k] : []).forEach(v => { const j = v && (v.job || v.num || v.job_no); if (j) S.jobAddr.job[String(j)] = a; })); } catch (e) {} });
    } catch (e) {}
    try {
      const { data } = await sb.from('board_docs').select('data').eq('collection', 'board').eq('doc_id', 'schedule').eq('owner_id', me.id).maybeSingle();
      ((data && data.data && data.data.items) || []).forEach(x => { const a = x.site || x.address; if (a && (x.num || x.parent)) S.jobAddr.job[String(x.num || x.parent)] = S.jobAddr.job[String(x.num || x.parent)] || a; });
    } catch (e) {}
  }
  const multiSite = (job, cust) => !(S.jobAddr && S.jobAddr.hcp[String(job)]) && /-\d+$/.test(String(job || '')) || /sercon|refrigeration|ltd|inc\b|projects|construction|strata/i.test(String(cust || ''));
  function addrOf(job, cust) {
    if (!S.jobAddr) return ''; if (S.jobAddr.hcp[String(job)]) return S.jobAddr.hcp[String(job)];   // Board Check's HCP job/site addresses win
    if (multiSite(job, cust)) return '';
    return S.jobAddr.job[String(job)] || S.jobAddr.cust[String(cust || '').toLowerCase().trim()] || '';
  }
  const geoC = (() => { try { return JSON.parse(localStorage.getItem('ts_geo2') || '{}'); } catch (e) { return {}; } })();
  let geoLast = 0;
  async function geo(a) {
    const k = a.toLowerCase().trim(); if (geoC[k] !== undefined) return geoC[k];
    const wait = 1100 - (Date.now() - geoLast); if (wait > 0) await new Promise(r => setTimeout(r, wait)); geoLast = Date.now();
    // v26: HCP addresses often carry a unit (#105) and postal code that the map can't match - try cleaner versions before giving up
    const clean = a.replace(/,?\s*[A-Z]\d[A-Z]\s?\d[A-Z]\d\b/i, '').replace(/\s*(#|unit|apt\.?|suite)\s*[\w-]+/ig, '').replace(/\s+,/g, ',').trim();
    const tries = [...new Set([a, clean, clean.split(',').slice(0, 2).join(',')])].filter(Boolean); geoC[k] = null;
    for (const q of tries) { if (q !== tries[0]) { await new Promise(r => setTimeout(r, 1100)); geoLast = Date.now(); }
      try { const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ca&q=' + encodeURIComponent(/\bBC\b|British Columbia/i.test(q) ? q : q + ', BC'));
        const j = await r.json(); if (j && j[0]) { geoC[k] = [+j[0].lon, +j[0].lat]; break; } } catch (e) { return null; } }
    try { localStorage.setItem('ts_geo2', JSON.stringify(geoC)); } catch (e) {}
    return geoC[k];
  }
  const routeC = {};
  async function driveMin(a, b) {
    if (!a || !b) return null; const k = a + '|' + b; if (routeC[k] !== undefined) return routeC[k];
    const [p, q] = [await geo(a), await geo(b)]; if (!p || !q) return (routeC[k] = null);
    try { const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${p[0]},${p[1]};${q[0]},${q[1]}?overview=false`); const j = await r.json();
      const s = j && j.routes && j.routes[0] && j.routes[0].duration; routeC[k] = s ? Math.max(5, Math.ceil(s / 60 / 5) * 5) : null; } catch (e) { routeC[k] = null; }
    return routeC[k];
  }
  async function loadDrive() {
    S.drive = S.drive || {}; await Promise.all([loadFrom(), loadJobAddrs()]); if (dead) return;
    const rows = (S.res && S.res.rows || []).filter(r => r.gap === 'ask'); let changed = false;
    for (const r of rows) {
      if (S.drive[r.gapId] && S.drive[r.gapId].from === S.fromAddr) continue;
      const na = addrOf(r.nj, r.nc), pa = r.pj ? addrOf(r.pj, r.pc) : '';
      const d = { from: S.fromAddr, na: !!na, multi: multiSite(r.nj, r.nc) };
      if (r.gapStart) d.out = S.fromAddr ? await driveMin(S.fromAddr, na) : null;
      else if (r.gapEnd) { d.na = !!pa; d.multi = !pa && multiSite(r.pj, r.pc); d.back = S.fromAddr ? await driveMin(pa, S.fromAddr) : null; }
      else { d.direct = await driveMin(pa, na); if (S.fromAddr) { d.back = await driveMin(pa, S.fromAddr); d.out = await driveMin(S.fromAddr, na); } }
      S.drive[r.gapId] = d; changed = true; if (dead) return;
    }
    if (changed && S.phase === 'res' && !body.querySelector('.gaps:not([hidden]) input:focus')) { S.res = build(eff()); drawRes(); }
  }
  function driveHint(x) {
    if (!S.fromAddr) return '<div class="note">Map: add where you work from (top of the sheet) to get drive times</div>';
    const d = (S.drive || {})[x.gapId]; if (!d) return '<div class="note">Map: working out the drive…</div>';
    if (x.gapEnd) return d.back ? `<div class="mapb">Map: about <b>${d.back} min</b> back to where you work <button class="btn" data-gapq="${esc(x.gapId)}|${d.back}">Use ${d.back} min</button></div>` : `<div class="note">Map: ${d.multi ? 'no suggestion - multi-site job, the HCP address is the company office' : d.na ? "couldn't find that route" : 'no address on file for this job yet'}</div>`;
    if (d.multi) return '<div class="note">Map: no suggestion - multi-site job, the HCP address is the company office</div>';
    if (!d.na) return '<div class="note">Map: no address on file for this job yet</div>';
    if (x.gapStart) return d.out ? `<div class="mapb">Map: about <b>${d.out} min</b> from where you work <button class="btn" data-gapq="${esc(x.gapId)}|${d.out}">Use ${d.out} min</button></div>` : (S.fromAddr ? '<div class="note">Map: couldn\'t find that route</div>' : '');
    return `<div class="mapb">Map: ${d.direct ? `job to job about <b>${d.direct} min</b>` : ''}${d.back && d.out ? `${d.direct ? ' · ' : ''}via the office <b>${d.back} + ${d.out} min</b>` : ''}${d.direct ? ` <button class="btn" data-gapuse="${esc(x.gapId)}|${d.direct}">Travel ${d.direct} min, rest Office</button>` : ''}${d.back && d.out ? ` <button class="btn" data-gapuse3="${esc(x.gapId)}|${d.back}|${d.out}">Back to office ${d.back} + ${d.out}</button>` : ''}</div>`;
  }
  function fromBox() {
    if (!/^jacob\b/i.test(String((people.find(x => x.id === S.person) || {}).name || '')) || !S.canEdit) return '';
    return S.fromEdit || !S.fromAddr ? `<div class="bankbox"><b>Where do you work from?</b> <span class="small muted">Used for map drive times to and from jobs.</span><div class="gaps"><input id="wfrom" style="flex:1;min-width:200px;width:auto" placeholder="Street address, town" value="${esc(S.fromAddr || '')}"><button class="btn pri" data-wfsave>Save</button></div></div>`
      : `<div class="small muted" style="margin-top:6px">Working from: <b>${esc(S.fromAddr)}</b> <button class="gapc" data-wfedit>Change</button></div>`;
  }
  function setGap(id, a) { S.edits.gaps = S.edits.gaps || {}; const r = ((S.res && S.res.rows) || []).find(x => x.gapId === id) || {}; S.edits.gaps[id] = { ...a, nj: r.nj || '', pj: r.pj || '' }; }
  // ---------- v28 2026-12-07 (Jacob): CALENDAR REVIEW (mockups/timesheet-calendar-mock.html) - Jacob's sheets only ----------
  // After Generate the 2 weeks show as a calendar (weekday columns, 5 AM-7 PM, 8:00 line); days that need help are yellow with 'N to fix';
  // 'Needs your help' under it; tapping a day (or its line) opens the DAY EDITOR: every row editable (start, end, type, job), add / remove rows,
  // quick Whole day Office / I was off / Sick day / Fill gaps with Office, drive minutes (quick buttons or any number). Answering only drive
  // questions keeps the automation (same as the drive buttons); any other change saves the whole day as edited rows (S.edits.days[date]) with a reason.
  const isJ = () => { const who = people.find(x => x.id === S.person) || {}; return /^jacob\b/i.test(String(who.name || '')) || String(who.email || '').toLowerCase() === 'office@homestarhvac.ca'; };
  const CC = { I: '#2f6fd6', S: '#d9772e', M: '#2f9e62', O: '#64748b' };
  const dayRows = (d) => finalRows().filter(r => r.date === d).sort((a, b) => a.s - b.s);
  const dayH = (d) => dayRows(d).reduce((a, r) => a + rh(r.e - r.s), 0);
  function needs(d) { const R = dayRows(d), o = [];
    R.forEach(r => { if (r.gap === 'ask') o.push({ b: 1, t: r.gapStart ? `How long was the drive to ${r.nj}?` : r.gapEnd ? `How long was the drive back from ${r.pj}?` : `${r.e - r.s} min between jobs - drive, office or both?` });
      if (r.flag && !r.edited && /No Housecall Pro time/.test(r.flag)) o.push({ t: 'No HCP time - Office day, off or sick?' }); });
    if (dayH(d) > 10.0001) o.push({ t: `Over 10 h (${f1(dayH(d))} h) - check the times` }); return o; }
  function calView() {
    const p = P(); const all = []; for (let d = p.start_date; d <= p.end_date; d = addDays(d, 1)) all.push(d);
    const days = all.filter(d => { const w = D(d).getDay(); return (w && w < 6) || dayRows(d).length; });
    const R = finalRows(); const t0 = Math.min(300, ...R.map(r => r.s)), t1 = Math.max(1140, ...R.map(r => r.e)); const PX = 0.62, H = (t1 - t0) * PX;
    const weeks = []; days.forEach(d => { const k = addDays(d, -((D(d).getDay() + 6) % 7)); let w = weeks.find(x => x.k === k); if (!w) weeks.push(w = { k, d: [] }); w.d.push(d); });
    const hrs = [6, 8, 10, 12, 14, 16, 18].filter(h => h * 60 >= t0 && h * 60 <= t1);
    const blk = (x) => { const top = (x.s - t0) * PX, ht = Math.max(3, (x.e - x.s) * PX); const c = CC[x.dept] || CC.O;
      if (x.gap === 'ask') return `<div class="cb ask" style="top:${top}px;height:${ht}px">${ht > 14 ? (x.gapStart ? 'Office · drive?' : x.gapEnd ? 'drive back?' : 'drive / office?') : ''}</div>`;
      if (x.sick) return `<div class="cb off" style="--c:#d9534f;top:${top}px;height:${ht}px">${ht > 14 ? 'Sick day' : ''}</div>`;
      const dv = (x.drives || []).map(v => { const s = v.side === 'before' ? x.s : x.e - v.min; return `<i class="dv" style="top:${(s - x.s) * PX}px;height:${v.min * PX}px"></i>`; }).join('');
      return `<div class="cb ${x.dept === 'O' ? 'off' : ''}" style="--c:${c};top:${top}px;height:${ht}px">${dv}<span>${ht > 14 ? esc(x.job === 'Office' ? 'Office' : x.job + ' ' + (x.customer || '')) : ''}</span>${ht > 30 && x.flag && !x.edited ? '<small>no HCP time</small>' : ''}</div>`; };
    const bankB = (d) => (S.res.bank || []).filter(b => b.date === d).map(b => `<div class="cb bk" style="top:${(mins(b.to) - t0) * PX}px;height:${Math.max(3, (mins(b.from) - mins(b.to)) * PX)}px">${(mins(b.from) - mins(b.to)) * PX > 14 ? 'to bank' : ''}</div>`).join('');
    const help = days.map(d => [d, needs(d)]).filter(x => x[1].length); const nb = help.reduce((a, x) => a + x[1].filter(y => y.b).length, 0);
    return `<div class="cal-leg"><span><i style="background:${CC.I}"></i>Install</span><span><i style="background:${CC.S}"></i>Service</span><span><i style="background:${CC.M}"></i>Maintenance</span><span><i class="lo"></i>Office</span><span><i class="ld"></i>Drive (part of the job)</span><span><i class="la"></i>Needs an answer</span><span><i class="lb"></i>Over 80 h → bank</span></div>
    ${weeks.map((w, wi) => `<div class="cal-wk"><div class="cal-wh"><span>Week ${wi + 1}</span><span>${f1(w.d.reduce((a, d) => a + dayH(d), 0))} h</span></div><div class="cal-sc"><div class="cal" style="grid-template-columns:40px repeat(${w.d.length},minmax(96px,1fr))"><div class="cal-h0"></div>
      ${w.d.map(d => { const n = needs(d), h = dayH(d); return `<div class="cal-h${n.length ? ' need' : ''}" data-cday="${d}"><span>${fmtD(d, { weekday: 'short', month: 'short', day: 'numeric' })}</span><span>${n.length ? `<b class="hb">${n.length} to fix</b>` : ''}${h > 10.0001 ? `<b class="ov">⚠ ${f1(h)}</b>` : `<small>${f1(h)} h</small>`}</span></div>`; }).join('')}
      <div class="cal-t" style="height:${H}px">${hrs.map(h => `<div style="top:${(h * 60 - t0) * PX}px">${h > 12 ? h - 12 : h}${h >= 12 ? 'p' : 'a'}</div>`).join('')}</div>
      ${w.d.map(d => `<div class="cal-d${needs(d).length ? ' need' : ''}" data-cday="${d}" style="height:${H}px">${hrs.map(h => `<div class="hl${h === 8 ? ' d8' : ''}" style="top:${(h * 60 - t0) * PX}px"></div>`).join('')}${dayRows(d).map(blk).join('')}${bankB(d)}</div>`).join('')}
    </div></div></div>`).join('')}
    ${!S.canEdit ? `<div class="cal-ok" style="color:var(--muted);border-color:var(--line)">Filed - tap Edit &amp; re-file to change a day</div>` : help.length ? `<div class="cal-help"><h4>${help.length} day${help.length > 1 ? 's' : ''} need${help.length > 1 ? '' : 's'} your help${nb ? ` · ${nb} to answer before sending` : ''}</h4><div class="small muted">Tap a day to open it - same as tapping it on the calendar</div>
      ${help.map(([d, q]) => `<div class="cal-hr" data-cday="${d}"><b>${fmtD(d, { weekday: 'short', month: 'short', day: 'numeric' })}</b><ul>${q.map(y => `<li${y.b ? ' class="bl"' : ''}>${esc(y.t)}</li>`).join('')}</ul><span>Fix →</span></div>`).join('')}</div>` : `<div class="cal-ok">✓ Every day is answered - ready to send</div>`}
    <div class="small muted" style="margin-top:6px"><button class="gapc" data-clist>${S.showList ? 'Hide the row list' : 'Show as a list'}</button></div>`;
  }
  // ---- day editor ----
  let ER = null; const TYN = { I: 'Install job', S: 'Service job', M: 'Maintenance job', O: 'Office', D: 'Drive', K: 'Sick day (paid)', Q: 'Drive or office?' };
  function openDay(d) { modal.onclick = dayClick; modal.onchange = dayChange;
    const rows = []; dayRows(d).forEach(x => { const job = { job: x.job, cust: x.customer || '', dept: x.dept };
      if (x.gap === 'ask' && x.gapStart) { rows.push({ t: 'O', s: x.s, e: x.e }); rows.push({ t: 'D', s: x.e, e: x.e, q: true, gapId: x.gapId, job: x.nj, cust: x.nc, dept: (dayRows(d).find(r => r.job === x.nj) || {}).dept || 'S', before: true }); return; }
      if (x.gap === 'ask' && x.gapEnd) { rows.push({ t: 'D', s: x.s, e: x.s, q: true, gapId: x.gapId, job: x.pj, cust: x.pc, dept: x.dept, before: false }); return; }
      if (x.gap === 'ask') { rows.push({ t: 'Q', s: x.s, e: x.e, q: true, gapId: x.gapId, job: x.nj, cust: x.nc, dept: 'O' }); return; }
      if (x.sick) { rows.push({ t: 'K', s: x.s, e: x.e }); return; }
      if (x.dept === 'O' && /^office$/i.test(x.job)) { rows.push({ t: 'O', s: x.s, e: x.e, flag: x.flag && !x.edited }); return; }
      let s = x.s, e = x.e; (x.drives || []).forEach(v => { if (v.side === 'before') { rows.push({ t: 'D', s, e: s + v.min, ...job, gapId: v.gapId }); s += v.min; } });
      const after = (x.drives || []).filter(v => v.side !== 'before'); after.forEach(v => { e -= v.min; });
      rows.push({ t: x.dept, s, e, ...job, note: String(x.note || '').split(' | ').filter(z => !/^incl\. /.test(z)).join(' | ') });
      let a = e; after.forEach(v => { rows.push({ t: 'D', s: a, e: a + v.min, ...job, gapId: v.gapId }); a += v.min; }); });
    rows.filter(r => r.q && r.t === 'D' && !r.before).forEach(r => { const o = rows.find(x => x.t === 'O' && x.s > r.s && x.s <= r.s + 20); if (o) o.s = r.s; });   // the 15-min placeholder goes back to Office until answered
    ER = { d, rows, ans: {}, dirty: false, err: '' }; drawDay();
  }
  function setDrv(r, n) { const R = ER.rows; if (r.before || R.some(j => 'ISM'.includes(j.t) && j.s === r.e)) { const o = R.find(x => x.t === 'O' && x.e === r.s); r.s = r.e - n; if (o) o.e = Math.max(o.s, r.s); }
    else { const o = R.find(x => x.t === 'O' && x.s === r.e); r.e = r.s + n; if (o) o.s = Math.min(o.e, r.e); } if (r.q && r.gapId) ER.ans[r.gapId] = n; r.q = false; }
  function drawDay() {
    const R = ER.rows.slice().sort((a, b) => a.s - b.s || (a.t === 'D' && a.before ? -1 : 0)); const tot = R.reduce((a, r) => a + Math.max(0, r.e - r.s), 0) / 60;
    const S0 = Math.min(300, ...R.map(r => r.s)), S1 = Math.max(1140, ...R.map(r => r.e)), pc = m => ((m - S0) / (S1 - S0) * 100);
    const ov = R.some((r, i) => i && r.s < R[i - 1].e && r.e > r.s && R[i - 1].e > R[i - 1].s); const has = !!(S.edits.days || {})[ER.d];
    modal.innerHTML = `<div class="modal"><div class="sheet dayed"><div class="dh2"><div><h3>Edit ${fmtD(ER.d, { weekday: 'long', month: 'short', day: 'numeric' })}</h3><div class="small muted">Change any time, type or job · add or remove rows · the calendar updates when you save</div></div><button class="btn" data-dx>✕</button></div>
      <div class="dstrip">${R.filter(r => r.e > r.s).map(r => `<i class="${r.t === 'O' ? 'o' : r.t === 'D' ? 'd' : r.t === 'Q' ? 'q' : ''}" style="--c:${CC[r.t] || CC[r.dept] || CC.O};left:${pc(r.s)}%;width:${Math.max(.6, pc(r.e) - pc(r.s))}%">${r.e - r.s >= 45 ? esc(r.t === 'O' ? 'Office' : r.t === 'D' ? 'drive' : r.t === 'K' ? 'Sick' : r.job || '') : ''}</i>`).join('')}</div>
      <div class="dtick">${[6, 8, 10, 12, 14, 16, 18].filter(h => h * 60 >= S0 && h * 60 <= S1).map(h => `<span style="left:${pc(h * 60)}%">${h > 12 ? h - 12 : h}${h >= 12 ? 'p' : 'a'}</span>`).join('')}</div>
      <div class="dq"><button data-dq="office">Whole day Office (8–4)</button><button data-dq="off">I was off</button><button data-dq="sick">Sick day</button><button data-dq="fill">Fill gaps with Office</button>${has ? '<button data-dq="reset">Undo my day changes</button>' : ''}</div>
      <div class="dtab"><table><tr><th>Start</th><th>End</th><th>Type</th><th>Job # · customer</th><th>Hours</th><th></th></tr>
      ${R.map(r => { const i = ER.rows.indexOf(r); return `<tr class="${r.q ? 'q' : ''}"><td><input type="time" value="${hm(r.s)}" data-df="s" data-di="${i}"></td><td><input type="time" value="${hm(r.e)}" data-df="e" data-di="${i}"></td>
        <td><select data-df="t" data-di="${i}">${(r.t === 'Q' ? ['Q', 'D', 'O'] : ['I', 'S', 'M', 'O', 'D', 'K']).map(k => `<option value="${k}"${r.t === k ? ' selected' : ''}>${TYN[k]}</option>`).join('')}</select>
          ${r.t === 'D' ? `<div class="dmin">${r.q ? [10, 15, 20, 30, 45].map(n => `<button data-dm="${i}|${n}">${n}m</button>`).join('') : ''}<input type="number" min="1" max="300" placeholder="min" value="${r.q ? '' : r.e - r.s}" data-dc="${i}"><span>min${r.q ? ' - how long?' : ''}</span></div>` : r.flag ? '<div class="small" style="color:var(--warn)">no HCP time</div>' : ''}</td>
        <td>${['O', 'K', 'Q'].includes(r.t) ? '<span class="muted">-</span>' : `<input value="${esc(r.job ? r.job + (r.cust ? ' · ' + r.cust : '') : '')}" placeholder="e.g. 2495 · Eli St-Louis" data-df="job" data-di="${i}">`}</td>
        <td class="dhrs">${f1(rh(r.e - r.s))}</td><td><button class="ddel" data-dd="${i}" title="Remove">✕</button></td></tr>`; }).join('')}</table></div>
      <div class="dq"><button data-da="O">+ Office</button><button data-da="D">+ Drive</button><button data-da="J">+ Job</button></div>
      ${ov ? '<div class="err">Two rows overlap - fix the times before saving</div>' : ''}${ER.err ? `<div class="err">${esc(ER.err)}</div>` : ''}
      <div class="dfoot"><b>${f1(tot)} h</b><input id="dreason" placeholder="Reason for the change (goes in the Excel notes)${ER.dirty ? '' : ' - not needed for drive answers'}" value="${esc(ER.reason || '')}"><button class="btn" data-dx>Cancel</button><button class="btn pri" data-dsave>Save day</button></div></div></div>`;
  }
  function dayClick(e) {
    const g = (k) => e.target.closest('[' + k + ']'); let x;
    if (g('data-dx')) { modal.innerHTML = ''; ER = null; return; }
    const keepR = () => { const i = modal.querySelector('#dreason'); if (i) ER.reason = i.value; };
    if ((x = g('data-dm'))) { keepR(); const [i, n] = x.dataset.dm.split('|').map(Number); setDrv(ER.rows[i], n); return drawDay(); }
    if ((x = g('data-dd'))) { keepR(); ER.rows.splice(+x.dataset.dd, 1); ER.dirty = true; return drawDay(); }
    if ((x = g('data-da'))) { keepR(); const last = ER.rows.reduce((a, r) => Math.max(a, r.e), 480); const k = x.dataset.da; ER.rows.push({ t: k === 'J' ? 'S' : k, s: last, e: last + (k === 'D' ? 20 : 60), job: '', cust: '', dept: k === 'O' ? 'O' : 'S' }); ER.dirty = true; return drawDay(); }
    if ((x = g('data-dq'))) { keepR(); const q = x.dataset.dq; ER.dirty = true;
      if (q === 'office') ER.rows = [{ t: 'O', s: 480, e: 960 }]; if (q === 'off') ER.rows = []; if (q === 'sick') ER.rows = [{ t: 'K', s: 480, e: 960 }];
      if (q === 'fill') { const R = ER.rows.slice().sort((a, b) => a.s - b.s); let c = 480; const add = []; R.forEach(r => { if (r.s > c && r.t !== 'Q') add.push({ t: 'O', s: c, e: r.s }); c = Math.max(c, r.e); }); ER.rows.push(...add); }
      if (q === 'reset') { delete S.edits.days[ER.d]; modal.innerHTML = ''; ER = null; return recompute(); }
      return drawDay(); }
    if (g('data-dsave')) { keepR(); const reason = (ER.reason || '').trim(); const R = ER.rows.slice().sort((a, b) => a.s - b.s);
      if (R.some(r => r.q && r.t === 'D')) { ER.err = 'Put in the drive time (minutes) first.'; return drawDay(); }
      if (R.some(r => r.t === 'Q')) { ER.err = 'Pick Drive or Office for the gap between jobs (or split it with + Drive).'; return drawDay(); }
      if (!ER.dirty) { Object.entries(ER.ans).forEach(([id, n]) => setGap(id, { t: 'split', tr: n })); modal.innerHTML = ''; ER = null; return recompute(); }
      if (!reason) { ER.err = 'Add a short reason - it goes in the Excel notes.'; return drawDay(); }
      const out = []; const jobs = R.filter(r => 'ISM'.includes(r.t));
      R.forEach(r => { if (r.e <= r.s && r.t !== 'D') return;
        if (r.t === 'D') { if (r.e <= r.s) return; const tg = jobs.find(j => j.job === r.job && (j.s === r.e || j.e === r.s)) || jobs.find(j => j.s === r.e || j.e === r.s);
          if (tg) { tg.drv = (tg.drv || []).concat([{ side: tg.s === r.e ? 'before' : 'after', min: r.e - r.s }]); if (tg.s === r.e) tg.s2 = Math.min(tg.s2 ?? tg.s, r.s); else tg.e2 = Math.max(tg.e2 ?? tg.e, r.e); return; }
          out.push({ job_no: r.job || 'Drive', customer: r.cust || '', dept: r.dept || 'O', start_t: hm(r.s), end_t: hm(r.e), note: `Drive (${r.e - r.s} min)`, reason }); return; }
        if (r.t === 'O') out.push({ job_no: 'Office', customer: '', dept: 'O', start_t: hm(r.s), end_t: hm(r.e), note: 'Office', reason });
        else if (r.t === 'K') out.push({ job_no: 'Sick day', customer: '', dept: 'O', start_t: hm(r.s), end_t: hm(r.e), sick: true, note: '', reason }); });
      jobs.forEach(j => { if (j.e <= j.s) return; out.push({ job_no: j.job || 'Job', customer: j.cust || '', dept: j.t, start_t: hm(j.s2 ?? j.s), end_t: hm(j.e2 ?? j.e), note: [j.note, ...(j.drv || []).map(v => `incl. ${v.min} min drive ${v.side === 'before' ? 'to the job' : 'back'}`)].filter(Boolean).join(' | '), reason }); });
      S.edits.days = S.edits.days || {}; S.edits.days[ER.d] = out; modal.innerHTML = ''; ER = null; return recompute(); }
  }
  function dayChange(e) { const el = e.target; if (!ER) return;
    if (el.matches('[data-dc]')) { const n = Math.round(+el.value); if (n > 0) { const ri = ER.rows[+el.dataset.dc]; if (!ri.q) ER.dirty = true; setDrv(ri, n); drawDay(); } return; }
    if (!el.matches('[data-df]')) return; const r = ER.rows[+el.dataset.di], f = el.dataset.df; ER.dirty = true;
    if (f === 's' || f === 'e') r[f] = mins(el.value); else if (f === 't') { r.t = el.value; if ('ISM'.includes(el.value)) r.dept = el.value; if (el.value !== 'Q') r.q = r.t === 'D' ? r.e <= r.s : false; }
    else { const [j, ...w] = el.value.split('·'); r.job = j.trim(); r.cust = w.join('·').trim(); }
    const i = modal.querySelector('#dreason'); if (i) ER.reason = i.value; drawDay(); }
  function recompute() { S.res = build(eff()); S.draw = null; S.noDraw = false; drawRes(); loadDrive(); }
  function editRow(id) {
    const p = P(); const E = S.edits; const src = id ? (eff().find(e => e.id === id) || {}) : {};
    const orig = id ? S.entries.find(e => e.id === id) : null; const days = []; for (let d = 0; d < 14; d++) days.push(addDays(p.start_date, d));
    const v = { date: src.work_date || days[0], job: src.job_no || '', cust: src.customer || '', dept: src.dept || 'S', s: (src.start_t || '08:00').slice(0, 5), e: (src.end_t || '09:00').slice(0, 5), sick: !!src.sick };
    const yr0 = String(v.date).slice(0, 4), left0 = SICK_DAYS - sickDays(S.sick, yr0, S.sheet && S.sheet.id) - new Set(eff().filter(e => e.sick && e.id !== id && String(e.work_date).slice(0, 4) === yr0).map(e => e.work_date)).size;
    modal.innerHTML = `<div class="modal"><div class="sheet"><h3>${id ? 'Edit row' : 'Add a row'}</h3>
      <label class="f">Pay as<select id="m_pay"><option value="w" ${v.sick ? '' : 'selected'}>Worked hours</option><option value="sick" ${v.sick ? 'selected' : ''}>Sick day (paid)</option></select></label>
      <div class="small muted" style="margin-top:4px">Paid sick days left in ${yr0}: <b>${Math.max(0, left0)} of ${SICK_DAYS}</b> (BC: ${SICK_DAYS} per calendar year). A sick day goes in the Sick column, not on a job.</div>
      <div class="row2"><label class="f">Day<select id="m_d">${days.map(d => `<option value="${d}" ${d === v.date ? 'selected' : ''}>${fmtD(d)}</option>`).join('')}</select></label>
        <label class="f">Dept<select id="m_dp">${Object.entries(DEPT).map(([k, l]) => `<option value="${k}" ${k === v.dept ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="f">Job #<input id="m_j" value="${esc(v.job)}" placeholder="e.g. 2456-75 or Office"></label>
        <label class="f">Customer<input id="m_c" value="${esc(v.cust)}"></label>
        <label class="f">Start<input id="m_s" type="time" value="${v.s}"></label><label class="f">End<input id="m_e" type="time" value="${v.e}"></label></div>
      <label class="f" style="margin-top:10px">Reason (shows on the sheet record)<input id="m_r" value="${esc((E.upd[id] || {}).reason || '')}" placeholder="e.g. forgot to stop my timer"></label>
      ${orig ? `<div class="small muted" style="margin-top:6px">HCP had ${fmtD(orig.work_date)} ${t12(orig.start_t)} – ${t12(orig.end_t)}.</div>` : ''}
      <div class="err" id="m_err"></div>
      <div class="acts"><button class="btn" data-x>Cancel</button>${id ? '<button class="btn" data-mdel style="color:var(--hot)">Remove row</button>' : ''}${id && E.upd[id] ? '<button class="btn" data-mres>Restore HCP time</button>' : ''}<button class="btn pri" data-msave>Save</button></div></div></div>`;
    const g = (k) => modal.querySelector('#' + k).value.trim(), er = modal.querySelector('#m_err');
    modal.onclick = (ev) => {
      if (ev.target.closest('[data-x]')) { modal.innerHTML = ''; return; }
      if (ev.target.closest('[data-mres]')) { delete E.upd[id]; modal.innerHTML = ''; return recompute(); }
      const reason = g('m_r');
      if (ev.target.closest('[data-mdel]')) {
        if (!reason) { er.textContent = 'Add a reason first.'; return; }
        if (id.startsWith('man')) E.add = E.add.filter(a => a.id !== id); else { E.del.push(id); S.removed = [...(S.removed || []), { ...src, reason }]; }
        modal.innerHTML = ''; return recompute();
      }
      if (ev.target.closest('[data-msave]')) {
        const st = g('m_s'), en = g('m_e');
        const sick = g('m_pay') === 'sick';
        if (sick) {
          const yr = g('m_d').slice(0, 4); const others = new Set(eff().filter(e => e.sick && e.id !== id && String(e.work_date).slice(0, 4) === yr).map(e => e.work_date));
          const used = sickDays(S.sick, yr, S.sheet && S.sheet.id) + others.size;
          if (eff().some(e => e.sick && e.id !== id && e.work_date === g('m_d'))) { er.textContent = 'That day already has a sick row.'; return; }
          if (used + 1 > SICK_DAYS + 1e-9) { er.textContent = `No paid sick days left in ${yr} (${f1(used)} of ${SICK_DAYS} used). Use banked hours instead, or remove the row.`; return; }
        }
        if (!sick && !g('m_j')) { er.textContent = 'Enter a job # (or Office).'; return; }
        if (!st || !en || mins(en) <= mins(st)) { er.textContent = 'End time has to be after the start time.'; return; }
        if (!reason) { er.textContent = 'Add a reason so the change is on record.'; return; }
        const rec = { work_date: g('m_d'), job_no: sick ? 'Sick' : g('m_j'), customer: sick ? '' : g('m_c'), dept: sick ? 'O' : g('m_dp'), start_t: st, end_t: en, reason, sick, flag: sick ? '' : (src.flag || ''), note: sick ? '' : (src.note || '') };
        if (!id) E.add.push({ id: 'man' + Date.now(), ...rec, note: '', flag: '', edited: true, manual: true });
        else if (id.startsWith('man')) Object.assign(E.add.find(a => a.id === id), rec);
        else E.upd[id] = rec;
        modal.innerHTML = ''; recompute();
      }
    };
  }
  async function startRevise() {
    const sh = S.sheet; if (!sh) return; await Promise.all([loadBank(S.person), loadSick(S.person)]);
    // this sheet's own bank/draw lines are replaced when it is re-filed: give them back for now
    const own = S.ledger.filter(l => l.timesheet_id === sh.id); S.ledger = S.ledger.filter(l => l.timesheet_id !== sh.id);
    S.bal = Math.round(S.ledger.reduce((a, l) => a + Number(l.hours), 0) * 100) / 100;
    const src = (sh.totals && sh.totals.src) || (sh.rows || []).filter(r => !r.drawn).map((r, i) => ({ id: 'f' + i, work_date: r.date, job_no: r.job, customer: r.customer, dept: String(r.dept || 'S')[0], start_t: r.start, end_t: r.end, note: r.note, flag: r.flag, edited: r.edited, reason: r.reason, sick: !!r.sick }));
    S.entries = src.map(e => ({ ...e })); S.edits = { upd: {}, del: [], add: [], gaps: {}, days: {} }; S.removed = []; S.revise = true;
    S.res = build(eff()); S.draw = null; S.noDraw = false; S.phase = 'res'; S.synced = sh.filed_at; drawRes();
    if (own.length) S.err = '';
  }
  function drawRows(addRows) {
    const r = S.res; const rows = [...r.rows.map(x => ({ ...x })), ...(addRows || [])].sort((a, b) => (a.date + hm(a.s)).localeCompare(b.date + hm(b.s)));
    const days = [...new Set(rows.map(x => x.date))];
    return `<div class="tl">${days.map(d => {
      const rs = rows.filter(x => x.date === d); const dh = rs.reduce((a, x) => a + rh(x.e - x.s), 0);
      return `<div class="tday"><span>${fmtD(d, { weekday: 'long', month: 'short', day: 'numeric' })}</span><span>${f1(dh)} h${dh > 10.0001 ? ' ⚠ over 10' : ''}</span></div>` + rs.map(x => {
        const tr = r.bank.filter(b => b.date === d && b.job === x.job && b.to === hm(x.e));
        const notes = `${x.reason ? `<div class="note">✎ ${esc(x.reason)}</div>` : ''}${x.flag && !x.edited ? `<div class="flag">⚑ ${esc(x.flag)}</div>` : ''}${x.note ? `<div class="note">${esc(x.note)}</div>` : ''}${x.gap === 'ask' && S.canEdit ? driveHint(x) : ''}${x.gap === 'ask' && (x.gapStart || x.gapEnd) && S.canEdit ? `<div class="gapb">${[10, 15, 20, 30, 45].map(n => `<button class="btn" data-gapq="${esc(x.gapId)}|${n}">${n} min</button>`).join('')}</div><div class="gaps"><label class="small">Other (minutes) <input inputmode="numeric" id="gsv-${esc(x.gapId)}" placeholder="e.g. 25"></label><button class="btn pri" data-gapok="${esc(x.gapId)}">OK</button></div>` : ''}${(x.drives || []).some(v => v.src !== 'auto') && S.canEdit ? `<div>${x.drives.filter(v => v.src !== 'auto').map(v => `<button class="gapc" data-gapask="${esc(v.gapId.replace(/:b$/, ''))}">Change the ${v.min} min drive ${v.side === 'before' ? 'to' : 'back from'} this job</button>`).join(' · ')}</div>` : ''}${x.gap === 'ask' && !x.gapStart && !x.gapEnd && S.canEdit ? `<div class="gapb"><button class="btn" data-gap="${esc(x.gapId)}|travel">Travel</button><button class="btn" data-gap="${esc(x.gapId)}|office">Office</button><button class="btn" data-gap="${esc(x.gapId)}|split">Split</button><button class="btn" data-gap="${esc(x.gapId)}|office3">Back to office</button></div><div class="gaps" id="g3-${esc(x.gapId)}" hidden><label class="small">Drive back to office (min) <input inputmode="numeric" id="g3b-${esc(x.gapId)}" value="${((S.drive || {})[x.gapId] || {}).back || 15}"></label><label class="small">Drive to next job (min) <input inputmode="numeric" id="g3t-${esc(x.gapId)}" value="${((S.drive || {})[x.gapId] || {}).out || 15}"></label><button class="btn pri" data-gap3ok="${esc(x.gapId)}">OK</button></div><div class="gaps" id="gs-${esc(x.gapId)}" hidden><label class="small">Minutes of travel (the rest is Office) <input inputmode="numeric" id="gsv-${esc(x.gapId)}" value="${((S.drive || {})[x.gapId] || {}).direct || 30}"></label><button class="btn pri" data-gapok="${esc(x.gapId)}">OK</button></div>` : ''}${x.gap === 'ans' && S.canEdit && !x.edited ? `<button class="gapc" data-gapreset="${esc(x.gapId)}">Change answer</button>` : ''}${tr.map(b => `<div class="trim">−${f1(b.hours)} h moved to the bank (ended ${t12(b.from)} → ${t12(b.to)})</div>`).join('')}`;
        return `<div class="te"><div class="tm"><div class="tj"><b>${esc(x.job)}</b> · ${esc(x.customer)}</div><div class="tt">${x.sick ? `<span class="pill sk">${ic('🤒 ')}Sick day (paid)</span>` : `${t12(hm(x.s))} – ${t12(hm(x.e))} ${x.gap === 'ask' && !x.gapStart && !x.gapEnd ? '<span class="pill gq">Travel or Office?</span>' : `<span class="pill ${x.dept}">${DEPT[x.dept]}</span>`}`}${x.drawn ? ' <span class="pill">banked</span>' : ''}${x.edited ? ' <span class="pill ed-p">edited</span>' : ''}</div></div><div class="th"><b>${f1(rh(x.e - x.s))}</b>${!x.drawn && S.canEdit ? `<button class="ed" data-edit="${esc(x.id)}" aria-label="Edit row">✎ Edit</button>` : ''}</div>${notes ? `<div class="tn">${notes}</div>` : ''}</div>`;
      }).join('');
    }).join('')}</div>${S.canEdit ? '<div class="acts" style="margin-top:8px"><button class="btn" data-addrow>+ Add a row</button></div>' : ''}${(S.removed || []).length ? `<div class="small muted" style="margin-top:6px">Removed: ${S.removed.map(r => `${esc(r.job_no)} ${fmtD(r.work_date)} (${esc(r.reason)})`).join('; ')}</div>` : ''}`;
  }
  function finalRows() {
    const add = (S.draw && S.draw.rows) || [];
    return [...S.res.rows, ...add].sort((a, b) => (a.date + hm(a.s)).localeCompare(b.date + hm(b.s)));
  }
  function totals(rows) { const byDept = { I: 0, S: 0, M: 0, O: 0 }; rows.filter(r => !r.sick).forEach(r => byDept[r.dept] = Math.round((byDept[r.dept] + rh(r.e - r.s)) * 10) / 10); return { byDept, total: Math.round(rows.reduce((a, r) => a + rh(r.e - r.s) * 10, 0)) / 10, sick: Math.round(rows.filter(r => r.sick).reduce((a, r) => a + rh(r.e - r.s) * 10, 0)) / 10 }; }
  function drawRes() {
    const p = P(); const r = S.res; const rows = finalRows(); const t = totals(rows); const who = people.find(x => x.id === S.person) || me;
    const flagged = rows.filter(x => x.flag).length; const banked = Math.round(r.bank.reduce((a, b) => a + b.hours, 0) * 10) / 10;
    const under = Math.round((80 - t.total) * 10) / 10; const canDraw = !S.draw && !S.noDraw && under > 0 && S.bal > 0.04;
    const filed = S.sheet && S.sheet.status === 'filed' && !S.revise; S.canEdit = !filed;
    body.innerHTML = `<div class="card"><h3>${esc(first(who))} · ${fmtD(p.start_date, { month: 'short', day: 'numeric' })} – ${fmtD(p.end_date, { month: 'short', day: 'numeric', year: 'numeric' })}</h3>
      <div class="tiles"><div class="tile big"><b>${f1(t.total)}</b><span>hours on the sheet</span></div>${Object.entries(t.byDept).filter(([, v]) => v).map(([k, v]) => `<div class="tile"><b>${f1(v)}</b><span>${DEPT[k]}</span></div>`).join('')}${t.sick ? `<div class="tile"><b>${f1(t.sick)}</b><span>Sick (paid)</span></div>` : ''}<div class="tile"><b>${f1(S.bal)}</b><span>banked hours available</span></div><div class="tile"><b>${f1(Math.max(0, SICK_DAYS - sickDays(S.sick, p.end_date.slice(0, 4), S.sheet && S.sheet.id) - new Set(rows.filter(x => x.sick && x.date.slice(0, 4) === p.end_date.slice(0, 4)).map(x => x.date)).size))}</b><span>sick days left ${p.end_date.slice(0, 4)}</span></div></div>
      <div class="small muted">HCP time last pulled: ${S.synced ? new Date(S.synced).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' }) : 'never'} — anything tracked after that isn't here yet.</div>${fromBox()}
      ${banked ? `<div class="warn"><b>Over 80 hours.</b> HCP shows ${f1(r.raw)} h. ${f1(banked)} h came off the longest days (marked in red below) and go to your bank at time and a half = <b>${f1(banked * 1.5)} banked hours</b>. The sheet Harlow gets shows ${f1(t.total)} h.</div>` : ''}
      ${S.draw ? `<div class="good"><b>${f1(S.draw.hours)} banked hours added</b>, bringing you to ${f1(t.total)} h. Balance after this: ${f1(S.bal - S.draw.hours)} h.</div>` : ''}
      ${canDraw ? `<div class="bankbox"><b>You're at ${f1(t.total)} hours — ${f1(under)} under 80.</b><br>You have <b>${f1(S.bal)} banked hours</b>. Want to use some to bring this pay period up?<div class="acts"><button class="btn pri" data-drawask>Yes, use banked hours</button><button class="btn" data-nodraw>No thanks</button></div></div>` : ''}
      ${flagged ? `<div class="warn">⚑ ${flagged} row${flagged > 1 ? 's' : ''} flagged for a look (see below). Fix the time in HCP and generate again, or send as is.</div>` : ''}
      ${isJ() ? calView() + (S.showList ? drawRows((S.draw && S.draw.rows) || []) : '') : drawRows((S.draw && S.draw.rows) || [])}
      ${S.revise ? `<div class="bankbox"><b>Revising a filed timesheet.</b> Edit what you need, then re-file. The original stays in Harlow untouched; the new file is <b>${esc(fileName(first(who), p, (S.sheet.revision || 0) + 1))}</b>.</div>` : ''}
      <div class="acts">${filed ? `<div class="good" style="flex:1">Already filed for this pay period (${esc(S.sheet.file_name)}). <button class="btn" data-revise style="min-height:34px;padding:6px 12px">✎ Edit &amp; re-file</button></div>` : (() => { const nq = isJ() ? finalRows().filter(x => x.gap === 'ask').length : 0; return `<button class="btn go" data-send style="margin-top:0${nq ? ';opacity:.55' : ''}">📤 ${S.revise ? 'Re-file to Harlow (revised)' : 'Send to Harlow Bookkeeping'}${nq ? ` · ${nq} left to answer` : ''}</button>`; })()}<button class="btn" data-again>Start over</button></div>
      <div class="small muted" style="margin-top:6px">Files as <b>${esc(fileName(first(who), p))}</b> in ${esc(folderOf(p))}.</div>
      ${S.err ? `<div class="err">${esc(S.err)}</div>` : ''}</div>`;
  }
  function drawAsk() {
    const t = totals(finalRows()); const max = Math.min(Math.round((80 - t.total) * 10) / 10, Math.floor(S.bal * 10) / 10);
    modal.innerHTML = `<div class="modal"><div class="sheet"><h3>Use banked hours</h3>
      <div class="tiles"><div class="tile"><b>${f1(t.total)}</b><span>this pay period</span></div><div class="tile"><b>${f1(S.bal)}</b><span>banked available</span></div><div class="tile"><b>${f1(max)}</b><span>most you can use</span></div></div>
      <label class="f">How many hours for this pay period?</label><div class="stepper"><button class="btn" data-dd="-1">−</button><input inputmode="decimal" id="dh" value="${f1(max)}"><button class="btn" data-dd="1">+</button></div>
      <div class="small muted">You can't go over 80 hours, and you can't use more than you've banked.</div><div class="err" id="derr"></div>
      <div class="acts"><button class="btn" data-x>Cancel</button><button class="btn pri" data-dnext>Next</button></div></div></div>`;
    const inp = modal.querySelector('#dh'), er = modal.querySelector('#derr');
    modal.onclick = (e) => {
      if (e.target.closest('[data-x]')) { modal.innerHTML = ''; return; }
      const dd = e.target.closest('[data-dd]'); if (dd) { inp.value = f1(Math.max(0.1, Math.min(max, (parseFloat(inp.value) || 0) + Number(dd.dataset.dd)))); return; }
      if (e.target.closest('[data-dnext]')) {
        const v = Math.round((parseFloat(inp.value) || 0) * 10) / 10;
        if (v <= 0) { er.textContent = 'Enter the hours to use.'; return; }
        if (v > max + 1e-9) { er.textContent = `Sorry, you can only use ${f1(max)} h — that brings you to ${f1(t.total + max)} h${max < Math.round((80 - t.total) * 10) / 10 ? ' (all your banked hours)' : ' (80 h)'}.`; return; }
        modal.innerHTML = `<div class="modal"><div class="sheet"><h3>Please confirm</h3><p>Add <b>${f1(v)} banked hours</b> to this timesheet, bringing it to a total of <b>${f1(t.total + v)} hours</b>?</p><p class="small muted">Your bank goes from ${f1(S.bal)} h to ${f1(S.bal - v)} h when you send it to Harlow.</p><div class="acts"><button class="btn" data-x>Back</button><button class="btn pri" data-dok>Yes, add them</button></div></div></div>`;
        modal.onclick = (e2) => { if (e2.target.closest('[data-x]')) { drawAsk(); return; } if (e2.target.closest('[data-dok]')) { applyDraw(v); modal.innerHTML = ''; drawRes(); } };
      }
    };
  }
  // drawn hours become their own rows with the ORIGINAL job # and dept (FIFO from the bank), on the lightest weekdays, never past 10 h a day
  function applyDraw(v) {
    const banks = S.ledger.filter(l => l.kind === 'bank' || l.kind === 'opening').map(l => ({ ...l, left: Number(l.hours) }));
    let used = -S.ledger.filter(l => l.kind === 'draw').reduce((a, l) => a + Number(l.hours), 0);
    for (const b of banks) { const u = Math.min(b.left, used); b.left -= u; used -= u; }
    const p = P(); const load = {}; for (let d = 0; d < 14; d++) { const iso = addDays(p.start_date, d); const wd = D(iso).getDay(); if (wd > 0 && wd < 6) load[iso] = 0; }
    S.res.rows.forEach(r => { if (r.date in load) load[r.date] += rh(r.e - r.s); });
    let need = Math.round(v * 10); const rows = []; const ledger = [];
    for (const b of banks) {
      let take = Math.min(need, Math.round(b.left * 10)); if (take <= 0) continue; need -= take;
      ledger.push({ kind: 'draw', hours: take / 10, job_no: b.job_no, customer: b.customer, dept: b.dept, source_id: b.id, work_date: b.work_date || '', note: `Used to top up to 80 h · from ${b.period_start ? fmtD(b.period_start, { month: 'short', day: 'numeric', year: 'numeric' }) + ' pay period' : 'a manual adjustment'}` });
      while (take > 0) {
        const d = Object.keys(load).sort((a, c) => load[a] - load[c] || a.localeCompare(c))[0];
        const room = Math.round((10 - load[d]) * 10); const piece = Math.min(take, room); if (piece <= 0) break;
        const busy = S.res.rows.concat(rows).filter(r => r.date === d).reduce((m, r) => Math.max(m, r.e), 0);
        const s = Math.max(8 * 60, busy); rows.push({ id: 'draw' + rows.length, date: d, job: b.job_no || 'BANKED', customer: b.customer || '', dept: b.dept || 'O', s, e: s + piece * 6, note: `Banked hours (from ${b.period_start ? fmtD(b.period_start, { month: 'short', day: 'numeric' }) + ' pay period' : 'earlier'})`, drawn: true });
        load[d] += piece / 10; take -= piece;
      }
      if (need <= 0) break;
    }
    S.draw = { hours: v, rows, ledger };
  }
  async function send() {
    { const ask = finalRows().filter(r => r.gap === 'ask').length; if (ask) { S.err = `Answer the ${ask} gap row${ask > 1 ? 's' : ''} first (Travel, Office or Split) - they're flagged in yellow.`; return drawRes(); } }
    const p = P(); const rows = finalRows(); const t = totals(rows); const who = people.find(x => x.id === S.person) || me;
    const ledger = [...S.res.bank.map(b => ({ kind: 'bank', work_date: b.date, job_no: b.job, customer: b.customer, dept: b.dept, hours_original: b.hours, multiplier: 1.5, note: `Over 80 h: ${t12(b.from)} → ${t12(b.to)}` })), ...((S.draw && S.draw.ledger) || [])];
    const nth = {};   // Excel Notes column: sick day count, edit reason, banked-hours source
    const xnote = (r) => { if (r.sick) { const yr = r.date.slice(0, 4); nth[yr] = (nth[yr] || 0) + 1; return `Sick day - paid (${f1(sickDays(S.sick, yr, S.sheet && S.sheet.id) + nth[yr]).replace(/\.0$/, '')} of ${SICK_DAYS}, ${yr})${r.reason && !/^sick( day)?\.?$/i.test(r.reason.trim()) ? ' - ' + r.reason : ''}`; }
      if (r.drawn) return r.note || 'Banked hours'; if (r.edited && r.reason) return 'Edited: ' + r.reason; return ''; };
    const payload = rows.map(r => ({ date: r.date, job: r.job, customer: r.customer, dept: DEPT_X[r.dept], start: hm(r.s), end: hm(r.e), hours: rh(r.e - r.s), note: r.note || '', flag: r.flag || '', drawn: !!r.drawn, edited: !!r.edited, reason: r.reason || '', sick: !!r.sick, xnote: xnote(r) }));
    const btn = body.querySelector('[data-send]'); if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
    const { error } = await sb.rpc('ts_send', { p_person: S.person, p_period: p.start_date, p_rows: payload, p_totals: { total: t.total, sick: t.sick, byDept: t.byDept, raw: S.res.raw, file_name: fileName(first(who), p, S.revise ? (S.sheet.revision || 0) + 1 : 0), folder: folderOf(p), src: eff().map(e => ({ id: e.id, work_date: e.work_date, job_no: e.job_no, customer: e.customer, dept: e.dept, start_t: String(e.start_t).slice(0, 5), end_t: String(e.end_t).slice(0, 5), note: e.note || '', flag: e.flag || '', edited: !!e.edited, reason: e.reason || '', sick: !!e.sick })), removed: (S.removed || []).map(r => ({ date: r.work_date, job: r.job_no, start: r.start_t, end: r.end_t, reason: r.reason })) }, p_ledger: ledger, p_revise: !!S.revise });
    if (error) { S.err = "Couldn't send: " + error.message; drawRes(); return; }
    await loadSheet(S.person, p.start_date); S.revise = false; S.phase = 'sent'; draw(); fileNow();
  }
  // ---------- Instant filing: Excel built here, saved to Harlow with the person's own Microsoft sign-in ----------
  const GRAPH = 'https://graph.microsoft.com/v1.0';
  async function msToken() {
    const { MS } = await import('./ts_ms.js?v=1'); const { PublicClientApplication } = await import(MS.lib);
    const pca = new PublicClientApplication(MS.config); await pca.initialize();
    const acct = pca.getActiveAccount() || pca.getAllAccounts().find(a => (a.username || '').toLowerCase() === (me.email || '').toLowerCase()) || pca.getAllAccounts()[0];
    if (acct) { try { return (await pca.acquireTokenSilent({ scopes: MS.scopes, account: acct })).accessToken; } catch (e) { /* needs sign-in */ } }
    if (S.phase === 'sent') { S.fileStep = 'Opening Microsoft sign-in…'; drawSent(); }
    try { if (S.phase === 'sent' && S.sheet) sessionStorage.setItem('ts_resume', S.sheet.id); else sessionStorage.setItem('ts_mstest', '1'); sessionStorage.setItem('ts_back', location.href.split('#')[0] + '#/tools/timesheets'); } catch (e) {}
    await pca.acquireTokenRedirect({ scopes: MS.scopes, loginHint: me.email || undefined, redirectUri: MS.config.auth.redirectUri });
    return new Promise(() => {});   // the page navigates to Microsoft
  }
  const gget = async (tok, path) => { const r = await fetch(GRAPH + path, { headers: { Authorization: 'Bearer ' + tok } }); return r.ok ? r.json() : null; };
  async function harlowFolder(tok) {
    try { const c = JSON.parse(localStorage.getItem('ts_harlow') || 'null'); if (c && c.user === me.id) return c; } catch (e) {}
    let h = null; const own = await gget(tok, '/me/drive/root:/Harlow%20Bookkeeping?$select=id,name,parentReference');
    if (own && own.id) h = { d: own.parentReference.driveId, id: own.id, base: '' };
    if (!h) {
      const sw = await gget(tok, '/me/drive/sharedWithMe?$top=200'); const items = (sw && sw.value) || [];
      const hb = items.find(i => (i.remoteItem || i).name === 'Harlow Bookkeeping'); const ts = items.find(i => (i.remoteItem || i).name === 'Timesheets' && JSON.stringify(i).includes('Harlow'));
      const it = hb || ts; if (it) { const ri = it.remoteItem || it; h = { d: ri.parentReference.driveId, id: ri.id, base: hb ? '' : 'skipTimesheets' }; }
    }
    if (!h) throw new Error("Your Microsoft account can't see the Harlow Bookkeeping folder. Ask Calvin to share it with you.");
    h.user = me.id; try { localStorage.setItem('ts_harlow', JSON.stringify(h)); } catch (e) {}
    return h;
  }
  async function msTest() {
    S.msMsg = 'Checking Microsoft…'; drawPick();
    try { const tok = await msToken(); const h = await harlowFolder(tok); S.msMsg = '✅ Connected to Microsoft — Harlow Bookkeeping folder found. Send to Harlow will save instantly.'; }
    catch (e) { S.msMsg = '⚠ ' + (e.message || e); }
    drawPick();
  }
  async function fileNow() {
    const sh = S.sheet; if (!sh || sh.status === 'filed') return draw();
    const p = S.periods.find(x => x.start_date === sh.period_start); S.fileErr = ''; S.fileStep = 'Building the Excel…'; drawSent();
    try {
      if (S.server !== false) {   // server filing (no Microsoft sign-in on this device)
        S.fileStep = 'Saving to Harlow Bookkeeping…'; drawSent();
        const { data: sv, error: se } = await sb.functions.invoke('ts-file', { body: { id: sh.id } });
        if (!se && sv && sv.ok) { await loadSheet(sh.person_id, sh.period_start); S.fileStep = ''; drawSent(); return; }
        let msg = ''; try { const j = se && se.context && await se.context.json(); msg = (j && j.error) || ''; if (j && j.code === 'not_configured') { S.server = false; msg = ''; } } catch (x) {}
        if (msg) throw new Error(msg);   // server reached Microsoft/HQ and said why; otherwise fall back to this device's sign-in
      }
      const tok = await msToken();
      S.fileStep = 'Building the Excel…'; drawSent();
      const [{ default: JSZip }, { buildTimesheetXlsx }] = await Promise.all([import('https://esm.sh/jszip@3.10.1'), import('./ts_excel.js?v=4')]);
      const { data: tpl, error: te } = await sb.storage.from('timesheets').download('_template/timesheet_template.xlsx');
      if (te) throw new Error("Couldn't load the timesheet template: " + te.message);
      const rows = (sh.rows || []).map(r => ({ date: r.date, job: r.job, dept: r.dept, start: r.start, end: r.end, sick: !!r.sick, hours: r.hours, note: r.xnote || '' }));
      const out = await buildTimesheetXlsx(JSZip, await tpl.arrayBuffer(), rows, p.start_date, p.end_date, (people.find(x => x.id === sh.person_id) || {}).name);
      if (Math.abs(out.total + (out.sick || 0) - Number((sh.totals || {}).total || 0)) > 0.05) throw new Error(`Excel total ${out.total} doesn't match HQ total ${(sh.totals || {}).total}. Not filed.`);
      S.fileStep = 'Saving to Harlow Bookkeeping…'; drawSent();
      const h = await harlowFolder(tok); const pd = D(p.pay_date);
      const parts = [...(h.base === 'skipTimesheets' ? [] : ['Timesheets']), String(pd.getFullYear()), `${String(pd.getMonth() + 1).padStart(2, '0')}. ${MONL[pd.getMonth()]}`, sh.totals.file_name];
      const url = `${GRAPH}/drives/${h.d}/items/${h.id}:/${parts.map(encodeURIComponent).join('/')}:/content?@microsoft.graph.conflictBehavior=fail`;
      const r = await fetch(url, { method: 'PUT', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/octet-stream' }, body: out.bytes });
      if (r.status === 409) throw new Error(`"${sh.totals.file_name}" is already in that Harlow folder. Nothing was overwritten.`);
      if (!r.ok) throw new Error('OneDrive said ' + r.status + ': ' + ((await r.text()).slice(0, 160)));
      const blob = new Blob([out.bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const sp = `${sh.person_id}/${sh.totals.file_name}`;
      await sb.storage.from('timesheets').upload(sp, blob, { upsert: true, contentType: blob.type });
      const { error: me2 } = await sb.rpc('ts_mark_filed', { p_id: sh.id, p_file_name: sh.totals.file_name, p_file_path: sh.totals.folder + '\\' + sh.totals.file_name, p_storage_path: sp });
      if (me2) throw new Error('Saved to Harlow, but HQ could not mark it filed: ' + me2.message);
      await loadSheet(sh.person_id, sh.period_start); S.fileStep = ''; drawSent();
    } catch (e) { S.fileErr = e.message || String(e); drawSent(); startPoll(); }
  }
  function drawSent() {
    const p = P(); const sh = S.sheet || {}; const filed = sh.status === 'filed';
    body.innerHTML = `<div class="card load"><div class="${filed ? 'done' : 'logo'}">${filed ? '📁' : '<svg viewBox="0 0 110 110"><circle cx="55" cy="55" r="48"/></svg><img src="./icon-192.png" alt="">'}</div>
      <div class="steps">${filed ? 'Filed to Harlow Bookkeeping' + ic(' ✅') : S.fileErr ? "Couldn't save to Harlow yet" : (S.fileStep || 'Saving to Harlow Bookkeeping…')}</div>
      <div class="muted" style="max-width:520px">${filed ? `<b>${esc(sh.file_name)}</b> is in ${esc(folderOf(p))}. A copy is saved in History.` : S.fileErr ? `${esc(S.fileErr)}<br>Your timesheet is saved in HQ; tap Try again, or Claude files it on the next hourly run.` : `Building the Excel from the company template and saving it as <b>${esc((sh.totals || {}).file_name || '')}</b> in ${esc(folderOf(p))}.`}</div>
      <div class="acts">${filed && sh.storage_path ? '<button class="btn pri" data-dl>Download Excel</button>' : ''}${!filed && S.fileErr ? '<button class="btn pri" data-refile>Try again</button>' : ''}<button class="btn" data-again>New timesheet</button></div></div>`;
  }
  function startPoll() {
    clearInterval(poll); poll = setInterval(async () => { const p = P(); await loadSheet(S.person, p.start_date); if (dead) return clearInterval(poll); if (S.phase === 'sent' && S.tab === 'gen') drawSent(); if (S.sheet && S.sheet.status !== 'queued') clearInterval(poll); }, 15000);
  }
  async function download(path) {
    const { data, error } = await sb.storage.from('timesheets').createSignedUrl(path, 300, { download: true });
    if (error) { S.err = "Couldn't get the file: " + error.message; draw(); return; } location.href = data.signedUrl;
  }

  // ---------- History ----------
  async function drawHist() {
    body.innerHTML = '<div class="card muted">Loading…</div>';
    let q = sb.from('timesheets').select('id,person_id,period_start,status,totals,rows,banked,drawn,file_name,storage_path,sent_at,filed_at,revision,verify_status,verify_notes,verified_at').order('period_start', { ascending: false }).limit(60);
    if (!all) q = q.eq('person_id', me.id);
    const { data, error } = await q; if (dead) return;
    if (error) { body.innerHTML = `<div class="card err">${esc(error.message)}</div>`; return; }
    const whoOpts = all ? [...new Set([...team.map(p => p.id), ...(data || []).map(t => t.person_id)])].map(id => [id, first(people.find(x => x.id === id) || {})]) : [];
    if (S.histWho && S.histWho !== 'all' && !whoOpts.some(([id]) => id === S.histWho)) S.histWho = 'all';
    const list = (data || []).filter(t => !all || !S.histWho || S.histWho === 'all' || t.person_id === S.histWho); S.histList = list;
    const whoBar = whoOpts.length > 1 ? `<div class="tabs" style="margin:4px 0 10px">${[['all', 'Everyone'], ...whoOpts].map(([k, l]) => `<button aria-pressed="${(S.histWho || 'all') === k}" data-hwho="${esc(k)}">${esc(l)}</button>`).join('')}</div>` : '';
    const chip = (t) => t.verify_status === 'ok' ? `<button class="chipb ok" data-vn="${t.id}">✔ Verified</button>` : t.verify_status === 'issues' ? `<button class="chipb bad" data-vn="${t.id}">⚠ ${(t.verify_notes || []).filter(n => n.level === 'issue').length} to look at</button>` : t.status === 'filed' ? '<span class="chipb">Checking…</span>' : '';
    body.innerHTML = `<div class="card"><h3>Past timesheets</h3>${whoBar}${list.length ? `<div class="hl">${list.map(t => {
      const p = S.periods.find(x => x.start_date === t.period_start) || { start_date: t.period_start, end_date: addDays(t.period_start, 13) };
      const meta = [all ? esc(first(people.find(x => x.id === t.person_id))) : '', `${f1((t.totals || {}).total || 0)} h`, Number((t.totals || {}).sick) ? `${f1(t.totals.sick)} h sick` : '', Number(t.banked) ? `${f1(t.banked)} h banked` : '', Number(t.drawn) ? `${f1(t.drawn)} h used from bank` : '', t.revision ? `revision ${t.revision}` : ''].filter(Boolean).join(' · ');
      const issues = t.verify_status === 'issues' ? (t.verify_notes || []).filter(n => n.level === 'issue').length : 0, flags = (t.rows || []).filter(r => r.flag && !r.edited).length;
      return `<button class="hrow hopen" data-hopen="${t.id}"><div class="ht"><b>${fmtD(p.start_date, { month: 'short', day: 'numeric' })} – ${fmtD(p.end_date, { month: 'short', day: 'numeric', year: 'numeric' })}</b><span class="muted small">${meta}</span></div>
        <div class="ha"><span class="chipb ${t.status === 'filed' ? 'ok' : t.status === 'queued' ? '' : 'bad'}">${t.status === 'filed' ? ic('✅ ') + 'Filed' : t.status === 'queued' ? '⏳ Filing' : '⚠ ' + esc(t.status)}</span>${issues ? `<span class="chipb bad" data-vn="${t.id}" role="button">⚠ ${issues} to look at</span>` : t.verify_status === 'ok' ? '<span class="chipb ok">✔ Verified</span>' : t.status === 'filed' ? '<span class="chipb">Checking…</span>' : ''}${flags ? `<span class="chipb bad" data-hflags="${t.id}" role="button">⚑ ${flags} flagged</span>` : ''}<span class="chev" aria-hidden="true">›</span></div></button>`;
    }).join('')}</div>` : (S.histWho && S.histWho !== 'all' ? `<div class="muted">No filed timesheets for ${esc(first(people.find(x => x.id === S.histWho) || {}))} yet.</div>` : '<div class="muted">Nothing sent yet. Timesheets you send to Harlow show up here.</div>')}</div>`;
  }

  async function openSheet(id) {
    body.innerHTML = '<div class="card muted">Loading…</div>';
    const { data: t, error } = await sb.from('timesheets').select('*').eq('id', id).maybeSingle(); if (dead) return;
    if (error || !t) { body.innerHTML = `<div class="card err">${esc(error ? error.message : 'Not found')}</div>`; return; }
    S.histSheet = t; const p = S.periods.find(x => x.start_date === t.period_start) || { start_date: t.period_start, end_date: addDays(t.period_start, 13) };
    const tot = t.totals || {}, rows = (t.rows || []).slice().sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    const dk = (d) => String(d || 'S')[0], days = [...new Set(rows.map(r => r.date))];
    const issues = (t.verify_notes || []).filter(n => n.level === 'issue'), flagged = rows.filter(r => r.flag && !r.edited);
    const byDept = tot.byDept || {}; const canEdit = all || t.person_id === me.id;
    body.innerHTML = `<div class="card"><button class="linkb" data-hback>← History</button>
      <h3 style="margin-top:6px">${esc(first(people.find(x => x.id === t.person_id) || me))} · ${fmtD(p.start_date, { month: 'short', day: 'numeric' })} – ${fmtD(p.end_date, { month: 'short', day: 'numeric', year: 'numeric' })}</h3>
      <div class="ha" style="margin-bottom:6px"><span class="chipb ${t.status === 'filed' ? 'ok' : t.status === 'queued' ? '' : 'bad'}">${t.status === 'filed' ? ic('✅ ') + 'Filed' : t.status === 'queued' ? '⏳ Filing' : '⚠ ' + esc(t.status)}</span>${t.verify_status === 'ok' ? '<span class="chipb ok">✔ Verified</span>' : ''}${issues.length ? `<span class="chipb bad">⚠ ${issues.length} to look at</span>` : ''}${t.revision ? `<span class="chipb">Revision ${t.revision}</span>` : ''}</div>
      <div class="tiles"><div class="tile big"><b>${f1(tot.total || 0)}</b><span>hours on the sheet</span></div>${Object.entries(byDept).filter(([, v]) => v).map(([k, v]) => `<div class="tile"><b>${f1(v)}</b><span>${DEPT[k] || k}</span></div>`).join('')}${Number(tot.sick) ? `<div class="tile"><b>${f1(tot.sick)}</b><span>Sick (paid)</span></div>` : ''}${Number(t.banked) ? `<div class="tile"><b>${f1(t.banked)}</b><span>hours banked</span></div>` : ''}${Number(t.drawn) ? `<div class="tile"><b>${f1(t.drawn)}</b><span>used from bank</span></div>` : ''}</div>
      ${issues.length ? `<div class="warn"><b>To look at:</b>${issues.map(n => `<div>⚠ ${esc(n.text)}</div>`).join('')}</div>` : ''}
      ${flagged.length ? `<div class="warn">⚑ ${flagged.length} row${flagged.length > 1 ? 's' : ''} flagged (see below).</div>` : ''}
      ${(t.verify_notes || []).filter(n => n.level !== 'issue').length ? `<details class="small" style="margin:6px 0"><summary>Verification details${t.verified_at ? ' · ' + new Date(t.verified_at).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' }) : ''}</summary>${(t.verify_notes || []).filter(n => n.level !== 'issue').map(n => `<div class="muted">${n.level === 'ok' ? '✔' : 'ℹ'} ${esc(n.text)}</div>`).join('')}</details>` : ''}
      ${rows.length ? `<div class="tl">${days.map(d => { const rs = rows.filter(r => r.date === d); const dh = rs.reduce((a, r) => a + Number(r.hours || 0), 0);
        return `<div class="tday"><span>${fmtD(d, { weekday: 'long', month: 'short', day: 'numeric' })}</span><span>${f1(dh)} h${dh > 10.0001 ? ' ⚠ over 10' : ''}</span></div>` + rs.map(r => { const notes = `${r.reason ? `<div class="note">✎ ${esc(r.reason)}</div>` : ''}${r.flag && !r.edited ? `<div class="flag">⚑ ${esc(r.flag)}</div>` : ''}${r.note ? `<div class="note">${esc(r.note)}</div>` : ''}`;
          return `<div class="te"><div class="tm"><div class="tj"><b>${esc(r.job)}</b> · ${esc(r.customer)}</div><div class="tt">${r.sick ? `<span class="pill sk">${ic('🤒 ')}Sick day (paid)</span>` : `${t12(r.start)} – ${t12(r.end)} <span class="pill ${dk(r.dept)}">${DEPT[dk(r.dept)] || ''}</span>`}${r.drawn ? ' <span class="pill">banked</span>' : ''}${r.edited ? ' <span class="pill ed-p">edited</span>' : ''}</div></div><div class="th"><b>${f1(r.hours || 0)}</b></div>${notes ? `<div class="tn">${notes}</div>` : ''}</div>`; }).join(''); }).join('')}</div>` : '<div class="muted">No rows saved for this sheet.</div>'}
      ${t.file_name ? `<div class="small muted" style="margin-top:8px">File: <b>${esc(t.file_name)}</b>${t.filed_at ? ' · filed ' + new Date(t.filed_at).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' }) : ''}</div>` : ''}
      <div class="acts">${canEdit ? '<button class="btn" data-hedit>✎ Edit &amp; re-file</button>' : ''}${t.storage_path ? `<button class="btn" data-dlp="${esc(t.storage_path)}">⬇ Excel</button>` : ''}${all ? `<button class="btn" data-del="${t.id}" style="color:var(--hot);border-color:color-mix(in srgb,var(--hot) 45%,var(--line))">🗑 Delete</button>` : ''}</div>
      ${S.err ? `<div class="err">${esc(S.err)}</div>` : ''}</div>`;
  }
  async function editFromHist() {
    const t = S.histSheet; if (!t) return;
    S.tab = 'gen'; S.person = t.person_id; S.period = t.period_start; drawTabs();
    await loadSheet(S.person, S.period); if (!S.sheet) return draw();
    return startRevise();
  }
  function flagNotes(id) {
    const t = (S.histList || []).find(x => x.id === id); if (!t) return;
    const rs = (t.rows || []).filter(r => r.flag && !r.edited).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    modal.innerHTML = `<div class="modal"><div class="sheet"><h3>⚑ Flagged rows · ${esc(first(people.find(x => x.id === t.person_id) || me))}</h3>
      ${rs.map(r => `<div class="kv" style="flex-direction:column;gap:2px"><b style="text-align:left">${fmtD(r.date)} · ${esc(r.job)} · ${esc(r.customer)}</b><span>${t12(r.start)} – ${t12(r.end)} · ${f1(r.hours || 0)} h</span><span style="color:var(--hot)">⚑ ${esc(r.flag)}</span></div>`).join('') || '<div class="good">No flagged rows.</div>'}
      <div class="acts"><button class="btn" data-x>Close</button><button class="btn" data-hopen="${t.id}">Open timesheet</button></div></div></div>`;
    modal.onclick = (e) => { if (e.target.closest('[data-x]') || e.target === modal.firstElementChild) { modal.innerHTML = ''; return; } const o = e.target.closest('[data-hopen]'); if (o) { modal.innerHTML = ''; openSheet(o.dataset.hopen); } };
  }
  function drawDates() {
    const today = todayIso(); const cur = S.periods.find(p => p.start_date <= today && today <= p.end_date);
    const nextPay = S.periods.find(p => p.pay_date >= today);
    const d = (iso, y) => fmtD(iso, y ? { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' } : { weekday: 'short', month: 'short', day: 'numeric' });
    body.innerHTML = `<div class="card"><h3>Payroll dates</h3><div class="small muted">Bi-weekly, Saturday to Friday. Payday is the Friday after the period ends.</div>
      ${S.periods.length ? `<div class="hl" style="margin-top:8px">${S.periods.map(p => { const isCur = cur && p.start_date === cur.start_date, isNext = nextPay && p.pay_date === nextPay.pay_date;
        return `<div class="hrow${isCur ? ' curp' : ''}" ${isCur ? 'id="curp"' : ''}><div class="ht"><b>${d(p.start_date)} – ${d(p.end_date, 1)}</b><span class="muted small">Pay period</span></div><div class="ha">${isCur ? '<span class="chipb ok">Current period</span>' : ''}${isNext ? '<span class="chipb">Next payday</span>' : ''}<span class="chipb">${ic('💵 ')}Paid ${d(p.pay_date, 1)}</span></div></div>`; }).join('')}</div>` : '<div class="muted">No pay periods set up yet.</div>'}</div>`;
    const c = root.getElementById('curp'); if (c) c.scrollIntoView({ block: 'center' });
  }
  function verifyNotes(id) {
    const t = (S.histList || []).find(x => x.id === id); if (!t) return;
    const ns = t.verify_notes || [];
    modal.innerHTML = `<div class="modal"><div class="sheet"><h3>Verification · ${esc(personName(t.person_id))}</h3><div class="small muted">Independent re-check against Housecall Pro, ${t.verified_at ? new Date(t.verified_at).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' }) : ''}.</div>
      ${ns.length ? ns.map(n => `<div class="kv"><span>${n.level === 'issue' ? '⚠' : n.level === 'ok' ? '✔' : 'ℹ'}</span><b style="text-align:left;flex:1">${esc(n.text)}</b></div>`).join('') : '<div class="good">Everything matched.</div>'}
      <div class="acts"><button class="btn" data-x>Close</button></div></div></div>`;
    modal.onclick = (e) => { if (e.target.closest('[data-x]') || e.target === modal.firstElementChild) modal.innerHTML = ''; };
  }
  async function deleteSheet(id) {
    const t = (S.histList || []).find(x => x.id === id); if (!t) return;
    const p = S.periods.find(x => x.start_date === t.period_start) || { start_date: t.period_start, end_date: addDays(t.period_start, 13) };
    const { data: lines } = await sb.from('bank_ledger').select('kind,hours').eq('timesheet_id', id);
    const net = Math.round((lines || []).reduce((a, l) => a + Number(l.hours), 0) * 100) / 100;
    const who = personName(t.person_id); const when = `${fmtD(p.start_date, { month: 'short', day: 'numeric' })} – ${fmtD(p.end_date, { month: 'short', day: 'numeric', year: 'numeric' })}`;
    modal.innerHTML = `<div class="modal"><div class="sheet"><h3>Delete this timesheet?</h3>
      <div class="kv"><span>Who</span><b>${esc(who)}</b></div><div class="kv"><span>Pay period</span><b>${when}</b></div><div class="kv"><span>Hours</span><b>${f1((t.totals || {}).total || 0)} h</b></div>
      ${t.file_name ? `<div class="kv"><span>File</span><b>${esc(t.file_name)}</b></div>` : ''}
      <div class="warn small">This removes it from HQ History and deletes its saved Excel copy in HQ.${net ? ` Its banked-hours lines go too, so ${esc(who.split(' ')[0])}'s bank changes by <b>${net > 0 ? '−' : '+'}${Math.abs(net).toFixed(2)} h</b>.` : ''} A backup is kept for Claude.</div>
      ${t.status === 'filed' && t.file_name ? `<label class="small" style="display:flex;gap:8px;align-items:flex-start;margin:10px 0"><input type="checkbox" data-delh style="width:20px;height:20px;flex:none;margin-top:1px"><span>Also remove the Excel from Harlow Bookkeeping (goes to the OneDrive recycle bin). Leave unticked to keep Harlow's copy.</span></label>` : ''}
      <div class="err" data-delerr></div>
      <div class="acts"><button class="btn" data-x>Cancel</button><button class="btn" data-delgo style="background:var(--hot);border-color:var(--hot);color:#fff">Delete</button></div></div></div>`;
    modal.onclick = async (e) => {
      if (e.target.closest('[data-x]') || e.target === modal.firstElementChild) { modal.innerHTML = ''; return; }
      const go = e.target.closest('[data-delgo]'); if (!go) return;
      go.disabled = true; go.textContent = 'Deleting…';
      const harlow = !!(modal.querySelector('[data-delh]') || {}).checked;
      const { data, error } = await sb.functions.invoke('ts-file', { body: { delete: id, harlow } });
      let msg = ''; if (error) { try { msg = (await error.context.json()).error; } catch (x) { msg = error.message; } }
      if (msg || !data || !data.ok) { modal.querySelector('[data-delerr]').textContent = msg || "Couldn't delete."; go.disabled = false; go.textContent = 'Delete'; return; }
      modal.innerHTML = ''; S.err = ''; drawHist();
    };
  }
  // ---------- Banked hours ----------
  async function drawBank() {
    body.innerHTML = '<div class="card muted">Loading…</div>';
    let q = sb.from('bank_ledger').select('*').order('created_at', { ascending: true });
    let qt = sb.from('timesheets').select('id,person_id,period_start,file_name,storage_path,status');
    let qs = sb.from('sick_leave').select('*').order('work_date', { ascending: false });
    if (!all) { q = q.eq('person_id', me.id); qt = qt.eq('person_id', me.id); qs = qs.eq('person_id', me.id); }
    const [{ data, error }, { data: sheets }, { data: sk }] = await Promise.all([q, qt, qs]); if (dead) return;
    S.sickAll = sk || [];
    if (error) { body.innerHTML = `<div class="card err">${esc(error.message)}</div>`; return; }
    const list = data || []; S.bankList = list; S.bankSheets = sheets || [];
    const ids = all ? team.map(t => t.id) : [me.id]; if (!S.bankPerson || !ids.includes(S.bankPerson)) S.bankPerson = me.id;
    const bal = (id) => list.filter(l => l.person_id === id).reduce((a, l) => a + Number(l.hours), 0);
    // what is still in the bank from each bank line (used lines point at their source; older data falls back to oldest-first)
    const left = {}; list.filter(l => Number(l.hours) > 0).forEach(l => left[l.id] = Number(l.hours));
    list.filter(l => l.kind === 'draw' && l.source_id && left[l.source_id] != null).forEach(l => left[l.source_id] += Number(l.hours));
    ids.forEach(pid => { let un = -list.filter(l => l.person_id === pid && l.kind === 'draw' && !l.source_id).reduce((a, l) => a + Number(l.hours), 0);
      list.filter(l => l.person_id === pid && Number(l.hours) > 0).forEach(l => { const u = Math.min(left[l.id], un); left[l.id] -= u; un -= u; }); });
    S.bankLeft = left;
    const mine = list.filter(l => l.person_id === S.bankPerson).slice().reverse();
    const kindTxt = (l) => l.kind === 'bank' ? 'Banked' : l.kind === 'draw' ? 'Used' : Number(l.hours) >= 0 ? 'Added by hand' : 'Removed by hand';
    const yrNow = todayIso().slice(0, 4); const sickYrs = [...new Set([yrNow, ...S.sickAll.filter(l => l.person_id === S.bankPerson).map(l => String(l.work_date).slice(0, 4))])].sort().reverse();
    if (!S.sickYr || !sickYrs.includes(S.sickYr)) S.sickYr = yrNow;
    const sl = S.sickAll.filter(l => l.person_id === S.bankPerson && String(l.work_date).slice(0, 4) === S.sickYr);
    const sUsed = sickDays(sl, S.sickYr); const perTxt = (iso) => { const p = S.periods.find(x => x.start_date === iso); return p ? `${fmtD(p.start_date, { month: 'short', day: 'numeric' })} – ${fmtD(p.end_date, { month: 'short', day: 'numeric' })} pay period` : ''; };
    const who = first(people.find(p => p.id === S.bankPerson) || me);
    body.innerHTML = `${ids.length > 1 ? `<div class="tabs" style="margin:0 0 10px">${ids.map(id => `<button aria-pressed="${id === S.bankPerson}" data-bperson="${id}">${esc(first(people.find(p => p.id === id)))}</button>`).join('')}</div>` : ''}
      ${NL ? '<div class="two2">' : ''}<div class="card"><h3>Sick days · ${esc(who)}</h3><div class="small muted">BC gives ${SICK_DAYS} paid sick days per calendar year (after 90 days on the job). Unused days don't carry over. Mark a day as sick on the timesheet: ✎ Edit the row → Pay as: Sick day (paid).</div>
      ${sickYrs.length > 1 ? `<div class="tabs" style="margin:8px 0 0">${sickYrs.map(y => `<button aria-pressed="${y === S.sickYr}" data-sickyr="${y}">${y}</button>`).join('')}</div>` : ''}
      <div class="tiles"><div class="tile big"><b>${f1(Math.max(0, SICK_DAYS - sUsed)).replace(/\.0$/, '')}</b><span>paid sick days left ${S.sickYr}</span></div><div class="tile"><b>${f1(sUsed).replace(/\.0$/, '')}</b><span>used</span></div><div class="tile"><b>${SICK_DAYS}</b><span>per year</span></div></div>
      ${sUsed > SICK_DAYS + 1e-9 ? `<div class="warn">Over the ${SICK_DAYS} paid days for ${S.sickYr}.</div>` : ''}
      ${sl.length ? `<div class="blist">${sl.map(l => { const sh = S.bankSheets.find(t => t.id === l.timesheet_id);
        return `<div class="bl" style="cursor:default"><span class="bh neg">${l.kind === 'used' ? '−1 day' : (Number(l.hours) < 0 ? '+' : '−') + f1(Math.abs(Number(l.hours)) / 8).replace(/\.0$/, '') + ' day'}</span><span class="bt"><b>${fmtD(l.work_date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</b> · ${f1(Math.abs(Number(l.hours)))} h${l.kind === 'adjust' ? ' · added by hand' : ''}<br><span class="muted small">${esc([l.period_start ? perTxt(l.period_start) : '', sh && sh.file_name ? sh.file_name : '', l.note || ''].filter(Boolean).join(' · '))}</span></span></div>`; }).join('')}</div>` : `<div class="muted" style="margin-top:8px">No sick days in ${S.sickYr}.</div>`}
      ${all ? '<div class="acts"><button class="btn" data-sadj>± Add a sick day by hand</button></div>' : ''}</div>
      <div class="card"><h3>Banked hours · ${esc(who)}</h3><div class="small muted">Hours over 80 in a pay period come off the timesheet and bank here at time and a half (1 h over = 1.5 h banked). Tap any line to see where it came from.</div>
      <div class="tiles"><div class="tile big"><b>${f1(bal(S.bankPerson))}</b><span>banked hours available</span></div></div>
      ${all ? '<div class="acts" style="margin:0 0 8px"><button class="btn" data-badj>± Adjust bank by hand</button></div>' : ''}
      ${mine.length ? `<div class="blist">${mine.map(l => `<button class="bl" data-bl="${l.id}"><span class="bh ${Number(l.hours) < 0 ? 'neg' : 'pos'}">${Number(l.hours) > 0 ? '+' : ''}${Number(l.hours).toFixed(2)} h</span>
        <span class="bt"><b>${kindTxt(l)}</b>${l.job_no ? ` · ${esc(l.job_no)}` : ''}${l.customer ? ` · ${esc(l.customer)}` : ''}<br><span class="muted small">${l.period_start ? fmtD(l.period_start, { month: 'short', day: 'numeric', year: 'numeric' }) + ' pay period' : new Date(l.created_at).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' })}${l.kind !== 'draw' && Number(l.hours) > 0 ? ` · ${f1(left[l.id] || 0)} h still banked` : ''}</span></span><span class="chev">›</span></button>`).join('')}</div>`
        : '<div class="muted" style="margin-top:8px">No banked hours yet.</div>'}</div>${NL ? '</div>' : ''}`;
  }
  function bankDetail(id) {
    const l = S.bankList.find(x => x.id === id); if (!l) return;
    const sheet = S.bankSheets.find(t => t.id === l.timesheet_id); const src = l.source_id ? S.bankList.find(x => x.id === l.source_id) : null;
    const uses = S.bankList.filter(x => x.kind === 'draw' && x.source_id === l.id);
    const row = (k, v) => v ? `<div class="kv"><span>${k}</span><b>${v}</b></div>` : '';
    const per = (iso) => { const p = S.periods.find(x => x.start_date === iso); return p ? `${fmtD(p.start_date, { month: 'short', day: 'numeric' })} – ${fmtD(p.end_date, { month: 'short', day: 'numeric', year: 'numeric' })}` : iso; };
    modal.innerHTML = `<div class="modal"><div class="sheet"><h3>${l.kind === 'bank' ? 'Banked overtime' : l.kind === 'draw' ? 'Banked hours used' : 'Bank adjusted by hand'}</h3>
      <div class="tiles"><div class="tile big"><b>${Number(l.hours) > 0 ? '+' : ''}${Number(l.hours).toFixed(2)}</b><span>bank hours</span></div>${l.kind === 'bank' ? `<div class="tile"><b>${f1(l.hours_original)}</b><span>hours over 80 × ${Number(l.multiplier)}</span></div><div class="tile"><b>${f1(S.bankLeft[l.id] || 0)}</b><span>still banked</span></div>` : ''}</div>
      ${row('Who', esc(first(people.find(p => p.id === l.person_id))))}
      ${row(l.kind === 'draw' ? 'Used on pay period' : 'Pay period', l.period_start ? per(l.period_start) : '')}
      ${row('Timesheet', sheet ? esc(sheet.file_name || '(not filed yet)') : '')}
      ${row('Day worked', l.work_date ? fmtD(l.work_date, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' }) : '')}
      ${row('Job #', esc(l.job_no || ''))}${row('Customer', esc(l.customer || ''))}${row('Dept', l.dept ? DEPT[l.dept] || esc(l.dept) : '')}
      ${row('Note', esc(l.note || ''))}
      ${src ? row('Came from', `${f1(src.hours_original)} h over on ${src.work_date ? fmtD(src.work_date) : '—'} · ${esc(src.job_no || '')} ${esc(src.customer || '')} (${src.period_start ? per(src.period_start) : 'manual'})`) : ''}
      ${uses.length ? `<div class="kv"><span>Used on</span><b>${uses.map(u => `${Math.abs(Number(u.hours)).toFixed(2)} h · ${per(u.period_start)}`).join('<br>')}</b></div>` : ''}
      ${row('Recorded', new Date(l.created_at).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' }))}
      <div class="acts">${sheet && sheet.storage_path ? `<button class="btn pri" data-dlp="${esc(sheet.storage_path)}">Open timesheet</button>` : ''}<button class="btn" data-x>Close</button></div></div></div>`;
    modal.onclick = (e) => { if (e.target.closest('[data-x]') || e.target === modal.firstElementChild) { modal.innerHTML = ''; return; } const d = e.target.closest('[data-dlp]'); if (d) download(d.dataset.dlp); };
  }
  function bankAdjust() {
    modal.innerHTML = `<div class="modal"><div class="sheet"><h3>Adjust banked hours</h3><div class="small muted">For hours banked before this tool, or a correction. Enter BANK hours (already at time and a half).</div>
      <div class="row2"><label class="f">Who<select id="a_p">${team.map(t => `<option value="${t.id}" ${t.id === S.bankPerson ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>
        <label class="f">Add or remove<select id="a_s"><option value="1">Add hours</option><option value="-1">Remove hours</option></select></label>
        <label class="f">Bank hours<input id="a_h" inputmode="decimal" placeholder="e.g. 7.5"></label><label class="f">Job # (optional)<input id="a_j"></label></div>
      <label class="f" style="margin-top:8px">Reason<input id="a_r" placeholder="e.g. 5 h over on Oct 10-23 sheet, banked by hand"></label><div class="err" id="a_err"></div>
      <div class="acts"><button class="btn" data-x>Cancel</button><button class="btn pri" data-asave>Save</button></div></div></div>`;
    const g = (k) => modal.querySelector('#' + k).value.trim();
    modal.onclick = async (e) => {
      if (e.target.closest('[data-x]')) { modal.innerHTML = ''; return; }
      if (!e.target.closest('[data-asave]')) return;
      const h = Math.round(parseFloat(g('a_h')) * 100) / 100; const er = modal.querySelector('#a_err');
      if (!(h > 0)) { er.textContent = 'Enter the hours.'; return; } if (!g('a_r')) { er.textContent = 'Add a reason.'; return; }
      const { error } = await sb.rpc('ts_bank_adjust', { p_person: g('a_p'), p_hours: h * Number(g('a_s')), p_note: g('a_r'), p_job: g('a_j') || null, p_dept: null });
      if (error) { er.textContent = error.message; return; } S.bankPerson = g('a_p'); modal.innerHTML = ''; drawBank();
    };
  }

  function sickAdjust() {
    modal.innerHTML = `<div class="modal"><div class="sheet"><h3>Add a sick day by hand</h3><div class="small muted">For sick days taken before HQ tracked them (earlier this year), or a correction. Sick days on timesheets count automatically.</div>
      <div class="row2"><label class="f">Who<select id="s_p">${team.map(t => `<option value="${t.id}" ${t.id === S.bankPerson ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>
        <label class="f">Day<input id="s_d" type="date" value="${todayIso()}"></label>
        <label class="f">Change<select id="s_s"><option value="1">Used a sick day</option><option value="-1">Give a day back (correction)</option></select></label>
        <label class="f">Days<input id="s_n" inputmode="decimal" value="1"></label></div>
      <label class="f" style="margin-top:8px">Reason<input id="s_r" placeholder="e.g. sick Mar 4, paid on the Feb 28 - Mar 13 sheet"></label><div class="err" id="s_err"></div>
      <div class="acts"><button class="btn" data-x>Cancel</button><button class="btn pri" data-ssave>Save</button></div></div></div>`;
    const g = (k) => modal.querySelector('#' + k).value.trim();
    modal.onclick = async (e) => {
      if (e.target.closest('[data-x]')) { modal.innerHTML = ''; return; }
      if (!e.target.closest('[data-ssave]')) return;
      const n = Math.round(parseFloat(g('s_n')) * 100) / 100; const er = modal.querySelector('#s_err');
      if (!(n > 0)) { er.textContent = 'Enter the number of days.'; return; } if (!g('s_d')) { er.textContent = 'Pick the day.'; return; } if (!g('s_r')) { er.textContent = 'Add a reason.'; return; }
      const { error } = await sb.rpc('ts_sick_adjust', { p_person: g('s_p'), p_date: g('s_d'), p_hours: n * 8 * Number(g('s_s')), p_note: g('s_r') });
      if (error) { er.textContent = error.message; return; } S.bankPerson = g('s_p'); S.sickYr = g('s_d').slice(0, 4); modal.innerHTML = ''; drawBank();
    };
  }

  function draw() {
    if (dead) return; drawTabs(); modal.innerHTML = ''; if (NL) body.className = 'ts-' + S.tab;
    if (S.tab === 'hist') return drawHist();
    if (S.tab === 'bank') return drawBank();
    if (S.tab === 'dates') return drawDates();
    if (S.phase === 'res') return drawRes();
    if (S.phase === 'sent') return drawSent();
    if (S.phase !== 'load') return drawPick();
  }
  body.onchange = async (e) => {
    if (e.target.matches('[data-person]')) { S.person = e.target.value; await loadSheet(S.person, S.period); drawPick(); }
    if (e.target.matches('[data-period]')) { S.period = e.target.value; await loadSheet(S.person, S.period); drawPick(); }
  };
  body.onclick = (e) => {
    if (e.target.closest('[data-go]')) return preGenerate();
    if (e.target.closest('[data-again]')) { S.phase = 'pick'; S.res = null; S.draw = null; S.noDraw = false; S.revise = false; S.err = ''; clearInterval(poll); return draw(); }
    if (e.target.closest('[data-drawask]')) return drawAsk();
    if (e.target.closest('[data-nodraw]')) { S.noDraw = true; return drawRes(); }
    const gp = e.target.closest('[data-gap]'); if (gp) { const [id, t] = gp.dataset.gap.split('|'); if (t === 'office3') { const b = body.querySelector(`[id="g3-${id}"]`); if (b) { b.hidden = false; const i = b.querySelector('input'); if (i) i.focus(); } return; } if (t === 'split') { const b = body.querySelector(`[id="gs-${id}"]`); if (b) { b.hidden = false; const i = b.querySelector('input'); if (i) i.focus(); } return; } setGap(id, { t }); return recompute(); }
    const g3 = e.target.closest('[data-gap3ok]'); if (g3) { const id = g3.dataset.gap3ok; const v = (k) => Math.round(+((body.querySelector(`[id="${k}-${id}"]`) || {}).value) || 0); setGap(id, { t: 'office3', back: v('g3b'), tr: v('g3t') }); return recompute(); }
    const gu = e.target.closest('[data-gapuse]'); if (gu) { const [id, n] = gu.dataset.gapuse.split('|'); setGap(id, { t: 'split', tr: +n }); return recompute(); }
    const gu3 = e.target.closest('[data-gapuse3]'); if (gu3) { const [id, b, n] = gu3.dataset.gapuse3.split('|'); setGap(id, { t: 'office3', back: +b, tr: +n }); return recompute(); }
    if (e.target.closest('[data-wfedit]')) { S.fromEdit = true; return drawRes(); }
    if (e.target.closest('[data-wfsave]')) { const v = (body.querySelector('#wfrom') || {}).value || ''; if (!v.trim()) return; S.fromEdit = false; S.drive = {}; saveFrom(v.trim()).then(() => { drawRes(); loadDrive(); }); return; }
    const ga = e.target.closest('[data-gapask]'); if (ga) { S.edits.gaps = S.edits.gaps || {}; S.edits.gaps[ga.dataset.gapask] = { t: 'ask' }; return recompute(); }
    const gq = e.target.closest('[data-gapq]'); if (gq) { const [id, n] = gq.dataset.gapq.split('|'); setGap(id, { t: 'split', tr: +n }); return recompute(); }
    const gk = e.target.closest('[data-gapok]'); if (gk) { const id = gk.dataset.gapok; const v = body.querySelector(`[id="gsv-${id}"]`); const n = Math.round(+(v && v.value) || 0); if (!(n >= 0)) return; setGap(id, { t: 'split', tr: n }); return recompute(); }
    const gr = e.target.closest('[data-gapreset]'); if (gr) { if (S.edits.gaps) delete S.edits.gaps[gr.dataset.gapreset]; return recompute(); }
    const cdy = e.target.closest('[data-cday]'); if (cdy) return S.canEdit ? openDay(cdy.dataset.cday) : undefined;
    if (e.target.closest('[data-clist]')) { S.showList = !S.showList; return drawRes(); }
    if (e.target.closest('[data-send]')) return send();
    if (e.target.closest('[data-dl]')) return download(S.sheet.storage_path);
    if (e.target.closest('[data-refile]')) return fileNow();
    if (e.target.closest('[data-mstest]')) return msTest();
    const ed = e.target.closest('[data-edit]'); if (ed) return editRow(ed.dataset.edit);
    if (e.target.closest('[data-addrow]')) return editRow(null);
    if (e.target.closest('[data-revise]')) return startRevise();
    const vn = e.target.closest('[data-vn]'); if (vn) return verifyNotes(vn.dataset.vn);
    const hf = e.target.closest('[data-hflags]'); if (hf) return flagNotes(hf.dataset.hflags);
    const ho = e.target.closest('[data-hopen]'); if (ho) return openSheet(ho.dataset.hopen);
    const hw = e.target.closest('[data-hwho]'); if (hw) { S.histWho = hw.dataset.hwho; try { localStorage.setItem('ts_hwho', S.histWho); } catch (x) {} return drawHist(); }
    if (e.target.closest('[data-hback]')) return drawHist();
    if (e.target.closest('[data-hedit]')) return editFromHist();
    const dg = e.target.closest('[data-del]'); if (dg) return deleteSheet(dg.dataset.del);
    const bp = e.target.closest('[data-bperson]'); if (bp) { S.bankPerson = bp.dataset.bperson; return drawBank(); }
    const bl = e.target.closest('[data-bl]'); if (bl) return bankDetail(bl.dataset.bl);
    if (e.target.closest('[data-badj]')) return bankAdjust();
    if (e.target.closest('[data-sadj]')) return sickAdjust();
    const sy = e.target.closest('[data-sickyr]'); if (sy) { S.sickYr = sy.dataset.sickyr; return drawBank(); }
    const dl = e.target.closest('[data-dlp]'); if (dl) return download(dl.dataset.dlp);
  };
  (async () => {
    try { await loadPeriods(); await loadSheet(S.person, S.period); } catch (e) { body.innerHTML = `<div class="card err">Couldn't load pay periods: ${esc(e.message)}</div>`; return; }
    sb.functions.invoke('ts-file', { body: { ping: true } }).then(({ data }) => { S.server = !!(data && data.configured); if (!S.server) S.server = false; if (!dead && S.phase === 'pick' && S.tab === 'gen') drawPick(); }).catch(() => { S.server = false; });
    let resume = null; try { resume = sessionStorage.getItem('ts_resume'); sessionStorage.removeItem('ts_resume'); } catch (e) {}
    let mst = null; try { mst = sessionStorage.getItem('ts_mstest'); sessionStorage.removeItem('ts_mstest'); } catch (e) {}
    if (mst && !resume) { draw(); return msTest(); }
    if (resume) {
      const { data } = await sb.from('timesheets').select('*').eq('id', resume).maybeSingle();
      if (data) { S.person = data.person_id; S.period = data.period_start; S.sheet = data; S.phase = 'sent'; draw(); if (data.status !== 'filed') fileNow(); return; }
    }
    draw();
  })();
  return () => { dead = true; clearInterval(poll); root.innerHTML = ''; };
}
