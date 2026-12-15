# Agente Léo — tutor de idiomas que ensina conversando

Criado em 15/12/2026 para Olivia. Personagem: ver `../PERSONAGEM.md`.

## O que ele faz
Conversa em português como um amigo e ensina o idioma escolhido (inglês,
espanhol, francês, italiano, alemão ou japonês) uma frase por vez, com
pronúncia simplificada para brasileiro, repetição e pergunta para o papo
continuar. Guarda as frases aprendidas no aparelho da pessoa.

## Rodar
```bash
npm start          # abre em http://localhost:3000
npm test           # testes do modo local
```

## Variáveis (Railway → Variables)
- `GEMINI_API_KEY` — chave do Gemini (Olivia digita direto na Railway, nunca pelo chat).
  Sem ela, o Léo roda em **modo teste** (lições locais por tema, sem IA).
- `GEMINI_MODEL` — opcional, padrão `gemini-2.0-flash`.
- `PORT` — a Railway define sozinha.

## Publicar (igual aos outros agentes da Olivia)
1. Subir esta pasta para um repositório privado no GitHub dela.
2. Railway → novo projeto a partir do repositório.
3. Variables: adicionar `GEMINI_API_KEY` e aplicar Deploy.
4. Gerar domínio — o chat do Léo abre no endereço gerado, funciona no celular
   e pode virar app (Safari → Compartilhar → Adicionar à Tela de Início).

## Próximos canais possíveis
- **WhatsApp:** reaproveitar o transporte Baileys dos agentes dela, com um
  número próprio para o Léo (não usar o da barbearia nem o da Karamello).
- **Instagram:** direct, seguindo as regras da plataforma (só quem chamar).
- **Vídeo:** Léo conversando com pessoa real, legenda grande da frase.

## WhatsApp (áudio entra, áudio sai)
- Painel em `/admin` (senha `ADMIN_SENHA`): conectar o número do Léo por QR Code
  ou código de pareamento, ligar/desligar o atendimento, idioma padrão,
  instruções extras e conversas (com "Devolver pro Léo" quando um humano
  responde pelo celular e ele pausa 15 min naquela conversa).
- A pessoa manda áudio ou texto; o Léo transcreve, conversa como gente
  (sem menu) e responde em áudio com voz realista + a frase ensinada escrita.
- Nasce **desligado**: só responde depois de conectar o número e ligar no painel.
- Usar um número só do Léo — não o da barbearia nem o da Karamello.
- Variáveis: `GEMINI_API_KEY` (conversa, transcrição e voz), `ADMIN_SENHA`,
  opcionais `GEMINI_MODEL`, `GEMINI_TTS_MODEL`, `LEO_VOZ`, `DATA_DIR=/data`
  (volume na Railway guarda sessão do WhatsApp e conversas).

## Tempo real, tipo Jarvis (`/tempo-real`)
Conversa de voz ao vivo: Olivia toca em "Conversar com o Léo", ele cumprimenta
pelo nome, ouve e responde na hora, e ela pode interromper falando por cima.
Usa a Gemini Live API pelo servidor (a chave nunca vai pro navegador), com a
mesma personalidade/prompt do Léo e legenda da conversa na tela. Acesso com a
senha do painel. Variável opcional: `GEMINI_LIVE_MODEL`.
