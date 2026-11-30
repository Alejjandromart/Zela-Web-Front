(function (global) {
  'use strict';

  const TOKEN_KEY = 'zela-auth-token';
  const USER_KEY = 'zela-auth-user';
  const configuredBase = global.ZELA_API_BASE_URL || global.document?.documentElement?.dataset?.apiBase;
  const baseUrl = (configuredBase || 'http://127.0.0.1:3000/api/v1').replace(/\/$/, '');

  class ApiError extends Error {
    constructor(status, code, message, field) {
      super(message || 'Não foi possível concluir a operação.');
      this.name = 'ApiError';
      this.status = status;
      this.code = code;
      this.field = field;
    }
  }

  function readToken() {
    return global.sessionStorage?.getItem(TOKEN_KEY) || '';
  }

  function saveSession(data) {
    if (!data?.token || !data?.usuario) throw new Error('Resposta de autenticação inválida.');
    global.sessionStorage.setItem(TOKEN_KEY, data.token);
    global.sessionStorage.setItem(USER_KEY, JSON.stringify(data.usuario));
    return data.usuario;
  }

  function clearSession() {
    global.sessionStorage?.removeItem(TOKEN_KEY);
    global.sessionStorage?.removeItem(USER_KEY);
  }

  function cachedUser() {
    try {
      return JSON.parse(global.sessionStorage?.getItem(USER_KEY) || 'null');
    } catch {
      return null;
    }
  }

  async function parseResponse(response, includeMeta = false) {
    if (response.status === 204) return null;
    const contentType = response.headers?.get?.('content-type') || '';
    const body = contentType.includes('application/json') ? await response.json() : null;
    if (!response.ok) {
      const error = body?.erro || {};
      throw new ApiError(response.status, error.codigo, error.mensagem, error.campo);
    }
    if (includeMeta && body && typeof body === 'object' && Object.hasOwn(body, 'data')) return body;
    return body?.data ?? body;
  }

  async function request(path, options = {}) {
    const headers = new Headers(options.headers || {});
    headers.set('Accept', 'application/json');
    const requestOptions = { ...options, headers };
    delete requestOptions.includeMeta;
    delete requestOptions.responseType;
    if (options.body !== undefined && options.body !== null && typeof options.body === 'object'
      && !(options.body instanceof global.FormData) && !(options.body instanceof global.Blob)) {
      requestOptions.body = JSON.stringify(options.body);
      headers.set('Content-Type', 'application/json; charset=utf-8');
    }
    const token = readToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);

    let response;
    try {
      response = await global.fetch(`${baseUrl}${path}`, requestOptions);
    } catch {
      throw new ApiError(0, 'ERRO_CONEXAO', 'Não foi possível conectar ao servidor.');
    }
    try {
      if (options.responseType === 'blob') {
        if (!response.ok) await parseResponse(response);
        return await response.blob();
      }
      return await parseResponse(response, options.includeMeta === true);
    } catch (error) {
      if (error.status === 401) clearSession();
      throw error;
    }
  }

  async function requestBlob(path, options = {}) {
    return request(path, { ...options, responseType: 'blob' });
  }

  async function restoreSession() {
    if (!readToken()) return null;
    try {
      const user = await request('/auth/me');
      global.sessionStorage.setItem(USER_KEY, JSON.stringify(user));
      return user;
    } catch (error) {
      if (error.status === 401) return null;
      throw error;
    }
  }

  async function login(email, senha) {
    const data = await request('/auth/login', { method: 'POST', body: { email, senha } });
    return saveSession(data);
  }

  async function cadastro(nome, email, senha) {
    return request('/auth/cadastro', { method: 'POST', body: { nome, email, senha } });
  }

  async function logout() {
    try {
      if (readToken()) await request('/auth/logout', { method: 'POST' });
    } finally {
      clearSession();
    }
  }

  function redirectForProfile(user) {
    const destinations = {
      administrador: './html/admin/admin.html',
      tecnico: './html/tecnico/inicio-tecnico.html',
      solicitante: './html/solicitante/index.html',
    };
    const destination = destinations[user?.perfil];
    if (!destination) throw new ApiError(403, 'PERFIL_INVALIDO', 'O perfil da conta não é válido.');
    global.location.assign(destination);
  }

  const sessionReady = restoreSession();
  global.ZelaApi = {
    ApiError, baseUrl, cachedUser, cadastro, clearSession, login, logout, request, requestBlob,
    redirectForProfile, restoreSession, sessionReady,
  };
}(window));
