// Homestar HQ - phone notifications (Calvin 2026-11-29; v2 same day: step-by-step diagnostics to the 'push' function logs, works when
// permission was already allowed in phone settings, blocked state shows how to fix it, callback-style requestPermission, timeouts).
const b64u = (s) => { const p = '='.repeat((4 - s.length % 4) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const withTimeout = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(what + ' timed out')), ms))]);
const askPermission = () => new Promise((res) => { let done = false; const fin = (v) => { if (!done) { done = true; res(v); } };
  try { const r = Notification.requestPermission(fin); if (r && r.then) r.then(fin, () => fin(Notification.permission)); } catch (e) { fin(Notification.permission); }
  setTimeout(() => fin(Notification.permission), 20000); });
export async function initPush(sb) {
  const env = { ua: navigator.userAgent.slice(0, 160), standalone: matchMedia('(display-mode: standalone)').matches, sw: 'serviceWorker' in navigator, pm: 'PushManager' in window, nt: 'Notification' in window };
  const diag = (step, extra) => { try { sb.functions.invoke('push', { body: { diag: { step, ...env, perm: window.Notification ? Notification.permission : 'n/a', ...(extra || {}) } } }).catch(() => {}); } catch (e) {} };
  if (!env.sw || !env.pm || !env.nt) { if (/^#\/board/.test(location.hash || '#/board')) diag('unsupported'); return; }
  let reg; try { reg = await navigator.serviceWorker.register('./sw.js', { scope: './' }); await withTimeout(navigator.serviceWorker.ready, 15000, 'service worker'); } catch (e) { diag('sw-register-failed', { err: String(e && e.message || e).slice(0, 200) }); return; }
  const save = async (sub) => { const { data } = await sb.auth.getUser(); const u = data && data.user; if (!u) return 'signed out'; const j = sub.toJSON();
    const { error } = await sb.from('push_subs').upsert({ user_id: u.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, ua: navigator.userAgent.slice(0, 200) }, { onConflict: 'endpoint' }); return error ? 'save: ' + error.message : 'ok'; };
  const enable = async () => {
    diag('tap');
    let perm = Notification.permission; if (perm !== 'granted') perm = await askPermission();
    diag('permission', { result: perm }); if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'no answer to the permission prompt';
    const { data, error } = await sb.functions.invoke('push', { body: { key: true } }); if (error || !data || !data.key) { diag('key-failed', { err: String(error && error.message || 'no key') }); return 'could not get the server key'; }
    let sub;
    try { sub = await reg.pushManager.getSubscription(); if (!sub) sub = await withTimeout(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(data.key) }), 20000, 'subscribe'); }
    catch (e) { diag('subscribe-failed', { err: String(e && (e.name + ': ' + e.message) || e).slice(0, 200) }); return 'the phone refused the subscription (' + (e && e.name || 'error') + ')'; }
    const r = await save(sub); diag('saved', { result: r }); if (r !== 'ok') return r;
    await sb.functions.invoke('push', { body: { test: true, title: 'Homestar HQ notifications are on', body: 'Problems from your scheduled checks will show up here.' } });
    return 'ok'; };
  window.hqPush = { enable, test: () => sb.functions.invoke('push', { body: { test: true } }) };
  let card = null;
  const hide = () => { if (card) { card.remove(); card = null; } };
  const show = async () => {
    const { data } = await sb.auth.getSession(); if (!data || !data.session) return hide();
    const sub = await reg.pushManager.getSubscription().catch(() => null);
    if (Notification.permission === 'granted' && sub) { if (lsGet('hq-push-synced') !== sub.endpoint) { if (await save(sub) === 'ok') lsSet('hq-push-synced', sub.endpoint); } return hide(); }
    if (!/^#\/board/.test(location.hash || '#/board') || lsGet('hq-push-later') === new Date().toDateString()) return hide();
    if (card) return;
    const blocked = Notification.permission === 'denied';
    card = document.createElement('div');
    card.setAttribute('style', 'position:fixed;left:12px;right:12px;bottom:calc(88px + env(safe-area-inset-bottom));z-index:9999;max-width:420px;margin:0 auto;background:#1048D0;color:#fff;border-radius:14px;padding:14px 14px 12px;box-shadow:0 10px 30px rgba(0,0,0,.3);font:500 14px/1.35 Lato,system-ui,sans-serif');
    card.innerHTML = '<div style="font-weight:800;font-size:15px;margin-bottom:4px">🔔 Turn on phone notifications</div><div data-txt style="opacity:.92">' + (blocked ? 'Notifications are blocked for Homestar HQ. Long-press the Homestar HQ icon → App info → Notifications → Allow, then reopen HQ and tap Turn on.' : 'Get Homestar HQ alerts on this phone when something needs you.') + '</div><div style="display:flex;gap:8px;margin-top:10px"><button data-on style="flex:1;font:inherit;font-weight:800;border:0;border-radius:10px;padding:10px;background:#fff;color:#1048D0">Turn on</button><button data-later style="font:inherit;border:1px solid rgba(255,255,255,.5);border-radius:10px;padding:10px 14px;background:none;color:#fff">Not now</button></div><div data-msg style="margin-top:6px;font-size:12.5px"></div>';
    card.querySelector('[data-later]').onclick = () => { lsSet('hq-push-later', new Date().toDateString()); hide(); };
    card.querySelector('[data-on]').onclick = async (ev) => { const b = ev.target; b.disabled = true; b.textContent = 'Turning on…'; const r = await enable().catch(e => { diag('error', { err: String(e && e.message || e).slice(0, 200) }); return e.message; });
      if (r === 'ok') { card.querySelector('[data-msg]').textContent = 'Done - a test notification is on its way.'; setTimeout(hide, 3000); }
      else { b.disabled = false; b.textContent = 'Try again'; card.querySelector('[data-msg]').textContent = r === 'denied' ? 'Blocked by the phone. Long-press the Homestar HQ icon → App info → Notifications → Allow, then tap Try again.' : "Couldn't turn on: " + r + '. Claude can see what happened.'; } };
    document.body.appendChild(card); diag('card-shown'); };
  sb.auth.onAuthStateChange(() => { setTimeout(show, 500); });
  window.addEventListener('hashchange', show);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) show(); });
  setTimeout(show, 1500);
}
