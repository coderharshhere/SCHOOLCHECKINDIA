#!/usr/bin/env python3
"""
Fetch official Madhya Pradesh CBSE-affiliated & Disaffiliated/Closed schools
directly from CBSE SARAS (`https://saras.cbse.gov.in/SARAS/AffiliatedList/ListOfSchdirReport`)
using State='10' (MADHYA PRADESH).

Outputs:
  - data/mp_cbse_saras_2026.json
  - js/mp-data.js  (compact browser array schema + window.MP_META + window.MP_REGISTER)
"""

import datetime
import html as html_mod
import http.cookiejar
import json
import os
import re
import ssl
import urllib.parse
import urllib.request
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_JSON = os.path.join(ROOT, "data", "mp_cbse_saras_2026.json")
OUT_JS = os.path.join(ROOT, "js", "mp-data.js")
SARAS_URL = "https://saras.cbse.gov.in/SARAS/AffiliatedList/ListOfSchdirReport"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE


def make_opener():
    cj = http.cookiejar.CookieJar()
    return urllib.request.build_opener(
        urllib.request.HTTPCookieProcessor(cj),
        urllib.request.HTTPSHandler(context=ctx),
    )


def strip_tags(s):
    s = re.sub(r"<br\s*/?>", " ", s, flags=re.I)
    s = re.sub(r"<[^>]+>", " ", s)
    s = html_mod.unescape(s)
    return re.sub(r"\s+", " ", s).strip()


def sanitize_website(raw):
    s = (raw or "").strip()
    if not s or "@" in s or " " in s or "..." in s:
        return ""
    if s.lower() in {"na", "n/a", "nil", "none", "-", ".", "not available", "null"}:
        return ""
    if s.lower().startswith(("javascript:", "data:", "vbscript:")):
        return ""
    cand = s if re.match(r"^https?://", s, re.I) else "https://" + s.lstrip("/")
    m = re.match(r"^https?://([a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+)(:\d+)?(/.*)?$", cand)
    if not m:
        return ""
    tld = m.group(1).rsplit(".", 1)[-1]
    if len(tld) < 2 or not tld.isalpha():
        return ""
    return cand


def extract_pin(text):
    m = re.search(r"\b(4[5-9]\d{4})\b", text or "")
    return m.group(1) if m else ""


def fetch_saras_form(opener):
    req = urllib.request.Request(SARAS_URL, headers={"User-Agent": UA})
    with opener.open(req, timeout=30) as r:
        return r.read().decode("utf-8", errors="ignore")


def get_token(page_html):
    m = re.search(r'name="__RequestVerificationToken"[^>]*value="([^"]+)"', page_html)
    if not m:
        m = re.search(r'value="([^"]+)"[^>]*name="__RequestVerificationToken"', page_html)
    return m.group(1) if m else ""


def post_saras(opener, fields):
    data = urllib.parse.urlencode(fields).encode("utf-8")
    req = urllib.request.Request(
        SARAS_URL,
        data=data,
        headers={
            "User-Agent": UA,
            "Content-Type": "application/x-www-form-urlencoded",
            "Referer": SARAS_URL,
        },
    )
    with opener.open(req, timeout=120) as r:
        return r.read().decode("utf-8", errors="ignore")


def parse_saras_rows(page_html, is_disaff=False):
    rows = []
    tbody_m = re.search(r"<tbody[^>]*>(.*?)</tbody>", page_html, re.S | re.I)
    chunk = tbody_m.group(1) if tbody_m else page_html
    trs = re.findall(r"<tr[^>]*>(.*?)</tr>", chunk, re.S | re.I)
    for tr in trs:
        tds = re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S | re.I)
        if len(tds) < 6:
            continue
        sno = strip_tags(tds[0])
        aff_txt = strip_tags(tds[1])
        aff_m = re.search(r"(\d{6,8})", aff_txt)
        if not aff_m:
            continue
        aff_no = aff_m.group(1)
        sc_m = re.search(r"(?:Sch\.?\s*Code|School\s*Code)\s*:?\s*(\d{4,6})", aff_txt, re.I)
        school_code = sc_m.group(1) if sc_m else ""

        loc_txt = strip_tags(tds[2])
        state_m = re.search(r"State\s*:?\s*(.+?)(?=\s*District\s*:|\s*$)", loc_txt, re.I)
        dist_m = re.search(r"District\s*:?\s*(.+)$", loc_txt, re.I)
        state = (state_m.group(1).strip() if state_m else "").upper()
        district = (dist_m.group(1).strip() if dist_m else "").upper()

        status_col = strip_tags(tds[3])
        name_txt = strip_tags(tds[4])
        addr_txt = strip_tags(tds[5])

        nm_m = re.search(r"Name\s*:?\s*(.+?)(?=\s*(?:Head|Principal|$))", name_txt, re.I)
        hd_m = re.search(r"Head/Principal\s*Name\s*:?\s*(.+)$", name_txt, re.I)
        ad_m = re.search(r"Address\s*:?\s*(.+?)(?=\s*Website\s*:|$)", addr_txt, re.I)
        wb_m = re.search(r"Website\s*:?\s*(.+)$", addr_txt, re.I)

        name = (nm_m.group(1).strip() if nm_m else name_txt)
        principal = (hd_m.group(1).strip() if hd_m else "")
        address = (ad_m.group(1).strip() if ad_m else addr_txt)
        website_raw = (wb_m.group(1).strip() if wb_m else "")

        link_m = re.search(r'href="([^"]*AfflicationDetails/[^"]+)"', tr, re.I)
        if link_m:
            href = html_mod.unescape(link_m.group(1))
            detail_url = href if href.startswith("http") else "https://saras.cbse.gov.in" + href
        else:
            detail_url = f"https://saras.cbse.gov.in/SARAS/AffiliatedList/AfflicationDetails/{aff_no}"

        rows.append({
            "sno": sno,
            "affNo": aff_no,
            "schoolCode": school_code,
            "state": state,
            "district": district,
            "levelOrStatus": status_col,
            "name": name,
            "principal": principal,
            "address": address,
            "pincode": extract_pin(address),
            "websiteRaw": website_raw,
            "websiteUrl": sanitize_website(website_raw),
            "url": detail_url,
            "isDisaffiliated": is_disaff,
        })
    return rows


def main():
    today = datetime.date.today().isoformat()
    opener = make_opener()

    print("1. Fetching CBSE SARAS active MP schools (State=10)...")
    form1 = fetch_saras_form(opener)
    res1 = post_saras(opener, {
        "MainRadioValue": "State_wise",
        "State": "10",
        "District": "0",
        "Region": "",
        "SchoolStatusWise": "0",
        "InstName_orAddress": "",
        "RegiAffNo": "",
        "__RequestVerificationToken": get_token(form1),
    })
    active_all = parse_saras_rows(res1, is_disaff=False)
    # STRICT exact state filter (as noted in Guidance sheet!)
    active_mp = []
    seen_aff = set()
    for r in active_all:
        if r["state"] != "MADHYA PRADESH":
            continue
        if r["affNo"] in seen_aff:
            continue
        seen_aff.add(r["affNo"])
        active_mp.append(r)

    print(f"   Active rows returned: {len(active_all)} | Exact MADHYA PRADESH unique: {len(active_mp)}")

    print("2. Fetching CBSE SARAS Disaffiliated/Closed list & filtering exact MP...")
    form2 = fetch_saras_form(opener)
    res2 = post_saras(opener, {
        "MainRadioValue": "Disaffiliated_schools",
        "State": "10",
        "District": "0",
        "Region": "",
        "SchoolStatusWise": "0",
        "InstName_orAddress": "",
        "RegiAffNo": "",
        "__RequestVerificationToken": get_token(form2),
    })
    dis_all = parse_saras_rows(res2, is_disaff=True)
    # Exclude demo/test rows & strictly require exact MADHYA PRADESH
    dis_mp = []
    seen_dis = set()
    for r in dis_all:
        if r["state"] != "MADHYA PRADESH":
            continue
        if "DEMO" in r["name"].upper() and "SCHOOL" in r["name"].upper():
            continue
        if r["affNo"] in seen_dis:
            continue
        seen_dis.add(r["affNo"])
        # Derive Disaffiliated vs Closed status from col3
        st_lbl = "Closed" if "closed" in r["levelOrStatus"].lower() else "Disaffiliated"
        r["registerStatus"] = st_lbl
        dis_mp.append(r)

    print(f"   Disaffiliated/Closed total returned: {len(dis_all)} | Exact MADHYA PRADESH unique: {len(dis_mp)}")
    print("   Disaffiliated breakdown:", dict(Counter(r["registerStatus"] for r in dis_mp)))
    print("   Active level breakdown:", dict(Counter(r["levelOrStatus"] for r in active_mp)))

    # Compact array schema for active MP rows:
    # [0:affNo, 1:schoolCode, 2:name, 3:district, 4:level, 5:address,
    #  6:principal, 7:websiteRaw, 8:websiteUrl, 9:sno, 10:url, 11:pincode]
    compact_active = [
        [
            r["affNo"], r["schoolCode"], r["name"], r["district"],
            r["levelOrStatus"], r["address"], r["principal"],
            r["websiteRaw"], r["websiteUrl"], r["sno"], r["url"], r["pincode"],
        ]
        for r in active_mp
    ]

    dist_counts = dict(Counter(r["district"] for r in active_mp))
    meta = {
        "title": "Madhya Pradesh CBSE school directory (SARAS)",
        "state": "Madhya Pradesh",
        "stateCode": "MP",
        "udiseStateCode": "23",
        "asOfDate": today,
        "totalRecords": len(compact_active),
        "disaffiliatedCount": sum(1 for r in dis_mp if r["registerStatus"] == "Disaffiliated"),
        "closedCount": sum(1 for r in dis_mp if r["registerStatus"] == "Closed"),
        "secondaryCount": sum(1 for r in active_mp if r["levelOrStatus"] == "Secondary Level"),
        "seniorSecondaryCount": sum(1 for r in active_mp if r["levelOrStatus"] == "Senior Secondary Level"),
        "withSchoolCode": sum(1 for r in active_mp if r["schoolCode"]),
        "withPrincipal": sum(1 for r in active_mp if r["principal"]),
        "withCleanWebsiteUrl": sum(1 for r in active_mp if r["websiteUrl"]),
        "districtCounts": dist_counts,
        "directoryUrl": SARAS_URL,
        "sources": [
            {"label": "CBSE SARAS 7.0 — Madhya Pradesh (State=10)", "scope": f"{len(compact_active)} active schools", "url": SARAS_URL},
            {"label": "CBSE SARAS Disaffiliated / Closed Register (MP exact)", "scope": f"{len(dis_mp)} schools", "url": SARAS_URL},
            {"label": "MP Education Portal (State Dept.)", "scope": "Official state school directory & circulars", "url": "https://educationportal.mp.gov.in/"},
            {"label": "MPBSE — MP Board of Secondary Education", "scope": "State board affiliation & results", "url": "https://mpbse.nic.in/"},
            {"label": "RTE Portal Madhya Pradesh", "scope": "Private school recognition & RTE admissions", "url": "https://rteportal.mp.gov.in/"},
            {"label": "UDISE+ Know Your School (State Code: 23)", "scope": "All-MP govt & private school lookup", "url": "https://kys.udiseplus.gov.in/"},
        ],
        "notes": [
            f"Fetched live from official CBSE SARAS 7.0 (State='MADHYA PRADESH', code 10) on {today}.",
            "Only rows matching State == 'MADHYA PRADESH' exactly are included (no neighboring state bleed).",
            "MPBSE state-board-only and govt primary schools are not listed in CBSE SARAS — check MP Education Portal / UDISE+ KYS (State Code 23) for full state-board coverage.",
            "Recognition expiry, legal cases, POCSO history, and fees are marked 'Unverified' until backed by verified official filings.",
            "Disaffiliated / Closed entries from the SARAS register give no reason — board status alone does not establish school closure or wrongdoing.",
        ],
    }

    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump({"meta": meta, "schools": active_mp, "register": dis_mp}, f, ensure_ascii=False, indent=1)

    with open(OUT_JS, "w", encoding="utf-8") as f:
        f.write(f"/* Auto-generated by scripts/fetch_mp_saras.py — Live CBSE SARAS MP ({today}) */\n")
        f.write("window.MP_META = ")
        json.dump(meta, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\nwindow.MP_SARAS_ROWS = ")
        json.dump(compact_active, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\nwindow.MP_REGISTER = ")
        json.dump(dis_mp, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")

    print(f"\nSaved JSON: {OUT_JSON} ({os.path.getsize(OUT_JSON)/1024:.1f} KB)")
    print(f"Saved JS:   {OUT_JS} ({os.path.getsize(OUT_JS)/1024:.1f} KB)")
    print("Top 10 MP districts:", sorted(dist_counts.items(), key=lambda x: -x[1])[:10])


if __name__ == "__main__":
    main()
