// grafico.ts — SVG determinístico das notas por commit (assets/grafico.svg).
// Quatro linhas (uma por categoria) sobre a série de commits, com a linha
// tracejada do orçamento de performance mínima quando houver. Sem relógio
// nem aleatoriedade: mesmo histórico, mesmos bytes.

import type { Orcamento, RegistroCommit } from "./auditor.ts";

const LARGURA = 820;
const ALTURA = 420;
const MARGEM = { esquerda: 56, direita: 150, topo: 54, baixo: 52 };

const SERIES: { chave: "performance" | "acessibilidade" | "boasPraticas" | "seo";
  rotulo: string; cor: string }[] = [
  { chave: "performance", rotulo: "performance", cor: "#e63946" },
  { chave: "acessibilidade", rotulo: "acessibilidade", cor: "#2a9d8f" },
  { chave: "boasPraticas", rotulo: "boas práticas", cor: "#e9c46a" },
  { chave: "seo", rotulo: "SEO", cor: "#4cc9f0" },
];

function esc(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function num(v: number): string {
  return (Math.round(v * 10) / 10).toString();
}

export function gerarGrafico(
  historico: RegistroCommit[],
  orcamento?: Orcamento,
): string {
  const larguraPlot = LARGURA - MARGEM.esquerda - MARGEM.direita;
  const alturaPlot = ALTURA - MARGEM.topo - MARGEM.baixo;
  const x = (i: number) =>
    MARGEM.esquerda +
    (historico.length === 1 ? larguraPlot / 2 : (i / (historico.length - 1)) * larguraPlot);
  const y = (nota: number) => MARGEM.topo + (1 - nota / 100) * alturaPlot;

  const partes: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${LARGURA}" height="${ALTURA}" viewBox="0 0 ${LARGURA} ${ALTURA}" role="img" aria-label="Notas por commit">`,
    `<rect width="${LARGURA}" height="${ALTURA}" fill="#14161c"/>`,
    `<text x="${MARGEM.esquerda}" y="30" font-family="monospace" font-size="17" font-weight="bold" fill="#f1fa8c">ARA 720 · notas por commit</text>`,
    `<text x="${MARGEM.esquerda}" y="48" font-family="monospace" font-size="11" fill="#9aa3b2">estimativa local do HTML — não é o Lighthouse do Google</text>`,
  ];

  // Grade horizontal a cada 25 pontos.
  for (const nota of [0, 25, 50, 75, 100]) {
    partes.push(
      `<line x1="${MARGEM.esquerda}" y1="${num(y(nota))}" x2="${MARGEM.esquerda + larguraPlot}" y2="${num(y(nota))}" stroke="#2b2f3a" stroke-width="1"/>`,
      `<text x="${MARGEM.esquerda - 8}" y="${num(y(nota) + 4)}" text-anchor="end" font-family="monospace" font-size="11" fill="#9aa3b2">${nota}</text>`,
    );
  }

  // Linha do orçamento (piso de performance) tracejada em vermelho.
  const piso = orcamento?.["notaPerformanceMinima"];
  if (piso !== undefined) {
    partes.push(
      `<line x1="${MARGEM.esquerda}" y1="${num(y(piso))}" x2="${MARGEM.esquerda + larguraPlot}" y2="${num(y(piso))}" stroke="#ff5964" stroke-width="2" stroke-dasharray="7 5"/>`,
      `<text x="${MARGEM.esquerda + larguraPlot + 8}" y="${num(y(piso) + 4)}" font-family="monospace" font-size="11" fill="#ff5964">orçamento ≥ ${piso}</text>`,
    );
  }

  // Eixo dos commits.
  historico.forEach((registro, i) => {
    partes.push(
      `<text x="${num(x(i))}" y="${ALTURA - MARGEM.baixo + 20}" text-anchor="middle" font-family="monospace" font-size="11" fill="#c8d0dc">${esc(registro.commit.slice(0, 7))}</text>`,
    );
  });

  // Linhas das categorias com pontos e rótulo final.
  for (const serie of SERIES) {
    const pontos = historico
      .map((r, i) => `${num(x(i))},${num(y(r.notas[serie.chave]))}`)
      .join(" ");
    partes.push(
      `<polyline points="${pontos}" fill="none" stroke="${serie.cor}" stroke-width="2.5" stroke-linejoin="round"/>`,
    );
    historico.forEach((r, i) => {
      partes.push(
        `<circle cx="${num(x(i))}" cy="${num(y(r.notas[serie.chave]))}" r="3.5" fill="#14161c" stroke="${serie.cor}" stroke-width="2"/>`,
      );
    });
    const ultimo = historico[historico.length - 1].notas[serie.chave];
    partes.push(
      `<text x="${MARGEM.esquerda + larguraPlot + 8}" y="${num(y(ultimo) + 4)}" font-family="monospace" font-size="12" fill="${serie.cor}">${serie.rotulo} ${ultimo}</text>`,
    );
  }

  partes.push("</svg>");
  return partes.join("\n") + "\n";
}
