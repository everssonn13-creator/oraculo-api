import { test } from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import fs from "node:fs/promises";
import express from "express";
import * as R from "../public/jornada/regras.js";
import { criarRouterJornada, validarEstado } from "../jornada/router.js";

const base = (movs = [], perfil = {}) => ({
  ...R.estadoInicial("2026-09-01"),
  perfil: { nome: "T", renda: 5000, metaPct: 20, custoVida: 3000, inicio: "2026-09", ...perfil },
  movs: movs.map((m, i) => ({ id: String(i), nota: "", ...m }))
});

test("nível e evolução crescem com o saldo do pilar", () => {
  assert.equal(R.nivelPorSaldo(0), 0);
  assert.equal(R.nivelPorSaldo(5), 1);
  assert.equal(R.nivelPorSaldo(1000), 10);
  assert.equal(R.nivelPorSaldo(100000), 100);
  assert.equal(R.nivelPorSaldo(1e9), 100);
  assert.equal(R.estagioPorNivel(0), -1);
  assert.equal(R.estagioPorNivel(15), 0);
  assert.equal(R.estagioPorNivel(16), 1);
  assert.equal(R.estagioPorNivel(36), 2);
});

test("saldos somam aportes e rendimentos, descontam resgates e aplicam ajustes", () => {
  const e = base([
    { data: "2026-09-02", tipo: "aporte", pilar: "acoes", valor: 1000 },
    { data: "2026-09-10", tipo: "rendimento", pilar: "acoes", valor: 20 },
    { data: "2026-09-12", tipo: "resgate", pilar: "acoes", valor: 120 },
    { data: "2026-09-20", tipo: "ajuste", pilar: "acoes", valor: -50 }
  ]);
  assert.equal(R.saldos(e).acoes, 850);
  assert.equal(R.aporteLiquidoMes(e, "2026-09"), 880); // rendimento e ajuste não contam como esforço
});

test("chefe do mês: HP = renda × meta, dano = aportes líquidos", () => {
  const e = base([{ data: "2026-09-05", tipo: "aporte", pilar: "reserva", valor: 1000 }]);
  const c = R.chefeDoMes(e, "2026-09");
  assert.equal(c.hpMax, 1000);
  assert.equal(c.derrotado, true);
  assert.equal(c.critico, false);
  e.rendaMes["2026-10"] = 10000;
  assert.equal(R.chefeDoMes(e, "2026-10").hpMax, 2000);
  assert.equal(R.chefeDoMes(e, "2026-11").nome, "Black Friday Sombria");
});

test("sequência de chefes vencidos aumenta o multiplicador de XP", () => {
  const e = base([
    { data: "2026-09-05", tipo: "aporte", pilar: "reserva", valor: 1000 },
    { data: "2026-10-05", tipo: "aporte", pilar: "reserva", valor: 1000 },
    { data: "2026-11-05", tipo: "aporte", pilar: "reserva", valor: 500 }
  ]);
  assert.equal(R.sequenciaAtual(e, "2026-11-20"), 2); // set e out vencidos, nov em andamento
  const h = R.historicoChefes(e, "2026-11-20");
  assert.equal(R.multiplicador(R.sequenciaAte(h, 2)), 1.2);
  // XP: 100 + 100×1.1 + 50×1.2 de aportes + 2 chefes × 300
  assert.equal(R.xpTotal(e, "2026-11-20"), 100 + 110 + 60 + 600);
});

test("insígnias e missões automáticas", () => {
  const e = base([
    { data: "2026-11-23", tipo: "aporte", pilar: "reserva", valor: 9000 },
    { data: "2026-11-24", tipo: "aporte", pilar: "acoes", valor: 3000 }
  ], { inicio: "2026-11" });
  const ins = R.insigniasConquistadas(e, "2026-11-25");
  for (const id of ["primeiro_aporte", "mil", "dez_mil", "reserva3", "primeira_evolucao", "chefe", "critico", "taxa30"]) assert.ok(ins.includes(id), id);
  assert.ok(!ins.includes("reserva6"));
  const dois = R.MISSOES.find((m) => m.id === "dois_aportes");
  assert.equal(R.progressoMissao(e, dois, "2026-11-25").feito, true);
  assert.equal(R.progressoMissao(e, dois, "2026-12-02").feito, false); // semana nova
  const ms = R.missoesDaSemana("2026-W48");
  assert.equal(ms.length, 3);
  assert.equal(new Set(ms.map((m) => m.id)).size, 3);
});

test("semana ISO", () => {
  assert.equal(R.semanaISO("2026-11-28"), "2026-W48");
  assert.equal(R.semanaISO("2027-01-01"), "2026-W53");
  assert.equal(R.inicioSemana("2026-11-28"), "2026-11-23");
});

test("projeção de evolução usa o ritmo dos últimos meses", () => {
  const e = base([
    { data: "2026-09-05", tipo: "aporte", pilar: "fiis", valor: 500 },
    { data: "2026-10-05", tipo: "aporte", pilar: "fiis", valor: 500 }
  ]);
  const p = R.projecaoEvolucao(e, "fiis", "2026-11-10");
  assert.equal(p.alvoNivel, 16);
  assert.equal(p.falta, 2560 - 1000);
  assert.ok(p.meses > 0);
});

test("API salva e devolve o estado, com senha opcional", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "upa-"));
  const app = express();
  app.use(express.json());
  app.use("/api/jornada", criarRouterJornada({ arquivo: path.join(dir, "e.json"), senha: "abc" }));
  const srv = app.listen(0);
  const url = `http://127.0.0.1:${srv.address().port}/api/jornada/estado`;
  try {
    assert.equal((await fetch(url)).status, 401);
    const h = { "Content-Type": "application/json", "x-jornada-senha": "abc" };
    assert.deepEqual(await (await fetch(url, { headers: h })).json(), { estado: null, persistente: Boolean(process.env.DATA_DIR) });
    const estado = base([{ data: "2026-09-05", tipo: "aporte", pilar: "reserva", valor: 10 }]);
    assert.equal((await fetch(url, { method: "PUT", headers: h, body: JSON.stringify({ estado }) })).status, 200);
    assert.equal((await (await fetch(url, { headers: h })).json()).estado.movs.length, 1);
    const ruim = { ...estado, movs: [{ data: "x", tipo: "aporte", valor: 1 }] };
    assert.equal((await fetch(url, { method: "PUT", headers: h, body: JSON.stringify({ estado: ruim }) })).status, 400);
  } finally { srv.close(); }
  assert.equal(validarEstado(null), "estado inválido");
});

test("renda semanal: renda do mês conta os dias de pagamento (4 ou 5)", () => {
  const e = base([], { frequencia: "semanal", diaPagamento: 5, renda: 600, metaPct: 20 });
  assert.equal(R.pagamentosNoMes("2026-11", 5), 4);
  assert.equal(R.pagamentosNoMes("2027-01", 5), 5);
  assert.equal(R.rendaDoMes(e, "2026-11"), 2400);
  assert.equal(R.rendaDoMes(e, "2027-01"), 3000);
  assert.equal(R.chefeDoMes(e, "2027-01").hpMax, 600);
});

test("chefinho da semana e contas semanais/mensais", () => {
  const e = base([
    { data: "2026-11-23", tipo: "aporte", pilar: "reserva", valor: 70 },
    { data: "2026-11-27", tipo: "aporte", pilar: "acoes", valor: 60 }
  ], { frequencia: "semanal", renda: 600, metaPct: 20, inicio: "2026-11" });
  const c = R.chefinhoDaSemana(e, "2026-11-28");
  assert.equal(c.hpMax, 120);
  assert.equal(c.dano, 130);
  assert.equal(c.derrotado, true);
  assert.equal(c.ini, "2026-11-23");
  assert.equal(R.historicoChefinhos(e, "2026-11-28").filter((h) => h.derrotado).length, 1);
  e.contas = [{ nome: "Aluguel", valor: 1300, frequencia: "mensal" }, { nome: "Mercado", valor: 60, frequencia: "semanal" }];
  assert.equal(Math.round(R.custoMensal(e)), 1300 + 260);
  assert.equal(Math.round(R.sobraSemanal(e)), Math.round(600 - (1300 + 260) * 12 / 52));
});

test("lê valores em formato britânico e brasileiro", () => {
  assert.equal(R.lerNumero("1,200.50"), 1200.5);
  assert.equal(R.lerNumero("1.200,50"), 1200.5);
  assert.equal(R.lerNumero("12.50"), 12.5);
  assert.equal(R.lerNumero("12,50"), 12.5);
  assert.equal(R.lerNumero("1,200"), 1200);
  assert.equal(R.lerNumero("£ 30"), 30);
  R.definirMoeda("GBP");
  assert.match(R.dinheiro(12.5), /£/);
});

test("lê a lista de contas colada e calcula a sobra real por semana e por mês", async () => {
  const txt = await fs.readFile(new URL("./fixtures/lista-contas.txt", import.meta.url), "utf8");
  const { contas, pagas } = R.lerListaContas(txt, "2026-11-28");
  assert.equal(contas.length, 8);
  const por = Object.fromEntries(contas.map((c) => [c.nome, c]));
  assert.equal(por["Aluguel"].dia, 16);
  assert.equal(por["Luz"].dia, null);
  assert.equal(por["Passe"].fim, "2027-01-06");
  assert.equal(por["Carro"].frequencia, "semanal");
  assert.equal(por["Carro"].noSalario, true);
  assert.equal(por["Carro"].fim, "2027-01-08");
  assert.deepEqual(Object.values(pagas), ["2026-11-28"]); // passagem de dezembro paga hoje
  const e = { ...base([], { frequencia: "semanal", diaPagamento: 5, renda: 700, metaPct: 30, inicio: "2026-11" }), contas, pagas };
  assert.equal(Math.round(R.custoMensal(e, "2026-11-28")), Math.round(1340 + 130 * 52 / 12));
  assert.equal(R.custoDoMes(e, "2026-12"), 1340 - 100 + 130 * 4); // passe de dezembro já saiu em novembro
  assert.equal(R.rendaDoMes(e, "2027-01"), 700 * 5 + 150 * 3); // carro acaba em 8/1: salário sobe
  assert.ok(R.semanaReal(e, "2026-12-16").sobra < 0); // semana do aluguel
  assert.equal(R.chefinhoDaSemana(e, "2026-12-16").pesada, true);
  assert.equal(R.chefeDoMes(e, "2026-12").hpMax, Math.round((2800 - 1760) * 0.3));
  assert.equal(R.liberacoes(e, "2026-11-28").length, 2);
});

test("modo simples: atrasadas, pagar em dia, mínimo da semana e XP do guardião", async () => {
  const txt = await fs.readFile(new URL("./fixtures/lista-contas.txt", import.meta.url), "utf8");
  const { contas, pagas } = R.lerListaContas(txt, "2026-11-28");
  const e = { ...base([], { frequencia: "semanal", diaPagamento: 5, renda: 700, minimoSemana: 50, comecouEm: "2026-11-28", inicio: "2026-11" }), contas, pagas };
  // sem dia fixo vence no fim do mês
  assert.ok(R.ocorrencias(e, "2026-12-01", "2026-12-31").some((o) => o.conta.nome === "Luz" && o.venc === "2026-12-31"));
  // 2/12: luz de novembro (até 30/11) e imposto do dia 1 não pagos = atrasadas; HP cai
  assert.deepEqual(R.contasAtrasadas(e, "2026-12-02").map((o) => o.conta.nome), ["Luz", "Imposto local"]);
  assert.equal(R.hpGuardiao(e, "2026-12-02"), 50);
  e.pagas[R.contasAtrasadas(e, "2026-12-02")[0].chave] = "2026-11-30";
  // paga no dia: em dia, +20 XP
  const imposto = R.ocorrencias(e, "2026-12-01", "2026-12-01")[0];
  e.pagas[imposto.chave] = "2026-12-01";
  assert.equal(R.situacao(R.ocorrencias(e, "2026-12-01", "2026-12-01")[0], "2026-12-02", "2026-11-28"), "paga");
  assert.equal(R.hpGuardiao(e, "2026-12-02"), 100);
  // guardar o mínimo na semana de 30/11
  e.movs.push({ id: "g", data: "2026-12-04", tipo: "aporte", pilar: "reserva", valor: 60, nota: "" });
  const ss = R.semanasGuardar(e, "2026-12-06");
  const w = ss.find((x) => x.ini === "2026-11-30");
  assert.equal(w.ok, true);
  assert.equal(R.sequenciaSemanas(e, "2026-12-06"), 1);
  // semana do aluguel: sobra negativa = mínimo dispensado
  assert.equal(R.semanasGuardar(e, "2026-12-16").find((x) => x.ini === "2026-12-14").dispensada, true);
  // passe de dezembro (pago em 28/11) conta 20 XP; imposto 20; guardado 60; mínimo 50
  assert.equal(R.xpGuardiao(e, "2026-12-06"), 20 + 20 + 20 + 60 + 50); // passe pago antes, luz, imposto, £60 guardados, mínimo
  assert.equal(R.saldoReserva(e), 60);
  assert.equal(R.estagioGuardiao(R.nivelGuardiao(0)), 0);
  assert.equal(R.estagioGuardiao(8), 1);
});

test("saldo da conta garante contas em ordem e libera desafios de criaturas", async () => {
  const txt = await fs.readFile(new URL("./fixtures/lista-contas.txt", import.meta.url), "utf8");
  const { contas, pagas } = R.lerListaContas(txt, "2026-11-28");
  const e = { ...base([], { frequencia: "semanal", diaPagamento: 5, renda: 700, minimoSemana: 50, comecouEm: "2026-11-28", inicio: "2026-11" }), contas, pagas };
  e.conta = { saldo: 450, em: "2026-11-29", historico: ["2026-11-29"] };
  const cob = R.cobertura(e, "2026-11-29");
  // em ordem: Luz 30/11 (40), Imposto 1/12 (200), Combustível+Mercado 4/12 (130), Combustível 11/12 (30) = 400; Mercado 11/12 (100) não cabe
  assert.deepEqual(cob.garantidas.map((o) => o.conta.nome), ["Luz", "Imposto local", "Combustível", "Mercado", "Combustível"]);
  assert.equal(cob.descoberta.conta.nome, "Mercado");
  assert.equal(cob.descoberta.venc, "2026-12-11");
  assert.equal(cob.proximaEntrada, "2026-12-04");
  assert.equal(cob.livre, 450 - 240); // contas antes de sexta 4/12: luz e imposto
  // salário informado na sexta e transferência da esposa no sábado entram na linha do tempo
  e.entradas = [{ id: "s", quem: "eu", valor: 500, data: "2026-12-04" }, { id: "x", quem: "esposa", valor: 150, data: "2026-12-05" }];
  const cob2 = R.cobertura(e, "2026-11-29");
  assert.equal(cob2.aReceber, 650);
  assert.equal(cob2.descoberta.conta.nome, "Aluguel"); // 450 + 650 cobre até a semana do aluguel
  assert.equal(R.rendaNoPeriodo(e, "2026-11-30", "2026-12-06"), 650); // salário informado substitui o habitual
  e.conta = { ...e.conta, em: "2026-12-05" };
  e.entradas.forEach((x) => (x.recebida = true));
  assert.equal(R.cobertura(e, "2026-12-05").aReceber, 0); // depois de atualizar o saldo, não conta duas vezes
  e.entradas = [];
  const d = Object.fromEntries(R.desafiosCaptura(e, "2026-11-29").map((x) => [x.id, x]));
  assert.equal(d.rendafixa.ok, false);
  e.movs.push({ id: "g", data: "2026-11-29", tipo: "aporte", pilar: "reserva", valor: 60, nota: "" });
  assert.equal(Object.fromEntries(R.desafiosCaptura(e, "2026-11-29").map((x) => [x.id, x])).rendafixa.ok, true);
});

test("livre para guardar olha 30 dias à frente com recebimentos estimados", async () => {
  const txt = await fs.readFile(new URL("./fixtures/lista-contas.txt", import.meta.url), "utf8");
  const { contas, pagas } = R.lerListaContas(txt, "2026-11-28");
  const e = { ...base([], { frequencia: "semanal", diaPagamento: 5, comecouEm: "2026-11-29", inicio: "2026-11" }), contas, pagas };
  e.entradas = [{ id: "a", quem: "eu", valor: 300, data: "2026-12-04" }, { id: "b", quem: "esposa", valor: 100, data: "2026-12-05" }];
  e.conta = { saldo: 300, em: "2026-11-29" };
  const apertado = R.cobertura(e, "2026-11-29");
  assert.equal(apertado.livre, 0);
  assert.ok(apertado.faltaLivre.valor > 0);
  assert.equal(apertado.estimado, true);
  e.conta.saldo = 5000;
  const folgado = R.cobertura(e, "2026-11-29");
  assert.equal(folgado.faltaLivre, null);
  assert.ok(folgado.livre > 0 && folgado.livre <= 5000);
});
