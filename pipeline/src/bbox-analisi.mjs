import { fromFile } from "geotiff";
const img = await (await fromFile("data/raw/dem/Copernicus_DSM_COG_10_N42_00_E013_00_DEM.tif")).getImage();
const W=img.getWidth(),H=img.getHeight(); const d=(await img.readRasters())[0];
const [ox,oy]=img.getOrigin(); const [sx,sy]=img.getResolution();
function stats([s,w,n,e]){
  let mn=Infinity,mx=-Infinity,mnP=null,mxP=null,cnt=0;
  const x0=Math.floor((w-ox)/sx), x1=Math.ceil((e-ox)/sx), y0=Math.floor((n-oy)/sy), y1=Math.ceil((s-oy)/sy);
  for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){ const v=d[y*W+x]; const lat=oy+(y+0.5)*sy, lon=ox+(x+0.5)*sx; cnt++;
    if(v<mn){mn=v;mnP=[lat,lon];} if(v>mx){mx=v;mxP=[lat,lon];} }
  const latm=(s+n)/2;
  const kmNS=(n-s)*111.132;
  const kmEW=(e-w)*111.320*Math.cos(latm*Math.PI/180);
  const tiles=(z)=>{const X=l=>Math.floor((l+180)/360*2**z); const Y=l=>{const r=l*Math.PI/180; return Math.floor((1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*2**z);};
    const xa=X(w),xb=X(e),ya=Y(n),yb=Y(s); return {x:[xa,xb],y:[ya,yb],n:(xb-xa+1)*(yb-ya+1)};};
  return {bbox:[s,w,n,e], kmNS:+kmNS.toFixed(2), kmEW:+kmEW.toFixed(2), areaKm2:+(kmNS*kmEW).toFixed(1), demMin:+mn.toFixed(1), demMinPunto:mnP.map(v=>+v.toFixed(5)), demMax:+mx.toFixed(1), demMaxPunto:mxP.map(v=>+v.toFixed(5)), celle:cnt, z17:tiles(17), z18:tiles(18)};
}
for (const b of [[42.4220,13.5200,42.4850,13.5900],[42.4200,13.5180,42.4870,13.5920],[42.4230,13.5230,42.4830,13.5880]]) console.log(JSON.stringify(stats(b)));
