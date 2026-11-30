ZelaApi.sessionReady.then(async user => {
  if (!user || user.perfil !== 'solicitante') { location.replace('../../login.html'); return; }
  const area = document.querySelector('[data-chamado]');
  if (area) {
    const params = new URLSearchParams(location.search);
    const id = params.get('id') || params.get('numero');
    try {
      const chamado = await ZelaRecursos.obterChamado(id);
      const consulta = new URLSearchParams({ id }).toString();
      document.querySelector('#voltar-pagina').href = './detalhes-chamado.html?' + consulta;
      document.querySelector('[data-numero]')?.replaceChildren(document.createTextNode('Chamado #' + chamado.id));
      document.querySelector('[data-resumo]')?.replaceChildren(document.createTextNode(chamado.titulo + ' · ' + chamado.local.nome));
      document.querySelectorAll('[data-destino]').forEach(link => { link.search = consulta; });
      area.hidden = false;
      const anexos = document.querySelector('#anexos-chamado');
      const comentarios = document.querySelector('#discussao-chamado');
      if (anexos) anexos.append(criarAnexosChamado(chamado));
      if (comentarios) comentarios.append(criarDiscussaoChamado(chamado, user.nome));
    } catch { document.querySelector('#chamado-ausente').hidden = false; }
  }
  const sair = document.querySelector('#sair-conta');
  if (sair) sair.addEventListener('click', async event => { event.preventDefault(); await ZelaApi.logout(); location.assign('../../login.html'); });
}).catch(() => location.replace('../../login.html'));
