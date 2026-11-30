const { Pool } = require('pg');
const { getPoolConfig } = require('./config');

const pool = new Pool(getPoolConfig());

pool.on('error', error => {
  console.error('Erro inesperado em cliente ocioso do PostgreSQL:', error.message);
});

async function closePool() {
  await pool.end();
}

module.exports = { pool, closePool };
