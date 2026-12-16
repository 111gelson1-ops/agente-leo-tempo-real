// IA do Léo via Gemini: conversa, transcrição de áudio e voz realista.
// A chave (GEMINI_API_KEY) fica só no servidor/Railway, nunca no chat/painel.
const { IDIOMAS, promptDoLeo } = require('./leo');

const CHAVE = process.env.GEMINI_API_KEY || '';
const MODELO = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
const MODELO_VOZ = process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts';
// Voz masculina amigável do Gemini, a mais perto da voz aprovada pela Olivia.
// Configurável no painel/Railway (LEO_VOZ) sem mexer no código.
const VOZ_PADRAO = process.env.LEO_VOZ || 'Puck';

async function chamarGemini(modelo, corpo) {
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`,
    { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': CHAVE }, body: JSON.stringify(corpo) });
  if (!r.ok) throw new Error(`Gemini HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

async function gerarResposta(mensagem, conversa, instrucoesExtras) {
  if (!CHAVE) return null;
  const idioma = IDIOMAS[conversa.idioma] || IDIOMAS.ingles;
  const contents = [
    ...(conversa.historico || []).slice(-12).map(h => ({
      role: h.de === 'leo' ? 'model' : 'user', parts: [{ text: String(h.texto || '').slice(0, 1000) }],
    })),
    { role: 'user', parts: [{ text: mensagem }] },
  ];
  const dados = await chamarGemini(MODELO, {
    systemInstruction: { parts: [{ text: promptDoLeo(idioma.nome, conversa.nivel, instrucoesExtras) }] },
    contents,
    generationConfig: { temperature: 0.85, maxOutputTokens: 500, responseMimeType: 'application/json' },
  });
  const texto = dados?.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '';
  const json = JSON.parse(texto);
  return { resposta: json.resposta, frase: json.frase || '', pronuncia: json.pronuncia || '', traducao: json.traducao || '', modo: 'ia' };
}

async function transcreverAudio(buffer, mime) {
  if (!CHAVE) return null;
  const dados = await chamarGemini(MODELO, {
    contents: [{ role: 'user', parts: [
      { text: 'Transcreva este áudio em português brasileiro, só a transcrição, sem comentários.' },
      { inlineData: { mimeType: mime || 'audio/ogg', data: buffer.toString('base64') } },
    ] }],
    generationConfig: { temperature: 0, maxOutputTokens: 500 },
  });
  return dados?.candidates?.[0]?.content?.parts?.map(p => p.text).join('').trim() || null;
}

// Voz do Léo: devolve Buffer WAV (PCM 24kHz do Gemini embrulhado em WAV).
async function gerarVoz(texto, voz) {
  if (!CHAVE) return null;
  const dados = await chamarGemini(MODELO_VOZ, {
    contents: [{ role: 'user', parts: [{ text:
      `Fale como um jovem brasileiro amigável conversando por áudio de WhatsApp, natural, com pausas e reação de gente de verdade, sem tom de robô nem de locutor: ${texto}` }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voz || VOZ_PADRAO } } },
    },
  });
  const parte = dados?.candidates?.[0]?.content?.parts?.find(p => p.inlineData?.data);
  if (!parte) return null;
  return pcmParaWav(Buffer.from(parte.inlineData.data, 'base64'), 24000);
}

function pcmParaWav(pcm, taxa) {
  const cab = Buffer.alloc(44);
  cab.write('RIFF', 0); cab.writeUInt32LE(36 + pcm.length, 4); cab.write('WAVE', 8);
  cab.write('fmt ', 12); cab.writeUInt32LE(16, 16); cab.writeUInt16LE(1, 20); cab.writeUInt16LE(1, 22);
  cab.writeUInt32LE(taxa, 24); cab.writeUInt32LE(taxa * 2, 28); cab.writeUInt16LE(2, 32); cab.writeUInt16LE(16, 34);
  cab.write('data', 36); cab.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([cab, pcm]);
}

// Arte de post criada pelo próprio Léo (imagem via Gemini), sem depender do Canva.
async function gerarArte(descricao) {
  if (!CHAVE) return null;
  const modelos = [process.env.GEMINI_IMAGE_MODEL, 'gemini-2.5-flash-image', 'gemini-2.0-flash-preview-image-generation']
    .filter((m, i, a) => m && a.indexOf(m) === i);
  let ultimoErro = null;
  for (const modelo of modelos) {
    try {
      const dados = await chamarGemini(modelo, {
        contents: [{ role: 'user', parts: [{ text:
          `Crie uma arte profissional de post para Instagram, quadrada 1080x1080, pronta para publicar. ${descricao} ` +
          'Letras bem grandes e legíveis, texto em português brasileiro escrito exatamente como pedido, sem erros de ortografia, visual bonito e chamativo.' }] }],
        generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
      });
      const parte = dados?.candidates?.[0]?.content?.parts?.find(p => p.inlineData?.data);
      if (parte) return { mime: parte.inlineData.mimeType || 'image/png', base64: parte.inlineData.data };
    } catch (e) { ultimoErro = e; }
  }
  throw ultimoErro || new Error('não consegui gerar a arte');
}

module.exports = { gerarResposta, transcreverAudio, gerarVoz, gerarArte, temIA: () => !!CHAVE, VOZ_PADRAO };
