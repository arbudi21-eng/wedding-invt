// Client-side image compression/resize before upload.
//
// Wedding photos from phones are often large (5-15 MB, 4000-6000px). We shrink
// them for web delivery: cap the longest edge, then re-encode as JPEG/WebP at
// good quality. This keeps visual quality while cutting size a lot.
// GIFs pass through untouched (re-encoding would break animation).

const DEFAULT_MAX_DIM = 2000;
const DEFAULT_MAX_BYTES = 10 * 1024 * 1024; // hard upload cap (keep well under bucket limit)
const TARGET_BYTES = 1.5 * 1024 * 1024;    // aim for a web-friendly size

export async function compressImage(
  file,
  { maxDim = DEFAULT_MAX_DIM, maxBytes = DEFAULT_MAX_BYTES, targetBytes = TARGET_BYTES } = {}
) {
  if (!file || !file.type || !file.type.startsWith('image/')) return file;
  if (file.type === 'image/gif') return file;
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return file;

  let bitmap = null;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file; // unsupported format (e.g. some HEIC) — upload original
  }

  try {
    const srcW = bitmap.width;
    const srcH = bitmap.height;
    const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
    const width = Math.max(1, Math.round(srcW * scale));
    const height = Math.max(1, Math.round(srcH * scale));
    const needsResize = scale < 1;
    const needsCompress = file.size > targetBytes;

    // Already small enough in pixels and bytes — keep original.
    if (!needsResize && !needsCompress) return file;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, width, height);

    // JPEG is safest for photos (wide compatibility). Use WebP when the source
    // was WebP/PNG to preserve alpha-capable format choice.
    const prefersAlpha = /png|webp/i.test(file.type);
    const type = prefersAlpha ? 'image/webp' : 'image/jpeg';
    const qualities = [0.88, 0.82, 0.76, 0.7, 0.62, 0.54, 0.46, 0.38];

    let best = null;
    for (const q of qualities) {
      // eslint-disable-next-line no-await-in-loop
      const blob = await canvasToBlob(canvas, type, q);
      if (!blob) continue;
      best = blob;
      if (blob.size <= targetBytes) break;
    }

    // Last resort for very large images: smallest quality.
    if (best && best.size > maxBytes) {
      const blob = await canvasToBlob(canvas, type, 0.3);
      if (blob) best = blob;
    }

    if (!best) return file;
    // Never make it worse.
    if (best.size >= file.size && !needsResize) return file;

    return new File([best], renamed(file.name, type), { type, lastModified: Date.now() });
  } finally {
    if (bitmap && typeof bitmap.close === 'function') bitmap.close();
  }
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

function renamed(name, type) {
  const base = String(name || 'photo').replace(/\.[^.]+$/, '');
  const ext = type === 'image/webp' ? 'webp' : 'jpg';
  return `${base}.${ext}`;
}
