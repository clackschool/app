/* ===== versão JW: muda a história, com vida normal ===== */
L.chave='clackfilme2jw';
CENAS[0].passos[0]={l:"It's Saturday, after field service. Coffee time! Olivia has a family photo. Be curious! Action!",pt:'É sábado, depois do campo. Hora do café! A Olivia tem uma foto da família. Seja curiosa! Ação!'};
CENAS[1].passos[0]={l:"George is here for the convention! Olivia is on the phone, and she needs your help. Action!",pt:'O George veio pro congresso! A Olivia está no telefone e precisa da sua ajuda. Ação!'};
CENAS[1].passos[1]={q:'olivia',t:"Help! My cousin George is at the station, and I'm in the car!",pt:'Socorro! Meu primo George está na estação, e eu estou no carro!',cara:'oh'};
{const p=CENAS[2].passos,i=p.findIndex(s=>s.t==="Oh, no! I'm late, and my things aren't here! Help me!");p[i]={q:'george',t:"Oh, no! We're late for the meeting, and my things aren't here! Help me!",pt:'Ai, não! Estamos atrasados pra reunião, e as minhas coisas não estão aqui! Me ajuda!',cara:'oh'};
 p[i+1].r[0]={t:"My Bible is under the bed!",pt:'Minha Bíblia está embaixo da cama!',c:'emb-cama',i:'biblia',dica:"UNDER the bed. Look down!",dpt:'UNDER é embaixo. Olhe pra baixo!'};
 const o=p.findIndex(s=>s.op);p[o]={op:[["Your shoes! One is blue, and one is black!",'Os seus sapatos! Um é azul, e o outro é preto!'],["There's a sandwich in your shoe, George!",'Tem um sanduíche no seu sapato, George!']]};p[o+1]={q:'george',t:"Perfect! Now I'm ready for the meeting!",pt:'Perfeito! Agora eu estou pronto pra reunião!',cara:'feliz'}}
CENAS[2].leva[2]=["We're late for the meeting!",'Estamos atrasados pra reunião!'];
CENAS[3].passos[0]={l:"It's Saturday, after field service. George loves old things, and this shop is his favorite place! Action!",pt:'É sábado, depois do campo. O George ama coisas velhas, e esta loja é o lugar favorito dele! Ação!'};
CENAS[4].passos[0]={l:"It's Sunday, after the meeting. A quiet lunch at Olivia's house... Wait! Who's that? Action!",pt:'É domingo, depois da reunião. Um almoço tranquilo na casa da Olivia... Espera! Quem é esse? Ação!'};
CENAS[5].passos[0]={l:"The last scene! It's Friday night, after the meeting, and Olivia's family is here. Action!",pt:'A última cena! É sexta à noite, depois da reunião, e a família da Olivia está aqui. Ação!'};
{const p=CENAS[5].passos,i=p.findIndex(s=>s.d==='quem');p.splice(i,1,
 {q:'grace',t:"Game time! My father is Jesse, my brothers are tall, and this stone is mine!",pt:'Hora do jogo! Meu pai é Jessé, meus irmãos são altos, e esta pedra é minha!',em:['p','grace','george'],cara:'feliz'},
 {d:'certa',t:"Game 1: who is it?",pt:'Quem é da Bíblia? Escute as pistas da Grace.',o:['Samson','David','Noah'],certo:1,dica:"Samson is strong. This one is young!",dpt:'Sansão é forte. Este é jovem, e tem uma pedra!'},
 {q:'george',t:"My turn! I'm in a boat with my family, and two elephants!",pt:'Minha vez! Eu estou num barco com a minha família, e dois elefantes!',cara:'feliz'},
 {d:'certa',t:"Game 2: who is it?",pt:'E agora, quem é?',o:['Noah','Jonah','Peter'],certo:0,dica:"Two elephants in the boat! It's a very big boat.",dpt:'Dois elefantes no barco! É um barco enorme.'},
 {p:"You're Noah! And whose elephants are those?",pt:'Você é Noé! E de quem são aqueles elefantes?',cara:'feliz'})}
CENAS[5].leva[1]=["You're Noah!",'Você é Noé!'];
/* saia nas irmãs, terno nos irmãos */
L.jw=1;for(const k in ELENCO){const e=ELENCO[k];if(!e.homem&&!e.cao)e.saia=1}
{const T={oliver:['#4A4038','#1F5C57'],george:['#1F5C57','#E0BC58'],diego:['#022E4C','#669BBC'],jorge:['#33303a','#C9A04A'],pedro:['#33536B','#B23A48'],rafa:['#4A4038','#B23A48']};for(const k in T)Object.assign(ELENCO[k],{roupa:'terno',cor:T[k][0],cor2:T[k][1]})}
