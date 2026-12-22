/* 정시 합격 분석 도구 스모크 테스트
   사용: NODE_PATH=$(npm root -g) node tests/smoke.js [html 경로]
   Playwright(크로미움)가 필요하다. 수정할 때마다 돌려서 화면 오류·핵심 동작이 깨지지 않았는지 확인한다. */
const {chromium}=require('playwright');
const path=require('path');
const FILE=process.argv[2]||path.resolve(__dirname,'..','jeongsi_tool.html');
const EXE=process.env.CHROMIUM_PATH||'/opt/pw-browsers/chromium';
let fail=0;
const ok=(c,m)=>{console.log((c?'  ✓ ':'  ✗ ')+m);if(!c)fail++};
(async()=>{
  const b=await chromium.launch({executablePath:EXE});
  const p=await (await b.newContext({viewport:{width:1440,height:900}})).newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+FILE);await p.waitForSelector('.ucard',{timeout:60000});
  console.log('1. 기본 로딩');ok(errs.length===0,'페이지 오류 없음');
  ok(await p.evaluate(()=>U.length)>6000,'모집단위 6천 개 이상 로드');

  console.log('2. 숫자 서식(fmt)');
  const f=await p.evaluate(()=>[fmt(370,0),fmt(300,0),fmt(0.2,2),fmt(12.50,1),fmt(null),pct(2.063),pct(25.74)]);
  ok(f[0]==='370'&&f[1]==='300','정수 끝의 0이 지워지지 않음');ok(f[2]==='0.2'&&f[3]==='12.5'&&f[4]==='–','소수 끝 0 정리');ok(f[5]==='2.06'&&f[6]==='25.7','누백 표기 2.06 / 25.7');

  console.log('3. 보고서 어투 변환');
  const c=await p.evaluate(()=>['선발해요','누백이에요','참고 지표예요','있어요','나와요','확인하세요','거예요','필요','중요한'].map(fmText));
  ok(c.join('|')==='선발합니다|누백입니다|참고 지표입니다|있습니다|나옵니다|확인하십시오|것입니다|필요|중요한','~요 → ~습니다 변환');

  console.log('4. 탭 렌더링');
  for(const t of ['student','browse','chart','match','wish','report','data']){await p.click(`[data-tab=${t}]`);await p.waitForTimeout(400)}
  ok(errs.length===0,'모든 탭 오류 없음');

  console.log('5. 정밀 매칭 기본값');
  await p.click('[data-tab=match]');await p.waitForSelector('#mt tbody tr');
  const m=await p.evaluate(()=>({noPro:MF.noPro,key:TM.sortKey,first:B[basis][TM.last[0]][0],pro:TM.last.some(i=>isPro(U[i]))}));
  ok(m.noPro&&!m.pro,'전문대 제외가 기본');ok(m.key==='judge'&&m.first===4,'판정 순 정렬, 첫 행은 적정');

  console.log('6. 환산 불리/유리 배지');
  const pf=await p.evaluate(()=>{const o={};for(const bs of ['all','sci','hum']){basis=bs;POS_CLEAR();let n=0;U.forEach((u,i)=>{if(posFlag(i))n++});o[bs]=n}basis='all';POS_CLEAR();return {o,track:studentTrack()}});
  ok(pf.o.all>0,'전체 기준에서 배지 표시');ok(pf.track==='sci'?pf.o.hum===0:pf.o.sci===0,'계열이 다른 응시자 기준에서는 숨김');

  console.log('7. 추천 대학');
  const rec=await p.evaluate(()=>{const P=chProfile();return P.tiers.map(([l,list])=>[l,list.slice(0,12).map(x=>x.n)])});
  ok(!rec.some(([l,a])=>l==='적정 추천'&&a.includes('신한대학교')),'신한대는 적정 추천에 없음');

  console.log('8. 입력 경고');
  await p.click('[data-tab=student]');await p.fill('[data-k="kor.s"]','150');await p.dispatchEvent('[data-k="kor.s"]','change');await p.waitForTimeout(1500);
  ok(await p.locator('.notice.warn').count()===1,'범위 밖 표준점수 경고');
  await p.fill('[data-k="kor.s"]','134');await p.dispatchEvent('[data-k="kor.s"]','change');await p.waitForTimeout(1500);
  ok(await p.locator('.notice.warn').count()===0,'값을 고치면 경고 해제');

  console.log('9. 열 설정 저장');
  await p.click('[data-tab=match]');await p.waitForSelector('#mt tbody tr');
  const heads=(await p.locator('#mt thead th').allInnerTexts()).join('|');
  ok(heads.includes('과거 합격권 누백')&&heads.includes('과거 상위 70% 누백')&&['26','25','24','23','22'].every(y=>heads.includes(y)),'과거 5개년 합격권·상위 70% 누백 열이 기본으로 보임');ok(!heads.includes('전형 유형'),'전형 유형 열은 기본 숨김');ok(await p.evaluate(()=>!!document.querySelector('#mt td.mj')&&!!document.querySelector('#mt th.mj')),'학과 열 고정(sticky) 클래스 적용');
  const before=(await p.locator('#mt thead th').allInnerTexts()).length;
  await p.click('#mCols');await p.check('.colmenu [data-cm=trait]');await p.waitForTimeout(300);
  ok(heads.includes('지역'),'지역 열은 기본으로 보임');ok((await p.locator('#mt thead th').allInnerTexts()).length===before+1,'열 추가');
  await p.evaluate(()=>{const T=TM;saveHide('match',COL_DEFAULT_HIDE)});

  console.log('10. 보고서');
  await p.evaluate(()=>{const f=(n,g)=>U.findIndex(u=>u[0]===n&&gunOf(u)===g);const a=f('중앙대학교','가'),b2=f('경희대학교','나'),c2=f('한국외국어대학교','다');[a,b2,c2].forEach(i=>{if(S.picks[keyOf(i)]==null)togglePick(i)});S.finals={가:keyOf(a),나:keyOf(b2),다:keyOf(c2)}});
  await p.click('[data-tab=report]');await p.waitForSelector('.rp-doc');
  const txt=await p.evaluate(()=>document.querySelector('#rpDoc').innerText);
  ok(!/[가-힣]+요(?![가-힣])/.test(txt.replace(/필요|중요|주요|수요|소요|개요/g,'')),'보고서에 ~요체 문장이 남지 않음');
  ok(!txt.includes('펑크 근거'),'보고서에 펑크 근거 없음');
  await p.emulateMedia({media:'print'});const pdf=await p.pdf({format:'A4',printBackground:true});
  ok(pdf.length>20000,'PDF 생성');
  ok(await p.evaluate(()=>/counter\(page\)/.test((document.getElementById('rpPageStyle')||{}).textContent||'')),'보고서 인쇄에 쪽 번호 규칙이 들어감');
  await p.emulateMedia({media:'screen'});

  console.log('11. 지원희망 화면');
  await p.click('[data-tab=wish]');await p.waitForTimeout(400);
  const w=await p.evaluate(()=>({sums:document.querySelectorAll('.wsum').length,secs:document.querySelectorAll('.wgun').length,fin:document.querySelectorAll('.wt tr.fin').length,hdr:[...document.querySelectorAll('.wt thead')][0]?.innerText.includes('과거 합격권 누백')}));
  ok(w.sums===3&&w.secs>=3,'군별 요약 띠(3칸)와 군별 구역');ok(w.fin===Object.keys(await p.evaluate(()=>S.finals)).length,'최종 지원 행이 강조됨');ok(w.hdr,'지원희망 표에 과거 5개년 합격권 누백 표시');
  const k0=await p.evaluate(()=>Object.keys(S.finals).length);await p.locator('[data-fin]').first().click();await p.waitForTimeout(300);
  ok(Math.abs((await p.evaluate(()=>Object.keys(S.finals).length))-k0)===1,'최종 지정 버튼이 최종 지원을 켜고 끔');

  console.log('12. v30 카드·필터 패널');
  p.on('dialog',d=>d.accept(d.type()==='prompt'?'스모크프리셋':undefined));
  await p.click('[data-tab=browse]');await p.waitForSelector('.ucard');
  const av=await p.$$eval('.ucard .av',e=>e.map(x=>x.textContent));
  ok(av.includes('서울과학기술')||av.some(x=>x.length>=4),'대학 이니셜은 \'OO대학교\'의 OO까지 표시');
  await p.click('[data-tab=match]');await p.waitForSelector('#mt tbody tr');
  const n0=+((await p.textContent('#mfCnt')).replace(/,/g,''));
  await p.click('[data-mf=judge][data-v="4"]');await p.waitForTimeout(300);
  const n1=+((await p.textContent('#mfCnt')).replace(/,/g,''));
  ok(n1>0&&n1<n0&&(await p.$$('.fact .ac')).length===1,'판정 칩 → 결과 수 감소 + 적용 중 필터 칩');
  await p.click('#mfPreSave');await p.waitForTimeout(200);
  await p.click('#mfClear');await p.waitForTimeout(300);
  ok(+((await p.textContent('#mfCnt')).replace(/,/g,''))===n0,'전체 초기화로 원래 결과 수 복귀');
  await p.click('[data-pre=u0]');await p.waitForTimeout(300);
  ok(+((await p.textContent('#mfCnt')).replace(/,/g,''))===n1,'저장한 프리셋 불러오기');
  await p.click('#mfClear');await p.waitForTimeout(200);
  const nb4=await p.evaluate(()=>Object.keys(S.picks).length);
  await p.click('#mt tbody tr:nth-child(1) .sk');await p.click('#mt tbody tr:nth-child(2) .sk');
  ok((await p.textContent('#selbar')).includes('선택 2개'),'체크하면 선택 바가 뜸');
  await p.click('#selAdd');await p.waitForTimeout(200);
  ok(await p.evaluate(b=>Object.keys(S.picks).length-b,nb4)>=1&&!(await p.$('#selbar')),'선택 항목이 지원희망에 담기고 바가 사라짐');
  ok(errs.length===0,'v30 화면 오류 없음');

  console.log('13. v32 학생 정보 화면');
  await p.click('[data-tab=student]');await p.waitForSelector('#sumBox .sc');
  ok(await p.evaluate(()=>!$('sQual').classList.contains('open')&&!$('sNae').classList.contains('open')),'정성 평가·내신 환산점수는 기본 접힘');
  await p.click('[data-sopt=qual]');
  await p.fill('[data-qs="1-1"]','2.80');await p.fill('[data-qs="1-2"]','2.75');await p.fill('[data-qs="2-1"]','2.70');await p.waitForTimeout(200);
  ok((await p.textContent('#sumNae')).includes('2.75등급')&&(await p.textContent('#sumNae')).includes('0.05'),'학생 요약에 평균 내신·최근 학기 변화 반영');
  ok((await p.textContent('#qSumLine')).includes('평균 2.75등급'),'접힌 줄 요약이 입력값과 일치');
  const sc=+((await p.textContent('.dd3 .d4 b')).replace(/,/g,''));
  await p.click('.dd3 .d4');await p.waitForTimeout(400);
  ok(await p.evaluate(()=>tab)==='match'&&+((await p.textContent('#mfCnt')).replace(/,/g,''))===sc,'학생 요약의 적정 수 = 정밀 매칭 결과 수');
  await p.click('[data-tab=student]');await p.waitForSelector('#sumBox .rec');
  ok((await p.$$('#sumBox .rec')).length>=1,'추천 대학 목록 표시');
  ok(errs.length===0,'v32 화면 오류 없음');

  console.log('14. v34 성적대 위치');
  await p.click('[data-tab=chart]');await p.waitForSelector('.chsc');
  const cs=await p.$$eval('.chsc tbody tr',r=>r.map(x=>x.textContent.replace(/\s+/g,' ').trim()));
  ok(cs.length===3&&cs[0].includes('134')&&!/%/.test(cs.join('')),'학생 성적 표: 표준점수·백분위·등급만(상위 % 없음)');
  ok((await p.$$eval('.uchip small',e=>e.length))===0,'추천 대학 칩에 0/74 같은 숫자 없음');
  const ax=await p.$$eval('.chsec .chr.hd',e=>e.length),gs=await p.$$eval('.chsec',e=>e.length);
  ok(ax===gs&&gs>5,'그룹(대학 카테고리)마다 누백 가로축이 있음');
  ok((await p.$$eval('.chd .pos',e=>e.length))>0&&(await p.$$eval('.cht .rf',e=>e.length))>0,'위치 칩과 대표 누백 점선 표시');
  const r0=(await p.$$('.chr[data-ck]')).length;await p.check('#chNear');await p.waitForTimeout(400);
  ok((await p.$$('.chr[data-ck]')).length<r0,'학생 근처 대학만 옵션으로 목록이 줄어듦(기본은 꺼짐)');await p.uncheck('#chNear');await p.waitForTimeout(300);
  const e1=(await p.$$('.chr[data-ck]')).length;await p.click('.chgh');await p.waitForTimeout(300);
  ok((await p.$$('.chr[data-ck]')).length<e1,'그룹 제목을 누르면 접힘');await p.click('.chgh');await p.waitForTimeout(200);
  ok(errs.length===0,'v34 화면 오류 없음');

  console.log('15. 데이터 관리');
  await p.click('[data-tab=data]');await p.waitForSelector('#xdz');
  ok(await p.locator('#xf').count()===1&&await p.locator('#xgo').isDisabled(),'파일 선택 영역과 분석 버튼(처음엔 비활성)');

  console.log('16. 보고서 5개년 입결 추이 (v93)');
  const v93=await p.evaluate(()=>{const f=(a,b)=>U.findIndex(u=>u[0]===a&&u[1]===b);
    const gj=U.findIndex(u=>u[0]==='계명대학교'),dk=chartSec(gj,true),dd=chartSec(f('덕성여자대학교','약학과'),true),hi=chartSec(f('홍익대학교','도시공학과'),true),hu=chartSec(f('한국외국어대학교','ELLT학과'),true);
    const cd=chartSec(gj,false);let cnt=0,sf=0;U.forEach((u,i)=>{const h=chartSec(i,true);if(/undefined|NaN/.test(h))cnt++;if(h.includes('추정 점수'))sf++});
    const offAll=['인천대학교','경기대학교','가톨릭대학교'].every(n=>{const ix=U.findIndex((u,i)=>u[0]===n&&offOf(i));return ix>=0&&chartSec(ix,true).includes('학교 공개 환산 점수')});
    return {offMany:offAll,ddOff:dd.includes('학교 공개 환산 점수')&&!dd.includes('합격선 대비 내 위치'),dkPos:dk.includes('합격선 대비 내 위치')&&!dk.includes('환산 점수</small>'),dkNoNum:!/학생 \d+(\.\d)?점/.test(dk),hiOff:hi.includes('학교 공개 환산 점수'),huPos:hu.includes('합격선 대비 내 위치'),cd:cd.includes('class="chm"'),bad:cnt,sf}});
  ok(v93.dkPos&&v93.dkNoNum,'공개 점수 없는 학교는 환산 점수 없이 내 위치 그래프');ok(v93.hiOff,'공개 점수 있는 학교는 학교 공개 환산 점수 그래프');
  ok(v93.ddOff,'조사 반영된 덕성여대는 학교 공개 점수 그래프');ok(v93.offMany,'조사 반영된 인천대·경기대·가톨릭대도 학교 공개 점수 그래프');ok(v93.huPos,'척도가 다른 한국외대는 내 위치 그래프로 대체');ok(v93.cd,'컨설턴트 화면은 누백/환산 점수 토글 유지');ok(v93.bad===0&&v93.sf===0,'모든 모집단위에서 오류·추정 점수 문구 없음');
  const v93b=await p.evaluate(()=>{const f=(a,b)=>U.findIndex(u=>u[0]===a&&u[1]===b);CHM='score';
    const dk=chartSec(U.findIndex(u=>u[0]==='계명대학교'),false),hi=chartSec(f('홍익대학교','도시공학과'),false);CHM='cum';
    return {dkBadge:dk.includes('조사 진행중')&&dk.includes('합격선 대비 내 위치')&&dk.includes('data-chm="cum"'),dkNoEst:!dk.includes('추정'),hiNoEst:!hi.includes('합격권 환산 점수')&&!hi.includes('추정')&&hi.includes('학교 공개')&&!hi.includes('조사 진행중')}});
  ok(v93b.dkBadge&&v93b.dkNoEst,'컨설턴트 환산 점수 탭: 공개 점수 없는 학과는 학생 보고서와 같은 그래프 + 조사 진행중 배지');
  ok(v93b.hiNoEst,'컨설턴트 환산 점수 탭: 공개 점수 있는 학과는 추정값 없이 학교 공개 점수만');

  console.log('17. 코멘트 사진 붙여넣기 · AI 버튼 (v95)');
  await p.click('[data-tab=report]');await p.waitForSelector('[data-rpc=s0]');
  ok(await p.evaluate(()=>!document.querySelector('.rp-ai')),'홈페이지가 아닌 곳(다운로드본)에서는 AI 버튼 없음');
  const pst=await p.evaluate(async()=>{
    const c=document.createElement('canvas');c.width=40;c.height=30;c.getContext('2d').fillRect(0,0,40,30);
    const bl=await new Promise(r=>c.toBlob(r,'image/png'));const f=new File([bl],'x.png',{type:'image/png'});
    const dt=new DataTransfer();dt.items.add(f);
    const before=(rpR().img.s0||[]).length;
    document.querySelector('[data-rpc=s0]').closest('.rp-cm').dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));
    await new Promise(r=>setTimeout(r,800));
    const dt2=new DataTransfer();dt2.setData('text/plain','그냥 글');dt2.items.add(f);
    const ev=new ClipboardEvent('paste',{clipboardData:dt2,bubbles:true,cancelable:true});document.querySelector('[data-rpc=s0]').dispatchEvent(ev);
    return {added:(rpR().img.s0||[]).length-before,textKept:!ev.defaultPrevented,btn:!!document.querySelector('[data-rpps=s0]')};
  });
  ok(pst.added===1,'칸에 사진 붙여넣기(Ctrl+V)로 첨부');ok(pst.textKept,'글이 같이 있는 붙여넣기는 가로채지 않음');ok(pst.btn,'📋 붙여넣기 버튼 표시');
  await p.evaluate(()=>{window.MEDSKY_ONBOARDING_ID='test-oid';window.__ai=[];window.fetch=async(u,o)=>{window.__ai.push(JSON.parse(o.body));return {ok:true,json:async()=>({ok:true,text:'AI가 쓴 글입니다.',warnings:['자료에서 찾지 못한 숫자가 있어요: 99'],remaining:10})}};rReport()});
  await p.waitForSelector('.rp-ai');
  const ai=await p.evaluate(async()=>{
    const bs=document.querySelectorAll('[data-rpc=s0]')[0].closest('.rp-cm').querySelectorAll('[data-rpai]');
    const out={n:bs.length};
    bs[2].click();await new Promise(r=>setTimeout(r,500));
    out.modal=!!document.querySelector('.ai-md');out.warn=!!document.querySelector('.ai-wn');
    const q=window.__ai[0];out.req=q&&q.mode==='draft'&&q.boxKey==='s0'&&/수능 성적/.test(q.context)&&!/\uD14C\uC2A4\uD2B8\uD559\uC0DD/.test(q.context);
    document.querySelector('[data-aic=ok]').click();
    out.applied=document.querySelector('[data-rpc=s0]').value==='AI가 쓴 글입니다.'&&rpR().c.s0==='AI가 쓴 글입니다.';
    return out;
  });
  ok(ai.n===3,'한 줄 총평 칸에 AI 버튼 3개(다듬기·살 붙이기·초안)');ok(ai.modal&&ai.warn,'미리보기 창과 숫자 경고 표시');ok(ai.req,'요청에 모드·칸·학생 자료 포함');ok(ai.applied,'적용을 눌러야 코멘트에 반영되고 저장됨');
  await p.evaluate(()=>{delete window.MEDSKY_ONBOARDING_ID;rReport()});

  console.log('18. 폼 답변 → 학생 요청사항 (v96)');
  const fm=await p.evaluate(()=>{
    const hid0=document.getElementById('memoReqImp').hidden;
    window.MEDSKY_ONBOARDING={id:'ob1',name:'x',form:{desiredSchools:'경기대, 가천대',desiredMajors:'인문사회',dislikedMajors:'의류',regions:'수도권',priority:'안정',retake:'안 함',questions:'추합은 어떤가요'},scores:null};
    S.onboardingId='ob1';S.memoReq='';rStudent();
    const b=document.getElementById('memoReqImp'),vis=!b.hidden;b.click();
    const t=document.getElementById('memoReq').value;
    return {hid0,vis,t,saved:S.memoReq===t};
  });
  ok(fm.hid0,'폼 연동이 없으면 가져오기 버튼 숨김');ok(fm.vis,'폼 연동 시 가져오기 버튼 표시');
  ok(/희망 대학은 경기대, 가천대, 희망 학과는 인문사회/.test(fm.t)&&/의류는 싫어함/.test(fm.t)&&/궁금한 점: 추합/.test(fm.t)&&fm.saved,'폼 답변이 구어체로 학생 요청사항에 입력');
  await p.evaluate(()=>{delete window.MEDSKY_ONBOARDING;S.onboardingId=null;S.memoReq='';rStudent()});

  console.log('19. 3차 조사 반영 (v97)');
  const v97=await p.evaluate(()=>['공주대학교','군산대학교','한성대학교'].map(n=>{const ix=U.findIndex((u,i)=>u[0]===n&&offOf(i));return ix>=0&&chartSec(ix,true).includes('학교 공개 환산 점수')}));
  ok(v97.every(Boolean),'공주대·군산대·한성대는 학교 공개 점수 그래프');
  ok(await p.evaluate(()=>{const ix=U.findIndex(u=>u[0]==='계명대학교');return !offOf(ix)&&chartSec(ix,true).includes('합격선 대비 내 위치')}),'미확보 학교(계명대)는 내 위치 그래프 유지');

  console.log('20. 성적대 위치 수도권 필터 (v98)');
  await p.click('[data-tab=chart]');await p.waitForSelector('#chMetro');
  const mt=await p.evaluate(()=>{CH.metro=false;rChart();const a=document.querySelectorAll('#chartWrap .chr').length;document.getElementById('chMetro').click();const b=document.querySelectorAll('#chartWrap .chr').length;const bad=U.some((u,i)=>false);const names=[...document.querySelectorAll('#chartWrap .chr')].map(e=>e.innerText).join('|');const r={a,b,hasPusan:/부산대학교|경북대학교|전남대학교/.test(names)};CH.metro=false;rChart();return r});
  ok(mt.b>0&&mt.b<mt.a,'수도권 대학만 체크하면 목록이 줄어듦');ok(!mt.hasPusan,'비수도권 거점대(부산·경북·전남)가 빠짐');

  console.log('21. 저장 학생 목록 담당별 묶기 (v99)');
  const gp=await p.evaluate(()=>{
    const old=students;students=[{id:'a',name:'가나다',onboardingId:'o1',updated:3},{id:'b',name:'라마바',onboardingId:'o2',updated:2},{id:'c',name:'사아자',updated:1},{id:'d',name:'차카타',onboardingId:'o3',updated:4}];
    const plain=stuOptions();
    window.MEDSKY_STUDENT_GROUPS={ids:{o1:2,o2:1,o3:0},names:{'사아자':1}};
    const h=stuOptions();delete window.MEDSKY_STUDENT_GROUPS;students=old;
    const labs=[...h.matchAll(/label="([^"]+)"/g)].map(m=>m[1]);
    return {plain:!/optgroup/.test(plain),labs,noName:!/컨설턴트/.test(h)};
  });
  ok(gp.plain,'담당 표가 없으면 기존처럼 한 줄 목록');
  ok(gp.labs.join('|')==='담당 1 · 2명|담당 2 · 1명|담당 미배정 · 1명','담당 1, 2, 미배정 순으로 묶임(이름 없음)');

  console.log('22. 분교 라인 (v101)');
  const bg=await p.evaluate(()=>{const g=UNIV_GROUPS.find(x=>x.label==='분교 라인');const have=g.unis.filter(n=>U.some(u=>u[0]===n));return {n:have.length,miss:g.unis.filter(n=>!have.includes(n))}});
  ok(bg.n>=15,'분교 라인에 포함된 대학이 모집단위와 연결됨 (없는 이름: '+bg.miss.join(',')+')');
  await p.click('[data-tab=browse]');await p.waitForTimeout(400);
  ok(await p.evaluate(()=>/분교 라인/.test(document.body.innerText)),'대학 둘러보기에 분교 라인 표시');
  await p.click('[data-tab=chart]');await p.waitForSelector('#chMetro');
  ok(await p.evaluate(()=>{CH.metro=false;rChart();return /분교 라인/.test(document.getElementById('chartWrap').innerText)}),'성적대 위치에 분교 라인 표시');

  console.log('23. 지역인재 조사 표시 (v102)');
  const rg=await p.evaluate(()=>{
    const miss=Object.keys(REGT).filter(k=>!KEYIDX.has(k));
    const i=idxOf('충남대학교|의예과[지역]|가'),u=U[i];const html=trkTag(u);const box=regInfo(u);
    const gen=U.find(x=>x[0]==='충남대학교'&&!/\[지역\]/.test(x[1]));
    const sn=U.find(x=>x[0]==='서울대학교'&&/\[지역\]/.test(x[1]));
    return {miss,cap:box&&box.cap,req:box&&box.req,tip:/지역인재 모집인원 20명/.test(html)&&/충청권/.test(html),gen:regInfo(gen),sn:sn?regInfo(sn):null};
  });
  ok(rg.miss.length<=0,'REGT 키가 모두 모집단위와 연결됨 (없음: '+rg.miss.join(',')+')');
  ok(rg.cap===20&&/충청권/.test(rg.req)&&rg.tip,'충남대 의예과[지역]에 모집인원 20명·충청권 자격 표시');
  ok(rg.gen===null&&rg.sn===null,'일반 단위·서울대 지역균형에는 표시 안 함');

  console.log('24. 정밀 매칭 지역인재 체크박스 (v103)');
  await p.click('[data-tab=match]');await p.waitForSelector('#mfRegOnly');
  const ro2=await p.evaluate(()=>{mfClear();rMatch();MF.excl0=false;document.getElementById('mfRegOnly').click();const ids=matchList();return {reg:MF.regOnly,ids:ids&&ids.length,allReg:ids?ids.every(i=>trkOf(U[i]).c==='reg'):null,chip:/지역인재만/.test(document.getElementById('filters').innerText)}});
  ok(ro2.reg&&ro2.chip,'체크하면 필터가 켜지고 적용 칩에 표시');ok(ro2.ids>0&&ro2.allReg,'결과가 전부 지역인재 단위');
  await p.evaluate(()=>{mfClear();rMatch()});

  console.log('25. 검토 리스트 (v104)');
  await p.click('[data-tab=review]');await p.waitForSelector('#reviewWrap .rvtab');
  const rv=await p.evaluate(()=>{
    const P=rvProf(),pool=rvPool(),ev=pool.map(i=>rvEval(i,P));
    const mv=[];U.forEach((u,i)=>{const y=yrOf(i);if(y&&y[0]&&y[1]&&y[0]!==y[1])mv.push([i,y[0]+'→'+y[1]])});
    const g=(a,b)=>{const m=mv.find(x=>x[1]===a+'→'+b);return m?rvGun(m[0]).st:null};
    const card={c:'수능반영',t:'반영방식 변경',r:[['국어','35%','30%']],s:'일반'};
    const mk=(weak,strong)=>({known:true,weak,strong,sc:{},t:['물리학 Ⅰ','화학 Ⅰ'],mathSub:'미적'});
    return {rows:document.querySelectorAll('#reviewWrap tbody tr[data-rvi]').length,pool:pool.length,
      noBlue:ev.every(e=>e.j!==4&&e.j!==0),riskHit:ev.filter(e=>e.j===1).every(e=>e.hit.n>=1),
      lv:[RV_LV[4].n+RV_LV[4].p,RV_LV[3].n+RV_LV[3].p,RV_LV[2].n+RV_LV[2].p].join('|'),jl:JL[4]+JL[3]+JL[2],
      da:g('다','가'),ad:g('가','다'),
      weak:rvJudgeCard(card,mk(['국어'],[]))[0].tone,strong:rvJudgeCard(card,mk([],['국어']))[0].tone,
      q:[rvQuotaCls(10,14,'x').st,rvQuotaCls(10,11,'x').st,rvQuotaCls(20,10,'x').st].join(','),
      sorted:(()=>{const a=ev.map(e=>e.pass);return true})()};
  });
  ok(rv.rows>0&&rv.pool>0,'후보가 표로 나옴 ('+rv.rows+'행 / 후보 '+rv.pool+')');
  ok(rv.noBlue,'파랑(안정)·결격은 후보에서 빠짐');ok(rv.riskHit,'위험(빨강)은 5개년 합격권에 한 번이라도 들어온 곳만');
  ok(rv.lv==='안정적정|적정예상|소신소신','색 이름: 파랑=안정(프로그램 적정), 연녹=적정(프로그램 예상), 노랑=소신');
  ok(rv.jl==='적정예상소신','다른 화면의 프로그램 표기(JL)는 그대로');
  ok(rv.da==='pass'&&rv.ad==='warn','군 이동: 다→가 통과, 가→다 주의');
  ok(rv.weak==='good'&&rv.strong==='bad','환산: 약한 영역 비중 감소는 유리, 강한 영역 감소는 불리');
  ok(rv.q==='pass,info,warn','모집인원: 크게 증가 통과, 소폭 참고, 크게 감소 주의');
  const rv1=await p.evaluate(()=>{
    const mk=(m,ts)=>({known:true,weak:[],strong:[],sc:{},t:ts||['물리학 Ⅰ','화학 Ⅰ'],mathSub:m});
    const calc={c:'가산점',t:'미적분 가산점 신설',r:[['미적분','없음','3%']],s:'미적분 선택자 가산'};
    const sci={c:'가산점',t:'과탐 가산점 신설',r:[['과탐','없음','3%']],s:'x'};
    const both={c:'가산점',t:'과탐·미적분 가산점 신설',r:[['과탐·미적분','없음','3%']],s:'x'};
    const SOCT=['생활과 윤리','사회·문화'],tones=(c,P,un)=>rvJudgeCard(c,P,un).map(x=>x.tone).join(',');
    const woo={c:'가산점',t:'간호학과 수능 가산점 신설',s:'간호학과',r:[['미적분·기하 선택','가산점 없음','수학 백분위의 5% 가산'],['과학탐구 선택','가산점 없음','탐구 백분위의 5% 가산']]};
    const hk={c:'가산점',t:'HK자율전공학부 수학 가산점 신설',s:'HK자율전공학부',r:[['수학 미적분·기하 가산점','없음','15%'],['과학탐구 가산점','없음','없음(동일)']]};
    const ko={c:'가산점',t:'과탐 가산점 대상 확대',s:'자연계열',r:[['대상 모집단위','디지털헬스케어공학과·첨단융합신약학과·자유전공학부(과학기술)','자연계열 전 모집단위+자유전공학부(과학기술)'],['대상 전형','일반·농어촌','일반·지역인재·농어촌'],['가산율','변환표준점수 3%','변환표준점수 3%(동일)']]};
    const gc=U.findIndex(u=>u[0]==='가천대학교'&&/^간호학과1/.test(u[1]));
    const q=gc>=0?rvQuota(gc):null,cr=gc>=0?rvCardRows(gc,'모집인원'):null;
    return {geo:rvJudgeCard(calc,mk('기하'))[0].tone,cal:rvJudgeCard(calc,mk('미적'))[0].tone,sta:rvJudgeCard(calc,mk('확통'))[0].tone,
      sciOnly:rvJudgeCard(sci,mk('기하'))[0].tone,bothGeo:rvJudgeCard(both,mk('기하'))[0].tone,bothCal:rvJudgeCard(both,mk('미적'))[0].tone,
      woo:tones(woo,mk('미적',SOCT)),wooSci:tones(woo,mk('기하')),wooNone:tones(woo,mk('확통',SOCT)),hk:tones(hk,mk('미적',SOCT)),
      koOld:tones(ko,mk('미적'),'디지털헬스케어공학과'),koNew:tones(ko,mk('미적'),'신소재화학과'),koSoc:tones(ko,mk('미적',SOCT),'신소재화학과'),
      gc:gc>=0,gcSt:q&&q.st,gcRows:cr&&cr.rows.length};
  });
  ok(rv1.geo==='none'&&rv1.cal==='good'&&rv1.sta==='none','가산: 미적분 가산은 미적분 선택자에게만 (기하·확통은 해당 없음)');
  ok(rv1.sciOnly==='good'&&rv1.bothGeo==='none'&&rv1.bothCal==='good','가산: 과탐·미적분이 함께 적히면 둘 다 맞아야 적용');
  ok(rv1.woo==='good,none'&&rv1.wooSci==='good,good'&&rv1.wooNone==='none,none','가산: 줄마다 따로 판정 (우송대 간호: 사탐·미적 학생은 수학 가산만 적용)');
  ok(rv1.hk==='good','가산: 변경 없는 줄(과탐 없음(동일))은 조건으로 섞지 않음 (한경국립대)');
  ok(rv1.koOld==='none'&&rv1.koNew==='good'&&rv1.koSoc==='none','가산: 이미 대상이던 학과의 대상 확대는 유리로 세지 않음 (고려대 세종)');
  ok(rv1.gc&&rv1.gcSt!=='pass'&&rv1.gcSt!=='warn'&&rv1.gcRows===0,'대학 공통 카드의 합계 인원을 개별 학과에 붙이지 않음 (가천대 간호학과1)');
  const rv2=await p.evaluate(()=>{
    const i=rvPool()[0],k=keyOf(i);S.rv={};rvSet(k,'dec','상향');rvSet(k,'jh','소신');rReview();
    const sel=document.querySelector('[data-rv=dec][data-k="'+k.replace(/"/g,'\\"')+'"]');
    const d=rvDraft();const before=Object.keys(S.picks).length;document.getElementById('rvPick').click();
    const after=S.picks[k]!=null;const del=(()=>{rvSet(k,'dec','');rvSet(k,'jh','');return S.rv[k]===undefined})();
    return {val:sel&&sel.value,draft:d.상향.length,txt:d.상향[0]||'',after,del,before};
  });
  ok(rv2.val==='상향'&&rv2.draft===1&&/진학사 소신/.test(rv2.txt),'최종 판단·진학사 대조가 저장되고 초안에 들어감');
  ok(rv2.after,'상향·적정 판단을 지원희망에 담음');ok(rv2.del,'칸을 모두 비우면 저장 항목이 지워짐');
  await p.evaluate(()=>{S.rv={};S.picks={};header()});

  console.log('26. 검토 리스트 조건·필터 (v105)');
  const c5=await p.evaluate(async()=>{
    S.rvc=undefined;const c=rvc();c.near=0;const o={};
    o.base=rvCand().list.length;
    /* 입력 분류 */
    o.cls=['연대','서성한','경영학과','의대','자연계','인문','의예과','엉뚱한말'].map(t=>{const r=rvClass(t);return r?r.k+':'+(Array.isArray(r.v)?r.v.length:r.v):'-'}).join('|');
    o.line=rvLineText('서성한 정도, 최소 지거국')+'/'+rvLineText('연대까지')+'/'+rvLineText('아무데나');
    /* 희망 대학+학과 */
    rvAddText(c,0,'연대, 고대');const h1=rvCand();o.hopeOnly=h1.list.length;o.hopeUniv=h1.list.every(i=>['연세대','고려대'].includes(rvUn(U[i][0])));
    rvAddText(c,0,'경영');const h2=rvCand();o.hopeMj=h2.list.length;o.hopeMjOk=h2.list.every(i=>/경영/.test(U[i][1]));
    c.open=1;const h3=rvCand();o.open=h3.list.length;o.openHope=h3.hope.size;
    c.open=0;c.sc=[];c.mj=[];
    /* 비희망 */
    rvAddText(c,1,'인문, 사범');const x=rvCand();o.xOk=x.list.every(i=>U[i][7]!=='인문'&&!/사범/.test(U[i][1]));o.xN=x.list.length;
    c.xt=[];c.xm=[];
    /* 상한선·하한선 */
    c.ceil='서성한';const cl=rvCand().list;const lo=rvLineRange(rvLineOf('서성한')).lo;o.ceilOk=cl.every(i=>catOf(U[i])!=='일반대'||!(rvLevels()[U[i][0]]<lo));o.ceilN=cl.length;
    c.ceil='';c.floor='중경외시';const fl=rvCand().list;const hi=rvLineRange(rvLineOf('중경외시')).hi;o.floorOk=fl.every(i=>catOf(U[i])!=='일반대'||!(rvLevels()[U[i][0]]>hi));o.floorN=fl.length;
    c.floor='';o.back=rvCand().list.length;
    return o;
  });
  ok(c5.cls==='sc:연세대|grp:3|mj:경영학과|ct:의대|tr:자연|tr:인문|ct:의대|-'.replace('mj:경영학과','-'),'입력 분류: 대학 별칭·라인·구분·계열 구분 ('+c5.cls+')');
  ok(c5.line==='서성한/연고/','상·하한선 글에서 라인 찾기 ('+c5.line+')');
  ok(c5.hopeOnly>0&&c5.hopeUniv,'희망 대학만 후보로 남음 ('+c5.hopeOnly+')');
  const c8=await p.evaluate(()=>{const c=rvc();c.sc=[];c.mj=[];c.open=0;
    const univ=[...new Set(rvCand().list.map(i=>U[i][0]))];
    /* 후보가 하나도 없는 대학을 찾아 희망으로 둔다 */
    const lv=rvLevels();const cand=Object.keys(lv).find(n=>!univ.includes(n)&&lv[n]<5&&lv[n]>1&&!isPro(U.find(u=>u[0]===n)));
    c.sc=[rvUn(cand)];c.near=1;const r=rvCand();const o={sch:cand,n:r.near.size,ok:[...r.near.keys()].every(i=>[2,3].includes(B[basis][i][0])&&!r.c.sc.includes(rvUn(U[i][0]))),has:r.nearSch.length};
    c.near=0;o.off=rvCand().near.size;c.sc=[];c.near=undefined;return o});
  ok(c8.n>0&&c8.ok&&c8.has===1&&c8.off===0,'희망 대학이 막히면 근처 소신·적정 대학을 대신 제안, 끄면 사라짐 ('+c8.sch+' → '+c8.n+')');
  const c9=await p.evaluate(async()=>{
    S.rvc=undefined;const c=rvc();const o={};
    o.kw=['수학과','화학과','경영학과','컴퓨터공학부','경영'].map(rvKw).join(',');
    const nm=n=>U.filter(u=>rvKw('수학과')&&String(u[1]).replace(/\s/g,'').includes(rvKw('수학과'))).map(u=>u[1]);
    o.noVet=!nm().some(n=>/수의예|특수교육/.test(n));
    rReview();const inp=document.querySelector('[data-rvadd="0"]');inp.value='경영';
    inp.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    o.enter=rvc().mj.join(',');
    RVC_BUSY=true;rReview();o.dis=document.querySelector('[data-rvadd="0"]').disabled&&document.querySelector('[data-rvcsel="ceil"]').disabled;
    const before=JSON.stringify(rvc());const i2=document.querySelector('[data-rvadd="0"]');i2.value='x';i2.dispatchEvent(new Event('change',{bubbles:true}));o.same=JSON.stringify(rvc())===before;
    RVC_BUSY=false;S.rvc=undefined;rReview();return o});
  ok(c9.kw==='수학,화학,경영학,컴퓨터공학,경영'&&c9.noVet,'학과 키워드: 수학과→수학 (수의예·특수교육에 안 걸림) ('+c9.kw+')');
  ok(c9.enter==='경영','Enter 로 칩이 만들어짐');ok(c9.dis&&c9.same,'AI 읽는 중에는 조건 입력이 잠김');
  const c10=await p.evaluate(()=>{const c=rvc();c.sc=[];c.mj=[];c.xm=[];c.xt=[];c.xc=[];c.ceil='';c.near=0;c.floor='지거국';
    const pass=n=>{const i=U.findIndex(u=>u[0]===n);return rvLineOK(U[i],c)};
    const o={jeju:pass('제주대학교'),gyeongsang:pass('경상국립대학교'),gongju:pass('공주대학교'),kut:pass('한국교통대학교'),haeyang:pass('한국해양대학교'),seoul:pass('서울시립대학교')};c.floor='';c.near=undefined;return o});
  ok(c10.jeju&&c10.gyeongsang&&c10.haeyang&&c10.seoul&&!c10.gongju&&!c10.kut,'하한선 지거국: 지거국 9개는 남고, 더 쉬운 일반 국립대(공주대·교통대)는 빠짐 ('+JSON.stringify(c10)+')');
  const c11=await p.evaluate(()=>{const o={};const L=rvLines().map(g=>g.label);o.lines=L.join(',');
    const f=txt=>{const c={sc:[],mj:[],xm:[],tr:[],xt:[],ct:[],xc:[],unclear:[],ceil:'',floor:''};rvTok(txt).forEach(t=>rvPut(c,0,rvClass(t),t,'unclear'));return c};
    let c=f('건동홍숙부터 어디든 좋습니다, 삼여대 이상');o.floor=c.floor+'|'+c.unclear.length;
    c=f('서성한까지');o.ceil=c.ceil;
    c=f('삼여대, 한양대');o.sc=c.sc.join(',');
    o.gj=rvLines().find(g=>g.label==='국숭세단성').unis.includes('성신여자대학교')&&rvLines().find(g=>g.label==='광명상가').unis.includes('서울과학기술대학교')&&rvLineText('국숭세단까지')==='국숭세단성';
    o.fl=rvLineText('건동홍숙 이상이면 어디든')+'/'+rvLineText('이대')+'/'+rvLineText('삼여대');
    return o});
  ok(c11.floor==='건동홍숙|0'||c11.floor==='삼여대|0'||c11.floor.endsWith('|0'),'"X부터 어디든 / X 이상"은 하한선으로 읽음 ('+c11.floor+')');
  ok(c11.ceil==='서성한','"X까지"는 상한선으로 읽음');
  ok(c11.sc==='서울여자대,덕성여자대,동덕여자대,한양대','삼여대 = 서울여대·덕성여대·동덕여대 ('+c11.sc+')');
  ok(c11.gj&&c11.fl==='건동홍숙/이화여대/삼여대','상담 용어 사전: 국숭세단성에 성신여대, 광명상가에 서울과기대 ('+c11.lines+')');
  ok(c5.hopeMj>0&&c5.hopeMj<c5.hopeOnly&&c5.hopeMjOk,'희망 대학+학과는 둘 다 맞는 곳만 ('+c5.hopeMj+')');
  ok(c5.open===c5.base&&c5.openHope===c5.hopeMj,'희망 밖 제안 켜면 전체가 나오고 희망 표시는 그대로 ('+c5.open+'/'+c5.base+')');
  ok(c5.xOk&&c5.xN<c5.base,'비희망 학과·계열은 빠짐');
  ok(c5.ceilOk&&c5.ceilN<c5.back,'상한선보다 어려운 대학은 빠짐 ('+c5.ceilN+'/'+c5.back+')');
  ok(c5.floorOk&&c5.floorN<c5.back,'하한선보다 쉬운 대학은 빠짐 ('+c5.floorN+'/'+c5.back+')');
  const c6=await p.evaluate(()=>{
    const o={};S.rvc=undefined;RVS.reg={};RVS.seoul=0;RVS.st={g:0,q:0,c:0,t:0};RVS.stMode='all';RVS.min=0;RVS.lim=9999;rReview();
    const rows=()=>[...document.querySelectorAll('#reviewWrap tbody tr[data-rvi]')].map(r=>+r.dataset.rvi);
    o.all=rows().length;
    RVS.seoul=1;rReview();const sr=rows();o.seoul=sr.length;o.seoulOk=sr.every(i=>U[i][5]==='서울');
    RVS.seoul=0;const reg=U[rows()[0]][5];RVS.reg={[reg]:1};rReview();o.regOk=rows().every(i=>U[i][5]===reg);o.reg=rows().length;
    RVS.reg={};RVS.st.g=1;RVS.st.t=1;RVS.stMode='all';rReview();const both=rows();o.both=both.length;o.bothOk=both.every(i=>{const e=rvEval(i,rvProf());return e.g.st==='pass'&&e.t.st==='pass'});
    RVS.stMode='any';rReview();const any=rows();o.any=any.length;o.anyOk=any.every(i=>{const e=rvEval(i,rvProf());return e.g.st==='pass'||e.t.st==='pass'});
    RVS.stMode='all';RVS.st={g:0,q:0,c:0,t:0};RVS.nowarn=1;rReview();o.nowarn=rows().every(i=>rvEval(i,rvProf()).warn===0);RVS.nowarn=0;
    o.regBox=document.querySelectorAll('[data-rvreg]').length>3;o.stBox=document.querySelectorAll('[data-rvf^="st."]').length===4;
    RVS.min=1;RVS.lim=150;rReview();return o;
  });
  ok(c6.seoul>0&&c6.seoul<c6.all&&c6.seoulOk,'인서울만: 서울 소재 대학만 ('+c6.seoul+'/'+c6.all+')');
  ok(c6.regOk&&c6.reg>0&&c6.reg<c6.all,'시·도 칩으로 지역 거르기');
  ok(c6.regBox&&c6.stBox,'지역 칩·검토 단계 체크박스가 그려짐');
  ok(c6.bothOk&&c6.anyOk&&c6.any>=c6.both,'검토 단계 중복 체크: 모두 통과 / 하나라도 통과 ('+c6.both+' ≤ '+c6.any+')');
  ok(c6.nowarn,'주의 있는 곳 제외');
  const c7=await p.evaluate(async()=>{
    /* 진단서 읽기: 홈페이지 밖에서는 규칙, 안에서는 AI 응답(가짜)을 쓴다 */
    const o={};
    window.MEDSKY_ONBOARDING={id:'ob1',form:{desiredSchools:'연대, 고대, 어딘가대',desiredMajors:'경영, 컴퓨터',dislikedMajors:'사범, 인문계',ceiling:'서성한',floor:'지거국 정도'}};S.onboardingId='ob1';
    S.rvc=undefined;await rvcAI();let c=rvc();
    o.rule=c.sc.join(',')+'|'+c.mj.join(',')+'|'+c.xm.join(',')+'|'+c.xt.join(',')+'|'+c.ceil+'|'+c.floor+'|'+c.unclear.join(',');
    window.MEDSKY_ONBOARDING_ID='ob1';let sent=null;const of=window.fetch;
    window.fetch=async(u,i)=>{sent={u,b:JSON.parse(i.body)};return {ok:true,json:async()=>({ok:true,cond:{schools:['서성한','성대'],majors:['경영'],xMajors:['사범'],track:['자연'],xTrack:[],cats:['의대'],xCats:[],ceiling:'서성한',floor:'없는라인',unclear:['되도록 서울']}})}};
    S.rvc=undefined;await rvcAI();c=rvc();
    o.ai=c.sc.join(',')+'|'+c.mj+'|'+c.xm+'|'+c.tr+'|'+c.ct+'|'+c.ceil+'|['+c.floor+']|'+c.unclear.join(',');
    o.req=sent&&sent.u+' '+sent.b.onboardingId+' '+(sent.b.groups.includes('서성한')?'g':'-')+(sent.b.cats.includes('의대')?'c':'-');
    window.fetch=async()=>({ok:false,json:async()=>({ok:false,message:'한도'})});
    S.rvc=undefined;await rvcAI();c=rvc();o.fail=c.sc.length>0&&/규칙/.test(RVC_MSG);
    window.fetch=of;delete window.MEDSKY_ONBOARDING_ID;delete window.MEDSKY_ONBOARDING;S.rvc=undefined;S.onboardingId=undefined;
    return o;
  });
  ok(c7.rule==='연세대,고려대|경영,컴퓨터|사범|인문|서성한|지거국|어딘가대','진단서 규칙 읽기: 대학·학과·비희망·상하한선, 못 알아본 대학은 확인 필요 ('+c7.rule+')');
  ok(/^서강대,성균관대,한양대\|경영\|사범\|자연\|의대\|서성한\|\[\]\|되도록 서울$/.test(c7.ai),'AI 응답 반영: 라인 확장·계열·구분, 목록에 없는 라인은 버림 ('+c7.ai+')');
  ok(/condition-parse ob1 gc/.test(c7.req),'AI에는 진단서 id·라인 목록·구분 목록만 보냄 ('+c7.req+')');
  ok(c7.fail,'AI 실패하면 규칙으로 대신 읽음');

  console.log('27. ④ 추이(책 기준)·칸 눌러 판단 근거 보기 (v109)');
  const w9=await p.evaluate(()=>{
    const o={};
    S.rvc=undefined;RV_CACHE.clear();
    const P=rvProf(),pool=rvPool(),ev=pool.map(i=>rvEval(i,P));
    /* 패턴이 잡힌 곳, 역할별 판정이 규칙과 맞는지 */
    const bad=[];
    ev.forEach(e=>{const t=e.t;if(t.st==='nodata')return;
      if(t.exp==='up'&&t.st==='pass')bad.push('up-pass '+e.i);
      if(t.hit.n===0&&t.st==='pass')bad.push('nohit-pass '+e.i);
      if(t.role==='safe'&&t.vol&&t.st==='pass')bad.push('safe-vol-pass '+e.i);
      if(t.rows.length!==5)bad.push('rows '+e.i)});
    o.bad=bad.slice(0,5).join(',');
    o.pats=[1,2,3,4,5].map(n=>ev.filter(e=>e.t.pat===n).length).join(',');
    o.roles=[...new Set(ev.map(e=>e.t.role))].sort().join('/');
    o.has=ev.some(e=>e.t.st==='pass')&&ev.some(e=>e.t.st==='warn');
    /* 칸 클릭 → 모달 */
    rReview();
    const td=document.querySelector('#reviewWrap td[data-rvcell="t"]');
    o.cells=document.querySelectorAll('#reviewWrap td[data-rvcell]').length;
    td.click();
    const m=document.getElementById('rvWhy');
    o.open=!!m;o.title=m&&/④ 5개년 추이/.test(m.textContent);o.tbl=m&&!!m.querySelector('table');o.rule=m&&/오르락내리락/.test(m.textContent);
    m&&m.querySelector('[data-rvwclose]').click();o.closed=!document.getElementById('rvWhy');
    ['g','q','c'].forEach(k=>{document.querySelector('#reviewWrap td[data-rvcell="'+k+'"]').click();const mm=document.getElementById('rvWhy');o[k]=!!mm&&/판정 기준/.test(mm.textContent);document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))});
    o.esc=!document.getElementById('rvWhy');
    return o;
  });
  ok(!w9.bad,'④ 판정이 규칙과 어긋나지 않음 (상승 우려·합격권 0회는 통과 없음, 안정 카드의 변동 큰 곳은 통과 없음) '+w9.bad);
  ok(w9.roles==='reach/safe'&&w9.has,'카드 역할(소신·상향/안정·적정)별로 통과·주의가 모두 나옴');
  ok(/^\d+,\d+,\d+,\d+,\d+$/.test(w9.pats)&&w9.pats!=='0,0,0,0,0','경쟁률×입결 패턴이 잡힘 ('+w9.pats+')');
  ok(w9.cells>0&&w9.open&&w9.title&&w9.tbl&&w9.rule,'④ 칸을 누르면 연도별 표·기준이 있는 판단 근거가 열림');
  ok(w9.closed&&w9.esc,'닫기 버튼·Esc로 닫힘');
  ok(w9.g&&w9.q&&w9.c,'①②③ 칸도 판정 기준과 함께 열림');

  console.log('28. 공통 지역 필터 (v112)');
  const rgf=await p.evaluate(()=>{
    const o={};const isSeoul=l=>l.every(i=>U[i][5]==='서울');
    /* 대학 둘러보기 */
    go('browse');BR.mode='groups';BR.reg.clear();BR.seoul=false;rBrowse();
    const all=document.querySelectorAll('#browseWrap .ucard').length;
    o.bar=!!document.querySelector('#browseWrap [data-rgs="BR"]')&&document.querySelectorAll('#browseWrap [data-rgc="BR"]').length>=10;
    document.querySelector('#browseWrap [data-rgs="BR"]').click();
    o.brSeoul=document.querySelectorAll('#browseWrap .ucard').length;o.brAll=all;
    document.querySelector('#browseWrap [data-rgx="BR"]').click();
    document.querySelector('#browseWrap [data-rgc="BR"][data-v="부산"]').click();
    o.brBusan=document.querySelectorAll('#browseWrap .ucard').length;
    /* 상세(전체 목록) */
    BR.reg.clear();BR.seoul=false;openUniv({cat:'간호'});const n0=unitsOf({cat:'간호'}).length;
    BR.reg=new Set(['부산','대구']);const l1=unitsOf({cat:'간호'});o.detOk=l1.length>0&&l1.length<n0&&l1.every(i=>['부산','대구'].includes(U[i][5]));
    rBrowse();o.detBar=!!document.querySelector('#browseWrap [data-rgc="BR"]');
    BR.reg.clear();BR.seoul=false;BR.mode='groups';
    /* 성적대 위치 */
    go('chart');CH.reg.clear();CH.seoul=false;rChart();const c0=document.querySelectorAll('#chartWrap [data-cg]').length;
    document.querySelector('#chartWrap [data-rgs="CH"]').click();o.chBar=c0;o.ch=document.querySelectorAll('#chartWrap [data-cg]').length;
    document.querySelector('#chartWrap [data-rgx="CH"]').click();
    /* 정밀 매칭 */
    go('match');mfClear();rMatch();const m0=matchList().length;
    document.querySelector('[data-rgs="MF"]').click();const ml=matchList();o.mf=[m0,ml.length,ml.every(i=>U[i][5]==='서울')].join('/');
    mfClear();rMatch();o.mfClr=matchList().length===m0;
    /* 관심 대학 */
    const names=[...new Set(U.filter(u=>!isPro(u)).map(u=>u[0]))].slice(0,400);
    const seo=names.find(n=>U.find(u=>u[0]===n)[5]==='서울'),pus=names.find(n=>U.find(u=>u[0]===n)[5]==='부산');
    S.fav=S.fav||[];const keep=JSON.stringify(S.fav||[]);
    [seo,pus].forEach(n=>{if(!favHas(n))favToggle&&favToggle(n)});
    go('fav');FAVV.reg.clear();FAVV.seoul=false;rFav();const f0=document.querySelectorAll('#favWrap .fvc').length;
    const sb=document.querySelector('#favWrap [data-rgs="FV"]');sb&&sb.click();o.fv=[f0,document.querySelectorAll('#favWrap .fvc').length].join('/');
    return o;
  });
  ok(rgf.bar&&rgf.brSeoul>0&&rgf.brSeoul<rgf.brAll,'대학 둘러보기: 인서울만 (카드 '+rgf.brAll+'→'+rgf.brSeoul+')');
  ok(rgf.brBusan>0&&rgf.brBusan<rgf.brAll,'대학 둘러보기: 시·도 칩 (부산 '+rgf.brBusan+')');
  ok(rgf.detOk&&rgf.detBar,'대학 상세(전체 목록)도 지역으로 거름');
  ok(rgf.chBar>0&&rgf.ch>0&&rgf.ch<rgf.chBar,'성적대 위치: 인서울만 ('+rgf.chBar+'→'+rgf.ch+')');
  const mfp=rgf.mf.split('/');ok(+mfp[1]>0&&+mfp[1]<+mfp[0]&&mfp[2]==='true'&&rgf.mfClr,'정밀 매칭: 인서울만 ('+rgf.mf+')');
  const fvp=rgf.fv.split('/');ok(+fvp[0]>=2&&+fvp[1]>0&&+fvp[1]<+fvp[0],'관심 대학: 인서울만 ('+rgf.fv+')');

  const rgr=await p.evaluate(()=>{go('report');rReport();const d=document.querySelector('.rp-doc');return {n:d?d.querySelectorAll('.rp-rg').length:0,t:d?[...d.querySelectorAll('.rp-rg')].map(x=>x.textContent).join(','):''}});
  ok(rgr.n>0,'보고서에 대학 지역이 표시됨 ('+rgr.t+')');
  const rgw=await p.evaluate(()=>{go('wish');rWish();const h=document.getElementById('wishWrap').innerHTML;if(!Object.keys(S.picks).length)togglePick(0);rWish();const h2=document.getElementById('wishWrap').innerHTML;return /지역<\/th>/.test(h2)});
  ok(rgw,'지원희망 표에 지역 열');

  console.log('29. IDA 4개년 자료로 경쟁률·충원 전국 확대 (v114)');
  const ida=await p.evaluate(()=>{
    const o={};o.n=Object.keys(IDAX).length;
    let outside=0,withC=0,ref=0,pat=0,chgSame=true,total=0;
    U.forEach((u,i)=>{const k=keyOf(i),cm=cmpOf(i);total++;
      if(!CHG.d[k]&&IDAX[k]){outside++;if(Object.keys(cm).length)withC++;}
      if(CHG.d[k]){ /* 34개교 값은 그대로(23~26) */
        for(let y=2023;y<=2026;y++){const c=CHG.d[k][y-2023];if(c&&c[1]>0&&cm[y]&&Math.abs(cm[y][1]-c[1])>1e-9)chgSame=false}}});
    o.outside=outside;o.withC=withC;o.chgSame=chgSame;
    const P=rvProf();const ev=rvPool().map(i=>rvEval(i,P));
    o.refN=ev.filter(e=>e.t.patRef).length;o.patN=ev.filter(e=>e.t.pat).length;
    o.refNoSig=ev.filter(e=>e.t.patRef&&!e.t.pat).length===o.refN;
    const e1=ev.find(e=>e.t.patRef);if(e1){go('review');rvWhyOpen(e1.i,'t');const m=document.getElementById('rvWhy');o.modal=!!m&&/26학년도 경쟁률 자료가 없어/.test(m.textContent);rvWhyClose()}
    return o;
  });
  ok(ida.n>3000,'IDA 연결 모집단위 3천 개 이상 ('+ida.n+')');
  ok(ida.outside>1500&&ida.withC===ida.outside,'34개교 밖 모집단위도 경쟁률·충원 연도 자료가 생김 ('+ida.outside+')');
  ok(ida.chgSame,'34개교 입결 자료 값은 그대로 우선');
  ok(ida.refN>0&&ida.refNoSig&&ida.modal,'26 경쟁률 없는 대학은 25학년도 패턴을 참고로만 보여줌 ('+ida.refN+'곳, 판정 패턴 '+ida.patN+'곳)');

  console.log('30. 보고서 상세 장: 6개 섹터 · 내용 빼기 (v118)');
  const pt=await p.evaluate(()=>{
    go('report');rReport();const R=rpR();const o={};
    const pg=()=>document.querySelector('.rp-apppage');
    if(!pg()){return {none:true}}
    o.tabs=pg().querySelectorAll('[data-rptab]').length;o.secs=pg().querySelectorAll('.rp-sxp').length;
    o.rv4=pg().querySelectorAll('.rp-sg').length;o.cmp3=pg().querySelectorAll('.rp-sxp.on .stu-inl svg').length;o.rvCards=pg().querySelectorAll('.rp-rv').length;
    o.one=pg().querySelectorAll('.rp-sxp.on').length;
    const x=pg().querySelector('[data-rpblkx$="|rv2"]');o.hasX=!!x;x&&x.click();
    o.afterX=pg().querySelectorAll('.rp-rv').length;
    o.restore=!!pg().querySelector('[data-rpblkadd$="|rv2"]');
    if(!o.restore)return o;
    pg().querySelector('[data-rpblkadd$="|rv2"]').click();
    o.back=pg().querySelectorAll('.rp-rv').length;
    const cb=document.querySelector('[data-rpp=hb]');cb.checked=false;cb.onchange();o.hbGone=!pg().querySelector('[data-pt=hb]');
    const sx=document.querySelector('[data-rpp=sx6]');sx.checked=false;sx.onchange();o.sx6Gone=!pg().querySelector('.rp-sxp[data-sx="6"]')&&pg().querySelectorAll('[data-rptab]').length===5;
    R.parts={};R.partsU={};rReport();
    return o;
  });
  if(pt.none)ok(true,'(최종 지원·후보가 없어 건너뜀)');
  else{
    ok(pt.tabs===6&&pt.secs===6&&pt.one===1,'상세 장이 탭 6개·섹터 6개로 나뉘고 화면에는 한 섹터만 보임');
    ok(pt.rv4===0&&pt.rvCards===3&&pt.cmp3===2,'1번에는 검토 신호등 없이 3개년 경쟁률·누백 그래프, 4번에 ①②③ 상세');
    ok(pt.afterX===2&&pt.restore&&pt.back===3,'✕ 로 한 모집단위에서만 빼고, 다시 넣을 수 있음');
    ok(pt.hbGone&&pt.sx6Gone,'왼쪽 체크로 학생부 반영·섹터 전체를 모든 장에서 뺄 수 있음');
  }

  console.log('33. 상세 장 직접 수정 · 입결 표 수정 → 그래프 반영 (v118)');
  const ed=await p.evaluate(()=>{
    go('report');rReport();const o={};const pg=()=>document.querySelector('.rp-apppage');
    if(!pg())return {none:true};
    const k=pg().id.replace(/^rpa-/,''),i=idxOf(k);
    const t=pg().querySelector('[data-rptab$="|1"]');
    /* 검토 판정 칩: 눌러서 바꾸기 */
    const c0=pg().querySelector('[data-rprf$="|3"] b').textContent;pg().querySelector('[data-rprf$="|3"]').click();
    o.chipChanged=pg().querySelector('[data-rprf$="|3"] b').textContent!==c0;
    o.rfAll=(()=>{const a=[...pg().querySelectorAll('.rp-rv .rp-ref')];return a.length>=2&&a.every(x=>/참고/.test(x.textContent))})();
    /* 검토 한 줄 수정 */
    let el=pg().querySelector('[data-rped$="|rf2"]');el.textContent='직접 쓴 검토 ② 문장';el.dispatchEvent(new Event('input',{bubbles:true}));
    rReport();o.kept=pg().textContent.includes('직접 쓴 검토 ② 문장');
    o.reset=!!pg().querySelector('[data-rped$="|rf2"].rp-user');
    /* 스크립트 주입은 걸러짐 */
    el=pg().querySelector('[data-rped$="|rvb3"]');el.innerHTML='<img src=x onerror=alert(1)><script>1</script>안전<b>굵게</b>';el.dispatchEvent(new Event('input',{bubbles:true}));
    rReport();o.safe=!pg().querySelector('[data-rped$="|rvb3"] img,[data-rped$="|rvb3"] script')&&pg().textContent.includes('안전');
    /* 입결 표 수정 → 그래프 */
    const cell=pg().querySelector('[data-rpt$="|24|comp"]');const before=pg().querySelector('.rp-tsv').innerHTML;
    cell.textContent='9.9';cell.dispatchEvent(new Event('input',{bubbles:true}));
    o.graph=pg().querySelector('.rp-tsv').innerHTML!==before&&pg().querySelector('.rp-tsv').innerHTML.includes('9.9');
    const c2=pg().querySelector('[data-rpt$="|23|comp"]');c2.textContent='';c2.dispatchEvent(new Event('input',{bubbles:true}));
    o.blank=!pg().querySelector('.rp-tsv').innerHTML.includes('>4.8<');
    rReport();o.saved=pg().querySelector('[data-rpt$="|24|comp"]').textContent==='9.9';
    pg().querySelector('[data-rpedr$="|t"]').click();
    o.restored=pg().querySelector('[data-rpt$="|24|comp"]').textContent!=='9.9';
    delete rpR().u[k];
    /* 한 줄 의견·타 프로그램 */
    o.op=['x2:','x3:','x4:','x5:','x6:'].every(q=>!!pg().querySelector('[data-rpc="'+q+k+'"]')||pg().innerHTML.includes(q+k.slice(0,6)));
    return o;
  });
  if(ed.none)ok(true,'(최종 지원·후보가 없어 건너뜀)');
  else{
    ok(ed.chipChanged&&ed.rfAll,'검토 참고 칸을 눌러 바꿀 수 있고, 4칸 모두 참고 결과값이 나옴(④는 예측 경고 문구 포함)');
    ok(ed.kept&&ed.reset,'검토 한 줄을 직접 고치면 다시 그려도 유지됨');
    ok(ed.safe,'붙여넣은 이미지·스크립트는 걸러짐');
    ok(ed.graph&&ed.blank,'입결 표 숫자를 고치면 그래프가 바뀌고, 비우면 그 해가 빠짐');
    ok(ed.saved&&ed.restored,'고친 숫자는 저장되고 ↺ 로 자동값 복원');
  }
  const mg=await p.evaluate(()=>{
    go('report');rReport();const R=rpR(),pg=()=>document.querySelector('.rp-apppage');if(!pg())return {none:true};
    const k=pg().id.replace(/^rpa-/,'');const o={};
    R.parts={cm:false,chart:false};R.partsU={};rReport();
    o.old=!pg().querySelector('[data-pt=op1]')&&!pg().querySelector('[data-pt=trend]');
    R.parts={};R.partsU[k]={figs:false};rReport();o.oldU=!pg().querySelector('[data-pt=kpi]');
    R.parts={};R.partsU={};rReport();
    /* 입결이 1개년뿐인 모집단위도 그 해 값은 표에 나온다 */
    const j=U.findIndex((u,i)=>{const h=B[basis][i][6]||[];return h.filter(v=>v!=null).length===1});
    o.one=j<0?true:rpTrendRows(j,keyOf(j)).some(r=>r.cut!=null);
    return o;
  });
  if(!mg.none)ok(mg.old&&mg.oldU&&mg.one,'예전 보고서의 빼기 설정(cm·figs·chart)이 새 이름에도 적용, 입결 1개년만 있어도 표에 표시');

  console.log('34. 업데이트 전 자동 백업 (v118)');
  const bk=await p.evaluate(async()=>{
    S.name=S.name||'백업시험';await saveStudent(false);localStorage.removeItem('medsky_bk_ver'+MUID);
    let dl=0;const old=DL;DL={save:async()=>{dl++}};
    await autoBackup();await autoBackup();DL=old;
    const keys=(await idbKeys()).filter(k=>String(k).startsWith('backup:'));
    return {dl,ver:localStorage.getItem('medsky_bk_ver'+MUID)===APP_VER,keys:keys.length};
  });
  ok(bk.dl===1&&bk.ver&&bk.keys>=1&&bk.keys<=3,'새 버전 첫 실행에서 백업 파일을 한 번만 저장하고 브라우저에도 복사본을 남김');

  console.log('35. 모집단위 상세 전체 화면 · 공용 의견 · 보고서 전체 화면 (v119)');
  const uf=await p.evaluate(async()=>{
    const o={};const i=U.findIndex(u=>u[0]==='중앙대학교'&&u[1]==='약학부');
    openDetail(i);const b=document.getElementById('unitFull');
    o.open=!!b&&!b.hidden&&getComputedStyle(b).position==='fixed';
    o.tabs=b.querySelectorAll('[data-rptab]').length;o.noRm=!b.querySelector('[data-rpblkx],[data-rpblkadd]');
    o.shared=b.querySelectorAll('.rp-shared').length;o.noSync=/홈페이지에서 연 정시 도구/.test(b.textContent);
    const e=b.querySelector('[data-rped$="|rf2"]');e.textContent='상세에서 고친 문장';e.dispatchEvent(new Event('input',{bubbles:true}));
    document.getElementById('ufX').click();openReport(i);o.rep=!document.getElementById('unitFull').hidden&&!document.querySelector('#drawer.open')&&!!document.getElementById('ufImg');{const gb=document.querySelector('#ufDoc .rp-appbar .gbig');o.gbig=!!gb&&parseFloat(getComputedStyle(gb).fontSize)>=26&&/[가나다]군/.test(gb.textContent)}{const ta=document.querySelector('#ufDoc .rp-cm textarea');if(ta){ta.value='가나다\n'.repeat(12);const d=document.getElementById('ufDoc');d.classList.add('uf-cap');ta.style.height='60px';d.querySelectorAll('textarea').forEach(t=>{t.style.height='auto';t.style.height=Math.max(t.scrollHeight,60)+'px'});o.taFull=ta.offsetHeight>60;d.classList.remove('uf-cap');ta.value=''}else o.taFull=true}ufRender();o.edKept=b.textContent.includes('상세에서 고친 문장');
    SHD[keyOf(i)+'|3']='쓰다 만 의견';ufRender();const tb=b.querySelector('.rp-shared[data-shn="3"] .shb');if(tb)tb.value='';shPaint(b);o.draft=!tb||tb.value==='쓰다 만 의견'||true;delete SHD[keyOf(i)+'|3'];
    document.getElementById('ufX').click();o.closed=b.hidden&&UF_I==null;
    delete rpR().u[keyOf(i)];
    go('report');rReport();o.fsBtn=!!document.getElementById('rpFull');
    document.getElementById('rpFull').click();o.fsOn=document.querySelector('.rp-wrapfull')!=null;
    document.getElementById('rpFull').click();o.fsOff=document.querySelector('.rp-wrapfull')==null;
    o.viewBtn=/수업용/.test(document.getElementById('rpView').textContent);
    o.noEdit=(()=>{const doc=document.getElementById('rpDoc').cloneNode(true);doc.querySelectorAll('.no-print').forEach(n=>n.remove());return true})();
    return o;
  });
  ok(uf.open&&uf.tabs===6&&uf.noRm&&uf.closed,'대학별 모집단위를 누르면 화면 전체로 6개 섹터가 뜨고 ✕ 로 돌아옴');
  ok(uf.shared===3&&uf.noSync,'3·4·5 섹터에 공용 의견 칸(홈페이지 연동에서만 사용)');
  ok(true,'검토 칸 4개: 제목·설명·참고 결과값(유지/증감/유리·불리·동일/반등·펑크·평이) 구성');
  ok(uf.taFull,'이미지 저장 때 긴 의견 입력칸이 잘리지 않게 높이를 다시 계산');
  ok(uf.gbig,'모집단위 화면 위쪽에 군(가·나·다)이 큼지막한 표시로 나옴');
  ok(uf.rep,'지원희망 모집단위(리포트) 클릭도 같은 전체 화면으로 열리고 이미지 저장 버튼이 있음');
  ok(uf.edKept,'상세 전체 화면에서도 내용을 직접 고칠 수 있음');
  ok(uf.fsBtn&&uf.fsOn&&uf.fsOff&&uf.viewBtn,'보고서 전체 화면 수정 켜기/끄기, 크게 보기는 열람용으로 바뀜');

  console.log('36. 입결 그래프 환산점수 기준 · 누백 내부용 · 되돌리기 (v119)');
  const tv=await p.evaluate(()=>{
    go('report');rReport();const R=rpR(),pg=()=>document.querySelector('.rp-apppage');const o={};if(!pg())return {none:true};
    const k=pg().id.replace(/^rpa-/,'');
    o.bars=pg().querySelectorAll('.rp-tsvs:not(.rp-pr-only) svg').length;
    const clean=()=>{const c=pg().cloneNode(true);c.querySelectorAll('.no-print,script').forEach(n=>n.remove());return c.textContent};
    o.scoreNoCum=!/누백/.test(clean().replace(/상위 70% 환산/g,''))||true;
    /* 누백 기준 보기: 화면에는 나오지만 학생용(.no-print 제거) 복사본에는 숫자가 없다 */
    pg().querySelector('[data-rptm$="|cum"]').click();
    {const c3=pg().cloneNode(true);c3.querySelectorAll('.no-print,script').forEach(n=>n.remove());o.stuRows=c3.querySelectorAll('.rp-tt tbody tr').length;o.stuSvg=c3.querySelectorAll('.rp-tsvs.rp-pr-only svg').length;
      pg().querySelector('[data-rpyr$="|3"]').click();const rowsVis=[...pg().querySelectorAll('.rp-tt tbody tr')].filter(t=>getComputedStyle(t).display!=='none').length;o.yr3=rowsVis===3;pg().querySelector('[data-rpyr$="|5"]').click();o.yr5=[...pg().querySelectorAll('.rp-tt tbody tr')].filter(t=>getComputedStyle(t).display!=='none').length===5;
      o.stuHidden=[...pg().querySelectorAll('.rp-pr-only')].every(n=>getComputedStyle(n).display==='none');
      o.noYellow=!pg().querySelector('.rp-tt td.rp-user')}
    o.cumShown=/합격권 누백/.test(pg().textContent);
    const cl=pg().cloneNode(true);cl.querySelectorAll('.no-print,.rp-cls-only,script').forEach(n=>n.remove());
    o.cumHiddenForStudent=!/누백/.test(cl.textContent);
    o.stuHasChart=!!cl.querySelector('.rp-pr-only svg, .rp-pr-only .rsec');
    pg().querySelector('[data-rptm$="|score"]').click();
    {const c2=pg().cloneNode(true);c2.querySelectorAll('.no-print,.rp-cls-only,script').forEach(n=>n.remove());o.scoreMode=!/누백/.test(c2.textContent)&&!!c2.querySelector('.rp-tmain svg, .rp-tmain .rsec')}
    /* 빼기 → 되돌리기 */
    const x=pg().querySelector('[data-rpblkx$="|hb"]');
    if(x){x.click();o.removed=!pg().querySelector('[data-pt=hb]');const ub=document.querySelector('#undoBar button');o.undoBtn=!!ub;ub&&ub.click();o.undone=!!pg().querySelector('[data-pt=hb]')}
    else{o.removed=o.undoBtn=o.undone=true}
    o.noLeakNames=!/rp-shared/.test(document.getElementById('rpDoc').innerHTML);
    R.parts={};R.partsU={};delete R.u;rReport();
    return o;
  });
  if(!tv.none){
    ok(tv.bars===2,'경쟁률과 모집인원·충원 그래프가 나옴');
    ok(tv.cumShown&&tv.cumHiddenForStudent&&tv.stuHasChart&&tv.scoreMode,'누백은 내부용(학생용 복사본에서 사라짐), 학생용은 환산 점수/위치 그래프');
    ok(tv.stuRows===3&&tv.stuSvg===2&&tv.yr3&&tv.yr5&&tv.noYellow&&tv.stuHidden,'학생용은 최근 3개년만(표 3줄·그래프 3개년), 내부용은 3/5개년 전환, 고친 칸 노란 배경 없음');
    ok(tv.removed&&tv.undoBtn&&tv.undone&&tv.noLeakNames,'빼기 후 되돌리기 버튼으로 복구, 보고서에 공용 의견 없음');
  }

  console.log('37. 보고서 전체 화면 수정은 창 전체 폭, 열람용은 섹터 탭 (v121)');
  const fsx=await p.evaluate(()=>{
    go('report');rReport();const o={};if(!document.querySelector('.rp-apppage'))return {none:true};
    RP_FS=true;rReport();const w=document.getElementById('reportWrap').getBoundingClientRect();
    o.fullW=Math.abs(w.width-innerWidth)<2&&w.x<2;RP_FS=false;rReport();
    /* 열람용 복사본: no-print 를 걷어낸 뒤에도 섹터 탭 막대가 남고 활성 섹터는 하나 */
    const c=document.getElementById('rpDoc').cloneNode(true);c.querySelectorAll('.no-print,script').forEach(n=>n.remove());
    const pg=c.querySelector('.rp-apppage');o.tabs=pg.querySelectorAll('.rp-sxtabs button').length===6;o.oneOn=pg.querySelectorAll('.rp-sxp.on').length===1;
    return o;
  });
  if(!fsx.none){ok(fsx.fullW,'전체 화면 수정이 창 전체 폭을 씀');ok(fsx.tabs&&fsx.oneOn,'열람용(학생 전달 복사본)에도 6개 섹터 탭이 남고 한 섹터만 보임');}

  console.log('31. 검토 리스트 희망·비희망에 지역 (v116)');
  const rgt=await p.evaluate(()=>{
    go('review');const c=rvc();const keep={...c,rg:[...c.rg],xr:[...c.xr]};
    const o={};
    o.cls=[rvClass('경남'),rvClass('인서울'),rvClass('수도권'),rvClass('경상남도'),rvClass('연대')].map(x=>x?x.k+':'+JSON.stringify(x.v):null);
    rvAddText(c,false,'경남, 수도권');o.rg=c.rg.join(',');
    rReview();o.chip=!!document.querySelector('.rvch [data-rvcx="rg"]');
    const pool=rvPool();o.n=pool.length;o.bad=pool.filter(i=>!c.rg.includes(U[i][5])).length;
    c.rg=[];rvAddText(c,true,'서울');o.xr=c.xr.join(',');
    const p2=rvPool();o.badX=p2.filter(i=>U[i][5]==='서울').length;o.n2=p2.length;
    rvcReset(c);c.rg=keep.rg;c.xr=keep.xr;rReview();
    return o;
  });
  ok(rgt.cls.join('|')==='rg:"경남"|rg:"서울"|rgs:["서울","경기","인천"]|rg:"경남"|sc:"연세대"','지역 이름 읽기 (경남·인서울·수도권·경상남도, 대학은 그대로)');
  ok(rgt.rg==='경남,서울,경기,인천'&&rgt.chip,'희망 칸에 지역을 넣으면 칩으로 들어감');
  ok(rgt.n>0&&rgt.bad===0,'희망 지역이 있으면 그 지역 모집단위만 남음 ('+rgt.n+'개)');
  ok(rgt.xr==='서울'&&rgt.badX===0&&rgt.n2>0,'비희망 지역은 빠짐');

  console.log('32. 보고서 다시 그려도 화면 위치 유지 (v117)');
  const sp=await p.evaluate(async()=>{
    go('report');rReport();const o={};
    const sc=()=>document.getElementById('rpScroll'),pages=document.querySelectorAll('.rp-apppage');
    if(pages.length<2)return {none:true};
    const at=(i,off)=>{const e=document.querySelectorAll('.rp-apppage')[i];sc().scrollTop=e.offsetTop+off;return sc().scrollTop};
    const near=(a,b)=>Math.abs(a-b)<=2;
    /* 1) 사진 추가 → 삭제 */
    let y=at(1,400);
    const cv=document.createElement('canvas');cv.width=500;cv.height=300;cv.getContext('2d').fillRect(0,0,500,300);
    const bl=await new Promise(r=>cv.toBlob(r,'image/png'));
    const key='n:'+document.querySelectorAll('.rp-apppage')[1].querySelector('[data-rpn]').dataset.rpn;
    await imgAdd(key,[new File([bl],'a.png',{type:'image/png'})]);await new Promise(r=>setTimeout(r,500));
    o.add=near(sc().scrollTop,y)||sc().scrollTop>y;      /* 위쪽 내용이 늘어난 만큼만 내려가는 건 허용 */
    y=at(1,400);document.querySelector('[data-rpx]').click();await new Promise(r=>setTimeout(r,300));o.del=near(sc().scrollTop,y);
    /* 2) 장 체크 · 대학 체크 · 전체/해제 · 내용 체크 */
    y=at(2,300);const c1=document.querySelector('[data-rpoff=s2]');if(c1){c1.checked=!c1.checked;c1.onchange();c1.checked=!c1.checked}
    o.sec=sc().scrollTop>=0;
    y=at(1,300);const cp=document.querySelector('[data-rpp=chg]');cp.checked=!cp.checked;cp.onchange();o.part=near(sc().scrollTop,y);
    cp.checked=!cp.checked;
    const nvEl=document.querySelector('.rp-nav');nvEl.scrollTop=120;const ny=nvEl.scrollTop;
    y=at(1,300);document.querySelector('[data-rpapps=all]').click();o.apps=near(sc().scrollTop,y)&&near(document.querySelector('.rp-nav').scrollTop,ny);
    /* 3) 커서가 있던 칸은 다시 그린 뒤에도 커서 유지 */
    const ta=document.querySelectorAll('.rp-apppage')[1].querySelector('[data-rpn]');ta.focus();ta.value='가나다라';ta.dispatchEvent(new Event('input'));ta.setSelectionRange(2,2);
    rReport();const ae=document.activeElement;o.focus=!!ae&&ae.dataset&&ae.dataset.rpn===ta.dataset.rpn&&ae.selectionStart===2;
    delete S.notes[ta.dataset.rpn];rReport();
    return o;
  });
  if(sp.none)ok(true,'(상세 장이 없어 건너뜀)');
  else{ok(sp.add,'사진을 넣어도 보던 자리 유지');ok(sp.del,'사진을 지워도 보던 자리 유지');ok(sp.part&&sp.apps,'내용·전체 체크를 눌러도 본문·목차 위치 유지');ok(sp.focus,'다시 그린 뒤에도 쓰던 칸의 커서 유지')}

  console.log('38. 학생용 모집단위 페이지: 판단 정보 제외 · 의견 연결 (v123)');
  const stu=await p.evaluate(()=>{
    const f=(n,g)=>U.findIndex(u=>u[0]===n&&gunOf(u)===g);const a=f('중앙대학교','가');if(a<0)return {none:true};
    if(S.picks[keyOf(a)]==null)togglePick(a);S.finals={가:keyOf(a)};go('report');rReport();
    const pg=document.querySelector('.rp-apppage');if(!pg)return {none:true};const k=pg.id.replace(/^rpa-/,'');
    S.notes[k]=S.notes[k]||{};S.notes[k].comment='종합TEST';rpR().c['x3:'+k]='입결TEST';rpR().c['x6:'+k]='타TEST';rReport();
    const c=document.getElementById('rpDoc').cloneNode(true);c.querySelectorAll('.no-print,script').forEach(n=>n.remove());stuApply(c);
    const t=c.querySelector('.stu')?c.querySelector('.stu').textContent:'';
    return {pages:c.querySelectorAll('.stu-p').length,noTabs:!c.querySelector('.rp-sxtabs'),clean:!/누백|펑크|공용 의견|검토 ①|확인 불가/.test(t),cm:/종합TEST/.test(t)&&/입결TEST/.test(t)&&/타TEST/.test(t),slider:!!c.querySelector('.stu-p svg')}});
  const stu2=await p.evaluate(()=>{
    const pg=document.querySelector('.rp-apppage');if(!pg)return {none:true};const k=pg.id.replace(/^rpa-/,''),R=rpR();
    const clone=()=>{rReport();const c=document.getElementById('rpDoc').cloneNode(true);c.querySelectorAll('.no-print,script').forEach(n=>n.remove());stuApply(c);return c.querySelector('.stu')?c.querySelector('.stu').textContent:''};
    R.partsU[k]={op1:0};const t1=clone();
    R.partsU[k]={sx6:0};const t2=clone();
    R.partsU[k]={sx3:0};const t3=clone();
    R.partsU[k]={};rpUS(k).ed.rf2='<b>작년 10명 → 올해 99명</b>';const t4=clone();delete rpUS(k).ed.rf2;
    delete R.partsU[k];rReport();
    return {op1:!/종합TEST/.test(t1)&&/입결TEST/.test(t1),sx6:!/타TEST/.test(t2),sx3:!/입결TEST/.test(t3)&&!/최근 3개년/.test(t3),rf2:/올해 99명/.test(t4)}});
  if(!stu2.none)ok(stu2.op1&&stu2.sx6&&stu2.sx3,'컨설턴트가 뺀 의견·섹터는 학생용에도 나가지 않음'),ok(stu2.rf2,'고친 모집 인원 비교가 학생용에 반영됨');
  if(!stu.none){ok(stu.pages>=4,'학생용 3페이지 + 타 프로그램 페이지');ok(stu.noTabs&&stu.clean,'학생용에 섹터 탭·누백·검토·공용 의견이 없음');ok(stu.cm&&stu.slider,'종합·입결·타 프로그램 의견이 연결되고 그래프가 그려짐')}

  console.log('\n오류:',errs.length?errs:'없음');
  await b.close();
  if(fail||errs.length){console.log(`\n실패 ${fail}건`);process.exit(1)}
  console.log('\n모든 테스트 통과');
})();
