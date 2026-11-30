const fs = require('node:fs/promises');
const path = require('node:path');
const { pool: defaultPool } = require('./pool');
const { withTransaction } = require('./transaction');

const migrationsDirectory = path.resolve(__dirname, '../../migrations');

async function migrationFiles(directory = migrationsDirectory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  return entries
    .filter(entry => entry.isFile() && /^\d+_.+\.sql$/.test(entry.name))
    .map(entry => entry.name)
    .sort((left, right) => left.localeCompare(right, undefined, { numeric: true }));
}

async function migrationSql(file, directory = migrationsDirectory) {
  const source = await fs.readFile(path.join(directory, file), 'utf8');
  const include = source.match(/^\s*\\i\s+(.+)\s*$/m);
  if (!include) return source;

  const includedFile = path.resolve(directory, include[1].trim());
  return fs.readFile(includedFile, 'utf8');
}

async function runMigrations(options = {}) {
  const databasePool = options.pool || defaultPool;
  const directory = options.directory || migrationsDirectory;
  const files = await migrationFiles(directory);
  const applied = [];

  for (const file of files) {
    const alreadyApplied = await databasePool.query(
      'SELECT 1 FROM schema_migrations WHERE id = $1',
      [file],
    ).catch(async error => {
      if (error.code !== '42P01') throw error;
      return { rowCount: 0 };
    });

    if (alreadyApplied.rowCount > 0) continue;

    const sql = await migrationSql(file, directory);
    await withTransaction(async client => {
      await client.query(sql);
      await client.query(
        'INSERT INTO schema_migrations (id) VALUES ($1)',
        [file],
      );
    }, { pool: databasePool });
    applied.push(file);
  }

  return { applied, available: files };
}

module.exports = { runMigrations, migrationFiles, migrationSql, migrationsDirectory };
