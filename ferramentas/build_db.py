import json, re
taco = [f for f in json.load(open('taco.json')) if f.get('kcal') is not None]
ibge = json.load(open('ibge.json'))
K = ['kcal','prot','carb','gord','fibra','sat','acucar','col','na','k','ca','fe','mg','zn','p','vitc']
def r(v):
    if v is None: return None
    return round(v, 2) if abs(v) < 10 else round(v, 1)
rows = []
for f in taco:
    rows.append(['t%d' % f['id'], f['nome'], 'T', f['cat']] + [r(f.get(k)) for k in K])
seen = set()
for f in ibge:
    prep = f['prep']; nome = f['nome'] + ('' if prep == 'Não se aplica' else ', ' + prep.replace('(a)', '').lower())
    key = (nome.lower(), tuple(r(f.get(k)) for k in K))
    if key in seen: continue
    seen.add(key)
    rows.append(['i%s_%s' % (f['cod'], 0), nome, 'I', f.get('grupo')] + [r(f.get(k)) for k in K])
# ids únicos
ids = {}
for row in rows:
    b = row[0]; n = ids.get(b, 0); ids[b] = n + 1
    if row[2] == 'I': row[0] = '%s%d' % (b[:-1], n)
FCY = [  # fator de cocção (peso pronto ÷ peso cru) — Oliveira, Santos & Oliveira (2023), Guia Prático de Indicadores de Pré-preparo e Preparo dos Alimentos, Ed. Scienza
 ['Arroz arbóreo, cozido', 2.40], ['Arroz branco, cozido', 2.86], ['Arroz integral, cozido', 2.39], ['Arroz parboilizado, cozido', 3.13],
 ['Macarrão espaguete nº 8, cozido', 2.44], ['Macarrão parafuso, cozido', 2.40], ['Macarrão penne, cozido', 2.70],
 ['Carne bovina, patinho moído, refogado', 0.74], ['Frango, peito (filé) desfiado, cozido', 0.52], ['Frango, peito (filé), grelhado', 0.82],
 ['Carne suína, lombo, cozido', 0.90], ['Carne suína, pernil, grelhado', 0.72], ['Peixe, filé de tilápia, grelhado', 0.76],
 ['Bacon, frito', 0.65], ['Calabresa, frita', 0.68], ['Maçã descascada, cozida', 0.94],
 ['Abobrinha italiana, cozida', 0.85], ['Abobrinha italiana, grelhada', 0.89], ['Batata-doce chips, frita', 1.94], ['Batata inglesa, assada', 0.89], ['Batata inglesa, cozida', 0.97],
 ['Berinjela, cozida', 1.08], ['Brócolis, cozido', 1.25], ['Cebola em rodelas, grelhada', 0.71], ['Cenoura, cozida', 0.87], ['Chuchu, refogado', 0.91], ['Pimentão, refogado', 0.70],
 ['Repolho em tiras grossas, cozido', 1.03], ['Tomate em cubos, cozido', 0.83],
 ['Feijão carioca, cozido com caldo', 1.81], ['Feijão carioca, tropeiro', 2.15], ['Feijão preto, cozido com caldo', 1.89], ['Proteína de soja texturizada, hidratada/cozida', 1.07],
 ['Ovo de galinha inteiro, cozido', 0.82], ['Ovo de galinha inteiro, omelete', 0.80]]
FC = [  # fator de correção (peso bruto ÷ peso líquido/limpo) — mesma fonte
 ['Carne bovina, colchão mole (bife)', 1.01], ['Carne bovina, patinho moído', 1.00], ['Frango, peito (filé) para desfiar', 1.02], ['Frango, peito (filé) inteiro', 1.12],
 ['Carne suína, lombo', 1.14], ['Carne suína, pernil', 1.14], ['Peixe, filé de tilápia', 1.00], ['Bacon', 1.00], ['Calabresa', 1.03], ['Linguiça de frango', 1.40],
 ['Banana prata, em rodelas', 1.50], ['Limão', 1.54], ['Maçã, descascada', 1.27], ['Manga', 1.41], ['Melão', 1.05], ['Morango', 1.01], ['Pera, descascada', 1.18],
 ['Abobrinha italiana', 1.27], ['Alface americana, picada', 1.45], ['Alho (condimento)', 1.11], ['Alho-poró', 2.35], ['Batata-doce (chips)', 1.13], ['Batata inglesa, descascada', 1.21],
 ['Berinjela', 1.21], ['Brócolis', 1.43], ['Cebola (condimento)', 1.11], ['Cebola, descascada, em rodelas', 1.19], ['Cebolinha/cheiro-verde (condimento)', 1.00],
 ['Cenoura, descascada, em rodelas', 1.23], ['Cenoura, descascada, ralada', 2.00], ['Chuchu', 1.47], ['Couve, fatiada', 1.61], ['Pepino, fatiado', 1.01], ['Pimentão', 1.20],
 ['Repolho em tiras grossas', 1.11], ['Repolho, picado', 1.23], ['Tomate com casca', 1.14], ['Tomate-cereja', 1.00], ['Tomate em cubos', 1.04],
 ['Feijão carioca', 1.00], ['Feijão preto', 0.90], ['Nozes', 1.00], ['Proteína de soja texturizada', 1.00], ['Ovo de galinha inteiro', 1.00]]
js = '// BASE DE ALIMENTOS — gerada por dados/build_db.py. Não editar à mão.\n'
js += '// Fontes: TACO 4ª ed. revisada e ampliada (NEPA/UNICAMP, 2011) e IBGE, POF 2008-2009: Tabelas de Composição Nutricional dos Alimentos Consumidos no Brasil (2011).\n'
js += '// Valores por 100 g de parte comestível. null = não analisado/sem dado. TACO "Tr" (traços) = 0. IBGE: sódio inclui o sódio de adição (sal do preparo).\n'
js += 'export const CAMPOS = ' + json.dumps(['id','nome','fonte','grupo'] + K) + ';\n'
js += 'export const FONTES = {"T": "TACO 4ª ed. (NEPA/UNICAMP, 2011)", "I": "IBGE – POF 2008-2009 (2011)"};\n'
js += 'export const ALIMENTOS = [\n' + ',\n'.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) for x in rows) + '\n];\n'
js += '// Fatores de cocção (FCy = peso pronto ÷ peso cru) e de correção (FC = peso bruto ÷ peso limpo).\n// Fonte: Oliveira DF, Santos VS, Oliveira TC. Guia Prático de Indicadores de Pré-preparo e Preparo dos Alimentos – Fator de Correção e Fator de Cocção. São Carlos: Scienza, 2023. DOI 10.26626/9786556681047.2023B0001\n'
js += 'export const FONTE_FATORES = "Guia Prático de Indicadores de Pré-preparo e Preparo dos Alimentos (Oliveira, Santos & Oliveira, 2023)";\n'
js += 'export const FCY = ' + json.dumps(FCY, ensure_ascii=False) + ';\n'
js += 'export const FC = ' + json.dumps(FC, ensure_ascii=False) + ';\n'
open('/home/claude/alimentos.js', 'w').write(js)
print(len(rows), 'alimentos', len(js)//1024, 'KB')
