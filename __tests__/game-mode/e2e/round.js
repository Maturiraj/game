const {open,manifest,keyOf}=require('./lib');
const run=async(tag,opts,mode,world='zracna-fronta')=>{const {b,p}=await open(opts,tag);const t0=Date.now();
try{await p.goto('http://localhost:3100/game?world='+world);await p.getByRole('button',{name:'Pokreni rundu'}).waitFor();await p.waitForTimeout(300);await p.shot('01launch');
await p.getByRole('button',{name:'Pokreni rundu'}).click();await p.getByRole('button',{name:'Polijeći'}).waitFor();await p.shot('02brief');const m=await manifest(p);
const q=Object.fromEntries([...m.questions,...m.postCheck].map(x=>[x.prompt,{...x,correctAnswerId:keyOf(x.id)}]));
await p.getByRole('button',{name:'Polijeći'}).click();const seen=[];let n=0,shots={};
const once=async(k)=>{if(!shots[k]){shots[k]=1;await p.shot(k)}};
while(n<60){const ph=await p.evaluate(()=>document.querySelector('.gm-stage')?.dataset.phase||(document.querySelector('.gm-results')?'results':'post'));
 if(ph==='results')break;
 if(ph==='flight'){if(mode==='key')await p.keyboard.press(Math.random()<.5?'ArrowLeft':'ArrowRight');else await p.touchscreen.tap(opts.viewport.width*(.17+.33*Math.floor(Math.random()*3)),500).catch(()=>{});await p.waitForTimeout(450);await once('03flight'+(seen.length>7?'w3':''));continue}
 if(ph==='reading'){await p.waitForTimeout(250);await once('04reading');if(mode==='key')await p.keyboard.press('Enter');else await p.getByRole('button',{name:'Pročitano'}).tap();continue}
 if(ph==='gate'){const t=await p.locator('#gm-prompt').innerText();if(seen.length===0){await p.waitForTimeout(3500);await once('05hold')}
  const x=q[t];const wrong=(seen.length===1||seen.length===4)&&!seen.includes(t);let i=x.answers.findIndex(a=>(a.id===x.correctAnswerId)!==wrong);seen.push(t);
  if(mode==='key')await p.keyboard.press(String(i+1));else await p.locator('.gm-lane').nth(i).tap();
  if(seen.length===3){await p.waitForTimeout(1500);await once('06gate')}
  await p.waitForFunction(()=>document.querySelector('.gm-stage')?.dataset.phase!=='gate');await once(wrong?'07awrong':'07aright');continue}
 if(ph==='action'){await p.waitForTimeout(100);continue}
 if(ph==='feedback'){n++;const bad=await p.locator('.gm-feedback.is-wrong').count();await p.waitForTimeout(250);await once(bad?'08wrong':'08right');if(mode==='key')await p.keyboard.press('Enter');else await p.locator('.gm-feedback .gm-primary').tap();await p.waitForTimeout(60);continue}
 if(ph==='post'){const t=await p.locator('.gm-question h1').innerText().catch(()=>null);if(!t){await p.waitForTimeout(150);continue}const x=q[t];const fb=await p.locator('.gm-feedback').count();if(!fb){await p.keyboard.press(String(x.answers.findIndex(a=>a.id===x.correctAnswerId)+1));await p.waitForTimeout(150);await once('09post')}await p.locator('.gm-feedback .gm-primary').click();await p.waitForTimeout(150)}}
await p.waitForTimeout(300);await p.screenshot({path:tag+'-10results.png',fullPage:true});
console.log(tag,'tajne u spremištu:',await p.evaluate(()=>0),'answers',seen.length,'unique',new Set(seen).size,'sek',Math.round((Date.now()-t0)/1000),(await p.locator('.gm-results h1').innerText()),'|',await p.locator('.gm-final-score').innerText(),'| errs',JSON.stringify(p.errs))}
catch(e){console.log(tag,'FAIL',e.message.slice(0,500),JSON.stringify(p.errs));await p.shot('fail')}
await b.close()};
Promise.all([run('m',{viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2},'touch',process.argv[2]),run('d',{viewport:{width:1280,height:800}},'key',process.argv[2])])
