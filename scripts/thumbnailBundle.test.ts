import assert from 'node:assert/strict';
import test from 'node:test';
import { readThumbnailBundle } from '../src/utils/thumbnailBundle.ts';

const first = '11111111-1111-1111-1111-111111111111';
const second = '22222222-2222-2222-2222-222222222222';

// The same framing as supabase/functions/public-image.
function frame(id: string, bytes: number[]) {
  const output = new Uint8Array(40 + bytes.length);
  output.set(new TextEncoder().encode(id));
  new DataView(output.buffer).setUint32(36, bytes.length);
  output.set(bytes, 40);
  return output;
}

function stream(bytes: Uint8Array, chunk: number) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (let index = 0; index < bytes.length; index += chunk)
        controller.enqueue(bytes.slice(index, index + chunk));
      controller.close();
    },
  });
}

test('reads frames split across any chunk boundary, including empty ones', async () => {
  const body = new Uint8Array([...frame(second, [1, 2, 3]), ...frame(first, [])]);
  for (const chunk of [1, 7, 40, 43, body.length]) {
    const found: [string, number[]][] = [];
    await readThumbnailBundle(stream(body, chunk), (id, bytes) => found.push([id, [...bytes]]));
    assert.deepEqual(found, [
      [second, [1, 2, 3]],
      [first, []],
    ]);
  }
});

test('reports frames before a cut-off bundle fails', async () => {
  const body = new Uint8Array([...frame(first, [9]), ...frame(second, [1, 2, 3]).slice(0, 41)]);
  const found: string[] = [];
  await assert.rejects(readThumbnailBundle(stream(body, 5), (id) => found.push(id)));
  assert.deepEqual(found, [first]);
});
