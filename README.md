# ARA 720 · Lighthouse CI

![Demonstração do painel de corrida do ARA 720](assets/demo.gif)

<img src="assets/logo.svg" alt="Logo do ARA 720: cronômetro com bandeira quadriculada" width="96">

**Performance a cada commit, bandeira verde ou não sai do box.**

O ARA 720 audita o HTML das suas páginas, dá notas de 0 a 100 em
performance, acessibilidade, boas práticas e SEO, confere orçamentos
(budgets) com bandeira verde/vermelha por item e acompanha a tendência
das notas commit a commit — tudo local, determinístico e sem
dependências, em TypeScript rodando direto no Node 22+ (type stripping
nativo, sem build).

> **Ressalva honesta:** apesar do nome da família, isto **não é o
> Lighthouse do Google** e **não roda Chrome nem acessa a rede**. É um
> auditor local e determinístico do documento HTML: ele conta bytes,
> scripts, estilos, imagens e problemas de marcação e converte essas
> contagens em notas por heurísticas fixas e documentadas. É um portão
> de orçamento rápido e reproduzível para o CI — não uma medição real
> de navegador (não mede LCP, CLS, tempo de CPU etc.).

## O que ele faz

- **Auditor de HTML local** — métricas do documento: bytes e linhas,
  nº de elementos, scripts (externos/inline e bytes inline), estilos
  (externos/inline e bytes inline), imagens (sem `alt`, sem
  `width`/`height`), links (externos, sem texto, `javascript:`,
  `target="_blank"` sem `rel="noopener"`), recursos bloqueantes no
  `<head>` (script sem `async`/`defer`/`type=module` e CSS externo),
  manipuladores inline (`onclick`…), recursos `http://`, tags
  obsoletas, `<!DOCTYPE html>`, charset, viewport, `lang`, título,
  meta description e hierarquia de títulos (`h1` único, saltos).
- **Notas 0–100 por categoria** — cada categoria parte de 100 e perde
  pontos por problema, com tetos por item (ver "Heurísticas" abaixo).
  Acompanham achados legíveis com severidade.
- **Orçamentos (budgets) em JSON** — limites de teto
  (`bytesHtml`, `scripts`, `scriptsExternos`, `estilos`, `imagens`,
  `imagensSemAlt`, `recursosBloqueantesHead`, `bytesInline`,
  `bytesScriptInline`, `bytesEstiloInline`, `links`, `linksSemTexto`)
  e de piso (`notaPerformanceMinima`, `notaAcessibilidadeMinima`,
  `notaBoasPraticasMinima`, `notaSeoMinima`, `notaMediaMinima`).
  Cada item ganha bandeira 🟢/🔴; se algo estoura, a CLI sai com
  **exit code 1** — é só plugar no CI.
- **Histórico por commit** — série `[{commit, mensagem, notas,
  metricas}]` com tendência (melhorando/piorando/estável), delta
  primeiro→último por categoria, melhor e pior commit, regressões
  (queda de média ≥ 5 pontos) e violações de orçamento por commit.
- **Painel de corrida na web** — pista escura com raias por categoria
  e o marcador na posição da nota, cronômetros circulares com
  ponteiro, bandeiras verde/vermelha por item do orçamento, tabela de
  voltas (commits) e uma caixa para colar HTML e auditar na hora.
- **Gráfico SVG** das notas por commit, com a linha tracejada do
  orçamento, gerado pelo próprio código e determinístico byte a byte.

## Demonstração

`./bin/ara720 demo` audita [`exemplo/pagina.html`](exemplo/pagina.html)
contra [`exemplo/orcamento.json`](exemplo/orcamento.json) e analisa o
histórico de 6 commits de [`exemplo/historico.json`](exemplo/historico.json)
— offline e com os mesmos valores em qualquer máquina:

```text
ARA 720 · Lighthouse CI — painel de corrida
(estimativa local determinística do HTML — não é o Lighthouse do Google, não roda Chrome nem rede)

Página auditada: exemplo/pagina.html — 1646 bytes, 28 elementos
  scripts 2 (1 externos, 139 bytes inline) · estilos 1 (+103 bytes inline) · imagens 2 (0 sem alt) · links 2
  bloqueantes no <head>: 1 · lang=pt-BR · viewport=sim · h1=1 · saltos de título=0

Cronômetros (notas 0–100):
  performance    94
  acessibilidade 100
  boas práticas  100
  SEO            100
  média          98.5

Orçamento (exemplo/orcamento.json): APROVADO — bandeira verde
  🟢 bytesHtml: 1646 <= 60000
  🟢 bytesInline: 242 <= 8192
  ...
  🟢 notaPerformanceMinima: 94 >= 85
  ...

Histórico: 6 commits (a1b2c3d → f607182), tendência melhorando
  delta média +29.2 · performance +32 · acessibilidade +29 · SEO +34
  melhor commit f607182 (média 98.5) · pior a1b2c3d (média 69.3)
  orçamento por commit: 1 aprovado(s), 5 reprovado(s)
  🔴 a1b2c3d média 69.3 · violações 11 · página inicial pesada
  🔴 b2c3d4e média 76.5 · violações 9 · remove scripts duplicados
  🔴 c3d4e5f média 84.3 · violações 8 · alt nas imagens principais
  🔴 d4e5f60 média 76.8 · violações 9 · regressão: banner novo sem otimizar
  🔴 e5f6071 média 91.5 · violações 1 · defer nos scripts e CSS enxuto
  🟢 f607182 média 98.5 · violações 0 · página enxuta da padaria
  ⚠ regressão em d4e5f60: média caiu 7.5 pontos
```

A performance fica em 94 (não 100) porque o CSS externo no `<head>` é
um recurso bloqueante: −6 pontos. É o único achado da página.

![Painel de corrida do ARA 720 com os dados da demonstração](assets/print.png)

![Gráfico das notas por commit com a linha do orçamento](assets/grafico.svg)

## Como rodar

Pré-requisito: Node 22.18+ (o TypeScript roda com type stripping
nativo). Zero dependências — não há `npm install`.

```sh
./bin/ara720 demo                                   # demonstração determinística
./bin/ara720 demo --json                            # a mesma demo em JSON
./bin/ara720 auditar exemplo/pagina.html            # audita um HTML local
./bin/ara720 auditar pagina.html --orcamento orc.json
                                                    # exit 1 se o orçamento estourar
./bin/ara720 historico exemplo/historico.json       # tendência por commit
./bin/ara720 historico historico.json --orcamento orc.json
                                                    # exit 1 se algum commit viola
./bin/ara720 grafico                                # SVG das notas por commit
./bin/ara720 grafico meu-grafico.svg                # grava em arquivo
./bin/ara720 serve                                  # painel em http://127.0.0.1:7200/
./bin/ara720 serve --porta 7200
./bin/ara720 --version
./bin/ara720 --help
```

Códigos de saída: `0` ok · `1` orçamento estourado · `2` uso ou
arquivo inválido (inclui métrica desconhecida no orçamento).

### Formato do orçamento

```json
{
  "bytesHtml": 60000,
  "imagensSemAlt": 0,
  "recursosBloqueantesHead": 2,
  "notaPerformanceMinima": 85,
  "notaAcessibilidadeMinima": 90
}
```

### Formato do histórico

```json
[
  {
    "commit": "f607182",
    "mensagem": "página enxuta da padaria",
    "notas": { "performance": 94, "acessibilidade": 100, "boasPraticas": 100, "seo": 100 },
    "metricas": { "bytesHtml": 1646, "scripts": 2, "imagensSemAlt": 0 }
  }
]
```

## Heurísticas das notas

Cada categoria parte de 100; os descontos têm teto por item para um
defeito repetido não zerar a nota sozinho.

| Categoria | Descontos principais |
|---|---|
| Performance | HTML > 20/50/100/200 KB (−6/−12/−20/−30); scripts externos além de 2 (−4 cada, teto −20); estilos além de 2 (−4 cada, teto −12); bytes inline > 1/4/10/20 KB (−3/−6/−12/−20); bloqueantes no `<head>` (−6 cada, teto −24); imagens > 5/10/20 (−3/−6/−10); imagem sem dimensões (−2 cada, teto −8) |
| Acessibilidade | imagem sem `alt` (−8 cada, teto −32); sem `lang` (−15); sem viewport (−10); sem título (−15); `h1` ≠ 1 (−10); salto de título (−5 cada, teto −15); link sem texto (−5 cada, teto −15); botão sem rótulo (−5 cada, teto −15) |
| Boas práticas | sem doctype (−10); sem charset (−10); manipulador inline (−4 cada, teto −16); link `javascript:` (−8 cada, teto −16); `_blank` sem `noopener` (−4 cada, teto −12); recurso `http://` (−6 cada, teto −18); tag obsoleta (−5 cada, teto −15) |
| SEO | sem título (−25) ou título fora de 10–60 caracteres (−10); sem meta description (−20) ou fora de 50–160 caracteres (−8); sem `lang` (−10); `h1` ≠ 1 (−15); imagens sem `alt` (proporção, até −10); link sem texto (−5 cada, teto −10); sem viewport (−5) |

## Interface web

`./bin/ara720 serve` sobe o **painel de corrida** em
`http://127.0.0.1:7200/` (só localhost): faixa quadriculada, pista com
uma raia por categoria e o marcador posicionado pela nota,
cronômetros circulares com ponteiro, bandeiras tremulando por item do
orçamento, tabela de voltas com os commits do histórico e a caixa do
box para colar qualquer HTML e auditar contra o mesmo orçamento. Sem
CDN, sem fonte externa — HTML/CSS/JS inline.

## API JSON

| Rota | Descrição |
|---|---|
| `GET /` | painel de corrida (HTML) |
| `GET /api/health` | `{"ok": true, "servico": "ara720-lighthouse-ci", "versao": "1.0.0", ...}` |
| `GET /api/demo` | página auditada + orçamento + histórico analisado |
| `POST /api/auditar` | corpo `{"html": "...", "orcamento": {...}}` → `{auditoria, resultadoOrcamento, aviso}` |

Erros em JSON com 400 (HTML ausente, orçamento inválido), 404 (rota
desconhecida), 405 (método errado) e 413 (corpo acima de 1 MiB).

```sh
curl -s -X POST http://127.0.0.1:7200/api/auditar \
  -H 'content-type: application/json' \
  -d '{"html": "<html><body><h1>Oi</h1><img src=\"/a.jpg\"></body></html>",
       "orcamento": {"imagensSemAlt": 0}}'
```

## Testes

```sh
node --test tests/*.test.ts   # ou: make test
make check                    # testes + gráfico byte a byte + demo + orçamento
make assets                   # regenera print.png/demo.gif (Python + PIL)
```

A suíte cobre o auditor (página boa, página ruim, bloqueantes,
determinismo), orçamentos (aprovação, violação por item, validação),
histórico/tendência/regressões, gráfico determinístico, CLI (exit
codes 0/1/2) e o servidor (`/api/health`, `/api/demo`,
`POST /api/auditar`, 400/404/405).

## Privacidade

Tudo roda na sua máquina: sem nuvem, sem telemetria, sem rede externa.
O servidor escuta só em `127.0.0.1:7200`, o HTML auditado nunca sai do
processo e nenhum arquivo é gravado além do que você pedir
explicitamente (`grafico arquivo.svg`).

## Estrutura

```text
bin/ara720            lançador sh
src/auditor.ts        núcleo: métricas, notas, orçamentos, histórico
src/demo.ts           demonstração determinística (exemplo/)
src/grafico.ts        SVG das notas por commit
src/pagina.ts         UI-objeto: painel de corrida
src/servidor.ts       HTTP local (127.0.0.1:7200)
src/main.ts           CLI
exemplo/              pagina.html, orcamento.json, historico.json
tests/                node --test
tools/make_assets.py  gera print.png e demo.gif com PIL
assets/               logo.svg, print.png, demo.gif, grafico.svg
```

## Licença

MIT — Copyright (c) 2026 allyxzs. Veja [LICENSE](LICENSE).
