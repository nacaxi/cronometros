const express = require('express');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const path = require('path');

const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'barbearia.db');
const FUSO = 'America/Sao_Paulo';
const SESSAO_DIAS = 30;

// ====== Dados fixos (fonte única: o site lê daqui) ======
const SERVICOS = [
  { id: 'cabelo', nome: 'Corte de cabelo', preco: 40, min: 40 },
  { id: 'barba', nome: 'Barba', preco: 30, min: 30 },
  { id: 'combo', nome: 'Cabelo + Barba', preco: 65, min: 70 },
  { id: 'sobrancelha', nome: 'Sobrancelha', preco: 15, min: 15 },
  { id: 'pigmentacao', nome: 'Pigmentação', preco: 35, min: 30 },
  { id: 'hidratacao', nome: 'Hidratação', preco: 25, min: 20 },
];
const PAGAMENTOS = ['Pix', 'Cartão de crédito', 'Cartão de débito', 'Dinheiro na barbearia'];
const HORARIOS = [];
for (let h = 9; h < 19; h++) {
  const hh = String(h).padStart(2, '0');
  HORARIOS.push(`${hh}:00`, `${hh}:30`);
}

// ====== Banco de dados ======
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
  CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL, tel TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE, senha_hash TEXT NOT NULL,
    criado_em TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS sessoes (
    token_hash TEXT PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    expira_em INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS agendamentos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    data TEXT NOT NULL, hora TEXT NOT NULL,
    servicos TEXT NOT NULL, total INTEGER NOT NULL, pagamento TEXT NOT NULL,
    criado_em TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (data, hora)
  );
`);

const q = {
  usuarioPorEmail: db.prepare('SELECT * FROM usuarios WHERE email = ?'),
  novoUsuario: db.prepare('INSERT INTO usuarios (nome, tel, email, senha_hash) VALUES (?, ?, ?, ?)'),
  novaSessao: db.prepare('INSERT INTO sessoes (token_hash, usuario_id, expira_em) VALUES (?, ?, ?)'),
  sessao: db.prepare(`SELECT u.id, u.nome, u.email FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id
                      WHERE s.token_hash = ? AND s.expira_em > ?`),
  apagaSessao: db.prepare('DELETE FROM sessoes WHERE token_hash = ?'),
  limpaSessoes: db.prepare('DELETE FROM sessoes WHERE expira_em <= ?'),
  ocupados: db.prepare('SELECT hora FROM agendamentos WHERE data = ?'),
  novoAgendamento: db.prepare('INSERT INTO agendamentos (usuario_id, data, hora, servicos, total, pagamento) VALUES (?, ?, ?, ?, ?, ?)'),
  meusAgendamentos: db.prepare('SELECT id, data, hora, servicos, total, pagamento FROM agendamentos WHERE usuario_id = ? ORDER BY data, hora'),
  apagaAgendamento: db.prepare('DELETE FROM agendamentos WHERE id = ? AND usuario_id = ?'),
};
setInterval(() => q.limpaSessoes.run(Date.now()), 60 * 60 * 1000).unref();

// ====== Utilidades ======
const sha256 = t => crypto.createHash('sha256').update(t).digest('hex');
const agoraBR = () => {
  const d = new Date();
  return {
    data: d.toLocaleDateString('sv-SE', { timeZone: FUSO }),
    hora: d.toLocaleTimeString('sv-SE', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' }),
  };
};
function dataValida(data) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const d = new Date(data + 'T12:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === data;
}
function lerCookie(req, nome) {
  const par = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(nome + '='));
  return par ? decodeURIComponent(par.slice(nome.length + 1)) : null;
}
function iniciarSessao(req, res, usuarioId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expira = Date.now() + SESSAO_DIAS * 86400 * 1000;
  q.novaSessao.run(sha256(token), usuarioId, expira);
  const partes = [`sid=${token}`, 'HttpOnly', 'SameSite=Lax', 'Path=/', `Max-Age=${SESSAO_DIAS * 86400}`];
  if (req.secure) partes.push('Secure');
  res.setHeader('Set-Cookie', partes.join('; '));
}

// limite simples de tentativas por IP (login e cadastro)
const tentativas = new Map();
function limitar(req, res, next) {
  const ip = req.ip, agora = Date.now();
  const t = tentativas.get(ip);
  if (!t || t.ate < agora) { tentativas.set(ip, { n: 1, ate: agora + 15 * 60 * 1000 }); return next(); }
  if (++t.n > 15) return res.status(429).json({ erro: 'Muitas tentativas. Tente de novo em alguns minutos.' });
  next();
}

// ====== App ======
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '10kb' }));

app.use((req, res, next) => {
  const token = lerCookie(req, 'sid');
  req.usuario = token ? q.sessao.get(sha256(token), Date.now()) || null : null;
  next();
});
const exigeLogin = (req, res, next) =>
  req.usuario ? next() : res.status(401).json({ erro: 'Faça login para continuar.' });

app.get('/api/config', (req, res) => res.json({ servicos: SERVICOS, horarios: HORARIOS, pagamentos: PAGAMENTOS }));

app.post('/api/cadastro', limitar, (req, res) => {
  const nome = String(req.body.nome || '').trim();
  const tel = String(req.body.tel || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const senha = String(req.body.senha || '');
  if (nome.length < 2 || nome.length > 80) return res.status(400).json({ erro: 'Informe seu nome.' });
  if (tel.replace(/\D/g, '').length < 10) return res.status(400).json({ erro: 'Informe um telefone com DDD.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ erro: 'E-mail inválido.' });
  if (senha.length < 6 || senha.length > 100) return res.status(400).json({ erro: 'A senha precisa ter pelo menos 6 caracteres.' });
  if (q.usuarioPorEmail.get(email)) return res.status(409).json({ erro: 'Esse e-mail já está cadastrado.' });

  const id = q.novoUsuario.run(nome, tel, email, bcrypt.hashSync(senha, 10)).lastInsertRowid;
  iniciarSessao(req, res, id);
  res.status(201).json({ usuario: { nome, email } });
});

app.post('/api/login', limitar, (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const u = q.usuarioPorEmail.get(email);
  if (!u || !bcrypt.compareSync(String(req.body.senha || ''), u.senha_hash))
    return res.status(401).json({ erro: 'E-mail ou senha incorretos.' });
  iniciarSessao(req, res, u.id);
  res.json({ usuario: { nome: u.nome, email: u.email } });
});

app.post('/api/logout', (req, res) => {
  const token = lerCookie(req, 'sid');
  if (token) q.apagaSessao.run(sha256(token));
  res.setHeader('Set-Cookie', 'sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
  res.json({ ok: true });
});

app.get('/api/eu', (req, res) => res.json({ usuario: req.usuario ? { nome: req.usuario.nome, email: req.usuario.email } : null }));

app.get('/api/horarios', (req, res) => {
  const data = String(req.query.data || '');
  if (!dataValida(data)) return res.status(400).json({ erro: 'Data inválida.' });
  res.json({ ocupados: q.ocupados.all(data).map(r => r.hora) });
});

app.get('/api/agendamentos', exigeLogin, (req, res) => {
  const lista = q.meusAgendamentos.all(req.usuario.id).map(a => ({ ...a, servicos: JSON.parse(a.servicos) }));
  res.json({ agendamentos: lista });
});

app.post('/api/agendamentos', exigeLogin, (req, res) => {
  const { data, hora, pagamento } = req.body;
  const ids = Array.isArray(req.body.servicos) ? [...new Set(req.body.servicos)] : [];
  const itens = SERVICOS.filter(s => ids.includes(s.id));

  if (!itens.length || itens.length !== ids.length) return res.status(400).json({ erro: 'Escolha ao menos um serviço válido.' });
  if (!PAGAMENTOS.includes(pagamento)) return res.status(400).json({ erro: 'Forma de pagamento inválida.' });
  if (!dataValida(String(data)) || !HORARIOS.includes(hora)) return res.status(400).json({ erro: 'Data ou horário inválido.' });
  if (new Date(data + 'T12:00:00Z').getUTCDay() === 0) return res.status(400).json({ erro: 'A barbearia não abre aos domingos.' });

  const agora = agoraBR();
  if (data < agora.data || (data === agora.data && hora <= agora.hora))
    return res.status(400).json({ erro: 'Esse horário já passou.' });

  const total = itens.reduce((t, s) => t + s.preco, 0);
  try {
    const id = q.novoAgendamento.run(req.usuario.id, data, hora, JSON.stringify(itens.map(s => s.nome)), total, pagamento).lastInsertRowid;
    res.status(201).json({ id });
  } catch (e) {
    if (String(e.code).startsWith('SQLITE_CONSTRAINT')) return res.status(409).json({ erro: 'Esse horário acabou de ser ocupado. Escolha outro.' });
    throw e;
  }
});

app.delete('/api/agendamentos/:id', exigeLogin, (req, res) => {
  const r = q.apagaAgendamento.run(Number(req.params.id), req.usuario.id);
  if (!r.changes) return res.status(404).json({ erro: 'Agendamento não encontrado.' });
  res.json({ ok: true });
});

app.use(express.static(path.join(__dirname, 'public')));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ erro: err.status === 400 ? 'Requisição inválida.' : 'Erro interno. Tente novamente.' });
});

app.listen(PORT, () => console.log(`Barbearia no ar: http://localhost:${PORT}`));
