// Lažni Supabase: prijava i zapisi u memoriji
const http=require('http');const user={id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'t@example.com',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
const log=[];const G=[];let limit=true,plan='free';http.createServer((q,r)=>{let b='';q.on('data',d=>b+=d);q.on('end',()=>{const u=new URL(q.url,'http://x');
r.setHeader('access-control-allow-origin','*');r.setHeader('access-control-allow-headers','*');r.setHeader('access-control-allow-methods','*');r.setHeader('content-type','application/json');
if(q.method==='OPTIONS')return r.end();if(u.pathname==='/log')return r.end(JSON.stringify(log));
if(u.pathname==='/auth/v1/user')return r.end(JSON.stringify(user));
if(u.pathname.startsWith('/auth'))return r.end('{}');
if(u.pathname==='/limit'){limit=u.search==='?on';G.length=0;return r.end('{}')}
if(u.pathname==='/plan'){plan=u.search.slice(1);return r.end('{}')}
if(u.pathname.endsWith('/subscriptions')&&q.method==='GET'){if(plan==='kvar'){r.statusCode=500;return r.end('{"message":"kvar"}')}return r.end(plan==='free'?'[]':JSON.stringify([{id:'1',plan,status:'active',current_period_end:'2030-01-01T00:00:00Z',updated_at:'2026-01-01T00:00:00Z'}]))}
if(u.pathname.endsWith('/game_sessions')&&limit){if(q.method==='GET')return r.end(JSON.stringify(G.slice(0,1)));const d=b?JSON.parse(b):null;if(q.method==='POST')G.push({status:'active',checkpoint:{},...d});if(q.method==='PATCH'){const i=(u.searchParams.get('id')||'').slice(3);const x=G.find(g=>g.id===i);if(x)Object.assign(x,d)}}
if(q.method!=='GET'&&q.method!=='HEAD'){log.push({m:q.method,p:u.pathname,b:b?JSON.parse(b):null});r.statusCode=201;return r.end('[]')}
if(u.pathname.endsWith('ab_assignments')&&q.method==='GET')return r.end('{"variant":"runner"}');
if((q.headers.accept||'').includes('object')){r.statusCode=406;return r.end('{"code":"PGRST116","details":"The result contains 0 rows","message":"none"}')}
r.end('[]')})}).listen(54399)
