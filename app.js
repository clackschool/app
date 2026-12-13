// App das alunas · Clack School
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect,
  signInWithEmailAndPassword, createUserWithEmailAndPassword, sendEmailVerification,
  sendPasswordResetEmail, signOut
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, serverTimestamp, query, where
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const $ = (id) => document.getElementById(id);
const TELAS = ['carregando', 'config', 'login', 'verificar', 'bloqueada', 'inicio', 'admin', 'ebook'];
function mostrar(nome) {
  TELAS.forEach((t) => { $('tela-' + t).hidden = t !== nome; });
  window.scrollTo(0, 0);
}

// ---------- catálogo de cadernos ----------
// slides: link do PDF no Drive (qualquer pessoa com o link pode ver). Vazio = botão escondido.
const EBOOKS = {
  'hello-aula1': {
    titulo: 'Hello! · Aula 1',
    sub: 'Alfabeto e cumprimentos',
    idioma: 'Inglês · Módulo 1',
    capa: '#669BBC',
    capaTexto: 'Hello!',
    total: 50, // número aproximado de respostas do caderno, pra barra de progresso
    init: () => window.initEbookHello,
    slides: 'slides/hello-aula1.html',
    idioma: 'ingles', nivel: 'A1', modulo: 1, moduloNome: 'Hello!', aula: 1, aulaNome: 'Alfabeto e cumprimentos', versao: 'normal',
  },
  'hello-aula1-jw': {
    titulo: 'Hello! · Aula 1',
    sub: 'Alfabeto e cumprimentos · edição JW',
    idioma: 'Inglês · Módulo 1 · JW',
    capa: '#56061D',
    capaTexto: 'Hello!',
    total: 50,
    init: () => window.initEbookHelloJW,
    slides: 'slides/hello-aula1-jw.html',
    idioma: 'ingles', nivel: 'A1', modulo: 1, moduloNome: 'Hello!', aula: 1, aulaNome: 'Alfabeto e cumprimentos', versao: 'jw',
  },
};
// pastas: idioma › nível › módulo › aulas
const IDIOMAS = [
  { id: 'ingles', nome: 'Inglês', cor: '#669BBC', tinta: '#022E4C' },
  { id: 'espanhol', nome: 'Espanhol', cor: '#56061D', tinta: '#F8F3E8' },
  { id: 'libras', nome: 'Libras', cor: '#E0BC58', tinta: '#56061D' },
];
const NIVEIS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
let pasta = []; // caminho aberto: [idioma, nivel, modulo]

// cadernos de cada versão (a ordem é a ordem das aulas)
const TRILHA = { normal: ['hello-aula1'], jw: ['hello-aula1-jw'] };
function cadernosDa(f) { return f ? TRILHA[f.jw ? 'jw' : 'normal'] : Object.keys(EBOOKS); }
const ROTULOS_HELLO = {
  ex2_1: 'Ex. 2 · How is Emily on Monday?',
  ex2_2: 'Ex. 2 · Who does she meet on Tuesday?',
  ex2_3: 'Ex. 2 · What does she say at the party?',
  ex2_4: 'Ex. 2 · When does she say "Good night"? Why?',
  ex2_5: 'Ex. 2 · O que mudou na Emily (e em você)?',
  ex8_txt: 'Ex. 8 · Mensagem pra colega nova',
};

// ---------- relatório completo do caderno Hello! · Aula 1 ----------
const H = {
  titulo: 'Hello! · Aula 1', t2: 'A semana da Emily', t4: 'A ligação pra Chicago', t6: 'Siglas', t8: 'Mensagem pra colega nova',
  ex1: [['Sua chefe, às 8h da manhã', 'Good morning'], ['Chegando num jantar às 20h', 'Good evening'],
        ['Uma reunião às 15h', 'Good afternoon'], ['Indo dormir', 'Good night'],
        ['Uma amiga, a qualquer hora', 'Hi'], ['Saindo do escritório às 23h', 'Good night']],
  ex2: [['ex2_1', 'How is Emily on Monday?'], ['ex2_2', 'Who does she meet on Tuesday?'],
        ['ex2_3', 'What does she say at the party?'], ['ex2_4', 'When does she say "Good night"? Why?'],
        ['ex2_5', 'O que mudou na Emily do começo pro fim da semana? E em você?']],
  ex3: [['A chefe, no primeiro dia de trabalho, às 9h', 'Good morning'], ['A melhor amiga, no direct', 'Hey!'],
        ['O médico, às 15h', 'Good afternoon'], ['Um cliente, num e-mail de manhã', 'Good morning']],
  ex4: [['Emily: Hi, Mom! Good ___!', 'evening'], ['Mom: Good ___, honey!', 'afternoon'],
        ["Emily: I'm so ___.", 'tired'], ['Mom: ___ are you?', 'how'],
        ["Emily: I'm tired, but I'm ___.", 'happy'], ['Mom: Good ___, sweetie.', 'night']],
  ex5: [['A', 'ÊI'], ['E', 'Í'], ['G', 'Í'], ['J', 'ÊI'], ['F', 'É'], ['I', 'ÁI'], ['O', 'ÔU'], ['W', 'IÚ'], ['R', 'ÁR'], ['Y', 'ÁI']],
  ex6: [['ASAP', 'o mais rápido possível'], ['BFF', 'melhores amigas'], ['LOL', 'rindo alto, kkkk'], ['DIY', 'faça você mesma']],
  checks: [['ex7_ok', 'Ex. 7 · Fez o shadowing 3 vezes'],
           ['ex8_c1', 'Ex. 8 · Cumprimento certo pra hora'], ['ex8_c2', 'Ex. 8 · Como está e por quê'], ['ex8_c3', 'Ex. 8 · Nome soletrado'],
           ['ex9_a', 'Ex. 9 · Mandou o áudio'], ['ex9_v', 'Ex. 9 · Mandou o vídeo (opcional)'],
           ['ex9_d1', 'Desafio · 1ª pessoa'], ['ex9_d2', 'Desafio · 2ª pessoa'], ['ex9_d3', 'Desafio · 3ª pessoa'],
           ['fim1', 'Consegue cumprimentar em qualquer hora'], ['fim2', 'Consegue dizer como está, com porquê'],
           ['fim3', 'Consegue soletrar o nome'], ['fim4', 'Consegue pedir pra repetir ou soletrar']],
};
const H_JW = Object.assign({}, H, {
  titulo: 'Hello! · Aula 1 · JW', t2: 'A semana da Ana', t4: 'A irmã que veio de Londres', t6: 'Qual é o livro?', t8: 'Mensagem pra irmã nova',
  ex1: [['Sua chefe, às 8h da manhã', 'Good morning'], ['Chegando na reunião de quinta, às 19h30', 'Good evening'],
        ['Encontrando uma irmã no congresso, às 14h', 'Good afternoon'], ['O grupo de campo, sábado às 9h', 'Good morning'],
        ['Uma amiga, a qualquer hora', 'Hi'], ['Saindo da reunião, às 21h30', 'Good night']],
  ex2: [['ex2_1', 'How is Ana on Monday?'], ['ex2_2', 'Where does she go on Thursday evening?'],
        ['ex2_3', 'What does she say to her group on Saturday?'], ['ex2_4', 'When does she say "Good night"?'],
        ['ex2_5', 'Como é a sua semana? Em que dias você diria Good evening na congregação?']],
  ex3: [['A chefe, no primeiro dia de trabalho, às 9h', 'Good morning'], ['A melhor amiga da congregação, no WhatsApp', 'Hey!'],
        ['Um morador que abre a porta no campo, às 15h', 'Good afternoon'], ['Um cliente, num e-mail de manhã', 'Good morning']],
  ex4: [['Ana: Good ___! Welcome to our congregation!', 'evening'], ["Grace: I'm ___ London.", 'from'],
        ['Ana: ___ are you?', 'how'], ["Grace: I'm ___, but…", 'tired'], ["Grace: …but I'm ___.", 'happy'],
        ['Ana: Nice to ___ you too!', 'meet']],
  ex6: [['G-E-N-E-S-I-S', 'Gênesis'], ['P-S-A-L-M-S', 'Salmos'], ['A-C-T-S', 'Atos'], ['J-O-H-N', 'João']],
  checks: H.checks.concat([['fim5', 'Consegue receber uma irmã estrangeira na reunião']]),
});
function normR(s) { return (s || '').toLowerCase().replace(/[!?.,]/g, '').trim(); }
function linhaCorrigida(pergunta, resposta, certa) {
  if (!resposta) return '<li>' + esc(pergunta) + ' → <span class="vazio">não respondeu</span></li>';
  const ok = normR(resposta) === normR(certa);
  return '<li>' + esc(pergunta) + ' → <b>' + esc(resposta) + '</b> ' +
    (ok ? '<span class="ok">✓</span>' : '<span class="no">✗</span> <small>(certo: ' + esc(certa) + ')</small>') + '</li>';
}
function blocoCorrigido(titulo, itens, pegar) {
  let ok = 0, feitas = 0, html = '';
  itens.forEach((it, i) => {
    const r = pegar(i);
    if (r) { feitas++; if (normR(r) === normR(it[1])) ok++; }
    html += linhaCorrigida(it[0], r, it[1]);
  });
  return '<h4>' + titulo + ' · ' + ok + ' de ' + itens.length + ' certas</h4><ul>' + html + '</ul>';
}
function relatorioHello(c, D) {
  const H = D;
  const n = contar(c);
  if (!n) return '<p>Ela ainda não respondeu nada.</p>';
  let h = '<p><b>' + H.titulo + '</b> · ' + n + ' respostas salvas</p>';
  h += blocoCorrigido('Ex. 1 · Que horas são?', H.ex1, (i) => c['ex1_' + i]);
  h += '<h4>Ex. 2 · ' + H.t2 + '</h4><ul>';
  H.ex2.forEach(([k, p]) => {
    h += '<li>' + esc(p) + (c[k] ? '<div class="texto">' + esc(c[k]) + '</div>' : ' → <span class="vazio">não respondeu</span>') + '</li>';
  });
  h += '</ul>';
  h += blocoCorrigido('Ex. 3 · Formal ou informal?', H.ex3, (i) => c['ans_' + i]);
  h += blocoCorrigido('Ex. 4 · ' + H.t4, H.ex4, (i) => c['ans_' + (4 + i)]);
  h += blocoCorrigido('Ex. 5 · Famílias de som', H.ex5.map(([l, f]) => ['Letra ' + l, f]), (i) => c['ans_' + (10 + i)]);
  h += blocoCorrigido('Ex. 6 · ' + H.t6, H.ex6, (i) => c['ans_' + (20 + i)]);
  h += '<h4>Ex. 8 · ' + H.t8 + '</h4>' +
    (c.ex8_txt ? '<div class="texto">' + esc(c.ex8_txt) + '</div>' : '<p class="vazio">não escreveu</p>');
  h += '<h4>Tarefas e autoavaliação</h4><ul>';
  H.checks.forEach(([k, p]) => { h += '<li>' + (c[k] ? '<span class="ok">✓</span> ' : '<span class="vazio">☐</span> ') + esc(p) + '</li>'; });
  h += '</ul>';
  return h;
}

// ---------- configuração ----------
const cfg = window.CLACK_FIREBASE_CONFIG || {};
const ADMIN = (window.CLACK_ADMIN_EMAIL || '').toLowerCase();
if (!cfg.apiKey || cfg.COLE_AQUI) {
  mostrar('config');
  throw new Error('Falta a configuração do Firebase em config.js');
}
const app = initializeApp(cfg);
const auth = getAuth(app);
auth.languageCode = 'pt';
const db = getFirestore(app);

let usuaria = null;     // usuário do Firebase
let ficha = null;       // dados da aluna (alunas/{email})
let ehAdmin = false;
let ehProf = false;     // professora cadastrada
let fichaProf = null;
let painel = 'admin';   // 'admin' ou 'prof'
const cadernos = {};    // ebookId -> { store, iniciado }

$('linkZap').href = 'https://wa.me/' + (window.CLACK_WHATSAPP || '') + '?text=' +
  encodeURIComponent('Oi! Quero acesso ao app da Clack.');

// ---------- mensagens em português ----------
function erroPT(e) {
  const c = (e && e.code) || '';
  const m = {
    'auth/invalid-email': 'Esse e-mail não parece certo. Confere?',
    'auth/missing-password': 'Faltou a senha.',
    'auth/weak-password': 'A senha precisa ter pelo menos 6 caracteres.',
    'auth/email-already-in-use': 'Esse e-mail já tem conta. Use "Já tenho senha".',
    'auth/invalid-credential': 'E-mail ou senha não conferem. Tenta de novo ou use "Esqueci minha senha".',
    'auth/wrong-password': 'Senha errada. Tenta de novo ou use "Esqueci minha senha".',
    'auth/user-not-found': 'Não achamos esse e-mail. É seu primeiro acesso?',
    'auth/too-many-requests': 'Muitas tentativas. Espera uns minutinhos e tenta de novo.',
    'auth/popup-closed-by-user': 'A janela do Google fechou antes de terminar. Tenta de novo.',
    'auth/network-request-failed': 'Parece que a internet caiu. Confere a conexão.',
    'auth/unauthorized-domain': 'Este endereço ainda não foi autorizado no Firebase.',
  };
  return m[c] || 'Algo deu errado. Tenta de novo daqui a pouco.';
}
function aviso(el, texto, tipo) {
  el.textContent = texto;
  el.className = 'msg ' + (tipo || 'erro');
  el.hidden = !texto;
}

// ---------- login ----------
let modo = 'entrar';
function setModo(m) {
  modo = m;
  $('abaEntrar').classList.toggle('on', m === 'entrar');
  $('abaPrimeiro').classList.toggle('on', m === 'primeiro');
  $('abaEntrar').setAttribute('aria-selected', m === 'entrar');
  $('abaPrimeiro').setAttribute('aria-selected', m === 'primeiro');
  $('btnEmail').textContent = m === 'entrar' ? 'Entrar' : 'Criar minha senha';
  $('senha').autocomplete = m === 'entrar' ? 'current-password' : 'new-password';
  aviso($('msgLogin'), '');
}
$('abaEntrar').onclick = () => setModo('entrar');
$('abaPrimeiro').onclick = () => setModo('primeiro');

$('btnGoogle').onclick = async () => {
  aviso($('msgLogin'), '');
  const prov = new GoogleAuthProvider();
  prov.setCustomParameters({ prompt: 'select_account' });
  try {
    await signInWithPopup(auth, prov);
  } catch (e) {
    if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, prov);
    } else {
      aviso($('msgLogin'), erroPT(e));
    }
  }
};

$('formEmail').onsubmit = async (ev) => {
  ev.preventDefault();
  const email = $('email').value.trim();
  const senha = $('senha').value;
  aviso($('msgLogin'), '');
  $('btnEmail').disabled = true;
  try {
    if (modo === 'entrar') {
      await signInWithEmailAndPassword(auth, email, senha);
    } else {
      const cred = await createUserWithEmailAndPassword(auth, email, senha);
      await sendEmailVerification(cred.user);
    }
  } catch (e) {
    aviso($('msgLogin'), erroPT(e));
  } finally {
    $('btnEmail').disabled = false;
  }
};

$('btnEsqueci').onclick = async () => {
  const email = $('email').value.trim();
  if (!email) { aviso($('msgLogin'), 'Escreve seu e-mail no campo acima e toca de novo em "Esqueci minha senha".'); return; }
  try {
    await sendPasswordResetEmail(auth, email);
    aviso($('msgLogin'), 'Pronto! Mandamos um link pra criar uma senha nova. Olha no spam também.', 'ok');
  } catch (e) {
    aviso($('msgLogin'), erroPT(e));
  }
};

document.querySelectorAll('[data-sair]').forEach((b) => { b.onclick = () => signOut(auth); });

// ---------- confirmar e-mail ----------
$('btnReenviar').onclick = async () => {
  try {
    await sendEmailVerification(auth.currentUser);
    aviso($('msgVerificar'), 'Mandamos de novo! Olha no spam também.', 'ok');
  } catch (e) { aviso($('msgVerificar'), erroPT(e)); }
};
$('btnJaConfirmei').onclick = async () => {
  await auth.currentUser.reload();
  if (auth.currentUser.emailVerified) {
    await auth.currentUser.getIdToken(true);
    entrar(auth.currentUser);
  } else {
    aviso($('msgVerificar'), 'Ainda não chegou a confirmação. Toca no link do e-mail e tenta de novo.');
  }
};
$('btnTentarDeNovo').onclick = () => { if (auth.currentUser) entrar(auth.currentUser); };

// ---------- estado de login ----------
onAuthStateChanged(auth, (u) => {
  usuaria = u;
  Object.keys(cadernos).forEach((k) => delete cadernos[k]);
  ebookAberto = null;
  if ($('ebookHost')) $('ebookHost').innerHTML = '';
  if (!u) { ficha = null; ehAdmin = false; ehProf = false; fichaProf = null; mostrar('login'); return; }
  entrar(u);
});

async function entrar(u) {
  if (!u.emailVerified) {
    $('emailVerificar').textContent = u.email;
    mostrar('verificar');
    return;
  }
  const email = (u.email || '').toLowerCase();
  ehAdmin = email === ADMIN;
  mostrar('carregando');
  ficha = null;
  try {
    const snap = await getDoc(doc(db, 'alunas', email));
    if (snap.exists()) ficha = snap.data();
  } catch (e) { /* sem permissão = não liberada */ }
  fichaProf = null;
  try {
    const sp = await getDoc(doc(db, 'professoras', email));
    if (sp.exists()) fichaProf = sp.data();
  } catch (e) { /* não é professora */ }
  ehProf = !!fichaProf;

  if (!ficha && !ehAdmin && ehProf) { abrirInicio(); return; }
  if (!ficha && !ehAdmin) {
    $('emailBloqueado').textContent = u.email;
    mostrar('bloqueada');
    return;
  }
  if (ficha && !ehAdmin) {
    updateDoc(doc(db, 'alunas', email), { uid: u.uid, ultimoAcesso: serverTimestamp() }).catch(() => {});
  }
  abrirInicio();
}

// ---------- início ----------
async function abrirInicio() {
  const nome = (ficha && ficha.nome) || (fichaProf && fichaProf.nome) || (ehAdmin ? 'Lari' : '') || (usuaria.displayName || '').split(' ')[0] || 'aluna';
  $('nomeAluna').textContent = nome.split(' ')[0];
  const equipe = (ehAdmin || ehProf) && !ficha;
  $('tituloInicio').innerHTML = equipe ? 'Materiais <span class="hl">das aulas</span>' : 'Seus <span class="hl">cadernos</span>';
  $('textoInicio').textContent = equipe
    ? 'Tudo organizado por idioma, nível e módulo.'
    : 'Toque no caderno pra abrir. Tudo o que você responde fica salvo na sua conta.';
  $('btnAdmin').hidden = !ehAdmin;
  $('btnProf').hidden = !ehProf;
  $('avisoAdmin').hidden = !((ehAdmin || ehProf) && !ficha);
  $('avisoAdmin').innerHTML = (ehProf && !ehAdmin)
    ? 'Escolha o idioma, o nível e o módulo. Em cada aula tem o <b>caderno</b> (do jeitinho que a aluna vê) e os <b>slides</b> pra apresentar, com botão de tela cheia. Pra acompanhar as respostas das suas alunas, toque em <b>Minhas alunas</b>, lá em cima.'
    : 'Escolha o idioma, o nível e o módulo. No caderno da conta da escola as respostas ficam salvas só neste aparelho; pra testar como aluna, libere outro e-mail seu em <b>Gestão</b>.';
  if ((ehAdmin || ehProf) && !ficha) { mostrar('inicio'); desenharPastas(); return; }
  const ids = cadernosDa(ficha);
  const lista = $('listaEbooks');
  lista.innerHTML = '';
  for (const id of ids) {
    const e = EBOOKS[id];
    if (!e) continue;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ebook-card';
    b.innerHTML =
      '<span class="capinha" style="background:' + e.capa + '">' + e.capaTexto + '</span>' +
      '<span style="flex:1"><small>' + e.idioma + '</small><b>' + e.titulo + '</b>' +
      '<span style="display:block;font-weight:600">' + e.sub + '</span>' +
      '<span class="barra"><i></i></span><span class="prog">Carregando…</span></span>';
    b.onclick = () => abrirEbook(id);
    lista.appendChild(b);
    if ((ehAdmin || ehProf) && !ficha && e.slides) {
      const bar = document.createElement('div');
      bar.className = 'acoes-equipe';
      bar.innerHTML = '<a class="btn ouro" href="' + e.slides + '" target="_blank" rel="noopener">▶ Apresentar os slides</a>';
      lista.appendChild(bar);
    }
    carregarCaderno(id).then((store) => {
      const n = contar(store);
      const pct = Math.min(100, Math.round((n / e.total) * 100));
      b.querySelector('.barra i').style.width = pct + '%';
      b.querySelector('.prog').textContent = n ? (n + ' respostas salvas') : 'Ainda não começou. Bora?';
    });
  }
  mostrar('inicio');
}
function contar(store) {
  return Object.keys(store || {}).filter((k) => {
    const v = store[k];
    return v === true || (typeof v === 'string' && v.trim() !== '');
  }).length;
}

// ---------- caderno: carregar e salvar ----------
function chaveLocal(id) { return 'clack_' + id + '_' + (usuaria ? usuaria.uid : 'anon'); }
async function carregarCaderno(id) {
  if (cadernos[id]) return cadernos[id].store;
  let store = {};
  try { store = JSON.parse(localStorage.getItem(chaveLocal(id)) || '{}'); } catch (e) { store = {}; }
  if (ficha) {
    try {
      const snap = await getDoc(doc(db, 'usuarias', usuaria.uid, 'ebooks', id));
      if (snap.exists() && snap.data().campos) store = Object.assign(store, snap.data().campos);
    } catch (e) { /* fica com a cópia do aparelho */ }
  }
  cadernos[id] = { store };
  return store;
}

let timer = null;
function salvar(id) {
  const c = cadernos[id];
  try { localStorage.setItem(chaveLocal(id), JSON.stringify(c.store)); } catch (e) {}
  if (!ficha) { $('statusSalvo').textContent = 'Salvo neste aparelho'; return; }
  $('statusSalvo').textContent = 'Salvando…';
  clearTimeout(timer);
  timer = setTimeout(async () => {
    try {
      await setDoc(doc(db, 'usuarias', usuaria.uid, 'ebooks', id),
        { campos: c.store, email: (usuaria.email || '').toLowerCase(), atualizadoEm: serverTimestamp() }, { merge: true });
      $('statusSalvo').textContent = 'Salvo ✓';
    } catch (e) {
      $('statusSalvo').textContent = 'Sem internet · salvo no aparelho';
    }
  }, 700);
}

let ebookAberto = null;
async function abrirEbook(id) {
  const store = await carregarCaderno(id);
  if (ebookAberto !== id) {
    const host = $('ebookHost');
    host.innerHTML = '';
    host.appendChild($('tpl-' + id).content.cloneNode(true));
    EBOOKS[id].init()(store, () => salvar(id));
    ebookAberto = id;
    const ls = host.querySelector('#linkSlides');
    if (ls) {
      if (EBOOKS[id].slides) {
        ls.href = EBOOKS[id].slides;
        ls.removeAttribute('target');
        ls.onclick = (ev) => { ev.preventDefault(); abrirSlides(EBOOKS[id].slides); };
      } else ls.hidden = true;
    }
  }
  $('statusSalvo').textContent = ficha ? 'Salvo ✓' : 'Salvo neste aparelho';
  mostrar('ebook');
}
$('btnVoltarEbook').onclick = () => abrirInicio();
window.addEventListener('beforeunload', () => {
  Object.keys(cadernos).forEach((id) => {
    try { localStorage.setItem(chaveLocal(id), JSON.stringify(cadernos[id].store)); } catch (e) {}
  });
});

// ---------- área da Clack (dona) e das professoras ----------
let professoras = []; // [{email, nome}]
function abrirPainel(qual) {
  painel = qual;
  const dona = qual === 'admin';
  $('abasAdmin').hidden = !dona;
  $('formAdd').hidden = !dona;
  $('tituloAdmin').innerHTML = dona ? 'Liberar <span class="hl">alunas</span>' : 'Suas <span class="hl">alunas</span>';
  $('textoAdmin').textContent = dona
    ? 'Só entra no app quem estiver nesta lista. Quando a aluna sair da escola, é só tirar o acesso.'
    : 'Aqui aparecem as alunas que a Clack colocou com você. Toque em "Ver respostas" pra acompanhar o caderno de cada uma.';
  $('btnVoltarAdmin').textContent = '← Início';
  $('marcaAdmin').textContent = dona ? 'GESTÃO' : 'MINHAS ALUNAS';
  trocarAba('alunas');
  mostrar('admin');
}
$('btnAdmin').onclick = () => abrirPainel('admin');
$('btnProf').onclick = () => abrirPainel('prof');
$('btnVoltarAdmin').onclick = () => abrirInicio();
function trocarAba(aba) {
  if (painel === 'admin') {
    $('tituloAdmin').innerHTML = aba === 'alunas' ? 'Liberar <span class="hl">alunas</span>' : 'Cadastrar <span class="hl">professoras</span>';
    $('textoAdmin').textContent = aba === 'alunas'
      ? 'Só entra no app quem estiver nesta lista. Quando a aluna sair da escola, é só tirar o acesso.'
      : 'A professora entra no app com o e-mail cadastrado aqui e vê só as alunas que você colocar com ela.';
  }
  $('abaAlunas').classList.toggle('on', aba === 'alunas');
  $('abaProfs').classList.toggle('on', aba === 'profs');
  $('secAlunas').hidden = aba !== 'alunas';
  $('secProfs').hidden = aba !== 'profs';
  if (aba === 'alunas') carregarProfs().then(listarAlunas);
  else carregarProfs().then(listarProfs);
}
$('abaAlunas').onclick = () => trocarAba('alunas');
$('abaProfs').onclick = () => trocarAba('profs');

async function carregarProfs() {
  if (painel !== 'admin') return;
  professoras = [];
  try {
    const sn = await getDocs(collection(db, 'professoras'));
    sn.forEach((d) => professoras.push({ email: d.id, ...d.data() }));
    professoras.sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR'));
  } catch (e) {}
  const sel = $('addProf');
  sel.innerHTML = '<option value="">sem professora ainda</option>' +
    professoras.map((p) => '<option value="' + esc(p.email) + '">' + esc(p.nome || p.email) + '</option>').join('');
}
function nomeProf(email) {
  const p = professoras.find((x) => x.email === email);
  return p ? (p.nome || p.email) : email;
}

$('formAdd').onsubmit = async (ev) => {
  ev.preventDefault();
  const nome = $('addNome').value.trim();
  const email = $('addEmail').value.trim().toLowerCase();
  const professora = $('addProf').value;
  const jw = $('addJW').checked;
  if (!nome || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    aviso($('msgAdd'), 'Preenche o nome e um e-mail válido.');
    return;
  }
  try {
    await setDoc(doc(db, 'alunas', email), { nome, professora, jw, ebooks: TRILHA[jw ? 'jw' : 'normal'], criadoEm: serverTimestamp() }, { merge: true });
    aviso($('msgAdd'), nome + ' foi liberada! Ela já pode entrar no app com ' + email + '.', 'ok');
    $('addNome').value = ''; $('addEmail').value = ''; $('addProf').value = ''; $('addJW').checked = false;
    listarAlunas();
  } catch (e) {
    aviso($('msgAdd'), 'Não deu pra liberar. Confere se você entrou com ' + ADMIN + '.');
  }
};

$('formProf').onsubmit = async (ev) => {
  ev.preventDefault();
  const nome = $('profNome').value.trim();
  const email = $('profEmail').value.trim().toLowerCase();
  if (!nome || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    aviso($('msgProf'), 'Preenche o nome e um e-mail válido.');
    return;
  }
  try {
    await setDoc(doc(db, 'professoras', email), { nome, criadoEm: serverTimestamp() }, { merge: true });
    aviso($('msgProf'), nome + ' foi cadastrada! Ela entra no app com ' + email + ' e vê as alunas que você colocar com ela.', 'ok');
    $('profNome').value = ''; $('profEmail').value = '';
    await carregarProfs(); listarProfs();
  } catch (e) {
    aviso($('msgProf'), 'Não deu pra cadastrar. Tenta de novo.');
  }
};

function dataBR(ts) {
  if (!ts || !ts.toDate) return 'ainda não entrou';
  const d = ts.toDate();
  return 'último acesso ' + d.toLocaleDateString('pt-BR') + ' às ' +
    d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function botaoTirar(btn, rotulo, acao) {
  btn.onclick = async () => {
    if (!btn.classList.contains('sim')) {
      btn.classList.add('sim');
      btn.textContent = 'Confirmar: ' + rotulo;
      setTimeout(() => { btn.classList.remove('sim'); btn.textContent = 'Tirar acesso'; }, 5000);
      return;
    }
    try { await acao(); } catch (e) { btn.textContent = 'Não deu. Tenta de novo.'; }
  };
}

async function listarProfs() {
  const box = $('listaProfs');
  box.innerHTML = '';
  if (!professoras.length) { box.innerHTML = '<p>Nenhuma professora cadastrada ainda.</p>'; return; }
  for (const p of professoras) {
    const el = document.createElement('div');
    el.className = 'aluna';
    el.innerHTML = '<div class="linha1"><div><b>' + esc(p.nome || p.email) + '</b><small>' + esc(p.email) + '</small></div></div>' +
      '<div class="acoes"><button type="button" class="mini perigo">Tirar acesso</button></div>';
    botaoTirar(el.querySelector('.perigo'), 'tirar o acesso de ' + (p.nome || p.email), async () => {
      await deleteDoc(doc(db, 'professoras', p.email));
      await carregarProfs(); listarProfs();
    });
    box.appendChild(el);
  }
}

async function listarAlunas() {
  const box = $('listaAlunas');
  box.innerHTML = '<p>Carregando…</p>';
  let snaps;
  const meuEmail = (usuaria.email || '').toLowerCase();
  try {
    snaps = painel === 'admin'
      ? await getDocs(collection(db, 'alunas'))
      : await getDocs(query(collection(db, 'alunas'), where('professora', '==', meuEmail)));
  } catch (e) { box.innerHTML = '<p class="msg erro">Não deu pra carregar a lista.</p>'; return; }
  box.innerHTML = '';
  if (snaps.empty) {
    box.innerHTML = painel === 'admin' ? '<p>Nenhuma aluna liberada ainda.</p>' : '<p>Ainda não tem aluna com você. A Clack vai colocar logo, logo!</p>';
    return;
  }
  const itens = [];
  snaps.forEach((s) => itens.push({ email: s.id, ...s.data() }));
  itens.sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR'));
  for (const a of itens) {
    const el = document.createElement('div');
    el.className = 'aluna';
    const prof = painel === 'admin'
      ? '<span class="chip">' + (a.professora ? 'com ' + esc(nomeProf(a.professora)) : 'sem professora') + '</span>' : '';
    const chipJW = a.jw ? '<span class="chip jw">JW</span>' : '';
    el.innerHTML =
      '<div class="linha1"><div><b>' + esc(a.nome || a.email) + '</b><small>' + esc(a.email) + ' · ' + dataBR(a.ultimoAcesso) + '</small>' + prof + chipJW + '</div></div>' +
      '<div class="acoes"><button type="button" class="mini" data-ver>Ver respostas</button>' +
      (painel === 'admin' ? '<select class="mini" data-prof aria-label="Professora"></select><button type="button" class="mini" data-jw>' + (a.jw ? 'Mudar pra versão normal' : 'Mudar pra versão JW') + '</button><button type="button" class="mini perigo" data-tirar>Tirar acesso</button>' : '') +
      '</div><div class="respostas" hidden></div>';
    const resp = el.querySelector('.respostas');
    el.querySelector('[data-ver]').onclick = async () => {
      if (!resp.hidden) { resp.hidden = true; return; }
      resp.hidden = false;
      if (!a.uid) { resp.innerHTML = '<p>Ela ainda não entrou no app.</p>'; return; }
      resp.innerHTML = '<p>Carregando…</p>';
      try {
        const id = a.jw ? 'hello-aula1-jw' : 'hello-aula1';
        const s = await getDoc(doc(db, 'usuarias', a.uid, 'ebooks', id));
        const campos = (s.exists() && s.data().campos) || {};
        resp.innerHTML = relatorioHello(campos, a.jw ? H_JW : H);
      } catch (e) { resp.innerHTML = '<p>Ela ainda não tem respostas salvas.</p>'; }
    };
    if (painel === 'admin') {
      const sel = el.querySelector('[data-prof]');
      sel.innerHTML = '<option value="">trocar professora…</option><option value="">sem professora</option>' +
        professoras.map((p) => '<option value="' + esc(p.email) + '">' + esc(p.nome || p.email) + '</option>').join('');
      sel.onchange = async () => {
        if (sel.selectedIndex === 0) return;
        try { await updateDoc(doc(db, 'alunas', a.email), { professora: sel.value }); listarAlunas(); }
        catch (e) { sel.selectedIndex = 0; }
      };
      el.querySelector('[data-jw]').onclick = async () => {
        const novo = !a.jw;
        try { await updateDoc(doc(db, 'alunas', a.email), { jw: novo, ebooks: TRILHA[novo ? 'jw' : 'normal'] }); listarAlunas(); }
        catch (e) {}
      };
      botaoTirar(el.querySelector('[data-tirar]'), 'tirar o acesso de ' + (a.nome || a.email), async () => {
        await deleteDoc(doc(db, 'alunas', a.email)); listarAlunas();
      });
    }
    box.appendChild(el);
  }
}

// ---------- slides dentro do app ----------
function abrirSlides(url) {
  let ov = $('slidesOverlay');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'slidesOverlay';
    ov.style.cssText = 'position:fixed;inset:0;z-index:100;background:#1b2833';
    ov.innerHTML = '<iframe title="Slides da aula" style="width:100%;height:100%;border:0" allow="fullscreen"></iframe>';
    document.body.appendChild(ov);
  }
  ov.querySelector('iframe').src = url + '?v=1';
  ov.hidden = false;
  document.body.style.overflow = 'hidden';
}
window.addEventListener('message', (e) => {
  if (e.data === 'fecharSlides' && $('slidesOverlay')) {
    $('slidesOverlay').hidden = true;
    $('slidesOverlay').querySelector('iframe').src = 'about:blank';
    document.body.style.overflow = '';
  }
});

// ---------- pastas de materiais (dona e professoras) ----------
function nomeIdioma(id) { return (IDIOMAS.find((i) => i.id === id) || {}).nome || id; }
function itensDe(filtro) { return Object.keys(EBOOKS).filter((k) => filtro(EBOOKS[k])); }
function desenharPastas() {
  const lista = $('listaEbooks');
  lista.innerHTML = '';
  const [idi, niv, mod] = pasta;
  // trilha (breadcrumb)
  const trilha = document.createElement('nav');
  trilha.className = 'trilha-pastas';
  trilha.setAttribute('aria-label', 'Onde você está');
  const partes = [['Materiais', 0]];
  if (idi) partes.push([nomeIdioma(idi), 1]);
  if (niv) partes.push([niv, 2]);
  if (mod) partes.push(['Módulo ' + mod, 3]);
  partes.forEach(([txt, nivelPasta], i) => {
    if (i) trilha.appendChild(document.createTextNode(' › '));
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = txt;
    b.disabled = i === partes.length - 1;
    b.onclick = () => { pasta = pasta.slice(0, nivelPasta); desenharPastas(); };
    trilha.appendChild(b);
  });
  lista.appendChild(trilha);

  const grade = document.createElement('div');
  grade.className = 'grade-pastas';
  lista.appendChild(grade);
  const pastaCard = (titulo, sub, cor, tinta, vazia, onclick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pasta' + (vazia ? ' vazia' : '');
    b.innerHTML = '<span class="aba" style="background:' + cor + '"></span>' +
      '<span class="corpo" style="background:' + cor + ';color:' + tinta + '"><b>' + titulo + '</b><small>' + sub + '</small></span>';
    if (vazia) b.disabled = true; else b.onclick = onclick;
    grade.appendChild(b);
  };

  if (!idi) {
    IDIOMAS.forEach((I) => {
      const n = itensDe((e) => e.idioma === I.id && e.versao === 'normal').length;
      pastaCard(I.nome, n ? n + (n === 1 ? ' aula' : ' aulas') : 'em breve', I.cor, I.tinta, false, () => { pasta = [I.id]; desenharPastas(); });
    });
    return;
  }
  const I = IDIOMAS.find((x) => x.id === idi);
  if (!niv) {
    NIVEIS.forEach((N) => {
      const mods = new Set(itensDe((e) => e.idioma === idi && e.nivel === N).map((k) => EBOOKS[k].modulo));
      pastaCard(N, mods.size ? mods.size + (mods.size === 1 ? ' módulo' : ' módulos') : 'em breve', I.cor, I.tinta, !mods.size,
        () => { pasta = [idi, N]; desenharPastas(); });
    });
    return;
  }
  if (!mod) {
    const mods = {};
    itensDe((e) => e.idioma === idi && e.nivel === niv).forEach((k) => { mods[EBOOKS[k].modulo] = EBOOKS[k].moduloNome; });
    Object.keys(mods).sort((x, y) => x - y).forEach((m) => {
      pastaCard('Módulo ' + m, mods[m], I.cor, I.tinta, false, () => { pasta = [idi, niv, Number(m)]; desenharPastas(); });
    });
    return;
  }
  // aulas do módulo
  grade.className = 'lista-aulas';
  const aulas = {};
  itensDe((e) => e.idioma === idi && e.nivel === niv && e.modulo === mod).forEach((k) => {
    const e = EBOOKS[k];
    (aulas[e.aula] = aulas[e.aula] || { nome: e.aulaNome })[e.versao] = k;
  });
  Object.keys(aulas).sort((x, y) => x - y).forEach((n) => {
    const A = aulas[n];
    const card = document.createElement('div');
    card.className = 'aula-card';
    let botoes = '';
    if (A.normal) {
      botoes += '<button type="button" class="mini" data-cad="' + A.normal + '">Caderno</button>' +
        (EBOOKS[A.normal].slides ? '<a class="mini" href="' + EBOOKS[A.normal].slides + '" target="_blank" rel="noopener">▶ Slides</a>' : '');
    }
    if (A.jw) {
      botoes += '<button type="button" class="mini jw" data-cad="' + A.jw + '">Caderno JW</button>' +
        (EBOOKS[A.jw].slides ? '<a class="mini jw" href="' + EBOOKS[A.jw].slides + '" target="_blank" rel="noopener">▶ Slides JW</a>' : '');
    }
    card.innerHTML = '<span class="num" style="background:' + I.cor + ';color:' + I.tinta + '">' + n + '</span>' +
      '<div class="info"><small>AULA ' + n + '</small><b>' + esc(A.nome) + '</b><div class="botoes">' + botoes + '</div></div>';
    card.querySelectorAll('[data-cad]').forEach((b) => { b.onclick = () => abrirEbook(b.dataset.cad); });
    grade.appendChild(card);
  });
}
