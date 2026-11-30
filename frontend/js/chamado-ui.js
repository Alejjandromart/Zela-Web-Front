function textoChamado(tag, texto, classe = '') {
  const item = document.createElement(tag);
  item.className = classe;
  item.textContent = texto;
  return item;
}

function formatarDataRegistro(data) {
  return new Date(data).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function criarPaginacao(renderizar, paginaInicial = 1, limite = 20) {
  const elemento = document.createElement('nav'); elemento.className = 'chamado-paginacao'; elemento.setAttribute('aria-label', 'Paginação');
  const anterior = textoChamado('button', 'Anterior'); const proxima = textoChamado('button', 'Próxima'); anterior.type = proxima.type = 'button'; const resumo = textoChamado('span', ''); resumo.setAttribute('role', 'status'); elemento.append(anterior, resumo, proxima);
  let pagina = Math.max(1, Number(paginaInicial) || 1); let itens = [];
  function mostrar() { const paginas = Math.max(1, Math.ceil(itens.length / limite)); pagina = Math.min(pagina, paginas); anterior.disabled = pagina === 1; proxima.disabled = pagina === paginas; elemento.hidden = itens.length <= limite; resumo.textContent = 'Página ' + pagina + ' de ' + paginas; renderizar(itens.slice((pagina - 1) * limite, pagina * limite), pagina, itens.length); }
  anterior.addEventListener('click', () => { pagina -= 1; mostrar(); }); proxima.addEventListener('click', () => { pagina += 1; mostrar(); });
  return { elemento, atualizar(novos, reiniciar = false) { itens = novos; if (reiniciar) pagina = 1; mostrar(); }, ultima(novos) { itens = novos; pagina = Math.max(1, Math.ceil(itens.length / limite)); mostrar(); } };
}

function idDoChamado(chamado) { return chamado?.id || chamado?.numero; }

function descricaoEvento(evento) {
  const tecnico = evento.tecnico_novo?.nome || evento.tecnico_anterior?.nome;
  if (evento.tipo === 'inclusao_tecnico') return 'Técnico incluído' + (tecnico ? ' · ' + tecnico : '');
  if (evento.tipo === 'remocao_tecnico') return 'Técnico removido' + (tecnico ? ' · ' + tecnico : '');
  if (evento.tipo === 'troca_principal') return 'Responsável principal alterado';
  if (evento.tipo === 'mudanca_estado') return `Estado alterado: ${evento.estado_anterior} → ${evento.estado_novo}`;
  return evento.tipo;
}

function criarHistoricoChamado(chamado) {
  const bloco = document.createElement('div');
  const lista = document.createElement('ol');
  lista.className = 'registros-lista';
  const vazio = textoChamado('p', 'Ainda não há eventos de movimentação.');
  const paginacao = criarPaginacao(eventos => {
    lista.replaceChildren(...eventos.map(evento => {
      const item = document.createElement('li');
      const autoria = evento.origem === 'automatica' ? 'Origem automática' : evento.autor?.nome || 'Autoria não registrada';
      item.append(textoChamado('p', descricaoEvento(evento)), textoChamado('small', formatarDataRegistro(evento.ocorrido_em) + ' · ' + autoria));
      return item;
    }));
    vazio.hidden = eventos.length > 0;
  });
  bloco.append(vazio, lista, paginacao.elemento);
  const id = idDoChamado(chamado);
  ZelaRecursos.listarHistorico(id, { limite: 100 }).then(response => paginacao.atualizar(response.data || [])).catch(error => { vazio.textContent = error.message; });
  return bloco;
}

function criarDiscussaoChamado(chamado, autor) {
  const bloco = document.createElement('div');
  bloco.className = 'chamado-discussao';
  const lista = document.createElement('ol'); lista.className = 'registros-lista';
  const vazio = textoChamado('p', 'Ainda não há comentários.');
  const paginacao = criarPaginacao(comentarios => {
    lista.replaceChildren(...comentarios.map(comentario => {
      const item = document.createElement('li');
      item.append(textoChamado('strong', comentario.autor?.nome || 'Usuário'), textoChamado('p', comentario.conteudo), textoChamado('small', formatarDataRegistro(comentario.criado_em)));
      return item;
    }));
    vazio.hidden = comentarios.length > 0;
  });
  const id = idDoChamado(chamado);
  async function atualizar(ultima = false) {
    const response = await ZelaRecursos.listarComentarios(id, { limite: 100 });
    if (ultima) paginacao.ultima(response.data || []); else paginacao.atualizar(response.data || []);
  }
  const form = document.createElement('form'); form.className = 'request-comment-form';
  const label = textoChamado('label', 'Escrever comentário'); label.htmlFor = 'comentario';
  const campo = document.createElement('textarea'); campo.id = campo.name = 'comentario'; campo.required = true; campo.maxLength = 2000; campo.minLength = 1; campo.rows = 3; campo.placeholder = 'Digite sua mensagem…';
  const enviar = textoChamado('button', 'Enviar comentário', 'request-primary'); enviar.type = 'submit';
  const feedback = textoChamado('p', ''); feedback.setAttribute('role', 'status');
  form.append(label, campo, enviar, feedback);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const conteudo = campo.value.trim();
    if (!conteudo || conteudo.length > 2000) { feedback.textContent = 'Escreva um comentário de 1 a 2.000 caracteres.'; campo.focus(); return; }
    enviar.disabled = true; feedback.textContent = 'Enviando…';
    try { await ZelaRecursos.criarComentario(id, conteudo); campo.value = ''; feedback.textContent = 'Comentário enviado.'; await atualizar(true); }
    catch (error) { feedback.textContent = error.message; }
    finally { enviar.disabled = false; }
  });
  bloco.append(vazio, lista, paginacao.elemento, form);
  atualizar().catch(error => { feedback.textContent = error.message; });
  return bloco;
}

function criarAnexosChamado(chamado) {
  const bloco = document.createElement('div'); bloco.className = 'chamado-anexos';
  const anexos = chamado.anexos || [];
  for (const anexo of anexos) {
    const secao = document.createElement('section');
    const finalidade = anexo.finalidade === 'abertura' ? 'abertura' : 'conclusão';
    const mensagem = textoChamado('p', 'Carregando imagem…'); mensagem.setAttribute('role', 'status');
    secao.append(textoChamado('h3', 'Foto da ' + finalidade), mensagem); bloco.append(secao);
    carregarAnexoChamado(chamado.id, anexo.id, finalidade, secao, mensagem);
  }
  if (!anexos.length) bloco.append(textoChamado('p', 'Nenhuma foto anexada.'));
  return bloco;
}

async function carregarAnexoChamado(chamadoId, anexoId, finalidade, secao, mensagem) {
  try {
    const arquivo = await ZelaRecursos.baixarAnexo(chamadoId, anexoId);
    const url = URL.createObjectURL(arquivo); const imagem = document.createElement('img'); imagem.alt = 'Foto da ' + finalidade + ' do chamado'; imagem.src = url;
    const download = textoChamado('a', 'Baixar foto da ' + finalidade); download.href = url; download.download = 'zela-' + finalidade + '-' + anexoId + '.img';
    mensagem.hidden = true; secao.append(imagem, download);
    addEventListener('pagehide', () => URL.revokeObjectURL(url), { once: true });
  } catch (error) { mensagem.textContent = error.message || 'Não foi possível carregar a imagem.'; }
}
