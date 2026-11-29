// Upa Grana — regras do jogo (puro, sem DOM: roda no navegador e nos testes do Node)

// ---------- Criaturas (uma por pilar de investimento) ----------
export const ESPECIES = {
  reserva:     { pilar: "Reserva de emergência", tipo: "Escudo",  cor: "#4f8cff", formas: ["🪨", "🛡️", "🏰"], nomes: ["Pedrisco", "Bastião", "Égide, o Titã"], dica: "Dinheiro com liquidez diária para imprevistos. Égide protege o reino de qualquer emergência." },
  rendafixa:   { pilar: "Renda fixa",            tipo: "Juros",   cor: "#22c3a6", formas: ["💧", "🌊", "🐋"], nomes: ["Gotícula", "Maré Constante", "Leviatã dos Juros"], dica: "Tesouro, CDB, LCI/LCA: gota a gota, os juros viram oceano." },
  acoes:       { pilar: "Ações",                 tipo: "Fogo",    cor: "#ff7a3d", formas: ["🔥", "😈", "🐦‍🔥"], nomes: ["Fagulha", "Ígneo", "Fênix Rubra"], dica: "Sócio de empresas: queima e renasce nas crises, mas sobe no longo prazo." },
  fiis:        { pilar: "Fundos imobiliários",   tipo: "Renda",   cor: "#f5c518", formas: ["🧱", "🗼", "🏯"], nomes: ["Tijolim", "Torre Viva", "Cidadela"], dica: "Imóveis em cotas: cada janela da Cidadela paga aluguel todo mês." },
  exterior:    { pilar: "Exterior",              tipo: "Vento",   cor: "#a070ff", formas: ["🌬️", "🦅", "🌪️"], nomes: ["Brisa", "Grifo Errante", "Rei da Tempestade"], dica: "Dólar e mercados de fora: voa por cima dos riscos de um só país." },
  previdencia: { pilar: "Longo prazo / Previdência", tipo: "Natureza", cor: "#5cc65c", formas: ["🌰", "🌳", "🌲"], nomes: ["Semente Antiga", "Druida-Tronco", "Ent Milenar"], dica: "O que você planta hoje, o Ent colhe na sua aposentadoria." },
  cripto:      { pilar: "Cripto",                tipo: "Caos",    cor: "#ff5fa2", formas: ["👾", "🐲", "🐉"], nomes: ["Glitch", "Wyrm Volátil", "Dragão do Caos"], dica: "Alto risco: poderoso e imprevisível. Mantenha uma fatia pequena." },
  sonhos:      { pilar: "Metas e sonhos",        tipo: "Sonho",   cor: "#ff9ad5", formas: ["⭐", "😇", "✨"], nomes: ["Estrelinha", "Arauto", "Celestial"], dica: "Viagem, carro, casa: metas com data marcada." }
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
export const somarDias = (dataISO, n) => { const d = new Date(dataISO + "T12:00:00"); d.setDate(d.getDate() + n); return hojeISO(d); };
const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 86400000);

// ---------- Estado ----------
export function estadoInicial(hoje = hojeISO()) {
  return {
    versao: 1,
    perfil: { nome: "", moeda: "GBP", frequencia: "semanal", diaPagamento: 5, renda: 0, metaPct: 20, custoVida: 0, inicio: mesDe(hoje) },
    contas: [],        // { id, nome, valor, frequencia: semanal|mensal, dia (mensal), fim, noSalario }
    pagas: {},         // { "idConta|2026-12-06": true | "2026-11-28" (data em que foi paga antes) }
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
// ---------- Contas reais: dia de vencimento, data final, descontada do salário ----------
export const temContas = (estado) => (estado.contas || []).some((c) => Number(c.valor) > 0);
export const contaAtiva = (c, data) => !c.fim || data <= c.fim;
const ultimoDia = (mes) => { const [a, m] = mes.split("-").map(Number); return `${mes}-${pad(new Date(a, m, 0).getDate())}`; };
const diaNoMes = (mes, dia) => `${mes}-${pad(Math.min(Number(dia), Number(ultimoDia(mes).slice(8))))}`;
const diaPag = (estado) => Number(estado.perfil.diaPagamento ?? 5);
function datasNoDiaDaSemana(ini, fim, dow) {
  const out = [];
  let d = ini;
  while (new Date(d + "T12:00:00").getDay() !== Number(dow)) d = somarDias(d, 1);
  for (; d <= fim; d = somarDias(d, 7)) out.push(d);
  return out;
}
const chaveConta = (c, data) => `${c.id}|${data}`;
// Ocorrências de contas cujo dinheiro sai no período (conta paga antes do vencimento conta no dia em que foi paga)
// Cada vencimento de conta entre ini e fim (pela data de vencimento). Sem dia fixo = até o fim do mês.
export function ocorrencias(estado, ini, fim) {
  const out = [], pagas = estado.pagas || {};
  for (const c of estado.contas || []) {
    const v = Number(c.valor) || 0;
    if (!(v > 0) || c.noSalario) continue;
    const vencs = [];
    if (c.frequencia === "semanal") vencs.push(...datasNoDiaDaSemana(ini, fim, diaPag(estado)));
    else for (let m = mesDe(ini); m <= mesDe(fim); m = somarMes(m, 1)) vencs.push(c.dia ? diaNoMes(m, c.dia) : ultimoDia(m));
    for (const venc of vencs) {
      if (venc < ini || venc > fim || !contaAtiva(c, venc)) continue;
      const chave = chaveConta(c, venc), pg = pagas[chave];
      const pagaEm = typeof pg === "string" ? pg : pg ? venc : null;
      out.push({ conta: c, venc, valor: v, chave, paga: Boolean(pg), pagaEm, semDia: c.frequencia !== "semanal" && !c.dia });
    }
  }
  return out.sort((x, y) => x.venc.localeCompare(y.venc) || x.conta.nome.localeCompare(y.conta.nome));
}
// Contas cujo dinheiro sai no período (paga antes do vencimento conta no dia em que foi paga)
export function contasNoPeriodo(estado, ini, fim) {
  return ocorrencias(estado, somarDias(ini, -62), somarDias(fim, 62))
    .map((o) => ({ ...o, data: o.pagaEm && o.pagaEm < o.venc ? o.pagaEm : o.venc, estimada: o.semDia }))
    .filter((o) => o.data >= ini && o.data <= fim)
    .sort((x, y) => x.data.localeCompare(y.data) || x.conta.nome.localeCompare(y.conta.nome));
}
const somaValores = (lista) => lista.reduce((t, o) => t + o.valor, 0);
// Renda que entra no período. Semanal: renda × dias de pagamento; quando um desconto no salário termina, o salário sobe.
export function rendaNoPeriodo(estado, ini, fim) {
  const ents = (estado.entradas || []).filter((x) => x.data >= ini && x.data <= fim);
  const informadas = ents.reduce((t, x) => t + Number(x.valor), 0);
  const semanasComSalario = new Set((estado.entradas || []).filter((x) => x.quem === "eu").map((x) => inicioSemana(x.data)));
  if (ehSemanal(estado)) {
    const r0 = Number(estado.perfil.renda) || 0;
    const descontos0 = (estado.contas || []).filter((c) => c.noSalario && c.fim && c.frequencia === "semanal");
    return informadas + datasNoDiaDaSemana(ini, fim, diaPag(estado)).filter((d) => !semanasComSalario.has(inicioSemana(d)))
      .reduce((t, d) => t + r0 + (r0 ? descontos0.filter((c) => d > c.fim).reduce((x, c) => x + Number(c.valor), 0) : 0), 0);
  }
  return informadas + rendaHabitualNoPeriodo(estado, ini, fim);
}
function rendaHabitualNoPeriodo(estado, ini, fim) {
  const r = Number(estado.perfil.renda) || 0;
  const descontos = (estado.contas || []).filter((c) => c.noSalario && c.fim && c.frequencia === "semanal");
  if (ehSemanal(estado)) {
    return datasNoDiaDaSemana(ini, fim, diaPag(estado)).reduce((t, d) => t + r + descontos.filter((c) => d > c.fim).reduce((x, c) => x + Number(c.valor), 0), 0);
  }
  let t = 0;
  for (let m = mesDe(ini); m <= mesDe(fim); m = somarMes(m, 1)) {
    const a = ini > `${m}-01` ? ini : `${m}-01`, b = fim < ultimoDia(m) ? fim : ultimoDia(m);
    t += r * (diasEntre(a, b) + 1) / Number(ultimoDia(m).slice(8));
  }
  return t;
}
export function rendaDoMes(estado, mes) {
  if (estado.rendaMes?.[mes] != null) return Number(estado.rendaMes[mes]) || 0;
  return Math.round(rendaNoPeriodo(estado, `${mes}-01`, ultimoDia(mes)) * 100) / 100;
}
export const rendaSemanal = (estado) => (ehSemanal(estado) ? Number(estado.perfil.renda) || 0 : (Number(estado.perfil.renda) || 0) / SEMANAS_POR_MES);
export const custoDoMes = (estado, mes) => (temContas(estado) ? somaValores(contasNoPeriodo(estado, `${mes}-01`, ultimoDia(mes))) : Number(estado.perfil.custoVida) || 0);
export const sobraDoMes = (estado, mes) => rendaDoMes(estado, mes) - custoDoMes(estado, mes);
export function semanaReal(estado, dataISO) {
  const ini = inicioSemana(dataISO), fim = somarDias(ini, 6);
  const contas = contasNoPeriodo(estado, ini, fim);
  const renda = rendaNoPeriodo(estado, ini, fim);
  const custo = somaValores(contas);
  return { ini, fim, renda, contas, custo, sobra: renda - custo };
}
// Custo de vida típico de hoje (para a reserva): mensais + semanais × 52/12, só contas ativas e que saem do seu bolso
export function custoMensal(estado, hoje = hojeISO()) {
  if (!temContas(estado)) return Number(estado.perfil.custoVida) || 0;
  return estado.contas.filter((c) => !c.noSalario && contaAtiva(c, hoje))
    .reduce((t, c) => t + (Number(c.valor) || 0) * (c.frequencia === "semanal" ? SEMANAS_POR_MES : 1), 0);
}
export const custoSemanal = (estado, hoje) => custoMensal(estado, hoje) / SEMANAS_POR_MES;
export const sobraSemanal = (estado, hoje) => rendaSemanal(estado) - custoSemanal(estado, hoje);
// Contas que vão acabar: quanto dinheiro fica livre
export function liberacoes(estado, hoje = hojeISO()) {
  return (estado.contas || []).filter((c) => c.fim && c.fim >= hoje && Number(c.valor) > 0)
    .map((c) => ({ conta: c, fim: c.fim, porMes: Number(c.valor) * (c.frequencia === "semanal" ? SEMANAS_POR_MES : 1) }))
    .sort((a, b) => a.fim.localeCompare(b.fim));
}

// ---------- Colar lista de contas (texto livre, como numa conversa) ----------
const NOMES_MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
let seqId = 0;
const novoId = () => Date.now().toString(36) + (seqId++).toString(36) + Math.random().toString(36).slice(2, 5);
export function lerListaContas(texto, hoje = hojeISO(), diaPagamento = 5) {
  let freq = "mensal";
  const contas = [], pagas = {};
  for (const bruta of String(texto || "").split(/\r?\n/)) {
    const t = bruta.trim();
    if (!t) continue;
    const linha = t.replace(/[*_]/g, "");
    if (!/^[-•–·]/.test(t)) {
      if (/semana|semanal/i.test(linha) && !/total/i.test(linha)) freq = "semanal";
      else if (/mensa|por m[eê]s/i.test(linha) && !/total/i.test(linha)) freq = "mensal";
      continue;
    }
    const corpo = linha.replace(/^[-•–·]\s*/, "");
    const mv = corpo.match(/(?:£|R\$|€|US\$|\$)\s*([\d.,]*\d)/) || corpo.match(/([\d.,]*\d)\s*(?:libras|reais|euros|d[oó]lares)/i);
    if (!mv) continue;
    const c = {
      id: novoId(),
      nome: corpo.split(/\s+[—–-]\s+|:\s/)[0].replace(/[~(].*$/, "").trim().slice(0, 30) || "Conta",
      valor: lerNumero(mv[1]),
      frequencia: /\/\s*semana|por semana|semanal|toda semana/i.test(corpo) ? "semanal" : /\/\s*m[eê]s|por m[eê]s|mensal/i.test(corpo) ? "mensal" : freq,
      dia: null, fim: null,
      noSalario: /descontad[oa]|sai d[oa] sal[aá]rio|direto d[oa] sal[aá]rio/i.test(corpo)
    };
    const dm = corpo.match(/\bdia\s+(\d{1,2})\b/i);
    if (dm && c.frequencia === "mensal") c.dia = Math.min(31, Number(dm[1]));
    const fm = corpo.match(/(?:última|ultima|até|termina|acaba)[^0-9]{0,12}(\d{1,2})\/(\d{1,2})\/(\d{2,4})/i);
    if (fm) c.fim = `${fm[3].length === 2 ? "20" + fm[3] : fm[3]}-${pad(fm[2])}-${pad(fm[1])}`;
    else {
      const pm = corpo.match(/faltam\s+(\d+)\s+parcelas?/i);
      if (pm && c.frequencia === "semanal") c.fim = datasNoDiaDaSemana(hoje, somarDias(hoje, 7 * Number(pm[1]) + 7), diaPagamento)[Number(pm[1]) - 1];
      else if (pm && c.dia) { let m = mesDe(hoje); if (diaNoMes(m, c.dia) < hoje) m = somarMes(m, 1); c.fim = diaNoMes(somarMes(m, Number(pm[1]) - 1), c.dia); }
    }
    const pg = corpo.match(new RegExp(`(${NOMES_MESES.join("|")})[^.;)]*?j[aá] (?:foi )?pag`, "i"));
    if (pg && c.dia) {
      const idx = NOMES_MESES.indexOf(pg[1].toLowerCase()) + 1;
      let ano = Number(hoje.slice(0, 4));
      if (idx < Number(hoje.slice(5, 7))) ano++;
      const venc = diaNoMes(`${ano}-${pad(idx)}`, c.dia);
      pagas[chaveConta(c, venc)] = venc > hoje ? hoje : true;
    }
    contas.push(c);
  }
  return { contas, pagas };
}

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
  const meta = (estado.perfil.metaPct || 0) / 100;
  const sobra = temContas(estado) ? sobraDoMes(estado, mes) : null;
  const hpMax = Math.round(sobra == null ? rendaDoMes(estado, mes) * meta : Math.max(0, sobra) * meta);
  const dano = Math.max(0, aporteLiquidoMes(estado, mes));
  return { ...base, mes, sobra, apertado: sobra != null && sobra <= 0, hpMax, dano, hp: Math.max(0, hpMax - dano), derrotado: hpMax > 0 && dano >= hpMax, critico: hpMax > 0 && dano >= hpMax * 1.5 };
}

// ---------- Chefinho da semana (para quem recebe por semana) ----------
export const CHEFINHOS = [
  { nome: "Capanga do Lanche", emoji: "🍔" }, { nome: "Mini-Gastão", emoji: "👺" }, { nome: "Cafezinho Diário", emoji: "☕" },
  { nome: "Fantasma do App", emoji: "📱" }, { nome: "Goblin do Frete", emoji: "📦" }, { nome: "Rato da Máquina", emoji: "🐀" },
  { nome: "Duende do Uber", emoji: "🚕" }, { nome: "Diabinho do Pub", emoji: "🍺" }
];
export function chefinhoDaSemana(estado, dataISO) {
  const ini = inicioSemana(dataISO), fim = somarDias(ini, 6);
  const sem = semanaISO(ini);
  const base = CHEFINHOS[Number(sem.slice(-2)) % CHEFINHOS.length];
  const meta = (estado.perfil.metaPct || 0) / 100;
  const real = temContas(estado) ? semanaReal(estado, ini) : null;
  const hpMax = Math.round(real ? Math.max(0, real.sobra) * meta : rendaSemanal(estado) * meta);
  let dano = 0;
  for (const m of estado.movs) if (m.data >= ini && m.data <= fim) dano += m.tipo === "aporte" ? m.valor : m.tipo === "resgate" ? -m.valor : 0;
  dano = Math.max(0, dano);
  return { ...base, semana: sem, ini, fim, real, pesada: Boolean(real && real.sobra <= 0 && real.renda > 0), hpMax, dano, hp: Math.max(0, hpMax - dano), derrotado: hpMax > 0 && dano >= hpMax };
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
      const alvo = chefeDoMes(estado, mesDe(hoje)).hpMax / 4;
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
    if (cs.pesada) dicas.push(`Semana pesada: as contas (${cs.real.contas.filter((o) => o.valor >= 50).map((o) => o.conta.nome).slice(0, 3).join(", ")}) levam a renda toda. Sem chefinho: só não gaste fora do plano 💪`);
    else if (cs.hpMax > 0 && !cs.derrotado) dicas.push(`Esta semana sobram ${dinheiro(cs.real ? cs.real.sobra : sobraSemanal(estado, hoje))} depois das contas. Guarde mais ${dinheiro(cs.hp)} até domingo para derrotar ${cs.nome}.`);
  }
  const ch = chefeDoMes(estado, mesDe(hoje));
  if (ch.hpMax > 0 && !ch.derrotado) {
    const [a, m] = mesDe(hoje).split("-").map(Number);
    const diasRest = new Date(a, m, 0).getDate() - Number(hoje.slice(8));
    dicas.push(`Faltam ${dinheiro(ch.hp)} para derrotar ${ch.nome} — ${diasRest} dia(s) até o fim do mês.`);
  }
  const lib = liberacoes(estado, hoje);
  if (lib.length) {
    const porMes = lib.reduce((t, l) => t + l.porMes, 0);
    const [a, m, d] = lib[lib.length - 1].fim.split("-");
    dicas.push(`Até ${d}/${m}/${a} terminam ${lib.map((l) => l.conta.nome).join(" e ")}: libera ~${dinheiro(porMes)}/mês. Decida desde já mandar esse valor direto para aportes!`);
  }
  if (ch.apertado) dicas.push(`Em ${mesDe(hoje)} as contas (${dinheiro(custoDoMes(estado, mesDe(hoje)))}) passam da renda (${dinheiro(rendaDoMes(estado, mesDe(hoje)))}). Este mês o objetivo é não usar a reserva.`);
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


// =====================================================================
// MODO SIMPLES: pagar as contas em dia e guardar um mínimo na reserva
// =====================================================================
export const comecouEm = (estado) => estado.perfil.comecouEm || `${estado.perfil.inicio || mesDe(hojeISO())}-01`;
// Situação de um vencimento: paga | atrasada | hoje | futura (contas de antes de começar a usar o app não contam)
export function situacao(o, hoje, desde) {
  if (o.paga) return o.pagaEm && o.pagaEm > o.venc ? "paga-atrasada" : "paga";
  if (o.venc < desde) return "antiga";
  if (o.venc < hoje) return "atrasada";
  if (o.venc === hoje) return "hoje";
  return "futura";
}
export function contasAtrasadas(estado, hoje = hojeISO()) {
  const desde = comecouEm(estado);
  return ocorrencias(estado, desde, somarDias(hoje, -1)).filter((o) => situacao(o, hoje, desde) === "atrasada");
}
export function proximasContas(estado, hoje = hojeISO(), dias = 14) {
  return ocorrencias(estado, hoje, somarDias(hoje, dias)).filter((o) => !o.paga);
}
export const saldoReserva = (estado) => Math.max(0, estado.movs.filter((m) => m.pilar === "reserva").reduce((t, m) => t + efeitoNoSaldo(m), 0));
export function guardadoNoPeriodo(estado, ini, fim) {
  return estado.movs.filter((m) => m.pilar === "reserva" && m.data >= ini && m.data <= fim && (m.tipo === "aporte" || m.tipo === "resgate"))
    .reduce((t, m) => t + (m.tipo === "aporte" ? m.valor : -m.valor), 0);
}
export const minimoSemana = (estado) => Number(estado.perfil.minimoSemana) || 0;
// Semanas desde que começou: guardou o mínimo? Semana em que a sobra não dá o mínimo fica dispensada.
export function semanasGuardar(estado, hoje = hojeISO()) {
  const out = [], atual = inicioSemana(hoje), min = minimoSemana(estado);
  for (let d = inicioSemana(comecouEm(estado)); d <= atual; d = somarDias(d, 7)) {
    const w = semanaReal(estado, d), guardado = guardadoNoPeriodo(estado, d, somarDias(d, 6));
    const alvo = temContas(estado) ? Math.min(min, Math.max(0, Math.floor(w.sobra))) : min;
    out.push({ ...w, guardado, minimo: min, alvo, ok: alvo > 0 ? guardado >= alvo : guardado > 0 || min === 0 ? true : null,
      dispensada: alvo === 0 && min > 0, emAndamento: d === atual });
  }
  return out;
}
export function sequenciaSemanas(estado, hoje = hojeISO()) {
  const ss = semanasGuardar(estado, hoje);
  let n = 0;
  for (let i = ss.length - 1; i >= 0; i--) {
    const w = ss[i];
    if (w.emAndamento && !w.ok) continue; // semana atual ainda pode ser cumprida
    if (w.ok || w.dispensada) { if (w.ok) n++; } else break;
  }
  return n;
}
// XP: conta paga em dia +20 (atrasada +5) · cada £1 guardado +1 · mínimo da semana cumprido +50 · conta garantida antes +10
export function xpGuardiao(estado, hoje = hojeISO()) {
  const desde = comecouEm(estado);
  let xp = 0;
  for (const o of ocorrencias(estado, desde, somarDias(hoje, 62))) {
    const st = situacao(o, hoje, desde);
    if (st === "paga") xp += 20; else if (st === "paga-atrasada") xp += 5;
  }
  xp += Math.max(0, estado.movs.filter((m) => m.pilar === "reserva" && m.tipo === "aporte" && m.data >= desde).reduce((t, m) => t + m.valor, 0));
  for (const w of semanasGuardar(estado, hoje)) if (w.ok && w.alvo > 0) xp += 50;
  xp += 10 * Object.keys(estado.garantidas || {}).length; // contas garantidas com antecedência pelo saldo
  return Math.round(xp);
}
export const EVOLUCOES_GUARDIAO = [8, 18];
export const nivelGuardiao = (xp) => Math.max(1, Math.floor(Math.sqrt(xp / 20)) + 1);
export const xpDoNivel = (n) => 20 * (n - 1) * (n - 1);
export const estagioGuardiao = (n) => (n >= EVOLUCOES_GUARDIAO[1] ? 2 : n >= EVOLUCOES_GUARDIAO[0] ? 1 : 0);
// HP: começa cheio; cada conta atrasada tira 25
export const hpGuardiao = (estado, hoje = hojeISO()) => Math.max(0, 100 - 25 * contasAtrasadas(estado, hoje).length);

// ---------- Saldo real da conta: quais contas ele já garante ----------
export function proximoPagamento(estado, hoje = hojeISO()) {
  return datasNoDiaDaSemana(somarDias(hoje, 1), somarDias(hoje, 7), diaPag(estado))[0];
}
// Recebimentos informados que ainda não estão no saldo
export const entradasPendentes = (estado) => (estado.entradas || []).filter((x) => !x.recebida).sort((a, b) => a.data.localeCompare(b.data));
// Linha do tempo: saldo de hoje + recebimentos nas datas deles − contas não pagas em ordem de vencimento.
// Conta garantida = o dinheiro já estará lá no vencimento. Para na primeira que não cabe.
export function cobertura(estado, hoje = hojeISO()) {
  const c = estado.conta;
  if (!c || !(c.saldo >= 0)) return null;
  const desde = comecouEm(estado);
  const pend = ocorrencias(estado, desde, somarDias(hoje, 45)).filter((o) => !o.paga);
  const ents = entradasPendentes(estado).map((x) => ({ ...x, quando: x.data < hoje ? hoje : x.data }));
  let resto = c.saldo, i = 0;
  const garantidas = [];
  let descoberta = null, faltou = 0;
  for (const o of pend) {
    while (i < ents.length && ents[i].quando <= o.venc) resto += Number(ents[i++].valor);
    if (resto + 0.001 >= o.valor) { resto -= o.valor; garantidas.push(o); } else { descoberta = o; faltou = o.valor - resto; break; }
  }
  const proxEntrada = ents.find((x) => x.quando > hoje)?.quando || proximoPagamento(estado, hoje);
  const aReceber = ents.reduce((t, x) => t + Number(x.valor), 0);
  // Livre: simula o saldo dia a dia pelos próximos 30 dias (recebimento entra antes das contas do mesmo dia).
  // Semanas sem recebimento informado usam os últimos valores informados (estimativa). O ponto mais baixo é o que dá para guardar.
  const ateLivre = somarDias(hoje, 30);
  const previstos = [...ents];
  for (const quem of ["eu", "esposa"]) {
    const doTipo = (estado.entradas || []).filter((x) => x.quem === quem).sort((a, b) => a.data.localeCompare(b.data));
    let base = doTipo[doTipo.length - 1];
    if (!base && quem === "eu" && Number(estado.perfil.renda) > 0) base = { valor: Number(estado.perfil.renda), data: somarDias(proximoPagamento(estado, hoje), -7) };
    if (!base) continue;
    for (let d = somarDias(base.data, 7); d <= ateLivre; d = somarDias(d, 7)) if (d > hoje) previstos.push({ quando: d, valor: base.valor, estimada: true });
  }
  const estimado = previstos.some((x) => x.estimada);
  const eventos = [...previstos.filter((x) => x.quando <= ateLivre).map((x) => ({ data: x.quando, ordem: 0, valor: Number(x.valor) })),
    ...pend.filter((o) => o.venc <= ateLivre).map((o) => ({ data: o.venc, ordem: 1, valor: -o.valor, conta: o }))]
    .sort((x, y) => x.data.localeCompare(y.data) || x.ordem - y.ordem);
  let corrente = c.saldo, minimo = c.saldo, apertoEm = null, primeiraFalta = null;
  for (const ev of eventos) {
    corrente += ev.valor;
    if (corrente < minimo) { minimo = corrente; apertoEm = ev.conta || apertoEm; }
    if (corrente < -0.001 && !primeiraFalta) primeiraFalta = ev.conta;
  }
  return { saldo: c.saldo, em: c.em, aReceber, garantidas, chaves: new Set(garantidas.map((o) => o.chave)), descoberta, faltou,
    ate: garantidas.length ? garantidas[garantidas.length - 1].venc : null, proximaEntrada: proxEntrada,
    ateLivre, estimado, livre: Math.max(0, Math.floor(minimo * 100) / 100), faltaLivre: minimo < -0.001 ? { valor: -minimo, conta: primeiraFalta } : null, apertoEm };
}

// ---------- Criaturas extras: ganhas com desafios de hábito ----------
export function desafiosCaptura(estado, hoje = hojeISO()) {
  const desde = comecouEm(estado);
  const ss = semanasGuardar(estado, hoje);
  const oc = ocorrencias(estado, desde, hoje);
  const emDia = oc.filter((o) => situacao(o, hoje, desde) === "paga").length;
  const custoDia = custoMensal(estado, hoje) * 12 / 365;
  const dias = custoDia > 0 ? saldoReserva(estado) / custoDia : 0;
  let maiorSeq = 0, seq = 0;
  for (const w of ss) { if (w.ok && w.alvo > 0) seq++; else if (!w.dispensada && !w.emAndamento) seq = 0; maiorSeq = Math.max(maiorSeq, seq); }
  const diasSaldo = new Set((estado.conta?.historico || [])).size;
  let mesPerfeito = false;
  for (let m = mesDe(desde); m < mesDe(hoje); m = somarMes(m, 1)) {
    const lista = ocorrencias(estado, `${m}-01` < desde ? desde : `${m}-01`, ultimoDia(m));
    if (lista.length && lista.every((o) => situacao(o, hoje, desde) === "paga")) mesPerfeito = true;
  }
  const d = (id, desc, atual, alvo) => ({ id, desc, atual: Math.min(atual, alvo), alvo, ok: atual >= alvo });
  return [
    d("rendafixa", "Guarde o mínimo da semana pela 1ª vez", ss.filter((w) => w.ok && w.alvo > 0).length, 1),
    d("acoes", "Pague 10 contas em dia", emDia, 10),
    d("fiis", "Reserva cobrindo 7 dias de contas", Math.floor(dias), 7),
    d("exterior", "4 semanas seguidas guardando o mínimo", maiorSeq, 4),
    d("cripto", "Atualize o saldo da conta em 7 dias diferentes", diasSaldo, 7),
    d("sonhos", "Um mês inteiro com todas as contas pagas em dia", mesPerfeito ? 1 : 0, 1),
    d("previdencia", "Reserva cobrindo 1 mês de contas", Math.floor(dias), 30)
  ];
}
