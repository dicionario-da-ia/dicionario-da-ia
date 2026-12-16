(function(global){
  "use strict";
  const content = {
  "language": "pt-BR",
  "questions": [
    {
      "id": "creation",
      "reference": "Gênesis 1:1,31; Colossenses 1:16",
      "title": "A bondade da criação",
      "question": "Quem criou todas as coisas?",
      "choices": [
        "Deus",
        "Adão",
        "Os animais"
      ],
      "correct_index": 0,
      "feedback": "O Criador é Deus. Adão e os animais fazem parte da criação, não são seus criadores.",
      "threshold": 5,
      "art": "assets/education/creation.webp",
      "teaching": "Deus criou os céus, a terra e tudo o que neles existe. Ao contemplar sua obra, Deus a declarou muito boa.",
      "doctrine": "Deus é o Criador soberano, distinto da criação. Tudo existe por sua vontade e para sua glória."
    },
    {
      "id": "provision",
      "reference": "Gênesis 2:8-9; Tiago 1:17",
      "title": "A provisão divina",
      "question": "Quem plantou o jardim no Éden?",
      "choices": [
        "A serpente",
        "O Senhor Deus",
        "Adão e Eva"
      ],
      "correct_index": 1,
      "feedback": "Foi o Senhor Deus quem plantou o jardim. A provisão antecedeu o trabalho humano.",
      "threshold": 10,
      "art": "assets/education/provision.webp",
      "teaching": "O Senhor Deus plantou o jardim no Éden e fez brotar árvores agradáveis à vista e boas para alimento. Também havia no jardim a árvore da vida e a árvore do conhecimento do bem e do mal.",
      "doctrine": "A provisão de Deus manifesta sua bondade. Recebemos seus dons com gratidão, sem confundir os bens criados com o próprio Deus."
    },
    {
      "id": "cultural_mandate",
      "reference": "Gênesis 1:26-28; 2:15",
      "title": "O mandato cultural",
      "question": "Qual era a responsabilidade de Adão no jardim?",
      "choices": [
        "Cultivá-lo e guardá-lo",
        "Abandoná-lo",
        "Destruir suas árvores"
      ],
      "correct_index": 0,
      "feedback": "Cultivar e guardar o jardim expressava a responsabilidade humana confiada por Deus.",
      "threshold": 15,
      "art": "assets/education/cultural_mandate.webp",
      "teaching": "Deus deu à humanidade a responsabilidade sobre a criação. Adão foi colocado no jardim para cultivá-lo e guardá-lo.",
      "doctrine": "O trabalho surgiu antes da queda. Devemos cuidar da criação, exercendo responsabilidade diante de Deus, não explorando-a sem limites."
    },
    {
      "id": "command",
      "reference": "Gênesis 2:16-17; 3:6",
      "title": "O mandamento de Deus",
      "question": "A Bíblia identifica a espécie do fruto proibido?",
      "choices": [
        "Sim, maçã",
        "Sim, figo",
        "Não"
      ],
      "correct_index": 2,
      "feedback": "Não. A Escritura não identifica o fruto como maçã, figo ou qualquer outra espécie. As frutas do jogo são itens lúdicos.",
      "threshold": 20,
      "art": "assets/education/command.webp",
      "teaching": "Deus permitiu ao homem comer das árvores do jardim, com uma exceção: a árvore do conhecimento do bem e do mal. O texto não informa a espécie de seu fruto.",
      "doctrine": "A criatura deve viver em obediência ao Criador. A autoridade de Deus, e não a aparência de uma fruta, é o centro do mandamento."
    },
    {
      "id": "fall",
      "reference": "Gênesis 3:1-19; Romanos 5:12-19",
      "title": "A queda e o pecado",
      "question": "O que caracterizou a queda?",
      "choices": [
        "Cuidar do jardim",
        "Desobedecer a Deus",
        "Trabalhar no jardim"
      ],
      "correct_index": 1,
      "feedback": "A queda consistiu na desobediência a Deus. Trabalhar e cuidar do jardim não eram pecados.",
      "threshold": 25,
      "art": "assets/education/fall.webp",
      "teaching": "A serpente enganou Eva, e Adão e Eva desobedeceram à ordem de Deus. O pecado trouxe ruptura na comunhão com Deus e consequências para toda a humanidade.",
      "doctrine": "Na compreensão reformada de Romanos 5, Adão representa a humanidade. A queda evidencia a condição pecaminosa humana e nossa necessidade da graça divina."
    },
    {
      "id": "redemption",
      "reference": "Gênesis 3:15; Gálatas 4:4-5; Hebreus 2:14; Efésios 2:8-10",
      "title": "A promessa de redenção",
      "question": "Quem cumpre a promessa de redenção, à luz do Novo Testamento?",
      "choices": [
        "Jesus Cristo",
        "Adão",
        "O jogador"
      ],
      "correct_index": 0,
      "feedback": "Jesus Cristo é quem cumpre a promessa de redenção. Boas obras são fruto da graça, não a causa da salvação.",
      "threshold": 30,
      "art": "assets/education/redemption.webp",
      "teaching": "Em Gênesis 3:15, Deus anuncia inimizade entre a descendência da mulher e a serpente. À luz do Novo Testamento, a tradição cristã reformada reconhece nessa promessa o anúncio inicial da vitória de Cristo.",
      "doctrine": "Jesus Cristo, por sua morte e ressurreição, vence o pecado e a morte. A salvação é dom de Deus, pela graça mediante a fé, não por mérito humano ou desempenho no jogo."
    }
  ],
  "notes": "Conteúdo didático em paráfrase e síntese doutrinária, não citação literal de tradução bíblica. Referências para leitura na Bíblia. Ilustrações artísticas. As frutas desbloqueiam descobertas lúdicas, mas os conteúdos podem ser estudados livremente. Respostas corretas registram aprendizagem, não condição espiritual."
};
  if(typeof module!=="undefined"&&module.exports)module.exports=content;
  global.EDEN_LEARNING_CONTENT=content;
})(typeof globalThis!=="undefined"?globalThis:this);
