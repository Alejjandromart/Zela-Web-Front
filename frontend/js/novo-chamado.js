(function () {
  'use strict';
  const formulario = document.querySelector('#novo-chamado');
  const categoria = document.querySelector('#categoria');
  const localizacao = document.querySelector('#localizacao');
  const detalhes = document.querySelector('#detalhes');
  const bloco = formulario.elements.bloco;
  const ambiente = formulario.elements.ambiente;
  const nomeEtapa = document.querySelector('#nome-etapa');
  const voltar = document.querySelector('#voltar');
  const confirmacao = document.querySelector('#confirmacao');
  const titulo = formulario.elements.titulo;
  const descricao = formulario.elements.descricao;
  const enviar = document.querySelector('#enviar-chamado');
  const foto = formulario.elements.foto;
  const seletorFoto = document.querySelector('#seletor-foto');
  const previaFoto = document.querySelector('#previa-foto');
  const imagemFoto = document.querySelector('#imagem-foto');
  const nomeFoto = document.querySelector('#nome-foto');
  const removerFoto = document.querySelector('#remover-foto');
  const recuperarFoto = document.querySelector('#recuperar-foto');
  const enviarSemFoto = document.querySelector('#enviar-sem-foto');
  const erroArquivo = document.querySelector('#erro-arquivo');
  const erroRegistro = document.querySelector('#erro-registro');
  const etapas = [categoria, localizacao, detalhes];
  let indice = 0;
  let locais = [];
  let categorias = [];
  let enviando = false;
  let urlFoto;

  function exibirFalhaUpload(exibir) {
    if (recuperarFoto) recuperarFoto.hidden = !exibir;
    if (enviar) enviar.hidden = exibir;
  }

  function prepararCatalogos() {
    [...categoria.querySelectorAll('.category-option')].forEach(item => item.remove());
    categorias.forEach(item => {
      const label = document.createElement('label');
      label.className = 'category-option';
      const input = document.createElement('input');
      input.type = 'radio'; input.name = 'categoria'; input.value = item.id; input.required = true;
      label.append(input, document.createTextNode(item.nome));
      categoria.querySelector('fieldset').append(label);
    });
    bloco.replaceChildren(new Option('Selecione um local', ''));
    locais.forEach(item => bloco.add(new Option(item.nome, item.id)));
    ambiente.replaceChildren(new Option('Selecione um local', ''));
    ambiente.disabled = true;
    if (!locais.length || !categorias.length) {
      categoria.querySelector('button').disabled = true;
      document.querySelector('#ajuda-categoria').textContent = 'Não há categorias ou locais ativos disponíveis.';
    }
  }

  function exibirEtapa(foco = false) {
    if (!confirmacao.hidden) return;
    const atual = etapas[indice];
    etapas.forEach(painel => {
      painel.hidden = painel !== atual;
      painel.querySelector('fieldset').disabled = painel !== atual;
    });
    nomeEtapa.textContent = ['Categoria', 'Localização', 'Descrição'][indice];
    voltar.href = indice ? '#' + etapas[indice - 1].id : './index.html';
    if (foco) atual.querySelector('h1')?.focus();
  }

  async function iniciar() {
    try {
      const [categoriasResposta, locaisResposta] = await Promise.all([
        ZelaRecursos.listarCadastros('categoria'), ZelaRecursos.listarCadastros('local'),
      ]);
      categorias = ZelaRecursos.items(categoriasResposta);
      locais = ZelaRecursos.items(locaisResposta);
      prepararCatalogos(); exibirEtapa();
    } catch (error) {
      document.querySelector('#ajuda-categoria').textContent = error.message || 'Não foi possível carregar os cadastros.';
      categoria.querySelector('button').disabled = true; exibirEtapa();
    }
  }

  formulario.addEventListener('submit', async event => {
    event.preventDefault();
    if (enviando || !confirmacao.hidden) return;
    if (indice < etapas.length - 1) { indice += 1; exibirEtapa(true); return; }
    const dados = { titulo: titulo.value.trim(), descricao: descricao.value.trim(), local_id: ambiente.value, categoria_id: formulario.elements.categoria.value };
    if (!dados.titulo || !dados.descricao || !dados.local_id || !dados.categoria_id) { formulario.reportValidity(); return; }
    enviando = true; enviar.disabled = true; erroRegistro.hidden = true;
    try {
      const semFoto = event.submitter === enviarSemFoto;
      if (semFoto && foto) foto.value = '';
      const chamado = await ZelaRecursos.criarChamadoComImagem(dados, semFoto ? null : foto?.files?.[0]);
      document.querySelector('#numero-confirmacao').textContent = chamado.id;
      document.querySelector('.confirmation__intro').textContent = 'Sua solicitação foi registrada no Zela.';
      document.querySelector('#acompanhar-chamado').href = './detalhes-chamado.html?id=' + encodeURIComponent(chamado.id);
      formulario.hidden = true; confirmacao.hidden = false; voltar.closest('header').hidden = true;
      confirmacao.querySelector('h1').focus();
    } catch (error) {
      erroRegistro.textContent = error.message || 'Não foi possível registrar o chamado. Tente novamente.';
      erroRegistro.hidden = false;
      if (foto?.files?.length) exibirFalhaUpload(true);
      if (error.status === 0) {
        try {
          await ZelaRecursos.listarChamados({ limite: 20 });
          erroRegistro.textContent = 'A confirmação falhou. Consulte seus chamados antes de tentar novamente.';
        } catch { /* a mensagem original já informa a falha de conexão */ }
      }
    } finally { enviando = false; enviar.disabled = false; }
  });

  foto?.addEventListener('change', async () => {
    erroArquivo.textContent = '';
    const arquivo = foto.files[0];
    if (!arquivo) return;
    try {
      await ZelaRecursos.validarImagem(arquivo);
      if (urlFoto) URL.revokeObjectURL(urlFoto);
      urlFoto = URL.createObjectURL(arquivo);
      imagemFoto.src = urlFoto; nomeFoto.textContent = arquivo.name; previaFoto.hidden = false; seletorFoto.hidden = true;
    } catch (error) {
      foto.value = ''; erroArquivo.textContent = error.message; erroRegistro.textContent = '';
    }
  });
  removerFoto?.addEventListener('click', () => { foto.value = ''; if (urlFoto) URL.revokeObjectURL(urlFoto); urlFoto = undefined; previaFoto.hidden = true; seletorFoto.hidden = false; foto.focus(); });
  recuperarFoto?.querySelector('button[type="submit"]')?.addEventListener('click', () => exibirFalhaUpload(false));

  bloco.addEventListener('change', () => { ambiente.value = bloco.value; });
  voltar.addEventListener('click', event => {
    if (indice > 0 && confirmacao.hidden) { event.preventDefault(); indice -= 1; exibirEtapa(true); }
  });
  window.addEventListener('hashchange', () => {
    const destino = etapas.findIndex(item => item.id === location.hash.slice(1));
    if (destino >= 0 && destino <= indice) { indice = destino; exibirEtapa(true); }
  });
  ZelaApi.sessionReady.then(user => {
    if (!user || user.perfil !== 'solicitante') { location.replace('../../login.html'); return; }
    iniciar();
  }).catch(() => location.replace('../../login.html'));
}());
