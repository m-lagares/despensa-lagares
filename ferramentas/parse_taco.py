import re, json, sys
L = open('/tmp/taco.txt', encoding='utf-8').read().split('\n')
def val(t):
    t = t.strip().rstrip('*').rstrip('a').strip()
    if t == 'Tr': return 0.0
    try: return float(t.replace(',', '.'))
    except: return None
CATS={'Cereais e derivados','Verduras, hortaliças e derivados','Frutas e derivados','Gorduras e óleos','Pescados e frutos do mar','Carnes e derivados','Leite e derivados','Bebidas (alcoólicas e não alcoólicas)','Ovos e derivados','Produtos açucarados','Miscelâneas','Outros alimentos industrializados','Alimentos preparados','Leguminosas e derivados','Nozes e sementes'}
foods = {}; cat = None; mode = None; cols1 = cols2 = None
N1 = ['umid','kcal','kj','prot','gord','col','carb','fibra','cinz','ca','mg']
N2 = ['mn','p','fe','na','k','cu','zn','ret','re','rae','tia','rib','pir','nia','vitc']
def assign(ln, cols, names, minpos):
    o = {}
    for mm in re.finditer(r'\S+', ln):
        if mm.start() < minpos: continue
        j = min(range(len(cols)), key=lambda k: abs(cols[k]-mm.end()))
        o[names[j]] = val(mm.group(0))
    return o
for ln in L:
    if 'Descrição dos alimentos' in ln:
        mode = 1; cols1 = [m.end() for m in re.finditer(r'\((?:%|kcal|kJ|g|mg)\)', ln)]; continue
    if re.search(r'Alimento\s+\(mg\)\s+\(mg\)', ln):
        mode = 2; cols2 = [m.end() for m in re.finditer(r'\((?:mg|µg)\)', ln)]; continue
    if re.match(r'^\s*Tabela [2-9]', ln): mode = None
    if mode == 1 and len(cols1) == 11:
        m = re.match(r'^\s{0,6}(\d{1,3})\s{2,}(\S.*?)(\s{2,}|$)', ln)
        if m:
            n = int(m.group(1)); 
            if n in foods: continue
            d = assign(ln, cols1, N1, cols1[0] - 9)
            foods[n] = dict(id=n, nome=m.group(2).strip(), cat=cat, **{k: d.get(k) for k in ['kcal','prot','gord','col','carb','fibra','ca','mg']})
        elif ln.strip() in CATS:
            cat = ln.strip()
    elif mode == 2 and cols2 and len(cols2) == 15:
        m = re.match(r'^\s*(\d{1,3})(\s|$)', ln)
        if m:
            n = int(m.group(1))
            if n not in foods or 'na' in foods[n]: continue
            d = assign(ln, cols2, N2, m.end())
            for k in ['p','fe','na','k','zn','vitc']: foods[n][k] = d.get(k)
print(len(foods), [i for i in range(1,598) if i not in foods], file=sys.stderr)
json.dump(list(foods.values()), open('taco.json','w'), ensure_ascii=False)
