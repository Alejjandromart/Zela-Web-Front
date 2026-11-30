const crypto = require('node:crypto');
const argon2 = require('argon2');

const { pool: defaultPool } = require('../db/pool');
const { withTransaction } = require('../db/transaction');
const { HttpError } = require('../http/errors');
const { sendData, sendPaginated } = require('../http/responses');
const { normalizeEmail } = require('../auth/cadastro');
const { requireProfiles } = require('../auth/autorizacao');
const { parsePagination, validateRequiredString, validateUuid } = require('../http/validation');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function invalidField(field, message = 'O campo informado é inválido.') {
  return new HttpError(422, 'CAMPO_INVALIDO', message, { field });
}

function notFoundError() {
  return new HttpError(404, 'TECNICO_NAO_ENCONTRADO', 'O técnico não foi encontrado.');
}

function invalidCategoriesError() {
  return new HttpError(422, 'CATEGORIAS_INVALIDAS', 'As categorias informadas são inválidas ou estão inativas.', { field: 'categoria_ids' });
}

function validateCategoryIds(value) {
  if (!Array.isArray(value)) throw invalidField('categoria_ids');

  const ids = value.map(categoryId => {
    if (typeof categoryId !== 'string') throw invalidCategoriesError();
    try {
      return validateUuid(categoryId, 'categoria_ids');
    } catch {
      throw invalidCategoriesError();
    }
  });

  if (new Set(ids).size !== ids.length) throw invalidCategoriesError();
  return ids;
}

function validateEmail(value) {
  const email = normalizeEmail(value);
  if (typeof email !== 'string' || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    throw invalidField('email', 'O e-mail informado é inválido.');
  }
  return email;
}

function validatePassword(value) {
  if (typeof value !== 'string' || value.length < 4 || value.length > 8) {
    throw invalidField('senha', 'A senha deve ter entre 4 e 8 caracteres.');
  }
  return value;
}

function validateAvailability(value) {
  if (value !== undefined && typeof value !== 'boolean') throw invalidField('disponivel');
  return value === undefined ? false : value;
}

function validateCreateInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(422, 'CORPO_INVALIDO', 'Os dados do técnico são inválidos.');
  }

  return {
    nome: validateRequiredString(body.nome, 'nome', { maxLength: 120 }),
    email: validateEmail(body.email),
    senha: validatePassword(body.senha),
    disponivel: validateAvailability(body.disponivel),
    categoria_ids: body.categoria_ids === undefined ? [] : validateCategoryIds(body.categoria_ids),
  };
}

function validatePatchInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(422, 'CORPO_INVALIDO', 'Os dados do técnico são inválidos.');
  }

  const allowed = new Set(['disponivel', 'categoria_ids']);
  if (Object.keys(body).some(key => !allowed.has(key))) throw new HttpError(422, 'CORPO_INVALIDO', 'Os dados do técnico são inválidos.');
  if (!Object.hasOwn(body, 'disponivel') && !Object.hasOwn(body, 'categoria_ids')) {
    throw new HttpError(422, 'CORPO_INVALIDO', 'Os dados do técnico são inválidos.');
  }

  const input = {};
  if (Object.hasOwn(body, 'disponivel')) input.disponivel = validateAvailability(body.disponivel);
  if (Object.hasOwn(body, 'categoria_ids')) input.categoria_ids = validateCategoryIds(body.categoria_ids);
  return input;
}

async function assertActiveCategories(client, categoryIds) {
  if (categoryIds.length === 0) return;

  const result = await client.query(
    `SELECT id
     FROM categorias
     WHERE ativo = true AND id = ANY($1::uuid[])`,
    [categoryIds],
  );
  if (result.rowCount !== categoryIds.length) throw invalidCategoriesError();
}

function publicTechnician(row) {
  return {
    id: row.id,
    nome: row.nome,
    email: row.email,
    disponivel: row.disponivel,
    categoria_ids: row.categoria_ids || [],
  };
}

async function readTechnician(client, id) {
  const result = await client.query(
    `SELECT u.id, u.nome, u.email, t.disponivel,
            COALESCE(
              ARRAY_AGG(tc.categoria_id ORDER BY tc.categoria_id)
                FILTER (WHERE tc.categoria_id IS NOT NULL),
              ARRAY[]::uuid[]
            ) AS categoria_ids
     FROM usuarios u
     INNER JOIN tecnicos t ON t.usuario_id = u.id
     LEFT JOIN tecnico_categorias tc ON tc.tecnico_id = t.usuario_id
     WHERE u.id = $1 AND u.perfil = 'tecnico'
     GROUP BY u.id, u.nome, u.email, t.disponivel`,
    [id],
  );
  if (result.rowCount !== 1) throw notFoundError();
  return publicTechnician(result.rows[0]);
}

async function createTechnician(input, options = {}) {
  const databasePool = options.pool || defaultPool;
  const hashPassword = options.hashPassword || (password => argon2.hash(password, { type: argon2.argon2id }));
  const userId = crypto.randomUUID();
  const passwordHash = await hashPassword(input.senha);

  try {
    return await withTransaction(async client => {
      await assertActiveCategories(client, input.categoria_ids);
      await client.query(
        `INSERT INTO usuarios (id, nome, email, senha_hash, perfil)
         VALUES ($1, $2, $3, $4, 'tecnico')`,
        [userId, input.nome, input.email, passwordHash],
      );
      await client.query(
        'INSERT INTO tecnicos (usuario_id, disponivel) VALUES ($1, $2)',
        [userId, input.disponivel],
      );
      if (input.categoria_ids.length > 0) {
        await client.query(
          `INSERT INTO tecnico_categorias (tecnico_id, categoria_id)
           SELECT $1, categoria_id
           FROM unnest($2::uuid[]) AS categoria_id`,
          [userId, input.categoria_ids],
        );
      }
      return readTechnician(client, userId);
    }, { pool: databasePool });
  } catch (error) {
    if (error.code === '23505' && error.constraint === 'usuarios_email_key') {
      throw new HttpError(409, 'EMAIL_EM_USO', 'O e-mail informado já está cadastrado.', { field: 'email' });
    }
    throw error;
  }
}

async function updateTechnician(id, input, options = {}) {
  const databasePool = options.pool || defaultPool;
  return withTransaction(async client => {
    const exists = await client.query('SELECT 1 FROM tecnicos WHERE usuario_id = $1 FOR UPDATE', [id]);
    if (exists.rowCount !== 1) throw notFoundError();

    if (Object.hasOwn(input, 'categoria_ids')) await assertActiveCategories(client, input.categoria_ids);
    if (Object.hasOwn(input, 'disponivel')) {
      await client.query('UPDATE tecnicos SET disponivel = $2 WHERE usuario_id = $1', [id, input.disponivel]);
    }
    if (Object.hasOwn(input, 'categoria_ids')) {
      await client.query('DELETE FROM tecnico_categorias WHERE tecnico_id = $1', [id]);
      if (input.categoria_ids.length > 0) {
        await client.query(
          `INSERT INTO tecnico_categorias (tecnico_id, categoria_id)
           SELECT $1, categoria_id
           FROM unnest($2::uuid[]) AS categoria_id`,
          [id, input.categoria_ids],
        );
      }
    }
    return readTechnician(client, id);
  }, { pool: databasePool });
}

function parseFilters(query) {
  let disponivel;
  if (query.disponivel !== undefined) {
    if (!['true', 'false'].includes(query.disponivel)) throw new HttpError(400, 'PARAMETRO_INVALIDO', 'O parâmetro de consulta é inválido.', { field: 'disponivel' });
    disponivel = query.disponivel === 'true';
  }

  const categoriaId = query.categoria_id === undefined
    ? undefined
    : validateUuid(query.categoria_id, 'categoria_id');
  return { disponivel, categoriaId };
}

async function listTechnicians(req, options = {}) {
  const databasePool = options.pool || defaultPool;
  const { disponivel, categoriaId } = parseFilters(req.query);
  const { pagina, limite } = parsePagination(req.query);
  const filters = ["u.perfil = 'tecnico'"];
  const params = [];

  if (disponivel !== undefined) {
    params.push(disponivel);
    filters.push(`t.disponivel = $${params.length}`);
  }
  if (categoriaId !== undefined) {
    params.push(categoriaId);
    filters.push(`EXISTS (SELECT 1 FROM tecnico_categorias tf WHERE tf.tecnico_id = t.usuario_id AND tf.categoria_id = $${params.length})`);
  }

  const where = filters.join(' AND ');
  const count = await databasePool.query(`SELECT COUNT(*)::int AS total FROM usuarios u INNER JOIN tecnicos t ON t.usuario_id = u.id WHERE ${where}`, params);
  const limitParameter = params.length + 1;
  const offsetParameter = params.length + 2;
  const rows = await databasePool.query(
    `SELECT u.id, u.nome, u.email, t.disponivel,
            COALESCE(
              ARRAY_AGG(tc.categoria_id ORDER BY tc.categoria_id)
                FILTER (WHERE tc.categoria_id IS NOT NULL),
              ARRAY[]::uuid[]
            ) AS categoria_ids
     FROM usuarios u
     INNER JOIN tecnicos t ON t.usuario_id = u.id
     LEFT JOIN tecnico_categorias tc ON tc.tecnico_id = t.usuario_id
     WHERE ${where}
     GROUP BY u.id, u.nome, u.email, t.disponivel
     ORDER BY u.nome ASC, u.id ASC
     LIMIT $${limitParameter} OFFSET $${offsetParameter}`,
    [...params, limite, (pagina - 1) * limite],
  );

  return {
    data: rows.rows.map(publicTechnician),
    paginacao: { pagina, limite, total: count.rows[0].total },
  };
}

function registerTechnicianRoutes(router, options = {}) {
  const databasePool = options.pool || defaultPool;
  const adminOnly = requireProfiles('administrador', { pool: databasePool });

  router.get('/tecnicos', adminOnly, async (req, res, next) => {
    try {
      const result = await listTechnicians(req, { pool: databasePool });
      sendPaginated(res, result.data, result.paginacao);
    } catch (error) {
      next(error);
    }
  });

  router.post('/tecnicos', adminOnly, async (req, res, next) => {
    try {
      const technician = await createTechnician(validateCreateInput(req.body), { pool: databasePool });
      sendData(res, technician, 201);
    } catch (error) {
      next(error);
    }
  });

  router.patch('/tecnicos/:id', adminOnly, async (req, res, next) => {
    try {
      const id = validateUuid(req.params.id);
      const technician = await updateTechnician(id, validatePatchInput(req.body), { pool: databasePool });
      sendData(res, technician);
    } catch (error) {
      next(error);
    }
  });
}

module.exports = {
  assertActiveCategories,
  createTechnician,
  listTechnicians,
  parseFilters,
  registerTechnicianRoutes,
  updateTechnician,
  validateCategoryIds,
  validateCreateInput,
  validatePatchInput,
};
