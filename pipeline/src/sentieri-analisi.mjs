import { readFileSync, writeFileSync } from "node:fs";
import { fromFile } from "geotiff";
const img = await (await fromFile("data/raw/dem/Copernicus_DSM_COG_10_N42_00_E013_00_DEM.tif")).getImage();
const W=img.getWidth(),H=img.getHeight(); const d=(await img.readRasters())[0];
const [ox,oy]=img.getOrigin(); const [sx,sy]=img.getResolution();
function q(lat,lon){const fx=(lon-ox)/sx, fy=(lat-oy)/sy; const ix=Math.floor(fx), iy=Math.floor(fy); const ax=fx-ix, ay=fy-iy; const v=(x,y)=>d[y*W+x];
 return v(ix,iy)*(1-ax)*(1-ay)+v(ix+1,iy)*ax*(1-ay)+v(ix,iy+1)*(1-ax)*ay+v(ix+1,iy+1)*ax*ay;}
const B=[42.4220,13.5200,42.4850,13.5900];
const ins=(p)=>p.lat>=B[0]&&p.lat<=B[2]&&p.lon>=B[1]&&p.lon<=B[3];
const hav=(a,b)=>{const R=6371008.8; const p1=a.lat*Math.PI/180,p2=b.lat*Math.PI/180,dp=p2-p1,dl=(b.lon-a.lon)*Math.PI/180; return 2*R*Math.asin(Math.sqrt(Math.sin(dp/2)**2+Math.cos(p1)*Math.cos(p2)*Math.sin(dl/2)**2));};
const s=JSON.parse(readFileSync("data/raw/osm/gran-sasso-sentieri.json","utf8"));
const res=[];
for (const e of s.elements){
  if(e.type!=="relation"||!["hiking","climbing"].includes(e.tags?.route)) continue;
  let Lin=0; const pts=[];
  for(const m of e.members){ const g=m.geometry||[]; for(let i=0;i<g.length-1;i++){ if(ins(g[i])&&ins(g[i+1])) Lin+=hav(g[i],g[i+1]); } for(const p of g) if(ins(p)) pts.push(p); }
  if(!pts.length) continue;
  const qs=pts.map(p=>q(p.lat,p.lon));
  const t=e.tags;
  res.push({relazione:`relation/${e.id}`, ref:t.ref??null, nome:t.name??null, rete:t.network??null, difficoltaCai:t.cai_scale??null, da:t.from??null, a:t.to??null, operatore:t.operator??null,
    lunghezzaNelBboxKm:+(Lin/1000).toFixed(2), quotaDemMinM:Math.round(Math.min(...qs)), quotaDemMaxM:Math.round(Math.max(...qs))});
}
res.sort((a,b)=>String(a.ref).localeCompare(String(b.ref),undefined,{numeric:true}));
// named ways
const named={};
for (const w of s.elements){ if(w.type!=="way"||!w.geometry) continue; const t=w.tags||{}; if(!t.name) continue; if(!["path","footway","steps","track"].includes(t.highway)&&!t.sac_scale) continue; if(!w.geometry.some(ins)) continue;
  const k=t.name; named[k]??={nome:k, ways:[], sacScale:new Set(), lunghezzaM:0, qs:[]};
  named[k].ways.push(`way/${w.id}`); if(t.sac_scale) named[k].sacScale.add(t.sac_scale);
  for(let i=0;i<w.geometry.length-1;i++) named[k].lunghezzaM+=hav(w.geometry[i],w.geometry[i+1]);
  for(const p of w.geometry) named[k].qs.push(q(p.lat,p.lon));
}
const vie=Object.values(named).map(v=>({nome:v.nome, ways:v.ways, sacScale:[...v.sacScale], lunghezzaOsmM:Math.round(v.lunghezzaM), quotaDemMinM:Math.round(Math.min(...v.qs)), quotaDemMaxM:Math.round(Math.max(...v.qs))}));
writeFileSync("data/raw/osm/analisi-sentieri.json", JSON.stringify({bbox:B, relazioni:res, vieConNome:vie},null,1));
for(const r of res) console.log(r.ref, r.relazione, r.nome??'', r.difficoltaCai??'', r.lunghezzaNelBboxKm, r.quotaDemMinM, r.quotaDemMaxM);
console.log('---');
for(const v of vie) console.log(JSON.stringify(v));
