// razorpay: paid ticket checkout for Evnterz.
//   POST ?action=config   -> { enabled, mode }                     (public)
//   POST ?action=create   -> holds seats, creates a Razorpay order  (signed-in user)
//   POST ?action=verify   -> checks the payment signature, confirms the booking (signed-in user)
//   POST ?action=release  -> frees the seats of an abandoned checkout (signed-in user)
//   POST ?action=cancel   -> cancels a paid booking and refunds it through Razorpay (signed-in user)
//   POST ?action=webhook  -> Razorpay webhook backup (X-Razorpay-Signature)
// Secrets (Supabase -> Edge Functions -> Secrets): RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET (optional)
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const fail = (msg: string, status = 400) => json({ error: msg }, status);

const URL_ = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const KEY_ID = (Deno.env.get("RAZORPAY_KEY_ID") || "").trim();
const KEY_SECRET = (Deno.env.get("RAZORPAY_KEY_SECRET") || "").trim();
const HOOK_SECRET = (Deno.env.get("RAZORPAY_WEBHOOK_SECRET") || "").trim();
const enabled = !!(KEY_ID && KEY_SECRET);

async function rzp(path: string, method = "GET", body?: unknown) {
  const r = await fetch("https://api.razorpay.com/v1" + path, {
    method,
    headers: { Authorization: "Basic " + btoa(`${KEY_ID}:${KEY_SECRET}`), "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error?.description || `Razorpay error ${r.status}`);
  return j;
}
async function hmacHex(secret: string, data: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(data));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}
async function userFrom(req: Request) {
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const client = createClient(URL_, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data } = await client.auth.getUser();
  return data.user ? { user: data.user, client } : null;
}

// make sure the payment is real, captured, for this order and amount; then confirm the booking
async function settle(order: any, paymentId: string) {
  let pay = await rzp(`/payments/${paymentId}`);
  if (pay.order_id !== order.rzp_order_id) throw new Error("This payment belongs to a different order.");
  if (pay.amount !== order.total_inr * 100 || pay.currency !== "INR") throw new Error("Payment amount does not match the order.");
  if (pay.status === "authorized") pay = await rzp(`/payments/${paymentId}/capture`, "POST", { amount: pay.amount, currency: "INR" });
  if (pay.status !== "captured") throw new Error(`Payment is ${pay.status}.`);
  const { data, error } = await admin.rpc("confirm_razorpay_payment", { oid: order.id, p_rzp_order: order.rzp_order_id, p_rzp_payment: paymentId });
  if (error) throw new Error(error.message);
  if (!data?.ok) {
    // seats were already released (payment came too late) or the order is gone: give the money back
    try { const rf = await rzp(`/payments/${paymentId}/refund`, "POST", { amount: pay.amount, notes: { reason: "booking expired" } });
      await admin.from("orders").update({ rzp_refund_id: rf.id }).eq("id", order.id); } catch (_) { /* logged in Razorpay */ }
    throw new Error("Your seat hold expired before the payment finished, so we've refunded you. Please book again.");
  }
  return data;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return fail("POST only", 405);
  const action = new URL(req.url).searchParams.get("action") || "";

  if (action === "config") return json({ enabled, mode: KEY_ID.startsWith("rzp_live_") ? "live" : enabled ? "test" : "off" });

  if (action === "webhook") {
    if (!HOOK_SECRET) return fail("Webhook secret not set", 503);
    const raw = await req.text();
    const sig = req.headers.get("x-razorpay-signature") || "";
    if (!safeEqual(await hmacHex(HOOK_SECRET, raw), sig)) return fail("Bad signature", 401);
    const ev = JSON.parse(raw);
    const pay = ev?.payload?.payment?.entity;
    if ((ev.event === "payment.captured" || ev.event === "order.paid") && pay?.order_id) {
      const { data: order } = await admin.from("orders").select("*").eq("rzp_order_id", pay.order_id).maybeSingle();
      if (order && order.status === "pending") { try { await settle(order, pay.id); } catch (_) { /* already handled */ } }
    }
    if (ev.event === "refund.processed") {
      const rf = ev?.payload?.refund?.entity;
      if (rf?.payment_id) await admin.from("orders").update({ refund_status: "refunded", rzp_refund_id: rf.id }).eq("rzp_payment_id", rf.payment_id);
    }
    return json({ ok: true });
  }

  if (!enabled) return fail("Online payments are not switched on yet.", 503);
  const who = await userFrom(req);
  if (!who) return fail("Please log in again.", 401);
  const body = await req.json().catch(() => ({}));

  try {
    if (action === "create") {
      const { data, error } = await who.client.rpc("begin_checkout", { eid: body.event_id, items: body.items, attendees: body.attendees || [] });
      if (error) return fail(error.message);
      const oid = data.order_id as string;
      let ro;
      try {
        ro = await rzp("/orders", "POST", { amount: data.total * 100, currency: "INR", receipt: oid, notes: { evnterz_order: oid, event: String(data.title).slice(0, 200) } });
      } catch (e) {
        await admin.from("orders").delete().eq("id", oid).eq("status", "pending");
        return fail("Couldn't start the payment: " + (e as Error).message, 502);
      }
      await admin.from("orders").update({ rzp_order_id: ro.id }).eq("id", oid);
      return json({ key_id: KEY_ID, order_id: oid, rzp_order_id: ro.id, amount: ro.amount, currency: "INR", seats: data.seats, total: data.total,
        name: who.user.user_metadata?.full_name || "", email: who.user.email || "", contact: who.user.phone || "" });
    }

    if (action === "verify") {
      const { order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;
      const { data: order } = await admin.from("orders").select("*").eq("id", order_id).maybeSingle();
      if (!order || order.user_id !== who.user.id) return fail("Booking not found.", 404);
      if (order.rzp_order_id !== razorpay_order_id) return fail("Order mismatch.");
      const expected = await hmacHex(KEY_SECRET, `${razorpay_order_id}|${razorpay_payment_id}`);
      if (!safeEqual(expected, String(razorpay_signature || ""))) return fail("Payment could not be verified.", 400);
      const done = await settle(order, razorpay_payment_id);
      return json({ ok: true, ...done, payment_id: razorpay_payment_id });
    }

    if (action === "release") {
      await admin.from("orders").delete().eq("id", body.order_id).eq("user_id", who.user.id).eq("status", "pending").is("rzp_payment_id", null);
      return json({ ok: true });
    }

    if (action === "cancel") {
      const { data, error } = await who.client.rpc("cancel_booking", { oid: body.order_id });
      if (error) return fail(error.message);
      if (data.gateway === "razorpay" && data.rzp_payment_id && data.refund_inr > 0) {
        try {
          const rf = await rzp(`/payments/${data.rzp_payment_id}/refund`, "POST", { amount: data.refund_inr * 100, notes: { reason: "cancelled by guest" } });
          await admin.from("orders").update({ refund_status: rf.status === "processed" ? "refunded" : "pending", rzp_refund_id: rf.id }).eq("id", body.order_id);
          return json({ ...data, refund: rf.status, refund_id: rf.id });
        } catch (e) {
          await admin.from("orders").update({ refund_status: "failed" }).eq("id", body.order_id);
          return json({ ...data, refund: "failed", refund_error: (e as Error).message });
        }
      }
      return json(data);
    }
  } catch (e) {
    return fail((e as Error).message || "Something went wrong.");
  }
  return fail("Unknown action");
});
