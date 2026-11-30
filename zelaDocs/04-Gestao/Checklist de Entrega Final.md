---
tags: [zela, entrega, checklist]
---
# Checklist de Entrega Final

**Revisão:** 2026-11-30  
**Situação:** em preparação; não declarar prontidão final enquanto as pendências bloqueadoras não forem verificadas.

## Documentação e instalação

- [x] README da raiz descreve objetivo, arquitetura, pastas, dependências, portas, CORS, instalação, migrations, seed e testes.
- [x] README do backend descreve scripts, configuração, banco, migrations, seed e testes.
- [x] `.env.example` não contém credenciais reais.
- [x] `.gitignore` protege `.env`, `.env.*`, `node_modules`, cobertura e arquivos temporários.
- [x] Dependências efetivas foram conferidas no `package-lock.json`.
- [ ] Instalação limpa em ambiente separado foi executada e registrada.

## Banco e API

- [x] `schema.sql` e migrations estão documentados e são reproduzíveis em banco vazio.
- [x] Prefixo `/api/v1`, autenticação opaca, perfis, vínculos, paginação, estados, histórico e anexos estão documentados.
- [x] RF01–RF18, RNF01–RNF08, casos de uso, DER/modelo relacional e seção 6 foram conferidos nas fontes oficiais.
- [x] Seed demonstrativo idempotente foi criado sem credenciais padrão ou operação destrutiva.
- [x] TASK-20 registrou a matriz BD-01–BD-08 e API-01–API-13.
- [x] Regressão automatizada do backend passou: 32/32.
- [x] Regressão automatizada do frontend executada: 12/12; oito verificações `node --check` também passaram.
- [ ] BD-08 completo: reiniciar a aplicação e confirmar leitura dos dados persistidos.

## Demonstração acadêmica

- [ ] Backend e frontend foram servidos juntos no ambiente de demonstração.
- [ ] Fluxo do solicitante foi verificado: cadastro, login, abertura, consulta, comentário e anexo.
- [ ] Fluxo do administrador foi verificado: locais, categorias, técnicos, especialidades, fila e equipe.
- [ ] Fluxo do técnico foi verificado: login, comentário, início e conclusão com nota.
- [ ] Atribuição automática, ausência de elegíveis e atribuição manual foram demonstradas.
- [ ] Histórico, anexos protegidos e revogação após remoção foram demonstrados.
- [ ] Persistência após reinício foi demonstrada.
- [ ] Nenhum dado local não versionado é necessário para a demonstração.

## Interface e acessibilidade

- [ ] Abertura, consulta e comentários verificados em 360 px.
- [ ] Abertura, consulta e comentários verificados em 1280 px.
- [ ] Formulários operados por teclado.
- [ ] Estados têm rótulos textuais e mensagens de carregamento, vazio, sucesso e erro.
- [ ] Falha de upload preserva o formulário e permite nova tentativa ou envio sem imagem.

## Segurança e entrega

- [x] Não há credenciais, tokens ou senhas reais na documentação.
- [x] Não foram executadas operações destrutivas em banco de desenvolvimento/produção.
- [x] Nenhum push ou merge foi realizado.
- [ ] Pendências manuais e riscos foram resolvidos ou aceitos pela equipe.
- [ ] TASK-21 pode ser marcada como concluída após as caixas pendentes receberem evidência.
