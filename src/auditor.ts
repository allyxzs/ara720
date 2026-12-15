// auditor.ts — núcleo do ARA 720 Lighthouse CI.
//
// IMPORTANTE, com honestidade: isto NÃO é o Lighthouse do Google e não
// roda Chrome nem acessa a rede. É um auditor local e determinístico do
// documento HTML: conta bytes, scripts, estilos, imagens, recursos
// bloqueantes e problemas de marcação, e converte essas contagens em
// notas 0–100 por heurísticas fixas e documentadas (ver pontuar()).
// Serve como portão de orçamento a cada commit — rápido, offline e
// reproduzível byte a byte —, não como substituto de uma medição real
// de navegador.

export interface Metricas {
  bytesHtml: number;
  linhas: number;
  elementos: number;
  scripts: number;
  scriptsExternos: number;
  scriptsInline: number;
  bytesScriptInline: number;
  estilos: number;
  estilosInline: number;
  bytesEstiloInline: number;
  bytesInline: number;
  imagens: number;
  imagensSemAlt: number;
  imagensSemDimensoes: number;
  links: number;
  linksExternos: number;
  linksSemTexto: number;
  botoesSemRotulo: number;
  recursosBloqueantesHead: number;
  manipuladoresInline: number;
  linksJavascript: number;
  blankSemNoopener: number;
  recursosHttp: number;
  tagsObsoletas: number;
  temDoctype: boolean;
  temCharset: boolean;
  temViewport: boolean;
  lang: string | null;
  titulo: string | null;
  comprimentoTitulo: number;
  temMetaDescricao: boolean;
  comprimentoMetaDescricao: number;
  titulos: Record<string, number>;
  h1: number;
  saltosTitulos: number;
}

export interface Notas {
  performance: number;
  acessibilidade: number;
  boasPraticas: number;
  seo: number;
}

export interface Achado {
  categoria: keyof Notas;
  severidade: "alta" | "media" | "baixa";
  mensagem: string;
}

export interface Auditoria {
  metricas: Metricas;
  notas: Notas;
  notaMedia: number;
  achados: Achado[];
}

function contar(re: RegExp, texto: string): number {
  const m = texto.match(re);
  return m ? m.length : 0;
}

function bytes(texto: string): number {
  return Buffer.byteLength(texto, "utf8");
}

function atributo(tag: string, nome: string): string | null {
  const re = new RegExp(
    `\\b${nome}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`,
    "i",
  );
  const m = tag.match(re);
  if (!m) return null;
  return m[1] ?? m[2] ?? m[3] ?? "";
}

function temAtributo(tag: string, nome: string): boolean {
  return new RegExp(`\\b${nome}(\\s*=|\\s|>|/)`, "i").test(tag);
}

function textoLimpo(fragmento: string): string {
  return fragmento
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Audita o documento HTML (string) e devolve métricas, notas e achados.
// Determinístico: mesma entrada, mesma saída, sem relógio nem rede.
export function auditarHtml(html: string): Auditoria {
  const minusculo = html.toLowerCase();
  const cabecaFim = minusculo.indexOf("</head>");
  const cabeca = cabecaFim >= 0 ? html.slice(0, cabecaFim) : "";

  const tagsScript = html.match(/<script\b[^>]*>/gi) ?? [];
  const scriptsExternos = tagsScript.filter((t) => atributo(t, "src")).length;
  const blocosScript = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)];
  const bytesScriptInline = blocosScript
    .filter((b) => !atributo(b[0].slice(0, b[0].indexOf(">") + 1), "src"))
    .reduce((soma, b) => soma + bytes(b[1]), 0);

  const tagsLink = html.match(/<link\b[^>]*>/gi) ?? [];
  const estilos = tagsLink.filter((t) =>
    (atributo(t, "rel") ?? "").toLowerCase().includes("stylesheet"),
  ).length;
  const blocosEstilo = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)];
  const bytesEstiloInline = blocosEstilo.reduce((soma, b) => soma + bytes(b[1]), 0);

  const tagsImg = html.match(/<img\b[^>]*>/gi) ?? [];
  const imagensSemAlt = tagsImg.filter((t) => {
    const alt = atributo(t, "alt");
    return alt === null || alt.trim() === "";
  }).length;
  const imagensSemDimensoes = tagsImg.filter(
    (t) => !temAtributo(t, "width") || !temAtributo(t, "height"),
  ).length;

  const ancoras = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)];
  const links = ancoras.filter((a) => atributo(a[1], "href") !== null).length;
  const linksExternos = ancoras.filter((a) =>
    /^https?:\/\//i.test(atributo(a[1], "href") ?? ""),
  ).length;
  const linksSemTexto = ancoras.filter(
    (a) =>
      atributo(a[1], "href") !== null &&
      textoLimpo(a[2]) === "" &&
      !(atributo(a[1], "aria-label") ?? "").trim() &&
      !/<img\b[^>]*\balt\s*=\s*"[^"]+"/i.test(a[2]),
  ).length;
  const linksJavascript = ancoras.filter((a) =>
    /^\s*javascript:/i.test(atributo(a[1], "href") ?? ""),
  ).length;
  const blankSemNoopener = ancoras.filter(
    (a) =>
      (atributo(a[1], "target") ?? "").toLowerCase() === "_blank" &&
      !(atributo(a[1], "rel") ?? "").toLowerCase().includes("noopener"),
  ).length;

  const botoes = [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button\s*>/gi)];
  const botoesSemRotulo = botoes.filter(
    (b) =>
      textoLimpo(b[2]) === "" && !(atributo(b[1], "aria-label") ?? "").trim(),
  ).length;

  // Bloqueantes no <head>: script externo sem async/defer/type=module e
  // folha de estilo externa — o navegador espera por eles para pintar.
  const scriptsCabeca = cabeca.match(/<script\b[^>]*>/gi) ?? [];
  const scriptsBloqueantes = scriptsCabeca.filter(
    (t) =>
      atributo(t, "src") &&
      !temAtributo(t, "async") &&
      !temAtributo(t, "defer") &&
      (atributo(t, "type") ?? "").toLowerCase() !== "module",
  ).length;
  const estilosCabeca = (cabeca.match(/<link\b[^>]*>/gi) ?? []).filter((t) =>
    (atributo(t, "rel") ?? "").toLowerCase().includes("stylesheet"),
  ).length;

  const tagHtml = html.match(/<html\b[^>]*>/i)?.[0] ?? "";
  const tituloBruto = html.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1];
  const titulo = tituloBruto !== undefined ? textoLimpo(tituloBruto) : null;
  const metas = html.match(/<meta\b[^>]*>/gi) ?? [];
  const metaDescricao = metas.find(
    (t) => (atributo(t, "name") ?? "").toLowerCase() === "description",
  );
  const descricao = metaDescricao ? (atributo(metaDescricao, "content") ?? "") : "";

  const titulos: Record<string, number> = {};
  const niveis: number[] = [];
  for (const m of html.matchAll(/<h([1-6])\b[^>]*>/gi)) {
    const nivel = Number(m[1]);
    niveis.push(nivel);
    titulos[`h${nivel}`] = (titulos[`h${nivel}`] ?? 0) + 1;
  }
  let saltosTitulos = 0;
  for (let i = 1; i < niveis.length; i++) {
    if (niveis[i] > niveis[i - 1] + 1) saltosTitulos++;
  }

  const metricas: Metricas = {
    bytesHtml: bytes(html),
    linhas: html === "" ? 0 : html.split("\n").length,
    elementos: contar(/<[a-z][a-z0-9-]*(\s[^>]*)?>/gi, html),
    scripts: tagsScript.length,
    scriptsExternos,
    scriptsInline: tagsScript.length - scriptsExternos,
    bytesScriptInline,
    estilos,
    estilosInline: blocosEstilo.length,
    bytesEstiloInline,
    bytesInline: bytesScriptInline + bytesEstiloInline,
    imagens: tagsImg.length,
    imagensSemAlt,
    imagensSemDimensoes,
    links,
    linksExternos,
    linksSemTexto,
    botoesSemRotulo,
    recursosBloqueantesHead: scriptsBloqueantes + estilosCabeca,
    manipuladoresInline: contar(/\son(click|load|submit|mouseover|change|input|keydown)\s*=/gi, html),
    linksJavascript,
    blankSemNoopener,
    recursosHttp: contar(/\b(?:src|href)\s*=\s*"http:\/\//gi, html),
    tagsObsoletas: contar(/<(center|font|marquee|blink|frame|frameset)\b/gi, html),
    temDoctype: /^\s*<!doctype\s+html/i.test(html),
    temCharset: metas.some((t) => temAtributo(t, "charset")),
    temViewport: metas.some(
      (t) => (atributo(t, "name") ?? "").toLowerCase() === "viewport",
    ),
    lang: atributo(tagHtml, "lang"),
    titulo,
    comprimentoTitulo: titulo?.length ?? 0,
    temMetaDescricao: descricao.trim() !== "",
    comprimentoMetaDescricao: descricao.trim().length,
    titulos,
    h1: titulos["h1"] ?? 0,
    saltosTitulos,
  };

  const notas = pontuar(metricas);
  const notaMedia =
    Math.round(
      ((notas.performance + notas.acessibilidade + notas.boasPraticas + notas.seo) / 4) * 10,
    ) / 10;
  return { metricas, notas, notaMedia, achados: levantarAchados(metricas) };
}

function limitar(valor: number): number {
  return Math.max(0, Math.min(100, Math.round(valor)));
}

// Heurísticas fixas (documentadas no README): cada categoria parte de
// 100 e perde pontos por problema encontrado, com tetos por item para
// um único defeito repetido não zerar a nota sozinho.
export function pontuar(m: Metricas): Notas {
  let performance = 100;
  if (m.bytesHtml > 200_000) performance -= 30;
  else if (m.bytesHtml > 100_000) performance -= 20;
  else if (m.bytesHtml > 50_000) performance -= 12;
  else if (m.bytesHtml > 20_000) performance -= 6;
  performance -= Math.min(20, Math.max(0, m.scriptsExternos - 2) * 4);
  performance -= Math.min(12, Math.max(0, m.estilos - 2) * 4);
  if (m.bytesInline > 20_000) performance -= 20;
  else if (m.bytesInline > 10_000) performance -= 12;
  else if (m.bytesInline > 4_000) performance -= 6;
  else if (m.bytesInline > 1_000) performance -= 3;
  performance -= Math.min(24, m.recursosBloqueantesHead * 6);
  if (m.imagens > 20) performance -= 10;
  else if (m.imagens > 10) performance -= 6;
  else if (m.imagens > 5) performance -= 3;
  performance -= Math.min(8, m.imagensSemDimensoes * 2);

  let acessibilidade = 100;
  acessibilidade -= Math.min(32, m.imagensSemAlt * 8);
  if (!m.lang) acessibilidade -= 15;
  if (!m.temViewport) acessibilidade -= 10;
  if (!m.titulo) acessibilidade -= 15;
  if (m.h1 !== 1) acessibilidade -= 10;
  acessibilidade -= Math.min(15, m.saltosTitulos * 5);
  acessibilidade -= Math.min(15, m.linksSemTexto * 5);
  acessibilidade -= Math.min(15, m.botoesSemRotulo * 5);

  let boasPraticas = 100;
  if (!m.temDoctype) boasPraticas -= 10;
  if (!m.temCharset) boasPraticas -= 10;
  boasPraticas -= Math.min(16, m.manipuladoresInline * 4);
  boasPraticas -= Math.min(16, m.linksJavascript * 8);
  boasPraticas -= Math.min(12, m.blankSemNoopener * 4);
  boasPraticas -= Math.min(18, m.recursosHttp * 6);
  boasPraticas -= Math.min(15, m.tagsObsoletas * 5);

  let seo = 100;
  if (!m.titulo) seo -= 25;
  else if (m.comprimentoTitulo < 10 || m.comprimentoTitulo > 60) seo -= 10;
  if (!m.temMetaDescricao) seo -= 20;
  else if (m.comprimentoMetaDescricao < 50 || m.comprimentoMetaDescricao > 160)
    seo -= 8;
  if (!m.lang) seo -= 10;
  if (m.h1 !== 1) seo -= 15;
  if (m.imagens > 0 && m.imagensSemAlt > 0)
    seo -= Math.round((m.imagensSemAlt / m.imagens) * 10);
  seo -= Math.min(10, m.linksSemTexto * 5);
  if (!m.temViewport) seo -= 5;

  return {
    performance: limitar(performance),
    acessibilidade: limitar(acessibilidade),
    boasPraticas: limitar(boasPraticas),
    seo: limitar(seo),
  };
}

function levantarAchados(m: Metricas): Achado[] {
  const achados: Achado[] = [];
  const add = (categoria: keyof Notas, severidade: Achado["severidade"], mensagem: string) =>
    achados.push({ categoria, severidade, mensagem });

  if (m.recursosBloqueantesHead > 0)
    add("performance", m.recursosBloqueantesHead > 2 ? "alta" : "media",
      `${m.recursosBloqueantesHead} recurso(s) bloqueante(s) no <head> (script sem defer/async ou CSS externo)`);
  if (m.bytesHtml > 50_000)
    add("performance", "media", `documento pesado: ${m.bytesHtml} bytes de HTML`);
  if (m.bytesInline > 4_000)
    add("performance", "media", `${m.bytesInline} bytes de script/estilo inline`);
  if (m.scriptsExternos > 2)
    add("performance", "baixa", `${m.scriptsExternos} scripts externos para baixar`);
  if (m.imagensSemDimensoes > 0)
    add("performance", "baixa",
      `${m.imagensSemDimensoes} imagem(ns) sem width/height (risco de layout shift)`);

  if (m.imagensSemAlt > 0)
    add("acessibilidade", "alta", `${m.imagensSemAlt} imagem(ns) sem texto alternativo (alt)`);
  if (!m.lang) add("acessibilidade", "alta", "<html> sem atributo lang");
  if (!m.temViewport) add("acessibilidade", "media", "sem <meta name=\"viewport\">");
  if (m.h1 !== 1)
    add("acessibilidade", "media", `esperado exatamente um <h1>, encontrados ${m.h1}`);
  if (m.saltosTitulos > 0)
    add("acessibilidade", "media", `${m.saltosTitulos} salto(s) na hierarquia de títulos (ex.: h2 → h4)`);
  if (m.linksSemTexto > 0)
    add("acessibilidade", "media", `${m.linksSemTexto} link(s) sem texto nem aria-label`);
  if (m.botoesSemRotulo > 0)
    add("acessibilidade", "media", `${m.botoesSemRotulo} botão(ões) sem rótulo`);

  if (!m.temDoctype) add("boasPraticas", "media", "sem <!DOCTYPE html>");
  if (!m.temCharset) add("boasPraticas", "media", "sem declaração de charset");
  if (m.manipuladoresInline > 0)
    add("boasPraticas", "baixa", `${m.manipuladoresInline} manipulador(es) inline (onclick e afins)`);
  if (m.linksJavascript > 0)
    add("boasPraticas", "media", `${m.linksJavascript} link(s) javascript:`);
  if (m.blankSemNoopener > 0)
    add("boasPraticas", "baixa", `${m.blankSemNoopener} link(s) target="_blank" sem rel="noopener"`);
  if (m.recursosHttp > 0)
    add("boasPraticas", "alta", `${m.recursosHttp} recurso(s) via http:// (conteúdo misto)`);
  if (m.tagsObsoletas > 0)
    add("boasPraticas", "baixa", `${m.tagsObsoletas} tag(s) obsoleta(s) (center, font, marquee…)`);

  if (!m.titulo) add("seo", "alta", "sem <title>");
  else if (m.comprimentoTitulo < 10 || m.comprimentoTitulo > 60)
    add("seo", "baixa", `título com ${m.comprimentoTitulo} caracteres (ideal: 10–60)`);
  if (!m.temMetaDescricao) add("seo", "alta", "sem meta description");
  else if (m.comprimentoMetaDescricao < 50 || m.comprimentoMetaDescricao > 160)
    add("seo", "baixa",
      `meta description com ${m.comprimentoMetaDescricao} caracteres (ideal: 50–160)`);

  return achados;
}

// ---------------------------------------------------------------------
// Orçamentos (budgets): limites por métrica, bandeira verde/vermelha.

export type Orcamento = Record<string, number>;

export interface ItemOrcamento {
  metrica: string;
  tipo: "maximo" | "minimo";
  limite: number;
  valor: number;
  passou: boolean;
  bandeira: "verde" | "vermelha";
}

export interface ResultadoOrcamento {
  aprovado: boolean;
  itens: ItemOrcamento[];
  violacoes: number;
}

// Métricas de teto (valor <= limite) e de piso (valor >= limite).
const TETOS = [
  "bytesHtml", "scripts", "scriptsExternos", "estilos", "imagens",
  "imagensSemAlt", "recursosBloqueantesHead", "bytesInline",
  "bytesScriptInline", "bytesEstiloInline", "links", "linksSemTexto",
] as const;
const PISOS: Record<string, keyof Notas | "media"> = {
  notaPerformanceMinima: "performance",
  notaAcessibilidadeMinima: "acessibilidade",
  notaBoasPraticasMinima: "boasPraticas",
  notaSeoMinima: "seo",
  notaMediaMinima: "media",
};

export const METRICAS_ORCAMENTO: string[] = [...TETOS, ...Object.keys(PISOS)];

export class ErroOrcamento extends Error {}

export function validarOrcamento(bruto: unknown): Orcamento {
  if (typeof bruto !== "object" || bruto === null || Array.isArray(bruto))
    throw new ErroOrcamento("orçamento deve ser um objeto JSON {metrica: limite}");
  const orcamento: Orcamento = {};
  for (const [chave, valor] of Object.entries(bruto as Record<string, unknown>)) {
    if (!METRICAS_ORCAMENTO.includes(chave))
      throw new ErroOrcamento(
        `métrica desconhecida no orçamento: "${chave}" (válidas: ${METRICAS_ORCAMENTO.join(", ")})`,
      );
    if (typeof valor !== "number" || !Number.isFinite(valor) || valor < 0)
      throw new ErroOrcamento(`limite de "${chave}" deve ser um número >= 0`);
    orcamento[chave] = valor;
  }
  if (Object.keys(orcamento).length === 0)
    throw new ErroOrcamento("orçamento vazio: defina ao menos um limite");
  return orcamento;
}

// Avalia métricas + notas contra o orçamento. Aceita tanto a auditoria
// completa quanto um registro de histórico (métricas parciais): métrica
// ausente no registro conta como violação (não dá para provar que passa).
export function avaliarOrcamento(
  metricas: Partial<Record<string, number>>,
  notas: Notas,
  orcamento: Orcamento,
): ResultadoOrcamento {
  const media =
    Math.round(
      ((notas.performance + notas.acessibilidade + notas.boasPraticas + notas.seo) / 4) * 10,
    ) / 10;
  const itens: ItemOrcamento[] = [];
  for (const [metrica, limite] of Object.entries(orcamento)) {
    const piso = PISOS[metrica];
    if (piso) {
      const valor = piso === "media" ? media : notas[piso];
      const passou = valor >= limite;
      itens.push({ metrica, tipo: "minimo", limite, valor, passou,
        bandeira: passou ? "verde" : "vermelha" });
    } else {
      const valor = metricas[metrica];
      const passou = valor !== undefined && valor <= limite;
      itens.push({ metrica, tipo: "maximo", limite, valor: valor ?? -1, passou,
        bandeira: passou ? "verde" : "vermelha" });
    }
  }
  const violacoes = itens.filter((i) => !i.passou).length;
  return { aprovado: violacoes === 0, itens, violacoes };
}

export function avaliarAuditoria(
  auditoria: Auditoria,
  orcamento: Orcamento,
): ResultadoOrcamento {
  return avaliarOrcamento(
    auditoria.metricas as unknown as Record<string, number>,
    auditoria.notas,
    orcamento,
  );
}

// ---------------------------------------------------------------------
// Histórico por commit: tendência, melhor/pior, violações por commit.

export interface RegistroCommit {
  commit: string;
  mensagem?: string;
  notas: Notas;
  metricas: Record<string, number>;
}

export interface AnaliseHistorico {
  totalCommits: number;
  primeiro: string;
  ultimo: string;
  delta: Notas & { media: number };
  tendencia: "melhorando" | "piorando" | "estavel";
  melhorCommit: { commit: string; notaMedia: number };
  piorCommit: { commit: string; notaMedia: number };
  regressoes: { commit: string; quedaMedia: number }[];
  porCommit: {
    commit: string;
    mensagem: string;
    notaMedia: number;
    violacoes: number | null;
    aprovado: boolean | null;
  }[];
  commitsAprovados: number | null;
  commitsReprovados: number | null;
}

export class ErroHistorico extends Error {}

function notaMediaDe(notas: Notas): number {
  return (
    Math.round(
      ((notas.performance + notas.acessibilidade + notas.boasPraticas + notas.seo) / 4) * 10,
    ) / 10
  );
}

export function validarHistorico(bruto: unknown): RegistroCommit[] {
  if (!Array.isArray(bruto) || bruto.length === 0)
    throw new ErroHistorico("histórico deve ser uma lista JSON não vazia de commits");
  return bruto.map((item, i) => {
    const r = item as Record<string, unknown>;
    if (typeof r?.commit !== "string" || r.commit === "")
      throw new ErroHistorico(`registro ${i}: campo "commit" (texto) é obrigatório`);
    const notas = r.notas as Record<string, unknown> | undefined;
    const categorias = ["performance", "acessibilidade", "boasPraticas", "seo"] as const;
    for (const c of categorias) {
      const v = notas?.[c];
      if (typeof v !== "number" || v < 0 || v > 100)
        throw new ErroHistorico(`registro ${i} (${r.commit}): notas.${c} deve ser número 0–100`);
    }
    const metricas: Record<string, number> = {};
    if (r.metricas !== undefined) {
      if (typeof r.metricas !== "object" || r.metricas === null)
        throw new ErroHistorico(`registro ${i} (${r.commit}): "metricas" deve ser objeto`);
      for (const [k, v] of Object.entries(r.metricas as Record<string, unknown>)) {
        if (typeof v !== "number")
          throw new ErroHistorico(`registro ${i} (${r.commit}): metricas.${k} deve ser número`);
        metricas[k] = v;
      }
    }
    return {
      commit: r.commit,
      mensagem: typeof r.mensagem === "string" ? r.mensagem : undefined,
      notas: {
        performance: notas!.performance as number,
        acessibilidade: notas!.acessibilidade as number,
        boasPraticas: notas!.boasPraticas as number,
        seo: notas!.seo as number,
      },
      metricas,
    };
  });
}

export function analisarHistorico(
  historico: RegistroCommit[],
  orcamento?: Orcamento,
): AnaliseHistorico {
  const medias = historico.map((r) => notaMediaDe(r.notas));
  const primeiro = historico[0];
  const ultimo = historico[historico.length - 1];
  const deltaMedia = Math.round((medias[medias.length - 1] - medias[0]) * 10) / 10;

  let idxMelhor = 0;
  let idxPior = 0;
  medias.forEach((m, i) => {
    if (m > medias[idxMelhor]) idxMelhor = i;
    if (m < medias[idxPior]) idxPior = i;
  });

  const regressoes: { commit: string; quedaMedia: number }[] = [];
  for (let i = 1; i < historico.length; i++) {
    const queda = Math.round((medias[i - 1] - medias[i]) * 10) / 10;
    if (queda >= 5) regressoes.push({ commit: historico[i].commit, quedaMedia: queda });
  }

  const porCommit = historico.map((r, i) => {
    if (!orcamento)
      return { commit: r.commit, mensagem: r.mensagem ?? "", notaMedia: medias[i],
        violacoes: null, aprovado: null };
    const resultado = avaliarOrcamento(r.metricas, r.notas, orcamento);
    return { commit: r.commit, mensagem: r.mensagem ?? "", notaMedia: medias[i],
      violacoes: resultado.violacoes, aprovado: resultado.aprovado };
  });

  return {
    totalCommits: historico.length,
    primeiro: primeiro.commit,
    ultimo: ultimo.commit,
    delta: {
      performance: ultimo.notas.performance - primeiro.notas.performance,
      acessibilidade: ultimo.notas.acessibilidade - primeiro.notas.acessibilidade,
      boasPraticas: ultimo.notas.boasPraticas - primeiro.notas.boasPraticas,
      seo: ultimo.notas.seo - primeiro.notas.seo,
      media: deltaMedia,
    },
    tendencia: deltaMedia >= 2 ? "melhorando" : deltaMedia <= -2 ? "piorando" : "estavel",
    melhorCommit: { commit: historico[idxMelhor].commit, notaMedia: medias[idxMelhor] },
    piorCommit: { commit: historico[idxPior].commit, notaMedia: medias[idxPior] },
    regressoes,
    porCommit,
    commitsAprovados: orcamento ? porCommit.filter((c) => c.aprovado).length : null,
    commitsReprovados: orcamento ? porCommit.filter((c) => !c.aprovado).length : null,
  };
}
