"""Iz raščlanjenih ispita slaže banku igre: jedinstvena pitanja po predmetu."""
import json,re,os,sys,unicodedata
M=dict(POV='pov',GEO='geo',BIO='bio',KEM='kem',FIZ='fiz',SOC='soc',PSI='psi',PIG='pig',FIL='fil',LOG='log',INF='inf',ETI='eti',VJE='vje',LIU='lik',GLU='gla')
OUT=os.environ.get('BANKA_IZLAZ','../')
os.makedirs(OUT,exist_ok=True)
BAD=set(l.split('#')[0].strip() for l in open('odbaceno.txt')) if os.path.exists('odbaceno.txt') else set()
FIX=set(open('slova.txt').read().split('\n')) if os.path.exists('slova.txt') else set()
fp=lambda t:re.sub(r'[^a-z0-9]+',' ',unicodedata.normalize('NFKD',t.lower()).encode('ascii','ignore').decode()).strip()
for s,i in M.items():
  if not os.path.exists(s+'.json'):continue
  E=dict(l.rstrip('\n').split('\t',1) for l in open(f'objasnjenja/{i}.tsv')) if os.path.exists(f'objasnjenja/{i}.tsv') else {}
  R=[r for r in json.load(open(s+'.json')) if not r['r']];seen=set();o=[]
  for r in sorted(R,key=lambda r:(-r['y'],r['k'],r['n'])):
    id=f"{i} {r['y']}-{r['k']} {r['n']}"
    if id in FIX:   # zalutala oznaka iz stupca za odgovore
      r['q']=re.sub(r'(^|\s)[A-D]\.\s',r'\1',r['q'],count=1);r['o']=[re.sub(r'\s[A-D]\.$','',x) for x in r['o']]
    r['o']=[x.replace('Immaunel','Immanuel') for x in r['o']]   # tipfeler u ispitu 2016.
    if i=='fiz':r['q'],r['o']=[re.sub(r'(?<=[A-Za-z]) /(?=\d)','/',x) for x in [r['q']]][0],[re.sub(r'(?<=[A-Za-z]) /(?=\d)','/',x) for x in r['o']]
    f=fp(r['q'])
    if f in seen or id in BAD:continue
    seen.add(f);o.append([r['y'],r['k'],r['n'],r['q'],r['o'],r['a'],E.get(id[4:],'')])
  open(OUT+i+'.json','w').write('[\n'+',\n'.join(json.dumps(x,ensure_ascii=False) for x in o)+'\n]\n')
  print(s,len(o),'pitanja,',len({(x[0],x[1]) for x in o}),'rokova,',sum(1 for x in o if not x[6]),'bez objašnjenja')
