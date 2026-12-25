/* ===== versão JW: glosas tiradas do caderno JW do Módulo 1 ===== */
L.chave='clackfilme1lijw';L.salao='Salão do Reino';
CENAS[0].passos[2]={l:"Que luz linda! É sábado cedo: primeiro o café, depois a pregação. Essa é a Bia, ela é surda. E ela está olhando pro outro lado..."};
CENAS[0].passos.push({l:"Ih, são nove horas! Vocês estão atrasadas pra pregação. Corre!"},{p:"BIA! OBRIGADA! TCHAU, LARI!",pt:'Bia! Obrigada! Tchau, Lari!',cara:'oh'});
Object.assign(CENAS[1],{bg:'salao',onde:'O Salão do Reino'});
CENAS[1].passos[0]={l:"É quinta à noite, antes da reunião. A Bia quer te apresentar umas pessoas. Ação!"};
CENAS[1].passos[1]={q:'bia',t:"ELA J-Ú-L-I-A. ELA PIONEIRA.",pt:'Ela é a Júlia. Ela é pioneira.'};
CENAS[2].passos[0]={l:"Chegou gente de todo lugar pro congresso internacional! Ação!"};
{const p=CENAS[2].passos,i=p.findIndex(s=>s.t&&s.t.includes('Y-U-K-I'));p[i]={...p[i],t:"ELA Y-U-K-I. IRMÃ NOVA.",pt:'Ela é a Yuki. É uma irmã nova.'};p[p.length-1]={...p[p.length-1],t:"NÓS FAMÍLIA!",pt:'Nós somos uma família!'}}
CENAS[3]={nome:'A casa número 12',bg:'casa12',onde:'A rua das Flores',em:['p','bia','rosa'],passos:[
 {l:"É sábado, na pregação. Você e a Bia batem na casa número 12. E a dona Rosa é surda! A Bia ficou toda feliz. Ação!"},
 {q:'bia',t:"OI! EU BIA. PRAZER!",pt:'Oi! Eu sou a Bia. Prazer!',cara:'feliz'},
 {p:"OI! EU NOME {S}. PRAZER!",pt:'Oi! Meu nome é {N}. Prazer!'},
 {q:'rosa',t:"PRAZER! IDADE VOCÊ?",pt:'Prazer! Quantos anos você tem?',cara:'qual',gato:1},
 {op:[["IDADE 2-5.",'Eu tenho 25 anos.'],["IDADE 3-4.",'Eu tenho 34 anos.'],["IDADE 4-8.",'Eu tenho 48 anos.']]},
 {l:"E a dona Rosa, quantos anos tem? Olhe bem!"},{d:'preco'},
 {q:'rosa',t:"EU IDADE 8-2!",pt:'Eu tenho 82 anos!',cara:'feliz'},
 {q:'rosa',t:"REVISTA QUANTO-CUSTA?",pt:'Quanto custa a revista?',cara:'qual'},
 {q:'bia',t:"DINHEIRO NÃO. PRESENTE!",pt:'Não precisa pagar. É um presente!',cara:'feliz'},
 {l:"Ela quer que vocês voltem! Olhe o celular dela e anote."},{d:'fone'},
 {p:"OBRIGADA! TCHAU!",pt:'Obrigada! Tchau!',cara:'feliz'}],
 leva:[["IDADE VOCÊ?",'Com a testa franzida'],["IDADE 3-4.",'Eu tenho 34 anos. (sem ter e sem ano)'],["DINHEIRO NÃO. PRESENTE!",'Não precisa pagar. É um presente!']]};
L.preco={q:'rosa',a:'82',m:'#',o:[28,82,12],c:'82',t:['Quantos anos a dona Rosa tem?'],d:['Olhe a ordem: primeiro o 8, depois o 2.']};
Object.assign(L.fone,{q:'rosa',t:['O celular da dona Rosa']});
CENAS[4].passos[2]={l:"Ótimo! É a semana do congresso e este é o seu hotel. A recepcionista também é surda. Ação!",em:['recepf','p']};
Object.assign(CENAS[5],{bg:'casa',onde:'A casa da Bia'});
CENAS[5].passos[0]={l:"É sexta à noite, depois da reunião, e tem lanche na casa da Bia! É a última cena. Ação!"};
ERROS[1]={bg:'casa12',nome:'Erro de gravação 2',em:['p','rosa'],passos:[{q:'rosa',t:"EU IDADE 8-2!",pt:'Eu tenho 82 anos!',mia:1,cara:'feliz'},{p:"GATO IDADE?",pt:'E o gato, quantos anos tem?',mia:1,cara:'qual'}]};
/* roupa de reunião e de campo: saia nas irmãs, terno nos irmãos */
L.jw=1;for(const k in ELENCO){const e=ELENCO[k];if(!e.homem)e.saia=1}
{const T={harry:['#2F4358','#56061D'],oliver:['#4A4038','#1F5C57'],luca:['#2c3440','#B23A48'],mateo:['#33303a','#C9A04A'],diego:['#022E4C','#669BBC'],leo:['#2F4358','#1F5C57']};for(const k in T)Object.assign(ELENCO[k],{roupa:'terno',cor:T[k][0],cor2:T[k][1]})}
