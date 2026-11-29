// Homestar HQ - phone notifications (Calvin 2026-11-29). Registers sw.js, shows a 'Turn on phone notifications' card on the Board until this
// phone is subscribed, saves the subscription in push_subs (own rows only) and sends a first test through the Edge Function 'push'.
const b64u = (s) => { const p = '='.repeat((4 - s.length % 4) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
export async function initPush(sb) {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
  let reg; try { reg = await navigator.serviceWorker.register('./sw.js', { scope: './' }); } catch (e) { return; }
  const save = async (sub) => { const { data } = await sb.auth.getUser(); const u = data && data.user; if (!u) return 'signed out'; const j = sub.toJSON();
    const { error } = await sb.from('push_subs').upsert({ user_id: u.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, ua: navigator.userAgent.slice(0, 200) }, { onConflict: 'endpoint' }); return error ? error.message : 'ok'; };
  const enable = async () => {
    const perm = await Notification.requestPermission(); if (perm !== 'granted') return 'denied';
    const { data, error } = await sb.functions.invoke('push', { body: { key: true } }); if (error || !data || !data.key) return 'no key';
    let sub = await reg.pushManager.getSubscription(); if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(data.key) });
    const r = await save(sub); if (r !== 'ok') return r;
    await sb.functions.invoke('push', { body: { test: true, title: 'Homestar HQ notifications are on', body: 'Problems from your scheduled checks will show up here.' } });
    return 'ok'; };
  window.hqPush = { enable, test: () => sb.functions.invoke('push', { body: { test: true } }) };
  let card = null;
  const hide = () => { if (card) { card.remove(); card = null; } };
  const show = async () => {
    const { data } = await sb.auth.getSession(); if (!data || !data.session) return hide();
    const sub = await reg.pushManager.getSubscription();
    if (Notification.permission === 'granted' && sub) { if (lsGet('hq-push-synced') !== sub.endpoint) { if (await save(sub) === 'ok') lsSet('hq-push-synced', sub.endpoint); } return hide(); }
    if (Notification.permission === 'denied' || !/^#\/board/.test(location.hash || '#/board') || lsGet('hq-push-later') === new Date().toDateString()) return hide();
    if (card) return;
    card = document.createElement('div');
    card.setAttribute('style', 'position:fixed;left:12px;right:12px;bottom:calc(88px + env(safe-area-inset-bottom));z-index:9999;max-width:420px;margin:0 auto;background:#1048D0;color:#fff;border-radius:14px;padding:14px 14px 12px;box-shadow:0 10px 30px rgba(0,0,0,.3);font:500 14px/1.35 Lato,system-ui,sans-serif');
    card.innerHTML = '<div style="font-weight:800;font-size:15px;margin-bottom:4px">🔔 Turn on phone notifications</div><div style="opacity:.9">Get Homestar HQ alerts on this phone when something needs you.</div><div style="display:flex;gap:8px;margin-top:10px"><button data-on style="flex:1;font:inherit;font-weight:800;border:0;border-radius:10px;padding:10px;background:#fff;color:#1048D0">Turn on</button><button data-later style="font:inherit;border:1px solid rgba(255,255,255,.5);border-radius:10px;padding:10px 14px;background:none;color:#fff">Not now</button></div><div data-msg style="margin-top:6px;font-size:12.5px"></div>';
    card.querySelector('[data-later]').onclick = () => { lsSet('hq-push-later', new Date().toDateString()); hide(); };
    card.querySelector('[data-on]').onclick = async (ev) => { ev.target.disabled = true; ev.target.textContent = 'Turning on…'; const r = await enable().catch(e => e.message);
      if (r === 'ok') { card.querySelector('[data-msg]').textContent = 'Done - a test notification is on its way.'; setTimeout(hide, 2500); }
      else { ev.target.disabled = false; ev.target.textContent = 'Turn on'; card.querySelector('[data-msg]').textContent = r === 'denied' ? 'Notifications are blocked for this app - allow them in the phone settings, then try again.' : 'Could not turn on: ' + r; } };
    document.body.appendChild(card); };
  sb.auth.onAuthStateChange(() => { setTimeout(show, 500); });
  window.addEventListener('hashchange', show);
  setTimeout(show, 1500);
}
