"""Usage: python3 scripts/build_mp_directory.py mp-schools.json
Use scripts/extract_mp.py first. See data/mp/SOURCES.md for versions and licensing.
"""
from pathlib import Path
import json, sys
from collections import Counter

dest=Path(__file__).resolve().parents[1]/'data/mp'
def save(name, data):
    (dest/name).write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')

schools=[]
for code,name,district,block,ward,low,high,category,management,mgt,broad,session,pin in json.loads(Path(sys.argv[1]).read_text()):
    if mgt not in ('4','5','97'): continue
    assert code.isdigit() and len(code)==11 and code.startswith('23') and name and district and session=='2026-27'
    assert 1<=int(low)<=int(high)<=12
    schools.append([code,name,district,block,ward,int(low),int(high),int(mgt),pin if pin.isdigit() and len(pin)==6 else ''])
assert len(schools)==len({s[0] for s in schools})==29072
# Split the data for bounded transfers. The profile and list use stable UDISE codes.
schools.sort(key=lambda r:(r[1].casefold(),r[0]))
for i in range(6):
    save(f'schools-{i}.json',schools[i*5000:(i+1)*5000])
print(Counter(s[7] for s in schools))
