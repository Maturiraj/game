const {chromium}=require('playwright');
const now=Math.floor(Date.now()/1000),b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const user={id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'t@example.com',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
const jwt=b64({alg:'HS256',typ:'JWT'})+'.'+b64({sub:user.id,exp:now+86400,role:'authenticated'})+'.sig';
const sess={access_token:jwt,refresh_token:'r',token_type:'bearer',expires_in:86400,expires_at:now+86400,user};
exports.open=async(opts,tag)=>{const b=await chromium.launch();const c=await b.newContext(opts);await c.addCookies([{name:'sb-127-auth-token',value:'base64-'+b64(sess),url:'http://localhost:3100'}]);
const p=await c.newPage();p.errs=[];const bad=t=>!/54399|fonts\.g|ERR_|favicon/.test(t);
p.on('console',m=>{if(m.type()==='error'&&bad(m.text()+m.location().url))p.errs.push(m.text().slice(0,300))});p.on('pageerror',e=>p.errs.push('PAGE '+e.message));
await p.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());p.shot=n=>p.screenshot({path:`${tag}-${n}.png`});return{b,p}};
exports.manifest=p=>p.evaluate(()=>{const k=Object.keys(localStorage).find(k=>/^maturiraj:game:/.test(k));return JSON.parse(localStorage[k]).manifest});

const fs=require('fs');const B='/home/user/game/lib/game-mode/exam-bank/';
exports.keyOf=id=>{const m=id.match(/^(\w+):ncvvo:(\d+)-([IZ]+(?:-[AB])?):(\d+)$/);const r=JSON.parse(fs.readFileSync(B+m[1]+'.json')).find(x=>x[0]==m[2]&&x[1]==m[3]&&x[2]==m[4]);return r[5]};
