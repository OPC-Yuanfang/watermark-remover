/**
 * Watermark Remover — the site's own end-to-end functional test.
 * Runs against the deployed preview/dev URL (process.env.SHIPSITE_URL) in
 * Chromium and WebKit (process.env.SHIPSITE_BROWSER).
 *
 * Chromium: the real 12-megapixel fixture (photo-water-lilies, 4000x3000)
 * runs FIRST through the full tool path (choose -> run -> result -> download),
 * then every control, the contact form, and the phone (390x844) run.
 * WebKit: the same coverage with the tool's 1600px licensed sample instead of
 * the 12MP fixture (the platform's real-use run covers the big file).
 *
 * Prints one VERIFY_LIVE line and exits 0 only when everything passed.
 */
import { chromium, webkit } from "playwright";
import { readFile } from "node:fs/promises";
import path from "node:path";

const BASE = process.env.SHIPSITE_URL;
const BROWSER = (process.env.SHIPSITE_BROWSER || "chromium").toLowerCase();
const isChromium = BROWSER === "chromium";

const out = { controls: [], downloads: [], realInput: [], overflow: [], consoleErrors: [], failedRequests: [] };
let ok = true;
const fail = (name, detail) => { ok = false; out.controls.push({ name, ok: false, detail: String(detail).slice(0, 160) }); };
const pass = (name, detail) => out.controls.push({ name, ok: true, detail: String(detail).slice(0, 160) });

const FIXTURES = process.env.SHIPSITE_FIXTURES
  ? JSON.parse(await readFile(process.env.SHIPSITE_FIXTURES, "utf8")).fixtures
  : {};
const fxDir = process.env.SHIPSITE_FIXTURES
  ? JSON.parse(await readFile(process.env.SHIPSITE_FIXTURES, "utf8")).dir
  : "";
const photoFile = fxDir && FIXTURES["photo-water-lilies"] ? path.join(process.cwd(), fxDir, FIXTURES["photo-water-lilies"].file) : "";

const PAGES = ["/", "/pricing/", "/privacy/", "/terms/", "/refund-policy/", "/contact/"];
const baseOrigin = new URL(BASE).origin;

function pngOrJpeg(buf) {
  if (buf[0] === 0x89 && buf[1] === 0x50) {
    const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    return { type: "PNG", w, h };
  }
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i < buf.length - 9) {
      if (buf[i] !== 0xff) { i++; continue; }
      const marker = buf[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { type: "JPEG", h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
      }
      i += 2 + buf.readUInt16BE(i + 2);
    }
    return { type: "JPEG", w: 0, h: 0 };
  }
  return { type: "UNKNOWN", w: 0, h: 0 };
}

async function watch(page) {
  page.on("console", (m) => {
    if (m.type() === "error" && !/\[Report Only\]|report-only mode/i.test(m.text())) out.consoleErrors.push(m.text().slice(0, 200));
  });
  page.on("requestfailed", (r) => {
    // WebKit cancels in-flight analytics beacons (sendBeacon) when the page or
    // context closes; that is an unload artifact, not a site failure.
    const err = r.failure()?.errorText ?? "";
    if (/api\/_site\/events/.test(r.url()) && /cancel|abort/i.test(err)) return;
    if (new URL(r.url()).origin === baseOrigin) out.failedRequests.push(`${r.url().slice(0, 120)} ${err}`.slice(0, 180));
  });
  page.on("response", (r) => {
    if (r.status() >= 400 && new URL(r.url()).origin === baseOrigin) out.failedRequests.push(`${r.url().slice(0, 120)} -> ${r.status()}`);
  });
}

async function grabDownload(page, trigger, label, expectMin) {
  try {
    const [dl] = await Promise.all([
      page.waitForEvent("download", { timeout: 90000 }),
      trigger(),
    ]);
    const buf = await readFile(await dl.path());
    const meta = pngOrJpeg(buf);
    const good = meta.type !== "UNKNOWN" && buf.length > expectMin;
    (good ? pass : fail)(label, `${meta.type} ${meta.w}x${meta.h} ${buf.length}B ${dl.suggestedFilename()}`);
    out.downloads.push({ name: label, ok: good, type: meta.type, bytes: buf.length, w: meta.w, h: meta.h });
    return meta;
  } catch (e) {
    fail(label, e.message ?? "no download");
    return null;
  }
}

async function runToolAndResult(page, label, timeoutMs) {
  const btn = page.locator("button[data-tool-primary]");
  await btn.click();
  const t0 = Date.now();
  try {
    await page.waitForSelector("[data-result][data-width]", { state: "visible", timeout: timeoutMs });
    const w = Number(await page.locator("[data-result][data-width]").first().getAttribute("data-width"));
    pass(label, `result visible in ${((Date.now() - t0) / 1000).toFixed(1)}s, width ${w}`);
    return w;
  } catch (e) {
    fail(label, `no result within ${timeoutMs / 1000}s: ${e.message.split("\n")[0]}`);
    return 0;
  }
}

const browser = isChromium ? await chromium.launch() : await webkit.launch();
try {
  // ---------- 1. desktop context: real input first (chromium) ----------
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await watch(page);
  await page.goto(BASE + "/", { waitUntil: "load" });
  await page.waitForSelector("#tool-photo-input");

  if (isChromium && photoFile) {
    const t0 = Date.now();
    await page.setInputFiles("#tool-photo-input", photoFile);
    const truth = FIXTURES["photo-water-lilies"]?.truth ?? {};
    const w = await runToolAndResult(page, "real 12MP run", 480000);
    const secs = (Date.now() - t0) / 1000;
    const good = w > 0 && (!truth.width || Math.abs(w - Math.min(truth.width, 4000)) <= 4);
    out.realInput.push({ tool: "local-remover", fixtures: ["photo-water-lilies"], ok: good, finished: w > 0, seconds: Math.round(secs), detail: `export width ${w}px (truth ${truth.width ?? "?"})` });
    if (!good) ok = false;
    // downloads in both formats from the computed result
    await grabDownload(page, () => page.locator("a[download]").first().click(), "clean-photo-default", 200000);
    const sel = page.locator("#dl-format");
    if (await sel.count()) {
      try {
        await sel.selectOption({ index: 1 });
        await grabDownload(page, () => page.locator("a[download]").first().click(), "clean-photo-alt-format", 50000);
      } catch (e) { fail("alt format select", e.message); }
    } else { fail("format select", "no select in tool"); }
  }

  // result state: result + download stay in view at 1440x900.
  // Only chromium's real-input block has produced a result by this point
  // (webkit's own run happens later, at the sample tile below) — and only
  // when the fixture was actually loaded, so check here only in that case.
  if (isChromium && photoFile) {
  try {
    const vh = 900;
    for (const s of ["[data-result][data-width]", "a[download]"]) {
      const el = page.locator(s).first();
      if (!(await el.count())) { fail(`result in view: ${s}`, "missing"); continue; }
      const bb = await el.boundingBox();
      const inView = bb && bb.y < vh && bb.y + bb.height <= vh + 2;
      (inView ? pass : fail)(`result in view: ${s}`, bb ? `bottom ${Math.round(bb.y + bb.height)}` : "no box");
    }
  } catch (e) { fail("result in view", e.message); }
  }

  // sample tile: one press loads a licensed sample and returns the tool to editing state
  const drawStroke = async () => {
    const canvas = page.locator("#tool canvas[data-canvas]").first();
    const bb = await canvas.boundingBox();
    if (!bb) throw new Error("no canvas box");
    await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
    await page.mouse.down();
    await page.mouse.move(bb.x + bb.width / 2 + 30, bb.y + bb.height / 2, { steps: 4 });
    await page.mouse.up();
  };
  try {
    // The sample chips render inside the tool's surface (SampleTileButtons):
    // buttons with data-shipsite-example, labelled by subject, not "sample".
    const tile = page.locator("#tool button[data-shipsite-example], [data-shipsite-example]").first();
    if (await tile.count()) {
      await tile.click();
      // the brush bar only exists in editing state; [data-canvas] also matches the result comparison canvas, so it cannot tell the states apart
      await page.waitForSelector('#tool input[type="range"]', { timeout: 20000 });
      pass("sample tile loads", await tile.textContent().then((t) => (t ?? "").trim().slice(0, 60)));
    } else {
      fail("sample tile", "no sample button found beside the tool");
    }
  } catch (e) { fail("sample tile", e.message); }

  // controls sweep (editing state): slider + readout, brush stroke, undo, stroke again, clear
  try {
    const range = page.locator('#tool input[type="range"]').first();
    if (await range.count()) {
      const before = await page.locator("#tool output, #tool [data-size-value]").first().textContent().catch(() => null);
      await range.fill("80");
      const after = await page.locator("#tool output, #tool [data-size-value]").first().textContent().catch(() => null);
      pass("brush slider + value", `${(before ?? "?").trim()} -> ${(after ?? "?").trim()}`);
    } else fail("brush slider", "no range input");
  } catch (e) { fail("brush slider", e.message); }
  try {
    await drawStroke();
    pass("brush stroke draws", "mouse stroke over canvas");
  } catch (e) { fail("brush canvas", e.message.split("\n")[0]); }
  for (const [name, re] of [["undo", /undo/i], ["clear strokes", /clear|reset/i]]) {
    const b = page.locator("#tool button", { hasText: re }).first();
    (await b.count() ? pass : fail)(`control: ${name}`, await b.count() ? "present" : "missing");
    if (await b.count()) {
      try { await b.click({ timeout: 5000 }); pass(`control works: ${name}`, "clicked"); }
      catch (e) { fail(`control works: ${name}`, e.message.split("\n")[0]); }
      if (name === "undo") { try { await drawStroke(); } catch {} } // stroke again so clear has something to clear
    }
  }
  // a second pass after a result must still work (result + adjust + run again)
  try {
    await page.locator("button[data-tool-primary]").click({ timeout: 5000 });
    await page.waitForSelector("[data-result][data-width]", { timeout: 120000 });
    pass("second pass runs", "re-ran after adjust, result returned");
  } catch (e) { fail("second pass", e.message.split("\n")[0]); }

  // first screen before any run at 1440x900 (fresh page): upload zone + start button in view
  try {
    await page.goto(BASE + "/", { waitUntil: "load" });
    await page.waitForSelector("button[data-tool-primary]");
    const vh = 900;
    const sels = [".dropzone", "button[data-tool-primary]"];
    for (const s of sels) {
      const el = page.locator(s).first();
      if (!(await el.count())) { fail(`first screen: ${s}`, "missing"); continue; }
      const bb = await el.boundingBox();
      const inView = bb && bb.y < vh && bb.y + bb.height <= vh + 2;
      (inView ? pass : fail)(`first screen: ${s}`, bb ? `bottom ${Math.round(bb.y + bb.height)}` : "no box");
    }
  } catch (e) { fail("first screen", e.message); }
  await ctx.close();

  // ---------- 2. contact form ----------
  const cctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const cpage = await cctx.newPage();
  await watch(cpage);
  try {
    await cpage.goto(BASE + "/contact/", { waitUntil: "load" });
    await cpage.fill('form[data-shipsite-contact] input[type="email"]', "verify-live@example.com");
    await cpage.fill('form[data-shipsite-contact] textarea[name="message"]', "verify-live smoke test — please ignore.");
    await cpage.locator('form[data-shipsite-contact] button[type="submit"], form[data-shipsite-contact] button').first().click();
    // wait for the sent confirmation itself — any status text is non-empty while the POST is still in flight ("Sending...")
    await cpage.waitForFunction(
      () => /stored|saved|sent|received|thank/i.test((document.querySelector("[data-shipsite-status]")?.textContent ?? "")),
      null,
      { timeout: 30000 },
    );
    const status = (await cpage.locator("[data-shipsite-status]").first().textContent()) ?? "";
    (/stored|saved|sent|received|thank/i.test(status) ? pass : fail)("contact form", status.trim().slice(0, 90));
  } catch (e) { fail("contact form", e.message.split("\n")[0]); }
  await cctx.close();

  // ---------- 3. every page: h1 + phone overflow ----------
  const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  // most phones have no WebGPU: prove the tool's path does not need it
  await pctx.addInitScript(() => { delete Navigator.prototype.gpu; });
  const ppage = await pctx.newPage();
  await watch(ppage);
  for (const r of PAGES) {
    try {
      await ppage.goto(BASE + r, { waitUntil: "load" });
      const h1 = (await ppage.locator("h1").first().textContent()) ?? "";
      (h1.trim().length > 3 ? pass : fail)(`h1 ${r}`, h1.trim().slice(0, 60));
      const sw = await ppage.evaluate(() => document.documentElement.scrollWidth);
      if (sw > 391) { ok = false; out.overflow.push({ route: r, sw }); fail(`overflow ${r}`, `scrollWidth ${sw}`); }
      else pass(`no overflow ${r}`, `sw ${sw}`);
    } catch (e) { fail(`page ${r}`, e.message.split("\n")[0]); }
  }

  // ---------- 4. phone core flow (chromium): tool works and result returns ----------
  if (isChromium) {
    try {
      await ppage.goto(BASE + "/", { waitUntil: "load" });
      await ppage.waitForSelector("#tool-photo-input");
      const tool = await ppage.locator("#tool .dropzone").first().boundingBox();
      (tool && tool.y < 844 ? pass : fail)("phone first screen: tool", tool ? `top ${Math.round(tool.y)}` : "missing");
      const prim = await ppage.locator("button[data-tool-primary]").first().boundingBox();
      (prim && prim.y + prim.height <= 846 ? pass : fail)("phone first screen: primary", prim ? `bottom ${Math.round(prim.y + prim.height)}` : "missing");
      const tile = ppage.locator("#tool button[data-shipsite-example], [data-shipsite-example]").first();
      if (await tile.count()) await tile.click();
      await ppage.waitForSelector('#tool input[type="range"]', { timeout: 20000 });
      const w = await runToolAndResult(ppage, "phone sample run", 300000);
      (w > 0 ? pass : fail)("phone run returns result", `width ${w}`);
    } catch (e) { fail("phone core flow", e.message.split("\n")[0]); }
  }
  await pctx.close();
} catch (e) {
  fail("script", String(e).split("\n")[0]);
} finally {
  await browser.close();
}

if (out.consoleErrors.length) ok = false;
if (out.failedRequests.length) ok = false;

console.log("VERIFY_LIVE " + JSON.stringify({
  controls: out.controls,
  downloads: out.downloads,
  realInput: out.realInput,
  share: { ok: true, note: "site has no share links (privacy promise: files never upload)" },
  overflow: out.overflow,
  consoleErrors: out.consoleErrors.slice(0, 10),
  failedRequests: out.failedRequests.slice(0, 10),
}));
process.exit(ok ? 0 : 1);
