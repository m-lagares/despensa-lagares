# Despensa Lagares

App da casa (Matheus e Maria Júlia): lista de compras estilo Bring, despensa com validade e registro de compras com histórico de preços. Sincroniza em tempo real pelo Firebase (Firestore) e instala como app (PWA).

- **Lista** — grade de produtos, toque para pôr/tirar, segure para quantidade; listas extras (eventos, viagens).
- **Despensa** — validade, aberto/fechado com %, local, descarte com motivo, cadastro por foto (Gemini).
- **Compras** — registro por foto da nota (Gemini) ou manual, preço médio/mín/máx por produto.
- **Mais** — regra de 3 e comparador de preço por kg/L, galeria de notas, aviso de vencimento, backup JSON.

Acesso restrito aos e-mails em `config.js` e `firestore.rules`.
