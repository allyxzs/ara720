// demo.ts — demonstração determinística e offline do ARA 720.
// Audita exemplo/pagina.html contra exemplo/orcamento.json e analisa o
// histórico-fixture de 6 commits em exemplo/historico.json. Nenhum
// relógio, nenhuma rede, nenhum Chrome: mesmos valores em qualquer
// máquina, inclusive no clone limpo do CI.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  analisarHistorico,
  auditarHtml,
  avaliarAuditoria,
  validarHistorico,
  validarOrcamento,
} from "./auditor.ts";
import type {
  AnaliseHistorico,
  Auditoria,
  Orcamento,
  RegistroCommit,
  ResultadoOrcamento,
} from "./auditor.ts";

export interface Demo {
  pagina: string;
  auditoria: Auditoria;
  orcamento: Orcamento;
  resultadoOrcamento: ResultadoOrcamento;
  historico: RegistroCommit[];
  analise: AnaliseHistorico;
  aviso: string;
}

export const AVISO =
  "estimativa local determinística do HTML — não é o Lighthouse do Google, não roda Chrome nem rede";

function lerExemplo(nome: string): string {
  const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
  return readFileSync(join(raiz, "exemplo", nome), "utf8");
}

export function executarDemo(): Demo {
  const html = lerExemplo("pagina.html");
  const orcamento = validarOrcamento(JSON.parse(lerExemplo("orcamento.json")));
  const historico = validarHistorico(JSON.parse(lerExemplo("historico.json")));
  const auditoria = auditarHtml(html);
  return {
    pagina: "exemplo/pagina.html",
    auditoria,
    orcamento,
    resultadoOrcamento: avaliarAuditoria(auditoria, orcamento),
    historico,
    analise: analisarHistorico(historico, orcamento),
    aviso: AVISO,
  };
}

function sinal(n: number): string {
  return n > 0 ? `+${n}` : `${n}`;
}

export function relatorioDemo(demo: Demo): string {
  const { auditoria, resultadoOrcamento, analise } = demo;
  const m = auditoria.metricas;
  const n = auditoria.notas;
  const linhas: string[] = [
    "ARA 720 · Lighthouse CI — painel de corrida",
    `(${demo.aviso})`,
    "",
    `Página auditada: ${demo.pagina} — ${m.bytesHtml} bytes, ${m.elementos} elementos`,
    `  scripts ${m.scripts} (${m.scriptsExternos} externos, ${m.bytesScriptInline} bytes inline) · ` +
      `estilos ${m.estilos} (+${m.bytesEstiloInline} bytes inline) · imagens ${m.imagens} ` +
      `(${m.imagensSemAlt} sem alt) · links ${m.links}`,
    `  bloqueantes no <head>: ${m.recursosBloqueantesHead} · lang=${m.lang} · ` +
      `viewport=${m.temViewport ? "sim" : "não"} · h1=${m.h1} · saltos de título=${m.saltosTitulos}`,
    "",
    "Cronômetros (notas 0–100):",
    `  performance    ${n.performance}`,
    `  acessibilidade ${n.acessibilidade}`,
    `  boas práticas  ${n.boasPraticas}`,
    `  SEO            ${n.seo}`,
    `  média          ${auditoria.notaMedia}`,
    "",
    `Orçamento (exemplo/orcamento.json): ${resultadoOrcamento.aprovado ? "APROVADO — bandeira verde" : "REPROVADO — bandeira vermelha"}`,
  ];
  for (const item of resultadoOrcamento.itens) {
    const simbolo = item.passou ? "🟢" : "🔴";
    const comparacao = item.tipo === "maximo" ? "<=" : ">=";
    linhas.push(
      `  ${simbolo} ${item.metrica}: ${item.valor} ${comparacao} ${item.limite}`,
    );
  }
  if (auditoria.achados.length > 0) {
    linhas.push("", "Achados:");
    for (const a of auditoria.achados)
      linhas.push(`  [${a.categoria}/${a.severidade}] ${a.mensagem}`);
  }
  linhas.push(
    "",
    `Histórico: ${analise.totalCommits} commits (${analise.primeiro} → ${analise.ultimo}), ` +
      `tendência ${analise.tendencia}`,
    `  delta média ${sinal(analise.delta.media)} · performance ${sinal(analise.delta.performance)} · ` +
      `acessibilidade ${sinal(analise.delta.acessibilidade)} · SEO ${sinal(analise.delta.seo)}`,
    `  melhor commit ${analise.melhorCommit.commit} (média ${analise.melhorCommit.notaMedia}) · ` +
      `pior ${analise.piorCommit.commit} (média ${analise.piorCommit.notaMedia})`,
    `  orçamento por commit: ${analise.commitsAprovados} aprovado(s), ${analise.commitsReprovados} reprovado(s)`,
  );
  for (const c of analise.porCommit) {
    const bandeira = c.aprovado ? "🟢" : "🔴";
    linhas.push(
      `  ${bandeira} ${c.commit} média ${c.notaMedia} · violações ${c.violacoes} · ${c.mensagem}`,
    );
  }
  for (const r of analise.regressoes)
    linhas.push(`  ⚠ regressão em ${r.commit}: média caiu ${r.quedaMedia} pontos`);
  return linhas.join("\n") + "\n";
}
