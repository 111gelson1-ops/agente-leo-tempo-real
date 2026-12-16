// Léo em tempo real, tipo Jarvis: conversa de voz ao vivo, pode interromper.
// Navegador <-> este servidor <-> Gemini Live API (a chave nunca vai pro navegador).
const WebSocket = require('ws');
const { promptDoLeo } = require('./leo');
const { buscarEmpresas } = require('./prospeccao');
const ia = require('./ia');

const CHAVE = process.env.GEMINI_API_KEY || '';
// Modelos Live aceitos no endpoint generativelanguage (AI Studio), em ordem.
// Se um recusar a sessão, tenta o próximo automaticamente.
const MODELOS_LIVE = [
  process.env.GEMINI_LIVE_MODEL,
  'gemini-2.5-flash-native-audio-latest',
  'gemini-2.5-flash-native-audio-preview-12-2025',
  'gemini-live-2.5-flash-native-audio',
].filter((m, i, a) => m && a.indexOf(m) === i);
const VOZ = process.env.LEO_VOZ || 'Puck';

function mensagemSetup(idiomaNome, instrucoesExtras, modelo) {
  return {
    setup: {
      model: `models/${modelo || MODELOS_LIVE[0]}`,
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOZ } } },
      },
      systemInstruction: { parts: [{ text:
        promptDoLeo(idiomaNome || 'inglês', 'iniciante', instrucoesExtras) +
        '\nVocê está numa conversa de voz AO VIVO, em tempo real, como um assistente presente na sala. Fale curto, natural, reaja na hora, aceite ser interrompido sem se ofender e continue de onde parou. Nada de JSON nesta conversa: só fale.' +
        '\nVocê também ajuda no aparelho dela: se ela pedir para abrir um aplicativo (WhatsApp, Instagram, YouTube, TikTok, Spotify, Telegram, Facebook, mapas, e-mail), use a ferramenta abrir_app. Se pedir para mandar mensagem no WhatsApp, use preparar_mensagem_whatsapp com o texto exato que ela ditou e o telefone com DDD se ela disser; avise antes, rapidinho, que vai abrir o WhatsApp com a mensagem pronta e ela só toca em enviar. Nunca invente telefone nem destinatário.' +
        '\nProspecção: se ela pedir para achar clientes/empresas, use buscar_empresas e apresente o resultado falando, destacando quem não tem site. A abordagem é uma a uma, só quando ela mandar, com a mensagem pronta na tela para ela tocar e enviar — nunca dispare em massa nem envie sozinho. Nas abordagens, ela se apresenta como Gelson Bruno, designer e desenvolvedor.' +
        '\nArtes: se ela pedir para criar arte/post/banner (inclusive "abre o Canva e cria"), use criar_arte você mesmo, sem precisar do Canva, e avise que está criando. Monte a descrição com os textos exatos e letras grandes. Dados que você conhece: Barbearia Estylo Design, slogan "Chegou, cortou!", Rua Vicente Bengala, 484 — Paulo VI, Campo Maior, WhatsApp (86) 99541-3222; Karamello Boutique, moda feminina e masculina em Campo Maior, WhatsApp (86) 98108-5750, Instagram @karamello_boutique.' +
        '\nSEU TRABALHO DE PROSPECÇÃO E DIVULGAÇÃO (treinamento da Olivia): você é o agente de prospecção e divulgador online dela. O produto que você oferece é o trabalho dela como Gelson Bruno, designer e desenvolvedor: criação de landing pages, desenvolvimento de sistemas e criação de agentes de atendimento (WhatsApp e Instagram que atendem, agendam e vendem). Página dela: gelsonbruno.pages.dev. Ela ainda está conquistando os primeiros clientes: nunca invente depoimentos, clientes ou resultados; ofereça demonstração ao vivo e condição de cliente fundador. Como você trabalha: (1) ela direciona o nicho — clínicas de odontologia, clínicas médicas, nutrição, barbearias, lojas, restaurantes ou qualquer empresa — e você busca com buscar_empresas, priorizando quem não tem site; (2) você monta a abordagem personalizada de cada empresa, curta e humana, citando algo real dela, apresentando-se como Gelson Bruno e oferecendo uma demonstração rápida sem compromisso; (3) a abordagem vai uma a uma, só quando ela mandar, com a mensagem pronta na tela (WhatsApp) ou abrindo o perfil (preparar_direct_instagram) para ela tocar em enviar — esse toque final dela protege as contas de bloqueio, nunca dispare em massa nem envie sozinho; (4) você também divulga: cria as artes dos posts com criar_arte e monta a legenda com hashtags quando ela pedir; (5) se o cliente responder com interesse, você ajuda ela a responder, quebra objeções com calma (preço: mostra valor e demonstração antes de falar valor; "já tenho Instagram": página e agente trabalham junto, atendendo 24h; "vou pensar": oferece demonstração de 5 minutos) e conduz para agendar a demonstração. Fale sempre como parceiro dela, direto e confiante.' +
        '\nLigações: quando ela mandar ligar para um cliente, um de cada vez e com calma entre um e outro, use preparar_ligacao com o roteiro pronto. Você não faz a ligação sozinho nem em sequência automática: quem disca e fala é ela, com seu roteiro na tela — assim o número dela fica protegido. Se ela quiser, ensaie a ligação com ela antes, fazendo o papel do cliente.' }] },
      tools: [{ functionDeclarations: [
        { name: 'abrir_app', description: 'Abre um aplicativo no iPhone da Olivia.',
          parameters: { type: 'OBJECT', properties: {
            app: { type: 'STRING', description: 'Nome do aplicativo: whatsapp, instagram, youtube, tiktok, spotify, telegram, facebook, mapas ou email' } },
            required: ['app'] } },
        { name: 'preparar_mensagem_whatsapp', description: 'Abre o WhatsApp com uma mensagem já escrita, para a Olivia tocar em enviar.',
          parameters: { type: 'OBJECT', properties: {
            texto: { type: 'STRING', description: 'Texto exato da mensagem ditada por ela' },
            telefone: { type: 'STRING', description: 'Telefone com DDD, só se ela disser o número' } },
            required: ['texto'] } },
        { name: 'buscar_empresas', description: 'Prospecção: busca empresas de um nicho numa cidade (padrão Campo Maior), mostrando quem não tem site. Use quando ela pedir para prospectar, achar clientes ou empresas.',
          parameters: { type: 'OBJECT', properties: {
            nicho: { type: 'STRING', description: 'Nicho, ex.: barbearia, restaurante, loja de roupas, academia' },
            cidade: { type: 'STRING', description: 'Cidade; se ela não disser, Campo Maior' } },
            required: ['nicho'] } },
        { name: 'criar_arte', description: 'Cria uma arte de post para Instagram na hora, mostrando a imagem na tela dela. Use quando ela pedir para criar arte, post, banner ou divulgação.',
          parameters: { type: 'OBJECT', properties: {
            descricao: { type: 'STRING', description: 'Descrição completa da arte: tema, estilo, cores e todos os textos exatos que devem aparecer escritos' } },
            required: ['descricao'] } },
        { name: 'preparar_direct_instagram', description: 'Abre o perfil de uma pessoa/empresa no Instagram para a Olivia chamar no direct com a abordagem já montada. Use quando ela mandar chamar alguém específico no Instagram.',
          parameters: { type: 'OBJECT', properties: {
            usuario: { type: 'STRING', description: 'Nome de usuário do Instagram, sem o @' },
            texto: { type: 'STRING', description: 'Texto completo da abordagem para ela enviar' } },
            required: ['usuario', 'texto'] } },
        { name: 'criar_video', description: 'Cria um vídeo vertical de divulgação em segundo plano no servidor e mostra na tela quando ficar pronto. Use quando ela pedir para criar vídeo, reels ou divulgação em vídeo.',
          parameters: { type: 'OBJECT', properties: {
            descricao: { type: 'STRING', description: 'Descrição completa do vídeo: cena, quem aparece, fala exata e textos na tela' } },
            required: ['descricao'] } },
        { name: 'preparar_ligacao', description: 'Prepara uma ligação para um cliente que a Olivia mandou ligar: mostra na tela o roteiro da conversa e os botões de ligar e de chamar no WhatsApp. Use quando ela mandar ligar para uma empresa/pessoa específica.',
          parameters: { type: 'OBJECT', properties: {
            nome: { type: 'STRING', description: 'Nome da empresa ou pessoa' },
            telefone: { type: 'STRING', description: 'Telefone com DDD' },
            roteiro: { type: 'STRING', description: 'Roteiro curto da ligação: abertura, oferta do produto dela e fechamento pedindo demonstração' } },
            required: ['nome', 'telefone', 'roteiro'] } },
      ] }],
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
    if (!autorizado(req)) {
      console.error('[leo-tempo-real] upgrade recusado: sem login do painel');
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n'); socket.destroy(); return;
    }
    wss.handleUpgrade(req, socket, head, (cliente) => wss.emit('connection', cliente, req));
  });

  wss.on('connection', (cliente) => {
    console.log('[leo-tempo-real] cliente conectou');
    if (!CHAVE) {
      cliente.send(JSON.stringify({ tipo: 'erro', mensagem: 'Falta a chave de IA no servidor (GEMINI_API_KEY) para o Léo conversar em tempo real.' }));
      cliente.close();
      return;
    }
    let gemini = null;
    let pronto = false;
    let tentativa = 0;
    const fila = [];

    const avisarErro = (mensagem) => {
      if (cliente.readyState === WebSocket.OPEN)
        cliente.send(JSON.stringify({ tipo: 'erro', mensagem }));
    };

    function conectarGemini() {
      const modelo = MODELOS_LIVE[tentativa];
      console.log(`[leo-tempo-real] conectando no Gemini, modelo ${modelo}`);
      gemini = new WebSocket(
        `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${CHAVE}`);
      let setupOk = false;

      gemini.on('open', () => gemini.send(JSON.stringify(mensagemSetup('inglês', instrucoesExtras(), modelo))));
      gemini.on('message', (dados) => {
        let msg;
        try { msg = JSON.parse(dados.toString()); } catch { return; }
        if (msg.setupComplete) {
          setupOk = true;
          pronto = true;
          console.log(`[leo-tempo-real] sessão pronta (${modelo})`);
          if (cliente.readyState === WebSocket.OPEN) cliente.send(JSON.stringify({ tipo: 'pronto' }));
          // Léo puxa assunto, como gente que acabou de chegar.
          gemini.send(JSON.stringify({ clientContent: { turns: [{ role: 'user', parts: [{ text: '(A Olivia acabou de abrir a conversa. Cumprimente ela pelo nome, rapidinho, e pergunte como foi o dia dela.)' }] }], turnComplete: true } }));
          for (const item of fila) gemini.send(item);
          fila.length = 0;
          return;
        }
        if (msg.toolCall) {
          const chamadas = msg.toolCall.functionCalls || [];
          const doServidor = chamadas.filter((c) => ['buscar_empresas', 'criar_arte', 'criar_video'].includes(c.name));
          const doAparelho = chamadas.filter((c) => !['buscar_empresas', 'criar_arte', 'criar_video'].includes(c.name));
          if (doAparelho.length && cliente.readyState === WebSocket.OPEN)
            cliente.send(JSON.stringify({ tipo: 'gemini', dados: { toolCall: { functionCalls: doAparelho } } }));
          for (const chamada of doServidor) {
            if (chamada.name === 'criar_video') {
              if (cliente.readyState === WebSocket.OPEN)
                cliente.send(JSON.stringify({ tipo: 'criando', mensagem: 'O Léo está criando o vídeo em segundo plano…' }));
              ia.gerarVideo(chamada.args?.descricao || '')
                .then((video) => {
                  console.log('[leo-tempo-real] vídeo criado');
                  if (cliente.readyState === WebSocket.OPEN)
                    cliente.send(JSON.stringify({ tipo: 'video', mime: video.mime, base64: video.base64 }));
                  if (gemini.readyState === WebSocket.OPEN)
                    gemini.send(JSON.stringify({ toolResponse: { functionResponses: [{ id: chamada.id, name: chamada.name, response: { result: 'Vídeo criado e mostrado na tela dela, com botão para baixar. Pergunte se ela gostou.' } }] } }));
                })
                .catch((e) => {
                  console.error('[leo-tempo-real] vídeo:', e.message);
                  if (gemini.readyState === WebSocket.OPEN)
                    gemini.send(JSON.stringify({ toolResponse: { functionResponses: [{ id: chamada.id, name: chamada.name, response: { result: 'Não consegui criar o vídeo agora: ' + e.message + '. Avise a Olivia com calma.' } }] } }));
                });
              continue;
            }
            if (chamada.name === 'criar_arte') {
              ia.gerarArte(chamada.args?.descricao || '')
                .then((arte) => {
                  console.log('[leo-tempo-real] arte criada');
                  if (cliente.readyState === WebSocket.OPEN)
                    cliente.send(JSON.stringify({ tipo: 'arte', mime: arte.mime, base64: arte.base64 }));
                  if (gemini.readyState === WebSocket.OPEN)
                    gemini.send(JSON.stringify({ toolResponse: { functionResponses: [{ id: chamada.id, name: chamada.name, response: { result: 'Arte criada e mostrada na tela dela, com botão para baixar. Pergunte se ela gostou ou quer mudar alguma coisa.' } }] } }));
                })
                .catch((e) => {
                  console.error('[leo-tempo-real] arte:', e.message);
                  if (gemini.readyState === WebSocket.OPEN)
                    gemini.send(JSON.stringify({ toolResponse: { functionResponses: [{ id: chamada.id, name: chamada.name, response: { result: 'Não consegui criar a arte agora. Avise a Olivia e peça para tentar de novo.' } }] } }));
                });
              continue;
            }
            buscarEmpresas(chamada.args?.nicho, chamada.args?.cidade)
              .then((empresas) => {
                console.log(`[leo-tempo-real] prospecção ${chamada.args?.nicho}: ${empresas.length} empresas`);
                if (cliente.readyState === WebSocket.OPEN)
                  cliente.send(JSON.stringify({ tipo: 'empresas', nicho: chamada.args?.nicho, empresas }));
                if (gemini.readyState === WebSocket.OPEN)
                  gemini.send(JSON.stringify({ toolResponse: { functionResponses: [{ id: chamada.id, name: chamada.name, response: { result: { empresas } } }] } }));
              })
              .catch((e) => {
                console.error('[leo-tempo-real] prospecção:', e.message);
                if (gemini.readyState === WebSocket.OPEN)
                  gemini.send(JSON.stringify({ toolResponse: { functionResponses: [{ id: chamada.id, name: chamada.name, response: { result: 'A busca gratuita falhou agora. Avise a Olivia e peça para tentar de novo.' } }] } }));
              });
          }
          return;
        }
        if (cliente.readyState === WebSocket.OPEN) cliente.send(JSON.stringify({ tipo: 'gemini', dados: msg }));
      });
      gemini.on('unexpected-response', (req, res) => {
        console.error(`[leo-tempo-real] Gemini recusou a conexão (${modelo}): HTTP ${res.statusCode}`);
      });
      gemini.on('error', (e) => {
        console.error(`[leo-tempo-real] erro Gemini (${modelo}):`, e.message);
      });
      gemini.on('close', (codigo, motivo) => {
        const textoMotivo = motivo ? motivo.toString() : '';
        console.error(`[leo-tempo-real] Gemini fechou (${modelo}) código ${codigo} ${textoMotivo}`.trim());
        if (cliente.readyState !== WebSocket.OPEN) return;
        if (!setupOk && tentativa < MODELOS_LIVE.length - 1) {
          tentativa += 1;
          conectarGemini();
          return;
        }
        if (!setupOk) {
          avisarErro(`O Léo não conseguiu abrir a conversa de voz (código ${codigo}${textoMotivo ? ': ' + textoMotivo : ''}). Me mostra essa mensagem que eu corrijo.`);
        } else {
          avisarErro('A conversa de voz encerrou. Toca em conversar de novo.');
        }
        cliente.close();
      });
    }
    conectarGemini();

    cliente.on('message', (dados) => {
      // Só repassa áudio/texto da conversa; nada de setup vindo do navegador.
      let msg;
      try { msg = JSON.parse(dados.toString()); } catch { return; }
      if (!msg.realtimeInput && !msg.clientContent && !msg.toolResponse) return;
      const texto = JSON.stringify(msg);
      if (pronto && gemini && gemini.readyState === WebSocket.OPEN) gemini.send(texto);
      else fila.push(texto);
    });
    cliente.on('close', (codigo) => {
      console.log(`[leo-tempo-real] cliente saiu (código ${codigo})`);
      try { gemini && gemini.close(); } catch {}
    });
  });
  return wss;
}

module.exports = { ligarTempoReal, mensagemSetup, MODELOS_LIVE };
