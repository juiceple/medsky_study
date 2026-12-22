/* 앱의 모집단위 목록을 JSON 으로 뽑는다(idax_build.py 가 이름을 맞출 때 쓴다).
   사용: NODE_PATH=$(npm root -g) node tools/dump_units.js jeongsi_tool.html out.json */
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/opt/pw-browsers/chromium'});const p=await b.newPage();
await p.goto('file://'+require('path').resolve(process.argv[2]));await p.waitForSelector('.ucard',{timeout:60000});
const d=await p.evaluate(()=>U.map((u,i)=>[u[0],u[1],u[3],keyOf(i),isPro(u)?1:0]));
require('fs').writeFileSync(process.argv[3],JSON.stringify(d));await b.close()})();
