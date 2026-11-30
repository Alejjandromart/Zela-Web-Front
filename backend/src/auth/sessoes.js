const crypto = require('node:crypto');
const argon2 = require('argon2');

const { pool: defaultPool } = require('../db/pool');
const { withTransaction } = require('../db/transaction');
const { HttpError } = require('../http/errors');
const { sendData, sendNoContent } = require('../http/responses');
const { normalizeEmail } = require('./cadastro');

const SESSION_DURATION_HOURS = 8;

function credentialsError() {
  return new HttpError(401, 'CREDENCIAIS_INVALIDAS', 'E-mail ou senha inválidos.');
}

function sessionError() {
  return new HttpError(401, 'SESSAO_INVALIDA', 'A sessão é inválida ou expirou.');
}

function validateLoginInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw credentialsError();

  const email = normalizeEmail(body.email);
  if (typeof email !== 'string' || !email.includes('@') || typeof body.senha !== 'string') {
    throw credentialsError();
  }

  return { email, senha: body.senha };
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token, 'utf8').digest();
}

function createOpaqueToken() {
  return crypto.randomBytes(32).toString('base64url');
}

async function verifyPassword(password, passwordHash) {
  try {
    return await argon2.verify(passwordHash, password);
  } catch {
    return false;
  }
}

async function login(input, options = {}) {
  const databasePool = options.pool || defaultPool;
  const result = await databasePool.query(
    `SELECT id, nome, email, senha_hash, perfil
     FROM usuarios
     WHERE email = $1`,
    [input.email],
  );

  const user = result.rows[0];
  if (!user || !(await verifyPassword(input.senha, user.senha_hash))) {
    throw credentialsError();
  }

  const token = createOpaqueToken();
  const tokenHash = hashToken(token);
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_DURATION_HOURS * 60 * 60 * 1000);

  await withTransaction(async client => {
    await client.query(
      `INSERT INTO sessoes (id, usuario_id, token_hash, expira_em)
       VALUES ($1, $2, $3, $4)`,
      [sessionId, user.id, tokenHash, expiresAt],
    );
  }, { pool: databasePool });

  return {
    token,
    expira_em: expiresAt.toISOString(),
    usuario: publicUser(user),
  };
}

async function authenticateRequest(req, options = {}) {
  const authorization = req.get('authorization') || '';
  const match = authorization.match(/^Bearer\s+([^\s]+)$/i);
  if (!match) throw sessionError();

  const databasePool = options.pool || defaultPool;
  const result = await databasePool.query(
    `SELECT s.id AS sessao_id, u.id, u.nome, u.email, u.perfil
     FROM sessoes s
     INNER JOIN usuarios u ON u.id = s.usuario_id
     WHERE s.token_hash = $1
       AND s.revogada_em IS NULL
       AND s.expira_em > CURRENT_TIMESTAMP`,
    [hashToken(match[1])],
  );

  if (result.rowCount !== 1) throw sessionError();

  const row = result.rows[0];
  req.auth = {
    sessionId: row.sessao_id,
    user: publicUser(row),
  };
  return req.auth;
}

function publicUser(user) {
  return {
    id: user.id,
    nome: user.nome,
    email: user.email,
    perfil: user.perfil,
  };
}

function registerSessionRoutes(router, options = {}) {
  router.post('/auth/login', async (req, res, next) => {
    try {
      const input = validateLoginInput(req.body);
      sendData(res, await login(input, options));
    } catch (error) {
      next(error);
    }
  });

  router.get('/auth/me', async (req, res, next) => {
    try {
      const auth = await authenticateRequest(req, options);
      sendData(res, auth.user);
    } catch (error) {
      next(error);
    }
  });

  router.post('/auth/logout', async (req, res, next) => {
    try {
      const auth = await authenticateRequest(req, options);
      const databasePool = options.pool || defaultPool;
      await databasePool.query(
        `UPDATE sessoes
         SET revogada_em = CURRENT_TIMESTAMP
         WHERE id = $1 AND revogada_em IS NULL`,
        [auth.sessionId],
      );
      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  });
}

module.exports = {
  authenticateRequest,
  createOpaqueToken,
  hashToken,
  login,
  publicUser,
  registerSessionRoutes,
  validateLoginInput,
};
