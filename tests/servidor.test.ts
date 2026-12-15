import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import { criarServidor } from "../src/servidor.ts";

let servidor: Server;
let base: string;

before(async () => {
  servidor = criarServidor();
  await new Promise<void>((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  const endereco = servidor.address();
  if (typeof endereco !== "object" || endereco === null) throw new Error("sem endereço");
  base = `http://127.0.0.1:${endereco.port}`;
});

after(async () => {
  await new Promise<void>((resolve) => servidor.close(() => resolve()));
});

test("GET / serve o painel de corrida sem CDN", async () => {
  const r = await fetch(`${base}/`);
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /painel de corrida/);
  assert.match(html, /não é o Lighthouse do Google/);
  assert.match(html, /id="pista"/);
  assert.match(html, /id="cronometros"/);
  assert.match(html, /id="bandeiras"/);
  assert.doesNotMatch(html, /https?:\/\/(?!127\.0\.0\.1)/);
});

test("GET /api/health e /api/demo", async () => {
  const health = await (await fetch(`${base}/api/health`)).json();
  assert.equal(health.ok, true);
  assert.equal(health.servico, "ara720-lighthouse-ci");
  assert.equal(health.versao, "1.0.0");

  const demo = await (await fetch(`${base}/api/demo`)).json();
  assert.equal(demo.auditoria.notas.performance, 94);
  assert.equal(demo.resultadoOrcamento.aprovado, true);
  assert.equal(demo.historico.length, 6);
  assert.equal(demo.analise.melhorCommit.commit, "f607182");
});

test("POST /api/auditar audita HTML e avalia orçamento", async () => {
  const r = await fetch(`${base}/api/auditar`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      html: '<html><body><h1>x</h1><img src="/a.jpg"></body></html>',
      orcamento: { imagensSemAlt: 0 },
    }),
  });
  assert.equal(r.status, 200);
  const dados = await r.json();
  assert.equal(dados.auditoria.metricas.imagensSemAlt, 1);
  assert.equal(dados.resultadoOrcamento.aprovado, false);
  assert.equal(dados.resultadoOrcamento.itens[0].bandeira, "vermelha");
  assert.match(dados.aviso, /estimativa local/);
});

test("POST /api/auditar sem html ou com orçamento inválido dá 400", async () => {
  const semHtml = await fetch(`${base}/api/auditar`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ orcamento: {} }),
  });
  assert.equal(semHtml.status, 400);

  const orcamentoRuim = await fetch(`${base}/api/auditar`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ html: "<html></html>", orcamento: { inventada: 1 } }),
  });
  assert.equal(orcamentoRuim.status, 400);
  assert.match((await orcamentoRuim.json()).erro, /desconhecida/);

  const jsonRuim = await fetch(`${base}/api/auditar`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{ops",
  });
  assert.equal(jsonRuim.status, 400);
});

test("rotas desconhecidas 404 e método errado 405", async () => {
  assert.equal((await fetch(`${base}/nada`)).status, 404);
  assert.equal((await fetch(`${base}/api/auditar`)).status, 405);
  assert.equal(
    (await fetch(`${base}/api/health`, { method: "POST" })).status,
    405,
  );
});
