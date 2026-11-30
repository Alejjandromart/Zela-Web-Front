const login = document.querySelector('#form-login');
const cadastro = document.querySelector('#form-cadastro');
const formulario = login ?? cadastro;
const mensagem = document.querySelector('#acesso-mensagem');

function mostrarMensagem(texto, erro = true) {
  if (!mensagem) return;
  mensagem.textContent = texto;
  mensagem.hidden = false;
  mensagem.classList.toggle('access-note--error', erro);
}

function alternarEnvio(ativo) {
  const botao = formulario?.querySelector('button[type="submit"]');
  if (!botao) return;
  botao.disabled = ativo;
  botao.setAttribute('aria-busy', String(ativo));
  if (ativo) botao.dataset.textoOriginal = botao.textContent;
  botao.textContent = ativo ? 'Aguarde…' : (botao.dataset.textoOriginal || botao.textContent);
}

async function enviarCadastro() {
  const { nome, email, senha, confirmarSenha } = cadastro.elements;
  if (nome.value.trim() === '') {
    nome.setCustomValidity('Digite seu nome.');
    nome.reportValidity();
    return;
  }
  if (senha.value !== confirmarSenha.value) {
    confirmarSenha.setCustomValidity('As senhas precisam ser iguais.');
    confirmarSenha.reportValidity();
    return;
  }
  alternarEnvio(true);
  try {
    await ZelaApi.cadastro(nome.value, email.value, senha.value);
    window.location.assign('./login.html?cadastro=sucesso');
  } catch (error) {
    mostrarMensagem(error.message);
    alternarEnvio(false);
  }
}

async function enviarLogin() {
  const { email, senha } = login.elements;
  alternarEnvio(true);
  try {
    const user = await ZelaApi.login(email.value, senha.value);
    ZelaApi.redirectForProfile(user);
  } catch (error) {
    mostrarMensagem(error.message || 'E-mail ou senha inválidos.');
    senha.setCustomValidity(error.status === 401 ? 'E-mail ou senha inválidos.' : 'Não foi possível entrar.');
    senha.reportValidity();
    alternarEnvio(false);
  }
}

if (formulario) formulario.addEventListener('submit', evento => {
  evento.preventDefault();
  if (formulario.dataset.enviando === 'true') return;
  formulario.dataset.enviando = 'true';
  const envio = cadastro ? enviarCadastro() : enviarLogin();
  envio.finally(() => { formulario.dataset.enviando = 'false'; });
});

if (login) login.addEventListener('input', () => login.elements.senha.setCustomValidity(''));
if (cadastro) {
  const { nome, senha, confirmarSenha } = cadastro.elements;
  nome.addEventListener('input', () => nome.setCustomValidity(''));
  for (const campo of [senha, confirmarSenha]) {
    campo.addEventListener('input', () => confirmarSenha.setCustomValidity(''));
  }
}

if (login && new URLSearchParams(window.location.search).get('cadastro') === 'sucesso') {
  document.querySelector('#cadastro-concluido').hidden = false;
}

if (formulario) formulario.querySelector('button[type="submit"]').disabled = false;
