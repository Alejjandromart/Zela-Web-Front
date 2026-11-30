require('dotenv').config();

const { closePool } = require('../src/db/pool');
const { runMigrations } = require('../src/db/migrations');

runMigrations()
  .then(result => {
    if (result.applied.length === 0) {
      console.log('Migrations já aplicadas.');
    } else {
      console.log(`Migrations aplicadas: ${result.applied.join(', ')}`);
    }
  })
  .catch(error => {
    console.error(`Falha nas migrations: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
