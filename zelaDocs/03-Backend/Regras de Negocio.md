---
tags: [zela, backend, regras]
---
# Regras de Negócio

Este resumo orienta a implementação; consultar sempre [[Fonte - Escopo e Requisitos]] (seção 4) e [[Fonte - Banco de Dados e API]] (seção 5) para casos limítrofes.

## Abertura e atribuição
1. Validar solicitante autenticado, local e categoria **ativos**.
2. Criar chamado em estado `aberto`.
3. Buscar técnicos disponíveis da categoria.
4. Selecionar quem participa do **menor número de chamados abertos/em atendimento**; colaborador também conta.
5. Empate: preferir quem nunca foi atribuído; depois, quem recebeu atribuição há mais tempo; empate final por **menor UUID** (detalhe do documento técnico).
6. Sem técnico elegível, manter chamado aberto com equipe vazia.
7. Executar criação e distribuição de forma atômica. O documento técnico especifica transação `SERIALIZABLE` e repetição integral em conflito de serialização.

## Equipe
- Somente administrador edita equipe de chamados abertos ou em atendimento.
- Equipe preenchida: um único principal, com zero ou mais colaboradores distintos.
- Chamado em atendimento não pode ficar sem equipe.
- Atribuição manual aceita técnico cadastrado mesmo indisponível ou fora da categoria.
- Alteração efetiva gera eventos e incrementa `equipe_versao`.
- Reenvio idêntico não duplica eventos; divergência concorrente retorna `409 EQUIPE_DESATUALIZADA`.

## Mudança de estado
`aberto` → `em_atendimento` → `concluido`.
- Só o **principal vigente** pode realizar transições.
- Conclusão exige nota (1–5.000 caracteres) e admite uma imagem opcional.
- `concluido` é estado final; equipe permanece consultável.

## Imagens, comentários, histórico
- Uma imagem de abertura e uma de conclusão, JPEG/PNG, até 5 MiB cada.
- Anexo só é disponibilizado após verificar autorização ao chamado.
- Comentários têm autoria e data, mas **não atualizam** `ultima_movimentacao_em`.
- Histórico registra inclusão, remoção, troca de principal e mudança de estado, junto da alteração correspondente em uma única transação.

Relacionados: [[Contrato da API]] · [[Banco de Dados]] · [[Requisitos e Rastreabilidade]]
