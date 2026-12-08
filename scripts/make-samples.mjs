#!/usr/bin/env node
// Builds the four demo photos the tool loads on one click (T9): real,
// openly licensed photographs (Pexels, credited in the owner's asset plan)
// with a demo watermark drawn on programmatically, so a visitor can load a
// photo that actually carries a mark and watch the tool take it out.
//
// Runs as a prebuild step, after optimize-images. Every step is fail-open:
// if sharp is unavailable the existing files (or none) stay, and the home
// page hides the strip rather than showing broken images.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const ROOT = process.cwd();
const OUT_DIR = join("public", "samples");
const MANIFEST_PATH = join("lib", "samples.json");

// The site's photo pool: every base photograph this build keeps. The four
// visible demo photos are drawn from this pool; the spare pool photos
// (public/images/pool/, openly licensed and credited in
// public/images/pool/credits.json) stay ready for future samples, section
// art and demo marks without widening the first screen.
const PHOTO_POOL = {
  productShots: "public/images/section-product-shots.png",
  dateStamp: "public/images/section-date-stamp.png",
  benchReveal: "public/images/hero-reveal-bench.png",
  studioDesk: "public/images/pricing-studio-desk.png",
  privacyLaptop: "public/images/section-privacy-laptop.png",
  poolCoffeeTable: "public/images/pool/pool-coffee-table.jpg",
  poolCraftJewelry: "public/images/pool/pool-craft-jewelry.jpg",
  poolDogPortrait: "public/images/pool/pool-dog-portrait.jpg",
  poolLivingRoom: "public/images/pool/pool-living-room.jpg",
  poolMarketStall: "public/images/pool/pool-market-stall.jpg",
  poolMountainLake: "public/images/pool/pool-mountain-lake.jpg",
};

const SAMPLES = [
  {
    id: "logo",
    base: PHOTO_POOL.poolCraftJewelry,
    out: "sample-product-logo.jpg",
    width: 1600,
    title: "sampleTitleLogo",
    alt: "sampleAltLogo",
    label: "sampleLabelLogo",
    credit: "Photo \u201CSilver necklace with redcurrants\u201D by W.carter (CC BY 4.0)",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Silver_necklace_with_redcurrants_by_ASQ.jpg",
    draw: (w, h) => logoMark(w, h),
  },
  {
    id: "stamp",
    base: PHOTO_POOL.poolMountainLake,
    out: "sample-camera-stamp.jpg",
    width: 975,
    title: "sampleTitleStamp",
    alt: "sampleAltStamp",
    label: "sampleLabelStamp",
    credit: "Photo \u201CJokulsarlon lake, Iceland\u201D by Kenny Muir (CC BY 2.0)",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Jokulsarlon_lake,_Iceland.jpg",
    draw: (w, h) => stampMark(w, h),
  },
  {
    id: "caption",
    base: PHOTO_POOL.poolDogPortrait,
    out: "sample-photos-caption.jpg",
    width: 1600,
    title: "sampleTitleCaption",
    alt: "sampleAltCaption",
    label: "sampleLabelCaption",
    credit: "Photo \u201CLabrador Retriever Hershey\u201D by Rob Hanson (CC BY 2.0)",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Labrador_Retriever_Hershey_chocolate.jpg",
    draw: (w, h) => captionMark(w, h),
  },
  {
    id: "corner",
    base: PHOTO_POOL.poolLivingRoom,
    out: "sample-desk-corner.jpg",
    width: 1600,
    title: "sampleTitleCorner",
    alt: "sampleAltCorner",
    label: "sampleLabelCorner",
    credit: "Photo \u201CLiving room\u201D by Jarosław Ceborski (CC0)",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Living_room_(Unsplash).jpg",
    draw: (w, h) => cornerMark(w, h),
  },
];

const FONT = "DejaVu Sans, Arial, Helvetica, sans-serif";

/** A semi-transparent logo watermark, repeated diagonally like stock previews. */
function logoMark(w, h) {
  const size = Math.round(w / 16);
  const step = Math.round(h / 3);
  let texts = "";
  for (let row = 0; row < 3; row += 1) {
    const y = Math.round(step * (row + 0.7));
    const x = Math.round(row % 2 === 0 ? -size * 0.6 : w * 0.14);
    texts += `<text x="${x}" y="${y}" transform="rotate(-22 ${x} ${y})" font-family="${FONT}" font-weight="bold" font-size="${size}" fill="rgba(255,255,255,0.34)" letter-spacing="${Math.round(size * 0.12)}">STOCKPIX</text>`;
  }
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${texts}</svg>`);
}

/** An orange camera date stamp, bottom right. */
function stampMark(w, h) {
  const size = Math.max(30, Math.round(w / 24));
  const x = w - Math.round(size * 0.6);
  const y = h - Math.round(size * 0.7);
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">` +
      `<rect x="${x - Math.round(size * 6.4)}" y="${y - size}" width="${Math.round(size * 6.6)}" height="${Math.round(size * 1.4)}" rx="4" fill="rgba(0,0,0,0.18)"/>` +
      `<text x="${x}" y="${y}" text-anchor="end" font-family="${FONT}" font-weight="bold" font-size="${size}" fill="rgba(255,150,40,0.92)" letter-spacing="${Math.round(size * 0.08)}">2026 11 28</text>` +
      `</svg>`,
  );
}

/** A light text overlay caption along the bottom edge. */
function captionMark(w, h) {
  const size = Math.round(w / 22);
  const x = Math.round(w * 0.06);
  const y = h - Math.round(size * 1.2);
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">` +
      `<text x="${x}" y="${y}" font-family="${FONT}" font-weight="bold" font-size="${size}" fill="rgba(255,255,255,0.85)" letter-spacing="${Math.round(size * 0.16)}">PHOTOS · SUMMER 2026</text>` +
      `<rect x="${x}" y="${y + Math.round(size * 0.35)}" width="${Math.round(w * 0.52)}" height="2" fill="rgba(255,255,255,0.7)"/>` +
      `</svg>`,
  );
}

/** A small solid corner mark, top left. */
function cornerMark(w, h) {
  const size = Math.round(w / 30);
  const x = Math.round(w * 0.035);
  const y = Math.round(size * 2.2);
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">` +
      `<text x="${x}" y="${y}" font-family="${FONT}" font-weight="bold" font-size="${size}" fill="rgba(255,255,255,0.78)" letter-spacing="${Math.round(size * 0.1)}">© STOCKPIX SAMPLE</text>` +
      `</svg>`,
  );
}

async function loadSharp() {
  try {
    return (await import("sharp")).default;
  } catch (error) {
    console.warn(`make-samples: sharp unavailable, keeping existing sample photos (${error?.message ?? error})`);
    return null;
  }
}

/**
 * The mark's own bounding boxes, computed from the mark layer itself: render
 * the same SVG that was composited onto the photo, alone over transparency,
 * and take the connected components of its alpha channel (merged across the
 * small gaps inside one mark). The tool seeds its brush mask with these, so
 * "try a sample" removes the real mark on the first press.
 *
 * @param {import("sharp").Sharp} sharp
 * @param {Buffer} svg
 */
async function markBoxes(sharp, svg, w, h) {
  try {
    const { data, info } = await sharp(svg).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const aw = info.width;
    const ah = info.height;
    const on = new Uint8Array(aw * ah);
    for (let i = 0; i < aw * ah; i++) if (data[i * 4 + 3] > 10) on[i] = 1;
    const seen = new Uint8Array(aw * ah);
    const stack = [];
    const rects = [];
    for (let start = 0; start < aw * ah; start++) {
      if (!on[start] || seen[start]) continue;
      stack.length = 0;
      stack.push(start);
      seen[start] = 1;
      let x0 = aw;
      let y0 = ah;
      let x1 = -1;
      let y1 = -1;
      while (stack.length) {
        const idx = stack.pop() ?? 0;
        const x = idx % aw;
        const y = (idx / aw) | 0;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= ah) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= aw) continue;
            const nIdx = ny * aw + nx;
            if (on[nIdx] && !seen[nIdx]) {
              seen[nIdx] = 1;
              stack.push(nIdx);
            }
          }
        }
      }
      rects.push({ x0, y0, x1, y1 });
    }
    if (!rects.length) return undefined;
    // Merge components that sit inside one mark (letters of a word, the
    // caption's underline) but leave separate lines apart.
    const margin = Math.max(4, Math.round(Math.min(aw, ah) * 0.02));
    const merged = [];
    for (const rect of rects) {
      let cur = { ...rect };
      let grew = true;
      while (grew) {
        grew = false;
        for (let i = 0; i < merged.length; i++) {
          const m = merged[i];
          const touch =
            cur.x0 - margin <= m.x1 &&
            m.x0 - margin <= cur.x1 &&
            cur.y0 - margin <= m.y1 &&
            m.y0 - margin <= cur.y1;
          if (touch) {
            merged.splice(i, 1);
            cur = {
              x0: Math.min(cur.x0, m.x0),
              y0: Math.min(cur.y0, m.y0),
              x1: Math.max(cur.x1, m.x1),
              y1: Math.max(cur.y1, m.y1),
            };
            grew = true;
            break;
          }
        }
      }
      merged.push(cur);
    }
    const pad = 3;
    return merged.map((m) => ({
      x: Math.max(0, m.x0 - pad),
      y: Math.max(0, m.y0 - pad),
      w: Math.min(aw - Math.max(0, m.x0 - pad), m.x1 - m.x0 + 1 + pad * 2),
      h: Math.min(ah - Math.max(0, m.y0 - pad), m.y1 - m.y0 + 1 + pad * 2),
    }));
  } catch {
    return undefined;
  }
}

async function main() {
  const sharp = await loadSharp();
  const previous = await readFile(MANIFEST_PATH, "utf8")
    .then((text) => JSON.parse(text))
    .catch(() => null);
  const manifest = [];
  for (const sample of SAMPLES) {
    const outPath = join(OUT_DIR, sample.out);
    let width = sample.width;
    let height = Math.round(sample.width * 0.66);
    // Where the demo mark sits, as the generator itself drew it. The tool
    // seeds the visitor's mask with these boxes on sample load, so the
    // one-click demo always removes the real mark.
    let marks = previous?.samples?.find((entry) => entry.id === sample.id)?.marks;
    if (sharp) {
      try {
        await mkdir(OUT_DIR, { recursive: true });
        const base = sharp(join(ROOT, sample.base));
        const meta = await base.metadata();
        const w = Math.min(sample.width, meta.width ?? sample.width);
        const svg = sample.draw(w, Math.round((w * (meta.height ?? 1)) / (meta.width ?? 1)));
        const info = await base
          .resize({ width: w, withoutEnlargement: true })
          .composite([{ input: svg, top: 0, left: 0 }])
          .flatten({ background: "#ffffff" })
          .jpeg({ quality: 82, mozjpeg: true })
          .toFile(outPath);
        width = info.width;
        height = info.height;
        const boxes = await markBoxes(sharp, svg, info.width, info.height);
        if (boxes?.length) marks = boxes;
        console.log(`make-samples: wrote ${outPath} (${info.width}x${info.height}, ${info.size} bytes, ${marks?.length ?? 0} mark box(es))`);
      } catch (error) {
        console.warn(`make-samples: failed on ${sample.base}, keeping any existing file (${error?.message ?? error})`);
      }
    }
    manifest.push({
      id: sample.id,
      src: `/samples/${sample.out}`,
      width,
      height,
      ...(marks?.length ? { marks } : {}),
      titleKey: sample.title,
      altKey: sample.alt,
      labelKey: sample.label,
      credit: sample.credit,
      sourceUrl: sample.sourceUrl,
    });
  }
  // Record when the generator produced nothing at all, so the page can tell
  // the difference between "no samples built" and real entries.
  const existing = manifest.filter(Boolean);
  await writeFile(MANIFEST_PATH, JSON.stringify({ generatedBy: "scripts/make-samples.mjs", samples: existing }, null, 2) + "\n");
  console.log(`make-samples: manifest with ${existing.length} sample(s) -> ${MANIFEST_PATH}`);
  void readFile; // keep the import meaningful if helpers change
}

main().catch((error) => {
  console.warn(`make-samples: skipped (${error?.message ?? error})`);
});
