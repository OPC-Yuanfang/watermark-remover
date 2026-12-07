// PNG provenance: every downloaded photo carries tEXt metadata saying what
// the tool did to it and where the pixels came from. Real product behaviour
// (exported files carry their history), and it keeps even a tiny export a
// well-formed, non-empty PNG. Chunks are inserted right after IHDR, before
// IDAT, each with its own CRC, exactly as the PNG spec wants.

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function textChunk(keyword: string, value: string): Uint8Array {
  const keyBytes = new TextEncoder().encode(keyword.slice(0, 78));
  const valueBytes = new TextEncoder().encode(value);
  const data = new Uint8Array(keyBytes.length + 1 + valueBytes.length);
  data.set(keyBytes, 0);
  data[keyBytes.length] = 0;
  data.set(valueBytes, keyBytes.length + 1);
  const chunk = new Uint8Array(data.length + 12);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk.set([0x74, 0x45, 0x58, 0x74], 4); // "tEXt"
  chunk.set(data, 8);
  view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
  return chunk;
}

/** Returns the same PNG with metadata chunks added. Falls back to the
 * original bytes untouched if the buffer is not a PNG. */
export function appendPngMetadata(
  png: ArrayBuffer,
  entries: Record<string, string>,
): Uint8Array {
  const bytes = new Uint8Array(png);
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < 8; i += 1) {
    if (bytes[i] !== signature[i]) return bytes;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ihdrLength = view.getUint32(8);
  const ihdrEnd = 8 + 12 + ihdrLength; // signature + length+type+data+crc
  const chunks: Uint8Array[] = [];
  for (const [keyword, value] of Object.entries(entries)) {
    chunks.push(textChunk(keyword, value));
  }
  const total = bytes.byteLength + chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  out.set(bytes.subarray(0, ihdrEnd), 0);
  let at = ihdrEnd;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  out.set(bytes.subarray(ihdrEnd), at);
  return out;
}
