---
tags: [zela, visao-geral]
---
# Visão Geral do Zela

O Zela registra, encaminha e acompanha **chamados de manutenção da infraestrutura do campus**. O solicitante informa a ocorrência; o sistema tenta selecionar um técnico principal; o administrador gerencia equipes; e a conclusão fica documentada.

## Perfis
| Perfil | Responsabilidades principais |
|---|---|
| Solicitante | Autocadastro; login; abertura e consulta dos próprios chamados; comentários e anexos autorizados. |
| Técnico | Consulta e comentários de chamados em que participa. Somente o **principal atual** inicia e conclui atendimento. |
| Administrador | Cria contas técnicas, configura especialidades/disponibilidade, administra locais e categorias, consulta fila e altera equipes. |

## Tecnologias especificadas
- Frontend: HTML5, CSS3, JavaScript.
- Backend: Node.js + Express.
- Persistência: PostgreSQL.
- API: REST, prefixo `/api/v1`, JSON e `multipart/form-data` para imagens.

## Fora do escopo
Aplicativo móvel nativo; integração com sistemas institucionais; notificações por e-mail/WhatsApp; detecção automática de duplicados; gestão de estoque.

## Referências
- [[Fonte - Escopo e Requisitos]] — objetivos, escopo, perfis e exclusões.
- [[Fonte - Banco de Dados e API]] — tecnologias e contratos.
- [[Estado do Frontend]] — situação observada no repositório.
