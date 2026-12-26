/**
 * Esportazione piramidi Deep Zoom (WebP 512x512, zoom 2..9) per estate (tiles/) e inverno (tiles-neve/).
 * Il livello z9 usa il master HD 2x (0,75 m/px); le coordinate d'arte restano riferite al livello nativo z8.
 *
 * Copyright (c) 2026 Nicola Verlini (MIT)
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CFG = JSON.parse(readFileSync(path.join(ROOT, "config/gran-sasso.json"), "utf8"));
const META = JSON.parse(readFileSync(path.join(ROOT, "data/derived/gran-sasso-base.json"), "utf8"));
const D = path.join(ROOT, "data/derived");

const TS = CFG.camera.tileSize;
const NATIVO = CFG.camera.zoomMax;
const ZMIN = CFG.camera.zoomMin;
const Q_HD = Number(process.env.Q_HD || 80);
const Q_NAT = Number(process.env.Q_NAT || 82);
const Q_LOW = Number(process.env.Q_LOW || 84);

async function generaPiramide(srcPng, srcHdPng, outDir, sky, label) {
  if (existsSync(outDir)) rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const { width: W, height: H, artMinX, artMinY, artMaxX, artMaxY } = META;
  const master = sharp(srcPng, { limitInputPixels: false }).ensureAlpha();
  let totalTiles = 0, totalBytes = 0;
  const perLevel = {};
  for (let z = NATIVO + 1; z >= ZMIN; z--) {
    const scale = 2 ** (NATIVO - z);
    const span = TS * scale;
    const txMin = Math.floor(artMinX / span);
    const txMax = Math.floor((artMaxX - 1) / span);
    const tyMin = Math.floor(artMinY / span);
    const tyMax = Math.floor((artMaxY - 1) / span);
    let levelBuf, scaledW, scaledH;
    if (z === NATIVO + 1) {
      scaledW = W * 2; scaledH = H * 2;
      levelBuf = await sharp(srcHdPng, { limitInputPixels: false }).ensureAlpha().raw().toBuffer();
    } else if (scale === 1) {
      scaledW = W; scaledH = H;
      levelBuf = await master.clone().raw().toBuffer();
    } else {
      scaledW = Math.max(1, Math.round(W / scale));
      scaledH = Math.max(1, Math.round(H / scale));
      levelBuf = await master.clone().resize(scaledW, scaledH, { kernel: "lanczos3" }).raw().toBuffer();
    }
    const originX = artMinX / scale;
    const originY = artMinY / scale;
    const q = z === NATIVO + 1 ? Q_HD : z === NATIVO ? Q_NAT : Q_LOW;
    let lvlBytes = 0;
    for (let ty = tyMin; ty <= tyMax; ty++) {
      for (let tx = txMin; tx <= txMax; tx++) {
        const tileLeft = tx * TS, tileTop = ty * TS;
        const interLeft = Math.max(tileLeft, Math.floor(originX));
        const interTop = Math.max(tileTop, Math.floor(originY));
        const interRight = Math.min(tileLeft + TS, Math.floor(originX) + scaledW);
        const interBottom = Math.min(tileTop + TS, Math.floor(originY) + scaledH);
        const cw = interRight - interLeft, ch = interBottom - interTop;
        if (cw <= 0 || ch <= 0) continue;
        const srcLeft = interLeft - Math.floor(originX);
        const srcTop = interTop - Math.floor(originY);
        const crop = Buffer.alloc(cw * ch * 4);
        for (let row = 0; row < ch; row++) {
          levelBuf.copy(crop, row * cw * 4, ((srcTop + row) * scaledW + srcLeft) * 4, ((srcTop + row) * scaledW + srcLeft + cw) * 4);
        }
        const tileDir = path.join(outDir, String(z), String(tx));
        mkdirSync(tileDir, { recursive: true });
        const outBuf = await sharp({ create: { width: TS, height: TS, channels: 4, background: sky } })
          .composite([{ input: crop, raw: { width: cw, height: ch, channels: 4 }, left: interLeft - tileLeft, top: interTop - tileTop }])
          .webp({ quality: q, effort: 5 })
          .toBuffer();
        writeFileSync(path.join(tileDir, ty + ".webp"), outBuf);
        totalTiles++; totalBytes += outBuf.length; lvlBytes += outBuf.length;
      }
    }
    perLevel[z] = +(lvlBytes / 1024 / 1024).toFixed(2);
  }
  console.log("Piramide " + label + ": " + totalTiles + " tessere, " + (totalBytes / 1024 / 1024).toFixed(2) + " MB", perLevel);
  return { totalTiles, totalBytes, zoomMax: NATIVO + 1 };
}

const statsBase = await generaPiramide(path.join(D, "gran-sasso-base.png"), path.join(D, "gran-sasso-base-hd.png"), path.join(ROOT, "web/public/tiles"), { r: 212, g: 223, b: 230, alpha: 1 }, "estate");
const statsNeve = await generaPiramide(path.join(D, "gran-sasso-neve.png"), path.join(D, "gran-sasso-neve-hd.png"), path.join(ROOT, "web/public/tiles-neve"), { r: 216, g: 228, b: 239, alpha: 1 }, "neve");
writeFileSync(path.join(D, "piramidi.json"), JSON.stringify({ statsBase, statsNeve }, null, 2));
