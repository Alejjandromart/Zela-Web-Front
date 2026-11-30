function isTestEnvironment(env = process.env) {
  return env.NODE_ENV === 'test';
}

function databaseName(env = process.env) {
  const configuredName = isTestEnvironment(env) ? env.TEST_PGDATABASE : env.PGDATABASE;
  if (configuredName) return configuredName;

  const url = isTestEnvironment(env) ? env.TEST_DATABASE_URL : env.DATABASE_URL;
  if (!url) return undefined;

  try {
    return new URL(url).pathname.replace(/^\//, '');
  } catch {
    return undefined;
  }
}

function getPoolConfig(env = process.env) {
  const test = isTestEnvironment(env);
  const url = test ? env.TEST_DATABASE_URL : env.DATABASE_URL;
  const prefix = test ? 'TEST_' : '';

  const config = url ? { connectionString: url } : {
    host: env[`${prefix}PGHOST`] || '127.0.0.1',
    port: Number(env[`${prefix}PGPORT`] || 5432),
    database: env[`${prefix}PGDATABASE`] || undefined,
    user: env[`${prefix}PGUSER`] || undefined,
    password: env[`${prefix}PGPASSWORD`] || undefined,
  };

  config.max = Number(env.PGPOOL_MAX || 10);
  config.idleTimeoutMillis = Number(env.PGIDLE_TIMEOUT_MS || 10000);
  config.connectionTimeoutMillis = Number(env.PGCONNECT_TIMEOUT_MS || 3000);

  if (test) assertTestDatabase(config, env);
  return config;
}

function assertTestDatabase(config, env = process.env) {
  const name = databaseName(env) || config.database;
  if (!name || !name.endsWith('_test')) {
    throw new Error('NODE_ENV=test exige um banco isolado com nome terminado em _test.');
  }

  if (env.PGDATABASE && env.PGDATABASE === name) {
    throw new Error('O banco de testes não pode ser o mesmo banco principal.');
  }
}

module.exports = { getPoolConfig, assertTestDatabase, isTestEnvironment };
