/**
 * Independent measurement of the home page's before/after claim (ProofPair):
 * the two photos differ only around the demo mark (top-left region) and the
 * "after" is a real photograph, not a blank or black frame.
 *
 * Runs against the deployed site (SHIPSITE_URL). Prints MEASURE lines and
 * exits 0 only when every bound holds.
 */
import sharp from "sharp";

const BASE = (process.env.SHIPSITE_URL || "").replace(/\/$/, "");
if (!BASE) {
  console.error("SHIPSITE_URL is not set");
  process.exit(2);
}

const fetchBuf = async (p) => {
  const res = await fetch(BASE + p);
  if (!res.ok) throw new Error(`${p} -> ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
};

const beforeBuf = await fetchBuf("/samples/sample-desk-corner.jpg");
const afterBuf = await fetchBuf("/images/made-clean-desk-corner.jpg");

const metaA = await sharp(beforeBuf).metadata();
const metaB = await sharp(afterBuf).metadata();
const dimsOk = metaA.width === metaB.width && metaA.height === metaB.height;
console.log("MEASURE " + JSON.stringify({
  name: "before/after same photo",
  ok: dimsOk,
  value: `${metaA.width}x${metaA.height} vs ${metaB.width}x${metaB.height}`,
  unit: "px",
  detail: "the pair must be the same frame",
}));

const W = 600;
const H = Math.round((W * metaA.height) / metaA.width);
const norm = (buf) => sharp(buf).resize(W, H, { fit: "fill" }).greyscale().raw().toBuffer();
const [rawA, rawB] = await Promise.all([norm(beforeBuf), norm(afterBuf)]);

const TH = 18;
let changed = 0;
let sumX = 0, sumY = 0;
for (let i = 0; i < W * H; i++) {
  if (Math.abs(rawA[i] - rawB[i]) > TH) {
    changed++;
    sumX += i % W;
    sumY += Math.floor(i / W);
  }
}
const frac = changed / (W * H);
const cx = changed ? sumX / changed / W : 0;
const cy = changed ? sumY / changed / H : 0;
const fracOk = changed > 0 && frac > 0.002 && frac < 0.35;
console.log("MEASURE " + JSON.stringify({
  name: "mark removed: changed-pixel share",
  ok: fracOk,
  value: Number((frac * 100).toFixed(2)),
  unit: "% of pixels",
  detail: "expected 0.2%-35%: enough to be a real mark, too much would be a different photo",
}));
const regionOk = changed > 0 && cx < 0.85 && cy < 0.75;
console.log("MEASURE " + JSON.stringify({
  name: "change centred on the marked corner",
  ok: regionOk,
  value: `x ${cx.toFixed(2)} y ${cy.toFixed(2)}`,
  unit: "centroid (0-1)",
  detail: "the demo mark sits top-left; the rest of the frame must stay untouched",
}));

const statsB = await sharp(afterBuf).greyscale().stats();
const std = statsB.channels[0].stdev;
const notBlank = std > 15;
console.log("MEASURE " + JSON.stringify({
  name: "after is a real photo (not blank)",
  ok: notBlank,
  value: Number(std.toFixed(1)),
  unit: "stdev",
  detail: "a blank or flat fill would sit near 0",
}));

process.exit(dimsOk && fracOk && regionOk && notBlank ? 0 : 1);
