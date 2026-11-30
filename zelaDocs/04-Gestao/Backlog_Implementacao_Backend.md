# Zela — Backlog de Implementação do Backend

> **Estado inicial (29/11/2026):** frontend demonstrativo pronto, backend vazio; suíte de frontend informada como aprovada (1 suíte, 0 falhas). Nenhuma tarefa de backend está validada.
>
> **Referências normativas:** `zelaDocs/01-Fontes/Fonte - Escopo e Requisitos.md` (v1.3) e `zelaDocs/01-Fontes/Fonte - Banco de Dados e API.md` (v1.1).
>
> **Stack obrigatória:** Node.js, Express, PostgreSQL; rotas sob `/api/v1`; HTML/CSS/JS existentes no frontend.
>
> **Como usar:** cada `TASK` pode ser entregue separadamente ao Codex. Marque `[x]` somente após implementação, execução de testes e revisão. Atualize `zelaDocs/04-Gestao/Estado Atual e Proximas Tarefas.md` após cada tarefa. Não realizar merge sem autorização.

## Fase 0 — Preparação

### TASK-01 — Criar a base do backend
- [x] Inicializar `backend/package.json` e definir scripts `dev`, `start`, `test` e `db:migrate` (ou equivalente documentado).
- [x] Criar aplicação Express, rota de verificação de saúde fora ou dentro do prefixo (somente rota auxiliar, sem alterar o contrato), middlewares e tratamento centralizado de erros.
- [x] Usar variáveis de ambiente (`.env.example` sem segredos) e configurar CORS para origem do frontend de desenvolvimento.
- [x] Documentar execução no Ubuntu e manter `frontend/` intacto.
- **Aceite:** servidor inicia; requisição de saúde responde; código organizado; sem segredos versionados.
- **Depende de:** nenhuma.

### TASK-02 — Configurar PostgreSQL, migrations e transações
- [x] Criar pool de conexões e mecanismo de migrations SQL reproduzíveis.
- [x] Implementar helper transacional com rollback e fechamento de conexão em falhas.
- [x] Criar estratégia de banco de teste isolado e dados de teste determinísticos.
- **Aceite:** aplicação conecta ao PostgreSQL; migrations executam em banco vazio; falha transacional não persiste dados.
- **Depende de:** TASK-01.

**Status em 2026-11-29:** concluída e validada em PostgreSQL isolado Docker; migrations, conexão, COMMIT e ROLLBACK passaram nos testes.

### TASK-03 — Implementar `schema.sql` fiel ao modelo
- [x] Criar tabelas `usuarios`, `tecnicos`, `tecnico_categorias`, `locais`, `categorias`, `chamados`, `atribuicoes_vigentes`, `comentarios`, `anexos`, `eventos_historico` e `sessoes`.
- [x] Implementar UUID v4 gerado no servidor, PK/FK, domínios, `CHECK`, unicidade de email normalizado, token de sessão e `(chamado_id, finalidade)` para anexos.
- [x] Criar índice único parcial que permita **no máximo um principal por chamado**; validar no serviço as condições que exigem um principal.
- [x] Garantir nota/data de conclusão e vínculos protegidos conforme a especificação.
- **Aceite:** casos BD-01, BD-02 e BD-04; migrations reproduzíveis.
- **Depende de:** TASK-02.

**Status em 2026-11-29:** concluída e validada em PostgreSQL isolado Docker. As duas execuções de migration foram verificadas e os testes de integridade passaram.

### TASK-04 — Padronizar contrato HTTP, validação e erros
- [x] Prefixo `/api/v1`, JSON UTF-8, `snake_case`, UUIDs e datas ISO 8601 UTC.
- [x] Implementar validação de entrada, paginação (`pagina` 1, `limite` 20, máximo 100), formato de resposta e erros documentados.
- [x] Distinguir 400 (malformado), 401, 403, 404, 409, 413, 415, 422 e 500; não vazar detalhes internos.
- **Aceite:** testes de formato e API-12.
- **Depende de:** TASK-01, TASK-02.

**Status em 2026-11-29:** concluída e validada; testes de contrato HTTP, validação, paginação, mídia e erros passaram.

## Fase 1 — Identidade e cadastros

### TASK-05 — Cadastro de solicitantes
- [x] `POST /api/v1/auth/cadastro` público com `nome`, `email`, `senha`.
- [x] Validar senha de **4 a 8 caracteres**, normalizar e-mail e criar perfil `solicitante`.
- [x] Guardar hash Argon2id, nunca senha em claro; rejeitar duplicidade.
- **Aceite:** 201 válido; 422 senha 3/9; duplicidade tratada; teste de hash.
- **Depende de:** TASK-03, TASK-04. **Requisitos:** RF01, RNF08; API-01.

**Status em 2026-11-29:** concluída e validada; cadastro, validações, normalização, duplicidade e armazenamento Argon2id passaram nos testes.

### TASK-06 — Login, sessão, `me` e logout
- [x] `POST /auth/login`, `GET /auth/me`, `POST /auth/logout`.
- [x] Gerar token **opaco** com validade de **8 horas**, armazenando apenas hash do token em `sessoes`.
- [x] Autenticar por `Authorization: Bearer`; verificar expiração e revogação a cada rota protegida.
- [x] Revogar sessão no logout; responder 401 para credenciais/token inválidos.
- **Aceite:** API-02 e BD-08; token revogado não pode ser reutilizado.
- **Depende de:** TASK-05. **Requisitos:** RF02, RNF01.

**Status em 2026-11-29:** concluída e validada; login, autenticação Bearer, `/me`, expiração, logout e revogação passaram em PostgreSQL isolado.

### TASK-07 — Middleware de perfis e autorização por recurso
- [x] Middleware de autenticação e helpers de autorização por solicitante autor, técnico **atualmente atribuído**, principal atual e administrador.
- [x] Respeitar a matriz da seção 4.7; retornar 404 quando um chamado está fora do conjunto acessível, conforme contrato.
- [x] Testar revogação de acesso após remoção de técnico da equipe.
- **Aceite:** matriz de acesso testada, sem confiar em perfil/autor enviados pelo cliente.
- **Depende de:** TASK-06. **Requisitos:** RF10, RF11, RNF01.

**Status em 2026-11-29:** concluída e validada; perfis, proprietário, vínculos vigentes, principal atual e distinção 401/403/404 passaram nos testes com PostgreSQL isolado.

### TASK-08 — CRUD de locais e categorias
- [x] `GET/POST /locais` e `/categorias`, `PATCH/DELETE /locais/{id}` e `/categorias/{id}`.
- [x] Consultas de ativos para autenticados; inativos/todos apenas para administrador; escrita só administrador.
- [x] Impedir exclusão de cadastros vinculados (409); permitir desativação e reativação sem perder histórico.
- **Aceite:** API-04, BD-05; cadastro inativo não permite novo chamado.
- **Depende de:** TASK-07. **Requisitos:** RF04.

**Status em 2026-11-29:** concluída e validada; CRUD, permissões, filtros, paginação, desativação/reativação e exclusões bloqueadas por vínculos passaram em PostgreSQL isolado.

### TASK-09 — Administração de técnicos
- [x] `GET/POST /tecnicos` e `PATCH /tecnicos/{id}` apenas para administrador.
- [x] Criar usuário técnico e especialização na **mesma transação**.
- [x] Gerenciar disponibilidade (padrão `false`) e categorias; validar categorias ativas ao configurar novas especialidades.
- [x] `categoria_ids` enviada substitui lista anterior; aceitar lista vazia.
- **Aceite:** API-03; filtros por disponibilidade/categoria; não alterar retroativamente equipes vigentes.
- **Depende de:** TASK-08. **Requisitos:** RF03.

**Status em 2026-11-29:** concluída e validada; administração de técnicos, hash Argon2id, especialidades, filtros, paginação, transações, rollback e autorização passaram em PostgreSQL isolado.

## Fase 2 — Chamados e distribuição

### TASK-10 — Cadastro e consulta de chamados
- [x] `POST /chamados`, `GET /chamados`, `GET /chamados/{id}`.
- [x] Apenas solicitante abre chamado; autor vem da sessão; validar local/categoria ativos; estado inicial `aberto`.
- [x] Consultas conforme perfil; filtros `estado`, `local_id`, `categoria_id`; paginação e desempate por ID.
- [x] Calcular `ultima_movimentacao_em` com abertura/eventos (não comentários).
- [x] Para administrador, calcular totais por estado aplicando local e categoria antes do filtro de estado.
- **Aceite:** resposta fiel à seção 4.5, API-08; nenhum acesso cruzado.
- **Depende de:** TASK-08, TASK-09. **Requisitos:** RF05, RF06, RF10, RF11, RF16.

**Status em 2026-11-29:** concluída e validada para cadastro e consulta sem imagem e sem atribuição automática; esses recursos permanecem explicitamente nas TASK-11 e TASK-16.

### TASK-11 — Atribuição automática do técnico principal
- [x] Na abertura, filtrar técnicos disponíveis que atendam à categoria.
- [x] Escolher **menor carga** de chamados abertos/em atendimento, contando cada chamado uma vez por técnico (principal ou colaborador).
- [x] Desempate: nunca atribuído → atribuído há mais tempo → menor UUID.
- [x] Sem elegível: abrir com equipe vazia e retornar 201.
- [x] Executar criação, atribuição e evento de histórico atomicamente, com isolamento `SERIALIZABLE` e retry integral quando houver falha de serialização.
- **Aceite:** API-05 e BD-07; seleção e histórico corretos sob concorrência.
- **Depende de:** TASK-10, TASK-13 (histórico transacional mínimo pode ser implementado junto). **Requisitos:** RF07, RF08, RF15.

**Status em 2026-11-29:** concluída e validada. A abertura seleciona o principal automaticamente quando há técnico elegível, registra atribuição e evento automático na mesma transação, e mantém equipe vazia quando não há elegíveis.

### TASK-12 — Gerenciamento manual de equipe e controle de concorrência
- [x] `PUT /chamados/{id}/equipe` para administrador, apenas chamados `aberto`/`em_atendimento`.
- [x] Aceitar `equipe_versao`, `principal_id`, `colaborador_ids`; permitir técnicos cadastrados independentemente da disponibilidade/categoria.
- [x] Garantir membros distintos e um principal quando equipe preenchida; equipe vazia apenas em chamado aberto.
- [x] Calcular `equipe_versao` pelo número de eventos de inclusão/remoção/troca.
- [x] Serializar alterações com bloqueio do chamado; versão antiga + composição diferente → **409 `EQUIPE_DESATUALIZADA`**.
- [x] Reenvio de composição idêntica, mesmo com versão antiga, retorna 200 sem eventos novos.
- **Aceite:** API-06, API-13, BD-02, BD-03; técnico removido perde acesso.
- **Depende de:** TASK-10, TASK-13. **Requisitos:** RF09, RF15.

**Status em 2026-11-29:** concluída e validada. A equipe manual é atualizada atomicamente por administradores, com controle de versão, histórico, idempotência e bloqueio concorrente.

### TASK-13 — Histórico transacional de equipe e estado
- [x] Persistir eventos `inclusao_tecnico`, `remocao_tecnico`, `troca_principal` e `mudanca_estado`.
- [x] Guardar data, origem (`humana`/`automatica`), autor quando humano, IDs e valores anteriores/novos apropriados.
- [x] Implementar `GET /chamados/{id}/historico` com autorização, ordenação antiga→nova e paginação.
- [x] Gravar evento **na mesma transação** da operação; falha no histórico deve cancelar a alteração.
- **Aceite:** BD-06 e API-09; comentário não gera movimentação.
- **Depende de:** TASK-07, TASK-10. **Requisitos:** RF15, RNF03.

**Status em 2026-11-29:** concluída e validada. O serviço consolidado registra os quatro tipos de evento, preserva autoria/origem, mantém atomicidade das alterações e disponibiliza histórico autorizado e paginado.

### TASK-14 — Iniciar e concluir chamados
- [x] `PATCH /chamados/{id}/estado` somente para **principal atual**.
- [x] Permitir apenas `aberto → em_atendimento → concluido`; conclusão é final.
- [x] Na conclusão, exigir `nota_conclusao` (1–5.000 caracteres), definir `concluido_em` e registrar evento.
- [x] Usar mesmo bloqueio de linha que a gestão de equipe, evitando corrida de permissões.
- **Aceite:** API-07 e BD-06; salto de estado 409; ausência de nota 422; colaborador 403.
- **Depende de:** TASK-12, TASK-13. **Requisitos:** RF13, RF14.

**Status em 2026-11-29:** concluída e validada. O principal atual pode iniciar e concluir chamados com transições sequenciais, nota obrigatória, histórico transacional e equipe preservada após a conclusão.

## Fase 3 — Comentários e imagens

### TASK-15 — Comentários
- [x] `GET/POST /chamados/{id}/comentarios` com autorização.
- [x] Conteúdo de 1–2.000 caracteres; autor vem da sessão.
- [x] Ordenação antiga→nova e paginação; não modificar `ultima_movimentacao_em`.
- **Aceite:** API-09; autoria e acesso corretos.
- **Depende de:** TASK-10, TASK-07. **Requisitos:** RF12.

**Status em 2026-11-29:** concluída e validada. Comentários autorizados são criados com autoria da sessão, listados de forma paginada e cronológica, sem alterar estado, equipe, movimentação ou histórico.

### TASK-16 — Imagens na abertura, conclusão e download
- [x] Suportar `multipart/form-data` na abertura e na conclusão, além de JSON sem imagem.
- [x] Validar conteúdo real JPEG/PNG, até **5 MiB**; responder 413 ou 415 conforme contrato.
- [x] Armazenar em `anexos.conteudo bytea`, finalidades `abertura` e `conclusao`, no máximo uma de cada.
- [x] `GET /chamados/{id}/anexos/{anexo_id}` com autorização e conferência de vínculo.
- [x] Falha de anexo cancela a operação, sem deixar dados parciais; JSON sem imagem permanece disponível.
- **Aceite:** API-10, API-11, BD-04, BD-06.
- **Depende de:** TASK-10, TASK-14. **Requisitos:** RF05, RF14, RF17, RF18.

**Status em 2026-11-29:** concluída e validada. Abertura e conclusão aceitam JSON ou multipart com JPEG/PNG real de até 5 MiB; anexos são persistidos em `bytea` atomicamente e o download exige autorização.

## Fase 4 — Integração com o frontend

### TASK-17 — Criar cliente HTTP no frontend
- [x] Mapear onde `acesso.js`, `chamados.js`, `equipes.js` e demais módulos usam `sessionStorage`/`IndexedDB`; somente o estado de autenticação foi substituído nesta tarefa.
- [x] Criar módulo cliente da API com base URL, Bearer token, tratamento uniforme de erros e serialização.
- [x] Migrar login/cadastro/logout e validação da sessão atual, mantendo telas e design.
- **Aceite:** autenticação usa a API; não usa dados fictícios em fluxos migrados.
- **Depende de:** TASK-06, TASK-07.

**Status em 2026-11-29:** concluída e validada por testes automatizados. A validação manual no navegador permanece recomendada antes da demonstração final.

### TASK-18 — Integrar cadastros, chamados e equipe
- [x] Substituir dados simulados pelos endpoints de técnicos, locais, categorias e chamados.
- [x] Integrar filtros, paginação, detalhes, atribuição e edição de equipe.
- [x] Preservar rascunho e mostrar diferenças no `409 EQUIPE_DESATUALIZADA`; exigir confirmação após recarregar.
- **Aceite:** cenários reais de solicitante/técnico/admin funcionam em sequência.
- **Depende de:** TASK-08 a TASK-12, TASK-17.

**Status em 2026-11-30:** concluída e validada pelos testes automatizados do frontend (12/12) e do backend (32/32). A integração usa os endpoints reais para cadastros, técnicos, chamados e equipes; comentários, estados, histórico e imagens permanecem no escopo da TASK-19.

### TASK-19 — Integrar comentários, estados, histórico e fotos
- [x] Conectar comentários, mudança de estado, histórico e anexos aos endpoints reais.
- [x] Preservar formulários após falha no anexo e permitir envio sem foto.
- [x] Garantir acesso e visualização corretos quando o técnico é removido da equipe.
- **Aceite:** fluxo completo abertura → atribuição → atendimento → conclusão → consulta.
- **Depende de:** TASK-13 a TASK-18.

**Status em 2026-11-30:** concluída e validada pelas verificações de sintaxe do frontend, pelos testes automatizados do frontend (12/12) e pela regressão automatizada do backend (32/32). A validação manual no navegador, incluindo responsividade em 360 px e 1280 px, permanece recomendada antes da demonstração final.

## Fase 5 — Qualidade e entrega

### TASK-20 — Testes automatizados da API e do banco
- [ ] Testar cenários **BD-01 a BD-08** e **API-01 a API-13** do documento técnico.
- [ ] Incluir testes de autorização, validação, rollback, concorrência e upload.
- [ ] Executar também `tests/contrato-frontend.test.cjs` e registrar resultados reais.
- **Aceite:** testes passam em banco isolado; falhas são documentadas, não ocultadas.
- **Depende de:** TASK-05 a TASK-19.

### TASK-21 — README, instalação e demonstração
- [ ] Documentar instalação no Ubuntu, variáveis de ambiente, criação do PostgreSQL, migrations, execução de backend e frontend.
- [ ] Preparar dados de demonstração sem credenciais reais e conferir responsividade em 360 e 1280 px.
- [ ] Verificar fluxo dos três perfis e reunir evidências para a apresentação.
- [ ] Atualizar `zelaDocs/04-Gestao/Estado Atual e Proximas Tarefas.md`, a rastreabilidade e o histórico das decisões.
- **Aceite:** outra pessoa consegue inicializar e demonstrar o Zela seguindo apenas o README.
- **Depende de:** TASK-20.

**Status em 2026-11-30:** documentação, roteiro, checklist e seed demonstrativo foram preparados. A tarefa permanece em validação até a instalação em ambiente limpo, a demonstração manual e as pendências da TASK-20 receberem evidência.

---

## Critérios gerais para concluir cada TASK

- [ ] Código implementado sem quebrar o frontend existente.
- [ ] Critérios específicos de aceite verificados.
- [ ] Testes executados (resultado e comando registrados).
- [ ] Documento de estado atualizado com arquivos alterados, decisões e pendências.
- [ ] Nenhuma alteração de escopo sem registro e concordância da equipe.
- [ ] Commit em branch de trabalho; **não fazer merge automaticamente**.

## Sugestão de trabalho com o Codex

> Implemente somente a TASK-XX de `zelaDocs/04-Gestao/Backlog de Implementacao do Backend.md`. Antes de modificar arquivos, leia o `AGENTS.md`, o índice do Obsidian, a nota de estado atual e as seções correspondentes das duas fontes integrais. Inspecione o código, apresente um plano curto, implemente a tarefa, execute testes pertinentes e atualize a nota de estado. Não faça merge. Não marque a tarefa concluída sem validação.

## Notas de consistência

- **Não usar JWT por padrão:** o contrato exige sessão opaca revogável de 8 horas.
- **Não armazenar fotos apenas no filesystem:** o contrato exige `bytea` no PostgreSQL.
- **Não atualizar última movimentação por comentários:** apenas abertura e eventos de equipe/estado.
- **Não substituir concorrência real por checagem só no frontend:** a versão da equipe deve ser verificada no servidor, sob bloqueio.
- **Segurança de senhas:** o documento acadêmico exige 4–8 caracteres; siga o contrato para a avaliação, mas registre essa limitação como decisão/risko e não a adote em produção.
- **Sequência de implementação:** a TASK-13 fornece infraestrutura de eventos usada nas TASK-11 e TASK-12; pode ser antecipada, mantendo suas dependências de identidade e chamados.
