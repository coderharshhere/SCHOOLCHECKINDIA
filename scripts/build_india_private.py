#!/usr/bin/env python3
"""Build state-wise private school directory from the UDISE+ KYS v1.0 extract.
Source compilation and derived database: ODbL 1.0. Do not infer legal/safety/board status.
Usage: python scripts/build_india_private.py schools_india_with_coords.csv.gz
"""
import csv, gzip, json, re, sys
from pathlib import Path
from collections import defaultdict, Counter
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "india-private"
SOURCE = "https://github.com/DavidChristopherNelson/india-school-coordinates/releases/tag/v1.0"
STATES = dict(zip("01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 38 27 28 29 30 31 32 33 34 35 36 37".split(), "JK HP PB CH UK HR DL RJ UP BR SK AR NL MN MZ TR ML AS WB JH OD CG MP GJ DN MH AP KA GA LD KL TN PY AN TG LA".split()))
def clean(v):
    return " ".join(str(v or "").split())
def coord(v, lo, hi):
    try:
        x=float(v)
        return round(x,6) if lo <= x <= hi and x != 0 else None
    except (TypeError, ValueError):
        return None
def dump(p,obj):
    p.write_text(json.dumps(obj, ensure_ascii=False, separators=(",",":"))+"\n",encoding="utf-8")
def main():
    p=Path(sys.argv[1])
    rows=defaultdict(list)
    seen=set()
    observed=set()
    management=Counter()
    unknown=Counter()
    state_codes=Counter()
    all_management=Counter()
    statuses=Counter()
    category_counts=Counter()
    management_audit=Counter()
    total=0
    with (gzip.open(p,"rt",encoding="utf-8-sig",newline="") if p.suffix==".gz" else p.open(encoding="utf-8-sig",newline="")) as f:
        reader=csv.DictReader(f)
        required={"udise_code","school_name","state_code","district","management","status"}
        if not required.issubset(reader.fieldnames or []):
            raise ValueError("Unexpected input schema")
        for r in reader:
            total+=1
            raw_code=clean(r["state_code"]).zfill(2)
            raw_name=clean(r.get("state"))
            # UDISE code 38 is the merged union territory; code 35 is Andaman.
            state=STATES.get(raw_code)
            state_codes[(raw_code,raw_name)]+=1
            if not state:
                unknown[(raw_code,raw_name)]+=1
                continue
            observed.add(state)
            mg=clean(r["management"])
            all_management[mg]+=1
            local_mg=clean(r.get("schMgmtDescSt"))
            broad=clean(r.get("schBroadMgmtId"))
            management_audit[(mg,broad)]+=1
            # Use explicit private or private-unaided classifications; include source
            # unrecognized and aided classifications, without treating them as recognized.
            if re.search(r"\bprivate\b|\bunaided\b",mg,re.I) or broad=="3":
                category="Private / unaided"
            elif re.search(r"\bunrecognized\b",mg,re.I):
                category="Unrecognized (source category)"
            elif broad=="2" or re.search(r"\baided\b",mg,re.I) or re.search(r"\b(?:government|govt\.?)[ -]aided\b",local_mg,re.I):
                category="Aided (source category)"
            else:
                continue
            status=clean(r["status"]) or "Not available"
            if local_mg and local_mg!=mg and category=="Aided (source category)":
                mg=local_mg+" / "+mg
            code=clean(r["udise_code"])
            name=clean(r["school_name"])
            if not re.fullmatch(r"\d{11}",code) or not name: continue
            if code in seen: continue
            seen.add(code)
            management[mg]+=1
            statuses[status]+=1
            category_counts[category]+=1
            rows[state].append([code,name,clean(r["district"]),clean(r.get("block")),clean(r.get("village_or_ward")),clean(r.get("classFrm")),clean(r.get("classTo")),mg,clean(r.get("pincode")),clean(r.get("address")),coord(r.get("latitude"),6,38),coord(r.get("longitude"),68,98),status,category])
    print("Source state codes:",dict(state_codes),flush=True)
    print("Source management labels:",dict(all_management),flush=True)
    print("Unmapped states:",dict(unknown),flush=True)
    print("Management and broad codes:",dict(management_audit),flush=True)
    if total < 1000000 or len(seen)<250000 or set(STATES.values())-observed or unknown:
        raise ValueError(f"Incomplete source: {total} rows, {len(seen)} selected, missing states {set(STATES.values())-observed}")
    OUT.mkdir(parents=True,exist_ok=True)
    for state in STATES.values():
        dump(OUT/(state+".json"), sorted(rows[state],key=lambda r:(r[2],r[1],r[0])))
    dump(OUT/"manifest.json",{"source":SOURCE,"originalSource":"https://kys.udiseplus.gov.in/","license":"ODbL 1.0","licenseUrl":"https://opendatacommons.org/licenses/odbl/1-0/","snapshot":"2026-09-03 to 2026-09-09","session":"2026-27","total":len(seen),"counts":{s:len(rows[s]) for s in STATES.values()},"managementCounts":dict(management),"statusCounts":dict(statuses),"categoryCounts":dict(category_counts),"operationalCounts":{s:sum(r[12].lower()=="operational" for r in rows[s]) for s in STATES.values()},"columns":["udise","name","district","block","ward","classFrom","classTo","management","pincode","address","latitude","longitude","status","managementCategory"],"note":"All source statuses for private/unaided, unrecognized and aided source categories, distinctly labeled. Aided and unrecognized categories do not guarantee private ownership or recognition. Directory listing is not a verification of current recognition, affiliation, fees or safety. Coordinates may be historical."})
    print("Imported",len(seen),"unique directory records across",len(observed),"states/UTs",dict(management))
if __name__=="__main__": main()
