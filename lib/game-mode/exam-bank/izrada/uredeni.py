"""Matematika i engleski dolaze iz već uređenih ispita modula ispiti (matematika.mjs i engleski.py ih prvo izdvoje)."""
import json,re,os,unicodedata
OUT=os.environ.get('BANKA_IZLAZ','../')
BAD=set(l.split('#')[0].strip() for l in open('odbaceno.txt'))
BEZ=set(open('bez-objasnjenja.txt').read().split('\n')) if os.path.exists('bez-objasnjenja.txt') else set()
fp=lambda t:re.sub(r'\s+',' ',unicodedata.normalize('NFC',t.lower())).strip()
def pisi(s,R):
  E=dict(l.rstrip('\n').split('\t',1) for l in open(f'objasnjenja/{s}.tsv'))   # dopuna gdje simulator nema pouzdano objašnjenje
  seen=set();o=[]
  for r in sorted(R,key=lambda r:(-r[0],r[1],r[2])):
    f=fp(r[3])
    if f in seen or f'{s} {r[0]}-{r[1]} {r[2]}' in BAD:continue
    if f'{s} {r[0]}-{r[1]} {r[2]}' in BEZ:r[6]=''   # objašnjenje nije pouzdano
    r[6]=E.get(f'{r[0]}-{r[1]} {r[2]}',r[6])
    seen.add(f);o.append(r)
  open(OUT+s+'.json','w').write('[\n'+',\n'.join(json.dumps(x,ensure_ascii=False) for x in o)+'\n]\n');print(s,len(o),'pitanja')
TEMA=dict(br='brojevi',skupovi='brojevi',fin='brojevi',pos='brojevi',al='algebra',alg='algebra',je='algebra',jed='algebra',ne='algebra',lin='funkcije',kv='funkcije',fun='funkcije',komp='funkcije',exp='eksplog',ek='eksplog',eks='eksplog',log='eksplog',trig='trigonometrija',trg='trigonometrija',geom='geometrija',geo='geometrija',ge='geometrija',anal='analiticka',koo='analiticka',kon='analiticka',vek='analiticka',vekt='analiticka')
R=[]
for q in json.load(open('mat-sirovo.json')):
  if any(not isinstance(o,str) for o in q['o']):continue
  t=' '.join([q['q']]+q['o'])
  if re.search(r'\[(B|SYS|M|V|VEC)\b|[\u200b\u0304\u20d7│{}]|\\|\(Izrazite',t):continue
  e=q['objasnjenje'].strip()
  if not e:
    k=[]
    for note,x in q['koraci']:
      if note or re.match(r'(?i)točan odgovor|provjera|distraktor|odgovor:',x):break
      if len('\n'.join(k+[x]))>330:break
      k.append(x)
    e='\n'.join(k)
  if re.search(r'\[(?!FRAC:)[A-Z]+:|[\u200b\u20d7{}]',e):e=''
  R.append([q['y'],q['t'],q['n'],q['q'].strip(),[x.strip() for x in q['o']],q['a'],e[:400],TEMA.get(q['topic'],'ostalo')])
pisi('mat',R)
T=dict(ljeto='I',jesen='II',zima='Z',prvi='I',drugi='II');R=[]
for q in json.load(open('eng-sirovo.json')):
  if len(set(q['o']))<len(q['o']):continue
  p=q['k'].split('_');v=p[0]=='vis';p=p[1:] if v else p
  R.append([int(p[0]),T[p[1]]+('-A' if v else '-B'),q['n'],q['q'],q['o'],q['a'],q['exp'][:400],'rjecnik' if q['topic']=='reading_cloze4' else 'uporaba'])
pisi('eng',R)
