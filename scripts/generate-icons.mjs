import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

/**
 * Pure-Node supersampled SDF icon generator (zero native deps).
 * Generates crisp anti-aliased PNG icons for iOS Home Screen, Android/PWA, and Notification Badge.
 */

const OUT_DIR = path.resolve(process.cwd(), 'public', 'icons');
fs.mkdirSync(OUT_DIR, { recursive: true });

// CRC32 table for PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([lenBuf, combined, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter: None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function distSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay), 0, 1);
  return Math.hypot(pax - bax * h, pay - bay * h);
}

function blend(dst, src, alpha) {
  const a = clamp(alpha, 0, 1);
  return [
    dst[0] * (1 - a) + src[0] * a,
    dst[1] * (1 - a) + src[1] * a,
    dst[2] * (1 - a) + src[2] * a,
    dst[3] * (1 - a) + 255 * a,
  ];
}

function renderIcon(size, { transparentBadge = false } = {}) {
  const buf = Buffer.alloc(size * size * 4);
  const samples = 4; // 4x4 supersampling for crisp anti-aliasing
  const invSamples = 1 / (samples * samples);

  const bgDark = [8, 9, 12]; // #08090C
  const bgGlow = [24, 21, 14]; // subtle warm amber-obsidian radial sheen
  const ringTrack = [34, 38, 49]; // #222631
  const accent = [245, 176, 0]; // #F5B000
  const accentBright = [255, 204, 51]; // #FFCC33
  const ink = [244, 245, 248]; // #F4F5F8

  // Normalized coordinates in [-1, 1]
  const ringR = 0.61;
  const ringHalfW = 0.056;
  const checkHalfW = 0.068;

  // Checkmark vertices
  const c1 = [-0.25, 0.02];
  const c2 = [-0.07, 0.20];
  const c3 = [0.27, -0.18];

  // Arc endpoints for the active amber progress sweep (from top 12 o'clock clockwise ~245 deg)
  const startAngle = -Math.PI / 2;
  const sweepAngle = Math.PI * 1.38; // ~248 degrees
  const endAngle = startAngle + sweepAngle;

  const arcStart = [Math.cos(startAngle) * ringR, Math.sin(startAngle) * ringR];
  const arcEnd = [Math.cos(endAngle) * ringR, Math.sin(endAngle) * ringR];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let rAcc = 0;
      let gAcc = 0;
      let bAcc = 0;
      let aAcc = 0;

      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const u = ((x + (sx + 0.5) / samples) / size) * 2 - 1;
          const v = ((y + (sy + 0.5) / samples) / size) * 2 - 1;

          const distCenter = Math.hypot(u, v);

          let col;
          if (transparentBadge) {
            col = [255, 255, 255, 0];
          } else {
            // Subtle centered radial sheen on deep obsidian
            const sheen = Math.max(0, 1 - distCenter * 0.95);
            const s2 = sheen * sheen * 0.8;
            col = [
              bgDark[0] * (1 - s2) + bgGlow[0] * s2,
              bgDark[1] * (1 - s2) + bgGlow[1] * s2,
              bgDark[2] * (1 - s2) + bgGlow[2] * s2,
              255,
            ];
          }

          // Background ring track
          const dRing = Math.abs(distCenter - ringR) - ringHalfW;
          const aa = 2.2 / size;

          if (!transparentBadge) {
            const trackAlpha = 1 - smoothstep(-aa, aa, dRing);
            if (trackAlpha > 0) {
              col = blend(col, ringTrack, trackAlpha);
            }
          }

          // Active Signal Amber progress arc with rounded endcaps
          let angle = Math.atan2(v, u) - startAngle;
          while (angle < 0) angle += Math.PI * 2;
          while (angle >= Math.PI * 2) angle -= Math.PI * 2;

          let dArc;
          if (angle <= sweepAngle) {
            dArc = Math.abs(distCenter - ringR) - ringHalfW;
          } else {
            const dCapStart = Math.hypot(u - arcStart[0], v - arcStart[1]) - ringHalfW;
            const dCapEnd = Math.hypot(u - arcEnd[0], v - arcEnd[1]) - ringHalfW;
            dArc = Math.min(dCapStart, dCapEnd);
          }

          // Soft ambient glow behind the amber arc
          if (!transparentBadge && dArc < 0.16) {
            const glow = Math.pow(clamp(1 - Math.max(0, dArc) / 0.16, 0, 1), 2.4) * 0.16;
            col = blend(col, accent, glow);
          }

          const arcAlpha = 1 - smoothstep(-aa, aa, dArc);
          if (arcAlpha > 0) {
            const t = clamp(angle / sweepAngle, 0, 1);
            const arcColor = transparentBadge
              ? [255, 255, 255]
              : [
                  accent[0] * (1 - t * 0.3) + accentBright[0] * (t * 0.3),
                  accent[1] * (1 - t * 0.3) + accentBright[1] * (t * 0.3),
                  accent[2] * (1 - t * 0.3) + accentBright[2] * (t * 0.3),
                ];
            col = blend(col, arcColor, arcAlpha);
          }

          // Crisp geometric checkmark
          const dCheck =
            Math.min(
              distSegment(u, v, c1[0], c1[1], c2[0], c2[1]),
              distSegment(u, v, c2[0], c2[1], c3[0], c3[1]),
            ) - checkHalfW;
          const checkAlpha = 1 - smoothstep(-aa, aa, dCheck);
          if (checkAlpha > 0) {
            col = blend(col, transparentBadge ? [255, 255, 255] : ink, checkAlpha);
          }

          rAcc += col[0];
          gAcc += col[1];
          bAcc += col[2];
          aAcc += col[3];
        }
      }

      const idx = (y * size + x) * 4;
      buf[idx] = Math.round(rAcc * invSamples);
      buf[idx + 1] = Math.round(gAcc * invSamples);
      buf[idx + 2] = Math.round(bAcc * invSamples);
      buf[idx + 3] = Math.round(aAcc * invSamples);
    }
  }

  return encodePNG(size, size, buf);
}

const targets = [
  { name: 'apple-touch-icon.png', size: 180, opts: {} },
  { name: 'icon-192.png', size: 192, opts: {} },
  { name: 'icon-512.png', size: 512, opts: {} },
  { name: 'badge-72.png', size: 72, opts: { transparentBadge: true } },
];

for (const t of targets) {
  const png = renderIcon(t.size, t.opts);
  const outPath = path.join(OUT_DIR, t.name);
  fs.writeFileSync(outPath, png);
  console.log(`Generated ${t.name} (${t.size}x${t.size}, ${png.length} bytes)`);
}
