// auth-code: Evnterz's own email login / sign-up codes.
// POST ?action=send   {email, purpose:'login'|'signup', name?, captcha?}  -> emails a 6-digit code from no-reply@intecalic.in via Resend
// POST ?action=verify {email, code, name?}                               -> checks the code, creates/confirms the user, returns a one-time token_hash
// The browser then calls supabase.auth.verifyOtp({ token_hash, type: 'email' }) to get a normal Supabase session.
// Secrets used: RESEND_API_KEY (already set), SUPABASE_SERVICE_ROLE_KEY (built in), TURNSTILE_SECRET (optional bot check).
import { createClient } from "npm:@supabase/supabase-js@2";

const SITE = "https://evnterz.intecalic.in";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const fail = (error: string, status = 400) => json({ error }, status);

const env = Deno.env.toObject();
const URL_ = env.SUPABASE_URL!;
const SERVICE = env.SUPABASE_SERVICE_ROLE_KEY!;
const admin = createClient(URL_, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });
const RESEND = ["RESEND_API_KEY", "RESEND_KEY", "RESEND_TOKEN", "RESEND_API_TOKEN", "RESEND"].map((k) => env[k]?.trim()).find(Boolean);
const FROM = env.MAIL_FROM || "Evnterz <no-reply@intecalic.in>";

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 254;
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

async function sha(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
const hashCode = (email: string, code: string) => sha(`${SERVICE.slice(-32)}:${email}:${code}`);
function newCode() {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return String(a[0] % 1000000).padStart(6, "0");
}
function eq(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

async function findUser(email: string) {
  const { data } = await admin.rpc("auth_user_by_email", { p_email: email });
  return (data && data[0]) as { id: string; confirmed: boolean } | undefined;
}

async function captchaOk(token: string | undefined, ip: string) {
  const secret = env.TURNSTILE_SECRET?.trim();
  if (!secret) return true; // bot check not switched on
  if (!token) return false;
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: new URLSearchParams({ secret, response: token, remoteip: ip }),
  });
  const j = await r.json().catch(() => ({}));
  return !!j.success;
}

function codeEmail(code: string, purpose: string, name?: string) {
  const hi = name ? `Hi ${esc(name.split(" ")[0])},` : "Hi there,";
  const what = purpose === "signup" ? "finish creating your Evnterz account" : "log in to Evnterz";
  const subject = `${code} is your Evnterz ${purpose === "signup" ? "verification" : "login"} code`;
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${subject}</title></head>
<body style="margin:0;padding:0;background:#f6f3ff;font-family:Figtree,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f1633">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">Your code is ${code}. It expires in 10 minutes.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f3ff;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">
<tr><td style="padding:0 4px 18px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td><img src="${SITE}/icon-192.png" width="40" height="40" alt="" style="display:block;border-radius:10px"></td>
<td style="padding-left:10px;font-size:22px;font-weight:800;letter-spacing:-.02em">evnterz<div style="font-size:12px;font-weight:500;color:#6b6280;letter-spacing:0">by Intecalic Groups</div></td>
</tr></table></td></tr>
<tr><td style="background:#ffffff;border:1px solid #ece8f6;border-radius:20px;padding:32px 28px">
<p style="margin:0 0 10px;font-size:16px;color:#4b4366">${hi}</p>
<p style="margin:0 0 20px;font-size:16px;line-height:1.6;color:#4b4366">Use this code to ${what}:</p>
<div style="margin:0 0 20px;padding:18px 0;background:#f6f3ff;border:1px dashed #c4b5fd;border-radius:16px;text-align:center;font-size:36px;font-weight:800;letter-spacing:10px;color:#5b21b6">${code}</div>
<p style="margin:0 0 6px;font-size:14px;line-height:1.6;color:#6b6280">The code expires in <b>10 minutes</b> and works once.</p>
<p style="margin:0;font-size:14px;line-height:1.6;color:#6b6280">Didn't ask for this? You can ignore this email. Never share this code with anyone, including people who say they're from Evnterz.</p>
</td></tr>
<tr><td style="padding:18px 8px 0;font-size:12px;line-height:1.6;color:#8a82a0;text-align:center">Evnterz · <a href="${SITE}" style="color:#7c3aed;text-decoration:none">evnterz.intecalic.in</a> · Intecalic Groups, Pallavaram, Chennai 600043</td></tr>
</table></td></tr></table></body></html>`;
  const text = `${hi}\n\nYour Evnterz code is ${code}. Use it to ${what}.\nIt expires in 10 minutes and works once.\n\nDidn't ask for this? Ignore this email.\n\nEvnterz · ${SITE}`;
  return { subject, html, text };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return fail("Use POST.", 405);
  const action = new URL(req.url).searchParams.get("action");
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  let body: Record<string, any> = {};
  try { body = await req.json(); } catch { /* empty */ }
  const email = String(body.email || "").trim().toLowerCase();
  if (!emailOk(email)) return fail("Please enter a valid email address.");

  if (action === "send") {
    if (!RESEND) return fail("Email sending isn't set up yet. Please try again later.", 503);
    const purpose = body.purpose === "signup" ? "signup" : "login";
    const name = String(body.name || "").trim().slice(0, 80) || null;
    if (!(await captchaOk(body.captcha, ip))) return fail("The security check didn't go through. Please refresh and try again.", 403);

    const since = new Date(Date.now() - 3600_000).toISOString();
    const { data: recent } = await admin.from("email_codes").select("created_at").eq("email", email).gte("created_at", since).order("created_at", { ascending: false });
    if (recent && recent.length >= 5) return fail("Too many codes requested for this email. Please wait an hour and try again.", 429);
    if (recent && recent[0] && Date.now() - new Date(recent[0].created_at).getTime() < 45_000) return fail("Please wait a minute before asking for another code.", 429);
    const { count: ipCount } = await admin.from("email_codes").select("id", { count: "exact", head: true }).eq("ip", ip).gte("created_at", since);
    if ((ipCount ?? 0) >= 20) return fail("Too many requests from your network. Please try again later.", 429);

    const user = await findUser(email);
    if (purpose === "login" && !user) return fail("We couldn't find an account with that email. Create one on the sign-up page.", 404);

    const code = newCode();
    await admin.from("email_codes").update({ used_at: new Date().toISOString() }).eq("email", email).is("used_at", null);
    const { error: insErr } = await admin.from("email_codes").insert({ email, code_hash: await hashCode(email, code), purpose, full_name: name, ip });
    if (insErr) return fail("Couldn't create a code. Please try again.", 500);

    const m = codeEmail(code, purpose, name || undefined);
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [email], subject: m.subject, html: m.html, text: m.text, reply_to: "intecalic@gmail.com" }),
    });
    if (!r.ok) {
      const t = await r.text();
      console.error("resend", r.status, t);
      return fail(r.status === 429 ? "We're sending a lot of emails right now. Please try again in a few minutes." : "We couldn't send the email just now. Please try again in a few minutes.", 502);
    }
    return json({ ok: true, existing: !!user });
  }

  if (action === "verify") {
    const code = String(body.code || "").replace(/\D/g, "");
    if (code.length !== 6) return fail("Enter the 6-digit code.");
    const { data: row } = await admin.from("email_codes").select("*").eq("email", email).is("used_at", null)
      .gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (!row) return fail("That code has expired. Ask for a new one.", 400);
    if (row.attempts >= 5) {
      await admin.from("email_codes").update({ used_at: new Date().toISOString() }).eq("id", row.id);
      return fail("Too many wrong tries. Ask for a new code.", 429);
    }
    if (!eq(row.code_hash, await hashCode(email, code))) {
      await admin.from("email_codes").update({ attempts: row.attempts + 1 }).eq("id", row.id);
      return fail("That code is wrong. Check it and try again.", 400);
    }
    await admin.from("email_codes").update({ used_at: new Date().toISOString() }).eq("id", row.id);

    const name = String(body.name || row.full_name || "").trim().slice(0, 80);
    let user = await findUser(email);
    let isNew = false;
    if (!user) {
      const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: name ? { full_name: name } : {} });
      if (error || !data.user) return fail("Couldn't create your account. Please try again.", 500);
      user = { id: data.user.id, confirmed: true };
      isNew = true;
    } else if (!user.confirmed) {
      await admin.auth.admin.updateUserById(user.id, { email_confirm: true, ...(name ? { user_metadata: { full_name: name } } : {}) });
      isNew = true;
    }
    const { data: link, error: le } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    const token_hash = link?.properties?.hashed_token;
    if (le || !token_hash) return fail("Verified, but we couldn't log you in. Please try once more.", 500);
    return json({ ok: true, token_hash, new_user: isNew });
  }

  return fail("Unknown action.", 404);
});
