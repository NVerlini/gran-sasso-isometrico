import { fromFile } from "geotiff";
const img = await (await fromFile("/workspace/gran-sasso-isometrico/data/raw/dem/Copernicus_DSM_COG_10_N42_00_E013_00_DEM.tif")).getImage();
const W=img.getWidth(),H=img.getHeight(); const d=(await img.readRasters())[0];
const [ox,oy]=img.getOrigin(); const [sx,sy]=img.getResolution();
console.log('DEM',W,H,'origin',ox,oy,'res',sx,sy);
function q(lat,lon){const fx=(lon-ox)/sx, fy=(lat-oy)/sy; const ix=Math.floor(fx), iy=Math.floor(fy); const ax=fx-ix, ay=fy-iy; const v=(x,y)=>d[y*W+x];
 return v(ix,iy)*(1-ax)*(1-ay)+v(ix+1,iy)*ax*(1-ay)+v(ix,iy+1)*(1-ax)*ay+v(ix+1,iy+1)*ax*ay;}
const pts={
 'Fonte Cerreto (stazione funivia) node/333457155':[42.4264502,13.5284647],
 'Fonte Cerreto (hamlet) node/452630243':[42.42601,13.52911],
 'Campo Imperatore (stazione funivia) node/333457168':[42.4428307,13.5577089],
 'Hotel Campo Imperatore node/13823399715':[42.4424,13.55901],
 'Stazione osservativa way/73030413':[42.44422,13.55793],
 'Fontari monte node/1349481053':[42.4403891,13.5707354],
 'Scindarella valle node/1349474303':[42.4321446,13.573854],
 'Scindarella monte node/1349473979':[42.4404745,13.5760008],
 'Monte della Scindarella node/2546648259':[42.42893,13.58359],
 'Rifugio Duca degli Abruzzi way/126705553':[42.44813,13.55209],
 'Rifugio Garibaldi way/126705557':[42.46075,13.55035],
 'Rifugio Carlo Franchetti way/96207220':[42.47712,13.56521],
 'Corno Grande Vetta Occidentale node/9922548051':[42.46937,13.56506],
 'Corno Grande Vetta Centrale node/1402717707':[42.47079,13.56963],
 'Corno Grande Vetta Orientale node/1402717713':[42.4717,13.57061],
 'Corno Piccolo node/2418689130':[42.47913,13.55998],
 'Sella dei Due Corni node/441553493':[42.47426,13.56195],
 'Monte Aquila node/2474940650':[42.45639,13.56855],
 'Monte Portella node/1430324569':[42.44755,13.54603],
 'Sella di Monte Aquila node/2690906849':[42.45478,13.55904],
 'Passo del Cannone node/1433065716':[42.47288,13.564],
};
for (const [k,[a,b]] of Object.entries(pts)) console.log(k, q(a,b).toFixed(1));
