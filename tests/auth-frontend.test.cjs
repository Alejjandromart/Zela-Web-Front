const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

function response(status, body, contentType = 'application/json') {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: name => name.toLowerCase() === 'content-type' ? contentType : null },
    json: async () => body,
  };
}

function contexto(fetch) {
  const valores = new Map();
  const ctx = {
    console,
    Headers,
    FormData,
    Blob,
    fetch,
    sessionStorage: {
      getItem: chave => valores.get(chave) ?? null,
      setItem: (chave, valor) => valores.set(chave, String(valor)),
      removeItem: chave => valores.delete(chave),
    },
    document: { documentElement: { dataset: {} } },
    location: { assign() {} },
  };
  ctx.window = ctx;
  const vmContext = vm.createContext(ctx);
  vm.runInContext(readFileSync('frontend/js/api.js', 'utf8'), vmContext);
  return vmContext;
}

test('cliente HTTP envia JSON, guarda o token e inclui Bearer em requisições protegidas', async () => {
  const chamadas = [];
  const ctx = contexto(async (url, options) => {
    chamadas.push({ url, options });
    if (url.endsWith('/auth/login')) {
      return response(200, { data: { token: 'token-opaco', expira_em: '2026-11-29T20:00:00.000Z', usuario: {
        id: 'u1', nome: 'Ana', email: 'ana@example.com', perfil: 'solicitante',
      } } });
    }
    return response(200, { data: { id: 'u1', nome: 'Ana', email: 'ana@example.com', perfil: 'solicitante' } });
  });

  await ctx.ZelaApi.sessionReady;
  const user = await ctx.ZelaApi.login('ANA@EXAMPLE.COM', 'Zela42');
  assert.equal(user.perfil, 'solicitante');
  assert.equal(ctx.sessionStorage.getItem('zela-auth-token'), 'token-opaco');
  await ctx.ZelaApi.request('/auth/me');

  assert.equal(chamadas[0].options.headers.get('content-type'), 'application/json; charset=utf-8');
  assert.equal(chamadas[1].options.headers.get('authorization'), 'Bearer token-opaco');
});

test('401 remove a sessão local e logout revoga a sessão antes da limpeza', async () => {
  const chamadas = [];
  const ctx = contexto(async (url, options) => {
    chamadas.push({ url, options });
    if (url.endsWith('/auth/logout')) return response(204, null, '');
    return response(401, { erro: { codigo: 'SESSAO_INVALIDA', mensagem: 'A sessão é inválida ou expirou.' } });
  });

  await ctx.ZelaApi.sessionReady;
  ctx.sessionStorage.setItem('zela-auth-token', 'expirado');
  await assert.rejects(ctx.ZelaApi.request('/auth/me'), error => error.status === 401);
  assert.equal(ctx.sessionStorage.getItem('zela-auth-token'), null);

  ctx.sessionStorage.setItem('zela-auth-token', 'token-logout');
  await ctx.ZelaApi.logout();
  assert.equal(chamadas.at(-1).options.headers.get('authorization'), 'Bearer token-logout');
  assert.equal(ctx.sessionStorage.getItem('zela-auth-token'), null);
});
