---
tags: [zela, backend, arquitetura]
---
# Arquitetura do Backend

## Contrato já definido
- Node.js + Express e PostgreSQL.
- API HTTP sob `/api/v1`.
- JSON para dados; `multipart/form-data` em abertura/conclusão com imagem.
- HTTPS no ambiente publicado.
- Token opaco revogável com validade de 8 horas, enviado por `Authorization: Bearer <token>`.
- UUID v4 gerado no servidor; datas ISO 8601 UTC; propriedades `snake_case`.

## Organização de código proposta (não consta como implementada)
```text
backend/
  src/
    app.js
    server.js
    routes/
    controllers/
    services/
    repositories/
    middleware/
    db/
  tests/
  schema.sql
```
A estrutura acima é **sugestão de implementação**, não exigência textual da fonte nem evidência de arquivos existentes. Se o projeto adotar outra estrutura, registrar em [[Decisoes Tecnicas]].

## Responsabilidades
- **Rotas/controllers:** recebem entradas e enviam respostas segundo [[Contrato da API]].
- **Services:** concentram regras de negócio e transações.
- **Repositories:** executam operações SQL parametrizadas.
- **Middleware:** autenticação, autorização, validação e tratamento uniforme de erros.
- **Banco:** constraints, chaves estrangeiras, índices e histórico.

## Restrições essenciais
- A autorização é validada no backend, não confiando no perfil enviado pelo navegador.
- Alterações de estado/equipe e eventos de histórico entram na mesma transação.
- Os fluxos complexos de atribuição precisam respeitar o contrato de concorrência.

Ver: [[Banco de Dados]] · [[Regras de Negocio]] · [[Fonte - Banco de Dados e API]]
