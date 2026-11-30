---
tags: [zela, frontend, inventario]
---
# Estado do Frontend

**Fonte verificada:** repositório público [Zela-Web-Front, branch develop](https://github.com/Alejjandromart/Zela-Web-Front/tree/develop), principalmente README.md, DESIGN.md e árvore de arquivos consultados em 29/11/2026. **Não foram executados testes nesta análise.**

## Implementado na demonstração (segundo o README)
- Telas de solicitante, técnico e administrador.
- Cadastro/login simulados e acesso por perfil para demonstração.
- Abertura e consulta de chamados, filtros, comentários e histórico.
- Equipes, versão de equipe e simulação de conflitos de atualização.
- Anexos de imagem JPEG/PNG, com limite de até 5 MiB na interface.
- Persistência simulada em **sessionStorage** (dados) e **IndexedDB** (fotos).

## Estrutura principal
- `frontend/login.html`, `frontend/cadastro.html`, `frontend/index.html`.
- `frontend/html/admin/admin.html`.
- `frontend/html/solicitante/` e `frontend/html/tecnico/`.
- `frontend/js/acesso.js`, `chamados.js`, `registros.js`, `equipes.js`, `chamado-ui.js`, `novo-chamado.js`, `acompanhar.js`, `solicitante.js`, `tecnico.js`, `admin.js`.
- `tests/contrato-frontend.test.cjs` — testes existentes no repositório (não executados aqui).
- `DESIGN.md` — padrões de interface.

## Ainda dependente do backend
- Autenticação real, sessão e revogação.
- Permissões por perfil e vínculo ao chamado no servidor.
- PostgreSQL e integridade/transações reais.
- Atribuição automática concorrente.
- Upload/download seguro de imagens.
- Consulta, alteração e histórico reais pela API.

## Diretriz de integração
Preservar a interface existente; trocar progressivamente a camada de dados simulada por chamadas ao contrato em [[Contrato da API]]. Verificar nomes de campos, UUID, tratamento de erros, paginação e concorrência antes de alterar telas.

## Referências
- [README no GitHub](https://github.com/Alejjandromart/Zela-Web-Front/blob/develop/README.md)
- [DESIGN no GitHub](https://github.com/Alejjandromart/Zela-Web-Front/blob/develop/DESIGN.md)
- [[Fonte - Banco de Dados e API]]
