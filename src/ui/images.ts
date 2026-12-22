// Images chosen on the device, made ready to send: a drawing (SVG) as it is; a photo of at most 1600 pixels a side
// and about 400 KB as it is; a bigger one made smaller, in WebP (JPEG where the browser cannot write WebP).
const MAX_SIDE = 1600,
  MAX_BYTES = 380_000;

const asDataUrl = (blob: Blob): Promise<string> =>
  new Promise((ok, ko) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => ko(r.error);
    r.readAsDataURL(blob);
  });

export async function prepareImage(file: File): Promise<string> {
  if (file.type === 'image/svg+xml') return asDataUrl(file);
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  if (scale === 1 && file.size <= MAX_BYTES && /^image\/(jpeg|png|webp|gif)$/.test(file.type)) return asDataUrl(file);
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  for (const q of [0.85, 0.75, 0.6, 0.45]) {
    let url = c.toDataURL('image/webp', q);
    if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/jpeg', q);
    if (url.length * 0.75 <= MAX_BYTES) return url;
  }
  return c.toDataURL('image/jpeg', 0.35);
}
