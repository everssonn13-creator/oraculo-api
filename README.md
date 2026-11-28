# Oráculo — API

Três produtos no mesmo servidor Express:

| Rota | Produto |
|---|---|
| `/jornada/` | **Upa Grana** — jogo de criaturas para upar seus investimentos pessoais |
| `POST /oraculo` | Oráculo Financeiro (registro de despesas — já existente) |
| `/saneamento/` | **Centris IA** — inteligência comercial do saneamento (configurado para a Pieralisi do Brasil) |
| `/api/saneamento/*` | API da plataforma de saneamento |

## Upa Grana

Jogo para criar o hábito de guardar e investir. Cada pilar dos seus investimentos é uma criatura do seu time (até 6):

| Criatura | Pilar | Tipo |
|---|---|---|
| 🐢 Cascudo → Casco-Forte → Muralha Ancestral | Reserva de emergência | Escudo |
| 🦫 Castorzinho → Castor Construtor → Castor Barragem | Renda fixa | Juros |
| 🐮 Bezerrim → 🐃 Novilho Bravo → 🐂 Touro Dourado | Ações | Fogo |
| 🐛 Larvinha → 🐝 Operária → Rainha da Colmeia | Fundos imobiliários | Renda |
| 🐥 Filhote Errante → 🦅 Águia Viajante → Águia Global | Exterior | Vento |
| 🌱 Brotinho → 🌿 Árvore Sábia → 🌳 Carvalho Milenar | Longo prazo / Previdência | Natureza |
| 🦎 Lagartix → 🐲 Dragão Volátil → 🐉 Dragão Lendário | Cripto (opcional) | Caos |
| 🐴 Potrinho → 🦄 Unicórnio → Unicórnio Alado | Metas e sonhos (opcional) | Sonho |

- **Ovo → nascimento**: o primeiro aporte num pilar choca o ovo.
- **Nível** = saldo do pilar (nível L exige R$ 10 × L²: R$ 1 mil = nv 10, R$ 10 mil = nv 31, R$ 100 mil = nv 100). Evolui no nv 16 e no nv 36.
- **Energia**: sem aporte há mais de 30 dias a criatura fica com fome; resgates tiram nível.
- **Moeda** configurável (£, R$, €, US$) e renda **semanal ou mensal**. Na semanal, a renda do mês = renda × dias de pagamento do mês (4 ou 5).
- **Contas reais** (aba 💸 Contas): dia de vencimento, última parcela, "descontada do salário" e "sem dia fixo". Dá para colar a lista em texto livre (`lerListaContas`). Mostra as próximas 6 semanas com o que entra, as contas (marcáveis como pagas) e o que sobra, e quanto dinheiro fica livre quando parcelas terminam.
- **Meta realista**: com contas cadastradas, a meta é % do que **sobra** depois das contas daquele período. Semana em que as contas passam da renda (ex.: aluguel) não tem chefinho; mês apertado não tem chefe.
- **Chefinho da semana** (renda semanal): HP = sobra da semana × meta; vencer dá 80 XP.
- **Chefe do mês**: HP = sobra do mês × meta (sem contas cadastradas: renda × meta). Cada real aportado é dano. Vencer dá XP e aumenta a **sequência**, que multiplica o XP dos aportes (até ×2). Guardar 150% da meta é golpe crítico.
- **Missões semanais** (3 por semana, algumas verificadas automaticamente), **15 insígnias**, **nível e título de treinador**, dicas da Professora Coruja e projeção de quando cada criatura evolui no ritmo atual.
- Regras do jogo em `public/jornada/regras.js` (testadas em `test/jornada.test.js`).

O progresso fica no navegador e é sincronizado em `DATA_DIR/upa-grana.json` (`GET/PUT /api/jornada/estado`) para usar no celular e no computador. Defina `JORNADA_SENHA` para exigir senha (o app pede uma vez e lembra). Há exportar/importar backup em ⚙️.

`node scripts/build-upa-grana.mjs` gera `public/jornada/upa-grana.html`, o jogo num arquivo só (sem servidor). Essa é a versão publicada no claude.ai, que salva o progresso no armazenamento privado da sua conta.

## Centris IA

Tela principal é uma conversa com o **Assessor IA**: as análises aparecem com mapa do Brasil
(região/estado em foco), indicadores, gráficos e tabelas. A IA consulta primeiro a **base de conhecimento própria**
(documentos em `saneamento/conhecimento/` + PDFs/textos enviados pelo app) e depois as fontes públicas ao vivo.

App com visual futurista + **Assessor IA** que consulta fontes públicas antes de responder
e monta estudos de mercado completos (ETE/ETA, lodo e centrífugas, licitações, concessões, geologia).

### Fontes de dados (todas públicas)

| Dado | Fonte | Atualização |
|---|---|---|
| Editais/licitações | [PNCP](https://pncp.gov.br) — Lei 14.133/2021 | ao vivo (cache 15 min) |
| Diários oficiais municipais | [Querido Diário](https://queridodiario.ok.org.br) | ao vivo (cache 30 min) |
| Notícias do setor | Google News RSS (30 dias) | ao vivo (cache 20 min) |
| Município, população, centroide | [IBGE APIs](https://servicodados.ibge.gov.br/api/docs) — Censo 2022 | ao vivo |
| Geologia no ponto | [Macrostrat](https://macrostrat.org) + altitude [Open-Meteo](https://open-meteo.com) | ao vivo |
| Indicadores, marco legal, leilões, centrífugas | `saneamento/knowledge/base.js` (curado, **cada item com link da fonte**) | manual |

> Revise `saneamento/knowledge/base.js` quando o SINISA publicar um novo ano-base ou houver novo leilão.
> Itens com `confianca: "media"` aparecem no app como "a confirmar".

### Endpoints

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/saneamento/radar?local=&produto=` | Radar de compras pré-carregado (PNCP, diários oficiais, notícias, obras em andamento) com confiança e fonte |
| GET | `/api/saneamento/painel` | KPIs, marco legal, concessões, players, centrífugas |
| GET | `/api/saneamento/licitacoes?q=&uf=&status=` | Busca no PNCP (sem `q` = radar do setor por segmento) |
| GET | `/api/saneamento/diarios?termo=&dias=` | Diários oficiais municipais |
| GET | `/api/saneamento/noticias?tema=geral\|leiloes\|regulacao\|lodo\|empresas` | Notícias |
| GET | `/api/saneamento/municipio?nome=&uf=` | Perfil IBGE + triagem geológica no centroide |
| GET | `/api/saneamento/geologia?lat=&lon=` | Triagem geológica/geotécnica em um ponto |
| POST | `/api/saneamento/mercado-lodo` | Estimativa de lodo, centrífugas, polímero e custo de destinação |
| POST | `/api/saneamento/assessor` | `{ mensagem, historico?, modo: "chat"\|"estudo", foco?: { tipo: "uf"\|"regiao", valor } }` → `{ resposta, visuais, baseUsada, ferramentas }` |
| GET/POST/DELETE | `/api/saneamento/conhecimento` | Lista, adiciona (texto ou arquivo PDF/TXT/MD/CSV em base64) e remove documentos da base própria |

### Variáveis de ambiente

| Variável | Uso |
|---|---|
| `ANTHROPIC_API_KEY` | Assessor IA com Claude (tem prioridade; modelo padrão `claude-opus-5-5`) |
| `OPENAI_API_KEY` | Alternativa: assessor com OpenAI (padrão `gpt-4o-mini`) quando não há chave da Anthropic |
| `SANEAMENTO_MODEL` | Opcional — troca o modelo do provedor ativo |
| `CENTRIS_EMPRESA` | Empresa cliente das análises (padrão `Pieralisi do Brasil`); perfil em `saneamento/conhecimento/perfil-empresa-cliente.md` |
| `DATA_DIR` | Pasta onde ficam os documentos enviados pelo Centris e o progresso do Upa Grana (na Railway, aponte para um Volume, ex.: `/data`) |
| `SANEAMENTO_ADMIN_SENHA` | Opcional — exige senha para adicionar/remover documentos da base |
| `OPENAI_BASE_URL` | Opcional — endpoint compatível com a API OpenAI |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Oráculo Financeiro |
| `JORNADA_SENHA` | Opcional — senha para sincronizar o progresso do Upa Grana (recomendado: o servidor é público) |

### Rodar

```bash
npm install    # Node 20+
npm start      # http://localhost:8080/saneamento/
npm test
```

Mapa dos estados: [svg-maps/brazil](https://github.com/VictorCazanave/svg-maps) por Victor Cazanave, licença CC BY 4.0 (`public/saneamento/brasil-mapa.json`).
