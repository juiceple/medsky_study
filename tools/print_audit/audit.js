const {chromium}=require('playwright');
const FILE=process.argv[2]||'file:///workspace/medsky_study/jeongsi_tool.html';
const OUT=process.argv[3]||'/tmp/aud/out';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(FILE);await p.waitForTimeout(2500);
await p.evaluate(async()=>{
  S.name='김테스트';S.kor={sub:'언매',s:128};S.math={sub:'미적',s:136};S.eng=2;S.hist=2;S.t1={sub:'물리학Ⅰ',s:68};S.t2={sub:'화학Ⅰ',s:67};
  S.memoReq='가군은 안정, 다군은 지방 의대 소신 지원 원함. '.repeat(8);S.memoCon='탐구 변환표준점수 유리한 대학 위주로 검토합니다. '.repeat(10);
  calcAll();await new Promise(r=>setTimeout(r,1500));
  const cnt={};Object.keys(CHGR.d).forEach(n=>cnt[n]=CHGR.d[n].length);
  const pick=(g,k)=>{const l=U.map((u,i)=>[i,u]).filter(([i,u])=>gunOf(u)===g&&cnt[u[0]]).sort((a,b)=>cnt[b[1][0]]-cnt[a[1][0]]);return l.slice(0,k).map(x=>x[0])};
  const all=[...pick('가',6),...pick('나',6),...pick('다',6)];
  all.forEach(i=>{if(S.picks[keyOf(i)]==null)togglePick(i)});
  S.finals={가:keyOf(all[0]),나:keyOf(all[6]),다:keyOf(all[12])};
  // 긴 코멘트
  all.forEach((i,k)=>{S.notes[keyOf(i)]={...(S.notes[keyOf(i)]||{}),comment:k%3===0?'이 모집단위에 대한 판단과 전략입니다. '.repeat(14)+'\n\n두 번째 문단입니다. '.repeat(6):'짧은 코멘트'}});
  const R=rpR();['s0','s1','s2','s3','s4','s5'].forEach(k=>R.c[k]='소견 본문입니다. 줄이 길어지면 어떻게 되는지 확인합니다. '.repeat(12)+'\n\n'+'둘째 문단 '.repeat(30));
  // 이미지
  const c=document.createElement('canvas');c.width=900;c.height=1200;const x=c.getContext('2d');x.fillStyle='#cde';x.fillRect(0,0,900,1200);x.fillStyle='#123';x.font='60px sans-serif';x.fillText('IMG',100,200);const d=c.toDataURL('image/jpeg',.7);
  R.img['s1']=[{id:'t1',cap:'세로 사진 캡션',d},{id:'t2',cap:'',d},{id:'t3',cap:'매우 긴 캡션 '.repeat(15),d}];
  R.img['n:'+keyOf(all[0])]=[{id:'t4',cap:'',d}];
  S.name='김테스트';go('report');
});
await p.waitForTimeout(2500);
await p.emulateMedia({media:'print'});
const res=await p.evaluate(()=>{
  const doc=document.getElementById('rpDoc');const out=[];
  // 인쇄 폭(A4 184mm)에 맞춘 레이아웃 근사: doc 폭을 695px로
  doc.style.width='695px';doc.style.maxWidth='695px';
  const dr=doc.getBoundingClientRect();
  doc.querySelectorAll('*').forEach(el=>{
    if(el.closest('.no-print')||el.closest('textarea'))return;
    const cs=getComputedStyle(el);if(cs.display==='none'||cs.visibility==='hidden')return;
    const r=el.getBoundingClientRect();if(!r.width)return;
    if(r.right>dr.right+1.5||r.left<dr.left-1.5)out.push({t:'outside',cls:el.className&&el.className.toString().slice(0,40),tag:el.tagName,txt:(el.textContent||'').trim().slice(0,50),over:Math.round(r.right-dr.right)});
    else if(el.scrollWidth>el.clientWidth+2&&cs.overflow!=='visible'&&!['INPUT','TEXTAREA'].includes(el.tagName))out.push({t:'clip',cls:el.className&&el.className.toString().slice(0,40),txt:(el.textContent||'').trim().slice(0,40)});
    else if(el.scrollWidth>el.clientWidth+2&&el.children.length===0&&el.clientWidth>0)out.push({t:'spill',cls:el.className&&el.className.toString().slice(0,40),txt:(el.textContent||'').trim().slice(0,40),sw:el.scrollWidth,cw:el.clientWidth});
  });
  return out;
});
console.log('overflow issues:',res.length);console.log(JSON.stringify(res.slice(0,40),null,0));
doc=null;
await p.evaluate(()=>{const d=document.getElementById('rpDoc');d.style.width='';d.style.maxWidth=''});
await p.pdf({path:OUT+'.pdf',format:'A4',printBackground:true,preferCSSPageSize:true});
console.log('errs',errs);await b.close()})()
