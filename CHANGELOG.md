# Changelog

## 1.0.0 — 2026-12-15

- Lançamento do ARA 720 Lighthouse CI: performance a cada commit, em
  TypeScript (Node 22+, só stdlib, zero dependências).
- Auditor local e determinístico de HTML — com a ressalva honesta de
  que não é o Lighthouse do Google e não roda Chrome nem rede:
  métricas do documento (bytes, scripts/estilos/imagens/links, bytes
  inline, bloqueantes no `<head>`, imagens sem `alt`, viewport/lang/
  título/meta description, hierarquia de títulos) e notas 0–100 de
  performance, acessibilidade, boas práticas e SEO por heurísticas
  fixas documentadas.
- Orçamentos (budgets) em JSON com bandeira verde/vermelha por item e
  exit code 1 quando estouram — pronto para travar o CI.
- Histórico por commit com tendência, delta primeiro→último,
  melhor/pior commit, regressões e violações de orçamento por commit.
- Interface-objeto: painel de corrida com pista e raias por
  categoria, cronômetros circulares, bandeiras por orçamento e
  tabela de voltas (commits). Servidor só em `127.0.0.1:7200`.
- CLI com `demo` determinística offline (página de exemplo + histórico
  de 6 commits), `auditar`, `historico`, `grafico`, `serve`,
  `--version`/`--help`; API JSON com 200/400/404/405/413.
