import encode from '@jsquash/webp/encode.js';

// Encodes WebP off the main thread for browsers whose canvas cannot (Safari), so the page
// keeps responding while each image is converted. Used by src/utils/uploadImage.ts.
self.onmessage = async (event: MessageEvent<{ pixels: ImageData; quality: number }>) => {
  try {
    const bytes = await encode(event.data.pixels, { quality: event.data.quality });
    self.postMessage({ bytes }, { transfer: [bytes] });
  } catch {
    self.postMessage({ bytes: null });
  }
};
