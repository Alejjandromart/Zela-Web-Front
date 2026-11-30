const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const argon2 = require('argon2');
const { test } = require('node:test');
const http = require('node:http');
const { HttpError } = require('../src/http/errors');
const { sendData, sendPaginated } = require('../src/http/responses');
const { isUuid, parsePagination, validateUuid } = require('../src/http/validation');
const { createChamada, updateChamadaState } = require('../src/chamados/chamados');
const {
  requireChamadoAccess,
  requireChamadoPrincipal,
  requireProfiles,
} = require('../src/auth/autorizacao');
const { hashToken } = require('../src/auth/sessoes');

process.env.CORS_ORIGINS = 'http://127.0.0.1:8000';
if (process.env.TEST_DATABASE_URL || process.env.TEST_PGDATABASE) process.env.NODE_ENV = 'test';
const { app, createApp, createCorsOptions } = require('../src/app');
const { pool } = require('../src/db/pool');

function request(server, path, options = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: '127.0.0.1',
      port: server.address().port,
      path,
      method: options.method || 'GET',
      headers: options.headers,
    }, response => {
      let body = options.binary ? [] : '';
      if (!options.binary) response.setEncoding('utf8');
      response.on('data', chunk => {
        if (options.binary) body.push(chunk);
        else body += chunk;
      });
      response.on('end', () => resolve({
        statusCode: response.statusCode,
        headers: response.headers,
        body: options.binary ? Buffer.concat(body) : body,
      }));
    });

    req.on('error', reject);
    req.end(options.body);
  });
}

function listen() {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server));
    server.on('error', reject);
  });
}

test('health check responde com o status operacional do backend', async t => {
  const server = await listen();
  t.after(() => server.close());

  const response = await request(server, '/health');

  assert.equal(response.statusCode, 200);
  assert.deepEqual(JSON.parse(response.body), {
    data: { status: 'ok', service: 'zela-backend' },
  });
});

test('rota desconhecida usa o formato centralizado de erro', async t => {
  const server = await listen();
  t.after(() => server.close());

  const response = await request(server, '/api/v1/nao-existe');

  assert.equal(response.statusCode, 404);
  assert.deepEqual(JSON.parse(response.body), {
    erro: {
      codigo: 'ROTA_NAO_ENCONTRADA',
      mensagem: 'A rota solicitada não foi encontrada.',
    },
  });
});

test('CORS permite a origem do frontend configurada', async t => {
  const server = await listen();
  t.after(() => server.close());

  const response = await request(server, '/health', {
    headers: { Origin: 'http://127.0.0.1:8000' },
  });

  assert.equal(response.statusCode, 200);
  assert.equal(response.headers['access-control-allow-origin'], 'http://127.0.0.1:8000');
});

test('CORS aceita as origens locais padrão sem configuração explícita', () => {
  const previousOrigins = process.env.CORS_ORIGINS;
  delete process.env.CORS_ORIGINS;

  try {
    const options = createCorsOptions();
    for (const origin of ['http://127.0.0.1:8000', 'http://localhost:8000']) {
      options.origin(origin, error => assert.equal(error, null));
    }
  } finally {
    if (previousOrigins === undefined) delete process.env.CORS_ORIGINS;
    else process.env.CORS_ORIGINS = previousOrigins;
  }
});

test('helpers de resposta seguem o envelope oficial e a paginação', async t => {
  const testApp = createApp(api => {
    api.get('/resposta', (_req, res) => sendData(res, { id: '1', criado_em: '2026-11-29T12:00:00Z' }));
    api.get('/lista', (_req, res) => sendPaginated(res, [], { pagina: 1, limite: 20, total: 0 }));
  });
  const server = await new Promise(resolve => {
    const instance = testApp.listen(0, '127.0.0.1', () => resolve(instance));
  });
  t.after(() => server.close());

  const response = await request(server, '/api/v1/resposta');
  assert.equal(response.headers['content-type'], 'application/json; charset=utf-8');
  assert.deepEqual(JSON.parse(response.body), {
    data: { id: '1', criado_em: '2026-11-29T12:00:00Z' },
  });

  const listResponse = await request(server, '/api/v1/lista');
  assert.deepEqual(JSON.parse(listResponse.body), {
    data: [],
    paginacao: { pagina: 1, limite: 20, total: 0 },
  });
});

test('valida UUID e parâmetros de paginação conforme o contrato', () => {
  assert.equal(isUuid('00000000-0000-4000-8000-000000000001'), true);
  assert.deepEqual(parsePagination({}), { pagina: 1, limite: 20 });
  assert.deepEqual(parsePagination({ pagina: '2', limite: '100' }), { pagina: 2, limite: 100 });
  assert.throws(() => validateUuid('nao-e-uuid', 'chamado_id'), error => (
    error instanceof HttpError
    && error.statusCode === 400
    && error.code === 'UUID_MALFORMADO'
    && error.field === 'chamado_id'
  ));
  assert.throws(() => parsePagination({ limite: '101' }), error => (
    error instanceof HttpError && error.statusCode === 400 && error.field === 'limite'
  ));
});

test('erros centralizados cobrem status previstos sem expor detalhes internos', async t => {
  const testApp = createApp(api => {
    api.get('/erro/:status', (req, _res, next) => {
      const status = Number(req.params.status);
      next(new HttpError(status, `ERRO_${status}`, 'Mensagem pública controlada.'));
    });
    api.get('/erro-interno', () => {
      throw new Error('SQL secreto: senha=nao-expor');
    });
  });
  const server = await new Promise(resolve => {
    const instance = testApp.listen(0, '127.0.0.1', () => resolve(instance));
  });
  t.after(() => server.close());

  for (const status of [400, 401, 403, 404, 409, 413, 415, 422, 500]) {
    const response = await request(server, `/api/v1/erro/${status}`);
    const body = JSON.parse(response.body);
    assert.equal(response.statusCode, status);
    assert.equal(body.erro.codigo, `ERRO_${status}`);
    assert.equal(body.erro.mensagem, 'Mensagem pública controlada.');
    assert.equal(body.erro.mensagem.includes('SQL'), false);
  }

  const internalResponse = await request(server, '/api/v1/erro-interno');
  assert.equal(internalResponse.statusCode, 500);
  assert.deepEqual(JSON.parse(internalResponse.body), {
    erro: { codigo: 'ERRO_INTERNO', mensagem: 'Ocorreu uma falha interna.' },
  });
});

test('rejeita mídia incompatível e mantém o prefixo da API', async t => {
  const testApp = createApp(api => {
    api.post('/eco', (req, res) => sendData(res, req.body));
  });
  const server = await new Promise(resolve => {
    const instance = testApp.listen(0, '127.0.0.1', () => resolve(instance));
  });
  t.after(() => server.close());

  const response = await request(server, '/api/v1/eco', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain', 'Content-Length': '7' },
    body: 'invalido',
  });
  assert.equal(response.statusCode, 415);
  assert.equal(JSON.parse(response.body).erro.codigo, 'TIPO_DE_MIDIA_NAO_SUPORTADO');
});

test('cadastra solicitante com e-mail normalizado e hash Argon2id', async t => {
  const email = `task05-${Date.now()}@example.com`;
  const server = await listen();
  t.after(() => server.close());

  const response = await request(server, '/api/v1/auth/cadastro', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': String(Buffer.byteLength(JSON.stringify({ nome: ' Ana Souza ', email: ` ${email.toUpperCase()} `, senha: 'Zela42' }))),
    },
    body: JSON.stringify({ nome: ' Ana Souza ', email: ` ${email.toUpperCase()} `, senha: 'Zela42' }),
  });

  assert.equal(response.statusCode, 201);
  const body = JSON.parse(response.body);
  assert.equal(body.data.nome, 'Ana Souza');
  assert.equal(body.data.email, email);
  assert.equal(body.data.perfil, 'solicitante');
  assert.match(body.data.id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  assert.equal(Object.hasOwn(body.data, 'senha'), false);
  assert.equal(Object.hasOwn(body.data, 'senha_hash'), false);

  const stored = await pool.query('SELECT nome, email, senha_hash, perfil FROM usuarios WHERE email = $1', [email]);
  assert.equal(stored.rowCount, 1);
  assert.equal(stored.rows[0].nome, 'Ana Souza');
  assert.equal(stored.rows[0].perfil, 'solicitante');
  assert.notEqual(stored.rows[0].senha_hash, 'Zela42');
  assert.match(stored.rows[0].senha_hash, /^\$argon2id\$/);

  const duplicate = await request(server, '/api/v1/auth/cadastro', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome: 'Outra Pessoa', email: email.toUpperCase(), senha: 'Outra4' }),
  });
  assert.equal(duplicate.statusCode, 409);
  assert.equal(JSON.parse(duplicate.body).erro.codigo, 'EMAIL_EM_USO');
});

test('rejeita campos inválidos no cadastro de solicitante', async t => {
  const server = await listen();
  t.after(() => server.close());

  for (const payload of [
    { nome: '', email: 'ana@example.com', senha: 'Zela42' },
    { nome: 'Ana', email: 'email-invalido', senha: 'Zela42' },
    { nome: 'Ana', email: 'ana@example.com', senha: '123' },
    { nome: 'Ana', email: 'ana@example.com', senha: '123456789' },
  ]) {
    const body = JSON.stringify(payload);
    const response = await request(server, '/api/v1/auth/cadastro', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(body)) },
      body,
    });
    assert.equal(response.statusCode, 422);
    assert.equal(Object.hasOwn(JSON.parse(response.body).erro, 'senha_hash'), false);
  }
});

test('faz login, consulta me e revoga a sessão no logout', async t => {
  const email = `task06-${Date.now()}@example.com`;
  const server = await listen();
  t.after(() => server.close());
  const jsonHeaders = { 'Content-Type': 'application/json' };

  const cadastroBody = JSON.stringify({ nome: 'Usuário Sessão', email, senha: 'Zela42' });
  await request(server, '/api/v1/auth/cadastro', {
    method: 'POST',
    headers: { ...jsonHeaders, 'Content-Length': String(Buffer.byteLength(cadastroBody)) },
    body: cadastroBody,
  });

  const loginBody = JSON.stringify({ email: email.toUpperCase(), senha: 'Zela42' });
  const beforeLogin = Date.now();
  const loginResponse = await request(server, '/api/v1/auth/login', {
    method: 'POST',
    headers: { ...jsonHeaders, 'Content-Length': String(Buffer.byteLength(loginBody)) },
    body: loginBody,
  });
  assert.equal(loginResponse.statusCode, 200);
  const loginData = JSON.parse(loginResponse.body).data;
  assert.match(loginData.token, /^[A-Za-z0-9_-]{43}$/);
  const expiresAt = Date.parse(loginData.expira_em);
  assert.equal(Number.isNaN(expiresAt), false);
  assert.ok(expiresAt >= beforeLogin + (8 * 60 * 60 * 1000) - 5000);
  assert.ok(expiresAt <= beforeLogin + (8 * 60 * 60 * 1000) + 5000);
  assert.equal(Object.hasOwn(loginData.usuario, 'senha_hash'), false);
  assert.equal(Object.hasOwn(loginData, 'token_hash'), false);

  const storedSession = await pool.query(
    'SELECT token_hash, expira_em, revogada_em FROM sessoes WHERE usuario_id = $1 ORDER BY criada_em DESC LIMIT 1',
    [loginData.usuario.id],
  );
  assert.equal(storedSession.rowCount, 1);
  assert.deepEqual(storedSession.rows[0].token_hash, crypto.createHash('sha256').update(loginData.token).digest());
  assert.equal(storedSession.rows[0].revogada_em, null);

  const meResponse = await request(server, '/api/v1/auth/me', {
    headers: { Authorization: `Bearer ${loginData.token}` },
  });
  assert.equal(meResponse.statusCode, 200);
  assert.deepEqual(JSON.parse(meResponse.body).data, loginData.usuario);

  const logoutResponse = await request(server, '/api/v1/auth/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${loginData.token}` },
  });
  assert.equal(logoutResponse.statusCode, 204);
  assert.equal(logoutResponse.body, '');

  const revokedMe = await request(server, '/api/v1/auth/me', {
    headers: { Authorization: `Bearer ${loginData.token}` },
  });
  assert.equal(revokedMe.statusCode, 401);
});

test('rejeita credenciais inválidas e tokens ausentes ou inválidos', async t => {
  const server = await listen();
  t.after(() => server.close());
  const unknownEmailBody = JSON.stringify({ email: 'nao-existe@example.com', senha: 'Zela42' });

  const unknownEmail = await request(server, '/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(unknownEmailBody)) },
    body: unknownEmailBody,
  });
  assert.equal(unknownEmail.statusCode, 401);

  const validEmail = `task06-senha-${Date.now()}@example.com`;
  const cadastroBody = JSON.stringify({ nome: 'Senha Incorreta', email: validEmail, senha: 'Zela42' });
  await request(server, '/api/v1/auth/cadastro', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(cadastroBody)) },
    body: cadastroBody,
  });
  const wrongPasswordBody = JSON.stringify({ email: validEmail, senha: 'errada' });
  const wrongPassword = await request(server, '/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(wrongPasswordBody)) },
    body: wrongPasswordBody,
  });
  assert.equal(wrongPassword.statusCode, 401);

  for (const headers of [{}, { Authorization: 'Bearer token-invalido' }, { Authorization: 'Basic token' }]) {
    const response = await request(server, '/api/v1/auth/me', { headers });
    assert.equal(response.statusCode, 401);
    assert.equal(JSON.parse(response.body).erro.codigo, 'SESSAO_INVALIDA');
  }
});

test('não aceita sessão expirada', async t => {
  const email = `task06-expirada-${Date.now()}@example.com`;
  const server = await listen();
  t.after(() => server.close());
  const cadastroBody = JSON.stringify({ nome: 'Sessão Expirada', email, senha: 'Zela42' });
  await request(server, '/api/v1/auth/cadastro', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(cadastroBody)) },
    body: cadastroBody,
  });
  const loginBody = JSON.stringify({ email, senha: 'Zela42' });
  const loginResponse = await request(server, '/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(loginBody)) },
    body: loginBody,
  });
  const token = JSON.parse(loginResponse.body).data.token;
  await pool.query(
    `UPDATE sessoes SET expira_em = criada_em + INTERVAL '1 second'
     WHERE token_hash = $1`,
    [crypto.createHash('sha256').update(token).digest()],
  );
  await new Promise(resolve => setTimeout(resolve, 1100));

  const response = await request(server, '/api/v1/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(response.statusCode, 401);
});

test('aplica autorização por perfil, proprietário, vínculo e principal atual', async t => {
  const fixture = {
    solicitante: crypto.randomUUID(),
    outroSolicitante: crypto.randomUUID(),
    administrador: crypto.randomUUID(),
    principal: crypto.randomUUID(),
    colaborador: crypto.randomUUID(),
    removido: crypto.randomUUID(),
    local: crypto.randomUUID(),
    categoria: crypto.randomUUID(),
    chamado: crypto.randomUUID(),
  };
  const tokens = Object.fromEntries(
    Object.entries(fixture)
      .filter(([key]) => ['solicitante', 'outroSolicitante', 'administrador', 'principal', 'colaborador', 'removido'].includes(key))
      .map(([key]) => [key, `fixture-${key}-${crypto.randomBytes(24).toString('base64url')}`]),
  );
  const profiles = {
    solicitante: 'solicitante',
    outroSolicitante: 'solicitante',
    administrador: 'administrador',
    principal: 'tecnico',
    colaborador: 'tecnico',
    removido: 'tecnico',
  };

  for (const [key, id] of Object.entries(fixture)) {
    if (!profiles[key]) continue;
    await pool.query(
      `INSERT INTO usuarios (id, nome, email, senha_hash, perfil)
       VALUES ($1, $2, $3, 'fixture-hash', $4)`,
      [id, key, `${key.toLowerCase()}-${Date.now()}@example.com`, profiles[key]],
    );
    await pool.query(
      'INSERT INTO sessoes (id, usuario_id, token_hash, expira_em) VALUES ($1, $2, $3, CURRENT_TIMESTAMP + INTERVAL \'1 hour\')',
      [crypto.randomUUID(), id, hashToken(tokens[key])],
    );
  }
  for (const key of ['principal', 'colaborador', 'removido']) {
    await pool.query('INSERT INTO tecnicos (usuario_id, disponivel) VALUES ($1, true)', [fixture[key]]);
  }
  await pool.query('INSERT INTO locais (id, nome) VALUES ($1, $2)', [fixture.local, 'Local da autorização']);
  await pool.query('INSERT INTO categorias (id, nome) VALUES ($1, $2)', [fixture.categoria, 'Categoria da autorização']);
  await pool.query(
    `INSERT INTO chamados (id, solicitante_id, local_id, categoria_id, titulo, descricao)
     VALUES ($1, $2, $3, $4, 'Chamado de autorização', 'Fixture de autorização')`,
    [fixture.chamado, fixture.solicitante, fixture.local, fixture.categoria],
  );
  await pool.query(
    `INSERT INTO atribuicoes_vigentes (chamado_id, tecnico_id, papel)
     VALUES ($1, $2, 'principal'), ($1, $3, 'colaborador'), ($1, $4, 'colaborador')`,
    [fixture.chamado, fixture.principal, fixture.colaborador, fixture.removido],
  );

  const testApp = createApp(api => {
    api.get('/teste/chamados/:id', requireChamadoAccess({ pool }), (_req, res) => sendData(res, { autorizado: true }));
    api.patch('/teste/chamados/:id/principal', requireChamadoPrincipal({ pool }), (_req, res) => sendData(res, { autorizado: true }));
    api.get('/teste/admin', requireProfiles('administrador', { pool }), (_req, res) => sendData(res, { autorizado: true }));
  });
  const server = await new Promise(resolve => {
    const instance = testApp.listen(0, '127.0.0.1', () => resolve(instance));
  });
  t.after(() => server.close());
  const path = `/api/v1/teste/chamados/${fixture.chamado}`;
  const principalPath = `${path}/principal`;
  const bearer = key => ({ Authorization: `Bearer ${tokens[key]}` });

  assert.equal((await request(server, path)).statusCode, 401);
  assert.equal((await request(server, path, { headers: { Authorization: 'Bearer token-invalido' } })).statusCode, 401);
  assert.equal((await request(server, path, { headers: bearer('solicitante') })).statusCode, 200);
  assert.equal((await request(server, path, { headers: bearer('outroSolicitante') })).statusCode, 404);
  assert.equal((await request(server, path, { headers: bearer('principal') })).statusCode, 200);
  assert.equal((await request(server, path, { headers: bearer('colaborador') })).statusCode, 200);
  assert.equal((await request(server, principalPath, { method: 'PATCH', headers: bearer('principal') })).statusCode, 200);
  assert.equal((await request(server, principalPath, { method: 'PATCH', headers: bearer('colaborador') })).statusCode, 403);
  assert.equal((await request(server, principalPath, { method: 'PATCH', headers: bearer('administrador') })).statusCode, 403);
  assert.equal((await request(server, '/api/v1/teste/admin', { headers: bearer('administrador') })).statusCode, 200);
  assert.equal((await request(server, '/api/v1/teste/admin', { headers: bearer('principal') })).statusCode, 403);

  await pool.query('DELETE FROM atribuicoes_vigentes WHERE chamado_id = $1 AND tecnico_id = $2', [fixture.chamado, fixture.removido]);
  assert.equal((await request(server, path, { headers: bearer('removido') })).statusCode, 404);
});

test('executa CRUD de locais e categorias com filtros, paginação e integridade', async t => {
  const adminId = crypto.randomUUID();
  const solicitanteId = crypto.randomUUID();
  const adminToken = `catalog-admin-${crypto.randomBytes(24).toString('base64url')}`;
  const solicitanteToken = `catalog-solicitante-${crypto.randomBytes(24).toString('base64url')}`;
  const localVinculado = crypto.randomUUID();
  const categoriaVinculada = crypto.randomUUID();
  const chamadoId = crypto.randomUUID();
  const tecnicoId = crypto.randomUUID();

  await pool.query(
    `INSERT INTO usuarios (id, nome, email, senha_hash, perfil)
     VALUES ($1, 'Administrador CRUD', $2, 'fixture-hash', 'administrador'),
            ($3, 'Solicitante CRUD', $4, 'fixture-hash', 'solicitante')`,
    [adminId, `catalog-admin-${Date.now()}@example.com`, solicitanteId, `catalog-solicitante-${Date.now()}@example.com`],
  );
  await pool.query(
    `INSERT INTO sessoes (id, usuario_id, token_hash, expira_em)
     VALUES ($1, $2, $3, CURRENT_TIMESTAMP + INTERVAL '1 hour'),
            ($4, $5, $6, CURRENT_TIMESTAMP + INTERVAL '1 hour')`,
    [crypto.randomUUID(), adminId, hashToken(adminToken), crypto.randomUUID(), solicitanteId, hashToken(solicitanteToken)],
  );
  await pool.query('INSERT INTO usuarios (id, nome, email, senha_hash, perfil) VALUES ($1, $2, $3, $4, $5)', [tecnicoId, 'Técnico CRUD', `catalog-tecnico-${Date.now()}@example.com`, 'fixture-hash', 'tecnico']);
  await pool.query('INSERT INTO tecnicos (usuario_id, disponivel) VALUES ($1, true)', [tecnicoId]);

  const testApp = createApp();
  const server = await new Promise(resolve => {
    const instance = testApp.listen(0, '127.0.0.1', () => resolve(instance));
  });
  t.after(() => server.close());
  const adminHeaders = { Authorization: `Bearer ${adminToken}` };
  const solicitanteHeaders = { Authorization: `Bearer ${solicitanteToken}` };
  const json = body => ({
    'Content-Type': 'application/json',
    'Content-Length': String(Buffer.byteLength(JSON.stringify(body))),
  });

  const localResponse = await request(server, '/api/v1/locais', {
    method: 'POST',
    headers: { ...adminHeaders, ...json({ nome: '  Local CRUD  ' }) },
    body: JSON.stringify({ nome: '  Local CRUD  ' }),
  });
  assert.equal(localResponse.statusCode, 201);
  const local = JSON.parse(localResponse.body).data;
  assert.deepEqual(local, { id: local.id, nome: 'Local CRUD', ativo: true });

  const categoryResponse = await request(server, '/api/v1/categorias', {
    method: 'POST',
    headers: { ...adminHeaders, ...json({ nome: 'Categoria CRUD' }) },
    body: JSON.stringify({ nome: 'Categoria CRUD' }),
  });
  assert.equal(categoryResponse.statusCode, 201);
  const categoria = JSON.parse(categoryResponse.body).data;
  assert.equal(categoria.nome, 'Categoria CRUD');
  assert.equal(categoria.ativo, true);

  const forbiddenCreate = await request(server, '/api/v1/locais', {
    method: 'POST',
    headers: { ...solicitanteHeaders, ...json({ nome: 'Sem permissão' }) },
    body: JSON.stringify({ nome: 'Sem permissão' }),
  });
  assert.equal(forbiddenCreate.statusCode, 403);

  const invalid = await request(server, '/api/v1/locais/not-a-uuid', {
    method: 'PATCH',
    headers: { ...adminHeaders, ...json({ nome: 'Inválido' }) },
    body: JSON.stringify({ nome: 'Inválido' }),
  });
  assert.equal(invalid.statusCode, 400);
  assert.equal((await request(server, '/api/v1/locais', { headers: solicitanteHeaders })).statusCode, 200);
  assert.equal((await request(server, '/api/v1/locais?ativo=false', { headers: solicitanteHeaders })).statusCode, 403);
  assert.equal((await request(server, '/api/v1/locais?ativo=todos', { headers: solicitanteHeaders })).statusCode, 403);

  const page = await request(server, '/api/v1/locais?pagina=1&limite=1', { headers: solicitanteHeaders });
  assert.equal(page.statusCode, 200);
  const pageBody = JSON.parse(page.body);
  assert.equal(pageBody.paginacao.pagina, 1);
  assert.equal(pageBody.paginacao.limite, 1);
  assert.ok(pageBody.paginacao.total >= 1);
  assert.equal(pageBody.data.length, 1);

  const deactivate = await request(server, `/api/v1/locais/${local.id}`, {
    method: 'PATCH',
    headers: { ...adminHeaders, ...json({ ativo: false }) },
    body: JSON.stringify({ ativo: false }),
  });
  assert.equal(deactivate.statusCode, 200);
  assert.equal(JSON.parse(deactivate.body).data.ativo, false);

  const inactiveList = await request(server, '/api/v1/locais?ativo=false', { headers: adminHeaders });
  assert.equal(inactiveList.statusCode, 200);
  assert.ok(JSON.parse(inactiveList.body).data.some(row => row.id === local.id));

  const reactivate = await request(server, `/api/v1/locais/${local.id}`, {
    method: 'PATCH',
    headers: { ...adminHeaders, ...json({ nome: 'Local Reativado', ativo: true }) },
    body: JSON.stringify({ nome: 'Local Reativado', ativo: true }),
  });
  assert.equal(reactivate.statusCode, 200);
  assert.deepEqual(JSON.parse(reactivate.body).data, { id: local.id, nome: 'Local Reativado', ativo: true });

  await pool.query('INSERT INTO locais (id, nome) VALUES ($1, $2)', [localVinculado, 'Local Vinculado']);
  await pool.query('INSERT INTO categorias (id, nome) VALUES ($1, $2)', [categoriaVinculada, 'Categoria Vinculada']);
  await pool.query('INSERT INTO tecnico_categorias (tecnico_id, categoria_id) VALUES ($1, $2)', [tecnicoId, categoriaVinculada]);
  await pool.query(
    `INSERT INTO chamados (id, solicitante_id, local_id, categoria_id, titulo, descricao)
     VALUES ($1, $2, $3, $4, 'Chamado CRUD', 'Vínculo para testar exclusão')`,
    [chamadoId, solicitanteId, localVinculado, categoriaVinculada],
  );

  const blockedLocal = await request(server, `/api/v1/locais/${localVinculado}`, { method: 'DELETE', headers: adminHeaders });
  assert.equal(blockedLocal.statusCode, 409);
  const blockedCategory = await request(server, `/api/v1/categorias/${categoriaVinculada}`, { method: 'DELETE', headers: adminHeaders });
  assert.equal(blockedCategory.statusCode, 409);

  assert.equal((await request(server, `/api/v1/locais/${local.id}`, { method: 'DELETE', headers: adminHeaders })).statusCode, 204);
  assert.equal((await request(server, `/api/v1/categorias/${categoria.id}`, { method: 'DELETE', headers: adminHeaders })).statusCode, 204);
  assert.equal((await request(server, `/api/v1/locais/${local.id}`, { method: 'DELETE', headers: adminHeaders })).statusCode, 404);
});

test('administra técnicos com transação, especialidades, filtros e autorização', async t => {
  const adminId = crypto.randomUUID();
  const solicitanteId = crypto.randomUUID();
  const categoriaAtiva = crypto.randomUUID();
  const categoriaFiltro = crypto.randomUUID();
  const categoriaInativa = crypto.randomUUID();
  const localId = crypto.randomUUID();
  const chamadoId = crypto.randomUUID();
  const adminToken = `tech-admin-${crypto.randomBytes(24).toString('base64url')}`;
  const solicitanteToken = `tech-solicitante-${crypto.randomBytes(24).toString('base64url')}`;

  await pool.query(
    `INSERT INTO usuarios (id, nome, email, senha_hash, perfil)
     VALUES ($1, 'Administrador Técnicos', $2, 'fixture-hash', 'administrador'),
            ($3, 'Solicitante Técnicos', $4, 'fixture-hash', 'solicitante')`,
    [adminId, `tech-admin-${Date.now()}@example.com`, solicitanteId, `tech-solicitante-${Date.now()}@example.com`],
  );
  await pool.query(
    `INSERT INTO sessoes (id, usuario_id, token_hash, expira_em)
     VALUES ($1, $2, $3, CURRENT_TIMESTAMP + INTERVAL '1 hour'),
            ($4, $5, $6, CURRENT_TIMESTAMP + INTERVAL '1 hour')`,
    [crypto.randomUUID(), adminId, hashToken(adminToken), crypto.randomUUID(), solicitanteId, hashToken(solicitanteToken)],
  );
  await pool.query(
    `INSERT INTO categorias (id, nome, ativo)
     VALUES ($1, 'Categoria técnica ativa', true),
            ($2, 'Categoria para filtro', true),
            ($3, 'Categoria técnica inativa', false)`,
    [categoriaAtiva, categoriaFiltro, categoriaInativa],
  );
  await pool.query('INSERT INTO locais (id, nome) VALUES ($1, $2)', [localId, 'Local técnico']);

  const testApp = createApp();
  const server = await new Promise(resolve => {
    const instance = testApp.listen(0, '127.0.0.1', () => resolve(instance));
  });
  t.after(() => server.close());
  const adminHeaders = { Authorization: `Bearer ${adminToken}` };
  const solicitanteHeaders = { Authorization: `Bearer ${solicitanteToken}` };
  const json = body => ({
    'Content-Type': 'application/json',
    'Content-Length': String(Buffer.byteLength(JSON.stringify(body))),
  });

  assert.equal((await request(server, '/api/v1/tecnicos', { headers: solicitanteHeaders })).statusCode, 403);
  assert.equal((await request(server, '/api/v1/tecnicos', { headers: {} })).statusCode, 401);
  assert.equal((await request(server, '/api/v1/tecnicos', { headers: adminHeaders })).statusCode, 200);

  const email = `  TECH-${Date.now()}@example.com  `;
  const createBody = {
    nome: '  Técnico Principal  ',
    email,
    senha: 'Zela42',
    disponivel: true,
    categoria_ids: [categoriaAtiva, categoriaFiltro],
  };
  const createdResponse = await request(server, '/api/v1/tecnicos', {
    method: 'POST',
    headers: { ...adminHeaders, ...json(createBody) },
    body: JSON.stringify(createBody),
  });
  assert.equal(createdResponse.statusCode, 201);
  const created = JSON.parse(createdResponse.body).data;
  assert.equal(created.nome, 'Técnico Principal');
  assert.equal(created.email, email.trim().toLowerCase());
  assert.equal(created.disponivel, true);
  assert.deepEqual(created.categoria_ids, [categoriaAtiva, categoriaFiltro].sort());

  const stored = await pool.query('SELECT u.senha_hash, u.perfil, t.disponivel FROM usuarios u INNER JOIN tecnicos t ON t.usuario_id = u.id WHERE u.id = $1', [created.id]);
  assert.equal(stored.rows[0].perfil, 'tecnico');
  assert.equal(stored.rows[0].disponivel, true);
  assert.equal(await argon2.verify(stored.rows[0].senha_hash, 'Zela42'), true);

  const emptyTechnicianBody = { nome: 'Técnico sem categorias', email: `vazio-${Date.now()}@example.com`, senha: '1234', categoria_ids: [] };
  const emptyTechnician = await request(server, '/api/v1/tecnicos', {
    method: 'POST',
    headers: { ...adminHeaders, ...json(emptyTechnicianBody) },
    body: JSON.stringify(emptyTechnicianBody),
  });
  assert.equal(emptyTechnician.statusCode, 201);
  assert.equal(JSON.parse(emptyTechnician.body).data.disponivel, false);
  assert.deepEqual(JSON.parse(emptyTechnician.body).data.categoria_ids, []);

  for (const body of [
    { nome: 'Senha curta', email: `curta-${Date.now()}@example.com`, senha: '123' },
    { nome: 'Senha longa', email: `longa-${Date.now()}@example.com`, senha: '123456789' },
  ]) {
    const response = await request(server, '/api/v1/tecnicos', {
      method: 'POST', headers: { ...adminHeaders, ...json(body) }, body: JSON.stringify(body),
    });
    assert.equal(response.statusCode, 422);
  }

  const duplicateBody = { nome: 'Duplicado', email: email.toUpperCase(), senha: 'Zela42', categoria_ids: [] };
  const duplicate = await request(server, '/api/v1/tecnicos', {
    method: 'POST', headers: { ...adminHeaders, ...json(duplicateBody) }, body: JSON.stringify(duplicateBody),
  });
  assert.equal(duplicate.statusCode, 409);

  for (const categories of [[crypto.randomUUID()], [categoriaInativa], [categoriaAtiva, categoriaAtiva]]) {
    const body = { nome: 'Categoria inválida', email: `categoria-${crypto.randomUUID()}@example.com`, senha: 'Zela42', categoria_ids: categories };
    const response = await request(server, '/api/v1/tecnicos', {
      method: 'POST', headers: { ...adminHeaders, ...json(body) }, body: JSON.stringify(body),
    });
    assert.equal(response.statusCode, 422);
  }

  const filtered = await request(server, `/api/v1/tecnicos?disponivel=true&categoria_id=${categoriaFiltro}&pagina=1&limite=1`, { headers: adminHeaders });
  assert.equal(filtered.statusCode, 200);
  const filteredBody = JSON.parse(filtered.body);
  assert.equal(filteredBody.paginacao.pagina, 1);
  assert.equal(filteredBody.paginacao.limite, 1);
  assert.ok(filteredBody.paginacao.total >= 1);
  assert.ok(filteredBody.data.some(row => row.id === created.id));

  const invalidFilter = await request(server, '/api/v1/tecnicos?disponivel=talvez', { headers: adminHeaders });
  assert.equal(invalidFilter.statusCode, 400);
  const forbiddenPost = await request(server, '/api/v1/tecnicos', {
    method: 'POST', headers: { ...solicitanteHeaders, ...json(createBody) }, body: JSON.stringify(createBody),
  });
  assert.equal(forbiddenPost.statusCode, 403);

  await pool.query(
    `INSERT INTO chamados (id, solicitante_id, local_id, categoria_id, titulo, descricao)
     VALUES ($1, $2, $3, $4, 'Chamado técnico', 'Equipe deve permanecer intacta')`,
    [chamadoId, solicitanteId, localId, categoriaAtiva],
  );
  await pool.query('INSERT INTO atribuicoes_vigentes (chamado_id, tecnico_id, papel) VALUES ($1, $2, $3)', [chamadoId, created.id, 'principal']);

  const patchAvailability = { disponivel: false };
  const partialPatch = await request(server, `/api/v1/tecnicos/${created.id}`, {
    method: 'PATCH', headers: { ...adminHeaders, ...json(patchAvailability) }, body: JSON.stringify(patchAvailability),
  });
  assert.equal(partialPatch.statusCode, 200);
  assert.equal(JSON.parse(partialPatch.body).data.disponivel, false);
  assert.deepEqual(JSON.parse(partialPatch.body).data.categoria_ids, [categoriaAtiva, categoriaFiltro].sort());

  const replacement = { categoria_ids: [categoriaFiltro] };
  const replacementResponse = await request(server, `/api/v1/tecnicos/${created.id}`, {
    method: 'PATCH', headers: { ...adminHeaders, ...json(replacement) }, body: JSON.stringify(replacement),
  });
  assert.equal(replacementResponse.statusCode, 200);
  assert.deepEqual(JSON.parse(replacementResponse.body).data.categoria_ids, [categoriaFiltro]);

  const invalidPatch = { disponivel: true, categoria_ids: [categoriaInativa] };
  const rollbackResponse = await request(server, `/api/v1/tecnicos/${created.id}`, {
    method: 'PATCH', headers: { ...adminHeaders, ...json(invalidPatch) }, body: JSON.stringify(invalidPatch),
  });
  assert.equal(rollbackResponse.statusCode, 422);
  const afterRollback = await request(server, `/api/v1/tecnicos?categoria_id=${categoriaFiltro}`, { headers: adminHeaders });
  const afterRollbackRow = JSON.parse(afterRollback.body).data.find(row => row.id === created.id);
  assert.equal(afterRollbackRow.disponivel, false);
  assert.deepEqual(afterRollbackRow.categoria_ids, [categoriaFiltro]);

  const assignment = await pool.query('SELECT papel FROM atribuicoes_vigentes WHERE chamado_id = $1 AND tecnico_id = $2', [chamadoId, created.id]);
  assert.deepEqual(assignment.rows.map(row => row.papel), ['principal']);

  const forbiddenPatch = await request(server, `/api/v1/tecnicos/${created.id}`, {
    method: 'PATCH', headers: { ...solicitanteHeaders, ...json({ disponivel: true }) }, body: JSON.stringify({ disponivel: true }),
  });
  assert.equal(forbiddenPatch.statusCode, 403);
  assert.equal((await request(server, `/api/v1/tecnicos/not-a-uuid`, { method: 'PATCH', headers: { ...adminHeaders, ...json({ disponivel: true }) }, body: JSON.stringify({ disponivel: true }) })).statusCode, 400);
});

test('cadastra e consulta chamados com autorização, filtros, totais e ordenação', async t => {
  const adminId = crypto.randomUUID();
  const solicitanteId = crypto.randomUUID();
  const outroSolicitanteId = crypto.randomUUID();
  const tecnicoId = crypto.randomUUID();
  const localA = crypto.randomUUID();
  const localB = crypto.randomUUID();
  const localInativo = crypto.randomUUID();
  const categoriaA = crypto.randomUUID();
  const categoriaInativa = crypto.randomUUID();
  const adminToken = `calls-admin-${crypto.randomBytes(24).toString('base64url')}`;
  const solicitanteToken = `calls-solicitante-${crypto.randomBytes(24).toString('base64url')}`;
  const outroToken = `calls-outro-${crypto.randomBytes(24).toString('base64url')}`;
  const tecnicoToken = `calls-tecnico-${crypto.randomBytes(24).toString('base64url')}`;

  await pool.query(
    `INSERT INTO usuarios (id, nome, email, senha_hash, perfil)
     VALUES ($1, 'Administrador Chamados', $2, 'fixture-hash', 'administrador'),
            ($3, 'Solicitante Chamados', $4, 'fixture-hash', 'solicitante'),
            ($5, 'Outro Solicitante', $6, 'fixture-hash', 'solicitante'),
            ($7, 'Técnico Chamados', $8, 'fixture-hash', 'tecnico')`,
    [
      adminId, `calls-admin-${Date.now()}@example.com`,
      solicitanteId, `calls-solicitante-${Date.now()}@example.com`,
      outroSolicitanteId, `calls-outro-${Date.now()}@example.com`,
      tecnicoId, `calls-tecnico-${Date.now()}@example.com`,
    ],
  );
  await pool.query('INSERT INTO tecnicos (usuario_id, disponivel) VALUES ($1, false)', [tecnicoId]);
  await pool.query(
    `INSERT INTO sessoes (id, usuario_id, token_hash, expira_em)
     VALUES ($1, $2, $3, CURRENT_TIMESTAMP + INTERVAL '1 hour'),
            ($4, $5, $6, CURRENT_TIMESTAMP + INTERVAL '1 hour'),
            ($7, $8, $9, CURRENT_TIMESTAMP + INTERVAL '1 hour'),
            ($10, $11, $12, CURRENT_TIMESTAMP + INTERVAL '1 hour')`,
    [
      crypto.randomUUID(), adminId, hashToken(adminToken),
      crypto.randomUUID(), solicitanteId, hashToken(solicitanteToken),
      crypto.randomUUID(), outroSolicitanteId, hashToken(outroToken),
      crypto.randomUUID(), tecnicoId, hashToken(tecnicoToken),
    ],
  );
  await pool.query(
    `INSERT INTO locais (id, nome, ativo)
     VALUES ($1, 'Local Chamados A', true), ($2, 'Local Chamados B', true), ($3, 'Local Chamados Inativo', false)`,
    [localA, localB, localInativo],
  );
  await pool.query(
    `INSERT INTO categorias (id, nome, ativo)
     VALUES ($1, 'Categoria Chamados A', true), ($2, 'Categoria Chamados Inativa', false)`,
    [categoriaA, categoriaInativa],
  );

  const testApp = createApp();
  const server = await new Promise(resolve => {
    const instance = testApp.listen(0, '127.0.0.1', () => resolve(instance));
  });
  t.after(() => server.close());
  const adminHeaders = { Authorization: `Bearer ${adminToken}` };
  const solicitanteHeaders = { Authorization: `Bearer ${solicitanteToken}` };
  const outroHeaders = { Authorization: `Bearer ${outroToken}` };
  const tecnicoHeaders = { Authorization: `Bearer ${tecnicoToken}` };
  const json = body => ({
    'Content-Type': 'application/json',
    'Content-Length': String(Buffer.byteLength(JSON.stringify(body))),
  });
  const createCall = async (headers, body) => request(server, '/api/v1/chamados', {
    method: 'POST', headers: { ...headers, ...json(body) }, body: JSON.stringify(body),
  });

  assert.equal((await createCall({}, { titulo: 'Sem sessão', descricao: 'Não deve criar', local_id: localA, categoria_id: categoriaA })).statusCode, 401);
  assert.equal((await createCall(adminHeaders, { titulo: 'Admin não abre', descricao: 'Não deve criar', local_id: localA, categoria_id: categoriaA })).statusCode, 403);
  assert.equal((await createCall(tecnicoHeaders, { titulo: 'Técnico não abre', descricao: 'Não deve criar', local_id: localA, categoria_id: categoriaA })).statusCode, 403);

  for (const body of [
    { titulo: '', descricao: 'Descrição válida', local_id: localA, categoria_id: categoriaA },
    { titulo: 'Título válido', descricao: '', local_id: localA, categoria_id: categoriaA },
    { titulo: 'Título válido', descricao: 'Descrição válida', local_id: 'nao-uuid', categoria_id: categoriaA },
    { titulo: 'Título válido', descricao: 'Descrição válida', local_id: localA, categoria_id: 'nao-uuid' },
  ]) {
    assert.equal((await createCall(solicitanteHeaders, body)).statusCode, body.titulo === '' || body.descricao === '' ? 422 : 400);
  }

  const invalidReferences = [
    { local_id: crypto.randomUUID(), categoria_id: categoriaA },
    { local_id: localInativo, categoria_id: categoriaA },
    { local_id: localA, categoria_id: crypto.randomUUID() },
    { local_id: localA, categoria_id: categoriaInativa },
  ];
  for (const reference of invalidReferences) {
    const response = await createCall(solicitanteHeaders, { titulo: 'Referência inválida', descricao: 'Não deve criar', ...reference });
    assert.equal(response.statusCode, 422);
  }

  const firstBody = { titulo: 'Chamado A', descricao: 'Descrição A', local_id: localA, categoria_id: categoriaA };
  const firstResponse = await createCall(solicitanteHeaders, firstBody);
  assert.equal(firstResponse.statusCode, 201);
  assert.match(firstResponse.headers.location, /^\/api\/v1\/chamados\/[0-9a-f-]+$/i);
  const first = JSON.parse(firstResponse.body).data;
  assert.equal(first.estado, 'aberto');
  assert.equal(first.solicitante.id, solicitanteId);
  assert.deepEqual(first.equipe, []);
  assert.equal(first.equipe_versao, 0);
  assert.deepEqual(first.anexos, []);
  assert.equal(first.nota_conclusao, null);
  assert.equal(first.concluido_em, null);
  assert.equal(first.local.id, localA);
  assert.equal(first.categoria.id, categoriaA);

  const secondBody = { titulo: 'Chamado B', descricao: 'Descrição B', local_id: localA, categoria_id: categoriaA };
  const second = JSON.parse((await createCall(solicitanteHeaders, secondBody)).body).data;
  await pool.query('UPDATE chamados SET estado = $2 WHERE id = $1', [second.id, 'em_atendimento']);
  const thirdBody = { titulo: 'Chamado C', descricao: 'Descrição C', local_id: localB, categoria_id: categoriaA };
  const third = JSON.parse((await createCall(solicitanteHeaders, thirdBody)).body).data;

  await pool.query('INSERT INTO atribuicoes_vigentes (chamado_id, tecnico_id, papel) VALUES ($1, $2, $3)', [first.id, tecnicoId, 'colaborador']);
  await pool.query(
    `INSERT INTO eventos_historico (id, chamado_id, tipo, origem, autor_id, tecnico_novo_id, ocorrido_em)
     VALUES ($1, $2, 'inclusao_tecnico', 'humana', $3, $4, CURRENT_TIMESTAMP + INTERVAL '1 second')`,
    [crypto.randomUUID(), first.id, adminId, tecnicoId],
  );

  const requesterList = await request(server, '/api/v1/chamados?pagina=1&limite=2', { headers: solicitanteHeaders });
  assert.equal(requesterList.statusCode, 200);
  const requesterBody = JSON.parse(requesterList.body);
  assert.equal(requesterBody.paginacao.total, 3);
  assert.equal(requesterBody.data.length, 2);
  assert.equal(requesterBody.data[0].id, first.id);
  assert.equal(requesterBody.data[0].equipe_versao, 1);
  assert.equal(requesterBody.data[0].equipe[0].tecnico.id, tecnicoId);

  const otherList = await request(server, '/api/v1/chamados', { headers: outroHeaders });
  assert.equal(otherList.statusCode, 200);
  assert.equal(JSON.parse(otherList.body).paginacao.total, 0);
  assert.equal((await request(server, `/api/v1/chamados/${first.id}`, { headers: outroHeaders })).statusCode, 404);
  assert.equal((await request(server, `/api/v1/chamados/${first.id}`, { headers: tecnicoHeaders })).statusCode, 200);
  assert.equal((await request(server, `/api/v1/chamados/${first.id}`, { headers: adminHeaders })).statusCode, 200);
  assert.equal((await request(server, `/api/v1/chamados/${first.id}`, { headers: {} })).statusCode, 401);

  const filtered = await request(server, `/api/v1/chamados?estado=aberto&local_id=${localA}&categoria_id=${categoriaA}&pagina=1&limite=1`, { headers: adminHeaders });
  assert.equal(filtered.statusCode, 200);
  const filteredBody = JSON.parse(filtered.body);
  assert.equal(filteredBody.paginacao.total, 1);
  assert.equal(filteredBody.data[0].id, first.id);
  assert.deepEqual(filteredBody.totais_por_estado, { aberto: 1, em_atendimento: 1, concluido: 0 });

  const technicianList = await request(server, '/api/v1/chamados', { headers: tecnicoHeaders });
  assert.equal(technicianList.statusCode, 200);
  assert.equal(JSON.parse(technicianList.body).paginacao.total, 1);
  assert.equal(JSON.parse(technicianList.body).data[0].id, first.id);
  const invalidFilter = await request(server, '/api/v1/chamados?estado=desconhecido', { headers: adminHeaders });
  assert.equal(invalidFilter.statusCode, 422);
  const invalidPage = await request(server, '/api/v1/chamados?limite=101', { headers: adminHeaders });
  assert.equal(invalidPage.statusCode, 400);
  assert.equal((await request(server, '/api/v1/chamados/not-a-uuid', { headers: adminHeaders })).statusCode, 400);
  assert.equal(second.id !== third.id, true);
});

test('atribui automaticamente por carga, histórico e concorrência', async t => {
  const fixture = Object.fromEntries([
    'solicitante', 'tecnicoA', 'tecnicoB', 'tecnicoC', 'tecnicoIndisponivel',
    'tecnicoOutraCategoria', 'local', 'categoria', 'categoriaSemTecnico',
    'categoriaOutra',
  ].map(key => [key, crypto.randomUUID()]));
  const token = `task11-${crypto.randomBytes(24).toString('base64url')}`;
  const email = `task11-${Date.now()}-${crypto.randomBytes(4).toString('hex')}@example.com`;

  await pool.query(
    `INSERT INTO usuarios (id, nome, email, senha_hash, perfil)
     VALUES ($1, 'Solicitante TASK-11', $2, 'fixture-hash', 'solicitante'),
            ($3, 'Técnico A', $4, 'fixture-hash', 'tecnico'),
            ($5, 'Técnico B', $6, 'fixture-hash', 'tecnico'),
            ($7, 'Técnico C', $8, 'fixture-hash', 'tecnico'),
            ($9, 'Técnico indisponível', $10, 'fixture-hash', 'tecnico'),
            ($11, 'Técnico outra categoria', $12, 'fixture-hash', 'tecnico')`,
    [
      fixture.solicitante, email,
      fixture.tecnicoA, `task11-a-${Date.now()}@example.com`,
      fixture.tecnicoB, `task11-b-${Date.now()}@example.com`,
      fixture.tecnicoC, `task11-c-${Date.now()}@example.com`,
      fixture.tecnicoIndisponivel, `task11-d-${Date.now()}@example.com`,
      fixture.tecnicoOutraCategoria, `task11-e-${Date.now()}@example.com`,
    ],
  );
  await pool.query(
    `INSERT INTO sessoes (id, usuario_id, token_hash, expira_em)
     VALUES ($1, $2, $3, CURRENT_TIMESTAMP + INTERVAL '1 hour')`,
    [crypto.randomUUID(), fixture.solicitante, hashToken(token)],
  );
  await pool.query(
    `INSERT INTO tecnicos (usuario_id, disponivel)
     VALUES ($1, true), ($2, true), ($3, true), ($4, false), ($5, true)`,
    [fixture.tecnicoA, fixture.tecnicoB, fixture.tecnicoC, fixture.tecnicoIndisponivel, fixture.tecnicoOutraCategoria],
  );
  await pool.query(
    `INSERT INTO categorias (id, nome) VALUES ($1, 'Categoria TASK-11'), ($2, 'Sem técnico'), ($3, 'Outra categoria')`,
    [fixture.categoria, fixture.categoriaSemTecnico, fixture.categoriaOutra],
  );
  await pool.query('INSERT INTO locais (id, nome) VALUES ($1, $2)', [fixture.local, 'Local TASK-11']);
  await pool.query(
    `INSERT INTO tecnico_categorias (tecnico_id, categoria_id)
     VALUES ($1, $6), ($2, $6), ($3, $6), ($4, $7), ($5, $8)`,
    [fixture.tecnicoA, fixture.tecnicoB, fixture.tecnicoC, fixture.tecnicoIndisponivel, fixture.tecnicoOutraCategoria, fixture.categoria, fixture.categoriaSemTecnico, fixture.categoriaOutra],
  );

  const seededCalls = [crypto.randomUUID(), crypto.randomUUID()];
  await pool.query(
    `INSERT INTO chamados (id, solicitante_id, local_id, categoria_id, titulo, descricao)
     VALUES ($1, $2, $3, $4, 'Carga 1', 'Carga 1'), ($5, $2, $3, $4, 'Carga 2', 'Carga 2')`,
    [seededCalls[0], fixture.solicitante, fixture.local, fixture.categoria, seededCalls[1]],
  );
  await pool.query(
    `INSERT INTO atribuicoes_vigentes (chamado_id, tecnico_id, papel)
     VALUES ($1, $2, 'principal'), ($1, $3, 'colaborador'), ($4, $2, 'colaborador')`,
    [seededCalls[0], fixture.tecnicoA, fixture.tecnicoB, seededCalls[1]],
  );

  const testApp = createApp();
  const server = await new Promise(resolve => {
    const instance = testApp.listen(0, '127.0.0.1', () => resolve(instance));
  });
  t.after(() => server.close());
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const body = title => JSON.stringify({
    titulo: title,
    descricao: title,
    local_id: fixture.local,
    categoria_id: fixture.categoria,
  });
  const post = title => request(server, '/api/v1/chamados', {
    method: 'POST',
    headers: { ...headers, 'Content-Length': String(Buffer.byteLength(body(title))) },
    body: body(title),
  });

  const first = await post('Escolhe nunca atribuído');
  assert.equal(first.statusCode, 201);
  const firstId = JSON.parse(first.body).data.id;
  let assignments = await pool.query('SELECT tecnico_id, papel FROM atribuicoes_vigentes WHERE chamado_id = $1', [firstId]);
  assert.deepEqual(assignments.rows.map(row => [row.tecnico_id, row.papel]), [[fixture.tecnicoC, 'principal']]);
  const firstEvent = await pool.query(
    `SELECT tipo, origem, autor_id, tecnico_novo_id
     FROM eventos_historico WHERE chamado_id = $1`,
    [firstId],
  );
  assert.deepEqual(firstEvent.rows, [{ tipo: 'inclusao_tecnico', origem: 'automatica', autor_id: null, tecnico_novo_id: fixture.tecnicoC }]);

  const second = await post('Escolhe menor carga');
  assert.equal(second.statusCode, 201);
  const secondId = JSON.parse(second.body).data.id;
  assignments = await pool.query('SELECT tecnico_id FROM atribuicoes_vigentes WHERE chamado_id = $1', [secondId]);
  assert.deepEqual(assignments.rows.map(row => row.tecnico_id), [fixture.tecnicoB]);
  await pool.query(
    `UPDATE chamados
     SET estado = 'concluido', nota_conclusao = 'Concluído para preparar o desempate', concluido_em = CURRENT_TIMESTAMP
     WHERE id = $1`,
    [secondId],
  );

  await pool.query(
    `UPDATE atribuicoes_vigentes SET atribuido_em = CURRENT_TIMESTAMP - INTERVAL '1 day'
     WHERE chamado_id = $1 AND tecnico_id = $2`,
    [firstId, fixture.tecnicoC],
  );
  const third = await post('Desempate pela atribuição mais antiga');
  assert.equal(third.statusCode, 201);
  const thirdId = JSON.parse(third.body).data.id;
  assignments = await pool.query('SELECT tecnico_id FROM atribuicoes_vigentes WHERE chamado_id = $1', [thirdId]);
  assert.deepEqual(assignments.rows.map(row => row.tecnico_id), [fixture.tecnicoC]);

  const noEligibleBody = JSON.stringify({ titulo: 'Sem elegível', descricao: 'Sem elegível', local_id: fixture.local, categoria_id: fixture.categoriaSemTecnico });
  const noEligible = await request(server, '/api/v1/chamados', {
    method: 'POST',
    headers: { ...headers, 'Content-Length': String(Buffer.byteLength(noEligibleBody)) },
    body: noEligibleBody,
  });
  assert.equal(noEligible.statusCode, 201);
  const noEligibleData = JSON.parse(noEligible.body).data;
  assert.deepEqual(noEligibleData.equipe, []);
  assert.equal(noEligibleData.estado, 'aberto');

  const concurrent = await Promise.all([post('Concorrência A'), post('Concorrência B')]);
  assert.deepEqual(concurrent.map(response => response.statusCode).sort(), [201, 201]);
  const concurrentIds = concurrent.map(response => JSON.parse(response.body).data.id);
  const concurrentAssignments = await pool.query(
    'SELECT chamado_id, tecnico_id FROM atribuicoes_vigentes WHERE chamado_id = ANY($1::uuid[])',
    [concurrentIds],
  );
  assert.equal(concurrentAssignments.rowCount, 2);
  assert.equal(new Set(concurrentAssignments.rows.map(row => row.tecnico_id)).size, 2);

  const rollbackTitle = `Falha de histórico ${crypto.randomUUID()}`;
  const failingPool = {
    connect: async () => {
      const client = await pool.connect();
      return {
        query: (sql, params) => {
          if (sql.includes('INSERT INTO eventos_historico')) throw new Error('falha simulada no histórico');
          return client.query(sql, params);
        },
        release: () => client.release(),
      };
    },
  };
  await assert.rejects(
    createChamada({ titulo: rollbackTitle, descricao: rollbackTitle, local_id: fixture.local, categoria_id: fixture.categoria }, { id: fixture.solicitante }, { pool: failingPool, maxRetries: 0 }),
    /falha simulada no histórico/,
  );
  const rolledBack = await pool.query('SELECT id FROM chamados WHERE titulo = $1', [rollbackTitle]);
  assert.equal(rolledBack.rowCount, 0);
});

test('gerencia equipe manualmente com versão, idempotência, histórico e bloqueio', async t => {
  const fixture = Object.fromEntries([
    'adminA', 'adminB', 'solicitante', 'tecnicoPrincipal', 'tecnicoColaborador', 'tecnicoIndisponivel',
    'local', 'categoria', 'chamado', 'chamadoRollback', 'chamadoConcorrente',
  ].map(key => [key, crypto.randomUUID()]));
  const tokens = {
    adminA: `task12-admin-a-${crypto.randomBytes(18).toString('base64url')}`,
    adminB: `task12-admin-b-${crypto.randomBytes(18).toString('base64url')}`,
    solicitante: `task12-solicitante-${crypto.randomBytes(18).toString('base64url')}`,
    tecnicoPrincipal: `task12-tecnico-a-${crypto.randomBytes(18).toString('base64url')}`,
  };
  const stamp = Date.now();

  await pool.query(
    `INSERT INTO usuarios (id, nome, email, senha_hash, perfil)
     VALUES ($1, 'Administrador A', $2, 'fixture-hash', 'administrador'),
            ($3, 'Administrador B', $4, 'fixture-hash', 'administrador'),
            ($5, 'Solicitante TASK-12', $6, 'fixture-hash', 'solicitante'),
            ($7, 'Técnico principal', $8, 'fixture-hash', 'tecnico'),
            ($9, 'Técnico colaborador', $10, 'fixture-hash', 'tecnico'),
            ($11, 'Técnico indisponível', $12, 'fixture-hash', 'tecnico')`,
    [
      fixture.adminA, `task12-admin-a-${stamp}@example.com`,
      fixture.adminB, `task12-admin-b-${stamp}@example.com`,
      fixture.solicitante, `task12-solicitante-${stamp}@example.com`,
      fixture.tecnicoPrincipal, `task12-tecnico-a-${stamp}@example.com`,
      fixture.tecnicoColaborador, `task12-tecnico-b-${stamp}@example.com`,
      fixture.tecnicoIndisponivel, `task12-tecnico-c-${stamp}@example.com`,
    ],
  );
  await pool.query(
    `INSERT INTO sessoes (id, usuario_id, token_hash, expira_em)
     VALUES ($1, $2, $3, CURRENT_TIMESTAMP + INTERVAL '1 hour'),
            ($4, $5, $6, CURRENT_TIMESTAMP + INTERVAL '1 hour'),
            ($7, $8, $9, CURRENT_TIMESTAMP + INTERVAL '1 hour'),
            ($10, $11, $12, CURRENT_TIMESTAMP + INTERVAL '1 hour')`,
    [
      crypto.randomUUID(), fixture.adminA, hashToken(tokens.adminA),
      crypto.randomUUID(), fixture.adminB, hashToken(tokens.adminB),
      crypto.randomUUID(), fixture.solicitante, hashToken(tokens.solicitante),
      crypto.randomUUID(), fixture.tecnicoPrincipal, hashToken(tokens.tecnicoPrincipal),
    ],
  );
  await pool.query(
    `INSERT INTO tecnicos (usuario_id, disponivel)
     VALUES ($1, true), ($2, true), ($3, false)`,
    [fixture.tecnicoPrincipal, fixture.tecnicoColaborador, fixture.tecnicoIndisponivel],
  );
  await pool.query('INSERT INTO locais (id, nome) VALUES ($1, $2)', [fixture.local, 'Local TASK-12']);
  await pool.query('INSERT INTO categorias (id, nome) VALUES ($1, $2)', [fixture.categoria, 'Categoria TASK-12']);
  await pool.query(
    `INSERT INTO chamados (id, solicitante_id, local_id, categoria_id, titulo, descricao)
     VALUES ($1, $2, $3, $4, 'Equipe manual', 'Teste de equipe manual'),
            ($5, $2, $3, $4, 'Rollback equipe', 'Teste de rollback'),
            ($6, $2, $3, $4, 'Concorrência equipe', 'Teste concorrente')`,
    [fixture.chamado, fixture.solicitante, fixture.local, fixture.categoria, fixture.chamadoRollback, fixture.chamadoConcorrente],
  );

  const server = await new Promise(resolve => {
    const instance = createApp().listen(0, '127.0.0.1', () => resolve(instance));
  });
  t.after(() => server.close());
  const json = body => ({
    'Content-Type': 'application/json',
    'Content-Length': String(Buffer.byteLength(JSON.stringify(body))),
  });
  const headers = key => ({ Authorization: `Bearer ${tokens[key]}` });
  const putTeam = (body, key = 'adminA', id = fixture.chamado) => request(server, `/api/v1/chamados/${id}/equipe`, {
    method: 'PUT',
    headers: { ...headers(key), ...json(body) },
    body: JSON.stringify(body),
  });

  assert.equal((await putTeam({ equipe_versao: 0, principal_id: fixture.tecnicoPrincipal, colaborador_ids: [fixture.tecnicoColaborador] }, 'solicitante')).statusCode, 403);
  assert.equal((await putTeam({ equipe_versao: 0, principal_id: fixture.tecnicoPrincipal, colaborador_ids: [fixture.tecnicoColaborador] }, 'adminA')).statusCode, 200);
  let responseBody = JSON.parse((await putTeam({ equipe_versao: 0, principal_id: fixture.tecnicoPrincipal, colaborador_ids: [fixture.tecnicoColaborador] })).body);
  assert.equal(responseBody.equipe_versao, 2);
  assert.deepEqual(responseBody.data.map(row => [row.tecnico.id, row.papel]), [
    [fixture.tecnicoPrincipal, 'principal'],
    [fixture.tecnicoColaborador, 'colaborador'],
  ]);
  const retained = await pool.query(
    'SELECT atribuido_em FROM atribuicoes_vigentes WHERE chamado_id = $1 AND tecnico_id = $2',
    [fixture.chamado, fixture.tecnicoColaborador],
  );
  assert.equal(retained.rowCount, 1);

  const idempotent = await putTeam({ equipe_versao: 0, principal_id: fixture.tecnicoPrincipal, colaborador_ids: [fixture.tecnicoColaborador] });
  assert.equal(idempotent.statusCode, 200);
  assert.equal(JSON.parse(idempotent.body).equipe_versao, 2);
  const idempotentEvents = await pool.query(
    `SELECT COUNT(*)::int AS total FROM eventos_historico WHERE chamado_id = $1`,
    [fixture.chamado],
  );
  assert.equal(idempotentEvents.rows[0].total, 2);

  const stale = await putTeam({ equipe_versao: 0, principal_id: fixture.tecnicoColaborador, colaborador_ids: [] });
  assert.equal(stale.statusCode, 409);
  assert.equal(JSON.parse(stale.body).erro.codigo, 'EQUIPE_DESATUALIZADA');

  const switched = await putTeam({ equipe_versao: 2, principal_id: fixture.tecnicoIndisponivel, colaborador_ids: [fixture.tecnicoColaborador] });
  assert.equal(switched.statusCode, 200);
  responseBody = JSON.parse(switched.body);
  assert.equal(responseBody.equipe_versao, 5);
  assert.equal(responseBody.data[0].tecnico.id, fixture.tecnicoIndisponivel);
  const retainedAfterSwitch = await pool.query(
    'SELECT atribuido_em FROM atribuicoes_vigentes WHERE chamado_id = $1 AND tecnico_id = $2',
    [fixture.chamado, fixture.tecnicoColaborador],
  );
  assert.equal(retainedAfterSwitch.rows[0].atribuido_em.getTime(), retained.rows[0].atribuido_em.getTime());
  assert.equal((await request(server, `/api/v1/chamados/${fixture.chamado}`, { headers: headers('tecnicoPrincipal') })).statusCode, 404);

  const emptied = await putTeam({ equipe_versao: 5, principal_id: null, colaborador_ids: [] });
  assert.equal(emptied.statusCode, 200);
  assert.equal(JSON.parse(emptied.body).data.length, 0);

  await pool.query("UPDATE chamados SET estado = 'em_atendimento' WHERE id = $1", [fixture.chamado]);
  const emptyInService = await putTeam({ equipe_versao: 8, principal_id: null, colaborador_ids: [] });
  assert.equal(emptyInService.statusCode, 409);
  await pool.query(
    "UPDATE chamados SET estado = 'concluido', nota_conclusao = 'Finalizado', concluido_em = CURRENT_TIMESTAMP WHERE id = $1",
    [fixture.chamado],
  );
  const concluded = await putTeam({ equipe_versao: 8, principal_id: fixture.tecnicoPrincipal, colaborador_ids: [] });
  assert.equal(concluded.statusCode, 409);

  const invalidDuplicate = await putTeam({ equipe_versao: 0, principal_id: fixture.tecnicoPrincipal, colaborador_ids: [fixture.tecnicoPrincipal, fixture.tecnicoPrincipal] }, 'adminA', fixture.chamadoRollback);
  assert.equal(invalidDuplicate.statusCode, 422);
  const invalidTechnician = await putTeam({ equipe_versao: 0, principal_id: crypto.randomUUID(), colaborador_ids: [] }, 'adminA', fixture.chamadoRollback);
  assert.equal(invalidTechnician.statusCode, 422);

  const failingPool = {
    connect: async () => {
      const client = await pool.connect();
      return {
        query: (sql, params) => {
          if (sql.includes('INSERT INTO eventos_historico')) throw new Error('falha simulada no histórico manual');
          return client.query(sql, params);
        },
        release: () => client.release(),
      };
    },
  };
  const { updateChamadaTeam } = require('../src/chamados/chamados');
  await assert.rejects(
    updateChamadaTeam({ equipe_versao: 0, principal_id: fixture.tecnicoPrincipal, colaborador_ids: [] }, fixture.chamadoRollback, { id: fixture.adminA }, { pool: failingPool, maxRetries: 0 }),
    /falha simulada no histórico manual/,
  );
  const rollbackState = await pool.query('SELECT COUNT(*)::int AS total FROM atribuicoes_vigentes WHERE chamado_id = $1', [fixture.chamadoRollback]);
  assert.equal(rollbackState.rows[0].total, 0);

  const concurrentBodies = [
    { equipe_versao: 0, principal_id: fixture.tecnicoPrincipal, colaborador_ids: [] },
    { equipe_versao: 0, principal_id: fixture.tecnicoColaborador, colaborador_ids: [] },
  ];
  const concurrentResponses = await Promise.all(concurrentBodies.map((body, index) => putTeam(body, index ? 'adminB' : 'adminA', fixture.chamadoConcorrente)));
  assert.deepEqual(concurrentResponses.map(response => response.statusCode).sort(), [200, 409]);
});

test('consulta histórico autorizado, paginado e sem efeito de comentários', async t => {
  const ids = Object.fromEntries([
    'admin', 'solicitante', 'outroSolicitante', 'tecnicoA', 'tecnicoB', 'local', 'categoria', 'chamado',
  ].map(key => [key, crypto.randomUUID()]));
  const tokens = {
    admin: `task13-admin-${crypto.randomBytes(18).toString('base64url')}`,
    solicitante: `task13-solicitante-${crypto.randomBytes(18).toString('base64url')}`,
    outroSolicitante: `task13-outro-${crypto.randomBytes(18).toString('base64url')}`,
    tecnicoA: `task13-tecnico-a-${crypto.randomBytes(18).toString('base64url')}`,
  };
  const stamp = Date.now();

  await pool.query(
    `INSERT INTO usuarios (id, nome, email, senha_hash, perfil)
     VALUES ($1, 'Administrador TASK-13', $2, 'fixture-hash', 'administrador'),
            ($3, 'Solicitante TASK-13', $4, 'fixture-hash', 'solicitante'),
            ($5, 'Outro solicitante TASK-13', $6, 'fixture-hash', 'solicitante'),
            ($7, 'Técnico histórico A', $8, 'fixture-hash', 'tecnico'),
            ($9, 'Técnico histórico B', $10, 'fixture-hash', 'tecnico')`,
    [
      ids.admin, `task13-admin-${stamp}@example.com`,
      ids.solicitante, `task13-solicitante-${stamp}@example.com`,
      ids.outroSolicitante, `task13-outro-${stamp}@example.com`,
      ids.tecnicoA, `task13-tecnico-a-${stamp}@example.com`,
      ids.tecnicoB, `task13-tecnico-b-${stamp}@example.com`,
    ],
  );
  await pool.query('INSERT INTO tecnicos (usuario_id, disponivel) VALUES ($1, true), ($2, true)', [ids.tecnicoA, ids.tecnicoB]);
  await pool.query('INSERT INTO locais (id, nome) VALUES ($1, $2)', [ids.local, 'Local histórico']);
  await pool.query('INSERT INTO categorias (id, nome) VALUES ($1, $2)', [ids.categoria, 'Categoria histórica']);
  await pool.query(
    `INSERT INTO chamados (id, solicitante_id, local_id, categoria_id, titulo, descricao)
     VALUES ($1, $2, $3, $4, 'Chamado histórico', 'Consulta do histórico')`,
    [ids.chamado, ids.solicitante, ids.local, ids.categoria],
  );
  await pool.query(
    `INSERT INTO atribuicoes_vigentes (chamado_id, tecnico_id, papel)
     VALUES ($1, $2, 'principal'), ($1, $3, 'colaborador')`,
    [ids.chamado, ids.tecnicoA, ids.tecnicoB],
  );

  for (const [key, userId] of Object.entries({ admin: ids.admin, solicitante: ids.solicitante, outroSolicitante: ids.outroSolicitante, tecnicoA: ids.tecnicoA })) {
    await pool.query(
      `INSERT INTO sessoes (id, usuario_id, token_hash, expira_em)
       VALUES ($1, $2, $3, CURRENT_TIMESTAMP + INTERVAL '1 hour')`,
      [crypto.randomUUID(), userId, hashToken(tokens[key])],
    );
  }

  const eventRows = [
    [crypto.randomUUID(), 'inclusao_tecnico', 'automatica', null, null, ids.tecnicoA, null, null, '2026-01-01T00:00:01Z'],
    [crypto.randomUUID(), 'inclusao_tecnico', 'humana', ids.admin, null, ids.tecnicoB, null, null, '2026-01-01T00:00:02Z'],
    [crypto.randomUUID(), 'troca_principal', 'humana', ids.admin, ids.tecnicoA, ids.tecnicoB, null, null, '2026-01-01T00:00:03Z'],
    [crypto.randomUUID(), 'remocao_tecnico', 'humana', ids.admin, ids.tecnicoA, null, null, null, '2026-01-01T00:00:04Z'],
    [crypto.randomUUID(), 'mudanca_estado', 'humana', ids.admin, null, null, 'aberto', 'em_atendimento', '2026-01-01T00:00:05Z'],
  ];
  for (const row of eventRows) {
    await pool.query(
      `INSERT INTO eventos_historico
       (id, chamado_id, tipo, origem, autor_id, tecnico_anterior_id, tecnico_novo_id, estado_anterior, estado_novo, ocorrido_em)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [row[0], ids.chamado, ...row.slice(1)],
    );
  }

  const server = await new Promise(resolve => {
    const instance = createApp().listen(0, '127.0.0.1', () => resolve(instance));
  });
  t.after(() => server.close());
  const historyPath = `/api/v1/chamados/${ids.chamado}/historico`;
  const history = await request(server, `${historyPath}?pagina=1&limite=2`, { headers: { Authorization: `Bearer ${tokens.solicitante}` } });
  assert.equal(history.statusCode, 200);
  const historyBody = JSON.parse(history.body);
  assert.equal(historyBody.paginacao.total, 5);
  assert.equal(historyBody.data.length, 2);
  assert.equal(historyBody.data[0].tipo, 'inclusao_tecnico');
  assert.equal(historyBody.data[0].origem, 'automatica');
  assert.equal(historyBody.data[0].autor, null);
  assert.equal(historyBody.data[1].autor.id, ids.admin);
  assert.equal(historyBody.data[1].tecnico_novo.id, ids.tecnicoB);

  const secondPage = await request(server, `${historyPath}?pagina=2&limite=2`, { headers: { Authorization: `Bearer ${tokens.tecnicoA}` } });
  assert.equal(secondPage.statusCode, 200);
  const secondPageBody = JSON.parse(secondPage.body);
  assert.deepEqual(secondPageBody.data.map(event => event.tipo), ['troca_principal', 'remocao_tecnico']);
  assert.equal(secondPageBody.data[0].tecnico_anterior.id, ids.tecnicoA);
  assert.equal(secondPageBody.data[0].tecnico_novo.id, ids.tecnicoB);

  const beforeComment = await request(server, `/api/v1/chamados/${ids.chamado}`, { headers: { Authorization: `Bearer ${tokens.solicitante}` } });
  const beforeMovement = JSON.parse(beforeComment.body).data.ultima_movimentacao_em;
  await pool.query(
    `INSERT INTO comentarios (id, chamado_id, autor_id, conteudo, criado_em)
     VALUES ($1, $2, $3, 'Comentário não é movimentação', CURRENT_TIMESTAMP + INTERVAL '1 day')`,
    [crypto.randomUUID(), ids.chamado, ids.solicitante],
  );
  const afterComment = await request(server, `/api/v1/chamados/${ids.chamado}`, { headers: { Authorization: `Bearer ${tokens.solicitante}` } });
  assert.equal(JSON.parse(afterComment.body).data.ultima_movimentacao_em, beforeMovement);

  assert.equal((await request(server, historyPath)).statusCode, 401);
  assert.equal((await request(server, historyPath, { headers: { Authorization: `Bearer ${tokens.outroSolicitante}` } })).statusCode, 404);
});

test('inicia e conclui chamados somente pelo principal com histórico transacional', async t => {
  const ids = Object.fromEntries([
    'admin', 'solicitante', 'principal', 'colaborador', 'removido',
    'local', 'categoria', 'chamado', 'chamadoConclusao', 'chamadoRollback',
  ].map(key => [key, crypto.randomUUID()]));
  const tokens = Object.fromEntries([
    ['admin', 'admin'],
    ['solicitante', 'solicitante'],
    ['principal', 'principal'],
    ['colaborador', 'colaborador'],
    ['removido', 'removido'],
  ].map(([key, label]) => [key, `task14-${label}-${crypto.randomBytes(18).toString('base64url')}`]));
  const stamp = Date.now();

  await pool.query(
    `INSERT INTO usuarios (id, nome, email, senha_hash, perfil)
     VALUES ($1, 'Administrador TASK-14', $2, 'fixture-hash', 'administrador'),
            ($3, 'Solicitante TASK-14', $4, 'fixture-hash', 'solicitante'),
            ($5, 'Principal TASK-14', $6, 'fixture-hash', 'tecnico'),
            ($7, 'Colaborador TASK-14', $8, 'fixture-hash', 'tecnico'),
            ($9, 'Removido TASK-14', $10, 'fixture-hash', 'tecnico')`,
    [
      ids.admin, `task14-admin-${stamp}@example.com`,
      ids.solicitante, `task14-solicitante-${stamp}@example.com`,
      ids.principal, `task14-principal-${stamp}@example.com`,
      ids.colaborador, `task14-colaborador-${stamp}@example.com`,
      ids.removido, `task14-removido-${stamp}@example.com`,
    ],
  );
  await pool.query(
    `INSERT INTO tecnicos (usuario_id, disponivel)
     VALUES ($1, true), ($2, true), ($3, true)`,
    [ids.principal, ids.colaborador, ids.removido],
  );
  await pool.query(
    `INSERT INTO sessoes (id, usuario_id, token_hash, expira_em)
     VALUES ($1, $2, $3, CURRENT_TIMESTAMP + INTERVAL '1 hour'),
            ($4, $5, $6, CURRENT_TIMESTAMP + INTERVAL '1 hour'),
            ($7, $8, $9, CURRENT_TIMESTAMP + INTERVAL '1 hour'),
            ($10, $11, $12, CURRENT_TIMESTAMP + INTERVAL '1 hour'),
            ($13, $14, $15, CURRENT_TIMESTAMP + INTERVAL '1 hour')`,
    [
      crypto.randomUUID(), ids.admin, hashToken(tokens.admin),
      crypto.randomUUID(), ids.solicitante, hashToken(tokens.solicitante),
      crypto.randomUUID(), ids.principal, hashToken(tokens.principal),
      crypto.randomUUID(), ids.colaborador, hashToken(tokens.colaborador),
      crypto.randomUUID(), ids.removido, hashToken(tokens.removido),
    ],
  );
  await pool.query('INSERT INTO locais (id, nome, ativo) VALUES ($1, \'Local TASK-14\', true)', [ids.local]);
  await pool.query('INSERT INTO categorias (id, nome, ativo) VALUES ($1, \'Categoria TASK-14\', true)', [ids.categoria]);
  await pool.query(
    `INSERT INTO chamados (id, solicitante_id, local_id, categoria_id, titulo, descricao, estado)
     VALUES ($1, $2, $3, $4, 'Chamado TASK-14', 'Descrição TASK-14', 'aberto'),
            ($5, $2, $3, $4, 'Conclusão TASK-14', 'Descrição TASK-14', 'em_atendimento'),
            ($6, $2, $3, $4, 'Rollback TASK-14', 'Descrição TASK-14', 'aberto')`,
    [ids.chamado, ids.solicitante, ids.local, ids.categoria, ids.chamadoConclusao, ids.chamadoRollback],
  );
  await pool.query(
    `INSERT INTO atribuicoes_vigentes (chamado_id, tecnico_id, papel)
     VALUES ($1, $2, 'principal'), ($1, $3, 'colaborador'),
            ($4, $2, 'principal'), ($5, $6, 'principal')`,
    [ids.chamado, ids.principal, ids.colaborador, ids.chamadoConclusao, ids.chamadoRollback, ids.removido],
  );

  const server = await new Promise(resolve => {
    const instance = createApp().listen(0, '127.0.0.1', () => resolve(instance));
  });
  t.after(() => server.close());
  const headers = key => ({ Authorization: `Bearer ${tokens[key]}` });
  const json = body => ({
    'Content-Type': 'application/json',
    'Content-Length': String(Buffer.byteLength(JSON.stringify(body))),
  });
  const patchState = (id, key, body) => request(server, `/api/v1/chamados/${id}/estado`, {
    method: 'PATCH', headers: { ...headers(key), ...json(body) }, body: JSON.stringify(body),
  });

  const startedResponse = await patchState(ids.chamado, 'principal', { estado: 'em_atendimento' });
  assert.equal(startedResponse.statusCode, 200, startedResponse.body);
  const started = await pool.query('SELECT estado, nota_conclusao, concluido_em FROM chamados WHERE id = $1', [ids.chamado]);
  assert.deepEqual(started.rows[0], { estado: 'em_atendimento', nota_conclusao: null, concluido_em: null });

  assert.equal((await patchState(ids.chamado, 'solicitante', { estado: 'concluido', nota_conclusao: 'não permitido' })).statusCode, 403);
  assert.equal((await patchState(ids.chamado, 'colaborador', { estado: 'concluido', nota_conclusao: 'não permitido' })).statusCode, 403);
  assert.equal((await patchState(ids.chamadoConclusao, 'principal', { estado: 'concluido' })).statusCode, 422);
  assert.equal((await patchState(ids.chamadoConclusao, 'principal', { estado: 'concluido', nota_conclusao: '   ' })).statusCode, 422);
  assert.equal((await patchState(ids.chamadoConclusao, 'principal', { estado: 'concluido', nota_conclusao: 'x'.repeat(5001) })).statusCode, 422);
  assert.equal((await patchState(ids.chamado, 'principal', { estado: 'concluido' })).statusCode, 422);
  assert.equal((await patchState(ids.chamado, 'principal', { estado: 'aberto' })).statusCode, 409);

  const completed = await patchState(ids.chamado, 'principal', { estado: 'concluido', nota_conclusao: 'Reparo concluído.' });
  assert.equal(completed.statusCode, 200);
  const completedBody = JSON.parse(completed.body).data;
  assert.equal(completedBody.estado, 'concluido');
  assert.equal(completedBody.nota_conclusao, 'Reparo concluído.');
  assert.ok(completedBody.concluido_em);
  assert.equal(completedBody.equipe.length, 2);
  assert.equal((await patchState(ids.chamado, 'principal', { estado: 'em_atendimento' })).statusCode, 409);

  const history = await pool.query(
    `SELECT tipo, origem, autor_id, estado_anterior, estado_novo
     FROM eventos_historico WHERE chamado_id = $1 AND tipo = 'mudanca_estado'
     ORDER BY ocorrido_em, id`,
    [ids.chamado],
  );
  assert.deepEqual(history.rows.map(row => ({
    tipo: row.tipo, origem: row.origem, autor_id: row.autor_id,
    estado_anterior: row.estado_anterior, estado_novo: row.estado_novo,
  })), [
    { tipo: 'mudanca_estado', origem: 'humana', autor_id: ids.principal, estado_anterior: 'aberto', estado_novo: 'em_atendimento' },
    { tipo: 'mudanca_estado', origem: 'humana', autor_id: ids.principal, estado_anterior: 'em_atendimento', estado_novo: 'concluido' },
  ]);

  await pool.query('DELETE FROM atribuicoes_vigentes WHERE chamado_id = $1 AND tecnico_id = $2', [ids.chamadoRollback, ids.removido]);
  await pool.query('INSERT INTO atribuicoes_vigentes (chamado_id, tecnico_id, papel) VALUES ($1, $2, \'principal\')', [ids.chamadoRollback, ids.principal]);
  const failingPool = {
    connect: async () => {
      const client = await pool.connect();
      return {
        query: (sql, params) => {
          if (sql.includes('INSERT INTO eventos_historico')) throw new Error('falha simulada no histórico de estado');
          return client.query(sql, params);
        },
        release: () => client.release(),
      };
    },
  };
  await assert.rejects(
    updateChamadaState({ estado: 'em_atendimento', nota_conclusao: null }, ids.chamadoRollback, { id: ids.principal, perfil: 'tecnico' }, { pool: failingPool, maxRetries: 0 }),
    /falha simulada no histórico de estado/,
  );
  const rollbackState = await pool.query('SELECT estado, nota_conclusao, concluido_em FROM chamados WHERE id = $1', [ids.chamadoRollback]);
  assert.deepEqual(rollbackState.rows[0], { estado: 'aberto', nota_conclusao: null, concluido_em: null });
});

test('gerencia comentários autorizados sem alterar a movimentação do chamado', async t => {
  const ids = Object.fromEntries([
    'admin', 'solicitante', 'outroSolicitante', 'principal', 'colaborador', 'naoAtribuido',
    'local', 'categoria', 'chamado',
  ].map(key => [key, crypto.randomUUID()]));
  const tokens = Object.fromEntries([
    ['admin', 'admin'], ['solicitante', 'solicitante'], ['outroSolicitante', 'outro'],
    ['principal', 'principal'], ['colaborador', 'colaborador'], ['naoAtribuido', 'nao-atribuido'],
  ].map(([key, label]) => [key, `task15-${label}-${crypto.randomBytes(18).toString('base64url')}`]));
  const stamp = Date.now();

  await pool.query(
    `INSERT INTO usuarios (id, nome, email, senha_hash, perfil)
     VALUES ($1, 'Administrador TASK-15', $2, 'fixture-hash', 'administrador'),
            ($3, 'Solicitante TASK-15', $4, 'fixture-hash', 'solicitante'),
            ($5, 'Outro solicitante TASK-15', $6, 'fixture-hash', 'solicitante'),
            ($7, 'Principal TASK-15', $8, 'fixture-hash', 'tecnico'),
            ($9, 'Colaborador TASK-15', $10, 'fixture-hash', 'tecnico'),
            ($11, 'Técnico não atribuído TASK-15', $12, 'fixture-hash', 'tecnico')`,
    [
      ids.admin, `task15-admin-${stamp}@example.com`,
      ids.solicitante, `task15-solicitante-${stamp}@example.com`,
      ids.outroSolicitante, `task15-outro-${stamp}@example.com`,
      ids.principal, `task15-principal-${stamp}@example.com`,
      ids.colaborador, `task15-colaborador-${stamp}@example.com`,
      ids.naoAtribuido, `task15-nao-atribuido-${stamp}@example.com`,
    ],
  );
  await pool.query(
    `INSERT INTO tecnicos (usuario_id, disponivel) VALUES ($1, true), ($2, true), ($3, true)`,
    [ids.principal, ids.colaborador, ids.naoAtribuido],
  );
  await pool.query(
    `INSERT INTO sessoes (id, usuario_id, token_hash, expira_em)
     VALUES ($1, $2, $3, CURRENT_TIMESTAMP + INTERVAL '1 hour'),
            ($4, $5, $6, CURRENT_TIMESTAMP + INTERVAL '1 hour'),
            ($7, $8, $9, CURRENT_TIMESTAMP + INTERVAL '1 hour'),
            ($10, $11, $12, CURRENT_TIMESTAMP + INTERVAL '1 hour'),
            ($13, $14, $15, CURRENT_TIMESTAMP + INTERVAL '1 hour'),
            ($16, $17, $18, CURRENT_TIMESTAMP + INTERVAL '1 hour')`,
    [
      crypto.randomUUID(), ids.admin, hashToken(tokens.admin),
      crypto.randomUUID(), ids.solicitante, hashToken(tokens.solicitante),
      crypto.randomUUID(), ids.outroSolicitante, hashToken(tokens.outroSolicitante),
      crypto.randomUUID(), ids.principal, hashToken(tokens.principal),
      crypto.randomUUID(), ids.colaborador, hashToken(tokens.colaborador),
      crypto.randomUUID(), ids.naoAtribuido, hashToken(tokens.naoAtribuido),
    ],
  );
  await pool.query('INSERT INTO locais (id, nome, ativo) VALUES ($1, \'Local TASK-15\', true)', [ids.local]);
  await pool.query('INSERT INTO categorias (id, nome, ativo) VALUES ($1, \'Categoria TASK-15\', true)', [ids.categoria]);
  await pool.query(
    `INSERT INTO chamados (id, solicitante_id, local_id, categoria_id, titulo, descricao, estado)
     VALUES ($1, $2, $3, $4, 'Chamado TASK-15', 'Descrição TASK-15', 'em_atendimento')`,
    [ids.chamado, ids.solicitante, ids.local, ids.categoria],
  );
  await pool.query(
    `INSERT INTO atribuicoes_vigentes (chamado_id, tecnico_id, papel)
     VALUES ($1, $2, 'principal'), ($1, $3, 'colaborador')`,
    [ids.chamado, ids.principal, ids.colaborador],
  );

  const server = await new Promise(resolve => {
    const instance = createApp().listen(0, '127.0.0.1', () => resolve(instance));
  });
  t.after(() => server.close());
  const headers = key => ({ Authorization: `Bearer ${tokens[key]}` });
  const json = body => ({
    'Content-Type': 'application/json',
    'Content-Length': String(Buffer.byteLength(JSON.stringify(body))),
  });
  const postComment = (key, body) => request(server, `/api/v1/chamados/${ids.chamado}/comentarios`, {
    method: 'POST', headers: { ...headers(key), ...json(body) }, body: JSON.stringify(body),
  });
  const commentsPath = `/api/v1/chamados/${ids.chamado}/comentarios`;

  const before = await request(server, `/api/v1/chamados/${ids.chamado}`, { headers: headers('solicitante') });
  const beforeCall = JSON.parse(before.body).data;
  assert.equal((await postComment('solicitante', { conteudo: 'Comentário do solicitante' })).statusCode, 201);
  assert.equal((await postComment('principal', { conteudo: 'Comentário do principal' })).statusCode, 201);
  assert.equal((await postComment('colaborador', { conteudo: 'Comentário do colaborador' })).statusCode, 201);
  assert.equal((await postComment('admin', { conteudo: 'Comentário administrativo' })).statusCode, 201);

  const page = await request(server, `${commentsPath}?pagina=1&limite=2`, { headers: headers('solicitante') });
  assert.equal(page.statusCode, 200);
  const pageBody = JSON.parse(page.body);
  assert.equal(pageBody.paginacao.total, 4);
  assert.equal(pageBody.data.length, 2);
  assert.deepEqual(pageBody.data.map(comment => comment.autor.id), [ids.solicitante, ids.principal]);
  assert.equal(pageBody.data[0].chamado_id, ids.chamado);
  assert.equal(pageBody.data[0].conteudo, 'Comentário do solicitante');

  const secondPage = await request(server, `${commentsPath}?pagina=2&limite=2`, { headers: headers('admin') });
  assert.equal(secondPage.statusCode, 200);
  assert.deepEqual(JSON.parse(secondPage.body).data.map(comment => comment.autor.id), [ids.colaborador, ids.admin]);
  assert.equal((await request(server, commentsPath, { headers: headers('outroSolicitante') })).statusCode, 404);
  assert.equal((await request(server, commentsPath, { headers: headers('naoAtribuido') })).statusCode, 404);
  assert.equal((await request(server, commentsPath)).statusCode, 401);
  assert.equal((await postComment('solicitante', { conteudo: '' })).statusCode, 422);
  assert.equal((await postComment('solicitante', { conteudo: '   ' })).statusCode, 422);
  assert.equal((await postComment('solicitante', { conteudo: 'x'.repeat(2001) })).statusCode, 422);

  const after = await request(server, `/api/v1/chamados/${ids.chamado}`, { headers: headers('solicitante') });
  const afterCall = JSON.parse(after.body).data;
  assert.equal(afterCall.estado, beforeCall.estado);
  assert.deepEqual(afterCall.equipe, beforeCall.equipe);
  assert.equal(afterCall.equipe_versao, beforeCall.equipe_versao);
  assert.equal(afterCall.ultima_movimentacao_em, beforeCall.ultima_movimentacao_em);
  const events = await pool.query('SELECT COUNT(*)::int AS total FROM eventos_historico WHERE chamado_id = $1', [ids.chamado]);
  assert.equal(events.rows[0].total, 0);

  await pool.query('DELETE FROM atribuicoes_vigentes WHERE chamado_id = $1 AND tecnico_id = $2', [ids.chamado, ids.colaborador]);
  assert.equal((await request(server, commentsPath, { headers: headers('colaborador') })).statusCode, 404);
});

test('armazena imagens de abertura e conclusão com validação e acesso protegido', async t => {
  const ids = Object.fromEntries([
    'admin', 'solicitante', 'outroSolicitante', 'principal', 'local', 'categoria', 'chamado', 'chamadoRollback',
  ].map(key => [key, crypto.randomUUID()]));
  const tokens = Object.fromEntries([
    ['admin', 'admin'], ['solicitante', 'solicitante'], ['outroSolicitante', 'outro'], ['principal', 'principal'],
  ].map(([key, label]) => [key, `task16-${label}-${crypto.randomBytes(18).toString('base64url')}`]));
  const stamp = Date.now();

  await pool.query(
    `INSERT INTO usuarios (id, nome, email, senha_hash, perfil)
     VALUES ($1, 'Administrador TASK-16', $2, 'fixture-hash', 'administrador'),
            ($3, 'Solicitante TASK-16', $4, 'fixture-hash', 'solicitante'),
            ($5, 'Outro solicitante TASK-16', $6, 'fixture-hash', 'solicitante'),
            ($7, 'Principal TASK-16', $8, 'fixture-hash', 'tecnico')`,
    [
      ids.admin, `task16-admin-${stamp}@example.com`,
      ids.solicitante, `task16-solicitante-${stamp}@example.com`,
      ids.outroSolicitante, `task16-outro-${stamp}@example.com`,
      ids.principal, `task16-principal-${stamp}@example.com`,
    ],
  );
  await pool.query('INSERT INTO tecnicos (usuario_id, disponivel) VALUES ($1, true)', [ids.principal]);
  await pool.query(
    `INSERT INTO sessoes (id, usuario_id, token_hash, expira_em)
     VALUES ($1, $2, $3, CURRENT_TIMESTAMP + INTERVAL '1 hour'),
            ($4, $5, $6, CURRENT_TIMESTAMP + INTERVAL '1 hour'),
            ($7, $8, $9, CURRENT_TIMESTAMP + INTERVAL '1 hour'),
            ($10, $11, $12, CURRENT_TIMESTAMP + INTERVAL '1 hour')`,
    [
      crypto.randomUUID(), ids.admin, hashToken(tokens.admin),
      crypto.randomUUID(), ids.solicitante, hashToken(tokens.solicitante),
      crypto.randomUUID(), ids.outroSolicitante, hashToken(tokens.outroSolicitante),
      crypto.randomUUID(), ids.principal, hashToken(tokens.principal),
    ],
  );
  await pool.query('INSERT INTO locais (id, nome, ativo) VALUES ($1, \'Local TASK-16\', true)', [ids.local]);
  await pool.query('INSERT INTO categorias (id, nome, ativo) VALUES ($1, \'Categoria TASK-16\', true)', [ids.categoria]);
  await pool.query(
    `INSERT INTO chamados (id, solicitante_id, local_id, categoria_id, titulo, descricao, estado)
     VALUES ($1, $2, $3, $4, 'Rollback TASK-16', 'Descrição TASK-16', 'aberto')`,
    [ids.chamadoRollback, ids.solicitante, ids.local, ids.categoria],
  );

  const server = await new Promise(resolve => {
    const instance = createApp().listen(0, '127.0.0.1', () => resolve(instance));
  });
  t.after(() => server.close());
  const headers = key => ({ Authorization: `Bearer ${tokens[key]}` });
  const multipart = (fields, filename, contentType, bytes) => {
    const boundary = `----zela-${crypto.randomBytes(8).toString('hex')}`;
    const chunks = [];
    Object.entries(fields).forEach(([name, value]) => {
      chunks.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`));
    });
    if (filename) {
      chunks.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="imagem"; filename="${filename}"\r\nContent-Type: ${contentType}\r\n\r\n`));
      chunks.push(bytes);
      chunks.push(Buffer.from('\r\n'));
    }
    chunks.push(Buffer.from(`--${boundary}--\r\n`));
    const body = Buffer.concat(chunks);
    return {
      body,
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': String(body.length),
      },
    };
  };
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  const createMultipart = (parts, key = 'solicitante') => request(server, '/api/v1/chamados', {
    method: 'POST', headers: { ...headers(key), ...parts.headers }, body: parts.body,
  });

  const opening = multipart({
    titulo: 'Chamado com imagem', descricao: 'Imagem de abertura', local_id: ids.local, categoria_id: ids.categoria,
  }, 'abertura.jpg', 'image/jpeg', jpeg);
  const created = await createMultipart(opening);
  assert.equal(created.statusCode, 201);
  const createdBody = JSON.parse(created.body).data;
  assert.equal(createdBody.anexos.length, 1);
  assert.equal(createdBody.anexos[0].finalidade, 'abertura');
  assert.equal(createdBody.anexos[0].tipo_midia, 'image/jpeg');
  ids.chamado = createdBody.id;
  await pool.query(
    `INSERT INTO atribuicoes_vigentes (chamado_id, tecnico_id, papel) VALUES ($1, $2, 'principal')`,
    [ids.chamado, ids.principal],
  );
  const startBody = JSON.stringify({ estado: 'em_atendimento' });
  const started = await request(server, `/api/v1/chamados/${ids.chamado}/estado`, {
    method: 'PATCH',
    headers: {
      ...headers('principal'),
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(startBody),
    },
    body: startBody,
  });
  assert.equal(started.statusCode, 200);

  const conclusion = multipart({ estado: 'concluido', nota_conclusao: 'Reparo com imagem.' }, 'conclusao.png', 'image/png', png);
  const concluded = await request(server, `/api/v1/chamados/${ids.chamado}/estado`, {
    method: 'PATCH', headers: { ...headers('principal'), ...conclusion.headers }, body: conclusion.body,
  });
  assert.equal(concluded.statusCode, 200);
  assert.equal(JSON.parse(concluded.body).data.anexos.length, 2);

  const openingAttachment = JSON.parse(created.body).data.anexos.find(anexo => anexo.finalidade === 'abertura');
  const download = await request(server, `/api/v1/chamados/${ids.chamado}/anexos/${openingAttachment.id}`, { headers: headers('solicitante'), binary: true });
  assert.equal(download.statusCode, 200);
  assert.equal(download.headers['content-type'], 'image/jpeg');
  assert.deepEqual(Buffer.from(download.body), jpeg);
  assert.equal((await request(server, `/api/v1/chamados/${ids.chamado}/anexos/${openingAttachment.id}`, { headers: headers('outroSolicitante') })).statusCode, 404);
  assert.equal((await request(server, `/api/v1/chamados/${ids.chamado}/anexos/${crypto.randomUUID()}`, { headers: headers('solicitante') })).statusCode, 404);
  assert.equal((await request(server, `/api/v1/chamados/${ids.chamado}/anexos/${openingAttachment.id}`)).statusCode, 401);

  const invalid = await createMultipart(multipart({
    titulo: 'Arquivo inválido', descricao: 'Não deve persistir', local_id: ids.local, categoria_id: ids.categoria,
  }, 'imagem.png', 'image/png', Buffer.from('não é PNG')));
  assert.equal(invalid.statusCode, 415);
  const tooLarge = await createMultipart(multipart({
    titulo: 'Arquivo grande', descricao: 'Não deve persistir', local_id: ids.local, categoria_id: ids.categoria,
  }, 'grande.jpg', 'image/jpeg', Buffer.concat([jpeg, Buffer.alloc(5 * 1024 * 1024)])));
  assert.equal(tooLarge.statusCode, 413);

  const failingPool = {
    connect: async () => {
      const client = await pool.connect();
      return {
        query: (sql, params) => {
          if (sql.includes('INSERT INTO anexos')) throw new Error('falha simulada no anexo');
          return client.query(sql, params);
        },
        release: () => client.release(),
      };
    },
  };
  await assert.rejects(
    createChamada(
      { titulo: 'Rollback de anexo', descricao: 'Falha de anexo', local_id: ids.local, categoria_id: ids.categoria },
      { id: ids.solicitante },
      { pool: failingPool, image: { tipo_midia: 'image/png', buffer: png }, maxRetries: 0 },
    ),
    /falha simulada no anexo/,
  );
  const rollback = await pool.query('SELECT COUNT(*)::int AS total FROM chamados WHERE titulo = \'Rollback de anexo\'');
  assert.equal(rollback.rows[0].total, 0);
});
