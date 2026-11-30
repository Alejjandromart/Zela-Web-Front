const crypto = require('node:crypto');
const argon2 = require('argon2');

const { pool: defaultPool } = require('../db/pool');
const { withTransaction } = require('../db/transaction');
const { HttpError } = require('../http/errors');
const { sendData } = require('../http/responses');
const { validateRequiredString } = require('../http/validation');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

function validateCadastroInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(422, 'CORPO_INVALIDO', 'Os dados de cadastro são inválidos.');
  }

  const nome = validateRequiredString(body.nome, 'nome', { maxLength: 120 });
  const email = normalizeEmail(body.email);
  const senha = body.senha;

  if (typeof email !== 'string' || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    throw new HttpError(422, 'EMAIL_INVALIDO', 'O e-mail informado é inválido.', { field: 'email' });
  }

  if (typeof senha !== 'string' || senha.length < 4 || senha.length > 8) {
    throw new HttpError(422, 'SENHA_INVALIDA', 'A senha deve ter entre 4 e 8 caracteres.', { field: 'senha' });
  }

  return { nome, email, senha };
}

async function createSolicitante(input, options = {}) {
  const databasePool = options.pool || defaultPool;
  const hashPassword = options.hashPassword || (password => argon2.hash(password, { type: argon2.argon2id }));
  const id = crypto.randomUUID();
  const senhaHash = await hashPassword(input.senha);

  try {
    return await withTransaction(async client => {
      const result = await client.query(
        `INSERT INTO usuarios (id, nome, email, senha_hash, perfil)
         VALUES ($1, $2, $3, $4, 'solicitante')
         RETURNING id, nome, email, perfil`,
        [id, input.nome, input.email, senhaHash],
      );

      return result.rows[0];
    }, { pool: databasePool });
  } catch (error) {
    if (error.code === '23505' && error.constraint === 'usuarios_email_key') {
      throw new HttpError(409, 'EMAIL_EM_USO', 'O e-mail informado já está cadastrado.', { field: 'email' });
    }
    throw error;
  }
}

function registerCadastroRoute(router, options = {}) {
  router.post('/auth/cadastro', async (req, res, next) => {
    try {
      const input = validateCadastroInput(req.body);
      const user = await createSolicitante(input, options);
      sendData(res, user, 201);
    } catch (error) {
      next(error);
    }
  });
}

module.exports = {
  createSolicitante,
  normalizeEmail,
  registerCadastroRoute,
  validateCadastroInput,
};
