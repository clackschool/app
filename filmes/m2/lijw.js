/* ===== versão JW ===== */
L.chave='clackfilme2lijw';
CENAS[0].passos[0]={l:"É sábado, depois da pregação. Hora do café! A Júlia trouxe uma foto da família dela. Seja curiosa! Ação!"};
CENAS[1].passos[0]={l:"O Rafa veio pro congresso! A Júlia te chama por vídeo e precisa da sua ajuda. Ação!"};
CENAS[1].passos[1]={q:'julia',t:"AJUDAR! MEU PRIMO CHEGAR, EU CARRO!",pt:'Me ajuda! Meu primo chegou, e eu ainda estou no carro!',cara:'oh'};
{const p=CENAS[2].passos,i=p.findIndex(s=>s.d==='toque');p[i-1]={l:"Vocês estão atrasados pra reunião, e o Rafa não acha nada! Em Libras, o lugar se mostra com as mãos: uma é a cama, a outra é a coisa."};
 p[i].r[0]={t:"CAMA, BÍBLIA MINHA (embaixo)!",pt:'Minha Bíblia está embaixo da cama!',c:'emb-cama',i:'biblia',dica:'Uma mão é a cama; a outra vai embaixo dela.'};
 const o=p.findIndex(s=>s.op);p[o]={op:[["SAPATO SEU: AZUL, PRETO!",'O seu sapato: um é azul, e o outro é preto!'],["SANDUÍCHE, SAPATO?! NÃO!",'Sanduíche com sapato?! Não!']]}}
CENAS[3].passos[0]={l:"É sábado, depois da pregação. O Rafa ama coisa velha, e esta loja é o lugar favorito dele! Ação!"};
CENAS[4].passos[0]={l:"É domingo, depois da reunião. Um almoço tranquilo na casa da Júlia... Espera! Quem é esse? Ação!"};
CENAS[5].passos[0]={l:"A última cena! É sexta à noite, depois da reunião, e a família da Júlia está aqui. Ação!"};
{const p=CENAS[5].passos,i=p.findIndex(s=>s.d==='quem');p.splice(i,1,
 {l:"Hora do jogo: quem sou eu? Só com gente da Bíblia!",em:['p','graca','rafa']},
 {q:'graca',t:"PAI MEU, J-E-S-S-É. IRMÃOS MEUS, ALTO. PEDRA MINHA!",pt:'Meu pai é Jessé. Meus irmãos são altos. E esta pedra é minha!',cara:'feliz'},
 {d:'certa',t:'Jogo 1: quem é?',o:['S-A-N-S-Ã-O','D-A-V-I','N-O-É'],certo:1,dica:'Sansão é forte. Este é jovem, e tem uma pedra!'},
 {q:'rafa',t:"MINHA VEZ! BARCO, FAMÍLIA MINHA… ELEFANTE 2!",pt:'Minha vez! Eu estou num barco com a minha família... e dois elefantes!',cara:'feliz'},
 {d:'certa',t:'Jogo 2: quem é?',o:['N-O-É','J-O-N-A-S','P-E-D-R-O'],certo:0,dica:'Dois elefantes no barco! É um barco enorme.'},
 {p:"VOCÊ N-O-É! ELEFANTE DE-QUEM?",pt:'Você é Noé! De quem são os elefantes?',cara:'qual'})}
CENAS[5].leva[1]=["VOCÊ N-O-É!",'Você é Noé!'];
/* saia nas irmãs, terno nos irmãos */
L.jw=1;for(const k in ELENCO){const e=ELENCO[k];if(!e.homem&&!e.cao)e.saia=1}
{const T={pedro:['#33536B','#B23A48'],rafa:['#4A4038','#B23A48']};for(const k in T)Object.assign(ELENCO[k],{roupa:'terno',cor:T[k][0],cor2:T[k][1]})}
