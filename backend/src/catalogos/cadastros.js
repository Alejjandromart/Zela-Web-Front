const crypto = require('node:crypto');

const { pool: defaultPool } = require('../db/pool');
const { HttpError } = require('../http/errors');
const { sendData, sendNoContent, sendPaginated } = require('../http/responses');
const { parsePagination, validateRequiredString, validateUuid } = require('../http/validation');
const { requireProfiles } = require('../auth/autorizacao');

const DEFINITIONS = {
  locais: {
    path: 'locais',
    table: 'locais',
    resource: 'local',
  },
  categorias: {
    path: 'categorias',
    table: 'categorias',
    resource: 'categoria',
  },
};

function invalidBodyError() {
  return new HttpError(422, 'CORPO_INVALIDO', 'Os dados enviados são inválidos.');
}

function notFoundError(definition) {
  return new HttpError(404, `${definition.resource.toUpperCase()}_NAO_ENCONTRADO`, `O ${definition.resource} não foi encontrado.`);
}

function conflictError(definition) {
  return new HttpError(
    409,
    `${definition.resource.toUpperCase()}_VINCULADO`,
    `O ${definition.resource} possui vínculos e não pode ser excluído.`,
  );
}

function parseActiveFilter(req, user) {
  const value = req.query.ativo;
  if (value === undefined || value === 'true') return true;

  if (!['false', 'todos'].includes(value)) {
    throw new HttpError(400, 'PARAMETRO_INVALIDO', 'O parâmetro de consulta é inválido.', { field: 'ativo' });
  }

  if (user.perfil !== 'administrador') {
    throw new HttpError(403, 'PERFIL_SEM_PERMISSAO', 'O perfil não tem permissão para esta operação.');
  }

  return value === 'todos' ? null : false;
}

function validateCreateInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalidBodyError();
  return { nome: validateRequiredString(body.nome, 'nome', { maxLength: 120 }) };
}

function validatePatchInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalidBodyError();

  const input = {};
  if (Object.hasOwn(body, 'nome')) input.nome = validateRequiredString(body.nome, 'nome', { maxLength: 120 });
  if (Object.hasOwn(body, 'ativo')) {
    if (typeof body.ativo !== 'boolean') {
      throw new HttpError(422, 'CAMPO_INVALIDO', 'O campo informado é inválido.', { field: 'ativo' });
    }
    input.ativo = body.ativo;
  }

  if (Object.keys(input).length === 0) throw invalidBodyError();
  return input;
}

function publicRecord(row) {
  return { id: row.id, nome: row.nome, ativo: row.ativo };
}

async function listRecords(definition, req, options = {}) {
  const databasePool = options.pool || defaultPool;
  const ativo = parseActiveFilter(req, req.auth.user);
  const { pagina, limite } = parsePagination(req.query);
  const offset = (pagina - 1) * limite;
  const activeClause = ativo === null ? '' : 'WHERE ativo = $1';
  const countParams = ativo === null ? [] : [ativo];
  const rowsParams = ativo === null ? [limite, offset] : [ativo, limite, offset];
  const limitParameter = ativo === null ? '$1' : '$2';
  const offsetParameter = ativo === null ? '$2' : '$3';

  const [count, rows] = await Promise.all([
    databasePool.query(`SELECT COUNT(*)::int AS total FROM ${definition.table} ${activeClause}`, countParams),
    databasePool.query(
      `SELECT id, nome, ativo
       FROM ${definition.table}
       ${activeClause}
       ORDER BY nome ASC, id ASC
       LIMIT ${limitParameter} OFFSET ${offsetParameter}`,
      rowsParams,
    ),
  ]);

  return {
    data: rows.rows.map(publicRecord),
    paginacao: { pagina, limite, total: count.rows[0].total },
  };
}

async function createRecord(definition, input, options = {}) {
  const databasePool = options.pool || defaultPool;
  const result = await databasePool.query(
    `INSERT INTO ${definition.table} (id, nome, ativo)
     VALUES ($1, $2, true)
     RETURNING id, nome, ativo`,
    [crypto.randomUUID(), input.nome],
  );
  return publicRecord(result.rows[0]);
}

async function updateRecord(definition, id, input, options = {}) {
  const databasePool = options.pool || defaultPool;
  const fields = [];
  const values = [id];

  if (Object.hasOwn(input, 'nome')) {
    values.push(input.nome);
    fields.push(`nome = $${values.length}`);
  }
  if (Object.hasOwn(input, 'ativo')) {
    values.push(input.ativo);
    fields.push(`ativo = $${values.length}`);
  }

  const result = await databasePool.query(
    `UPDATE ${definition.table}
     SET ${fields.join(', ')}
     WHERE id = $1
     RETURNING id, nome, ativo`,
    values,
  );
  if (result.rowCount !== 1) throw notFoundError(definition);
  return publicRecord(result.rows[0]);
}

async function deleteRecord(definition, id, options = {}) {
  const databasePool = options.pool || defaultPool;
  try {
    const result = await databasePool.query(`DELETE FROM ${definition.table} WHERE id = $1`, [id]);
    if (result.rowCount !== 1) throw notFoundError(definition);
  } catch (error) {
    if (error.code === '23503') throw conflictError(definition);
    throw error;
  }
}

function registerCollectionRoutes(router, definition, options = {}) {
  const databasePool = options.pool || defaultPool;
  const adminOnly = requireProfiles('administrador', { pool: databasePool });

  router.get(`/${definition.path}`, requireProfiles(['solicitante', 'tecnico', 'administrador'], { pool: databasePool }), async (req, res, next) => {
    try {
      const result = await listRecords(definition, req, { pool: databasePool });
      sendPaginated(res, result.data, result.paginacao);
    } catch (error) {
      next(error);
    }
  });

  router.post(`/${definition.path}`, adminOnly, async (req, res, next) => {
    try {
      const record = await createRecord(definition, validateCreateInput(req.body), { pool: databasePool });
      sendData(res, record, 201);
    } catch (error) {
      next(error);
    }
  });

  router.patch(`/${definition.path}/:id`, adminOnly, async (req, res, next) => {
    try {
      const id = validateUuid(req.params.id);
      const record = await updateRecord(definition, id, validatePatchInput(req.body), { pool: databasePool });
      sendData(res, record);
    } catch (error) {
      next(error);
    }
  });

  router.delete(`/${definition.path}/:id`, adminOnly, async (req, res, next) => {
    try {
      const id = validateUuid(req.params.id);
      await deleteRecord(definition, id, { pool: databasePool });
      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  });
}

function registerCatalogRoutes(router, options = {}) {
  Object.values(DEFINITIONS).forEach(definition => registerCollectionRoutes(router, definition, options));
}

module.exports = {
  DEFINITIONS,
  createRecord,
  deleteRecord,
  listRecords,
  registerCatalogRoutes,
  updateRecord,
  validateCreateInput,
  validatePatchInput,
};
