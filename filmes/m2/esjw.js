/* ===== versão JW: muda a história, com vida normal ===== */
L.chave='clackfilme2esjw';
CENAS[0].passos[0]={l:"Es sábado, después de la predicación. ¡Hora del café! Lucía tiene una foto de su familia. ¡Sé curiosa! ¡Acción!",pt:'É sábado, depois do campo. Hora do café! A Lucía tem uma foto da família dela. Seja curiosa! Ação!'};
CENAS[1].passos[0]={l:"¡Jorge está aquí para la asamblea! Lucía está al teléfono y necesita tu ayuda. ¡Acción!",pt:'O Jorge veio pro congresso! A Lucía está no telefone e precisa da sua ajuda. Ação!'};
CENAS[1].passos[1]={q:'lucia',t:"¡Ayuda! Mi primo Jorge está en la estación y yo estoy en el carro.",pt:'Socorro! Meu primo Jorge está na estação e eu estou no carro.',cara:'oh'};
{const p=CENAS[2].passos,i=p.findIndex(s=>s.t&&s.t.startsWith("¡Ay, no! ¡Llego tarde"));p[i]={q:'jorge',t:"¡Ay, no! ¡Llegamos tarde a la reunión y mis cosas no están aquí! ¡Ayúdame!",pt:'Ai, não! Estamos atrasados pra reunião e as minhas coisas não estão aqui! Me ajuda!',cara:'oh'};
 p[i+1].r[0]={t:"¡Mi Biblia está debajo de la cama!",pt:'Minha Bíblia está embaixo da cama!',c:'emb-cama',i:'biblia',dica:"DEBAJO de la cama. ¡Mira abajo!",dpt:'DEBAJO é embaixo. Olhe pra baixo!'};
 const o=p.findIndex(s=>s.op);p[o]={op:[["¡Tus zapatos! ¡Uno es azul y el otro es negro!",'Os seus sapatos! Um é azul e o outro é preto!'],["¡Hay un sándwich en tu zapato, Jorge!",'Tem um sanduíche no seu sapato, Jorge!']]};p[o+1]={q:'jorge',t:"¡Perfecto! ¡Ahora estoy listo para la reunión!",pt:'Perfeito! Agora eu estou pronto pra reunião!',cara:'feliz'}}
CENAS[2].leva[2]=["¡Llegamos tarde a la reunión!",'Estamos atrasados pra reunião!'];
CENAS[3].passos[0]={l:"Es sábado, después de la predicación. A Jorge le encantan las cosas viejas, ¡y esta tienda es su lugar favorito! ¡Acción!",pt:'É sábado, depois do campo. O Jorge ama coisas velhas, e esta loja é o lugar favorito dele! Ação!'};
CENAS[4].passos[0]={l:"Es domingo, después de la reunión. Una comida tranquila en la casa de Lucía... ¡Un momento! ¿Quién es ese? ¡Acción!",pt:'É domingo, depois da reunião. Um almoço tranquilo na casa da Lucía... Um momento! Quem é esse? Ação!'};
CENAS[5].passos[0]={l:"¡La última escena! Es viernes por la noche, después de la reunión, y la familia de Lucía está aquí. ¡Acción!",pt:'A última cena! É sexta à noite, depois da reunião, e a família da Lucía está aqui. Ação!'};
{const p=CENAS[5].passos,i=p.findIndex(s=>s.d==='quem');p.splice(i,1,
 {q:'carmen',t:"¡Hora del juego! Mi padre es Jesé, mis hermanos son altos, ¡y esta piedra es mía!",pt:'Hora do jogo! Meu pai é Jessé, meus irmãos são altos, e esta pedra é minha!',em:['p','carmen','jorge'],cara:'feliz'},
 {d:'certa',t:"Juego 1: ¿quién es?",pt:'Quem é da Bíblia? Escute as pistas da Carmen.',o:['Sansón','David','Noé'],certo:1,dica:"Sansón es fuerte. ¡Este es joven!",dpt:'Sansão é forte. Este é jovem, e tem uma pedra!'},
 {q:'jorge',t:"¡Yo! Estoy en un barco con mi familia, ¡y con dos elefantes!",pt:'Eu! Estou num barco com a minha família, e com dois elefantes!',cara:'feliz'},
 {d:'certa',t:"Juego 2: ¿quién es?",pt:'E agora, quem é?',o:['Noé','Jonás','Pedro'],certo:0,dica:"¡Dos elefantes en el barco! Es un barco muy grande.",dpt:'Dois elefantes no barco! É um barco enorme.'},
 {p:"¡Eres Noé! ¿Y de quién son esos elefantes?",pt:'Você é Noé! E de quem são esses elefantes?',cara:'feliz'})}
CENAS[5].leva[1]=["¡Eres Noé!",'Você é Noé!'];
/* saia nas irmãs, terno nos irmãos */
L.jw=1;for(const k in ELENCO){const e=ELENCO[k];if(!e.homem&&!e.cao)e.saia=1}
{const T={diego:['#022E4C','#669BBC'],jorge:['#33303a','#C9A04A']};for(const k in T)Object.assign(ELENCO[k],{roupa:'terno',cor:T[k][0],cor2:T[k][1]})}
