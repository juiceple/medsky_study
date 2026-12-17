const {chromium}=require('playwright');
const W=process.argv[2]||'695';
const FILE='file:///workspace/medsky_study/jeongsi_tool.html';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
const cases={
 stress:async()=>{S.memoReq='https://example.com/'+'a'.repeat(200)+' '+'가'.repeat(150);S.memoCon='ABCDEFGHIJ'.repeat(40);
   const R=rpR();['s0','s1','s2','s3','s4','s5'].forEach(k=>R.c[k]='긴단어'+'가나다라마바사'.repeat(60)+'\n'+'https://x.y/'+'z'.repeat(150));
   R.img['s1']=[{id:'a',cap:'캡션'+'긴캡션'.repeat(60),d:IMG}];
   const i=Object.keys(S.picks).map(idxOf)[0];if(i!=null)S.notes[keyOf(i)]={comment:'X'.repeat(300)+' '+'긴댓글'.repeat(80)}},
 empty:async()=>{S.picks={};S.finals={};S.memoReq='';S.memoCon=''},
 onlyone:async()=>{const R=rpR();['s0','s1','s2','s3','s4','s5','s6','s7'].forEach(k=>R.off[k]=true)},
 nocn:async()=>{rpR().off['sc']=true}
};
for(const [name,fn] of Object.entries(cases)){
 await p.goto(FILE);await p.waitForTimeout(2200);
 await p.evaluate(async(fnsrc)=>{
  S.name='김테스트';S.kor={sub:'언매',s:128};S.math={sub:'미적',s:136};S.eng=2;S.hist=2;S.t1={sub:'물리학Ⅰ',s:68};S.t2={sub:'화학Ⅰ',s:67};calcAll();await new Promise(r=>setTimeout(r,1200));
  const c=document.createElement('canvas');c.width=600;c.height=800;const x=c.getContext('2d');x.fillStyle='#cde';x.fillRect(0,0,600,800);window.IMG=c.toDataURL('image/jpeg',.6);
  const cnt={};Object.keys(CHGR.d).forEach(n=>cnt[n]=CHGR.d[n].length);
  const pick=(g,k)=>U.map((u,i)=>[i,u]).filter(([i,u])=>gunOf(u)===g&&cnt[u[0]]).sort((a,b)=>cnt[b[1][0]]-cnt[a[1][0]]).slice(0,k).map(x=>x[0]);
  const all=[...pick('가',3),...pick('나',3),...pick('다',3)];all.forEach(i=>{if(S.picks[keyOf(i)]==null)togglePick(i)});S.finals={가:keyOf(all[0]),나:keyOf(all[3]),다:keyOf(all[6])};
 });
 await p.evaluate(fn);
 await p.evaluate(()=>go('report'));await p.waitForTimeout(2000);await p.emulateMedia({media:'print'});
 const ov=await p.evaluate((W)=>{const doc=document.getElementById('rpDoc');doc.style.width=W+'px';doc.style.maxWidth=doc.style.width;const dr=doc.getBoundingClientRect();const o=[];doc.querySelectorAll('*').forEach(el=>{if(el.closest('.no-print')||el.closest('textarea'))return;const cs=getComputedStyle(el);if(cs.display==='none')return;const r=el.getBoundingClientRect();if(!r.width)return;if(r.right>dr.right+1.5)o.push((el.className||el.tagName).toString().slice(0,30)+'|'+(el.textContent||'').trim().slice(0,30)+'|'+Math.round(r.right-dr.right))});doc.style.width='';doc.style.maxWidth='';return o},W);
 await p.pdf({path:`/tmp/aud/s_${name}.pdf`,format:'A4',printBackground:true,preferCSSPageSize:true});
 console.log(name,'overflow',ov.slice(0,6),ov.length);
}
console.log(errs);await b.close()})()
