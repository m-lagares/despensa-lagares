import re, json, sys
L = open('/tmp/ibge.txt', encoding='utf-8').read().split('\n')
def val(t):
    t=t.strip()
    if t in ('-',''): return None
    try: return float(t.replace('.','').replace(',', '.')) if re.match(r'^\d{1,3}(\.\d{3})+,\d+$',t) else float(t.replace(',', '.'))
    except: return None
row = re.compile(r'^(\d{7})\s+(\S.*?)\s{2,}(\d{1,2})\s{2,}(\S.*?)\s{2,}([\d,.\-]+(?:\s+[\d,.\-]+)*)\s*$')
tab = None; grupo = None; D = {}; ruins = 0; ordem = []
for ln in L:
    m = re.search(r'Tabela ([1-4]) - ', ln)
    if m and 'parte comestível' in ln: tab = int(m.group(1)); continue
    if re.search(r'Tabela 5 - ', ln) and 'parte comestível' in ln: tab = None
    if not tab: continue
    s = ln.strip()
    if re.match(r'^\d{7}\s', s):
        r = row.match(s)
        if not r: ruins += 1; print('RUIM', tab, s[:160], file=sys.stderr) if ruins < 15 else None; continue
        cod, desc, pc, prep, vals = r.groups(); v = [val(x) for x in vals.split()]
        k = (cod, pc)
        if k not in D: D[k] = dict(cod=cod, nome=desc.strip(), prep=prep.strip(), grupo=grupo); ordem.append(k)
        o = D[k]
        if tab == 1 and len(v) >= 5: o.update(kcal=v[0], prot=v[1], gord=v[2], carb=v[3], fibra=v[4])
        if tab == 2 and len(v) >= 9: o.update(col=v[0], sat=v[1], acucar=v[7])
        if tab == 3 and len(v) >= 11:
            ca, mg, mn, p, fe, na, naad, k_, cu, zn, se = v[:11]
            o.update(ca=ca, mg=mg, p=p, fe=fe, na=(na or 0) + (naad or 0) if (na is not None or naad is not None) else None, k=k_, zn=zn)
        if tab == 4:
            pass
    elif s and not re.search(r'\d', s) and len(s) < 50 and ln.startswith(' '*15) and 'Código' not in s and 'continua' not in s.lower() and '(' not in s and not re.search(r'Energia|Proteína|Lipíd|Coles|Cálcio|Vitamin|Açúcar|Sódio|Satura|Mag-|nésio|Tiamina|Retinol|Carboi|AG ', s):
        grupo = s
out = [D[k] for k in ordem]
print(len(out), 'ruins', ruins, file=sys.stderr)
json.dump(out, open('ibge.json','w'), ensure_ascii=False)
