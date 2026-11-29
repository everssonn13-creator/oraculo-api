import * as R from "./regras.js";
import * as S from "./sprites.js";

const { ESPECIES, dinheiro, lerNumero } = R;
const CHAVE = "upagrana:v1";
const CHAVE_SENHA = "upagrana:senha";
const $ = (s, el = document) => el.querySelector(s);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const hoje = () => R.hojeISO();
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const nomeMes = (m) => `${MESES[Number(m.slice(5)) - 1]}/${m.slice(2, 4)}`;
const dataBR = (d) => `${d.slice(8)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const pct = (v) => `${Math.round(v * 100)}%`;


// Diálogo próprio (confirm/prompt do navegador ficam bloqueados em alguns lugares, como apps embutidos)
function perguntar(texto, { campo = false, valor = "", ok = "Confirmar", perigo = false } = {}) {
  return new Promise((resolve) => {
    const d = document.createElement("div");
    d.className = "modal pergunta";
    d.innerHTML = `<div class="modal-fundo"></div><div class="modal-caixa" role="dialog" aria-modal="true">
      <h3>${esc(texto)}</h3>
      ${campo ? `<label class="campo"><input id="p-valor" inputmode="decimal" value="${esc(valor)}" autocomplete="off"></label>` : ""}
      <div class="rodape-botoes"><button class="botao sec" data-r="nao">Cancelar</button><button class="botao ${perigo ? "perigo" : ""}" data-r="sim">${esc(ok)}</button></div></div>`;
    document.body.appendChild(d);
    const inp = d.querySelector("#p-valor");
    (inp || d.querySelector('[data-r="sim"]')).focus();
    const fim = (r) => { d.remove(); resolve(r); };
    d.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-r]");
      if (b) fim(b.dataset.r === "sim" ? (campo ? inp.value : true) : (campo ? null : false));
      else if (ev.target.classList.contains("modal-fundo")) fim(campo ? null : false);
    });
    inp?.addEventListener("keydown", (ev) => { if (ev.key === "Enter") fim(inp.value); });
  });
}

// ================= Estado e persistência =================
let estado = carregarLocal();
function carregarLocal() {
  try {
    const e = JSON.parse(localStorage.getItem(CHAVE));
    if (e && e.perfil && Array.isArray(e.movs)) return { ...R.estadoInicial(), ...e };
  } catch {}
  return R.estadoInicial();
}
let timerSync = null;
function salvar() {
  estado.atualizadoEm = new Date().toISOString();
  try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch {}
  clearTimeout(timerSync);
  timerSync = setTimeout(enviarServidor, 800);
}

let syncDisponivel = true;
const senhaHeader = () => { try { return localStorage.getItem(CHAVE_SENHA) || ""; } catch { return ""; } };
function marcarSync(txt, titulo = "") { const el = $("#sync"); el.textContent = txt; el.title = titulo; }
async function chamarApi(metodo, corpo) {
  const r = await fetch("/api/jornada/estado", {
    method: metodo,
    headers: { "Content-Type": "application/json", "x-jornada-senha": senhaHeader() },
    body: corpo ? JSON.stringify(corpo) : undefined
  });
  if (r.status === 401) {
    const s = await perguntar("Senha de sincronização do Upa Grana", { campo: true, ok: "Entrar" });
    if (s) { try { localStorage.setItem(CHAVE_SENHA, s); } catch {} return chamarApi(metodo, corpo); }
    throw new Error("sem senha");
  }
  if (!r.ok) throw new Error("http " + r.status);
  return r.json();
}
async function baixarServidor() {
  if (globalThis.UPA_SEM_SERVIDOR) return conectarNuvem();
  try {
    const { estado: remoto, persistente } = await chamarApi("GET");
    if (remoto && (!estado.atualizadoEm || remoto.atualizadoEm > estado.atualizadoEm)) {
      estado = { ...R.estadoInicial(), ...remoto };
      try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch {}
      render();
    } else if (!remoto && estado.atualizadoEm) enviarServidor();
    marcarSync(persistente ? "☁️ salvo" : "☁️ temporário", persistente ? "Sincronizado com o servidor" : "Servidor sem DATA_DIR: use Exportar backup de vez em quando");
  } catch {
    syncDisponivel = false;
    marcarSync("📱 local", "Salvando só neste aparelho");
  }
}
// Versão publicada no claude.ai: guarda o progresso no armazenamento privado do artefato (só você lê)
let nuvem = null;
async function conectarNuvem() {
  syncDisponivel = false;
  marcarSync("⏳", "Conectando...");
  try {
    const use = globalThis.claude?.use;
    const [db, user] = use ? await Promise.all([use("db"), use("user")]) : [null, null];
    const id = await user?.id();
    if (!db || !id) throw new Error("indisponível");
    const ref = db.collection("data/users/" + id).doc("upagrana");
    const snap = await Promise.race([ref.get(), new Promise((_, rej) => setTimeout(() => rej(new Error("tempo")), 10000))]);
    nuvem = ref;
    const remoto = snap.exists ? snap.data()?.estado : null;
    if (remoto && (!estado.atualizadoEm || remoto.atualizadoEm > estado.atualizadoEm)) {
      estado = { ...R.estadoInicial(), ...remoto };
      try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch {}
      render();
    } else if (estado.atualizadoEm && (!remoto || remoto.atualizadoEm < estado.atualizadoEm)) await gravarNuvem();
    marcarSync("☁️ salvo", "Salvo na sua conta (privado)");
  } catch {
    nuvem = null;
    marcarSync("📱 local", "Salvando só neste aparelho: exporte backups em ⚙️");
  }
}
let gravando = null;
async function gravarNuvem() {
  if (!nuvem) return;
  if (gravando) { await gravando.catch(() => {}); }
  const copia = JSON.parse(JSON.stringify(estado));
  gravando = nuvem.set({ estado: copia });
  try { await gravando; marcarSync("☁️ salvo", "Salvo na sua conta (privado)"); }
  catch (e) { marcarSync("⚠️ não salvou", "Erro ao salvar na conta (" + (e?.code || "?") + "); ficou neste aparelho. Exporte um backup."); }
  finally { gravando = null; }
}
async function enviarServidor() {
  if (nuvem) return gravarNuvem();
  if (!syncDisponivel) return;
  try { await chamarApi("PUT", { estado }); marcarSync("☁️ salvo"); }
  catch { marcarSync("⚠️ offline", "Não consegui salvar no servidor; ficou salvo neste aparelho"); }
}


const palco = (emoji, cls = "") => `<div><div class="palco" style="margin:auto"><div class="raios"></div><div class="bicho forma ${cls}">${emoji}</div></div></div>`;
function fecharCom(box, resolve) {
  const b = box.querySelector("button");
  const fim = () => { box.hidden = true; resolve(); };
  if (b) { b.onclick = fim; b.focus(); } else setTimeout(fim, 1500);
}
function confete() {
  const cores = ["#ff5fa2", "#f5c518", "#4f8cff", "#22c3a6", "#a070ff", "#ff7a3d"];
  for (let i = 0; i < 60; i++) {
    const c = document.createElement("i");
    c.className = "confete";
    c.style.left = Math.random() * 100 + "vw";
    c.style.background = cores[i % cores.length];
    c.style.animationDuration = 1.6 + Math.random() * 1.8 + "s";
    c.style.animationDelay = Math.random() * 0.4 + "s";
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 4000);
  }
}
function toast(icone, texto) {
  const t = document.createElement("div");
  t.className = "toast";
  t.innerHTML = `<span>${icone}</span>${esc(texto)}`; // ícone é emoji ou <img> gerado aqui
  $("#toasts").appendChild(t);
  setTimeout(() => t.remove(), 3300);
}


const cacheSprites = new Map();
// URL de imagem do sprite pixelado (est = -1 é o ovo)
function spriteURL(id, est) {
  const k = id + est;
  if (cacheSprites.has(k)) return cacheSprites.get(k);
  let url = "";
  try {
    const c = document.createElement("canvas");
    c.width = c.height = 24;
    const g = c.getContext("2d");
    if (est < 0) S.desenharOvo(g, id); else S.desenhar(g, id, est);
    url = c.toDataURL();
  } catch {}
  cacheSprites.set(k, url);
  return url;
}
const imgSprite = (id, est, cls = "") => `<img class="px ${est < 0 ? "px-ovo" : "px-e" + est} ${cls}" src="${spriteURL(id, est)}" alt="${esc(est < 0 ? "Ovo" : ESPECIES[id].nomes[est])}" style="--cor:${ESPECIES[id].cor}">`;

function modalConta(id = null) {
  const c = id ? estado.contas.find((k) => k.id === id) : { nome: "", valor: "", frequencia: "mensal", dia: "", fim: "", noSalario: false };
  abrirModal(`<h3>${id ? "Editar conta" : "Nova conta"}</h3>
    <div class="duas">
      <label class="campo"><span>Nome</span><input id="k-nome" value="${esc(c.nome)}" maxlength="30" placeholder="ex.: Aluguel"></label>
      <label class="campo"><span>Valor (${R.simboloMoeda()})</span><input id="k-valor" inputmode="decimal" value="${c.valor || ""}" placeholder="0"></label>
    </div>
    <div class="duas">
      <label class="campo"><span>Frequência</span><select id="k-freq"><option value="mensal">Todo mês</option><option value="semanal">Toda semana</option></select></label>
      <label class="campo" id="k-campo-dia"><span>Dia do vencimento</span><input id="k-dia" inputmode="numeric" value="${c.dia || ""}" placeholder="sem dia fixo"></label>
    </div>
    <label class="campo"><span>Última parcela (opcional)</span><input id="k-fim" type="date" value="${c.fim || ""}"><small>Para parcelas e contratos que acabam: o jogo mostra o dinheiro que vai ficar livre.</small></label>
    <label class="campo" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="k-sal" ${c.noSalario ? "checked" : ""} style="width:auto"><span style="margin:0">Já é descontada do salário (não sai do bolso; quando terminar, o salário sobe)</span></label>
    <div class="rodape-botoes">${id ? `<button class="botao perigo" id="k-apagar">Apagar</button>` : ""}<button class="botao" id="k-salvar">Salvar</button></div>`, (el) => {
    $("#k-freq", el).value = c.frequencia;
    const upd = () => { $("#k-campo-dia", el).style.visibility = $("#k-freq", el).value === "mensal" ? "visible" : "hidden"; };
    $("#k-freq", el).onchange = upd; upd();
    $("#k-salvar", el).onclick = () => {
      const valor = lerNumero($("#k-valor", el).value);
      if (!(valor > 0)) return toast("⚠️", "Informe o valor da conta.");
      const freq = $("#k-freq", el).value, dia = Math.round(lerNumero($("#k-dia", el).value));
      const dados = { nome: $("#k-nome", el).value.trim() || "Conta", valor, frequencia: freq, dia: freq === "mensal" && dia >= 1 && dia <= 31 ? dia : null, fim: $("#k-fim", el).value || null, noSalario: $("#k-sal", el).checked };
      const antes = snapshot();
      if (id) Object.assign(c, dados); else estado.contas = [...(estado.contas || []), { id: uid(), ...dados }];
      salvar(); fecharModal(); compararEventos(antes);
    };
    $("#k-apagar", el)?.addEventListener("click", async () => {
      if (!(await perguntar(`Apagar a conta ${c.nome}?`, { ok: "Apagar", perigo: true }))) return;
      const antes = snapshot();
      estado.contas = estado.contas.filter((k) => k.id !== id);
      salvar(); fecharModal(); compararEventos(antes);
    });
  });
}

function modalColar() {
  abrirModal(`<h3>Colar lista de contas</h3>
    <p class="muted" style="margin-top:-6px;font-size:13px">Cole do jeito que escreveria numa mensagem. Uma conta por linha, começando com "-". Ex.: <i>- Aluguel — £975, dia 16</i>. Títulos como "Toda semana" mudam a frequência das linhas abaixo. Também entendo "última em 6/1/2027", "faltam 6 parcelas", "descontado do salário", "sem dia fixo" e "a de dezembro já paguei".</p>
    <label class="campo"><textarea id="t-lista" rows="9" placeholder="*Contas mensais*&#10;- Aluguel — £975, dia 16&#10;&#10;*Toda semana*&#10;- Mercado — £100"></textarea></label>
    <div class="previa" id="t-previa">Nada lido ainda.</div>
    <div class="rodape-botoes">${R.temContas(estado) ? `<button class="botao sec" id="t-somar">Adicionar às atuais</button>` : ""}<button class="botao" id="t-trocar">${R.temContas(estado) ? "Substituir todas" : "Usar estas contas"}</button></div>`, (el) => {
    let lido = { contas: [], pagas: {} };
    const ler = () => {
      lido = R.lerListaContas($("#t-lista", el).value, hoje(), estado.perfil.diaPagamento ?? 5);
      $("#t-previa", el).innerHTML = lido.contas.length ? lido.contas.map((k) => `• ${esc(k.nome)}: ${dinheiro(k.valor)} ${k.frequencia === "semanal" ? "/semana" : k.dia ? "dia " + k.dia : "/mês"}${k.noSalario ? " (do salário)" : ""}${k.fim ? " até " + dataBR(k.fim) : ""}`).join("<br>") + (Object.keys(lido.pagas).length ? "<br>✅ " + Object.keys(lido.pagas).length + " já paga(s)" : "") : "Nada lido ainda.";
    };
    $("#t-lista", el).addEventListener("input", ler);
    const aplicar = (somar) => {
      if (!lido.contas.length) return toast("⚠️", "Não encontrei nenhuma conta. Comece cada linha com \"-\" e ponha o valor com £.");
      const antes = snapshot();
      estado.contas = somar ? [...(estado.contas || []), ...lido.contas] : lido.contas;
      estado.pagas = { ...(somar ? estado.pagas : {}), ...lido.pagas };
      salvar(); fecharModal(); compararEventos(antes);
      toast("💸", `${lido.contas.length} contas cadastradas.`);
    };
    $("#t-trocar", el).onclick = () => aplicar(false);
    $("#t-somar", el)?.addEventListener("click", () => aplicar(true));
    setTimeout(() => $("#t-lista", el).focus(), 50);
  });
}


// ================= Modais =================
function abrirModal(html, aoMontar) {
  const velho = $("#modal-conteudo"), novo = velho.cloneNode(false); // elemento novo: sem eventos da janela anterior
  velho.replaceWith(novo);
  novo.innerHTML = html;
  $("#modal").hidden = false;
  aoMontar?.($("#modal-conteudo"));
}
function fecharModal() { $("#modal").hidden = true; R.definirMoeda(estado.perfil.moeda); }

// ================= Guardião: detectar eventos (subiu de nível, evoluiu, bateu o mínimo) =================
function snapshot() {
  const xp = R.xpGuardiao(estado);
  const sem = R.semanasGuardar(estado);
  const estagios = { reserva: R.estagioGuardiao(R.nivelGuardiao(xp)) };
  for (const [id, c] of Object.entries(estado.capturas || {})) estagios[id] = R.estagioGuardiao(R.nivelGuardiao(Math.max(0, xp - c.xp)));
  return { xp, nivel: R.nivelGuardiao(xp), estagios, minimoOk: Boolean(sem.length && sem[sem.length - 1].ok && sem[sem.length - 1].alvo > 0) };
}
const nivelDe = (id, xp) => R.nivelGuardiao(id === "reserva" ? xp : Math.max(0, xp - (estado.capturas?.[id]?.xp ?? xp)));
function compararEventos(antes) {
  const fila = [];
  // novas criaturas
  estado.capturas = estado.capturas || {};
  const xpAgora = R.xpGuardiao(estado);
  for (const d of R.desafiosCaptura(estado)) {
    if (d.ok && !estado.capturas[d.id]) { estado.capturas[d.id] = { em: hoje(), xp: xpAgora }; fila.push({ tipo: "captura", id: d.id, desc: d.desc }); salvar(); }
  }
  const d = snapshot();
  if (d.xp > antes.xp) toast("⭐", `+${d.xp - antes.xp} XP`);
  for (const [id, ed] of Object.entries(d.estagios)) {
    const ea = antes.estagios[id];
    if (ea != null && ed > ea) fila.push({ tipo: "evoluiu", id, de: ea, para: ed });
  }
  if (d.nivel > antes.nivel && !fila.some((f) => f.tipo === "evoluiu" && f.id === "reserva")) toast(imgSprite("reserva", d.estagios.reserva, "mini"), `${ESPECIES.reserva.nomes[d.estagios.reserva]} subiu para o nível ${d.nivel}!`);
  if (!antes.minimoOk && d.minimoOk) fila.push({ tipo: "minimo" });
  render();
  (async () => { for (const ev of fila) await mostrarEvento(ev); render(); })();
}
function mostrarEvento(ev) {
  return new Promise((resolve) => {
    const box = $("#evento"), e = ESPECIES[ev.id || "reserva"];
    box.hidden = false;
    if (ev.tipo === "evoluiu") {
      box.innerHTML = palco(imgSprite(ev.id, ev.de), "piscando") + `<h2>O quê? ${esc(e.nomes[ev.de])} está evoluindo!</h2><p>&nbsp;</p>`;
      setTimeout(() => {
        box.innerHTML = palco(imgSprite(ev.id, ev.para), "surge") + `<h2>${esc(e.nomes[ev.de])} evoluiu para ${esc(e.nomes[ev.para])}!</h2><p>Seus hábitos estão ficando fortes.</p><button class="botao">Incrível!</button>`;
        confete(); fecharCom(box, resolve);
      }, 2200);
    } else if (ev.tipo === "captura") {
      box.innerHTML = palco(imgSprite(ev.id, -1), "piscando") + `<h2>Um ovo apareceu!</h2><p>Desafio cumprido: ${esc(ev.desc)}</p>`;
      setTimeout(() => {
        box.innerHTML = palco(imgSprite(ev.id, 0), "surge") + `<h2>${esc(e.nomes[0])} entrou no seu time!</h2><p>Tipo ${esc(e.tipo)}. Ele cresce com o XP que você ganhar daqui em diante.</p><button class="botao">Bem-vindo!</button>`;
        confete(); fecharCom(box, resolve);
      }, 1800);
    } else {
      box.innerHTML = palco("🛡️", "surge") + `<h2>Mínimo da semana guardado!</h2><p>+50 XP · sequência de ${R.sequenciaSemanas(estado)} semana(s) 🔥</p><button class="botao">Boa!</button>`;
      confete(); fecharCom(box, resolve);
    }
  });
}

// ================= Render =================
const diasAte = (d) => Math.round((new Date(d + "T12:00:00") - new Date(hoje() + "T12:00:00")) / 86400000);
const quando = (d) => { const n = diasAte(d); return n === 0 ? "hoje" : n === 1 ? "amanhã" : n < 0 ? `há ${-n} dia(s)` : `em ${n} dias`; };
const DIAS_CURTOS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const diaSemana = (d) => DIAS_CURTOS[new Date(d + "T12:00:00").getDay()];

function itemConta(o, desde, cob = R.cobertura(estado)) {
  const st = R.situacao(o, hoje(), desde);
  const garantida = !o.paga && cob?.chaves.has(o.chave);
  const sub = st === "paga" ? `paga ✅` : st === "paga-atrasada" ? "paga com atraso" : st === "atrasada" ? `⚠️ venceu ${quando(o.venc)}` : st === "antiga" ? "antes de começar" : (garantida ? "🛡️ garantida · " : "") + (o.semDia ? "até o fim do mês" : `${diaSemana(o.venc)} ${dataBR(o.venc).slice(0, 5)} · ${quando(o.venc)}`);
  return `<label class="conta-item ${o.paga ? "paga" : ""} ${garantida ? "garantida" : ""} ${st === "atrasada" ? "atrasada" : ""} ${st === "hoje" ? "vence-hoje" : ""}">
    <input type="checkbox" data-paga="${esc(o.chave)}" data-venc="${o.venc}" ${o.paga ? "checked" : ""} aria-label="Paguei ${esc(o.conta.nome)}">
    <span class="nome">${esc(o.conta.nome)}<small>${sub}</small></span>
    <span class="v">${dinheiro(o.valor)}</span></label>`;
}

function render() {
  R.definirMoeda(estado.perfil.moeda);
  renderInicio();
  renderContas();
  renderHistorico();
  renderTime();
  renderSaldo();
}

function renderInicio() {
  const h = hoje(), desde = R.comecouEm(estado);
  const xp = R.xpGuardiao(estado), nv = R.nivelGuardiao(xp), est = R.estagioGuardiao(nv);
  const a = R.xpDoNivel(nv), b = R.xpDoNivel(nv + 1), hp = R.hpGuardiao(estado);
  const atrasadas = R.contasAtrasadas(estado), prox = R.proximasContas(estado, h, 14);
  const reserva = R.saldoReserva(estado), custoDia = R.custoMensal(estado) * 12 / 365;
  const seq = R.sequenciaSemanas(estado);
  const e = ESPECIES.reserva;
  let fala;
  if (!R.temContas(estado)) fala = "Vamos começar? Vá na aba 💸 Contas e cole a lista das suas contas.";
  else if (atrasadas.length) fala = `Ai! ${atrasadas.length} conta(s) atrasada(s): ${atrasadas.map((o) => o.conta.nome).join(", ")}. Pague e marque ✅ para eu recuperar HP.`;
  else if (prox.length) fala = `Tudo em dia! Próxima: ${prox[0].conta.nome} ${dinheiro(prox[0].valor)} ${prox[0].semDia ? "até o fim do mês" : quando(prox[0].venc)}.`;
  else fala = "Tudo em dia! Nenhuma conta nas próximas 2 semanas.";
  $("#card-guardiao").innerHTML = `<div class="party">
    <div class="slot lider" style="--cor:${e.cor}">
      <span class="cursor">▶</span>
      <span class="slot-sprite">${imgSprite("reserva", est, `pula ${hp < 50 ? "px-fome" : ""}`)}</span>
      <span class="slot-info">
        <span class="slot-linha"><span class="slot-nome">${esc(e.nomes[est])}</span><span class="slot-nv">Nv${nv}</span></span>
        <span class="hp"><b>HP</b><span class="hp-barra ${hp < 25 ? "baixo" : hp < 55 ? "medio" : ""}"><i style="width:${hp}%"></i></span></span>
        <span class="slot-linha slot-sub"><span>${seq ? `🔥 ${seq} semana(s)` : "contas em dia = HP"}</span><span>${hp}/100</span></span>
        <span class="exp"><i style="width:${Math.min(100, ((xp - a) / (b - a)) * 100)}%"></i></span>
      </span>
    </div>
    <div class="caixa-texto">${esc(fala)}<span class="seta">▼</span></div>
  </div>`;

  const lista = [...atrasadas, ...prox].slice(0, 8);
  $("#card-proximas").innerHTML = `<div class="rotulo">PRÓXIMAS CONTAS</div>
    ${lista.length ? lista.map((o) => itemConta(o, desde)).join("") : `<p class="muted">${R.temContas(estado) ? "Nada vencendo nas próximas 2 semanas. 🎉" : "Nenhuma conta cadastrada."}</p>`}
    <button class="botao sec mini" data-ir="contas" style="margin-top:10px">Ver o mês inteiro</button>`;

  const metaReserva = R.custoMensal(estado) || 0;
  $("#card-reserva").innerHTML = `<div class="rotulo">RESERVA</div>
    <div class="reserva-num">${dinheiro(reserva)}</div>
    ${custoDia ? `<p class="muted" style="margin:2px 0 8px">Cobre <b>${reserva < custoDia ? "menos de 1 dia" : Math.floor(reserva / custoDia) + " dia(s)"}</b> das suas contas.${reserva < metaReserva ? ` Primeira meta: 1 mês de contas (${dinheiro(metaReserva)}).` : " 1 mês de contas garantido! Próxima meta: 3 meses."}</p>
    <div class="barra"><i style="width:${Math.min(100, (reserva / (reserva < metaReserva ? metaReserva : metaReserva * 3)) * 100)}%"></i></div>` : ""}
    ${linhaMinimo()}
    <button class="botao grande-btn" data-acao="guardar">🛡️ Guardar na reserva</button>`;
}
function linhaMinimo() {
  const min = R.minimoSemana(estado);
  if (!min) return `<p class="muted" style="font-size:13px;margin:10px 0 0">Defina em ⚙️ um mínimo para guardar por semana.</p>`;
  const w = R.semanasGuardar(estado).pop();
  if (!w) return "";
  if (w.dispensada) return `<p class="muted" style="font-size:13px;margin:10px 0 0">🥵 Semana pesada: o mínimo fica para a próxima.</p>`;
  return `<p style="font-size:14px;margin:10px 0 0">Mínimo da semana: <b>${dinheiro(Math.max(0, w.guardado))}</b> de <b>${dinheiro(w.alvo)}</b> ${w.guardado >= w.alvo ? "✅" : ""}</p>`;
}

function renderSaldo() {
  const cob = R.cobertura(estado);
  if (!R.temContas(estado)) { $("#card-saldo").hidden = true; return; }
  $("#card-saldo").hidden = false;
  const ents = R.entradasPendentes(estado);
  const listaEnt = `<div class="entradas">
    <div class="semana-topo"><b>💷 Próximos recebimentos</b><button class="botao mini sec" data-acao="entrada">＋ Informar</button></div>
    ${ents.length ? ents.map((x) => `<div class="entrada"><span>${x.quem === "esposa" ? "💜 Esposa" : "💼 Meu salário"}<small>${diaSemana(x.data)} ${dataBR(x.data).slice(0, 5)}${x.data <= hoje() ? " · já caiu? atualize o saldo" : ""}</small></span><b class="pos">+${dinheiro(x.valor)}</b><button class="del" data-del-entrada="${x.id}" aria-label="Apagar">✕</button></div>`).join("")
      : `<p class="muted" style="font-size:13px;margin:4px 0 0">Informe seu salário e o que sua esposa vai enviar para eu somar ao saldo.</p>`}
  </div>`;
  if (!cob) {
    $("#card-saldo").innerHTML = `<div class="rotulo">SALDO DA CONTA</div>
      <p class="muted" style="margin:6px 0 10px">Coloque o saldo real do banco e eu mostro quais contas ele já garante.</p>
      <button class="botao grande-btn" data-acao="saldo" style="margin-top:0">🏦 Atualizar saldo</button>${listaEnt}`;
    return;
  }
  const dias = diasAte(cob.em);
  $("#card-saldo").innerHTML = `<div class="rotulo">SALDO DA CONTA · ${dias === 0 ? "atualizado hoje" : `atualizado há ${-dias} dia(s)`}</div>
    <div class="saldo-linha"><div class="reserva-num">${dinheiro(cob.saldo)}</div><button class="botao mini sec" data-acao="saldo">🏦 Atualizar</button></div>
    ${cob.aReceber ? `<p class="muted" style="margin:0 0 4px;font-size:13px">+ ${dinheiro(cob.aReceber)} a receber = <b>${dinheiro(cob.saldo + cob.aReceber)}</b></p>` : ""}
    <p style="margin:6px 0 4px">${cob.garantidas.length ? `🛡️ Garante <b>${cob.garantidas.length} conta(s)</b> até <b>${dataBR(cob.ate).slice(0, 5)}</b>.` : "Ainda não garante a próxima conta."}
    ${!cob.descoberta ? " Todas as contas dos próximos 45 dias estão garantidas! 🎉" : ""}</p>
    <p class="muted" style="margin:0;font-size:13px">${cob.faltaLivre
      ? `Livre para guardar: <b>${dinheiro(0)}</b>. Segure esse dinheiro: em ${dataBR(cob.faltaLivre.conta.venc).slice(0, 5)}, depois de pagar ${esc(cob.faltaLivre.conta.conta.nome)}, a conta fica <b class="neg" style="white-space:nowrap">−${dinheiro(cob.faltaLivre.valor)}</b>.`
      : `Livre para guardar: <b class="pos">${dinheiro(cob.livre)}</b> — pagando todas as contas até ${dataBR(cob.ateLivre).slice(0, 5)}, nunca falta.`}
      ${cob.estimado ? "<br><small>Semanas sem recebimento informado usam os seus últimos valores.</small>" : ""}</p>
    ${listaEnt}`;
}

function proximoDia(dow) { // próxima data (a partir de hoje) que cai nesse dia da semana
  let d = hoje();
  while (new Date(d + "T12:00:00").getDay() !== dow) d = R.somarDias(d, 1);
  return d;
}
function modalEntrada(quem = "eu") {
  const sugestao = { eu: proximoDia(Number(estado.perfil.diaPagamento ?? 5)), esposa: proximoDia(6) };
  abrirModal(`<h3>💷 Informar recebimento</h3>
    <div class="seg" style="grid-template-columns:1fr 1fr"><button data-quem="eu">💼 Meu salário</button><button data-quem="esposa">💜 Esposa</button></div>
    <div class="duas">
      <label class="campo"><span>Valor (${R.simboloMoeda()})</span><input id="e-valor" inputmode="decimal" placeholder="0" autocomplete="off"></label>
      <label class="campo"><span>Quando cai</span><input id="e-data" type="date"></label>
    </div>
    <p class="muted" style="font-size:13px;margin-top:-4px">Soma com o saldo na data em que cair. Quando o dinheiro entrar, é só atualizar o saldo.</p>
    <div class="rodape-botoes"><button class="botao" id="e-ok">Salvar</button></div>`, (el) => {
    const upd = () => {
      el.querySelectorAll("[data-quem]").forEach((b) => b.classList.toggle("on", b.dataset.quem === quem));
      $("#e-data", el).value = sugestao[quem];
    };
    el.addEventListener("click", (ev) => { const b = ev.target.closest("[data-quem]"); if (b) { quem = b.dataset.quem; upd(); } });
    upd();
    setTimeout(() => $("#e-valor", el).focus(), 50);
    $("#e-ok", el).onclick = () => {
      const v = lerNumero($("#e-valor", el).value);
      if (!(v > 0)) return toast("⚠️", "Informe o valor.");
      const antes = snapshot();
      estado.entradas = [...(estado.entradas || []), { id: uid(), quem, valor: v, data: $("#e-data", el).value || sugestao[quem], recebida: false }];
      salvar(); fecharModal(); compararEventos(antes);
      const cob = R.cobertura(estado);
      if (cob?.ate) toast("🛡️", `Com isso, contas garantidas até ${dataBR(cob.ate).slice(0, 5)}.`);
    };
  });
}

function renderTime() {
  const xp = R.xpGuardiao(estado), desafios = R.desafiosCaptura(estado);
  const slot = (id) => {
    const e = ESPECIES[id], nv = nivelDe(id, xp), est = R.estagioGuardiao(nv);
    const base = id === "reserva" ? 0 : estado.capturas[id].xp;
    const a = R.xpDoNivel(nv), b = R.xpDoNivel(nv + 1), x = Math.max(0, xp - base);
    return `<div class="slot ${id === "reserva" ? "lider" : ""}" style="--cor:${e.cor}">
      <span class="cursor">▶</span>
      <span class="slot-sprite">${imgSprite(id, est, "pula")}</span>
      <span class="slot-info">
        <span class="slot-linha"><span class="slot-nome">${esc(e.nomes[est])}</span><span class="slot-nv">Nv${nv}</span></span>
        <span class="slot-dica">${esc(e.tipo)}${est < 2 ? ` · evolui no Nv${R.EVOLUCOES_GUARDIAO[est]}` : " · forma final"}</span>
        <span class="exp"><i style="width:${Math.min(100, ((x - a) / (b - a)) * 100)}%"></i></span>
      </span></div>`;
  };
  estado.capturas = estado.capturas || {};
  const donos = ["reserva", ...Object.keys(estado.capturas)];
  const falta = desafios.filter((d) => !estado.capturas[d.id]);
  $("#party-time").innerHTML = `<div class="party">
    <div class="party-topo"><span>TIME</span><span>${donos.length}/${desafios.length + 1}</span></div>
    ${donos.map(slot).join("")}
    ${falta.map((d) => `<div class="slot slot-ovo">
      <span class="cursor"></span>
      <span class="slot-sprite"><img class="px px-ovo sombra-ovo" src="${spriteURL(d.id, -1)}" alt=""></span>
      <span class="slot-info"><span class="slot-nome">???</span>
        <span class="slot-dica">${esc(d.desc)}</span>
        <span class="slot-linha slot-sub"><span class="exp" style="margin-right:8px"><i style="width:${(d.atual / d.alvo) * 100}%"></i></span><span>${d.atual}/${d.alvo}</span></span>
      </span></div>`).join("")}
    <div class="caixa-texto">${falta.length ? "Cumpra desafios para chocar novos ovos. Toda criatura cresce com o XP dos seus hábitos." : "Time completo! Agora é evoluir todo mundo."}<span class="seta">▼</span></div>
  </div>`;
}

function modalSaldo() {
  const c = estado.conta;
  abrirModal(`<h3>🏦 Saldo real da conta</h3>
    <p class="muted" style="margin-top:-6px">Abra o app do banco e coloque o saldo de agora. Eu separo esse dinheiro para as próximas contas, por ordem de vencimento.</p>
    <label class="campo"><span>Saldo (${R.simboloMoeda()})</span><input id="s-valor" inputmode="decimal" value="${c ? c.saldo : ""}" placeholder="0"></label>
    <div class="rodape-botoes"><button class="botao" id="s-ok">Atualizar</button></div>`, (el) => {
    setTimeout(() => { const i = $("#s-valor", el); i.focus(); i.select(); }, 50);
    $("#s-ok", el).onclick = () => {
      const txt = $("#s-valor", el).value.trim();
      if (!txt) return toast("⚠️", "Informe o saldo.");
      const antes = snapshot();
      const h = hoje();
      for (const x of estado.entradas || []) if (x.data <= h) x.recebida = true; // o saldo novo já inclui o que caiu
      estado.conta = { saldo: lerNumero(txt), em: h, historico: [...new Set([...(estado.conta?.historico || []), h])].slice(-400) };
      estado.garantidas = estado.garantidas || {};
      const cob = R.cobertura(estado);
      let novas = 0;
      for (const o of cob.garantidas) if (o.venc > h && !estado.garantidas[o.chave]) { estado.garantidas[o.chave] = h; novas++; }
      salvar(); fecharModal(); compararEventos(antes);
      toast("🛡️", cob.garantidas.length ? `${cob.garantidas.length} conta(s) garantida(s) até ${dataBR(cob.ate).slice(0, 5)}${novas ? ` · +${novas * 10} XP` : ""}` : "Saldo atualizado.");
    };
  });
}

function renderContas() {
  const h = hoje(), desde = R.comecouEm(estado), mes = R.mesDe(h);
  const meses = [mes, R.somarMes(mes, 1)];
  $("#meses-contas").innerHTML = !R.temContas(estado)
    ? `<div class="vazio">Nenhuma conta ainda.<br>Toque em <b>📋 Colar lista</b> e cole suas contas como numa mensagem.</div>`
    : meses.map((m) => {
      const ini = `${m}-01`, fim = R.somarDias(R.somarMes(m, 1) + "-01", -1);
      const oc = R.ocorrencias(estado, ini > desde ? ini : desde, fim); // só a partir de quando começou a usar
      const pagas = oc.filter((o) => o.paga).length, total = oc.reduce((t, o) => t + o.valor, 0);
      return `<div class="cartao">
        <div class="semana-topo"><b style="font-size:16px">${MESES_LONGOS[Number(m.slice(5)) - 1]}</b><span>${pagas}/${oc.length} pagas · ${dinheiro(total)}</span></div>
        <div class="barra" style="margin:6px 0 8px"><i style="width:${oc.length ? (pagas / oc.length) * 100 : 0}%;background:var(--good)"></i></div>
        ${oc.map((o) => itemConta(o, desde)).join("")}
      </div>`;
    }).join("");

  const lib = R.liberacoes(estado);
  $("#liberacoes").innerHTML = lib.length ? `<div class="cartao"><div class="rotulo" style="margin-bottom:8px">🔓 VAI FICAR LIVRE</div>${lib.map((l) =>
    `<div class="linha-lib"><span>${esc(l.conta.nome)} termina em ${dataBR(l.fim)}</span><b class="pos">+${dinheiro(l.porMes)}/mês</b></div>`).join("")}
    <p class="muted" style="font-size:13px;margin:8px 0 0">Quando terminarem, aumente o mínimo da semana em ⚙️ antes de se acostumar a gastar.</p></div>` : "";

  const contas = [...(estado.contas || [])].sort((a, b) => (a.frequencia === b.frequencia ? 0 : a.frequencia === "mensal" ? -1 : 1) || (a.dia || 99) - (b.dia || 99));
  $("#lista-contas").innerHTML = contas.map((k) => `<button class="linha" data-editar-conta="${k.id}" style="width:100%;text-align:left">
    <div class="ico">${k.noSalario ? "🧾" : k.frequencia === "semanal" ? "🔁" : "📅"}</div>
    <div><b>${esc(k.nome)}</b><small>${k.frequencia === "semanal" ? "toda semana" : k.dia ? "todo dia " + k.dia : "por mês, sem dia fixo"}${k.noSalario ? " · sai do salário" : ""}${k.fim ? " · até " + dataBR(k.fim) : ""}${k.fim && k.fim < h ? " (terminou)" : ""}</small></div>
    <div class="valor">${dinheiro(k.valor)}</div></button>`).join("");
}
const MESES_LONGOS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

function renderHistorico() {
  const ss = R.semanasGuardar(estado).reverse();
  $("#lista-semanas").innerHTML = ss.map((w) => `<div class="linha">
    <div class="ico">${w.emAndamento ? "⏳" : w.dispensada ? "🥵" : w.ok ? "✅" : "❌"}</div>
    <div><b>Semana de ${dataBR(w.ini).slice(0, 5)}</b><small>sobra ${dinheiro(w.sobra)} · mínimo ${dinheiro(w.alvo)}</small></div>
    <div class="valor ${w.guardado > 0 ? "pos" : ""}">${dinheiro(w.guardado)}</div></div>`).join("") || `<div class="vazio">Nenhuma semana ainda.</div>`;
  const movs = estado.movs.filter((m) => m.pilar === "reserva" && (m.tipo === "aporte" || m.tipo === "resgate")).sort((a, b) => (b.data + b.id).localeCompare(a.data + a.id));
  $("#lista-movs").innerHTML = movs.slice(0, 200).map((m) => `<div class="linha"><div class="ico">${m.tipo === "aporte" ? "🛡️" : "🚨"}</div>
    <div><b>${m.tipo === "aporte" ? "Guardei" : "Retirei"}</b><small>${dataBR(m.data)}${m.nota ? " · " + esc(m.nota) : ""}</small></div>
    <div class="valor ${m.tipo === "aporte" ? "pos" : "neg"}">${m.tipo === "aporte" ? "+" : "−"}${dinheiro(m.valor)}<button class="del" data-del="${m.id}" aria-label="Apagar">🗑</button></div></div>`).join("")
    || `<div class="vazio">Nada guardado ainda. Toque em 🛡️ Guardar.</div>`;
}

function modalGuardar(tipo = "aporte") {
  abrirModal(`<h3>${tipo === "aporte" ? "🛡️ Guardar na reserva" : "🚨 Retirar da reserva"}</h3>
    ${tipo === "resgate" ? `<p class="muted" style="margin-top:-6px">Só para emergência. Retirar não tira XP, mas a reserva diminui.</p>` : ""}
    <div class="duas">
      <label class="campo"><span>Valor (${R.simboloMoeda()})</span><input id="g-valor" inputmode="decimal" placeholder="0" autocomplete="off"></label>
      <label class="campo"><span>Data</span><input id="g-data" type="date" value="${hoje()}"></label>
    </div>
    <label class="campo"><span>Observação (opcional)</span><input id="g-nota" maxlength="60" placeholder="${tipo === "aporte" ? "ex.: sobrou do mercado" : "ex.: conserto do carro"}"></label>
    <div class="rodape-botoes">
      ${tipo === "aporte" ? `<button class="botao sec" id="g-trocar">Retirar…</button>` : ""}
      <button class="botao ${tipo === "resgate" ? "perigo" : ""}" id="g-ok">${tipo === "aporte" ? "Guardar" : "Retirar"}</button>
    </div>`, (el) => {
    setTimeout(() => $("#g-valor", el).focus(), 50);
    $("#g-trocar", el)?.addEventListener("click", () => modalGuardar("resgate"));
    $("#g-ok", el).onclick = () => {
      const v = lerNumero($("#g-valor", el).value);
      if (!(v > 0)) return toast("⚠️", "Informe um valor.");
      if (tipo === "resgate" && v > R.saldoReserva(estado) + 0.001) return toast("⚠️", `A reserva tem ${dinheiro(R.saldoReserva(estado))}.`);
      const antes = snapshot();
      estado.movs.push({ id: uid(), data: $("#g-data", el).value || hoje(), tipo, pilar: "reserva", valor: v, nota: $("#g-nota", el).value.trim() });
      if (estado.conta) estado.conta.saldo = Math.round((estado.conta.saldo + (tipo === "aporte" ? -v : v)) * 100) / 100; // dinheiro sai/volta da conta
      salvar(); fecharModal(); compararEventos(antes);
    };
  });
}

function modalConfig(primeiraVez = false) {
  const p = estado.perfil;
  abrirModal(`<h3>${primeiraVez ? "Bem-vindo! 🛡️" : "Configurações"}</h3>
    ${primeiraVez ? `<p class="muted" style="margin-top:-6px">Simples assim: anote suas contas, pague em dia e guarde um mínimo por semana. Seu guardião cresce com esses hábitos.</p>` : ""}
    <label class="campo"><span>Seu nome</span><input id="c-nome" value="${esc(p.nome)}" maxlength="30"></label>
    <div class="duas">
      <label class="campo"><span>Moeda</span><select id="c-moeda">${Object.entries(R.MOEDAS).map(([k, v]) => `<option value="${k}" ${(p.moeda || "GBP") === k ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      <label class="campo"><span>Dia do pagamento</span><select id="c-dia">${R.DIAS_SEMANA.map((d, i) => `<option value="${i}" ${Number(p.diaPagamento ?? 5) === i ? "selected" : ""}>${d}</option>`).join("")}</select></label>
    </div>
    <label class="campo"><span>Salário semanal de costume (opcional)</span><input id="c-renda" inputmode="decimal" value="${p.renda || ""}" placeholder="0"><small>Usado só nas semanas em que você não informar o recebimento. Pode deixar vazio.</small></label>
    <label class="campo"><span>Mínimo para guardar por semana</span><input id="c-min" inputmode="decimal" value="${p.minimoSemana || ""}" placeholder="ex.: 20"><small>Comece pequeno. Em semana pesada o jogo ajusta para o que sobrar.</small></label>
    ${primeiraVez ? "" : `<label class="campo"><span>Tema</span><select id="c-tema"><option value="">Automático</option><option value="light">Claro</option><option value="dark">Escuro</option></select></label>`}
    <div class="rodape-botoes"><button class="botao" id="c-salvar">${primeiraVez ? "Começar!" : "Salvar"}</button></div>
    ${primeiraVez ? "" : `<h3 style="margin-top:22px">Backup</h3>
    <div class="rodape-botoes" style="justify-content:flex-start">
      <button class="botao sec mini" id="c-exp">⬇️ Exportar</button>
      <label class="botao sec mini" style="cursor:pointer">⬆️ Importar<input type="file" id="c-imp" accept="application/json" hidden></label>
      <button class="botao perigo mini" id="c-zerar">Recomeçar do zero</button>
    </div>`}`, (el) => {
    const tema = $("#c-tema", el);
    if (tema) { try { tema.value = localStorage.getItem("upagrana:tema") || ""; } catch {} }
    $("#c-salvar", el).onclick = () => {
      const antes = snapshot();
      p.nome = $("#c-nome", el).value.trim();
      p.moeda = $("#c-moeda", el).value;
      p.frequencia = "semanal";
      p.diaPagamento = Number($("#c-dia", el).value);
      p.renda = lerNumero($("#c-renda", el).value);
      p.minimoSemana = lerNumero($("#c-min", el).value);
      if (!p.comecouEm) p.comecouEm = hoje();
      if (tema) { try { localStorage.setItem("upagrana:tema", tema.value); } catch {} aplicarTema(); }
      salvar(); fecharModal(); compararEventos(antes);
      if (primeiraVez) setTimeout(() => { irPara("contas"); toast("💸", "Agora cole a lista das suas contas."); }, 300);
    };
    $("#c-exp", el)?.addEventListener("click", async () => {
      const nome = `upa-grana-${hoje()}.json`, txt = JSON.stringify(estado, null, 2);
      const dl = globalThis.UPA_SEM_SERVIDOR && globalThis.claude?.use ? await globalThis.claude.use("downloads") : null;
      if (dl) {
        try { await dl.save({ filename: nome, data: new Blob([txt], { type: "application/json" }) }); toast("✅", "Backup salvo."); }
        catch (e) { if (e?.code !== "declined") toast("⚠️", "Não consegui salvar o backup."); }
        return;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([txt], { type: "application/json" })); a.download = nome; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
    $("#c-imp", el)?.addEventListener("change", async (ev) => {
      try {
        const e = JSON.parse(await ev.target.files[0].text());
        if (!e.perfil || !Array.isArray(e.movs)) throw new Error();
        if (!(await perguntar("Substituir o progresso atual pelo backup?", { ok: "Substituir" }))) return;
        estado = { ...R.estadoInicial(), ...e }; salvar(); fecharModal(); render(); toast("✅", "Backup importado.");
      } catch { toast("⚠️", "Arquivo inválido."); }
    });
    $("#c-zerar", el)?.addEventListener("click", async () => {
      if (!(await perguntar("Apagar todo o progresso? Isso não pode ser desfeito (exporte um backup antes).", { ok: "Apagar tudo", perigo: true }))) return;
      estado = R.estadoInicial(); salvar(); fecharModal(); render(); modalConfig(true);
    });
  });
}

function aplicarTema() {
  let t = ""; try { t = localStorage.getItem("upagrana:tema") || ""; } catch {}
  if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
}
function irPara(tela) {
  document.querySelectorAll(".aba").forEach((b) => b.classList.toggle("ativa", b.dataset.tela === tela));
  document.querySelectorAll(".tela").forEach((s) => s.classList.toggle("ativa", s.id === "tela-" + tela));
  window.scrollTo({ top: 0 });
}

// ================= Eventos globais =================
document.addEventListener("click", async (ev) => {
  const t = ev.target;
  if (t.closest(".pergunta")) return;
  if (t.closest("[data-fechar]")) return fecharModal();
  const aba = t.closest(".aba");
  if (aba) return irPara(aba.dataset.tela);
  const ir = t.closest("[data-ir]");
  if (ir) return irPara(ir.dataset.ir);
  if (t.closest('[data-acao="guardar"]')) return modalGuardar();
  if (t.closest('[data-acao="saldo"]')) return modalSaldo();
  if (t.closest('[data-acao="entrada"]')) return modalEntrada();
  const de = t.closest("[data-del-entrada]");
  if (de) {
    const x = (estado.entradas || []).find((k) => k.id === de.dataset.delEntrada);
    if (x && await perguntar(`Apagar recebimento de ${dinheiro(x.valor)} em ${dataBR(x.data)}?`, { ok: "Apagar", perigo: true })) {
      const antes = snapshot();
      estado.entradas = estado.entradas.filter((k) => k.id !== x.id);
      salvar(); compararEventos(antes);
    }
    return;
  }
  const pg = t.closest("[data-paga]");
  if (pg) {
    const antes = snapshot();
    estado.pagas = estado.pagas || {};
    const oc = R.ocorrencias(estado, pg.dataset.venc, pg.dataset.venc).find((o) => o.chave === pg.dataset.paga);
    if (estado.conta && oc) estado.conta.saldo = Math.round((estado.conta.saldo + (pg.checked ? -oc.valor : oc.valor)) * 100) / 100; // pagou pela conta do banco
    if (pg.checked) {
      estado.pagas[pg.dataset.paga] = hoje(); // data em que pagou: antes ou no vencimento = em dia
      toast(pg.dataset.venc >= hoje() ? "✅" : "😮‍💨", pg.dataset.venc >= hoje() ? "Paga em dia! +20 XP" : "Paga com atraso. +5 XP");
    } else delete estado.pagas[pg.dataset.paga];
    salvar(); compararEventos(antes);
    return;
  }
  const ec = t.closest("[data-editar-conta]");
  if (ec) return modalConta(ec.dataset.editarConta);
  const del = t.closest("[data-del]");
  if (del) {
    const m = estado.movs.find((x) => x.id === del.dataset.del);
    if (m && await perguntar(`Apagar ${m.tipo === "aporte" ? "guardado" : "retirada"} de ${dinheiro(m.valor)} em ${dataBR(m.data)}?`, { ok: "Apagar", perigo: true })) {
      const antes = snapshot();
      estado.movs = estado.movs.filter((x) => x.id !== m.id);
      salvar(); compararEventos(antes);
    }
    return;
  }
});
$("#fab").onclick = () => modalGuardar();
$("#btn-config").onclick = () => modalConfig();
$("#btn-nova-conta").onclick = () => modalConta();
$("#btn-colar").onclick = modalColar;
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#modal").hidden) fecharModal(); });

// ================= Início =================
aplicarTema();
$(".logo").innerHTML = imgSprite("reserva", 2);
if (estado.perfil.renda && !estado.perfil.comecouEm) { estado.perfil.comecouEm = hoje(); salvar(); }
render();
baixarServidor().then(() => { render(); if (!estado.perfil.comecouEm && !estado.contas?.length) modalConfig(true); });
