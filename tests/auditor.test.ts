import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { auditarHtml } from "../src/auditor.ts";

const PAGINA_BOA = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Página de teste bem feita</title>
<meta name="description" content="Uma descrição com tamanho suficiente para passar na heurística de SEO do auditor local.">
<link rel="stylesheet" href="/a.css">
<script src="/a.js" defer></script>
</head>
<body>
<h1>Título principal</h1>
<h2>Seção</h2>
<img src="/x.jpg" alt="Foto descrita" width="640" height="420">
<a href="/sobre">Sobre nós</a>
<button type="button">Enviar</button>
</body>
</html>`;

const PAGINA_RUIM = `<html>
<head><title>Oi</title>
<script src="http://cdn.exemplo.com/a.js"></script>
<script src="/b.js"></script>
<style>body { color: red; }</style>
</head>
<body>
<h1>Um</h1><h1>Dois</h1><h4>Pulou</h4>
<img src="/a.jpg"><img src="/b.jpg" alt="">
<a href="javascript:void(0)"></a>
<a href="https://exemplo.com" target="_blank">externo</a>
<button onclick="vai()"></button>
<center>velho</center>
<script>var x = 1;</script>
</body>
</html>`;

test("página bem feita: métricas e notas altas", () => {
  const a = auditarHtml(PAGINA_BOA);
  assert.equal(a.metricas.lang, "pt-BR");
  assert.equal(a.metricas.temViewport, true);
  assert.equal(a.metricas.temDoctype, true);
  assert.equal(a.metricas.temCharset, true);
  assert.equal(a.metricas.scripts, 1);
  assert.equal(a.metricas.scriptsExternos, 1);
  assert.equal(a.metricas.estilos, 1);
  assert.equal(a.metricas.imagens, 1);
  assert.equal(a.metricas.imagensSemAlt, 0);
  assert.equal(a.metricas.h1, 1);
  assert.equal(a.metricas.saltosTitulos, 0);
  // Só o CSS no head bloqueia: performance 100 - 6 = 94.
  assert.equal(a.metricas.recursosBloqueantesHead, 1);
  assert.equal(a.notas.performance, 94);
  assert.equal(a.notas.acessibilidade, 100);
  assert.equal(a.notas.boasPraticas, 100);
  assert.equal(a.notas.seo, 100);
  assert.equal(a.notaMedia, 98.5);
});

test("página ruim: contagens e penalidades", () => {
  const a = auditarHtml(PAGINA_RUIM);
  const m = a.metricas;
  assert.equal(m.lang, null);
  assert.equal(m.temViewport, false);
  assert.equal(m.temDoctype, false);
  assert.equal(m.scripts, 3);
  assert.equal(m.scriptsExternos, 2);
  assert.equal(m.scriptsInline, 1);
  assert.ok(m.bytesScriptInline > 0);
  assert.ok(m.bytesEstiloInline > 0);
  assert.equal(m.bytesInline, m.bytesScriptInline + m.bytesEstiloInline);
  assert.equal(m.imagens, 2);
  assert.equal(m.imagensSemAlt, 2);
  assert.equal(m.imagensSemDimensoes, 2);
  assert.equal(m.h1, 2);
  assert.equal(m.saltosTitulos, 1); // h1 -> h4
  assert.equal(m.linksSemTexto, 1);
  assert.equal(m.linksJavascript, 1);
  assert.equal(m.blankSemNoopener, 1);
  assert.equal(m.botoesSemRotulo, 1);
  assert.equal(m.manipuladoresInline, 1);
  assert.equal(m.recursosHttp, 1);
  assert.equal(m.tagsObsoletas, 1);
  // 2 scripts bloqueantes no head, sem CSS externo.
  assert.equal(m.recursosBloqueantesHead, 2);
  assert.ok(a.notas.performance < 94);
  assert.ok(a.notas.acessibilidade <= 50);
  assert.ok(a.notas.boasPraticas < 70);
  assert.ok(a.notas.seo < 60);
  assert.ok(a.achados.length >= 8);
  assert.ok(a.achados.some((x) => x.mensagem.includes("sem texto alternativo")));
});

test("script async/defer/module não bloqueia; CSS no head bloqueia", () => {
  const html = `<html><head>
    <script src="/a.js" async></script>
    <script src="/b.js" defer></script>
    <script type="module" src="/c.js"></script>
    <script src="/d.js"></script>
    <link rel="stylesheet" href="/a.css">
    </head><body><h1>x</h1></body></html>`;
  assert.equal(auditarHtml(html).metricas.recursosBloqueantesHead, 2);
});

test("auditoria é determinística e bytes contam UTF-8", () => {
  const a1 = auditarHtml(PAGINA_BOA);
  const a2 = auditarHtml(PAGINA_BOA);
  assert.deepEqual(a1, a2);
  assert.equal(a1.metricas.bytesHtml, Buffer.byteLength(PAGINA_BOA, "utf8"));
});

test("página de exemplo confere com os valores da demo", () => {
  const html = readFileSync(new URL("../exemplo/pagina.html", import.meta.url), "utf8");
  const a = auditarHtml(html);
  assert.equal(a.metricas.bytesHtml, 1646);
  assert.equal(a.metricas.scripts, 2);
  assert.equal(a.metricas.estilos, 1);
  assert.equal(a.metricas.imagens, 2);
  assert.equal(a.metricas.imagensSemAlt, 0);
  assert.equal(a.metricas.bytesInline, 242);
  assert.equal(a.metricas.recursosBloqueantesHead, 1);
  assert.deepEqual(a.notas, {
    performance: 94, acessibilidade: 100, boasPraticas: 100, seo: 100,
  });
  assert.equal(a.notaMedia, 98.5);
});
