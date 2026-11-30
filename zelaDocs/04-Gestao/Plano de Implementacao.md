---
tags: [zela, planejamento]
---
# Plano de Implementação do Backend

> [!warning] Plano proposto, não progresso confirmado
> As caixas abaixo não significam que código foi escrito. Atualize após conferir commits e executar testes.

## Etapa 0 — Preparação
- [ ] Conferir frontend existente, documentos e branch correta.
- [ ] Alinhar onde o backend ficará no repositório.
- [ ] Registrar decisões em [[Decisoes Tecnicas]].

## Etapa 1 — Base da API e banco
- [ ] Configurar Node.js + Express, prefixo `/api/v1`.
- [ ] Criar `schema.sql` com constraints e relacionamentos da [[Banco de Dados|modelagem]].
- [ ] Configurar conexão PostgreSQL por variáveis de ambiente.
- [ ] Criar testes de conexão e integridade.

## Etapa 2 — Contas e segurança (RF01–RF03)
- [ ] Cadastro de solicitante, login, `GET /auth/me`, logout.
- [ ] Hash de senhas Argon2id e sessões revogáveis.
- [ ] Controle de acesso no servidor.

## Etapa 3 — Cadastros auxiliares (RF03–RF04)
- [ ] Técnicos e especialidades/disponibilidade.
- [ ] Locais e categorias, inclusive bloqueio de exclusão com vínculo.

## Etapa 4 — Abertura/consultas (RF05–RF08, RF10, RF11, RF16)
- [ ] Abrir chamado e consultar conforme perfil.
- [ ] Seleção automática e concorrência.
- [ ] Filtros, paginação e totais da fila.

## Etapa 5 — Equipe e atendimento (RF09, RF13–RF15)
- [ ] Alterações de equipe, `equipe_versao`, tratamento de conflitos.
- [ ] Início e conclusão pelo principal vigente.
- [ ] Histórico transacional.

## Etapa 6 — Colaboração e anexos (RF12, RF17–RF18)
- [ ] Comentários com autoria da sessão.
- [ ] JPEG/PNG no PostgreSQL, limite 5 MiB e acesso autorizado.
- [ ] Falhas de anexo sem perda de dados na interface.

## Etapa 7 — Integração e validação
- [ ] Integrar cada fluxo de [[Estado do Frontend]] à API.
- [ ] Executar casos BD/API da seção 6 de [[Fonte - Banco de Dados e API]].
- [ ] Validar critérios da seção 8 de [[Fonte - Escopo e Requisitos]].
- [ ] Documentar execução e demonstração.

## Regra
Priorizar um fluxo completo (interface → API → banco → teste), mas sem descumprir requisitos do contrato. Manter [[Estado Atual e Proximas Tarefas]] atualizado após cada etapa.
