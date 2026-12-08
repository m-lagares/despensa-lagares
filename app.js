import { SECOES, ICONES, LOCAIS, GRUPOS, UNIDADES } from './catalog.js';
import { FIREBASE_CONFIG, CASA_ID } from './config.js';

const VERSAO = '1.0.0';
const FB = 'https://www.gstatic.com/firebasejs/13.4.0/';
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const slug = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'item';
const brl = v => (v == null || v === '' || isNaN(v)) ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const num = v => { if (v === '' || v == null) return null; const n = Number(String(v).replace(',', '.')); return isNaN(n) ? null : n; };
const hoje = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// Validade: aceita AAAA-MM-DD ou AAAA-MM (mês = último dia do mês)
function dataVal(v) {
  if (!v) return null;
  let m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(v);
  if (!m) return null;
  const y = +m[1], mo = +m[2];
  const d = m[3] ? new Date(y, mo - 1, +m[3]) : new Date(y, mo, 0);
  d.setHours(0, 0, 0, 0); return d;
}
function fmtVal(v) {
  if (!v) return 'sem validade';
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(v); if (!m) return v;
  return m[3] ? `${m[3]}/${m[2]}/${m[1]}` : `${m[2]}/${m[1]}`;
}
const fmtData = v => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : (v || '—'); };
const diasAte = v => { const d = dataVal(v); return d ? Math.round((d - hoje()) / 864e5) : null; };

// ---------------- Camada de dados (Firebase ou modo local) ----------------
const COLS = ['lista', 'catalogo', 'listas', 'despensa', 'compras', 'config'];
const S = { user: null, tab: 'lista', online: true, data: Object.fromEntries(COLS.map(c => [c, []])), ui: { lista: 'principal', secao: 'todas', busca: '', dFiltro: 'todos', dLocal: 'todos', dBusca: '', cBusca: '', cModo: 'compras', agrupar: true } };
let DB = null;

async function iniciarFirebase() {
  const [{ initializeApp }, auth, fs] = await Promise.all([
    import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-firestore.js')
  ]);
  const app = initializeApp(FIREBASE_CONFIG);
  const db = fs.initializeFirestore(app, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) });
  const a = auth.getAuth(app);
  const base = ['casas', CASA_ID];
  const col = c => fs.collection(db, ...base, c);
  const ref = (c, id) => fs.doc(db, ...base, c, id);
  return {
    auth: a, authMod: auth,
    login: async () => {
      const p = new auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
      try { await auth.signInWithPopup(a, p); }
      catch (e) { if (/popup|cancel|blocked/i.test(e.code || '')) await auth.signInWithRedirect(a, p); else throw e; }
    },
    logout: () => auth.signOut(a),
    onUser: cb => { auth.getRedirectResult(a).catch(() => { }); return auth.onAuthStateChanged(a, cb); },
    sub: (c, cb, onErr) => fs.onSnapshot(col(c), { includeMetadataChanges: true }, snap => {
      cb(snap.docs.map(d => ({ id: d.id, ...d.data() })), snap.metadata);
    }, onErr),
    set: (c, id, data, merge = true) => fs.setDoc(ref(c, id), { ...data, _em: Date.now(), _por: S.user?.displayName?.split(' ')[0] || '' }, { merge }),
    add: (c, data) => { const id = uid(); return fs.setDoc(ref(c, id), { ...data, _em: Date.now(), _por: S.user?.displayName?.split(' ')[0] || '' }).then(() => id); },
    del: (c, id) => fs.deleteDoc(ref(c, id)),
    get: async (c, id) => { const s = await fs.getDoc(ref(c, id)); return s.exists() ? { id: s.id, ...s.data() } : null; },
    all: async c => (await fs.getDocs(col(c))).docs.map(d => ({ id: d.id, ...d.data() })),
    batch: async ops => { for (let i = 0; i < ops.length; i += 400) { const b = fs.writeBatch(db); ops.slice(i, i + 400).forEach(o => o.del ? b.delete(ref(o.c, o.id)) : b.set(ref(o.c, o.id), { ...o.data, _em: Date.now() }, { merge: true })); await b.commit(); } }
  };
}

function iniciarLocal() {
  // Modo de demonstração sem nuvem (quando config.js não tem chave). Dados ficam só neste aparelho.
  const K = 'casa-local-';
  const ch = 'BroadcastChannel' in window ? new BroadcastChannel('casa') : null;
  const subs = {};
  const read = c => { try { return JSON.parse(localStorage.getItem(K + c) || '{}'); } catch { return {}; } };
  const write = (c, o) => { localStorage.setItem(K + c, JSON.stringify(o)); emit(c); ch?.postMessage(c); };
  const emit = c => (subs[c] || []).forEach(cb => cb(Object.entries(read(c)).map(([id, v]) => ({ id, ...v })), { hasPendingWrites: false, fromCache: false }));
  ch && (ch.onmessage = e => emit(e.data));
  const user = { displayName: 'Modo local', email: 'local' };
  return {
    local: true,
    login: async () => { }, logout: async () => { },
    onUser: cb => { setTimeout(() => cb(user), 0); },
    sub: (c, cb) => { (subs[c] ||= []).push(cb); setTimeout(() => emit(c), 0); },
    set: async (c, id, data, merge = true) => { const o = read(c); o[id] = merge ? { ...(o[id] || {}), ...data, _em: Date.now() } : { ...data, _em: Date.now() }; write(c, o); },
    add: async (c, data) => { const id = uid(); const o = read(c); o[id] = { ...data, _em: Date.now() }; write(c, o); return id; },
    del: async (c, id) => { const o = read(c); delete o[id]; write(c, o); },
    get: async (c, id) => { const o = read(c)[id]; return o ? { id, ...o } : null; },
    all: async c => Object.entries(read(c)).map(([id, v]) => ({ id, ...v })),
    batch: async ops => { const by = {}; ops.forEach(op => { const o = by[op.c] ||= read(op.c); if (op.del) delete o[op.id]; else o[op.id] = { ...(o[op.id] || {}), ...op.data }; }); Object.entries(by).forEach(([c, o]) => write(c, o)); }
  };
}

// ---------------- Utilidades de interface ----------------
function toast(msg, ms = 2600) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), ms); }
function sheet(titulo, html, onMount) {
  const bg = document.createElement('div'); bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet"><div class="hd"><h3>${titulo}</h3><button class="x" data-close>✕</button></div><div class="bd">${html}</div></div>`;
  const close = () => bg.remove();
  bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-close]')) close(); });
  document.body.appendChild(bg);
  onMount?.(bg.querySelector('.bd'), close);
  return close;
}
// Apagar com dois toques
function duploToque(btn, acao) {
  if (btn.dataset.armed) { acao(); return; }
  const txt = btn.textContent; btn.dataset.armed = 1; btn.textContent = 'Toque de novo p/ confirmar';
  setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = txt; } }, 3000);
}
const cfg = () => Object.fromEntries(S.data.config.map(d => [d.id, d]));
const avisoDias = () => num(cfg().geral?.avisoDias) ?? 30;

// Imagem → JPEG comprimido (dataURL)
function comprimir(file, max = 1400, q = 0.72) {
  return new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const r = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      let out = c.toDataURL('image/jpeg', q);
      while (out.length > 900000 && q > 0.3) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
      res(out);
    };
    img.onerror = rej; img.src = url;
  });
}
function escolherFoto(multiple = false) {
  return new Promise(res => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = multiple;
    i.onchange = () => res([...i.files]); i.click();
  });
}

// ---------------- Leitura de fotos com Gemini ----------------
let modeloCache = null;
async function modeloGemini(key) {
  const fixo = cfg().privado?.geminiModelo; if (fixo) return fixo;
  if (modeloCache) return modeloCache;
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=${encodeURIComponent(key)}`);
    const j = await r.json();
    const ok = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map(m => m.name.replace('models/', ''))
      .filter(n => /^gemini-\d+(\.\d+)?-flash$/.test(n));
    ok.sort((a, b) => parseFloat(b.split('-')[1]) - parseFloat(a.split('-')[1]));
    modeloCache = ok[0] || 'gemini-flash-latest';
  } catch { modeloCache = 'gemini-flash-latest'; }
  return modeloCache;
}
async function gemini(prompt, dataUrls) {
  const key = cfg().privado?.geminiKey;
  if (!key) throw new Error('Configure a chave do Gemini em Mais → Configurações.');
  const model = await modeloGemini(key);
  const parts = [{ text: prompt }, ...dataUrls.map(u => ({ inline_data: { mime_type: 'image/jpeg', data: u.split(',')[1] } }))];
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: 'application/json', temperature: 0.1 } })
  });
  const j = await r.json();
  if (j.error) throw new Error(`Gemini (${model}): ${j.error.message}`);
  const txt = j.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
  return JSON.parse(txt.replace(/^```json|```$/g, '').trim());
}
const P_PRODUTO = `Você lê fotos de embalagens de produtos de mercado brasileiros (pode haver frente e verso). Responda SOMENTE JSON:
{"produto": "nome genérico em português (ex.: Feijão carioca)", "marca": "", "categoria": "uma de: Despensa, Geladeira, Freezer, Hortifruti, Proteínas, Mercearia e outros, Bebidas, Lavanderia, Cozinha, Banheiro, Limpeza geral, Cabelos, Corpo, Higiene bucal, Cuidados pessoais", "grupo": "Alimentação | Limpeza | Higiene pessoal", "quantidade": número do peso/volume líquido por embalagem, "unidade": "g|kg|ml|L|un", "validade": "AAAA-MM-DD ou AAAA-MM se só mês/ano; vazio se não estiver legível", "local": "Armário|Geladeira|Freezer", "obs": "observações curtas, ex. dúvida em algum dígito"}
Regras: NÃO invente. Se a validade não estiver legível, deixe "". Datas impressas como DD/MM/AA → 20AA. "VAL", "BB", "VENCE", "Válido até" indicam validade; "FAB" é fabricação (ignore).`;
const P_NOTA = `Você lê fotos de cupons fiscais (NFC-e) de supermercados brasileiros. Responda SOMENTE JSON:
{"mercado": "nome fantasia ou razão social", "data": "AAAA-MM-DD", "total": valor pago final, "desconto": desconto total ou 0, "itens": [{"nomeNota": "descrição como impressa", "produto": "nome genérico legível em português (ex.: Manteiga Italac 500 g)", "qtd": número, "un": "un|kg|g|L", "precoUnit": número, "total": valor do item, "desconto": desconto do item ou 0, "secao": "hortifruti|padaria|carnes|frios|mercearia|temperos|congelados|bebidas|limpeza|higiene|outros"}]}
Regras: NÃO invente. Use ponto decimal. Se um valor estiver ilegível, use null.`;

// ---------------- Lista de compras ----------------
function listasTodas() { return [{ id: 'principal', nome: 'Casa', icone: '🏡' }, ...S.data.listas.sort((a, b) => (a.nome || '').localeCompare(b.nome || ''))]; }
function catalogoTodo() {
  const base = SECOES.flatMap(s => s.itens.map(([nome, icone]) => ({ nome, icone, secao: s.id })));
  const extra = S.data.catalogo.map(c => ({ nome: c.nome, icone: c.icone || '🛒', secao: c.secao || 'outros', custom: c.id }));
  const vistos = new Set(); return [...extra, ...base].filter(i => { const k = norm(i.nome); if (vistos.has(k)) return false; vistos.add(k); return true; });
}
const secaoDe = id => SECOES.find(s => s.id === id) || SECOES.at(-1);
const ativosDa = lid => S.data.lista.filter(i => (i.listaId || 'principal') === lid);
const idItem = (lid, nome) => `${lid}__${slug(nome)}`;
async function alternar(nome, icone, secao, lid = S.ui.lista) {
  const id = idItem(lid, nome);
  if (S.data.lista.find(i => i.id === id)) { await DB.del('lista', id); lembrarRecente(nome, icone, secao); }
  else await DB.set('lista', id, { listaId: lid, nome, icone, secao, spec: '' }, false);
}
function lembrarRecente(nome, icone, secao) {
  let r = JSON.parse(localStorage.getItem('recentes') || '[]').filter(x => norm(x.nome) !== norm(nome));
  r.unshift({ nome, icone, secao }); localStorage.setItem('recentes', JSON.stringify(r.slice(0, 16)));
}

function vLista() {
  const lid = S.ui.lista, ativos = ativosDa(lid), aSet = new Set(ativos.map(a => norm(a.nome)));
  const busca = norm(S.ui.busca);
  const cat = catalogoTodo();
  const tile = (i, on) => `<button class="tile ${on ? 'on' : ''}" data-act="tog" data-n="${esc(i.nome)}" data-i="${esc(i.icone)}" data-s="${esc(i.secao)}">
      <span class="e">${i.icone}</span><span class="n">${esc(i.nome)}</span>${on && i.spec ? `<span class="s">${esc(i.spec)}</span>` : ''}${on && i.desp ? '<span class="flag">🥫</span>' : ''}</button>`;
  let html = `<div class="chips">${listasTodas().map(l => `<button class="chip ${l.id === lid ? 'on' : ''}" data-act="lista" data-id="${l.id}">${l.icone || '📝'} ${esc(l.nome)}${ativosDa(l.id).length ? ` · ${ativosDa(l.id).length}` : ''}</button>`).join('')}<button class="chip" data-act="novaLista">＋ Lista</button></div>
  <input class="search" id="busca" placeholder="Buscar ou adicionar item…" value="${esc(S.ui.busca)}" autocomplete="off">`;
  if (busca) {
    const achados = cat.filter(i => norm(i.nome).includes(busca)).slice(0, 40);
    const exato = cat.some(i => norm(i.nome) === busca);
    html += `<h2>Resultados</h2><div class="grid">${achados.map(i => tile({ ...i, ...ativos.find(a => norm(a.nome) === norm(i.nome)) }, aSet.has(norm(i.nome)))).join('')}
      ${exato ? '' : `<button class="tile add" data-act="novoItem"><span class="e">＋</span><span class="n">Criar “${esc(S.ui.busca)}”</span></button>`}</div>`;
  } else {
    html += `<h2 class="row"><span class="grow">Na lista (${ativos.length})</span>${ativos.length ? `<button class="btn ghost sm" data-act="agrupar">${S.ui.agrupar ? 'Sem seções' : 'Por seção'}</button> <button class="btn ghost sm" data-act="compartilharLista">Copiar</button>` : ''}</h2>`;
    if (!ativos.length) html += `<div class="empty">Lista vazia. Toque nos itens abaixo para adicionar.</div>`;
    else if (S.ui.agrupar) {
      SECOES.forEach(s => { const it = ativos.filter(a => (a.secao || 'outros') === s.id); if (it.length) html += `<div class="small mute" style="margin:8px 2px 4px">${s.icone} ${s.nome}</div><div class="grid">${it.map(a => tile(a, true)).join('')}</div>`; });
    } else html += `<div class="grid">${ativos.map(a => tile(a, true)).join('')}</div>`;
    html += `<p class="small mute" style="margin:6px 2px">Toque = comprado/remover · Segure = quantidade/observação</p>`;
    const rec = JSON.parse(localStorage.getItem('recentes') || '[]').filter(r => !aSet.has(norm(r.nome)));
    if (rec.length) html += `<h2>Recentes</h2><div class="grid">${rec.slice(0, 8).map(r => tile(r, false)).join('')}</div>`;
    const sec = S.ui.secao;
    html += `<h2>Catálogo</h2><div class="chips"><button class="chip ${sec === 'todas' ? 'on' : ''}" data-act="secao" data-id="todas">Todas</button>${SECOES.map(s => `<button class="chip ${sec === s.id ? 'on' : ''}" data-act="secao" data-id="${s.id}">${s.icone} ${s.nome}</button>`).join('')}</div>`;
    (sec === 'todas' ? SECOES : [secaoDe(sec)]).forEach(s => {
      const it = cat.filter(i => i.secao === s.id && !aSet.has(norm(i.nome)));
      if (it.length) html += `<div class="small mute" style="margin:10px 2px 5px">${s.icone} ${s.nome}</div><div class="grid">${it.map(i => tile(i, false)).join('')}</div>`;
    });
  }
  return html;
}

function editarItemLista(nome) {
  const it = ativosDa(S.ui.lista).find(a => norm(a.nome) === norm(nome)); if (!it) return;
  const naDesp = S.data.despensa.filter(d => !d.descartado && norm(d.produto).includes(norm(nome).split(' ')[0]));
  sheet(`${it.icone} ${esc(it.nome)}`, `
    <label class="f"><span>Quantidade / observação</span><input id="spec" value="${esc(it.spec || '')}" placeholder="ex.: 2 kg, marca X, a mais barata"></label>
    ${naDesp.length ? `<div class="alert">Na despensa: ${naDesp.map(d => `${esc(d.produto)} (${esc(d.quantidade ?? '?')} ${esc(d.unidade || '')}${d.validade ? ', val. ' + fmtVal(d.validade) : ''})`).join('; ')}</div>` : ''}
    <div class="row"><button class="btn grow" id="ok">Salvar</button><button class="btn red" id="rm">Remover</button></div>`, (b, close) => {
    $('#ok', b).onclick = async () => { await DB.set('lista', it.id, { spec: $('#spec', b).value.trim() }); close(); };
    $('#rm', b).onclick = async () => { await DB.del('lista', it.id); close(); };
  });
}
function novoItemCatalogo(nomeIni = '') {
  let icone = '🛒';
  sheet('Novo item', `
    <label class="f"><span>Nome</span><input id="nm" value="${esc(nomeIni)}"></label>
    <label class="f"><span>Seção do mercado</span><select id="sc">${SECOES.map(s => `<option value="${s.id}">${s.icone} ${s.nome}</option>`).join('')}</select></label>
    <span class="small mute">Ícone</span><div class="icongrid" id="ig">${ICONES.map(i => `<button data-i="${i}" class="${i === icone ? 'on' : ''}">${i}</button>`).join('')}</div>
    <label class="f" style="margin-top:8px"><span>…ou digite/cole um emoji</span><input id="em" maxlength="4" placeholder="🍰"></label>
    <button class="btn" style="width:100%" id="ok">Criar e adicionar à lista</button>`, (b, close) => {
    $('#ig', b).onclick = e => { const x = e.target.closest('button'); if (!x) return; icone = x.dataset.i; b.querySelectorAll('#ig button').forEach(y => y.classList.toggle('on', y === x)); };
    $('#ok', b).onclick = async () => {
      const nome = $('#nm', b).value.trim(); if (!nome) return;
      const ic = $('#em', b).value.trim() || icone, sc = $('#sc', b).value;
      await DB.set('catalogo', slug(nome), { nome, icone: ic, secao: sc });
      await DB.set('lista', idItem(S.ui.lista, nome), { listaId: S.ui.lista, nome, icone: ic, secao: sc, spec: '' });
      S.ui.busca = ''; close(); render();
    };
  });
}
function novaLista() {
  let icone = '🎉';
  sheet('Nova lista', `<label class="f"><span>Nome (ex.: Churrasco, Viagem praia)</span><input id="nm"></label>
    <div class="icongrid" id="ig">${['🎉', '✈️', '🏕️', '🍖', '🎂', '🎄', '🏖️', '🍷', '🧺', '📝'].map(i => `<button data-i="${i}" class="${i === icone ? 'on' : ''}">${i}</button>`).join('')}</div>
    <button class="btn" style="width:100%;margin-top:10px" id="ok">Criar</button>`, (b, close) => {
    $('#ig', b).onclick = e => { const x = e.target.closest('button'); if (!x) return; icone = x.dataset.i; b.querySelectorAll('#ig button').forEach(y => y.classList.toggle('on', y === x)); };
    $('#ok', b).onclick = async () => { const nome = $('#nm', b).value.trim(); if (!nome) return; const id = await DB.add('listas', { nome, icone }); S.ui.lista = id; close(); render(); };
  });
}
function opcoesLista(lid) {
  if (lid === 'principal') return;
  const l = S.data.listas.find(x => x.id === lid); if (!l) return;
  sheet(`${l.icone} ${esc(l.nome)}`, `<div class="row"><button class="btn sec grow" id="lim">Esvaziar itens</button><button class="btn red grow" id="del">Apagar lista</button></div>`, (b, close) => {
    $('#lim', b).onclick = e => duploToque(e.target, async () => { await DB.batch(ativosDa(lid).map(i => ({ c: 'lista', id: i.id, del: true }))); close(); });
    $('#del', b).onclick = e => duploToque(e.target, async () => { await DB.batch(ativosDa(lid).map(i => ({ c: 'lista', id: i.id, del: true }))); await DB.del('listas', lid); S.ui.lista = 'principal'; close(); render(); });
  });
}

// ---------------- Despensa ----------------
function statusDe(d) {
  if (d.descartado) return { k: 'desc', t: 'Descartado', c: 'b-gry' };
  const dias = diasAte(d.validade);
  if (dias != null && dias < 0) return { k: 'venc', t: `Vencido há ${-dias} d`, c: 'b-red' };
  if (dias != null && dias <= avisoDias()) return { k: 'prox', t: dias === 0 ? 'Vence hoje' : `Vence em ${dias} d`, c: 'b-amb' };
  const baixo = (d.estoqueMin != null && d.quantidade != null && Number(d.quantidade) <= Number(d.estoqueMin)) || (d.estado === 'aberto' && d.pct != null && d.pct <= 20);
  if (baixo) return { k: 'baixo', t: 'Estoque baixo', c: 'b-blu' };
  return { k: 'ok', t: 'Normal', c: 'b-grn' };
}
function contagemAlertas() { return S.data.despensa.filter(d => ['venc', 'prox'].includes(statusDe(d).k)).length; }

function vDespensa() {
  const all = S.data.despensa;
  const st = all.map(d => [d, statusDe(d)]);
  const cnt = k => st.filter(([, s]) => s.k === k).length;
  const f = S.ui.dFiltro, loc = S.ui.dLocal, b = norm(S.ui.dBusca);
  let itens = st.filter(([d, s]) => (f === 'todos' ? s.k !== 'desc' : f === 'desc' ? s.k === 'desc' : s.k === f) && (loc === 'todos' || d.local === loc) && (!b || norm(`${d.produto} ${d.marca} ${d.categoria}`).includes(b)));
  const ordem = { venc: 0, prox: 1, baixo: 2, ok: 3, desc: 4 };
  itens.sort(([a, sa], [c, sc]) => ordem[sa.k] - ordem[sc.k] || ((dataVal(a.validade) || 9e15) - (dataVal(c.validade) || 9e15)) || (a.produto || '').localeCompare(c.produto || ''));
  const locais = [...new Set(all.map(d => d.local).filter(Boolean))];
  let html = `<div class="kpis">
    <button class="kpi ${f === 'todos' ? 'on' : ''}" data-act="dF" data-id="todos"><b>${all.length - cnt('desc')}</b><span>Itens</span></button>
    <button class="kpi ${f === 'venc' ? 'on' : ''}" data-act="dF" data-id="venc"><b style="color:var(--red)">${cnt('venc')}</b><span>Vencidos</span></button>
    <button class="kpi ${f === 'prox' ? 'on' : ''}" data-act="dF" data-id="prox"><b style="color:var(--amb)">${cnt('prox')}</b><span>Vencendo</span></button>
    <button class="kpi ${f === 'baixo' ? 'on' : ''}" data-act="dF" data-id="baixo"><b style="color:var(--blu)">${cnt('baixo')}</b><span>Baixo</span></button></div>
  <input class="search" id="dBusca" placeholder="Buscar na despensa…" value="${esc(S.ui.dBusca)}">
  <div class="chips"><button class="chip ${loc === 'todos' ? 'on' : ''}" data-act="dL" data-id="todos">Todos os locais</button>${locais.map(l => `<button class="chip ${loc === l ? 'on' : ''}" data-act="dL" data-id="${esc(l)}">${esc(l)}</button>`).join('')}<button class="chip ${f === 'desc' ? 'on' : ''}" data-act="dF" data-id="desc">🗑️ Descartados (${cnt('desc')})</button></div>
  <p class="small mute" style="margin:0 2px 8px">Aviso de vencimento: ${avisoDias()} dias antes · mudar em Mais</p>
  <div class="list">`;
  if (!itens.length) html += `<div class="empty">Nada por aqui.</div>`;
  itens.forEach(([d, s]) => {
    html += `<div class="it" data-act="dEdit" data-id="${d.id}">
      ${d.thumb ? `<img class="thumb" src="${d.thumb}">` : `<div class="e">${d.icone || '🥫'}</div>`}
      <div class="grow"><div class="t">${esc(d.produto)}${d.marca ? ` <span class="mute" style="font-weight:400">· ${esc(d.marca)}</span>` : ''}</div>
      <div class="m"><span class="badge ${s.c}">${s.t}</span>${d.quantidade != null ? esc(d.quantidade) + ' ' + esc(d.unidade || '') : 'qtd. ?'}${d.qtdEmb > 1 ? ` × ${d.qtdEmb}` : ''} · ${d.estado === 'aberto' ? `aberto ${d.pct ?? '?'}%` : 'fechado'} · ${esc(d.local || 'local ?')} · val. ${fmtVal(d.validade)}</div>
      ${d.estado === 'aberto' && d.pct != null ? `<div class="bar"><i style="width:${d.pct}%"></i></div>` : ''}</div>
      <button class="btn sec sm" data-act="dLista" data-id="${d.id}" title="Adicionar à lista">🛒＋</button></div>`;
  });
  html += `</div><button class="fab" data-act="dNovo">＋</button>`;
  return html;
}

function formDespensa(d = {}, titulo = 'Novo produto') {
  const grupoAtual = d.grupo || 'Alimentação';
  const close = sheet(titulo, `
    ${d.id ? '' : `<button class="btn sec" style="width:100%;margin-bottom:10px" id="foto">📷 Preencher por foto (frente e verso)</button>`}
    <div id="lendo" class="small mute hide"><span class="spin"></span> Lendo a embalagem… confira os campos antes de salvar.</div>
    <label class="f"><span>Produto *</span><input id="produto" value="${esc(d.produto || '')}"></label>
    <div class="two"><label class="f"><span>Marca</span><input id="marca" value="${esc(d.marca || '')}"></label>
      <label class="f"><span>Validade</span><input id="validade" type="date" value="${/^\d{4}-\d{2}-\d{2}$/.test(d.validade || '') ? d.validade : (dataVal(d.validade) ? iso(dataVal(d.validade)) : '')}"></label></div>
    <div class="three"><label class="f"><span>Qtd. por emb.</span><input id="quantidade" inputmode="decimal" value="${esc(d.quantidade ?? '')}"></label>
      <label class="f"><span>Unidade</span><select id="unidade">${UNIDADES.map(u => `<option ${u === (d.unidade || 'g') ? 'selected' : ''}>${u}</option>`).join('')}</select></label>
      <label class="f"><span>Nº embalagens</span><input id="qtdEmb" inputmode="numeric" value="${esc(d.qtdEmb ?? 1)}"></label></div>
    <span class="small mute">Estado</span>
    <div class="seg" id="estado" style="margin-bottom:8px"><button data-v="fechado" class="${d.estado !== 'aberto' ? 'on' : ''}">Fechado</button><button data-v="aberto" class="${d.estado === 'aberto' ? 'on' : ''}">Aberto</button></div>
    <label class="f ${d.estado === 'aberto' ? '' : 'hide'}" id="pctBox"><span>Quanto resta: <b id="pctV">${d.pct ?? 100}</b>%</span><input id="pct" type="range" min="0" max="100" step="5" value="${d.pct ?? 100}"></label>
    <div class="two"><label class="f"><span>Local</span><select id="local">${LOCAIS.map(l => `<option ${l === (d.local || 'Armário') ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="f"><span>Grupo</span><select id="grupo">${Object.keys(GRUPOS).map(g => `<option ${g === grupoAtual ? 'selected' : ''}>${g}</option>`).join('')}</select></label></div>
    <div class="two"><label class="f"><span>Categoria</span><select id="categoria">${GRUPOS[grupoAtual].map(c => `<option ${c === d.categoria ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      <label class="f"><span>Estoque mínimo (nº emb.)</span><input id="estoqueMin" inputmode="decimal" value="${esc(d.estoqueMin ?? '')}"></label></div>
    <div class="two"><label class="f"><span>Preço pago (R$)</span><input id="preco" inputmode="decimal" value="${esc(d.preco ?? '')}"></label>
      <label class="f"><span>Data da compra</span><input id="dataCompra" type="date" value="${esc(d.dataCompra || '')}"></label></div>
    <label class="f"><span>Consumo semanal (opcional)</span><input id="consumoSemanal" value="${esc(d.consumoSemanal ?? '')}" placeholder="ex.: 250 g"></label>
    <label class="f"><span>Observações</span><textarea id="obs" rows="2">${esc(d.obs || '')}</textarea></label>
    <button class="btn" style="width:100%" id="salvar">Salvar</button>
    ${d.id ? `<div class="row" style="margin-top:8px"><button class="btn sec grow" id="lista">🛒 Pôr na lista</button><button class="btn ghost grow" id="descartar">${d.descartado ? '↩️ Restaurar' : '🗑️ Descartar'}</button><button class="btn red" id="apagar">Apagar</button></div>
      ${d.descartado ? `<p class="small mute">Descartado em ${fmtData(d.descartado.data)} — ${esc(d.descartado.motivo)}</p>` : ''}
      <p class="small mute">Atualizado ${d._em ? new Date(d._em).toLocaleString('pt-BR') : ''}${d._por ? ' por ' + esc(d._por) : ''}</p>` : ''}`, (b, close) => {
    let estado = d.estado || 'fechado', thumb = d.thumb || null;
    $('#estado', b).onclick = e => { const x = e.target.closest('button'); if (!x) return; estado = x.dataset.v; b.querySelectorAll('#estado button').forEach(y => y.classList.toggle('on', y === x)); $('#pctBox', b).classList.toggle('hide', estado !== 'aberto'); };
    $('#pct', b).oninput = e => $('#pctV', b).textContent = e.target.value;
    $('#grupo', b).onchange = e => { $('#categoria', b).innerHTML = GRUPOS[e.target.value].map(c => `<option>${c}</option>`).join(''); };
    $('#foto', b) && ($('#foto', b).onclick = async () => {
      const fs = await escolherFoto(true); if (!fs.length) return;
      $('#lendo', b).classList.remove('hide');
      try {
        const urls = await Promise.all(fs.slice(0, 3).map(f => comprimir(f, 1400, 0.75)));
        thumb = await comprimir(fs[0], 160, 0.6);
        const r = await gemini(P_PRODUTO, urls);
        const put = (id, v) => { if (v != null && v !== '' && $('#' + id, b)) $('#' + id, b).value = v; };
        put('produto', r.produto); put('marca', r.marca); put('quantidade', r.quantidade);
        if (r.unidade && UNIDADES.includes(r.unidade)) $('#unidade', b).value = r.unidade;
        if (r.validade) { const dv = dataVal(r.validade); if (dv) $('#validade', b).value = iso(dv); if (/^\d{4}-\d{2}$/.test(r.validade)) put('obs', 'Validade impressa só com mês/ano.'); }
        if (r.local && LOCAIS.includes(r.local)) $('#local', b).value = r.local;
        if (r.grupo && GRUPOS[r.grupo]) { $('#grupo', b).value = r.grupo; $('#grupo', b).onchange({ target: $('#grupo', b) }); }
        if (r.categoria) $('#categoria', b).value = r.categoria;
        if (r.obs) put('obs', ($('#obs', b).value ? $('#obs', b).value + ' ' : '') + r.obs);
        $('#lendo', b).innerHTML = r.validade ? '✅ Lido. Confira os campos.' : '⚠️ Lido, mas a validade não ficou legível — preencha à mão.';
      } catch (e) { $('#lendo', b).innerHTML = '⚠️ ' + esc(e.message); }
    });
    $('#salvar', b).onclick = async () => {
      const v = id => $('#' + id, b).value.trim();
      if (!v('produto')) { toast('Informe o produto'); return; }
      const dados = { produto: v('produto'), marca: v('marca'), validade: v('validade'), quantidade: num(v('quantidade')), unidade: v('unidade'), qtdEmb: num(v('qtdEmb')) ?? 1, estado, pct: estado === 'aberto' ? Number($('#pct', b).value) : null, local: v('local'), grupo: v('grupo'), categoria: v('categoria'), estoqueMin: num(v('estoqueMin')), preco: num(v('preco')), dataCompra: v('dataCompra'), consumoSemanal: v('consumoSemanal'), obs: v('obs') };
      if (thumb) dados.thumb = thumb;
      if (d.id) await DB.set('despensa', d.id, dados); else await DB.add('despensa', dados);
      close(); toast('Salvo');
    };
    if (d.id) {
      $('#lista', b).onclick = async () => { await porNaLista(d); close(); };
      $('#apagar', b).onclick = e => duploToque(e.target, async () => { await DB.del('despensa', d.id); close(); });
      $('#descartar', b).onclick = async () => {
        if (d.descartado) { await DB.set('despensa', d.id, { descartado: null }); close(); return; }
        close();
        sheet('Descartar ' + esc(d.produto), `<div class="seg" id="mot" style="flex-wrap:wrap">${['Vencido', 'Estragado', 'Consumido', 'Doado', 'Outro'].map((m, i) => `<button data-v="${m}" class="${i === 0 ? 'on' : ''}">${m}</button>`).join('')}</div>
          <label class="f" style="margin-top:8px"><span>Detalhe (opcional)</span><input id="det"></label><button class="btn" style="width:100%" id="ok">Registrar descarte</button>`, (b2, c2) => {
          let mot = 'Vencido';
          $('#mot', b2).onclick = e => { const x = e.target.closest('button'); if (!x) return; mot = x.dataset.v; b2.querySelectorAll('#mot button').forEach(y => y.classList.toggle('on', y === x)); };
          $('#ok', b2).onclick = async () => { await DB.set('despensa', d.id, { descartado: { data: iso(new Date()), motivo: mot + ($('#det', b2).value ? ' — ' + $('#det', b2).value : '') } }); c2(); toast('Descarte registrado'); };
        });
      };
    }
  });
  return close;
}
async function porNaLista(d) {
  const cat = catalogoTodo();
  const p = norm(d.produto);
  const match = cat.find(i => p.startsWith(norm(i.nome))) || cat.find(i => norm(i.nome).split(' ')[0] === p.split(' ')[0]);
  const nome = d.produto, icone = match?.icone || '🥫', secao = match?.secao || 'mercearia';
  await DB.set('lista', idItem('principal', nome), { listaId: 'principal', nome, icone, secao, spec: d.marca || '', desp: d.id });
  toast(`“${nome}” na lista`);
}

// ---------------- Compras e preços ----------------
function historicoPrecos() {
  const h = {};
  S.data.compras.forEach(c => (c.itens || []).forEach(i => {
    const k = norm(i.produto || i.nomeNota); if (!k) return;
    const pu = i.precoUnitLiq ?? (i.total != null && i.qtd ? (i.total - (i.desconto || 0)) / i.qtd : i.precoUnit);
    if (pu == null) return;
    (h[k] ||= { nome: i.produto || i.nomeNota, un: i.un, pts: [] }).pts.push({ data: c.data, mercado: c.mercado, pu, compraId: c.id });
  }));
  Object.values(h).forEach(x => {
    x.pts.sort((a, b) => (a.data || '').localeCompare(b.data || ''));
    const v = x.pts.map(p => p.pu); x.media = v.reduce((a, b) => a + b, 0) / v.length; x.min = Math.min(...v); x.max = Math.max(...v); x.ult = x.pts.at(-1);
  });
  return h;
}
function selo(pu, h) {
  if (!h || h.pts.length < 2) return '';
  const r = pu / h.media;
  return r > 1.05 ? `<span class="badge b-red">acima da média</span>` : r < 0.95 ? `<span class="badge b-grn">abaixo da média</span>` : `<span class="badge b-gry">na média</span>`;
}
function vCompras() {
  const modo = S.ui.cModo, b = norm(S.ui.cBusca);
  let html = `<div class="seg" style="margin-bottom:10px"><button data-act="cModo" data-id="compras" class="${modo === 'compras' ? 'on' : ''}">Compras</button><button data-act="cModo" data-id="precos" class="${modo === 'precos' ? 'on' : ''}">Preços por produto</button></div>
    <input class="search" id="cBusca" placeholder="${modo === 'compras' ? 'Buscar produto, mercado ou data…' : 'Buscar produto…'}" value="${esc(S.ui.cBusca)}" style="margin-bottom:10px">`;
  const H = historicoPrecos();
  if (modo === 'compras') {
    const cs = [...S.data.compras].sort((a, c) => (c.data || '').localeCompare(a.data || ''))
      .filter(c => !b || norm(`${c.mercado} ${fmtData(c.data)} ${(c.itens || []).map(i => i.produto + ' ' + i.nomeNota).join(' ')}`).includes(b));
    const mes = iso(new Date()).slice(0, 7);
    const gastoMes = S.data.compras.filter(c => (c.data || '').startsWith(mes)).reduce((a, c) => a + (Number(c.total) || 0), 0);
    html += `<div class="card row"><div class="grow"><div class="small mute">Gasto neste mês</div><b style="font-size:20px">${brl(gastoMes)}</b></div><div class="small mute">${S.data.compras.length} compras registradas</div></div><div class="list">`;
    if (!cs.length) html += `<div class="empty">Nenhuma compra. Toque em ＋ para registrar por foto da nota ou manualmente.</div>`;
    cs.forEach(c => html += `<div class="it" data-act="cVer" data-id="${c.id}"><div class="e">🧾</div><div class="grow"><div class="t">${esc(c.mercado || 'Mercado ?')}</div><div class="m">${fmtData(c.data)} · ${(c.itens || []).length} itens${c.notaId ? ' · 📷 nota' : ''}</div></div><b>${brl(c.total)}</b></div>`);
    html += `</div><button class="fab" data-act="cNova">＋</button>`;
  } else {
    const ps = Object.values(H).filter(x => !b || norm(x.nome).includes(b)).sort((a, c) => a.nome.localeCompare(c.nome));
    if (!ps.length) html += `<div class="empty">Sem histórico ainda.</div>`;
    else html += `<table class="t"><tr><th>Produto</th><th class="n">Último</th><th class="n">Média</th><th class="n">Mín–Máx</th></tr>${ps.map(x => `<tr data-act="pVer" data-k="${esc(norm(x.nome))}"><td>${esc(x.nome)}<div class="small mute">${x.pts.length}× · ${esc(x.ult.mercado || '')}</div></td><td class="n">${brl(x.ult.pu)}<br>${selo(x.ult.pu, x)}</td><td class="n">${brl(x.media)}</td><td class="n small">${brl(x.min)}<br>${brl(x.max)}</td></tr>`).join('')}</table>
      <p class="small mute">Preço unitário já com desconto do item. Toque para ver o histórico.</p>`;
  }
  return html;
}
function verPreco(k) {
  const x = historicoPrecos()[k]; if (!x) return;
  sheet(esc(x.nome), `<div class="card"><div class="three small"><div>Média<br><b>${brl(x.media)}</b></div><div>Menor<br><b>${brl(x.min)}</b></div><div>Maior<br><b>${brl(x.max)}</b></div></div></div>
   <table class="t"><tr><th>Data</th><th>Mercado</th><th class="n">Preço un.</th></tr>${[...x.pts].reverse().map(p => `<tr><td>${fmtData(p.data)}</td><td>${esc(p.mercado || '')}</td><td class="n">${brl(p.pu)}</td></tr>`).join('')}</table>`);
}
function verCompra(id) {
  const c = S.data.compras.find(x => x.id === id); if (!c) return;
  const H = historicoPrecos();
  sheet(`🧾 ${esc(c.mercado || '')}`, `<p class="mute" style="margin-top:0">${fmtData(c.data)} · total ${brl(c.total)}${c.desconto ? ` · desconto ${brl(c.desconto)}` : ''}${c._por ? ' · registrado por ' + esc(c._por) : ''}</p>
    <table class="t"><tr><th>Item</th><th class="n">Qtd</th><th class="n">Total</th></tr>${(c.itens || []).map(i => { const pu = i.total != null && i.qtd ? (i.total - (i.desconto || 0)) / i.qtd : i.precoUnit; return `<tr><td>${esc(i.produto || i.nomeNota)}${i.produto && i.nomeNota && i.produto !== i.nomeNota ? `<div class="small mute">${esc(i.nomeNota)}</div>` : ''}${selo(pu, H[norm(i.produto || i.nomeNota)])}</td><td class="n">${esc(i.qtd ?? '')} ${esc(i.un || '')}</td><td class="n">${brl(i.total)}${i.desconto ? `<div class="small" style="color:var(--pri)">−${brl(i.desconto)}</div>` : ''}</td></tr>`; }).join('')}</table>
    ${c.obs ? `<p class="small mute">${esc(c.obs)}</p>` : ''}
    <div class="row wrap" style="margin-top:10px">${c.notaId ? `<button class="btn sec" id="nota">📷 Ver nota</button>` : ''}<button class="btn sec" id="desp">🥫 Levar itens p/ despensa</button><button class="btn ghost" id="ed">Editar</button><button class="btn red" id="del">Apagar</button></div>`, (b, close) => {
    $('#nota', b) && ($('#nota', b).onclick = () => verNota(c.notaId));
    $('#ed', b).onclick = () => { close(); formCompra(c); };
    $('#del', b).onclick = e => duploToque(e.target, async () => { await DB.del('compras', c.id); if (c.notaId) await DB.del('notas', c.notaId); close(); });
    $('#desp', b).onclick = () => { close(); levarParaDespensa(c); };
  });
}
function levarParaDespensa(c) {
  sheet('Levar para a despensa', `<p class="small mute" style="margin-top:0">Marque o que guardou. A validade você completa depois, olhando a embalagem (ou pela foto).</p>
    ${(c.itens || []).map((i, n) => `<label class="row" style="background:#fff;border-radius:10px;padding:8px;margin-bottom:5px"><input type="checkbox" data-n="${n}" ${['limpeza', 'higiene', 'hortifruti', 'padaria'].includes(i.secao) ? '' : 'checked'}> <span class="grow">${esc(i.produto || i.nomeNota)}</span><span class="small mute">${esc(i.qtd ?? '')} ${esc(i.un || '')}</span></label>`).join('')}
    <button class="btn" style="width:100%" id="ok">Adicionar marcados</button>`, (b, close) => {
    $('#ok', b).onclick = async () => {
      const sel = [...b.querySelectorAll('input:checked')].map(x => c.itens[+x.dataset.n]);
      await DB.batch(sel.map(i => ({ c: 'despensa', id: uid(), data: { produto: i.produto || i.nomeNota, marca: '', quantidade: null, unidade: 'g', qtdEmb: i.un === 'kg' ? 1 : (i.qtd || 1), estado: 'fechado', local: 'Armário', grupo: i.secao === 'limpeza' ? 'Limpeza' : i.secao === 'higiene' ? 'Higiene pessoal' : 'Alimentação', categoria: i.secao === 'limpeza' ? 'Limpeza geral' : i.secao === 'higiene' ? 'Cuidados pessoais' : 'Despensa', preco: i.total != null && i.qtd ? +((i.total - (i.desconto || 0)) / i.qtd).toFixed(2) : null, dataCompra: c.data, validade: '', obs: `Da compra ${esc(c.mercado || '')} ${fmtData(c.data)} — conferir validade e peso.`, _por: S.user?.displayName?.split(' ')[0] || '' } })));
      close(); toast(`${sel.length} itens na despensa`);
    };
  });
}
async function verNota(id) {
  const n = await DB.get('notas', id); if (!n) { toast('Nota não encontrada'); return; }
  sheet('Nota fiscal', `<img src="${n.img}" style="width:100%;border-radius:10px"><p class="small mute">${esc(n.mercado || '')} · ${fmtData(n.data)}</p>`);
}
function formCompra(c = null) {
  const ed = !!c; c = c ? structuredClone(c) : { data: iso(new Date()), mercado: '', total: null, desconto: 0, itens: [] };
  let notaImg = null;
  const linha = (i, n) => `<div class="card" style="padding:8px" data-n="${n}"><div class="row"><input class="grow" data-k="produto" value="${esc(i.produto || i.nomeNota || '')}" placeholder="Produto" style="border:1px solid var(--line);border-radius:8px;padding:6px"><button class="x" data-rm="${n}">✕</button></div>
    <div class="three" style="margin-top:5px"><input data-k="qtd" inputmode="decimal" value="${esc(i.qtd ?? '')}" placeholder="Qtd" style="border:1px solid var(--line);border-radius:8px;padding:6px"><input data-k="total" inputmode="decimal" value="${esc(i.total ?? '')}" placeholder="Total R$" style="border:1px solid var(--line);border-radius:8px;padding:6px"><input data-k="desconto" inputmode="decimal" value="${esc(i.desconto || '')}" placeholder="Desc. R$" style="border:1px solid var(--line);border-radius:8px;padding:6px"></div></div>`;
  sheet(ed ? 'Editar compra' : 'Registrar compra', `
    ${ed ? '' : `<button class="btn sec" style="width:100%;margin-bottom:10px" id="foto">📷 Ler foto/print da nota</button>`}
    <div id="lendo" class="small mute hide"></div>
    <div class="two"><label class="f"><span>Mercado</span><input id="mercado" value="${esc(c.mercado)}" list="mercados"></label><label class="f"><span>Data</span><input id="data" type="date" value="${esc(c.data)}"></label></div>
    <datalist id="mercados">${[...new Set(S.data.compras.map(x => x.mercado).filter(Boolean))].map(m => `<option value="${esc(m)}">`).join('')}</datalist>
    <div class="two"><label class="f"><span>Total pago (R$)</span><input id="total" inputmode="decimal" value="${esc(c.total ?? '')}"></label><label class="f"><span>Desconto total (R$)</span><input id="desconto" inputmode="decimal" value="${esc(c.desconto || '')}"></label></div>
    <h2>Itens</h2><div id="itens">${c.itens.map(linha).join('')}</div>
    <button class="btn ghost sm" id="add">＋ Item</button> <span class="small mute" id="soma"></span>
    <label class="f" style="margin-top:8px"><span>Observações</span><input id="obs" value="${esc(c.obs || '')}"></label>
    <button class="btn" style="width:100%" id="salvar">Salvar compra</button>`, (b, close) => {
    const ler = () => { b.querySelectorAll('#itens [data-n]').forEach(el => { const i = c.itens[+el.dataset.n]; el.querySelectorAll('[data-k]').forEach(x => { const k = x.dataset.k; i[k] = k === 'produto' ? x.value.trim() : num(x.value); }); }); };
    const redesenha = () => { $('#itens', b).innerHTML = c.itens.map(linha).join(''); soma(); };
    const soma = () => { ler(); const s = c.itens.reduce((a, i) => a + (i.total || 0) - (i.desconto || 0), 0); $('#soma', b).textContent = `Soma dos itens: ${brl(s)}`; };
    $('#itens', b).addEventListener('input', soma);
    $('#itens', b).addEventListener('click', e => { const r = e.target.closest('[data-rm]'); if (r) { ler(); c.itens.splice(+r.dataset.rm, 1); redesenha(); } });
    $('#add', b).onclick = () => { ler(); c.itens.push({ produto: '', qtd: 1, un: 'un', total: null, desconto: 0 }); redesenha(); };
    soma();
    $('#foto', b) && ($('#foto', b).onclick = async () => {
      const fs = await escolherFoto(true); if (!fs.length) return;
      const L = $('#lendo', b); L.classList.remove('hide'); L.innerHTML = '<span class="spin"></span> Lendo a nota…';
      try {
        const urls = await Promise.all(fs.slice(0, 4).map(f => comprimir(f, 1800, 0.8)));
        notaImg = await comprimir(fs[0], 1400, 0.7);
        const r = await gemini(P_NOTA, urls);
        $('#mercado', b).value = r.mercado || ''; if (r.data) $('#data', b).value = r.data;
        $('#total', b).value = r.total ?? ''; $('#desconto', b).value = r.desconto || '';
        c.itens = (r.itens || []).map(i => ({ ...i, precoUnit: i.precoUnit })); redesenha();
        L.innerHTML = '✅ Nota lida. Confira itens e valores antes de salvar.';
      } catch (e) { L.innerHTML = '⚠️ ' + esc(e.message); notaImg = notaImg || null; }
    });
    $('#salvar', b).onclick = async () => {
      ler(); const v = id => $('#' + id, b).value.trim();
      const dados = { mercado: v('mercado'), data: v('data'), total: num(v('total')), desconto: num(v('desconto')) || 0, obs: v('obs'), itens: c.itens.filter(i => i.produto).map(i => ({ ...i, nomeNota: i.nomeNota || i.produto, un: i.un || 'un' })) };
      if (dados.total == null) dados.total = +dados.itens.reduce((a, i) => a + (i.total || 0) - (i.desconto || 0), 0).toFixed(2);
      if (notaImg) { const nid = await DB.add('notas', { img: notaImg, data: dados.data, mercado: dados.mercado }); dados.notaId = nid; }
      if (ed) await DB.set('compras', c.id, dados); else await DB.add('compras', dados);
      close(); toast('Compra salva');
    };
  });
}

// ---------------- Mais: ferramentas e configurações ----------------
function vMais() {
  const g = cfg().geral || {}, p = cfg().privado || {};
  const opts = [[180, '6 meses'], [90, '3 meses'], [30, '1 mês'], [10, '10 dias']];
  const custom = !opts.some(([d]) => d === avisoDias());
  return `<h2>Ferramentas</h2>
  <div class="card"><h3>➗ Comparar preços (regra de 3)</h3>
    <div class="small mute" style="margin-bottom:6px">Qual sai mais barato por kg / L / unidade?</div>
    ${['A', 'B'].map(x => `<div class="three" style="margin-bottom:6px"><input id="p${x}" inputmode="decimal" placeholder="Preço ${x} (R$)" class="search"><input id="q${x}" inputmode="decimal" placeholder="Qtd ${x}" class="search"><select id="u${x}" class="search"><option>g</option><option>kg</option><option>ml</option><option>L</option><option>un</option></select></div>`).join('')}
    <div id="cmp" class="small"></div>
    <hr style="border:0;border-top:1px solid var(--line);margin:10px 0">
    <div class="small mute" style="margin-bottom:6px">Regra de 3 simples: A está para B assim como C está para X</div>
    <div class="row"><input id="rA" class="search" inputmode="decimal" placeholder="A"><span>→</span><input id="rB" class="search" inputmode="decimal" placeholder="B"></div>
    <div class="row" style="margin-top:6px"><input id="rC" class="search" inputmode="decimal" placeholder="C"><span>→</span><div class="search" id="rX" style="background:#f0eee7">X = ?</div></div></div>
  <div class="card row" data-act="galeria" style="cursor:pointer"><div class="e" style="font-size:26px">🗂️</div><div class="grow"><h3 style="margin:0">Notas fotografadas</h3><div class="small mute">Galeria de todas as notas guardadas</div></div><span>›</span></div>
  <h2>Configurações</h2>
  <div class="card"><h3>⏰ Avisar vencimento com antecedência de</h3>
    <div class="seg wrap" id="aviso">${opts.map(([d, t]) => `<button data-v="${d}" class="${avisoDias() === d ? 'on' : ''}">${t}</button>`).join('')}<button data-v="custom" class="${custom ? 'on' : ''}">Outro</button></div>
    <label class="f ${custom ? '' : 'hide'}" id="avisoBox" style="margin-top:8px"><span>Número de dias</span><input id="avisoN" inputmode="numeric" value="${avisoDias()}"></label></div>
  <div class="card"><h3>📷 Leitura de fotos (Gemini)</h3>
    <p class="small mute" style="margin-top:0">Chave gratuita em <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a>. Fica guardada no banco da casa (só vocês dois acessam) e vale para os dois celulares.</p>
    <label class="f"><span>Chave da API</span><input id="gk" type="password" value="${esc(p.geminiKey || '')}" placeholder="AIza…"></label>
    <label class="f"><span>Modelo (opcional — vazio = escolher automaticamente o Flash mais novo)</span><input id="gm" value="${esc(p.geminiModelo || '')}" placeholder="automático"></label>
    <div class="row"><button class="btn sec" id="gSalvar">Salvar</button><button class="btn ghost" id="gTestar">Testar</button><span class="small mute" id="gRes"></span></div></div>
  <div class="card"><h3>💾 Dados</h3><div class="row wrap"><button class="btn ghost sm" id="exp">Exportar backup (JSON)</button><button class="btn ghost sm" id="imp">Importar backup</button></div>
</div>
  <div class="card"><h3>👤 Conta</h3><p class="small" style="margin-top:0">${esc(S.user?.displayName || '')} · ${esc(S.user?.email || '')}${DB.local ? ' <span class="badge b-amb">modo local — sem nuvem</span>' : ''}</p>
    <div class="row"><button class="btn ghost sm" id="instalar">📲 Como instalar</button><button class="btn ghost sm" id="sair">Sair</button></div>
    <p class="small mute">Versão ${VERSAO}</p></div>`;
}
function montarMais(v) {
  const cmp = () => {
    const f = u => ({ g: 1000, kg: 1, ml: 1000, L: 1, un: 1 }[u]);
    const r = ['A', 'B'].map(x => { const p = num($('#p' + x).value), q = num($('#q' + x).value), u = $('#u' + x).value; return p && q ? { p: p / q * f(u), base: ['g', 'kg'].includes(u) ? 'kg' : ['ml', 'L'].includes(u) ? 'L' : 'un' } : null; });
    $('#cmp').innerHTML = r.map((x, i) => x ? `${'AB'[i]}: <b>${brl(x.p)}</b>/${x.base}` : '').filter(Boolean).join(' · ') + (r[0] && r[1] && r[0].base === r[1].base ? `<br>👉 <b>${r[0].p <= r[1].p ? 'A' : 'B'}</b> é ${Math.abs(100 - Math.min(r[0].p, r[1].p) / Math.max(r[0].p, r[1].p) * 100).toFixed(1)}% mais barato` : '');
  };
  v.querySelectorAll('#pA,#qA,#uA,#pB,#qB,#uB').forEach(x => x.oninput = cmp);
  const r3 = () => { const a = num($('#rA').value), b = num($('#rB').value), c = num($('#rC').value); $('#rX').textContent = a && b != null && c != null ? `X = ${(b * c / a).toLocaleString('pt-BR', { maximumFractionDigits: 4 })}` : 'X = ?'; };
  v.querySelectorAll('#rA,#rB,#rC').forEach(x => x.oninput = r3);
  $('#aviso').onclick = async e => { const x = e.target.closest('button'); if (!x) return; if (x.dataset.v === 'custom') { $('#avisoBox').classList.remove('hide'); x.parentNode.querySelectorAll('button').forEach(y => y.classList.toggle('on', y === x)); return; } await DB.set('config', 'geral', { avisoDias: +x.dataset.v }); toast('Aviso atualizado'); };
  $('#avisoN').onchange = async e => { const n = num(e.target.value); if (n != null) { await DB.set('config', 'geral', { avisoDias: n }); toast('Aviso atualizado'); } };
  $('#gSalvar').onclick = async () => { modeloCache = null; await DB.set('config', 'privado', { geminiKey: $('#gk').value.trim(), geminiModelo: $('#gm').value.trim() }); toast('Salvo'); };
  $('#gTestar').onclick = async () => { modeloCache = null; const k = $('#gk').value.trim(); if (!k) return; $('#gRes').innerHTML = '<span class="spin"></span>'; try { const m = $('#gm').value.trim() || await modeloGemini(k); const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(k)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: 'Responda só: ok' }] }] }) }); const j = await r.json(); $('#gRes').textContent = j.error ? '⚠️ ' + j.error.message : `✅ funcionando (${m})`; } catch (e) { $('#gRes').textContent = '⚠️ ' + e.message; } };
  $('#exp').onclick = async () => {
    const out = { versao: VERSAO, exportado: new Date().toISOString() };
    for (const c of COLS) out[c] = S.data[c].filter(d => c !== 'config' || d.id !== 'privado');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' })); a.download = `casa-backup-${iso(new Date())}.json`; a.click();
  };
  $('#imp').onclick = async () => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
    i.onchange = async () => { try { const j = JSON.parse(await i.files[0].text()); await importar(j); } catch (e) { toast('Arquivo inválido: ' + e.message); } }; i.click();
  };
  $('#sair').onclick = () => DB.logout();
  $('#instalar').onclick = () => sheet('Instalar no celular', `<p><b>Android (Chrome):</b> menu ⋮ → <i>Instalar app</i> ou <i>Adicionar à tela inicial</i>.</p><p><b>iPhone (Safari):</b> botão Compartilhar → <i>Adicionar à Tela de Início</i>.</p><p><b>Computador (Chrome/Edge):</b> ícone de instalar na barra de endereço.</p>${deferredPrompt ? '<button class="btn" id="inst">Instalar agora</button>' : ''}`, (b) => { $('#inst', b) && ($('#inst', b).onclick = () => deferredPrompt.prompt()); });
}
window.__importar = j => importar(j);
async function importar(j) {
  const ops = [];
  for (const c of COLS) (j[c] || []).forEach(d => { const { id, ...rest } = d; ops.push({ c, id: id || uid(), data: rest }); });
  (j.notas || []).forEach(d => { const { id, ...rest } = d; ops.push({ c: 'notas', id: id || uid(), data: rest }); });
  await DB.batch(ops); toast(`${ops.length} registros importados`);
}
async function galeria() {
  const close = sheet('Notas fotografadas', '<div class="empty"><span class="spin"></span></div>');
  const ns = (await DB.all('notas')).sort((a, b) => (b.data || '').localeCompare(a.data || ''));
  close();
  sheet('Notas fotografadas', ns.length ? `<div class="gal">${ns.map(n => `<figure data-id="${n.id}"><img src="${n.img}" loading="lazy"><figcaption>${fmtData(n.data)}<br>${esc(n.mercado || '')}</figcaption></figure>`).join('')}</div>` : '<div class="empty">Nenhuma nota guardada ainda.</div>', b => {
    b.onclick = e => { const f = e.target.closest('figure'); if (f) verNota(f.dataset.id); };
  });
}

// ---------------- Render e eventos ----------------
const TITULOS = { lista: 'Lista de compras', despensa: 'Despensa', compras: 'Compras e preços', mais: 'Mais' };
function render() {
  const v = $('#view'); const y = window.scrollY;
  const ativo = document.activeElement?.id; const pos = document.activeElement?.selectionStart;
  $('#ttl').textContent = TITULOS[S.tab];
  v.innerHTML = S.tab === 'lista' ? vLista() : S.tab === 'despensa' ? vDespensa() : S.tab === 'compras' ? vCompras() : vMais();
  if (S.tab === 'mais') montarMais(v);
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === S.tab));
  const nA = contagemAlertas(), nL = ativosDa('principal').length;
  const dot = (t, n) => { const b = $(`#nav [data-tab="${t}"]`); b.querySelector('.dot')?.remove(); if (n) b.insertAdjacentHTML('beforeend', `<span class="dot">${n}</span>`); };
  dot('despensa', nA); dot('lista', nL);
  if (ativo && $('#' + ativo)) { const el = $('#' + ativo); el.focus(); try { el.setSelectionRange(pos, pos); } catch { } }
  window.scrollTo(0, y);
}
let renderPend = false;
const agendar = () => { if (renderPend) return; renderPend = true; requestAnimationFrame(() => { renderPend = false; const f = document.activeElement; if (S.tab === 'mais' && f && f.closest && f.closest('#view') && /INPUT|SELECT/.test(f.tagName)) return; render(); }); };

function ligarEventos() {
  $('#nav').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.tab = b.dataset.tab; window.scrollTo(0, 0); render(); };
  const v = $('#view');
  v.addEventListener('input', e => {
    const id = e.target.id; if (!['busca', 'dBusca', 'cBusca'].includes(id)) return;
    S.ui[id] = e.target.value; render();
  });
  v.addEventListener('keydown', e => { if (e.target.id === 'busca' && e.key === 'Enter' && S.ui.busca.trim()) { const cat = catalogoTodo(); const m = cat.find(i => norm(i.nome) === norm(S.ui.busca)); if (m) { alternar(m.nome, m.icone, m.secao); S.ui.busca = ''; } else novoItemCatalogo(S.ui.busca.trim()); } });
  // toque longo nos tiles ativos
  let lp = null, lpFired = false;
  v.addEventListener('pointerdown', e => { const t = e.target.closest('.tile.on'); if (!t) return; lpFired = false; lp = setTimeout(() => { lpFired = true; editarItemLista(t.dataset.n); }, 520); });
  ['pointerup', 'pointerleave', 'pointercancel', 'scroll'].forEach(ev => v.addEventListener(ev, () => clearTimeout(lp), true));
  v.addEventListener('contextmenu', e => { if (e.target.closest('.tile')) e.preventDefault(); });
  v.addEventListener('click', async e => {
    const el = e.target.closest('[data-act]'); if (!el) return;
    const a = el.dataset.act, id = el.dataset.id;
    if (a === 'tog') { if (lpFired) { lpFired = false; return; } await alternar(el.dataset.n, el.dataset.i, el.dataset.s); if (S.ui.busca) { S.ui.busca = ''; render(); } }
    else if (a === 'lista') { if (S.ui.lista === id && id !== 'principal') opcoesLista(id); S.ui.lista = id; render(); }
    else if (a === 'novaLista') novaLista();
    else if (a === 'novoItem') novoItemCatalogo(S.ui.busca.trim());
    else if (a === 'secao') { S.ui.secao = id; render(); }
    else if (a === 'agrupar') { S.ui.agrupar = !S.ui.agrupar; render(); }
    else if (a === 'compartilharLista') {
      const at = ativosDa(S.ui.lista); const l = listasTodas().find(x => x.id === S.ui.lista);
      const txt = `${l.icone} ${l.nome}\n` + SECOES.map(s => { const it = at.filter(i => (i.secao || 'outros') === s.id); return it.length ? `\n${s.nome}\n` + it.map(i => `☐ ${i.nome}${i.spec ? ' (' + i.spec + ')' : ''}`).join('\n') : ''; }).join('');
      if (navigator.share) navigator.share({ text: txt }).catch(() => { }); else { await navigator.clipboard.writeText(txt); toast('Lista copiada'); }
    }
    else if (a === 'dF') { S.ui.dFiltro = id; render(); }
    else if (a === 'dL') { S.ui.dLocal = id; render(); }
    else if (a === 'dNovo') formDespensa();
    else if (a === 'dLista') { e.stopPropagation(); const d = S.data.despensa.find(x => x.id === id); d && porNaLista(d); }
    else if (a === 'dEdit') { const d = S.data.despensa.find(x => x.id === id); d && formDespensa(d, 'Editar produto'); }
    else if (a === 'cModo') { S.ui.cModo = id; S.ui.cBusca = ''; render(); }
    else if (a === 'cNova') formCompra();
    else if (a === 'cVer') verCompra(id);
    else if (a === 'pVer') verPreco(el.dataset.k);
    else if (a === 'galeria') galeria();
  });
}

function setSync(on, txt) { const s = $('#sync'); s.classList.toggle('off', !on); s.querySelector('span').textContent = txt; }
let unsubs = [], semAcesso = false;
function assinar() {
  unsubs.forEach(u => typeof u === 'function' && u()); unsubs = [];
  let pend = 0;
  COLS.forEach(c => unsubs.push(DB.sub(c, (docs, meta) => {
    S.data[c] = docs; agendar();
    if (DB.local) setSync(false, 'modo local');
    else { pend = meta?.hasPendingWrites ? 1 : 0; setSync(navigator.onLine, !navigator.onLine ? 'offline · salva ao voltar' : meta?.fromCache ? 'sincronizando…' : pend ? 'enviando…' : 'em tempo real'); }
  }, err => {
    setSync(false, 'sem permissão');
    if (err.code === 'permission-denied' && !semAcesso) { semAcesso = true; const em = S.user?.email; DB.logout(); $('#loginMsg').textContent = `A conta ${em} não tem acesso a esta casa. Entre com o e-mail autorizado.`; }
    else toast('Erro de acesso: ' + err.code);
  })));
}
window.addEventListener('online', () => setSync(true, 'em tempo real'));
window.addEventListener('offline', () => setSync(false, 'offline · salva ao voltar'));
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; });

(async function boot() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
  try { DB = FIREBASE_CONFIG?.apiKey ? await iniciarFirebase() : iniciarLocal(); }
  catch (e) { console.error(e); DB = iniciarLocal(); toast('Sem conexão com a nuvem — modo local'); }
  ligarEventos();
  $('#btnLogin').onclick = async () => { $('#loginMsg').textContent = ''; try { await DB.login(); } catch (e) { $('#loginMsg').textContent = 'Falha no login: ' + (e.code || e.message); } };
  DB.onUser(u => {
    S.user = u; if (u) semAcesso = false;
    $('#login').classList.toggle('hide', !!u); $('#app').classList.toggle('hide', !u);
    if (u) { assinar(); render(); }
  });
})();
