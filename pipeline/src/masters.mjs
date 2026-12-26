/**
 * Master estate e inverno del Gran Sasso Isometrico.
 * - Estate: ortofoto satellitare z18 drappeggiata, ritocco locale delle nuvole sul bordo sud-ovest,
 *   bordi del rilievo sfumati dolcemente nello sfondo.
 * - Inverno: innevamento guidato da quota (DEM), pendenza, esposizione e copertura del suolo
 *   (bosco / roccia / prateria) ricavate dall'immagine estiva, con pareti rocciose ripide scoperte.
 *
 * Copyright (c) 2026 Nicola Verlini (MIT)
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = path.join(ROOT, "data/derived");
const META = JSON.parse(readFileSync(path.join(OUT, "gran-sasso-base.json"), "utf8"));
const W = META.widthHd, H = META.heightHd;
const W1 = META.width, H1 = META.height;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };

const sat = await sharp(path.join(OUT, "gs-sat-hd.png"), { limitInputPixels: false }).removeAlpha().raw().toBuffer();
const mask = await sharp(path.join(OUT, "gs-mask-hd.png"), { limitInputPixels: false }).extractChannel(0).raw().toBuffer();
const attr = readFileSync(path.join(OUT, "gs-attr-hd.bin"));
const AQ = new Float32Array(W * H), AS = new Float32Array(W * H), AA = new Float32Array(W * H), AD = new Float32Array(W * H);
for (let i = 0; i < W * H; i++) {
  AQ[i] = attr.readFloatLE(i * 16);
  AS[i] = attr.readFloatLE(i * 16 + 4);
  AA[i] = attr.readFloatLE(i * 16 + 8);
  AD[i] = attr.readFloatLE(i * 16 + 12);
}

// ---------- 1. Ritocco nuvole (bordo sud-ovest, sotto Fonte Cerreto) ----------
// Le nuvole presenti nell'ortofoto satellitare vengono sostituite con tessitura di bosco sana
// prelevata da zone vicine (pipeline/src/ritocco-nuvole.py -> gs-sat-hd-ritocco.png).
const RITOCCO = path.join(OUT, "gs-sat-hd-ritocco.png");
const est = existsSync(RITOCCO)
  ? await sharp(RITOCCO, { limitInputPixels: false }).removeAlpha().raw().toBuffer()
  : Buffer.from(sat);

// leggero miglioramento cromatico e nitidezza come Gran Sasso
const estEnh = await sharp(est, { raw: { width: W, height: H, channels: 3 }, limitInputPixels: false })
  .modulate({ brightness: 1.04, saturation: 1.12 })
  .sharpen({ sigma: 0.7, m1: 0.5, m2: 1.4 })
  .raw().toBuffer();

// ---------- 2. Maschera alfa sfumata verso l'interno (bordi morbidi) ----------
const bin = Buffer.alloc(W * H);
for (let i = 0; i < W * H; i++) bin[i] = mask[i] === 255 ? 255 : 0;
const W4 = W >> 2, H4 = H >> 2;
const blur4 = await sharp(bin, { raw: { width: W, height: H, channels: 1 }, limitInputPixels: false })
  .resize(W4, H4, { kernel: "cubic" }).blur(9).extractChannel(0).raw().toBuffer();
for (let i = 0; i < W4 * H4; i++) {
  const v = blur4[i];
  blur4[i] = v <= 135 ? 0 : Math.min(255, Math.round(((v - 135) / 120) * 255));
}
const alpha = await sharp(blur4, { raw: { width: W4, height: H4, channels: 1 } })
  .resize(W, H, { kernel: "cubic" }).extractChannel(0).raw().toBuffer();

function applicaAlpha(rgb, sky) {
  const out = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) {
    const a = alpha[i] / 255, o = i * 3;
    for (let c = 0; c < 3; c++) out[o + c] = a >= 0.999 ? rgb[o + c] : Math.round(rgb[o + c] * a + sky[c] * (1 - a));
  }
  return out;
}

const SKY_EST = [212, 223, 230];
const SKY_NEVE = [216, 228, 239];
const estate = applicaAlpha(estEnh, SKY_EST);
await Promise.all([
  sharp(estate, { raw: { width: W, height: H, channels: 3 }, limitInputPixels: false }).png({ compressionLevel: 4 }).toFile(path.join(OUT, "gran-sasso-base-hd.png")),
  sharp(estate, { raw: { width: W, height: H, channels: 3 }, limitInputPixels: false }).resize(W1, H1, { kernel: "lanczos3" }).png({ compressionLevel: 5 }).toFile(path.join(OUT, "gran-sasso-base.png")),
]);
console.log("Master estate salvato");

// ---------- 3. Inverno ----------
// copertura del suolo dall'immagine estiva (prima del miglioramento cromatico)
const neve = Buffer.alloc(W * H * 3);
// rumore coerente per bordi neve naturali
function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967295; }
const noiseSmall = Buffer.alloc(Math.ceil(W / 24) * Math.ceil(H / 24));
{ const nw = Math.ceil(W / 24), nh = Math.ceil(H / 24); for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) noiseSmall[y * nw + x] = Math.round(hash(x, y) * 255); }
const noise = await sharp(noiseSmall, { raw: { width: Math.ceil(W / 24), height: Math.ceil(H / 24), channels: 1 } })
  .resize(W, H, { kernel: "cubic" }).extractChannel(0).raw().toBuffer();

for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = y * W + x, o = i * 3;
    if (mask[i] !== 255) { neve[o] = SKY_NEVE[0]; neve[o + 1] = SKY_NEVE[1]; neve[o + 2] = SKY_NEVE[2]; continue; }
    const r = est[o], g = est[o + 1], b = est[o + 2];
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const satC = mx > 0 ? (mx - mn) / mx : 0;
    const q = AQ[i], slope = AS[i], aspect = AA[i], diff = AD[i];

    // bosco: verde scuro dominante
    const greenDom = (g - Math.max(r, b)) / 255;
    const pForest = clamp(smoothstep(0.40, 0.16, lum) * smoothstep(-0.015, 0.05, greenDom + (g - r) / 510), 0, 1);

    // esposizione: versanti sud (aspect ~ pi) più soleggiati -> meno neve; nord più neve
    const southness = -Math.cos(aspect); // 1 = sud, -1 = nord
    const expoShift = southness * 90 * smoothstep(0.15, 0.6, slope);

    // quota neve: transizione altitudinale con variazione casuale dolce
    const jitter = (noise[i] / 255 - 0.5) * 160;
    const qEff = q + expoShift + jitter;
    let cover = smoothstep(1180, 1680, qEff);

    // pendenze ripide: la neve non attecchisce sulle pareti rocciose
    const steepRock = smoothstep(0.62, 1.25, slope);
    const rockiness = clamp(smoothstep(0.42, 0.1, satC) * 0.6 + 0.4, 0, 1);
    cover *= 1 - steepRock * (0.55 + 0.4 * rockiness) * (1 - pForest * 0.5);
    // pareti verticali quasi sempre scoperte
    cover *= 1 - smoothstep(1.3, 2.2, slope) * 0.85;
    cover = clamp(cover, 0, 1);

    // colore neve con ombreggiatura e micro-rilievo
    const micro = clamp((lum - 0.45) * 0.5, -0.2, 0.2);
    const sunK = clamp(diff * 0.8 + 0.2 + micro, 0, 1);
    const snowR = lerp(168, 247, sunK), snowG = lerp(190, 250, sunK), snowB = lerp(220, 255, sunK);

    // bosco innevato: chiome scure con neve
    const crownL = clamp((lum - 0.06) / 0.3, 0, 1);
    const frost = smoothstep(0.45, 0.9, crownL) * (0.45 + 0.55 * diff);
    const forR = lerp(46 + diff * 26, 212, frost), forG = lerp(56 + diff * 28, 224, frost), forB = lerp(66 + diff * 30, 238, frost);

    // roccia scoperta: versione invernale più fredda e contrastata del colore estivo
    const rockR = r * 0.86 + 14, rockG = g * 0.88 + 16, rockB = b * 0.94 + 22;

    const baseR = lerp(rockR, forR, pForest), baseG = lerp(rockG, forG, pForest), baseB = lerp(rockB, forB, pForest);
    // sotto la quota neve: terreno invernale spento (prati secchi, boschi)
    const winterR = lerp(baseR, r * 0.8 + 30, 0.5 * (1 - pForest)), winterG = lerp(baseG, g * 0.82 + 30, 0.5 * (1 - pForest)), winterB = lerp(baseB, b * 0.86 + 34, 0.5 * (1 - pForest));
    const lowSnow = smoothstep(1000, 1300, qEff) * 0.35 * (1 - steepRock);
    const c = Math.max(cover, lowSnow);

    neve[o] = clamp(Math.round(lerp(winterR, snowR, c)), 0, 255);
    neve[o + 1] = clamp(Math.round(lerp(winterG, snowG, c)), 0, 255);
    neve[o + 2] = clamp(Math.round(lerp(winterB, snowB, c)), 0, 255);
  }
}
const neveEnh = await sharp(neve, { raw: { width: W, height: H, channels: 3 }, limitInputPixels: false }).sharpen({ sigma: 0.6, m1: 0.4, m2: 1.0 }).raw().toBuffer();
const inverno = applicaAlpha(neveEnh, SKY_NEVE);
await Promise.all([
  sharp(inverno, { raw: { width: W, height: H, channels: 3 }, limitInputPixels: false }).png({ compressionLevel: 4 }).toFile(path.join(OUT, "gran-sasso-neve-hd.png")),
  sharp(inverno, { raw: { width: W, height: H, channels: 3 }, limitInputPixels: false }).resize(W1, H1, { kernel: "lanczos3" }).png({ compressionLevel: 5 }).toFile(path.join(OUT, "gran-sasso-neve.png")),
]);
await sharp(estate, { raw: { width: W, height: H, channels: 3 }, limitInputPixels: false }).resize(Math.round(W / 6)).jpeg({ quality: 86 }).toFile(path.join(OUT, "gs-estate-preview.jpg"));
await sharp(inverno, { raw: { width: W, height: H, channels: 3 }, limitInputPixels: false }).resize(Math.round(W / 6)).jpeg({ quality: 86 }).toFile(path.join(OUT, "gs-inverno-preview.jpg"));
console.log("Master inverno salvato");
