#!/usr/bin/env python3
"""IDA입시연구소 4개년(2022~2025학년도) 정시 입결 엑셀 → 앱의 IDAX 상수(모집인원·경쟁률·충원).
사용: NODE_PATH=$(npm root -g) node tools/dump_units.js jeongsi_tool.html /tmp/units.json
      python3 -I tools/idax_build.py <IDA.xlsx> /tmp/units.json jeongsi_tool.html
- IDA 의 일반전형 행만 쓴다. 대학·모집단위 이름을 맞춰(군은 2027 요강에서 바뀐 곳이 많아 이름이 하나로 정해질 때는 무시)
  앱 모집단위 key(대학|학과|군)에 연결한다. 후보가 둘 이상이면 군까지 같은 것만, 그래도 여럿이면 넣지 않는다.
- 값: key -> [[모집인원,경쟁률,충원] × 2022·2023·2024·2025학년도] (없으면 null). 2026학년도는 IDA 에 없다.
- 같은 모집단위·연도에 값이 다른 행이 여럿이면 그 해는 비운다. 100 초과 경쟁률(소수점 누락), 미달(1 미만)인데 충원이 있는 경쟁률은 버린다.
- `const IDAX=/*IDAX_START*/{...}/*IDAX_END*/;` 를 갱신한다(없으면 OFFX 앞에 넣는다)."""
import sys,re,json,collections
import openpyxl
xlsx,ujson,html=sys.argv[1:4]
U=json.load(open(ujson,encoding='utf-8'))
PRIMARY={'통합선발','이과계열','문과계열','일반전형','일반학생전형','KU일반학생전형','일반전형1','일반전형Ⅰ'}
SECOND={'일반전형2','일반전형3','일반전형Ⅱ','일반전형Ⅲ'}
AL={'강릉원주대(강원대(강릉))':'강원대(강릉)','강릉원주대(강원대(원주))':'강원대(원주)','안동대':'경국대','안동대(경국대)':'경국대','한경대':'한경국립대','동국대(경주)':'동국대(WISE)'}
def un(s):
    s=re.sub(r'\s','',str(s)).replace('학교','')
    for a,b in (('여자대','여대'),('교육대','교대'),('공과대','공대'),('외국어대','외대'),('서울과학기술대','서울과기대'),('과학기술대','과기대')): s=s.replace(a,b)
    return AL.get(s,s)
def mj(s,deep):
    s=re.sub(r'<[^>]*>','',str(s)); s=re.sub(r'\[[^\]]*\]','',s); s=re.sub(r'[\s·・ㆍ,.\-_/]','',s); s=re.sub(r'\d+$','',s)
    if deep:
        s=re.sub(r'\([^)]*\)','',s); s=re.sub(r'(학과|학부|전공|과)$','',s)
    else: s=s.replace('(','').replace(')','')
    return s
def build(deep):
    ix=collections.defaultdict(list)
    for i,u in enumerate(U):
        if re.search(r'\[[^\]]*\]',u[1]): continue   # [지역]·[교과] 등 특별 단위는 일반 행과 잇지 않는다
        ix[(un(u[0]),mj(u[1],deep))].append(i)
    return ix
I0,I1=build(0),build(1)
def find(univ,gun,major):
    for ix,deep in ((I0,0),(I1,1)):
        c=ix.get((un(univ),mj(major,deep)),[])
        if len(c)>1: c=[i for i in c if U[i][2]==gun]
        if c: return c
    return []
def num(v):
    try:
        x=float(v); return x if x==x else None
    except (TypeError,ValueError): return None
wb=openpyxl.load_workbook(xlsx,read_only=True,data_only=True)
got=collections.defaultdict(lambda: collections.defaultdict(lambda: {'p':[],'s':[]}))
stat=collections.Counter()
for ws in wb:
    y=int(ws.title[-4:])
    if y not in (2022,2023,2024,2025): continue
    for r in list(ws.iter_rows(values_only=True))[4:]:
        if not r[0]: continue
        adm=str(r[3]).strip()
        kind='p' if adm in PRIMARY else 's' if adm in SECOND else None
        if not kind: continue
        c=find(r[0],str(r[2] or '').strip(),r[4])
        if len(c)!=1: stat['unmatched' if not c else 'ambiguous']+=1; continue
        cap,comp,fill=num(r[5]),num(r[6]),num(r[7])
        if comp is not None and (comp>100 or (comp<1 and fill)): comp=None
        got[c[0]][y][kind].append((cap,comp,fill))
out={}
for i,ys in got.items():
    arr=[]
    for y in (2022,2023,2024,2025):
        g=ys.get(y); rows=(g['p'] or g['s']) if g else []
        if rows and len(set(rows))>1: stat['conflict']+=1; rows=[]
        if not rows: arr.append(None); continue
        cap,comp,fill=rows[0]
        arr.append([None if v is None else (round(v,2) if v%1 else int(v)) for v in (cap,comp,fill)])
    if any(a and any(v is not None for v in a) for a in arr): out[U[i][3]]=arr
print('연결된 모집단위',len(out),'/ 일반대 모집단위',sum(1 for u in U if not u[4]),dict(stat))
txt=open(html,encoding='utf-8').read()
new='const IDAX=/*IDAX_START*/'+json.dumps(out,ensure_ascii=False,separators=(',',':'))+'/*IDAX_END*/;'
pat=re.compile(r'const IDAX=/\*IDAX_START\*/.*?/\*IDAX_END\*/;',re.S)
if pat.search(txt): txt=pat.sub(lambda m:new,txt)
else:
    anchor='const OFFX=/*OFFX_START*/'
    assert txt.count(anchor)==1; txt=txt.replace(anchor,new+'\n'+anchor)
open(html,'w',encoding='utf-8').write(txt)
