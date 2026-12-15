#!/usr/bin/env python3
"""'작년 대비 변동사항' 데이터(CHG)를 jeongsi_tool.html 에 넣는다.
입력: docs/research/ipgyeol_34/matched.json (모집단위별 2023~2026 모집인원·경쟁률·충원),
      docs/research/unit_changes_20261129.csv (신규/명칭변경 모집단위)
키: '대학|학과|군' (앱 keyOf 와 동일). 사용: python3 -I tools/chg_build.py jeongsi_tool.html"""
import sys,json,csv
html=sys.argv[1]
M=json.load(open('docs/research/ipgyeol_34/matched.json',encoding='utf-8'))
best={}
for x in M:
    k='|'.join(x['u']); yrs=x['d']
    rich=sum(1 for y in yrs.values() if y.get('n') is not None)+(2 if x['jeon']=='일반' else 0)
    if k not in best or rich>best[k][0]: best[k]=(rich,yrs)
CH={}
CUT={}
for k,(_,yrs) in best.items():
    row=[]
    for y in ('2023','2024','2025','2026'):
        e=yrs.get(y) or {}
        row.append([e.get('n'),e.get('cr'),e.get('add')])
    if any(v is not None for r in row for v in r): CH[k]=row
    cut=[]
    for y in ('2022','2023','2024','2025','2026'):
        e=yrs.get(y) or {}
        cut.append(None if (e.get('cut70') is None or e.get('cut70x')) else e['cut70'])
    if any(v is not None for v in cut): CUT[k]=cut
NEW=[]
for r in csv.DictReader(open('docs/research/unit_changes_20261129.csv',encoding='utf-8-sig')):
    if r['구분']=='신규/명칭변경': NEW.append(f"{r['대학']}|{r['모집단위']}|{r['군']}")
js='/*CHG_START*/'+json.dumps({'y':[2023,2024,2025,2026],'d':CH,'c':CUT,'new':NEW},ensure_ascii=False,separators=(',',':'))+'/*CHG_END*/'
s=open(html,encoding='utf-8').read()
a=s.find('/*CHG_START*/')
if a<0:
    i=s.index('/*HB_DATA_END*/')
    j=s.index('\n',i)
    s=s[:j]+'\nconst CHG='+js+';'+s[j:]
else:
    b=s.index('/*CHG_END*/')+len('/*CHG_END*/'); s=s[:a]+js+s[b:]
open(html,'w',encoding='utf-8').write(s)
print(len(CH),len(CUT),len(NEW))
