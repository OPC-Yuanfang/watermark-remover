#!/usr/bin/env node
// Builds the "after" half of the home page's before/after pair: it runs the
// same inpaint engine the page ships (components/native/local-remover/
// inpaint.ts, compiled here to CommonJS) over the corner-caption sample
// photo and saves the cleaned JPEG. What the pair shows is this tool's real
// output, produced the way a visitor's run produces it.
//
// One-off build step: the result is committed, so a rebuild does not need to
// rerun it. Fail-open like make-samples: without sharp, the existing file
// stays and the page still renders.
const { execSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

async function main() {
  let sharp;
  try {
    sharp = require("sharp");
  } catch (error) {
    console.warn(`make-after: sharp unavailable, keeping the existing after photo (${error?.message ?? error})`);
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

  const SRC = "public/samples/sample-desk-corner.jpg";
  const OUT = "public/images/made-clean-desk-corner.jpg";

  const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;

  // The demo caption's box, from cornerMark() in scripts/make-samples.mjs:
  // font-size w/30 at (0.035w, 2.2 * size), letter-spacing 0.1 * size.
  // The mask is padded the way a visitor's brush stroke would be.
  const size = Math.round(w / 30);
  const x0 = Math.round(w * 0.035) - Math.round(size * 0.4);
  const y0 = Math.round(size * 2.2 - size * 0.95);
  const textWidth = Math.round(17 * size * 0.62 + 16 * size * 0.1);
  const x1 = x0 + textWidth + Math.round(size * 0.8);
  const y1 = Math.round(size * 2.2 + size * 0.35);
  const mask = new Uint8Array(w * h);
  let masked = 0;
  for (let y = Math.max(0, y0); y < Math.min(h, y1); y += 1) {
    for (let x = Math.max(0, x0); x < Math.min(w, x1); x += 1) {
      mask[y * w + x] = 1;
      masked += 1;
    }
  }
  console.log(`make-after: masking ${masked}px (${x1 - x0}x${y1 - y0} at ${x0},${y0}) of ${w}x${h}`);

  const before = Buffer.from(data);
  const ok = await inpaintRegion(data, w, h, mask);
  if (!ok) throw new Error("inpaint cancelled");

  let diff = 0;
  for (let i = 0; i < w * h; i += 1) {
    if (mask[i]) diff += Math.abs(data[i * 4] - before[i * 4]);
  }
  console.log(`make-after: mean R change inside the mask: ${(diff / masked).toFixed(1)}/255`);

  await sharp(data, { raw: { width: w, height: h, channels: 4 } })
    .jpeg({ quality: 84 })
    .toFile(OUT);
  const stat = fs.statSync(OUT);
  console.log(`make-after: wrote ${OUT} (${w}x${h}, ${stat.size} bytes)`);
}

main().catch((error) => {
  console.warn(`make-after: skipped (${error?.message ?? error})`);
  process.exitCode = 0;
});
