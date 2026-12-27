/* ===== versão JW: muda a história, com vida normal ===== */
L.chave='clackfilme3lijw';
const _pos=(c,t)=>{const i=CENAS[c].passos.findIndex(s=>(s.t||s.l||s.p)===t||s.f===t);if(i<0)throw Error('JW: '+t);return i},_poe=(c,t,n)=>CENAS[c].passos.splice(_pos(c,t),1,...n);
CENAS[0].passos[0]={l:"É sábado, seis da manhã. Hoje você e a Júlia vão juntas pro campo, e ela está muito... feliz. Ação!"};
CENAS[1].passos[0]={l:"O congresso em Libras começa hoje, e o trem sai daqui a pouco. E o Rafa? Boa pergunta. Ação!"};
CENAS[1].passos.find(s=>s.d==='toque').r[2]={t:"CONGRESSO, MEIO-DIA, ALMOÇAR.",pt:'No congresso, o almoço é ao meio-dia.',c:'h1200',dica:'Meio-dia: um doze e dois zeros!'};
CENAS[2].passos[0]={l:"É sábado, depois do campo. Quatro amigos, uma noite de jogos e nenhum dia livre. Ação!"};
{const r=CENAS[2].passos.find(s=>s.d==='toque').r;r[0]={t:"QUINTA, NOITE, REUNIÃO.",pt:'Na quinta à noite, tem reunião.',c:'d3n',i:'biblia',dica:'É QUINTA, e NOITE é a lua.'};r[1]={t:"SÁBADO, MANHÃ, NÓS CAMPO!",pt:'No sábado de manhã, a gente vai pro campo!',c:'d5m',i:'sapato',dica:'SÁBADO, de MANHÃ: olhe o sol.'}}
CENAS[3].passos[0]={l:"É domingo, depois da reunião. A Lia tem uma gata. Não, espera. A gata tem uma Lia! Faça um documentário. Ação!"};
_poe(3,"JANELA, ELA VER. R-A-F-A, ELA GOSTAR NÃO!",[{q:'lia',t:"EU BÍBLIA ESTUDAR, ELA SENTAR BÍBLIA! R-A-F-A, ELA GOSTAR NÃO!",pt:'Eu estudo a Bíblia, e ela senta em cima! E do Rafa ela não gosta!'}]);
CENAS[4].passos[0]={l:"É sexta à noite. A Bia faz um bolo pra domingo, depois da reunião. Mas tem um mistério! Detetive, ação!"};
_poe(5,"PRIMEIRO, CAFÉ. DEPOIS, ÔNIBUS. TARDE, ESTUDAR. NOITE, HORA 11, DORMIR!",[{d:'ordem',q:'susana',t:'Uma quinta normal: leia e toque nas ações, na ordem certa.',f:"PRIMEIRO, CAFÉ. DEPOIS, ÔNIBUS. NOITE, REUNIÃO. HORA 11, DORMIR!",g:[['xicara','CAFÉ'],['onibus','ÔNIBUS'],['biblia','REUNIÃO'],['lua','DORMIR']],dica:'PRIMEIRO... DEPOIS... NOITE...'}]);
_poe(5,"OI! NOME MEU S-U-S-A-N-A. DIA SEU COMEÇAR, HORA QUAL?",[{q:'susana',t:"OI! NOME MEU S-U-S-A-N-A. CONGREGAÇÃO SUA, EU NOVA. DIA SEU COMEÇAR, HORA QUAL?",pt:'Oi! Meu nome é Susana. Sou nova na sua congregação. Que horas o seu dia começa?',cara:'qual'}]);
CENAS[5].passos[0]={l:"A última cena! Uma amiga surda quer gravar um vídeo sobre o seu dia, e a estrela é você. Ação!"};
_poe(5,"OI! R-A-F-A EU. ATRASADO, EU NUNCA!",[{q:'rafa',t:"OI! R-A-F-A EU. REUNIÃO, ATRASADO, EU NUNCA!",pt:'Oi! Eu sou o Rafa. Eu nunca me atraso pra reunião!',em:['p','susana','rafa'],cara:'feliz',gato:1}]);
_poe(5,"OI! HOJE SEXTA! CASA SUA, NOITE JOGO!",[{q:'bia',t:"JOGO BÍBLIA! ELE ACORDAR CEDO, ORAR. LEÃO, DORMIR!",pt:'Jogo da Bíblia! Ele acorda cedo e ora. E os leões dormem do lado dele!',em:['bia','p','julia'],cara:'feliz'},
 {d:'certa',t:'Quem é? DIA, 3-VEZES, ELE ORAR.',o:['J-O-N-A-S','D-A-N-I-E-L','D-A-V-I'],certo:1,dica:'Leões, um rei e três orações todo dia!'},
 {p:"D-A-N-I-E-L! DIA, 3-VEZES, ELE ORAR!",pt:'É o Daniel! Ele orava três vezes por dia!',cara:'feliz'}]);
CENAS[5].passos.splice(_pos(5,"HOJE? FOLGA MINHA!"),1);
L.final.o[1][1]=["DEPOIS, EU BÍBLIA ESTUDAR. PARAR NUNCA!",'Depois, eu estudo a Bíblia. Nunca paro!'];
L.final.o[3][0]=["QUINTA, NOITE, EU REUNIÃO. DIA MEU!",'Na quinta à noite, eu vou à reunião. Este é o meu dia!'];
CENAS[5].leva[1]=["DIA, 3-VEZES, ELE ORAR.",'Três vezes por dia, ele ora.'];
/* saia nas irmãs, terno nos irmãos */
L.jw=1;for(const k in ELENCO){const e=ELENCO[k];if(!e.homem&&!e.cao)e.saia=1}
{const T={george:['#1F5C57','#E0BC58'],jorge:['#33303a','#C9A04A'],rafa:['#4A4038','#B23A48']};for(const k in T)Object.assign(ELENCO[k],{roupa:'terno',cor:T[k][0],cor2:T[k][1]})}
