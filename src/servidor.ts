// servidor.ts — HTTP local do ARA 720, só em 127.0.0.1:7200.
// Rotas: GET / (painel de corrida), GET /api/health, GET /api/demo e
// POST /api/auditar {"html": "...", "orcamento": {...}}. Nada sai da
// máquina: a auditoria é local e determinística (sem Chrome/rede).

import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import {
  auditarHtml,
  avaliarAuditoria,
  validarOrcamento,
  ErroOrcamento,
} from "./auditor.ts";
import { executarDemo, AVISO } from "./demo.ts";
import { paginaHtml } from "./pagina.ts";

export const PORTA_PADRAO = 7200;
export const VERSAO = "1.0.0";
const LIMITE_CORPO = 1024 * 1024;

function responderJson(res: ServerResponse, status: number, dados: unknown): void {
  const corpo = JSON.stringify(dados);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(corpo),
    "cache-control": "no-store",
  });
  res.end(corpo);
}

function erroJson(res: ServerResponse, status: number, mensagem: string): void {
  responderJson(res, status, { erro: mensagem });
}

function lerCorpo(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const partes: Buffer[] = [];
    let total = 0;
    req.on("data", (parte: Buffer) => {
      total += parte.length;
      if (total > LIMITE_CORPO) {
        reject(new Error("corpo maior que 1 MiB"));
        req.destroy();
        return;
      }
      partes.push(parte);
    });
    req.on("end", () => resolve(Buffer.concat(partes).toString("utf8")));
    req.on("error", reject);
  });
}

async function tratarAuditar(req: IncomingMessage, res: ServerResponse): Promise<void> {
  let bruto: unknown;
  try {
    bruto = JSON.parse(await lerCorpo(req));
  } catch (e) {
    const mensagem = e instanceof Error ? e.message : "JSON inválido";
    erroJson(res, mensagem.includes("1 MiB") ? 413 : 400,
      mensagem.includes("1 MiB") ? mensagem : "corpo deve ser JSON válido");
    return;
  }
  const dados = bruto as Record<string, unknown>;
  if (typeof dados?.html !== "string" || dados.html.trim() === "") {
    erroJson(res, 400, 'campo "html" (texto não vazio) é obrigatório');
    return;
  }
  const auditoria = auditarHtml(dados.html);
  let resultadoOrcamento = null;
  if (dados.orcamento !== undefined && dados.orcamento !== null) {
    try {
      resultadoOrcamento = avaliarAuditoria(
        auditoria,
        validarOrcamento(dados.orcamento),
      );
    } catch (e) {
      if (e instanceof ErroOrcamento) {
        erroJson(res, 400, e.message);
        return;
      }
      throw e;
    }
  }
  responderJson(res, 200, { auditoria, resultadoOrcamento, aviso: AVISO });
}

export function criarServidor(): Server {
  return createServer((req, res) => {
    const caminho = new URL(req.url ?? "/", "http://127.0.0.1").pathname;
    const metodo = req.method ?? "GET";
    void (async () => {
      try {
        if (caminho === "/") {
          if (metodo !== "GET") return erroJson(res, 405, "método não permitido");
          const corpo = paginaHtml();
          res.writeHead(200, {
            "content-type": "text/html; charset=utf-8",
            "content-length": Buffer.byteLength(corpo),
            "cache-control": "no-store",
          });
          res.end(corpo);
        } else if (caminho === "/api/health") {
          if (metodo !== "GET") return erroJson(res, 405, "método não permitido");
          responderJson(res, 200, {
            ok: true,
            servico: "ara720-lighthouse-ci",
            versao: VERSAO,
            aviso: AVISO,
          });
        } else if (caminho === "/api/demo") {
          if (metodo !== "GET") return erroJson(res, 405, "método não permitido");
          responderJson(res, 200, executarDemo());
        } else if (caminho === "/api/auditar") {
          if (metodo !== "POST") return erroJson(res, 405, "use POST /api/auditar");
          await tratarAuditar(req, res);
        } else {
          erroJson(res, 404, `rota desconhecida: ${caminho}`);
        }
      } catch (e) {
        erroJson(res, 500, e instanceof Error ? e.message : "erro interno");
      }
    })();
  });
}

export function servir(porta: number = PORTA_PADRAO): Server {
  const servidor = criarServidor();
  servidor.listen(porta, "127.0.0.1", () => {
    console.log(`ARA 720 · Lighthouse CI em http://127.0.0.1:${porta}/ (Ctrl+C para parar)`);
  });
  return servidor;
}
