// the smallest MP4 a phone plays: one H.264 track, the index in front. mp4(samples [{data, key}], {w, h, fps, avcC}) → Uint8Array
function mp4(samples, o) {
  const T = 90000, dur = T / o.fps, n = samples.length, total = Math.round(n * dur), txt = (s) => [...s].map((c) => c.charCodeAt(0));
  const u32 = (v) => [v >>> 24 & 255, v >>> 16 & 255, v >>> 8 & 255, v & 255], u16 = (v) => [v >>> 8 & 255, v & 255], zeros = (k) => new Array(k).fill(0);
  const box = (type, ...parts) => { let len = 8; for (const p of parts) len += p.length; const b = new Uint8Array(len); b.set(u32(len)); b.set(txt(type), 4); let i = 8; for (const p of parts) { b.set(p, i); i += p.length; } return b; };
  const full = (type, v, f, ...parts) => box(type, [v, f >>> 16 & 255, f >>> 8 & 255, f & 255], ...parts), unity = [...u32(65536), ...zeros(12), ...u32(65536), ...zeros(12), ...u32(0x40000000)];
  const list = (a) => { const b = new Uint8Array(a.length * 4), d = new DataView(b.buffer); a.forEach((v, i) => d.setUint32(i * 4, v)); return b; };
  const avc1 = box('avc1', zeros(6), u16(1), zeros(16), u16(o.w), u16(o.h), u32(0x480000), u32(0x480000), u32(0), u16(1), zeros(32), u16(24), [255, 255], box('avcC', o.avcC), box('colr', txt('nclx'), u16(1), u16(1), u16(1), [0]));
  const moov = (at) => box('moov', full('mvhd', 0, 0, u32(0), u32(0), u32(T), u32(total), u32(65536), u16(256), zeros(10), unity, zeros(24), u32(2)),
    box('trak', full('tkhd', 0, 3, u32(0), u32(0), u32(1), u32(0), u32(total), zeros(8), u16(0), u16(0), u16(0), u16(0), unity, u32(o.w * 65536), u32(o.h * 65536)),
      box('mdia', full('mdhd', 0, 0, u32(0), u32(0), u32(T), u32(total), u16(0x55c4), u16(0)), full('hdlr', 0, 0, u32(0), txt('vide'), zeros(12), txt('video'), [0]),
        box('minf', full('vmhd', 0, 1, zeros(8)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
          box('stbl', full('stsd', 0, 0, u32(1), avc1), full('stts', 0, 0, u32(1), u32(n), u32(dur)), full('stss', 0, 0, u32(samples.filter((s) => s.key).length), list(samples.map((s, i) => (s.key ? i + 1 : 0)).filter(Boolean))),
            full('stsc', 0, 0, u32(1), u32(1), u32(n), u32(1)), full('stsz', 0, 0, u32(0), u32(n), list(samples.map((s) => s.data.length))), full('stco', 0, 0, u32(1), u32(at)))))));
  const ftyp = box('ftyp', txt('isom'), u32(512), txt('isomiso2avc1mp41')), head = moov(0).length, size = samples.reduce((a, s) => a + s.data.length, 0), out = new Uint8Array(ftyp.length + head + 8 + size);
  out.set(ftyp); out.set(moov(ftyp.length + head + 8), ftyp.length); out.set(u32(size + 8), ftyp.length + head); out.set(txt('mdat'), ftyp.length + head + 4); let i = ftyp.length + head + 8; for (const s of samples) { out.set(s.data, i); i += s.data.length; } return out;
}
if (typeof module !== 'undefined') module.exports = { mp4 };
