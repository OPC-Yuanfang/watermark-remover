// Builds the /how-to-remove-watermark-from-photo/ worked-example figure from
// the product's own output: the corner-caption sample before the fill
// (samples/sample-desk-corner.jpg) and after it (images/made-clean-desk-corner.jpg,
// produced by scripts/make-after.cjs with this site's inpainting). The marked
// region of both frames is stacked so the reader sees the same crop before and
// after. Run: node scripts/make-guide-figure.cjs
const fs = require("fs");
const sharp = require("sharp");

const BEFORE = "public/samples/sample-desk-corner.jpg";
const AFTER = "public/images/made-clean-desk-corner.jpg";
const OUT = "public/images/guide-before-after.jpg";

async function main() {
  // The mark sits in the top-left corner of the photo (scripts/make-after.cjs
  // paints the caption near x=56, y=117). Crop the corner region from both.
  const region = { left: 0, top: 0, width: 860, height: 340 };
  const before = await sharp(BEFORE).extract(region).toBuffer();
  const after = await sharp(AFTER).extract(region).toBuffer();
  const gap = 6;
  const height = region.height * 2 + gap;
  await sharp({
    create: {
      width: region.width,
      height,
      channels: 3,
      background: { r: 255, g: 255, b: 255 },
    },
  })
    .composite([
      { input: before, top: 0, left: 0 },
      { input: after, top: region.height + gap, left: 0 },
    ])
    .jpeg({ quality: 84 })
    .toBuffer()
    .then((buf) => sharp(buf).resize({ width: 720 }).jpeg({ quality: 84 }).toFile(OUT));
  const stat = fs.statSync(OUT);
  console.log(`make-guide-figure: wrote ${OUT} (${stat.size} bytes)`);
}

main().catch((error) => {
  console.warn(`make-guide-figure: skipped (${error?.message ?? error})`);
  process.exitCode = 1;
});
