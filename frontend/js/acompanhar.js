(function () {
  'use strict';
  const estados = { aberto: 'Aberto', em_atendimento: 'Em atendimento', concluido: 'Concluído' };
  const cores = { aberto: 'status--open', em_atendimento: 'status--progress', concluido: 'status--done' };
  const lista = document.querySelector('#lista-chamados');
  const detalhes = document.querySelector('#detalhes-chamado');
  function text(value) { return value || '—'; }
  function card(item) {
    const li = document.createElement('li'); li.className = 'ticket'; const summary = document.createElement('div'); summary.className = 'ticket__summary'; const title = document.createElement('h2'); const link = document.createElement('a'); link.textContent = item.titulo; link.href = './detalhes-chamado.html?id=' + encodeURIComponent(item.id); title.append(link); summary.append(title, Object.assign(document.createElement('p'), { textContent: item.local.nome }), Object.assign(document.createElement('small'), { textContent: 'Movimentação · ' + new Date(item.ultima_movimentacao_em).toLocaleString('pt-BR') })); const state = document.createElement('p'); state.className = 'status ' + cores[item.estado]; state.textContent = estados[item.estado]; li.append(Object.assign(document.createElement('span'), { className: 'ticket__icon', textContent: '▤' }), summary, state); return li;
  }
  async function carregarLista(user) {
    const response = await ZelaRecursos.listarChamados({ limite: 100 }); const calls = ZelaRecursos.items(response); const vazio = document.querySelector('#sem-resultados'); const busca = document.querySelector('#buscar-chamado'); let state = '';
    const render = () => { const term = busca.value.trim().toLocaleLowerCase(); const filtered = calls.filter(item => (!state || item.estado === state) && (item.titulo + item.id + item.local.nome).toLocaleLowerCase().includes(term)); lista.replaceChildren(...filtered.map(card)); vazio.hidden = filtered.length > 0; };
    busca.addEventListener('input', render); document.querySelectorAll('[data-estado]').forEach(button => button.addEventListener('click', () => { state = button.dataset.estado === 'Aberto' ? 'aberto' : button.dataset.estado === 'Em atendimento' ? 'em_atendimento' : button.dataset.estado === 'Concluído' ? 'concluido' : ''; document.querySelectorAll('[data-estado]').forEach(item => item.setAttribute('aria-pressed', String(item === button))); render(); })); render();
  }
  async function carregarDetalhes(id) {
    try {
      const item = await ZelaRecursos.obterChamado(id); const principal = item.equipe?.find(member => member.papel === 'principal');
      document.querySelector('#numero-chamado').textContent = 'Chamado #' + item.id; document.querySelector('#titulo-chamado').textContent = item.titulo; document.querySelector('#estado-chamado').textContent = estados[item.estado]; document.querySelector('#estado-chamado').classList.add(cores[item.estado]); document.querySelector('#local-chamado').textContent = item.local.nome; document.querySelector('#responsavel-chamado').textContent = principal?.tecnico?.nome || 'Aguardando atribuição'; document.querySelector('#descricao-chamado').textContent = item.descricao; if (item.nota_conclusao) { document.querySelector('#nota-conclusao').textContent = item.nota_conclusao; document.querySelector('#conclusao-chamado').hidden = false; } document.querySelector('#historico-chamado').append(criarHistoricoChamado(item)); document.querySelectorAll('[data-destino]').forEach(link => { link.search = new URLSearchParams({ id: item.id }).toString(); }); document.querySelector('#chamado-encontrado').hidden = false;
    } catch { document.querySelector('#chamado-ausente').hidden = false; }
  }
  ZelaApi.sessionReady.then(user => { if (!user || user.perfil !== 'solicitante') { location.replace('../../login.html'); return; } if (lista) carregarLista(user); if (detalhes) { const params = new URLSearchParams(location.search); carregarDetalhes(params.get('id') || params.get('numero')); } }).catch(() => location.replace('../../login.html'));
}());
