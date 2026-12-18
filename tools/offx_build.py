#!/usr/bin/env python3
"""학교 공개 환산점수 입결(조사 JSON) → 앱의 OFFX 상수로 삽입.
사용: python3 -I tools/offx_build.py docs/research/official_scores jeongsi_tool.html
- 각 대학 JSON(units[].scores: 2022~2026)을 factors.json 의 배수로 앱 점수 척도에 맞춰 곱한다.
- 앱의 `const OFFX=/*OFFX_START*/{...}/*OFFX_END*/` 를 갱신한다. 값: key -> [22,23,24,25,26학년도] (없으면 null).
- 점수가 하나도 없는 key는 넣지 않는다. 척도가 어긋난 해는 앱의 offOf()가 올해 예상 점수와 비교해 자동으로 제외한다."""
import json,sys,glob,os,re
d,html=sys.argv[1],sys.argv[2]
fac=json.load(open(os.path.join(d,'factors.json'),encoding='utf-8'))
out={};n=0
for f in sorted(glob.glob(os.path.join(d,'*.json'))):
    if os.path.basename(f)=='factors.json': continue
    j=json.load(open(f,encoding='utf-8'));u=j['univ']
    if fac.get(u) is None: print('건너뜀(factor 없음/null):',u);continue
    k=fac[u]
    for x in j['units']:
        s=x['scores'];arr=[(round(float(s[str(y)])*k,2) if s.get(str(y)) is not None else None) for y in range(2022,2027)]
        if any(v is not None for v in arr): out[x['key']]=arr;n+=1
txt=open(html,encoding='utf-8').read()
new='const OFFX=/*OFFX_START*/'+json.dumps(out,ensure_ascii=False,separators=(',',':'))+'/*OFFX_END*/;'
pat=re.compile(r'const OFFX=/\*OFFX_START\*/.*?/\*OFFX_END\*/;',re.S)
if pat.search(txt): txt=pat.sub(lambda m:new,txt)
else:
    anchor='/* 학교 공개 환산 점수(CHG.c'
    assert txt.count(anchor)==1; txt=txt.replace(anchor,new+'\n'+anchor)
open(html,'w',encoding='utf-8').write(txt); print('OFFX 학과',n,'개 반영')
