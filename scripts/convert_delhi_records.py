#!/usr/bin/env python3
"""
Convert the Delhi Public Records workbook (reviewed 20 Dec 2026) into:
  - data/delhi_public_records_2026.json
  - js/delhi-records.js (compact browser global `window.DELHI_RECORDS` + lookup indexes)

CRITICAL ETHICAL / LEGAL SEPARATION (POCSO Act Sec. 23 & Summary!B21):
  - `childSafety` records (23 POCSO + 4 Safety) are strictly anonymised and have
    NO school ID, NO affiliation number, and NO hyperlinks.
  - They are NEVER added to any school lookup index or linked onto school profiles.
"""

import datetime
import json
import os
import re
import zipfile
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
XLSX = r"C:\Users\hp\.gemini\antigravity\brain\7159127e-b7df-4d46-b691-d61ba2a8f121\.user_uploaded\media_1797707859308_0906192d.xlsx"
OUT_JSON = os.path.join(ROOT, "data", "delhi_public_records_2026.json")
OUT_JS = os.path.join(ROOT, "js", "delhi-records.js")

NS = {
    "m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
}


def excel_serial_to_str(val):
    """Convert Excel date serial (e.g. '46344') to '18 Nov 2026' or leave text as-is."""
    s = (val or "").strip()
    if not s:
        return ""
    if re.match(r"^\d{5}(\.\d+)?$", s):
        num = int(float(s))
        if 35000 <= num <= 60000:
            dt = datetime.date(1899, 12, 30) + datetime.timedelta(days=num)
            return dt.strftime("%d %b %Y")
    return s


def clean_int_str(val):
    s = (val or "").strip()
    if re.match(r"^\d+\.0+$", s):
        return s.split(".")[0]
    return s


def load_workbook_sheets():
    with zipfile.ZipFile(XLSX) as z:
        ss = []
        if "xl/sharedStrings.xml" in z.namelist():
            sst = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in sst.findall("m:si", NS):
                ss.append("".join(t.text or "" for t in si.findall(".//m:t", NS)))

        wb = ET.fromstring(z.read("xl/workbook.xml"))
        wbrels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
        rmap = {e.attrib["Id"]: e.attrib["Target"].lstrip("/") for e in wbrels}

        sheets = {}
        for sh in wb.findall(".//m:sheet", NS):
            name = sh.attrib["name"]
            rid = sh.attrib[f"{{{NS['r']}}}id"]
            tgt = rmap[rid]
            rels_path = os.path.dirname(tgt) + "/_rels/" + os.path.basename(tgt) + ".rels"
            h_rmap = {}
            if rels_path in z.namelist():
                hrels = ET.fromstring(z.read(rels_path))
                for e in hrels:
                    h_rmap[e.attrib["Id"]] = e.attrib.get("Target", "")

            root = ET.fromstring(z.read(tgt))
            hl_map = {}
            for h in root.findall(".//m:hyperlinks/m:hyperlink", NS):
                hrid = h.attrib.get(f"{{{NS['r']}}}id")
                if hrid and hrid in h_rmap:
                    hl_map[h.attrib["ref"]] = h_rmap[hrid]

            rows = {}
            for r in root.findall(".//m:sheetData/m:row", NS):
                rnum = int(r.attrib["r"])
                vals = {}
                for c in r.findall("m:c", NS):
                    ref = c.attrib["r"]
                    col = re.sub(r"\d+", "", ref)
                    t = c.attrib.get("t")
                    v = c.find("m:v", NS)
                    isel = c.find("m:is", NS)
                    val = ""
                    if t == "s" and v is not None and v.text is not None:
                        val = ss[int(v.text)]
                    elif isel is not None:
                        val = "".join(x.text or "" for x in isel.findall(".//m:t", NS))
                    elif v is not None and v.text is not None:
                        val = v.text
                    vals[col] = val.strip()
                rows[rnum] = vals
            sheets[name] = (rows, hl_map)
        return sheets


def main():
    sheets = load_workbook_sheets()

    # 1. Summary notes (rows 18..21)
    sum_rows, _ = sheets["Summary"]
    summary_notes = [sum_rows[r]["B"] for r in (18, 19, 20, 21) if r in sum_rows and sum_rows[r].get("B")]

    # 2. Child safety (STRICTLY ANONYMISED — NO school ID, NO links!)
    cs_rows, cs_hls = sheets["Child safety"]
    assert len(cs_hls) == 0, "Child safety sheet must have zero hyperlinks!"
    child_safety = []
    for rn in sorted(cs_rows):
        if rn < 6:
            continue
        r = cs_rows[rn]
        if not r.get("C"):
            continue
        child_safety.append({
            "date": excel_serial_to_str(r.get("B", "")),
            "category": r.get("C", ""),
            "stage": r.get("D", ""),
            "issue": r.get("E", ""),
            "action": r.get("F", ""),
            "source": r.get("G", ""),
            "unresolved": r.get("H", ""),
            "disclosure": r.get("I", "Do not link to schools"),
        })

    # 3. Proceedings
    pr_rows, pr_hls = sheets["Proceedings"]
    proceedings = []
    for rn in sorted(pr_rows):
        if rn < 6:
            continue
        r = pr_rows[rn]
        if not r.get("B"):
            continue
        proceedings.append({
            "scope": r.get("B", ""),
            "date": excel_serial_to_str(r.get("C", "")),
            "caseRef": r.get("D", ""),
            "issue": r.get("E", ""),
            "stage": r.get("F", ""),
            "order": r.get("G", ""),
            "limits": r.get("H", ""),
            "sourceUrl": pr_hls.get(f"I{rn}", ""),
            "updateUrl": pr_hls.get(f"J{rn}", ""),
        })

    # 4. CBSE history
    ch_rows, ch_hls = sheets["CBSE history"]
    cbse_history = []
    for rn in sorted(ch_rows):
        if rn < 6:
            continue
        r = ch_rows[rn]
        if not r.get("B"):
            continue
        cbse_history.append({
            "school": r.get("B", ""),
            "affNo": clean_int_str(r.get("C", "")),
            "date": excel_serial_to_str(r.get("D", "")),
            "actionThen": r.get("E", ""),
            "sarasLookup": r.get("F", ""),
            "meaning": r.get("G", ""),
            "location": r.get("H", ""),
            "matchBasis": r.get("I", ""),
            "sourceLabel": r.get("J", ""),
            "sourceUrl": ch_hls.get(f"J{rn}", ""),
            "secondLabel": r.get("K", ""),
            "secondUrl": ch_hls.get(f"K{rn}", ""),
            "courtLabel": r.get("L", ""),
            "courtUrl": ch_hls.get(f"L{rn}", ""),
        })

    # 5. Register (Disaffiliated / Closed)
    rg_rows, rg_hls = sheets["Register"]
    register = []
    for rn in sorted(rg_rows):
        if rn < 6:
            continue
        r = rg_rows[rn]
        if not r.get("B"):
            continue
        register.append({
            "school": r.get("B", ""),
            "affNo": clean_int_str(r.get("C", "")),
            "status": r.get("D", ""),
            "district": r.get("E", ""),
            "level": r.get("F", ""),
            "serial": clean_int_str(r.get("G", "")),
            "profileUrl": rg_hls.get(f"H{rn}", ""),
            "directoryUrl": rg_hls.get(f"I{rn}", ""),
        })

    # 6. Fire safety
    fs_rows, fs_hls = sheets["Fire safety"]
    fire_safety = []
    for rn in sorted(fs_rows):
        if rn < 6:
            continue
        r = fs_rows[rn]
        if not r.get("B"):
            continue
        fire_safety.append({
            "school": r.get("B", ""),
            "location": r.get("C", ""),
            "date": excel_serial_to_str(r.get("D", "")),
            "decision": r.get("E", ""),
            "observations": r.get("F", ""),
            "laterStatus": r.get("G", ""),
            "sourceUrl": fs_hls.get(f"H{rn}", ""),
        })

    # 7. Fee orders (compact array to keep JS bundle tiny!)
    # [0:name, 1:schoolId, 2:session, 3:orderType, 4:finding, 5:occurrence, 6:indexUrl, 7:pdfUrl]
    fo_rows, fo_hls = sheets["Fee orders"]
    fee_orders = []
    for rn in sorted(fo_rows):
        if rn < 6:
            continue
        r = fo_rows[rn]
        if not r.get("C"):
            continue
        fee_orders.append([
            r.get("B", ""),
            clean_int_str(r.get("C", "")),
            r.get("D", ""),
            r.get("E", ""),
            r.get("F", ""),
            clean_int_str(r.get("G", "")),
            fo_hls.get(f"H{rn}", ""),
            fo_hls.get(f"I{rn}", ""),
        ])

    # 8. Fee petitions
    fp_rows, fp_hls = sheets["Fee petitions"]
    fee_petitions = []
    common_judgment_url = ""
    for rn in sorted(fp_rows):
        if rn < 6:
            continue
        r = fp_rows[rn]
        if not r.get("B"):
            continue
        jurl = fp_hls.get(f"G{rn}", "")
        if jurl and not common_judgment_url:
            common_judgment_url = jurl
        fee_petitions.append([
            r.get("B", ""),                       # 0: writ petition
            r.get("C", ""),                       # 1: role (Lead / Connected)
            excel_serial_to_str(r.get("D", "")),  # 2: decision date
            r.get("E", ""),                       # 3: disposition
            r.get("F", ""),                       # 4: petitioner
        ])

    # 9. Guidance
    gd_rows, gd_hls = sheets["Guidance"]
    guidance = []
    for rn in sorted(gd_rows):
        if rn < 6:
            continue
        r = gd_rows[rn]
        if not r.get("B"):
            continue
        guidance.append({
            "authority": r.get("B", ""),
            "dateOrLaw": excel_serial_to_str(r.get("C", "")),
            "scope": r.get("D", ""),
            "url": gd_hls.get(f"E{rn}", ""),
        })

    # Verify exact expected counts
    pocso_cnt = sum(1 for x in child_safety if x["category"] == "POCSO")
    safety_cnt = sum(1 for x in child_safety if x["category"] == "Safety")
    disaff_cnt = sum(1 for x in register if x["status"] == "Disaffiliated")
    closed_cnt = sum(1 for x in register if x["status"] == "Closed")
    fo_index_only = sum(1 for x in fee_orders if x[3] == "Index only")
    fo_with_outcome = len(fee_orders) - fo_index_only

    assert pocso_cnt == 23 and safety_cnt == 4, f"Bad child safety counts: {pocso_cnt}, {safety_cnt}"
    assert len(proceedings) == 14, f"Bad proceedings count: {len(proceedings)}"
    assert len(cbse_history) == 47, f"Bad cbse history count: {len(cbse_history)}"
    assert disaff_cnt == 28 and closed_cnt == 1, f"Bad register counts: {disaff_cnt}, {closed_cnt}"
    assert len(fire_safety) == 5, f"Bad fire safety count: {len(fire_safety)}"
    assert len(fee_orders) == 982 and fo_with_outcome == 41 and fo_index_only == 941, f"Bad fee orders counts: {len(fee_orders)}, {fo_with_outcome}, {fo_index_only}"
    assert len(fee_petitions) == 143, f"Bad fee petitions count: {len(fee_petitions)}"
    assert len(guidance) == 5, f"Bad guidance count: {len(guidance)}"

    # Build STRICT lookup indexes (NO child_safety ever indexed!)
    fee_orders_by_school = defaultdict(list)
    for idx, fo in enumerate(fee_orders):
        if fo[1]:
            fee_orders_by_school[fo[1]].append(idx)

    register_by_aff = {}
    for idx, rg in enumerate(register):
        if rg["affNo"]:
            register_by_aff[rg["affNo"]] = idx

    cbse_history_by_aff = defaultdict(list)
    for idx, ch in enumerate(cbse_history):
        if ch["affNo"]:
            cbse_history_by_aff[ch["affNo"]].append(idx)

    meta = {
        "title": "Delhi school records reviewed on 20 December 2026",
        "asOfDate": "2026-12-20",
        "counts": {
            "pocsoRecords": pocso_cnt,
            "otherSafetyRecords": safety_cnt,
            "childSafetyTotal": len(child_safety),
            "proceedings": len(proceedings),
            "cbseHistory": len(cbse_history),
            "sarasDisaffiliated": disaff_cnt,
            "sarasClosed": closed_cnt,
            "fireSafetyLetters": len(fire_safety),
            "feeOrdersTotal": len(fee_orders),
            "feeOrdersWithOutcome": fo_with_outcome,
            "feeOrdersIndexOnly": fo_index_only,
            "feePetitions": len(fee_petitions),
            "guidance": len(guidance),
        },
        "summaryNotes": summary_notes,
        "commonJudgmentUrl": common_judgment_url,
        "feeOrderTypes": dict(Counter(fo[3] for fo in fee_orders)),
        "feeOrderSessions": sorted(list(set(fo[2] for fo in fee_orders)), reverse=True),
    }

    payload = {
        "meta": meta,
        "childSafety": child_safety,
        "proceedings": proceedings,
        "cbseHistory": cbse_history,
        "register": register,
        "fireSafety": fire_safety,
        "feeOrders": fee_orders,
        "feePetitions": fee_petitions,
        "guidance": guidance,
    }
    indexes = {
        "feeOrdersBySchoolId": dict(fee_orders_by_school),
        "registerByAffNo": register_by_aff,
        "cbseHistoryByAffNo": dict(cbse_history_by_aff),
    }

    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump({**payload, "indexes": indexes}, f, ensure_ascii=False, indent=1)

    with open(OUT_JS, "w", encoding="utf-8") as f:
        f.write("/* Auto-generated by scripts/convert_delhi_records.py — Reviewed 20 Dec 2026 */\n")
        f.write("/* NOTE: childSafety records are strictly anonymised and NEVER linked to school profiles. */\n")
        f.write("window.DELHI_RECORDS = ")
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\nwindow.DELHI_RECORDS_INDEX = ")
        json.dump(indexes, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")

    print("=== DELHI PUBLIC RECORDS EXPORTED ===")
    print(f"Child safety (anonymised, 0 links): {pocso_cnt} POCSO + {safety_cnt} Safety = {len(child_safety)}")
    print(f"Proceedings: {len(proceedings)}")
    print(f"CBSE history: {len(cbse_history)} (indexed affNos: {len(cbse_history_by_aff)})")
    print(f"SARAS Register: {disaff_cnt} Disaffiliated + {closed_cnt} Closed = {len(register)}")
    print(f"Fire safety letters: {len(fire_safety)}")
    print(f"Fee orders: {len(fee_orders)} ({fo_with_outcome} outcome, {fo_index_only} index only) across {len(fee_orders_by_school)} unique DoE IDs")
    print(f"Fee petitions: {len(fee_petitions)} (common judgment PDF: {'OK' if common_judgment_url else 'MISSING'})")
    print(f"Guidance rules: {len(guidance)}")
    print(f"Output JS size: {os.path.getsize(OUT_JS)/1024:.1f} KB")

    # Quick check overlap with existing loaded schools
    doe_json = os.path.join(ROOT, "data", "delhi_schools_2026.json")
    saras_json = os.path.join(ROOT, "data", "delhi_cbse_saras_2026.json")
    doe_ids = {str(r[0]) for r in json.load(open(doe_json, encoding="utf-8"))["rows"]}
    saras_affs = {str(s["affNo"]) for s in json.load(open(saras_json, encoding="utf-8"))["schools"]}
    fo_matched = sum(1 for sid in fee_orders_by_school if sid in doe_ids)
    fo_unmatched = [sid for sid in fee_orders_by_school if sid not in doe_ids]
    reg_in_saras = sum(1 for a in register_by_aff if a in saras_affs)
    ch_in_saras = sum(1 for a in cbse_history_by_aff if a in saras_affs)
    print(f"Overlap -> Fee orders DoE IDs matched: {fo_matched}/{len(fee_orders_by_school)} (unmatched: {fo_unmatched})")
    print(f"Overlap -> Register affNos also in active SARAS: {reg_in_saras}/{len(register_by_aff)}")
    print(f"Overlap -> CBSE history affNos in active SARAS: {ch_in_saras}/{len(cbse_history_by_aff)}")


if __name__ == "__main__":
    main()
