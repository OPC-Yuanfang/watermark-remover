// The removal engine: mask-aware diffusion inpainting, in plain typed
// arrays. This is the real computation that runs when a visitor presses
// "Remove the mark" — the pixels around the brushed mask are read, the
// masked pixels are rebuilt from them (onion-peel fill, then a Laplace
// smoothing pass over the mask only), and a measured amount of grain from
// the surrounding surface is put back so the patch does not look plastic.
// It mutates the region RGBA data in place and yields to the event loop
// between passes, so the page stays usable and a run can be cancelled.

export type InpaintOptions = {
  onProgress?: (fraction: number) => void;
  isCancelled?: () => boolean;
};

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** Fill the masked pixels of a region from its own surroundings.
 * `mask[i]` is 1 where the photo must be rebuilt, 0 where it must be kept.
 * Returns false when the run was cancelled, true otherwise. */
export async function inpaintRegion(
  region: Uint8ClampedArray,
  rw: number,
  rh: number,
  mask: Uint8Array,
  options: InpaintOptions = {},
): Promise<boolean> {
  const n = rw * rh;
  if (n === 0) return true;
  const { onProgress, isCancelled } = options;

  const known = new Uint8Array(n);
  let unknown = 0;
  let seedR = 0;
  let seedG = 0;
  let seedB = 0;
  let seedA = 0;
  let seedCount = 0;
  for (let i = 0; i < n; i += 1) {
    if (mask[i]) {
      unknown += 1;
    } else {
      known[i] = 1;
      seedCount += 1;
    }
  }
  if (unknown === 0) return true;
  if (unknown === n || seedCount === 0) {
    // The whole region is masked — there are no surrounding pixels to read,
    // so the honest result is to keep the pixels as they are.
    return true;
  }

  const r = new Float32Array(n);
  const g = new Float32Array(n);
  const b = new Float32Array(n);
  const a = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    if (known[i]) {
      const p = i * 4;
      r[i] = region[p];
      g[i] = region[p + 1];
      b[i] = region[p + 2];
      a[i] = region[p + 3];
      seedR += region[p];
      seedG += region[p + 1];
      seedB += region[p + 2];
      seedA += region[p + 3];
    }
  }
  const meanR = seedR / seedCount;
  const meanG = seedG / seedCount;
  const meanB = seedB / seedCount;
  const meanA = seedA / seedCount;

  // Phase 1 — onion peel: repeatedly give every masked pixel the average of
  // its known neighbours, working in from the boundary of the mask.
  const NX = [-1, 0, 1, -1, 1, -1, 0, 1];
  const NY = [-1, -1, -1, 0, 0, 1, 1, 1];
  const filled = new Int32Array(n);
  let remaining = unknown;
  let pass = 0;
  while (remaining > 0 && pass < 400) {
    let filledCount = 0;
    for (let y = 0; y < rh; y += 1) {
      const rowBase = y * rw;
      for (let x = 0; x < rw; x += 1) {
        const i = rowBase + x;
        if (known[i] || !mask[i]) continue;
        let cr = 0;
        let cg = 0;
        let cb = 0;
        let ca = 0;
        let count = 0;
        for (let k = 0; k < 8; k += 1) {
          const nx = x + NX[k];
          const ny = y + NY[k];
          if (nx < 0 || ny < 0 || nx >= rw || ny >= rh) continue;
          const j = ny * rw + nx;
          if (!known[j]) continue;
          cr += r[j];
          cg += g[j];
          cb += b[j];
          ca += a[j];
          count += 1;
        }
        if (count > 0) {
          r[i] = cr / count;
          g[i] = cg / count;
          b[i] = cb / count;
          a[i] = ca / count;
          filled[filledCount] = i;
          filledCount += 1;
        }
      }
    }
    if (filledCount === 0) break;
    for (let k = 0; k < filledCount; k += 1) known[filled[k]] = 1;
    remaining -= filledCount;
    pass += 1;
    if (pass % 4 === 0) {
      onProgress?.(Math.min(0.45, 0.1 + (unknown - remaining) / unknown * 0.35));
      await tick();
      if (isCancelled?.()) return false;
    }
  }
  if (remaining > 0) {
    for (let i = 0; i < n; i += 1) {
      if (mask[i] && !known[i]) {
        r[i] = meanR;
        g[i] = meanG;
        b[i] = meanB;
        a[i] = meanA;
        known[i] = 1;
      }
    }
  }
  onProgress?.(0.5);
  await tick();
  if (isCancelled?.()) return false;

  // Phase 2 — Laplace smoothing over the mask only (Gauss-Seidel): the fill
  // becomes a smooth membrane bounded by the real pixels around it.
  const maskedIdx = new Int32Array(unknown);
  let mi = 0;
  for (let i = 0; i < n; i += 1) if (mask[i]) maskedIdx[mi++] = i;
  const iterations = n > 900_000 ? 14 : n > 320_000 ? 26 : 48;
  for (let it = 0; it < iterations; it += 1) {
    for (let k = 0; k < maskedIdx.length; k += 1) {
      const i = maskedIdx[k];
      const x = i % rw;
      const y = (i - x) / rw;
      let cr = 0;
      let cg = 0;
      let cb = 0;
      let ca = 0;
      let count = 0;
      if (x > 0) { const j = i - 1; cr += r[j]; cg += g[j]; cb += b[j]; ca += a[j]; count += 1; }
      if (x < rw - 1) { const j = i + 1; cr += r[j]; cg += g[j]; cb += b[j]; ca += a[j]; count += 1; }
      if (y > 0) { const j = i - rw; cr += r[j]; cg += g[j]; cb += b[j]; ca += a[j]; count += 1; }
      if (y < rh - 1) { const j = i + rw; cr += r[j]; cg += g[j]; cb += b[j]; ca += a[j]; count += 1; }
      if (count > 0) {
        r[i] = cr / count;
        g[i] = cg / count;
        b[i] = cb / count;
        a[i] = ca / count;
      }
    }
    if (it % 4 === 0) {
      onProgress?.(0.5 + ((it + 1) / iterations) * 0.4);
      await tick();
      if (isCancelled?.()) return false;
    }
  }

  // Phase 3 — grain: measure how textured the ring of real pixels around the
  // mask is, and give the rebuilt patch the same energy so it does not read
  // as a smooth plastic patch.
  let sum = 0;
  let sumSq = 0;
  let ringCount = 0;
  for (let y = 0; y < rh; y += 1) {
    for (let x = 0; x < rw; x += 1) {
      const i = y * rw + x;
      if (!known[i] || mask[i]) continue;
      let touchesMask = false;
      let neighbourLum = 0;
      let neighbourCount = 0;
      for (let k = 0; k < 4; k += 1) {
        const nx = x + (k === 0 ? -1 : k === 1 ? 1 : 0);
        const ny = y + (k === 2 ? -1 : k === 3 ? 1 : 0);
        if (nx < 0 || ny < 0 || nx >= rw || ny >= rh) continue;
        const j = ny * rw + nx;
        const p = j * 4;
        neighbourLum += (region[p] + region[p + 1] + region[p + 2]) / 3;
        neighbourCount += 1;
        if (mask[j]) touchesMask = true;
      }
      if (!touchesMask || neighbourCount === 0) continue;
      const p = i * 4;
      const lum = (region[p] + region[p + 1] + region[p + 2]) / 3;
      const diff = lum - neighbourLum / neighbourCount;
      sum += diff;
      sumSq += diff * diff;
      ringCount += 1;
    }
  }
  let amp = 2.5;
  if (ringCount > 8) {
    const mean = sum / ringCount;
    const variance = Math.max(0, sumSq / ringCount - mean * mean);
    amp = Math.min(15, Math.max(1.5, Math.sqrt(variance) * 0.65));
  }
  for (let k = 0; k < maskedIdx.length; k += 1) {
    const i = maskedIdx[k];
    const p = i * 4;
    const noise = (hash01(i) + hash01(i * 2654435761 % 4294967296) + hash01(i + 0x9e3779b9) - 1.5) / 1.5 * amp;
    region[p] = clamp255(r[i] + noise);
    region[p + 1] = clamp255(g[i] + noise);
    region[p + 2] = clamp255(b[i] + noise);
    region[p + 3] = clamp255(a[i]);
  }
  onProgress?.(1);
  return true;
}

function clamp255(value: number): number {
  return value < 0 ? 0 : value > 255 ? 255 : value;
}

function hash01(x: number): number {
  let h = (x | 0) * 747796405 + 2891336453;
  h = ((h >>> 24) ^ h) * 2654435761;
  h = (h ^ (h >>> 16)) >>> 0;
  return (h % 10_000) / 10_000;
}
