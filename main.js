// ====== Estado ======
let CONFIG = { servicos: [], horarios: [], pagamentos: [] };
let usuario = null;
let selServicos = new Set();
let selHora = null;
let ocupados = [];

const $ = id => document.getElementById(id);
const brl = n => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// ====== Comunicação com o servidor ======
async function api(url, { method = 'GET', body } = {}) {
  const r = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(dados.erro || 'Algo deu errado. Tente de novo.'); e.status = r.status; throw e; }
  return dados;
}

// ====== Login e cadastro ======
function abrirModal() { $('modal').hidden = false; $('msg-auth').textContent = ''; }
function fecharModal() { $('modal').hidden = true; }
function erroAuth(t) { const m = $('msg-auth'); m.textContent = t; m.className = 'msg erro'; }

function atualizarSessao() {
  $('btn-entrar').hidden = !!usuario;
  $('area-usuario').hidden = !usuario;
  if (usuario) $('nome-usuario').textContent = usuario.nome.split(' ')[0];
  renderAgendamentos();
}

document.querySelectorAll('.aba').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.aba').forEach(x => x.classList.toggle('ativa', x === b));
  $('form-login').hidden = b.dataset.aba !== 'login';
  $('form-cadastro').hidden = b.dataset.aba !== 'cadastro';
  $('msg-auth').textContent = '';
}));

$('form-cadastro').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    const r = await api('/api/cadastro', { method: 'POST', body: {
      nome: $('cad-nome').value, tel: $('cad-tel').value, email: $('cad-email').value, senha: $('cad-senha').value } });
    usuario = r.usuario; e.target.reset(); fecharModal(); atualizarSessao();
  } catch (err) { erroAuth(err.message); }
});

$('form-login').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    const r = await api('/api/login', { method: 'POST', body: { email: $('login-email').value, senha: $('login-senha').value } });
    usuario = r.usuario; e.target.reset(); fecharModal(); atualizarSessao();
  } catch (err) { erroAuth(err.message); }
});

$('btn-entrar').addEventListener('click', abrirModal);
$('fechar-modal').addEventListener('click', fecharModal);
$('modal').addEventListener('click', e => { if (e.target === $('modal')) fecharModal(); });
$('btn-sair').addEventListener('click', async () => {
  await api('/api/logout', { method: 'POST' }).catch(() => {});
  usuario = null; atualizarSessao();
});

// ====== Serviços ======
function renderServicos() {
  $('servicos').innerHTML = CONFIG.servicos.map(s => `
    <div class="servico ${selServicos.has(s.id) ? 'sel' : ''}" data-id="${s.id}">
      <span class="nome"><strong>${s.nome}</strong><small>${s.min} min</small></span>
      <span class="pontos"></span>
      <span class="preco">${brl(s.preco)}</span>
    </div>`).join('');
  document.querySelectorAll('.servico').forEach(el => el.addEventListener('click', () => {
    const id = el.dataset.id;
    selServicos.has(id) ? selServicos.delete(id) : selServicos.add(id);
    renderServicos(); atualizarResumo();
  }));
}

function atualizarResumo() {
  const itens = CONFIG.servicos.filter(s => selServicos.has(s.id));
  $('resumo-texto').textContent = itens.length ? itens.map(s => s.nome).join(' + ') : 'Selecione ao menos um serviço.';
  $('total').textContent = brl(itens.reduce((t, s) => t + s.preco, 0));
}

// ====== Horários ======
function renderHorarios() {
  const data = $('data').value;
  if (!data) { $('horarios').innerHTML = '<p class="vazio">Escolha uma data para ver os horários.</p>'; return; }
  const agora = new Date();
  const hoje = data === `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}`;
  $('horarios').innerHTML = CONFIG.horarios.map(h => {
    const passou = hoje && new Date(`${data}T${h}`) <= agora;
    const off = ocupados.includes(h) || passou;
    return `<button type="button" class="hora ${h === selHora ? 'sel' : ''}" data-h="${h}" ${off ? 'disabled' : ''}>${h}</button>`;
  }).join('');
  document.querySelectorAll('.hora').forEach(b => b.addEventListener('click', () => { selHora = b.dataset.h; renderHorarios(); }));
}

async function carregarHorarios() {
  const data = $('data').value;
  ocupados = [];
  if (data) {
    try { ocupados = (await api('/api/horarios?data=' + data)).ocupados; } catch { /* mostra tudo livre; o servidor confere ao confirmar */ }
  }
  if (selHora && ocupados.includes(selHora)) selHora = null;
  renderHorarios();
}

$('data').addEventListener('change', () => {
  const d = new Date($('data').value + 'T12:00');
  if (d.getDay() === 0) { mensagem('A barbearia não abre aos domingos.', true); $('data').value = ''; }
  selHora = null; carregarHorarios();
});

// ====== Confirmar ======
function mensagem(t, erro) { const m = $('msg'); m.textContent = t; m.className = 'msg' + (erro ? ' erro' : ''); }

$('btn-confirmar').addEventListener('click', async () => {
  if (!usuario) { mensagem('Faça login para agendar.', true); return abrirModal(); }
  if (!selServicos.size) return mensagem('Escolha ao menos um serviço.', true);
  if (!$('data').value || !selHora) return mensagem('Escolha data e horário.', true);
  try {
    await api('/api/agendamentos', { method: 'POST', body: {
      data: $('data').value, hora: selHora, servicos: [...selServicos],
      pagamento: document.querySelector('input[name=pagamento]:checked').value } });
    selServicos.clear(); selHora = null;
    renderServicos(); atualizarResumo(); mensagem('Agendamento confirmado! ✔');
  } catch (err) {
    mensagem(err.message, true);
    if (err.status === 401) { usuario = null; atualizarSessao(); abrirModal(); }
  }
  await carregarHorarios(); renderAgendamentos();
});

// ====== Meus agendamentos ======
async function renderAgendamentos() {
  const box = $('lista-agendamentos');
  if (!usuario) { box.innerHTML = '<p class="vazio">Entre na sua conta para ver seus horários.</p>'; return; }
  let lista = [];
  try { lista = (await api('/api/agendamentos')).agendamentos; } catch { box.innerHTML = '<p class="vazio">Não foi possível carregar seus agendamentos.</p>'; return; }
  if (!lista.length) { box.innerHTML = '<p class="vazio">Você ainda não tem agendamentos.</p>'; return; }
  box.innerHTML = lista.map(a => `
    <div class="agendamento">
      <div>
        <strong>${a.data.split('-').reverse().join('/')} às ${a.hora}</strong><br>
        ${a.servicos.join(' + ')}<br>
        <small>${brl(a.total)} · ${a.pagamento}</small>
      </div>
      <button class="btn btn-contorno" data-id="${a.id}">Cancelar</button>
    </div>`).join('');
  box.querySelectorAll('button').forEach(b => b.addEventListener('click', async () => {
    try { await api('/api/agendamentos/' + b.dataset.id, { method: 'DELETE' }); } catch (err) { mensagem(err.message, true); }
    renderAgendamentos(); carregarHorarios();
  }));
}

// ====== Início ======
async function iniciar() {
  const hoje = new Date();
  $('data').min = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
  try {
    CONFIG = await api('/api/config');
    usuario = (await api('/api/eu')).usuario;
  } catch { mensagem('Não foi possível conectar ao servidor.', true); }
  renderServicos(); atualizarResumo(); renderHorarios(); atualizarSessao();
}
iniciar();
