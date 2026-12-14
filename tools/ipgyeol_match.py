#!/usr/bin/env python3
"""34개교 학과별 입결·경쟁률·충원 자료를 앱의 모집단위(U)와 연결한다.
사용: python3 -I tools/ipgyeol_match.py <학과별입결.xlsx> <대학별정리.xlsx> <U.json> <out.json> [report.json]
U.json = 앱의 U 목록 [[대학,학과,분류,군,정원,idx],...] (scratchpad/work/dumpU.js 로 추출)."""
import sys,json,re,unicodedata,difflib,collections
import openpyxl

SHORT={'서울대':'서울대학교','연세대':'연세대학교','고려대':'고려대학교','서강대':'서강대학교','성균관대':'성균관대학교','한양대':'한양대학교','중앙대':'중앙대학교','경희대':'경희대학교','한국외대':'한국외국어대학교','서울시립대':'서울시립대학교','이화여대':'이화여자대학교','건국대':'건국대학교','동국대':'동국대학교','숙명여대':'숙명여자대학교','숭실대':'숭실대학교','홍익대':'홍익대학교','국민대':'국민대학교','세종대':'세종대학교','단국대':'단국대학교','광운대':'광운대학교','명지대':'명지대학교','상명대':'상명대학교','서울과기대':'서울과학기술대학교','인하대':'인하대학교','아주대':'아주대학교','강원대':'강원대학교','경북대':'경북대학교','경상국립대':'경상국립대학교','부산대':'부산대학교','전남대':'전남대학교','전북대':'전북대학교','제주대':'제주대학교','충남대':'충남대학교','충북대':'충북대학교'}
YEARS=[2021,2022,2023,2024,2025,2026]

def nz(s):
    s=unicodedata.normalize('NFKC',str(s or ''))
    s=re.sub(r'[・·ㆍ‧∙•・\s\-_/]','',s)
    return s
def strip_reg(s):
    s=re.sub(r'\[[^\]]*\]','',str(s or ''))
    s=re.sub(r'^(\S+)\s+(\S+?)전공(\s*\(?(?:인문|자연)\)?)?$',lambda m:m.group(1)+'('+m.group(2)+')'+(m.group(3) or '').strip().strip('()').join(['(',')']) if m.group(3) else m.group(1)+'('+m.group(2)+')',s)
    s=re.sub(r'\s*/\s*(인문|자연|인문계열|자연계열)$',r'(\1)',s)
    s=re.sub(r'\((인문|자연)계열\)',r'(\1)',s)
    s=re.sub(r'전공\)',')',s)
    return s
def core(s):
    s=nz(strip_reg(s)); q=re.findall(r'\((인문|자연)\)',s); s=re.sub(r'\([^)]*\)','',s); s=re.sub(r'(대학|계열|학부|학과|전공)$','',s); return s+''.join(q)
def num(v):
    if v is None: return None
    if isinstance(v,(int,float)): return float(v)
    s=str(v).strip().replace(',','')
    if s in('','-','X'): return None
    m=re.match(r'^(\d+(?:\.\d+)?):1$',s)
    if m: return float(m.group(1))
    m=re.match(r'^(\d+(?:\.\d+)?)\s*[Xx]?$',s)
    return float(m.group(1)) if m else None
def flag(v): return isinstance(v,str) and v.strip().upper().endswith('X')
def g1(s): 
    m=re.match(r'\s*([가나다]|수시이월)',str(s or '')); return m.group(1) if m else ''

def main(ip,jr,uj,out,rep=None):
    U=json.load(open(uj)); byu=collections.defaultdict(list)
    for u in U: byu[u[0]].append(u)
    wb=openpyxl.load_workbook(ip,data_only=True,read_only=True)
    rows=[list(r)+[None]*(90-len(r)) for r in wb['학과별'].iter_rows(values_only=True)]
    H=rows[0]; ix={k:i for i,k in enumerate(H) if k}; rows=rows[1:]
    # 2026→2027 이름 대응(대학별정리 분석결과)
    wj=openpyxl.load_workbook(jr,data_only=True,read_only=True)
    chain=collections.defaultdict(set)
    for r in wj['분석결과'].iter_rows(min_row=6,values_only=True):
        if r[0] and r[2] and r[15]: chain[(r[0],nz(strip_reg(r[15])))].add(str(r[2]))
    res=[];lv=collections.Counter()
    for r in rows:
        full=SHORT.get(r[1]); jeon=r[2]; gun=g1(r[3]); name=r[4]
        rec={'src':[r[1],name,jeon,r[3]],'level':None,'ui':None}
        tag={'일반':'','교과우수':'[교과]','지역인재':'[지역]','지역균형':'[지역]'}.get(jeon,'?')
        cands=[u for u in byu.get(full,[]) if (re.findall(r'\[[^\]]*\]',u[1]) or [''])[-1]==tag]
        def pick(c,why):
            if not c: return False
            if len(c)>1:
                c2=[u for u in c if u[3]==gun]
                if len(c2)==1: c=c2
                elif len(c2)>1: c=c2
            if len(c)==1: rec['ui']=c[0][5];rec['level']=why;return True
            rec['amb']=[x[1]+'/'+x[3] for x in c][:4];return False
        k=nz(strip_reg(name))
        if pick([u for u in cands if nz(strip_reg(u[1]))==k],'A정확'): pass
        elif pick([u for u in cands if nz(strip_reg(u[1])).replace('학부','학과')==k.replace('학부','학과')],'A2학부학과'): pass
        else:
            nn=[]
            for n in chain.get((full,k),[]): nn+= [u for u in cands if nz(strip_reg(u[1]))==nz(n)]
            if pick(nn,'B대응'): pass
            else:
                cc=core(name)
                if pick([u for u in cands if core(u[1])==cc and cc],'C핵심어'): pass
                else:
                    best=sorted(((difflib.SequenceMatcher(None,cc,core(u[1])).ratio(),u) for u in cands),key=lambda x:-x[0])[:2]
                    if best and best[0][0]>=0.86 and (len(best)<2 or best[0][0]-best[1][0]>=0.05):
                        rec['ui']=best[0][1][5];rec['level']='D유사';rec['sim']=round(best[0][0],2)
                    else:
                        rec['level']='미연결';rec['near']=[(round(s,2),u[1],u[3]) for s,u in best]
        lv[rec['level']]+=1
        # 값 정리
        d={}
        for y in YEARS:
            gv=lambda p:r[ix[f'{p}_{y}']] if f'{p}_{y}' in ix else None
            e={'cut70':num(gv('환산70컷')),'cut70x':flag(gv('환산70컷')),'p70':num(gv('백분위70평균')),'cr':num(gv('경쟁률')),'n':num(gv('모집인원')),'add':num(gv('충원')),'cut50':num(gv('환산50컷')),'p50':num(gv('백분위50평균')),'tot':num(gv('환산총점'))}
            if any(v not in(None,False) for v in e.values()): d[y]=e
        rec['data']=d
        res.append(rec)
    # 한 U에 여러 행이 붙으면 가장 좋은 하나만 남김
    rank={'A정확':0,'A2학부학과':1,'B대응':2,'C핵심어':3,'D유사':4}
    byi=collections.defaultdict(list)
    for x in res:
        if x['ui'] is not None: byi[x['ui']].append(x)
    for i,v in byi.items():
        if len(v)>1:
            v.sort(key=lambda x:(rank[x['level']],-len(x['data'])))
            for x in v[1:]: x['dup_of']=x['ui']; x['ui']=None; x['level']='중복'
    lv=collections.Counter(x['level'] for x in res)
    for x in res:
        if x['ui'] is None and x['level']=='미연결':
            near=x.get('near') or []
            x['why']='앱에 단위 없음' if not near or near[0][0]<0.6 else ('앱은 세분·통합 단위' if (x.get('amb') or (near and near[0][0]>=0.8)) else '이름 차이 큼')
    json.dump(res,open(out,'w'),ensure_ascii=False)
    tot=len(rows);pass
    by=collections.defaultdict(lambda:[0,0])
    for x in res:
        by[x['src'][0]][0]+=1; by[x['src'][0]][1]+= x['ui'] is not None
    for k,v in by.items(): print(' ',k,v[1],'/',v[0])
    # 중복 연결(한 U에 여러 행)
    dup={}
    print('rows',tot,dict(lv),'연결률 %.1f%%'%(100*sum(1 for x in res if x['ui'] is not None)/tot))
    print('미연결 사유',dict(collections.Counter(x.get('why') for x in res if x['ui'] is None)))
    if rep: json.dump({'lv':lv,'unmatched':[x for x in res if x['ui'] is None],'dup':dup},open(rep,'w'),ensure_ascii=False,indent=0)
if __name__=='__main__': main(*sys.argv[1:])
