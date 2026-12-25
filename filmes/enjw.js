/* ===== versão JW: muda a história, com vida normal ===== */
L.chave='clackfilme1jw';L.salao='Kingdom Hall';
Object.assign(CENAS[0],{nome:'Coffee first!',pt:'Primeiro, o café!'});
CENAS[0].passos[2]={l:"It's Saturday morning. First coffee, then field service! Action!",pt:'É sábado de manhã. Primeiro o café, depois o campo! Ação!'};
CENAS[0].passos.push({p:"Oh, no! It's 9 o'clock! We're late for field service!",pt:'Ai, não! São 9 horas! Estamos atrasados pro campo!',cara:'oh'});
CENAS[0].leva[0]=["We're late!",'Estamos atrasados!'];
CENAS[1]={nome:'Before the meeting',pt:'Antes da reunião',bg:'salao',onde:'The Kingdom Hall',em:['p','harry','oliver'],passos:[
 {l:"It's Thursday evening, before the meeting. Oliver is new here. Introduce him to Harry! Action!",pt:'É quinta à noite, antes da reunião. O Oliver é novo aqui. Apresente ele pro Harry! Ação!'},
 {d:'montar',certo:["Harry,","this","is","Oliver."],extra:["am"],pt:'Harry, este é o Oliver.',dica:"With THIS, use IS.",dpt:'Com THIS, a gente usa IS.'},
 {p:"Harry, this is Oliver.",pt:'Harry, este é o Oliver.'},
 {q:'harry',a:'2-071',t:"Hi, Oliver! I'm Harry. Welcome!",pt:'Oi, Oliver! Eu sou o Harry. Bem-vindo!'},
 {q:'oliver',a:'2-072',t:"Thank you! Are you an elder here?",pt:'Obrigado! Você é ancião aqui?'},
 {q:'harry',a:'2-073',t:"No, I'm not. I'm a ministerial servant.",pt:'Não, não sou. Eu sou servo ministerial.',gato:1},
 {q:'oliver',a:'2-074',t:"Nice! We're from Brighton, me and Olivia.",pt:'Legal! Nós somos de Brighton, eu e a Olivia.',cara:'feliz'},
 {p:"Hi! Are you new here?",pt:'Oi! Você é nova aqui?',em:['p','amelia']},
 {q:'amelia',a:'2-047',t:"Yes, I am. I'm Amelia. I'm from Brazil.",pt:'Sou, sim. Eu sou a Amelia. Sou do Brasil.'},
 {d:'montar',certo:["Welcome","to","our","congregation!"],extra:["from"],pt:'Bem-vinda à nossa congregação!',dica:"The first word is WELCOME.",dpt:'A primeira palavra é WELCOME.'},
 {p:"Me too! Welcome to our congregation!",pt:'Eu também! Bem-vinda à nossa congregação!',cara:'feliz'},
 {op:[["We're late! Let's go!",'Estamos atrasadas! Vamos!'],["It's 7:30! Let's sit together!",'São 7:30! Vamos sentar juntas!']]}],
 leva:[["Harry, this is Oliver.",'Harry, este é o Oliver.'],["Are you new here?",'Você é nova aqui?'],["Welcome to our congregation!",'Bem-vinda à nossa congregação!']]};
CENAS[2].passos[0]={l:"Friends from the world! They're here for the convention. Action!",pt:'Amigos do mundo todo! Eles vieram pro congresso. Ação!'};
{const p=CENAS[2].passos,i=p.findIndex(s=>s.p&&s.p.includes('Yuki'));p[i]={p:"Welcome, Yuki! Are you from Tokyo?",pt:'Bem-vinda, Yuki! Você é de Tóquio?',em:['p','yuki']};p[i+1]={q:'yuki',a:'3-059',t:"No, I'm not. I'm from Osaka. And you?",pt:'Não, não sou. Eu sou de Osaka. E você?'};
 p[p.length-1]={q:'olivia',a:'3-060',t:"And I'm from Brighton. We're one big family!",pt:'E eu sou de Brighton. Nós somos uma grande família!',em:['p','olivia','yuki'],cara:'feliz'}}
CENAS[2].leva[2]=["We're one big family!",'Nós somos uma grande família!'];
CENAS[3].passos[0]={l:"It's Saturday, after field service. We're hungry! Listen to the numbers. Action!",pt:'É sábado, depois do campo. Estamos com fome! Escute bem os números. Ação!'};
CENAS[3].passos[CENAS[3].passos.length-1]={p:"Thank you, Amelia! Let's have lunch after the meeting!",pt:'Obrigada, Amelia! Vamos almoçar depois da reunião!',cara:'feliz'};
CENAS[4].passos[2]={l:"Great! It's convention week and this is your hotel. Action!",pt:'Ótimo! É a semana do congresso e este é o seu hotel. Ação!',em:['recep','p']};
CENAS[4].passos.push({p:"Oh, no! Where's my convention badge?",pt:'Ai, não! Cadê o meu crachá do congresso?',cara:'oh'},{l:"It's in your hand, {N}!",pt:'Está na sua mão, {N}!'},{p:"Thank you, Lari! I'm a little nervous!",pt:'Obrigada, Lari! Estou um pouco nervosa!',cara:'feliz'});
CENAS[4].leva[2]=["Where's my badge?",'Cadê o meu crachá?'];
Object.assign(CENAS[5],{bg:'casa',onde:"Olivia's house"});
CENAS[5].passos[0]={l:"It's Friday night, after the meeting. Everyone is at Olivia's house! It's the last scene. Action!",pt:'É sexta à noite, depois da reunião. Todo mundo está na casa da Olivia! É a última cena. Ação!'};
ERROS[0].passos[2]={p:"Harry! It's 8 a.m.! We have field service!",pt:'Harry! São 8 da manhã! A gente tem campo!',cara:'feliz'};
ERROS[2]={bg:'salao',nome:'Blooper 3',pt:'Erro de gravação 3',em:['p','lari'],passos:[{p:"Lari, are you ready for the meeting?",pt:'Lari, você está pronta pra reunião?'},{l:"Yes, I am!",pt:'Sim, estou!',cara:'feliz'},{p:"Your shoes! One is blue, and one is black!",pt:'Os seus sapatos! Um é azul e o outro é preto!',cara:'oh'}]};
/* roupa de reunião e de campo: saia nas irmãs, terno nos irmãos */
L.jw=1;for(const k in ELENCO){const e=ELENCO[k];if(!e.homem)e.saia=1}
{const T={harry:['#2F4358','#56061D'],oliver:['#4A4038','#1F5C57'],luca:['#2c3440','#B23A48'],mateo:['#33303a','#C9A04A'],diego:['#022E4C','#669BBC'],leo:['#2F4358','#1F5C57']};for(const k in T)Object.assign(ELENCO[k],{roupa:'terno',cor:T[k][0],cor2:T[k][1]})}
