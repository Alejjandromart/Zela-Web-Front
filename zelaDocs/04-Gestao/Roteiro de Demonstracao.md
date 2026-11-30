---
tags: [zela, demonstracao, entrega]
---
# Roteiro de Demonstração do Zela

## Preparação

1. Use um PostgreSQL exclusivo para a demonstração e configure `backend/.env` a partir de [`.env.example`](../../backend/.env.example).
2. No backend, execute `npm install` e `npm run db:migrate`.
3. Preencha localmente as seis variáveis `DEMO_*` de conta e execute `npm run db:seed:demo`.
4. Inicie a API com `npm start` e confirme `curl http://127.0.0.1:3000/health`.
5. Em outro terminal, sirva o frontend com `python3 -m http.server 8000 --bind 127.0.0.1 --directory frontend`.
6. Abra <http://127.0.0.1:8000/login.html>. Não copie tokens para URLs ou logs.

## Perfil solicitante

1. Faça cadastro ou login com a conta demonstrativa de solicitante.
2. Consulte locais e categorias ativos.
3. Abra um chamado com título, descrição, local e categoria ativos.
4. Mostre a equipe atribuída automaticamente ou a equipe vazia quando não houver elegível.
5. Abra os detalhes, consulte o estado, equipe, histórico e anexos autorizados.
6. Publique um comentário e confirme que `ultima_movimentacao_em` não muda por causa dele.
7. Se disponível, abra outro chamado com imagem JPEG ou PNG de até 5 MiB.

## Perfil administrador

1. Faça logout e login com a conta de administrador.
2. Cadastre ou consulte um local e uma categoria; demonstre desativação e reativação.
3. Cadastre um técnico com senha válida, disponibilidade e categoria ativa.
4. Consulte a fila usando estado, local, categoria, paginação e totais por estado.
5. Abra o detalhe de um chamado aberto ou em atendimento.
6. Altere a equipe com `equipe_versao`, um principal e colaboradores.
7. Demonstre técnico indisponível em atribuição manual e a preservação dos vínculos mantidos.
8. Se dois administradores simularem a mesma versão, mostre o 409 `EQUIPE_DESATUALIZADA`, preserve o rascunho e revise antes do reenvio.
9. Consulte o histórico e identifique inclusões, remoções, troca de principal, origem e autoria.

## Perfil técnico

1. Faça logout e login como técnico principal.
2. Consulte apenas os chamados atualmente atribuídos.
3. Publique comentário como principal ou colaborador.
4. Como principal, altere `aberto` para `em_atendimento`.
5. Conclua com nota de 1 a 5.000 caracteres e imagem opcional.
6. Consulte o histórico, a equipe preservada e o anexo de conclusão.
7. Repita a consulta após remover o técnico da equipe como administrador e confirme que o acesso protegido foi revogado.

## Validações negativas

- Tente login com senha incorreta e reutilização de token revogado: esperado 401.
- Tente gerenciar catálogos/equipe como solicitante ou técnico: esperado 403.
- Tente acessar chamado de outro solicitante ou chamado sem vínculo: esperado 404 quando ocultado pelo contrato.
- Tente concluir como colaborador, saltar estado ou concluir sem nota: esperado 403, 409 ou 422 conforme o caso.
- Tente upload acima de 5 MiB e arquivo que não seja JPEG/PNG: esperado 413/415, sem perda dos campos.
- Tente excluir cadastro vinculado: esperado 409; desative-o e confirme que novas aberturas o recusam.

## Persistência e encerramento

1. Registre um chamado, comentário, evento e imagem.
2. Encerre o backend com `Ctrl+C`.
3. Inicie novamente com `npm start`.
4. Faça login e consulte os mesmos dados para demonstrar RNF02.
5. Pare o frontend e a API ao terminar a apresentação.

## Evidências a registrar

Anote data, perfil, endpoint, resposta HTTP, tela usada e resultado. Faça capturas sem tokens. Repita os fluxos de abertura, consulta e comentário em 360 px e 1280 px e verifique operação por teclado. Relacione os resultados ao [Checklist de Entrega Final](Checklist%20de%20Entrega%20Final.md) e ao [Relatório da TASK-20](Relatorio%20de%20Validacao%20TASK-20.md).
