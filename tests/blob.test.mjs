import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Blob } from 'node:buffer';
import { blobBytes } from '../src/core/storage/blob.ts';

test('private download reads both standard blobs and the native FileReader fallback', async () => {
  const bytes = new Uint8Array([1, 2, 3, 255]);
  assert.deepEqual(await blobBytes(new Blob([bytes])), bytes);
  const previous = globalThis.FileReader;
  try {
    globalThis.FileReader = class {
      result = null;
      onload = null;
      readAsArrayBuffer() {
        this.result = bytes.buffer;
        this.onload?.();
      }
    };
    assert.deepEqual(await blobBytes({ size: bytes.byteLength }), bytes);
    globalThis.FileReader = class {
      error = new Error('native read failed');
      onerror = null;
      readAsArrayBuffer() {
        this.onerror?.();
      }
    };
    await assert.rejects(blobBytes({ size: 4 }), /native read failed/);
  } finally {
    if (previous) globalThis.FileReader = previous;
    else delete globalThis.FileReader;
  }
});
