function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Resize and convert an image file to WebP in-browser when 2D canvas is supported,
 * keeping uploads crisp (~1200px) and lightweight for Vercel Serverless limits.
 */
export async function prepareUploadPayload(file) {
  const rawDataUrl = await readFileAsDataUrl(file);
  const rawMime = ['image/webp', 'image/jpeg', 'image/png'].includes(file.type)
    ? file.type
    : 'image/jpeg';

  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return { base64Data: rawDataUrl, mimeType: rawMime, previewUrl: rawDataUrl };
  }
  const probeCanvas = document.createElement('canvas');
  const probeCtx = probeCanvas.getContext ? probeCanvas.getContext('2d') : null;
  if (!probeCtx) {
    return { base64Data: rawDataUrl, mimeType: rawMime, previewUrl: rawDataUrl };
  }

  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      const timer = setTimeout(() => reject(new Error('Image decode timeout')), 2000);
      el.onload = () => {
        clearTimeout(timer);
        resolve(el);
      };
      el.onerror = () => {
        clearTimeout(timer);
        reject(new Error('Invalid image file'));
      };
      el.src = rawDataUrl;
    });

    const maxDim = 1200;
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      return { base64Data: rawDataUrl, mimeType: rawMime, previewUrl: rawDataUrl };
    }

    const scale = Math.min(1, maxDim / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { base64Data: rawDataUrl, mimeType: rawMime, previewUrl: rawDataUrl };
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    let encoded = canvas.toDataURL('image/webp', 0.88);
    let mimeType = 'image/webp';
    if (!encoded.startsWith('data:image/webp')) {
      encoded = canvas.toDataURL('image/jpeg', 0.88);
      mimeType = 'image/jpeg';
    }
    return { base64Data: encoded, mimeType, previewUrl: encoded };
  } catch {
    return { base64Data: rawDataUrl, mimeType: rawMime, previewUrl: rawDataUrl };
  }
}
