// main.ts — CLI do ARA 720 Lighthouse CI.
//
//   bin/ara720 demo [--json]                          demo determinística
//   bin/ara720 auditar <pagina.html> [--orcamento orc.json] [--json]
//   bin/ara720 historico <historico.json> [--orcamento orc.json] [--json]
//   bin/ara720 grafico [arquivo.svg] [--historico h.json] [--orcamento o.json]
//   bin/ara720 serve [--porta 7200]
//   bin/ara720 --version | --help
//
// Códigos de saída: 0 ok · 1 orçamento estourado · 2 uso/arquivo inválido.
// Auditor local do HTML: não é o Lighthouse do Google, sem Chrome/rede.

import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import {
  analisarHistorico,
  auditarHtml,
  avaliarAuditoria,
  validarHistorico,
  validarOrcamento,
  ErroHistorico,
  ErroOrcamento,
} from "./auditor.ts";
import type { Auditoria, Orcamento, ResultadoOrcamento } from "./auditor.ts";
import { executarDemo, relatorioDemo, AVISO } from "./demo.ts";
import { gerarGrafico } from "./grafico.ts";
import { servir, PORTA_PADRAO, VERSAO } from "./servidor.ts";

export { VERSAO };

const AJUDA = `ARA 720 · Lighthouse CI ${VERSAO}
Performance a cada commit, bandeira verde ou não sai do box.

Auditor local e determinístico do HTML (TypeScript no Node 22+, zero
dependências): conta bytes, scripts, estilos, imagens e bloqueantes e
converte em notas 0–100 com orçamento por commit. NÃO é o Lighthouse
do Google — não roda Chrome nem acessa a rede; é uma estimativa local.

Uso:
  ./bin/ara720 demo                     demonstração (página + histórico de 6 commits)
  ./bin/ara720 demo --json              a mesma demo em JSON
  ./bin/ara720 auditar pagina.html      audita um arquivo HTML local
  ./bin/ara720 auditar pagina.html --orcamento orc.json
                                        exit 1 se o orçamento estourar
  ./bin/ara720 historico historico.json tendência das notas por commit
  ./bin/ara720 historico historico.json --orcamento orc.json
                                        exit 1 se algum commit viola o orçamento
  ./bin/ara720 grafico                  imprime o SVG das notas por commit
  ./bin/ara720 grafico arq.svg          grava o gráfico em arq.svg
  ./bin/ara720 serve                    painel em http://127.0.0.1:${PORTA_PADRAO}/
  ./bin/ara720 serve --porta 7200
  ./bin/ara720 --version | --help

Exemplos prontos em exemplo/: pagina.html, orcamento.json, historico.json.
`;

function opcao(args: string[], nome: string): string | undefined {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : undefined;
}

function posicionais(args: string[]): string[] {
  const resultado: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith("--")) {
      if (args[i] === "--orcamento" || args[i] === "--historico" || args[i] === "--porta") i++;
      continue;
    }
    resultado.push(args[i]);
  }
  return resultado;
}

function lerOrcamento(caminho: string | undefined): Orcamento | undefined {
  if (!caminho) return undefined;
  return validarOrcamento(JSON.parse(readFileSync(caminho, "utf8")));
}

function relatorioAuditoria(
  origem: string,
  auditoria: Auditoria,
  resultado: ResultadoOrcamento | undefined,
): string {
  const m = auditoria.metricas;
  const n = auditoria.notas;
  const linhas = [
    `Auditoria de ${origem} (${AVISO})`,
    `  ${m.bytesHtml} bytes · ${m.elementos} elementos · scripts ${m.scripts} ` +
      `(${m.scriptsExternos} externos, ${m.bytesScriptInline} B inline) · estilos ${m.estilos} ` +
      `(${m.bytesEstiloInline} B inline) · imagens ${m.imagens} (${m.imagensSemAlt} sem alt) · ` +
      `links ${m.links} · bloqueantes no head ${m.recursosBloqueantesHead}`,
    `  notas: performance ${n.performance} · acessibilidade ${n.acessibilidade} · ` +
      `boas práticas ${n.boasPraticas} · SEO ${n.seo} · média ${auditoria.notaMedia}`,
  ];
  for (const a of auditoria.achados)
    linhas.push(`  [${a.categoria}/${a.severidade}] ${a.mensagem}`);
  if (resultado) {
    linhas.push(
      resultado.aprovado
        ? "  🟢 orçamento APROVADO (bandeira verde)"
        : `  🔴 orçamento REPROVADO (bandeira vermelha): ${resultado.violacoes} violação(ões)`,
    );
    for (const item of resultado.itens)
      linhas.push(
        `    ${item.passou ? "🟢" : "🔴"} ${item.metrica}: ${item.valor} ` +
          `${item.tipo === "maximo" ? "<=" : ">="} ${item.limite}`,
      );
  }
  return linhas.join("\n") + "\n";
}

export function executarCli(args: string[]): number {
  const [comando, ...resto] = args;
  try {
    switch (comando) {
      case undefined:
      case "help":
      case "--help":
      case "-h":
        process.stdout.write(AJUDA);
        return 0;
      case "--version":
      case "-v":
      case "version":
        console.log(`ara720 ${VERSAO}`);
        return 0;
      case "demo": {
        const demo = executarDemo();
        if (resto.includes("--json")) console.log(JSON.stringify(demo, null, 2));
        else process.stdout.write(relatorioDemo(demo));
        return 0;
      }
      case "auditar": {
        const [arquivo] = posicionais(resto);
        if (!arquivo) {
          console.error("uso: ara720 auditar <pagina.html> [--orcamento orc.json] [--json]");
          return 2;
        }
        const auditoria = auditarHtml(readFileSync(arquivo, "utf8"));
        const orcamento = lerOrcamento(opcao(resto, "--orcamento"));
        const resultado = orcamento ? avaliarAuditoria(auditoria, orcamento) : undefined;
        if (resto.includes("--json"))
          console.log(JSON.stringify({ arquivo, auditoria, resultadoOrcamento: resultado ?? null, aviso: AVISO }, null, 2));
        else process.stdout.write(relatorioAuditoria(arquivo, auditoria, resultado));
        return resultado && !resultado.aprovado ? 1 : 0;
      }
      case "historico": {
        const [arquivo] = posicionais(resto);
        if (!arquivo) {
          console.error("uso: ara720 historico <historico.json> [--orcamento orc.json] [--json]");
          return 2;
        }
        const historico = validarHistorico(JSON.parse(readFileSync(arquivo, "utf8")));
        const orcamento = lerOrcamento(opcao(resto, "--orcamento"));
        const analise = analisarHistorico(historico, orcamento);
        if (resto.includes("--json")) {
          console.log(JSON.stringify({ arquivo, analise, aviso: AVISO }, null, 2));
        } else {
          const sinal = (v: number) => (v > 0 ? `+${v}` : `${v}`);
          const linhas = [
            `Histórico de ${arquivo}: ${analise.totalCommits} commits (${analise.primeiro} → ${analise.ultimo})`,
            `  tendência ${analise.tendencia} · delta média ${sinal(analise.delta.media)} · ` +
              `performance ${sinal(analise.delta.performance)} · acessibilidade ${sinal(analise.delta.acessibilidade)} · ` +
              `boas práticas ${sinal(analise.delta.boasPraticas)} · SEO ${sinal(analise.delta.seo)}`,
            `  melhor ${analise.melhorCommit.commit} (média ${analise.melhorCommit.notaMedia}) · ` +
              `pior ${analise.piorCommit.commit} (média ${analise.piorCommit.notaMedia})`,
          ];
          for (const c of analise.porCommit)
            linhas.push(
              `  ${c.aprovado === null ? "·" : c.aprovado ? "🟢" : "🔴"} ${c.commit} média ${c.notaMedia}` +
                (c.violacoes === null ? "" : ` · violações ${c.violacoes}`) +
                (c.mensagem ? ` · ${c.mensagem}` : ""),
            );
          for (const r of analise.regressoes)
            linhas.push(`  ⚠ regressão em ${r.commit}: média caiu ${r.quedaMedia} pontos`);
          process.stdout.write(linhas.join("\n") + "\n");
        }
        return analise.commitsReprovados ? 1 : 0;
      }
      case "grafico": {
        const [arquivo] = posicionais(resto);
        const caminhoHistorico = opcao(resto, "--historico");
        const demo = executarDemo();
        const historico = caminhoHistorico
          ? validarHistorico(JSON.parse(readFileSync(caminhoHistorico, "utf8")))
          : demo.historico;
        const orcamento = lerOrcamento(opcao(resto, "--orcamento")) ??
          (caminhoHistorico ? undefined : demo.orcamento);
        const svg = gerarGrafico(historico, orcamento);
        if (arquivo) {
          writeFileSync(arquivo, svg);
          console.log(`gráfico gravado em ${arquivo} (${Buffer.byteLength(svg)} bytes)`);
        } else process.stdout.write(svg);
        return 0;
      }
      case "serve": {
        const portaTexto = opcao(resto, "--porta");
        const porta = portaTexto === undefined ? PORTA_PADRAO : Number(portaTexto);
        if (!Number.isInteger(porta) || porta < 0 || porta > 65535) {
          console.error(`porta inválida: ${portaTexto}`);
          return 2;
        }
        servir(porta);
        return 0;
      }
      default:
        console.error(`comando desconhecido: ${comando}\n`);
        process.stderr.write(AJUDA);
        return 2;
    }
  } catch (e) {
    if (e instanceof ErroOrcamento || e instanceof ErroHistorico) {
      console.error(`erro: ${e.message}`);
      return 2;
    }
    if (e instanceof SyntaxError) {
      console.error(`erro: JSON inválido (${e.message})`);
      return 2;
    }
    if ((e as NodeJS.ErrnoException)?.code === "ENOENT") {
      console.error(`erro: arquivo não encontrado: ${(e as NodeJS.ErrnoException).path}`);
      return 2;
    }
    throw e;
  }
}

const executadoDireto =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;
if (executadoDireto) {
  process.exitCode = executarCli(process.argv.slice(2));
}
