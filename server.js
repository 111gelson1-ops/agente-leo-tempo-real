// Léo — agente tutor de idiomas que ensina conversando, como gente.
// Chat web em /, painel em /admin (conectar WhatsApp, ligar/desligar, conversas).
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { IDIOMAS, responder } = require('./leo');
const { dados, salvar, conversaDe } = require('./store');
const ia = require('./ia');
const whatsapp = require('./whatsapp');
const { ligarTempoReal } = require('./tempo-real');

const PORT = process.env.PORT || 3000;
const ADMIN_SENHA = process.env.ADMIN_SENHA || '';
const sessoesAdmin = new Set();
// Trabalhos do Léo em segundo plano no servidor (arte, vídeo, legenda):
// ela manda criar, pode fechar o painel, e o resultado fica esperando aqui.
const trabalhos = [];
function novoTrabalho(tipo, descricao, executar) {
  const trabalho = { id: crypto.randomBytes(6).toString('hex'), tipo, descricao,
    estado: 'criando', criadoEm: new Date().toISOString(), resultado: null, erro: null };
  trabalhos.unshift(trabalho);
  if (trabalhos.length > 20) trabalhos.length = 20;
  executar()
    .then(resultado => { trabalho.estado = 'pronto'; trabalho.resultado = resultado; })
    .catch(e => { trabalho.estado = 'erro'; trabalho.erro = e.message; console.error('[leo-trabalho]', tipo, e.message); });
  return trabalho;
}

const TIPOS = { '.html': 'text/html; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' };

function lerCorpo(req) {
  return new Promise((resolve, reject) => {
    let corpo = '';
    req.on('data', c => { corpo += c; if (corpo.length > 50000) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(corpo || '{}')); } catch { reject(new Error('json')); } });
    req.on('error', reject);
  });
}
function ehAdmin(req) {
  const cookie = req.headers.cookie || '';
  const token = cookie.split(';').map(s => s.trim()).find(s => s.startsWith('leo_admin='))?.slice(10);
  return token && sessoesAdmin.has(token);
}

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const json = (codigo, obj, extra = {}) => {
    res.writeHead(codigo, { 'Content-Type': 'application/json; charset=utf-8', ...extra });
    res.end(JSON.stringify(obj));
  };
  try {
    if (url.pathname === '/api/health')
      return json(200, { ok: true, agente: 'leo-tutor', ia: ia.temIA(), whatsapp: whatsapp.estadoAtual().status, ligado: dados.config.ligado });

    if (url.pathname === '/api/chat' && req.method === 'POST') {
      const { mensagem, historico, idioma, nivel } = await lerCorpo(req);
      if (!mensagem?.trim()) return json(400, { erro: 'mensagem vazia' });
      const conversa = { idioma: IDIOMAS[idioma] ? idioma : 'ingles', nivel: nivel || 'iniciante',
        aguardandoIdioma: false, historico: historico || [], frases: [], nome: '' };
      const r = await responder(conversa, String(mensagem).slice(0, 1000),
        (msg, conv) => ia.gerarResposta(msg, conv, dados.config.instrucoesExtras));
      return json(200, r);
    }

    // ---------- Painel ----------
    if (url.pathname === '/api/admin/login' && req.method === 'POST') {
      const { senha } = await lerCorpo(req);
      if (!ADMIN_SENHA) return json(503, { erro: 'Defina ADMIN_SENHA na Railway para abrir o painel.' });
      if (senha !== ADMIN_SENHA) return json(401, { erro: 'Senha errada.' });
      const token = crypto.randomBytes(24).toString('hex');
      sessoesAdmin.add(token);
      return json(200, { ok: true }, { 'Set-Cookie': `leo_admin=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=86400` });
    }
    if (url.pathname.startsWith('/api/admin/')) {
      if (!ehAdmin(req)) return json(401, { erro: 'Entre no painel primeiro.' });
      if (url.pathname === '/api/admin/status') {
        return json(200, {
          whatsapp: whatsapp.estadoAtual(), config: dados.config, ia: ia.temIA(),
          conversas: Object.values(dados.conversas)
            .sort((a, b) => String(b.ultimaEm || '').localeCompare(String(a.ultimaEm || '')))
            .slice(0, 50)
            .map(c => ({ jid: c.jid, nome: c.nome, idioma: c.idioma, frases: c.frases.length,
              pausado: c.pausadoAte > Date.now(), ultimaEm: c.ultimaEm,
              ultimas: c.historico.slice(-4) })),
        });
      }
      if (url.pathname === '/api/admin/conectar' && req.method === 'POST')
        return json(200, await whatsapp.conectar());
      if (url.pathname === '/api/admin/parear' && req.method === 'POST') {
        const { telefone } = await lerCorpo(req);
        return json(200, await whatsapp.parear(telefone));
      }
      if (url.pathname === '/api/admin/desconectar' && req.method === 'POST') {
        const { apagarSessao } = await lerCorpo(req);
        return json(200, await whatsapp.desconectar(!!apagarSessao));
      }
      if (url.pathname === '/api/admin/config' && req.method === 'POST') {
        const novo = await lerCorpo(req);
        if (typeof novo.ligado === 'boolean') dados.config.ligado = novo.ligado;
        if (IDIOMAS[novo.idiomaPadrao]) dados.config.idiomaPadrao = novo.idiomaPadrao;
        if (typeof novo.instrucoesExtras === 'string') dados.config.instrucoesExtras = novo.instrucoesExtras.slice(0, 2000);
        if (typeof novo.voz === 'string' && novo.voz.trim()) dados.config.voz = novo.voz.trim();
        salvar();
        return json(200, { ok: true, config: dados.config });
      }
      if (url.pathname === '/api/admin/criar' && req.method === 'POST') {
        const { tipo, descricao } = await lerCorpo(req);
        if (!descricao?.trim()) return json(400, { erro: 'Descreve o que o Léo deve criar.' });
        if (!ia.temIA()) return json(503, { erro: 'Sem chave de IA no servidor.' });
        const texto = String(descricao).slice(0, 1500);
        let trabalho;
        if (tipo === 'video') trabalho = novoTrabalho('video', texto, async () => ({
          video: await ia.gerarVideo(texto), legenda: await ia.gerarLegenda(texto).catch(() => null) }));
        else if (tipo === 'legenda') trabalho = novoTrabalho('legenda', texto, async () => ({
          legenda: await ia.gerarLegenda(texto) }));
        else trabalho = novoTrabalho('arte', texto, async () => ({
          arte: await ia.gerarArte(texto), legenda: await ia.gerarLegenda(texto).catch(() => null) }));
        return json(200, { ok: true, id: trabalho.id });
      }
      if (url.pathname === '/api/admin/trabalhos') {
        return json(200, { trabalhos: trabalhos.map(t => ({
          id: t.id, tipo: t.tipo, descricao: t.descricao, estado: t.estado,
          criadoEm: t.criadoEm, erro: t.erro,
          legenda: t.resultado?.legenda || null,
          arte: t.resultado?.arte ? `data:${t.resultado.arte.mime};base64,${t.resultado.arte.base64}` : null,
          video: t.resultado?.video ? `data:${t.resultado.video.mime};base64,${t.resultado.video.base64}` : null,
        })) });
      }
      if (url.pathname === '/api/admin/despausar' && req.method === 'POST') {
        const { jid } = await lerCorpo(req);
        conversaDe(jid).pausadoAte = 0; salvar();
        return json(200, { ok: true });
      }
      return json(404, { erro: 'não encontrado' });
    }

    const arquivo = url.pathname === '/' ? 'index.html'
      : url.pathname === '/admin' ? 'admin.html'
      : url.pathname === '/tempo-real' ? 'tempo-real.html' : url.pathname.slice(1);
    const caminho = path.join(__dirname, 'public', arquivo);
    if (!caminho.startsWith(path.join(__dirname, 'public')) || !fs.existsSync(caminho)) {
      res.writeHead(404); return res.end('não encontrado');
    }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(caminho)] || 'application/octet-stream' });
    fs.createReadStream(caminho).pipe(res);
  } catch (e) {
    console.error(e);
    json(500, { erro: e.message });
  }
});

ligarTempoReal(servidor, { autorizado: ehAdmin, instrucoesExtras: () => dados.config.instrucoesExtras });

if (require.main === module) {
  servidor.listen(PORT, () => console.log(`Léo no ar na porta ${PORT} (IA ${ia.temIA() ? 'ligada' : 'modo teste'})`));
  // Se já havia número conectado antes do restart, religa sozinho.
  if (fs.existsSync(path.join(process.env.DATA_DIR || (fs.existsSync('/data') ? '/data' : path.join(__dirname, 'data')), 'baileys-auth-leo', 'creds.json'))) {
    whatsapp.conectar().catch(e => console.error('[leo-whatsapp] reconectar:', e.message));
  }
}
module.exports = servidor;
