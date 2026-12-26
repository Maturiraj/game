const {open}=require('./lib');const fs=require('fs');(async()=>{const {b,p}=await open({viewport:{width:390,height:844}},'curi');const js=new Set(),api=[];
p.on('response',async r=>{const u=r.url();if(/\.js(\?|$)/.test(u))js.add(u.split('/_next/')[1]?.split('?')[0]);if(/api\/game/.test(u))api.push([u.replace(/.*api/,''),await r.text().catch(()=>'')])});
await p.goto('http://localhost:3100/game?world=orbitalna-misija');await p.getByLabel('Samo kviz').check();await p.getByRole('button',{name:'Pokreni rundu'}).click();await p.getByRole('button',{name:'Kreni',exact:true}).click();await p.locator('.gm-answers button').first().waitFor();await p.waitForTimeout(1500);
const hit=fs.readFileSync('/tmp/hit','utf8');console.log('js',js.size,'s ključem',[...js].filter(f=>f&&hit.includes(f)));
console.log('prije odgovora',api.map(([u,t])=>[u,t.length,/correctAnswerId|explanation/.test(t)]));api.length=0;
await p.locator('.gm-answers button').first().click();await p.waitForTimeout(1500);console.log('poslije',api.map(([u,t])=>[u,t.slice(0,120)]));await b.close()})()
