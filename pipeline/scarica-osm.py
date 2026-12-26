#!/usr/bin/env python3
"""Scarica dati OSM (Overpass) per il Gran Sasso - raccolta locale."""
import json, sys, time, urllib.request, urllib.parse, os
OUT = "/workspace/gran-sasso-isometrico/data/raw/osm"
EPS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"]
UA = "gran-sasso-isometrico/0.1 (+https://github.com/NVerlini)"
B = "42.36,13.44,42.53,13.66"  # area ampia di scoperta
Q = {
 "aerialway": f'''[out:json][timeout:90][bbox:{B}];
( way["aerialway"]; node["aerialway"]; relation["aerialway"];
  way["disused:aerialway"]; way["abandoned:aerialway"]; node["disused:aerialway"]; node["abandoned:aerialway"];
  way["was:aerialway"]; node["was:aerialway"]; );
out body geom meta;''',
 "piste": f'''[out:json][timeout:90][bbox:{B}];
( way["piste:type"]; relation["piste:type"]; way["landuse"="winter_sports"]; relation["route"="ski"]; relation["route"="piste"]; );
out body geom meta;''',
 "cime-selle-ghiacciai": f'''[out:json][timeout:90][bbox:{B}];
( node["natural"~"^(peak|saddle|glacier|ridge|arete|cliff|rock|cave_entrance|spring)$"]; way["natural"~"^(glacier|ridge|arete|cliff|scree|bare_rock)$"]; relation["natural"="glacier"];
  way["glacier:type"]; relation["site"="glacier"]; );
out body geom meta;''',
 "rifugi-poi": f'''[out:json][timeout:90][bbox:{B}];
( nwr["tourism"~"^(alpine_hut|wilderness_hut|hotel|hostel|guest_house|viewpoint|information|museum|attraction|camp_site|picnic_site)$"];
  nwr["amenity"~"^(shelter|restaurant|cafe|parking|place_of_worship|bus_station)$"];
  nwr["building"];
  nwr["man_made"~"^(observatory|tower|telescope|cross|survey_point|water_tower)$"];
  nwr["leisure"~"^(nature_reserve|park|garden)$"];
  nwr["place"];
  nwr["historic"];
  nwr["boundary"="protected_area"];
  relation["boundary"="national_park"]; );
out body geom meta;''',
 "sentieri": f'''[out:json][timeout:120][bbox:{B}];
( relation["route"~"^(hiking|foot|climbing|mtb)$"]; way["highway"~"^(path|footway|steps|track)$"]; way["sac_scale"]; );
out body geom meta;
>;
out body meta;''',
}
names = sys.argv[1:] or list(Q)
for n in names:
    q = Q[n]
    ok = False
    for ep in EPS:
        try:
            req = urllib.request.Request(ep, data=("data=" + urllib.parse.quote(q)).encode(), headers={"User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"})
            with urllib.request.urlopen(req, timeout=180) as r:
                raw = r.read()
            d = json.loads(raw)
            if "elements" not in d: raise Exception("no elements")
            if d.get("remark"): print("remark", d["remark"])
            p = os.path.join(OUT, f"gran-sasso-{n}.json")
            open(p, "wb").write(raw)
            print(n, ep, len(d["elements"]), "elementi", d["osm3s"].get("timestamp_osm_base"))
            ok = True
            break
        except Exception as e:
            print(n, ep, "ERR", e)
            time.sleep(3)
    if not ok: print("FALLITO", n)
