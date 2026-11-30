---
tags: [zela, testes, validacao, task-20]
---
# Relatório de Validação — TASK-20

**Data da análise:** 2026-11-30  
**Escopo:** validação das TASK-01 a TASK-19, sem iniciar a TASK-21.  
**Status:** parcialmente validada; a TASK-20 permanece desmarcada por causa das verificações manuais e do reinício real ainda pendentes.

## 1. Ambiente e comandos

O projeto usa Node.js >= 18.19, backend CommonJS com `node:test`, Express e PostgreSQL via `pg`. Os testes de banco exigem as variáveis `TEST_PGHOST`, `TEST_PGPORT`, `TEST_PGDATABASE` e `TEST_PGUSER`, ou `TEST_DATABASE_URL`.

Comandos planejados para execução em banco isolado:

```bash
cd ~/Documentos/UFAM/EngenhariaDeSoftware/6-periodo/Web/Zela-Web-Front

docker rm -f zela-task20-postgres 2>/dev/null || true
docker run --name zela-task20-postgres \
  -e POSTGRES_DB=zela_test \
  -e POSTGRES_USER=zela_test \
  -e POSTGRES_HOST_AUTH_METHOD=trust \
  -p 55433:5432 \
  -d postgres:16-alpine

until docker exec zela-task20-postgres pg_isready -U zela_test -d zela_test >/dev/null 2>&1; do
  sleep 1
done

cd backend
export NODE_ENV=test
export TEST_PGHOST=127.0.0.1
export TEST_PGPORT=55433
export TEST_PGDATABASE=zela_test
export TEST_PGUSER=zela_test
unset TEST_DATABASE_URL

npm run db:migrate
npm test
cd ..
node --test tests/contrato-frontend.test.cjs tests/auth-frontend.test.cjs
```

Verificações complementares planejadas:

```bash
node --check frontend/js/api.js
node --check frontend/js/recursos.js
node --check frontend/js/chamado-ui.js
node --check frontend/js/novo-chamado.js
node --check frontend/js/acompanhar.js
node --check frontend/js/solicitante.js
node --check frontend/js/tecnico.js
node --check frontend/js/admin.js
```

## 2. Fixtures e isolamento

Os testes existentes criam fixtures por cenário e limpam tabelas com `TRUNCATE ... CASCADE` ou usam identificadores UUID isolados. Há fixtures para solicitantes distintos, administrador, técnicos principais/colaboradores, técnicos indisponíveis, categorias ativas/inativas, locais e chamados com diferentes cargas. O banco deve ser criado exclusivamente para teste; não usar banco de desenvolvimento ou produção.

Não foram incluídas credenciais reais, tokens ou dados sensíveis neste relatório.

## 3. Rastreabilidade dos casos de banco

| Caso | Cobertura encontrada | Situação antes da execução final | Evidência |
|---|---|---|---|
| BD-01 | `db.test.js` e testes de cadastro/técnicos: email duplicado, referências inválidas e especialidades repetidas | Aprovado | `npm test`: 32/32; `app.test.js` e `db.test.js` |
| BD-02 | `db.test.js` e teste de equipe: técnico duplicado, dois principais, equipe sem principal | Aprovado | `npm test`: 32/32; `app.test.js` e `db.test.js` |
| BD-03 | Teste de equipe: remoção em atendimento preserva composição | Aprovado | `npm test`: 32/32; `app.test.js` |
| BD-04 | `db.test.js` e teste de estados/imagens: nota, data e finalidade de anexo | Aprovado | `npm test`: 32/32; `app.test.js` e `db.test.js` |
| BD-05 | Testes de cadastros e abertura com local/categoria inativos | Aprovado | `npm test`: 32/32; `app.test.js` |
| BD-06 | Testes de rollback de histórico em equipe e conclusão com anexo | Aprovado | `npm test`: 32/32; `app.test.js` |
| BD-07 | Teste de atribuição automática com aberturas concorrentes e retry serializável | Aprovado | `npm test`: 32/32; `app.test.js` e `transaction.unit.test.js` |
| BD-08 | Hash de senha e persistência de registros são verificados; reinicialização real da aplicação ainda não foi executada | Parcial/bloqueado | Falta executar parada/reinício e nova consulta |

## 4. Rastreabilidade dos casos da API

| Caso | Cobertura encontrada | Situação antes da execução final | Evidência |
|---|---|---|---|
| API-01 | Cadastro de solicitante e técnico com senhas limite | Aprovado | `npm test`: 32/32; `app.test.js` |
| API-02 | Login, `/auth/me`, logout, senha inválida e token revogado | Aprovado | `npm test`: 32/32; `app.test.js` |
| API-03 | Administração de técnicos e rejeição de solicitante | Aprovado | `npm test`: 32/32; `app.test.js` |
| API-04 | CRUD, vínculos e abertura com cadastro inativo | Aprovado | `npm test`: 32/32; `app.test.js` |
| API-05 | Cargas, empates e ausência de elegíveis | Aprovado | `npm test`: 32/32; `app.test.js` |
| API-06 | Equipe manual, indisponibilidade, troca, remoção, idempotência e conclusão | Aprovado | `npm test`: 32/32; `app.test.js` |
| API-07 | Transições, colaborador, salto e nota obrigatória | Aprovado | `npm test`: 32/32; `app.test.js` |
| API-08 | Fila, detalhe, perfis, filtros e totais | Aprovado | `npm test`: 32/32; `app.test.js` |
| API-09 | Movimentação, comentários, equipe, estado e histórico | Aprovado | `npm test`: 32/32; `app.test.js` |
| API-10 | Imagens, download autorizado e vínculo anexo/chamado | Aprovado | `npm test`: 32/32; `app.test.js` |
| API-11 | Limite, mídia incompatível e caminho sem imagem | Aprovado na API; interface manual pendente | `npm test`: 32/32; `app.test.js` |
| API-12 | JSON malformado, UUID inválido e recurso inexistente | Aprovado | `npm test`: 32/32; `app.test.js` |
| API-13 | Dois administradores, versão antiga, 409 e preservação do rascunho | Aprovado na API; interface manual pendente | `npm test`: 32/32; `app.test.js` e testes de contrato frontend |

## 5. Regressão frontend e critérios adicionais

Os testes existentes foram executados:

- `backend/tests/app.test.js`: 22 testes de integração HTTP e regras de negócio na execução histórica registrada na seção 7.
- `backend/tests/db.test.js`: 7 testes de PostgreSQL, schema, constraints e transações.
- `backend/tests/transaction.unit.test.js`: 3 testes unitários de commit, rollback e retry serializável.
- `tests/auth-frontend.test.cjs`: 2 testes de autenticação frontend aprovados.
- `tests/contrato-frontend.test.cjs`: 10 testes de contrato e regressão frontend aprovados.

Ainda exigem evidência separada, não inferida dos testes Node:

- execução manual com frontend e backend servidos em viewport de 360 px e 1280 px;
- navegação por teclado, rótulos e estados visuais de carregamento/erro/vazio;
- falha de conexão durante upload com preservação visual do formulário;
- reinicialização real da aplicação e nova leitura dos dados persistidos.

## 6. Defeitos e correções

Foi corrigido um defeito de execução dos testes: o script `backend/package.json` passou a executar `app.test.js` e os testes de banco/transação em comandos sequenciais, evitando corrida entre fixtures que compartilham o PostgreSQL isolado. Nenhuma funcionalidade de backend, frontend ou contrato da API foi alterada.

## 7. Resultado atual e riscos

Na primeira execução de `npm test`, houve 18 aprovados e 14 falhos por interferência entre fixtures. O runner foi corrigido para separar os grupos sequencialmente. A regressão final passou: `app.test.js` teve 22/22 e `db.test.js` com `transaction.unit.test.js` teve 10/10, totalizando 32/32.

Até as validações restantes, BD-08, validação manual do frontend e recuperação visual de upload permanecem **bloqueados/parciais**.

Riscos restantes:

1. O conjunto atual de testes agrupa vários critérios em testes amplos; a aprovação final deve preservar a rastreabilidade caso a execução revele uma falha específica.
2. A ausência de validação manual impede confirmar responsividade, teclado e mensagens visuais.
3. A porta `55433` também pode estar ocupada; nesse caso, deve-se escolher outra porta livre e ajustar `TEST_PGPORT` no mesmo valor.

## 8. Próxima ação

Os testes automatizados do frontend foram executados e passaram: 12/12 em `tests/contrato-frontend.test.cjs` e `tests/auth-frontend.test.cjs`, além das verificações `node --check` dos oito módulos JavaScript. Permanecem pendentes a reinicialização real da aplicação e a validação manual no navegador.

Executar a reinicialização real da aplicação e a validação manual do frontend. A TASK-20 só deve ser marcada como concluída após revisar essas evidências. A TASK-21 não deve ser marcada como concluída enquanto essas pendências forem relevantes para a entrega.

## 9. Reexecução automatizada em 30/11/2026

Revisão testada na `main`: [`e6299deb9510c6e40e412fbf745f95cd2825eabb`](https://github.com/Alejjandromart/Zela-Web-Front/commit/e6299deb9510c6e40e412fbf745f95cd2825eabb).

A execução usou Windows, Node.js `v22.18.0`, npm `10.9.3` e PostgreSQL `16.16` em um contêiner descartável com a imagem `postgres:16-alpine`, acessível apenas pela interface local. O banco `zela_test` foi configurado com `NODE_ENV=test` e `TEST_PG*`.

```bash
cd backend
npm ci --no-audit --no-fund
npm run db:migrate
npm test
cd ..
node --test tests/contrato-frontend.test.cjs tests/auth-frontend.test.cjs
```

| Grupo | Executados | Aprovados | Falhas | Ignorados | Cancelados |
| --- | ---: | ---: | ---: | ---: | ---: |
| Backend: integração HTTP (`app.test.js`) | 23 | 23 | 0 | 0 | 0 |
| Backend: PostgreSQL e transações | 10 | 10 | 0 | 0 | 0 |
| Frontend: contrato e autenticação | 12 | 12 | 0 | 0 | 0 |

- [Backend: saída do terminal com migrações e as duas etapas do runner](evidencias/task-20/backend.tap.txt)
- [Frontend: saída do runner Node em TAP](evidencias/task-20/frontend.tap.txt)

A suíte atual do backend inclui o teste de CORS para as origens locais padrão e soma 33 testes. O total de 32 corresponde ao registro histórico da seção 7. A primeira tentativa desta reexecução usou um banco vazio e encontrou 14 falhas no grupo HTTP por falta do esquema. Na execução acima, as duas migrações foram aplicadas antes da suíte e os dois comandos de teste terminaram com código 0.

A reinicialização real da aplicação, a recuperação visual de upload e a validação manual no navegador continuam pendentes.
