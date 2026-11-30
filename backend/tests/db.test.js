const assert = require('node:assert/strict');
const { after, test } = require('node:test');

const hasTestDatabase = Boolean(
  process.env.TEST_DATABASE_URL || process.env.TEST_PGDATABASE,
);

if (hasTestDatabase) process.env.NODE_ENV = 'test';

const { pool, closePool } = require('../src/db/pool');
const { runMigrations } = require('../src/db/migrations');
const { withTransaction } = require('../src/db/transaction');

if (hasTestDatabase) after(() => closePool());

const ids = {
  solicitante: '00000000-0000-4000-8000-000000000001',
  tecnicoA: '00000000-0000-4000-8000-000000000002',
  tecnicoB: '00000000-0000-4000-8000-000000000003',
  local: '00000000-0000-4000-8000-000000000004',
  categoria: '00000000-0000-4000-8000-000000000005',
  chamado: '00000000-0000-4000-8000-000000000006',
  anexoA: '00000000-0000-4000-8000-000000000007',
};

async function prepareSchema() {
  await runMigrations();
  await pool.query('TRUNCATE TABLE usuarios, locais, categorias CASCADE');
  await pool.query(
    `INSERT INTO usuarios (id, nome, email, senha_hash, perfil)
     VALUES ($1, 'Solicitante', 'solicitante@example.com', 'hash', 'solicitante'),
            ($2, 'Tecnico A', 'tecnico-a@example.com', 'hash', 'tecnico'),
            ($3, 'Tecnico B', 'tecnico-b@example.com', 'hash', 'tecnico')`,
    [ids.solicitante, ids.tecnicoA, ids.tecnicoB],
  );
  await pool.query('INSERT INTO tecnicos (usuario_id, disponivel) VALUES ($1, true), ($2, true)', [ids.tecnicoA, ids.tecnicoB]);
  await pool.query('INSERT INTO locais (id, nome) VALUES ($1, $2)', [ids.local, 'Laboratório 309']);
  await pool.query('INSERT INTO categorias (id, nome) VALUES ($1, $2)', [ids.categoria, 'Elétrica']);
  await pool.query('INSERT INTO chamados (id, solicitante_id, local_id, categoria_id, titulo, descricao) VALUES ($1, $2, $3, $4, $5, $6)', [
    ids.chamado, ids.solicitante, ids.local, ids.categoria, 'Luminária', 'Luminária apagada',
  ]);
}

test('conecta ao PostgreSQL de testes', { skip: !hasTestDatabase }, async t => {
  const result = await pool.query('SELECT 1 AS connected');
  assert.equal(result.rows[0].connected, 1);
});

test('executa migrations reproduzíveis no banco de testes', { skip: !hasTestDatabase }, async () => {
  const first = await runMigrations();
  const second = await runMigrations();

  assert.deepEqual(first.available, ['001_create_schema_migrations.sql', '002_create_zela_schema.sql']);
  assert.deepEqual(second.applied, []);
  assert.equal(first.applied.every(file => first.available.includes(file)), true);
});

test('schema cria as 11 tabelas do modelo e as chaves principais', { skip: !hasTestDatabase }, async () => {
  await runMigrations();
  const result = await pool.query(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name <> 'schema_migrations'
    ORDER BY table_name
  `);

  assert.deepEqual(result.rows.map(row => row.table_name), [
    'anexos',
    'atribuicoes_vigentes',
    'categorias',
    'chamados',
    'comentarios',
    'eventos_historico',
    'locais',
    'sessoes',
    'tecnico_categorias',
    'tecnicos',
    'usuarios',
  ]);

  const primaryKeys = await pool.query(`
    SELECT conrelid::regclass::text AS table_name, conname
    FROM pg_constraint
    WHERE contype = 'p'
      AND conrelid::regclass::text IN ('usuarios', 'tecnicos', 'tecnico_categorias', 'locais', 'categorias', 'chamados', 'atribuicoes_vigentes', 'comentarios', 'anexos', 'eventos_historico', 'sessoes')
    ORDER BY table_name
  `);
  assert.equal(primaryKeys.rowCount, 11);
});

test('integridade impede dois principais e dois anexos da mesma finalidade', { skip: !hasTestDatabase }, async () => {
  await prepareSchema();

  await pool.query('INSERT INTO atribuicoes_vigentes (chamado_id, tecnico_id, papel) VALUES ($1, $2, $3)', [ids.chamado, ids.tecnicoA, 'principal']);
  await assert.rejects(
    pool.query('INSERT INTO atribuicoes_vigentes (chamado_id, tecnico_id, papel) VALUES ($1, $2, $3)', [ids.chamado, ids.tecnicoB, 'principal']),
    error => error.code === '23505',
  );

  await pool.query('INSERT INTO anexos (id, chamado_id, finalidade, tipo_midia, conteudo) VALUES ($1, $2, $3, $4, $5)', [ids.anexoA, ids.chamado, 'abertura', 'image/jpeg', Buffer.from([0xff])]);
  await assert.rejects(
    pool.query('INSERT INTO anexos (id, chamado_id, finalidade, tipo_midia, conteudo) VALUES ($1, $2, $3, $4, $5)', ['00000000-0000-4000-8000-000000000008', ids.chamado, 'abertura', 'image/jpeg', Buffer.from([0xff])]),
    error => error.code === '23505',
  );
});

test('CHECKs preservam estados, papéis e conclusão', { skip: !hasTestDatabase }, async () => {
  await prepareSchema();

  await assert.rejects(
    pool.query('UPDATE chamados SET estado = $2 WHERE id = $1', [ids.chamado, 'concluido']),
    error => error.code === '23514',
  );
  await assert.rejects(
    pool.query('INSERT INTO atribuicoes_vigentes (chamado_id, tecnico_id, papel) VALUES ($1, $2, $3)', [ids.chamado, ids.tecnicoA, 'invalido']),
    error => error.code === '23514',
  );
});

test('faz commit de uma transação', { skip: !hasTestDatabase }, async () => {
  const tableName = `task02_commit_${Date.now()}`;
  await pool.query(`CREATE TEMP TABLE ${tableName} (value integer)`);

  await withTransaction(async client => {
    await client.query(`INSERT INTO ${tableName} (value) VALUES (1)`);
  });

  const result = await pool.query(`SELECT value FROM ${tableName}`);
  assert.deepEqual(result.rows.map(row => row.value), [1]);
});

test('faz rollback e libera a conexão quando a transação falha', { skip: !hasTestDatabase }, async () => {
  const tableName = `task02_rollback_${Date.now()}`;
  await pool.query(`CREATE TEMP TABLE ${tableName} (value integer)`);

  await assert.rejects(
    withTransaction(async client => {
      await client.query(`INSERT INTO ${tableName} (value) VALUES (1)`);
      throw new Error('falha simulada da transação');
    }),
    /falha simulada da transação/,
  );

  const result = await pool.query(`SELECT value FROM ${tableName}`);
  assert.equal(result.rowCount, 0);
});
