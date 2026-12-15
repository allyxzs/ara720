import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  analisarHistorico,
  auditarHtml,
  avaliarAuditoria,
  validarHistorico,
  validarOrcamento,
  ErroHistorico,
  ErroOrcamento,
} from "../src/auditor.ts";

function lerExemplo(nome: string): unknown {
  return JSON.parse(
    readFileSync(new URL(`../exemplo/${nome}`, import.meta.url), "utf8"),
  );
}

test("orçamento aprova a página de exemplo com bandeiras verdes", () => {
  const html = readFileSync(new URL("../exemplo/pagina.html", import.meta.url), "utf8");
  const orcamento = validarOrcamento(lerExemplo("orcamento.json"));
  const resultado = avaliarAuditoria(auditarHtml(html), orcamento);
  assert.equal(resultado.aprovado, true);
  assert.equal(resultado.violacoes, 0);
  assert.equal(resultado.itens.length, 11);
  assert.ok(resultado.itens.every((i) => i.bandeira === "verde" && i.passou));
});

test("orçamento apertado reprova com bandeira vermelha por item", () => {
  const auditoria = auditarHtml("<html><body><img src='/x.jpg'></body></html>");
  const resultado = avaliarAuditoria(
    auditoria,
    validarOrcamento({ imagensSemAlt: 0, notaPerformanceMinima: 99, bytesHtml: 100000 }),
  );
  assert.equal(resultado.aprovado, false);
  assert.equal(resultado.violacoes, 2);
  const porMetrica = Object.fromEntries(resultado.itens.map((i) => [i.metrica, i]));
  assert.equal(porMetrica["imagensSemAlt"].bandeira, "vermelha");
  assert.equal(porMetrica["imagensSemAlt"].tipo, "maximo");
  assert.equal(porMetrica["notaPerformanceMinima"].bandeira, "vermelha");
  assert.equal(porMetrica["notaPerformanceMinima"].tipo, "minimo");
  assert.equal(porMetrica["bytesHtml"].bandeira, "verde");
});

test("orçamento inválido é recusado com mensagem clara", () => {
  assert.throws(() => validarOrcamento({ metricaInventada: 1 }), ErroOrcamento);
  assert.throws(() => validarOrcamento({}), ErroOrcamento);
  assert.throws(() => validarOrcamento({ bytesHtml: -5 }), ErroOrcamento);
  assert.throws(() => validarOrcamento([1, 2]), ErroOrcamento);
  assert.throws(() => validarOrcamento("x"), ErroOrcamento);
});

test("histórico de exemplo: tendência, delta, melhor/pior e violações", () => {
  const historico = validarHistorico(lerExemplo("historico.json"));
  const orcamento = validarOrcamento(lerExemplo("orcamento.json"));
  const analise = analisarHistorico(historico, orcamento);
  assert.equal(analise.totalCommits, 6);
  assert.equal(analise.primeiro, "a1b2c3d");
  assert.equal(analise.ultimo, "f607182");
  assert.equal(analise.tendencia, "melhorando");
  assert.equal(analise.delta.performance, 32);
  assert.equal(analise.delta.acessibilidade, 29);
  assert.equal(analise.delta.seo, 34);
  assert.equal(analise.delta.media, 29.2);
  assert.deepEqual(analise.melhorCommit, { commit: "f607182", notaMedia: 98.5 });
  assert.deepEqual(analise.piorCommit, { commit: "a1b2c3d", notaMedia: 69.3 });
  assert.deepEqual(
    analise.porCommit.map((c) => c.violacoes),
    [11, 9, 8, 9, 1, 0],
  );
  assert.equal(analise.commitsAprovados, 1);
  assert.equal(analise.commitsReprovados, 5);
  assert.deepEqual(analise.regressoes, [{ commit: "d4e5f60", quedaMedia: 7.5 }]);
});

test("histórico sem orçamento não inventa violações", () => {
  const historico = validarHistorico(lerExemplo("historico.json"));
  const analise = analisarHistorico(historico);
  assert.equal(analise.commitsAprovados, null);
  assert.ok(analise.porCommit.every((c) => c.violacoes === null && c.aprovado === null));
});

test("tendência piorando e estável", () => {
  const registro = (commit: string, nota: number) => ({
    commit,
    notas: { performance: nota, acessibilidade: nota, boasPraticas: nota, seo: nota },
    metricas: {},
  });
  const piorando = analisarHistorico(validarHistorico([registro("a", 90), registro("b", 70)]));
  assert.equal(piorando.tendencia, "piorando");
  assert.equal(piorando.delta.media, -20);
  const estavel = analisarHistorico(validarHistorico([registro("a", 80), registro("b", 81)]));
  assert.equal(estavel.tendencia, "estavel");
});

test("histórico inválido é recusado", () => {
  assert.throws(() => validarHistorico([]), ErroHistorico);
  assert.throws(() => validarHistorico([{ notas: {} }]), ErroHistorico);
  assert.throws(
    () => validarHistorico([{ commit: "x", notas: { performance: 101, acessibilidade: 1, boasPraticas: 1, seo: 1 } }]),
    ErroHistorico,
  );
});
