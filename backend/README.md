# Zela — Backend

API Express do Zela, com PostgreSQL, migrations SQL e contrato sob `/api/v1`.

## Requisitos

- Node.js `>=18.19.0` e npm.
- PostgreSQL acessível pela configuração do ambiente.
- `backend/.env` criado a partir de [`.env.example`](.env.example), sem credenciais versionadas.

Dependências npm diretas utilizadas pelo backend:

| Pacote | Uso |
| --- | --- |
| `express` | servidor HTTP e roteamento |
| `pg` | pool e acesso ao PostgreSQL |
| `argon2` | hash Argon2id de senhas |
| `busboy` | leitura de `multipart/form-data` para imagens |
| `cors` | política de origens do frontend |
| `dotenv` | carregamento de variáveis locais |

As versões exatas instaladas ficam registradas no `package-lock.json`. O projeto requer Node.js `18.19.0` ou superior.

## Instalação e configuração

```bash
cd backend
npm ci
cp .env.example .env
```

Configure `DATABASE_URL` ou `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER` e `PGPASSWORD` no `.env`. O padrão é `127.0.0.1:5432`; o servidor usa `HOST=127.0.0.1` e `PORT=3000`.

As dependências diretas do `package-lock.json` são: `argon2` 0.45.2, `busboy` 1.6.0, `cors` 2.8.6, `dotenv` 16.6.1, `express` 4.22.3 e `pg` 8.23.1.

## Banco e execução

```bash
npm run db:migrate
npm start
```

Verificação:

```bash
curl http://127.0.0.1:3000/health
```

`npm run db:migrate` aplica migrations em ordem e registra cada arquivo em `schema_migrations`. A migration `002_create_zela_schema.sql` inclui [schema.sql](schema.sql), que cria as 11 tabelas e as restrições documentadas. Não execute comandos destrutivos em bancos existentes.

Para inicialização diária, com o `.env` já configurado, basta executar `npm start`. As migrations podem ser executadas novamente com segurança quando houver dúvida; elas são idempotentes. O seed demonstrativo também é opcional e não precisa ser repetido a cada inicialização.

## Seed demonstrativo

O seed é opcional, transacional e idempotente. Ele exige `DEMO_SOLICITANTE_EMAIL`, `DEMO_SOLICITANTE_SENHA`, `DEMO_ADMIN_EMAIL`, `DEMO_ADMIN_SENHA`, `DEMO_TECNICO_EMAIL` e `DEMO_TECNICO_SENHA`; as senhas devem ter 4–8 caracteres. Não há credenciais padrão no repositório.

```bash
npm run db:seed:demo
```

O seed não remove dados, não roda em produção sem `ALLOW_DEMO_SEED=1` e cria apenas contas, local, categoria e especialidade demonstrativos. Chamados devem ser criados pela API para exercitar a atribuição real.

## Scripts

| Script | Uso |
| --- | --- |
| `npm run dev` | servidor com `node --watch` |
| `npm start` | servidor normal |
| `npm run db:migrate` | migrations idempotentes |
| `npm run db:seed:demo` | dados demonstrativos seguros |
| `npm test` | testes HTTP, banco e transações em sequência |

## Testes isolados

Defina `NODE_ENV=test` e use somente `TEST_DATABASE_URL` ou `TEST_PG*`. O nome do banco deve terminar em `_test` e ser diferente do banco principal. Exemplo Docker:

```bash
docker run --name zela-test-postgres \
  -e POSTGRES_DB=zela_test \
  -e POSTGRES_USER=zela_test \
  -e POSTGRES_HOST_AUTH_METHOD=trust \
  -p 55433:5432 \
  -d postgres:16-alpine
```

Depois de aguardar `pg_isready`, exporte `NODE_ENV=test`, `TEST_PGHOST=127.0.0.1`, `TEST_PGPORT=55433`, `TEST_PGDATABASE=zela_test` e `TEST_PGUSER=zela_test`. Execute `npm run db:migrate` no banco isolado antes de `npm test`, pois o grupo HTTP precisa do esquema inicializado.

## Arquitetura

`src/app.js` registra Express, CORS, JSON e tratamento de erros. Sem `CORS_ORIGINS`, somente `http://127.0.0.1:8000` e `http://localhost:8000` são aceitas; outros ambientes devem configurar as origens explicitamente. `src/auth` contém cadastro, sessões e autorização; `src/db` contém pool, configuração, migrations e transações; `src/catalogos`, `src/tecnicos` e `src/chamados` agrupam os recursos de domínio. `tests/` valida contrato HTTP, regras, PostgreSQL e transações.

O backend nunca confia em identidade, perfil ou vínculo enviados pelo cliente. Senhas usam Argon2id; tokens de sessão são opacos e somente seu hash é persistido. A autorização depende da sessão e dos relacionamentos vigentes no PostgreSQL.

Para acesso em rede local, configure `HOST=0.0.0.0` e inclua a origem do frontend em `CORS_ORIGINS`, por exemplo `http://192.168.1.42:8000`. O frontend também deve usar `http://192.168.1.42:3000/api/v1`; não use `127.0.0.1` no navegador do outro dispositivo.
