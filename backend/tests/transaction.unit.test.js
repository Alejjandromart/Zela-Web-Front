const assert = require('node:assert/strict');
const { test } = require('node:test');

const { withSerializableRetry, withTransaction } = require('../src/db/transaction');

function fakePool() {
  const queries = [];
  const client = {
    async query(sql) {
      queries.push(sql);
    },
    release() {
      queries.push('RELEASE');
    },
  };

  return {
    queries,
    async connect() {
      queries.push('CONNECT');
      return client;
    },
  };
}

test('helper transacional confirma e libera a conexão', async () => {
  const databasePool = fakePool();

  await withTransaction(async client => {
    await client.query('SELECT 1');
  }, { pool: databasePool });

  assert.deepEqual(databasePool.queries, ['CONNECT', 'BEGIN', 'SELECT 1', 'COMMIT', 'RELEASE']);
});

test('helper transacional reverte e libera a conexão após falha', async () => {
  const databasePool = fakePool();

  await assert.rejects(
    withTransaction(async client => {
      await client.query('INSERT INTO exemplo VALUES (1)');
      throw new Error('erro de teste');
    }, { pool: databasePool }),
    /erro de teste/,
  );

  assert.deepEqual(databasePool.queries, [
    'CONNECT',
    'BEGIN',
    'INSERT INTO exemplo VALUES (1)',
    'ROLLBACK',
    'RELEASE',
  ]);
});

test('helper serializável repete a transação após conflito limitado', async () => {
  const queries = [];
  let commits = 0;
  const databasePool = {
    async connect() {
      return {
        async query(sql) {
          queries.push(sql);
          if (sql === 'COMMIT' && commits++ === 0) {
            const error = new Error('conflito de serialização');
            error.code = '40001';
            throw error;
          }
        },
        release() {
          queries.push('RELEASE');
        },
      };
    },
  };

  let executions = 0;
  await withSerializableRetry(async client => {
    executions += 1;
    await client.query('SELECT distribuição');
  }, { pool: databasePool, maxRetries: 1 });

  assert.equal(executions, 2);
  assert.deepEqual(queries, [
    'BEGIN', 'SET TRANSACTION ISOLATION LEVEL SERIALIZABLE', 'SELECT distribuição', 'COMMIT', 'ROLLBACK', 'RELEASE',
    'BEGIN', 'SET TRANSACTION ISOLATION LEVEL SERIALIZABLE', 'SELECT distribuição', 'COMMIT', 'RELEASE',
  ]);
});
