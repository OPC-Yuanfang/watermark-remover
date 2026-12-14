// Watermark Remover — the site's own Worker.
//
// It serves the built pages from the ASSETS binding (all of the serving
// hygiene the starter carried: the https and trailing-slash redirects, the
// immutable cache for hashed files, the security headers, the CSP manifest)
// and answers the site's /api routes on top of its own D1 database:
//
//   POST /api/restore              cloud restoration (paid plans; Replicate LaMa)
//   GET  /api/pay/plan             the plan contract as JSON, for every caller
//   GET  /api/auth/me              is this visitor signed in, and as what plan
//   GET  /api/auth/google/start    sign-in start (owner's Google client)
//   GET  /api/auth/google/callback sign-in callback
//   GET  /api/auth/sign-out        end the session
//   GET  /api/pay/checkout         start checkout for a tier (owner's Stripe key)
//   GET  /api/pay/return           landing after the provider redirect
//   POST /api/pay/webhook          provider events, signature-verified
//   GET  /api/pay/portal           the billing portal link
//   POST /api/contact              the contact form's messages
//   POST /api/_site/events         analytics events
//
// Anything not connected yet answers its own honest error (503
// google_auth_not_configured / api_key_missing / checkout_not_configured /
// storage_not_configured), never a fake success.

// CSP script-src (CSP_SCRIPT_SRC wrangler var):
//   unset / anything else -> no script-src of either kind (the default). The
//                            enforced header still carries base-uri,
//                            object-src, frame-src, frame-ancestors and
//                            form-action on every response.
//   "enforce"             -> script-src joins the enforced header, by an
//                            explicit per-site decision.
// The default used to be Content-Security-Policy-Report-Only with no report
// endpoint: it enforced nothing, reported nowhere, and every browser logged a
// console error about it on every page, which the QA tester reported as the
// site's defect (Mashup Creator run_0a7bd2d5-2e9-infra-qa, 2026-11-14).
// Enforcing by default is not safe yet: the sites' ad and analytics tags load
// scripts the allowlist cannot foresee, and a blocked script is a broken tool
// or lost revenue that nothing on the page reports.
// The enforce allowlist comes from dist/__shipsite/csp.json (written by the
// postbuild generate-csp-manifest.mjs): per-route sha256 hashes for inline
// scripts plus the sanctioned external script hosts, with 'wasm-unsafe-eval'
// and blob: for the in-browser tools (WebAssembly decoders, blob-URL workers
// and audio worklets). A missing manifest or an unmapped route fails open: no
// script-src is sent for that response, with a console note so the gap is
// observable.
const cspManifestCache = new WeakMap();

function loadCspManifest(env, requestUrl) {
  let cached = cspManifestCache.get(env.ASSETS);
  if (!cached) {
    cached = env.ASSETS.fetch(new URL("/__shipsite/csp.json", requestUrl))
      .then(async (response) => {
        if (!response.ok) throw new Error(`status_${response.status}`);
        const manifest = await response.json();
        if (!manifest || typeof manifest !== "object" || typeof manifest.routes !== "object" || manifest.routes === null) {
          throw new Error("malformed_manifest");
        }
        return manifest;
      })
      .catch((error) => {
        console.warn(`csp-manifest-unavailable: withholding script-src (fail-open): ${error?.message ?? error}`);
        return null;
      });
    cspManifestCache.set(env.ASSETS, cached);
  }
  return cached;
}

// Request pathname -> manifest route key. Must stay behavior-identical to
// routeKeyForDistPath in scripts/generate-csp-manifest.mjs.
export function cspRouteKey(pathname) {
  let path = pathname;
  if (path.endsWith("/index.html")) path = path.slice(0, -"/index.html".length);
  else if (path.endsWith(".html")) path = path.slice(0, -".html".length);
  while (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path === "" ? "/" : path;
}

// huggingface.co answers a model download whose Referer is a *.workers.dev
// page with a 404 and no CORS header, while the same request with no Referer,
// or with a custom-domain or pages.dev Referer, gets its CDN redirect and
// Access-Control-Allow-Origin (measured 2026-11-17). Under
// strict-origin-when-cross-origin every preview's on-device model failed to
// load and the tool fell back silently (Mashup Creator HTDemucs). A page on
// workers.dev (previews, dev Workers, a site with no domain yet) therefore
// sends no Referer off its own origin; a site on its own domain keeps the
// default policy, so ad networks, partners' referral reports and API keys
// restricted by referrer still see where the visitor came from. Must stay
// behavior-identical to referrerPolicyFor in worker.backend.mjs.
export function referrerPolicyFor(requestUrl) {
  let host = "";
  try { host = new URL(requestUrl).hostname.toLowerCase(); } catch { /* unparsable: strictest */ return "same-origin"; }
  return host === "workers.dev" || host.endsWith(".workers.dev") ? "same-origin" : "strict-origin-when-cross-origin";
}

// Search hygiene the asset layer leaves out (claude-seo audit of Beat Maker,
// 2026-11-18).
// - A visitor or crawler on plain http is sent to https once, permanently.
//   HSTS only works after a first https visit, and http answered 200, so
//   every page also existed at a second, insecure URL. Local hosts
//   (wrangler dev, the local stack) keep http.
export function httpsRedirectFor(requestUrl) {
  let url;
  try { url = new URL(requestUrl); } catch { return null; }
  if (url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || /^[\d.]+$/.test(host) || host.startsWith("[")) return null;
  url.protocol = "https:";
  return url.toString();
}

// - A page or crawler request is moved with 301. Any other method (a
//   webhook or form POST sent to http) gets 308, because a 301 lets the
//   client resend it as a GET without its body.
export function httpsRedirectStatus(method) {
  return method === "GET" || method === "HEAD" ? 301 : 308;
}

// - The asset layer's trailing-slash redirect (/pricing -> /pricing/) is a
//   307, which says "temporary"; the slash URL is the canonical one for
//   good, so the redirect says so (308 keeps the method like 307 does).
export function permanentRedirectStatus(status) {
  return status === 307 ? 308 : status;
}

// - Next's hashed build output (/_next/static/), and the platform files
//   emit-static-assets.mjs names by their hash (/__shipsite/static/), never
//   change under their name, yet they were served max-age=0, so every page
//   view re-checked every script and stylesheet. Hashed files are cached for
//   a year, on a 304 too, since a revalidation answer replaces the cached
//   headers.
export function cacheControlFor(pathname, status) {
  return (status === 200 || status === 304) && (pathname.startsWith("/_next/static/") || pathname.startsWith("/__shipsite/static/")) ? "public, max-age=31536000, immutable" : null;
}

// ---------------------------------------------------------------------------
// The site's backend.
// ---------------------------------------------------------------------------

import plans from "./backend/plans.json" with { type: "json" };

const MONTH_MS = 30 * 24 * 60 * 60 * 1000;

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function redirectResponse(status, location) {
  return new Response(null, { status, headers: { Location: location, "Cache-Control": "no-store" } });
}

function notConnected(error, message) {
  return jsonResponse({ error, message }, 503);
}

function hasDb(env) {
  return Boolean(env.DB);
}

async function dbAll(env, sql, params) {
  const result = await env.DB.prepare(sql).bind(...params).all();
  return result.results ?? [];
}

async function dbRun(env, sql, params) {
  await env.DB.prepare(sql).bind(...params).run();
}

// Local check environments (the build check's smoke D1) start from an empty
// local database without applying migrations/, so the first event write would
// answer 500 "no such table". The route makes its own table on first use; the
// real schema stays in migrations/0001_init.sql, applied to the preview and
// production databases.
let eventsSchema;
function ensureEventsSchema(env) {
  eventsSchema ??= env.DB
    .prepare(
      "CREATE TABLE IF NOT EXISTS shipsite_events (id TEXT PRIMARY KEY, name TEXT NOT NULL, path TEXT NOT NULL, props TEXT NOT NULL DEFAULT '{}', occurred_at TEXT NOT NULL)"
    )
    .run()
    .catch((error) => {
      eventsSchema = undefined;
      throw error;
    });
  return eventsSchema;
}

async function readJsonBody(request, maxBytes) {
  const raw = await request.text();
  if (raw.length > maxBytes) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

function randomHex(bytes) {
  const values = crypto.getRandomValues(new Uint8Array(bytes));
  return [...values].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function idWith(prefix) {
  return `${prefix}_${randomHex(8)}`;
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hmacHex(secret, payload) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return [...new Uint8Array(signature)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqualHex(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function monthWindowStart(date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

function safeReturnTo(value) {
  const path = String(value ?? "/");
  if (!path.startsWith("/") || path.startsWith("//")) return "/";
  return path;
}

function cookieValue(request, name) {
  const match = (request.headers.get("Cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? match[1] : null;
}

// --- sessions and entitlements ---------------------------------------------

async function readSession(env, request) {
  if (!hasDb(env)) return null;
  const token = cookieValue(request, "shipsite_session");
  if (!token) return null;
  const rows = await dbAll(
    env,
    "SELECT * FROM shipsite_sessions WHERE token_hash = ? AND expires_at > ? LIMIT 1",
    [await sha256Hex(token), new Date().toISOString()]
  );
  return rows[0] ?? null;
}

async function activeEntitlement(env, sub) {
  if (!hasDb(env) || !sub) return null;
  const rows = await dbAll(
    env,
    "SELECT * FROM shipsite_entitlements WHERE user_sub = ? AND status = 'active' AND (period_end IS NULL OR period_end > ?) ORDER BY granted_at DESC LIMIT 1",
    [sub, new Date().toISOString()]
  );
  return rows[0] ?? null;
}

function tierById(tierId) {
  return plans.tiers[tierId] ?? plans.tiers.free;
}

function limitsOf(tier) {
  return {
    cloud_images_per_month: tier.cloud_images_per_month ?? tier.cloud_images_total ?? 0,
    batch_size: tier.batch_size ?? 1,
    max_export_px: tier.max_export_px ?? null,
    video_seconds_max: tier.video_seconds_max ?? 0,
  };
}

// --- /api/pay/plan -----------------------------------------------------------
// Answers every caller: what this visitor has, and what every plan sells, so
// each paid tier's numbers exist in served JSON, not only in page copy.

async function payPlanPayload(env, request) {
  const session = await readSession(env, request);
  const sub = session?.user_sub ?? null;
  const entitlement = await activeEntitlement(env, sub);
  const tier = tierById(entitlement?.tier ?? "free");
  let used = 0;
  let windowStart = null;
  if (hasDb(env) && sub) {
    windowStart = monthWindowStart(new Date());
    const rows = await dbAll(env, "SELECT used FROM shipsite_usage WHERE user_sub = ? AND window_start = ?", [sub, windowStart]);
    used = rows[0]?.used ?? 0;
  }
  return {
    paid: entitlement ? entitlement.tier !== "free" : false,
    plan: entitlement?.tier ?? null,
    limits: limitsOf(tier),
    used: { cloud_images: used, window_start: windowStart },
    plans: Object.fromEntries(
      Object.entries(plans.tiers).map(([id, t]) => [
        id,
        {
          label: t.label,
          price: t.price_monthly ?? t.price_yearly ?? t.price_once ?? 0,
          renews: t.renews ?? false,
          limits: limitsOf(t),
        },
      ])
    ),
    offers: plans.offers ?? [],
  };
}

// --- /api/restore ------------------------------------------------------------
// The paid cloud lane: server checks the plan and the balance before any
// model call, deducts on success, and hands back the provider's short-lived
// output link. Without the owner's key it answers api_key_missing; the free
// in-browser tool never calls it.

async function handleRestore(request, env) {
  if (!hasDb(env)) return notConnected("storage_not_configured", "The site's database is not connected yet, so cloud restoration cannot check plans or usage.");
  if (!env.REPLICATE_API_TOKEN) return notConnected("api_key_missing", "Cloud restoration is not connected yet. It stays part of the paid plans; the free in-browser tool needs no key.");
  const session = await readSession(env, request);
  if (!session) return jsonResponse({ error: "sign_in_required", message: "Sign in to use cloud restorations — they are part of a paid plan." }, 401);
  const entitlement = await activeEntitlement(env, session.user_sub);
  const tierId = entitlement?.tier ?? "free";
  if (tierId === "free") return jsonResponse({ error: "plan_required", message: "Cloud restoration is part of a paid plan. The free in-browser tool needs no plan." }, 402);
  const tier = tierById(tierId);
  const allowance = tier.cloud_images_per_month ?? tier.cloud_images_total ?? 0;
  const windowStart = monthWindowStart(new Date());
  const usedRows = await dbAll(env, "SELECT used FROM shipsite_usage WHERE user_sub = ? AND window_start = ?", [session.user_sub, windowStart]);
  const used = usedRows[0]?.used ?? 0;
  if (allowance > 0 && used >= allowance) {
    return jsonResponse({ error: "quota_exhausted", message: "This period's cloud restorations are used up; the allowance returns with your next billing period.", used, allowance }, 429);
  }
  const body = await readJsonBody(request, 30 * 1024 * 1024);
  if (!body || typeof body.image !== "string" || typeof body.mask !== "string") {
    return jsonResponse({ error: "bad_request", message: "Send { image, mask } as base64 data URLs of the photo and its mask." }, 400);
  }
  const model = env.REPLICATE_MODEL || "cjwbw/lama";
  const token = env.REPLICATE_API_TOKEN;
  const modelRes = await fetch(`https://api.replicate.com/v1/models/${model}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!modelRes.ok) return jsonResponse({ error: "model_unavailable", message: "The restoration model could not be reached. Try again in a moment." }, 502);
  const modelData = await modelRes.json();
  const versionId = modelData?.latest_version?.id;
  if (!versionId) return jsonResponse({ error: "model_unavailable", message: "The restoration model has no runnable version right now." }, 502);
  let prediction;
  try {
    const createRes = await fetch("https://api.replicate.com/v1/predictions", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "wait=55" },
      body: JSON.stringify({ version: versionId, input: { image: body.image, mask: body.mask } }),
    });
    prediction = await createRes.json();
    if (!createRes.ok) throw new Error(prediction?.detail ?? `status_${createRes.status}`);
  } catch (error) {
    return jsonResponse({ error: "restore_failed", message: `The restoration could not start: ${error?.message ?? "unknown error"}` }, 502);
  }
  const deadline = Date.now() + 55000;
  while (["starting", "processing"].includes(prediction.status) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const pollRes = await fetch(prediction.urls.get, { headers: { Authorization: `Bearer ${token}` } });
    prediction = await pollRes.json();
  }
  if (prediction.status !== "succeeded") {
    return jsonResponse({ error: prediction.status === "canceled" ? "restore_canceled" : "restore_failed", message: prediction.error ?? "The restoration did not finish. Nothing was charged." }, 502);
  }
  await dbRun(
    env,
    "INSERT INTO shipsite_usage (user_sub, window_start, window_kind, used) VALUES (?, ?, 'month', 1) ON CONFLICT (user_sub, window_start) DO UPDATE SET used = used + 1",
    [session.user_sub, windowStart]
  );
  const output = Array.isArray(prediction.output) ? prediction.output[0] : prediction.output;
  return jsonResponse({ ok: true, url: output, used: used + 1, allowance });
}

// --- auth --------------------------------------------------------------------

function googleConfigured(env) {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

async function authStart(request, env, url) {
  if (!googleConfigured(env)) return notConnected("google_auth_not_configured", "Sign-in is not connected yet.");
  if (!hasDb(env)) return notConnected("storage_not_configured", "Sign-in needs the site's database, which is not connected yet.");
  const state = randomHex(16);
  const returnTo = safeReturnTo(url.searchParams.get("return_to"));
  const authorize = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authorize.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  authorize.searchParams.set("redirect_uri", new URL("/api/auth/google/callback", url.origin).toString());
  authorize.searchParams.set("response_type", "code");
  authorize.searchParams.set("scope", "openid email profile");
  authorize.searchParams.set("state", `${state}|${returnTo}`);
  authorize.searchParams.set("prompt", "select_account");
  const cookie = `shipsite_oauth_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600`;
  return new Response(null, { status: 302, headers: { Location: authorize.toString(), "Set-Cookie": cookie, "Cache-Control": "no-store" } });
}

async function authCallback(request, env, url) {
  if (!googleConfigured(env)) return notConnected("google_auth_not_configured", "Sign-in is not connected yet.");
  if (!hasDb(env)) return notConnected("storage_not_configured", "Sign-in needs the site's database, which is not connected yet.");
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state") ?? "";
  const expectedState = cookieValue(request, "shipsite_oauth_state");
  if (!code || !expectedState || !state.startsWith(`${expectedState}|`)) {
    return jsonResponse({ error: "state_mismatch", message: "The sign-in could not be verified. Start again from the sign-in button." }, 400);
  }
  const returnTo = safeReturnTo(state.slice(expectedState.length + 1));
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: new URL("/api/auth/google/callback", url.origin).toString(),
      grant_type: "authorization_code",
    }),
  });
  if (!tokenRes.ok) return jsonResponse({ error: "token_exchange_failed", message: "Google refused the sign-in exchange." }, 502);
  const tokens = await tokenRes.json();
  const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${tokens.access_token}` } });
  if (!infoRes.ok) return jsonResponse({ error: "userinfo_failed", message: "Google would not share the account details." }, 502);
  const info = await infoRes.json();
  const sub = String(info.sub ?? "");
  const email = String(info.email ?? "").slice(0, 200);
  if (!sub || !email) return jsonResponse({ error: "userinfo_incomplete", message: "The Google account has no usable email." }, 502);
  await dbRun(
    env,
    "INSERT INTO shipsite_users (sub, email, display_name, created_at) VALUES (?, ?, ?, ?) ON CONFLICT (sub) DO UPDATE SET email = excluded.email, display_name = excluded.display_name",
    [sub, email, String(info.name ?? "").slice(0, 200), new Date().toISOString()]
  );
  const sessionToken = randomHex(32);
  const expiresAt = new Date(Date.now() + MONTH_MS).toISOString();
  await dbRun(
    env,
    "INSERT INTO shipsite_sessions (id, token_hash, user_sub, user_email, expires_at) VALUES (?, ?, ?, ?, ?)",
    [idWith("ses"), await sha256Hex(sessionToken), sub, email, expiresAt]
  );
  const clearState = `shipsite_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
  const sessionCookie = `shipsite_session=${sessionToken}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${MONTH_MS / 1000}`;
  return new Response(null, { status: 302, headers: { Location: returnTo, "Set-Cookie": `${sessionCookie}, ${clearState}`, "Cache-Control": "no-store" } });
}

async function authSignOut(request, env, url) {
  const token = cookieValue(request, "shipsite_session");
  if (token && hasDb(env)) {
    await dbRun(env, "DELETE FROM shipsite_sessions WHERE token_hash = ?", [await sha256Hex(token)]);
  }
  const clear = `shipsite_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
  return new Response(null, { status: 302, headers: { Location: safeReturnTo(url.searchParams.get("return_to")), "Set-Cookie": clear, "Cache-Control": "no-store" } });
}

async function authMe(request, env) {
  const session = await readSession(env, request);
  if (!session) return jsonResponse({ authenticated: false });
  const entitlement = await activeEntitlement(env, session.user_sub);
  const tierId = entitlement?.tier ?? "free";
  return jsonResponse({ authenticated: true, email: session.user_email, plan: tierId, limits: limitsOf(tierById(tierId)) });
}

// --- payments ----------------------------------------------------------------

async function findTierPrice(env, tierId) {
  const res = await fetch("https://api.stripe.com/v1/prices?limit=100&active=true", { headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}` } });
  if (!res.ok) return null;
  const data = await res.json();
  const prices = Array.isArray(data?.data) ? data.data : [];
  const matches = prices.filter((price) => price?.metadata?.shipsite_tier_id === tierId);
  return matches[matches.length - 1] ?? null;
}

async function grantEntitlement(env, { sub, tier, provider, customer, subscription, order, periodEnd, amountUsd, offer }) {
  if (!hasDb(env) || !sub) return;
  const id = idWith("ent");
  await dbRun(
    env,
    "INSERT INTO shipsite_entitlements (id, user_sub, tier, status, provider, provider_customer, provider_subscription, provider_order, period_end, granted_at) VALUES (?, ?, ?, 'active', ?, ?, ?, ?, ?, ?)",
    [id, sub, tier, provider ?? null, customer ?? null, subscription ?? null, order ?? null, periodEnd ?? null, new Date().toISOString()]
  );
  // A purchase is an event like any other (owner-accounts.md, Analytics), so
  // the owner's revenue in Studio reads tier + amount from the events table.
  await ensureEventsSchema(env);
  await dbRun(
    env,
    "INSERT INTO shipsite_events (id, name, path, props, occurred_at) VALUES (?, 'purchase', '/api/pay/webhook', ?, ?)",
    [idWith("evt"), JSON.stringify({ plan: tier, amount_usd: amountUsd ?? null, offer: offer ?? null }), new Date().toISOString()]
  );
}

async function payCheckout(request, env, url) {
  const tierId = url.searchParams.get("plan") ?? "";
  if (!tierId || tierId === "free" || !plans.tiers[tierId]) {
    return jsonResponse({ error: "unknown_plan", message: "That plan does not exist. Choose one on the pricing page." }, 404);
  }
  if (!hasDb(env)) return notConnected("storage_not_configured", "Checkout needs the site's database, which is not connected yet.");
  const session = await readSession(env, request);
  if (!session) return redirectResponse(302, `/api/auth/google/start?return_to=${encodeURIComponent(`${url.pathname}${url.search}`)}`);
  if (!env.STRIPE_SECRET_KEY) return notConnected("checkout_not_configured", "Checkout turns on when the site connects its payment platform. Nothing can be bought yet.");
  const price = await findTierPrice(env, tierId);
  if (!price) return notConnected("price_not_set_up", "That plan's price is not set up on the payment platform yet.");
  const form = new URLSearchParams({
    mode: price.type === "recurring" ? "subscription" : "payment",
    "line_items[0][price]": price.id,
    "line_items[0][quantity]": "1",
    success_url: `${url.origin}/api/pay/return?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${url.origin}/pricing/?checkout=cancelled`,
    client_reference_id: session.user_sub,
    "metadata[shipsite_project_id]": env.SHIPSITE_PROJECT_ID ?? "",
    "metadata[plan]": tierId,
    "metadata[user_sub]": session.user_sub,
    allow_promotion_codes: "true",
  });
  const createRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
  });
  const created = await createRes.json();
  if (!createRes.ok || !created?.url) {
    return jsonResponse({ error: "checkout_failed", message: created?.error?.message ?? "Checkout could not start." }, 502);
  }
  return redirectResponse(302, created.url);
}

async function applyStripeSession(env, stripeSession) {
  const sub = stripeSession?.metadata?.user_sub || stripeSession?.client_reference_id || null;
  const tier = stripeSession?.metadata?.plan || null;
  const amount = stripeSession?.amount_total != null ? stripeSession.amount_total / 100 : null;
  const offer = stripeSession?.total_details?.discount ? "intro_or_coupon" : null;
  await grantEntitlement(env, {
    sub,
    tier,
    provider: "stripe",
    customer: stripeSession?.customer ?? null,
    order: stripeSession?.id ?? null,
    periodEnd: null,
    amountUsd: amount,
    offer,
  });
  return Boolean(sub && tier);
}

async function payReturn(request, env, url) {
  // The provider lands the visitor's browser here: it must always answer with
  // a page (a redirect to one), never a raw error.
  let verdict = "pending";
  const sessionId = url.searchParams.get("session_id");
  if (sessionId && env.STRIPE_SECRET_KEY) {
    try {
      const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, { headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}` } });
      const data = await res.json();
      if (res.ok && data?.payment_status === "paid" && (await applyStripeSession(env, data))) verdict = "ok";
    } catch {
      verdict = "pending";
    }
  }
  return redirectResponse(302, `/account/?purchase=${verdict}`);
}

async function payWebhook(request, env) {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405);
  if (!env.STRIPE_WEBHOOK_SECRET) return jsonResponse({ error: "webhook_not_configured", message: "No signing secret is set, so nothing can be verified and nothing is granted." }, 400);
  const raw = await request.text();
  const header = request.headers.get("Stripe-Signature") ?? "";
  const parts = {};
  for (const piece of header.split(",")) {
    const [key, ...rest] = piece.split("=");
    if (key && rest.length) parts[key.trim()] = rest.join("=").trim();
  }
  const timestamp = parts.t;
  const provided = parts.v1;
  if (!timestamp || !provided) return jsonResponse({ error: "invalid_signature" }, 400);
  const expected = await hmacHex(env.STRIPE_WEBHOOK_SECRET, `${timestamp}.${raw}`);
  if (!timingSafeEqualHex(expected, provided)) return jsonResponse({ error: "invalid_signature" }, 400);
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return jsonResponse({ error: "stale_signature" }, 400);
  let event;
  try { event = JSON.parse(raw); } catch { return jsonResponse({ error: "invalid_event" }, 400); }
  if (!event?.id || !event?.type) return jsonResponse({ error: "invalid_event" }, 400);
  if (hasDb(env)) {
    const seen = await dbAll(env, "SELECT event_id FROM shipsite_applied_events WHERE provider = 'stripe' AND event_id = ? LIMIT 1", [event.id]);
    if (seen.length) return jsonResponse({ ok: true, replay: true });
    await dbRun(env, "INSERT INTO shipsite_applied_events (provider, event_id, applied_at) VALUES ('stripe', ?, ?)", [event.id, new Date().toISOString()]);
  }
  const data = event.data?.object ?? {};
  if (event.type === "checkout.session.completed") {
    await applyStripeSession(env, data);
  } else if (event.type === "customer.subscription.deleted") {
    if (hasDb(env) && data?.id) {
      await dbRun(env, "UPDATE shipsite_entitlements SET status = 'canceled' WHERE provider_subscription = ?", [data.id]);
    }
  } else if (event.type === "charge.refunded") {
    if (hasDb(env) && data?.payment_intent) {
      await dbRun(env, "UPDATE shipsite_entitlements SET status = 'refunded' WHERE provider_order = ?", [data.payment_intent]);
    }
  }
  return jsonResponse({ ok: true });
}

async function payPortal(request, env, url) {
  const session = await readSession(env, request);
  if (!session || !env.STRIPE_SECRET_KEY || !hasDb(env)) return redirectResponse(302, "/account/");
  const entitlement = await activeEntitlement(env, session.user_sub);
  let customer = entitlement?.provider_customer ?? null;
  if (!customer) {
    const rows = await dbAll(env, "SELECT provider_customer FROM shipsite_users WHERE sub = ? LIMIT 1", [session.user_sub]);
    customer = rows[0]?.provider_customer ?? null;
  }
  if (!customer) return redirectResponse(302, "/account/");
  const form = new URLSearchParams({ customer, return_url: new URL("/account/", url.origin).toString() });
  const res = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
  });
  const created = await res.json();
  if (!res.ok || !created?.url) return redirectResponse(302, "/account/");
  return redirectResponse(302, created.url);
}

// --- contact + events --------------------------------------------------------

async function handleContact(request, env, url) {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405);
  if (!hasDb(env)) return notConnected("storage_not_configured", "Message storage is not connected yet — the owner's database is still being set up.");
  const body = await readJsonBody(request, 64 * 1024);
  if (!body) return jsonResponse({ error: "bad_request", message: "The message could not be read." }, 400);
  const email = String(body.email ?? "").trim();
  const message = String(body.message ?? "").trim();
  if (!email || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse({ error: "invalid", message: "Both a valid email address and a message are needed." }, 400);
  }
  const id = idWith("msg");
  await dbRun(
    env,
    "INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)",
    [id, String(body.path ?? url.pathname).slice(0, 200), JSON.stringify({ name: String(body.name ?? "").slice(0, 200), email: email.slice(0, 200), message: message.slice(0, 5000) }), new Date().toISOString()]
  );
  return jsonResponse({ ok: true, id }, 201);
}

// Best-effort per-visitor rate limiting, kept on the isolate. The QA runner
// identifies its visits with x-shipsite-qa-visit, which counts as one visitor.
const eventRate = new Map();

async function handleEvents(request, env, url) {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405);
  const visitorKey = request.headers.get("x-shipsite-qa-visit") || request.headers.get("CF-Connecting-IP") || "unknown";
  const now = Date.now();
  const recent = (eventRate.get(visitorKey) ?? []).filter((time) => now - time < 60000);
  if (recent.length >= 60) return jsonResponse({ error: "rate_limited", message: "Too many events from this visitor; slow down." }, 429);
  recent.push(now);
  eventRate.set(visitorKey, recent);
  if (!hasDb(env)) return notConnected("storage_not_configured", "Event storage is not connected yet.");
  await ensureEventsSchema(env);
  const body = await readJsonBody(request, 8 * 1024);
  const name = String(body?.name ?? "");
  if (!/^[a-z][a-z0-9_]{1,39}$/.test(name)) {
    return jsonResponse({ error: "invalid_name", message: "Event names are lowercase snake_case, 2 to 40 characters." }, 400);
  }
  const id = idWith("evt");
  await dbRun(
    env,
    "INSERT INTO shipsite_events (id, name, path, props, occurred_at) VALUES (?, ?, ?, ?, ?)",
    [id, name, String(body?.path ?? url.pathname).slice(0, 200), JSON.stringify(body?.props && typeof body.props === "object" ? body.props : {}), new Date().toISOString()]
  );
  // Events are analytics, not an archive: about one write in fifty prunes
  // rows older than 90 days.
  if (Math.random() < 0.02) {
    await dbRun(env, "DELETE FROM shipsite_events WHERE occurred_at < ?", [new Date(now - 90 * 24 * 60 * 60 * 1000).toISOString()]);
  }
  return jsonResponse({ ok: true, id }, 202);
}

// --- the router --------------------------------------------------------------

async function handleApiRequest(request, env, url) {
  const path = url.pathname;
  if (path === "/api/restore") return handleRestore(request, env);
  if (path === "/api/pay/plan") return jsonResponse(await payPlanPayload(env, request));
  if (path === "/api/auth/me") return authMe(request, env);
  if (path === "/api/auth/google/start") return authStart(request, env, url);
  if (path === "/api/auth/google/callback") return authCallback(request, env, url);
  if (path === "/api/auth/sign-out") return authSignOut(request, env, url);
  if (path === "/api/pay/checkout") return payCheckout(request, env, url);
  if (path === "/api/pay/return") return payReturn(request, env, url);
  if (path === "/api/pay/webhook") return payWebhook(request, env);
  if (path === "/api/pay/portal") return payPortal(request, env, url);
  if (path === "/api/contact") return handleContact(request, env, url);
  if (path === "/api/_site/events") return handleEvents(request, env, url);
  return jsonResponse({ error: "not_found", message: "No such API route." }, 404);
}

// Retained public hashed stylesheets (the starter's stylesheet-retention
// helper, wired into the static path only). A production 404 for an exact
// public hashed CSS file is answered from the edge cache's retained copy of
// that same file; every 200 text/css answer of such a file is offered to the
// cache through ctx.waitUntil, so nothing waits on it. Preview, queries,
// Range/Authorization requests, non-GET and anything outside the hashed-CSS
// paths pass straight through. Cache availability never blocks asset
// delivery.
async function retainedStyle(request, response, env, ctx) {
  const url = new URL(request.url);
  if (env.SHIPSITE_ENVIRONMENT !== "production" || request.method !== "GET" || url.search ||
      request.headers.has("Authorization") || request.headers.has("Range") ||
      !/^\/(?:_next\/static\/(?:chunks|css)|__shipsite\/static)\/(?:recipe\.)?[a-z0-9_-]{8,}\.css$/i.test(url.pathname)) return response;
  try {
    const cache = globalThis.caches?.default;
    if (!cache) return response;
    if (response.status === 404) {
      const old = await cache.match(url.href);
      if (old?.status === 200 && old.headers.get("X-Shipsite-Style") === "1" && /^text\/css\b/i.test(old.headers.get("Content-Type"))) return old;
    }
    if (ctx?.waitUntil && response.status === 200 && /^text\/css\b/i.test(response.headers.get("Content-Type")) &&
        !response.headers.has("Set-Cookie") && !/private|no-store/i.test(response.headers.get("Cache-Control"))) {
      const copy = new Response(response.clone().body, { headers: {
        "Content-Type": "text/css; charset=utf-8", "Cache-Control": "public, max-age=2592000, immutable", "X-Shipsite-Style": "1",
      } });
      ctx.waitUntil(cache.put(url.href, copy).catch(() => {}));
    }
  } catch { /* Cache availability never blocks asset delivery. */ }
  return response;
}

export default {
  async fetch(request, env, ctx) {
    const secureUrl = httpsRedirectFor(request.url);
    if (secureUrl) return new Response(null, { status: httpsRedirectStatus(request.method), headers: { Location: secureUrl, "Cache-Control": "public, max-age=3600" } });
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      const apiResponse = await handleApiRequest(request, env, url);
      return hardenResponse(apiResponse, request, env, { htmlHeaders: false });
    }
    const response = await env.ASSETS.fetch(request);
    const retained = await retainedStyle(request, response, env, ctx);
    return hardenResponse(retained, request, env, { htmlHeaders: true });
  },
};

// The serving hygiene every response gets — pages, API answers and redirects
// alike. Behavior for pages is identical to the starter Worker's; the API
// responses join it (noindex only ever on a preview, the same security
// headers everywhere).
async function hardenResponse(response, request, env, { htmlHeaders }) {
  const headers = new Headers(response.headers);
  const cacheControl = cacheControlFor(new URL(request.url).pathname, response.status);
  if (cacheControl) headers.set("Cache-Control", cacheControl);
  // The assets layer answers a miss (404) with no Content-Type header at
  // all. Paired with the nosniff header this worker always sets, firefox
  // reports any such script/style miss as `blocked due to MIME type ("")
  // mismatch` — which reads like a serving bug and buried a propagation
  // 404 behind a MIME mystery (run_2873ca24-9c0-infra, 2026-08-12).
  if (!headers.has("Content-Type")) headers.set("Content-Type", "text/plain; charset=utf-8");
  const preview = env.SHIPSITE_ENVIRONMENT === "preview";
  if (preview) headers.set("X-Robots-Tag", "noindex, nofollow");
  if (htmlHeaders) {
    headers.set("Content-Security-Policy", `base-uri 'self'; object-src 'none'; frame-src 'self' https://www.youtube-nocookie.com; frame-ancestors ${preview ? "https://shipsite.ai https://www.shipsite.ai" : "'none'"}; form-action 'self' https://accounts.google.com https://connect.stripe.com`);
    if (env.CF_VERSION_METADATA?.id) headers.set("X-Shipsite-Worker-Version", env.CF_VERSION_METADATA.id);
    const enforceScriptSrc = String(env.CSP_SCRIPT_SRC ?? "").toLowerCase() === "enforce";
    if (enforceScriptSrc && (headers.get("Content-Type") ?? "").toLowerCase().includes("text/html")) {
      const manifest = await loadCspManifest(env, request.url);
      const routeKey = response.status === 404 ? "/404" : cspRouteKey(new URL(request.url).pathname);
      const hashes = manifest?.routes?.[routeKey];
      if (Array.isArray(hashes)) {
        const hosts = Array.isArray(manifest.hosts) ? manifest.hosts : [];
        const scriptSrc = ["script-src 'self' 'wasm-unsafe-eval' blob:", ...hosts, ...hashes.map((hash) => `'${hash}'`)].join(" ");
        headers.set("Content-Security-Policy", `${headers.get("Content-Security-Policy")}; ${scriptSrc}; worker-src 'self' blob:`);
      } else if (manifest) {
        console.warn(`csp-route-unmapped:${routeKey} — withholding script-src (fail-open)`);
      }
    }
  }
  headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
  headers.set("X-Content-Type-Options", "nosniff");
  if (!preview) headers.set("X-Frame-Options", "DENY");
  else headers.delete("X-Frame-Options");
  headers.set("Referrer-Policy", referrerPolicyFor(request.url));
  headers.set("Permissions-Policy", "camera=(), microphone=(self), geolocation=()");
  const status = permanentRedirectStatus(response.status);
  return new Response(response.body, { status, statusText: status === response.status ? response.statusText : "Permanent Redirect", headers });
}
