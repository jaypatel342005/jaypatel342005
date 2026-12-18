import sharp from "sharp";

const GRID_SIZE = 40;

/**
 * Load photo via sharp, crop to face, resize to 40x40, detect plain background,
 * and quantize subject pixels into 7 shades (1 = brightest highlight, 7 = darkest shadow, 0 = background).
 */
export async function buildPortraitMatrix(photoPath, photoCrop = null) {
  let pipeline = sharp(photoPath);
  const meta = await pipeline.metadata();

  if (
    photoCrop &&
    typeof photoCrop.width === "number" &&
    typeof photoCrop.height === "number" &&
    meta.width &&
    meta.height
  ) {
    const left = Math.max(0, Math.round((photoCrop.left ?? 0) * meta.width));
    const top = Math.max(0, Math.round((photoCrop.top ?? 0) * meta.height));
    const width = Math.min(meta.width - left, Math.max(1, Math.round(photoCrop.width * meta.width)));
    const height = Math.min(meta.height - top, Math.max(1, Math.round(photoCrop.height * meta.height)));
    pipeline = pipeline.extract({ left, top, width, height }).resize(GRID_SIZE, GRID_SIZE, { fit: "fill" });
  } else {
    pipeline = pipeline.resize(GRID_SIZE, GRID_SIZE, { fit: "cover", position: "attention" });
  }

  const { data, info } = await pipeline.removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const total = GRID_SIZE * GRID_SIZE;
  const lum = new Float32Array(total);
  const sat = new Float32Array(total);

  for (let i = 0; i < total; i++) {
    const off = i * info.channels;
    const r = data[off];
    const g = data[off + 1];
    const b = data[off + 2];
    lum[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    sat[i] = Math.max(r, g, b) - Math.min(r, g, b);
  }

  // Edge-connected flood fill from top, left, and right borders to isolate plain light/uniform background
  const isBg = new Uint8Array(total);
  const queue = [];

  const isPlainBgPixel = (idx) => lum[idx] >= 156 && sat[idx] <= 24;

  for (let c = 0; c < GRID_SIZE; c++) {
    if (isPlainBgPixel(c)) {
      isBg[c] = 1;
      queue.push(c);
    }
  }
  for (let r = 1; r < GRID_SIZE; r++) {
    const leftIdx = r * GRID_SIZE;
    if (!isBg[leftIdx] && isPlainBgPixel(leftIdx)) {
      isBg[leftIdx] = 1;
      queue.push(leftIdx);
    }
    const rightIdx = r * GRID_SIZE + (GRID_SIZE - 1);
    if (!isBg[rightIdx] && isPlainBgPixel(rightIdx)) {
      isBg[rightIdx] = 1;
      queue.push(rightIdx);
    }
  }

  let head = 0;
  while (head < queue.length) {
    const idx = queue[head++];
    const r = Math.floor(idx / GRID_SIZE);
    const c = idx % GRID_SIZE;
    const neighbors = [
      r > 0 ? idx - GRID_SIZE : -1,
      r < GRID_SIZE - 1 ? idx + GRID_SIZE : -1,
      c > 0 ? idx - 1 : -1,
      c < GRID_SIZE - 1 ? idx + 1 : -1
    ];
    for (const n of neighbors) {
      if (n >= 0 && !isBg[n] && isPlainBgPixel(n)) {
        isBg[n] = 1;
        queue.push(n);
      }
    }
  }

  // Contrast-stretch subject luminance across 3rd..97th percentiles into 7 shades
  const subjectLums = [];
  for (let i = 0; i < total; i++) {
    if (!isBg[i]) subjectLums.push(lum[i]);
  }
  subjectLums.sort((a, b) => a - b);

  const lowLum = subjectLums.length ? subjectLums[Math.floor(subjectLums.length * 0.03)] : 20;
  const highLum = subjectLums.length ? subjectLums[Math.floor(subjectLums.length * 0.97)] : 210;
  const span = Math.max(1, highLum - lowLum);

  const grid = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    if (isBg[i]) {
      grid[i] = 0;
      continue;
    }
    const norm = Math.max(0, Math.min(1, (lum[i] - lowLum) / span));
    // 1 = brightest highlight (skin), 7 = darkest shadow (hair/sunglasses/jacket)
    const level = 7 - Math.min(6, Math.floor(norm * 7));
    grid[i] = level;
  }

  return { size: GRID_SIZE, grid };
}
