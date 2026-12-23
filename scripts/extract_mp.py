"""Extract only public directory fields from the pinned UDISE+ KYS compilation.
Source and database licence: https://github.com/DavidChristopherNelson/india-school-coordinates/releases/tag/v1.0
Attribution / Share Alike: https://opendatacommons.org/licenses/odbl/1-0/
"""
import csv, gzip, hashlib, json, collections, sys
from pathlib import Path

source = Path(sys.argv[1])
with source.open('rb') as f:
    assert hashlib.file_digest(f,'sha256').hexdigest() == '2b9bf4940da8f1a376c8a01f6f3c697ee0acb386eec24af6c9a90e07bea2b6fc'
counts = collections.Counter()
rows = []
with gzip.open(source, 'rt', encoding='utf-8-sig', newline='') as f:
    for row in csv.DictReader(f):
        if row['state_code'].strip() != '23' or row['status'].strip().lower() != 'operational':
            continue
        keys = ['udise_code','school_name','district','block','village_or_ward','classFrm','classTo','category','management','schMgmtId','schBroadMgmtId','sessionYear','pincode']
        fields = [' '.join(row[k].split()) for k in keys]
        counts[tuple(fields[8:11])] += 1
        if fields[9] in ('4','5') or fields[10] in ('2','3') or 'private' in fields[8].lower():
            rows.append(fields)
print(counts, len(rows))
assert len(rows) > 15000
Path('mp-schools.json').write_text(json.dumps(sorted(rows), ensure_ascii=False, separators=(',',':')),encoding='utf-8')
