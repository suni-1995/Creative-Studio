/* 창작소 ZIP 유틸리티 — 외부 라이브러리 없이 Store(0)/Deflate(8) ZIP 읽기·쓰기
 * 브라우저와 Android WebView, Node 테스트에서 모두 동작한다. */
(function (root, factory) {
  const api = factory();
  if (root) root.CreativeZip = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8');

  function toBytes(input) {
    if (input == null) return new Uint8Array(0);
    const tag = Object.prototype.toString.call(input);
    if (tag === '[object Uint8Array]') return input;
    if (tag === '[object ArrayBuffer]') return new Uint8Array(input);
    if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
    if (typeof input === 'string') return encoder.encode(input);
    throw new TypeError('지원하지 않는 데이터 형식이에요.');
  }

  function decodeText(input) {
    return decoder.decode(toBytes(input)).replace(/^\uFEFF/, '');
  }

  /* ---------- CRC-32 ---------- */
  const CRC_TABLE = (function () {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(input) {
    const bytes = toBytes(input);
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function isZipBytes(input) {
    const b = toBytes(input);
    if (b.length < 4 || b[0] !== 0x50 || b[1] !== 0x4B) return false;
    return (b[2] === 0x03 && b[3] === 0x04) || (b[2] === 0x05 && b[3] === 0x06) || (b[2] === 0x07 && b[3] === 0x08);
  }

  /* ---------- ZIP 쓰기 (Store, UTF-8 파일명 플래그 0x0800) ---------- */
  function createZip(entries, options) {
    const opts = options || {};
    const when = opts.date instanceof Date ? opts.date : new Date();
    const dosTime = ((when.getHours() & 31) << 11) | ((when.getMinutes() & 63) << 5) | ((when.getSeconds() >> 1) & 31);
    const dosDate = (((Math.max(1980, when.getFullYear()) - 1980) & 127) << 9) | (((when.getMonth() + 1) & 15) << 5) | (when.getDate() & 31);
    const chunks = [];
    const central = [];
    let offset = 0;

    function push(arr) { chunks.push(arr); offset += arr.length; }
    function u16(v) { return [v & 0xFF, (v >>> 8) & 0xFF]; }
    function u32(v) { v = v >>> 0; return [v & 0xFF, (v >>> 8) & 0xFF, (v >>> 16) & 0xFF, (v >>> 24) & 0xFF]; }
    function concat(parts) {
      let len = 0;
      for (const p of parts) len += p.length;
      const out = new Uint8Array(len);
      let o = 0;
      for (const p of parts) { out.set(p, o); o += p.length; }
      return out;
    }

    for (const item of entries || []) {
      if (!item || !item.name) continue;
      const nameBytes = encoder.encode(String(item.name).replace(/\\/g, '/'));
      const data = toBytes(item.data == null ? '' : item.data);
      const crc = crc32(data);
      const localOffset = offset;
      const common = [
        ...u16(20),          // version needed
        ...u16(0x0800),      // UTF-8 filename flag
        ...u16(0),           // method: Store
        ...u16(dosTime),
        ...u16(dosDate),
        ...u32(crc),
        ...u32(data.length),
        ...u32(data.length),
        ...u16(nameBytes.length),
        ...u16(0)
      ];
      const local = new Uint8Array([0x50, 0x4B, 0x03, 0x04, ...common, ...nameBytes]);
      push(local);
      push(data);

      const centralHeader = new Uint8Array([
        0x50, 0x4B, 0x01, 0x02,
        ...u16(20),         // version made by
        ...common,
        ...u16(0),          // comment len
        ...u16(0),          // disk start
        ...u16(0),          // internal attrs
        ...u32(0),          // external attrs
        ...u32(localOffset),
        ...nameBytes
      ]);
      central.push(centralHeader);
    }

    const centralStart = offset;
    let centralSize = 0;
    for (const c of central) { push(c); centralSize += c.length; }
    const count = central.length;
    const eocd = new Uint8Array([
      0x50, 0x4B, 0x05, 0x06,
      ...u16(0), ...u16(0),
      ...u16(count), ...u16(count),
      ...u32(centralSize),
      ...u32(centralStart),
      ...u16(0)
    ]);
    push(eocd);
    return concat(chunks);
  }

  /* ---------- 순수 JS Inflate (RFC 1951, Deflate raw) ---------- */
  const LENGTH_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  const LENGTH_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DIST_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  const DIST_EXTRA = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  const CL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

  function buildHuffman(lengths) {
    const counts = new Uint16Array(16);
    for (let i = 0; i < lengths.length; i++) {
      const l = lengths[i];
      if (l) counts[l]++;
    }
    const offs = new Uint16Array(16);
    let total = 0;
    for (let i = 1; i <= 15; i++) { offs[i] = total; total += counts[i]; }
    const symbols = new Uint16Array(total);
    for (let s = 0; s < lengths.length; s++) {
      const l = lengths[s];
      if (l) symbols[offs[l]++] = s;
    }
    return { counts, symbols };
  }

  const FIXED_LIT_TABLE = (function () {
    const lengths = new Uint8Array(288);
    for (let i = 0; i <= 143; i++) lengths[i] = 8;
    for (let i = 144; i <= 255; i++) lengths[i] = 9;
    for (let i = 256; i <= 279; i++) lengths[i] = 7;
    for (let i = 280; i <= 287; i++) lengths[i] = 8;
    return buildHuffman(lengths);
  })();
  const FIXED_DIST_TABLE = (function () {
    const lengths = new Uint8Array(32);
    lengths.fill(5);
    return buildHuffman(lengths);
  })();

  function inflateRawJS(input, expectedSize) {
    const src = toBytes(input);
    let pos = 0, bitBuf = 0, bitCnt = 0;
    const fixed = expectedSize > 0;
    let out = fixed ? new Uint8Array(expectedSize) : new Uint8Array(Math.max(1024, src.length * 3 || 1024));
    let outPos = 0;

    function fail(msg) { throw new Error('ZIP 해제 실패: ' + msg); }
    function needOut(extra) {
      if (outPos + extra <= out.length) return;
      if (fixed) fail('압축 해제 크기가 예상보다 커요.');
      let size = out.length * 2;
      while (size < outPos + extra) size *= 2;
      const next = new Uint8Array(size);
      next.set(out.subarray(0, outPos));
      out = next;
    }
    function bit() {
      if (bitCnt === 0) {
        if (pos >= src.length) fail('압축 데이터가 예상보다 짧아요.');
        bitBuf = src[pos++];
        bitCnt = 8;
      }
      const b = bitBuf & 1;
      bitBuf >>>= 1;
      bitCnt--;
      return b;
    }
    function bits(n) {
      let v = 0;
      for (let i = 0; i < n; i++) v |= bit() << i;
      return v;
    }
    function decodeSym(h) {
      let code = 0, first = 0, index = 0;
      for (let len = 1; len <= 15; len++) {
        code |= bit();
        const count = h.counts[len];
        if (code - first < count) return h.symbols[index + (code - first)];
        index += count;
        first = (first + count) << 1;
        code <<= 1;
      }
      fail('잘못된 허프만 코드');
    }
    function decodeBlock(litTable, distTable) {
      for (;;) {
        const sym = decodeSym(litTable);
        if (sym < 256) {
          needOut(1);
          out[outPos++] = sym;
        } else if (sym === 256) {
          return;
        } else {
          const li = sym - 257;
          if (li < 0 || li >= LENGTH_BASE.length) fail('길이 코드가 올바르지 않아요.');
          const len = LENGTH_BASE[li] + (LENGTH_EXTRA[li] ? bits(LENGTH_EXTRA[li]) : 0);
          const di = decodeSym(distTable);
          if (di >= DIST_BASE.length) fail('거리 코드가 올바르지 않아요.');
          const dist = DIST_BASE[di] + (DIST_EXTRA[di] ? bits(DIST_EXTRA[di]) : 0);
          if (dist > outPos) fail('거리 값이 올바르지 않아요.');
          needOut(len);
          for (let i = 0; i < len; i++) {
            out[outPos] = out[outPos - dist];
            outPos++;
          }
        }
      }
    }

    let finalBlock = 0;
    while (!finalBlock) {
      finalBlock = bit();
      const type = bits(2);
      if (type === 0) {
        bitBuf = 0; bitCnt = 0;
        if (pos + 4 > src.length) fail('저장 블록 헤더가 짧아요.');
        const len = src[pos] | (src[pos + 1] << 8);
        const nlen = src[pos + 2] | (src[pos + 3] << 8);
        pos += 4;
        if ((len ^ 0xFFFF) !== nlen) fail('저장 블록 길이가 손상됐어요.');
        if (pos + len > src.length) fail('저장 블록 데이터가 짧아요.');
        needOut(len);
        out.set(src.subarray(pos, pos + len), outPos);
        pos += len;
        outPos += len;
      } else if (type === 1) {
        decodeBlock(FIXED_LIT_TABLE, FIXED_DIST_TABLE);
      } else if (type === 2) {
        const hlit = bits(5) + 257;
        const hdist = bits(5) + 1;
        const hclen = bits(4) + 4;
        const clLengths = new Uint8Array(19);
        for (let i = 0; i < hclen; i++) clLengths[CL_ORDER[i]] = bits(3);
        const clTable = buildHuffman(clLengths);
        const lengths = new Uint8Array(hlit + hdist);
        let idx = 0;
        while (idx < lengths.length) {
          const sym = decodeSym(clTable);
          if (sym < 16) {
            lengths[idx++] = sym;
          } else if (sym === 16) {
            if (idx === 0) fail('반복 길이 코드가 올바르지 않아요.');
            const prev = lengths[idx - 1];
            const rep = 3 + bits(2);
            for (let i = 0; i < rep && idx < lengths.length; i++) lengths[idx++] = prev;
          } else if (sym === 17) {
            const rep = 3 + bits(3);
            for (let i = 0; i < rep && idx < lengths.length; i++) lengths[idx++] = 0;
          } else if (sym === 18) {
            const rep = 11 + bits(7);
            for (let i = 0; i < rep && idx < lengths.length; i++) lengths[idx++] = 0;
          } else {
            fail('코드 길이 기호가 올바르지 않아요.');
          }
        }
        if (!lengths[256]) fail('종료 코드(256)가 없어요.');
        const litLengths = lengths.subarray(0, hlit);
        const distLengths = lengths.subarray(hlit, hlit + hdist);
        decodeBlock(buildHuffman(litLengths), buildHuffman(distLengths));
      } else {
        fail('지원하지 않는 블록 유형이에요.');
      }
    }
    return outPos === out.length ? out : out.slice(0, outPos);
  }

  async function inflateRaw(input, expectedSize) {
    const comp = toBytes(input);
    if (typeof DecompressionStream === 'function' && typeof Blob === 'function' && typeof Response === 'function') {
      try {
        const stream = new Blob([comp]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        const buffer = await new Response(stream).arrayBuffer();
        return new Uint8Array(buffer);
      } catch (_) {
        /* deflate-raw 미지원 환경은 순수 JS 해제기로 처리 */
      }
    }
    return inflateRawJS(comp, expectedSize);
  }

  /* ---------- ZIP 읽기 ---------- */
  function readZip(input) {
    const bytes = toBytes(input);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const len = bytes.length;
    if (len < 22) return Promise.reject(new Error('ZIP 파일이 너무 작아요.'));

    let eocd = -1;
    const scanStart = Math.max(0, len - 22 - 65535);
    for (let i = len - 22; i >= scanStart; i--) {
      if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) return Promise.reject(new Error('ZIP 파일의 끝 표시(EOCD)를 찾지 못했어요.'));

    const totalEntries = view.getUint16(eocd + 10, true);
    const cdSize = view.getUint32(eocd + 12, true);
    const cdOffset = view.getUint32(eocd + 16, true);
    if (cdOffset + cdSize > len) return Promise.reject(new Error('ZIP 중앙 디렉터리가 손상됐어요.'));

    const entries = [];
    let p = cdOffset;
    for (let i = 0; i < totalEntries; i++) {
      if (p + 46 > len || view.getUint32(p, true) !== 0x02014b50) {
        return Promise.reject(new Error('ZIP 중앙 디렉터리 항목이 손상됐어요.'));
      }
      const flags = view.getUint16(p + 8, true);
      const method = view.getUint16(p + 10, true);
      const crc = view.getUint32(p + 16, true);
      const compressedSize = view.getUint32(p + 20, true);
      const size = view.getUint32(p + 24, true);
      const nameLen = view.getUint16(p + 28, true);
      const extraLen = view.getUint16(p + 30, true);
      const commentLen = view.getUint16(p + 32, true);
      const localOffset = view.getUint32(p + 42, true);
      const nameBytes = bytes.subarray(p + 46, p + 46 + nameLen);
      let name = decoder.decode(nameBytes);
      const entry = {
        name,
        flags,
        method,
        crc32: crc,
        compressedSize,
        size,
        localOffset,
        extract: async function () {
          if (localOffset + 30 > len || view.getUint32(localOffset, true) !== 0x04034b50) {
            throw new Error('ZIP 로컬 헤더가 손상됐어요: ' + name);
          }
          const localNameLen = view.getUint16(localOffset + 26, true);
          const localExtraLen = view.getUint16(localOffset + 28, true);
          const dataStart = localOffset + 30 + localNameLen + localExtraLen;
          const dataEnd = dataStart + compressedSize;
          if (dataEnd > len) throw new Error('ZIP 항목 데이터가 잘려 있어요: ' + name);
          const compressed = bytes.subarray(dataStart, dataEnd);
          let result;
          if (method === 0) result = compressed.slice();
          else if (method === 8) result = await inflateRaw(compressed, size);
          else throw new Error('지원하지 않는 ZIP 압축 방식이에요 (' + method + '): ' + name);
          if (crc && crc32(result) !== crc) throw new Error('ZIP 파일 CRC가 맞지 않아요: ' + name);
          return result;
        }
      };
      entries.push(entry);
      p += 46 + nameLen + extraLen + commentLen;
    }
    return Promise.resolve(entries);
  }

  function pickCreativeJsonEntry(entries) {
    const candidates = entries.filter(function (e) {
      const name = String(e.name || '').replace(/\\/g, '/');
      if (!name || name.endsWith('/')) return false;
      if (/(^|\/)__MACOSX\//i.test(name)) return false;
      const base = name.split('/').pop();
      if (!base || base.startsWith('.') || base.startsWith('~$')) return false;
      return /\.json$/i.test(name);
    });
    if (!candidates.length) return null;
    const find = function (name) {
      return candidates.find(function (e) { return e.name.replace(/\\/g, '/').toLowerCase() === name; });
    };
    return find('data.json') || find('creative-studio.json') ||
      candidates.find(function (e) { return !e.name.replace(/\\/g, '/').includes('/'); }) ||
      candidates[0];
  }

  async function extractCreativeJson(input) {
    const entries = await readZip(input);
    const entry = pickCreativeJsonEntry(entries);
    if (!entry) throw new Error('ZIP 파일 안에서 창작소 JSON(data.json)을 찾지 못했어요.');
    const raw = await entry.extract();
    let parsed;
    try {
      parsed = JSON.parse(decodeText(raw));
    } catch (_) {
      throw new Error('ZIP 안의 JSON(' + entry.name + ') 문법이 올바르지 않아요.');
    }
    return { data: parsed, entryName: entry.name, entries: entries.map(function (e) { return e.name; }) };
  }

  async function readCreativeJson(input) {
    const result = await extractCreativeJson(input);
    return result.data;
  }

  async function parseCreativeFile(input) {
    const bytes = toBytes(input);
    if (isZipBytes(bytes)) return readCreativeJson(bytes);
    try {
      return JSON.parse(decodeText(bytes));
    } catch (_) {
      throw new Error('창작소 JSON 문법이 올바르지 않아요.');
    }
  }

  return {
    crc32: crc32,
    createZip: createZip,
    readZip: readZip,
    inflateRaw: inflateRaw,
    inflateRawJS: inflateRawJS,
    isZipBytes: isZipBytes,
    decodeText: decodeText,
    toBytes: toBytes,
    extractCreativeJson: extractCreativeJson,
    readCreativeJson: readCreativeJson,
    parseCreativeFile: parseCreativeFile
  };
});
