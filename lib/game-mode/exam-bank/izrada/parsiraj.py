import indeksi
import re,os,glob,json,sys,collections
CTX=re.compile(r'(?i)\b(promotrit|poslušaj|slušan|skladbi\b|ilustracij|slic[iu]|slik|kart[iauoe]\b|karata|zemljovid|crtež|graf|tablic|shem|dijagram|prikaz|fotografij|polazn|ulom|citat|tekst|izvor[aue]?\b|pjesm|primjer[aue]\b|zapis\w* |priloz|prilog|prilož|crt[ai]\b|snimk|glazben|notn|stih|karikatur|plakat|umjetničk\w+ djel|oznak|označen|podcrtan|istaknut|zadanom|gornj|donj|gore|sljedeć\w+ (tekst|opis|podat))')
JUNK=re.compile(r'(?i)\.indd|D-S\d|^\s*0?\d{1,3}\s*$|NCVVO|prazna stranica|^\s*\S+\.\d+\.HR|^\s*(povijest|geografija|kemija|biologija|fizika|sociologija|psihologija|politika i gospodarstvo|filozofija|logika|informatika|etika|vjeronauk|katolički vjeronauk|islamski vjeronauk|likovna umjetnost|glazbena umjetnost)\s*$|NE FOTOKOP|OBRAZAC SE')
Q=re.compile(r'^(\s{0,24})(\d{1,3})\.\s+(\S.*)$'); O=re.compile(r'(?:^|(?<=\s{2}))\s*([A-E])[.)]\s+(?=\S)')
def key(p):
  t=open(p,errors='ignore').read(); K={};T={}
  if re.search(r'I\. ?Zadat',t) or 1:
    for m in re.finditer(r'(?m)(?:^|\s)(\d{1,3})\.[ \t]*([A-E])(?![ \t]+[A-E]\b)(\.[ \t]+([^\n]+))?(?=\s|$)',t):
      n=int(m[1])
      if n in K:
        if K[n]!=m[2]:K[n]='?'
        continue
      K[n]=m[2]
      if m[4]:T[n]=re.sub(r'\s+',' ',m[4]).strip()
  bad=set(int(x) for x in re.findall(r'(?im)^\s*(\d{1,3})\.?[^\n]{0,60}(?:svi(?:ma)?\b|poništ|priznaj|bod se)',t))
  return {n:a for n,a in K.items() if a!='?' and n not in bad},T
def norm(s):
  s=re.sub(r'\(\d+ bod\w*\)','',s.replace('\uf0e0','→').replace('\uf0ae','→'));s=re.sub(r'[\uf000-\uf0ff\x00-\x08]','',s)
  return re.sub(r'\s+',' ',s.replace('\u00ad','').replace('\ufb01','fi').replace('\ufb02','fl').replace('ﬁ','fi')).strip()
def book(p):
  L=[]
  for l in open(p,errors='ignore').read().replace('\f','\n\n').split('\n'):
    l=re.sub(r'\s{4,}[A-E]\.\s*$','',l.rstrip())
    if re.fullmatch(r'\s*([A-E]\.?\s*)+',l) : L.append(None);continue   # stupac za označavanje
    if JUNK.search(l):L.append(None);continue
    L.append(l)
  L=[l for l in L if l is not None]
  out=[];cur=None;pre=[];blank=0
  def close():
    nonlocal cur
    if cur:out.append(cur)
    cur=None
  for l in L:
    if not l.strip():blank+=1;continue
    m=Q.match(l)
    if m and (len(l)-len(l.lstrip()))<=24 and not re.match(r'\s*\d+\.\s+[A-E]\s+[A-E]',l):
      close();cur={'n':int(m[2]),'q':[m[3]],'o':{},'last':None,'pre':' '.join(pre)[-400:],'gap':0,'ind':len(m[1])};pre=[];blank=0;continue
    if cur:
      ms=list(O.finditer(l))
      ok=[]
      exp=chr(65+len(cur['o']))
      for x in ms:
        if x[1]==exp:ok.append(x);exp=chr(ord(exp)+1)
      if ok and (l[:ok[0].start()].strip()=='' or cur['o']):
        for i,x in enumerate(ok):
          e=ok[i+1].start() if i+1<len(ok) else len(l)
          cur['o'][x[1]]=l[x.end():e];cur['last']=x[1]
        blank=0;continue
      if cur['last'] is None:
        cur['gap']=max(cur['gap'],blank);cur['q'].append(l);blank=0;continue
      if blank==0 and len(l)-len(l.lstrip())>cur['ind']:
        cur['o'][cur['last']]+=' '+l.strip();continue
      close();pre=[l.strip()];blank=0
    else:pre.append(l.strip());blank=0
  close();return out
HRW=re.compile(r'(?i)\b(koji|koja|koje|kako|je|se|od|navedenih|što|kojemu)\b')
FOR=re.compile(r'(?i)[\u0400-\u04ff]|\b(quale|quali|della|che|sono|melyik|hogyan|milyen|egy|ktorý|který|která|které|jaký|jsou|nebo|koga|šta|hemija|tačn\w+|sledeć\w+|hiljad\w+|evropsk\w+ unij\w+)\b')
def cro(t):return len(HRW.findall(t))-20*len(FOR.findall(t))
OLD=re.compile(r'(?i)(?:posljednj|protekl)\w+ (\w+ )?(godin|desetlje)|trenuta?č?no|danas\b|današnj\w+ (cijen|vlad|predsjed)|najnovij|aktualn|suvremen\w+ (cijen)|prema (podat|popis|procjen)')
LAW=re.compile(r'(?i)člani[ck]|europsk\w+ unij|\bEU\b|euroz|europ\w+ komisij|\bkun[aeu]\b|predsjednik (vlade|republike)|\b20[12]\d')
def pick(d):
  T=[f for f in glob.glob(d+'/*.txt') if not re.search(r'(?i) (ITA|IT|SRP|SR|SRB)\b',os.path.basename(f))]
  B=[];K=[]
  for f in T:
    t=open(f,errors='ignore').read()
    b=os.path.basename(f)
    if len(re.findall(r'(?m)^\s*A[.)]\s+\S',t))>=5 and len(t)>12000:B.append(f)
    elif len(key(f)[0])>=5 and not (re.search(r'(?i)list|koncept',b) or re.fullmatch(r'[A-Z]{3}\.txt',b)) :K.append(f)
  B.sort(key=lambda f:-cro(open(f,errors='ignore').read()))
  return B,K
if __name__=='__main__':
  for s in sys.argv[1:]:
    R=[];C=collections.Counter();chk=[0,0,[]]
    for d in sorted(glob.glob(s+'/*-*')):
      B,K=pick(d)
      if len(K)!=1 or len(B)!=1:
        C['rok bez jasnog para']+=1;print('  ?',d,len(B),len(K),[os.path.basename(x) for x in K][:4])
        if not(K and B):continue
      ky,tx=key(sorted(K,key=lambda f:-len(key(f)[0]))[0]);seen=set()
      for b in B[:1]:
        M=indeksi.words(b[:-4]+'.pdf') if any(True for _ in [0]) else {}
        for q in book(b):
          n=q['n']
          q['q']=[re.sub(r'\s{4,}[A-E]\.(?=\s|$)','',x) for x in q['q']]
          if len(q['o'])<3 or n not in ky or n in seen:C['bez para/ne MC']+=1;continue
          seen.add(n);t=re.sub(r'(?<=[\w.,)?]) [A-E]\.(?= (?!coli)[a-zčćšđž])| [A-E]\.$','',norm(' '.join(q['q'])));o=[norm(q['o'][k]) for k in sorted(q['o'])];a=ky[n]
          if a not in q['o']:C['ključ izvan ponuđenog']+=1;continue
          if n in tx:
            chk[0]+=1;x=norm(q['o'][a]);y=tx[n].rstrip('.')
            z=lambda v:re.sub(r'\W','',v.lower())[:14]
            if z(x)[:len(z(y))]==z(y)[:len(z(x))]:chk[1]+=1
            else:chk[2].append((d,n,x,y))
          r=None
          if CTX.search(t) or q['pre'] and re.search(r'(?i)(ilustr|slik|kart|tekst|tablic|promotrite|pročitajte)',q['pre']):r='traži prilog'
          elif len(t)>180 or max(map(len,o))>60:r='predugo'
          elif min(map(len,o))<1 or len(set(o))<len(o) or not re.search(r'[?…:.]$|\.\.\.$',t) or re.search(r' [1-4] [1-4] [1-4]',t):r='nečisto'
          elif re.search(r'[\uf000-\uf8ff\ufffd\x00-\x08]|_{2,}',t+''.join(o)):r='znakovi'
          if int(d.split('/')[1][:4])<=2017:
            t=re.sub(r'(?<=[a-zčćšđž,]) [A-E]\. (?=[a-zčćšđž0-9(])',' ',t)
            if s in('KEM','FIZ','BIO','GEO','INF'):t=re.sub(r'(?<=[a-zčćšđž,]) [A-E]\. (?=\S)',' ',t)
          if s=='INF' and re.search(r'[⋅∙·+] ?[A-D]\b|logičk\w+ (izraz|sklop|funkc)|\b[A-D] ?[⋅∙·]',t+' '+' '.join(o)):r='logički izraz'
          elif FOR.search(t+' '+' '.join(o)):r='drugi jezik'
          elif not r and OLD.search(t):r='zastarjelo'
          elif not r and s in('GEO','PIG','SOC') and LAW.search(t+' '.join(o)):r='zastarjelo'
          if not r:
            t,g=indeksi.apply(t,M);oo=[indeksi.apply(x,M) for x in o];o=[x for x,_ in oo]
            if s in('FIZ','KEM') and re.search(r'(^|\s)\d+ \d+ [A-Z][a-z]?\b|(^|\s)\d{2,3} [A-Z][a-z]?(\s|$)|\d[spdf] \d|\( \)| \d \d(\s|$)',' '.join([t]+o)):g=False
            if not g or not all(x for _,x in oo):r='indeksi'
            elif len(set(o))<len(o):r='nečisto'
          C[r or 'dobro']+=1
          y,k=os.path.basename(d).split('-');R.append(dict(s=s,y=int(y),k=k,n=n,q=t,o=o,a=a,r=r))
    json.dump(R,open(s+'.json','w'),ensure_ascii=False,indent=0)
    print(s,dict(C),'| provjera prema tekstu ključa',chk[0],chk[1],chk[2][:6])
