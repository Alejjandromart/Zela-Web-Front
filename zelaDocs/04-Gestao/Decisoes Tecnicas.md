---
tags: [zela, adr, decisoes]
---
# Decisões Técnicas

## Definições já presentes nas fontes
| Assunto | Definição | Fonte |
|---|---|---|
| Interface | HTML5, CSS3, JavaScript | [[Fonte - Escopo e Requisitos]] |
| Backend | Node.js + Express | [[Fonte - Escopo e Requisitos]] |
| Banco de dados | PostgreSQL | [[Fonte - Banco de Dados e API]] |
| API | Prefixo `/api/v1` | [[Fonte - Banco de Dados e API]] |
| Senhas | Hash Argon2id | [[Fonte - Banco de Dados e API]] |
| Sessão | Token opaco com duração de 8 horas, revogável | [[Fonte - Banco de Dados e API]] |

## Novas decisões (registrar após aprovação)
### ADR-001 — Organização física do backend
- **Status:** pendente.
- **Contexto:** frontend existente na branch `develop`.
- **Alternativas:** criar `backend/` no mesmo repositório ou usar repositório separado.
- **Decisão:** não definida.
- **Consequências:** a avaliar.
- **Aprovado por / data:** pendente.

### ADR-002 — Pool, migrations e banco de testes
- **Status:** implementado; validação de infraestrutura pendente.
- **Contexto:** a TASK-02 exige conexão PostgreSQL reutilizável, migrations reproduzíveis e transações seguras sem antecipar o schema do domínio.
- **Decisão:** usar `pg.Pool` em `backend/src/db/pool.js`, centralizar a seleção de configuração em `backend/src/db/config.js`, executar arquivos SQL numerados em `backend/migrations/` e registrar aplicações em `schema_migrations`. O helper `withTransaction` controla `BEGIN`, `COMMIT`, `ROLLBACK` e `release()`.
- **Banco de testes:** exigir `NODE_ENV=test` e um banco cujo nome termine em `_test`, configurado por `TEST_DATABASE_URL` ou `TEST_PG*`, separado do banco principal.
- **Consequências:** a TASK-02 não cria tabelas de negócio; a validação real depende de uma instância PostgreSQL isolada disponível no ambiente.
- **Aprovado por / data:** Codex / 2026-11-29; revisão da equipe pendente.

### ADR-003 — Schema relacional e migration canônica
- **Status:** implementado; validação PostgreSQL pendente.
- **Contexto:** a TASK-03 exige o modelo de 11 tabelas sem antecipar endpoints ou regras de serviço.
- **Decisão:** manter `backend/schema.sql` como definição canônica e referenciá-lo na migration `002_create_zela_schema.sql` pelo include suportado pelo executor Node. A tabela `schema_migrations` continua sendo criada pela migration 001.
- **Integridade:** usar UUIDs fornecidos pela aplicação, PK/FK explícitas, restrições de domínio, índice parcial para um único principal e unicidade de finalidade de anexo.
- **Consequências:** migrations do executor são reproduzíveis e o schema não depende de tabelas da TASK-04; a validação final requer PostgreSQL isolado.
- **Aprovado por / data:** Codex / 2026-11-29; revisão da equipe pendente.

### ADR-004 — Cadastro de solicitantes e hash de credenciais
- **Status:** implementado; validação concluída.
- **Contexto:** a TASK-05 exige autocadastro público, unicidade de e-mail normalizado e proteção da senha conforme RF01 e RNF08.
- **Decisão:** usar `argon2` com tipo `argon2id`, gerar o identificador com `crypto.randomUUID()`, normalizar o e-mail com `trim().toLowerCase()` e gravar a inserção dentro de `withTransaction`. A resposta expõe somente os dados públicos do usuário.
- **Integridade:** a constraint `usuarios_email_key` permanece como autoridade para duplicidade; sua violação é convertida em HTTP 409 sem expor SQL ou detalhes internos.
- **Consequências:** o login e a verificação da senha permanecem para a TASK-06; nenhum token ou sessão é criado no cadastro.
- **Aprovado por / data:** Codex / 2026-11-29; revisão da equipe pendente.

### ADR-005 — Sessões opacas para autenticação
- **Status:** implementado; validação concluída.
- **Contexto:** a TASK-06 exige autenticação por sessão com validade de 8 horas, revogação e armazenamento seguro sem JWT.
- **Decisão:** gerar tokens com `crypto.randomBytes(32).toString('base64url')`, armazenar somente o digest SHA-256 em `sessoes.token_hash`, consultar `expira_em` e `revogada_em` a cada requisição protegida e revogar a sessão no logout.
- **Consequências:** o token em claro existe apenas na resposta do login e na requisição do cliente; o banco nunca recebe o token original. A autorização por perfil permanece na TASK-07.
- **Aprovado por / data:** Codex / 2026-11-29; revisão da equipe pendente.

### ADR-006 — Autorização baseada em vínculos vigentes
- **Status:** implementado; validação concluída.
- **Contexto:** a TASK-07 exige aplicar a matriz de permissões por perfil, proprietário, técnico atualmente atribuído e principal atual, sem confiar em identificadores enviados pelo cliente.
- **Decisão:** reutilizar `authenticateRequest` e consultar o PostgreSQL em cada middleware de recurso. A leitura de chamado usa `solicitante_id` e `atribuicoes_vigentes`; ações exclusivas exigem `papel = 'principal'`. Recursos fora do conjunto acessível retornam 404, enquanto perfil inadequado ou colaborador em ação exclusiva retorna 403.
- **Consequências:** a remoção de uma atribuição bloqueia imediatamente novas requisições do técnico ao chamado. A autorização por perfil e recurso está disponível para os endpoints das próximas tarefas sem duplicar autenticação.
- **Aprovado por / data:** Codex / 2026-11-29; revisão da equipe pendente.

### ADR-007 — Catálogos com desativação e exclusão protegida por FK
- **Status:** implementado; validação concluída em 2026-11-29.
- **Contexto:** a TASK-08 exige CRUD de locais e categorias, preservação de chamados históricos e bloqueio da exclusão de cadastros vinculados, inclusive categorias usadas em especialidades técnicas.
- **Decisão:** listagens autenticadas retornam ativos por padrão; somente administradores consultam inativos ou todos e executam escritas. O PATCH altera nome e/ou ativo. O DELETE usa as FKs existentes com `ON DELETE RESTRICT` e traduz a violação `23503` para HTTP 409.
- **Consequências:** desativar não remove histórico e permite reativação; exclusões sem vínculos retornam 204; locais vinculados a chamados e categorias vinculadas a chamados ou a `tecnico_categorias` permanecem protegidos sem regras duplicadas no serviço.
- **Aprovado por / data:** Codex / 2026-11-29; revisão da equipe pendente.

### ADR-008 — Administração transacional de técnicos e especialidades
- **Status:** implementado; validação concluída em 2026-11-29.
- **Contexto:** a TASK-09 exige criar a identidade técnica, sua disponibilidade e suas categorias atendidas de forma consistente, rejeitando especialidades inexistentes, duplicadas ou inativas.
- **Decisão:** `POST /tecnicos` executa a criação em `withTransaction`, validando categorias ativas antes das inserções. `PATCH` bloqueia o registro técnico, valida a nova lista e substitui integralmente `tecnico_categorias` na mesma transação. O GET consulta somente dados persistidos e aplica filtros administrativos no PostgreSQL.
- **Consequências:** falhas de categoria ou persistência não deixam usuário técnico parcial; lista vazia remove especialidades sem apagar o técnico; alterações não modificam atribuições vigentes de chamados.
- **Aprovado por / data:** Codex / 2026-11-29; revisão da equipe pendente.

### ADR-009 — Cadastro e consulta de chamados em etapas
- **Status:** implementado; validação concluída em 2026-11-29.
- **Contexto:** a TASK-10 exige abertura e consulta de chamados sem antecipar a atribuição automática, imagens, alterações de estado ou comentários das tarefas posteriores.
- **Decisão:** o POST aceita JSON sem imagem, autentica o solicitante, valida referências ativas e grava somente o chamado aberto dentro de transação. As consultas aplicam autorização no PostgreSQL, calculam `ultima_movimentacao_em` a partir de abertura e eventos, retornam equipe vazia quando não há atribuição e calculam totais administrativos antes do filtro de estado.
- **Consequências:** a integração futura da TASK-11 pode atribuir o principal sem alterar o contrato de abertura; a TASK-16 poderá adicionar anexos sem mudar a representação pública de `anexos`; chamados fora do conjunto acessível continuam ocultos com 404 no detalhe.
- **Aprovado por / data:** Codex / 2026-11-29; revisão da equipe pendente.

### ADR-010 — Distribuição automática serializável por categoria
- **Status:** implementado; validação concluída em 2026-11-29.
- **Contexto:** a TASK-11 exige escolher automaticamente um técnico principal elegível na abertura, sem corrida entre chamados simultâneos e sem atribuição fictícia quando não houver técnico compatível.
- **Decisão:** selecionar técnicos com `disponivel = true` e especialidade na categoria ativa; ordenar por menor carga de chamados em `aberto`/`em_atendimento`, contando cada chamado uma vez por técnico, depois por ausência de atribuições, última atribuição mais antiga e UUID. A categoria é bloqueada com `FOR UPDATE` dentro de transação `SERIALIZABLE`; conflitos `40001`/`40P01` repetem a operação completa até três retries.
- **Histórico e atomicidade:** a atribuição principal e o evento mínimo `inclusao_tecnico` com origem `automatica` e `autor_id` nulo são gravados na mesma transação do chamado. Falha em qualquer etapa provoca rollback; sem técnico elegível, o chamado permanece aberto com equipe vazia.
- **Consequências:** a escolha é determinística e segura para aberturas concorrentes; a gestão manual de equipe e a consulta completa do histórico continuam pertencendo às TASK-12/TASK-13.
- **Aprovado por / data:** Codex / 2026-11-29; revisão da equipe pendente.

### ADR-011 — Gestão de equipe com versão e bloqueio do chamado
- **Status:** implementado; validação concluída em 2026-11-29.
- **Contexto:** a TASK-12 exige alterações administrativas de equipe sem corrida de atualizações, preservando vínculos mantidos e ocultando imediatamente chamados de técnicos removidos.
- **Decisão:** `PUT /chamados/{id}/equipe` executa em transação `SERIALIZABLE` e bloqueia o chamado com `FOR UPDATE`. A composição atual é comparada antes da versão: reenvio idêntico é idempotente; composição divergente com versão antiga retorna `409 EQUIPE_DESATUALIZADA`. A versão é a contagem de eventos de inclusão, remoção e troca de principal.
- **Integridade e histórico:** técnicos precisam existir, mas disponibilidade e categoria não limitam atribuição manual. A equipe preenchida tem um principal e membros distintos; equipe vazia só é aceita em `aberto`. Inclusões, remoções e trocas registram eventos humanos com `autor_id` da sessão, na mesma transação da alteração.
- **Consequências:** `atribuido_em` é preservado para membros mantidos, o estado do chamado não é alterado e a autorização por vínculos vigentes passa a refletir a remoção após o commit. A consulta completa de histórico permanece na TASK-13.
- **Aprovado por / data:** Codex / 2026-11-29; revisão da equipe pendente.

### ADR-012 — Serviço consolidado e consulta autorizada de histórico
- **Status:** implementado; validação concluída em 2026-11-29.
- **Contexto:** as TASK-11 e TASK-12 já registravam eventos mínimos, e a TASK-13 exige consolidar os quatro tipos previstos, garantir autoria/origem e disponibilizar consulta autorizada sem antecipar a mudança de estado.
- **Decisão:** centralizar a escrita em `insertHistoryEvent`, recebendo tipo, origem, autor, técnicos e estados anteriores/novos. A rota `GET /chamados/{id}/historico` reutiliza `requireChamadoAccess`, consulta somente o chamado autorizado e pagina em ordem crescente por `ocorrido_em` e ID.
- **Integridade:** eventos humanos recebem `autor_id` da sessão; automáticos recebem `autor_id` nulo. As escritas permanecem na mesma transação das alterações de equipe, e falha no histórico provoca rollback. A versão da equipe continua contando apenas inclusão, remoção e troca de principal.
- **Consequências:** comentários não entram no histórico nem alteram a última movimentação; `mudanca_estado` fica suportado pelo serviço para a TASK-14, sem implementar ainda a rota de mudança de estado.
- **Aprovado por / data:** Codex / 2026-11-29; revisão da equipe pendente.

### ADR-013 — Transições de estado protegidas pelo principal atual
- **Status:** implementado; validação concluída em 2026-11-29.
- **Contexto:** a TASK-14 exige iniciar e concluir chamados somente pelo principal vigente, com transição sequencial, nota obrigatória e histórico atômico.
- **Decisão:** `PATCH /api/v1/chamados/{id}/estado` usa transação `SERIALIZABLE`, bloqueia o chamado com `FOR UPDATE` e revalida o perfil e o papel vigente após o bloqueio. Atualizações para atendimento e conclusão usam comandos SQL parametrizados distintos; a conclusão grava nota e `concluido_em`.
- **Integridade e histórico:** cada transição grava `mudanca_estado` com origem humana, autor da sessão e estados anterior/novo na mesma transação. Falha no evento desfaz a alteração; estado concluído é final e a equipe vigente permanece consultável.
- **Consequências:** colaboradores recebem 403, técnicos removidos recebem 404 e perfis não técnicos recebem 403. Imagens de conclusão permanecem para a TASK-16 e comentários para a TASK-15.
- **Aprovado por / data:** Codex / 2026-11-29; revisão da equipe pendente.

### ADR-014 — Comentários autorizados sem efeito na movimentação
- **Status:** implementado; validação concluída em 2026-11-29.
- **Contexto:** a TASK-15 exige comentários para solicitante proprietário, técnicos atualmente atribuídos e administrador, preservando a movimentação do chamado.
- **Decisão:** as rotas `GET/POST /api/v1/chamados/{id}/comentarios` reutilizam `requireChamadoAccess`; o POST usa exclusivamente `req.auth.user.id`, grava UUID v4 e conteúdo validado em consulta parametrizada, e o GET pagina por `criado_em ASC, id ASC`.
- **Integridade:** comentários não inserem eventos em `eventos_historico`, não alteram `ultima_movimentacao_em`, estado, equipe ou `equipe_versao`. A remoção de uma atribuição revoga o acesso pela consulta de vínculos vigente.
- **Consequências:** edição e exclusão não são expostas por não integrarem o contrato; imagens e anexos continuam na TASK-16.
- **Aprovado por / data:** Codex / 2026-11-29; revisão da equipe pendente.

### ADR-015 — Anexos de imagem em PostgreSQL com multipart opcional
- **Status:** implementado; validação concluída em 2026-11-29.
- **Contexto:** a TASK-16 exige imagens opcionais na abertura e conclusão, validação do conteúdo real, limite de 5 MiB, armazenamento em `bytea` e download protegido, sem alterar o frontend.
- **Decisão:** usar `busboy` para processar `multipart/form-data`, limitar o campo `imagem` a 5 MiB e validar assinaturas JPEG/PNG no backend. O conteúdo é inserido em `anexos` junto da operação principal dentro da mesma transação; JSON sem imagem segue pelo fluxo existente.
- **Integridade e acesso:** as finalidades `abertura` e `conclusao` continuam protegidas pela unicidade existente. O download consulta o anexo condicionado ao `chamado_id` e reutiliza a autorização por recurso; bytes não são incluídos nas respostas JSON.
- **Consequências:** arquivos inválidos retornam 415, arquivos acima do limite retornam 413 e falhas posteriores desfazem chamado, estado, histórico e anexo. O frontend permanece inalterado e a integração de interface fica para as tarefas posteriores.
- **Aprovado por / data:** Codex / 2026-11-29; revisão da equipe pendente.

### ADR-016 — Cliente HTTP e sessão de autenticação no frontend
- **Status:** implementado; validação automatizada concluída em 2026-11-29; validação manual recomendada.
- **Contexto:** a TASK-17 exige substituir somente a autenticação simulada do frontend pelos endpoints reais da TASK-05/TASK-06, preservando telas, dados demonstrativos e o contrato de perfis.
- **Decisão:** criar `frontend/js/api.js` como cliente `fetch` reutilizável, com base URL configurável por `window.ZELA_API_BASE_URL` ou `data-api-base`, serialização JSON, tratamento de erros e Bearer. O token opaco e o usuário público ficam em `sessionStorage` apenas para a sessão da aba; `/auth/me` é consultado na restauração e o backend é a fonte de verdade do perfil.
- **Segurança e escopo:** 401 remove o estado local e impede o acesso protegido; logout chama `/auth/logout` antes da limpeza. Senhas e tokens não são registrados. O risco de XSS do armazenamento em `sessionStorage` permanece documentado e será reduzido futuramente por uma estratégia de cookie HttpOnly se o contrato permitir. Chamados e demais recursos continuam fora da integração.
- **Consequências:** login/cadastro/logout deixam de usar contas demonstrativas; administradores, técnicos e solicitantes são redirecionados conforme `usuario.perfil` retornado pela API. A validação manual no navegador fica recomendada para a demonstração final.
- **Aprovado por / data:** Codex / 2026-11-29; revisão da equipe pendente.

### ADR-017 — Integração gradual dos recursos reais no frontend
- **Status:** implementado; validação automatizada concluída em 2026-11-30; validação manual recomendada.
- **Contexto:** a TASK-18 exige substituir dados simulados de cadastros, técnicos, chamados e equipes sem antecipar comentários, estados, histórico ou imagens da TASK-19.
- **Decisão:** criar `frontend/js/recursos.js` sobre o cliente HTTP existente, preservando metadados de paginação quando necessário. As telas administrativas usam os endpoints reais; a abertura usa somente JSON sem imagem; listagens de solicitante/técnico e detalhes consultam o backend; a edição de equipe envia a composição completa.
- **Concorrência e segurança:** conflitos `EQUIPE_DESATUALIZADA` não sobrescrevem a composição atual. O frontend recarrega o chamado, preserva o rascunho e exige confirmação explícita antes de reenviar com a nova versão. Permissões e fonte de verdade permanecem no backend.
- **Consequências:** o layout e a navegação existentes são preservados, mas os fluxos ainda não integrados pela TASK-19 continuam fora da API. A validação manual deve confirmar o fluxo real com frontend, backend e PostgreSQL ativos.
- **Aprovado por / data:** Codex / 2026-11-30; revisão da equipe pendente.

### ADR-018 — Integração frontend de comentários, estados, histórico e imagens
- **Status:** implementado; validação automatizada concluída em 2026-11-30; validação manual recomendada.
- **Contexto:** a TASK-19 exige integrar as operações restantes dos chamados sem duplicar regras do backend e sem expor tokens ou dados sensíveis.
- **Decisão:** reutilizar `ZelaApi` e `ZelaRecursos` para comentários, histórico, estados e anexos. Operações sem imagem continuam em JSON; operações com imagem usam `FormData`, deixando o navegador definir o boundary. O conteúdo real de JPEG/PNG e o limite de 5 MiB são verificados preventivamente no frontend, mantendo a validação do backend como autoridade.
- **Segurança e consistência:** downloads usam `fetch` autenticado e Blob com URL temporária revogada; nenhum token aparece em URL. O frontend não altera permissões, estados, histórico ou composição localmente e preserva formulários quando uploads falham.
- **Consequências:** o fluxo visual agora consulta dados reais para comentários, histórico, estados e anexos, enquanto a API continua responsável pela autorização e pelas transações. A validação manual de navegador e responsividade permanece recomendada antes da demonstração final.
- **Aprovado por / data:** Codex / 2026-11-30; revisão da equipe pendente.

### ADR-019 — Seed demonstrativo e documentação de entrega
- **Status:** preparado; validação de instalação limpa e demonstração pendente em 2026-11-30.
- **Contexto:** a TASK-21 exige uma preparação reproduzível sem credenciais, dados locais não versionados ou operações destrutivas.
- **Decisão:** criar `backend/scripts/seed-demo.js`, chamado por `npm run db:seed:demo`, com variáveis `DEMO_*` obrigatórias, IDs demonstrativos determinísticos, Argon2id, transação e `ON CONFLICT` idempotente. O seed não cria chamados e não executa em produção sem `ALLOW_DEMO_SEED=1`.
- **Consequências:** outra pessoa consegue preparar contas, local, categoria e especialidade seguindo o README, mas deve fornecer credenciais locais e abrir chamados pela API/interface para exercitar as regras reais. A documentação mantém explícitas as pendências da TASK-20 e da validação visual.
- **Aprovado por / data:** Codex / 2026-11-30; revisão da equipe pendente.

### ADR-020 — Origens locais padrão para demonstração
- **Status:** implementado; validação manual pendente em 2026-11-30.
- **Contexto:** o frontend servido em `127.0.0.1:8000` recebia `500` quando `CORS_ORIGINS` não estava definida, embora essa seja a configuração padrão documentada para a demonstração local.
- **Decisão:** aceitar somente `http://127.0.0.1:8000` e `http://localhost:8000` como origens padrão quando não houver configuração explícita. Ambientes externos continuam obrigados a definir `CORS_ORIGINS`.
- **Consequências:** o login local funciona sem exigir configuração adicional de CORS; origens de rede local ou produção continuam precisando ser configuradas explicitamente. O erro interno permanece registrado apenas no log de desenvolvimento, sem expor detalhes na resposta HTTP.
- **Aprovado por / data:** Codex / 2026-11-30; revisão da equipe pendente.

> [!important] Controle de mudanças
> Não alterar requisitos ou contrato em silêncio. Se o código divergir, documentar o fato, discutir com a equipe e atualizar a fonte mediante aprovação.
