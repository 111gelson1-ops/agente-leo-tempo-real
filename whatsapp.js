// WhatsApp do Léo (Baileys, mesmo caminho dos outros agentes da Olivia).
// Um número só, o do Léo. Áudio entra, áudio sai — conversa de gente.
const fs = require('fs');
const path = require('path');
const { dados, salvar, conversaDe, registrar, DATA_DIR } = require('./store');
const { responder } = require('./leo');
const ia = require('./ia');

const PASTA_AUTH = path.join(DATA_DIR, 'baileys-auth-leo');
let sock = null;
let estado = { status: 'desconectado', qr: '', codigoPareamento: '', numero: '', nome: '', erro: '' };
const idsDoLeo = new Set(); // mensagens que o próprio Léo enviou (não pausar por elas)
let reconectando = null;

const loggerSilencioso = { level: 'silent', child: () => loggerSilencioso, trace() {}, debug() {}, info() {}, warn() {}, error() {}, fatal() {} };

async function conectar() {
  if (sock) return estado;
  estado = { ...estado, status: 'conectando', erro: '' };
  const baileys = await import('@whiskeysockets/baileys');
  const QRCode = require('qrcode');
  const { state, saveCreds } = await baileys.useMultiFileAuthState(PASTA_AUTH);
  let version;
  try { version = (await baileys.fetchLatestBaileysVersion()).version; } catch {}
  sock = baileys.makeWASocket({
    auth: state, version, logger: loggerSilencioso,
    browser: baileys.Browsers.ubuntu('Chrome'),
    syncFullHistory: false, markOnlineOnConnect: true, generateHighQualityLinkPreview: false,
  });
  const meuSock = sock;
  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', async (u) => {
    if (meuSock !== sock) return;
    if (u.qr) {
      estado.status = 'aguardando_qr'; estado.codigoPareamento = '';
      try { estado.qr = await QRCode.toDataURL(u.qr, { width: 360, margin: 2 }); } catch { estado.qr = ''; }
      console.log('[leo-whatsapp] aguardando QR Code no painel');
    }
    if (u.connection === 'open') {
      estado = { status: 'conectado', qr: '', codigoPareamento: '', erro: '',
        numero: (sock.user?.id || '').split(':')[0].split('@')[0], nome: sock.user?.name || '' };
      console.log('[leo-whatsapp] conectado:', estado.numero);
    }
    if (u.connection === 'close') {
      const codigo = u.lastDisconnect?.error?.output?.statusCode;
      sock = null; estado.qr = ''; estado.codigoPareamento = '';
      if (codigo === baileys.DisconnectReason.loggedOut) {
        estado.status = 'desconectado'; estado.numero = '';
        try { fs.rmSync(PASTA_AUTH, { recursive: true, force: true }); } catch {}
        console.log('[leo-whatsapp] sessão encerrada no celular; parear de novo pelo painel');
        return;
      }
      estado.status = 'conectando';
      clearTimeout(reconectando);
      reconectando = setTimeout(() => conectar().catch(e => console.error('[leo-whatsapp]', e.message)), 3000);
    }
  });
  sock.ev.on('messages.upsert', ({ messages, type }) => {
    if (meuSock !== sock || type !== 'notify') return; // histórico sincronizado não conta
    for (const m of messages) tratar(m, baileys).catch(e => console.warn('[leo-whatsapp] tratar:', e.message));
  });
  return estado;
}

async function parear(telefone) {
  if (!sock) await conectar();
  for (let i = 0; i < 20 && estado.status !== 'aguardando_qr' && estado.status !== 'conectado'; i++)
    await new Promise(r => setTimeout(r, 500));
  if (estado.status === 'conectado') return estado;
  const digitos = String(telefone || '').replace(/\D/g, '');
  const completo = digitos.startsWith('55') ? digitos : '55' + digitos;
  estado.codigoPareamento = await sock.requestPairingCode(completo);
  estado.status = 'aguardando_pareamento';
  return estado;
}

async function desconectar(apagarSessao) {
  clearTimeout(reconectando);
  try { if (apagarSessao && sock) await sock.logout(); else sock?.end?.(); } catch {}
  sock = null;
  if (apagarSessao) try { fs.rmSync(PASTA_AUTH, { recursive: true, force: true }); } catch {}
  estado = { status: 'desconectado', qr: '', codigoPareamento: '', numero: '', nome: '', erro: '' };
  return estado;
}

function textoDaMensagem(m) {
  const c = m.message || {};
  return c.conversation || c.extendedTextMessage?.text || c.imageMessage?.caption || '';
}

async function tratar(m, baileys) {
  const jid = m.key?.remoteJid || '';
  if (!jid || jid.endsWith('@g.us') || jid === 'status@broadcast') return; // só conversa privada
  const conversa = conversaDe(jid, m.pushName || '');

  if (m.key.fromMe) {
    // Humano respondeu pelo celular: Léo se cala um pouco nessa conversa.
    if (!idsDoLeo.has(m.key.id)) {
      conversa.pausadoAte = Date.now() + (dados.config.pausaMinutos || 15) * 60000;
      salvar();
    }
    return;
  }
  if (!dados.config.ligado) return;
  if (conversa.pausadoAte > Date.now()) return;

  let texto = textoDaMensagem(m);
  const audio = m.message?.audioMessage;
  if (!texto && audio) {
    try {
      const buffer = await baileys.downloadMediaMessage(m, 'buffer', {});
      texto = await ia.transcreverAudio(buffer, audio.mimetype) || '';
    } catch (e) { console.warn('[leo-whatsapp] áudio:', e.message); }
    if (!texto) texto = '(mandei um áudio)';
  }
  if (!texto.trim()) return;

  registrar(jid, 'eu', texto);
  try { await sock.sendPresenceUpdate('composing', jid); } catch {}
  const resultado = await responder(conversa, texto,
    (msg, conv) => ia.gerarResposta(msg, conv, dados.config.instrucoesExtras));
  registrar(jid, 'leo', resultado.resposta);
  salvar();

  // Responde em áudio, como gente. Se a voz falhar, manda texto (nunca fica mudo).
  let enviouAudio = false;
  try {
    const wav = await ia.gerarVoz(resultado.resposta, dados.config.voz);
    if (wav) {
      const envio = await sock.sendMessage(jid, { audio: wav, mimetype: 'audio/wav', ptt: true });
      if (envio?.key?.id) idsDoLeo.add(envio.key.id);
      enviouAudio = true;
    }
  } catch (e) { console.warn('[leo-whatsapp] voz falhou, vai texto:', e.message); }
  if (!enviouAudio) {
    const envio = await sock.sendMessage(jid, { text: resultado.resposta });
    if (envio?.key?.id) idsDoLeo.add(envio.key.id);
  } else if (resultado.frase) {
    // Apoio escrito só da frase ensinada, pra pessoa ver como escreve.
    const envio = await sock.sendMessage(jid, { text: `✍️ ${resultado.frase} — ${resultado.traducao}` });
    if (envio?.key?.id) idsDoLeo.add(envio.key.id);
  }
  try { await sock.sendPresenceUpdate('paused', jid); } catch {}
}

module.exports = { conectar, parear, desconectar, estadoAtual: () => estado };
