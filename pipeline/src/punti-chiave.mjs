import { readFileSync, writeFileSync } from "node:fs";
import { fromFile } from "geotiff";
const img = await (await fromFile("data/raw/dem/Copernicus_DSM_COG_10_N42_00_E013_00_DEM.tif")).getImage();
const W=img.getWidth(),H=img.getHeight(); const d=(await img.readRasters())[0];
const [ox,oy]=img.getOrigin(); const [sx,sy]=img.getResolution();
function q(lat,lon){const fx=(lon-ox)/sx, fy=(lat-oy)/sy; const ix=Math.floor(fx), iy=Math.floor(fy); const ax=fx-ix, ay=fy-iy; const v=(x,y)=>d[y*W+x];
 return v(ix,iy)*(1-ax)*(1-ay)+v(ix+1,iy)*ax*(1-ay)+v(ix,iy+1)*(1-ax)*ay+v(ix+1,iy+1)*ax*ay;}
const files=["aerialway","piste","cime-selle-ghiacciai","rifugi-poi","sentieri"].map(n=>JSON.parse(readFileSync("data/raw/osm/gran-sasso-"+n+".json","utf8")));
const idx=new Map();
for(const f of files) for(const e of f.elements) idx.set(e.type+"/"+e.id, e);
function centro(e){ if(e.lat!=null) return [e.lat,e.lon]; let g=e.geometry||[]; if(!g.length&&e.members) g=e.members.flatMap(m=>m.geometry||[]); return [g.reduce((a,p)=>a+p.lat,0)/g.length, g.reduce((a,p)=>a+p.lon,0)/g.length]; }
const lista=[
 ["Fonte Cerreto (stazione a valle funivia)","node/333457155"],["Fonte Cerreto (località)","node/452630243"],
 ["Campo Imperatore (stazione a monte funivia)","node/333457168"],["Hotel Campo Imperatore","node/13823399715"],
 ["Rifugio Campo Imperatore","way/120331479"],["Stazione osservativa di Campo Imperatore","way/73030413"],
 ["Giardino botanico alpino di Campo Imperatore","way/126705554"],["Chiesetta della Madonna della Neve","way/508917030"],
 ["Rifugio Duca degli Abruzzi","way/126705553"],["Rifugio Garibaldi","way/126705557"],["Rifugio Carlo Franchetti","way/96207220"],
 ["Corno Grande - Vetta Occidentale","node/9922548051"],["Corno Grande - Vetta Centrale","node/1402717707"],["Corno Grande - Vetta Orientale","node/1402717713"],
 ["Corno Grande - Anticima Nord Vetta Orientale","node/9922156797"],["Torrione Cambi","node/1402717743"],
 ["Corno Piccolo","node/2418689130"],["Sella dei Due Corni","node/441553493"],["Campanile Livia","node/14028811193"],["Punta dei Due","node/14028835805"],
 ["Sella del Brecciaio","node/441553642"],["Sella Corno Grande","node/523356362"],["Passo del Cannone","node/1433065716"],
 ["Forchetta del Calderone","node/13443085215"],["Monte Aquila","node/2474940650"],["Sella di Monte Aquila","node/2690906849"],
 ["Monte Portella","node/1430324569"],["La Portella","node/401520289"],["Monte della Scindarella","node/2546648259"],["Picco Confalonieri","node/8974378931"],
 ["Ghiacciaio del Calderone","relation/7407612"],["Piazzale Marco Simoncelli (Fonte Cerreto)","way/699707166"],["Piazzale Campo Imperatore","relation/8954084"],
];
const out=[];
for(const [nome,id] of lista){ const e=idx.get(id); if(!e){ out.push({nome,osm:id,errore:"non trovato"}); continue; }
 const [lat,lon]=centro(e); const t=e.tags||{};
 out.push({nome, osm:id, nomeOsm:t.name??null, lat:+lat.toFixed(7), lon:+lon.toFixed(7), quotaOsmM:t.ele?Number(t.ele):null, quotaDemM:+q(lat,lon).toFixed(1), tags:Object.fromEntries(Object.entries(t).filter(([k])=>["natural","tourism","amenity","man_made","leisure","place","aerialway","operator","wikidata"].includes(k)))});
}
writeFileSync("data/raw/osm/punti-chiave.json", JSON.stringify(out,null,1));
for(const o of out) console.log(o.nome,"|",o.osm,"|",o.nomeOsm,"|",o.lat,o.lon,"| osm",o.quotaOsmM,"| dem",o.quotaDemM, o.errore||"");
