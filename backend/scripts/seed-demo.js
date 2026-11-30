require('dotenv').config();

const argon2 = require('argon2');
const { pool, closePool } = require('../src/db/pool');
const { withTransaction } = require('../src/db/transaction');

const DEMO_IDS = {
  solicitante: '00000000-0000-4000-8000-000000000101',
  administrador: '00000000-0000-4000-8000-000000000102',
  tecnico: '00000000-0000-4000-8000-000000000103',
  local: '00000000-0000-4000-8000-000000000104',
  categoria: '00000000-0000-4000-8000-000000000105',
};

const required = [
  'DEMO_SOLICITANTE_EMAIL',
  'DEMO_SOLICITANTE_SENHA',
  'DEMO_ADMIN_EMAIL',
  'DEMO_ADMIN_SENHA',
  'DEMO_TECNICO_EMAIL',
  'DEMO_TECNICO_SENHA',
];

function readDemoConfig(env = process.env) {
  if (env.NODE_ENV === 'production' && env.ALLOW_DEMO_SEED !== '1') {
    throw new Error('Seed demonstrativo bloqueado em produção; defina ALLOW_DEMO_SEED=1 somente com autorização.');
  }

  const missing = required.filter(name => !env[name]);
  if (missing.length > 0) {
    throw new Error(`Defina as variáveis de demonstração: ${missing.join(', ')}.`);
  }

  for (const name of required.filter(value => value.endsWith('SENHA'))) {
    if (env[name].length < 4 || env[name].length > 8) {
      throw new Error(`${name} deve ter entre 4 e 8 caracteres.`);
    }
  }

  return {
    solicitante: {
      id: DEMO_IDS.solicitante,
      nome: 'Solicitante Demonstração',
      email: env.DEMO_SOLICITANTE_EMAIL.trim().toLowerCase(),
      senha: env.DEMO_SOLICITANTE_SENHA,
      perfil: 'solicitante',
    },
    administrador: {
      id: DEMO_IDS.administrador,
      nome: 'Administrador Demonstração',
      email: env.DEMO_ADMIN_EMAIL.trim().toLowerCase(),
      senha: env.DEMO_ADMIN_SENHA,
      perfil: 'administrador',
    },
    tecnico: {
      id: DEMO_IDS.tecnico,
      nome: 'Técnico Demonstração',
      email: env.DEMO_TECNICO_EMAIL.trim().toLowerCase(),
      senha: env.DEMO_TECNICO_SENHA,
      perfil: 'tecnico',
    },
  };
}

async function seedDemo(config = readDemoConfig()) {
  const passwordHashes = await Promise.all(
    Object.values(config).map(user => argon2.hash(user.senha, { type: argon2.argon2id })),
  );

  await withTransaction(async client => {
    for (const [index, user] of Object.values(config).entries()) {
      await client.query(
        `INSERT INTO usuarios (id, nome, email, senha_hash, perfil)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE
         SET nome = EXCLUDED.nome,
             email = EXCLUDED.email,
             senha_hash = EXCLUDED.senha_hash,
             perfil = EXCLUDED.perfil`,
        [user.id, user.nome, user.email, passwordHashes[index], user.perfil],
      );
    }

    await client.query(
      `INSERT INTO locais (id, nome, ativo)
       VALUES ($1, 'Laboratório 309 — Demonstração', true)
       ON CONFLICT (id) DO UPDATE SET nome = EXCLUDED.nome, ativo = true`,
      [DEMO_IDS.local],
    );
    await client.query(
      `INSERT INTO categorias (id, nome, ativo)
       VALUES ($1, 'Elétrica — Demonstração', true)
       ON CONFLICT (id) DO UPDATE SET nome = EXCLUDED.nome, ativo = true`,
      [DEMO_IDS.categoria],
    );
    await client.query(
      `INSERT INTO tecnicos (usuario_id, disponivel)
       VALUES ($1, true)
       ON CONFLICT (usuario_id) DO UPDATE SET disponivel = true`,
      [DEMO_IDS.tecnico],
    );
    await client.query(
      `INSERT INTO tecnico_categorias (tecnico_id, categoria_id)
       VALUES ($1, $2)
       ON CONFLICT (tecnico_id, categoria_id) DO NOTHING`,
      [DEMO_IDS.tecnico, DEMO_IDS.categoria],
    );
  }, { pool });

  return { ...DEMO_IDS };
}

if (require.main === module) {
  seedDemo()
    .then(ids => {
      console.log(`Dados demonstrativos preparados. IDs: ${JSON.stringify(ids)}`);
    })
    .catch(error => {
      console.error(`Falha no seed demonstrativo: ${error.message}`);
      process.exitCode = 1;
    })
    .finally(async () => {
      await closePool();
    });
}

module.exports = { DEMO_IDS, readDemoConfig, seedDemo };
