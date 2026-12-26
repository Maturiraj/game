"""Iz veličine i položaja znakova u PDF-u vraća eksponente i indekse izgubljene u običnom tekstu."""
import fitz,collections,re
SUP=str.maketrans('0123456789+-−–=()nixabm','⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁻⁼⁽⁾ⁿⁱˣᵃᵇᵐ');SUB=str.maketrans('0123456789+-−–=()nixaeomt','₀₁₂₃₄₅₆₇₈₉₊₋₋₋₌₍₎ₙᵢₓₐₑₒₘₜ')
def words(pdf):
  """skup: običan zapis riječi -> označeni zapisi. Riječ s neprevodivim znakom daje None."""
  M=collections.defaultdict(set)
  d=fitz.open(pdf)
  for p in d:
    for b in p.get_text('rawdict',flags=0)['blocks']:
      L=[]
      for l in b.get('lines',[]):
        for s in l['spans']:
          for c in s['chars']:L.append((c['origin'][1],c['origin'][0],c['bbox'][2],s['size'],c['c'],s['flags']&1))
      if not L:continue
      # redci: grupiraj po osnovnici velikih znakova
      base=collections.Counter(round(x[3],1) for x in L).most_common(1)[0][0]
      big=sorted({round(x[0],1) for x in L if x[3]>=base*.86})
      rows=collections.defaultdict(list)
      for y,x0,x1,sz,ch,f in L:
        if not big:continue
        by=min(big,key=lambda v:abs(v-y))
        k='n'
        if sz<base*.86 and abs(y-by)<base:k='^' if y<by-base*.12 else '_' if y>by+base*.03 else 'n'
        elif f:k='^'
        rows[by].append((x0,x1,ch,k))
      for r in rows.values():
        r.sort();w=p2='';last=None;ok=True
        def fl():
          nonlocal w,p2,ok
          if p2:M[p2].add(w if ok else None)
          w=p2='';ok=True
        for x0,x1,ch,k in r:
          if ch.isspace() or last is not None and x0-last>base*.22:fl()
          if ch.isspace():last=x1;continue
          p2+=ch
          if k=='n':w+=ch
          else:
            t=ch.translate(SUP if k=='^' else SUB)
            if t==ch:ok=False
            w+=t
          last=x1
        fl()
  return M
def apply(text,M):
  """-> (tekst, pouzdano)"""
  out=[];good=True
  for t in text.split(' '):
    v=M.get(t)
    if v is None:
      core=t.strip('.,;:?!()');v2=M.get(core)
      if v2 is not None and len(v2)==1 and None not in v2:out.append(t.replace(core,next(iter(v2))));continue
      if re.search(r'\d',t) and not re.fullmatch(r'[(„]?[\d.,:%–/−-]+[.,;:?!)%”]*',t):good=False
      out.append(t);continue
    if len(v)>1 or None in v:
      good=False;out.append(t)
    else:out.append(next(iter(v)))
  return ' '.join(out),good
