// Léo em tempo real, tipo Jarvis: conversa de voz ao vivo, pode interromper.
// Navegador <-> este servidor <-> Gemini Live API (a chave nunca vai pro navegador).
const WebSocket = require('ws');
const { promptDoLeo } = require('./leo');

const CHAVE = process.env.GEMINI_API_KEY || '';
const MODELO_LIVE = process.env.GEMINI_LIVE_MODEL || 'gemini-live-2.5-flash-native-audio';
const VOZ = process.env.LEO_VOZ || 'Puck';

function mensagemSetup(idiomaNome, instrucoesExtras) {
  return {
    setup: {
      model: `models/${MODELO_LIVE}`,
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOZ } } },
      },
      systemInstruction: { parts: [{ text:
        promptDoLeo(idiomaNome || 'inglês', 'iniciante', instrucoesExtras) +
        '\nVocê está numa conversa de voz AO VIVO, em tempo real, como um assistente presente na sala. Fale curto, natural, reaja na hora, aceite ser interrompido sem se ofender e continue de onde parou. Nada de JSON nesta conversa: só fale.' }] },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
    },
  };
}

function ligarTempoReal(servidorHttp, { autorizado, instrucoesExtras }) {
  const wss = new WebSocket.Server({ noServer: true });
  servidorHttp.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname !== '/ws/tempo-real') return;
    if (!autorizado(req)) { socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n'); socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, (cliente) => wss.emit('connection', cliente, req));
  });

  wss.on('connection', (cliente) => {
    if (!CHAVE) {
      cliente.send(JSON.stringify({ tipo: 'erro', mensagem: 'Falta a chave de IA no servidor (GEMINI_API_KEY na Railway) para o Léo conversar em tempo real.' }));
      cliente.close();
      return;
    }
    const gemini = new WebSocket(
      `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${CHAVE}`);
    let pronto = false;
    const fila = [];

    gemini.on('open', () => gemini.send(JSON.stringify(mensagemSetup('inglês', instrucoesExtras()))));
    gemini.on('message', (dados) => {
      let msg;
      try { msg = JSON.parse(dados.toString()); } catch { return; }
      if (msg.setupComplete) {
        pronto = true;
        cliente.send(JSON.stringify({ tipo: 'pronto' }));
        // Léo puxa assunto, como gente que acabou de chegar.
        gemini.send(JSON.stringify({ clientContent: { turns: [{ role: 'user', parts: [{ text: '(A Olivia acabou de abrir a conversa. Cumprimente ela pelo nome, rapidinho, e pergunte como foi o dia dela.)' }] }], turnComplete: true } }));
        for (const item of fila) gemini.send(item);
        fila.length = 0;
        return;
      }
      if (cliente.readyState === WebSocket.OPEN) cliente.send(JSON.stringify({ tipo: 'gemini', dados: msg }));
    });
    gemini.on('error', (e) => {
      console.error('[leo-tempo-real]', e.message);
      if (cliente.readyState === WebSocket.OPEN)
        cliente.send(JSON.stringify({ tipo: 'erro', mensagem: 'A conexão de voz caiu. Toca em conversar de novo.' }));
    });
    gemini.on('close', () => { if (cliente.readyState === WebSocket.OPEN) cliente.close(); });

    cliente.on('message', (dados) => {
      // Só repassa áudio/texto da conversa; nada de setup vindo do navegador.
      let msg;
      try { msg = JSON.parse(dados.toString()); } catch { return; }
      if (!msg.realtimeInput && !msg.clientContent) return;
      const texto = JSON.stringify(msg);
      if (pronto && gemini.readyState === WebSocket.OPEN) gemini.send(texto);
      else fila.push(texto);
    });
    cliente.on('close', () => { try { gemini.close(); } catch {} });
  });
  return wss;
}

module.exports = { ligarTempoReal, mensagemSetup };
