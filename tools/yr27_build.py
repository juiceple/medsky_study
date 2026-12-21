#!/usr/bin/env python3
"""2027 정시 요강 정리(모집군·모집인원 증감) → 앱의 YR27 상수로 삽입.
사용: python3 -I tools/yr27_build.py docs/research/jungsi_2027_units.json jeongsi_tool.html
- 원본: 홈페이지 레포 public/data/jungsi-2027.json (입결 34개교의 '모집인원변화' 정리). units[대학|모집단위] =
  [단과대, 군2026, 군2027, 지균·교과2026, 지균·교과2027, 일반2026, 일반2027, 상태, 메모]
- 앱의 `const YR27=/*YR27_START*/{...}/*YR27_END*/;` 를 갱신한다.
  키: '<앱 대학명에서 끝의 "학교"를 뗀 이름>|<모집단위 이름에서 한글·영문·숫자만>' (앱의 rvShort/rvNorm 과 같은 규칙)
  값: [군2026, 군2027, 정시인원2026, 정시인원2027, 상태]  (인원은 일반 전형 기준, 일반이 둘 다 없고 지균·교과만 있으면 그 값)
- 홈페이지 쪽 약칭(서울과기대 등)은 앱의 대학명으로 바꾼다."""
import json,sys,re
src,html=sys.argv[1],sys.argv[2]
ALIAS={'서울과기대':'서울과학기술대','숙명여대':'숙명여자대','이화여대':'이화여자대','한국외대':'한국외국어대'}
units=json.load(open(src,encoding='utf-8'))['units']
out={}
for k,v in units.items():
    uni,maj=k.split('|',1); uni=ALIAS.get(uni,uni)
    g26,g27,s26,s27,n26,n27,st=v[1],v[2],v[3],v[4],v[5],v[6],v[7]
    if (n26 or 0)==0 and (n27 or 0)==0 and ((s26 or 0)>0 or (s27 or 0)>0): q26,q27=s26,s27
    else: q26,q27=n26,n27
    key=uni+'|'+re.sub(r'[^0-9A-Za-z가-힣]','',maj.replace('(2026)',''))
    out[key]=[g26,g27,q26,q27,st]
txt=open(html,encoding='utf-8').read()
new='const YR27=/*YR27_START*/'+json.dumps(out,ensure_ascii=False,separators=(',',':'))+'/*YR27_END*/;'
pat=re.compile(r'const YR27=/\*YR27_START\*/.*?/\*YR27_END\*/;',re.S)
if pat.search(txt): txt=pat.sub(lambda m:new,txt)
else:
    anchor='let CHG_NEW=null;'
    assert txt.count(anchor)==1; txt=txt.replace(anchor,new+'\n'+anchor)
open(html,'w',encoding='utf-8').write(txt); print('YR27',len(out),'개 모집단위 반영')
