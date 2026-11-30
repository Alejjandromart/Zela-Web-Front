---
tags: [zela, requisitos]
---
# Requisitos e Rastreabilidade

**Fonte normativa para este projeto:** [[Fonte - Escopo e Requisitos]], seção 4. Para texto integral, exceções e critérios de aceitação, consultar a fonte.

| ID | Síntese | Backend relacionado |
|---|---|---|
| RF01–RF02 | Autocadastro e sessões | [[Contrato da API]] — `/auth` |
| RF03 | Cadastro de técnicos e especialidades | `/tecnicos` |
| RF04 | CRUD de locais e categorias | `/locais`, `/categorias` |
| RF05–RF06 | Abertura e estado inicial aberto | `/chamados` |
| RF07–RF08 | Atribuição automática ou equipe vazia | [[Regras de Negocio]] |
| RF09 | Alteração administrativa da equipe | `/chamados/{id}/equipe` |
| RF10–RF11 | Consultas conforme vínculo e perfil | Consultas e autorização |
| RF12 | Comentários autorizados | `/comentarios` |
| RF13–RF14 | Estados e conclusão com nota | `/estado` |
| RF15 | Histórico de equipe e estado | `/historico` |
| RF16 | Fila administrativa, filtros e totais | `GET /chamados` |
| RF17–RF18 | Download autorizado e tolerância a falhas de anexos | `/anexos` e interface |

## Requisitos não funcionais
- RNF01: autenticação e autorização no servidor.
- RNF02: persistência no PostgreSQL.
- RNF03: integridade e transações atômicas.
- RNF04: responsividade (360 px e 1280 px).
- RNF05: operação por teclado e rótulos textuais.
- RNF06: preservar campos após falha no anexo opcional.
- RNF07: instalação, execução e manutenção documentadas.
- RNF08: armazenamento seguro de hashes de senhas.

## Critérios de conclusão
Ler **seção 8** de [[Fonte - Escopo e Requisitos]] e **seção 6** de [[Fonte - Banco de Dados e API]]. Marcar requisito implementado só após validar comportamento e testes, não por existência de tela.

Relacionados: [[Plano de Implementacao]] · [[Estado Atual e Proximas Tarefas]]
