// Guarda config e conversas em JSON (volume /data na Railway, ./data local).
const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR || (fs.existsSync('/data') ? '/data' : path.join(__dirname, 'data'));
const ARQUIVO = path.join(DATA_DIR, 'leo-dados.json');

let dados = {
  config: { ligado: false, idiomaPadrao: 'ingles', instrucoesExtras: '', pausaMinutos: 15 },
  conversas: {},
};
try {
  if (fs.existsSync(ARQUIVO)) dados = { ...dados, ...JSON.parse(fs.readFileSync(ARQUIVO, 'utf8')) };
} catch (e) { console.error('Não consegui ler os dados salvos:', e.message); }

let timer = null;
function salvar() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(ARQUIVO, JSON.stringify(dados, null, 2));
    } catch (e) { console.error('Não consegui salvar:', e.message); }
  }, 300);
}

function conversaDe(jid, nome) {
  if (!dados.conversas[jid]) {
    dados.conversas[jid] = {
      jid, nome: nome || '', idioma: dados.config.idiomaPadrao, nivel: 'iniciante',
      aguardandoIdioma: false, historico: [], frases: [], pausadoAte: 0, ultimaEm: null,
    };
  }
  const c = dados.conversas[jid];
  if (nome && !c.nome) c.nome = nome;
  return c;
}

function registrar(jid, de, texto) {
  const c = conversaDe(jid);
  c.historico.push({ de, texto: String(texto).slice(0, 1000), em: new Date().toISOString() });
  c.historico = c.historico.slice(-40);
  c.ultimaEm = new Date().toISOString();
  salvar();
}

module.exports = { dados, salvar, conversaDe, registrar, DATA_DIR };
