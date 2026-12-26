"""python3 -I dohvati.py POV [GEO ...] : preuzmi hrvatske pakete i izvuci PDF-ove u <predmet>/<godina>-<rok>/"""
import csv,sys,subprocess,zipfile,io,os,re,hashlib
from concurrent.futures import ThreadPoolExecutor
R=os.environ.get('ROKOVI','podaci/rokovi')+'/%s.csv'  # iz repozitorija Maturiraj/podaci
LANG=re.compile(r'(?i)(_|\b)(ITA|TAL|MAD|MAĐ|MAG|SRP|CES|ČES|CZ|HUN)(_|\b)|talijan|mađar|srpsk|češk|prilagođ|prijevod|glazbeni primjer')
def job(a):
  s,g,rok,url,ozn=a
  out=f'{s}/{g}-{rok}'
  mark=f"{out}/.{hashlib.md5(url.encode()).hexdigest()}"
  if os.path.exists(mark):return
  os.makedirs(out,exist_ok=True)
  d=subprocess.run(['curl','-sL','-m','90','--retry','2','-A','Mozilla/5.0',url],capture_output=True).stdout
  n=0
  try:
    if d[:4]=='%PDF'.encode():
      open(f'{out}/'+os.path.basename(url),'wb').write(d);n=1
    else:
      z=zipfile.ZipFile(io.BytesIO(d))
      for i in z.infolist():
        b=os.path.basename(i.filename)
        if b.lower().endswith('.pdf') and not b.startswith('._') and i.file_size<60e6:
          open(f'{out}/{b}','wb').write(z.read(i));n+=1
    open(mark,'w').write(url)
  except Exception as e:return f'{s} {g}-{rok} {url} {type(e).__name__} {len(d)}'
  return
J=[]
for s in sys.argv[1:]:
  for r in csv.DictReader(open(R%s,encoding='utf-8-sig')):
    if LANG.search(os.path.basename(r['URL'])) and s not in('TAL-A','TAL-B') or LANG.search(r['Izvorna oznaka']) and s not in('TAL-A','TAL-B'):continue
    if not r['URL'].lower().endswith(('.zip','.pdf')):continue
    J.append((s,r['Godina'],r['Rok'],r['URL'],r['Izvorna oznaka']))
with ThreadPoolExecutor(5) as t:
  E=[x for x in t.map(job,J) if x]
print(len(J),'paketa; greške:',len(E));print('\n'.join(E[:10]))
