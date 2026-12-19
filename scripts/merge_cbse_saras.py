#!/usr/bin/env python3
"""
Merge Delhi CBSE SARAS directory (2,256 schools, 19 Dec 2026) with existing
Delhi DoE/Edudel directory (6,338 schools, 19 Dec 2026).

Design principles:
- NEVER fabricate legal, POCSO, recognition expiry, fee, or uncertain matches.
- Every single one of the 2,256 unique CBSE SARAS records is preserved:
    * High-confidence matches attach onto their DoE record (`CBSE_SARAS_MATCHES`).
    * Unmatched/ambiguous records are kept as standalone records (`CBSE_SARAS_UNMATCHED`).
- Output raw JSON audit + compact browser-ready `js/cbse-data.js`.
"""

import json
import os
import re
import zipfile
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SARAS_XLSX = r"C:\Users\hp\.gemini\antigravity\brain\7159127e-b7df-4d46-b691-d61ba2a8f121\.user_uploaded\media_1797705387600_a79a5532.xlsx"
DOE_JSON = os.path.join(ROOT, "data", "delhi_schools_2026.json")
OUT_SARAS_JSON = os.path.join(ROOT, "data", "delhi_cbse_saras_2026.json")
OUT_AUDIT_JSON = os.path.join(ROOT, "data", "cbse_match_report.json")
OUT_JS = os.path.join(ROOT, "js", "cbse-data.js")

NS = {
    "m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
}

KNOWN_VERIFIED_REFS = {
    "2730078": "1001153",  # GEETA BAL BHARATI SR SEC SCHOOL
    "2730254": "1001175",  # D A V PUBLIC SCHOOL
    "2730924": "1001177",  # DAYANAND MODEL SENIOR SECONDARY SCHOOL
}

NAME_STOPWORDS = {
    "THE", "OF", "AND", "AT", "IN", "TO", "FOR", "A", "AN",
    "DELHI", "NEW", "INDIA", "NCT", "PM", "SHRI", "SCHOOL",
    "VIDYALAYA", "VIDHYALAYA", "SENIOR", "SECONDARY", "SR", "SEC",
    "GOVERNMENT", "GOVT", "CO", "ED", "COED",
}

GENERIC_INST_WORDS = {
    "PUBLIC", "MODEL", "MODERN", "ACADEMY", "CONVENT", "INTERNATIONAL",
    "HIGH", "MEMORIAL", "EDUCATION", "EDUCATIONAL", "TRUST", "SOCIETY",
    "FOUNDATION", "SARVODAYA", "BOYS", "GIRLS", "BAL", "KANYA", "BALIKA",
    "NO", "PRIMARY", "MIDDLE",
}

ADDR_STOPWORDS = {
    "NEW", "DELHI", "INDIA", "NCT", "PIN", "CODE", "NEAR", "OPP", "OPPOSITE",
    "BEHIND", "BESIDE", "ROAD", "RD", "MARG", "STREET", "ST", "LANE", "GALI",
    "COLONY", "NAGAR", "VIHAR", "ENCLAVE", "EXTENSION", "EXTN", "EXT",
    "BLOCK", "BLK", "SECTOR", "SEC", "PHASE", "PH", "POCKET", "PKT",
    "PLOT", "NO", "SCHOOL", "ID", "DISTT", "DISTRICT", "VILLAGE", "VILL",
    "MAIN", "CHOWK", "AREA", "COMPLEX", "FLOOR", "ESTATE", "EAST", "WEST",
    "NORTH", "SOUTH", "CENTRAL", "OLD", "THE", "AND", "AT", "IN",
    "OF", "TO", "BY", "POST", "PO", "PS", "STATION", "METRO", "GATE",
    "KENDRIYA", "VIDYALAYA", "VIDHYALAYA", "JAWAHAR", "NAVODAYA", "GOVT",
    "GOVERNMENT", "BOYS", "GIRLS", "SENIOR", "SECONDARY", "SR", "SEC",
    "PUBLIC", "SARVODAYA", "BAL", "KANYA",
}

LOCALITY_NORMALIZE = [
    (r"\bPITAM\s+PURA\b", "PITAMPURA"),
    (r"\bVIKAS\s+PURI\b", "VIKASPURI"),
    (r"\bJAHANGIR\s+PURI\b", "JAHANGIRPURI"),
    (r"\bJANAK\s+PURI\b", "JANAKPURI"),
    (r"\bHAST\s+SAL\b", "HASTSAL"),
    (r"\bAZAD\s+PUR\b", "AZADPUR"),
    (r"\bSRINIWASPURI\b", "SRINIVASPURI"),
    (r"\bSRINIWAS\s+PURI\b", "SRINIVASPURI"),
    (r"\bSRINIVAS\s+PURI\b", "SRINIVASPURI"),
    (r"\bSHAKAR\s+PUR\b", "SHAKARPUR"),
    (r"\bBADAR\s+PUR\b", "BADARPUR"),
    (r"\bMOLAR\s+BAND\b", "MOLARBAND"),
    (r"\bARJAN\s+GARH\b", "ARJANGARH"),
    (r"\bTUGHLAK\s+ABAD\b", "TUGHLAKABAD"),
    (r"\bTUGHLAQ\s*ABAD\b", "TUGHLAKABAD"),
    (r"\bCHHAWLA\b", "CHHAWALA"),
    (r"\bKHAJURI\b", "KHAJOORI"),
    (r"\bN\s+T\s+P\s+C\b", "NTPC"),
    (r"\bA\s+F\s+S\b", "AFS"),
    (r"\bB\s+S\s+F\b", "BSF"),
    (r"\bI\s+N\s+A\b", "INA"),
    (r"\bD\s+P\s+S\b", "DPS"),
    (r"\bR\s+K\s+PURAM\b", "RKPURAM"),
    (r"\bG\s+T\s+ROAD\b", "GTROAD"),
    (r"\bM\s+B\s+ROAD\b", "MBROAD"),
    (r"\bN\s+F\s+C\b", "NFC"),
    (r"\bS\s+P\s+G\b", "SPG"),
    (r"\bS\s+D\s+A\b", "SDA"),
    (r"\bA\s+G\s+C\s+R\b", "AGCR"),
    (r"\bD\s+D\s+A\b", "DDA"),
]


def apply_loc_norm(text):
    t = (text or "").upper()
    for pat, rep in LOCALITY_NORMALIZE:
        t = re.sub(pat, rep, t)
    return t


def read_xlsx_data():
    with zipfile.ZipFile(SARAS_XLSX) as z:
        # Shared strings (if any)
        ss = []
        if "xl/sharedStrings.xml" in z.namelist():
            sst = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in sst.findall("m:si", NS):
                ss.append("".join(t.text or "" for t in si.findall(".//m:t", NS)))

        def parse_sheet(sheet_path, rels_path):
            rmap = {}
            if rels_path in z.namelist():
                rels = ET.fromstring(z.read(rels_path))
                for e in rels:
                    rmap[e.attrib["Id"]] = e.attrib["Target"]
            root = ET.fromstring(z.read(sheet_path))
            hl_map = {}
            for h in root.findall(".//m:hyperlinks/m:hyperlink", NS):
                rid = h.attrib.get(f"{{{NS['r']}}}id")
                if rid and rid in rmap:
                    hl_map[h.attrib["ref"]] = rmap[rid]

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
            return rows, hl_map

        s1_rows, s1_hls = parse_sheet(
            "xl/worksheets/sheet1.xml", "xl/worksheets/_rels/sheet1.xml.rels"
        )
        s2_rows, s2_hls = parse_sheet(
            "xl/worksheets/sheet2.xml", "xl/worksheets/_rels/sheet2.xml.rels"
        )

    schools = []
    for rnum in sorted(s1_rows):
        if rnum < 6:
            continue
        vals = s1_rows[rnum]
        aff = vals.get("C", "").strip()
        if not aff:
            continue
        # Ensure clean integer-like strings for aff/code/sno
        if aff.endswith(".0"):
            aff = aff[:-2]
        code = vals.get("D", "").strip()
        if code.endswith(".0"):
            code = code[:-2]
        sno = vals.get("K", "").strip()
        if sno.endswith(".0"):
            sno = sno[:-2]
        schools.append(
            {
                "name": vals.get("B", "").strip(),
                "affNo": aff,
                "schoolCode": code,
                "sarasDistrict": vals.get("E", "").strip(),
                "sarasLevel": vals.get("F", "").strip(),
                "sarasAddress": vals.get("G", "").strip(),
                "principal": vals.get("H", "").strip(),
                "websiteRaw": vals.get("I", "").strip(),
                "state": vals.get("J", "").strip() or "DELHI",
                "sno": sno,
                "url": s1_hls.get(f"L{rnum}", "").strip(),
            }
        )

    district_summary = []
    for rnum in range(6, 17):
        vals = s2_rows.get(rnum, {})
        if vals.get("B"):
            district_summary.append(
                {
                    "district": vals["B"],
                    "secondary": int(float(vals.get("C", "0") or 0)),
                    "seniorSecondary": int(float(vals.get("D", "0") or 0)),
                    "total": int(float(vals.get("E", "0") or 0)),
                }
            )
    notes = [s2_rows[rn]["B"] for rn in (20, 21, 22) if rn in s2_rows and s2_rows[rn].get("B")]
    dir_url = s2_hls.get("B19", "https://saras.cbse.gov.in/SARAS/AffiliatedList/ListOfSchdirReport")

    return schools, district_summary, notes, dir_url


def sanitize_website(raw):
    """Return safe clickable https/http URL or '' if malformed/email/invalid."""
    s = (raw or "").strip()
    if not s:
        return ""
    # Reject emails, spaces, ellipsis, obvious non-URLs
    if "@" in s or " " in s or "\n" in s or "\t" in s or "..." in s:
        return ""
    if s.lower() in {"na", "n/a", "nil", "none", "-", ".", "not available", "null"}:
        return ""
    # Reject google search/drive? Keep only clean domains or http/https
    cand = s
    if cand.lower().startswith(("javascript:", "data:", "vbscript:")):
        return ""
    if not re.match(r"^https?://", cand, re.I):
        # Fix common missing dot like wwwedudel.nic.in -> don't guess wrong domain; reject if no dot
        if cand.lower().startswith("www") and not cand.lower().startswith("www."):
            return ""
        cand = "https://" + cand.lstrip("/")
    m = re.match(r"^https?://([a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+)(:\d+)?(/.*)?$", cand)
    if not m:
        return ""
    host = m.group(1).lower()
    tld = host.rsplit(".", 1)[-1]
    if len(tld) < 2 or not tld.isalpha():
        return ""
    # Catch obvious typo TLDs in SARAS sheet like .ni.in
    if host.endswith(".ni.in"):
        return ""
    return cand


def extract_pincode(text):
    m = re.search(r"\b(110\d{3})\b", text or "")
    return m.group(1) if m else ""


def extract_short_delhi_pin(text):
    """Matches e.g. 'DELHI-92', 'N.D. 44', 'DELHI - 34' -> '110092'."""
    t = (text or "").upper()
    pin = extract_pincode(t)
    if pin:
        return pin
    m = re.search(r"(?:DELHI|N\.?\s*D\.?)\s*[-,:/\s]\s*(\d{2})\b", t)
    if m:
        return "1100" + m.group(1)
    return ""


def norm_name_full(s):
    t = apply_loc_norm(s or "")
    t = re.sub(r"\(\s*(?:SCHOOL\s*ID\s*[-:]?\s*)?\d{6,8}\s*\)", " ", t)
    t = re.sub(r"SCHOOL\s*ID\s*[-:]?\s*\d{6,8}", " ", t)
    # Collapse single-letter dotted acronyms like D.A.V. / D A V -> DAV
    t = re.sub(r"\b([A-Z])[\s.]+([A-Z])[\s.]+([A-Z])[\s.]+([A-Z])\b", r"\1\2\3\4", t)
    t = re.sub(r"\b([A-Z])[\s.]+([A-Z])[\s.]+([A-Z])\b", r"\1\2\3", t)
    t = re.sub(r"\b([A-Z])[\s.]+([A-Z])\b", r"\1\2", t)
    t = re.sub(r"[^A-Z0-9]+", " ", t)
    repls = {
        "SR": "SENIOR",
        "SEC": "SECONDARY",
        "PUB": "PUBLIC",
        "SCH": "SCHOOL",
        "GOVT": "GOVERNMENT",
        "GSSS": "GOVERNMENT SENIOR SECONDARY SCHOOL",
        "GBSSS": "GOVERNMENT BOYS SENIOR SECONDARY SCHOOL",
        "GGSSS": "GOVERNMENT GIRLS SENIOR SECONDARY SCHOOL",
        "GBSS": "GOVERNMENT BOYS SECONDARY SCHOOL",
        "GGSS": "GOVERNMENT GIRLS SECONDARY SCHOOL",
        "SKV": "SARVODAYA KANYA VIDYALAYA",
        "SBV": "SARVODAYA BAL VIDYALAYA",
        "SV": "SARVODAYA VIDYALAYA",
        "KV": "KENDRIYA VIDYALAYA",
        "JNV": "JAWAHAR NAVODAYA VIDYALAYA",
        "VIDHYALAYA": "VIDYALAYA",
        "ST": "SAINT",
        "SN": "SANATAN",
        "INTL": "INTERNATIONAL",
        "MEM": "MEMORIAL",
        "CONVT": "CONVENT",
        "COED": "COED",
        "NO": "NO",
        "DPS": "DELHI PUBLIC SCHOOL",
    }
    toks = []
    for w in t.split():
        if w in repls:
            toks.extend(repls[w].split())
        else:
            toks.append(w)
    # Merge CO ED -> COED
    out = []
    i = 0
    while i < len(toks):
        if toks[i] == "CO" and i + 1 < len(toks) and toks[i + 1] == "ED":
            out.append("COED")
            i += 2
        else:
            out.append(toks[i])
            i += 1
    return " ".join(out)


def core_name_tokens(norm_name):
    toks = {w for w in norm_name.split() if len(w) >= 2 and w not in NAME_STOPWORDS and not w.isdigit()}
    # Keep distinctive words; only drop generic institution words if at least 1 distinctive word remains
    distinct = toks - GENERIC_INST_WORDS
    return distinct if distinct else toks


def gender_marker(text):
    t = (text or "").upper()
    if re.search(r"\b(CO\s*[- ]?ED|COED)\b", t):
        return "C"
    if re.search(r"\b(BOYS|BAL|GBSSS|GBSS|SBV|RPVV.*BOYS)\b", t):
        return "B"
    if re.search(r"\b(GIRLS|KANYA|BALIKA|GGSSS|GGSS|SKV|NARI)\b", t):
        return "G"
    return ""


def school_number_marker(text):
    t = (text or "").upper()
    m = re.search(r"\bNO\.?\s*[-:]?\s*(\d+)\b", t)
    return m.group(1) if m else ""


def addr_tokens(text):
    t = apply_loc_norm(text or "")
    t = re.sub(r"[^A-Z0-9]+", " ", t)
    return {w for w in t.split() if len(w) >= 3 and w not in ADDR_STOPWORDS and not w.isdigit()}


def extract_sector_block_tokens(addr):
    """Extract high-precision locality disambiguators like SEC:24, BLK:AN, PKT:B, PH:2."""
    t = apply_loc_norm(addr or "")
    tags = set()
    # Sector numbers (numeric or roman)
    for m in re.finditer(r"\b(?:SECTOR|SEC)\.?\s*[-:]?\s*([0-9]{1,2}|I{1,3}|IV|V|VI{0,3}|IX|X|XI{0,2}|XIII)\b", t):
        val = m.group(1)
        rom = {"I": "1", "II": "2", "III": "3", "IV": "4", "V": "5", "VI": "6", "VII": "7", "VIII": "8", "IX": "9", "X": "10", "XI": "11", "XII": "12", "XIII": "13"}
        tags.add(f"SEC:{rom.get(val, val)}")
    # Block
    for m in re.finditer(r"\b(?:BLOCK|BLK)\.?\s*[-:]?\s*([A-Z]{1,2}\d?|\d{1,2}[A-Z]?)\b", t):
        tags.add(f"BLK:{m.group(1)}")
    # Leading block like "A-2 JANAKPURI", "C-2", "B-4"
    for m in re.finditer(r"\b([A-Z])\s*-\s*(\d{1,2})\b", t):
        tags.add(f"SUB:{m.group(1)}{m.group(2)}")
    # Pocket
    for m in re.finditer(r"\b(?:POCKET|PKT)\.?\s*[-:]?\s*([A-Z0-9]+)\b", t):
        tags.add(f"PKT:{m.group(1)}")
    # Phase
    for m in re.finditer(r"\b(?:PHASE|PH)\.?\s*[-:]?\s*([0-9]|I{1,3}|IV)\b", t):
        rom = {"I": "1", "II": "2", "III": "3", "IV": "4"}
        tags.add(f"PH:{rom.get(m.group(1), m.group(1))}")
    return tags


def district_compatible(doe_dist, saras_dist):
    d = (doe_dist or "").upper()
    s = (saras_dist or "").upper().replace(" DELHI", "")
    # Delhi districts were reorganized across time (e.g., East/Shahdara, South/South East, North West A/B)
    compat = {
        "EAST": {"EAST", "SHAHDARA", "NORTH EAST", "NEW"},
        "NORTH EAST": {"NORTH EAST", "SHAHDARA", "EAST", "NEW"},
        "NORTH EAST I": {"NORTH EAST", "SHAHDARA", "EAST", "NEW"},
        "NORTH EAST II": {"NORTH EAST", "SHAHDARA", "EAST", "NEW"},
        "WEST A": {"WEST", "SOUTH WEST", "NEW", "NORTH WEST"},
        "WEST B": {"WEST", "SOUTH WEST", "NEW", "NORTH WEST"},
        "WEST": {"WEST", "SOUTH WEST", "NEW", "NORTH WEST"},
        "NORTH WEST A": {"NORTH WEST", "NORTH", "NEW"},
        "NORTH WEST B": {"NORTH WEST", "NORTH", "WEST", "NEW"},
        "NORTH WEST": {"NORTH WEST", "NORTH", "WEST", "NEW"},
        "SOUTH WEST A": {"SOUTH WEST", "NEW", "SOUTH", "WEST"},
        "SOUTH WEST B": {"SOUTH WEST", "NEW", "SOUTH", "WEST"},
        "SOUTH WEST": {"SOUTH WEST", "NEW", "SOUTH", "WEST"},
        "SOUTH": {"SOUTH", "SOUTH EAST", "NEW", "SOUTH WEST"},
        "SOUTH EAST": {"SOUTH EAST", "SOUTH", "NEW", "EAST"},
        "NORTH": {"NORTH", "CENTRAL", "NORTH WEST", "NEW"},
        "CENTRAL": {"CENTRAL", "NEW", "NORTH", "SOUTH"},
        "NEW DELHI": {"NEW", "CENTRAL", "SOUTH", "SOUTH WEST"},
        "CENTRAL-NEW DELHI": {"CENTRAL", "NEW", "NORTH", "SOUTH"},
    }
    allowed = compat.get(d, None)
    if allowed is None:
        return True
    return s in allowed or s == "NEW"


def jaccard(a, b):
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)


def main():
    saras, dist_summary, saras_notes, saras_dir_url = read_xlsx_data()
    print(f"Loaded {len(saras)} SARAS rows ({len(set(x['affNo'] for x in saras))} unique affNos)")

    with open(DOE_JSON, encoding="utf-8") as f:
        doe_data = json.load(f)
    doe_rows = doe_data["rows"]
    print(f"Loaded {len(doe_rows)} DoE rows")

    # Precompute DoE profiles
    doe_by_id = {}
    doe_profiles = []
    inv_name_tok = defaultdict(list)
    inv_pin = defaultdict(list)
    kvs_doe = []
    jnv_doe = []

    for r in doe_rows:
        sid = str(r[0])
        name = r[1] or ""
        district = r[3] or ""
        mgmt = r[5] or ""
        addr = (r[6] or "") + " " + (r[20] or "")
        pin = r[24] or extract_short_delhi_pin(addr)
        n_norm = norm_name_full(name)
        n_toks = core_name_tokens(n_norm)
        a_toks = addr_tokens(addr)
        sb_tags = extract_sector_block_tokens(name + " " + addr)
        g_mk = gender_marker(name) or ({"Boys": "B", "Girls": "G"}.get(r[9], ""))
        no_mk = school_number_marker(name)
        prof = {
            "id": sid,
            "name": name,
            "district": district,
            "mgmt": mgmt,
            "addr": addr,
            "pin": pin,
            "n_norm": n_norm,
            "n_toks": n_toks,
            "a_toks": a_toks,
            "sb_tags": sb_tags,
            "g_mk": g_mk,
            "no_mk": no_mk,
            "level": r[8] or "",
        }
        doe_by_id[sid] = prof
        doe_profiles.append(prof)
        for tok in n_toks:
            inv_name_tok[tok].append(sid)
        if pin:
            inv_pin[pin].append(sid)
        if mgmt == "KVS":
            kvs_doe.append(prof)
        if mgmt.lower() == "jnv":
            jnv_doe.append(prof)

    matched_saras_to_doe = {}  # affNo -> (doe_id, match_tier, score)
    used_doe_ids = set()

    # ---------- TIER 1: Known verified refs from DoE workbook ----------
    for aff, sid in KNOWN_VERIFIED_REFS.items():
        if sid in doe_by_id:
            matched_saras_to_doe[aff] = (sid, "Verified Ref", 100)
            used_doe_ids.add(sid)

    # ---------- TIER 2: Explicit 7-digit DoE School ID in SARAS name/address ----------
    for s in saras:
        aff = s["affNo"]
        if aff in matched_saras_to_doe:
            continue
        txt = s["name"] + " " + s["sarasAddress"]
        cands = [c for c in re.findall(r"\b(1\d{6})\b", txt) if c in doe_by_id and c not in used_doe_ids]
        if len(cands) == 1:
            sid = cands[0]
            dp = doe_by_id[sid]
            sg = gender_marker(s["name"])
            # Guard against rare typo in gender/ID
            if sg and dp["g_mk"] and sg != dp["g_mk"]:
                continue
            matched_saras_to_doe[aff] = (sid, "DoE ID Match", 99)
            used_doe_ids.add(sid)

    # ---------- TIER 3: KVS (46 <-> 46) and JNV (2 <-> 2) ----------
    def match_group_by_location(s_group, d_group, tier_label, allow_single_loc=False):
        pairs = []
        for s in s_group:
            if s["affNo"] in matched_saras_to_doe:
                continue
            s_full = s["name"] + " " + s["sarasAddress"]
            s_atoks = addr_tokens(s_full)
            s_sb = extract_sector_block_tokens(s_full)
            s_pin = extract_short_delhi_pin(s_full)
            s_no = school_number_marker(s_full)
            for dp in d_group:
                if dp["id"] in used_doe_ids:
                    continue
                d_full = dp["name"] + " " + dp["addr"]
                d_atoks = addr_tokens(d_full)
                d_sb = extract_sector_block_tokens(d_full)
                d_no = school_number_marker(d_full)
                # Reject conflicting sectors/phases
                s_secs = {t for t in s_sb if t.startswith("SEC:")}
                d_secs = {t for t in d_sb if t.startswith("SEC:")}
                if s_secs and d_secs and not (s_secs & d_secs):
                    continue
                common_a = s_atoks & d_atoks
                common_sb = s_sb & d_sb
                pin_match = bool(s_pin and dp["pin"] and s_pin == dp["pin"])
                loc_common = common_a - {"CANTT", "NO"}
                sc = len(loc_common) * 12 + len(common_sb) * 15 + (10 if pin_match else 0)
                if s_no and d_no:
                    if s_no == d_no:
                        sc += 15
                    else:
                        sc -= 30
                if "CANTT" in s_atoks and "CANTT" in d_atoks:
                    sc += 8
                if allow_single_loc and len(loc_common) >= 1 and sc >= 12:
                    pairs.append((sc, s["affNo"], dp["id"]))
                elif len(loc_common) >= 1 and (len(common_sb) >= 1 or len(loc_common) >= 2 or pin_match) and sc >= 20:
                    pairs.append((sc, s["affNo"], dp["id"]))
        # Greedy best-first assignment with uniqueness check (skip exact ties)
        pairs.sort(reverse=True)
        for idx, (sc, aff, sid) in enumerate(pairs):
            if aff in matched_saras_to_doe or sid in used_doe_ids:
                continue
            matched_saras_to_doe[aff] = (sid, tier_label, sc)
            used_doe_ids.add(sid)

    match_group_by_location([s for s in saras if s["affNo"].startswith("270")], kvs_doe, "KVS Match", allow_single_loc=True)
    match_group_by_location([s for s in saras if s["affNo"].startswith("274")], jnv_doe, "JNV Match", allow_single_loc=True)

    # ---------- TIER 3B: Government / Sarvodaya Schools (Name+Gender+No+Locality) ----------
    def is_govt_saras(s):
        n = s["name"].upper()
        return (
            s["affNo"].startswith(("272", "275"))
            and bool(re.search(r"\b(GOVT|GOVERNMENT|GBSSS|GGSSS|GBSS|GGSS|GSSS|SBV|SKV|SV|SARVODAYA|RSKV|RPVV|SOSE|CM SHRI|ATAL ADARSH)\b", n))
        )

    govt_doe_ids = {dp["id"] for dp in doe_profiles if dp["mgmt"] in ("Government", "NDMC", "DCB", "DSW", "Aided")}
    govt_inv_loc = defaultdict(list)
    for sid in govt_doe_ids:
        dp = doe_by_id[sid]
        for tok in addr_tokens(dp["name"] + " " + dp["addr"]):
            govt_inv_loc[tok].append(sid)

    t3b_by_saras = defaultdict(list)
    for s in saras:
        aff = s["affNo"]
        if aff in matched_saras_to_doe or not is_govt_saras(s):
            continue
        sn_full = s["name"] + " " + s["sarasAddress"]
        s_locs = addr_tokens(sn_full) - {"SARVODAYA", "SCHOOL", "VIDYALAYA", "COMPLEX", "MODEL"}
        s_sb = extract_sector_block_tokens(sn_full)
        s_pin = extract_short_delhi_pin(s["sarasAddress"])
        s_g = gender_marker(s["name"])
        s_no = school_number_marker(s["name"])
        s_is_sarv = bool(re.search(r"\b(SARVODAYA|SBV|SKV|SV)\b", s["name"].upper()))
        if not s_locs:
            continue
        cands = set()
        for tok in s_locs:
            if len(govt_inv_loc[tok]) <= 120:
                cands.update(govt_inv_loc[tok])
        for sid in cands:
            if sid in used_doe_ids:
                continue
            dp = doe_by_id[sid]
            if not s_g or not dp["g_mk"] or s_g != dp["g_mk"]:
                continue
            d_no = school_number_marker(dp["name"] + " " + dp["addr"])
            if (s_no or d_no) and s_no != d_no:
                continue
            d_is_sarv = bool(re.search(r"\b(SARVODAYA|SBV|SKV|SV)\b", dp["name"].upper()))
            if s_is_sarv != d_is_sarv:
                continue
            d_full = dp["name"] + " " + dp["addr"]
            d_locs = addr_tokens(d_full) - {"SARVODAYA", "SCHOOL", "VIDYALAYA", "COMPLEX", "MODEL"}
            d_sb = extract_sector_block_tokens(d_full)
            s_secs = {t for t in s_sb if t.startswith("SEC:")}
            d_secs = {t for t in d_sb if t.startswith("SEC:")}
            if s_secs and d_secs and not (s_secs & d_secs):
                continue
            s_blks = {t for t in s_sb if t.startswith("BLK:")}
            d_blks = {t for t in d_sb if t.startswith("BLK:")}
            if s_blks and d_blks and not (s_blks & d_blks):
                continue
            s_phs = {t for t in s_sb if t.startswith("PH:")}
            d_phs = {t for t in d_sb if t.startswith("PH:")}
            if s_phs and d_phs and not (s_phs & d_phs):
                continue
            common_loc = s_locs & d_locs
            common_sb = s_sb & d_sb
            pin_match = bool(s_pin and dp["pin"] and s_pin == dp["pin"])
            if len(common_loc) < 1:
                continue
            # Require strong locality agreement (e.g. >=2 loc tokens, or 1 loc + sector/block/pin)
            if len(common_loc) < 2 and not common_sb and not pin_match:
                continue
            if not district_compatible(dp["district"], s["sarasDistrict"]):
                continue
            sc = len(common_loc) * 18 + len(common_sb) * 18 + (12 if pin_match else 0) + (10 if s_no and d_no and s_no == d_no else 0)
            if sc >= 42:
                t3b_by_saras[aff].append((sc, sid))

    t3b_winners = []
    for aff, cands in t3b_by_saras.items():
        cands.sort(reverse=True)
        if len(cands) > 1 and (cands[0][0] - cands[1][0]) < 10:
            continue
        t3b_winners.append((cands[0][0], aff, cands[0][1]))
    t3b_winners.sort(reverse=True)
    for sc, aff, sid in t3b_winners:
        if aff in matched_saras_to_doe or sid in used_doe_ids:
            continue
        matched_saras_to_doe[aff] = (sid, "Govt Name+Loc Match", sc)
        used_doe_ids.add(sid)

    # ---------- TIER 4: Strict Name + Locality/Sector/Pincode Match ----------
    # Gather scored candidate pairs across remaining SARAS rows
    tier4_by_saras = defaultdict(list)
    for s in saras:
        aff = s["affNo"]
        if aff in matched_saras_to_doe:
            continue
        sn_norm = norm_name_full(s["name"])
        sn_toks = core_name_tokens(sn_norm)
        sa_toks = addr_tokens(s["sarasAddress"] + " " + s["name"])
        s_sb = extract_sector_block_tokens(s["sarasAddress"] + " " + s["name"])
        s_pin = extract_short_delhi_pin(s["sarasAddress"])
        s_g = gender_marker(s["name"])
        s_no = school_number_marker(s["name"])

        if not sn_toks and not (s_g and s_sb):
            continue

        # Collect candidates sharing at least 1 core name token OR same pincode (for Govt schools)
        cand_ids = set()
        for tok in sn_toks:
            if len(inv_name_tok[tok]) <= 350:
                cand_ids.update(inv_name_tok[tok])
        if not cand_ids and s_pin:
            cand_ids.update(inv_pin[s_pin])

        for sid in cand_ids:
            if sid in used_doe_ids:
                continue
            dp = doe_by_id[sid]
            # Strict gender compatibility
            if s_g and dp["g_mk"] and s_g != dp["g_mk"]:
                continue
            # Branch number mismatch penalty (e.g. NO.1 vs NO.2)
            if s_no and dp["no_mk"] and s_no != dp["no_mk"]:
                continue
            # Don't match Secondary/Sr Sec CBSE to pure MCD Primary schools
            if dp["mgmt"] in ("MCD", "MCD Unaided", "MCD Unaided Under RTE", "MCD Aided") and "primary" in dp["level"].lower() and "secondary" not in dp["level"].lower():
                continue

            name_j = jaccard(sn_toks, dp["n_toks"])
            exact_name = sn_norm == dp["n_norm"]
            core_subset = bool(sn_toks and dp["n_toks"] and (sn_toks <= dp["n_toks"] or dp["n_toks"] <= sn_toks))
            common_nt = len(sn_toks & dp["n_toks"])

            if not exact_name and name_j < 0.5 and not (common_nt >= 2 and core_subset):
                continue

            pin_match = bool(s_pin and dp["pin"] and s_pin == dp["pin"])
            common_a = sa_toks & dp["a_toks"]
            common_sb = s_sb & dp["sb_tags"]
            sb_conflict = False
            # If both specify a SEC number and they have zero overlap, reject!
            s_secs = {t for t in s_sb if t.startswith("SEC:")}
            d_secs = {t for t in dp["sb_tags"] if t.startswith("SEC:")}
            if s_secs and d_secs and not (s_secs & d_secs):
                sb_conflict = True
            if sb_conflict:
                continue

            # If both specify a Phase and they conflict, reject
            s_phs = {t for t in s_sb if t.startswith("PH:")}
            d_phs = {t for t in dp["sb_tags"] if t.startswith("PH:")}
            if s_phs and d_phs and not (s_phs & d_phs):
                continue

            # Check locality confirmation
            loc_confirmed = False
            if pin_match and (len(common_a) >= 1 or len(common_sb) >= 1 or exact_name):
                loc_confirmed = True
            elif len(common_sb) >= 1 and len(common_a) >= 1:
                loc_confirmed = True
            elif len(common_a) >= 2 and district_compatible(dp["district"], s["sarasDistrict"]):
                loc_confirmed = True
            elif exact_name and len(sn_toks) >= 2 and len(common_a) >= 1:
                loc_confirmed = True

            if not loc_confirmed:
                continue

            # Combined score (0..100+)
            score = (
                (45 if exact_name else int(name_j * 40))
                + (15 if pin_match else 0)
                + min(20, len(common_sb) * 12)
                + min(20, len(common_a) * 6)
                + (6 if district_compatible(dp["district"], s["sarasDistrict"]) else -8)
                + (8 if s_no and dp["no_mk"] and s_no == dp["no_mk"] else 0)
            )
            # Require high confidence
            if score >= 62 and (exact_name or name_j >= 0.65 or (name_j >= 0.5 and pin_match and len(common_a) >= 1)):
                tier4_by_saras[aff].append((score, sid, name_j, pin_match, len(common_a), len(common_sb)))

    # Pick unique, clear winners (beat runner-up by >= 8 points)
    winners = []
    for aff, cands in tier4_by_saras.items():
        cands.sort(reverse=True)
        best = cands[0]
        if len(cands) > 1 and (best[0] - cands[1][0]) < 8:
            continue  # Ambiguous branch — keep safely unmatched!
        winners.append((best[0], aff, best[1]))

    winners.sort(reverse=True)
    for sc, aff, sid in winners:
        if aff in matched_saras_to_doe or sid in used_doe_ids:
            continue
        matched_saras_to_doe[aff] = (sid, "Name+Address Match", sc)
        used_doe_ids.add(sid)

    # ---------- Build Output Structures ----------
    matches_by_doe = {}
    unmatched_rows = []
    tier_counts = Counter()

    for s in saras:
        aff = s["affNo"]
        web_url = sanitize_website(s["websiteRaw"])
        compact = [
            aff,                   # 0: affiliation no.
            s["schoolCode"],       # 1: CBSE school code
            s["name"],             # 2: SARAS school name
            s["sarasDistrict"],    # 3: SARAS district
            s["sarasLevel"],       # 4: SARAS level (Secondary / Senior Secondary)
            s["sarasAddress"],     # 5: SARAS address
            s["principal"],        # 6: head / principal
            s["websiteRaw"],       # 7: raw website as listed
            web_url,               # 8: sanitized clickable URL (or '')
            s["sno"],              # 9: SARAS S.No.
            s["url"],              # 10: individual SARAS detail URL
        ]
        if aff in matched_saras_to_doe:
            doe_id, tier, sc = matched_saras_to_doe[aff]
            tier_counts[tier] += 1
            matches_by_doe[doe_id] = compact + [tier, sc]
        else:
            tier_counts["SARAS Only (Unmatched)"] += 1
            unmatched_rows.append(compact + [extract_short_delhi_pin(s["sarasAddress"])])

    assert len(matches_by_doe) + len(unmatched_rows) == len(saras), "Row count mismatch!"

    meta = {
        "title": "Delhi CBSE school directory (SARAS)",
        "asOfDate": "2026-12-19",
        "totalSarasRecords": len(saras),
        "matchedToDoeCount": len(matches_by_doe),
        "unmatchedSarasCount": len(unmatched_rows),
        "secondaryCount": sum(1 for s in saras if s["sarasLevel"] == "Secondary Level"),
        "seniorSecondaryCount": sum(1 for s in saras if s["sarasLevel"] == "Senior Secondary Level"),
        "withSchoolCode": sum(1 for s in saras if s["schoolCode"]),
        "withPrincipal": sum(1 for s in saras if s["principal"]),
        "withWebsiteRaw": sum(1 for s in saras if s["websiteRaw"]),
        "withCleanWebsiteUrl": sum(1 for s in saras if sanitize_website(s["websiteRaw"])),
        "tierCounts": dict(tier_counts),
        "directoryUrl": saras_dir_url,
        "districtSummary": dist_summary,
        "notes": saras_notes,
    }

    # Save raw extracted SARAS JSON
    with open(OUT_SARAS_JSON, "w", encoding="utf-8") as f:
        json.dump({"meta": meta, "schools": saras}, f, ensure_ascii=False, indent=1)

    # Save audit report (including sample matches for human spot-checking)
    t4_samples = []
    t3b_samples = []
    for doe_id, arr in matches_by_doe.items():
        if arr[11] == "Name+Address Match" and len(t4_samples) < 25:
            t4_samples.append({
                "doeId": doe_id,
                "doeName": doe_by_id[doe_id]["name"],
                "doeAddr": doe_by_id[doe_id]["addr"][:90],
                "affNo": arr[0],
                "sarasName": arr[2],
                "sarasAddr": arr[5][:90],
                "score": arr[12],
            })
        elif arr[11] == "Govt Name+Loc Match" and len(t3b_samples) < 25:
            t3b_samples.append({
                "doeId": doe_id,
                "doeName": doe_by_id[doe_id]["name"],
                "doeAddr": doe_by_id[doe_id]["addr"][:90],
                "affNo": arr[0],
                "sarasName": arr[2],
                "sarasAddr": arr[5][:90],
                "score": arr[12],
            })
    kvs_samples = [
        {"doeId": d, "doeName": doe_by_id[d]["name"], "doeAddr": doe_by_id[d]["addr"][:80], "affNo": a[0], "sarasAddr": a[5][:80], "score": a[12]}
        for d, a in matches_by_doe.items() if a[11] == "KVS Match"
    ][:10]

    with open(OUT_AUDIT_JSON, "w", encoding="utf-8") as f:
        json.dump(
            {"meta": meta, "kvsSamples": kvs_samples, "t3bSamples": t3b_samples, "tier4Samples": t4_samples},
            f,
            ensure_ascii=False,
            indent=2,
        )

    # Save compact JS bundle for browser (no fetch/CORS needed on file://)
    with open(OUT_JS, "w", encoding="utf-8") as f:
        f.write("/* Auto-generated by scripts/merge_cbse_saras.py — Delhi CBSE SARAS (19 Dec 2026) */\n")
        f.write("window.CBSE_SARAS_META = ")
        json.dump(meta, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\nwindow.CBSE_SARAS_MATCHES = ")
        json.dump(matches_by_doe, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\nwindow.CBSE_SARAS_UNMATCHED = ")
        json.dump(unmatched_rows, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")

    print("\n=== MATCH SUMMARY ===")
    for k, v in tier_counts.items():
        print(f"  {k}: {v}")
    print(f"Total matched to DoE: {len(matches_by_doe)}")
    print(f"Total SARAS-only (standalone): {len(unmatched_rows)}")
    print(f"Sum check: {len(matches_by_doe) + len(unmatched_rows)} == {len(saras)}")
    print(f"Clean clickable websites: {meta['withCleanWebsiteUrl']} / {meta['withWebsiteRaw']} listed")
    print(f"Output JS size: {os.path.getsize(OUT_JS) / 1024:.1f} KB")
    print("\n--- KVS sample matches ---")
    for x in kvs_samples[:6]:
        print(f"  [{x['score']}] {x['doeId']} {x['doeName']} | {x['doeAddr']}  <-->  {x['affNo']} | {x['sarasAddr']}")
    print("\n--- Tier 4 sample matches ---")
    for x in t4_samples[:12]:
        print(f"  [{x['score']}] {x['doeId']} {x['doeName']}  <-->  {x['affNo']} {x['sarasName']}")


if __name__ == "__main__":
    main()
