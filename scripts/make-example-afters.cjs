#!/usr/bin/env node
// Builds the "after" halves of the home page's real-example pairs: it runs
// the same inpaint engine the page ships (components/native/local-remover/
// inpaint.ts, compiled here to CommonJS) over the logo, stamp and caption
// sample photos, masking the marks recorded in lib/samples.json, and saves
// the cleaned JPEGs under public/images/. What the pairs show is this
// tool's real output, produced the way a visitor's run produces it.
//
// One-off build step: the results are committed, so a rebuild does not need
// to rerun it. Fail-open like make-after: without sharp, the existing files
// stay and the page still renders.
const { execSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const PAD = 8; // the mask is padded the way a visitor's brush stroke would be

async function main() {
  let sharp;
  try {
    sharp = require("sharp");
  } catch (error) {
    console.warn(`make-example-afters: sharp unavailable, keeping the existing after photos (${error?.message ?? error})`);
    return;
  }

  execSync(
    "npx tsc --outDir .cache/inpaint-build --module commonjs --target es2022 --lib es2022,dom --ignoreConfig --skipLibCheck components/native/local-remover/inpaint.ts",
    { stdio: "inherit" },
  );
  const buildDir = path.resolve(".cache/inpaint-build");
  const enginePath = fs.existsSync(path.join(buildDir, "inpaint.js"))
    ? path.join(buildDir, "inpaint.js")
    : path.join(buildDir, "local-remover", "inpaint.js");
  const { inpaintRegion } = require(enginePath);

  const manifest = JSON.parse(fs.readFileSync("lib/samples.json", "utf8"));
  const jobs = {
    logo: "public/images/made-clean-product-logo.jpg",
    stamp: "public/images/made-clean-camera-stamp.jpg",
    caption: "public/images/made-clean-photos-caption.jpg",
  };
  // The pairs render as small stacked cells, so each one is shown as a crop
  // that frames the mark region: the same pixels as the full clean, just the
  // part a visitor needs to judge. The crop is the marks' bounding box padded
  // 60px, widened/tallened to a display aspect (clamped 1.2–3.0) that still
  // covers the whole union.
  function cropRect(marks, w, h) {
    const x0 = Math.max(0, Math.min(...marks.map((m) => m.x)) - 60);
    const y0 = Math.max(0, Math.min(...marks.map((m) => m.y)) - 60);
    const x1 = Math.min(w, Math.max(...marks.map((m) => m.x + m.w)) + 60);
    const y1 = Math.min(h, Math.max(...marks.map((m) => m.y + m.h)) + 60);
    const uw = x1 - x0;
    const uh = y1 - y0;
    const aspect = Math.min(3, Math.max(1.2, uw / uh));
    let cw = Math.max(uw, uh * aspect);
    let ch = Math.max(uh, cw / aspect);
    cw = Math.min(cw, w);
    ch = Math.min(ch, h);
    const left = Math.max(0, Math.min(Math.round((x0 + x1) / 2 - cw / 2), w - cw));
    const top = Math.max(0, Math.min(Math.round((y0 + y1) / 2 - ch / 2), h - ch));
    return { left, top, width: cw, height: ch };
  }


  for (const sample of manifest.samples ?? []) {
    const out = jobs[sample.id];
    if (!out) continue; // corner already has its pair from make-after.cjs
    const src = `public${sample.src}`;
    const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const { width: w, height: h } = info;

    const mask = new Uint8Array(w * h);
    let masked = 0;
    for (const mark of sample.marks ?? []) {
      const x0 = Math.max(0, mark.x - PAD);
      const y0 = Math.max(0, mark.y - PAD);
      const x1 = Math.min(w, mark.x + mark.w + PAD);
      const y1 = Math.min(h, mark.y + mark.h + PAD);
      for (let y = y0; y < y1; y += 1) {
        for (let x = x0; x < x1; x += 1) {
          const i = y * w + x;
          if (!mask[i]) {
            mask[i] = 1;
            masked += 1;
          }
        }
      }
    }
    console.log(`make-example-afters: ${sample.id} — masking ${masked}px of ${w}x${h} (${sample.marks?.length ?? 0} marks)`);

    const before = Buffer.from(data);
    const ok = await inpaintRegion(data, w, h, mask);
    if (!ok) throw new Error(`${sample.id}: inpaint cancelled`);

    let diff = 0;
    for (let i = 0; i < w * h; i += 1) {
      if (mask[i]) diff += Math.abs(data[i * 4] - before[i * 4]);
    }
    console.log(`make-example-afters: ${sample.id} — mean R change inside the mask: ${(diff / masked).toFixed(1)}/255`);

    await sharp(data, { raw: { width: w, height: h, channels: 4 } })
      .jpeg({ quality: 84 })
      .toFile(out);
    const stat = fs.statSync(out);
    console.log(`make-example-afters: wrote ${out} (${w}x${h}, ${stat.size} bytes)`);

    // the pair cells: same pixels, cropped to the mark region
    const rect = cropRect(sample.marks ?? [], w, h);
    const base = `public/images/example-${sample.id}`;
    for (const [label, raw] of [["before", before], ["after", data]]) {
      const cropOut = `${base}-${label}.jpg`;
      await sharp(raw, { raw: { width: w, height: h, channels: 4 } })
        .extract(rect)
        .jpeg({ quality: 84 })
        .toFile(cropOut);
      console.log(
        `make-example-afters: wrote ${cropOut} (${rect.width}x${rect.height} at ${rect.left},${rect.top}, ${fs.statSync(cropOut).size} bytes)`,
      );
    }
  }
}

main().catch((error) => {
  console.warn(`make-example-afters: skipped (${error?.message ?? error})`);
  process.exitCode = 0;
});
