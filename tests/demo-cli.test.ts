import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { executarDemo, relatorioDemo } from "../src/demo.ts";
import { gerarGrafico } from "../src/grafico.ts";

const RAIZ = new URL("..", import.meta.url).pathname;

function rodarCli(args: string[]): { status: number; stdout: string; stderr: string } {
  const r = spawnSync("./bin/ara720", args, { cwd: RAIZ, encoding: "utf8" });
  return { status: r.status ?? -1, stdout: r.stdout, stderr: r.stderr };
}

test("demo é determinística e traz os valores-chave", () => {
  const d1 = executarDemo();
  const d2 = executarDemo();
  assert.deepEqual(d1, d2);
  assert.equal(d1.auditoria.notas.performance, 94);
  assert.equal(d1.auditoria.notaMedia, 98.5);
  assert.equal(d1.resultadoOrcamento.aprovado, true);
  assert.equal(d1.historico.length, 6);
  assert.equal(d1.analise.tendencia, "melhorando");
  assert.match(d1.aviso, /não é o Lighthouse do Google/);
  const relatorio = relatorioDemo(d1);
  assert.match(relatorio, /bandeira verde/);
  assert.match(relatorio, /f607182/);
});

test("grafico é determinístico, tem as 4 linhas e a linha do orçamento", () => {
  const demo = executarDemo();
  const svg1 = gerarGrafico(demo.historico, demo.orcamento);
  const svg2 = gerarGrafico(demo.historico, demo.orcamento);
  assert.equal(svg1, svg2);
  assert.equal((svg1.match(/<polyline/g) ?? []).length, 4);
  assert.match(svg1, /orçamento ≥ 85/);
  assert.match(svg1, /a1b2c3d/);
  assert.match(svg1, /f607182/);
  const gravado = readFileSync(new URL("../assets/grafico.svg", import.meta.url), "utf8");
  assert.equal(svg1, gravado);
});

test("CLI --version, --help e demo", () => {
  assert.match(rodarCli(["--version"]).stdout, /ara720 1\.0\.0/);
  const ajuda = rodarCli(["--help"]);
  assert.equal(ajuda.status, 0);
  assert.match(ajuda.stdout, /auditar/);
  assert.match(ajuda.stdout, /não roda Chrome/);
  const demo = rodarCli(["demo"]);
  assert.equal(demo.status, 0);
  assert.match(demo.stdout, /performance\s+94/);
  const demoJson = JSON.parse(rodarCli(["demo", "--json"]).stdout);
  assert.equal(demoJson.auditoria.notaMedia, 98.5);
});

test("CLI auditar: exit 0 dentro do orçamento, 1 estourando, 2 arquivo ausente", () => {
  const ok = rodarCli(["auditar", "exemplo/pagina.html", "--orcamento", "exemplo/orcamento.json"]);
  assert.equal(ok.status, 0);
  assert.match(ok.stdout, /APROVADO/);

  const orcamentoApertado = join(tmpdir(), "ara720-orcamento-teste.json");
  writeFileSync(orcamentoApertado, JSON.stringify({ notaPerformanceMinima: 99 }));
  const estourado = rodarCli([
    "auditar", "exemplo/pagina.html", "--orcamento", orcamentoApertado,
  ]);
  assert.equal(estourado.status, 1);
  assert.match(estourado.stdout, /REPROVADO/);

  assert.equal(rodarCli(["auditar", "nao-existe.html"]).status, 2);
  assert.equal(rodarCli(["comando-inventado"]).status, 2);
});

test("CLI historico: exit 1 quando algum commit viola o orçamento", () => {
  const semOrcamento = rodarCli(["historico", "exemplo/historico.json"]);
  assert.equal(semOrcamento.status, 0);
  assert.match(semOrcamento.stdout, /tendência melhorando/);
  const comOrcamento = rodarCli([
    "historico", "exemplo/historico.json", "--orcamento", "exemplo/orcamento.json",
  ]);
  assert.equal(comOrcamento.status, 1);
  assert.match(comOrcamento.stdout, /regressão em d4e5f60/);
});

test("CLI grafico imprime o mesmo SVG gravado em assets/", () => {
  const svg = execFileSync("./bin/ara720", ["grafico"], { cwd: RAIZ, encoding: "utf8" });
  const gravado = readFileSync(new URL("../assets/grafico.svg", import.meta.url), "utf8");
  assert.equal(svg, gravado);
});
