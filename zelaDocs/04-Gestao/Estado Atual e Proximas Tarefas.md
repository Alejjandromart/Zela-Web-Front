---
tags: [zela, estado-atual]
---
# Estado Atual e Próximas Tarefas

**Última revisão documental:** 2026-11-30.

## Confirmado pela análise e execução local
- Documentos recebidos: plano de escopo v1.3 e modelagem/API v1.1.
- Repositório consultado: `Alejjandromart/Zela-Web-Front`, branch `develop`.
- Frontend demonstra fluxos com estado local (README) e possui testes em `tests/contrato-frontend.test.cjs`.
- TASK-01 validada: base Express, `/health`, CORS, variáveis de ambiente, scripts e tratamento centralizado de erros.
- TASK-02 concluída e validada: pool `pg`, configuração separada para teste, migrations reproduzíveis e helper transacional foram validados em PostgreSQL isolado.
- TASK-03 concluída e validada: `schema.sql` e migration das 11 tabelas, constraints, chaves e índices do modelo passaram nos testes de integridade.
- TASK-04 concluída e validada: contrato HTTP, respostas, validações, paginação, mídia e erros centralizados passaram nos testes.
- TASK-05 concluída e validada: cadastro público de solicitantes, normalização, unicidade e hash Argon2id passaram nos testes.
- TASK-06 concluída e validada: login, sessões Bearer, `/auth/me`, expiração de 8 horas, logout e revogação passaram nos testes.
- TASK-07 concluída e validada: autorização por perfil, proprietário, vínculo atual, principal e remoção de acesso passaram nos testes.
- TASK-08 concluída e validada: CRUD de locais e categorias, permissões administrativas, filtros, paginação, reativação e integridade referencial passaram nos testes.
- TASK-09 concluída e validada: administração de técnicos, especialidades, disponibilidade, filtros, paginação, transações e autorização passaram nos testes.
- TASK-10 concluída e validada: cadastro e consulta autorizada de chamados, filtros, paginação, ordenação, movimentação e totais administrativos passaram nos testes; imagens permanecem pendentes para a TASK-16.
- TASK-11 concluída e validada: atribuição automática por disponibilidade, especialidade, carga, desempates determinísticos, histórico automático, transação `SERIALIZABLE`, retry limitado e ausência de equipe quando não há elegíveis passaram nos testes.
- TASK-12 concluída e validada: gerenciamento manual de equipe, controle de `equipe_versao`, idempotência, conflitos concorrentes, histórico transacional e revogação de acesso de técnicos removidos passaram nos testes.
- TASK-13 concluída e validada: serviço consolidado de histórico, quatro tipos de eventos, autoria/origem, rota autorizada paginada, ordenação cronológica, rollback e ausência de impacto de comentários passaram nos testes.
- TASK-14 concluída e validada: mudança de estado exclusiva do principal atual, transições sequenciais, nota de conclusão, data de conclusão, histórico transacional, rollback e preservação da equipe passaram nos testes.
- TASK-15 concluída e validada: comentários autorizados, autoria pela sessão, validação de conteúdo, paginação cronológica, revogação após remoção da equipe e ausência de impacto na movimentação passaram nos testes.
- TASK-16 concluída e validada: abertura e conclusão com multipart opcional, validação real de JPEG/PNG até 5 MiB, persistência em `bytea`, rollback transacional, unicidade por finalidade e download protegido passaram nos testes.
- Testes do backend executados com sucesso: 32 testes passaram, 0 falharam, 0 foram cancelados e 0 foram ignorados.
- TASK-17 concluída e validada por testes automatizados: cliente HTTP configurável, cadastro, login, Bearer, `/auth/me`, logout, limpeza em sessão inválida, redirecionamento por perfil e bloqueio de envio duplicado foram integrados sem modificar o frontend visual ou os dados demonstrativos de chamados.
- TASK-18 concluída e validada: cliente de recursos reais, cadastros administrativos, técnicos, abertura/listagem/detalhes de chamados, filtros, paginação, totais administrativos e gestão manual de equipes foram integrados ao frontend.
- Testes da TASK-18 executados com sucesso: `node --test tests/contrato-frontend.test.cjs tests/auth-frontend.test.cjs` (12 passaram, 0 falharam) e `backend/npm test` (32 passaram, 0 falharam).
- TASK-19 concluída e validada: comentários, mudança de estado, histórico e anexos foram integrados aos endpoints reais; imagens usam multipart opcional, validação prévia e download protegido por Bearer; falhas de upload preservam o formulário e permitem nova tentativa ou envio sem imagem.
- Testes da TASK-19 executados com sucesso: verificações `node --check` dos módulos alterados passaram; `node --test tests/contrato-frontend.test.cjs tests/auth-frontend.test.cjs` teve 12 testes aprovados; `backend/npm test` teve 32 testes aprovados.
- TASK-20 em validação: o relatório de cobertura e rastreabilidade foi criado em `zelaDocs/04-Gestao/Relatorio de Validacao TASK-20.md`; os testes existentes foram mapeados contra BD-01 a BD-08 e API-01 a API-13. A regressão final passou 32/32 no backend; os testes frontend foram executados e passaram 12/12, com oito verificações de sintaxe aprovadas, mas BD-08 e a validação manual continuam pendentes.
- TASK-21 em preparação: README raiz e do backend foram revisados, o seed demonstrativo idempotente foi criado, e foram produzidos o checklist de entrega e o roteiro de demonstração. A tarefa ainda não foi marcada como concluída porque a instalação limpa e a demonstração manual não foram verificadas.

## Não verificado / pendências
- Execução manual do navegador com frontend e backend servidos ainda é recomendada antes da demonstração final.
- A regressão automatizada da TASK-20 passou após corrigir o runner: `app.test.js` passou 22/22 e os testes de banco/transação passaram 10/10, totalizando 32/32. BD-08 ainda depende de reinicialização real da aplicação, e a validação de 360/1280 px, teclado e recuperação visual de upload depende do navegador servido.
- Se há diferenças entre o código local do VS Code e a branch remota.

## Próxima tarefa sugerida
1. Executar a instalação limpa e o seed demonstrativo descritos no README.
2. Validar manualmente os fluxos reais em 360 px e 1280 px e concluir as pendências da TASK-20.
3. Atualizar o checklist e marcar TASK-21 somente após evidência completa; não iniciar novas tarefas automaticamente.

## Diário de progresso (preencher após cada sessão)

### 2026-11-30 — Reexecução automatizada da TASK-20 na `main`

- **Revisão testada:** `e6299deb9510c6e40e412fbf745f95cd2825eabb`.
- **Resultado:** backend 33/33 em PostgreSQL 16.16 descartável, após `npm run db:migrate`, e frontend 12/12 com `node --test`. Zero falhas, ignorados ou cancelados.
- **Evidência:** [comandos, ambiente e logs do runner](Relatorio%20de%20Validacao%20TASK-20.md#9-reexecução-automatizada-em-30112026).
- **Pendências:** reinicialização real da aplicação, validação manual no navegador e recuperação visual de upload.

### AAAA-MM-DD — Tarefa
- **Objetivo:**
- **Arquivos alterados:**
- **Mudanças efetivas:**
- **Testes executados e resultado:**
- **Decisões:**
- **Pendências/impedimentos:**
- **Próxima ação:**
- **Commit/PR (se houver):**

### 2026-11-29 — TASK-02 — Configurar PostgreSQL, migrations e transações
- **Objetivo:** Preparar a infraestrutura de banco do backend sem criar as tabelas de domínio do Zela.
- **Arquivos alterados:** `backend/package.json`, `backend/package-lock.json`, `backend/.env.example`, `backend/README.md`, `backend/src/db/config.js`, `backend/src/db/pool.js`, `backend/src/db/transaction.js`, `backend/src/db/migrations.js`, `backend/migrations/001_create_schema_migrations.sql`, `backend/scripts/migrate.js`, `backend/tests/db.test.js`, `backend/tests/transaction.unit.test.js`.
- **Mudanças efetivas:** Adicionada a dependência `pg`, pool reutilizável, seleção segura do banco de teste, migration SQL reproduzível e helper com COMMIT/ROLLBACK/liberação de conexão. A migration cria somente a tabela técnica `schema_migrations`.
- **Testes executados e resultado:** `backend/npm test`: 5 passaram e 4 foram pulados por ausência de PostgreSQL configurado; testes unitários de transação passaram. `node --test tests/contrato-frontend.test.cjs`: executado anteriormente com sucesso. `git diff --check -- backend`: sem problemas.
- **Decisões:** Banco de teste exige nome terminado em `_test` e configuração `TEST_DATABASE_URL`/`TEST_PG*`; nenhum segredo é versionado.
- **Pendências/impedimentos:** Validar conexão, migration, commit e rollback em PostgreSQL real. Docker não pôde iniciar container por permissão no daemon.
- **Próxima ação:** Executar os testes de integração com PostgreSQL isolado; manter TASK-02 desmarcada até a validação.
- **Commit/PR (se houver):** Nenhum.

### 2026-11-29 — TASK-03 — Implementar schema.sql fiel ao modelo relacional
- **Objetivo:** Criar o schema relacional do Zela sem implementar endpoints ou regras de serviço da TASK-04 em diante.
- **Arquivos alterados:** `backend/schema.sql`, `backend/migrations/002_create_zela_schema.sql`, `backend/src/db/migrations.js`, `backend/tests/db.test.js`, `backend/README.md`.
- **Mudanças efetivas:** Criadas as tabelas `usuarios`, `tecnicos`, `tecnico_categorias`, `locais`, `categorias`, `chamados`, `atribuicoes_vigentes`, `comentarios`, `anexos`, `eventos_historico` e `sessoes`, com PK/FK, CHECKs, UNIQUEs, índices, índice parcial de principal e controle de anexos/conclusão.
- **Testes executados e resultado:** com PostgreSQL Docker isolado `npm run db:migrate` aplicou `001` e `002`, a segunda execução foi idempotente, e `npm test` passou com 12/12 testes e 0 skips. A listagem confirmou as 11 tabelas do domínio mais `schema_migrations`.
- **Decisões:** `schema.sql` é a definição canônica; a migration 002 usa o include suportado pelo executor para reaproveitá-lo. UUIDs não possuem `serial`/`identity` e devem ser fornecidos pelo servidor da aplicação.
- **Pendências/impedimentos:** Nenhuma pendência de banco para as TASK-02/TASK-03. O container de teste foi removido após a validação.
- **Próxima ação:** Aguardar autorização para iniciar a TASK-04.
- **Commit/PR (se houver):** Nenhum.

### 2026-11-29 — TASK-04 — Padronizar contrato HTTP, validação e erros
- **Objetivo:** Padronizar o contrato HTTP do backend sem implementar endpoints de negócio.
- **Arquivos alterados:** `backend/src/app.js`, `backend/src/http/errors.js`, `backend/src/http/responses.js`, `backend/src/http/validation.js`, `backend/tests/app.test.js`, `backend/tests/db.test.js`.
- **Mudanças efetivas:** Prefixo `/api/v1`, envelopes `data`/`paginacao`/`erro`, validação de UUIDs e paginação, suporte a JSON UTF-8, rejeição de mídia incompatível e tratamento seguro dos status HTTP previstos.
- **Testes executados e resultado:** `npm test`: 16/16 testes passaram antes da TASK-05; após a TASK-05, a suíte completa passou com 18/18, 0 falhas e 0 ignorados.
- **Decisões:** Erros internos retornam somente mensagem genérica; erros 401 incluem `WWW-Authenticate: Bearer`.
- **Pendências/impedimentos:** Nenhuma pendência da TASK-04.
- **Próxima ação:** Implementar a TASK-05.
- **Commit/PR (se houver):** Nenhum.

### 2026-11-29 — TASK-05 — Cadastro de solicitantes
- **Objetivo:** Implementar o autocadastro público de solicitantes conforme RF01, RNF08 e API-01.
- **Arquivos alterados:** `backend/package.json`, `backend/package-lock.json`, `backend/src/app.js`, `backend/src/auth/cadastro.js`, `backend/tests/app.test.js`.
- **Mudanças efetivas:** Criada a rota `POST /api/v1/auth/cadastro`, validação de nome/e-mail/senha, normalização do e-mail, UUID v4 com `crypto.randomUUID()`, perfil `solicitante`, transação PostgreSQL, tratamento de duplicidade e hash Argon2id. A resposta não inclui senha nem hash.
- **Testes executados e resultado:** `npm test`: 18 testes passaram, 0 falharam, 0 foram ignorados.
- **Decisões:** Dependência `argon2` com `argon2id` explícito; senha permanece sem trim para não alterar o segredo informado; a unicidade é garantida pela constraint `usuarios_email_key` e tratada como HTTP 409.
- **Pendências/impedimentos:** Nenhuma pendência da TASK-05.
- **Próxima ação:** Aguardar autorização para iniciar a TASK-06.
- **Commit/PR (se houver):** Nenhum.

### 2026-11-29 — TASK-06 — Login, sessões, autenticação e logout
- **Objetivo:** Implementar autenticação por sessão para login, consulta do usuário atual e logout, sem JWT e sem regras de autorização da TASK-07.
- **Arquivos alterados:** `backend/src/app.js`, `backend/src/auth/sessoes.js`, `backend/tests/app.test.js`, `backend/package.json`.
- **Mudanças efetivas:** Criadas as rotas `POST /api/v1/auth/login`, `GET /api/v1/auth/me` e `POST /api/v1/auth/logout`; tokens opacos usam `crypto.randomBytes`, somente SHA-256 do token é armazenado, sessões expiram em 8 horas, `Authorization: Bearer` é validado no banco e logout grava `revogada_em`.
- **Testes executados e resultado:** `npm test`: 21 testes passaram, 0 falharam e 0 foram ignorados; o script já força execução serial para proteger o banco compartilhado de testes.
- **Decisões:** Credenciais inválidas e sessões ausentes, inválidas, expiradas ou revogadas retornam HTTP 401; respostas não expõem `senha_hash`, `token_hash` ou detalhes internos.
- **Pendências/impedimentos:** Nenhuma pendência da TASK-06.
- **Próxima ação:** Aguardar autorização para iniciar a TASK-07.
- **Commit/PR (se houver):** Nenhum.

### 2026-11-29 — TASK-07 — Middleware de perfis e autorização por recurso
- **Objetivo:** Implementar autorização baseada na sessão e nos vínculos reais do usuário com o chamado, sem criar endpoints de negócio.
- **Arquivos alterados:** `backend/src/auth/autorizacao.js`, `backend/tests/app.test.js`.
- **Mudanças efetivas:** Criados `requireAuthentication`, `requireProfiles`, `requireChamadoAccess` e `requireChamadoPrincipal`. As decisões consultam `usuarios`, `chamados` e `atribuicoes_vigentes` no PostgreSQL; solicitante alheio e técnico sem vínculo recebem 404, colaborador em ação exclusiva recebe 403 e sessão ausente/inválida recebe 401.
- **Testes executados e resultado:** `npm test`: 22 testes passaram, 0 falharam e 0 foram ignorados.
- **Decisões:** O acesso de técnico depende da atribuição vigente no momento da requisição; remover a atribuição revoga imediatamente o acesso. O cliente não informa nem define o perfil, proprietário ou vínculo usado na autorização.
- **Pendências/impedimentos:** Nenhuma pendência da TASK-07.
- **Próxima ação:** Aguardar autorização para iniciar a TASK-08.
- **Commit/PR (se houver):** Nenhum.

### 2026-11-29 — TASK-08 — CRUD de locais e categorias
- **Objetivo:** Implementar cadastro, consulta, edição, desativação, reativação e exclusão de locais e categorias conforme RF04, API-04 e BD-05.
- **Arquivos alterados:** `backend/src/app.js`, `backend/src/catalogos/cadastros.js`, `backend/tests/app.test.js`.
- **Mudanças efetivas:** Rotas protegidas sob `/api/v1`; consultas de ativos para qualquer perfil autenticado; filtros `ativo=false` e `ativo=todos` apenas para administradores; escrita exclusiva de administradores; nomes trimados entre 1 e 120 caracteres; UUID v4 no servidor; paginação padrão 1/20 e máximo 100; PATCH para nome/ativo; DELETE com 409 para vínculos em chamados ou especialidades técnicas.
- **Testes executados e resultado:** `npm test`: 23 testes passaram, 0 falharam e 0 foram ignorados em PostgreSQL isolado Docker.
- **Decisões:** Exclusão delegada às FKs `ON DELETE RESTRICT`, convertendo `23503` em 409 sem alterar chamados históricos; a desativação preserva o registro para histórico e reativação posterior.
- **Pendências/impedimentos:** Nenhuma pendência da TASK-08.
- **Próxima ação:** Aguardar autorização para iniciar a TASK-09.
- **Commit/PR (se houver):** Nenhum.

### 2026-11-29 — TASK-09 — Administração de técnicos
- **Objetivo:** Implementar o gerenciamento administrativo de técnicos conforme RF03, API-03 e a modelagem de `usuarios`, `tecnicos` e `tecnico_categorias`.
- **Arquivos alterados:** `backend/src/app.js`, `backend/src/tecnicos/tecnicos.js`, `backend/tests/app.test.js`.
- **Mudanças efetivas:** Criadas as rotas `GET/POST /api/v1/tecnicos` e `PATCH /api/v1/tecnicos/{id}`; todas exigem administrador; cadastro cria usuário, técnico e especialidades na mesma transação; e-mail é normalizado; senha usa Argon2id; disponibilidade padrão é `false`; categorias devem existir, estar ativas e ser distintas; PATCH substitui a lista enviada; GET oferece filtros `disponivel`, `categoria_id` e paginação.
- **Testes executados e resultado:** `npm test`: 24 testes passaram, 0 falharam e 0 foram ignorados. A tentativa de iniciar um novo container falhou porque a porta `55432` já estava ocupada; os testes conectaram ao PostgreSQL isolado já ativo.
- **Decisões:** Alterações de disponibilidade e especialidades atualizam somente `tecnicos` e `tecnico_categorias`, sem tocar em `atribuicoes_vigentes`; validação de categorias ocorre dentro da transação para garantir rollback integral.
- **Pendências/impedimentos:** Nenhuma pendência funcional da TASK-09. A porta `55432` permanece ocupada pelo container de testes já existente.
- **Próxima ação:** Aguardar autorização para iniciar a TASK-10.
- **Commit/PR (se houver):** Nenhum.

### 2026-11-29 — TASK-10 — Cadastro e consulta de chamados
- **Objetivo:** Implementar POST, GET de coleção e GET por UUID de chamados conforme RF05, RF06, RF10, RF11, RF16 e API-08.
- **Arquivos alterados:** `backend/src/app.js`, `backend/src/chamados/chamados.js`, `backend/tests/app.test.js`.
- **Mudanças efetivas:** Apenas solicitantes abrem chamados; autor vem da sessão; local e categoria precisam estar ativos; o estado inicial é `aberto`; consultas respeitam proprietário, equipe vigente e administrador; filtros, paginação, desempate por ID, `ultima_movimentacao_em`, `equipe_versao` e `totais_por_estado` foram implementados. Chamados sem equipe retornam `equipe: []` e `equipe_versao: 0` nesta etapa.
- **Testes executados e resultado:** `npm test`: 25 testes passaram, 0 falharam e 0 foram ignorados em PostgreSQL isolado.
- **Decisões:** A abertura não cria atribuição nem evento automático; a escolha do principal fica para a TASK-11. Imagens não são aceitas neste endpoint nesta etapa e permanecem para a TASK-16. A última movimentação considera abertura e eventos, nunca comentários.
- **Pendências/impedimentos:** Atribuição automática, gestão manual de equipe, mudanças de estado, comentários e imagens permanecem nas tarefas específicas posteriores.
- **Próxima ação:** Aguardar autorização para iniciar a TASK-11.
- **Commit/PR (se houver):** Nenhum.

### 2026-11-29 — TASK-11 — Atribuição automática do técnico principal
- **Objetivo:** Integrar a distribuição automática do principal à abertura de chamados, conforme RF07, RF08, RF15 e seção 5.1 da API.
- **Arquivos alterados:** `backend/src/chamados/chamados.js`, `backend/src/db/transaction.js`, `backend/tests/app.test.js`.
- **Mudanças efetivas:** Técnicos disponíveis e especializados na categoria são ordenados por carga de chamados ativos, atribuições históricas e UUID. Cada chamado é contado uma vez por técnico, independentemente do papel. A atribuição principal e o evento `inclusao_tecnico` automático são gravados junto do chamado; categoria sem elegível permanece sem equipe. A distribuição bloqueia a categoria durante a transação e repete operações com conflito de serialização até o limite configurado.
- **Testes executados e resultado:** `npm test -- --test-concurrency=1`: 26 testes passaram, 0 falharam, 0 foram cancelados e 0 foram ignorados, em PostgreSQL isolado.
- **Decisões:** Usar bloqueio da linha da categoria como ponto de serialização da distribuição, mantendo o isolamento `SERIALIZABLE`; considerar `atribuicoes_vigentes` para carga e eventos de inclusão para reconhecer atribuições históricas; manter o evento mínimo necessário sem antecipar o endpoint completo de histórico da TASK-13.
- **Pendências/impedimentos:** Nenhuma pendência funcional da TASK-11. Gerenciamento manual de equipe, demais eventos e consulta de histórico permanecem nas TASK-12/TASK-13.
- **Próxima ação:** Aguardar autorização para iniciar a TASK-12.
- **Commit/PR (se houver):** Nenhum.

### 2026-11-29 — TASK-12 — Gerenciamento manual de equipe e controle de concorrência
- **Objetivo:** Implementar `PUT /api/v1/chamados/{id}/equipe` conforme RF09, RF15, RNF03, API-06 e API-13.
- **Arquivos alterados:** `backend/src/chamados/chamados.js`, `backend/tests/app.test.js`.
- **Mudanças efetivas:** Administradores podem substituir a composição em chamados abertos ou em atendimento; técnicos são validados apenas por cadastro, sem exigir disponibilidade ou categoria. A operação usa bloqueio `FOR UPDATE`, valida a versão e a composição, preserva `atribuido_em` dos membros mantidos, registra inclusões/remoções/trocas de principal com autoria da sessão e revoga imediatamente o acesso dos removidos.
- **Testes executados e resultado:** `npm test`: 28 testes passaram, 0 falharam, 0 foram cancelados e 0 foram ignorados, em PostgreSQL isolado.
- **Decisões:** Composição idêntica retorna 200 com a versão atual sem novos eventos mesmo com versão enviada antiga; composição divergente com versão antiga retorna 409 `EQUIPE_DESATUALIZADA`; equipe vazia só é permitida em chamado aberto; alterações de equipe não modificam o estado do chamado.
- **Pendências/impedimentos:** Nenhuma pendência funcional da TASK-12. Consulta completa de histórico, mudanças de estado, comentários e imagens permanecem nas tarefas específicas.
- **Próxima ação:** Aguardar autorização para iniciar a TASK-13.
- **Commit/PR (se houver):** Nenhum.

### 2026-11-29 — TASK-13 — Histórico transacional de equipe e estado
- **Objetivo:** Consolidar o registro de histórico e implementar `GET /api/v1/chamados/{id}/historico` conforme RF15, RNF03, API-09 e seção 5.4.
- **Arquivos alterados:** `backend/src/chamados/chamados.js`, `backend/tests/app.test.js`.
- **Mudanças efetivas:** O helper único `insertHistoryEvent` suporta `inclusao_tecnico`, `remocao_tecnico`, `troca_principal` e `mudanca_estado`, com origem humana/automática, autoria da sessão ou `autor_id` nulo e campos anteriores/novos apropriados. A nova rota aplica a autorização vigente do chamado, paginação padrão/máxima e ordenação por `ocorrido_em` e ID.
- **Testes executados e resultado:** `npm test`: 29 testes passaram, 0 falharam, 0 foram cancelados e 0 foram ignorados, em PostgreSQL isolado.
- **Decisões:** A leitura expõe somente dados públicos de autor e técnicos; comentários não são consultados na movimentação e não alteram `ultima_movimentacao_em`; as operações de equipe continuam gravando alteração e evento na mesma transação, com rollback em falha.
- **Pendências/impedimentos:** Nenhuma pendência funcional da TASK-13. A mudança de estado e seus eventos de serviço permanecem na TASK-14; comentários e anexos permanecem nas tarefas específicas.
- **Próxima ação:** Aguardar autorização para iniciar a TASK-14.
- **Commit/PR (se houver):** Nenhum.

### 2026-11-29 — TASK-14 — Iniciar e concluir chamados
- **Objetivo:** Implementar `PATCH /api/v1/chamados/{id}/estado` conforme RF13, RF14, RF15, RNF03, API-07 e seção 5.2.
- **Arquivos alterados:** `backend/src/chamados/chamados.js`, `backend/tests/app.test.js`.
- **Mudanças efetivas:** Apenas o principal atual, revalidado após bloqueio `FOR UPDATE`, pode mudar o estado. Foram implementadas as transições `aberto → em_atendimento → concluido`, nota obrigatória de 1 a 5.000 caracteres na conclusão, `concluido_em`, evento humano `mudanca_estado`, rollback transacional e preservação da equipe concluída.
- **Testes executados e resultado:** `npm test`: 30 testes passaram, 0 falharam, 0 foram cancelados e 0 foram ignorados, em PostgreSQL isolado.
- **Decisões:** A alteração usa `withSerializableRetry` e o mesmo bloqueio de linha da gestão de equipe; colaborador recebe 403, técnico sem vínculo recebe 404 e perfis não técnicos recebem 403. Imagens e comentários permanecem nas tarefas específicas.
- **Pendências/impedimentos:** Nenhuma pendência funcional da TASK-14. Upload opcional de imagem permanece na TASK-16 e comentários na TASK-15.
- **Próxima ação:** Aguardar autorização para iniciar a TASK-15.
- **Commit/PR (se houver):** Nenhum.

### 2026-11-29 — TASK-15 — Comentários dos chamados
- **Objetivo:** Implementar `GET/POST /api/v1/chamados/{id}/comentarios` conforme RF12, API-09 e a matriz de acesso da seção 4.7.
- **Arquivos alterados:** `backend/src/chamados/chamados.js`, `backend/tests/app.test.js`.
- **Mudanças efetivas:** Comentários usam autorização por recurso, autoria da sessão, UUID v4, timestamp do PostgreSQL, conteúdo trimado de 1 a 2.000 caracteres, paginação padrão/máxima e ordenação por `criado_em` e ID.
- **Testes executados e resultado:** `npm test`: 31 testes passaram, 0 falharam, 0 foram cancelados e 0 foram ignorados, em PostgreSQL isolado.
- **Decisões:** A publicação usa somente INSERT parametrizado em `comentarios`; não cria eventos, não consulta nem atualiza movimentação e não altera estado, equipe ou `equipe_versao`. Técnicos removidos perdem acesso nas requisições seguintes pelo middleware vigente.
- **Pendências/impedimentos:** Nenhuma pendência funcional da TASK-15. Imagens e anexos permanecem na TASK-16; edição e exclusão de comentários não fazem parte do contrato.
- **Próxima ação:** Aguardar autorização para iniciar a TASK-16.
- **Commit/PR (se houver):** Nenhum.

### 2026-11-29 — TASK-16 — Imagens e anexos dos chamados
- **Objetivo:** Adicionar imagens opcionais à abertura e à conclusão, armazená-las no PostgreSQL e permitir download autorizado conforme API-10/API-11.
- **Arquivos alterados:** `backend/package.json`, `backend/package-lock.json`, `backend/src/http/multipart.js`, `backend/src/chamados/chamados.js`, `backend/tests/app.test.js`, `zelaDocs/04-Gestao/Backlog_Implementacao_Backend.md`, `zelaDocs/04-Gestao/Estado Atual e Proximas Tarefas.md`, `zelaDocs/04-Gestao/Decisoes Tecnicas.md`.
- **Mudanças efetivas:** Parser multipart com limite de 5 MiB, validação por assinatura real JPEG/PNG, gravação de anexos de abertura/conclusão na mesma transação das operações, download binário autenticado e conferência do vínculo anexo/chamado.
- **Testes executados e resultado:** `npm test`: 32 testes passaram, 0 falharam, 0 foram cancelados e 0 foram ignorados.
- **Decisões:** O frontend não foi modificado; JSON sem imagem permanece compatível; bytes não aparecem em respostas JSON; erros de tamanho/tipo retornam 413/415 e falhas de persistência provocam rollback integral.
- **Pendências/impedimentos:** Nenhuma pendência funcional da TASK-16. A integração visual permanece para a TASK-17/TASK-19.
- **Próxima ação:** Aguardar autorização para iniciar a TASK-17.
- **Commit/PR (se houver):** Nenhum.

### 2026-11-29 — TASK-17 — Integração da autenticação real ao frontend
- **Objetivo:** Substituir a autenticação simulada por cadastro, login, restauração de sessão, logout e autorização de navegação via API real.
- **Arquivos alterados:** `frontend/js/api.js`, `frontend/js/acesso.js`, `frontend/js/admin.js`, `frontend/js/tecnico.js`, `frontend/js/solicitante.js`, páginas protegidas em `frontend/html/`, `frontend/login.html`, `frontend/cadastro.html`, `frontend/css/acesso.css`, `tests/auth-frontend.test.cjs`, `zelaDocs/04-Gestao/Backlog_Implementacao_Backend.md`, `zelaDocs/04-Gestao/Estado Atual e Proximas Tarefas.md`, `zelaDocs/04-Gestao/Decisoes Tecnicas.md`.
- **Mudanças efetivas:** Cliente `fetch` com base configurável, serialização JSON, tratamento padronizado de erros, token opaco em `sessionStorage`, Bearer nas requisições, consulta de `/auth/me`, logout no backend, limpeza após 401, mensagens de erro e bloqueio de submissões simultâneas. O perfil usado nos guardas vem da API.
- **Testes executados e resultado:** `node --test tests/contrato-frontend.test.cjs tests/auth-frontend.test.cjs`: 12 testes passaram, 0 falharam. `backend/npm test`: 32 testes passaram, 0 falharam.
- **Decisões:** A persistência limitada à aba usa `sessionStorage` para reduzir exposição e preservar a arquitetura existente; senha e token não são registrados em logs. Chamados, equipes, comentários, histórico e anexos continuam demonstrativos, conforme o escopo da TASK-17.
- **Pendências/impedimentos:** Validação manual no navegador ainda é recomendada neste ambiente sem página compartilhada; não há pendência funcional identificada nos testes automatizados.
- **Próxima ação:** Servir backend/frontend, validar cadastro, login por perfil, `/auth/me`, logout e acesso sem sessão; depois marcar a tarefa se todos os critérios forem confirmados.
- **Commit/PR (se houver):** Nenhum.

### 2026-11-30 — TASK-18 — Integração frontend de cadastros, chamados e equipes
- **Objetivo:** substituir os dados simulados das funcionalidades de cadastros, técnicos, chamados e equipes por chamadas à API real.
- **Arquivos alterados:** `frontend/js/api.js`, `frontend/js/recursos.js`, `frontend/js/admin.js`, `frontend/js/novo-chamado.js`, `frontend/js/acompanhar.js`, `frontend/js/tecnico.js` e páginas HTML que carregam o cliente de recursos.
- **Mudanças efetivas:** listagens e mutações administrativas usam PostgreSQL via API; abertura de chamado usa IDs reais de local/categoria; solicitantes e técnicos consultam chamados reais; detalhes exibem equipe real; a edição de equipe envia composição completa e preserva o rascunho quando recebe `EQUIPE_DESATUALIZADA`, exigindo revisão antes do reenvio.
- **Testes executados e resultado:** `node --test tests/contrato-frontend.test.cjs tests/auth-frontend.test.cjs`: 12 passaram, 0 falharam. `backend/npm test`: 32 passaram, 0 falharam. Verificações `node --check` dos módulos alterados também passaram.
- **Decisões:** a integração reutiliza `ZelaApi`, mantém `sessionStorage` somente para autenticação, não implementa comentários, alteração de estado, histórico ou imagens, e não modifica o backend.
- **Pendências/impedimentos:** validação manual no navegador ainda recomendada; TASK-19 permanece pendente.
- **Próxima ação:** aguardar autorização para iniciar a TASK-19.
- **Commit/PR (se houver):** Nenhum.

### 2026-11-30 — TASK-19 — Integração frontend de comentários, estados, histórico e imagens
- **Objetivo:** integrar as funcionalidades restantes dos chamados ao frontend, sem modificar o backend nem iniciar a TASK-20.
- **Arquivos alterados:** `frontend/js/api.js`, `frontend/js/recursos.js`, `frontend/js/chamado-ui.js`, `frontend/js/novo-chamado.js`, `frontend/js/acompanhar.js`, `frontend/js/solicitante.js`, `frontend/js/tecnico.js`, `frontend/js/admin.js`, `zelaDocs/04-Gestao/Backlog_Implementacao_Backend.md`, `zelaDocs/04-Gestao/Estado Atual e Proximas Tarefas.md` e `zelaDocs/04-Gestao/Decisoes Tecnicas.md`.
- **Mudanças efetivas:** comentários, histórico e detalhes de anexos consultam a API; publicação de comentários e mudança de estado usam sessão real; o principal pode iniciar/concluir conforme as permissões retornadas; abertura e conclusão preservam JSON sem imagem e aceitam multipart opcional; imagens são validadas no cliente, enviadas sem boundary manual e baixadas como Blob autenticado com URL temporária revogada; falhas preservam os dados preenchidos.
- **Testes executados e resultado:** `node --check` dos oito módulos frontend alterados passou; `node --test tests/contrato-frontend.test.cjs tests/auth-frontend.test.cjs`: 12 testes passaram, 0 falharam; `backend/npm test`: 32 testes passaram, 0 falharam.
- **Decisões:** o backend permanece como fonte de verdade para autorização, estados, histórico e anexos; nenhum token é colocado em URL; comentários não são convertidos em eventos; o frontend usa `sessionStorage` apenas para autenticação e não mantém dados simulados nos fluxos integrados.
- **Pendências/impedimentos:** validação manual no navegador, incluindo responsividade e operação por teclado em 360 px e 1280 px, ainda é recomendada; não há pendência funcional identificada nos testes automatizados.
- **Próxima ação:** aguardar autorização para iniciar a TASK-20.
- **Commit/PR (se houver):** Nenhum.

### 2026-11-30 — TASK-20 — Auditoria e preparação da validação completa
- **Objetivo:** mapear a cobertura existente para BD-01 a BD-08, API-01 a API-13 e RF01–RF18/RNF01–RNF08, sem declarar aprovação sem execução verificável.
- **Arquivos alterados:** `backend/package.json`, `zelaDocs/04-Gestao/Relatorio de Validacao TASK-20.md` e este arquivo.
- **Mudanças efetivas:** criado relatório com ambiente, comandos, fixtures, matriz de rastreabilidade, situações não executadas, riscos e critérios para concluir a tarefa. Corrigido o script de teste para separar sequencialmente a integração HTTP dos testes que resetam o banco compartilhado.
- **Testes executados e resultado:** a primeira execução completa teve 18 aprovados e 14 falhos por interferência entre arquivos; depois o novo `npm test` passou 22 testes HTTP e 10 testes de banco/transação, totalizando 32 aprovados e 0 falhos. Os testes frontend informados anteriormente passaram 12/12.
- **Decisões:** manter TASK-20 desmarcada até validar PostgreSQL isolado, regressões, reinicialização, concorrência e verificações manuais do frontend. Não iniciar TASK-21.
- **Pendências/impedimentos:** BD-08 completo, viewport/teclado, mensagens visuais e recuperação de upload ainda aguardam evidência executada.
- **Próxima ação:** executar os comandos do relatório e enviar a saída completa.
- **Commit/PR (se houver):** Nenhum.

### 2026-11-30 — TASK-21 — Documentação, instalação e preparação da entrega final
- **Objetivo:** preparar instalação, execução, demonstração e avaliação acadêmica sem alterar a lógica de negócio.
- **Arquivos alterados:** `README.md`, `backend/README.md`, `backend/.env.example`, `backend/package.json`, `backend/scripts/seed-demo.js`, `backend/src/app.js`, `backend/tests/app.test.js`, `zelaDocs/04-Gestao/Checklist de Entrega Final.md`, `zelaDocs/04-Gestao/Roteiro de Demonstracao.md`, este arquivo e o backlog.
- **Mudanças efetivas:** documentados arquitetura real, pastas, dependências, Ubuntu 24.04, configuração de ambiente, portas, CORS, migrations, testes, endpoints, autorização, atribuição, estados, histórico e anexos; criado seed transacional/idempotente sem credenciais padrão; criado roteiro dos três perfis e checklist de entrega; corrigido o padrão de CORS para aceitar as duas origens locais documentadas quando `CORS_ORIGINS` não estiver definida, com teste de regressão.
- **Testes executados e resultado:** `git diff --check`, `node --check src/app.js` e `node --check tests/app.test.js` passaram; a instalação limpa demonstrativa aplicou migrations e executou o seed duas vezes; o backend iniciou e `/health` respondeu HTTP 200; a regressão backend 32/32 e frontend 12/12 foi executada, além de oito verificações `node --check`. A validação manual ainda aguarda execução.
- **Decisões:** o seed não apaga dados, recusa produção sem autorização, exige credenciais fornecidas localmente e não cria chamados fictícios. A documentação registra divergências e não altera fontes oficiais.
- **Pendências/impedimentos:** instalação em ambiente limpo, BD-08 completo, viewport 360/1280, teclado, estados visuais e demonstração real ainda não verificados.
- **Próxima ação:** executar os comandos de validação da TASK-21 e enviar as saídas; não marcar a tarefa sem evidência.
- **Commit/PR (se houver):** Nenhum.
