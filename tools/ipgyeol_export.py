#!/usr/bin/env python3
"""ipgyeol_match.py 결과(out.json)를 저장소용 산출물로 내보낸다.
사용: python3 -I tools/ipgyeol_export.py <out.json> <U.json> <outdir>"""
import sys,json,csv,collections,statistics
out,uj,od=sys.argv[1:4]
R=json.load(open(out));U=json.load(open(uj))
rows=[]
for x in R:
    if x['ui'] is None: continue
    u=U[x['ui']]
    rows.append({'u':[u[0],u[1],u[3]],'src':x['src'][1],'jeon':x['src'][2],'lv':x['level'],'d':x['data']})
json.dump(rows,open(od+'/matched.json','w'),ensure_ascii=False,separators=(',',':'))
with open(od+'/unmatched.csv','w',newline='',encoding='utf-8-sig') as f:
    w=csv.writer(f);w.writerow(['대학','모집단위(입결 파일)','전형','군','사유','가장 가까운 앱 단위','유사도','자료 연도수'])
    for x in R:
        if x['ui'] is None:
            n=(x.get('near') or [[0,'','']])[0]
            w.writerow([x['src'][0],x['src'][1],x['src'][2],x['src'][3],x.get('why') or ('중복(같은 앱 단위에 이미 연결)' if x['level']=='중복' else ''),n[1],n[0],len(x['data'])])
# 환산점 척도 단절 후보: 대학별 연도 중앙값이 직전 해 대비 4% 이상 변하는 곳
M=collections.defaultdict(lambda:collections.defaultdict(list))
for x in R:
    for y,e in x['data'].items():
        if e['cut70'] and e['cut70']>100: M[x['src'][0]][y].append(e['cut70'])
with open(od+'/scale_breaks.csv','w',newline='',encoding='utf-8-sig') as f:
    w=csv.writer(f);w.writerow(['대학']+[str(y) for y in range(2021,2027)]+['4% 이상 변동 구간'])
    for k,v in M.items():
        med={y:statistics.median(l) for y,l in v.items() if len(l)>=5}
        ys=sorted(med);fl=[f"{a}→{b}({(med[b]-med[a])/med[a]*100:+.0f}%)" for a,b in zip(ys,ys[1:]) if abs(med[b]-med[a])/med[a]>0.04]
        w.writerow([k]+[round(med[str(y)]) if str(y) in med else '' for y in range(2021,2027)]+[' '.join(fl)])
print(len(rows))
