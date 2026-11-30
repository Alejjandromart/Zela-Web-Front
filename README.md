# Zela

Sistema web de gestão de chamados de manutenção do campus. O Zela permite cadastro e autenticação, abertura de chamados, atribuição automática e manual, atendimento, comentários, histórico, anexos e administração de locais, categorias e técnicos.

## Arquitetura real

- Frontend estático em HTML5, CSS3 e JavaScript, servido por um servidor HTTP local.
- Backend em Node.js com Express, contrato HTTP sob `/api/v1` e autenticação por token opaco.
- PostgreSQL para usuários, sessões, catálogos, chamados, equipes, comentários, histórico e anexos `bytea`.
- `pg` mantém o pool de conexões; migrations SQL reproduzíveis criam `schema_migrations` e as 11 tabelas do modelo.
- O backend é a fonte de verdade para autenticação, autorização, estados, atribuição, histórico e persistência.

O fluxo de imagens usa `multipart/form-data` somente quando há arquivo. JPEG e PNG são validados pelo conteúdo e limitados a 5 MiB. Sem imagem, as operações continuam usando JSON.

## Estrutura do repositório

```text
Zela-Web-Front/
├── backend/
│   ├── migrations/       # migrations SQL versionadas
│   ├── scripts/          # migrations e seed demonstrativo seguro
│   ├── src/              # Express, banco, autenticação e módulos de domínio
│   ├── tests/            # integração HTTP, banco e transações
│   ├── schema.sql        # modelo relacional incluído pela migration 002
│   └── package.json
├── frontend/
│   ├── html/             # páginas por perfil
│   ├── js/               # cliente HTTP, recursos e telas
│   ├── css/              # tokens e estilos
│   └── assestes/         # ilustrações SVG existentes
├── tests/                # testes automatizados do frontend
├── zelaDocs/             # fontes, arquitetura, decisões e gestão
├── AGENTS.md
├── DESIGN.md
└── README.md
```

## Pré-requisitos — Ubuntu 24.04 LTS

- Git.
- Node.js `>=18.19.0` e npm. O ambiente validado usou Node.js 18.19.1 e npm 9.2.0.
- PostgreSQL compatível com o projeto, ou Docker para um banco isolado.
- Python 3 para servir o frontend estático.
- Navegador moderno com JavaScript habilitado.

Instalação dos pacotes básicos no Ubuntu:

```bash
sudo apt update
sudo apt install -y git python3 curl postgresql-client
```

O Docker é opcional para executar PostgreSQL isolado. Se já estiver instalado, confirme:

```bash
docker --version
```

Para Node.js, use uma instalação que forneça a versão mínima `18.19.0` ou superior. Não é necessário instalar dependências npm na raiz, pois o único `package.json` do projeto fica em `backend/`.

Confirme as versões instaladas:

```bash
node --version
npm --version
psql --version
python3 --version
```

## Instalação

Na raiz do repositório:

```bash
cd ~/Documentos/UFAM/EngenhariaDeSoftware/6-periodo/Web/Zela-Web-Front
npm --prefix backend ci
cp backend/.env.example backend/.env
```

Edite `backend/.env` localmente. O arquivo não deve ser versionado. Configure `DATABASE_URL` ou `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER` e `PGPASSWORD`. Nunca copie credenciais reais para o README, Obsidian ou Git.

## Banco, migrations e dados demonstrativos

Com o banco configurado:

```bash
cd backend
npm run db:migrate
```

As migrations são idempotentes: a primeira cria `schema_migrations` e aplica `001_create_schema_migrations.sql` e `002_create_zela_schema.sql`; execuções seguintes informam que não há migrations pendentes.

O schema completo está em [backend/schema.sql](backend/schema.sql). O banco vazio fica pronto após `npm run db:migrate`; não é necessário executar `schema.sql` manualmente.

Para preparar dados demonstrativos sem credenciais fixas, configure localmente estas variáveis:

```bash
DEMO_SOLICITANTE_EMAIL=
DEMO_SOLICITANTE_SENHA=
DEMO_ADMIN_EMAIL=
DEMO_ADMIN_SENHA=
DEMO_TECNICO_EMAIL=
DEMO_TECNICO_SENHA=
```

As senhas devem ter de 4 a 8 caracteres, conforme o contrato acadêmico. Em seguida:

```bash
npm run db:seed:demo
```

O seed cria ou atualiza somente os três usuários demonstrativos, um técnico, uma categoria ativa, um local ativo e o vínculo de especialidade. Ele usa uma transação, é repetível, não remove dados e não cria chamados automaticamente; abra o chamado pela API ou pela interface para exercitar a atribuição real.

Exemplo de banco demonstrativo isolado com Docker, sem credenciais fixas no repositório:

```bash
sudo docker run --name zela-task21-postgres \
  -e POSTGRES_DB=zela_demo \
  -e POSTGRES_USER=zela_demo \
  -e POSTGRES_HOST_AUTH_METHOD=trust \
  -p 55434:5432 \
  -d postgres:16-alpine
```

Confirme que o banco terminou de iniciar:

```bash
until sudo docker exec zela-task21-postgres pg_isready \
  -U zela_demo \
  -d zela_demo >/dev/null 2>&1; do
  sleep 1
done
```

Depois de aguardar o PostgreSQL aceitar conexões, configure localmente no `backend/.env`:

```env
NODE_ENV=development
HOST=127.0.0.1
PORT=3000
PGHOST=127.0.0.1
PGPORT=55434
PGDATABASE=zela_demo
PGUSER=zela_demo
DATABASE_URL=
CORS_ORIGINS=http://127.0.0.1:8000,http://localhost:8000
```

## Execução

### Inicialização rápida após a primeira configuração

Com o banco demonstrativo já criado, use três terminais:

Terminal 1 — PostgreSQL:

```bash
sudo docker start zela-task21-postgres
```

Terminal 2 — backend:

```bash
cd ~/Documentos/UFAM/EngenhariaDeSoftware/6-periodo/Web/Zela-Web-Front/backend
npm start
```

Terminal 3 — frontend:

```bash
cd ~/Documentos/UFAM/EngenhariaDeSoftware/6-periodo/Web/Zela-Web-Front
python3 -m http.server 8000 --bind 127.0.0.1 --directory frontend
```

Abra <http://127.0.0.1:8000/login.html>. O arquivo `backend/.env` deve estar configurado conforme a seção anterior. Se o container já estiver em execução, o comando `docker start` pode informar isso; nesse caso, prossiga para o backend.

Na primeira execução, ou depois de alterar migrations, use esta sequência no terminal do backend antes de iniciar o servidor:

```bash
cd ~/Documentos/UFAM/EngenhariaDeSoftware/6-periodo/Web/Zela-Web-Front/backend
npm run db:migrate
npm start
```

O servidor usa `HOST=127.0.0.1` e `PORT=3000` por padrão. Verifique:

```bash
curl http://127.0.0.1:3000/health
```

Depois, no terminal do frontend:

```bash
cd ~/Documentos/UFAM/EngenhariaDeSoftware/6-periodo/Web/Zela-Web-Front
python3 -m http.server 8000 --bind 127.0.0.1 --directory frontend
```

Abra <http://127.0.0.1:8000/login.html>. O cliente HTTP usa `http://127.0.0.1:3000/api/v1` por padrão. O backend aceita por padrão `http://127.0.0.1:8000` e `http://localhost:8000`; para outro endereço, defina `window.ZELA_API_BASE_URL` antes de carregar `frontend/js/api.js` e configure a origem correspondente em `CORS_ORIGINS`.

Para encerrar a execução, pressione `Ctrl+C` nos terminais do backend e frontend e pare o banco:

```bash
sudo docker stop zela-task21-postgres
```

Portas padrão: frontend `8000`, backend `3000`, PostgreSQL local `5432`, PostgreSQL demonstrativo Docker `55434` e PostgreSQL de testes Docker `55433`.

### Acesso por outro dispositivo na mesma rede

Para uma demonstração em que professor ou avaliador use outro notebook ou smartphone, descubra o IP do computador que está executando o Zela:

```bash
hostname -I
```

Configure no `backend/.env` `HOST=0.0.0.0` e `CORS_ORIGINS=http://IP_DO_NOTEBOOK:8000`. Inicie o frontend com `--bind 0.0.0.0` e abra no outro dispositivo `http://IP_DO_NOTEBOOK:8000/login.html`. O cliente HTTP deve apontar a API para `http://IP_DO_NOTEBOOK:3000/api/v1`; `127.0.0.1` no navegador remoto aponta para o próprio celular ou notebook do avaliador. Use essa opção apenas em rede confiável; para acesso pela internet, publique a aplicação com HTTPS e configuração de segurança apropriada.

## Autenticação e autorização

O cadastro público cria solicitantes. O login devolve token opaco com validade de 8 horas; o frontend o mantém em `sessionStorage` e envia `Authorization: Bearer <token>`. O servidor armazena somente o hash do token em `sessoes`, valida expiração e revogação e encerra a sessão no logout.

O perfil retornado pelo backend determina a navegação. Solicitantes consultam seus chamados; técnicos consultam chamados em que estão atualmente atribuídos; administradores consultam a fila e gerenciam catálogos, técnicos e equipes. O principal atual é o único técnico que altera o estado. A remoção da equipe revoga o acesso do técnico nas requisições seguintes.

## Principais endpoints

Todas as rotas abaixo usam o prefixo `/api/v1`:

| Grupo | Endpoints |
| --- | --- |
| Sessão | `POST /auth/cadastro`, `POST /auth/login`, `GET /auth/me`, `POST /auth/logout` |
| Técnicos | `GET/POST /tecnicos`, `PATCH /tecnicos/{id}` |
| Catálogos | `GET/POST /locais`, `GET/POST /categorias`, `PATCH/DELETE /locais/{id}`, `PATCH/DELETE /categorias/{id}` |
| Chamados | `POST /chamados`, `GET /chamados`, `GET /chamados/{id}` |
| Equipe/estado | `PUT /chamados/{id}/equipe`, `PATCH /chamados/{id}/estado` |
| Colaboração | `GET/POST /chamados/{id}/comentarios`, `GET /chamados/{id}/historico` |
| Anexos | `GET /chamados/{id}/anexos/{anexo_id}` |

Respostas JSON usam `data` ou `erro`; listas usam `data` e `paginacao`. A paginação padrão é `pagina=1`, `limite=20`, com máximo de 100. UUIDs são enviados como texto, campos usam `snake_case` e datas são ISO 8601 UTC. Erros previstos incluem 400, 401, 403, 404, 409, 413, 415, 422 e 500.

## Regras principais

- Chamados nascem `aberto` e tentam selecionar um técnico disponível que atenda à categoria, pela menor carga e desempates documentados.
- Sem técnico elegível, o chamado permanece aberto e sem equipe.
- O administrador pode substituir a equipe de chamados abertos ou em atendimento, inclusive usando técnico indisponível; `equipe_versao` protege alterações concorrentes.
- Estados válidos: `aberto → em_atendimento → concluido`; conclusão exige nota de 1 a 5.000 caracteres e aceita imagem opcional.
- Equipe e histórico são gravados na mesma transação; comentários não alteram `ultima_movimentacao_em`.
- Locais e categorias inativos não podem ser usados em novas aberturas; exclusões com vínculos retornam 409.
- Anexos autorizados ficam no PostgreSQL e não são públicos nem expostos em JSON.

## Testes

Backend, com um PostgreSQL de teste isolado configurado por `TEST_*`:

```bash
cd backend
export NODE_ENV=test
export TEST_PGHOST=127.0.0.1
export TEST_PGPORT=55433
export TEST_PGDATABASE=zela_test
export TEST_PGUSER=zela_test
unset TEST_DATABASE_URL
npm run db:migrate
npm test
```

Frontend:

```bash
cd ..
node --test tests/contrato-frontend.test.cjs tests/auth-frontend.test.cjs
```

Verificação sintática dos módulos principais:

```bash
for arquivo in frontend/js/api.js frontend/js/recursos.js frontend/js/chamado-ui.js frontend/js/novo-chamado.js frontend/js/acompanhar.js frontend/js/solicitante.js frontend/js/tecnico.js frontend/js/admin.js; do
  node --check "$arquivo" || exit 1
done
```

O relatório da TASK-20 registra a execução histórica de 32/32 testes de backend e 12/12 de frontend. Na reexecução da `main` em 30/11/2026, passaram 33/33 testes de backend e 12/12 de frontend, sem falhas ou testes ignorados. Consulte o [relatório e as evidências da execução](zelaDocs/04-Gestao/Relatorio%20de%20Validacao%20TASK-20.md#9-reexecução-automatizada-em-30112026). A reinicialização real da aplicação e a validação manual no navegador continuam pendentes.

## Roteiro de demonstração

O passo a passo completo está em [Roteiro de Demonstracao](zelaDocs/04-Gestao/Roteiro%20de%20Demonstracao.md). Em resumo: migrar o banco, executar o seed, entrar como solicitante, abrir um chamado, consultar a atribuição; entrar como administrador para gerenciar catálogos/técnicos/equipe; entrar como técnico principal para comentar, iniciar e concluir; consultar histórico e anexos com os perfis autorizados; reiniciar o backend e confirmar a persistência.

## Resolução de problemas

- `ECONNREFUSED`: confirme PostgreSQL ativo, `PGPORT`/`DATABASE_URL`, migrations aplicadas e que o backend está ouvindo em `3000`.
- `permission denied` no Docker: corrija o grupo/permissão do daemon ou use PostgreSQL local; não execute testes contra banco principal.
- `EADDRINUSE`: escolha uma porta livre e ajuste `PORT` ou `TEST_PGPORT` de forma consistente.
- CORS bloqueado: confirme que o frontend usa `127.0.0.1:8000` ou `localhost:8000`; outras origens precisam ser configuradas explicitamente em `CORS_ORIGINS`.
- `Migrations já aplicadas`: comportamento esperado em uma segunda execução; não apague `schema_migrations`.
- Testes HTTP falhando após testes de banco: use o `npm test` atual, que executa os grupos em sequência, e confirme as variáveis `TEST_*`.
- Sessão inválida: faça login novamente; tokens não devem ser copiados para URLs ou logs.

## Documentação e prontidão

As fontes oficiais, o modelo relacional, o contrato, a rastreabilidade e as decisões ficam em [zelaDocs](zelaDocs). A prontidão final depende das pendências registradas na [Checklist de Entrega Final](zelaDocs/04-Gestao/Checklist%20de%20Entrega%20Final.md), especialmente validação manual, reinicialização real e demonstração em ambiente limpo.

## Licença

[MIT](LICENSE).
