const { pool: defaultPool } = require('./pool');

async function withTransaction(work, options = {}) {
  const databasePool = options.pool || defaultPool;
  const client = await databasePool.connect();

  try {
    await client.query('BEGIN');
    if (options.isolation) {
      await client.query(`SET TRANSACTION ISOLATION LEVEL ${options.isolation}`);
    }

    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      error.rollbackError = rollbackError;
    }
    throw error;
  } finally {
    client.release();
  }
}

function isSerializationConflict(error) {
  return error && (error.code === '40001' || error.code === '40P01');
}

async function withSerializableRetry(work, options = {}) {
  const maxRetries = options.maxRetries ?? 3;
  let attempt = 0;

  while (true) {
    try {
      return await withTransaction(work, {
        ...options,
        isolation: 'SERIALIZABLE',
      });
    } catch (error) {
      if (!isSerializationConflict(error) || attempt >= maxRetries) throw error;
      attempt += 1;
    }
  }
}

module.exports = { isSerializationConflict, withSerializableRetry, withTransaction };
