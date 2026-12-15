// send-email: sends the queued emails in public.email_outbox (welcome, event submitted/approved/rejected, host reminder/open, hackathons).
// Called by the database (x-mailer-secret header, value kept in Vault) or by an admin from the dashboard.
// Sending needs the RESEND_API_KEY secret; until it is set, emails stay queued and nothing is lost.
import { createClient } from "npm:@supabase/supabase-js@2";

const SITE = "https://evnterz.intecalic.in";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-mailer-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const when = (d?: string) => d ? new Date(d).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) + " IST" : "";

function layout(pre: string, heading: string, body: string, cta: string, href: string, foot: string) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(heading)}</title></head>
<body style="margin:0;padding:0;background:#f6f3ff;font-family:Figtree,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f1633">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(pre)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f3ff;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td style="padding:0 4px 18px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td><img src="${SITE}/icon-192.png" width="40" height="40" alt="" style="display:block;border-radius:10px"></td>
<td style="padding-left:10px;font-size:22px;font-weight:800;letter-spacing:-.02em">evnterz<div style="font-size:12px;font-weight:500;color:#6b6280;letter-spacing:0">by Intecalic Groups</div></td>
</tr></table></td></tr>
<tr><td style="background:#ffffff;border:1px solid #ece8f6;border-radius:20px;padding:34px 30px">
<h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;letter-spacing:-.02em">${esc(heading)}</h1>
${body}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:24px"><tr><td style="border-radius:999px;background:#7c3aed">
<a href="${href}" style="display:inline-block;padding:14px 30px;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px">${esc(cta)}</a>
</td></tr></table>
</td></tr>
<tr><td style="padding:18px 8px 0;font-size:12px;line-height:1.6;color:#8a82a0;text-align:center">${foot}<br>Evnterz · <a href="${SITE}" style="color:#7c3aed;text-decoration:none">evnterz.intecalic.in</a> · © 2026 Intecalic Groups</td></tr>
</table></td></tr></table></body></html>`;
}
const p = (t: string) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.6;color:#4b4366">${t}</p>`;

function render(kind: string, d: Record<string, any>) {
  const ev = d.event_id ? `${SITE}/e/${d.event_id}` : SITE;
  switch (kind) {
    case "welcome":
      return {
        subject: `Howdy, ${d.name || "friend"}! Welcome to the Evnterz family 💜`,
        html: layout("You're in. We saved you a seat.", `Howdy, ${d.name || "friend"}! 👋`,
          p("We're so glad you're here. Really.") +
          p("Evnterz started with a simple feeling: the best moments in life happen <b>together</b>. The concert where a stranger sings every word with you. The run where the crowd pushes you past the finish line. The workshop where you leave with a new skill and a new friend.") +
          p("Now you're part of that story. Your account is verified, and a whole city of moments is waiting for you.") +
          `<div style="margin:6px 0 16px;padding:18px 20px;background:#f6f3ff;border-radius:16px">
<div style="font-size:15px;font-weight:700;color:#1f1633;margin-bottom:8px">Here's how to begin:</div>
<div style="font-size:15px;line-height:1.9;color:#4b4366">🎟️ Pick your city and find something that makes your heart race<br>📱 Book in a tap. Your QR pass lives right on your phone<br>✨ Have an idea? Host your own event and bring people together</div></div>` +
          p("Whatever you're looking for (music, movement, laughter or your people), we hope you find it here.") +
          `<p style="margin:0;font-size:16px;line-height:1.6;color:#1f1633">With love,<br><b>Team Evnterz</b> · Intecalic Groups</p>`,
          "Find my first event", SITE, "You're getting this because you just joined Evnterz. Welcome home."),
      };
    case "event_submitted":
      return {
        subject: `We received "${d.title}"`,
        html: layout("Your event is in review.", "Thanks! Your event is in review",
          p(`We received <b>${esc(d.title)}</b>. Our team checks every event before it goes public, usually within 24 hours. We'll email you as soon as it's approved.`) +
          p("Until then only you and our admins can see it. You can still edit it from My events."),
          "View your event", ev, "You're getting this because you created an event on Evnterz."),
      };
    case "event_approved":
      return {
        subject: `"${d.title}" is live on Evnterz ✅`,
        html: layout("Your event is approved and open for booking.", "Your event is approved!",
          p(`Great news: <b>${esc(d.title)}</b>${d.city ? " in " + esc(d.city) : ""}${d.starts_at ? " on " + esc(when(d.starts_at)) : ""} is now live on Evnterz and open for bookings.`) +
          p("Share your event link to start filling seats."),
          "Open your event", ev, "You're getting this because you host this event on Evnterz."),
      };
    case "event_rejected":
      return {
        subject: `Changes needed for "${d.title}"`,
        html: layout("Your event needs a few changes before it can go live.", "Your event needs a few changes",
          p(`We couldn't approve <b>${esc(d.title)}</b> yet.`) +
          (d.note ? `<div style="margin:0 0 14px;padding:14px 16px;background:#f6f3ff;border-radius:12px;font-size:15px;line-height:1.6;color:#1f1633"><b>Reason:</b> ${esc(d.note)}</div>` : "") +
          p("Edit the event and save it, and it goes back to our team for review automatically."),
          "Edit your event", ev, "You're getting this because you host this event on Evnterz."),
      };
    case "host_reminder":
      return {
        subject: "You're on the list: hosting opens 1 Jan 2027 🎉",
        html: layout("We'll email you the moment event posting opens.", "You're on the host list! 🎤",
          p("Thanks for wanting to host on Evnterz. We're in <b>beta</b> right now, and event posting opens for everyone on:") +
          `<div style="margin:4px 0 18px;padding:18px;background:linear-gradient(135deg,#7c3aed,#a855f7);border-radius:16px;text-align:center;color:#ffffff">
<div style="font-size:12px;letter-spacing:.14em;text-transform:uppercase;opacity:.85">Event posting opens</div>
<div style="font-size:30px;font-weight:800;letter-spacing:-.01em;margin-top:4px">01 · JAN · 2027</div></div>` +
          p("We'll email you that morning so you can post your first concert, run, workshop or meetup straight away.") +
          p("Until then, have a look around: book events near you and see how hosts set up theirs."),
          "Explore events", SITE, "You're getting this because you asked to be reminded when hosting opens on Evnterz."),
      };
    case "host_open":
      return {
        subject: "Hosting is open on Evnterz: post your first event 🚀",
        html: layout("Event posting is now open for everyone.", "It's here: you can host on Evnterz! 🚀",
          p("Happy New Year! As promised, <b>event posting is now open</b>.") +
          p("Create your event in a few minutes: add a poster, date, venue and tickets, and our team reviews it, usually within 24 hours. Once it's approved, share the link and watch the seats fill.") +
          p("Concerts, runs, workshops, meetups: we can't wait to see what you bring to your city."),
          "Create my event", `${SITE}/#host`, "You're getting this because you asked to be reminded when hosting opens on Evnterz."),
      };
    case "organiser_approved":
      return {
        subject: "You're an approved hackathon organiser on Evnterz ✅",
        html: layout("You can now post hackathons on Evnterz.", `Welcome aboard, ${d.name || "organiser"}! 🧑‍💻`,
          p(`Your application${d.college ? " for <b>" + esc(d.college) + "</b>" : ""} is <b>approved</b>. You can now post hackathons on Evnterz, even before public event posting opens on 1 January 2027.`) +
          p("Add your themes, prizes, team size and deadlines. Students register as teams, and you can shortlist them from your dashboard."),
          "Post a hackathon", `${SITE}/hackathons`, "You're getting this because you applied to be a hackathon organiser on Evnterz."),
      };
    case "organiser_rejected":
      return {
        subject: "About your hackathon organiser application",
        html: layout("We couldn't approve your application yet.", "We couldn't approve your application yet",
          p(`Thanks for applying, ${esc(d.name || "there")}. We weren't able to approve your hackathon organiser application this time.`) +
          (d.note ? `<div style="margin:0 0 14px;padding:14px 16px;background:#f6f3ff;border-radius:12px;font-size:15px;line-height:1.6;color:#1f1633"><b>Reason:</b> ${esc(d.note)}</div>` : "") +
          p("You can update your details and apply again from the Hackathons page."),
          "Update my application", `${SITE}/hackathons`, "You're getting this because you applied to be a hackathon organiser on Evnterz."),
      };
    case "hackathon_registered":
      return {
        subject: `Team "${d.team}" is registered for ${d.title} 🚀`,
        html: layout("Your team registration is confirmed.", "Your team is in! 🚀",
          p(`Hi ${esc(d.name || "there")}, team <b>${esc(d.team)}</b> (${esc(d.size)} ${d.size == 1 ? "member" : "members"}) is registered for <b>${esc(d.title)}</b>${d.starts_at ? " on " + esc(when(d.starts_at)) : ""}.`) +
          p("The organisers will review registrations and may shortlist teams. You can see your status and edit your team on the event page."),
          "View hackathon", ev, "You're getting this because you registered a team on Evnterz."),
      };
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // who is calling: the database (secret header) or a signed-in admin
  let ok = false;
  const secret = req.headers.get("x-mailer-secret");
  if (secret) { const { data } = await admin.rpc("mailer_secret_ok", { s: secret }); ok = data === true; }
  if (!ok) {
    const auth = req.headers.get("Authorization");
    if (auth) {
      const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
      const { data } = await userClient.rpc("is_admin");
      ok = data === true;
    }
  }
  if (!ok) return json({ error: "Not allowed" }, 401);

  const { data: rows, error } = await admin.from("email_outbox").select("*").eq("status", "pending").order("created_at").limit(25);
  if (error) return json({ error: error.message }, 500);
  const env = Deno.env.toObject();
  const keyName = ["RESEND_API_KEY", "RESEND_KEY", "RESEND_TOKEN", "RESEND_API_TOKEN", "RESEND"].find((k) => env[k]?.trim())
    ?? Object.keys(env).find((k) => /resend/i.test(k) && /^re_/.test(env[k]?.trim() ?? ""));
  const key = keyName ? env[keyName].trim() : "";
  if (!key) return json({ configured: false, pending: rows?.length ?? 0, sent: 0, resend_secret_names: Object.keys(env).filter((k) => /resend/i.test(k)) });
  const from = Deno.env.get("MAIL_FROM") || "Evnterz <no-reply@intecalic.in>";

  let sent = 0, failed = 0;
  for (const row of rows ?? []) {
    const msg = render(row.kind, row.payload || {});
    if (!msg) { await admin.from("email_outbox").update({ status: "skipped", last_error: "unknown kind" }).eq("id", row.id); continue; }
    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [row.to_email], subject: msg.subject, html: msg.html }),
      });
      if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 300)}`);
      await admin.from("email_outbox").update({ status: "sent", sent_at: new Date().toISOString(), attempts: row.attempts + 1, last_error: null }).eq("id", row.id);
      sent++;
    } catch (e) {
      const attempts = row.attempts + 1;
      await admin.from("email_outbox").update({ status: attempts >= 3 ? "failed" : "pending", attempts, last_error: String(e).slice(0, 500) }).eq("id", row.id);
      failed++;
    }
  }
  return json({ configured: true, sent, failed });
});
