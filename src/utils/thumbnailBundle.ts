// Reads the thumbnail bundle sent by supabase/functions/public-image: one frame per image,
// the 36-character id, a 4-byte big-endian length, then that many WebP bytes.
const idLength = 36;
const headerLength = idLength + 4;

/** Calls `found` for each frame as soon as its bytes arrive; empty frames carry no image. */
export async function readThumbnailBundle(
  body: ReadableStream<Uint8Array>,
  found: (id: string, bytes: Uint8Array) => void,
) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = new Uint8Array();
  for (;;) {
    const { done, value } = await reader.read();
    if (value) {
      const joined = new Uint8Array(buffer.length + value.length);
      joined.set(buffer);
      joined.set(value, buffer.length);
      buffer = joined;
    }
    for (;;) {
      if (buffer.length < headerLength) break;
      const size = new DataView(buffer.buffer, buffer.byteOffset).getUint32(idLength);
      if (buffer.length < headerLength + size) break;
      found(
        decoder.decode(buffer.subarray(0, idLength)),
        buffer.slice(headerLength, headerLength + size),
      );
      buffer = buffer.subarray(headerLength + size);
    }
    if (done) {
      if (buffer.length) throw new Error('Incomplete thumbnail bundle');
      return;
    }
  }
}
