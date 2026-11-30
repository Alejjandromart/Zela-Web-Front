const { pool: defaultPool } = require('../db/pool');
const { HttpError } = require('../http/errors');
const { authenticateRequest } = require('./sessoes');
const { validateUuid } = require('../http/validation');

function forbiddenProfileError() {
  return new HttpError(403, 'PERFIL_SEM_PERMISSAO', 'O perfil não tem permissão para esta operação.');
}

function resourceNotFoundError() {
  return new HttpError(404, 'CHAMADO_NAO_ENCONTRADO', 'O chamado não foi encontrado.');
}

function principalRequiredError() {
  return new HttpError(403, 'PRINCIPAL_NECESSARIO', 'Somente o principal atual pode executar esta operação.');
}

function requireAuthentication(options = {}) {
  return async (req, _res, next) => {
    try {
      if (!req.auth) await authenticateRequest(req, options);
      next();
    } catch (error) {
      next(error);
    }
  };
}

function requireProfiles(profiles, options = {}) {
  const allowedProfiles = Array.isArray(profiles) ? profiles : [profiles];

  return async (req, _res, next) => {
    try {
      if (!req.auth) await authenticateRequest(req, options);
      if (!allowedProfiles.includes(req.auth.user.perfil)) throw forbiddenProfileError();
      next();
    } catch (error) {
      next(error);
    }
  };
}

async function findChamadoAuthorization(databasePool, chamadoId, userId) {
  const result = await databasePool.query(
    `SELECT c.id, c.solicitante_id,
            EXISTS (
              SELECT 1 FROM atribuicoes_vigentes a
              WHERE a.chamado_id = c.id AND a.tecnico_id = $2
            ) AS tecnico_atribuido,
            EXISTS (
              SELECT 1 FROM atribuicoes_vigentes a
              WHERE a.chamado_id = c.id
                AND a.tecnico_id = $2
                AND a.papel = 'principal'
            ) AS principal_atual
     FROM chamados c
     WHERE c.id = $1`,
    [chamadoId, userId],
  );

  return result.rows[0];
}

function canReadChamado(user, chamado) {
  if (user.perfil === 'administrador') return true;
  if (user.perfil === 'solicitante') return chamado.solicitante_id === user.id;
  return user.perfil === 'tecnico' && chamado.tecnico_atribuido;
}

function requireChamadoAccess(options = {}) {
  const databasePool = options.pool || defaultPool;
  const parameter = options.parameter || 'id';

  return async (req, _res, next) => {
    try {
      if (!req.auth) await authenticateRequest(req, { pool: databasePool });
      const chamadoId = validateUuid(req.params[parameter], parameter);
      const chamado = await findChamadoAuthorization(databasePool, chamadoId, req.auth.user.id);

      if (!chamado || !canReadChamado(req.auth.user, chamado)) throw resourceNotFoundError();

      req.authorization = { chamado, access: 'read' };
      next();
    } catch (error) {
      next(error);
    }
  };
}

function requireChamadoPrincipal(options = {}) {
  const databasePool = options.pool || defaultPool;
  const parameter = options.parameter || 'id';

  return async (req, _res, next) => {
    try {
      if (!req.auth) await authenticateRequest(req, { pool: databasePool });
      const chamadoId = validateUuid(req.params[parameter], parameter);
      const chamado = await findChamadoAuthorization(databasePool, chamadoId, req.auth.user.id);

      if (!chamado) throw resourceNotFoundError();
      if (req.auth.user.perfil !== 'tecnico') throw forbiddenProfileError();
      if (!chamado.tecnico_atribuido) throw resourceNotFoundError();
      if (!chamado.principal_atual) throw principalRequiredError();

      req.authorization = { chamado, access: 'principal' };
      next();
    } catch (error) {
      next(error);
    }
  };
}

module.exports = {
  canReadChamado,
  findChamadoAuthorization,
  requireAuthentication,
  requireChamadoAccess,
  requireChamadoPrincipal,
  requireProfiles,
};
