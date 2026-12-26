const {open,manifest}=require('./lib');const U='http://localhost:3100';
const go=async(world,vp,tag,cut)=>{const {b,p}=await open({viewport:vp,hasTouch:true,isMobile:vp.width<500,deviceScaleFactor:vp.width<500?2:1},tag);let calls=0;
try{if(cut)await p.route('**/answer',r=>calls++?r.continue():r.abort());
await p.goto(U+'/game?world='+world);await p.getByRole('button',{name:'Pokreni rundu'}).waitFor();await p.waitForTimeout(300);await p.getByRole('button',{name:'Pokreni rundu'}).click();await p.getByRole('button',{name:'Polijeći'}).click();
const leak=await p.evaluate(()=>/correctAnswerId|explanation/.test(JSON.stringify({...localStorage})));let msg='';
for(let n=0;n<3;n++){await p.getByRole('button',{name:'Pročitano'}).waitFor({timeout:20000});await p.waitForTimeout(400);await p.shot('q'+n);await p.getByRole('button',{name:'Pročitano'}).tap();await p.locator('.gm-lane').last().tap();
 if(cut&&n===0){await p.locator('.gm-error').waitFor({timeout:9000});await p.shot('veza');msg=await p.locator('.gm-error').innerText();await p.locator('.gm-error button').click()}
 await p.locator('.gm-feedback').waitFor({timeout:15000});await p.waitForTimeout(300);await p.shot('f'+n);
 const box=await p.evaluate(()=>{const s=[...document.querySelectorAll('.gm-lane span')];return s.some(e=>e.scrollWidth>e.clientWidth+1)});if(box)console.log('PRELJEV',tag);
 await p.locator('.gm-feedback .gm-primary').tap()}
console.log(tag,{leak,msg},JSON.stringify(p.errs))}catch(e){console.log(tag,'FAIL',e.message.slice(0,200),JSON.stringify(p.errs));await p.shot('fail')}await b.close()};
Promise.all([go('matura-city',{width:390,height:844},'hrv2'),go('reaktor',{width:390,height:844},'kem',true),go('misija-krvotok',{width:320,height:568},'bio'),go('ubrzanje',{width:844,height:390},'fiz')])
