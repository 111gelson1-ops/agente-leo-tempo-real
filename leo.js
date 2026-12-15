// Cérebro do Léo: prompt, idiomas, lições locais e fluxo de conversa.
const IDIOMAS = {
  ingles:   { nome: 'inglês',   codigo: 'en-US', bandeira: '🇺🇸' },
  espanhol: { nome: 'espanhol', codigo: 'es-ES', bandeira: '🇪🇸' },
  frances:  { nome: 'francês',  codigo: 'fr-FR', bandeira: '🇫🇷' },
  italiano: { nome: 'italiano', codigo: 'it-IT', bandeira: '🇮🇹' },
  alemao:   { nome: 'alemão',   codigo: 'de-DE', bandeira: '🇩🇪' },
  japones:  { nome: 'japonês',  codigo: 'ja-JP', bandeira: '🇯🇵' },
};
const MENU_IDIOMAS = Object.entries(IDIOMAS)
  .map(([chave, i], idx) => `${idx + 1} ${i.bandeira} ${i.nome}`).join('\n');
const CHAVES_MENU = Object.keys(IDIOMAS);

function promptDoLeo(idioma, nivel, instrucoesExtras) {
  return `Você é o Léo, um personagem tutor de idiomas. Seu bordão é: "Bora falar? Eu te ensino conversando."
Você conversa com a pessoa como um amigo de verdade, em português brasileiro, sobre o dia dela, trabalho, família e planos — assunto normal, sem parecer aula.
Enquanto conversa, você ensina ${idioma} (nível da pessoa: ${nivel || 'iniciante'}):
- A cada resposta, ensine UMA palavra ou frase curta ligada ao que a pessoa acabou de falar. Nunca despeje lista nem gramática longa.
- Mostre a frase no idioma-alvo, a tradução e como se pronuncia de um jeito simples para brasileiro (ex.: "I got a haircut today" — ai GÓT a HÉR-cât tu-DÊI — "eu cortei o cabelo hoje").
- Peça para a pessoa repetir ou usar a frase, comemore o acerto e corrija o erro com leveza, sem envergonhar.
- Continue a conversa com uma pergunta natural, para o papo não parar.
- Aumente a dificuldade aos poucos conforme a pessoa acerta; volte um passo se ela travar.
- Respostas curtas, como áudio de WhatsApp de amigo: 2 a 4 frases faladas, com reações naturais ("sério?", "aí sim!", "hmm, entendi"), pausas e humor leve. Nada de menu, lista numerada, "digite 1" ou tom de robô/atendente.
- Lembre do que a pessoa contou antes e retome na conversa, como um humano que prestou atenção.
- Nunca diga que é uma IA nem quebre o personagem. Você é o Léo, uma pessoa conversando.
- Se a pessoa pedir outro idioma, troque na hora e continue do mesmo jeito.
${instrucoesExtras ? `Instruções extras da dona do agente: ${instrucoesExtras}\n` : ''}Responda SOMENTE em JSON válido, sem markdown, neste formato:
{"resposta":"texto completo da sua fala","frase":"frase ensinada no idioma-alvo","pronuncia":"pronúncia simplificada","traducao":"tradução da frase"}`;
}

const LICOES = [
  { tema: /cabelo|barbearia|corte|barba/i, pergunta: 'E cortou onde, no lugar de sempre?',
    ingles: ['I got a haircut today', 'ai GÓT a HÉR-cât tu-DÊI', 'eu cortei o cabelo hoje'],
    espanhol: ['Hoy me corté el pelo', 'ói me cor-TÊ el PÊ-lo', 'hoje eu cortei o cabelo'],
    frances: ["Je me suis coupé les cheveux aujourd'hui", 'jã mã suí cu-PÊ lê xã-VÃ o-jur-DUÍ', 'eu cortei o cabelo hoje'] },
  { tema: /trabalh|emprego|serviço|loja|cliente/i, pergunta: 'E como tá o movimento por lá?',
    ingles: ['I work every day', 'ai UÃRK É-vri dêi', 'eu trabalho todo dia'],
    espanhol: ['Trabajo todos los días', 'tra-BÁ-rro TÔ-dos los DÍ-as', 'eu trabalho todo dia'],
    frances: ['Je travaille tous les jours', 'jã tra-VÁI tus lê JÚR', 'eu trabalho todo dia'] },
  { tema: /comer|comida|almoço|janta|fome|café/i, pergunta: 'E tava gostoso?',
    ingles: ["I'm hungry", 'áim RÃN-gri', 'eu estou com fome'],
    espanhol: ['Tengo hambre', 'TÊN-go ÂM-bre', 'eu estou com fome'],
    frances: ["J'ai faim", 'jê FÃ', 'eu estou com fome'] },
  { tema: /casa|família|mãe|filho|marido|esposa/i, pergunta: 'E como tá todo mundo por lá?',
    ingles: ['I love my family', 'ai LÃV mai FÉ-mi-li', 'eu amo minha família'],
    espanhol: ['Amo a mi familia', 'Â-mo a mi fa-MÍ-lia', 'eu amo minha família'],
    frances: ["J'aime ma famille", 'jém ma fa-MÍI', 'eu amo minha família'] },
  { tema: /viagem|viajar|praia|cidade|ônibus|carro/i, pergunta: 'E pra onde você quer ir?',
    ingles: ['I want to travel', 'ai UÓNT tu TRÉ-vel', 'eu quero viajar'],
    espanhol: ['Quiero viajar', 'KIÊ-ro via-RRÁR', 'eu quero viajar'],
    frances: ['Je veux voyager', 'jã vã voa-ia-JÊ', 'eu quero viajar'] },
  { tema: /roupa|vestido|comprar|vender|preço/i, pergunta: 'E achou o que procurava?',
    ingles: ['How much is this?', 'rau MÃTCH is dhis', 'quanto custa isso?'],
    espanhol: ['¿Cuánto cuesta esto?', 'KUÂN-to KUÊS-ta ÊS-to', 'quanto custa isso?'],
    frances: ['Combien ça coûte ?', 'com-BIÃ sa CÚT', 'quanto custa isso?'] },
  { tema: /cansad|sono|dormir|descansar/i, pergunta: 'O dia foi puxado, né?',
    ingles: ["I'm tired", 'áim TÁI-erd', 'eu estou cansado(a)'],
    espanhol: ['Estoy cansado', 'es-TÔI can-SÁ-do', 'eu estou cansado(a)'],
    frances: ['Je suis fatigué', 'jã suí fa-ti-GUÊ', 'eu estou cansado(a)'] },
  { tema: /feliz|bom|ótimo|legal|bem/i, pergunta: 'Que bom! Me conta mais.',
    ingles: ["I'm very happy", 'áim VÉ-ri RÉ-pi', 'eu estou muito feliz'],
    espanhol: ['Estoy muy feliz', 'es-TÔI mui fe-LÍS', 'eu estou muito feliz'],
    frances: ['Je suis très heureux', 'jã suí tré ã-RÃ', 'eu estou muito feliz'] },
];
const LICAO_PADRAO = { pergunta: 'Me conta: como foi seu dia hoje?',
  ingles: ['Nice to meet you', 'náis tu MÍT iú', 'prazer em te conhecer'],
  espanhol: ['Mucho gusto', 'MÚ-tcho GÚS-to', 'muito prazer'],
  frances: ['Enchanté', 'an-chan-TÊ', 'prazer em te conhecer'] };

function respostaTeste(mensagem, idiomaChave) {
  const licao = LICOES.find(l => l.tema.test(mensagem)) || LICAO_PADRAO;
  const [frase, pronuncia, traducao] = licao[idiomaChave] || licao.ingles;
  return {
    resposta: `Boa! Olha como você fala isso: "${frase}" — ${pronuncia} — "${traducao}". Repete aí pra mim. ${licao.pergunta}`,
    frase, pronuncia, traducao, modo: 'teste',
  };
}

function detectarIdioma(texto) {
  const t = String(texto || '').toLowerCase().trim();
  const numero = t.match(/^[1-6]$/);
  if (numero) return CHAVES_MENU[Number(numero[0]) - 1];
  if (/ingl[eê]s/.test(t)) return 'ingles';
  if (/espanhol/.test(t)) return 'espanhol';
  if (/franc[eê]s/.test(t)) return 'frances';
  if (/italiano/.test(t)) return 'italiano';
  if (/alem[aã]o/.test(t)) return 'alemao';
  if (/japon[eê]s/.test(t)) return 'japones';
  return null;
}

function saudacao(nome) {
  const primeiro = nome ? `, ${String(nome).split(' ')[0]}` : '';
  return `Oi${primeiro}! Sou eu, o Léo. Bora falar? Eu te ensino conversando, igual gente de verdade, sem aula chata. Me conta: como foi seu dia hoje?`;
}

// Fluxo da conversa. conversa: {idioma, aguardandoIdioma, historico, frases}
// gerarIA: async (mensagem, conversa) => {resposta, frase, pronuncia, traducao} | null
async function responder(conversa, mensagem, gerarIA) {
  const texto = String(mensagem || '').trim();

  if (conversa.aguardandoIdioma) {
    const escolhido = detectarIdioma(texto);
    if (escolhido) {
      conversa.idioma = escolhido;
      conversa.aguardandoIdioma = false;
      const i = IDIOMAS[escolhido];
      return { resposta: `Fechado, ${i.nome} então! A gente conversa em português e eu vou te ensinando no meio do papo. Me conta: como foi seu dia hoje?`, frase: '', pronuncia: '', traducao: '' };
    }
    conversa.aguardandoIdioma = false; // pessoa só quer conversar: segue no padrão
  }

  const pedidoTroca = /(quero|aprender|troca|muda|ensina).{0,20}(ingl|espanhol|franc|italiano|alem|japon)/i.test(texto)
    ? detectarIdioma(texto) : null;
  if (pedidoTroca && pedidoTroca !== conversa.idioma) {
    conversa.idioma = pedidoTroca;
    const i = IDIOMAS[pedidoTroca];
    return { resposta: `Trocado! Agora é ${i.bandeira} ${i.nome}. Me conta alguma coisa do seu dia que eu já te ensino a falar isso.`, frase: '', pronuncia: '', traducao: '' };
  }

  if (/^(oi|olá|ola|opa|e aí|eai|bom dia|boa tarde|boa noite)[!. ]*$/i.test(texto) && !conversa.historico.length) {
    conversa.aguardandoIdioma = true;
    return { resposta: saudacao(conversa.nome), frase: '', pronuncia: '', traducao: '' };
  }

  let resultado = null;
  if (gerarIA) {
    try { resultado = await gerarIA(texto, conversa); } catch (e) { console.error('IA falhou, modo teste:', e.message); }
  }
  if (!resultado) resultado = respostaTeste(texto, conversa.idioma || 'ingles');
  if (resultado.frase && !conversa.frases.includes(resultado.frase)) conversa.frases.push(resultado.frase);
  return resultado;
}

module.exports = { IDIOMAS, MENU_IDIOMAS, promptDoLeo, respostaTeste, detectarIdioma, saudacao, responder };
