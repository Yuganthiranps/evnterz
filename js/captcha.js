/* Cloudflare Turnstile bot check for login, sign-up, Google sign-in and password reset.
   Paste the Turnstile *site key* below (it is public, not a secret). Leave null to switch the check off.
   The matching *secret key* goes only into Supabase → Authentication → Attack Protection. */
window.TURNSTILE_SITE_KEY = null;

let tsLoad = null, tsId = null, tsWait = null;
function loadTurnstile() {
  if (!tsLoad) tsLoad = new Promise((ok, no) => {
    window.onTurnstileLoad = ok;
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onTurnstileLoad&render=explicit';
    s.async = true;
    s.onerror = () => { tsLoad = null; no(new Error('Could not load the security check. Please refresh the page.')); };
    document.head.appendChild(s);
  });
  return tsLoad;
}
/* Returns a fresh one-time token, or undefined when the check is switched off. */
async function captchaToken() {
  if (!window.TURNSTILE_SITE_KEY || typeof live === 'undefined' || !live) return undefined;
  await loadTurnstile();
  let box = document.getElementById('tsBox');
  if (!box) { box = document.createElement('div'); box.id = 'tsBox'; document.body.appendChild(box); }
  return new Promise((ok, no) => {
    const timer = setTimeout(() => { tsWait = null; no(new Error('The security check took too long. Please try again.')); }, 60000);
    tsWait = { ok: t => { clearTimeout(timer); tsWait = null; ok(t); }, no: e => { clearTimeout(timer); tsWait = null; no(e); } };
    if (tsId === null) {
      tsId = turnstile.render(box, {
        sitekey: window.TURNSTILE_SITE_KEY,
        appearance: 'interaction-only',
        execution: 'execute',
        callback: t => tsWait && tsWait.ok(t),
        'error-callback': () => tsWait && tsWait.no(new Error('Security check failed. Please try again.')),
      });
    } else turnstile.reset(tsId);
    turnstile.execute(tsId);
  });
}
