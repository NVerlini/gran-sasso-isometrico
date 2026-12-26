import { readFileSync, writeFileSync } from "node:fs";
import { fromFile } from "geotiff";
const img = await (await fromFile("data/raw/dem/Copernicus_DSM_COG_10_N42_00_E013_00_DEM.tif")).getImage();
const W=img.getWidth(),H=img.getHeight(); const d=(await img.readRasters())[0];
const [ox,oy]=img.getOrigin(); const [sx,sy]=img.getResolution();
function q(lat,lon){const fx=(lon-ox)/sx, fy=(lat-oy)/sy; const ix=Math.floor(fx), iy=Math.floor(fy); const ax=fx-ix, ay=fy-iy; const v=(x,y)=>d[y*W+x];
 return v(ix,iy)*(1-ax)*(1-ay)+v(ix+1,iy)*ax*(1-ay)+v(ix,iy+1)*(1-ax)*ay+v(ix+1,iy+1)*ax*ay;}
const hav=(a,b)=>{const R=6371008.8; const p1=a.lat*Math.PI/180,p2=b.lat*Math.PI/180,dp=p2-p1,dl=(b.lon-a.lon)*Math.PI/180; return 2*R*Math.asin(Math.sqrt(Math.sin(dp/2)**2+Math.cos(p1)*Math.cos(p2)*Math.sin(dl/2)**2));};
const a=JSON.parse(readFileSync("data/raw/osm/gran-sasso-aerialway.json","utf8"));
const nodes=new Map(a.elements.filter(e=>e.type==="node").map(e=>[e.id,e]));
const out={impianti:[],piste:[]};
for(const w of a.elements){ if(w.type!=="way") continue; const t=w.tags||{};
  if(!(t.aerialway||t["disused:aerialway"])) continue;
  if(t.aerialway==="station") continue;
  const g=w.geometry; const L=g.slice(1).reduce((s,p,i)=>s+hav(g[i],p),0);
  const pyl=w.nodes.filter(id=>nodes.get(id)?.tags?.aerialway==="pylon").length;
  out.impianti.push({osm:"way/"+w.id,nome:t.name??null,tipo:t.aerialway??("(dismesso) "+t["disused:aerialway"]),statoOsm:t.status??null,postiPerVeicolo:t["aerialway:occupancy"]??null,portataOsm:t["aerialway:capacity"]??null,
   inizio:{lat:g[0].lat,lon:g[0].lon,quotaDemM:+q(g[0].lat,g[0].lon).toFixed(1)}, fine:{lat:g.at(-1).lat,lon:g.at(-1).lon,quotaDemM:+q(g.at(-1).lat,g.at(-1).lon).toFixed(1)}, lunghezzaPlanimetricaM:Math.round(L), piloniOsm:pyl, ultimoAggiornamentoOsm:w.timestamp});
}
const p=JSON.parse(readFileSync("data/raw/osm/gran-sasso-piste.json","utf8"));
for(const w of p.elements){ if(w.type!=="way"||!w.tags?.["piste:type"]) continue; const g=w.geometry; const t=w.tags;
  const L=g.slice(1).reduce((s,x,i)=>s+hav(g[i],x),0);
  out.piste.push({osm:"way/"+w.id,nome:t.name??null,tipo:t["piste:type"],difficoltaOsm:t["piste:difficulty"]??null,inizio:{lat:g[0].lat,lon:g[0].lon,quotaDemM:+q(g[0].lat,g[0].lon).toFixed(1)},fine:{lat:g.at(-1).lat,lon:g.at(-1).lon,quotaDemM:+q(g.at(-1).lat,g.at(-1).lon).toFixed(1)},lunghezzaPlanimetricaM:Math.round(L)});
}
writeFileSync("data/raw/osm/analisi-impianti-piste.json",JSON.stringify(out,null,1));
for(const i of out.impianti) console.log(JSON.stringify(i));
for(const i of out.piste) console.log(JSON.stringify(i));
