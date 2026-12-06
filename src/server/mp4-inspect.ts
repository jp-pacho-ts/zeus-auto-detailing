import "server-only";
import { MAX_VIDEO_BYTES } from "@/lib/site-media";

// Website hero videos (20261205000000_site_media). The type comes from the box structure, never from a name or a declared type.
// Accepted: an MP4 (ftyp first, not QuickTime) with a moov and an mdat whose video is H.264 (avc1/avc3), which every browser plays.
// iPhone HEVC and other codecs are refused so a hero never shows a video that will not play.
// Cleaning: every udta, meta and uuid box at the top level, in moov and in each trak (where phones keep the location, the device
// and XMP) becomes a free box of the same size with a zeroed payload. Nothing moves, so the chunk offsets stay valid.
// Only box headers are read; no media is decoded.
export type InspectedVideo = { ok: true; data: Buffer } | { ok: false; reason: "TYPE" | "CODEC" | "SIZE" };

const TOP = new Set(["ftyp", "moov", "mdat", "free", "skip", "wide", "pdin", "sidx", "moof", "mfra", "uuid", "meta", "udta"]);
const STRIP = new Set(["udta", "meta", "uuid"]);
const H264 = new Set(["avc1", "avc3"]);
const OTHER_VIDEO = new Set(["hvc1", "hev1", "dvh1", "dvhe", "vp08", "vp09", "av01", "mp4v", "s263", "mjp2"]);

class Malformed extends Error {}
type Box = { type: string; start: number; body: number; end: number };

function boxes(b: Buffer, from: number, to: number, top = false): Box[] {
  const out: Box[] = [];
  let at = from;
  while (at < to) {
    if (to - at < 8) throw new Malformed();
    let size = b.readUInt32BE(at), header = 8;
    const type = b.toString("latin1", at + 4, at + 8);
    if (size === 1) {
      if (to - at < 16) throw new Malformed();
      const large = b.readBigUInt64BE(at + 8);
      if (large > BigInt(to - at)) throw new Malformed();
      size = Number(large);
      header = 16;
    } else if (size === 0) {
      if (!top) throw new Malformed();
      size = to - at;
    }
    if (size < header || at + size > to) throw new Malformed();
    out.push({ type, start: at, body: at + header, end: at + size });
    at += size;
  }
  return out;
}

const child = (b: Buffer, parent: Box, type: string) => boxes(b, parent.body, parent.end).find((x) => x.type === type);

// The first sample entry type of a trak (moov/trak/mdia/minf/stbl/stsd), or null when the path is missing.
function sampleEntry(b: Buffer, trak: Box): string | null {
  let at: Box | undefined = trak;
  for (const type of ["mdia", "minf", "stbl", "stsd"]) at = at && child(b, at, type);
  if (!at || at.end - at.body < 8) return null;
  const [entry] = boxes(b, at.body + 8, at.end); // stsd: version, flags and entry count come first
  return entry?.type ?? null;
}

function neutralise(out: Buffer, x: Box) {
  out.write("free", x.start + 4, "latin1");
  out.fill(0, x.body, x.end);
}

export function inspectMp4(input: Uint8Array): InspectedVideo {
  if (input.byteLength > MAX_VIDEO_BYTES) return { ok: false, reason: "SIZE" };
  const out = Buffer.from(input); // a copy: the caller's buffer never changes
  try {
    const top = boxes(out, 0, out.length, true);
    const ftyp = top[0];
    if (!ftyp || ftyp.type !== "ftyp" || ftyp.end - ftyp.body < 4 || out.toString("latin1", ftyp.body, ftyp.body + 4) === "qt  ") throw new Malformed();
    if (top.some((x) => !TOP.has(x.type)) || top.filter((x) => x.type === "moov").length !== 1 || !top.some((x) => x.type === "mdat")) throw new Malformed();
    const moov = top.find((x) => x.type === "moov")!;
    const inMoov = boxes(out, moov.body, moov.end);
    const traks = inMoov.filter((x) => x.type === "trak");
    const entries = traks.map((t) => sampleEntry(out, t));
    if (entries.some((e) => e !== null && OTHER_VIDEO.has(e)) || !entries.some((e) => e !== null && H264.has(e))) return { ok: false, reason: "CODEC" };
    const strip = [...top, ...inMoov, ...traks.flatMap((t) => boxes(out, t.body, t.end))].filter((x) => STRIP.has(x.type));
    for (const x of strip) neutralise(out, x);
    return { ok: true, data: out };
  } catch (error) {
    if (error instanceof Malformed || error instanceof RangeError) return { ok: false, reason: "TYPE" };
    throw error;
  }
}
