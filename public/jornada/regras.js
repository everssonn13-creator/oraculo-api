// Upa Grana — regras do jogo (puro, sem DOM: roda no navegador e nos testes do Node)

// ---------- Criaturas (uma por pilar de investimento) ----------
export const ESPECIES = {
  reserva:     { pilar: "Reserva de emergência", tipo: "Escudo",  cor: "#4f8cff", formas: ["🐢", "🐢", "🐢"], nomes: ["Cascudo", "Casco-Forte", "Muralha Ancestral"], dica: "Dinheiro com liquidez diária para imprevistos." },
  rendafixa:   { pilar: "Renda fixa",            tipo: "Juros",   cor: "#22c3a6", formas: ["🦫", "🦫", "🦫"], nomes: ["Castorzinho", "Castor Construtor", "Castor Barragem"], dica: "Tesouro, CDB, LCI/LCA: constrói devagar e sempre." },
  acoes:       { pilar: "Ações",                 tipo: "Fogo",    cor: "#ff7a3d", formas: ["🐮", "🐃", "🐂"], nomes: ["Bezerrim", "Novilho Bravo", "Touro Dourado"], dica: "Sócio de empresas: oscila, mas cresce no longo prazo." },
  fiis:        { pilar: "Fundos imobiliários",   tipo: "Renda",   cor: "#f5c518", formas: ["🐛", "🐝", "🐝"], nomes: ["Larvinha", "Operária", "Rainha da Colmeia"], dica: "Imóveis em cotas que pagam 'mel' (rendimento) todo mês." },
  exterior:    { pilar: "Exterior",              tipo: "Vento",   cor: "#a070ff", formas: ["🐥", "🦅", "🦅"], nomes: ["Filhote Errante", "Águia Viajante", "Águia Global"], dica: "Dólar e mercados de fora: protege contra riscos do Brasil." },
  previdencia: { pilar: "Longo prazo / Previdência", tipo: "Natureza", cor: "#5cc65c", formas: ["🌱", "🌿", "🌳"], nomes: ["Brotinho", "Árvore Sábia", "Carvalho Milenar"], dica: "O que você planta hoje para colher na aposentadoria." },
  cripto:      { pilar: "Cripto",                tipo: "Caos",    cor: "#ff5fa2", formas: ["🦎", "🐲", "🐉"], nomes: ["Lagartix", "Dragão Volátil", "Dragão Lendário"], dica: "Alto risco: mantenha uma fatia pequena." },
  sonhos:      { pilar: "Metas e sonhos",        tipo: "Sonho",   cor: "#ff9ad5", formas: ["🐴", "🦄", "🦄"], nomes: ["Potrinho", "Unicórnio", "Unicórnio Alado"], dica: "Viagem, carro, casa: metas com data marcada." }
};
export const TIME_PADRAO = ["reserva", "rendafixa", "acoes", "fiis", "exterior", "previdencia"];
export const TAMANHO_TIME = 6;

// ---------- Nível da criatura: cresce com o saldo do pilar ----------
// Nível L exige saldo de 10 × L² (na moeda escolhida)  →  1 mil = nv 10 · 10 mil = nv 31 · 100 mil = nv 100
export const EVOLUCOES = [16, 36]; // nv 16 ≈ 2.560 · nv 36 ≈ 12.960
export const NIVEL_MAX = 100;
export const saldoParaNivel = (n) => 10 * n * n;
export function nivelPorSaldo(saldo) {
  if (!(saldo > 0)) return 0; // 0 = ainda é ovo
  return Math.max(1, Math.min(NIVEL_MAX, Math.floor(Math.sqrt(saldo / 10))));
}
export const estagioPorNivel = (n) => (n <= 0 ? -1 : n >= EVOLUCOES[1] ? 2 : n >= EVOLUCOES[0] ? 1 : 0);

// ---------- Datas ----------
const pad = (n) => String(n).padStart(2, "0");
export const hojeISO = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const mesDe = (dataISO) => dataISO.slice(0, 7);
export function somarMes(mes, delta) {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(a, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}
export function mesesEntre(inicio, fim) { // inclusivo
  const out = [];
  for (let m = inicio; m <= fim; m = somarMes(m, 1)) out.push(m);
  return out;
}
export function semanaISO(dataISO) {
  const d = new Date(dataISO + "T12:00:00");
  const dia = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dia + 3);
  const primeira = new Date(d.getFullYear(), 0, 4);
  const n = 1 + Math.round(((d - primeira) / 86400000 - 3 + ((primeira.getDay() + 6) % 7)) / 7);
  return `${d.getFullYear()}-W${pad(n)}`;
}
export function inicioSemana(dataISO) {
  const d = new Date(dataISO + "T12:00:00");
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return hojeISO(d);
}
const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 86400000);

// ---------- Estado ----------
export function estadoInicial(hoje = hojeISO()) {
  return {
    versao: 1,
    perfil: { nome: "", moeda: "GBP", frequencia: "semanal", diaPagamento: 5, renda: 0, metaPct: 20, custoVida: 0, inicio: mesDe(hoje) },
    contas: [],        // { id, nome, valor, frequencia: semanal|mensal }
    time: [...TIME_PADRAO],
    movs: [],          // { id, data, tipo: aporte|resgate|rendimento|ajuste, pilar, valor, nota }
    rendaMes: {},      // { "2026-11": 5200 } — renda real do mês (senão usa perfil.renda)
    missoes: {},       // { "2026-W48": ["id", ...] } — missões já resgatadas
    insignias: {},     // { id: "2026-11-28" }
    atualizadoEm: null
  };
}

export const efeitoNoSaldo = (m) => (m.tipo === "resgate" ? -m.valor : m.valor); // ajuste pode ser negativo
export function saldos(estado) {
  const s = {};
  for (const id of Object.keys(ESPECIES)) s[id] = 0;
  for (const m of estado.movs) s[m.pilar] = (s[m.pilar] || 0) + efeitoNoSaldo(m);
  for (const id in s) s[id] = Math.max(0, Math.round(s[id] * 100) / 100);
  return s;
}
export const patrimonio = (estado) => Object.values(saldos(estado)).reduce((a, b) => a + b, 0);
export const SEMANAS_POR_MES = 52 / 12;
export const DIAS_SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
export const ehSemanal = (estado) => estado.perfil.frequencia === "semanal";
export function pagamentosNoMes(mes, diaSemana) {
  const [a, m] = mes.split("-").map(Number);
  let n = 0;
  for (let d = 1, fim = new Date(a, m, 0).getDate(); d <= fim; d++) if (new Date(a, m - 1, d).getDay() === Number(diaSemana)) n++;
  return n;
}
// Renda do mês: valor informado no mês; senão renda mensal, ou renda semanal × dias de pagamento do mês (4 ou 5)
export function rendaDoMes(estado, mes) {
  if (estado.rendaMes?.[mes] != null) return Number(estado.rendaMes[mes]) || 0;
  const r = Number(estado.perfil.renda) || 0;
  return ehSemanal(estado) ? r * pagamentosNoMes(mes, estado.perfil.diaPagamento ?? 5) : r;
}
export const rendaSemanal = (estado) => (ehSemanal(estado) ? Number(estado.perfil.renda) || 0 : (Number(estado.perfil.renda) || 0) / SEMANAS_POR_MES);
// Custo de vida mensal: soma das contas (semanais × 52/12) ou o valor informado direto
export function custoMensal(estado) {
  const contas = estado.contas || [];
  if (!contas.length) return Number(estado.perfil.custoVida) || 0;
  return contas.reduce((t, c) => t + (Number(c.valor) || 0) * (c.frequencia === "semanal" ? SEMANAS_POR_MES : 1), 0);
}
export const custoSemanal = (estado) => custoMensal(estado) / SEMANAS_POR_MES;
export const sobraSemanal = (estado) => rendaSemanal(estado) - custoSemanal(estado);

// Dinheiro novo guardado no mês (aportes − resgates). Rendimento e valorização não contam: é esforço seu.
export function aporteLiquidoMes(estado, mes) {
  let t = 0;
  for (const m of estado.movs) {
    if (mesDe(m.data) !== mes) continue;
    if (m.tipo === "aporte") t += m.valor;
    if (m.tipo === "resgate") t -= m.valor;
  }
  return t;
}
export const taxaPoupanca = (estado, mes) => {
  const r = rendaDoMes(estado, mes);
  return r > 0 ? aporteLiquidoMes(estado, mes) / r : 0;
};

// ---------- Chefe do mês ----------
export const CHEFES = [
  { nome: "Gastão Impulsivo", emoji: "👹", fala: "Compra agora, pensa depois!" },
  { nome: "Dona Fatura", emoji: "🧾", fala: "Parcelei tudo em 12x sem você ver." },
  { nome: "Sr. Delivery", emoji: "🛵", fala: "Mais um lanchinho não faz mal..." },
  { nome: "Juros Rotativos", emoji: "🐍", fala: "Pague só o mínimo, eu cuido do resto." },
  { nome: "Inflacionix", emoji: "🎈", fala: "Vou derreter seu dinheiro parado." },
  { nome: "Assinaturas Fantasmas", emoji: "👻", fala: "Você nem lembra que paga a gente." },
  { nome: "Rei do Cartão", emoji: "💳", fala: "Limite é sugestão!" },
  { nome: "Feira das Promoções", emoji: "🏷️", fala: "50% off em coisa que você não precisa!" },
  { nome: "Preguiçoso do Amanhã", emoji: "🦥", fala: "Investe mês que vem..." },
  { nome: "Tentação do Shopping", emoji: "🛍️", fala: "Você merece. De novo." },
  { nome: "Boleto Surpresa", emoji: "📮", fala: "Lembra de mim? Vence hoje." },
  { nome: "Gigante Consumista", emoji: "🦍", fala: "Quanto mais coisas, mais feliz!" }
];
export const CHEFES_ESPECIAIS = {
  "01": { nome: "Hidra do IPVA & IPTU", emoji: "🐉", fala: "Janeiro é meu! Três cabeças, três boletos." },
  "11": { nome: "Black Friday Sombria", emoji: "🖤", fala: "Só hoje! (e amanhã, e depois...)" },
  "12": { nome: "Papai Gastel", emoji: "🎅", fala: "Ho ho ho! Presente pra todo mundo no cartão!" }
};
export function chefeDoMes(estado, mes) {
  const [a, m] = mes.split("-").map(Number);
  const base = CHEFES_ESPECIAIS[mes.slice(5)] || CHEFES[(a * 12 + m) % CHEFES.length];
  const hpMax = Math.round(rendaDoMes(estado, mes) * (estado.perfil.metaPct || 0) / 100);
  const dano = Math.max(0, aporteLiquidoMes(estado, mes));
  return { ...base, mes, hpMax, dano, hp: Math.max(0, hpMax - dano), derrotado: hpMax > 0 && dano >= hpMax, critico: hpMax > 0 && dano >= hpMax * 1.5 };
}

// ---------- Chefinho da semana (para quem recebe por semana) ----------
export const CHEFINHOS = [
  { nome: "Capanga do Lanche", emoji: "🍔" }, { nome: "Mini-Gastão", emoji: "👺" }, { nome: "Cafezinho Diário", emoji: "☕" },
  { nome: "Fantasma do App", emoji: "📱" }, { nome: "Goblin do Frete", emoji: "📦" }, { nome: "Rato da Máquina", emoji: "🐀" },
  { nome: "Duende do Uber", emoji: "🚕" }, { nome: "Diabinho do Pub", emoji: "🍺" }
];
const somarDias = (dataISO, n) => { const d = new Date(dataISO + "T12:00:00"); d.setDate(d.getDate() + n); return hojeISO(d); };
export function chefinhoDaSemana(estado, dataISO) {
  const ini = inicioSemana(dataISO), fim = somarDias(ini, 6);
  const sem = semanaISO(ini);
  const base = CHEFINHOS[Number(sem.slice(-2)) % CHEFINHOS.length];
  const hpMax = Math.round(rendaSemanal(estado) * (estado.perfil.metaPct || 0) / 100);
  let dano = 0;
  for (const m of estado.movs) if (m.data >= ini && m.data <= fim) dano += m.tipo === "aporte" ? m.valor : m.tipo === "resgate" ? -m.valor : 0;
  dano = Math.max(0, dano);
  return { ...base, semana: sem, ini, fim, hpMax, dano, hp: Math.max(0, hpMax - dano), derrotado: hpMax > 0 && dano >= hpMax };
}
export function historicoChefinhos(estado, hoje = hojeISO()) {
  if (!ehSemanal(estado)) return [];
  const out = [], atual = inicioSemana(hoje);
  for (let d = inicioSemana((estado.perfil.inicio || mesDe(hoje)) + "-01"); d <= atual; d = somarDias(d, 7)) {
    out.push({ ...chefinhoDaSemana(estado, d), emAndamento: d === atual });
  }
  return out;
}

// Histórico de chefes e sequência (streak) de meses vencidos
export function historicoChefes(estado, hoje = hojeISO()) {
  const atual = mesDe(hoje);
  const inicio = estado.perfil.inicio || atual;
  return mesesEntre(inicio, atual).map((mes) => ({ ...chefeDoMes(estado, mes), emAndamento: mes === atual }));
}
// Sequência antes do mês (meses fechados seguidos vencidos). O mês atual entra se já foi vencido.
export function sequenciaAte(hist, idx) {
  let s = 0;
  for (let i = idx - 1; i >= 0; i--) { if (hist[i].derrotado) s++; else break; }
  return s;
}
export function sequenciaAtual(estado, hoje = hojeISO()) {
  const h = historicoChefes(estado, hoje);
  if (!h.length) return 0;
  const ult = h.length - 1;
  return sequenciaAte(h, ult) + (h[ult].derrotado ? 1 : 0);
}
export const multiplicador = (seq) => Math.min(2, 1 + 0.1 * seq);

// ---------- Missões semanais ----------
export const MISSOES = [
  { id: "dois_aportes", auto: true, xp: 120, titulo: "Faça 2 aportes nesta semana", icone: "⚡" },
  { id: "pilar_fraco", auto: true, xp: 150, titulo: "Aporte na criatura de menor nível do time", icone: "🩹" },
  { id: "rendimento", auto: true, xp: 80, titulo: "Registre um rendimento recebido (juros, dividendos, aluguéis)", icone: "🍯" },
  { id: "quarto_meta", auto: true, xp: 150, titulo: "Guarde 1/4 da meta do mês nesta semana", icone: "🎯" },
  { id: "atualiza_saldo", auto: true, xp: 60, titulo: "Atualize o saldo real de um pilar (valorização)", icone: "🔄" },
  { id: "assinaturas", auto: false, xp: 100, titulo: "Revise suas assinaturas e cancele uma que não usa", icone: "👻" },
  { id: "sem_impulso", auto: false, xp: 100, titulo: "Passe 3 dias seguidos sem compras por impulso", icone: "🧘" },
  { id: "cozinhar", auto: false, xp: 80, titulo: "Troque 2 deliveries por comida feita em casa", icone: "🍳" },
  { id: "estudar", auto: false, xp: 80, titulo: "Estude 15 min sobre um investimento que você não conhece", icone: "📚" },
  { id: "fatura", auto: false, xp: 90, titulo: "Confira a fatura do cartão linha por linha", icone: "🔍" },
  { id: "vender_parado", auto: false, xp: 120, titulo: "Venda algo parado em casa e invista o valor", icone: "📦" },
  { id: "taxas", auto: false, xp: 90, titulo: "Compare as taxas da sua corretora/banco com outra", icone: "⚖️" }
];
function hash(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function missoesDaSemana(semana) {
  const autos = MISSOES.filter((m) => m.auto), manuais = MISSOES.filter((m) => !m.auto);
  const h = hash(semana);
  const a1 = autos[h % autos.length], a2 = autos[(h + 1 + (h >>> 8) % (autos.length - 1)) % autos.length];
  const man = manuais[(h >>> 4) % manuais.length];
  return [a1, a2 === a1 ? autos[(autos.indexOf(a1) + 1) % autos.length] : a2, man];
}
export function progressoMissao(estado, missao, hoje = hojeISO()) {
  if (!missao.auto) return { feito: true, texto: "Marque quando cumprir" };
  const ini = inicioSemana(hoje);
  const daSemana = estado.movs.filter((m) => m.data >= ini && m.data <= hoje);
  const aportes = daSemana.filter((m) => m.tipo === "aporte");
  switch (missao.id) {
    case "dois_aportes": return { feito: aportes.length >= 2, texto: `${Math.min(2, aportes.length)}/2 aportes` };
    case "rendimento": return { feito: daSemana.some((m) => m.tipo === "rendimento"), texto: daSemana.some((m) => m.tipo === "rendimento") ? "Registrado" : "Nenhum ainda" };
    case "atualiza_saldo": return { feito: daSemana.some((m) => m.tipo === "ajuste"), texto: daSemana.some((m) => m.tipo === "ajuste") ? "Atualizado" : "Nenhum ainda" };
    case "quarto_meta": {
      const alvo = rendaDoMes(estado, mesDe(hoje)) * (estado.perfil.metaPct || 0) / 100 / 4;
      const tot = aportes.reduce((a, m) => a + m.valor, 0);
      return { feito: alvo > 0 && tot >= alvo, texto: `${dinheiro(tot)} de ${dinheiro(alvo)}` };
    }
    case "pilar_fraco": {
      const s = saldosNoDia(estado, ini);
      const fraco = [...estado.time].sort((a, b) => (s[a] || 0) - (s[b] || 0))[0];
      const ok = aportes.some((m) => m.pilar === fraco);
      return { feito: ok, texto: `Alvo: ${ESPECIES[fraco]?.nomes[0] || fraco}`, alvo: fraco };
    }
  }
  return { feito: false, texto: "" };
}
function saldosNoDia(estado, dataISO) { // saldos antes do dia (para a missão não mudar de alvo no meio da semana)
  return saldos({ ...estado, movs: estado.movs.filter((m) => m.data < dataISO) });
}

// ---------- Insígnias ----------
export const INSIGNIAS = [
  { id: "primeiro_aporte", icone: "🥚", nome: "Chocadeira", desc: "Faça seu primeiro aporte e choque um ovo", xp: 200 },
  { id: "mil", icone: "🪙", nome: "Primeiro Milhar", desc: "Patrimônio de 1.000", xp: 300 },
  { id: "reserva3", icone: "🛡️", nome: "Escudo de Bronze", desc: "Reserva cobre 3 meses do custo de vida", xp: 500 },
  { id: "primeira_evolucao", icone: "✨", nome: "Metamorfose", desc: "Evolua uma criatura pela primeira vez", xp: 400 },
  { id: "chefe", icone: "⚔️", nome: "Caçador de Chefes", desc: "Derrote um chefe do mês", xp: 300 },
  { id: "critico", icone: "💥", nome: "Golpe Crítico", desc: "Guarde 150% da meta em um mês", xp: 500 },
  { id: "time_completo", icone: "🎒", nome: "Time Completo", desc: "Todas as 6 criaturas do time chocadas", xp: 600 },
  { id: "reserva6", icone: "🏰", nome: "Escudo de Ouro", desc: "Reserva cobre 6 meses do custo de vida", xp: 800 },
  { id: "dez_mil", icone: "💎", nome: "Cinco Dígitos", desc: "Patrimônio de 10.000", xp: 800 },
  { id: "sequencia3", icone: "🔥", nome: "Em Chamas", desc: "3 chefes seguidos derrotados", xp: 700 },
  { id: "semanas4", icone: "📅", nome: "Ritmo Semanal", desc: "Derrote 4 chefinhos da semana seguidos", xp: 500 },
  { id: "taxa30", icone: "🚀", nome: "Foguete", desc: "Taxa de poupança de 30% ou mais em um mês", xp: 600 },
  { id: "renda_passiva", icone: "🍯", nome: "Mel Passivo", desc: "Rendimentos de um mês pagam 10% do custo de vida", xp: 800 },
  { id: "sequencia6", icone: "🌋", nome: "Vulcão", desc: "6 chefes seguidos derrotados", xp: 1200 },
  { id: "forma_final", icone: "👑", nome: "Forma Final", desc: "Uma criatura chega ao último estágio", xp: 1000 },
  { id: "cem_mil", icone: "🏆", nome: "Seis Dígitos", desc: "Patrimônio de 100.000", xp: 2000 }
];
export function insigniasConquistadas(estado, hoje = hojeISO()) {
  const s = saldos(estado), pat = Object.values(s).reduce((a, b) => a + b, 0);
  const hist = historicoChefes(estado, hoje);
  const niveis = estado.time.map((id) => nivelPorSaldo(s[id]));
  const custo = custoMensal(estado);
  let maiorSeq = 0, seq = 0;
  for (const h of hist) { seq = h.derrotado ? seq + 1 : (h.emAndamento ? seq : 0); maiorSeq = Math.max(maiorSeq, seq); }
  const rendMes = {};
  for (const m of estado.movs) if (m.tipo === "rendimento") rendMes[mesDe(m.data)] = (rendMes[mesDe(m.data)] || 0) + m.valor;
  const ok = {
    primeiro_aporte: estado.movs.some((m) => m.tipo === "aporte"),
    mil: pat >= 1000,
    reserva3: custo > 0 && s.reserva >= custo * 3,
    reserva6: custo > 0 && s.reserva >= custo * 6,
    primeira_evolucao: niveis.some((n) => n >= EVOLUCOES[0]),
    forma_final: niveis.some((n) => n >= EVOLUCOES[1]),
    chefe: hist.some((h) => h.derrotado),
    critico: hist.some((h) => h.critico),
    time_completo: estado.time.length === TAMANHO_TIME && niveis.every((n) => n > 0),
    dez_mil: pat >= 10000,
    cem_mil: pat >= 100000,
    sequencia3: maiorSeq >= 3,
    sequencia6: maiorSeq >= 6,
    semanas4: (() => { let q = 0, mx = 0; for (const c of historicoChefinhos(estado, hoje)) { q = c.derrotado ? q + 1 : (c.emAndamento ? q : 0); mx = Math.max(mx, q); } return mx >= 4; })(),
    taxa30: hist.some((h) => rendaDoMes(estado, h.mes) > 0 && aporteLiquidoMes(estado, h.mes) / rendaDoMes(estado, h.mes) >= 0.3),
    renda_passiva: custo > 0 && Object.values(rendMes).some((v) => v >= custo * 0.1)
  };
  return INSIGNIAS.filter((i) => ok[i.id]).map((i) => i.id);
}

// ---------- XP e nível do treinador ----------
// Aporte: 1 XP a cada 10 × multiplicador da sequência · Rendimento: 1 XP a cada 20
// Chefe vencido: 300 XP (+200 se crítico) · Missões e insígnias: XP próprio
export function xpTotal(estado, hoje = hojeISO()) {
  const hist = historicoChefes(estado, hoje);
  const idxMes = Object.fromEntries(hist.map((h, i) => [h.mes, i]));
  let xp = 0;
  for (const m of estado.movs) {
    if (m.tipo === "aporte") {
      const i = idxMes[mesDe(m.data)];
      xp += (m.valor / 10) * multiplicador(i == null ? 0 : sequenciaAte(hist, i));
    }
    if (m.tipo === "rendimento") xp += m.valor / 20;
  }
  for (const h of hist) if (h.derrotado) xp += 300 + (h.critico ? 200 : 0);
  for (const c of historicoChefinhos(estado, hoje)) if (c.derrotado) xp += 80;
  for (const [sem, ids] of Object.entries(estado.missoes || {})) {
    for (const id of ids) xp += MISSOES.find((m) => m.id === id)?.xp || 0;
  }
  for (const id of Object.keys(estado.insignias || {})) xp += INSIGNIAS.find((i) => i.id === id)?.xp || 0;
  return Math.round(xp);
}
export const xpParaNivelTreinador = (n) => 25 * n * n;
export const nivelTreinador = (xp) => Math.max(1, Math.floor(Math.sqrt(xp / 25)));
export function tituloTreinador(n) {
  if (n >= 40) return "Lenda do Patrimônio";
  if (n >= 30) return "Mestre Investidor";
  if (n >= 20) return "Estrategista";
  if (n >= 15) return "Investidor";
  if (n >= 10) return "Poupador";
  if (n >= 5) return "Aprendiz";
  return "Novato";
}

// ---------- Energia: criatura sem aporte há muito tempo fica com fome ----------
export function energia(estado, pilar, hoje = hojeISO()) {
  const datas = estado.movs.filter((m) => m.pilar === pilar && (m.tipo === "aporte" || m.tipo === "rendimento")).map((m) => m.data).sort();
  if (!datas.length) return null;
  const dias = diasEntre(datas[datas.length - 1], hoje);
  const pct = dias <= 30 ? 100 : Math.max(0, Math.round(100 - ((dias - 30) / 60) * 100));
  return { pct, dias };
}

// ---------- Projeção: em quanto tempo evolui no ritmo atual ----------
export function ritmoMensal(estado, pilar, hoje = hojeISO()) {
  const atual = mesDe(hoje);
  const meses = [somarMes(atual, -3), somarMes(atual, -2), somarMes(atual, -1)];
  const inicio = estado.perfil.inicio || atual;
  const validos = meses.filter((m) => m >= inicio);
  const consider = validos.length ? validos : [atual];
  let t = 0;
  for (const m of estado.movs) if (m.pilar === pilar && consider.includes(mesDe(m.data))) t += efeitoNoSaldo(m.tipo === "ajuste" ? { ...m, valor: 0 } : m);
  return t / consider.length;
}
export function projecaoEvolucao(estado, pilar, hoje = hojeISO()) {
  const s = saldos(estado)[pilar] || 0;
  const n = nivelPorSaldo(s);
  const alvoNivel = EVOLUCOES.find((e) => e > n);
  if (!alvoNivel) return null;
  const falta = saldoParaNivel(alvoNivel) - s;
  const ritmo = ritmoMensal(estado, pilar, hoje);
  return { alvoNivel, falta, ritmo, meses: ritmo > 0 ? Math.ceil(falta / ritmo) : null };
}

// ---------- Dicas do Professor (regras simples, não é recomendação de investimento) ----------
export function dicasProfessor(estado, hoje = hojeISO()) {
  const s = saldos(estado), p = estado.perfil, dicas = [];
  const custo = custoMensal(estado);
  if (!p.renda) dicas.push("Configure sua renda em ⚙️ para eu calcular os chefes.");
  if (custo > 0 && s.reserva < custo * 6 && estado.time.includes("reserva")) {
    const meses = (s.reserva / custo).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
    dicas.push(`Seu ${nomeAtual("reserva", s.reserva)} cobre ${meses} meses. Antes de arriscar, leve a reserva a 6 meses (${dinheiro(custo * 6)}).`);
  }
  if (ehSemanal(estado) && p.renda) {
    const cs = chefinhoDaSemana(estado, hoje);
    const sobra = sobraSemanal(estado);
    if ((estado.contas || []).length) dicas.push(sobra > 0
      ? `Depois das contas, sobram ${dinheiro(sobra)} por semana. Sua meta semanal é ${dinheiro(cs.hpMax)}${cs.hpMax > sobra ? " (acima da sobra: reveja a meta ou as contas)" : ""}.`
      : `Suas contas (${dinheiro(custoSemanal(estado))}/semana) passam da sua renda semanal. Dá para cortar alguma?`);
    if (cs.hpMax > 0 && !cs.derrotado) dicas.push(`Chefinho da semana: guarde mais ${dinheiro(cs.hp)} até domingo para derrotar ${cs.nome}.`);
  }
  const ch = chefeDoMes(estado, mesDe(hoje));
  if (ch.hpMax > 0 && !ch.derrotado) {
    const [a, m] = mesDe(hoje).split("-").map(Number);
    const diasRest = new Date(a, m, 0).getDate() - Number(hoje.slice(8));
    dicas.push(`Faltam ${dinheiro(ch.hp)} para derrotar ${ch.nome} — ${diasRest} dia(s) até o fim do mês.`);
  }
  const famintas = estado.time.filter((id) => { const e = energia(estado, id, hoje); return e && e.pct < 50; });
  if (famintas.length) dicas.push(`${famintas.map((id) => nomeAtual(id, s[id])).join(", ")} está(ão) com fome: sem aporte há mais de 2 meses.`);
  const ovos = estado.time.filter((id) => !(s[id] > 0));
  if (ovos.length && ovos.length < estado.time.length) dicas.push(`Ainda há ${ovos.length} ovo(s) no time. Um aporte pequeno já choca e rende a insígnia Time Completo.`);
  if (s.cripto > 0 && s.cripto > patrimonio(estado) * 0.1) dicas.push("O Dragão (cripto) passou de 10% do patrimônio. Ele é forte, mas imprevisível.");
  if (!dicas.length) dicas.push("Tudo em ordem, treinador! Mantenha o ritmo: constância vale mais que aportes heroicos.");
  return dicas;
}
export function nomeAtual(id, saldo) {
  const e = ESPECIES[id];
  const est = estagioPorNivel(nivelPorSaldo(saldo));
  return est < 0 ? `Ovo de ${e.nomes[0]}` : e.nomes[est];
}

// ---------- Moeda ----------
export const MOEDAS = { GBP: "£ Libra", BRL: "R$ Real", EUR: "€ Euro", USD: "US$ Dólar" };
let moedaAtual = "GBP";
export function definirMoeda(m) { if (MOEDAS[m]) moedaAtual = m; }
export const simboloMoeda = () => ({ GBP: "£", BRL: "R$", EUR: "€", USD: "US$" }[moedaAtual]);
export const dinheiro = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: moedaAtual, maximumFractionDigits: Math.abs(v) >= 1000 ? 0 : 2 });
// Aceita "1.234,56" (BR), "1,234.56" (UK), "12,50", "12.50", "1,200", "£ 30"
export function lerNumero(v) {
  if (typeof v === "number") return v;
  let t = String(v || "").trim().replace(/[^\d.,-]/g, "");
  if (t.includes(",") && t.includes(".")) {
    const dec = t[Math.max(t.lastIndexOf(","), t.lastIndexOf("."))];
    t = t.split(dec === "," ? "." : ",").join("").replace(",", ".");
  } else if (t.includes(",")) {
    t = /^-?\d{1,3}(,\d{3})+$/.test(t) ? t.replace(/,/g, "") : t.replace(",", ".");
  } else if ((t.match(/\./g) || []).length > 1) {
    t = t.replace(/\./g, "");
  }
  return Number(t) || 0;
}
