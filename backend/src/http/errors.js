class HttpError extends Error {
  constructor(statusCode, code, message, options = {}) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.code = code;
    this.field = options.field;
    this.headers = options.headers;
  }
}

function malformedJsonError() {
  return new HttpError(
    400,
    'JSON_MALFORMADO',
    'O corpo da requisição contém JSON malformado.',
  );
}

function payloadTooLargeError() {
  return new HttpError(
    413,
    'CONTEUDO_MUITO_GRANDE',
    'O conteúdo enviado excede o limite permitido.',
  );
}

function unsupportedMediaTypeError() {
  return new HttpError(
    415,
    'TIPO_DE_MIDIA_NAO_SUPORTADO',
    'O tipo de mídia da requisição não é compatível.',
  );
}

function normalizeError(error) {
  if (error?.type === 'entity.parse.failed') return malformedJsonError();
  if (error?.type === 'entity.too.large') return payloadTooLargeError();
  if (error?.type === 'encoding.unsupported') return unsupportedMediaTypeError();

  if (error instanceof HttpError) return error;

  return new HttpError(500, 'ERRO_INTERNO', 'Ocorreu uma falha interna.');
}

module.exports = {
  HttpError,
  malformedJsonError,
  normalizeError,
  payloadTooLargeError,
  unsupportedMediaTypeError,
};
