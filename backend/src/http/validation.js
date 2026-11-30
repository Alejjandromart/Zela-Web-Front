const { HttpError } = require('./errors');

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(value) {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

function validateUuid(value, field = 'id') {
  if (!isUuid(value)) {
    throw new HttpError(400, 'UUID_MALFORMADO', 'O identificador deve ser um UUID válido.', { field });
  }

  return value;
}

function validateRequiredString(value, field, options = {}) {
  const { maxLength } = options;
  if (typeof value !== 'string' || value.trim() === '') {
    throw new HttpError(422, 'CAMPO_INVALIDO', 'O campo informado é inválido.', { field });
  }

  const normalized = value.trim();
  if (maxLength && normalized.length > maxLength) {
    throw new HttpError(422, 'CAMPO_INVALIDO', 'O campo informado é inválido.', { field });
  }

  return normalized;
}

function validateEnum(value, allowed, field) {
  if (!allowed.includes(value)) {
    throw new HttpError(422, 'CAMPO_INVALIDO', 'O campo informado é inválido.', { field });
  }

  return value;
}

function parsePagination(query = {}) {
  const pagina = parsePositiveInteger(query.pagina, 1, 'pagina');
  const limite = parsePositiveInteger(query.limite, 20, 'limite');

  if (limite > 100) {
    throw new HttpError(400, 'PARAMETRO_INVALIDO', 'O parâmetro de consulta é inválido.', { field: 'limite' });
  }

  return { pagina, limite };
}

function parsePositiveInteger(value, defaultValue, field) {
  if (value === undefined) return defaultValue;
  if (!/^[1-9][0-9]*$/.test(String(value))) {
    throw new HttpError(400, 'PARAMETRO_INVALIDO', 'O parâmetro de consulta é inválido.', { field });
  }

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new HttpError(400, 'PARAMETRO_INVALIDO', 'O parâmetro de consulta é inválido.', { field });
  }

  return parsed;
}

module.exports = {
  isUuid,
  parsePagination,
  validateEnum,
  validateRequiredString,
  validateUuid,
};
