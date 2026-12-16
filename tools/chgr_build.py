#!/usr/bin/env python3
"""요강 변경(개조식) 조사 결과 → jeongsi_tool.html 의 CHGR 로 내장.
입력 폴더: <dir>/<대학명>.json (스키마: 조사 작업의 SCHEMA.md — changes[].cat/scope/scopeUnits/title/rows[k,from,to]/note/evidence[page])
사용: python3 -I tools/chgr_build.py <입력폴더> jeongsi_tool.html
CHGR = {v:{대학명:1}(2026 요강 비교 못 한 '조사 후 미확인'), d:{대학명:[{c:분류,s:적용대상 라벨,u:[모집단위],t:제목,r:[[항목,이전,이후]],n:보충,p:[쪽]}]}}"""
import sys,json,glob,os
src,html=sys.argv[1:3]
D={};V={}
for f in sorted(glob.glob(src+'/*.json')):
    j=json.load(open(f,encoding='utf-8'))
    L=[]
    for c in j.get('changes',[]):
        rows=[[r.get('k',''),r.get('from'),r.get('to','')] for r in c.get('rows',[])]
        if not rows and not c.get('title'): continue
        L.append({'c':c['cat'],'s':c.get('scope',''),'u':c.get('scopeUnits') or [],'t':c.get('title',''),'r':rows,'n':c.get('note'),'p':sorted({e['page'] for e in c.get('evidence',[]) if isinstance(e.get('page'),int)})})
    D[j['univ']]=L
    if j.get('verified2026') is False: V[j['univ']]=1
js='/*CHGR_START*/'+json.dumps({'d':D,'v':V},ensure_ascii=False,separators=(',',':'))+'/*CHGR_END*/'
s=open(html,encoding='utf-8').read()
a=s.find('/*CHGR_START*/')
if a<0:
    i=s.index('/*CHG_END*/;');j=i+len('/*CHG_END*/;')
    s=s[:j]+'\nconst CHGR='+js+';'+s[j:]
else:
    b=s.index('/*CHGR_END*/')+len('/*CHGR_END*/');s=s[:a]+js+s[b:]
open(html,'w',encoding='utf-8').write(s)
print(sum(len(v) for v in D.values()),'changes in',len(D),'univs')
