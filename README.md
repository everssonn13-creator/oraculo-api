# Oráculo — API

Três produtos no mesmo servidor Express:

| Rota | Produto |
|---|---|
| `/jornada/` | **Upa Grana** — jogo de criaturas para upar seus investimentos pessoais |
| `POST /oraculo` | Oráculo Financeiro (registro de despesas — já existente) |
| `/saneamento/` | **Centris IA** — inteligência comercial do saneamento (configurado para a Pieralisi do Brasil) |
| `/api/saneamento/*` | API da plataforma de saneamento |

## Upa Grana

Jogo simples para organizar as contas e criar o hábito de guardar. Foco em três coisas:

1. **Anotar as contas e saber as datas** (aba 📅 Contas): dia de vencimento, semanais, sem dia fixo (vence no fim do mês), última parcela e descontadas do salário. Dá para colar a lista em texto livre (`lerListaContas`).
2. **Pagar em dia**: marcar "paguei" em cada vencimento. Conta paga em dia dá +20 XP; atrasada tira 25 de HP do guardião.
3. **Guardar um mínimo por semana na reserva**: renda da semana − contas da semana = sobra. Se a sobra não dá o mínimo (semana do aluguel), o mínimo é dispensado. Cumprir dá +50 XP e conta na sequência 🔥.

**Saldo da conta**: o usuário informa o saldo real do banco; o jogo separa o dinheiro para as contas não pagas em ordem de vencimento (🛡️ garantidas, +10 XP cada se antes do vencimento) e mostra quanto fica livre até o próximo recebimento. **Próximos recebimentos** (salário e transferência da esposa, com data) somam ao saldo na data em que caem; ao atualizar o saldo depois, os que já caíram passam a contar como recebidos. Marcar conta paga ou guardar na reserva desconta do saldo.

**Outras criaturas** chocam ao cumprir desafios de hábito (`desafiosCaptura`): mínimo da semana pela 1ª vez, 10 contas em dia, reserva de 7 dias, 4 semanas seguidas, saldo atualizado em 7 dias, mês perfeito e reserva de 1 mês. Cada uma cresce com o XP ganho depois da captura.

O guardião (Pedrisco → Bastião → Égide, o Titã, pixel art original em `public/jornada/sprites.js`) evolui com o XP dos hábitos, não com o tamanho da poupança: nível 8 e 18. A reserva mostra quantos dias de contas ela cobre, com meta inicial de 1 mês.

Regras em `public/jornada/regras.js` (testadas em `test/jornada.test.js`). `node scripts/build-upa-grana.mjs` gera `public/jornada/upa-grana.html`, o jogo num arquivo só, que é a versão publicada no claude.ai (salva o progresso no armazenamento privado da conta).

No servidor, o progresso também é sincronizado em `DATA_DIR/upa-grana.json` (`GET/PUT /api/jornada/estado`); defina `JORNADA_SENHA` para exigir senha.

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
