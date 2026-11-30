# Grafana K6 Performance Testing

Testes de performance de API com **Grafana k6** contra o [JSONPlaceholder](https://jsonplaceholder.typicode.com/), executados automaticamente com **GitHub Actions**.

**Autor:** Gabriel Minatto

## GitHub Actions

[![K6 Performance Testing](https://github.com/minattinho/gabrielminattoguedin-prova04-k6-performance-testing/actions/workflows/node.js.yml/badge.svg)](https://github.com/minattinho/gabrielminattoguedin-prova04-k6-performance-testing/actions/workflows/node.js.yml)

O workflow `.github/workflows/node.js.yml` roda em todo `push` e `pull_request` na branch `main`, diariamente às 12:00 UTC (agendado) e também manualmente (`workflow_dispatch`). Ele instala as dependências, valida a formatação com o Prettier, executa o teste do k6 e publica os relatórios HTML como artefato (`k6-reports`).

## O que é testado

O teste em `src/tests/Tests.spec.js` executa, a cada iteração, o fluxo abaixo na API `https://jsonplaceholder.typicode.com`:

| Requisição              | Validação                         |
| ----------------------- | --------------------------------- |
| `GET /posts`            | status 200 e lista com 100 posts  |
| `GET /posts/1`          | status 200 e `id` igual a 1       |
| `GET /posts/1/comments` | status 200 e comentários do post 1 |
| `GET /users`            | status 200 e lista com 10 usuários |
| `POST /posts`           | status 201 e `title` devolvido    |

**Rampa de carga (`stages`):** começa com **7 VUs**, chega ao máximo de **92 VUs** e dura **3,5 minutos** no total, com 1s de pausa entre iterações:

| Etapa | Duração | Alvo de VUs   |
| ----- | ------- | ------------- |
| 1     | 30s     | 7 (início)    |
| 2     | 1m      | 50            |
| 3     | 1m      | 92            |
| 4     | 30s     | 92 (pico)     |
| 5     | 30s     | 0 (descida)   |

**Thresholds** (o teste falha se algum deles for violado):

- `http_req_duration`: 90% das respostas com tempo abaixo de 6800ms, `p(90)<6800`
- `http_req_failed`: menos de 25% das requisições retornando erro, `rate<0.25`

Para testar outro ambiente compatível com o JSONPlaceholder, informe `-e BASE_URL=https://seu-host` ao executar o k6.

## Como executar

Para executar este projeto localmente:

1. Instale o [Node JS](https://nodejs.org/) (versão >= 22.x)
1. Instale o [Grafana K6](https://grafana.com/docs/k6/latest/set-up/install-k6/)
1. Execute `npm i --save-dev` para instalar as dependências do projeto
1. Execute `npm run ci` para rodar a suíte completa (formatação, verificação e teste)

Também é possível rodar cada etapa separadamente: `npm run format`, `npm run verify` e `npm test`.

Os relatórios de execução (`index.html` e `dashboard.html`) são gerados em `src/output`. Nas execuções do GitHub Actions eles ficam disponíveis no artefato `k6-reports`, na página da execução.
