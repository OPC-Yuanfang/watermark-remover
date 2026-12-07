// Watermark-region detection, all on-device. A semi-transparent mark (text,
// a logo, a date stamp) lifts the local luminance and adds sharp edges, so it
// shows up in the high-pass residual of the photo. This detector:
//   1. builds the residual against a small box blur,
//   2. thresholds it adaptively (busy photos raise the floor honestly),
//   3. keeps only components that contain strong (high-residual) pixels,
//   4. clusters letter-sized components into text lines the way the eye does,
//   5. and, when a caller asks for a suggestion no matter what, falls back to
//      the single zone that carries the most residual mass — the region a
//      visitor would brush first.
// It is a suggestion engine, not an oracle: the overlay it draws is editable
// before anything is removed.

export type MarkRegion = { x: number; y: number; w: number; h: number };

const MIN_COMPONENT = 8;
const MAX_REGIONS = 4;

function toGray(data: Uint8ClampedArray, w: number, h: number): Float32Array {
  const gray = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    gray[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  }
  return gray;
}

/** Separable box blur; radius 2 fits a watermark stroke at working size. */
function boxBlur(src: Float32Array, w: number, h: number, radius: number): Float32Array {
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  const norm = 1 / (radius * 2 + 1);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let acc = 0;
    for (let dx = -radius; dx <= radius; dx++) acc += src[row + Math.min(w - 1, Math.max(0, dx))];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = acc * norm;
      const outIdx = Math.min(w - 1, x + radius + 1);
      const inIdx = Math.max(0, x - radius);
      acc += src[row + outIdx] - src[row + inIdx];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let dy = -radius; dy <= radius; dy++) acc += tmp[Math.min(h - 1, Math.max(0, dy)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc * norm;
      const outIdx = Math.min(h - 1, y + radius + 1);
      const inIdx = Math.max(0, y - radius);
      acc += tmp[outIdx * w + x] - tmp[inIdx * w + x];
    }
  }
  return out;
}

function residualOf(data: Uint8ClampedArray, w: number, h: number): Float32Array {
  const gray = toGray(data, w, h);
  const base = boxBlur(gray, w, h, 2);
  const residual = new Float32Array(w * h);
  for (let i = 0; i < residual.length; i++) residual[i] = Math.abs(gray[i] - base[i]);
  return residual;
}

function residualStats(residual: Float32Array) {
  let mean = 0;
  for (let i = 0; i < residual.length; i++) mean += residual[i];
  mean /= residual.length;
  let variance = 0;
  for (let i = 0; i < residual.length; i++) {
    const d = residual[i] - mean;
    variance += d * d;
  }
  return { mean, std: Math.sqrt(variance / residual.length) };
}

type Component = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  size: number;
  strong: number;
};

/** 8-connected components of `on`, counting pixels that are also `strong`. */
function componentsOf(on: Uint8Array, strong: Uint8Array, w: number, h: number): Component[] {
  const seen = new Uint8Array(w * h);
  const comps: Component[] = [];
  const stack: number[] = [];
  for (let start = 0; start < w * h; start++) {
    if (!on[start] || seen[start]) continue;
    stack.length = 0;
    stack.push(start);
    seen[start] = 1;
    const comp: Component = { x0: w, y0: h, x1: -1, y1: -1, size: 0, strong: 0 };
    while (stack.length) {
      const idx = stack.pop()!;
      const x = idx % w;
      const y = (idx / w) | 0;
      comp.size++;
      if (strong[idx]) comp.strong++;
      if (x < comp.x0) comp.x0 = x;
      if (x > comp.x1) comp.x1 = x;
      if (y < comp.y0) comp.y0 = y;
      if (y > comp.y1) comp.y1 = y;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          const nIdx = ny * w + nx;
          if (on[nIdx] && !seen[nIdx]) {
            seen[nIdx] = 1;
            stack.push(nIdx);
          }
        }
      }
    }
    comps.push(comp);
  }
  return comps;
}

function rectsOverlapArea(
  a: { x0: number; y0: number; x1: number; y1: number },
  b: { x0: number; y0: number; x1: number; y1: number },
): number {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  return w > 0 && h > 0 ? w * h : 0;
}

/**
 * Find likely watermark regions. Coordinates are in the pixel space of the
 * `data` passed in (the tool works at a downscaled copy).
 */
export function detectMarks(data: Uint8ClampedArray, w: number, h: number): MarkRegion[] {
  if (w < 24 || h < 24) return [];
  const residual = residualOf(data, w, h);
  const { mean, std } = residualStats(residual);
  const thrWeak = Math.max(8, mean + std * 1.2);
  const thrStrong = Math.max(16, mean + std * 2.4, thrWeak * 1.7);

  const on = new Uint8Array(w * h);
  const strong = new Uint8Array(w * h);
  for (let i = 0; i < on.length; i++) {
    if (residual[i] >= thrWeak) on[i] = 1;
    if (residual[i] >= thrStrong) strong[i] = 1;
  }

  const comps = componentsOf(on, strong, w, h).filter(
    (c) => c.size >= MIN_COMPONENT && (c.strong >= 3 || c.size >= 80),
  );

  // Cluster letter-sized components into text lines: similar height, near a
  // shared midline, and close enough horizontally to read as one run.
  const parents = comps.map((_, i) => i);
  const find = (i: number): number => (parents[i] === i ? i : (parents[i] = find(parents[i])));
  const union = (a: number, b: number) => {
    parents[find(a)] = find(b);
  };
  const maxH = Math.max(1, Math.floor(h * 0.28));
  for (let i = 0; i < comps.length; i++) {
    for (let j = i + 1; j < comps.length; j++) {
      const a = comps[i];
      const b = comps[j];
      const ha = a.y1 - a.y0 + 1;
      const hb = b.y1 - b.y0 + 1;
      const hh = Math.max(ha, hb);
      if (ha > maxH && hb > maxH) continue;
      const heightOk = Math.abs(ha - hb) <= Math.max(4, hh * 0.9);
      const midA = (a.y0 + a.y1) / 2;
      const midB = (b.y0 + b.y1) / 2;
      const midlineOk = Math.abs(midA - midB) <= hh * 0.7;
      const gap = Math.max(a.x0 - b.x1, b.x0 - a.x1, 0);
      const nearOk = gap <= hh * 2.5;
      if (heightOk && midlineOk && nearOk) union(i, j);
    }
  }

  const clusters = new Map<number, Component[]>();
  for (let i = 0; i < comps.length; i++) {
    const root = find(i);
    const list = clusters.get(root) ?? [];
    list.push(comps[i]);
    clusters.set(root, list);
  }

  const regions: { r: MarkRegion; score: number }[] = [];
  for (const members of clusters.values()) {
    let x0 = w;
    let y0 = h;
    let x1 = -1;
    let y1 = -1;
    let size = 0;
    let strongCount = 0;
    for (const c of members) {
      x0 = Math.min(x0, c.x0);
      y0 = Math.min(y0, c.y0);
      x1 = Math.max(x1, c.x1);
      y1 = Math.max(y1, c.y1);
      size += c.size;
      strongCount += c.strong;
    }
    const rw = x1 - x0 + 1;
    const rh = y1 - y0 + 1;
    if (rw < w * 0.03) continue;
    if (rh > h * 0.32) continue;
    if (rw > w * 0.92) continue;
    // One lone small blob is usually photo texture; a line of several
    // components, or a solid patch, is what marks look like.
    const isLine = members.length >= 2;
    const isPatch = size >= 220 && strongCount >= 12;
    if (!isLine && !isPatch) continue;
    regions.push({
      r: { x: x0, y: y0, w: rw, h: rh },
      score: strongCount + members.length * 8 + size * 0.02,
    });
  }

  // Drop regions nested inside a bigger one, keep the strongest few.
  const boxes = regions
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_REGIONS)
    .map(({ r }) => {
      const pad = 4;
      return {
        x0: Math.max(0, r.x - pad),
        y0: Math.max(0, r.y - pad),
        x1: Math.min(w - 1, r.x + r.w - 1 + pad),
        y1: Math.min(h - 1, r.y + r.h - 1 + pad),
      };
    });
  const kept: typeof boxes = [];
  for (const box of boxes) {
    const nested = kept.some(
      (k) =>
        rectsOverlapArea(k, box) >=
        0.85 * Math.max(1, (box.x1 - box.x0 + 1) * (box.y1 - box.y0 + 1)),
    );
    if (!nested) kept.push(box);
  }
  return kept.map((k) => ({ x: k.x0, y: k.y0, w: k.x1 - k.x0 + 1, h: k.y1 - k.y0 + 1 }));
}

/**
 * The suggestion of last resort: the single 3x3 zone carrying the most
 * residual mass (edges and corners get a nudge, since that is where marks
 * live). Never empty on a photo with any detail, so the main button always
 * has something honest to act on.
 */
export function fallbackRegion(data: Uint8ClampedArray, w: number, h: number): MarkRegion | null {
  if (w < 24 || h < 24) return null;
  const residual = residualOf(data, w, h);
  const { mean, std } = residualStats(residual);
  const thr = Math.max(6, mean + std * 0.8);
  const zones = 3;
  const zw = Math.floor(w / zones);
  const zh = Math.floor(h / zones);
  const mass = new Float64Array(zones * zones);
  for (let y = 0; y < h; y++) {
    const zy = Math.min(zones - 1, Math.floor(y / zh));
    for (let x = 0; x < w; x++) {
      const r = residual[y * w + x];
      if (r >= thr) mass[zy * zones + Math.min(zones - 1, Math.floor(x / zw))] += r - thr;
    }
  }
  let best = -1;
  let bestScore = 0;
  for (let zy = 0; zy < zones; zy++) {
    for (let zx = 0; zx < zones; zx++) {
      const isBorder = zy === 0 || zy === zones - 1 || zx === 0 || zx === zones - 1;
      const score = mass[zy * zones + zx] * (isBorder ? 1.2 : 1);
      if (score > bestScore) {
        bestScore = score;
        best = zy * zones + zx;
      }
    }
  }
  if (best < 0 || bestScore <= 0) return null;
  const zy = Math.floor(best / zones);
  const zx = best % zones;
  const inset = 0.08;
  const x = Math.round(zx * zw + zw * inset);
  const y = Math.round(zy * zh + zh * inset);
  return {
    x: Math.max(0, x),
    y: Math.max(0, y),
    w: Math.max(24, Math.min(w - x, Math.round(zw * (1 - inset * 2)))),
    h: Math.max(24, Math.min(h - y, Math.round(zh * (1 - inset * 2)))),
  };
}

/** Texture/energy score of a region (busy patches need a softer rebuild). */
export function regionTexture(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  mask: Uint8Array,
): number {
  let sum = 0;
  let sumSq = 0;
  let count = 0;
  for (let y = 1; y < h - 1; y += 2) {
    for (let x = 1; x < w - 1; x += 2) {
      const i = y * w + x;
      if (mask[i]) continue;
      const p = i * 4;
      const lum = (data[p] + data[p + 1] + data[p + 2]) / 3;
      const px = (i - 1) * 4;
      const nx = (i + 1) * 4;
      const py = ((y - 1) * w + x) * 4;
      const ny = ((y + 1) * w + x) * 4;
      const neighbours =
        (data[px] + data[px + 1] + data[px + 2] +
          data[nx] + data[nx + 1] + data[nx + 2] +
          data[py] + data[py + 1] + data[py + 2] +
          data[ny] + data[ny + 1] + data[ny + 2]) / 12;
      const diff = Math.abs(lum - neighbours);
      sum += diff;
      sumSq += diff * diff;
      count += 1;
    }
  }
  if (count < 20) return 0;
  const mean = sum / count;
  const variance = Math.max(0, sumSq / count - mean * mean);
  return Math.sqrt(variance) + mean * 0.5;
}
