---
tags: [zela, backend, api]
---
# Contrato da API REST

**Prefixo:** `/api/v1`. **Fonte:** [[Fonte - Banco de Dados e API]], seção 4, com exemplos de requisição, resposta, erros e permissões.

| Área | Endpoints |
|---|---|
| Autenticação | `POST /auth/cadastro`, `POST /auth/login`, `GET /auth/me`, `POST /auth/logout` |
| Técnicos | `GET /tecnicos`, `POST /tecnicos`, `PATCH /tecnicos/{id}` |
| Locais | `GET /locais`, `POST /locais`, `PATCH /locais/{id}`, `DELETE /locais/{id}` |
| Categorias | `GET /categorias`, `POST /categorias`, `PATCH /categorias/{id}`, `DELETE /categorias/{id}` |
| Chamados | `GET /chamados`, `POST /chamados`, `GET /chamados/{id}` |
| Equipe | `PUT /chamados/{id}/equipe` |
| Estado | `PATCH /chamados/{id}/estado` |
| Comentários | `GET /chamados/{id}/comentarios`, `POST /chamados/{id}/comentarios` |
| Histórico | `GET /chamados/{id}/historico` |
| Imagens | `GET /chamados/{id}/anexos/{anexo_id}` |

## Convenções obrigatórias
- Login: token opaco, expiração de **8 horas**, revogação no logout.
- Campos `snake_case`, UUID como texto, horário ISO 8601 UTC.
- Paginação padrão: `pagina=1`, `limite=20`, máximo `100`.
- Chamados ordenados pela última movimentação (com desempate por ID).
- Escrita da equipe usa `equipe_versao`, `principal_id` e `colaborador_ids`.
- Versão desatualizada com composição diferente: `409 EQUIPE_DESATUALIZADA`.
- Anexos JPEG/PNG de até 5 MiB, com validação do conteúdo real.
- Formato inválido: `415`; tamanho excedido: `413`.

## Checklist de integração frontend/backend
- [ ] Trocar dados simulados por requisições HTTP.
- [ ] Usar ID emitido pelo servidor e não ID local inventado.
- [ ] Enviar bearer token em rotas protegidas.
- [ ] Implementar tratamento de `401`, `403`, `409`, `413`, `415` e erros de validação conforme contrato.
- [ ] Manter rascunho após falha de anexo e conflito de equipe.
- [ ] Confirmar autorização também no download das imagens.

Relacionados: [[Estado do Frontend]] · [[Regras de Negocio]]
