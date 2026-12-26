/**
 * Rendering isometrico fotorealistico del Gran Sasso d'Italia (Fonte Cerreto, Campo Imperatore,
 * Corno Grande, Corno Piccolo): modello altimetrico Copernicus GLO-30 + ortofoto satellitare
 * Esri World Imagery z18 drappeggiata sul rilievo, proiezione ENU (heading 315°, pitch 45°),
 * z-buffer, ombreggiatura alpina e bordi sfumati. Produce anche le mappe di attributi
 * (quota, pendenza, esposizione, luce) usate per la versione invernale.
 *
 * Copyright (c) 2026 Nicola Verlini (MIT)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { apriDem } from "./dem.mjs";
import { creaQuadro } from "./geo.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CFG = JSON.parse(readFileSync(path.join(ROOT, "config/gran-sasso.json"), "utf8"));
const DEM_FILE = path.join(ROOT, "data/raw/dem", CFG.dem.tile + ".tif");
const CACHE_DIR = path.join(ROOT, CFG.satellite.cache);
const OUT_DIR = path.join(ROOT, "data/derived");
mkdirSync(OUT_DIR, { recursive: true });

const Z = CFG.satellite.zoom;
const NTILES = 2 ** Z;
const lonToTileX = (lon) => ((lon + 180) / 360) * NTILES;
const latToTileY = (lat) => {
  const rad = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * NTILES;
};
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

const [s, w, n, e] = CFG.bbox;
const txMin = Math.floor(lonToTileX(w));
const txMax = Math.floor(lonToTileX(e));
const tyMin = Math.floor(latToTileY(n));
const tyMax = Math.floor(latToTileY(s));
const colsT = txMax - txMin + 1;
const rowsT = tyMax - tyMin + 1;
console.log(`Esri z${Z}: ${colsT}x${rowsT} = ${colsT * rowsT} tessere`);

const tasks = [];
for (let ty = tyMin; ty <= tyMax; ty++) for (let tx = txMin; tx <= txMax; tx++) tasks.push({ tx, ty });

{
  let mancanti = 0;
  const q = tasks.slice();
  async function dl() {
    while (q.length) {
      const { tx, ty } = q.shift();
      const f = path.join(CACHE_DIR, `${tx}_${ty}.jpg`);
      if (existsSync(f)) continue;
      mkdirSync(CACHE_DIR, { recursive: true });
      let ok = false;
      for (let a = 0; a < 4 && !ok; a++) {
        try {
          const r = await fetch(`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${Z}/${ty}/${tx}`);
          if (r.ok) { writeFileSync(f, Buffer.from(await r.arrayBuffer())); ok = true; }
        } catch {}
      }
      if (!ok) mancanti++;
    }
  }
  await Promise.all(Array.from({ length: 16 }, dl));
  if (mancanti) throw new Error(`Tessere satellitari mancanti: ${mancanti}`);
}

const satW = colsT * 256;
const satH = rowsT * 256;
const satBuf = Buffer.alloc(satW * satH * 3);
{
  const dq = tasks.slice();
  async function dec() {
    while (dq.length) {
      const { tx, ty } = dq.shift();
      const raw = await sharp(path.join(CACHE_DIR, `${tx}_${ty}.jpg`)).removeAlpha().raw().toBuffer();
      const ox = (tx - txMin) * 256;
      const oy = (ty - tyMin) * 256;
      for (let y = 0; y < 256; y++) raw.copy(satBuf, ((oy + y) * satW + ox) * 3, y * 768, y * 768 + 768);
    }
  }
  await Promise.all(Array.from({ length: 8 }, dec));
}

function sampleSat(u, v) {
  const x = clamp(u, 0, satW - 1.001);
  const y = clamp(v, 0, satH - 1.001);
  const x0 = x | 0, y0 = y | 0;
  const fx = x - x0, fy = y - y0;
  const i00 = (y0 * satW + x0) * 3;
  const i10 = i00 + 3;
  const i01 = i00 + satW * 3;
  const i11 = i01 + 3;
  const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
  return [
    satBuf[i00] * w00 + satBuf[i10] * w10 + satBuf[i01] * w01 + satBuf[i11] * w11,
    satBuf[i00 + 1] * w00 + satBuf[i10 + 1] * w10 + satBuf[i01 + 1] * w01 + satBuf[i11 + 1] * w11,
    satBuf[i00 + 2] * w00 + satBuf[i10 + 2] * w10 + satBuf[i01 + 2] * w01 + satBuf[i11 + 2] * w11,
  ];
}

const dem = await apriDem(DEM_FILE);
const quadro = creaQuadro(CFG);
const SCALE = 2; // master HD: 2x rispetto al livello nativo (coordinate d'arte)

// Estensione del quadro d'arte
let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
{
  const N = 400;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const lat = s + ((n - s) * i) / N, lon = w + ((e - w) * j) / N;
    const p = quadro.daGeo(lat, lon, dem.campione(lat, lon));
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
}
const MARGINE = 40;
const artMinX = Math.floor(minX) - MARGINE;
const artMinY = Math.floor(minY) - MARGINE;
const artMaxX = Math.ceil(maxX) + MARGINE;
const artMaxY = Math.ceil(maxY) + MARGINE;
const W1 = artMaxX - artMinX, H1 = artMaxY - artMinY;
const W = W1 * SCALE, H = H1 * SCALE;
console.log(`Quadro d'arte: x ${artMinX}..${artMaxX}, y ${artMinY}..${artMaxY}; master HD ${W}x${H}`);

const ROWS = 900, COLS = 740;
const dLat = (n - s) / (ROWS - 1);
const dLon = (e - w) / (COLS - 1);
const G = ROWS * COLS;
const gX = new Float32Array(G), gY = new Float32Array(G), gZ = new Float32Array(G);
const gQ = new Float32Array(G), gE = new Float32Array(G), gN = new Float32Array(G);
const gU = new Float32Array(G), gV = new Float32Array(G);
for (let r = 0; r < ROWS; r++) {
  const lat = s + r * dLat;
  const tv = (latToTileY(lat) - tyMin) * 256;
  for (let c = 0; c < COLS; c++) {
    const lon = w + c * dLon;
    const q = dem.campione(lat, lon);
    const p = quadro.daGeo(lat, lon, q);
    const idx = r * COLS + c;
    gX[idx] = (p.x - artMinX) * SCALE;
    gY[idx] = (p.y - artMinY) * SCALE;
    gZ[idx] = p.z;
    gQ[idx] = q;
    gE[idx] = p.e;
    gN[idx] = p.n;
    gU[idx] = (lonToTileX(lon) - txMin) * 256;
    gV[idx] = tv;
  }
}

const SKY = [212, 223, 230];
const outRgb = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) { const o = i * 3; outRgb[o] = SKY[0]; outRgb[o + 1] = SKY[1]; outRgb[o + 2] = SKY[2]; }
const zbuf = new Float32Array(W * H).fill(Infinity);
const maskBuf = Buffer.alloc(W * H);
// attributi: quota (m), pendenza (tan), esposizione (aspect verso cui scende il pendio, rad, 0=N, orario), luce diffusa
const aQ = new Float32Array(W * H);
const aS = new Float32Array(W * H);
const aA = new Float32Array(W * H);
const aD = new Float32Array(W * H);

const sunRaw = [-0.62, -0.38, 0.69];
const sunLen = Math.hypot(...sunRaw);
const sun = sunRaw.map((v) => v / sunLen);

function rasterTri(p0, p1, p2, attr) {
  const minXt = clamp(Math.floor(Math.min(p0.x, p1.x, p2.x)), 0, W - 1);
  const maxXt = clamp(Math.ceil(Math.max(p0.x, p1.x, p2.x)), 0, W - 1);
  const minYt = clamp(Math.floor(Math.min(p0.y, p1.y, p2.y)), 0, H - 1);
  const maxYt = clamp(Math.ceil(Math.max(p0.y, p1.y, p2.y)), 0, H - 1);
  const area = (p1.x - p0.x) * (p2.y - p0.y) - (p2.x - p0.x) * (p1.y - p0.y);
  if (Math.abs(area) < 1e-4) return;
  const invA = 1 / area;
  for (let y = minYt; y <= maxYt; y++) {
    const py = y + 0.5;
    for (let x = minXt; x <= maxXt; x++) {
      const px = x + 0.5;
      const w0 = ((p1.x - px) * (p2.y - py) - (p2.x - px) * (p1.y - py)) * invA;
      const w1 = ((p2.x - px) * (p0.y - py) - (p0.x - px) * (p2.y - py)) * invA;
      const w2 = 1 - w0 - w1;
      if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
      const z = w0 * p0.z + w1 * p1.z + w2 * p2.z;
      const idx = y * W + x;
      if (z <= zbuf[idx]) {
        zbuf[idx] = z;
        const off = idx * 3;
        if (attr) {
          const rgb = sampleSat(w0 * p0.u + w1 * p1.u + w2 * p2.u, w0 * p0.v + w1 * p1.v + w2 * p2.v);
          outRgb[off] = clamp(Math.round(rgb[0] * attr.shade), 0, 255);
          outRgb[off + 1] = clamp(Math.round(rgb[1] * attr.shade), 0, 255);
          outRgb[off + 2] = clamp(Math.round(rgb[2] * attr.shade), 0, 255);
          maskBuf[idx] = 255;
          aQ[idx] = w0 * p0.q + w1 * p1.q + w2 * p2.q;
          aS[idx] = w0 * p0.s + w1 * p1.s + w2 * p2.s;
          aA[idx] = Math.atan2(w0 * p0.ay + w1 * p1.ay + w2 * p2.ay, w0 * p0.ax + w1 * p1.ax + w2 * p2.ax);
          aD[idx] = w0 * p0.d + w1 * p1.d + w2 * p2.d;
        } else {
          outRgb[off] = 110; outRgb[off + 1] = 122; outRgb[off + 2] = 130;
          maskBuf[idx] = 128;
        }
      }
    }
  }
}

// Attributi per vertice (media delle celle adiacenti) interpolati dentro ogni triangolo:
// evita sfaccettature visibili nella versione invernale.
const vS = new Float32Array(G), vAx = new Float32Array(G), vAy = new Float32Array(G), vD = new Float32Array(G), vW = new Float32Array(G);
const cellAttr = [];
for (let r = 0; r < ROWS - 1; r++) {
  for (let c = 0; c < COLS - 1; c++) {
    const i00 = r * COLS + c, i10 = i00 + 1, i01 = (r + 1) * COLS + c;
    const de = gE[i10] - gE[i00], dn = gN[i01] - gN[i00];
    const dqE = (gQ[i10] - gQ[i00]) / (de || 1);
    const dqN = (gQ[i01] - gQ[i00]) / (dn || 1);
    const nLen = Math.hypot(dqE, dqN, 1);
    const diff = clamp((-dqE / nLen) * sun[0] + (-dqN / nLen) * sun[1] + (1 / nLen) * sun[2], 0, 1);
    const slope = Math.hypot(dqE, dqN);
    const aspect = Math.atan2(-dqE, -dqN);
    cellAttr.push({ diff, slope, aspect });
    for (const vi of [i00, i10, i01, i01 + 1]) {
      vS[vi] += slope; vAx[vi] += Math.cos(aspect); vAy[vi] += Math.sin(aspect); vD[vi] += diff; vW[vi] += 1;
    }
  }
}
for (let i = 0; i < G; i++) if (vW[i]) { vS[i] /= vW[i]; vD[i] /= vW[i]; }
const P = (i) => ({ x: gX[i], y: gY[i], z: gZ[i], u: gU[i], v: gV[i], q: gQ[i], s: vS[i], ax: vAx[i], ay: vAy[i], d: vD[i] });
for (let r = ROWS - 2; r >= 0; r--) {
  for (let c = 0; c < COLS - 1; c++) {
    const i00 = r * COLS + c, i10 = i00 + 1, i01 = (r + 1) * COLS + c, i11 = i01 + 1;
    const de = gE[i10] - gE[i00], dn = gN[i01] - gN[i00];
    const dqE = (gQ[i10] - gQ[i00]) / (de || 1);
    const dqN = (gQ[i01] - gQ[i00]) / (dn || 1);
    const nLen = Math.hypot(dqE, dqN, 1);
    const diff = clamp((-dqE / nLen) * sun[0] + (-dqN / nLen) * sun[1] + (1 / nLen) * sun[2], 0, 1);
    const slope = Math.hypot(dqE, dqN);
    // direzione di discesa = -gradiente
    const aspect = Math.atan2(-dqE, -dqN);
    const shade = 0.74 + 0.34 * diff;
    const attr = { shade, slope, aspect, diff };
    rasterTri(P(i00), P(i10), P(i11), attr);
    rasterTri(P(i00), P(i11), P(i01), attr);
  }
}

console.log("Salvataggio master satellitare e attributi...");
await sharp(outRgb, { raw: { width: W, height: H, channels: 3 }, limitInputPixels: false }).png({ compressionLevel: 3 }).toFile(path.join(OUT_DIR, "gs-sat-hd.png"));
await sharp(maskBuf, { raw: { width: W, height: H, channels: 1 }, limitInputPixels: false }).png({ compressionLevel: 3 }).toFile(path.join(OUT_DIR, "gs-mask-hd.png"));
const attrBuf = Buffer.alloc(W * H * 4 * 4);
for (let i = 0; i < W * H; i++) {
  attrBuf.writeFloatLE(aQ[i], i * 16);
  attrBuf.writeFloatLE(aS[i], i * 16 + 4);
  attrBuf.writeFloatLE(aA[i], i * 16 + 8);
  attrBuf.writeFloatLE(aD[i], i * 16 + 12);
}
writeFileSync(path.join(OUT_DIR, "gs-attr-hd.bin"), attrBuf);

const meta = {
  width: W1,
  height: H1,
  widthHd: W,
  heightHd: H,
  artMinX, artMinY, artMaxX, artMaxY,
  mpp: CFG.camera.mpp,
  headingDeg: CFG.camera.headingDeg,
  pitchDeg: CFG.camera.pitchDeg,
  skyHex: "#d4dfe6",
  satellite: `Esri World Imagery z${Z}`,
  generatoIl: new Date().toISOString(),
};
writeFileSync(path.join(OUT_DIR, "gran-sasso-base.json"), JSON.stringify(meta, null, 2) + "\n");
writeFileSync(path.join(OUT_DIR, "gran-sasso-neve.json"), JSON.stringify({ ...meta, skyHex: "#d8e4ef" }, null, 2) + "\n");
await sharp(outRgb, { raw: { width: W, height: H, channels: 3 }, limitInputPixels: false }).resize(Math.round(W / 6)).jpeg({ quality: 85 }).toFile(path.join(OUT_DIR, "gs-sat-preview.jpg"));
console.log("RENDER SATELLITARE COMPLETATO", meta);
