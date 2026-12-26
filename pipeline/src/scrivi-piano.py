
import json, os
R="/workspace/gran-sasso-isometrico/data/raw"
punti=json.load(open(f"{R}/osm/punti-chiave.json"))
imp=json.load(open(f"{R}/osm/analisi-impianti-piste.json"))
sent=json.load(open(f"{R}/osm/analisi-sentieri.json"))
ctgs=json.load(open(f"{R}/fonti/ctgs-piste-impianti-estratto.json"))
ims=json.load(open(f"{R}/fonti/neve/ims-campioni.json"))
B=[42.4220,13.5200,42.4850,13.5900]
def inb(lat,lon): return B[0]<=lat<=B[2] and B[1]<=lon<=B[3]

impianti_perimetro=[i for i in imp["impianti"] if inb(i["inizio"]["lat"],i["inizio"]["lon"]) and not i["tipo"].startswith("(dismesso)")]
piste_perimetro=[p for p in imp["piste"] if inb(p["inizio"]["lat"],p["inizio"]["lon"])]
fuori=[i for i in imp["impianti"] if not (inb(i["inizio"]["lat"],i["inizio"]["lon"]))]

meteo={}
for n in ["fonte-cerreto","campo-imperatore","corno-grande"]:
    d=json.load(open(f"{R}/fonti/meteo/open-meteo-{n}.json"))
    c=d["current"]; h=d["hourly"]; dd=d["daily"]
    k=c["time"][:13]+":00"; i=h["time"].index(k) if k in h["time"] else 0
    meteo[n]={"lat":d["latitude"],"lon":d["longitude"],"quotaModelloM":d["elevation"],"ora":c["time"],
      "temperaturaC":c["temperature_2m"],"percepitaC":c["apparent_temperature"],"umiditaPct":c["relative_humidity_2m"],
      "ventoKmh":c["wind_speed_10m"],"rafficheKmh":c["wind_gusts_10m"],"direzioneVentoGradi":c["wind_direction_10m"],
      "nuvolositaPct":c["cloud_cover"],"codiceMeteo":c["weather_code"],
      "altezzaNeveModelloCm":round(h["snow_depth"][i]*100,1),"quotaZeroTermicoM":h["freezing_level_height"][i],
      "oggi":{"maxC":dd["temperature_2m_max"][0],"minC":dd["temperature_2m_min"][0],"neveCm":dd["snowfall_sum"][0],"rafficaMaxKmh":dd["wind_gusts_10m_max"][0],"alba":dd["sunrise"][0],"tramonto":dd["sunset"][0]}}

piste_uff=[]
for r in ctgs["piste"]:
    ic=r[5]
    diff={"icona:difficult-blue.png":"blu","icona:difficult-red.png":"rossa","icona:difficult-black.png":"nera","icona:difficult-green.png":"verde"}.get(ic)
    piste_uff.append({"nome":r[0],"quotaPartenzaM":int(r[1]) if r[1] else None,"quotaArrivoM":int(r[2]) if r[2] else None,"dislivelloM":int(r[3]) if r[3] else None,"lunghezzaM":int(r[4]) if r[4] else None,"difficolta":diff,"stato":r[6]})

rels_principali=["170","101","102","103","100D","100E","161","215","104","154","154A","110","150","152","153","107","200","214","214A","SI"]
sentieri=[]
for r in sent["relazioni"]:
    if r["ref"] in rels_principali:
        sentieri.append(r)

piano={
 "progetto":"Gran Sasso Isometrico",
 "fase":"Raccolta open data (solo locale)",
 "raccoltoIl":"2026-12-26 mattina (Europe/Rome)",
 "autore":{"nome":"Nicola Verlini","email":"nicolaverlini@yahoo.it","github":"NVerlini"},
 "repoPrevisto":"NVerlini/gran-sasso-isometrico (NON creato: serve conferma esplicita)",
 "perimetroUtente":["Fonte Cerreto","Funivia del Gran Sasso d'Italia (Fonte Cerreto - Campo Imperatore)","Campo Imperatore (stazione a monte, Albergo, Osservatorio Astronomico, Giardino Botanico Alpino, seggiovie Scindarella e Fontari, piste)","Corno Grande (Vetta Occidentale, Centrale, Orientale, Ghiacciaio del Calderone, Rifugi Duca degli Abruzzi, Garibaldi, Franchetti, Passo del Cannone / Sella di Monte Aquila)","Corno Piccolo (Spalle, Sella dei Due Corni)"],
 "territorio":{"comune":"L'Aquila (Assergi) per Fonte Cerreto e Campo Imperatore","provincia":"L'Aquila","regione":"Abruzzo","areaProtetta":"Parco Nazionale del Gran Sasso e Monti della Laga (OSM relation/3164710)"},
 "bboxConsigliato":{
   "formato":"S,W,N,E","sistema":"WGS84","bbox":B,
   "estensioneKm":{"nordSud":7.00,"estOvest":5.75,"areaKm2":40.3},
   "quotaDemM":{"min":1030.2,"minPunto":[42.42181,13.51986],"max":2878.2,"maxPunto":[42.46958,13.56458],"dislivelloM":1848.0},
   "notaQuote":"Il Copernicus GLO-30 (30 m) smussa le cime strette: sulla Vetta Occidentale del Corno Grande campiona 2870,8 m contro i 2912 m del tag OSM; il massimo del bbox (2878,2 m) è poco a nord della vetta. Per le etichette usare le quote OSM/ufficiali, per il rilievo il DEM.",
   "copertura":"Include Fonte Cerreto e il piazzale a sud-ovest, l'intera linea della funivia, Campo Imperatore con le seggiovie Fontari e Scindarella e Monte della Scindarella (2233 m), Rifugi Duca degli Abruzzi e Garibaldi, Monte Aquila, Corno Grande con il Calderone, Rifugio Franchetti, Sella dei Due Corni e Corno Piccolo, con margine.",
   "satelliteEsri":{"z17":{"tessere":832,"x":[70458,70483],"y":[48417,48448]},"z18":{"tessere":3276,"x":[140916,140967],"y":[96835,96897]},"verifica":"campioni z17/48430/70470 e z18/96860/140940 HTTP 200 image/jpeg"},
   "alternative":[
     {"bbox":[42.4200,13.5180,42.4870,13.5920],"km":"7,45 x 6,08","demMinMax":[992.0,2878.2],"z17":952,"z18":3685},
     {"bbox":[42.4230,13.5230,42.4830,13.5880],"km":"6,67 x 5,34","demMinMax":[1059.4,2878.2],"z17":775,"z18":2880}
   ]
 },
 "dem":{"file":"data/raw/dem/Copernicus_DSM_COG_10_N42_00_E013_00_DEM.tif","tile":"Copernicus_DSM_COG_10_N42_00_E013_00_DEM","copertura":"42-43 N, 13-14 E (copre tutto il perimetro)","origine":"già presente sul box (usato da Gran Sasso), collegato con hard link","url":"https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com/Copernicus_DSM_COG_10_N42_00_E013_00_DEM/Copernicus_DSM_COG_10_N42_00_E013_00_DEM.tif","licenza":"Copernicus DEM GLO-30 Public (ESA / AWS Open Data)"},
 "osm":{
   "fonte":"Overpass API (overpass-api.de), timestamp base OSM 2026-12-26T08:20:51Z","licenza":"© OpenStreetMap contributors, ODbL",
   "areaScaricamento":[42.36,13.44,42.53,13.66],
   "file":{"aerialway":"data/raw/osm/gran-sasso-aerialway.json","piste":"data/raw/osm/gran-sasso-piste.json","cimeSelleGhiacciai":"data/raw/osm/gran-sasso-cime-selle-ghiacciai.json","rifugiPoi":"data/raw/osm/gran-sasso-rifugi-poi.json","sentieri":"data/raw/osm/gran-sasso-sentieri.json"},
   "analisi":["data/raw/osm/punti-chiave.json","data/raw/osm/analisi-impianti-piste.json","data/raw/osm/analisi-sentieri.json"]
 },
 "puntiChiave":punti,
 "impianti":{
   "nelPerimetro":impianti_perimetro,
   "ufficialeCTGS":[{"nome":r[0],"descrizione":r[1],"portata":r[2],"lunghezza":r[3],"stato":r[4]} for r in ctgs["impianti"]],
   "verificaAttivi":"Il sito ufficiale CTGS elenca 3 impianti di risalita: Funivia del Gran Sasso d'Italia (bifune, 760 p/h, 3.173 m), Seggiovia Esaposto Fontari (2.200 p/h), Seggiovia Quadriposto Scindarella (2.400 p/h). Coincidono con OSM way/30259797 (cable_car), way/73030417 (chair_lift, occupancy 6) e way/120331480 (chair_lift, occupancy 4). Nessun tag disused/abandoned su questi tre.",
   "notaInternaFuoriPerimetro":"Nell'area ampia di scaricamento OSM compaiono anche impianti di Prati di Tivo (nord) e impianti dismessi/abbandonati presso Montecristo (sud, lat ~42.41): fuori dal perimetro e da non citare nei testi pubblici.",
   "fuoriPerimetroTrovati":[{"osm":i["osm"],"nome":i["nome"],"tipo":i["tipo"]} for i in fuori]
 },
 "piste":{
   "osmNelPerimetro":piste_perimetro,
   "osmNota":"OSM ha 9 tracciati piste:type=downhill a Campo Imperatore, tutti senza nome, più l'area landuse=winter_sports 'Campo Imperatore' (way/1442304111).",
   "ufficialeCTGS":piste_uff,
   "ufficialeNota":"La tabella ufficiale riporta 11 righe: le piste con nome, Snow Park e Campo Scuola. La home parla di '9 piste' e '13 km di piste'. I nomi ufficiali non sono associabili ai tracciati OSM senza la mappa piste: da fare nel passo successivo confrontando la skimap ufficiale."
 },
 "sentieri":{
   "relazioniNelBbox":sentieri,
   "vieConNome":[v for v in sent["vieConNome"] if v["nome"] in ("Direttissima Corno Grande","Via Cresta Occidentale","Via Normale Corno Piccolo","Via Normale","Ferrata Bafile","Ferrata Ricci","Ferrata Danesi","Ferrata del Calderone","Ferrata dei Ginepri (ex Brizio)","Da Campo Imperatore al Monte Aquila","Da C. Imperatore al M. Aquila","Sentiero Geologico Alto","Sentiero Attrezzato Ventricini")],
   "corrispondenze":{"Direttissima Corno Grande":"CAI 154 (relation/7383842)","Via Cresta Occidentale":"CAI 154A (relation/16750097)","Via Normale Corno Piccolo":"CAI 110 (relation/7385362)","Ferrata Bafile":"CAI 104","Ferrata Ricci":"CAI 152","Ferrata del Calderone":"CAI 153","Ferrata Danesi":"CAI 107","Ferrata dei Ginepri (ex Brizio)":"CAI 150","Da Campo Imperatore al Monte Aquila":"CAI 215"},
   "nota":"Il CAI 100A in OSM (relation/17670882) è 'Prato Selva - Nerito', fuori da questo perimetro. Nel perimetro ci sono invece 100D (EE) e 100E (E). La 'Via Normale' al Corno Grande non ha un nome proprio in OSM; non è stata attribuita."
 },
 "fontiLive":{
   "statoImpiantiPiste":{
     "gestore":"Centro Turistico del Gran Sasso S.p.A.",
     "pagine":{"home":"https://www.ilgransasso.it/","pisteImpianti":"https://www.ilgransasso.it/piste-e-impianti/","webcam":"https://www.ilgransasso.it/webcam/"},
     "http":200,
     "statoOggi":"26 dicembre 2026: Funivia del Gran Sasso 'chiusa per vento forte'; Seggiovia Fontari chiusa; Seggiovia Scindarella chiusa; tutte le piste della tabella 'chiusa'.",
     "orarioFunivia":"Dal 23 dicembre 2026 al 6 gennaio 2027: prima corsa 8.00, poi ogni 30 minuti (tranne le 13.30), ultima corsa 17.00 in salita e discesa.",
     "leggibilita":"Stato presente direttamente nell'HTML (span.chiusa / aperta), leggibile senza JavaScript."
   },
   "webcam":[
     {"nome":"Rifugio Duca Degli Abruzzi","url":"http://109.239.247.74:83/snap.jpeg","http":200,"tipo":"image/jpeg","risoluzione":"1920x1080","lastModified":"2026-12-26 09:23 CET","pagina":"https://www.ilgransasso.it/webcam/"},
     {"nome":"Funivia","url":"http://109.239.247.74:84/snap.jpeg","http":200,"tipo":"image/jpeg","risoluzione":"1280x720","lastModified":"2026-12-26 09:23 CET","pagina":"https://www.ilgransasso.it/webcam/"},
     {"nome":"Scindarella","url":"http://109.239.247.74:85/snap.jpeg","http":200,"tipo":"image/jpeg","risoluzione":"1280x720","lastModified":"2026-12-26 09:23 CET","pagina":"https://www.ilgransasso.it/webcam/"},
     {"nome":"Panoramica","url":"http://109.239.247.74:86/snap.jpeg","http":200,"tipo":"image/jpeg","risoluzione":"1920x1080","lastModified":"2026-12-26 09:23 CET","pagina":"https://www.ilgransasso.it/webcam/"},
     {"nome":"Motrice Scindarella","url":"http://109.239.247.74:88/snap.jpeg","http":200,"tipo":"image/jpeg","risoluzione":"1920x1080","lastModified":"2026-12-26 09:23 CET","pagina":"https://www.ilgransasso.it/webcam/"}
   ],
   "webcamNote":[
     "Le 5 webcam ufficiali CTGS sono servite solo in HTTP su IP (HTTPS va in timeout): su un sito HTTPS serve un proxy (es. Worker) per evitare contenuti misti.",
     "Nessuna webcam ufficiale dedicata a Fonte Cerreto trovata sulla pagina CTGS.",
     "Osservatorio Astronomico (INAF, oa-abruzzo.inaf.it / oa-roma.inaf.it): nessuna webcam pubblica trovata nelle pagine della stazione di Campo Imperatore.",
     "Rifugio Franchetti: il sito ufficiale rimanda a https://www.caputfrigoris.it/webcam.php?id=TE013 (immagine incorporata in base64); la pagina dichiara che l'uso delle immagini da parte di terzi è vietato senza autorizzazione, quindi non va incorporata senza permesso. Il link pdtx.it porta alle webcam di Prati di Tivo, fuori perimetro e con ultimo aggiornamento 26/11/2025."
   ],
   "meteoOpenMeteo":{"url":"https://api.open-meteo.com/v1/forecast","http":200,"punti":meteo,"nota":"L'altezza neve del modello è molto bassa (0-3 cm) mentre le webcam mostrano neve al suolo a Campo Imperatore: per la neve usare il satellite come fonte primaria."},
   "neveSatellite":{
     "noaaIms":{"url":"https://mapservices.weather.noaa.gov/raster/rest/services/obs/usnic_ims_snow_ice_1km/ImageServer/exportImage","http":200,"campioni":ims,"nota":"1 km, senza nuvole: neve a Campo Imperatore, Corno Grande e Corno Piccolo; il pixel di Fonte Cerreto risulta senza neve."},
     "nasaGibsViirs":{"url":"https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/{VIIRS_NOAA20|VIIRS_NOAA21}_NDSI_Snow_Cover/default/{data}/GoogleMapsCompatible_Level8/8/{y}/{x}.png","http":200,"nota":"Il 26/12 il dato del giorno non è ancora disponibile; dal 17 al 25/12 i punti sono quasi sempre coperti da nuvole, con neve rilevata a tratti su Campo Imperatore, Corno Grande e Corno Piccolo (es. 15-16/12). Campioni in data/raw/fonti/neve/gibs-campioni.json."}
   }
 },
 "notePerimetro":[
   "In OSM non esiste un elemento chiamato 'Spalle' del Corno Piccolo; vicino ci sono Campanile Livia (2580 m) e Punta dei Due (2608 m), sulla Sella dei Due Corni.",
   "OSM distingue 'Hotel Campo Imperatore' (node/13823399715, 2130 m) e 'Rifugio Campo Imperatore' (way/120331479, presso la stazione Fontari, DEM ~1949 m)."
 ],
 "passoSuccessivoProposto":[
   "Conferma del bbox [42.4220, 13.5200, 42.4850, 13.5900] e del perimetro.",
   "Generazione della mappa fotorealistica: DEM Copernicus + 3276 tessere Esri z18 (estate) e versione innevata, painting AI di rifinitura, piramidi Deep Zoom WebP come Gran Sasso.",
   "Impianti 3D animati (funivia + Fontari + Scindarella) con piloni OSM e stato live da ilgransasso.it.",
   "Prototipo web (web/) e Worker MCP locale (mcp-worker/) con /api/impianti, /api/webcam (proxy HTTP), /api/neve, /api/meteo.",
   "Creazione del repo NVerlini/gran-sasso-isometrico solo dopo conferma esplicita."
 ]
}
os.makedirs("/workspace/gran-sasso-isometrico/data",exist_ok=True)
json.dump(piano,open("/workspace/gran-sasso-isometrico/data/piano-dati.json","w"),ensure_ascii=False,indent=1)
print("ok", len(impianti_perimetro), len(piste_perimetro), len(sentieri))
