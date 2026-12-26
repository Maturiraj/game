import sys,json,glob,difflib;sys.argv=['x'];exec(open('usporedi.py').read().split("for s in A:")[0].replace("sys.argv,A=['x'],sys.argv[1:]","A=[]"))
# doslovnost: ponuđeni odgovori i pitanje naspram stranice izvorne knjižice
res={}
for s,j,l in(('MAT-A','mat','A'),('MAT-B','mat','B'),('ENG-A','eng','A'),('ENG-B','eng','B')):
  C={};c=collections.Counter();bad=[]
  for r in json.load(open(f'{os.environ.get('BANKA_IZLAZ','../')}{j}.json')):
    t,lv=r[1].split('-')
    if lv!=l or t=='Z':c['zimski']+=lv==l;continue
    d=f'{s}/{r[0]}-{t}'
    if d not in C:
      F=[f for f in glob.glob(d+'/*.pdf') if not re.search(r'(?i)(\b|_)(ITA|SRP|SR|IT|SRB|MAD|CZ)(\b|_)|list|konc|formul|klju|prag|^T |MAT T|^MAT [AB]\.pdf',os.path.basename(f))]
      C[d]=[z(p.get_text()) for f in F for p in fitz.open(f)]
    P=C[d]
    if j=='eng':
      a=z(r[3].replace('____',' '));best=0
      parts=[z(x) for x in r[3].split('____')]
      ok=any(all(x[:40] in p or x[-40:] in p for x in parts if len(x)>3) for p in P)
      oo=any(all(z(o) in p for o in r[4]) for p in P)
      c['rečenica '+('ista' if ok else 'drukčija')]+=1;c['odgovori '+('isti' if oo else 'drukčiji')]+=1
      if not oo:bad.append((r[0],r[1],r[2],r[4]))
    else:
      o=[z(x) for x in r[4]];q=z(re.sub(r'\[FRAC:|[\]|]','',r[3]))
      txt=[x for x in o if re.search(r'[a-z]{4}',x)]
      pg=[p for p in P if q[:22] in p or q[-22:] in p]
      c['pitanje '+('isto' if pg else 'drukčije')]+=1
      if len(txt)==len(o):
        ok=any(all(x in p for x in o) for p in P);c['riječi u odgovorima '+('iste' if ok else 'drukčije')]+=1
        if not ok:bad.append((r[0],r[1],r[2],r[4]))
      elif all(re.fullmatch(r'\d+[a-zµ°]*\d*',x) for x in o):
        ok=any(all(x in p for x in o) for p in P);c['brojevi '+('isti' if ok else 'drukčiji')]+=1
        if not ok:bad.append((r[0],r[1],r[2],r[4]))
  print(s,dict(c));res[s]=bad
  for b in bad[:6]:print('   ',b)
json.dump(res,open('nevjerno.json','w'),ensure_ascii=False)
