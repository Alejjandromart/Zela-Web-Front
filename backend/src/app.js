const cors = require('cors');
const express = require('express');
const { normalizeError, HttpError, unsupportedMediaTypeError } = require('./http/errors');
const { sendData, sendError } = require('./http/responses');
const { registerCadastroRoute } = require('./auth/cadastro');
const { registerSessionRoutes } = require('./auth/sessoes');
const { registerCatalogRoutes } = require('./catalogos/cadastros');
const { registerTechnicianRoutes } = require('./tecnicos/tecnicos');
const { registerChamadaRoutes } = require('./chamados/chamados');

function allowedOrigins(value) {
  return new Set(
    String(value || 'http://127.0.0.1:8000,http://localhost:8000')
      .split(',')
      .map(origin => origin.trim())
      .filter(Boolean),
  );
}

function createCorsOptions() {
  const origins = allowedOrigins(process.env.CORS_ORIGINS);

  return {
    origin(origin, callback) {
      // Permite ferramentas locais sem Origin (curl, testes e health checks).
      if (!origin || origins.has(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error('Origem não permitida pelo CORS.'));
    },
  };
}

function notFoundHandler(_req, _res, next) {
  next(new HttpError(404, 'ROTA_NAO_ENCONTRADA', 'A rota solicitada não foi encontrada.'));
}

function errorHandler(error, req, res, _next) {
  if (res.headersSent) {
    _next(error);
    return;
  }

  if (process.env.NODE_ENV !== 'production') {
    console.error('Falha HTTP interna:', {
      method: req.method,
      path: req.originalUrl,
      name: error?.name,
      code: error?.code,
      message: error?.message,
      detail: error?.detail,
      constraint: error?.constraint,
    });
  }

  const normalized = normalizeError(error);
  if (normalized.statusCode === 401 && !res.get('WWW-Authenticate')) {
    res.set('WWW-Authenticate', 'Bearer');
  }
  sendError(res, normalized);
}

function requireSupportedApiMediaType(req, _res, next) {
  const hasBody = req.headers['content-length'] !== undefined
    && Number(req.headers['content-length']) > 0;
  if (!hasBody || !['POST', 'PUT', 'PATCH'].includes(req.method)) {
    next();
    return;
  }

  const contentType = req.headers['content-type'] || '';
  if (contentType.startsWith('application/json') || contentType.startsWith('multipart/form-data')) {
    next();
    return;
  }

  next(unsupportedMediaTypeError());
}

function createApp(configureApi) {
  const app = express();
  const api = express.Router();

  registerCadastroRoute(api);
  registerSessionRoutes(api);
  registerCatalogRoutes(api);
  registerTechnicianRoutes(api);
  registerChamadaRoutes(api);
  if (configureApi) configureApi(api);

  app.disable('x-powered-by');
  app.use(cors(createCorsOptions()));
  app.use('/api/v1', requireSupportedApiMediaType);
  app.use(express.json({ limit: '5mb' }));

  app.get('/health', (_req, res) => {
    sendData(res, {
      status: 'ok',
      service: 'zela-backend',
    });
  });

  // O prefixo já fica reservado para as rotas do contrato da API.
  app.use('/api/v1', api);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();

module.exports = { app, createApp, createCorsOptions, errorHandler };
