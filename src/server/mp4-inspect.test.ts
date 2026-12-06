import assert from "node:assert/strict";
import { test } from "node:test";
import { inspectMp4 } from "./mp4-inspect";
import { LOCATION, ascii, box, largeBox, mp4, trak, u32 } from "./mp4.fixture";

const ok = (input: Buffer) => {
  const r = inspectMp4(input);
  assert.ok(r.ok, `expected ok, got ${JSON.stringify(r)}`);
  return r.data;
};
const reason = (input: Buffer) => {
  const r = inspectMp4(input);
  assert.equal(r.ok, false);
  return r.ok ? null : r.reason;
};

test("M1 a clean H.264 file comes back byte-identical", () => {
  const file = mp4();
  assert.deepEqual(ok(file), file);
  assert.deepEqual(ok(mp4({ codec: "avc3", audio: false })), mp4({ codec: "avc3", audio: false }));
});

test("M2 a location under moov/udta is zeroed, renamed free, and the length is unchanged", () => {
  const file = mp4({ withLocation: true });
  const out = ok(file);
  assert.equal(out.length, file.length);
  assert.equal(out.includes(ascii(LOCATION)), false, "the coordinates are gone");
  assert.equal(out.includes(ascii("udta")), false);
  assert.ok(file.includes(ascii(LOCATION)), "the caller's buffer is not changed");
  // The media bytes after moov did not move.
  assert.deepEqual(out.subarray(out.length - 64), file.subarray(file.length - 64));
});

test("M3 top-level uuid (XMP) and meta, and a trak's udta, are neutralised the same way", () => {
  const xmp = box("uuid", ascii("BE7ACFCB97A942E89C71999491E3AFAC"), ascii("<x:xmpmeta>GPS 11.2433</x:xmpmeta>"));
  const meta = box("meta", u32(0), box("hdlr", Buffer.alloc(25)), box("ilst", ascii("Pixel 8 Pro")));
  const trakWithUdta = box("trak", box("tkhd", Buffer.alloc(84)), box("udta", ascii("device: Pixel 8 Pro")),
    box("mdia", box("minf", box("stbl", box("stsd", u32(0), u32(1), box("avc1", Buffer.alloc(78)))))));
  const file = Buffer.concat([box("ftyp", ascii("mp42"), u32(0), ascii("mp42")), xmp, meta,
    box("moov", box("mvhd", Buffer.alloc(100)), trakWithUdta), box("mdat", Buffer.alloc(16, 7))]);
  const out = ok(file);
  assert.equal(out.length, file.length);
  for (const leak of ["xmpmeta", "Pixel 8 Pro", "device:"]) assert.equal(out.includes(ascii(leak)), false, leak);
});

test("M4 refuses HEVC and QuickTime", () => {
  assert.equal(reason(mp4({ codec: "hvc1" })), "CODEC");
  assert.equal(reason(mp4({ codec: "hev1" })), "CODEC");
  assert.equal(reason(mp4({ codec: "vp09" })), "CODEC");
  assert.equal(reason(mp4({ brand: "qt  " })), "TYPE");
  assert.equal(reason(mp4({ codec: "mp4a", audio: false })), "CODEC", "no H.264 video track");
});

test("M5 truncated or overlong boxes, missing moov or mdat, and non-MP4 bytes give TYPE", () => {
  const file = mp4();
  assert.equal(reason(file.subarray(0, file.length - 1)), "TYPE", "truncated mdat");
  const overlong = Buffer.from(file); overlong.writeUInt32BE(0xffffff, 0);
  assert.equal(reason(overlong), "TYPE");
  const tiny = Buffer.from(file); tiny.writeUInt32BE(4, 0);
  assert.equal(reason(tiny), "TYPE", "size below the header");
  assert.equal(reason(Buffer.concat([box("ftyp", ascii("isom"), u32(0)), box("mdat", Buffer.alloc(4))])), "TYPE", "no moov");
  assert.equal(reason(Buffer.concat([box("ftyp", ascii("isom"), u32(0)), box("moov", trak("avc1"))])), "TYPE", "no mdat");
  assert.equal(reason(Buffer.concat([box("moov", trak("avc1")), box("ftyp", ascii("isom"), u32(0)), box("mdat", Buffer.alloc(4))])), "TYPE", "ftyp not first");
  assert.equal(reason(Buffer.concat([file, box("zzzz", Buffer.alloc(4))])), "TYPE", "unknown top-level box");
  assert.equal(reason(Buffer.from("RIFF....WEBPVP8 ")), "TYPE");
  assert.equal(reason(Buffer.alloc(0)), "TYPE");
});

test("M6 a 64-bit largesize mdat is walked correctly, and size 0 is allowed for the last box only", () => {
  const large = mp4({ large: true });
  assert.deepEqual(ok(large), large);
  const toEnd = Buffer.from(mp4());
  toEnd.writeUInt32BE(0, toEnd.length - 72); // mdat header: 8 bytes + 64 bytes of media
  assert.deepEqual(ok(toEnd), toEnd);
  const zeroFirst = Buffer.concat([box("ftyp", ascii("isom"), u32(0)), Buffer.concat([u32(0), ascii("free")]), mp4().subarray(24)]);
  assert.equal(reason(zeroFirst), "TYPE");
  assert.equal(reason(largeBox("ftyp", Buffer.alloc(4)).subarray(0, 12)), "TYPE", "cut inside the 64-bit size");
});

test("M7 more than 50 MB is SIZE", () => {
  assert.equal(reason(Buffer.alloc(50 * 1024 * 1024 + 1)), "SIZE");
});
