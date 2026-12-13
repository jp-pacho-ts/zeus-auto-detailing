// Synthetic MP4 files for mp4-inspect tests: only the box structure the check walks, no real media.
export const u32 = (n: number) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
export const ascii = (s: string) => Buffer.from(s, "latin1");

export function box(type: string, ...parts: Buffer[]): Buffer {
  const body = Buffer.concat(parts);
  return Buffer.concat([u32(8 + body.length), ascii(type), body]);
}

// A box with a 64-bit size (size field 1, then the real size).
export function largeBox(type: string, body: Buffer): Buffer {
  const size = Buffer.alloc(8);
  size.writeBigUInt64BE(BigInt(16 + body.length));
  return Buffer.concat([u32(1), ascii(type), size, body]);
}

export function trak(codec: string): Buffer {
  const stsd = box("stsd", u32(0), u32(1), box(codec, Buffer.alloc(78)));
  return box("trak", box("tkhd", Buffer.alloc(84)), box("mdia", box("mdhd", Buffer.alloc(24)), box("hdlr", Buffer.alloc(25)), box("minf", box("stbl", stsd))));
}

export const LOCATION = "+11.2433+125.0039/";
export const locationUdta = () => box("udta", box("©xyz", Buffer.from([0, LOCATION.length, 0x15, 0xc7]), ascii(LOCATION)));

export function mp4(o: { brand?: string; codec?: string; audio?: boolean; withLocation?: boolean; mdat?: Buffer; large?: boolean } = {}): Buffer {
  const ftyp = box("ftyp", ascii(o.brand ?? "isom"), u32(0x200), ascii("isomavc1"));
  const moov = box("moov", box("mvhd", Buffer.alloc(100)), trak(o.codec ?? "avc1"), ...(o.audio === false ? [] : [trak("mp4a")]), ...(o.withLocation ? [locationUdta()] : []));
  const media = o.mdat ?? Buffer.from(Array.from({ length: 64 }, (_, i) => i));
  return Buffer.concat([ftyp, moov, o.large ? largeBox("mdat", media) : box("mdat", media)]);
}
