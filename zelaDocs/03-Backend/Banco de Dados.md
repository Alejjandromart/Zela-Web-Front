---
tags: [zela, backend, banco-de-dados]
---
# Banco de Dados

## Modelo definido no documento técnico
Persistência em **PostgreSQL**, com UUIDs v4 atribuídos pelo servidor.

| Tabela | Finalidade |
|---|---|
| `usuarios` | Identidade, perfil e senha com hash. |
| `tecnicos` | Especialização do usuário, disponibilidade. |
| `tecnico_categorias` | Categorias atendidas por técnico. |
| `locais` | Locais do campus. |
| `categorias` | Tipos de manutenção. |
| `chamados` | Ocorrências, estado, datas e conclusão. |
| `atribuicoes_vigentes` | Equipe atual, principal/colaborador. |
| `comentarios` | Discussão e autoria. |
| `anexos` | JPEG/PNG armazenados no banco, por finalidade. |
| `eventos_historico` | Alterações de equipe/estado. |
| `sessoes` | Token em hash, validade e revogação. |

## Cuidados de integridade
- E-mail normalizado deve ser único; senha armazenada como hash **Argon2id**.
- Uma equipe não vazia deve ter exatamente **um** principal; em atendimento exige equipe.
- No máximo um anexo de `abertura` e um de `conclusao` por chamado.
- Histórico e atualização de estado/equipe precisam ser confirmados juntos.
- Locais/categorias vinculados não são excluídos; podem ser desativados.
- A versão de equipe decorre dos eventos efetivos, conforme contrato.

## Diagramas e detalhes integrais
Consultar os diagramas DER e relacional e o dicionário de dados em [[Fonte - Banco de Dados e API]], seções 2 e 3. Evitar inventar colunas não previstas; eventuais mudanças exigem atualização da especificação e registro em [[Decisoes Tecnicas]].
