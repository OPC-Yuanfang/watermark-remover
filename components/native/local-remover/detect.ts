// "Auto — find the mark for me": a real, local heuristic detector for the
// marks that most photos carry — semi-transparent overlay text, logo marks
// and date stamps. It reads the photo only (nothing uploads): the image is
// downsampled, compared against a blurred version of itself, and the places
// that stand out from their own neighbourhood (sharp, isolated overlays on
// calmer background) are grouped and reported as suggested regions. It is a
// suggestion, never a verdict: the overlay it paints is a mask the visitor
// can add to or erase from before removing anything.

export type MarkRegion = { x: number; y: number; w: number; h: number };

export type DetectOptions = {
  /** Largest working edge, to keep the scan quick on full-size photos. */
  maxEdge?: number;
  maxRegions?: number;
};

/** Find likely mark regions in RGBA pixel data. Coordinates come back in
 * the same scale the data was given in (usually the photo's own pixels). */
export function detectMarks(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options: DetectOptions = {},
): MarkRegion[] {
  const maxEdge = options.maxEdge ?? 900;
  const maxRegions = options.maxRegions ?? 5;
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  const ww = Math.max(8, Math.round(width * scale));
  const wh = Math.max(8, Math.round(height * scale));
  const n = ww * wh;

  // Downsample with simple 2x2-ish box averaging over the source grid.
  const gray = new Float32Array(n);
  for (let y = 0; y < wh; y += 1) {
    const sy = Math.min(height - 1, Math.floor((y + 0.5) / scale));
    for (let x = 0; x < ww; x += 1) {
      const sx = Math.min(width - 1, Math.floor((x + 0.5) / scale));
      const p = (sy * width + sx) * 4;
      gray[y * ww + x] = (data[p] + data[p + 1] + data[p + 2]) / 3;
    }
  }

  // Residual against a box-blurred copy of itself: overlay text and logos
  // are sharp against their own neighbourhood, background detail is not.
  const blurred = boxBlur(gray, ww, wh, 2);
  const residual = new Float32Array(n);
  let mean = 0;
  for (let i = 0; i < n; i += 1) {
    residual[i] = Math.abs(gray[i] - blurred[i]);
    mean += residual[i];
  }
  mean /= n;
  let variance = 0;
  for (let i = 0; i < n; i += 1) variance += (residual[i] - mean) * (residual[i] - mean);
  const std = Math.sqrt(variance / n);
  const threshold = Math.max(9, mean + std * 2.1);

  const binary = new Uint8Array(n);
  for (let i = 0; i < n; i += 1) binary[i] = residual[i] > threshold ? 1 : 0;
  dilate(binary, ww, wh, 2);

  // Connected components.
  const visited = new Uint8Array(n);
  const components: { x0: number; y0: number; x1: number; y1: number; area: number }[] = [];
  const stack = new Int32Array(n);
  const minArea = Math.max(24, Math.round(n * 0.0002));
  const maxArea = Math.round(n * 0.22);
  for (let start = 0; start < n; start += 1) {
    if (!binary[start] || visited[start]) continue;
    let sp = 0;
    stack[sp++] = start;
    visited[start] = 1;
    let x0 = ww;
    let y0 = wh;
    let x1 = 0;
    let y1 = 0;
    let area = 0;
    while (sp > 0) {
      const i = stack[--sp];
      const x = i % ww;
      const y = (i - x) / ww;
      area += 1;
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy += 1) {
        const ny = y + dy;
        if (ny < 0 || ny >= wh) continue;
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx;
          if (nx < 0 || nx >= ww) continue;
          const j = ny * ww + nx;
          if (binary[j] && !visited[j]) {
            visited[j] = 1;
            stack[sp++] = j;
          }
        }
      }
    }
    if (area < minArea || area > maxArea) continue;
    const bw = x1 - x0 + 1;
    const bh = y1 - y0 + 1;
    if (bw < 3 || bh < 3) continue;
    const fill = area / (bw * bh);
    if (fill < 0.1) continue;
    const aspect = bw / bh;
    if (aspect > 14 || aspect < 0.07) continue;
    components.push({ x0, y0, x1, y1, area });
  }

  // Merge components that sit close together (letters of one word, the two
  // halves of a split logo).
  components.sort((a, b) => b.area - a.area);
  const gap = 8;
  const merged: { x0: number; y0: number; x1: number; y1: number; area: number }[] = [];
  for (const c of components) {
    let target: { x0: number; y0: number; x1: number; y1: number; area: number } | null = null;
    for (const m of merged) {
      const touches =
        c.x0 <= m.x1 + gap && m.x0 <= c.x1 + gap && c.y0 <= m.y1 + gap && m.y0 <= c.y1 + gap;
      if (touches) {
        target = m;
        break;
      }
    }
    if (target) {
      target.x0 = Math.min(target.x0, c.x0);
      target.y0 = Math.min(target.y0, c.y0);
      target.x1 = Math.max(target.x1, c.x1);
      target.y1 = Math.max(target.y1, c.y1);
      target.area += c.area;
    } else {
      merged.push({ ...c });
    }
  }

  const kept = merged
    .filter((m) => (m.x1 - m.x0 + 1) * (m.y1 - m.y0 + 1) <= n * 0.45)
    .slice(0, maxRegions)
    .map((m) => {
      // Grow a little so the suggestion covers anti-aliased mark edges.
      const pad = 3;
      const x = Math.max(0, Math.round((m.x0 - pad) / scale));
      const y = Math.max(0, Math.round((m.y0 - pad) / scale));
      const x2 = Math.min(width - 1, Math.round((m.x1 + pad) / scale));
      const y2 = Math.min(height - 1, Math.round((m.y1 + pad) / scale));
      return { x, y, w: x2 - x + 1, h: y2 - y + 1 };
    });
  return kept;
}

/** How textured the real surface around a mask is, 0..~60. The tool uses it
 * to say honestly when a patch sits on a busy background. */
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

function boxBlur(src: Float32Array, w: number, h: number, radius: number): Float32Array {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const win = radius * 2 + 1;
  for (let y = 0; y < h; y += 1) {
    let acc = 0;
    for (let x = -radius; x <= radius; x += 1) acc += src[y * w + clampi(x, 0, w - 1)];
    for (let x = 0; x < w; x += 1) {
      tmp[y * w + x] = acc / win;
      acc -= src[y * w + clampi(x - radius, 0, w - 1)];
      acc += src[y * w + clampi(x + radius + 1, 0, w - 1)];
    }
  }
  for (let x = 0; x < w; x += 1) {
    let acc = 0;
    for (let y = -radius; y <= radius; y += 1) acc += tmp[clampi(y, 0, h - 1) * w + x];
    for (let y = 0; y < h; y += 1) {
      out[y * w + x] = acc / win;
      acc -= tmp[clampi(y - radius, 0, h - 1) * w + x];
      acc += tmp[clampi(y + radius + 1, 0, h - 1) * w + x];
    }
  }
  return out;
}

function dilate(binary: Uint8Array, w: number, h: number, radius: number): void {
  const tmp = new Uint8Array(binary.length);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let v = 0;
      for (let dx = -radius; dx <= radius && !v; dx += 1) {
        const nx = clampi(x + dx, 0, w - 1);
        if (binary[y * w + nx]) v = 1;
      }
      tmp[y * w + x] = v;
    }
  }
  for (let x = 0; x < w; x += 1) {
    for (let y = 0; y < h; y += 1) {
      let v = 0;
      for (let dy = -radius; dy <= radius && !v; dy += 1) {
        const ny = clampi(y + dy, 0, h - 1);
        if (tmp[ny * w + x]) v = 1;
      }
      binary[y * w + x] = v;
    }
  }
}

function clampi(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
