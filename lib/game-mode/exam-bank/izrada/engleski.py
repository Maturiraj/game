"""Izdvaja rečenice s prazninom iz uređenih engleskih ispita modula ispiti. APP je put do sastavljene aplikacije."""
import json,glob,re,os
A=os.environ['APP']+'/';out=[]
for x in sorted(glob.glob(A+'content/eng/exams/*.json')):
  k=x.split('/')[-1][:-5];s=json.load(open(A+f'lib/data/eng/secrets/{k}.json'))
  for y in json.load(open(x))['qs']:
    if y['type']!='mc' or y['topic'] not in('reading_cloze4','use_mc','use_of_english') or not 3<=len(y['opts'])<=4:continue
    z=s[y['id']];q=y['q'];i=re.search(r'\n+\s*(A[ ).]\s*|Odaberi)',q);q=q[:i.start()] if i else q
    g=[t for t in q.split('\n') if re.search(r'_{2,}|…{2,}|\.{4,}',t)]
    if len(g)!=1:continue
    t=re.sub(r'\(\d+\)\s*','',g[0].strip()).strip().strip('"“”„').strip();t=re.sub(r'_{2,}|…{2,}|\.{4,}','____',t)
    if len(t)<=200 and len(t.split())>=6:out.append(dict(k=k,n=int(re.sub(r'\D','',y['id'])),q=t,o=y['opts'],a=z['sol']['cl'],exp=z.get('exp',''),topic=y['topic']))
json.dump(out,open('eng-sirovo.json','w'),ensure_ascii=False);print(len(out))
