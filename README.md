# Despensa Lagares

App da casa (Matheus e Maria Júlia): lista de compras estilo Bring, despensa com validade e registro de compras com histórico de preços. Sincroniza em tempo real pelo Firebase (Firestore) e instala como app (PWA).

- **Lista** — grade de produtos, toque para pôr/tirar, segure para quantidade; listas extras (eventos, viagens).
- **Despensa** — validade, aberto/fechado com %, local, descarte com motivo, cadastro por foto (Gemini).
- **Compras** — registro por foto da nota (Gemini) ou manual, preço médio/mín/máx por produto.
- **Comida** (v1.4) — diário de calorias por refeição (anéis de kcal e macros contra a meta do perfil), busca em ≈2.500 alimentos (TACO 4ª ed. + IBGE/POF 2008-09), foto do prato ou descrição analisada pelo Gemini, leitura de rótulo, pratos cadastrados por categoria e cardápio do dia com soma em tempo real.
- **Mais** — regra de 3 e comparador de preço por kg/L, galeria de notas, aviso de vencimento, backup JSON.

Acesso restrito aos e-mails em `config.js` e `firestore.rules`.

## v1.4.0 (15/12/2026)
- Perfil: altura aceita em metros (1,69 → 169) — a causa provável das ~730 kcal era a altura em metros na equação; validação de faixas, TMB e gasto diário mostrados, fator de atividade livre, ajuste %, gordura em % e planos de meta (ex.: Recuperação / Rotina completa). Aviso quando a meta fica abaixo da TMB.
- Nota fiscal: prompt reforçado (contingência, descontos por item, descrição em 2 linhas), raciocínio do modelo limitado, plano B em texto quando o JSON falha, leitura local de texto colado (SEFAZ/PDF/e-mail, sem IA), link do QR code e Diagnóstico da IA (Mais).
- Assistente: sem LaTeX; renderiza tabelas, listas, citações e linhas; recebe metas, diário e cardápio de hoje e os fatores de cocção de referência; caixa de pergunta fixa acima do menu.
- Fatores de cocção/correção do *Guia Prático de Indicadores de Pré-preparo e Preparo dos Alimentos* (Oliveira, Santos & Oliveira, 2023) na calculadora “Quanto comprar?” e em Mais.
- Ícone novo.

### Regras do Firestore
A v1.4 usa as coleções novas `diario`, `cardapio`, `pratos` e `alimentos` (em `casas/lagares/`). Se as regras liberarem só coleções nomeadas, acrescente estas com a mesma condição de e-mail; com uma regra curinga (`match /casas/{casa}/{doc=**}`) nada muda. Sem permissão, a aba Comida mostra um aviso (não desloga).

`alimentos.js` é gerado por `ferramentas/build_db.py` a partir dos PDFs em "Referências externas" (parse_taco.py, parse_ibge.py).
