(function (global) {
  'use strict';

  const api = global.ZelaApi;

  function query(params = {}) {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') search.set(key, value);
    });
    return search.toString() ? '?' + search.toString() : '';
  }

  function page(path, params) {
    return api.request(path + query(params), { includeMeta: true });
  }

  function items(result) { return result?.data ?? []; }

  const tipoPath = { local: '/locais', categoria: '/categorias' };
  async function listarCadastros(tipo, params = {}) { return page(tipoPath[tipo], params); }
  async function criarCadastro(tipo, nome) {
    return api.request(tipoPath[tipo], { method: 'POST', body: { nome } });
  }
  async function atualizarCadastro(tipo, id, body) {
    return api.request(`${tipoPath[tipo]}/${encodeURIComponent(id)}`, { method: 'PATCH', body });
  }
  async function excluirCadastroApi(tipo, id) {
    return api.request(`${tipoPath[tipo]}/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  async function listarTecnicos(params = {}) { return page('/tecnicos', params); }
  async function criarTecnico(body) { return api.request('/tecnicos', { method: 'POST', body }); }
  async function atualizarTecnico(id, body) { return api.request(`/tecnicos/${encodeURIComponent(id)}`, { method: 'PATCH', body }); }

  async function listarChamados(params = {}) { return page('/chamados', params); }
  async function criarChamado(body) { return api.request('/chamados', { method: 'POST', body }); }
  async function obterChamado(id) { return api.request(`/chamados/${encodeURIComponent(id)}`); }
  async function atualizarEquipe(id, body) {
    return api.request(`/chamados/${encodeURIComponent(id)}/equipe`, { method: 'PUT', body });
  }

  function multipart(fields, image) {
    const data = new FormData();
    Object.entries(fields).forEach(([key, value]) => data.append(key, value));
    if (image) data.append('imagem', image, image.name || 'imagem');
    return data;
  }

  async function validarImagem(file) {
    if (!file) return null;
    if (file.size > 5 * 1024 * 1024) {
      const error = new api.ApiError(413, 'ARQUIVO_MUITO_GRANDE', 'A imagem deve ter no máximo 5 MiB.');
      throw error;
    }
    const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    const jpeg = file.type === 'image/jpeg' && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const png = file.type === 'image/png'
      && bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e
      && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
    if (!jpeg && !png) throw new api.ApiError(415, 'TIPO_MIDIA_NAO_SUPORTADO', 'Envie uma imagem JPEG ou PNG válida.');
    return file;
  }

  async function criarChamadoComImagem(fields, image) {
    const arquivo = await validarImagem(image);
    return api.request('/chamados', { method: 'POST', body: arquivo ? multipart(fields, arquivo) : fields });
  }

  async function alterarEstado(id, fields, image) {
    const arquivo = await validarImagem(image);
    const body = arquivo ? multipart(fields, arquivo) : fields;
    return api.request(`/chamados/${encodeURIComponent(id)}/estado`, { method: 'PATCH', body });
  }

  async function listarComentarios(id, params = {}) { return page(`/chamados/${encodeURIComponent(id)}/comentarios`, params); }
  async function criarComentario(id, conteudo) {
    return api.request(`/chamados/${encodeURIComponent(id)}/comentarios`, { method: 'POST', body: { conteudo } });
  }
  async function listarHistorico(id, params = {}) { return page(`/chamados/${encodeURIComponent(id)}/historico`, params); }
  async function baixarAnexo(chamadoId, anexoId) {
    return api.requestBlob(`/chamados/${encodeURIComponent(chamadoId)}/anexos/${encodeURIComponent(anexoId)}`);
  }

  global.ZelaRecursos = {
    alterarEstado, atualizarCadastro, atualizarEquipe, atualizarTecnico, baixarAnexo,
    criarCadastro, criarChamado, criarChamadoComImagem, criarComentario, criarTecnico,
    excluirCadastro: excluirCadastroApi, items, listarCadastros, listarChamados,
    listarComentarios, listarHistorico, listarTecnicos, multipart, obterChamado, page,
    query, validarImagem,
  };
}(window));
