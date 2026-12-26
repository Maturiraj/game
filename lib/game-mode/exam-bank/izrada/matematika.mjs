import fs from 'fs';import {pathToFileURL as U} from 'url';const D=(process.env.APP??'../../../../app')+'/content/simulator/mat/exams/';const out=[],broj={};
const CTX=/(slik|graf|tablic|crtež|skic|prikaz|dijagram|nacrt|vidi\b|promotri|prethodn|zadan\w* na)/i;const T={ljeto:'I',jesen:'II',zima:'Z'};
for(const f of fs.readdirSync(D)){const m=await import(U(fs.realpathSync(D+f)));const [y,r,l]=f.slice(0,-4).split('_');for(const q of m.qs){if(q.type!=='mc')continue;let w='';
 if(q.img||q.img_key||q.graphType||q.graphRef||q.excluded)w='slika';else if(CTX.test(q.q))w='tekst traži sliku';else if(q.context&&q.context.length>4&&!q.q.includes('?')) w='kontekst';else if(q.q.length>200||q.opts.some(o=>o.length>60))w='dugo';else if(q.opts.length<3||q.opts.length>4||new Set(q.opts).size<q.opts.length)w='odgovori';else if(!/^\d+$/.test(String(q.id)))w='id';
 broj[w||'dobro']=(broj[w||'dobro']||0)+1;if(!w)out.push({y:+y,t:T[r]+'-'+l,n:+q.id,q:q.q,o:q.opts,a:q.sol.cl,objasnjenje:q.exp||'',topic:q.topic,ctx:q.context||'',koraci:(q.steps||[]).filter(s=>s.txt).map(s=>[s.note||'',s.txt])})}}
console.log(broj);fs.writeFileSync('mat-sirovo.json',JSON.stringify(out));
