"""Neovisna provjera banke: drugi čitač PDF-a (PyMuPDF), ključ po položaju na stranici, tekst po stranici knjižice."""
import fitz,json,re,sys,os,glob,collections,unicodedata
sys.argv,A=['x'],sys.argv[1:]
exec(open('parsiraj.py').read().split("if __name__")[0])
M=dict(POV='pov',GEO='geo',BIO='bio',KEM='kem',FIZ='fiz',SOC='soc',PSI='psi',PIG='pig',FIL='fil',INF='inf',ETI='eti',VJE='vje',GLU='gla')
def keypos(pdf):
  K=collections.defaultdict(set)
  for p in fitz.open(pdf):
    W=[(w[0],(w[1]+w[3])/2,w[4],w[2]) for w in p.get_text('words')]
    for x,y,t,x1 in W:
      m=re.fullmatch(r'(\d{1,3})\.?([A-E])\.?',t)
      if m and '.' in t:K[int(m[1])].add(m[2]);continue
      m=re.fullmatch(r'(\d{1,3})\.',t)
      if not m:continue
      R=sorted((a,s) for a,b,s,_ in W if abs(b-y)<5 and a>=x1-1)
      if R:
        s=re.fullmatch(r'([A-E])\.?',R[0][1])
        if s:K[int(m[1])].add(s[1])
  return K
z=lambda s:re.sub(r'[^a-z0-9α-ω]','',unicodedata.normalize('NFKD',unicodedata.normalize('NFKC',s.replace('⁻','').replace('⁺','')).lower().replace('đ','d')))
for s in A:
  R=json.load(open(f'{os.environ.get('BANKA_IZLAZ','../')}{M[s]}.json'));T=collections.defaultdict(list)
  for r in R:T[f'{r[0]}-{r[1]}'].append(r)
  kb=kn=tb=0;bad=[];tx=[];nk=[]
  for t,rs in T.items():
    B,K=pick(f'{s}/{t}');K=sorted(K,key=lambda f:-len(key(f)[0]))
    k=keypos(K[0][:-4]+'.pdf');pg=[z(p.get_text(sort=False)) for p in fitz.open(B[0][:-4]+'.pdf')]
    for r in rs:
      v=k.get(r[2])
      if not v:kn+=1;nk.append(f'{t} {r[2]}')
      elif v=={r[5]}:kb+=1
      else:bad.append((t,r[2],r[5],sorted(v)))
      o=[z(a) for a in r[4]]
      ok=False
      for i,p in enumerate(pg):
        q=p+(pg[i+1] if i+1<len(pg) else '')
        j=q.find(z(f'{r[2]}.')+z(r[3])[:18])
        if j<0:continue
        pos=j;good=True
        for n,a in enumerate(o):
          h=q.find(chr(97+n)+a,pos)
          if h<0 or h-j>1500:good=False;break
          pos=h+len(a)
        if good:ok=True;break
      if ok:tb+=1
      else:tx.append((t,r[2]))
  print(s,'ukupno',len(R),'| ključ isti',kb,'različit',len(bad),'nije nađen',kn,'| tekst potvrđen',tb,'nije',len(tx))
  json.dump(dict(bad=bad,nk=nk,tx=tx),open(f'usp-{s}.json','w'),ensure_ascii=False)
  if bad:print('   RAZLIKE',bad[:12])
