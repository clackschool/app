/* ===== versão JW: muda a história, com vida normal ===== */
L.chave='clackfilme1esjw';L.salao='Salón del Reino';
Object.assign(CENAS[0],{nome:'¡Primero, el café!',pt:'Primeiro, o café!'});
CENAS[0].passos[2]={l:"Es sábado por la mañana. Primero el café, ¡después la predicación! ¡Acción!",pt:'É sábado de manhã. Primeiro o café, depois o campo! Ação!'};
CENAS[0].passos.push({p:"¡Ay, no! ¡Son las nueve! ¡Llegamos tarde a la predicación!",pt:'Ai, não! São nove horas! Estamos atrasados pro campo!',cara:'oh'});
CENAS[0].leva[0]=["¡Llegamos tarde!",'Estamos atrasados!'];
CENAS[1]={nome:'Antes de la reunión',pt:'Antes da reunião',bg:'salao',onde:'El Salón del Reino',em:['p','diego','mateo'],passos:[
 {l:"Es jueves por la noche, antes de la reunión. Mateo es nuevo aquí. ¡Preséntale a Diego! ¡Acción!",pt:'É quinta à noite, antes da reunião. O Mateo é novo aqui. Apresente ele pro Diego! Ação!'},
 {d:'montar',certo:["Diego,","él","es","Mateo."],extra:["soy"],pt:'Diego, ele é o Mateo.',dica:"Con ÉL, usamos ES.",dpt:'Com ÉL, a gente usa ES.'},
 {p:"Diego, él es Mateo.",pt:'Diego, ele é o Mateo.'},
 {q:'diego',a:'2-069',t:"¡Hola, Mateo! Soy Diego. ¡Bienvenido!",pt:'Oi, Mateo! Eu sou o Diego. Bem-vindo!'},
 {q:'mateo',a:'2-070',t:"¡Gracias! ¿Eres anciano aquí?",pt:'Obrigado! Você é ancião aqui?'},
 {q:'diego',a:'2-071',t:"No, no soy anciano. Soy siervo ministerial.",pt:'Não, não sou ancião. Sou servo ministerial.',gato:1},
 {q:'mateo',a:'2-043',t:"¡Qué bien! Nosotros somos de Valencia, Lucía y yo.",pt:'Que legal! Nós somos de Valência, a Lucía e eu.',cara:'feliz'},
 {p:"¡Hola! ¿Eres nueva aquí?",pt:'Oi! Você é nova aqui?',em:['p','sofia']},
 {q:'sofia',a:'2-045',t:"Sí, soy nueva. Soy Sofía. Soy de Brasil.",pt:'Sim, sou nova. Eu sou a Sofía. Sou do Brasil.'},
 {d:'montar',certo:["¡Bienvenida","a","nuestra","congregación!"],extra:["soy"],pt:'Bem-vinda à nossa congregação!',dica:"La primera palabra es BIENVENIDA.",dpt:'A primeira palavra é BIENVENIDA.'},
 {p:"¡Yo también soy de Brasil! ¡Bienvenida a nuestra congregación!",pt:'Eu também sou do Brasil! Bem-vinda à nossa congregação!',cara:'feliz'},
 {op:[["¡Llegamos tarde! ¡Vamos!",'Estamos atrasadas! Vamos!'],["¡Son las siete y media! ¡Vamos a sentarnos juntas!",'São sete e meia! Vamos sentar juntas!']]}],
 leva:[["Él es Mateo.",'Ele é o Mateo.'],["¿Eres nueva aquí?",'Você é nova aqui?'],["¡Bienvenida a nuestra congregación!",'Bem-vinda à nossa congregação!']]};
CENAS[2].passos[0]={l:"¡Amigos de todo el mundo! Están aquí para la asamblea. ¡Acción!",pt:'Amigos do mundo todo! Eles vieram pro congresso. Ação!'};
{const p=CENAS[2].passos,i=p.findIndex(s=>s.p&&s.p.includes('Yuki'));p[i]={p:"¡Bienvenida, Yuki! ¿Eres de Tokio?",pt:'Bem-vinda, Yuki! Você é de Tóquio?',em:['p','yuki']};p[i+1]={q:'yuki',a:'3-065',t:"No, no soy de Tokio. Soy de Osaka. ¿Y tú?",pt:'Não, não sou de Tóquio. Sou de Osaka. E você?'};
 p[p.length-1]={q:'lucia',a:'3-066',t:"Y yo soy de Valencia. ¡Somos una gran familia!",pt:'E eu sou de Valência. Somos uma grande família!',em:['p','lucia','yuki'],cara:'feliz'}}
CENAS[2].leva[2]=["¡Somos una gran familia!",'Somos uma grande família!'];
CENAS[3].passos[0]={l:"Es sábado, después de la predicación. ¡Tenemos hambre! Escucha bien los números. ¡Acción!",pt:'É sábado, depois do campo. Estamos com fome! Escute bem os números. Ação!'};
CENAS[3].passos[CENAS[3].passos.length-1]={p:"¡Gracias, Sofía! ¡Vamos a comer después de la reunión!",pt:'Obrigada, Sofía! Vamos almoçar depois da reunião!',cara:'feliz'};
CENAS[4].passos[2]={l:"¡Genial! Es la semana de la asamblea y este es tu hotel. ¡Acción!",pt:'Ótimo! É a semana do congresso e este é o seu hotel. Ação!',em:['recep','p']};
CENAS[4].passos.push({p:"¡Ay, no! ¿Dónde está mi tarjeta de la asamblea?",pt:'Ai, não! Cadê o meu crachá do congresso?',cara:'oh'},{l:"¡Está en tu mano, {N}!",pt:'Está na sua mão, {N}!'},{p:"¡Gracias, Lari! ¡Estoy un poco nerviosa!",pt:'Obrigada, Lari! Estou um pouco nervosa!',cara:'feliz'});
CENAS[4].leva[2]=["¿Dónde está mi tarjeta?",'Cadê o meu crachá?'];
Object.assign(CENAS[5],{bg:'casa',onde:'La casa de Lucía'});
CENAS[5].passos[0]={l:"Es viernes por la noche, después de la reunión. ¡Todos están en casa de Lucía! Es la última escena. ¡Acción!",pt:'É sexta à noite, depois da reunião. Todo mundo está na casa da Lucía! É a última cena. Ação!'};
ERROS[0].passos[2]={p:"¡Mateo! ¡Son las ocho de la mañana! ¡Hoy hay predicación!",pt:'Mateo! São oito da manhã! Hoje tem campo!',cara:'feliz'};
ERROS[2]={bg:'salao',nome:'Toma falsa 3',pt:'Erro de gravação 3',em:['p','lari'],passos:[{p:"Lari, ¿estás lista para la reunión?",pt:'Lari, você está pronta pra reunião?'},{l:"¡Sí, estoy lista!",pt:'Sim, estou pronta!',cara:'feliz'},{p:"¡Tus zapatos! ¡Uno es azul y el otro es negro!",pt:'Os seus sapatos! Um é azul e o outro é preto!',cara:'oh'}]};
/* roupa de reunião e de campo: saia nas irmãs, terno nos irmãos */
L.jw=1;for(const k in ELENCO){const e=ELENCO[k];if(!e.homem)e.saia=1}
{const T={harry:['#2F4358','#56061D'],oliver:['#4A4038','#1F5C57'],luca:['#2c3440','#B23A48'],mateo:['#33303a','#C9A04A'],diego:['#022E4C','#669BBC'],leo:['#2F4358','#1F5C57']};for(const k in T)Object.assign(ELENCO[k],{roupa:'terno',cor:T[k][0],cor2:T[k][1]})}
