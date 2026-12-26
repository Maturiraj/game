import sys,json,glob;sys.argv=['x'];exec(open('usporedi.py').read().split("for s in A:")[0].replace("sys.argv,A=['x'],sys.argv[1:]","A=[]"))
for s,j,l in(('MAT-A','mat','A'),('MAT-B','mat','B'),('ENG-A','eng','A'),('ENG-B','eng','B')):
  ok=n=0;bad=[];no=collections.Counter()
  for r in json.load(open(f'{os.environ.get('BANKA_IZLAZ','../')}{j}.json')):
    t,lv=r[1].split('-')
    if lv!=l or t=='Z':continue
    F=[f for f in glob.glob(f'{s}/{r[0]}-{t}/*.txt') if not re.search(r'(?i)(\b|_)(ITA|SRP|SR|IT|SRB|MAD|CZ)(\b|_)|list|konc|formul|D-S(?!.*klju)|knjiz|knji|prag|^[A-Z]{3} ?[AB]\.txt$',os.path.basename(f))]
    v=set()
    if j=='eng':F=[f for f in F if re.search(r'(?i)klju|rje|ispravn|tocni|tablica',os.path.basename(f))] or F
    for f in F:
      if j=='eng':
        tx=re.split(r'SLUŠANJE',open(f,errors='ignore').read())[0]
        k={}
        for m in re.finditer(r'(?m)(?:^|[ \t]{3,})(\d{1,2})[. \t][ \t]*([A-M])\.?(?=[ \t]*$|[ \t]{3,}\d)',tx):k.setdefault(int(m[1]),m[2])
      else:k=key(f)[0]
      if r[2] in k:v.add(k[r[2]])
    if not v:no[f'{r[0]}-{t}']+=1
    elif r[5] in v and len(v)==1:ok+=1
    else:bad.append((f'{r[0]}-{t}',r[2],r[5],sorted(v)))
  print(s,'isti',ok,'različiti',len(bad),bad[:25],'bez ključa',dict(no))
