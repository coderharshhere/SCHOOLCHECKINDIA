"""
Converts the uploaded Delhi school directory Excel workbook (.xlsx)
into a clean, compact, browser-ready JavaScript dataset: js/delhi-data.js
AND keeps a copy of the official Sources metadata & hyperlinks.

Uses only Python stdlib (zipfile + xml.etree.ElementTree + json).
"""
import zipfile
import xml.etree.ElementTree as ET
import json
import re
from collections import Counter

XLSX_PATH = r"C:\Users\hp\.gemini\antigravity\brain\7159127e-b7df-4d46-b691-d61ba2a8f121\.user_uploaded\media_1797703529977_021e6b87.xlsx"
OUT_JS = r"e:\download\DELHI SCHOOL\js\delhi-data.js"
OUT_JSON = r"e:\download\DELHI SCHOOL\data\delhi_schools_2026.json"

NS_MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
NS_REL = "http://schemas.openxmlformats.org/package/2006/relationships"
NS_OFFICE_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"


def col_to_idx(ref):
    m = re.match(r"([A-Z]+)", ref)
    letters = m.group(1) if m else "A"
    idx = 0
    for ch in letters:
        idx = idx * 26 + (ord(ch) - ord("A") + 1)
    return idx - 1


def load_shared_strings(z):
    if "xl/sharedStrings.xml" not in z.namelist():
        return []
    root = ET.fromstring(z.read("xl/sharedStrings.xml"))
    out = []
    for si in root.findall(f"{{{NS_MAIN}}}si"):
        parts = []
        for t in si.iter(f"{{{NS_MAIN}}}t"):
            if t.text:
                parts.append(t.text)
        out.append("".join(parts))
    return out


def read_sheet_rows(z, sheet_xml_path, shared):
    root = ET.fromstring(z.read(sheet_xml_path))
    rows = {}
    for row_el in root.findall(f".//{{{NS_MAIN}}}sheetData/{{{NS_MAIN}}}row"):
        rnum = int(row_el.attrib.get("r", "0"))
        row_map = {}
        for c in row_el.findall(f"{{{NS_MAIN}}}c"):
            ref = c.attrib.get("r", "")
            ctype = c.attrib.get("t", "")
            v_el = c.find(f"{{{NS_MAIN}}}v")
            is_el = c.find(f"{{{NS_MAIN}}}is")
            val = ""
            if ctype == "s" and v_el is not None and v_el.text is not None:
                val = shared[int(v_el.text)]
            elif ctype == "inlineStr" and is_el is not None:
                val = "".join((t.text or "") for t in is_el.iter(f"{{{NS_MAIN}}}t"))
            elif v_el is not None and v_el.text is not None:
                val = v_el.text
            row_map[col_to_idx(ref)] = val
        rows[rnum] = row_map
    return rows


def read_hyperlinks(z, sheet_xml_path, rels_path):
    rels = {}
    if rels_path in z.namelist():
        r_root = ET.fromstring(z.read(rels_path))
        for r in r_root.findall(f"{{{NS_REL}}}Relationship"):
            rels[r.attrib["Id"]] = r.attrib.get("Target", "")
    root = ET.fromstring(z.read(sheet_xml_path))
    links = {}
    for hl in root.findall(f".//{{{NS_MAIN}}}hyperlink"):
        ref = hl.attrib.get("ref", "")
        rid = hl.attrib.get(f"{{{NS_OFFICE_REL}}}id", "")
        if ref and rid in rels:
            links[ref] = rels[rid]
    return links


def clean_str(v):
    if v is None:
        return ""
    s = str(v).strip()
    return re.sub(r"\s+", " ", s)


def extract_pincode(text):
    if not text:
        return ""
    m = re.findall(r"\b(110\d{3})\b", str(text))
    if m:
        return m[-1]
    # Handle shorthand Delhi pincodes like "Delhi-92" or "ND - 75"
    m2 = re.search(r"(?:delhi|n\.?\s*delhi|nd|pin)[\s\-:=]*(\d{2})\b", str(text), re.I)
    if m2:
        return "1100" + m2.group(1)
    return ""


def parse_coord(v):
    s = clean_str(v)
    if not s:
        return None
    try:
        num = float(s)
        if num == 0:
            return None
        return round(num, 6)
    except ValueError:
        return None


def main():
    with zipfile.ZipFile(XLSX_PATH) as z:
        shared = load_shared_strings(z)
        school_rows = read_sheet_rows(z, "xl/worksheets/sheet1.xml", shared)
        source_rows = read_sheet_rows(z, "xl/worksheets/sheet2.xml", shared)
        source_links = read_hyperlinks(z, "xl/worksheets/sheet2.xml", "xl/worksheets/_rels/sheet2.xml.rels")

    # Parse schools (headers are in row 5, columns B..Y -> indices 1..24)
    # Compact array schema for blazing fast browser loading:
    # [0:schoolId, 1:name, 2:udise, 3:district, 4:zone, 5:mgmt, 6:address, 7:phone,
    #  8:level, 9:gender, 10:shift, 11:lat, 12:lng, 13:boardAff, 14:recExpiry,
    #  15:legal, 16:pocso, 17:fees, 18:mcdZone, 19:splitFlag, 20:origNameAddr,
    #  21:srcSerial, 22:udiseCheck, 23:coordCheck, 24:pincode]
    records = []
    mgmt_counts = Counter()
    dist_counts = Counter()
    gender_counts = Counter()
    shift_counts = Counter()

    for rnum in sorted(school_rows.keys()):
        if rnum < 6:
            continue
        rm = school_rows[rnum]
        name = clean_str(rm.get(1, ""))
        school_id = clean_str(rm.get(2, ""))
        orig = clean_str(rm.get(21, ""))
        if not name and not school_id:
            continue

        addr = clean_str(rm.get(7, ""))
        # Normalize school ID (remove trailing .0 if numeric float from Excel)
        if re.match(r"^\d+\.0$", school_id):
            school_id = school_id[:-2]
        udise = clean_str(rm.get(3, ""))
        if re.match(r"^\d+\.0$", udise):
            udise = udise[:-2]
        phone = clean_str(rm.get(8, ""))
        if re.match(r"^\d+\.0$", phone):
            phone = phone[:-2]
        src_serial = clean_str(rm.get(22, ""))
        if re.match(r"^\d+\.0$", src_serial):
            src_serial = src_serial[:-2]
        zone = clean_str(rm.get(5, ""))
        if re.match(r"^\d+\.0$", zone):
            zone = zone[:-2].zfill(2)

        district = clean_str(rm.get(4, ""))
        mgmt = clean_str(rm.get(6, ""))
        level = clean_str(rm.get(9, ""))
        gender = clean_str(rm.get(10, ""))
        shift = clean_str(rm.get(11, ""))
        lat = parse_coord(rm.get(12, ""))
        lng = parse_coord(rm.get(13, ""))
        board_aff = clean_str(rm.get(14, "")) or "Unverified"
        rec_exp = clean_str(rm.get(15, "")) or "Unverified"
        legal = clean_str(rm.get(16, "")) or "Unverified"
        pocso = clean_str(rm.get(17, "")) or "Unverified"
        fees = clean_str(rm.get(18, "")) or "Unverified"
        mcd_zone = clean_str(rm.get(19, ""))
        split_flag = clean_str(rm.get(20, ""))
        udise_check = clean_str(rm.get(23, ""))
        coord_check = clean_str(rm.get(24, ""))
        pincode = extract_pincode(addr or orig or name)

        mgmt_counts[mgmt or "Unknown"] += 1
        dist_counts[district or "Unknown"] += 1
        gender_counts[gender or "Unknown"] += 1
        shift_counts[shift or "Unknown"] += 1

        records.append([
            school_id, name, udise, district, zone, mgmt, addr, phone,
            level, gender, shift, lat, lng, board_aff, rec_exp,
            legal, pocso, fees, mcd_zone, split_flag, orig,
            src_serial, udise_check, coord_check, pincode
        ])

    # Parse Sources sheet (rows 6..29 + disclaimer notes 32..39)
    sources = []
    source_notes = []
    for rnum in sorted(source_rows.keys()):
        rm = source_rows[rnum]
        if 6 <= rnum <= 29:
            label = clean_str(rm.get(1, ""))
            scope = clean_str(rm.get(2, ""))
            if re.match(r"^\d+\.0$", scope):
                scope = scope[:-2]
            link_text = clean_str(rm.get(3, ""))
            url = source_links.get(f"D{rnum}", "")
            if label:
                sources.append({"label": label, "scope": scope, "linkText": link_text, "url": url})
        elif rnum >= 32:
            note = clean_str(rm.get(1, ""))
            if note:
                source_notes.append(note)

    # Extract specific direct SARAS links for matched schools
    saras_links = {}
    for src in sources:
        m = re.match(r"School ID\s+(\S+)", src["label"], re.I)
        if m and src["url"]:
            saras_links[m.group(1)] = src["url"]

    import os
    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)

    meta = {
        "title": "Delhi School Directory",
        "asOfDate": "2026-12-19",
        "totalRecords": len(records),
        "managementCounts": dict(mgmt_counts.most_common()),
        "districtCounts": dict(dist_counts.most_common()),
        "genderCounts": dict(gender_counts.most_common()),
        "shiftCounts": dict(shift_counts.most_common()),
        "sarasLinks": saras_links,
        "sources": sources,
        "notes": source_notes
    }

    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump({"meta": meta, "rows": records}, f, ensure_ascii=False, separators=(",", ":"))

    with open(OUT_JS, "w", encoding="utf-8") as f:
        f.write("/**\n")
        f.write(" * SchoolCheck India — Real Delhi School Directory Dataset\n")
        f.write(" * Source: Uploaded workbook (19 December 2026) — DoE / Edudel official lists\n")
        f.write(f" * Total rows: {len(records)}\n")
        f.write(" * NOTE: 'Unverified' means unknown. No school-level legal or POCSO history\n")
        f.write(" * was verified in this directory import.\n")
        f.write(" */\n")
        f.write("window.DELHI_META = ")
        json.dump(meta, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")
        f.write("window.DELHI_ROWS = ")
        json.dump(records, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")

    print(f"SUCCESS! Parsed {len(records)} real Delhi schools.")
    print(f"Management lists ({len(mgmt_counts)}):", dict(mgmt_counts.most_common()))
    print(f"Districts ({len(dist_counts)}):", dict(dist_counts.most_common()))
    print(f"Sources: {len(sources)}, Notes: {len(source_notes)}, SARAS links: {saras_links}")
    print(f"Output JS size: {os.path.getsize(OUT_JS) / (1024*1024):.2f} MB")


if __name__ == "__main__":
    main()
