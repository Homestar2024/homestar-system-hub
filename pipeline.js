// v22 2026-12-25 (Calvin): website leads HQ marked as spam sit in Leads > Spam with 'Yes, spam' / 'Not spam', a line above the board says how many to check, and every website lead has a Spam button. Spam stops the reminders.
// v21 2026-12-25: when HQ runs the pipeline, website leads sit in the stage their workflow gave them (New / Existing Customer, Contacted) and messages say Quo or Email instead of Go High Level. Nothing changes on screen before the switch.
// v19 2026-12-24 (Calvin): 'Checked against Housecall Pro' line - every hour every lead, estimate and job is compared with its card (board/pipelines_hq.check from Tools/hq_pipeline.py). Folded away; opens to the ones that don't agree, each one a link to Housecall Pro.
// v18 2026-12-24 (Calvin): HQ's own pipeline feed - window.hqPipeIngest() saves what the hourly check read in Housecall Pro (board/pipe_feed) for Tools/hq_pipeline.py. When board/pipelines says src 'hq' (after the Go High Level switch-over) the buttons act in HQ only. From then on, leads from HQ's own website form show in the first Leads stage.
// v17 2026-12-20 (Calvin): Online bookings from the website (crm_leads source online-booking, made by the booking-mail watcher) show right away: Home Consultations in Estimates > Pending Estimate, Diagnostic and Maintenance visits in Jobs > Scheduled. Card shows service, visit time, address, price, tagging status, contact and Contacted / Lost.
// v16 2026-12-20 (Calvin): Online estimator leads (crm_leads source online-estimator, status new/test/contacted) show in Leads > first stage, live from HQ's database (refresh 60 s). Card opens to the estimate, every question and answer, contact, tags and a Housecall Pro profile button once the hourly check has made the customer. Lead status buttons: Contacted / Lost (no Go High Level actions on these cards).
// v15 2026-12-15 (Calvin): Lost and Spam leads (and Rejected estimates) no longer count as open - left out of the pipeline tile totals, the nudge lane and the Stale count; their columns say 'closed - not counted'.
// v14 2026-12-13 (Calvin): drag a card onto another stage to move it (desktop mouse; Approved/Rejected open the Won/Lost confirm); Mark won on an estimate also puts the card in Jobs > Won - Not Booked and takes it off the Estimates board.
// v13 2026-12-08 (Calvin): Pipeline shared with Jacob (people.sees_pipeline, db/038) - same data as Calvin's page; actions say who made them; Jacob's note reminders go to Jacob's board.
// v12 2026-12-07 (Calvin): drag the Pipeline columns sideways with the mouse (grab and slide), as well as the scroll bar.
// v11 2026-12-07 (Calvin): 'Remove nudge' in the Actions card - takes the estimate off Needs a nudge (pipeactions {action:'unnudge', was}) until the nudge reason changes; hourly snapshot honours it too.
// Homestar HQ - Pipeline page (v10 2026-11-27: Actions folds away (closed by default), Call tile removed; v9 2026-11-27: MOVE TO any stage from the panel (pipeactions {action:'move', stage} -> ghl-action / hourly sync), panel redesigned - quick-link tiles, Up next, Actions card, Customer card, collapsible sections (Messages closed by default); v8 2026-11-26: NOTES + REMINDERS - 'Add a note' in the panel (optional 'Remind me' date): saved as pipeactions {action:'note'} (also posted to the GHL contact by ghl-action / hourly sync) and, with a date, one board card per estimate 'pipe-<opp>' in Waiting with remindOn (Board Check moves it to To Do that day). hqHcpIngest also writes board/schedule (HCP calendar: jobs, estimates, events) and moves customers/* booked visits to HCP's current date + time. v7 2026-11-26: one-tap actions run INSTANTLY through Supabase Edge Function ghl-action when its GHL_TOKEN secret is set (ping on load); otherwise they stay queued for the hourly GHL Sync. v6 2026-11-26: Housecall Pro inbox texts shown with the GHL messages (board/hcp_msgs, blue 'Housecall Pro ›' links to the HCP chat). Hourly feed without passing data through anyone: in one Chrome tab the run calls window.hqHcpPlan() here (plan -> window.name), opens the HCP inbox and runs Tools/hcp_inbox_msgs.js (texts + room ids -> window.name), comes back to #/pipeline and calls window.hqHcpIngest() (writes board/hcp_msgs + board/hcp_rooms with Calvin's own session, clears window.name). Owner page only; nothing ingests automatically. v5 2026-11-26: each message links to where it came from - Go High Level messages open that customer's GHL conversation, Housecall Pro messages (sys:'hcp') open their HCP inbox chat; HCP links are /app/inbox/* universal links, so on the phone they open the Housecall Pro app. v3 2026-11-26, Calvin picks 1/2/4/6: 'Needs a nudge' lane first in Estimates (call list from the snapshot's nudge flag), follow-up stages Sent > Follow-up 1 Sent > Follow-up 2 Sent > Call to Make (moved hourly by the snapshot), STALE flags with a next step (+ 'Stale only' filter), one-tap Mark won / Mark lost + reason / Pause follow-ups with an OK step (queued in board collection pipeactions, run by the hourly GHL Sync), 'Follow-up stopped' in red, tap a message -> that customer's Housecall Pro inbox chat (board/hcp_rooms), GHL conversation link. v2 2026-11-26: tap a card -> side panel like the board: HCP + GHL links, contact, work summary, rebate flag, automations with sent / next / stopped steps, messages, form answers, notes; next automation step on each card. v1 2026-11-26, Calvin): full view of the Go High Level Leads / Estimates / Jobs pipelines.
// Data: Calvin's board doc board/pipelines (written hourly by Tools/ghl_pipelines_snap.py in the GHL Sync task; open opportunities only).
// mountPipeline(host, db) renders into a shadow root on host and returns a cleanup function.
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (v) => v ? '$' + Math.round(v).toLocaleString('en-CA') : '';
const days = (t) => t ? Math.max(0, Math.floor((Date.now() - Date.parse(t)) / 864e5)) : null;
const fmt = (t, o) => { const d = t ? new Date(t) : null; return d && !isNaN(d) ? d.toLocaleString('en-CA', Object.assign({ timeZone: 'America/Vancouver', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }, o || {})) : ''; };
const nextOf = (it) => { for (const a of it.auto || []) { if (a.status === 'stopped') continue; const n = (a.steps || []).find(x => x.state === 'next' || x.state === 'due'); if (n) return { a, n }; } return null; };
const COL = { leads: '#3e63dd', estimates: '#D9772E', jobs: '#3f9e62' };
const CSS = `
:host{display:block;color:var(--ink);font-family:var(--body);font-size:15px;line-height:1.4}
*{box-sizing:border-box}
.head{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:8px;margin:4px 0 14px}
h2{font-family:var(--display);font-size:26px;margin:0}
.sub{color:var(--muted);font-size:13px}
.pick{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:14px}
.pk{font:inherit;text-align:left;cursor:pointer;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:2px;border-top:4px solid var(--pc)}
.pk.on{background:color-mix(in srgb,var(--pc) 12%,var(--surface));border-color:var(--pc)}
.pk .l{font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
.pk b{font-size:26px;line-height:1.1}.pk .v{font-size:13px;color:var(--muted)}
.ck{border-top:1px solid var(--line);border-bottom:1px solid var(--line);margin:0 0 12px}.ck summary{list-style:none;cursor:pointer;display:flex;flex-wrap:wrap;gap:3px 12px;align-items:baseline;padding:10px 2px;font-size:13.5px;color:var(--muted)}.ck summary::-webkit-details-marker{display:none}.ck summary b{color:var(--ink)}.ck .cv{font-size:17px;line-height:1;transition:transform .15s}.ck[open] .cv{transform:rotate(90deg)}.ck .lk{color:var(--warn);font-weight:700}
.ckb{padding:0 2px 12px 20px}.ckb h4{margin:12px 0 0;font-size:14px}.ckb p{margin:2px 0 6px;font-size:13px;color:var(--muted)}.ckr{display:grid;grid-template-columns:minmax(150px,1.2fr) minmax(130px,1fr) 2fr;gap:2px 12px;padding:7px 0;border-top:1px solid var(--line);font-size:13.5px;color:var(--muted);text-decoration:none;overflow-wrap:anywhere}.ckr b{color:var(--ink)}.ckr:hover b{color:var(--accent)}@media(max-width:600px){.ckr{grid-template-columns:1fr}.ckb{padding-left:2px}}
.tools{display:flex;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap}
.tools input#q{font:inherit;font-size:15px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:8px 10px;flex:1;min-width:180px}
.tools label{font-size:13px;color:var(--muted);display:flex;gap:6px;align-items:center}
.cols{cursor:grab;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(250px,1fr);gap:10px;overflow-x:auto;padding-bottom:10px;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch}
.col{scroll-snap-align:start;background:var(--sunk);border-radius:12px;padding:10px;min-width:0;display:flex;flex-direction:column;gap:8px;max-height:72vh}
.ch{display:flex;justify-content:space-between;align-items:baseline;gap:6px;padding:2px 2px 6px;border-bottom:2px solid var(--pc)}
.ch b{font-size:14px}.ch .n{font-weight:800;font-size:13px;background:var(--surface);border-radius:999px;padding:1px 9px}
.ch small{display:block;color:var(--muted);font-size:12px;font-weight:600}
.list{overflow-y:auto;display:flex;flex-direction:column;gap:8px}
.op{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:9px 10px}
.op .t{font-weight:700;font-size:14px;overflow-wrap:anywhere}
.op .m{display:flex;justify-content:space-between;gap:6px;margin-top:4px;font-size:12.5px;color:var(--muted)}
.op .num{font-size:11.5px;font-weight:700;background:var(--sunk);border-radius:6px;padding:1px 6px;margin-left:4px;color:var(--muted)}
.age.w{color:var(--warn);font-weight:700}.age.h{color:var(--hot);font-weight:700}
.none{color:var(--muted);font-size:13px;padding:6px 2px}
.op{cursor:pointer;transition:.12s}.op:hover{border-color:var(--accent);transform:translateY(-1px)}
.op .nx{margin-top:5px;font-size:12px;color:var(--accent);font-weight:600}.op .nx.stop{color:#d92d20;font-weight:600}.op .nx.due{color:var(--warn)}
.red{color:#d92d20!important}
.op .ng{margin-top:5px;font-size:12px;font-weight:700;color:#b54708}.op .sl{margin-top:5px;font-size:12px;font-weight:600;color:#d92d20}
.op .qd{margin-top:5px;font-size:11.5px;font-weight:700;color:var(--accent)}
.sb{display:inline-block;font-size:10.5px;font-weight:800;letter-spacing:.04em;background:color-mix(in srgb,#d92d20 15%,transparent);color:#d92d20;border-radius:6px;padding:1px 6px;margin-left:4px;vertical-align:1px}
.col.nudge{background:color-mix(in srgb,#f79009 13%,var(--sunk))}.col.nudge .ch{border-bottom-color:#f79009}
.tools .fb{font:inherit;font-size:13px;font-weight:700;border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:999px;padding:6px 12px;cursor:pointer}.tools .fb.on{background:#d92d20;border-color:#d92d20;color:#fff}
.flag{border-radius:10px;padding:9px 11px;margin:0 0 10px;font-size:13.5px}.flag.n{background:color-mix(in srgb,#f79009 14%,transparent);border:1px solid color-mix(in srgb,#f79009 45%,transparent)}.flag.s{background:color-mix(in srgb,#d92d20 10%,transparent);border:1px solid color-mix(in srgb,#d92d20 40%,transparent)}.flag b{display:block}
.acts{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}.acts button{font:inherit;font-size:13.5px;font-weight:700;border-radius:9px;padding:8px 12px;border:1px solid var(--line);background:var(--bg);color:var(--ink);cursor:pointer}.acts .won{border-color:#3f9e62;color:#3f9e62}.acts .lost{border-color:#d92d20;color:#d92d20}
.ok{border:1px solid var(--line);border-radius:10px;padding:10px;margin:0 0 12px;background:var(--bg);font-size:14px}.ok select,.ok input{font:inherit;font-size:14px;width:100%;margin:6px 0;padding:7px 9px;border-radius:8px;border:1px solid var(--line);background:var(--surface);color:var(--ink)}.ok .row{display:flex;gap:8px;margin-top:6px}.ok .go{background:var(--accent);border:0;color:#fff;font:inherit;font-weight:700;border-radius:8px;padding:8px 14px;cursor:pointer}.ok .no{background:none;border:1px solid var(--line);color:var(--ink);font:inherit;border-radius:8px;padding:8px 14px;cursor:pointer}
.qline{font-size:13px;border-radius:8px;padding:7px 10px;margin:0 0 10px;background:color-mix(in srgb,var(--accent) 10%,transparent)}.qline a{color:var(--accent);margin-left:6px}
a.msg{display:block;color:inherit;text-decoration:none;cursor:pointer}a.msg:hover{background:var(--sunk)}a.msg .go{float:right;font-size:11px;font-weight:700}a.msg .go.g{color:#3f9e62}a.msg .go.h{color:#1777d3}
.nf textarea{font:inherit;font-size:14px;width:100%;min-height:64px;padding:8px 10px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink);box-sizing:border-box}.nf .rr{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:6px;font-size:13px}.nf .rr input{font:inherit;font-size:13px;padding:5px 7px;border-radius:8px;border:1px solid var(--line);background:var(--surface);color:var(--ink)}.nf .q{font:inherit;font-size:12px;font-weight:700;border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:999px;padding:4px 10px;cursor:pointer}.nf .sv{margin-left:auto;background:var(--accent);color:#fff;border:0;font:inherit;font-weight:700;border-radius:8px;padding:7px 14px;cursor:pointer}.myn{border-left:3px solid var(--accent);padding:5px 9px;margin:6px 0;font-size:13.5px;background:var(--bg);border-radius:0 8px 8px 0;white-space:pre-wrap}.myn em{display:block;font-style:normal;font-size:11.5px;color:var(--muted)}
.sec .sm{float:right;font-size:12px;font-weight:700;text-transform:none;letter-spacing:0;color:var(--accent);text-decoration:none}
.rb{display:inline-block;font-size:10.5px;font-weight:800;letter-spacing:.04em;background:color-mix(in srgb,#3f9e62 18%,transparent);color:#3f9e62;border-radius:6px;padding:1px 6px;margin-left:4px;vertical-align:1px}
.scrim{position:fixed;inset:0;background:rgba(10,14,25,.45);z-index:60}
.side{position:fixed;top:0;right:0;bottom:0;width:min(460px,100vw);background:var(--surface);border-left:1px solid var(--line);z-index:61;overflow-y:auto;padding:18px 18px 40px;box-shadow:-10px 0 30px rgba(0,0,0,.25)}
.side .x{position:absolute;top:12px;right:14px;font:inherit;font-size:20px;background:none;border:0;color:var(--muted);cursor:pointer}
.side h3{font-family:var(--display);font-size:21px;margin:0 30px 4px 0}
.side .meta{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:13px;color:var(--muted);margin-bottom:10px}
.chip{font-size:12px;font-weight:700;border-radius:999px;padding:2px 9px;background:var(--sunk);color:var(--ink)}
.links{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 14px}
.links a{font:inherit;font-size:13.5px;font-weight:700;text-decoration:none;border-radius:9px;padding:8px 12px;border:1px solid var(--line);color:var(--ink);background:var(--bg)}
.links a.hcp{background:#1777d3;border-color:#1777d3;color:#fff}.links a.inb{border-color:#1777d3;color:#1777d3}.links a.ghl{background:#3f9e62;border-color:#3f9e62;color:#fff}
.sec{border-top:1px solid var(--line);padding-top:10px;margin-top:12px}
.sec>b{display:block;font-size:11.5px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);margin-bottom:6px}
.kv{display:grid;grid-template-columns:86px 1fr;gap:4px 10px;font-size:14px}.kv span{color:var(--muted)}.kv a{color:var(--accent)}
ul.sum{margin:0;padding-left:18px;font-size:14px}
.wf{border:1px solid var(--line);border-radius:10px;padding:10px;margin-bottom:8px;background:var(--bg)}
.wf .wn{font-weight:700;font-size:13.5px}.wf .ws{font-size:12px;margin:3px 0 6px;color:var(--muted)}
.st{display:grid;grid-template-columns:20px 1fr auto;gap:6px;font-size:13px;padding:3px 0;align-items:baseline}
.st i{font-style:normal;text-align:center}.st.sent i{color:var(--ok)}.st.next{font-weight:700}.st.next i{color:var(--accent)}.st.due i,.st.due{color:var(--warn)}.st.stopped,.st.later{color:var(--muted)}.st.stopped span{text-decoration:line-through}
.st em{font-style:normal;color:var(--muted);font-size:12px;white-space:nowrap}
.wf small{display:block;color:var(--muted);font-size:11px;margin-top:4px}
.msg{font-size:13px;padding:5px 0;border-bottom:1px dashed var(--line)}.msg em{font-style:normal;color:var(--muted);font-size:11.5px;display:block}.msg .au{font-size:10.5px;font-weight:800;color:var(--accent);margin-left:4px}
.note{white-space:pre-wrap;font-size:13px;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:8px;margin-bottom:6px;max-height:220px;overflow:auto}

.side{padding:16px 16px 40px;background:var(--bg)}
.hd2{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:14px 14px 12px;margin:0 0 12px}.hd2 h3{margin:0 34px 8px 0}
.hd2 .meta{margin:0}.chip.stg{background:color-mix(in srgb,var(--accent) 16%,transparent);color:var(--accent)}.chip.val{background:color-mix(in srgb,#3f9e62 16%,transparent);color:#3f9e62}.age2{font-size:12.5px;color:var(--muted)}
.bn{border-radius:12px;padding:10px 12px;margin:0 0 10px;font-size:13.5px;line-height:1.35}.bn b{display:block;margin-bottom:2px}.bn a{color:inherit;font-weight:700}
.bn.n{background:color-mix(in srgb,#f79009 15%,var(--surface));border:1px solid color-mix(in srgb,#f79009 45%,transparent)}.bn.s{background:color-mix(in srgb,#d92d20 11%,var(--surface));border:1px solid color-mix(in srgb,#d92d20 40%,transparent)}
.bn.q{background:color-mix(in srgb,var(--accent) 12%,var(--surface));border:1px solid color-mix(in srgb,var(--accent) 40%,transparent)}.bn.ok2{background:color-mix(in srgb,#3f9e62 13%,var(--surface));border:1px solid color-mix(in srgb,#3f9e62 40%,transparent)}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(88px,1fr));gap:8px;margin:0 0 12px}
.tl{display:flex;flex-direction:column;align-items:center;gap:4px;text-decoration:none;font-size:12.5px;font-weight:700;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:10px 6px;text-align:center}
.tl i{font-style:normal;font-size:20px}.tl.hcp{border-color:#1777d3;color:#1777d3}.tl.inb{border-color:#1777d3;color:#1777d3}.tl.ghl{border-color:#3f9e62;color:#3f9e62}
.up{display:grid;grid-template-columns:1fr auto;gap:2px 10px;border-radius:12px;padding:10px 12px;margin:0 0 12px;background:color-mix(in srgb,var(--accent) 10%,var(--surface));border-left:4px solid var(--accent)}
.up span{grid-column:1/-1;font-size:11px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:var(--accent)}.up b{font-size:14px}.up em{font-style:normal;font-size:12.5px;color:var(--muted);align-self:end}
.up.due{border-left-color:var(--warn);background:color-mix(in srgb,#f79009 12%,var(--surface))}.up.due span{color:var(--warn)}.up.stop{border-left-color:#d92d20;background:color-mix(in srgb,#d92d20 9%,var(--surface))}.up.stop span{color:#d92d20}
.card{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:0 0 12px}
.ct{font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin-bottom:8px}
.card .acts,.sxb .acts{margin:0 0 10px}.card .acts button,.sxb .acts button{flex:1;min-width:80px;padding:10px 12px}
.mv>span{display:block;font-size:12px;font-weight:700;color:var(--muted);margin-bottom:6px}.mvs{display:flex;flex-wrap:wrap;gap:6px}
.mvs button{font:inherit;font-size:12.5px;font-weight:700;border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:999px;padding:6px 11px;cursor:pointer}.mvs button:hover{border-color:var(--accent);color:var(--accent)}
.mvs button.here{background:var(--accent);border-color:var(--accent);color:#fff;cursor:default;opacity:1}
.kr{display:flex;gap:10px;align-items:baseline;font-size:14px;padding:5px 0;border-bottom:1px solid var(--line)}.kr:last-of-type{border-bottom:0}.kr i{font-style:normal;width:20px;text-align:center}.kr a{color:var(--accent);text-decoration:none;overflow-wrap:anywhere}
.card ul.sum{margin:10px 0 0;padding:10px 0 0 18px;border-top:1px dashed var(--line);font-size:13.5px}
details.sx{background:var(--surface);border:1px solid var(--line);border-radius:14px;margin:0 0 10px;overflow:hidden}
details.sx>summary{list-style:none;display:flex;align-items:center;gap:10px;padding:12px 14px;cursor:pointer}details.sx>summary::-webkit-details-marker{display:none}
details.sx>summary i{font-style:normal;font-size:16px;width:20px;text-align:center}.sx .tt{font-weight:800;font-size:14px}.sx .sb2{margin-left:auto;font-size:12px;color:var(--muted);text-align:right}
.sx .cv{font-size:18px;color:var(--muted);transition:transform .15s}details.sx[open] .cv{transform:rotate(90deg)}details.sx[open]>summary{border-bottom:1px solid var(--line)}
.sxb{padding:10px 14px 12px}
.sm2{display:inline-block;font-size:12.5px;font-weight:700;color:var(--accent);text-decoration:none;margin-bottom:8px}
a.msg{border:1px solid var(--line);border-radius:10px;padding:8px 10px;margin:0 0 8px;border-bottom:1px solid var(--line)}a.msg.in{border-left:3px solid #1777d3}a.msg.out{border-left:3px solid var(--line)}
a.msg .mh{display:flex;justify-content:space-between;font-size:11.5px;font-weight:700;color:var(--muted);margin-bottom:3px}a.msg .mt{font-size:13.5px;line-height:1.4}a.msg .go{float:none}
.nf{margin-top:6px}.nf .rr .sv{margin-left:auto}
.tgs{display:flex;flex-wrap:wrap;gap:6px}
@media(max-width:600px){.side{top:auto;left:0;width:100vw;height:88vh;border-left:0;border-top:1px solid var(--line);border-radius:16px 16px 0 0}}
.empty{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:18px;color:var(--muted)}
.op.dragging{opacity:.35}.col.dropok{outline:2px dashed var(--accent);outline-offset:-2px;background:color-mix(in srgb,var(--accent) 8%,transparent)}.ghost{position:fixed;z-index:60;pointer-events:none;width:240px;transform:rotate(2deg);box-shadow:0 10px 30px rgba(0,0,0,.25);opacity:.95}
.toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:70;background:#1f2937;color:#fff;border-radius:999px;padding:10px 16px;font-size:14px;font-weight:600;display:flex;gap:14px;align-items:center;box-shadow:0 6px 20px rgba(0,0,0,.25)}.toast button{font:inherit;font-weight:800;background:none;border:0;color:#7cc4ff;cursor:pointer;padding:0}
@media(max-width:600px){.pick{gap:6px}.pk{padding:10px}.pk b{font-size:22px}.cols{grid-auto-columns:86%}}
`;
const HCPINBOX = 'https://pro.housecallpro.com/app/inbox/categories/customers';
const ACT = { won: 'Mark won', lost: 'Mark lost', pause: 'Pause follow-ups', note: 'Note', move: 'Move' };
const ptDate = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Vancouver', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
const ptTime = (t) => new Date(t).toLocaleTimeString('en-US', { timeZone: 'America/Vancouver', hour: 'numeric', minute: '2-digit' });
const addDays = (n) => ptDate(Date.now() + n * 864e5);
const WNB = 'Won - Not Booked';
const REASONS = ['Price', 'Went with another company', 'Timing - not now', 'No response', 'Decided not to do it', 'Other'];
export function mountPipeline(host, db, extra) {
  const SB = extra && extra.sb; let INSTANT = false;
  const BY = (extra && extra.by) || 'Calvin', CD = (extra && extra.mine) || db;   // v13: Jacob sees Calvin's pipeline; his actions are signed with his name and his reminder cards land on his own board
  if (SB) SB.functions.invoke('ghl-action', { body: { ping: true } }).then(({ data }) => { INSTANT = !!(data && data.configured); if (openId && !ask) side(); }).catch(() => {});
  const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
  let ROOMS = null, HCPM = null, ACTS = [], EST = [], ask = null, staleOnly = false, draftNote = { text: '', remind: '' };
  const roomUrl = (it) => { const u = ROOMS && ROOMS.rooms && it.hcpCus && ROOMS.rooms[it.hcpCus]; return u ? `${HCPINBOX}/groups/customers/chat_rooms/customers_channel_${u}_${ROOMS.org}` : ''; };
  const unN = (it) => ACTS.some(a => a.opp === it.id && a.action === 'unnudge' && a.status !== 'cancelled' && a.was === it.nudge);   // v11 (Calvin 2026-12-07): Remove nudge - hidden until the nudge reason changes
  const actOf = (id) => ACTS.filter(a => a.opp === id && a.status !== 'cancelled' && a.action !== 'note' && a.action !== 'unnudge').sort((a, b) => String(b.at).localeCompare(String(a.at)))[0];
  const actTxt = (a) => a.action === 'move' ? 'Move to ' + a.stage : `${ACT[a.action] || a.action}${a.reason ? ' (' + a.reason + ')' : ''}`;
  let D = null, sel = (() => { try { return localStorage.getItem('hb-pipe') || 'estimates'; } catch (e) { return 'estimates'; } })(), q = '', hideEmpty = (() => { try { return localStorage.getItem('hb-pipe-hide') === '1'; } catch (e) { return false; } })(), loaded = false;
  root.innerHTML = `<style>${CSS}</style><div id="app"><div class="empty">Loading pipelines…</div></div>`;
  const app = root.getElementById('app');
  const key = (p) => String(p.name || '').trim().toLowerCase();
  const toCheck = (it) => !!(it.est && it.est.web && it.status === 'spam' && !(it.est.meta.spam || {}).ok);
  const spamHtml = () => { if (sel !== 'leads' || !D) return ''; const L = D.pipelines.filter(p => key(p) === 'leads').flatMap(p => p.stages.flatMap(s => s.items)).filter(toCheck); return L.length ? `<div class="bn n" style="margin:0 0 12px"><b>${L.length === 1 ? '1 lead' : L.length + ' leads'} marked as spam - check ${L.length === 1 ? 'it' : 'them'}</b>${L.map(it => `<a href="#" data-spamop="${esc(it.id)}" style="display:block;padding:6px 0;color:inherit"><u>${esc(it.contact)}</u>: ${esc((it.est.meta.spam || {}).why || 'Marked as spam')}</a>`).join('')}</div>` : ''; };
  const CLOSED = { leads: ['Lost', 'Spam'], estimates: ['Rejected'] };   // v15 (Calvin 2026-12-15): closed stages never count as open
  const isClosed = (p, s) => (CLOSED[key(p)] || []).includes(s.name);
  const tot = (p) => { const o = p.stages.filter(s => !isClosed(p, s)); return { n: o.reduce((a, s) => a + s.n, 0), v: o.reduce((a, s) => a + s.value, 0) }; };
  // v9: a Move shows on the board right away (until the next hourly snapshot catches up)
  function applyMoves() { if (!D || !D.pipelines) return; const snapAt = Date.parse(D.at || 0) || 0;
    ACTS.filter(a => a.action === 'move' && (a.status === 'pending' || a.status === 'done') && Date.parse(a.at || 0) > snapAt).sort((a, b) => String(a.at).localeCompare(String(b.at))).forEach(a => {
      D.pipelines.forEach(p => { let it = null, from = null; p.stages.forEach(s => { const x = s.items.find(y => y.id === a.opp); if (x) { it = x; from = s; } }); const to = p.stages.find(s => s.name === a.stage);
        if (!it || !to || from === to) return; from.items = from.items.filter(y => y !== it); from.n = from.items.length; from.value = from.items.reduce((v, y) => v + (y.value || 0), 0);
        it.stage = to.name; it.since = a.at; to.items.unshift(it); to.n = to.items.length; to.value = to.items.reduce((v, y) => v + (y.value || 0), 0); }); });
    // v14 (Calvin 2026-12-13): a won estimate leaves the Estimates board and shows in Jobs > Won - Not Booked right away; a lost one leaves the board
    const est = D.pipelines.find(p => key(p) === 'estimates'), jobs = D.pipelines.find(p => key(p) === 'jobs'), wnb = jobs && jobs.stages.find(s => s.name === WNB);
    ACTS.filter(a => (a.action === 'won' || a.action === 'lost') && (a.status === 'pending' || a.status === 'done') && Date.parse(a.at || 0) > snapAt).forEach(a => {
      if (!est) return; est.stages.forEach(s => { const it = s.items.find(y => y.id === a.opp); if (!it) return; s.items = s.items.filter(y => y !== it); s.n = s.items.length; s.value = s.items.reduce((v, y) => v + (y.value || 0), 0);
        if (a.action === 'won' && wnb && !wnb.items.some(y => y.id === 'won-' + a.opp || y.name === it.name)) { wnb.items.unshift({ ...it, id: 'won-' + a.opp, stage: WNB, since: a.at, auto: [], nudge: '', stale: null }); wnb.n = wnb.items.length; wnb.value = wnb.items.reduce((v, y) => v + (y.value || 0), 0); } }); }); }
  // v16: online estimator leads -> Leads pipeline, first stage
  const isHQ = () => !!D && D.src === 'hq', SYS = () => isHQ() ? 'Homestar HQ' : 'Go High Level';
  const HCPCUS = 'https://pro.housecallpro.com/app/customers/';
  function injectEst() { if (!D || !D.pipelines) return; const lp = D.pipelines.find(p => key(p) === 'leads'); if (!lp || !lp.stages.length) return;
    D.pipelines.forEach(pp => pp.stages.forEach(s => { const k = s.items.length; s.items = s.items.filter(x => !x.est); if (s.items.length !== k) { s.n = s.items.length; s.value = s.items.reduce((v, y) => v + (y.value || 0), 0); } }));
    const s0 = lp.stages[0];
    // v17: online bookings -> Estimates > Pending Estimate (consultations) or Jobs > Scheduled (jobs)
    const stg = (k, re) => { const pp = D.pipelines.find(p => key(p) === k); return pp && pp.stages.length ? (pp.stages.find(s => re.test(s.name)) || pp.stages[0]) : null; };
    const sE = stg('estimates', /pending estimate/i), sJ = stg('jobs', /^scheduled/i), touched = new Set();
    EST.filter(l => l.source === 'online-booking').forEach(l => { const m = l.meta || {}, c = l.contact || {}, nm = [c.first_name, c.last_name].filter(Boolean).join(' ') || 'Website booking';
      const to = m.kind === 'estimate' ? sE : sJ; if (!to) return; const hc = c.hcp_customer_id || '';
      to.items.unshift({ id: 'book-' + l.id, leadId: l.id, est: { ...m, booking: true }, name: (l.status === 'test' ? '[TEST] ' : '') + nm + ' - ' + (m.service || 'Online booking'), contact: nm, phone: c.phone || '', email: c.email || '', address: (m.address && m.address.full) || c.address || '', value: Number(String(m.total || '').replace(/[^\d.]/g, '')) || 0,
        since: l.created_at, stage: to.name, tags: m.tags || [], source: 'Online booking', hcp: hc ? HCPCUS + hc : '', hcpCus: hc, number: '', status: l.status, auto: [], msgs: [] }); touched.add(to); });
    touched.forEach(s => { s.n = s.items.length; s.value = s.items.reduce((v, y) => v + (y.value || 0), 0); });
    const touchedL = new Set(); if (isHQ()) EST.filter(l => l.source === 'website-form').forEach(l => { const m = l.meta || {}, c = l.contact || {}, nm = [c.first_name, c.last_name].filter(Boolean).join(' ') || 'Website visitor', hc = c.hcp_customer_id || '', sw = lp.stages.find(s => s.name === (l.status === 'spam' ? 'Spam' : l.status === 'contacted' ? 'Contacted' : m.stage)) || s0; touchedL.add(sw);
      sw.items.unshift({ id: 'web-' + l.id, leadId: l.id, est: { web: true, meta: m, message: l.message || '', page: l.page_url || '', track: m.track || {} }, name: (l.status === 'test' ? '[TEST] ' : '') + nm, contact: nm, phone: c.phone || '', email: c.email || '', address: [c.address, c.city].filter(Boolean).join(', '), value: 0,
        since: l.created_at, stage: sw.name, tags: [], source: 'Website form', hcp: hc ? HCPCUS + hc : '', hcpCus: hc, number: '', status: l.status, auto: [], msgs: [] }); });
    EST.filter(l => l.source !== 'online-booking' && l.source !== 'website-form').forEach(l => { const m = l.meta || {}, c = l.contact || {}, e = m.estimate || {}, nm = [c.first_name, c.last_name].filter(Boolean).join(' ') || 'Website visitor';
      const hc = c.hcp_customer_id || (m.hcp && m.hcp.id) || '';
      s0.items.unshift({ id: 'est-' + l.id, leadId: l.id, est: m, name: (l.status === 'test' ? '[TEST] ' : '') + nm, contact: nm, phone: c.phone || '', email: c.email || '', address: (m.address && m.address.full) || c.address || '', value: Number(e.around) || 0,
        since: l.created_at, stage: s0.name, tags: m.tags || [], source: 'Online estimator ' + (m.quote || ''), hcp: hc ? HCPCUS + hc : '', hcpCus: hc, number: m.quote || '', status: l.status, auto: [], msgs: [] }); });
    touchedL.forEach(s => { s.n = s.items.length; }); s0.n = s0.items.length; s0.value = s0.items.reduce((v, y) => v + (y.value || 0), 0); }
  function loadEst() { if (!SB) return; SB.from('crm_leads').select('id,source,status,created_at,meta,message,page_url,contact:crm_contacts(first_name,last_name,phone,email,address,city,hcp_customer_id)').in('source', ['online-estimator', 'online-booking', 'website-form']).or('status.in.(new,test,contacted),and(status.eq.spam,source.eq.website-form,created_at.gte.' + new Date(Date.now() - 60 * 864e5).toISOString() + ')').order('created_at', { ascending: false }).limit(100)
    .then(({ data, error }) => { if (error || !Array.isArray(data)) return; const sig = JSON.stringify(data); if (sig === loadEst.sig) return; loadEst.sig = sig; EST = data; draw(); if (openId && !ask) side(); }).catch(() => {}); }
  // v19: the hourly check (Calvin 2026-12-24: check every estimate, lead and job in Housecall Pro against where it sits in the pipeline)
  let CHK = null, chkOpen = false; const GRP = [['differs', "Card and Housecall Pro don't match", 'Your card stays where you put it until Housecall Pro changes.'], ['unfinished', 'Paid, but never marked finished in Housecall Pro', 'Tap one, then press Finish on the job.'], ['no card', 'Open in Housecall Pro, no card here', 'Older ones left over. They get a card as soon as they change.']];
  function checkHtml() { const C = (D && D.check) || CHK; if (!C || !C.read) return ''; const L = C.look || [], r = C.read, when = fmt(C.at, { weekday: undefined }), old = Date.now() - Date.parse(C.at) > 3 * 36e5;
    return `<details class="ck" ${chkOpen ? 'open' : ''}><summary><span class="cv">›</span><b>Checked against Housecall Pro</b><span class="${old ? 'red' : ''}">${esc(when)}</span><span>${r.leads || 0} leads, ${r.estimates || 0} estimates, ${r.jobs || 0} jobs</span><span class="${L.length ? 'lk' : ''}">${L.length ? L.length + ' to look at' : 'all in place'}</span></summary>
      <div class="ckb">${C.parked ? `<p>${C.parked} cards are on hold or waitlisted by you. That is fine, Housecall Pro has no such stage.</p>` : ''}${GRP.map(([g, t, h]) => { const X = L.filter(x => x.group === g); return X.length ? `<h4>${t} (${X.length})</h4><p>${h}</p>${X.map(x => `<a class="ckr" href="${esc(x.link)}" target="_blank" rel="noopener"><b>${esc(x.name)}</b><span>${esc(x.what)} #${esc(x.no)}${x.value ? ' · ' + money(x.value) : ''}</span><span>${g === 'differs' ? 'Housecall Pro: ' + esc(x.hcp) + ' · Card: ' + esc(x.card) : g === 'no card' ? esc(x.hcp) : ''}</span></a>`).join('')}` : ''; }).join('') || '<p>Every card matches Housecall Pro.</p>'}</div></details>`; }
  function draw() {
    if (!D || !D.pipelines || !D.pipelines.length) { app.innerHTML = `<div class="empty">${loaded ? 'No pipeline data yet - it fills in on the next hourly check.' : 'Loading pipelines…'}</div>`; return; }
    applyMoves(); injectEst();
    const P = D.pipelines; if (!P.some(p => key(p) === sel)) sel = key(P[0]);
    const p = P.find(x => key(x) === sel), pc = COL[sel] || 'var(--accent)';
    const at = D.at ? new Date(D.at).toLocaleString('en-CA', { timeZone: 'America/Vancouver', weekday: 'short', hour: 'numeric', minute: '2-digit' }) : '';
    const f = q.trim().toLowerCase();
    const all = p.stages.filter(s => !isClosed(p, s)).flatMap(s => s.items); const nStale = all.filter(it => it.stale).length;
    const nudge = sel === 'estimates' ? { name: 'Needs a nudge', items: all.filter(it => it.nudge && !unN(it)), nudge: 1 } : null; if (nudge) { nudge.n = nudge.items.length; nudge.value = nudge.items.reduce((a, x) => a + (x.value || 0), 0); }
    const stages = [...(nudge ? [nudge] : []), ...p.stages].filter(s => (!hideEmpty || s.n) && (!staleOnly || s.items.some(it => it.stale)));
    app.innerHTML = `<div class="head"><div><h2>Pipeline</h2><div class="sub">${isHQ() ? 'Housecall Pro' : 'Go High Level'} · open opportunities · updated ${esc(at)}</div></div></div>
      <div class="pick">${P.map(x => { const t = tot(x); return `<button class="pk ${key(x) === sel ? 'on' : ''}" data-p="${esc(key(x))}" style="--pc:${COL[key(x)] || 'var(--accent)'}"><span class="l">${esc(x.name)}</span><b>${t.n}</b><span class="v">${t.v ? money(t.v) : 'open'}</span></button>`; }).join('')}</div>
      ${spamHtml()}${checkHtml()}
      <div class="tools"><input id="q" placeholder="Find a name in ${esc(p.name)}…" value="${esc(q)}"><button class="fb ${staleOnly ? 'on' : ''}" id="so">Stale only (${nStale})</button><label><input type="checkbox" id="he" ${hideEmpty ? 'checked' : ''}> Hide empty stages</label></div>
      <div class="cols" style="--pc:${pc}">${stages.map(s => { const items = s.items.filter(it => (!f || (it.name + ' ' + it.contact).toLowerCase().includes(f)) && (!staleOnly || it.stale));
        return `<div class="col ${s.nudge ? 'nudge' : ''}"${s.nudge ? '' : ` data-stage="${esc(s.name)}"`}><div class="ch"><div><b>${s.nudge ? '☎ ' : ''}${esc(s.name)}</b>${s.value ? `<small>${money(s.value)}</small>` : ''}${!s.nudge && isClosed(p, s) ? '<small>closed - not counted</small>' : ''}</div><span class="n">${f ? items.length + '/' : ''}${s.n}</span></div><div class="list">${items.length ? items.map(it => { const m = String(it.name || '').match(/^(.*?)\s*-\s*(?:Estimate|Job|Lead)?\s*#?(\d[\w-]*)$/i); const nm = m ? m[1] : (it.name || it.contact); const d = days(it.since);
          const nx = nextOf(it), stp = (it.auto || []).find(a => a.status === 'stopped');
          return `<div class="op" data-op="${esc(it.id)}"><div class="t">${esc(nm)}${m ? `<span class="num">#${esc(m[2])}</span>` : ''}${it.rebate ? '<span class="rb">REBATE</span>' : ''}${it.stale ? '<span class="sb">STALE</span>' : ''}</div><div class="m"><span>${esc(money(it.value) || (it.contact && it.contact !== nm ? it.contact : ''))}</span>${d != null ? `<span class="age ${d > 30 ? 'h' : d > 14 ? 'w' : ''}">${d ? d + ' d in stage' : 'today'}</span>` : ''}</div>${nx ? `<div class="nx ${nx.n.state === 'due' ? 'due' : ''}">${nx.n.state === 'due' ? 'Due' : 'Next'}: ${esc(nx.n.label.replace(/\s*-.*$/, ''))} · ${esc(fmt(nx.n.when))}</div>` : stp ? `<div class="nx stop">Follow-up stopped - ${esc(stp.why.replace(/\s\d{4}-.*$/, ''))}</div>` : ''}${s.nudge ? `<div class="ng">${esc(it.nudge)} · ${esc(it.stage)}</div>` : it.stale ? `<div class="sl">${esc(it.stale.why)}</div>` : ''}${(() => { const a = actOf(it.id); return a && a.status === 'pending' ? `<div class="qd">Queued: ${esc(actTxt(a))}</div>` : a && a.status === 'done' && Date.now() - Date.parse(a.doneAt || 0) < 6 * 36e5 ? `<div class="qd">✓ Done: ${esc(actTxt(a))}</div>` : ''; })()}</div>`; }).join('') : `<div class="none">${f ? 'No match' : 'None'}</div>`}</div></div>`; }).join('')}</div>`;
  }
  let openId = null;
  // v9 (Calvin 2026-11-27): panel redesign - header + status, quick-link tiles, 'Up next', action row incl. MOVE TO (any stage of the
  // same pipeline, runs in GHL via ghl-action), customer card, then collapsible sections (Messages closed by default) so it's never a wall of text.
  let openSec = new Set(['notes']);
  const STAGE_WARN = (kind, st) => kind === 'leads' && st === 'New Customer' ? 'This stage also creates the customer in Housecall Pro (Zapier).' : kind === 'estimates' && (st === 'Approved' || st === 'Rejected') ? 'Tip: Mark won / Mark lost also sets the status and stops the follow-ups - moving only changes the stage.' : kind === 'jobs' ? 'Job stages follow Housecall Pro - the next HCP change moves it again.' : kind === 'estimates' && /^(Sent|Follow-up)/.test(st) ? 'Follow-up stages also move forward on their own as the texts go out.' : '';
  // v16: the online estimator part of a lead's panel - estimate, lead status buttons, every question and answer
  function estPanel(it) { const m = it.est || {}, e = m.estimate || {}, A = m.answers || [], R = m.rebates || [];
    if (m.web) return `<div class="card"><div class="ct">Website form</div>${it.status === 'spam' ? `<div class="bn ${toCheck(it) ? 'n' : 's'}"><b>${toCheck(it) ? 'Is this spam?' : 'Spam'}</b>${esc((m.meta.spam || {}).why || '')}</div>` : m.meta.maybe_pitch ? '<div class="bn n"><b>Could be a sales pitch</b>HQ was not sure, so it was treated as a real lead.</div>' : ''}${m.message ? `<div class="note">${esc(m.message)}</div>` : '<div class="none">No message.</div>'}<ul class="sum"><li>Received ${esc(fmt(it.since))}</li>${m.track.gclid || m.track.utm_source ? `<li>Found us: ${esc(m.track.gclid ? 'Google ad' : m.track.utm_source)}</li>` : ''}</ul>
      <div class="acts">${it.status === 'spam' ? (toCheck(it) ? '<button class="lost" data-estst="spam">Yes, spam</button>' : '') + '<button class="won" data-estst="notspam">Not spam</button>' : `<button data-estst="contacted" ${it.status === 'contacted' ? 'disabled' : ''}>☎ Contacted</button><button class="lost" data-estst="lost">✕ Lost</button><button class="lost" data-estst="spam">Spam</button>`}</div><div class="sub" id="estmsg"></div></div>`;
    if (m.booking) return `<div class="card"><div class="ct">Booked online - ${m.kind === 'estimate' ? 'estimate' : 'job'} in Housecall Pro</div><ul class="sum"><li><b>${esc(m.service || '')}</b></li><li>${esc(m.when || '')}</li>${it.address ? `<li>${esc(it.address)}</li>` : ''}${m.total ? `<li>Price ${esc(m.total)}</li>` : ''}<li>Job tags + business unit: ${m.tagged ? 'set' : 'Claude sets them on the hourly check'}</li><li>Received ${esc(fmt(m.received || it.since))}</li></ul>
      <div class="acts"><button data-estst="contacted" ${it.status === 'contacted' ? 'disabled' : ''}>☎ Contacted</button><button class="lost" data-estst="lost">✕ Lost</button></div><div class="sub" id="estmsg"></div></div>`;
    const qa = (x) => /\?$/.test(x.q) ? x.q + ' ' + x.a : x.q + ': ' + x.a;
    const est = `<div class="card"><div class="ct">Online estimate ${esc(m.quote || '')}</div><ul class="sum"><li>${esc(e.system || '')}</li><li>Range ${money(e.lo)}${e.hi > e.lo ? ' – ' + money(e.hi) : ''} · around ${money(e.around)}</li><li>Finance from ${money(e.monthly)}/month</li>${R.map(x => `<li>Rebate: ${esc(x.name)} ${esc(x.amt)}</li>`).join('')}${m.consult ? '<li><b>Pressed Book your home consultation</b></li>' : ''}<li>Email: ${esc((m.email && m.email.status) || 'pending')}${m.email && m.email.bad ? ' - BAD EMAIL, call instead' : ''}</li><li>Housecall Pro: ${it.hcp ? 'customer made' : esc((m.hcp && m.hcp.status) || 'to create') + ' (hourly check)'}</li></ul>
      <div class="acts"><button data-estst="contacted" ${it.status === 'contacted' ? 'disabled' : ''}>☎ Contacted</button><button class="lost" data-estst="lost">✕ Lost</button></div><div class="sub" id="estmsg"></div></div>`;
    return est + `<details class="sx" data-sec="estqa" open><summary><i>🧾</i><span class="tt">Their answers</span><span class="sb2">${A.length} questions</span><span class="cv">›</span></summary><div class="sxb"><ul class="sum">${A.map(x => `<li>${esc(qa(x))}</li>`).join('')}</ul></div></details>`; }
  function side() {
    root.querySelectorAll('.scrim,.side').forEach(x => x.remove()); if (!openId || !D) return;
    let it = null, kind = '', pipe = null; D.pipelines.forEach(p => p.stages.forEach(s => s.items.forEach(x => { if (x.id === openId) { it = x; kind = key(p); pipe = p; } })));
    if (!it) { openId = null; return; }
    const m = String(it.name || '').match(/^(.*?)\s*-\s*(?:Estimate|Job|Lead)?\s*#?(\d[\w-]*)$/i); const nm = m ? m[1] : (it.name || it.contact); const d = days(it.since);
    const icon = { sent: '✓', next: '●', later: '○', due: '!', stopped: '✕', done: '✓' };
    const autos = it.auto || [], nActive = autos.filter(a => a.status === 'active').length, stp = autos.find(a => a.status === 'stopped'), nx = nextOf(it);
    const wf = autos.map(a => `<div class="wf"><div class="wn">${esc(a.name)}</div><div class="ws ${a.status === 'stopped' ? 'red' : ''}"><span class="chip ${a.status === 'stopped' ? 'red' : ''}">${a.status === 'active' ? 'Active' : a.status === 'stopped' ? 'Stopped' : 'Done'}</span>${a.why ? ' ' + esc(a.why.replace(/(\d{4}-\d\d-\d\dT[\d:.]+Z)/, (z) => fmt(z))) : ''}${a.start ? ' · started ' + esc(fmt(a.start)) : ''}</div>${(a.steps || []).map(x => `<div class="st ${x.state}"><i>${icon[x.state] || '·'}</i><span>${esc(x.label)}${x.state === 'due' ? ' - time passed, not seen sent yet' : ''}</span><em>${esc(fmt(x.when))}</em></div>`).join('')}${a.basis ? `<small>${esc(a.basis)}</small>` : ''}</div>`).join('');
    const sum = String(it.summary || '').split(/\s*\|\s*/).filter(Boolean);
    const room = roomUrl(it), inbox = room || HCPINBOX;
    const hm = (HCPM && HCPM.msgs && Array.isArray(HCPM.msgs[it.hcpCus]) ? HCPM.msgs[it.hcpCus] : []).map(x => ({ ...x, sys: 'hcp', type: x.type === 'File' ? 'HCP file' : 'HCP text', src: '' }));
    const allMsgs = [...(it.msgs || []), ...hm].sort((a, b) => String(a.at).localeCompare(String(b.at))).slice(-20).reverse();
    const a0 = actOf(it.id), canAct = kind === 'estimates' || kind === 'leads', busy = a0 && a0.status === 'pending';
    const banners = [it.nudge && !unN(it) ? `<div class="bn n"><b>☎ Needs a nudge</b>${esc(it.nudge)}</div>` : '', it.stale ? `<div class="bn s"><b>Stale: ${esc(it.stale.why)}</b>Next step: ${esc(it.stale.next)}</div>` : '',
      a0 ? (a0.status === 'pending' ? `<div class="bn q"><b>${INSTANT && !a0.slow ? 'Sending' : 'Queued'}: ${esc(actTxt(a0))}</b>${INSTANT && !a0.slow ? 'Updating Go High Level now…' : 'Runs on the next hourly Go High Level sync.'} <a href="#" data-cancel="${esc(a0._id)}">Cancel</a></div>` : a0.status === 'done' && Date.now() - Date.parse(a0.doneAt || 0) < 864e5 ? `<div class="bn ok2"><b>✓ Done: ${esc(actTxt(a0))}</b>${esc(fmt(a0.doneAt))}</div>` : a0.status === 'failed' ? `<div class="bn s"><b>Didn't go through: ${esc(actTxt(a0))}</b>${esc(a0.result || '')} - try again or do it in Go High Level.</div>` : '') : ''].join('');
    const okBox = ask && ask.id === it.id ? `<div class="ok"><b>${ask.action === 'move' ? 'Move ' + esc(nm) + ' to ' + esc(ask.stage) : esc(ACT[ask.action]) + ': ' + esc(nm)}?</b><div class="sub">${ask.action === 'won' ? 'Marks it won, stops the follow-ups and moves the card from Estimates to Jobs > Won - Not Booked in Go High Level. Approve the option in Housecall Pro to book the job.' : ask.action === 'lost' ? 'Moves the card to Rejected, marks it lost and stops the follow-ups in Go High Level.' : ask.action === 'move' ? 'Moves the card from ' + esc(it.stage) + ' to ' + esc(ask.stage) + ' in Go High Level. ' + esc(STAGE_WARN(kind, ask.stage)) : 'Stops the follow-up texts and emails for this customer. The card stays where it is.'}</div>${ask.action === 'lost' ? `<select id="rs">${REASONS.map(r => `<option${ask.reason === r ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select>` : ''}<input id="nt" placeholder="Note (optional)" value="${esc(ask.note || '')}"><div class="row"><button class="go" data-go>OK, do it</button><button class="no" data-no>Cancel</button></div></div>` : '';
    const tiles = [it.hcp ? `<a class="tl hcp" href="${esc(it.hcp)}" target="_blank" rel="noopener"><i>🏠</i>Housecall Pro</a>` : '', `<a class="tl inb" href="${esc(inbox)}" target="_blank" rel="noopener"><i>💬</i>${room ? 'HCP chat' : 'HCP inbox'}</a>`, it.ghl ? `<a class="tl ghl" href="${esc(it.ghl)}" target="_blank" rel="noopener"><i>⚡</i>Go High Level</a>` : ''].filter(Boolean).join('');
    const upNext = nx ? `<div class="up ${nx.n.state === 'due' ? 'due' : ''}"><span>${nx.n.state === 'due' ? 'Overdue' : 'Up next'}</span><b>${esc(nx.n.label)}</b><em>${esc(fmt(nx.n.when))}</em></div>` : stp ? `<div class="up stop"><span>Follow-up stopped</span><b>${esc(String(stp.why || '').replace(/\s\d{4}-.*$/, '') || 'stopped')}</b></div>` : '';
    const sec = (id, ic, title, sub, body) => `<details class="sx" data-sec="${id}"${openSec.has(id) ? ' open' : ''}><summary><i>${ic}</i><span class="tt">${title}</span><span class="sb2">${sub}</span><span class="cv">›</span></summary><div class="sxb">${body}</div></details>`;
    const stagesHere = (pipe ? pipe.stages : []).map(s => s.name);
    const actRow = !it.est && !busy && !okBox ? sec('acts', '⚡', 'Actions', (canAct ? 'Won · Lost · ' : '') + 'Move to', `${canAct ? `<div class="acts"><button class="won" data-act="won">✓ Won</button><button class="lost" data-act="lost">✕ Lost</button>${autos.some(a => a.status === 'active' && /^estimates/i.test(a.name)) ? '<button data-act="pause">⏸ Pause</button>' : ''}${it.nudge && !unN(it) ? '<button data-unnudge>✕ Remove nudge</button>' : ''}</div>` : ''}<div class="mv"><span>Move to</span><div class="mvs">${stagesHere.map(s => `<button class="${s === it.stage ? 'here' : ''}" ${s === it.stage ? 'disabled' : `data-move="${esc(s)}"`}>${esc(s)}</button>`).join('')}</div></div>`) : '';
    const cust = [it.phone ? `<div class="kr"><i>📞</i><a href="tel:${esc(it.phone)}">${esc(it.phone)}</a></div>` : '', it.email ? `<div class="kr"><i>✉️</i><a href="mailto:${esc(it.email)}">${esc(it.email)}</a></div>` : '', it.address ? `<div class="kr"><i>📍</i><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(it.address)}" target="_blank" rel="noopener">${esc(it.address)}</a></div>` : '', it.scheduled ? `<div class="kr"><i>📅</i><b>${esc(it.scheduled)}</b></div>` : '', it.source ? `<div class="kr"><i>🔎</i><span>Source: ${esc(it.source)}</span></div>` : ''].join('');
    const myNotes = ACTS.filter(a => a.opp === it.id && a.action === 'note').sort((a, b) => String(b.at).localeCompare(String(a.at)));
    const last = allMsgs[0];
    const msgBody = (it.conv ? `<a class="sm2" href="${esc(it.conv)}" target="_blank" rel="noopener">Full Go High Level conversation ›</a>` : '') + (allMsgs.length ? allMsgs.map(x => { const hcpMsg = x.sys === 'hcp'; const quo = x.sys === 'quo', href = hcpMsg ? inbox : quo ? (x.type === 'Email' ? 'https://outlook.office.com/mail/' : x.link || 'https://my.quo.com/inbox') : (it.conv || it.ghl || ''); return `<a class="msg ${x.dir === 'inbound' ? 'in' : 'out'}" href="${esc(href)}" target="_blank" rel="noopener"><div class="mh"><span>${x.dir === 'inbound' ? '← From them' : '→ ' + (x.sys === 'hcp' && x.who ? esc(x.who.split(' ')[0]) : 'Sent')}${x.src === 'workflow' ? '<span class="au">AUTO</span>' : ''}</span><span class="go ${hcpMsg ? 'h' : 'g'}">${hcpMsg ? 'HCP' : quo ? (x.type === 'Email' ? 'Email' : 'Quo') : 'GHL'} ›</span></div><div class="mt">${esc(x.text)}</div><em>${esc(x.type)} · ${esc(fmt(x.at))}</em></a>`; }).join('') : `<div class="none">No texts or emails ${isHQ() ? 'yet' : 'in Go High Level or the Housecall Pro inbox'}. <a href="${esc(inbox)}" target="_blank" rel="noopener">Open the HCP inbox ›</a></div>`);
    const noteBody = myNotes.map(a => `<div class="myn">${esc(a.note)}<em>${esc(fmt(a.at))}${a.remindOn ? ' · reminder ' + esc(a.remindOn) : ''}${a.status === 'done' ? ' · in ' + SYS() : ''}</em></div>`).join('') + `<div class="nf"><textarea id="nte" placeholder="e.g. She messaged - getting back to me after the holidays">${esc(draftNote.text)}</textarea>
        <div class="rr"><span>Remind me</span><button class="q" data-rq="1">Tomorrow</button><button class="q" data-rq="3">3 days</button><button class="q" data-rq="7">1 week</button><button class="q" data-rq="14">2 weeks</button><input type="date" id="nrd" value="${esc(draftNote.remind)}"></div><div class="rr"><span class="sub" id="nmsg"></span><button class="sv" data-savenote>Save note</button></div></div>`;
    const el = document.createElement('div'); el.innerHTML = `<div class="scrim" data-close></div><aside class="side" role="dialog" aria-label="${esc(nm)}"><button class="x" data-close aria-label="Close">✕</button>
      <div class="hd2"><h3>${esc(nm)}</h3><div class="meta">${it.number ? `<span class="chip">${esc(it.number)}</span>` : ''}<span class="chip stg">${esc(it.stage)}</span>${it.value ? `<span class="chip val">${money(it.value)}</span>` : ''}${it.rebate ? '<span class="rb">REBATE</span>' : ''}${it.stale ? '<span class="sb">STALE</span>' : ''}${d != null ? `<span class="age2">${d ? d + ' days in stage' : 'moved today'}</span>` : ''}</div></div>
      ${isHQ() ? (banners + okBox).replace(/Go High Level/g, 'Homestar HQ') : banners + okBox}
      <div class="tiles">${tiles}</div>
      ${upNext}
      ${actRow}
      ${cust || sum.length ? `<div class="card"><div class="ct">Customer</div>${cust}${sum.length ? `<ul class="sum">${sum.map(z => `<li>${esc(z)}</li>`).join('')}</ul>` : ''}</div>` : ''}
      ${it.est ? estPanel(it) : ''}
      ${it.est ? '' : sec('msgs', '💬', 'Messages', allMsgs.length ? `${allMsgs.length} · last ${esc(fmt(last.at, { weekday: undefined }))} ${last.dir === 'inbound' ? 'from them' : 'sent'}` : 'none', msgBody)}
      ${it.est ? '' : sec('notes', '📝', 'My notes', myNotes.length ? myNotes.length + ' · add a note or reminder' : 'add a note or reminder', noteBody)}
      ${it.est ? '' : sec('auto', '⚙️', 'Automations', autos.length ? (nActive ? nActive + ' active' : stp ? 'stopped' : 'done') + (nx ? ' · next ' + esc(fmt(nx.n.when, { weekday: undefined, hour: undefined, minute: undefined })) : '') : 'none', wf || '<div class="none">Not in any follow-up automation right now.</div>')}
      ${(it.forms || []).length ? sec('form', '🌐', 'Website form', it.forms.length + '', it.forms.map(f => `<div class="note">${esc(fmt(f.at))}\n${esc(f.answers.join('\n'))}</div>`).join('')) : ''}
      ${it.est ? '' : sec('ghln', '🗒️', isHQ() ? 'Notes' : 'Go High Level notes', (it.notes || []).length + '', (it.notes || []).length ? it.notes.map(n => `<div class="note">${esc(fmt(n.at))}\n${esc(n.body)}</div>`).join('') : '<div class="none">No notes.</div>')}
      ${sec('tags', '🏷️', 'Tags', (it.tags || []).length + '', `<div class="tgs">${(it.tags || []).map(t => `<span class="chip">${esc(t)}</span>`).join('') || '<span class="none">none</span>'}</div>`)}
      </aside>`;
    const sc = root.querySelector('.side'); const top = sc ? sc.scrollTop : 0;
    while (el.firstChild) root.appendChild(el.firstChild);
    const ns = root.querySelector('.side'); if (ns && top) ns.scrollTop = top;
  }
  const findIt = (id) => { let it = null; (D ? D.pipelines : []).forEach(p => p.stages.forEach(s => s.items.forEach(x => { if (x.id === id) it = x; }))); return it; };
  function queue(rec) { if (isHQ()) rec = { ...rec, status: 'done', doneAt: rec.at };   // v18: no Go High Level to wait for - hq_pipeline.py files it on the hourly run
    ACTS.push({ ...rec, _id: 'tmp' }); side(); draw();
    return db.collection('pipeactions').add(rec).then(({ id }) => { const t = ACTS.find(x => x._id === 'tmp' && x.at === rec.at && x.opp === rec.opp); if (t) t._id = id; if (!SB || isHQ()) return id; return SB.functions.invoke('ghl-action', { body: { id } }).then(({ error }) => { if (error) { const a = ACTS.find(x => x._id === id); if (a) a.slow = true; side(); } return id; }); }).catch((err) => { ACTS = ACTS.filter(a => a._id !== 'tmp'); alert("Couldn't queue it: " + err.message); side(); draw(); }); }
  function toast(msg, undo) { root.querySelectorAll('.toast').forEach(x => x.remove()); const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-undo>Undo</button>' : ''}`; root.appendChild(t);
    if (undo) t.querySelector('[data-undo]').addEventListener('click', () => { t.remove(); undo(); }); setTimeout(() => t.remove(), 7000); }
  // v14 (Calvin 2026-12-13): drag a card onto another stage (desktop mouse). Grabbing a card drags the card; grabbing empty column space still slides the board.
  let cDrag = null;
  const dropCol = (x, y) => { const el = root.elementFromPoint ? root.elementFromPoint(x, y) : null; return el ? el.closest('.col[data-stage]') : null; };
  root.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button !== 0) return; const op = e.target.closest('.op'); if (!op || e.target.closest('button,a,input,select,textarea,summary,label') || op.closest('.col.nudge')) return;
    const it = findIt(op.dataset.op); if (!it || String(it.id).startsWith('won-') || it.est) return; cDrag = { op, it, x: e.clientX, y: e.clientY, id: e.pointerId, on: false, ghost: null, over: null, cols: op.closest('.cols') }; e.stopImmediatePropagation(); }, true);
  root.addEventListener('pointermove', (e) => { if (!cDrag) return; const dx = e.clientX - cDrag.x, dy = e.clientY - cDrag.y;
    if (!cDrag.on) { if (Math.hypot(dx, dy) < 6) return; cDrag.on = true; pDragMoved = true; const g = cDrag.op.cloneNode(true); g.classList.add('ghost'); root.appendChild(g); cDrag.ghost = g; cDrag.op.classList.add('dragging'); cDrag.cols.style.scrollSnapType = 'none'; cDrag.cols.style.userSelect = 'none'; try { root.host.setPointerCapture && cDrag.op.setPointerCapture(cDrag.id); } catch (_) {} }
    cDrag.ghost.style.left = (e.clientX - 40) + 'px'; cDrag.ghost.style.top = (e.clientY - 20) + 'px';
    const r = cDrag.cols.getBoundingClientRect(); if (e.clientX > r.right - 60) cDrag.cols.scrollLeft += 18; else if (e.clientX < r.left + 60) cDrag.cols.scrollLeft -= 18;
    const c = dropCol(e.clientX, e.clientY); if (c !== cDrag.over) { if (cDrag.over) cDrag.over.classList.remove('dropok'); cDrag.over = c && c.dataset.stage !== cDrag.it.stage ? c : null; if (cDrag.over) cDrag.over.classList.add('dropok'); }
    e.stopImmediatePropagation(); }, true);
  const cDragEnd = (e) => { if (!cDrag) return; const d = cDrag; cDrag = null; if (d.ghost) d.ghost.remove(); d.op.classList.remove('dragging'); d.cols.style.userSelect = ''; setTimeout(() => { d.cols.style.scrollSnapType = ''; }, 60); if (d.over) d.over.classList.remove('dropok');
    if (!d.on) return; e.stopImmediatePropagation(); const stage = d.over && d.over.dataset.stage; if (!stage || stage === d.it.stage) return; dropTo(d.it, stage); };
  root.addEventListener('pointerup', cDragEnd, true); root.addEventListener('pointercancel', (e) => { if (cDrag) { e.clientX = -1; cDragEnd(e); } }, true);
  function dropTo(it, stage) { const kind = key((D.pipelines.find(p => p.stages.some(s => s.items.includes(it)))) || {}); const nm = String(it.name || '').replace(/\s*-\s*(Estimate|Job|Lead)?\s*#?\d[\w-]*$/i, '') || it.contact;
    if ((kind === 'estimates' || kind === 'leads') && (stage === 'Approved' || stage === 'Rejected' || stage === 'Lost')) { openId = it.id; ask = { id: it.id, action: stage === 'Approved' ? 'won' : 'lost', reason: REASONS[0] }; draftNote = { text: '', remind: '' }; side(); return; }
    const from = it.stage, rec = { opp: it.id, contact: it.contactId || '', name: it.name, action: 'move', reason: '', note: '', at: new Date().toISOString(), by: BY, status: 'pending', stage, from };
    queue(rec); toast(`Moved ${nm} to ${stage}`, () => queue({ ...rec, at: new Date().toISOString(), stage: from, from: stage })); }
  // v12 (Calvin 2026-12-07): grab the stage columns with the mouse and drag sideways (desktop); a drag never opens a card
  let pDrag = null, pDragMoved = false;
  root.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button !== 0) return; const c = e.target.closest('.cols'); if (!c || e.target.closest('button,a,input,select,textarea,summary,label')) return; pDrag = { c, x: e.clientX, l: c.scrollLeft, id: e.pointerId }; pDragMoved = false; });
  root.addEventListener('pointermove', (e) => { if (!pDrag) return; const dx = e.clientX - pDrag.x; if (!pDragMoved && Math.abs(dx) < 6) return; if (!pDragMoved) { pDragMoved = true; const c = pDrag.c; c.style.scrollSnapType = 'none'; c.style.cursor = 'grabbing'; c.style.userSelect = 'none'; try { c.setPointerCapture(pDrag.id); } catch (_) {} } pDrag.c.scrollLeft = pDrag.l - dx; });
  const pDragEnd = () => { if (!pDrag) return; const c = pDrag.c; pDrag = null; c.style.cursor = ''; c.style.userSelect = ''; setTimeout(() => { c.style.scrollSnapType = ''; }, 60); };
  root.addEventListener('pointerup', pDragEnd); root.addEventListener('pointercancel', pDragEnd);
  root.addEventListener('click', (e) => { if (pDragMoved) { pDragMoved = false; e.stopPropagation(); e.preventDefault(); } }, true);
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) { openId = null; ask = null; side(); return; }
    const rq = e.target.closest('[data-rq]'); if (rq) { const t = root.getElementById('nte'); draftNote = { text: t ? t.value : '', remind: addDays(+rq.dataset.rq) }; const d = root.getElementById('nrd'); if (d) d.value = draftNote.remind; return; }
    const sn = e.target.closest('[data-savenote]'); if (sn) { const it = findIt(openId); const t = root.getElementById('nte'), d = root.getElementById('nrd'), msg = root.getElementById('nmsg'); const text = t ? t.value.trim() : '', remindOn = d ? d.value : '';
      if (!text) { if (msg) msg.textContent = 'Type a note first.'; return; } sn.disabled = true; const at = new Date().toISOString(); const nm = String(it.name || '').replace(/\s*-\s*(Estimate|Job|Lead)?\s*#?\d[\w-]*$/i, '') || it.contact;
      const rec = { opp: it.id, contact: it.contactId || '', name: it.name, action: 'note', note: text, remindOn, at, by: BY, status: isHQ() ? 'done' : 'pending' };
      (async () => { try { const { id } = await db.collection('pipeactions').add(rec);
        if (remindOn) { const cid = 'pipe-' + it.id, cur = await CD.doc('cards/' + cid).get(); const m = { at, from: 'calvin', text: text + ' (reminder ' + remindOn + ')' };
          if (cur.exists) { const c = cur.data(); await CD.doc('cards/' + cid).update({ remindOn, column: 'waiting', nextStep: 'Reconnect with ' + nm.split(' ')[0], summary: text, updated: at, msgs: [...(c.msgs || []), m].slice(-30) }); }
          else await CD.doc('cards/' + cid).set({ title: 'Follow up: ' + nm, job: it.name, customer: nm, summary: text, detail: 'From your note on the Pipeline (' + it.stage + ').', nextStep: 'Reconnect with ' + nm.split(' ')[0], remindOn, column: 'waiting', source: 'pipeline', link: '#/pipeline', priority: 'normal', needsClaude: false, created: at, updated: at, msgs: [m] }); }
        if (SB && !isHQ()) SB.functions.invoke('ghl-action', { body: { id } }).catch(() => {});
        draftNote = { text: '', remind: '' }; side(); const m2 = root.getElementById('nmsg'); if (m2) m2.textContent = remindOn ? 'Saved. Reminder on your board for ' + remindOn + '.' : 'Saved.';
      } catch (err) { sn.disabled = false; if (msg) msg.textContent = "Couldn't save: " + err.message; } })(); return; }
    const mv = e.target.closest('[data-move]'); if (mv) { ask = { id: openId, action: 'move', stage: mv.dataset.move }; side(); const s2 = root.querySelector('.side'); if (s2) s2.scrollTop = 0; return; }
    const un = e.target.closest('[data-unnudge]'); if (un) { const it = findIt(openId); if (it) { un.disabled = true; db.collection('pipeactions').add({ opp: it.id, contact: it.contactId || '', name: it.name, action: 'unnudge', was: it.nudge, at: new Date().toISOString(), by: BY, status: 'done' }).catch(() => { un.disabled = false; }); } return; }
    const es = e.target.closest('[data-estst]'); if (es) { const it = findIt(openId); if (!it || !it.leadId || !SB) return; es.disabled = true; const st0 = es.dataset.estst, msg = root.getElementById('estmsg'), spam = st0 === 'spam' || st0 === 'notspam', st = st0 === 'notspam' ? 'new' : st0, mt = it.est.web ? it.est.meta : (it.est || {});
      const patch = { status: st, ...(spam ? { meta: { ...mt, spam: { ...(mt.spam || { why: 'Marked by hand' }), ok: st0 === 'spam', checked_by: BY, checked_at: new Date().toISOString() } } } : {}) };
      SB.from('crm_leads').update(patch).eq('id', it.leadId).then(({ error }) => { if (error) { es.disabled = false; if (msg) msg.textContent = "Couldn't save: " + error.message; return; }
        if (st === 'lost') { openId = null; toast('Marked lost: ' + it.contact); } if (st0 === 'spam') { openId = null; toast('Spam. Reminders stopped: ' + it.contact); } if (st0 === 'notspam') { toast('Real lead: ' + it.contact + '. Greeting and reminders start now.'); SB.functions.invoke('wf-run', { body: { action: 'tick' } }).catch(() => {}); } loadEst.sig = ''; loadEst(); }); return; }
    const ac = e.target.closest('[data-act]'); if (ac) { ask = { id: openId, action: ac.dataset.act, reason: REASONS[0] }; side(); return; }
    if (e.target.closest('[data-no]')) { ask = null; side(); return; }
    if (e.target.closest('[data-go]') && ask) { const it = findIt(ask.id); const rs = root.getElementById('rs'), nt = root.getElementById('nt');
      const rec = { opp: it.id, contact: it.contactId || '', name: it.name, action: ask.action, reason: ask.action === 'lost' ? (rs ? rs.value : '') : '', note: nt ? nt.value.trim() : '', at: new Date().toISOString(), by: BY, status: 'pending', ...(ask.action === 'move' ? { stage: ask.stage, from: it.stage } : {}) };
      ask = null; queue(rec); return; }
    const cx = e.target.closest('[data-cancel]'); if (cx) { e.preventDefault(); if (cx.dataset.cancel !== 'tmp') db.doc('pipeactions/' + cx.dataset.cancel).update({ status: 'cancelled' }).catch(() => {}); return; }
    const o = e.target.closest('[data-op]'); if (o) { openId = o.dataset.op; ask = null; draftNote = { text: '', remind: '' }; side(); } });
  root.addEventListener('toggle', (e) => { const dd = e.target; if (dd && dd.dataset && dd.dataset.sec) { if (dd.open) openSec.add(dd.dataset.sec); else openSec.delete(dd.dataset.sec); } }, true);
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openId) { openId = null; ask = null; side(); } });
  app.addEventListener('click', (e) => { const so = e.target.closest('[data-spamop]'); if (so) { e.preventDefault(); e.stopPropagation(); openId = so.dataset.spamop; ask = null; side(); return; } const b = e.target.closest('[data-p]'); if (b) { sel = b.dataset.p; q = ''; try { localStorage.setItem('hb-pipe', sel); } catch (x) {} draw(); } });
  app.addEventListener('input', (e) => { if (e.target.id === 'q') { q = e.target.value; const pos = e.target.selectionStart; draw(); const qi = root.getElementById('q'); if (qi) { qi.focus(); qi.setSelectionRange(pos, pos); } } });
  root.addEventListener('input', (e) => { if (e.target.id === 'nte') draftNote.text = e.target.value; if (e.target.id === 'nrd') draftNote.remind = e.target.value; });
  app.addEventListener('click', (e) => { if (e.target.id === 'so') { staleOnly = !staleOnly; draw(); } });
  app.addEventListener('change', (e) => { if (e.target.id === 'he') { hideEmpty = e.target.checked; try { localStorage.setItem('hb-pipe-hide', hideEmpty ? '1' : '0'); } catch (x) {} draw(); } });
  const off = db.doc('board/pipelines').onSnapshot((s) => { loaded = true; D = s.exists ? s.data() : null; draw(); if (openId) side(); }, () => { loaded = true; draw(); });
  root.addEventListener('toggle', (e) => { if (e.target.classList && e.target.classList.contains('ck')) chkOpen = e.target.open; }, true);
  const off5 = db.doc('board/pipelines_hq').onSnapshot((s) => { const d = s.exists ? s.data() : null; CHK = d && d.check || null; draw(); }, () => {});
  loadEst(); const estT = setInterval(loadEst, 60000);
  const off4 = db.doc('board/hcp_msgs').onSnapshot((s) => { HCPM = s.exists ? s.data() : null; if (openId && !ask) side(); }, () => {});
  window.hqHcpPlan = () => { const ids = new Set(); (D ? D.pipelines : []).forEach(p => p.stages.forEach(s => s.items.forEach(x => { if (x.hcpCus) ids.add(x.hcpCus); })));
    const need = {}; ids.forEach(c => { const m = HCPM && HCPM.msgs && HCPM.msgs[c]; need[c.replace('cus_', '')] = Array.isArray(m) ? (m.length ? m.map(x => x.at).sort().pop() : (HCPM.at || '')) : ''; });
    window.name = 'HQPLAN:' + JSON.stringify({ need }); return Object.keys(need).length + ' customers planned'; };
  window.hqHcpIngest = async () => { if (!String(window.name).startsWith('HQHCP:')) return 'nothing to ingest'; let x; try { x = JSON.parse(window.name.slice(6)); } catch (e) { window.name = ''; return 'bad data'; }
    window.name = ''; const cur = (await db.doc('board/hcp_msgs').get()).data() || { msgs: {} }; let n = 0;
    for (const [c, m] of Object.entries(x.msgs || {})) if (/^cus_[0-9a-f]{32}$/.test(c) && Array.isArray(m)) { cur.msgs[c] = m.slice(-12).map(v => ({ at: String(v.at || ''), dir: v.dir === 'inbound' ? 'inbound' : 'outbound', who: String(v.who || '').slice(0, 40), type: v.type === 'File' ? 'File' : 'Text', text: String(v.text || '').slice(0, 200) })); n++; }
    cur.at = x.at || new Date().toISOString(); await db.doc('board/hcp_msgs').set(cur);
    let r = 0; if (x.rooms && Object.keys(x.rooms).length) { const cr = (await db.doc('board/hcp_rooms').get()).data() || { org: x.org, rooms: {} }; for (const [c, u] of Object.entries(x.rooms)) if (/^cus_[0-9a-f]{32}$/.test(c) && /^usr_[0-9a-f]{32}$/.test(u) && cr.rooms[c] !== u) { cr.rooms[c] = u; r++; } if (x.org && /^[0-9a-f-]{36}$/.test(x.org)) cr.org = x.org; if (r) await db.doc('board/hcp_rooms').set(cr); }
    let sc = 'none', vs = 0;
    if (x.sched && Array.isArray(x.sched.items)) { await db.doc('board/schedule').set({ at: x.at || new Date().toISOString(), from: x.sched.from, to: x.sched.to, pros: x.sched.pros || {}, items: x.sched.items.slice(0, 500) }); sc = x.sched.items.length;
      const byRef = {}; x.sched.items.forEach(i => { if (/^(job|est)/.test(i.ref)) (byRef[i.ref] = byRef[i.ref] || []).push(i); });
      for (const c of [...new Set(x.sched.items.map(i => i.cus).filter(v => /^cus_[0-9a-f]{32}$/.test(v)))]) { const sn = await db.doc('customers/' + c).get(); if (!sn.exists) continue; const d = sn.data(); let ch = false;
        const visits = (d.visits || []).map(v => { if (!v || !v.uuid || !['scheduled', 'future'].includes(v.status) || !byRef[v.uuid]) return v; const it = byRef[v.uuid].slice().sort((a, b) => String(a.start).localeCompare(String(b.start)))[0]; if (!it.start) return v;
          const nd = ptDate(it.start), nt = it.anytime ? 'Anytime' : ptTime(it.start) + '-' + ptTime(it.end || it.start); if (v.date === nd && v.time === nt) return v; ch = true; return { ...v, date: nd, time: nt, hcpSync: new Date().toISOString(), prevWhen: (v.date || '') + ' ' + (v.time || '') }; });
        if (ch) { await db.doc('customers/' + c).update({ visits }); vs++; } } }
    return `ingested texts for ${n} customers, ${r} new room links, schedule ${sc} items, ${vs} customer visit times updated`; };
  window.hqPipeIngest = async () => { if (!String(window.name).startsWith('HQPIPE:')) return 'nothing to ingest'; let x; try { x = JSON.parse(window.name.slice(7)); } catch (e) { window.name = ''; return 'bad data'; } window.name = '';
    if (!x || !x.at || !['est', 'jobs', 'leads'].every(k => x[k] && (x[k].ok === false || Array.isArray(x[k].rows)))) return 'bad data';
    let cust = x.cust && x.cust.ok && Array.isArray(x.cust.rows) && x.cust.rows.length ? x.cust : null; if (!cust) { const old = await db.doc('board/pipe_feed').get(); cust = (old.exists && old.data().cust) || null; }   // v25: customer list for the lead count; a failed read keeps the last good one
    await db.doc('board/pipe_feed').set({ at: String(x.at), est: x.est, jobs: x.jobs, leads: x.leads, ...(cust ? { cust } : {}) }); return 'saved: ' + ['est', 'jobs', 'leads'].map(k => k + ' ' + (x[k].ok ? x[k].rows.length : 'failed')).join(', '); };
  // v23 2026-12-25: the Google owner-reviews read (Tools/google_owner_reviews.js) arrives through revfeed.html (kept in this browser for a few minutes) and is saved as board/review_feed for Tools/hq_reviews.py. Only plain, size-checked fields are kept.
  // v24 (round 6): a read is only accepted when it carries the one-time number this page made for the run - a link someone else opens in this browser cannot plant a read
  window.hqReviewsToken = () => { const a = new Uint32Array(3); crypto.getRandomValues(a); const t = [...a].map(n => String(n % 10000).padStart(4, '0')).join('-'); try { localStorage.setItem('hq_revtok', t + '|' + Date.now()); } catch (e) { return 'could not make a number (browser storage is off)'; } return t; };
  window.hqReviewsIngest = async () => { let raw = '', at = 0, tok = ''; try { tok = localStorage.getItem('hq_revtok') || ''; localStorage.removeItem('hq_revtok'); raw = localStorage.getItem('hq_revfeed') || ''; at = Number(localStorage.getItem('hq_revfeed_at') || 0); localStorage.removeItem('hq_revfeed'); localStorage.removeItem('hq_revfeed_at'); } catch (e) {}   // left there by revfeed.html, minutes ago at most
    if (!raw.startsWith('HQREV:') || !(Date.now() - at < 15 * 60000)) return 'nothing to ingest'; let x; try { x = JSON.parse(raw.slice(6)); } catch (e) { return 'bad data'; }
    const [tk, tkAt] = tok.split('|'), dig = (v) => String(v || '').replace(/\D/g, ''); if (!tk || dig(tk).length !== 12 || !(Date.now() - Number(tkAt) < 20 * 60000) || !x || dig(x.token) !== dig(tk)) return 'refused: this read does not carry the number HQ made for this run - start again with window.hqReviewsToken()';
    const str = (v, n) => typeof v === 'string' && v.length <= n;
    if (!x || typeof x !== 'object' || !str(x.at, 40) || isNaN(Date.parse(x.at))) return 'bad data';
    if (x.error) { await db.doc('board/review_feed').set({ at: x.at, error: (typeof x.error === 'string' ? x.error : 'the read failed').slice(0, 200) }); return 'saved the error: ' + String(x.error).slice(0, 80); }
    if (!Array.isArray(x.rows) || !x.rows.length || x.rows.length > 200 || !x.rows.every(r => str(r, 300)) || !Array.isArray(x.todo) || x.todo.length > 200) return 'bad data';
    if (!Array.isArray(x.cut) || x.cut.length > 200 || !x.cut.every(c => str(c, 20))) return 'bad data';
    const todo = []; for (const t of x.todo) { if (!t || !str(t.id, 20) || !str(t.name, 200) || !Array.isArray(t.text) || t.text.length > 40 || !t.text.every(q => str(q, 900))) return 'bad data';
      todo.push({ id: t.id, name: t.name, stars: [1, 2, 3, 4, 5].includes(t.stars) ? t.stars : null, when: str(t.when, 60) ? t.when : '', rating_only: t.rating_only === true, text: t.text }); }
    await db.doc('board/review_feed').set({ v: 2, at: x.at, account: str(x.account, 200) ? x.account : '', n: x.rows.length, business_ok: x.business_ok === true, unreadable: Number(x.unreadable) || 0, cut: x.cut, rows: x.rows, todo });
    return 'saved: ' + x.rows.length + ' reviews, ' + todo.length + ' waiting for a reply'; };
  const off2 = db.doc('board/hcp_rooms').onSnapshot((s) => { ROOMS = s.exists ? s.data() : null; if (openId) side(); }, () => {});
  const off3 = db.collection('pipeactions').onSnapshot((snap) => { ACTS = snap.docs.map(d => ({ ...d.data(), _id: d.id })); draw(); if (openId && !ask) side(); }, () => {});
  return () => { clearInterval(estT); [off, off2, off3, off4, off5].forEach(f => { try { f && f(); } catch (e) {} }); delete window.hqHcpPlan; delete window.hqReviewsToken; delete window.hqPipeIngest; delete window.hqHcpIngest; delete window.hqReviewsIngest; root.innerHTML = ''; };
}
