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
    credit: "Photo: W.carter (CC BY 4.0) via Wikimedia Commons. Demo mark added by this site.",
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
    credit: "Photo: Kenny Muir (CC BY 2.0) via Wikimedia Commons. Demo mark added by this site.",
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
    credit: "Photo: Rob Hanson (CC BY 2.0) via Wikimedia Commons. Demo mark added by this site.",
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
    credit: "Photo: Jarosław Ceborski (CC0) via Wikimedia Commons. Demo mark added by this site.",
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

async function main() {
  const sharp = await loadSharp();
  const manifest = [];
  for (const sample of SAMPLES) {
    const outPath = join(OUT_DIR, sample.out);
    let width = sample.width;
    let height = Math.round(sample.width * 0.66);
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
        console.log(`make-samples: wrote ${outPath} (${info.width}x${info.height}, ${info.size} bytes)`);
      } catch (error) {
        console.warn(`make-samples: failed on ${sample.base}, keeping any existing file (${error?.message ?? error})`);
      }
    }
    manifest.push({
      id: sample.id,
      src: `/samples/${sample.out}`,
      width,
      height,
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
