
# Zela — Instruções persistentes para o agente

## Contexto obrigatório
- Projeto: Zela, sistema web de chamados de manutenção do campus.
- Base de conhecimento do Obsidian: `zelaDocs/00 - Inicio Zela.md`.
- Fontes de requisitos:
  - `zelaDocs/01-Fontes/Fonte - Escopo e Requisitos.md`
  - `zelaDocs/01-Fontes/Fonte - Banco de Dados e API.md`
- Frontend existente: diretório `frontend/`, conforme repositório e arquivos locais.
- Backend: diretório `backend/`.
- Todos os caminhos são relativos à raiz do repositório `Zela-Web-Front/`.

## Ao iniciar sessão
1. Ler o índice `zelaDocs/00 - Inicio Zela.md`.
2. Ler `zelaDocs/04-Gestao/Estado Atual e Proximas Tarefas.md`.
3. Para a tarefa atual, consultar as notas específicas e **as seções correspondentes das duas fontes integrais**.
4. Inspecionar o código real antes de afirmar que uma funcionalidade existe.
5. Explicar brevemente a tarefa, os arquivos afetados e um plano de execução.

## Padrões
- Respeitar o contrato `/api/v1`, Node.js/Express/PostgreSQL, perfis, campos e regras documentados.
- Não inventar endpoints, modelos, permissões ou estados incompatíveis com as fontes.
- Segurança e autorização validadas no backend; senhas nunca armazenadas em texto simples.
- Não incluir `.env`, tokens ou credenciais no Git ou Obsidian.
- Alterar código em branch apropriada e não realizar merge sem autorização.
- Testar quando possível; informar claramente o que foi e não foi executado.

## Ao encerrar tarefa
1. Atualizar `zelaDocs/04-Gestao/Estado Atual e Proximas Tarefas.md` com mudanças reais, testes e pendências.
2. Atualizar notas da funcionalidade apenas se a implementação ou decisão mudou.
3. Registrar mudança de arquitetura em `zelaDocs/04-Gestao/Decisoes Tecnicas.md`.
4. Não marcar requisito como concluído sem validação.

## Observação
A memória persistente é armazenada em arquivos. O agente precisa lê-los em cada sessão; o Obsidian, sozinho, não sincroniza conversas do ChatGPT.

## Gerenciamento de tarefas

O backlog oficial do backend está em:
`zelaDocs/04-Gestao/Backlog de Implementacao do Backend.md`

Regras:
- Implementar apenas a tarefa solicitada.
- Respeitar suas dependências.
- Verificar critérios de aceite.
- Executar os testes correspondentes.
- Atualizar o progresso no Obsidian.
- Não iniciar outra tarefa sem autorização.
- Não fazer push ou merge automaticamente.