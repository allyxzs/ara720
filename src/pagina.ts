// pagina.ts — UI-objeto do ARA 720: painel de corrida (muro dos boxes).
// Pista escura de asfalto com faixa quadriculada, raias por categoria com
// marcador na posição da nota, cronômetros circulares com ponteiro,
// bandeiras verde/vermelha por item do orçamento e a tabela de voltas
// (commits). HTML/CSS/JS inline, sem CDN nem fonte externa; os dados vêm
// da API local (/api/demo e POST /api/auditar).

export function paginaHtml(): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ARA 720 · Lighthouse CI — painel de corrida</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0; color: #e8ecf3;
    font-family: "Trebuchet MS", Verdana, sans-serif;
    background:
      repeating-linear-gradient(0deg, rgba(255,255,255,.015) 0 2px, transparent 2px 5px),
      radial-gradient(1100px 500px at 50% -80px, #2c313d 0%, #191c23 55%, #111318 100%);
    min-height: 100vh; padding-bottom: 3rem;
  }
  .quadriculada {
    height: 26px;
    background:
      repeating-conic-gradient(#f4f4f4 0% 25%, #101114 0% 50%) 0 0/26px 26px;
    border-bottom: 4px solid #e63946;
  }
  .quadriculada.rodape { border-bottom: none; border-top: 4px solid #e63946; margin-top: 2.5rem; }
  main { max-width: 980px; margin: 0 auto; padding: 0 1.1rem; }
  h1 {
    font-family: Impact, "Arial Narrow Bold", sans-serif; font-weight: 400;
    letter-spacing: .06em; font-size: clamp(1.9rem, 5vw, 3rem);
    margin: 1.2rem 0 .1rem; text-transform: uppercase; color: #f8f9fa;
    text-shadow: 3px 3px 0 #e63946;
  }
  h1 .num { color: #ffd60a; text-shadow: 3px 3px 0 #7a4a12; }
  .slogan { margin: 0 0 .4rem; font-style: italic; color: #ffd60a; }
  .aviso {
    display: inline-block; background: #ffd60a; color: #191c23; font-weight: 700;
    padding: .25rem .6rem; transform: rotate(-.6deg); font-size: .82rem;
    box-shadow: 3px 3px 0 rgba(0,0,0,.45); margin-bottom: 1.2rem;
  }
  h2 {
    font-family: Impact, "Arial Narrow Bold", sans-serif; font-weight: 400;
    letter-spacing: .08em; text-transform: uppercase; color: #f8f9fa;
    margin: 1.8rem 0 .7rem; font-size: 1.25rem;
  }
  h2::before { content: "▸ "; color: #e63946; }
  /* ---- pista com raias ---- */
  .pista {
    background: linear-gradient(180deg, #262a33, #1d2028);
    border: 2px solid #3a3f4d; border-radius: 6px; padding: .9rem 1rem 1rem;
    box-shadow: inset 0 0 40px rgba(0,0,0,.55);
  }
  .raia { display: grid; grid-template-columns: 128px 1fr 44px; align-items: center; gap: .7rem; padding: .42rem 0; }
  .raia + .raia { border-top: 2px dashed rgba(255,255,255,.35); }
  .raia .nome { font-size: .85rem; text-transform: uppercase; letter-spacing: .05em; color: #c8d0dc; }
  .trilha { position: relative; height: 30px; }
  .trilha::before {
    content: ""; position: absolute; left: 0; right: 0; top: 50%; height: 3px;
    background: repeating-linear-gradient(90deg, rgba(255,255,255,.5) 0 14px, transparent 14px 28px);
    transform: translateY(-50%);
  }
  .chegada {
    position: absolute; right: 0; top: -4px; bottom: -4px; width: 14px;
    background: repeating-conic-gradient(#f4f4f4 0% 25%, #101114 0% 50%) 0 0/14px 14px;
    border-left: 2px solid #ffd60a;
  }
  .carro {
    position: absolute; top: 50%; transform: translate(-50%, -50%);
    transition: left .8s cubic-bezier(.2,.8,.3,1.2);
    background: #e63946; color: #fff; font-weight: 800; font-size: .8rem;
    padding: .18rem .5rem .18rem .65rem; white-space: nowrap;
    clip-path: polygon(0 18%, 72% 18%, 100% 50%, 72% 82%, 0 82%, 10% 50%);
    min-width: 52px; text-align: center;
  }
  .raia[data-cat="acessibilidade"] .carro { background: #2a9d8f; }
  .raia[data-cat="boasPraticas"] .carro { background: #b08900; }
  .raia[data-cat="seo"] .carro { background: #1d7fb8; }
  .raia .nota { font-family: "Courier New", monospace; font-size: 1.25rem; font-weight: 700; text-align: right; color: #ffd60a; }
  .escala { display: flex; justify-content: space-between; font-family: "Courier New", monospace; font-size: .72rem; color: #8b93a5; margin: .35rem 44px 0 138px; }
  /* ---- cronômetros ---- */
  .cronometros { display: flex; flex-wrap: wrap; gap: 1rem; justify-content: space-between; }
  .cronometro { text-align: center; width: 150px; }
  .cronometro .rotulo { text-transform: uppercase; font-size: .78rem; letter-spacing: .06em; color: #c8d0dc; margin-top: .3rem; }
  .cronometro .valor { font-family: "Courier New", monospace; font-size: 1.5rem; font-weight: 700; color: #ffd60a; }
  /* ---- bandeiras do orçamento ---- */
  .bandeiras { display: flex; flex-wrap: wrap; gap: .9rem 1.3rem; }
  .bandeira { display: flex; align-items: flex-start; gap: .45rem; font-size: .8rem; }
  .mastro { width: 4px; height: 52px; background: linear-gradient(90deg, #9aa3b2, #e8ecf3, #9aa3b2); border-radius: 2px; flex: none; }
  .pano {
    width: 46px; height: 30px; margin-top: 2px; flex: none;
    clip-path: polygon(0 0, 100% 12%, 88% 50%, 100% 88%, 0 100%);
    animation: tremular 1.6s ease-in-out infinite alternate; transform-origin: left center;
  }
  .pano.verde { background: linear-gradient(100deg, #1f9d4d, #35c759 60%, #1f9d4d); }
  .pano.vermelha { background: linear-gradient(100deg, #b81f2d, #e63946 60%, #b81f2d); }
  @keyframes tremular { from { transform: skewY(-2.5deg) scaleX(.96); } to { transform: skewY(2.5deg) scaleX(1); } }
  .bandeira .detalhe { color: #9aa3b2; font-family: "Courier New", monospace; font-size: .74rem; }
  .veredito { font-family: Impact, sans-serif; letter-spacing: .07em; font-size: 1.15rem; text-transform: uppercase; }
  .veredito.ok { color: #35c759; } .veredito.falha { color: #ff5964; }
  /* ---- tabela de voltas ---- */
  table { width: 100%; border-collapse: collapse; background: #1d2028; border: 2px solid #3a3f4d; }
  th, td { padding: .5rem .65rem; text-align: left; font-size: .88rem; }
  th { background: #262a33; text-transform: uppercase; font-size: .72rem; letter-spacing: .07em; color: #ffd60a; border-bottom: 3px solid #e63946; }
  tbody tr:nth-child(even) { background: rgba(255,255,255,.03); }
  td.commit { font-family: "Courier New", monospace; color: #4cc9f0; }
  td.media { font-family: "Courier New", monospace; font-weight: 700; }
  .tendencia { color: #c8d0dc; font-size: .92rem; }
  .tendencia b { color: #ffd60a; }
  /* ---- box de auditoria ---- */
  .box {
    background: linear-gradient(180deg, #22262f, #1a1d24);
    border: 2px solid #3a3f4d; border-top: 8px solid #ffd60a; border-radius: 6px;
    padding: 1rem;
  }
  textarea {
    width: 100%; min-height: 130px; background: #101216; color: #d6f5d2;
    border: 1px solid #3a3f4d; border-radius: 4px; padding: .7rem;
    font-family: "Courier New", monospace; font-size: .82rem;
  }
  button {
    margin-top: .7rem; background: #e63946; color: #fff; border: none; cursor: pointer;
    font-family: Impact, sans-serif; letter-spacing: .09em; text-transform: uppercase;
    font-size: 1.05rem; padding: .55rem 1.6rem; transform: skewX(-8deg);
    box-shadow: 4px 4px 0 rgba(0,0,0,.5);
  }
  button:hover { background: #f04a58; }
  button:active { transform: skewX(-8deg) translate(2px, 2px); box-shadow: 2px 2px 0 rgba(0,0,0,.5); }
  .metricas { font-family: "Courier New", monospace; font-size: .82rem; color: #c8d0dc; margin-top: .8rem; line-height: 1.7; }
  .achados { margin: .6rem 0 0; padding-left: 1.2rem; color: #f1c6cb; font-size: .9rem; }
  .achados:empty::after { content: "Nenhum achado — volta limpa."; color: #7ee2a0; margin-left: -1.2rem; }
  .erro { color: #ff5964; font-weight: 700; }
  footer { color: #8b93a5; font-size: .82rem; margin-top: 2rem; }
  @media (max-width: 640px) {
    .raia { grid-template-columns: 92px 1fr 40px; }
    .escala { margin-left: 102px; }
    .cronometro { width: 44%; }
  }
</style>
</head>
<body>
<div class="quadriculada" aria-hidden="true"></div>
<main>
  <h1><span class="num">ARA 720</span> · Lighthouse CI</h1>
  <p class="slogan">Performance a cada commit, bandeira verde ou não sai do box.</p>
  <span class="aviso">Estimativa local determinística do HTML — não é o Lighthouse do Google, não roda Chrome nem rede.</span>

  <h2>Pista — posição por categoria</h2>
  <section class="pista" id="pista" aria-label="Raias por categoria"></section>
  <div class="escala"><span>0</span><span>25</span><span>50</span><span>75</span><span>100 🏁</span></div>

  <h2>Cronômetros</h2>
  <section class="cronometros" id="cronometros"></section>

  <h2>Bandeiras do orçamento</h2>
  <p class="veredito" id="veredito">…</p>
  <section class="bandeiras" id="bandeiras"></section>

  <h2>Voltas — histórico por commit</h2>
  <p class="tendencia" id="tendencia"></p>
  <table>
    <thead><tr><th>Bandeira</th><th>Commit</th><th>Média</th><th>Violações</th><th>Mensagem</th></tr></thead>
    <tbody id="voltas"></tbody>
  </table>

  <h2>Box — auditar outra página</h2>
  <section class="box">
    <label for="html">Cole o HTML da página (a auditoria roda só nesta máquina):</label>
    <textarea id="html" spellcheck="false" placeholder="&lt;!DOCTYPE html&gt;…"></textarea>
    <button id="auditar" type="button">🏁 Auditar volta</button>
    <p class="erro" id="erro"></p>
    <p class="metricas" id="metricas"></p>
    <ul class="achados" id="achados"></ul>
  </section>

  <footer>ARA 720 · servidor local em 127.0.0.1:7200 · API: GET /api/health · GET /api/demo · POST /api/auditar</footer>
</main>
<div class="quadriculada rodape" aria-hidden="true"></div>

<script>
"use strict";
var CATEGORIAS = [
  ["performance", "Performance", "#e63946"],
  ["acessibilidade", "Acessibilidade", "#2a9d8f"],
  ["boasPraticas", "Boas práticas", "#e9c46a"],
  ["seo", "SEO", "#4cc9f0"]
];
var orcamentoAtual = null;

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function desenharPista(notas) {
  var html = "";
  CATEGORIAS.forEach(function (c) {
    var nota = notas[c[0]];
    html += '<div class="raia" data-cat="' + c[0] + '">' +
      '<span class="nome">' + c[1] + '</span>' +
      '<div class="trilha"><div class="chegada"></div>' +
      '<div class="carro" style="left:' + nota + '%">' + nota + '</div></div>' +
      '<span class="nota">' + nota + '</span></div>';
  });
  document.getElementById("pista").innerHTML = html;
}

function cronometroSvg(nota, cor) {
  var angulo = -120 + (nota / 100) * 240;
  var ticks = "";
  for (var i = 0; i <= 10; i++) {
    var a = (-120 + i * 24) * Math.PI / 180;
    var r1 = 52, r2 = i % 5 === 0 ? 42 : 47;
    ticks += '<line x1="' + (65 + r1 * Math.sin(a)).toFixed(1) + '" y1="' + (65 - r1 * Math.cos(a)).toFixed(1) +
      '" x2="' + (65 + r2 * Math.sin(a)).toFixed(1) + '" y2="' + (65 - r2 * Math.cos(a)).toFixed(1) +
      '" stroke="#9aa3b2" stroke-width="2"/>';
  }
  return '<svg width="130" height="130" viewBox="0 0 130 130" role="img" aria-label="nota ' + nota + '">' +
    '<rect x="57" y="2" width="16" height="10" rx="3" fill="#9aa3b2"/>' +
    '<circle cx="65" cy="65" r="60" fill="#f8f9fa" stroke="#3a3f4d" stroke-width="5"/>' +
    ticks +
    '<g transform="rotate(' + angulo + ' 65 65)">' +
    '<polygon points="65,18 69,65 61,65" fill="' + cor + '"/></g>' +
    '<circle cx="65" cy="65" r="8" fill="#191c23"/>' +
    '<text x="65" y="102" text-anchor="middle" font-family="Courier New, monospace" font-size="17" font-weight="bold" fill="#191c23">' + nota + '</text></svg>';
}

function desenharCronometros(notas) {
  document.getElementById("cronometros").innerHTML = CATEGORIAS.map(function (c) {
    return '<div class="cronometro">' + cronometroSvg(notas[c[0]], c[2]) +
      '<div class="rotulo">' + c[1] + '</div></div>';
  }).join("");
}

function desenharBandeiras(resultado) {
  var veredito = document.getElementById("veredito");
  if (!resultado) {
    veredito.textContent = "Sem orçamento definido";
    veredito.className = "veredito";
    document.getElementById("bandeiras").innerHTML = "";
    return;
  }
  veredito.textContent = resultado.aprovado
    ? "🏁 Bandeira verde — orçamento aprovado"
    : "🚩 Bandeira vermelha — " + resultado.violacoes + " violação(ões) do orçamento";
  veredito.className = "veredito " + (resultado.aprovado ? "ok" : "falha");
  document.getElementById("bandeiras").innerHTML = resultado.itens.map(function (item) {
    return '<div class="bandeira"><div class="mastro"></div>' +
      '<div class="pano ' + item.bandeira + '"></div>' +
      '<div><div>' + esc(item.metrica) + '</div>' +
      '<div class="detalhe">' + item.valor + (item.tipo === "maximo" ? " ≤ " : " ≥ ") + item.limite + '</div></div></div>';
  }).join("");
}

function desenharMetricas(m) {
  document.getElementById("metricas").textContent =
    m.bytesHtml + " bytes · " + m.elementos + " elementos · scripts " + m.scripts +
    " (" + m.bytesScriptInline + " B inline) · estilos " + m.estilos +
    " (" + m.bytesEstiloInline + " B inline) · imagens " + m.imagens +
    " (" + m.imagensSemAlt + " sem alt) · links " + m.links +
    " · bloqueantes no head " + m.recursosBloqueantesHead +
    " · lang " + (m.lang || "—") + " · h1 " + m.h1;
}

function desenharAchados(achados) {
  document.getElementById("achados").innerHTML = achados.map(function (a) {
    return "<li>[" + esc(a.categoria) + "/" + esc(a.severidade) + "] " + esc(a.mensagem) + "</li>";
  }).join("");
}

function aplicarAuditoria(auditoria, resultado) {
  desenharPista(auditoria.notas);
  desenharCronometros(auditoria.notas);
  desenharBandeiras(resultado);
  desenharMetricas(auditoria.metricas);
  desenharAchados(auditoria.achados);
}

fetch("/api/demo").then(function (r) { return r.json(); }).then(function (demo) {
  orcamentoAtual = demo.orcamento;
  aplicarAuditoria(demo.auditoria, demo.resultadoOrcamento);
  var a = demo.analise;
  document.getElementById("tendencia").innerHTML =
    "Tendência <b>" + esc(a.tendencia) + "</b> · delta da média <b>" +
    (a.delta.media > 0 ? "+" : "") + a.delta.media + "</b> (" + esc(a.primeiro) +
    " → " + esc(a.ultimo) + ") · melhor volta <b>" + esc(a.melhorCommit.commit) +
    "</b> (" + a.melhorCommit.notaMedia + ") · pior <b>" + esc(a.piorCommit.commit) +
    "</b> (" + a.piorCommit.notaMedia + ")";
  document.getElementById("voltas").innerHTML = a.porCommit.map(function (c) {
    return "<tr><td>" + (c.aprovado ? "🟢" : "🔴") + '</td><td class="commit">' +
      esc(c.commit) + '</td><td class="media">' + c.notaMedia + "</td><td>" +
      c.violacoes + "</td><td>" + esc(c.mensagem) + "</td></tr>";
  }).join("");
}).catch(function (e) {
  document.getElementById("erro").textContent = "Falha ao carregar a demo: " + e.message;
});

document.getElementById("auditar").addEventListener("click", function () {
  var html = document.getElementById("html").value;
  var erro = document.getElementById("erro");
  erro.textContent = "";
  fetch("/api/auditar", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ html: html, orcamento: orcamentoAtual })
  }).then(function (r) {
    return r.json().then(function (dados) {
      if (!r.ok) throw new Error(dados.erro || ("HTTP " + r.status));
      aplicarAuditoria(dados.auditoria, dados.resultadoOrcamento);
    });
  }).catch(function (e) { erro.textContent = e.message; });
});
</script>
</body>
</html>
`;
}
