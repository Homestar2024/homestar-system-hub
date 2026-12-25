// Homestar HQ - workflow rules (v1 2026-12-24, Calvin). No screen, no network, no database: the same file drives the
// builder page (what you can add, plain-language summaries, the preview) and the server that runs the workflows.
// A workflow = { triggers:[{type, when:[conditions]}], steps:[...], settings:{...} }.

export const FIELDS = [   // what a condition can look at
  ['tag', 'Tag', 'has'], ['source', 'Lead source', 'is'], ['dept', 'Department', 'is', ['Installation', 'Service', 'Maintenance']], ['stage', 'Pipeline stage', 'is'], ['pipeline', 'Pipeline', 'is', ['Leads', 'Estimates', 'Jobs']],
  ['amount', 'Estimate or job amount ($)', 'over'], ['job_type', 'Job type or service', 'contains'], ['city', 'City', 'is'], ['has_email', 'Has an email address', 'yes', ['yes', 'no']], ['has_mobile', 'Has a mobile number', 'yes', ['yes', 'no']],
  ['replied', 'Customer has replied since this started', 'yes', ['yes', 'no']], ['open_now', 'Inside business hours right now', 'yes', ['yes', 'no']], ['existing', 'Already a Housecall Pro customer', 'yes', ['yes', 'no']], ['message', 'Their message', 'contains'],
  ['weekday', 'Day of the week', 'is', ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']], ['month', 'Month', 'is', ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']] ];
export const OPS = [['is', 'is'], ['not', 'is not'], ['has', 'includes'], ['hasnt', 'does not include'], ['contains', 'contains'], ['over', 'is more than'], ['under', 'is less than'], ['empty', 'is empty'], ['filled', 'is filled in']];
const YESNO = ['has_email', 'has_mobile', 'replied', 'open_now', 'existing'];

export const TRIGGERS = [   // [type, name, group, short words for the list, own fields]
  ['lead_new', 'New lead comes in', 'Leads', 'a new lead comes in', [['source', 'Where from', 'select', ['Anywhere', 'Website form', 'Online estimator', 'Online booking', 'Phone call', 'Typed in by hand']]]],
  ['form', 'Contact form is sent', 'Leads', 'the website contact form is sent', []],
  ['booking', 'Online booking is made', 'Leads', 'someone books online', []],
  ['estimate_sent', 'Estimate is sent', 'Estimates', 'an estimate is sent', []],
  ['estimate_won', 'Estimate is approved', 'Estimates', 'an estimate is approved', []],
  ['estimate_lost', 'Estimate is declined or lost', 'Estimates', 'an estimate is declined or lost', []],
  ['job_scheduled', 'Job is scheduled', 'Jobs', 'a job is scheduled', []],
  ['job_finished', 'Job is finished', 'Jobs', 'a job is finished', []],
  ['invoice_sent', 'Invoice is sent', 'Jobs', 'an invoice is sent', []],
  ['stage', 'Card moves to a stage', 'Pipeline', 'a card moves to', [['pipeline', 'Pipeline', 'select', ['Leads', 'Estimates', 'Jobs']], ['stage', 'Stage', 'text']]],
  ['tag_added', 'Tag is added', 'Tags', 'this tag is added:', [['tag', 'Tag', 'text']]],
  ['tag_removed', 'Tag is removed', 'Tags', 'this tag is removed:', [['tag', 'Tag', 'text']]],
  ['replied', 'Customer replies', 'Messages', 'the customer replies', [['channel', 'By', 'select', ['Text or email', 'Text', 'Email']]]],
  ['missed_call', 'Call is missed', 'Messages', 'a call is missed', []],
  ['review', 'Google review is left', 'Reviews', 'they leave a Google review', []],
  ['date', 'A date comes up', 'Dates', 'a date comes up:', [['days', 'Days', 'number'], ['side', 'Before or after', 'select', ['after', 'before']], ['of', 'Date', 'select', ['install date', 'last maintenance', 'estimate sent date', 'job date']]]],
  ['sign_due', 'Lawn sign is due for pickup', 'Dates', 'a lawn sign is due for pickup', []],
  ['manual', 'Added by hand', 'By hand', 'you add someone by hand', []] ];

export const STEPS = [   // [type, name, group, icon, hint]
  ['text', 'Send a text', 'Messages', '💬', 'Text to the customer. Files go as a link.'],
  ['email', 'Send an email', 'Messages', '✉️', 'Email to the customer, with PDFs or links.'],
  ['alert', 'Alert the team', 'Messages', '🔔', 'Tell Calvin or Jacob by phone notification, text or email.'],
  ['call', 'Call reminder', 'Messages', '☎️', 'Puts a call on the board and pings the phone.'],
  ['wait', 'Wait', 'Timing', '⏱️', 'A set time, until they reply, or until a date.'],
  ['if', 'If / else', 'Logic', '🔀', 'Different steps for different people.'],
  ['goto', 'Jump to a step', 'Logic', '↪️', 'Carry on from another step.'],
  ['split', 'Split test', 'Logic', '🎲', 'Send some people down path A and the rest down path B.'],
  ['end', 'End here', 'Logic', '🏁', 'Stops the workflow for this person.'],
  ['tag_add', 'Add a tag', 'Customer', '🏷️', ''], ['tag_remove', 'Remove a tag', 'Customer', '🏷️', ''],
  ['note', 'Add a note', 'Customer', '📝', 'Saved on the customer.'],
  ['hcp_customer', 'Create the Housecall Pro customer', 'Customer', '🏠', 'New people only. Contact details and their message go in the notes.'],
  ['lead', 'Create a lead card', 'Pipeline', '📇', ''], ['stage', 'Move the card', 'Pipeline', '📌', 'To another pipeline stage.'],
  ['card', 'Add a board card', 'Pipeline', '🗂️', 'A to-do on the Homestar Board.'],
  ['start', 'Start another workflow', 'Workflows', '▶️', ''], ['stop', 'Stop other workflows', 'Workflows', '⏹️', 'Takes the person out of them.'],
  ['webhook', 'Send to another app', 'Workflows', '🌐', 'Posts the details to a web address.'] ];

export const MERGE = [['first_name', 'First name'], ['last_name', 'Last name'], ['phone', 'Phone'], ['email', 'Email'], ['address', 'Address'], ['city', 'City'], ['estimate_no', 'Estimate number'], ['job_no', 'Job number'], ['amount', 'Amount'], ['system', 'System type'], ['lead_source', 'Lead source'], ['lead_message', 'Their message'], ['review_link', 'Google review link'], ['book_link', 'Booking link']];
export const DEFAULTS = { window: { on: true, days: [1, 2, 3, 4, 5], from: '08:00', to: '16:00' }, stopOnReply: true, reentry: true, perJob: true, fromEmail: 'calvin@homestarhvac.ca', fromName: 'Calvin - Homestar HVAC' };
export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

let seq = 0; export const newId = () => 's' + Date.now().toString(36) + (seq++).toString(36);
export const trig = (t) => TRIGGERS.find(x => x[0] === t) || [t, t, '', t, []];
export const stepType = (t) => STEPS.find(x => x[0] === t) || [t, t, '', '•', ''];
export function blankStep(type) { const s = { id: newId(), type };
  if (type === 'text') s.body = ''; if (type === 'email') Object.assign(s, { subject: '', body: '' });
  if (type === 'alert') Object.assign(s, { who: ['Calvin'], by: ['Phone notification'], body: '' }); if (type === 'call') Object.assign(s, { who: ['Calvin'], body: 'Call {first_name} {last_name} {phone}' });
  if (type === 'wait') Object.assign(s, { mode: 'time', n: 2, unit: 'days' });
  if (type === 'if') Object.assign(s, { branches: [{ id: newId(), name: 'Yes', match: 'all', when: [{ f: 'tag', op: 'has', v: '' }], steps: [] }], other: [] });
  if (type === 'split') Object.assign(s, { pct: 50, branches: [{ id: newId(), name: 'A', steps: [] }], other: [] });
  if (type === 'stage') Object.assign(s, { pipeline: 'Estimates', stage: '' }); if (type === 'stop') s.flows = []; return s; }

// ---------- plain words ----------
const plural = (n, u) => `${n} ${n === 1 ? u.replace(/s$/, '') : u}`;
export function condText(c) { const f = FIELDS.find(x => x[0] === c.f) || [c.f, c.f];
  if (YESNO.includes(c.f)) { const y = c.v !== 'no'; return { has_email: y ? 'has an email address' : 'has no email address', has_mobile: y ? 'has a mobile number' : 'has no mobile number', replied: y ? 'has replied' : 'has not replied', open_now: y ? 'inside business hours' : 'outside business hours', existing: y ? 'already a Housecall Pro customer' : 'new to Housecall Pro' }[c.f]; }
  const op = (OPS.find(o => o[0] === c.op) || ['', c.op])[1]; return `${f[1]} ${op}${['empty', 'filled'].includes(c.op) ? '' : ' ' + (c.f === 'amount' ? '$' + c.v : '"' + (c.v || '…') + '"')}`; }
export function trigText(t) { const T = trig(t.type); let s = T[3];
  if (t.type === 'lead_new' && t.source && t.source !== 'Anywhere') s = 'a new lead comes in from: ' + t.source.toLowerCase();
  if (t.type === 'stage') s += ` ${t.pipeline || 'Leads'} > ${t.stage || '…'}`; if (t.type === 'tag_added' || t.type === 'tag_removed') s += ' ' + (t.tag || '…');
  if (t.type === 'date') s += ` ${t.days || 0} days ${t.side || 'after'} the ${t.of || 'install date'}`; if (t.type === 'replied' && t.channel && t.channel !== 'Text or email') s += ' by ' + t.channel.toLowerCase();
  if ((t.when || []).length) s += ', only if ' + t.when.map(condText).join(' and '); return s; }
export const whenText = (d) => (d.triggers || []).length ? d.triggers.map(trigText).join(', or ') : 'no trigger yet';
export function waitText(s) { if (s.mode === 'reply') return `Wait for a reply, up to ${plural(+s.n || 0, s.unit)}`; if (s.mode === 'date') return `Wait until ${+s.n || 0} days ${s.side || 'after'} the ${s.of || 'job date'}`;
  if (s.mode === 'hours') return 'Wait for business hours'; return 'Wait ' + plural(+s.n || 0, s.unit); }
export function stepText(s, flowName) { const cut = (t, n = 90) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
  switch (s.type) { case 'text': return s.name || 'Text'; case 'email': return s.name || ('Email: ' + (s.subject || 'no subject yet')); case 'alert': return s.name || `Alert ${(s.who || []).join(' + ') || '…'}`; case 'call': return s.name || `Call reminder to ${(s.who || []).join(' + ')}`;
    case 'wait': return waitText(s); case 'if': return s.name || 'If / else'; case 'split': return `Split test ${s.pct}/${100 - s.pct}`; case 'goto': return 'Jump to another step'; case 'end': return 'End here';
    case 'tag_add': return `Add tag ${s.tag || '…'}`; case 'tag_remove': return `Remove tag ${s.tag || '…'}`; case 'note': return 'Note: ' + cut(s.body, 50); case 'hcp_customer': return 'Create the customer in Housecall Pro'; case 'lead': return 'Create a lead card in Leads > ' + (s.stage || 'New Lead');
    case 'stage': return `Move the card to ${s.pipeline} > ${s.stage || '…'}`; case 'card': return 'Board card: ' + cut(s.title, 50); case 'start': return 'Start: ' + ((flowName && flowName(s.flow)) || '…'); case 'stop': return 'Stop: ' + ((s.flows || []).map(f => (flowName && flowName(f)) || f).join(', ') || '…'); case 'webhook': return 'Send to ' + (s.url || '…'); }
  return stepType(s.type)[1]; }
export function walk(steps, fn, depth = 0) { (steps || []).forEach((s, i) => { fn(s, i, steps, depth); (s.branches || []).forEach(b => walk(b.steps, fn, depth + 1)); if (s.other) walk(s.other, fn, depth + 1); }); }
const MS = { minutes: 6e4, hours: 36e5, days: 864e5, weeks: 6048e5, months: 2592e6 };
export const waitMs = (s) => (+s.n || 0) * (MS[s.unit] || 0);
export function spanDays(steps) { let t = 0; for (const s of steps || []) { if (s.type === 'wait' && s.mode !== 'hours' && s.mode !== 'date') t += waitMs(s); if (s.branches) t += Math.max(...s.branches.map(b => spanDays(b.steps) * 864e5), spanDays(s.other) * 864e5); } return t / 864e5; }
export function counts(d) { const c = { text: 0, email: 0, steps: 0 }; walk(d.steps, s => { c.steps++; if (c[s.type] != null && s.type !== 'steps') c[s.type]++; }); return c; }

// ---------- checks before a workflow can be switched on ----------
export function problems(d, name) { const p = []; const ids = new Set(); walk(d.steps, s => ids.add(s.id));
  if (!String(name || '').trim()) p.push('Give it a name.'); if (!(d.triggers || []).length) p.push('Add at least one trigger.');
  (d.triggers || []).forEach(t => { if (/^tag_/.test(t.type) && !String(t.tag || '').trim()) p.push('A tag trigger has no tag.'); if (t.type === 'stage' && !t.stage) p.push('A stage trigger has no stage.'); });
  if (!(d.steps || []).length) p.push('Add at least one step.');
  const known = new Set(MERGE.map(m => m[0]));
  walk(d.steps, s => { const n = stepText(s); if (['text', 'email', 'alert', 'note'].includes(s.type) && !String(s.body || '').trim()) p.push(`"${n}" has no message.`); if (s.type === 'email' && !String(s.subject || '').trim()) p.push(`"${n}" has no subject.`);
    if (s.type === 'text' && String(s.body || '').length > 1500) p.push(`"${n}" is too long for a text (1,500 max).`); if (s.type === 'wait' && ['time', 'reply'].includes(s.mode) && !(+s.n > 0)) p.push('A wait step has no length.');
    if ((s.type === 'tag_add' || s.type === 'tag_remove') && !s.tag) p.push('A tag step has no tag.'); if (s.type === 'stage' && !s.stage) p.push('A move step has no stage.'); if (s.type === 'goto' && !ids.has(s.to)) p.push('A jump step points nowhere.');
    if (s.type === 'stop' && !(s.flows || []).length) p.push('A stop step has no workflow picked.'); if (s.type === 'start' && !s.flow) p.push('A start step has no workflow picked.'); if (s.type === 'webhook' && !/^https:\/\//.test(s.url || '')) p.push('A web address step needs an https address.');
    (s.files || []).forEach(f => { if (!/^https?:\/\//.test(f.url || '')) p.push(`"${n}" has an attachment with a bad link.`); });
    const left = String((s.subject || '') + ' ' + (s.body || '')).replace(/\{([a-z_]+)\}/g, (_, k) => { if (!known.has(k)) p.push(`"${n}" uses {${k}}, which doesn't exist.`); return ''; });
    if (/[{}\[\]]/.test(left.replace(/\[[^\[\]]*\]\([^()]*\)/g, '')) && ['text', 'email'].includes(s.type)) p.push(`"${n}" has a { } or [ ] left over - a fill-in is mistyped (they are lower case with underscores, like {first_name}).`); });
  return [...new Set(p)]; }

// ---------- clock: B.C. is UTC-7 all year ----------
const OFF = -7 * 36e5; const loc = (ms) => new Date(ms + OFF); const hm = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
// days Homestar is closed: B.C. statutory holidays + Boxing Day. Nothing goes to a customer on them unless a workflow turns this off (window.holidays = false).
const nth = (y, mo, wd, n) => { const f = new Date(Date.UTC(y, mo, 1)).getUTCDay(); return 1 + (wd - f + 7) % 7 + (n - 1) * 7; };
function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30, e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - c % 4) % 7, f = d + e - 7 * Math.floor((a + 11 * d + 22 * e) / 451) + 114; return Date.UTC(y, Math.floor(f / 31) - 1, f % 31 + 1); }
export function holiday(ms) { const d = loc(ms), y = d.getUTCFullYear(), k = d.getUTCMonth() * 100 + d.getUTCDate(); const L = { 1: "New Year's Day", [100 + nth(y, 1, 1, 3)]: 'Family Day', [400 + 24 - (new Date(Date.UTC(y, 4, 24)).getUTCDay() + 6) % 7]: 'Victoria Day', 601: 'Canada Day', [700 + nth(y, 7, 1, 1)]: 'B.C. Day', [800 + nth(y, 8, 1, 1)]: 'Labour Day', 830: 'Truth and Reconciliation', [900 + nth(y, 9, 1, 2)]: 'Thanksgiving', 1011: 'Remembrance Day', 1125: 'Christmas Day', 1126: 'Boxing Day' };
  const g = new Date(easter(y) - 2 * 864e5); L[g.getUTCMonth() * 100 + g.getUTCDate()] = 'Good Friday'; return L[k] || ''; }
export function inWindow(ms, w) { if (!w || !w.on) return true; if (w.holidays !== false && holiday(ms)) return false; const d = loc(ms), m = d.getUTCHours() * 60 + d.getUTCMinutes(); return (w.days || []).includes(d.getUTCDay()) && m >= hm(w.from) && m < hm(w.to); }
export function nextOpen(ms, w) { if (inWindow(ms, w) || !(w.days || []).length || hm(w.to) <= hm(w.from)) return ms; const d = loc(ms), start = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - OFF;
  for (let i = 0; i < 15; i++) { const day = start + i * 864e5, open = day + hm(w.from) * 6e4; if ((w.days).includes(loc(day + 36e5).getUTCDay()) && open >= ms && !(w.holidays !== false && holiday(open))) return open; } return ms; }

// ---------- running ----------
export function fill(t, p) { return String(t || '').replace(/\{([a-z_]+)\}/g, (m, k) => { const v = p[k]; return v == null ? (MERGE.some(x => x[0] === k) ? '' : m) : String(v); })   /* a fill-in HQ does not know ({firstname}) stays as typed, so the message is held instead of going out as 'Hi ,' */.replace(/ +([,.!?])/g, '$1').replace(/Hi,/g, 'Hi there,'); }
export function test(c, p, now) { let v = p[c.f]; const want = String(c.v ?? '').trim().toLowerCase();
  if (c.f === 'open_now') v = inWindow(now, { ...DEFAULTS.window, on: true }) ? 'yes' : 'no'; else if (c.f === 'has_email') v = p.email ? 'yes' : 'no'; else if (c.f === 'has_mobile') v = p.phone ? 'yes' : 'no'; else if (c.f === 'weekday') v = FIELDS.find(f => f[0] === 'weekday')[3][(loc(now).getUTCDay() + 6) % 7]; else if (c.f === 'month') v = FIELDS.find(f => f[0] === 'month')[3][loc(now).getUTCMonth()];
  if (YESNO.includes(c.f)) return (v === true || v === 'yes' ? 'yes' : 'no') === (want || 'yes');
  const list = (c.f === 'tag' ? (p.tags || []) : [v]).map(x => String(x ?? '').toLowerCase());
  switch (c.op) { case 'is': case 'has': return list.includes(want); case 'not': case 'hasnt': return !list.includes(want); case 'contains': return list.some(x => x.includes(want)); case 'over': return +v > +c.v; case 'under': return v != null && v !== '' && +v < +c.v; case 'empty': return !list.some(Boolean); case 'filled': return list.some(Boolean); } return false; }
export const testAll = (cs, p, now, any) => !(cs || []).length || (any ? cs.some(c => test(c, p, now)) : cs.every(c => test(c, p, now)));
// does this event start this workflow?
export function matches(d, ev, p, now) { return (d.triggers || []).some(t => { if (t.type !== ev.type) return false; if (t.type === 'lead_new' && t.source && t.source !== 'Anywhere' && t.source !== ev.source) return false; if (/^tag_/.test(t.type) && String(t.tag).toLowerCase() !== String(ev.tag).toLowerCase()) return false;
  if (t.type === 'stage' && (t.pipeline !== ev.pipeline || String(t.stage).toLowerCase() !== String(ev.stage).toLowerCase())) return false; if (t.type === 'replied' && t.channel && t.channel !== 'Text or email' && t.channel !== ev.channel) return false; if (t.type === 'date' && (+t.days !== +ev.days || t.side !== ev.side || t.of !== ev.of)) return false; return testAll(t.when, p, now); }); }
function flat(d) { const m = new Map(); const go = (steps, after) => { (steps || []).forEach((s, i) => { const nx = steps[i + 1] ? steps[i + 1].id : after; m.set(s.id, { s, next: nx }); (s.branches || []).forEach(b => go(b.steps, nx)); if (s.other) go(s.other, nx); }); }; go(d.steps, null); return m; }
const SEND = ['text', 'email'];
// Moves one person forward as far as they can go at `now`. run = {at, until, waiting, started}. Returns {run, out:[effects]}.
export function advance(d, run, p, now, rnd = Math.random) { const F = flat(d), S = { ...DEFAULTS, ...(d.settings || {}) }, out = []; const r = { ...run }; if (r.status && r.status !== 'active') return { run: r, out, p };
  r.status = 'active'; if (r.at === undefined) r.at = d.steps && d.steps[0] ? d.steps[0].id : null; let hops = 0;
  while (r.at) { if (++hops > 200) { r.status = 'failed'; r.why = 'loops without a wait'; return { run: r, out, p }; } const n = F.get(r.at); if (!n) { r.status = 'failed'; r.why = 'step was deleted'; return { run: r, out, p }; } const s = n.s; let nx = n.next;
    if (s.type === 'wait') { if (r.waiting !== s.id) { r.waiting = s.id; const base = s.mode === 'date' ? Date.parse(p[{ 'job date': 'job_date', 'install date': 'install_date', 'estimate sent date': 'estimate_date', 'last maintenance': 'maint_date' }[s.of || 'job date']] || '') + (s.side === 'before' ? -1 : 1) * (+s.n || 0) * 864e5 : s.mode === 'hours' ? nextOpen(now, { ...S.window, on: true }) : now + waitMs(s); r.until = isNaN(base) ? now : base; } if (now < r.until) return { run: r, out, p }; r.waiting = null; r.until = null; }
    else if (s.type === 'if' || s.type === 'split') { const b = s.type === 'split' ? (rnd() * 100 < s.pct ? s.branches[0] : null) : s.branches.find(x => testAll(x.when, p, now, x.match === 'any')); const L = b ? b.steps : s.other; if (L && L[0]) nx = L[0].id; }
    else if (s.type === 'goto') nx = s.to; else if (s.type === 'end') { r.at = null; break; }
    else { if (s.type === 'tag_add' || s.type === 'tag_remove') { const T = (p.tags || []).filter(x => String(x).toLowerCase() !== String(s.tag).toLowerCase()); p = { ...p, tags: s.type === 'tag_add' ? [...T, s.tag] : T }; } if (s.type === 'stage') p = { ...p, stage: s.stage, pipeline: s.pipeline };
      if (SEND.includes(s.type) && !inWindow(now, S.window)) { r.until = nextOpen(now, S.window); r.hold = s.id; return { run: r, out, p }; } r.until = null; r.hold = null; out.push({ step: s.id, type: s.type, at: now, ...s, id: undefined, ...(s.body != null ? { body: fill(s.body, p) } : {}), ...(s.subject != null ? { subject: fill(s.subject, p) } : {}), files: s.files || [] }); }
    r.at = nx || null; }
  if (!r.at) { r.status = 'done'; r.until = null; } return { run: r, out, p }; }
export function onReply(d, run, now) { const S = { ...DEFAULTS, ...(d.settings || {}) }; if (run.status !== 'active') return run; if (S.stopOnReply) return { ...run, status: 'stopped', why: 'customer replied', until: null }; const n = flat(d).get(run.at); if (n && n.s.type === 'wait' && n.s.mode === 'reply' && run.waiting === n.s.id) return { ...run, waiting: null, until: null, at: n.next || null, status: n.next ? 'active' : 'done' }; return run; }
// What would go out if it started now and nobody replied - for the preview in the builder.
export function preview(d, p, start) { let run = {}, now = start, all = []; for (let i = 0; i < 400; i++) { const x = advance(d, run, p, now, () => 0); all.push(...x.out); run = x.run; if (run.status !== 'active' || !run.until) break; now = run.until; } return { out: all, run }; }
