const assert = require('assert');
const { respostaTeste, promptDoLeo, responder, saudacao } = require('./leo');
(async () => {
  assert.strictEqual(respostaTeste('Hoje eu fui cortar o cabelo', 'ingles').frase, 'I got a haircut today');
  assert.strictEqual(respostaTeste('Estou com fome', 'espanhol').frase, 'Tengo hambre');
  assert.ok(promptDoLeo('inglês', 'iniciante').includes('Nada de menu'));
  assert.ok(!saudacao('Olivia').includes('número'));
  const conversa = { idioma: 'ingles', nivel: 'iniciante', aguardandoIdioma: false, historico: [], frases: [], nome: 'Olivia' };
  const oi = await responder(conversa, 'Oi', null);
  assert.ok(oi.resposta.includes('como foi seu dia'));
  const troca = await responder(conversa, 'Quero aprender espanhol', null);
  assert.strictEqual(conversa.idioma, 'espanhol');
  assert.ok(troca.resposta.includes('espanhol'));
  console.log('testes do Léo: OK');
})();
