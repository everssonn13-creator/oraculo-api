import * as R from "./regras.js";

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

// ================= Snapshot para detectar eventos (subiu de nível, evoluiu...) =================
function snapshot() {
  const s = R.saldos(estado);
  const xp = R.xpTotal(estado);
  const niveis = Object.fromEntries(Object.keys(ESPECIES).map((id) => [id, R.nivelPorSaldo(s[id])]));
  return { niveis, xp, nivelT: R.nivelTreinador(xp), chefe: R.chefeDoMes(estado, R.mesDe(hoje())).derrotado, chefinho: R.chefinhoDaSemana(estado, hoje()).derrotado };
}
function compararEventos(antes) {
  const depois = snapshot();
  const fila = [];
  for (const id of estado.time) {
    const a = antes.niveis[id], d = depois.niveis[id];
    if (d === a) continue;
    const ea = R.estagioPorNivel(a), ed = R.estagioPorNivel(d);
    if (ea === -1 && ed >= 0) fila.push({ tipo: "chocou", id, est: ed });
    else if (ed > ea) fila.push({ tipo: "evoluiu", id, de: ea, para: ed });
    else if (d > a) toast(ESPECIES[id].formas[Math.max(0, ed)], `${R.nomeAtual(id, R.saldoParaNivel(d))} subiu para o nível ${d}!`);
    else toast("💢", `${R.nomeAtual(id, R.saldoParaNivel(Math.max(d, 1)))} caiu para o nível ${d}.`);
  }
  if (!antes.chefinho && depois.chefinho && R.ehSemanal(estado)) {
    const c = R.chefinhoDaSemana(estado, hoje());
    toast(c.emoji, `${c.nome} (chefinho da semana) derrotado! +80 XP`);
  }
  if (!antes.chefe && depois.chefe) {
    const c = R.chefeDoMes(estado, R.mesDe(hoje()));
    fila.push({ tipo: "chefe", chefe: c });
  }
  checarInsignias(fila);
  const xpDepois = R.xpTotal(estado), nivelDepois = R.nivelTreinador(xpDepois);
  if (xpDepois > antes.xp) toast("⭐", `+${xpDepois - antes.xp} XP`);
  if (nivelDepois > antes.nivelT) fila.push({ tipo: "treinador", nivel: nivelDepois });
  tocarFila(fila);
}
function checarInsignias(fila) {
  const novas = R.insigniasConquistadas(estado).filter((id) => !estado.insignias[id]);
  if (!novas.length) return;
  for (const id of novas) {
    estado.insignias[id] = hoje();
    const ins = R.INSIGNIAS.find((i) => i.id === id);
    fila.push({ tipo: "insignia", ins });
  }
  salvar();
}

// ================= Animações =================
async function tocarFila(fila) {
  render();
  for (const ev of fila) await mostrarEvento(ev);
  render();
}
function mostrarEvento(ev) {
  return new Promise((resolve) => {
    const box = $("#evento");
    let html = "";
    if (ev.tipo === "chocou") {
      const e = ESPECIES[ev.id];
      html = palco("🥚", "piscando") + `<h2>O ovo está chocando...</h2><p>&nbsp;</p>`;
      setTimeout(() => {
        box.innerHTML = palco(e.formas[ev.est], "surge") + `<h2>${esc(e.nomes[ev.est])} nasceu!</h2><p>Tipo ${esc(e.tipo)} · guardião de ${esc(e.pilar)}</p><button class="botao">Bem-vindo ao time!</button>`;
        confete(); fecharCom(box, resolve);
      }, 1600);
    } else if (ev.tipo === "evoluiu") {
      const e = ESPECIES[ev.id];
      html = palco(e.formas[ev.de], "piscando") + `<h2>O quê? ${esc(e.nomes[ev.de])} está evoluindo!</h2><p>&nbsp;</p>`;
      setTimeout(() => {
        box.innerHTML = palco(e.formas[ev.para], "surge e" + ev.para) + `<h2>${esc(e.nomes[ev.de])} evoluiu para ${esc(e.nomes[ev.para])}!</h2><p>Seu pilar de ${esc(e.pilar.toLowerCase())} ficou mais forte.</p><button class="botao">Incrível!</button>`;
        confete(); fecharCom(box, resolve);
      }, 2200);
    } else if (ev.tipo === "chefe") {
      html = palco(ev.chefe.emoji, "surge") + `<h2>${esc(ev.chefe.nome)} foi derrotado!</h2><p>${ev.chefe.critico ? "GOLPE CRÍTICO! +500 XP" : "+300 XP"} · a sequência de vitórias aumenta seu multiplicador de XP</p><button class="botao">Vitória!</button>`;
      setTimeout(confete, 100);
    } else if (ev.tipo === "insignia") {
      html = palco(ev.ins.icone, "surge") + `<h2>Insígnia ${esc(ev.ins.nome)}!</h2><p>${esc(ev.ins.desc)} · +${ev.ins.xp} XP</p><button class="botao">Guardar na mochila</button>`;
    } else if (ev.tipo === "treinador") {
      html = palco("🎖️", "surge") + `<h2>Treinador nível ${ev.nivel}!</h2><p>${esc(R.tituloTreinador(ev.nivel))}</p><button class="botao">Bora upar!</button>`;
    }
    box.innerHTML = html;
    box.hidden = false;
    if (ev.tipo !== "chocou" && ev.tipo !== "evoluiu") fecharCom(box, resolve);
  });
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
  t.innerHTML = `<span>${icone}</span>${esc(texto)}`;
  $("#toasts").appendChild(t);
  setTimeout(() => t.remove(), 3300);
}

// ================= Render =================
function render() {
  R.definirMoeda(estado.perfil.moeda);
  renderInicio();
  renderTime();
  renderConquistas();
  renderDiario();
  renderContas();
}

// Sprite pixelado: desenha o emoji pequeno num canvas e amplia sem suavizar (visual de jogo retrô)
const cacheSprites = new Map();
function pixel(emoji, coroa = false) {
  const k = emoji + (coroa ? "+" : "");
  if (cacheSprites.has(k)) return cacheSprites.get(k);
  let url = "";
  try {
    const c = document.createElement("canvas");
    c.width = c.height = 28;
    const g = c.getContext("2d");
    g.textAlign = "center"; g.textBaseline = "middle";
    g.font = '21px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    g.fillText(emoji, 14, 16);
    if (coroa) { g.font = '9px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.fillText("👑", 22, 5); }
    url = c.toDataURL();
  } catch {}
  cacheSprites.set(k, url);
  return url;
}
function spritePx(id, saldo, cls = "") {
  const e = ESPECIES[id], n = R.nivelPorSaldo(saldo), est = R.estagioPorNivel(n);
  const emoji = est < 0 ? "🥚" : e.formas[est];
  const en = est < 0 ? null : R.energia(estado, id);
  const url = pixel(emoji, est === 2);
  const classes = `px ${cls} ${est < 0 ? "px-ovo" : "px-e" + est} ${en && en.pct < 50 ? "px-fome" : ""}`;
  return url ? `<img class="${classes}" src="${url}" alt="${esc(est < 0 ? "Ovo" : e.nomes[est])}" style="--cor:${e.cor}">` : `<span class="${classes}">${emoji}</span>`;
}

function spriteHTML(id, saldo, extra = "") {
  const e = ESPECIES[id];
  const n = R.nivelPorSaldo(saldo), est = R.estagioPorNivel(n);
  if (est < 0) return `<div class="forma ovo ${extra}">🥚</div>`;
  const en = R.energia(estado, id);
  return `<div class="forma e${est} ${en && en.pct < 50 ? "fome" : ""} ${extra}">${e.formas[est]}</div>`;
}

function renderInicio() {
  const p = estado.perfil;
  const xp = R.xpTotal(estado), nv = R.nivelTreinador(xp);
  const xpA = R.xpParaNivelTreinador(nv), xpB = R.xpParaNivelTreinador(nv + 1);
  const seq = R.sequenciaAtual(estado), mult = R.multiplicador(R.sequenciaAte(R.historicoChefes(estado), R.historicoChefes(estado).length - 1));
  const mes = R.mesDe(hoje());
  const pat = R.patrimonio(estado);
  const insig = Object.keys(estado.insignias).length;
  const lider = [...estado.time].sort((a, b) => R.saldos(estado)[b] - R.saldos(estado)[a])[0];
  const sLider = R.saldos(estado)[lider] || 0;
  const avatar = sLider > 0 ? ESPECIES[lider].formas[R.estagioPorNivel(R.nivelPorSaldo(sLider))] : "🧢";

  $("#card-treinador").innerHTML = `
    <div class="avatar">${avatar}</div>
    <div>
      <h3>${esc(p.nome || "Treinador")} <span class="pixel" style="font-size:15px">NV ${nv}</span></h3>
      <div class="titulo">${esc(R.tituloTreinador(nv))}</div>
      <div class="barra xp"><i style="width:${Math.min(100, ((xp - xpA) / (xpB - xpA)) * 100)}%"></i></div>
      <div class="legenda"><span>${xp} XP</span><span>faltam ${xpB - xp} p/ nv ${nv + 1}</span></div>
    </div>
    <div class="stats">
      <div class="stat"><small>Patrimônio</small><b>${dinheiro(pat)}</b></div>
      <div class="stat"><small>Sequência</small><b>🔥 ${seq} ${seq === 1 ? "mês" : "meses"}</b></div>
      <div class="stat"><small>Multiplicador</small><b>×${mult.toFixed(1)} XP</b></div>
    </div>
    <div class="legenda" style="grid-column:1/-1;margin:0"><span>🏅 ${insig}/${R.INSIGNIAS.length} insígnias</span><span>Taxa de poupança em ${nomeMes(mes)}: <b>${pct(R.taxaPoupanca(estado, mes))}</b> (meta ${p.metaPct}%)</span></div>`;

  const cs = R.chefinhoDaSemana(estado, hoje());
  const cardS = $("#card-chefinho");
  cardS.hidden = !(R.ehSemanal(estado) && (cs.hpMax > 0 || cs.pesada));
  if (!cardS.hidden && cs.pesada) {
    cardS.innerHTML = `<div class="arena"><div>
      <div class="rotulo">SEMANA PESADA · ATÉ ${dataBR(cs.fim).slice(0, 5)}</div>
      <div class="chefe-nome" style="font-size:16px">Sem chefinho esta semana</div>
      <div class="fala" style="margin:0">As contas (${dinheiro(cs.real.custo)}) levam a renda (${dinheiro(cs.real.renda)}). Missão: não gastar nada fora do plano.</div>
    </div><div class="chefe-emoji" style="font-size:44px">🥵</div></div>`;
  } else if (!cardS.hidden) {
    const hpS = (cs.hp / cs.hpMax) * 100;
    cardS.innerHTML = `<div class="arena">
      <div>
        <div class="rotulo">CHEFINHO DA SEMANA · ATÉ ${dataBR(cs.fim).slice(0, 5)}</div>
        <div class="chefe-nome" style="font-size:16px">${esc(cs.nome)}</div>
        <div class="barra hp ${hpS < 25 ? "baixo" : hpS < 55 ? "medio" : ""}" style="margin-top:8px"><i style="width:${hpS}%"></i></div>
        <div class="legenda"><span>HP ${dinheiro(cs.hp)} / ${dinheiro(cs.hpMax)}</span><span>${cs.derrotado ? "🏆 derrotado · +80 XP" : "dano: " + dinheiro(cs.dano)}</span></div>
      </div>
      <div class="chefe-emoji ${cs.derrotado ? "derrotado" : ""}" style="font-size:44px">${cs.emoji}</div>
    </div>`;
  }

  const c = R.chefeDoMes(estado, mes);
  const hpPct = c.hpMax > 0 ? (c.hp / c.hpMax) * 100 : 100;
  const [a, m] = mes.split("-").map(Number);
  const diasRest = new Date(a, m, 0).getDate() - Number(hoje().slice(8));
  $("#card-chefe").innerHTML = c.apertado
    ? `<div class="rotulo">CHEFE DE ${nomeMes(mes).toUpperCase()}</div><div class="chefe-nome">Mês apertado</div><p class="fala">As contas do mês (${dinheiro(R.custoDoMes(estado, mes))}) passam da renda (${dinheiro(R.rendaDoMes(estado, mes))}). Objetivo: fechar o mês sem mexer na reserva.</p>`
    : c.hpMax <= 0
    ? `<div class="rotulo">CHEFE DO MÊS</div><p>Configure sua renda e a meta de poupança em ⚙️ para enfrentar o chefe do mês.</p><button class="botao" data-acao="config">Configurar</button>`
    : `<div class="arena">
        <div>
          <div class="rotulo">CHEFE DE ${nomeMes(mes).toUpperCase()} · ${diasRest} DIA(S) RESTANTES</div>
          <div class="chefe-nome">${esc(c.nome)}</div>
          <div class="fala">“${esc(c.fala)}”</div>
          <div class="barra hp ${hpPct < 25 ? "baixo" : hpPct < 55 ? "medio" : ""}"><i style="width:${hpPct}%"></i></div>
          <div class="legenda"><span>HP ${dinheiro(c.hp)} / ${dinheiro(c.hpMax)}</span><span>dano: ${dinheiro(c.dano)}</span></div>
        </div>
        <div class="chefe-emoji ${c.derrotado ? "derrotado" : ""}">${c.emoji}</div>
      </div>
      ${c.derrotado
        ? `<div class="vitoria">🏆 Derrotado! ${c.critico ? "Golpe crítico (150% da meta)!" : `Chegue a ${dinheiro(c.hpMax * 1.5)} para um golpe crítico.`}</div>`
        : `<div class="alerta">Cada ${R.simboloMoeda()} aportado é dano. ${c.sobra == null ? `A meta é ${p.metaPct}% da renda (${dinheiro(R.rendaDoMes(estado, mes))}).` : `A meta é ${p.metaPct}% do que sobra depois das contas (${dinheiro(c.sobra)}).`}</div>`}`;

  $("#card-professor").innerHTML = `<div class="avatar">🦉</div><div class="balao"><div class="rotulo" style="margin-bottom:6px">PROFESSORA CORUJA DIZ</div>${R.dicasProfessor(estado).map((d) => `<p>${esc(d)}</p>`).join("")}</div>`;

  const sem = R.semanaISO(hoje());
  const feitas = estado.missoes[sem] || [];
  $("#lista-missoes").innerHTML = R.missoesDaSemana(sem).map((mi) => {
    const pr = R.progressoMissao(estado, mi);
    const ok = feitas.includes(mi.id);
    return `<div class="missao ${ok ? "feita" : ""}">
      <div class="ico">${mi.icone}</div>
      <div><b>${esc(mi.titulo)}</b><small>${ok ? "✅ Concluída" : esc(pr.texto)} · +${mi.xp} XP</small></div>
      ${ok ? "" : `<button class="botao mini" data-missao="${mi.id}" ${pr.feito ? "" : "disabled"}>${mi.auto ? "Resgatar" : "Cumpri!"}</button>`}
    </div>`;
  }).join("");
}

function renderTime() {
  const s = R.saldos(estado);
  const pat = R.patrimonio(estado);
  const custo = R.custoMensal(estado);
  const rendUlt = estado.movs.filter((m) => m.tipo === "rendimento" && m.data >= R.somarMes(R.mesDe(hoje()), -11) + "-01").reduce((a, m) => a + m.valor, 0) / 12;
  $("#resumo-time").innerHTML = `
    <div class="stat"><small>Patrimônio</small><b>${dinheiro(pat)}</b></div>
    <div class="stat"><small>Reserva cobre</small><b>${custo ? (s.reserva / custo).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " meses" : "—"}</b></div>
    <div class="stat"><small>Renda passiva/mês</small><b>${dinheiro(rendUlt)}</b></div>`;
  const vivos = estado.time.filter((id) => (s[id] || 0) > 0).length;
  $("#grade-time").innerHTML = `<div class="party">
    <div class="party-topo"><span>TIME</span><span>${vivos}/${estado.time.length} chocados</span></div>
    ${estado.time.map((id, i) => {
      const e = ESPECIES[id], saldo = s[id] || 0, n = R.nivelPorSaldo(saldo), est = R.estagioPorNivel(n);
      const en = R.energia(estado, id);
      const hp = est < 0 ? 0 : en ? en.pct : 100;
      const nA = R.saldoParaNivel(n), nB = R.saldoParaNivel(Math.min(R.NIVEL_MAX, n + 1));
      const exp = est < 0 ? 0 : n >= R.NIVEL_MAX ? 100 : ((saldo - nA) / (nB - nA)) * 100;
      return `<button class="slot ${i === 0 ? "lider" : ""} ${est < 0 ? "slot-ovo" : ""}" style="--cor:${e.cor}" data-criatura="${id}">
        <span class="cursor">▶</span>
        <span class="slot-sprite">${spritePx(id, saldo, "pula")}</span>
        <span class="slot-info">
          <span class="slot-linha"><span class="slot-nome">${esc(est < 0 ? "Ovo" : e.nomes[est])}</span><span class="slot-nv">${est < 0 ? "" : "Nv" + n}</span></span>
          ${est < 0 ? `<span class="slot-dica">${esc(e.pilar)} · choca no 1º aporte</span>` : `
          <span class="hp"><b>HP</b><span class="hp-barra ${hp < 25 ? "baixo" : hp < 55 ? "medio" : ""}"><i style="width:${hp}%"></i></span></span>
          <span class="slot-linha slot-sub"><span>${dinheiro(saldo)}</span><span>${hp}/100</span></span>
          <span class="exp"><i style="width:${exp}%"></i></span>`}
        </span>
      </button>`;
    }).join("")}
    <div class="caixa-texto">${vivos ? `Escolha uma criatura.<br>Patrimônio: ${dinheiro(pat)}` : "Seus ovos estão esperando!<br>Faça um aporte para chocar o primeiro."}<span class="seta">▼</span></div>
  </div>`;
}

function renderConquistas() {
  $("#grade-insignias").innerHTML = R.INSIGNIAS.map((i) => {
    const d = estado.insignias[i.id];
    return `<div class="insignia ${d ? "ganha" : "bloqueada"}" title="${esc(i.desc)}">
      <span class="ico">${i.icone}</span><b>${esc(i.nome)}</b><small>${d ? "Ganha em " + dataBR(d) : esc(i.desc)}</small></div>`;
  }).join("");
  const hist = R.historicoChefes(estado).reverse();
  $("#lista-chefes").innerHTML = hist.map((h) => `<div class="linha">
    <div class="ico">${h.emoji}</div>
    <div><b>${esc(h.nome)}</b><small>${nomeMes(h.mes)} · ${dinheiro(h.dano)} de ${dinheiro(h.hpMax)}</small></div>
    <span class="selo ${h.derrotado ? "ok" : h.emAndamento ? "and" : "no"}">${h.derrotado ? (h.critico ? "CRÍTICO" : "VENCEU") : h.emAndamento ? "EM LUTA" : "FUGIU"}</span>
  </div>`).join("") || `<div class="vazio">Nenhuma batalha ainda.</div>`;
  const semanas = R.historicoChefinhos(estado).reverse().slice(0, 8);
  $("#lista-chefinhos").innerHTML = semanas.map((h) => `<div class="linha">
    <div class="ico">${h.emoji}</div>
    <div><b>${esc(h.nome)}</b><small>semana de ${dataBR(h.ini).slice(0, 5)} · ${dinheiro(h.dano)} de ${dinheiro(h.hpMax)}</small></div>
    <span class="selo ${h.derrotado ? "ok" : h.emAndamento ? "and" : "no"}">${h.derrotado ? "VENCEU" : h.emAndamento ? "EM LUTA" : "FUGIU"}</span>
  </div>`).join("");
  $("#titulo-chefinhos").hidden = !semanas.length;
}

function renderContas() {
  const mes = R.mesDe(hoje()), tem = R.temContas(estado);
  const c = R.chefeDoMes(estado, mes);
  const prox = R.somarMes(mes, 1);
  const linhaMes = (m) => {
    const r = R.rendaDoMes(estado, m), k = R.custoDoMes(estado, m), so = r - k;
    return `<div class="stat"><small>${nomeMes(m)}</small><b class="${so < 0 ? "neg" : ""}">${dinheiro(so)}</b><small>${dinheiro(r)} − ${dinheiro(k)}</small></div>`;
  };
  $("#resumo-contas").innerHTML = !tem ? "" : `
    <div class="resumo-time">${linhaMes(mes)}${linhaMes(prox)}<div class="stat"><small>Custo típico</small><b>${dinheiro(R.custoMensal(estado))}</b><small>por mês</small></div></div>
    <p class="muted" style="font-size:13px;margin:0 0 6px">Sobra = renda − contas do mês. Meta: guardar ${estado.perfil.metaPct}% da sobra (${dinheiro(c.hpMax)} em ${nomeMes(mes)}).</p>`;

  const lib = R.liberacoes(estado);
  $("#liberacoes").innerHTML = lib.length ? `<div class="cartao" style="margin:12px 0 0"><div class="rotulo" style="margin-bottom:8px">🔓 DINHEIRO QUE VAI FICAR LIVRE</div>${lib.map((l) =>
    `<div class="linha-lib"><span>${esc(l.conta.nome)} termina em ${dataBR(l.fim)}</span><b class="pos">+${dinheiro(l.porMes)}/mês</b></div>`).join("")}
    <p class="muted" style="font-size:13px;margin:8px 0 0">${lib.some((l) => l.conta.noSalario) ? "O que sai direto do salário volta para o salário. " : ""}Total: <b>${dinheiro(lib.reduce((t, l) => t + l.porMes, 0))}/mês</b> a mais. Mande direto para os aportes antes de se acostumar a gastar.</p></div>` : "";

  if (!tem) {
    $("#semanas-contas").innerHTML = `<div class="vazio">Nenhuma conta cadastrada ainda.<br>Toque em <b>📋 Colar lista</b> e cole suas contas do jeito que você escreveria numa mensagem.</div>`;
  } else {
    let d = R.inicioSemana(hoje()), html = "";
    for (let i = 0; i < 6; i++, d = R.somarDias(d, 7)) {
      const w = R.semanaReal(estado, d);
      html += `<div class="semana ${w.sobra < 0 ? "pesada" : ""}">
        <div class="semana-topo"><b>${i === 0 ? "Esta semana" : "Semana de " + dataBR(w.ini).slice(0, 5)}</b>
        <span>${w.renda ? "entra " + dinheiro(w.renda) + " · " : ""}sobra <b class="${w.sobra < 0 ? "neg" : "pos"}">${dinheiro(w.sobra)}</b>${w.sobra < 0 ? " 🥵" : ""}</span></div>
        ${w.contas.map((o) => `<label class="conta-item ${o.paga ? "paga" : ""}">
          ${o.chave ? `<input type="checkbox" data-paga="${esc(o.chave)}" data-venc="${o.venc}" ${o.paga ? "checked" : ""}>` : `<span class="est" title="Sem dia fixo: valor rateado na semana">≈</span>`}
          <span class="nome">${esc(o.conta.nome)}<small>${o.estimada ? "sem dia fixo" : (o.data !== o.venc ? "paga antes · vence " : "") + dataBR(o.venc).slice(0, 5)}</small></span>
          <span class="v">${dinheiro(o.valor)}</span></label>`).join("")}
      </div>`;
    }
    $("#semanas-contas").innerHTML = html;
  }
  const contas = [...(estado.contas || [])].sort((a, b) => (a.frequencia === b.frequencia ? 0 : a.frequencia === "mensal" ? -1 : 1) || (a.dia || 99) - (b.dia || 99));
  $("#lista-contas").innerHTML = contas.map((k) => `<button class="linha" data-editar-conta="${k.id}" style="width:100%;text-align:left">
    <div class="ico">${k.noSalario ? "🧾" : k.frequencia === "semanal" ? "🔁" : "📅"}</div>
    <div><b>${esc(k.nome)}</b><small>${k.frequencia === "semanal" ? "toda semana" : k.dia ? "todo dia " + k.dia : "por mês, sem dia fixo"}${k.noSalario ? " · sai do salário" : ""}${k.fim ? " · até " + dataBR(k.fim) : ""}${k.fim && k.fim < hoje() ? " (terminou)" : ""}</small></div>
    <div class="valor">${dinheiro(k.valor)}</div></button>`).join("");
}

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

function renderDiario() {
  const hist = R.historicoChefes(estado).reverse();
  const rend = (mes) => estado.movs.filter((m) => m.tipo === "rendimento" && R.mesDe(m.data) === mes).reduce((a, m) => a + m.valor, 0);
  $("#tabela-meses").innerHTML = `<table><thead><tr><th>Mês</th><th>Renda</th><th>Contas</th><th>Guardado</th><th>Taxa</th><th>Rendimentos</th></tr></thead><tbody>${hist.map((h) => {
    const r = R.rendaDoMes(estado, h.mes), g = R.aporteLiquidoMes(estado, h.mes);
    return `<tr><td>${nomeMes(h.mes)}</td><td><button class="del" style="margin:0;color:inherit;font-weight:800;font-size:13px" data-renda-mes="${h.mes}" title="Editar renda do mês">${dinheiro(r)} ✎</button></td><td>${R.temContas(estado) ? dinheiro(R.custoDoMes(estado, h.mes)) : "—"}</td><td class="${g >= 0 ? "pos" : "neg"}">${dinheiro(g)}</td><td>${r ? pct(g / r) : "—"}</td><td>${dinheiro(rend(h.mes))}</td></tr>`;
  }).join("")}</tbody></table>`;

  const rotulo = { aporte: ["⬆️", "Aporte", "pos", "+"], resgate: ["⬇️", "Resgate", "neg", "−"], rendimento: ["🍯", "Rendimento", "pos", "+"], ajuste: ["🔄", "Atualização de saldo", "", ""] };
  const movs = [...estado.movs].sort((a, b) => (b.data + b.id).localeCompare(a.data + a.id));
  $("#lista-movs").innerHTML = movs.slice(0, 300).map((m) => {
    const [ic, nome, cls, sinal] = rotulo[m.tipo];
    const e = ESPECIES[m.pilar];
    const v = m.tipo === "ajuste" ? (m.valor >= 0 ? "+" : "−") + dinheiro(Math.abs(m.valor)) : sinal + dinheiro(m.valor);
    return `<div class="linha"><div class="ico">${ic}</div>
      <div><b>${nome} · ${esc(e?.pilar || m.pilar)}</b><small>${dataBR(m.data)}${m.nota ? " · " + esc(m.nota) : ""}</small></div>
      <div class="valor ${m.tipo === "ajuste" ? (m.valor >= 0 ? "pos" : "neg") : cls}">${v}<button class="del" data-del="${m.id}" aria-label="Apagar">🗑</button></div></div>`;
  }).join("") || `<div class="vazio">Seu diário está vazio. Toque em ＋ para registrar o primeiro aporte.</div>`;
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

function modalMov(tipoInicial = "aporte", pilarInicial = null) {
  let tipo = tipoInicial;
  let pilar = pilarInicial || R.progressoMissao(estado, R.MISSOES.find((m) => m.id === "pilar_fraco")).alvo || estado.time[0];
  const tipos = { aporte: "⬆️ Aporte", rendimento: "🍯 Rendimento", resgate: "⬇️ Resgate", ajuste: "🔄 Saldo real" };
  abrirModal(`<h3>Registrar movimento</h3>
    <div class="seg" id="seg-tipo">${Object.entries(tipos).map(([k, v]) => `<button data-tipo="${k}">${v}</button>`).join("")}</div>
    <div class="escolha-pilar" id="esc-pilar">${estado.time.map((id) => {
      const e = ESPECIES[id], s = R.saldos(estado)[id];
      const est = R.estagioPorNivel(R.nivelPorSaldo(s));
      return `<button data-pilar="${id}" style="--cor:${e.cor}"><span>${est < 0 ? "🥚" : e.formas[est]}</span>${esc(e.pilar)}</button>`;
    }).join("")}</div>
    <div class="duas">
      <label class="campo"><span id="rot-valor">Valor (${R.simboloMoeda()})</span><input id="f-valor" inputmode="decimal" placeholder="0" autocomplete="off"></label>
      <label class="campo"><span>Data</span><input id="f-data" type="date" value="${hoje()}"></label>
    </div>
    <label class="campo"><span>Observação (opcional)</span><input id="f-nota" maxlength="80" placeholder="ex.: Tesouro Selic, ITSA4, MXRF11..."></label>
    <div class="previa" id="previa"></div>
    <div class="rodape-botoes"><button class="botao" id="f-salvar">Confirmar</button></div>`, (el) => {
    const atualizar = () => {
      el.querySelectorAll("[data-tipo]").forEach((b) => b.classList.toggle("on", b.dataset.tipo === tipo));
      el.querySelectorAll("[data-pilar]").forEach((b) => b.classList.toggle("on", b.dataset.pilar === pilar));
      const s = R.saldos(estado)[pilar] || 0;
      $("#rot-valor", el).textContent = tipo === "ajuste" ? `Saldo atual real (hoje: ${dinheiro(s)})` : `Valor (${R.simboloMoeda()})`;
      const v = lerNumero($("#f-valor", el).value);
      const novo = tipo === "ajuste" ? v : tipo === "resgate" ? Math.max(0, s - v) : s + v;
      const n0 = R.nivelPorSaldo(s), n1 = R.nivelPorSaldo(novo);
      const e0 = R.estagioPorNivel(n0), e1 = R.estagioPorNivel(n1);
      let msg = `${R.nomeAtual(pilar, s)} · NV ${n0}`;
      if (v > 0 || tipo === "ajuste") {
        msg += ` → NV ${n1}`;
        if (e0 < 0 && e1 >= 0) msg += " · 🥚 o ovo vai chocar!";
        else if (e1 > e0) msg += ` · ✨ vai evoluir para ${ESPECIES[pilar].nomes[e1]}!`;
        else if (n1 < n0) msg += " · 💢 vai perder nível";
        if (tipo === "aporte") msg += ` · +${Math.round(v / 10)}+ XP`;
        if (tipo === "resgate") msg += " · resgates curam o chefe do mês";
      } else {
        const pr = R.projecaoEvolucao(estado, pilar);
        if (pr) msg += ` · faltam ${dinheiro(pr.falta)} para a próxima evolução (NV ${pr.alvoNivel})`;
      }
      $("#previa", el).textContent = msg;
    };
    el.addEventListener("click", (ev) => {
      const t = ev.target.closest("[data-tipo]"), p = ev.target.closest("[data-pilar]");
      if (t) { tipo = t.dataset.tipo; atualizar(); }
      if (p) { pilar = p.dataset.pilar; atualizar(); }
    });
    $("#f-valor", el).addEventListener("input", atualizar);
    $("#f-salvar", el).onclick = () => {
      const v = lerNumero($("#f-valor", el).value);
      const data = $("#f-data", el).value || hoje();
      const nota = $("#f-nota", el).value.trim();
      if (!(v > 0) && tipo !== "ajuste") return toast("⚠️", "Informe um valor maior que zero.");
      if (tipo === "ajuste" && !(v >= 0)) return toast("⚠️", "Informe o saldo real.");
      const s = R.saldos(estado)[pilar] || 0;
      if (tipo === "resgate" && v > s + 0.001) return toast("⚠️", `Esse pilar só tem ${dinheiro(s)}.`);
      const antes = snapshot();
      const valor = tipo === "ajuste" ? Math.round((v - s) * 100) / 100 : v;
      if (tipo === "ajuste" && valor === 0) return toast("🔄", "Saldo já está igual.");
      estado.movs.push({ id: uid(), data, tipo, pilar, valor, nota });
      salvar(); fecharModal(); compararEventos(antes);
    };
    atualizar();
    setTimeout(() => $("#f-valor", el).focus(), 50);
  });
}

function modalCriatura(id) {
  const e = ESPECIES[id], s = R.saldos(estado)[id] || 0, n = R.nivelPorSaldo(s), est = R.estagioPorNivel(n);
  const pr = R.projecaoEvolucao(estado, id), en = R.energia(estado, id), ritmo = R.ritmoMensal(estado, id);
  const proxNv = Math.min(R.NIVEL_MAX, n + 1);
  const aportado = estado.movs.filter((m) => m.pilar === id && m.tipo === "aporte").reduce((a, m) => a + m.valor, 0);
  const rend = estado.movs.filter((m) => m.pilar === id && m.tipo === "rendimento").reduce((a, m) => a + m.valor, 0);
  const num = String(Object.keys(ESPECIES).indexOf(id) * 3 + Math.max(0, est) + 1).padStart(3, "0");
  const hp = est < 0 ? 0 : en ? en.pct : 100;
  const nA = R.saldoParaNivel(n), nB = R.saldoParaNivel(proxNv);
  const exp = est < 0 ? 0 : n >= R.NIVEL_MAX ? 100 : ((s - nA) / (nB - nA)) * 100;
  abrirModal(`<div class="ficha" style="--cor:${e.cor}">
      <div class="ficha-topo">
        <span class="ficha-num">Nº${num}</span>
        <span class="ficha-nome">${est < 0 ? "Ovo" : esc(e.nomes[est])}</span>
        <span class="ficha-nv">${est < 0 ? "" : "Nv" + n}</span>
      </div>
      <div class="ficha-palco">${spritePx(id, s, "grande pula")}</div>
      <div class="ficha-tipo"><span class="tag-tipo">${esc(e.tipo.toUpperCase())}</span><span>${esc(e.pilar)}</span></div>
      ${est < 0 ? "" : `<div class="hp"><b>HP</b><span class="hp-barra ${hp < 25 ? "baixo" : hp < 55 ? "medio" : ""}"><i style="width:${hp}%"></i></span></div>
      <div class="ficha-exp"><span>EXP</span><span class="exp"><i style="width:${exp}%"></i></span><span>${n < R.NIVEL_MAX ? "faltam " + dinheiro(nB - s) : "MÁX"}</span></div>`}
      <div class="ficha-stats">
        <div><span>SALDO</span><b>${dinheiro(s)}</b></div>
        <div><span>APORTADO</span><b>${dinheiro(aportado)}</b></div>
        <div><span>RENDIMENTOS</span><b>${dinheiro(rend)}</b></div>
        <div><span>RITMO/MÊS</span><b>${dinheiro(ritmo)}</b></div>
        <div><span>ENERGIA</span><b>${en ? (en.dias === 0 ? "aporte hoje" : `último aporte há ${en.dias}d`) : "—"}</b></div>
        <div><span>EVOLUÇÃO</span><b>${pr ? `Nv${pr.alvoNivel} · ${pr.meses ? `~${pr.meses} ${pr.meses === 1 ? "mês" : "meses"}` : `faltam ${dinheiro(pr.falta)}`}` : "forma final"}</b></div>
      </div>
      <div class="ficha-evo">${e.formas.map((f, i) => `<span class="${i > est ? "sombra" : ""}" title="${esc(i > est ? "???" : e.nomes[i])}"><img class="px" src="${pixel(f, i === 2)}" alt=""><small>${i > est ? "???" : esc(e.nomes[i])}</small></span>${i < 2 ? `<em>Nv${R.EVOLUCOES[i]}▸</em>` : ""}`).join("")}</div>
      <div class="caixa-texto pequena">${esc(e.dica)}</div>
    </div>
    <div class="acoes-grade">
      <button class="botao" data-mov="aporte">⬆️ Aportar</button>
      <button class="botao sec" data-mov="rendimento">🍯 Rendimento</button>
      <button class="botao sec" data-mov="ajuste">🔄 Saldo real</button>
      <button class="botao sec" data-mov="resgate">⬇️ Resgatar</button>
    </div>`, (el) => {
    el.querySelectorAll("[data-mov]").forEach((b) => (b.onclick = () => modalMov(b.dataset.mov, id)));
  });
}

function modalTime() {
  let sel = [...estado.time];
  abrirModal(`<h3>Monte seu time (até 6)</h3>
    <p class="muted" style="margin-top:-6px">Cada criatura é um pilar dos seus investimentos. As que saírem do time continuam com o saldo guardado.</p>
    <div class="escolha-pilar" id="esc-time">${Object.entries(ESPECIES).map(([id, e]) => `<button data-id="${id}" style="--cor:${e.cor}"><span>${e.formas[2]}</span>${esc(e.pilar)}</button>`).join("")}</div>
    <div class="previa" id="cont"></div>
    <div class="rodape-botoes"><button class="botao" id="salvar-time">Salvar time</button></div>`, (el) => {
    const upd = () => {
      el.querySelectorAll("[data-id]").forEach((b) => b.classList.toggle("on", sel.includes(b.dataset.id)));
      $("#cont", el).textContent = `${sel.length}/6 no time`;
    };
    el.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-id]"); if (!b) return;
      const id = b.dataset.id;
      if (sel.includes(id)) sel = sel.filter((x) => x !== id);
      else if (sel.length < R.TAMANHO_TIME) sel.push(id);
      else toast("🎒", "O time já tem 6. Tire uma criatura primeiro.");
      upd();
    });
    $("#salvar-time", el).onclick = () => {
      if (!sel.length) return toast("⚠️", "Escolha pelo menos uma criatura.");
      estado.time = Object.keys(ESPECIES).filter((id) => sel.includes(id));
      salvar(); fecharModal(); render();
    };
    upd();
  });
}

function modalConfig(primeiraVez = false) {
  const p = estado.perfil, mes = R.mesDe(hoje());
  abrirModal(`<h3>${primeiraVez ? "Bem-vindo, treinador! 🧢" : "Configurações"}</h3>
    ${primeiraVez ? `<p class="muted" style="margin-top:-6px">Seu time começa com 6 ovos, um para cada pilar de investimento. Cada valor guardado faz eles chocarem, subirem de nível e evoluírem. Os chefes da semana e do mês são calculados sobre o que sobra de verdade depois das suas contas.</p>` : ""}
    <label class="campo"><span>Seu nome de treinador</span><input id="c-nome" value="${esc(p.nome)}" maxlength="30" placeholder="Ash... digo, você"></label>
    <div class="duas">
      <label class="campo"><span>Moeda</span><select id="c-moeda">${Object.entries(R.MOEDAS).map(([k, v]) => `<option value="${k}" ${(p.moeda || "GBP") === k ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      <label class="campo"><span>Você recebe</span><select id="c-freq"><option value="semanal" ${R.ehSemanal(estado) ? "selected" : ""}>Por semana</option><option value="mensal" ${R.ehSemanal(estado) ? "" : "selected"}>Por mês</option></select></label>
    </div>
    <div class="duas">
      <label class="campo"><span id="rot-renda">Renda líquida</span><input id="c-renda" inputmode="decimal" value="${p.renda || ""}" placeholder="0"><small>O que cai na conta (já com descontos)</small></label>
      <label class="campo" id="campo-dia"><span>Dia do pagamento</span><select id="c-dia">${R.DIAS_SEMANA.map((d, i) => `<option value="${i}" ${Number(p.diaPagamento ?? 5) === i ? "selected" : ""}>${d}</option>`).join("")}</select></label>
    </div>
    <label class="campo"><span id="rot-meta">Meta de poupança (%)</span><input id="c-meta" inputmode="numeric" value="${p.metaPct}" placeholder="20"><small id="dica-meta"></small></label>
    ${primeiraVez ? `<p class="muted" style="font-size:13px">Depois, na aba 💸 Contas, cole a lista das suas contas para o jogo calcular o que sobra em cada semana.</p>` : `<label class="campo"><span>Renda recebida em ${nomeMes(mes)} (se foi diferente)</span><input id="c-renda-mes" inputmode="decimal" value="${estado.rendaMes[mes] ?? ""}" placeholder="automático"><small>Hora extra, bônus, semana a menos... muda o chefe deste mês</small></label>
    <label class="campo"><span>Tema</span><select id="c-tema"><option value="">Automático</option><option value="light">Claro</option><option value="dark">Escuro</option></select></label>`}
    <div class="rodape-botoes"><button class="botao" id="c-salvar">${primeiraVez ? "Começar a jornada!" : "Salvar"}</button></div>
    ${primeiraVez ? "" : `<h3 style="margin-top:22px">Backup</h3>
    <div class="rodape-botoes" style="justify-content:flex-start">
      <button class="botao sec mini" id="c-exp">⬇️ Exportar</button>
      <label class="botao sec mini" style="cursor:pointer">⬆️ Importar<input type="file" id="c-imp" accept="application/json" hidden></label>
      <button class="botao perigo mini" id="c-zerar">Recomeçar do zero</button>
    </div>`}
    <p class="aviso-legal">O Upa Grana é um jogo para criar o hábito de guardar e investir. As dicas são regras gerais de educação financeira, não recomendação de investimento.</p>`, (el) => {
    const tema = $("#c-tema", el);
    if (tema) { try { tema.value = localStorage.getItem("upagrana:tema") || ""; } catch {} }
    const temp = () => {
      const e = { ...estado, perfil: { ...p, moeda: $("#c-moeda", el).value, frequencia: $("#c-freq", el).value, diaPagamento: Number($("#c-dia", el).value), renda: lerNumero($("#c-renda", el).value), metaPct: lerNumero($("#c-meta", el).value) || 0 } };
      R.definirMoeda(e.perfil.moeda);
      return e;
    };
    const resumo = () => {
      const e = temp(), sem = R.ehSemanal(e), contas = R.temContas(e);
      $("#rot-renda", el).textContent = `Renda líquida por ${sem ? "semana" : "mês"} (${R.simboloMoeda()})`;
      $("#campo-dia", el).style.visibility = sem ? "visible" : "hidden";
      $("#rot-meta", el).textContent = contas ? "Meta: guardar quantos % do que sobra" : "Meta de poupança (% da renda)";
      const c = R.chefeDoMes(e, mes);
      $("#dica-meta", el).textContent = !e.perfil.renda ? "" : contas
        ? `Em ${nomeMes(mes)}: renda ${dinheiro(R.rendaDoMes(e, mes))} − contas ${dinheiro(R.custoDoMes(e, mes))} = sobra ${dinheiro(c.sobra)} → chefe de ${dinheiro(c.hpMax)}`
        : `Chefe de ${nomeMes(mes)}: ${dinheiro(c.hpMax)}. Cadastre suas contas para a meta ficar realista.`;
    };
    el.addEventListener("input", resumo);
    el.addEventListener("change", resumo);
    resumo();
    $("#c-salvar", el).onclick = () => {
      const antes = snapshot();
      p.nome = $("#c-nome", el).value.trim();
      p.moeda = $("#c-moeda", el).value;
      p.frequencia = $("#c-freq", el).value;
      p.diaPagamento = Number($("#c-dia", el).value);
      p.renda = lerNumero($("#c-renda", el).value);
      p.metaPct = Math.max(1, Math.min(100, Math.round(lerNumero($("#c-meta", el).value) || 20)));
      const rm = $("#c-renda-mes", el);
      if (rm) { const v = rm.value.trim(); if (v) estado.rendaMes[mes] = lerNumero(v); else delete estado.rendaMes[mes]; }
      if (tema) { try { localStorage.setItem("upagrana:tema", tema.value); } catch {} aplicarTema(); }
      salvar(); fecharModal();
      compararEventos(antes);
      if (primeiraVez) setTimeout(() => toast("💸", "Agora vá na aba Contas e cole a lista das suas contas."), 400);
    };
    $("#c-exp", el)?.addEventListener("click", async () => {
      const nome = `upa-grana-${hoje()}.json`, txt = JSON.stringify(estado, null, 2);
      const dl = globalThis.UPA_SEM_SERVIDOR && globalThis.claude?.use ? await globalThis.claude.use("downloads") : null;
      if (dl) {
        try { await dl.save({ filename: nome, data: new Blob([txt], { type: "application/json" }) }); toast("✅", "Backup salvo."); }
        catch (e) { if (e?.code !== "declined") toast("⚠️", "Não consegui salvar o backup."); }
        return;
      }
      const blob = new Blob([txt], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = nome; a.click();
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

// ================= Eventos globais =================
document.addEventListener("click", async (ev) => {
  const t = ev.target;
  if (t.closest(".pergunta")) return;
  if (t.closest("[data-fechar]")) return fecharModal();
  const aba = t.closest(".aba");
  if (aba) {
    document.querySelectorAll(".aba").forEach((b) => b.classList.toggle("ativa", b === aba));
    document.querySelectorAll(".tela").forEach((s) => s.classList.toggle("ativa", s.id === "tela-" + aba.dataset.tela));
    window.scrollTo({ top: 0 });
    return;
  }
  const pg = t.closest("[data-paga]");
  if (pg) {
    estado.pagas = estado.pagas || {};
    if (pg.checked) estado.pagas[pg.dataset.paga] = pg.dataset.venc > hoje() ? hoje() : true; // paga antes: o dinheiro sai hoje
    else delete estado.pagas[pg.dataset.paga];
    salvar(); render();
    return;
  }
  const ec = t.closest("[data-editar-conta]");
  if (ec) return modalConta(ec.dataset.editarConta);
  const cri = t.closest("[data-criatura]");
  if (cri) return modalCriatura(cri.dataset.criatura);
  const mis = t.closest("[data-missao]");
  if (mis && !mis.disabled) {
    const sem = R.semanaISO(hoje());
    const antes = snapshot();
    estado.missoes[sem] = [...(estado.missoes[sem] || []), mis.dataset.missao];
    salvar(); compararEventos(antes);
    return;
  }
  const del = t.closest("[data-del]");
  if (del) {
    const m = estado.movs.find((x) => x.id === del.dataset.del);
    if (m && await perguntar(`Apagar ${m.tipo} de ${dinheiro(Math.abs(m.valor))} em ${dataBR(m.data)}?`, { ok: "Apagar", perigo: true })) {
      const antes = snapshot();
      estado.movs = estado.movs.filter((x) => x.id !== m.id);
      salvar(); compararEventos(antes);
    }
    return;
  }
  const rm = t.closest("[data-renda-mes]");
  if (rm) {
    const mes = rm.dataset.rendaMes;
    const v = await perguntar(`Renda recebida em ${nomeMes(mes)} (vazio = usar a renda padrão)`, { campo: true, valor: estado.rendaMes[mes] ?? "", ok: "Salvar" });
    if (v === null) return;
    const antes = snapshot();
    if (v.trim()) estado.rendaMes[mes] = lerNumero(v); else delete estado.rendaMes[mes];
    salvar(); compararEventos(antes);
    return;
  }
  if (t.closest('[data-acao="config"]')) return modalConfig();
});
$("#fab").onclick = () => modalMov();
$("#btn-config").onclick = () => modalConfig();
$("#btn-editar-time").onclick = modalTime;
$("#btn-nova-conta").onclick = () => modalConta();
$("#btn-colar").onclick = modalColar;
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#modal").hidden) fecharModal(); });

// ================= Início =================
aplicarTema();
render();
checarInsignias([]);
baixarServidor().then(() => { if (!estado.perfil.renda && !estado.movs.length) modalConfig(true); });
