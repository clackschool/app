// App das alunas · Clack School
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect,
  signInWithEmailAndPassword, createUserWithEmailAndPassword, sendEmailVerification,
  sendPasswordResetEmail, signOut
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, serverTimestamp, query, where, onSnapshot
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const $ = (id) => document.getElementById(id);
const TELAS = ['carregando', 'config', 'login', 'verificar', 'bloqueada', 'inicio', 'admin', 'ebook', 'ficha', 'gostos', 'filme'];
function mostrar(nome) {
  TELAS.forEach((t) => { $('tela-' + t).hidden = t !== nome; });
  window.scrollTo(0, 0);
}

// ---------- catálogo de cadernos (vem do catalogo.js) ----------
const EBOOKS = {};
Object.entries(window.CLACK_EBOOKS || {}).forEach(([id, e]) => {
  EBOOKS[id] = Object.assign({}, e, { init: () => window[e.init] });
});
// pastas: idioma › nível › módulo › aulas
const IDIOMAS = [
  { id: 'ingles', nome: 'Inglês', cor: '#669BBC', tinta: '#022E4C' },
  { id: 'espanhol', nome: 'Espanhol', cor: '#56061D', tinta: '#F8F3E8' },
  { id: 'libras', nome: 'Libras', cor: '#E0BC58', tinta: '#56061D' },
];
const NIVEIS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
let pasta = []; // caminho aberto: [idioma, nivel, modulo]
let pastaAluna = []; // caminho da aluna: [idioma, nivel, modulo]
// módulos de cada idioma (Plano A1): os que ainda não têm aula aparecem como "em breve"
const MODULOS = {
  ingles: { A1: ['Hello!', 'My World', 'My Day', 'Food & Drinks', 'Places', 'What I Can Do'] },
  espanhol: { A1: ['¡Hola!', 'Mi mundo', 'Mi día', 'Comida y bebidas', 'Lugares y ciudad', 'Lo que puedo hacer'] },
  libras: { A1: ['Olá!', 'Meu mundo', 'Meu dia', 'Comida e bebida', 'Lugares', 'O que eu gosto e sei fazer'] },
};
function ordemCaderno(a, b) {
  const A = EBOOKS[a], B = EBOOKS[b];
  return NIVEIS.indexOf(A.nivel) - NIVEIS.indexOf(B.nivel) || A.modulo - B.modulo || A.aula - B.aula;
}
// cadernos da aluna: idioma dela + versão (normal ou JW), na ordem das aulas
function trilhaDe(idioma, jw) {
  return Object.keys(EBOOKS).filter((k) => EBOOKS[k].idioma === idioma && EBOOKS[k].versao === (jw ? 'jw' : 'normal')).sort(ordemCaderno);
}
// idiomas que a aluna faz (pode ser mais de um)
function idiomasDe(f) { return (f && Array.isArray(f.idiomas) && f.idiomas.length) ? f.idiomas : [(f && f.idioma) || 'ingles']; }
function cadernosDa(f) {
  if (!f) return Object.keys(EBOOKS);
  const ids = [];
  IDIOMAS.forEach((I) => { if (idiomasDe(f).includes(I.id)) ids.push(...trilhaDe(I.id, !!f.jw)); });
  return ids;
}

// ---------- aulas liberadas pela professora ----------
// a aula vale pra versão normal e JW; aluna nova começa com tudo trancado
function chaveAula(id) { return id.replace(/-jw$/, ''); }
function liberadasDe(f) { return (f && Array.isArray(f.liberadas)) ? f.liberadas : []; }
function estaLiberada(f, id) { return liberadasDe(f).includes(chaveAula(id)); }

// ---------- relatório de respostas (montado a partir do próprio caderno) ----------
function normR(s) { return (s || '').toLowerCase().replace(/[!?.,¡¿]/g, '').replace(/\s+/g, ' ').trim(); }
// mesma tolerância do "Conferir" dos cadernos com mais de uma resposta certa (acento, apóstrofo e pontuação)
function normAlt(s) {
  return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2019`]/g, "'")
    .replace(/[!?.,:;()\u00a1\u00bf]/g, '').replace(/\s+/g, ' ').trim();
}
function relatorio(id, c) {
  const E = EBOOKS[id];
  const n = contar(c);
  let h = '<h4 style="margin-top:0">' + esc(E.titulo) + (E.versao === 'jw' ? ' · JW' : '') + '</h4>';
  if (!n) return h + '<p>Ela ainda não respondeu nada.</p>';
  h += '<p>' + n + ' respostas salvas</p>';
  const checks = [];
  E.rel.forEach((s) => {
    const certos = s.itens.filter((i) => i.t === 'certo');
    const textos = s.itens.filter((i) => i.t === 'texto');
    s.itens.filter((i) => i.t === 'check').forEach((i) => checks.push([s, i]));
    if (!certos.length && !textos.length) return;
    const nome = (s.tag ? s.tag.replace('EXERCÍCIO', 'Ex.') + ' · ' : '') + s.titulo;
    let ok = 0, corpo = '';
    certos.forEach((i) => {
      const r = c[i.k];
      if (!r) { corpo += '<li>' + esc(i.p) + ' → <span class="vazio">não respondeu</span></li>'; return; }
      const lib = E.idioma === 'libras', g = (x) => (lib && !/-/.test(x) ? window.clackGenero(x) : x); // na Libras, feminino e masculino valem igual
      const acertou = i.alt ? i.alt.some((a) => normAlt(g(a)) === normAlt(g(r))) : normR(g(r)) === normR(g(i.r));
      if (acertou) ok++;
      corpo += '<li>' + esc(i.p) + ' → <b>' + esc(r) + '</b> ' +
        (acertou ? '<span class="ok">✓</span>' + (E.idioma === 'espanhol' && ![].concat(i.alt || i.r).some((x) => normR(x) === normR(r)) ? ' <small>(faltou o acento: ' + esc(i.r) + ')</small>' : '') : '<span class="no">✗</span> <small>(certo: ' + esc(i.r) + ')</small>') + '</li>';
    });
    textos.forEach((i) => {
      corpo += '<li>' + esc(i.p) + (c[i.k] ? '<div class="texto">' + esc(c[i.k]) + '</div>' : ' → <span class="vazio">não respondeu</span>') + '</li>';
    });
    h += '<h4>' + esc(nome) + (certos.length ? ' · ' + ok + ' de ' + certos.length + ' certas' : '') + '</h4><ul>' + corpo + '</ul>';
  });
  if (checks.length) {
    h += '<h4>Tarefas e autoavaliação</h4><ul>';
    checks.forEach(([s, i]) => { h += '<li>' + (c[i.k] ? '<span class="ok">✓</span> ' : '<span class="vazio">☐</span> ') + esc(i.p) + '</li>'; });
    h += '</ul>';
  }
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
let pararFicha = null;   // para de acompanhar a ficha da aluna
let ehProf = false;     // professora cadastrada
let fichaProf = null;
let painel = 'admin';   // 'admin' ou 'prof'
const cadernos = {};    // ebookId -> { store, iniciado }

$('linkZap').href = 'https://wa.me/' + (window.CLACK_WHATSAPP || '') + '?text=' +
  encodeURIComponent('Oi! Quero acesso ao app da Clack.');
$('linkZapLogin').href = $('linkZap').href;
$('btnMostraEmail').onclick = () => { const c = $('caixaEmail'); c.hidden = !c.hidden; $('btnMostraEmail').setAttribute('aria-expanded', !c.hidden); if (!c.hidden) $('email').focus(); };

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

// ---------- meus filmes: o joguinho de cada módulo ----------
// a cena 1 abre junto com a Aula 1, a cena 2 com a Aula 2… a professora só libera a aula
const FILMES = [
  { id: 'hello', idioma: 'ingles', f: 'en', nivel: 'A1', modulo: 1, titulo: 'Hello! The movie' },
  { id: 'hola', idioma: 'espanhol', f: 'es', nivel: 'A1', modulo: 1, titulo: '¡Hola! La película' },
  { id: 'ola', idioma: 'libras', f: 'li', nivel: 'A1', modulo: 1, titulo: 'Olá! O filme' },
  { id: 'myworld', idioma: 'ingles', f: 'en', nivel: 'A1', modulo: 2, titulo: 'My World! The movie', pasta: 'm2/' },
  { id: 'mimundo', idioma: 'espanhol', f: 'es', nivel: 'A1', modulo: 2, titulo: '¡Mi mundo! La película', pasta: 'm2/' },
  { id: 'meumundo', idioma: 'libras', f: 'li', nivel: 'A1', modulo: 2, titulo: 'Meu mundo! O filme', pasta: 'm2/' },
  { id: 'myday', idioma: 'ingles', f: 'en', nivel: 'A1', modulo: 3, titulo: 'My Day! The movie', pasta: 'm3/' },
  { id: 'midia', idioma: 'espanhol', f: 'es', nivel: 'A1', modulo: 3, titulo: '¡Mi día! La película', pasta: 'm3/' },
  { id: 'meudia', idioma: 'libras', f: 'li', nivel: 'A1', modulo: 3, titulo: 'Meu dia! O filme', pasta: 'm3/' },
];
const filmesSalvos = {};
let filmeAberto = null, timerFilme = null;
function chaveFilme(F, jw) { return 'filme-' + F.id + (jw ? '-jw' : ''); }
function filmesDa(f) { return FILMES.filter((F) => idiomasDe(f).includes(F.idioma) && (F.modulo === 1 || liberadasDe(f).some((k) => k.startsWith(F.id + '-')))).sort((a, b) => b.modulo - a.modulo); } // o filme do módulo novo aparece quando a primeira aula dele é liberada
async function carregarFilme(F, jw) {
  const k = chaveFilme(F, jw);
  if (filmesSalvos[k]) return filmesSalvos[k];
  let d = {};
  try { d = JSON.parse(localStorage.getItem(chaveLocal(k)) || '{}'); } catch (e) { d = {}; }
  if (ficha) {
    try {
      const s = await getDoc(doc(db, 'usuarias', usuaria.uid, 'ebooks', k));
      if (s.exists()) { const n = s.data(), q = (x) => ((x.estado || {}).feitas || []).length; if (q(n) >= q(d)) d = { estado: n.estado || {}, capa: n.capa || '' }; }
    } catch (e) { /* fica com a cópia do aparelho */ }
  }
  return (filmesSalvos[k] = d);
}
async function gravarFilme() {
  const x = filmeAberto; if (!x || !x.mudou) return;
  clearTimeout(timerFilme); x.mudou = false;
  if (!ficha) return;
  try {
    await setDoc(doc(db, 'usuarias', usuaria.uid, 'ebooks', x.k), { estado: x.d.estado || {}, capa: x.d.capa || '', email: meuEmail(), atualizadoEm: serverTimestamp() });
    $('statusFilme').textContent = 'Salvo ✓';
  } catch (e) { x.mudou = true; $('statusFilme').textContent = 'Sem internet · salvo no aparelho'; }
}
async function abrirFilme(F, jw, comeco) {
  const k = chaveFilme(F, jw), d = await carregarFilme(F, jw), x = filmeAberto = { k, d, mudou: false };
  // a bonequinha é a mesma em todos os filmes dela
  if (!(d.estado || {}).b) {
    const outro = Object.values(filmesSalvos).find((o) => o !== d && o.estado && o.estado.b);
    d.estado = Object.assign({}, d.estado, outro ? { b: outro.estado.b, nome: outro.estado.nome } : {});
  }
  const guarda = () => {
    try { localStorage.setItem(chaveLocal(k), JSON.stringify(d)); } catch (e) {}
    x.mudou = true; $('statusFilme').textContent = ficha ? 'Salvando…' : 'Salvo neste aparelho';
    clearTimeout(timerFilme); timerFilme = setTimeout(gravarFilme, 900);
  };
  window.CLACK_FILME = {
    estado: d.estado, nome: ficha ? chamar(ficha) : ehAdmin ? 'Lari' : fichaProf ? chamar(fichaProf) : '', comeco, livre: !ficha,
    aberta: (n) => !ficha || liberadasDe(ficha).includes(F.id + '-aula' + n),
    salvar: (e) => { d.estado = e; guarda(); },
    capa: (c) => { d.capa = c; guarda(); },
  };
  $('statusFilme').textContent = '';
  $('filmeHost').innerHTML = '<iframe title="' + esc(F.titulo) + '" allow="autoplay; web-share; clipboard-write" src="filmes/' + (F.pasta || '') + 'index.html?f=' + F.f + (jw ? '&jw=1' : '') + '"></iframe>';
  mostrar('filme');
}
async function fecharFilme() {
  if (!filmeAberto) return;
  $('filmeHost').innerHTML = ''; window.CLACK_FILME = null;
  await gravarFilme(); filmeAberto = null;
}
$('btnVoltarFilme').onclick = async () => { await fecharFilme(); abrirInicio(); };
window.addEventListener('pagehide', () => { gravarFilme(); });

function capaDe(F, d, jw) { return /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d.capa || '') ? d.capa : 'filmes/' + F.id + (jw ? '-jw' : '') + '.jpg'; }
function cartoesFilmes(onde, lista) {
  const jw = !!ficha.jw, s = sec(onde, 'Meus filmes', 'meusFilmes'), g = document.createElement('div');
  g.className = 'n-mfs'; s.appendChild(g);
  lista.forEach(({ F, d }) => {
    const feitas = ((d.estado || {}).feitas || []), n = feitas.length, fim = n >= 6, prox = [1, 2, 3, 4, 5, 6].find((q) => !feitas.includes(q - 1)), ab = !fim && liberadasDe(ficha).includes(F.id + '-aula' + prox);
    const el = document.createElement('div'); el.className = 'n-mf';
    el.innerHTML = '<div class="ct' + (fim ? ' fim' : '') + '"><img alt="" src="' + capaDe(F, d, jw) + '">' + (fim ? '' : '<i>' + (n ? n + ' de 6<br>cenas' : 'A estrela<br>é você') + '</i>') + '</div>' +
      '<div>' + (ab ? '<span class="nv">' + (n ? 'Cena nova!' : 'Estreia!') + '</span>' : fim ? '<span class="nv ok">Filme pronto!</span>' : '') + '<b>' + esc(F.titulo) + '</b><p>Módulo ' + F.modulo + (idiomasDe(ficha).length > 1 ? ' · ' + nomeIdioma(F.idioma) : '') + '</p>' +
      '<div class="bl" aria-hidden="true">' + [0, 1, 2, 3, 4, 5].map((q) => '<u' + (feitas.includes(q) ? ' class="s"' : '') + '></u>').join('') + '</div>' +
      (ab ? '<button type="button" class="n-btn">Jogar a cena ' + prox + '</button>' : fim ? '<button type="button" class="n-btn l">Jogar de novo</button>' : '<p class="ep">A cena ' + prox + ' abre depois da Aula ' + prox + '.</p>' + (n ? '<button type="button" class="n-lk">Ver o meu filme</button>' : '')) + '</div>';
    const b = el.querySelector('button'); if (b) b.onclick = () => abrirFilme(F, jw, ab ? 'cena' : 'mapa');
    g.appendChild(el);
  });
}
function paredePosteres(onde, lista) {
  const jw = !!ficha.jw, s = sec(onde, 'Meus pôsteres', 'meusPosteres'), prontos = lista.filter((x) => ((x.d.estado || {}).feitas || []).length >= 6), vagas = [];
  const varios = idiomasDe(ficha).length > 1;
  for (let m = 1; m <= 6; m++) idiomasDe(ficha).forEach((i) => { const nomes = ((MODULOS[i] || {}).A1 || []); if (nomes[m - 1] && !prontos.some((x) => x.F.idioma === i && x.F.modulo === m)) vagas.push([nomes[m - 1], 'Módulo ' + m + (varios ? ' · ' + nomeIdioma(i) : '')]); });
  let falta = Math.max(4, prontos.length + 1) - prontos.length; if ((prontos.length + falta) % 2) falta++;
  s.insertAdjacentHTML('beforeend', '<div class="n-mural"><div class="g"></div></div>');
  const g = s.querySelector('.g');
  prontos.forEach(({ F, d }) => {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Abrir o pôster ' + F.titulo);
    b.innerHTML = '<span class="q"><img alt="" src="' + capaDe(F, d, jw) + '"></span><b>' + esc(F.titulo) + '</b><small>Módulo ' + F.modulo + (varios ? ' · ' + nomeIdioma(F.idioma) : '') + '</small>';
    b.onclick = () => abrirFilme(F, jw, 'poster'); g.appendChild(b);
  });
  vagas.slice(0, falta).forEach(([a1, b1]) => g.insertAdjacentHTML('beforeend', '<div><span class="q v">' + SV.cad + '</span><b>' + esc(a1) + '</b><small>' + b1 + '</small></div>'));
}

// ---------- estado de login ----------
onAuthStateChanged(auth, (u) => {
  usuaria = u;
  pastaAluna = []; pasta = []; verMat = false; if (pulaAbertura) pulaAbertura(); $('menuEu').hidden = true; $('gostosHost').innerHTML = ''; limparBusca(); interBusca = null;
  if (pararFicha) { pararFicha(); pararFicha = null; }
  Object.keys(cadernos).forEach((k) => delete cadernos[k]);
  ebookAberto = null;
  if (filmeAberto) { $('filmeHost').innerHTML = ''; window.CLACK_FILME = null; clearTimeout(timerFilme); filmeAberto = null; }
  Object.keys(filmesSalvos).forEach((k) => delete filmesSalvos[k]);
  ['secPag', 'listaAlunas', 'listaProfs', 'fichaHost', 'casa'].forEach((k) => { $(k).innerHTML = ''; }); turma = []; fechados = {};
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
    const ant = ficha.ultimoAcesso && ficha.ultimoAcesso.toDate ? ficha.ultimoAcesso.toDate() : null;
    acessoAnterior = { primeiro: !ficha.uid, dias: ant ? Math.floor((agora() - ant) / 864e5) : 0 };
    updateDoc(doc(db, 'alunas', email), Object.assign({ uid: u.uid, ultimoAcesso: serverTimestamp() }, ficha.uid ? {} : { primeiroAcesso: iso(agora()) })).catch(() => {});
  }
  if (ficha && !ehAdmin) {
    pararFicha = onSnapshot(doc(db, 'alunas', email), (s) => {
      if (!s.exists()) return;
      const resumo = (f) => JSON.stringify([f.liberadas, f.cursos, f.idiomas, f.ultimaAula]);
      const antes = resumo(ficha);
      ficha = { ...s.data(), reposicoes: ficha.reposicoes || [], conf: ficha.conf, gostos: ficha.gostos };
      if (antes !== resumo(ficha) && window.CLACK_FILME && window.CLACK_FILME.voltei) window.CLACK_FILME.voltei();
      if (antes !== resumo(ficha) && !$('tela-inicio').hidden) { if (verMat) desenharPastasAluna(); else casaAluna(); }
    }, () => {});
  }
  abrirInicio();
}

// ---------- início ----------
async function abrirInicio() {
  const equipe = (ehAdmin || ehProf) && !ficha;
  $('tituloInicio').textContent = equipe ? 'Materiais das aulas' : 'Todas as aulas';
  $('textoInicio').textContent = equipe
    ? 'Tudo organizado por idioma, nível e módulo.'
    : 'Escolha o módulo pra ver as suas aulas. Tudo o que você responde fica salvo na sua conta.';
  $('tela-inicio').dataset.quem = quemSou();
  $('btnEu').textContent = (equipe ? (ehAdmin ? 'Lari' : chamar(fichaProf)) : chamar(ficha)).charAt(0).toUpperCase();
  $('emailEu').textContent = usuaria.email || '';
  $('btnAdmin').hidden = !(ehAdmin && ficha);
  $('btnProf').hidden = !(ehProf && ficha);
  $('avisoAdmin').hidden = !ehAdmin;
  $('avisoAdmin').textContent = 'No caderno aberto pela conta da escola, as respostas ficam só neste aparelho.';
  irMat(verMat); prepararBusca();
  mostrar('inicio');
  abertura();
  if (equipe) { if (verMat) desenharPastas(); else casaEquipe(); return; }
  if (verMat) desenharPastasAluna(); else casaAluna();
}

// ---------- pastas da aluna: idioma › módulo › aulas ----------
function desenharPastasAluna() {
  const lista = $('listaEbooks');
  lista.innerHTML = '';
  const meus = cadernosDa(ficha);
  const idiomas = IDIOMAS.filter((I) => idiomasDe(ficha).includes(I.id));
  if (pastaAluna[0] && !idiomas.some((I) => I.id === pastaAluna[0])) pastaAluna = [];
  const [idi, niv, mod] = pastaAluna;
  const abrir = (p) => { pastaAluna = p; desenharPastasAluna(); window.scrollTo(0, 0); };

  {
    const trilha = document.createElement('nav');
    trilha.className = 'trilha-pastas';
    trilha.setAttribute('aria-label', 'Onde você está');
    trilhaInicio(trilha);
    const partes = idiomas.length > 1 ? [['Idiomas', []]] : [];
    if (idi) partes.push([nomeIdioma(idi), [idi]]);
    if (mod) partes.push(['Módulo ' + mod, pastaAluna]);
    partes.forEach(([txt, p], n) => {
      if (n) trilha.appendChild(document.createTextNode(' › '));
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = txt;
      b.disabled = n === partes.length - 1;
      b.onclick = () => abrir(p);
      trilha.appendChild(b);
    });
    lista.appendChild(trilha);
  }
  const novaGrade = (classe) => { const g = document.createElement('div'); g.className = classe; lista.appendChild(g); return g; };
  const card = (grade, titulo, sub, I, vazia, onclick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pasta' + (vazia ? ' vazia' : '');
    b.innerHTML = '<span class="aba" style="background:' + I.cor + '"></span>' +
      '<span class="corpo" style="background:' + I.cor + ';color:' + I.tinta + '"><b>' + esc(titulo) + '</b><small>' + esc(sub) + '</small></span>';
    if (vazia) b.disabled = true; else b.onclick = onclick;
    grade.appendChild(b);
  };

  // 1) idiomas que ela faz
  if (!idi) {
    const g = novaGrade('grade-pastas');
    idiomas.forEach((I) => card(g, I.nome, 'abrir os módulos', I, false, () => abrir([I.id])));
    return;
  }
  const I = IDIOMAS.find((x) => x.id === idi);
  const doIdioma = meus.filter((k) => EBOOKS[k].idioma === idi);

  // 2) módulos do idioma
  if (!mod) {
    const niveis = NIVEIS.filter((N) => (MODULOS[idi] || {})[N] || doIdioma.some((k) => EBOOKS[k].nivel === N));
    niveis.forEach((N) => {
      const t = document.createElement('p');
      t.className = 'rot'; t.textContent = 'NÍVEL ' + N;
      lista.appendChild(t);
      const g = novaGrade('grade-pastas');
      const nomes = {};
      ((MODULOS[idi] || {})[N] || []).forEach((nome, n) => { nomes[n + 1] = nome; });
      doIdioma.filter((k) => EBOOKS[k].nivel === N).forEach((k) => { nomes[EBOOKS[k].modulo] = nomes[EBOOKS[k].modulo] || EBOOKS[k].moduloNome; });
      Object.keys(nomes).map(Number).sort((x, y) => x - y).forEach((m) => {
        const n = doIdioma.filter((k) => EBOOKS[k].nivel === N && EBOOKS[k].modulo === m && estaLiberada(ficha, k)).length;
        card(g, 'Módulo ' + m, nomes[m] + ' · ' + (n ? n + (n === 1 ? ' aula' : ' aulas') : 'em breve'), I, !n, () => abrir([idi, N, m]));
      });
    });
    return;
  }

  // 3) aulas do módulo
  const g = novaGrade('lista-aulas');
  doIdioma.filter((k) => EBOOKS[k].nivel === niv && EBOOKS[k].modulo === mod).forEach((id) => {
    const e = EBOOKS[id];
    const el = document.createElement('div');
    el.className = 'aula-card';
    if (!estaLiberada(ficha, id)) {
      el.classList.add('fechada');
      el.innerHTML = '<span class="num" style="background:' + I.cor + ';color:' + I.tinta + '">' + e.aula + '</span>' +
        '<div class="info"><small>AULA ' + e.aula + '</small><b>' + esc(e.aulaNome) + '</b><div class="prog">Em breve · sua professora libera pra você</div></div>';
      g.appendChild(el);
      return;
    }
    el.innerHTML = '<span class="num" style="background:' + I.cor + ';color:' + I.tinta + '">' + e.aula + '</span>' +
      '<div class="info" style="flex:1;min-width:0"><small>AULA ' + e.aula + '</small><b>' + esc(e.aulaNome) + '</b>' +
      '<div class="botoes"><button type="button" class="mini on" data-cad>Abrir o caderno</button>' +
      (e.slides ? '<button type="button" class="mini" data-sli>▶ Slides da aula</button>' : '') + '</div>' +
      '<span class="barra"><i></i></span><div class="prog">Carregando…</div></div>';
    el.querySelector('[data-cad]').onclick = () => abrirEbook(id);
    if (e.slides) el.querySelector('[data-sli]').onclick = () => abrirSlides(e.slides);
    g.appendChild(el);
    carregarCaderno(id).then((store) => {
      const n = contar(store);
      el.querySelector('.barra i').style.width = Math.min(100, Math.round((n / e.total) * 100)) + '%';
      el.querySelector('.prog').textContent = n ? (n + (n === 1 ? ' resposta salva' : ' respostas salvas')) : 'Ainda não começou. Bora?';
    });
  });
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
    window.clackEscrita(host, EBOOKS[id].idioma);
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
  ligarDuvidas(id);
  mostrar('ebook');
}
$('btnVoltarEbook').onclick = () => abrirInicio();
let voltaFicha = 'inicio';
$('btnVoltarFicha').onclick = () => { if (voltaFicha === 'admin') { mostrar('admin'); trocarAba(abaGestao); } else abrirInicio(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && usuaria && !ligandoAvisos && !ficha && (ehAdmin || ehProf) && !$('tela-inicio').hidden && !verMat && !document.querySelector('.tutorial, .n-exp:not([hidden])') && !document.activeElement.matches('textarea,input')) casaEquipe(true); });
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
  $('tituloAdmin').innerHTML = dona ? 'Gestão das <span class="hl">alunas</span>' : 'Suas <span class="hl">alunas</span>';
  $('textoAdmin').textContent = dona
    ? 'Cadastre a aluna com o idioma, a professora, o dia e o horário. Só entra no app quem estiver nesta lista.'
    : 'Aqui aparecem as alunas que a Clack colocou com você. Em "Chamada e relatório" estão as datas do mês dela.';
  $('btnVoltarAdmin').textContent = '← Início';
  $('marcaAdmin').textContent = dona ? 'GESTÃO' : 'MINHAS ALUNAS';
  trocarAba('alunas');
  mostrar('admin');
}
$('btnAdmin').onclick = () => abrirPainel('admin');
$('btnProf').onclick = () => abrirPainel('prof');
$('btnVoltarAdmin').onclick = () => abrirInicio();
let abaGestao = 'alunas';
function trocarAba(aba) {
  abaGestao = aba;
  if (painel === 'admin') {
    $('tituloAdmin').innerHTML = aba === 'pag' ? 'Pagamento das <span class="hl">professoras</span>' : aba === 'alunas' ? 'Gestão das <span class="hl">alunas</span>'
      : aba === 'inter' ? 'Alunas <span class="hl">interessadas</span>' : aba === 'vagas' ? 'Vagas dos <span class="hl">horários</span>' : 'Cadastrar <span class="hl">professoras</span>';
    $('textoAdmin').textContent = aba === 'pag' ? 'A conta sai da chamada que cada professora marca. Só você vê esta página.' : aba === 'alunas'
      ? 'Cadastre a aluna com o idioma, a professora, o dia e o horário. Só entra no app quem estiver nesta lista.'
      : aba === 'inter' ? 'Todo mundo que preenche o "Quero estudar" do site cai aqui. Quando ela pagar o sinal, marque aqui: a vaga do horário dela é ocupada sozinha.'
      : aba === 'vagas' ? 'Os horários que aparecem no "Quero estudar" do site. Quando um horário lota, ele sai do site sozinho.'
      : 'A professora entra no app com o e-mail cadastrado aqui e vê só as alunas que você colocar com ela.';
  }
  $('abaAlunas').classList.toggle('on', aba === 'alunas');
  $('abaProfs').classList.toggle('on', aba === 'profs');
  $('secAlunas').hidden = aba !== 'alunas';
  $('secProfs').hidden = aba !== 'profs';
  $('abaPag').classList.toggle('on', aba === 'pag');
  $('secPag').hidden = aba !== 'pag';
  $('abaInter').classList.toggle('on', aba === 'inter');
  $('secInter').hidden = aba !== 'inter';
  $('abaVagas').classList.toggle('on', aba === 'vagas');
  $('secVagas').hidden = aba !== 'vagas';
  if (aba === 'inter') listarInteressadas();
  else if (aba === 'vagas') carregarProfs().then(listarVagas);
  else if (aba === 'pag') carregarProfs().then(desenharPagamentos);
  else if (aba === 'alunas') carregarProfs().then(listarAlunas);
  else carregarProfs().then(listarProfs);
}
$('abaAlunas').onclick = () => trocarAba('alunas');
$('abaProfs').onclick = () => trocarAba('profs');
$('abaPag').onclick = () => trocarAba('pag');
$('abaInter').onclick = () => trocarAba('inter');
$('abaVagas').onclick = () => trocarAba('vagas');

async function carregarProfs() {
  if (painel !== 'admin') return;
  const l = [];
  try {
    const sn = await getDocs(collection(db, 'professoras'));
    sn.forEach((d) => l.push({ email: d.id, ...d.data() }));
    l.sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR'));
    professoras = l;
  } catch (e) {}
  if (!$('camposAdd').dataset.ok) { camposAluna($('camposAdd')); $('camposAdd').dataset.ok = '1'; }
}
function nomeProf(email) {
  const p = professoras.find((x) => x.email === email);
  return p ? (p.nome || p.email) : email;
}

$('formProf').onsubmit = async (ev) => {
  ev.preventDefault();
  const nome = $('profNome').value.trim();
  const email = $('profEmail').value.trim().toLowerCase();
  const idioma = $('profIdioma').value;
  if (!nome || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    aviso($('msgProf'), 'Preenche o nome e um e-mail válido.');
    return;
  }
  try {
    await setDoc(doc(db, 'professoras', email), { nome, idioma, criadoEm: serverTimestamp() }, { merge: true });
    aviso($('msgProf'), nome + ' foi cadastrada! Ela entra no app com ' + email + ' e vê as alunas que você colocar com ela.', 'ok');
    $('profNome').value = ''; $('profEmail').value = '';
    $('camposAdd').dataset.ok = ''; await carregarProfs(); listarProfs();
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
  box.innerHTML = '<div class="aluna"><div class="linha1"><div><b>Lari (você)</b><small>Os seus horários livres, pra reposição das suas alunas</small></div></div><div class="acoes"><button type="button" class="mini">Meus horários livres</button></div><div class="liberar" hidden></div></div>';
  { const x = box.querySelector('.liberar'); box.querySelector('.mini').onclick = () => { x.hidden = !x.hidden; if (!x.hidden) editorLivres(x, ADMIN); }; }
  if (!professoras.length) { box.insertAdjacentHTML('beforeend', '<p>Nenhuma professora cadastrada ainda.</p>'); return; }
  for (const p of professoras) {
    const el = document.createElement('div');
    el.className = 'aluna';
    el.innerHTML = '<div class="linha1"><div><b>' + esc(p.nome || p.email) + '</b><small>' + esc(p.email) + '</small>' +
      '<span class="chip idi">' + (p.idioma ? 'ensina ' + nomeIdioma(p.idioma) : 'idioma não escolhido') + '</span></div></div>' +
      '<div class="acoes"><select class="mini" data-pidi aria-label="Idioma que ensina"><option value="">trocar idioma…</option>' +
      IDIOMAS.map((I) => '<option value="' + I.id + '">' + I.nome + '</option>').join('') + '</select>' +
      '<button type="button" class="mini" data-hor>Horários livres</button><button type="button" class="mini perigo">Tirar acesso</button></div><div class="liberar" hidden></div>';
    el.querySelector('[data-hor]').onclick = () => { const x = el.querySelector('.liberar'); x.hidden = !x.hidden; if (!x.hidden) editorLivres(x, p.email); };
    el.querySelector('[data-pidi]').onchange = async (ev) => {
      if (!ev.target.value) return;
      try { await updateDoc(doc(db, 'professoras', p.email), { idioma: ev.target.value }); await carregarProfs(); listarProfs(); }
      catch (e) { ev.target.value = ''; }
    };
    botaoTirar(el.querySelector('.perigo'), 'tirar o acesso de ' + (p.nome || p.email), async () => {
      await deleteDoc(doc(db, 'professoras', p.email));
      await carregarProfs(); listarProfs();
    });
    box.appendChild(el);
  }
}

// liga e desliga cada aula da aluna
function desenharLiberar(box, a) {
  const meusIdi = idiomasMeus(a);
  const ids = cadernosDa(a).filter((k) => meusIdi.includes(EBOOKS[k].idioma));
  box.innerHTML = '<p><b>Toque na aula pra liberar ou fechar.</b> A aluna vê na hora.</p>';
  if (!ids.length) { box.innerHTML = '<p>Ainda não tem aula pra esse idioma.</p>'; return; }
  let grupo = '', linha = null;
  ids.forEach((id) => {
    const e = EBOOKS[id];
    const g = nomeIdioma(e.idioma) + ' · ' + e.nivel + ' · Módulo ' + e.modulo;
    if (g !== grupo) {
      grupo = g;
      const t = document.createElement('p'); t.className = 'rot'; t.textContent = g; box.appendChild(t);
      linha = document.createElement('div'); linha.className = 'aulas-lib'; box.appendChild(linha);
    }
    const on = estaLiberada(a, id);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mini' + (on ? ' on' : '');
    b.setAttribute('aria-pressed', on);
    b.textContent = (on ? '✓ ' : '🔒 ') + 'Aula ' + e.aula + ' · ' + e.aulaNome;
    b.onclick = async () => {
      const k = chaveAula(id);
      const atual = liberadasDe(a);
      const nova = atual.includes(k) ? atual.filter((x) => x !== k) : atual.concat(k);
      box.querySelectorAll('button').forEach((x) => { x.disabled = true; });
      let deu = true;
      try { await updateDoc(doc(db, 'alunas', a.email), { liberadas: nova }); a.liberadas = nova; } catch (err) { deu = false; }
      desenharLiberar(box, a);
      if (!deu) { const m = document.createElement('p'); m.className = 'msg erro'; m.textContent = 'Não deu pra salvar. Confere a internet e tenta de novo.'; box.appendChild(m); }
    };
    linha.appendChild(b);
  });
}

async function listarAlunas() {
  const box = $('listaAlunas');
  box.innerHTML = '<p>Carregando…</p>';
  let itens;
  try { itens = await buscarAlunas(); } catch (e) { box.innerHTML = '<p class="msg erro">Não deu pra carregar a lista.</p>'; return; }
  box.innerHTML = '';
  contarAlunas(itens.length);
  if (!itens.length) {
    box.innerHTML = painel === 'admin' ? '<p>Nenhuma aluna cadastrada ainda.</p>' : '<p>Ainda não tem aluna com você. A Clack vai colocar logo, logo!</p>';
    return;
  }
  for (const a of itens) {
    const el = document.createElement('div');
    el.className = 'aluna';
    const dona = painel === 'admin', meus = idiomasMeus(a);
    const linhas = meus.map((i) => {
      const c = cursoDe(a, i), h = (c.horarios || []).filter((x) => x.hora).map((x) => DIAS[x.dia] + ' ' + horaBR(x.hora)).join(' e ');
      return '<div class="linha-curso"><span><b>' + nomeIdioma(i) + '</b> · ' + TIPOS[c.tipo] + (dona ? ' · ' + (c.prof ? 'prof. ' + esc(c.prof === ADMIN ? 'Lari' : nomeProf(c.prof)) : '<i>sem professora</i>') : '') + ' · ' + (h || '<i>sem horário</i>') + '</span>' +
        '<button type="button" class="mini on" data-ficha="' + i + '">Chamada e relatório</button></div>';
    }).join('');
    el.innerHTML = '<div class="linha1"><div><b>' + esc(a.nome || a.email) + '</b>' + (a.jw ? '<span class="chip jw">JW</span>' : '') + '<small>' + esc(a.email) + ' · ' + dataBR(a.ultimoAcesso) + '</small></div></div>' + linhas +
      '<div class="acoes"><button type="button" class="mini extra" data-lib>Liberar aulas</button><button type="button" class="mini" data-ver>Ver respostas</button>' +
      (dona ? '<button type="button" class="mini" data-conf>Configurar</button><button type="button" class="mini perigo" data-tirar>Tirar acesso</button>' : '') +
      '</div><div class="liberar" hidden></div><form class="configurar" hidden novalidate><div class="cps"></div><button class="btn" type="submit">Salvar</button><p class="msg" hidden></p></form><div class="respostas" hidden></div>';
    el.querySelectorAll('[data-ficha]').forEach((b) => { b.onclick = () => abrirFicha(a, b.dataset.ficha); });
    const lib = el.querySelector('.liberar');
    el.querySelector('[data-lib]').onclick = () => { lib.hidden = !lib.hidden; if (!lib.hidden) desenharLiberar(lib, a); };
    const resp = el.querySelector('.respostas');
    el.querySelector('[data-ver]').onclick = async () => {
      if (!resp.hidden) { resp.hidden = true; return; }
      resp.hidden = false;
      if (!a.uid) { resp.innerHTML = '<p>Ela ainda não entrou no app.</p>'; return; }
      resp.innerHTML = '<p>Carregando…</p>';
      let html = '';
      for (const id of cadernosDa(a).filter((k) => meus.includes(EBOOKS[k].idioma))) {
        let campos = {};
        try {
          const s = await getDoc(doc(db, 'usuarias', a.uid, 'ebooks', id));
          campos = (s.exists() && s.data().campos) || {};
        } catch (e) { /* ainda sem respostas */ }
        if (estaLiberada(a, id) || contar(campos)) html += relatorio(id, campos);
      }
      resp.innerHTML = html || '<p>Nenhuma aula liberada ainda.</p>';
    };
    if (dona) {
      const f = el.querySelector('.configurar'), msg = f.querySelector('.msg');
      el.querySelector('[data-conf]').onclick = () => { f.hidden = !f.hidden; if (!f.hidden) camposAluna(f.querySelector('.cps'), a); };
      f.onsubmit = async (ev) => {
        ev.preventDefault();
        const r = lerAluna(f.querySelector('.cps'), a);
        if (r.erro) { aviso(msg, r.erro); return; }
        try { await updateDoc(doc(db, 'alunas', a.email), r.dados); listarAlunas(); } catch (e) { aviso(msg, 'Não deu pra salvar. Tenta de novo.'); }
      };
      botaoTirar(el.querySelector('[data-tirar]'), 'tirar o acesso de ' + (a.nome || a.email), async () => {
        const { email, ...guarda } = a;
        await setDoc(doc(db, 'exAlunas', email), { ...guarda, saiuEm: iso(agora()) }); // pra não sumir da conta das professoras
        await deleteDoc(doc(db, 'alunas', email)); listarAlunas();
      });
    }
    box.appendChild(el);
  }
}


// ---------- interessadas (vêm do "Quero estudar" do site) e vagas dos horários do site ----------
const LANGV = { en: 'Inglês', es: 'Espanhol', lb: 'Libras' };
const TIPOV = { individual: 'Individual', dupla: 'Dupla', grupo: 'Grupo', clube: 'Clube de conversação' };
const DSITE = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'];
const VAGAS_PADRAO = { individual: 1, dupla: 2, grupo: 4, clube: 4 };
const STATUS_INT = { nova: 'Nova', conversando: 'Conversando', sinal: 'Pagou o sinal', desistiu: 'Desistiu' };
// horários que estavam no site em 21/12/2026 (entram uma vez só, no botão "Trazer os horários do site")
const HORARIOS_INICIAIS = [
  ['en','grupo','Iniciante',[[1,'19h']],'Ana'],['en','grupo','Iniciante',[[4,'18h']],'Ana'],['en','grupo','Iniciante',[[2,'19h']],'Beatriz'],
  ['en','grupo','Iniciante',[[0,'16h'],[2,'16h']],'Beatriz'],['en','grupo','Intermediário',[[0,'19h30']],'Ana'],['en','grupo','Iniciante',[[0,'20h30']],'Ana'],
  ['en','dupla','',[[3,'15h']],'Beatriz'],['en','dupla','',[[4,'19h']],'Ana'],['en','dupla','',[[1,'20h'],[2,'20h']],'Ana'],
  ['en','individual','',[[2,'18h']],'Beatriz'],['en','individual','',[[4,'19h30']],'Beatriz'],
  ['es','grupo','Iniciante',[[2,'19h']],'Melani'],['es','grupo','Iniciante',[[1,'15h']],'Melani'],['es','grupo','Intermediário',[[3,'19h']],'Melani'],
  ['es','grupo','Iniciante',[[3,'20h']],'Melani'],['es','grupo','Iniciante',[[2,'9h'],[3,'9h']],'Melani'],['es','grupo','Iniciante',[[0,'20h']],'Melani'],
  ['es','grupo','Iniciante',[[2,'20h']],'Melani'],
  ['es','dupla','',[[1,'14h']],'Melani'],['es','dupla','',[[2,'14h']],'Melani'],['es','dupla','',[[2,'17h']],'Melani'],['es','dupla','',[[1,'16h'],[2,'16h']],'Melani'],
  ['es','dupla','',[[3,'18h']],'Melani'],
  ['es','individual','',[[2,'11h']],'Melani'],['es','individual','',[[3,'11h']],'Melani'],['es','individual','',[[4,'20h']],'Melani'],['es','individual','',[[1,'8h']],'Melani'],
  ['lb','grupo','Iniciante',[[0,'19h']],'Eduarda'],['lb','grupo','Iniciante',[[2,'20h']],'Eduarda'],['lb','grupo','Iniciante',[[3,'19h']],'Eduarda'],
  ['lb','grupo','Iniciante',[[4,'19h']],'Eduarda'],['lb','grupo','Iniciante',[[3,'10h'],[4,'10h']],'Eduarda'],['lb','grupo','Iniciante',[[3,'20h'],[4,'20h']],'Eduarda'],
  ['lb','dupla','',[[3,'9h']],'Eduarda'],['lb','dupla','',[[3,'17h']],'Eduarda'],['lb','dupla','',[[4,'17h']],'Eduarda'],['lb','dupla','',[[3,'18h'],[4,'18h']],'Eduarda'],
  ['lb','individual','',[[0,'20h']],'Eduarda'],['lb','individual','',[[3,'11h']],'Eduarda'],['lb','individual','',[[4,'9h']],'Eduarda'],
];
function hNumSite(h) { const [a, b] = String(h).split('h'); return Number(a) + (Number(b) || 0) / 60; }
function horasTurma(t) {
  const hs = t.horarios || [];
  if (hs.length === 2 && hs[0].h === hs[1].h) return DSITE[hs[0].d] + ' e ' + DSITE[hs[1].d].toLowerCase() + ' ' + hs[0].h;
  return hs.map((x) => DSITE[x.d] + ' ' + x.h).join(' e ');
}
function nomeTurma(t) {
  return TIPOV[t.tipo] + (t.tipo === 'grupo' && t.nivel ? ' ' + t.nivel.toLowerCase() : '') + ((t.horarios || []).length === 2 ? ' 2x' : '');
}
function dataHoraTs(ts) {
  if (!ts || !ts.toDate) return '';
  const d = ts.toDate();
  return d.toLocaleDateString('pt-BR') + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

// ===== fila: professoras com a mesma turma no mesmo horário =====
// o site mostra o horário uma vez só. Enche uma professora por vez; quando ela lota, abre a próxima sozinha.
// fila: true = esperando a vez (não aparece no site). ativo: false sem fila = a Clack tirou do site.
function chaveTurma(t) { return [t.idioma, t.tipo, t.nivel || '', (t.horarios || []).map((x) => x.d + '_' + x.h).join('+')].join('|'); }
function noAr(t) { return t.ativo !== false || !!t.fila; }
function irmas(t, turmas) { return turmas.filter((o) => chaveTurma(o) === chaveTurma(t) && noAr(o)); }
function ordemFila(a, b) {
  const s = (t) => (t.criadoEm && t.criadoEm.seconds) || 0;
  return (b.ocupadas || 0) - (a.ocupadas || 0) || (a.fila ? 1 : 0) - (b.fila ? 1 : 0) || s(a) - s(b) || String(a.prof).localeCompare(String(b.prof));
}
// trava: a mesma professora não pode ter duas turmas na mesma hora
function batidaDaProf(t, turmas) {
  return turmas.find((o) => o.id !== t.id && noAr(o) && mesmaProf(o.prof, t.prof) && (t.horarios || []).some((x) => cruza(o, x.d + 1, horaApp(x.h))));
}
// horário de reposição só vira turma se a Clack confirmar
function ehReposicao(t) {
  return professoras.some((p) => mesmaProf(p.nome, t.prof) && !mesmaProf(p.nome, 'Lari') && (p.livres || []).some((h) => cruza(t, h.dia, h.hora)));
}
// se ela confirmar, o horário sai da reposição
async function tirarDaReposicao(t) {
  for (const p of professoras.filter((q) => mesmaProf(q.nome, t.prof))) {
    const fica = (p.livres || []).filter((h) => !cruza(t, h.dia, h.hora));
    if (fica.length !== (p.livres || []).length) { await updateDoc(doc(db, 'professoras', p.email), { livres: fica }); p.livres = fica; }
  }
}
async function arrumarFila(turmas) {
  const grupos = {};
  turmas.filter((t) => t.tipo !== 'clube' && noAr(t)).forEach((t) => { (grupos[chaveTurma(t)] = grupos[chaveTurma(t)] || []).push(t); });
  for (const g of Object.values(grupos)) {
    const vez = g.filter((t) => !lotada(t)).sort(ordemFila)[0];
    // abre a da vez antes de fechar as outras, pro horário nunca sumir do site
    for (const t of g.slice().sort((a, b) => (b === vez) - (a === vez))) {
      const espera = !lotada(t) && t !== vez;
      if (espera === !!t.fila && (t.ativo !== false) === !espera) continue;
      await updateDoc(doc(db, 'turmas', t.id), { ativo: !espera, fila: espera });
      t.ativo = !espera; t.fila = espera;
    }
  }
  return turmas;
}

// ===== aba Vagas =====
let filtroVagas = 'en';
async function buscarTurmas() {
  const l = [];
  (await getDocs(collection(db, 'turmas'))).forEach((s) => l.push({ id: s.id, ...s.data() }));
  l.sort((a, b) => (a.idioma || '').localeCompare(b.idioma || '') || (a.horarios[0].d - b.horarios[0].d) || (hNumSite(a.horarios[0].h) - hNumSite(b.horarios[0].h)));
  return l;
}
async function listarVagas() {
  const box = $('secVagas');
  box.innerHTML = '<p>Carregando…</p>';
  let turmas;
  try { turmas = await arrumarFila(await buscarTurmas()); } catch (e) { box.innerHTML = '<p class="msg erro">Não deu pra carregar os horários. Confere a internet e tenta de novo.</p>'; return; }
  box.innerHTML = '';
  if (!turmas.length) {
    const c = document.createElement('div'); c.className = 'card';
    c.innerHTML = '<p class="rot">PRIMEIRO PASSO</p><p>Os horários do site ainda não estão aqui. Toque no botão pra trazer os ' + HORARIOS_INICIAIS.length + ' horários que estão hoje no "Quero estudar". Depois disso, é aqui que você mexe nos horários e o site muda sozinho.</p><button class="btn" type="button">Trazer os horários do site</button><p class="msg" hidden></p>';
    c.querySelector('.btn').onclick = async (ev) => {
      ev.target.disabled = true; ev.target.textContent = 'Trazendo…';
      try {
        for (const [idioma, tipo, nivel, hs, prof] of HORARIOS_INICIAIS) {
          await setDoc(doc(collection(db, 'turmas')), { idioma, tipo, nivel, horarios: hs.map(([d, h]) => ({ d, h })), prof, vagas: VAGAS_PADRAO[tipo], ocupadas: 0, ativo: true, criadoEm: serverTimestamp() });
        }
        listarVagas();
      } catch (e) { ev.target.disabled = false; ev.target.textContent = 'Trazer os horários do site'; aviso(c.querySelector('.msg'), 'Não deu pra salvar. Tenta de novo.'); }
    };
    box.appendChild(c);
    return;
  }
  // resumo por idioma
  const res = document.createElement('div'); res.className = 'vagas-resumo';
  ['en', 'es', 'lb'].forEach((l) => {
    const ts = turmas.filter((t) => t.idioma === l && noAr(t));
    const tot = ts.reduce((s, t) => s + (t.vagas || 0), 0), oc = ts.reduce((s, t) => s + Math.min(t.ocupadas || 0, t.vagas || 0), 0);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'vr' + (filtroVagas === l ? ' on' : '');
    b.innerHTML = '<span>' + LANGV[l] + '</span><b>' + oc + ' de ' + tot + '</b><small>vagas ocupadas · ' + ts.filter((t) => t.ativo !== false && (t.ocupadas || 0) < t.vagas).length + ' horários no site</small>';
    b.onclick = () => { filtroVagas = l; listarVagas(); };
    res.appendChild(b);
  });
  box.appendChild(res);
  let lot = []; try { lot = await olharLotados(turmas); } catch (e) {}
  const conta = {}; lot.filter((a) => !a.t.avisoVisto && !a.juntas.length).forEach((a) => { conta[a.t.idioma] = (conta[a.t.idioma] || 0) + 1; });
  [...res.children].forEach((b, i) => { const n = conta[['en', 'es', 'lb'][i]]; if (n) b.insertAdjacentHTML('beforeend', '<em>' + n + (n === 1 ? ' aviso' : ' avisos') + '</em>'); });
  lot.filter((a) => a.t.idioma === filtroVagas && !a.t.avisoVisto).sort((a, b) => (b.livres.length && !b.juntas.length ? 1 : 0) - (a.livres.length && !a.juntas.length ? 1 : 0)).forEach((a) => box.appendChild(cardLotou(a, listarVagas)));
  const dica = document.createElement('p'); dica.className = 'dica-vagas';
  dica.innerHTML = '<b>No dia a dia você não precisa mexer aqui.</b> Quando você marca "pagou o sinal" na aba Interessadas, a vaga é ocupada sozinha. Use "Ocupar 1 vaga à mão" só pra aluna que fechou sem passar pelo site, e "Liberar 1 vaga" quando alguém desistir.';
  box.appendChild(dica);
  const lista = document.createElement('div'); lista.className = 'admin-lista';
  const doIdioma = turmas.filter((t) => t.idioma === filtroVagas);
  ['grupo', 'dupla', 'individual', 'clube'].forEach((tipo) => {
    const ts = doIdioma.filter((t) => t.tipo === tipo);
    if (!ts.length) return;
    const h = document.createElement('p'); h.className = 'rot'; h.style.marginTop = '14px';
    h.textContent = (tipo === 'grupo' ? 'GRUPOS' : tipo === 'dupla' ? 'DUPLAS' : tipo === 'individual' ? 'INDIVIDUAIS' : 'CLUBE') + ' · ' + ts.length;
    lista.appendChild(h);
    const feitas = new Set();
    ts.forEach((t) => {
      if (feitas.has(t.id)) return;
      const g = irmas(t, ts).sort((a, b) => (lotada(b) - lotada(a)) || (a.fila ? 1 : 0) - (b.fila ? 1 : 0) || ordemFila(a, b));
      if (!noAr(t) || g.length < 2) { lista.appendChild(cardTurma(t)); return; }
      g.forEach((x) => feitas.add(x.id));
      lista.appendChild(cardHorario(g));
    });
  });
  box.appendChild(lista);
  box.appendChild(formTurma());
}
// um horário com mais de uma professora: mostra todas juntas e quem está enchendo
function cardHorario(g) {
  const el = document.createElement('div'), t = g[0], vez = g.find((x) => !lotada(x) && !x.fila);
  const tot = g.reduce((s, x) => s + x.vagas, 0), oc = g.reduce((s, x) => s + Math.min(x.ocupadas || 0, x.vagas), 0);
  el.className = 'aluna vaga';
  el.innerHTML = '<div class="linha1"><div><b>' + esc(horasTurma(t)) + '</b><small>' + esc(LANGV[t.idioma] + ' · ' + nomeTurma(t)) + '</small></div><span class="etq ' + (vez ? 'sim' : 'repo') + '">' + (vez ? 'No site' : 'Lotado · saiu do site') + '</span></div>' +
    '<p><b>Dá pra fazer ' + g.length + ' turmas nesse horário</b>, com ' + g.length + ' professoras. No total, ' + oc + ' de ' + tot + ' vagas ocupadas. ' +
    (vez ? 'No site aparece um horário só, e agora ele está enchendo a turma da <b>' + esc(vez.prof) + '</b>.' : 'Todas lotaram.') + '</p><div class="admin-lista"></div>';
  g.forEach((x) => { const c = cardTurma(x); c.querySelector('.linha1 b').textContent = 'Prof. ' + (x.prof || '?'); c.querySelector('.linha1 small').remove(); if (x.fila) c.querySelector('.etq').classList.remove('sim'); c.querySelector('.etq').textContent = lotada(x) ? 'Lotada' : x.fila ? 'Próxima da fila' : 'Enchendo agora'; el.lastChild.appendChild(c); });
  return el;
}
function cardTurma(t) {
  const el = document.createElement('div');
  const oc = t.ocupadas || 0, cheia = oc >= t.vagas, pausada = !noAr(t);
  el.className = 'aluna vaga' + (cheia ? ' cheia' : '') + (pausada ? ' pausada' : '');
  const pontos = Array.from({ length: t.vagas }, (_, i) => '<i class="' + (i < oc ? 'on' : '') + '"></i>').join('');
  el.innerHTML = '<div class="linha1"><div><b>' + esc(horasTurma(t)) + '</b><small>' + esc(LANGV[t.idioma] + ' · ' + nomeTurma(t) + ' · prof. ' + (t.prof || '?')) + '</small></div>' +
    '<span class="etq ' + (pausada ? '' : cheia ? 'repo' : 'sim') + '">' + (cheia ? 'Lotado · saiu do site' : pausada ? 'Fora do site' : 'No site') + '</span></div>' +
    '<div class="vaga-conta"><span class="pontos">' + pontos + '</span><b>' + oc + ' de ' + t.vagas + (t.vagas === 1 ? ' vaga ocupada' : ' vagas ocupadas') + '</b></div>' +
    '<div class="acoes">' + (cheia ? '' : '<button type="button" class="mini" data-p>Ocupar 1 vaga à mão</button>') + (oc > 0 ? '<button type="button" class="mini" data-m>Liberar 1 vaga</button>' : '') +
    (cheia ? '' : '<button type="button" class="mini" data-at>' + (pausada ? 'Voltar pro site' : 'Tirar do site') + '</button>') + '<button type="button" class="mini perigo" data-del>Apagar</button></div><p class="msg" hidden></p>';
  const msg = el.querySelector('.msg');
  const muda = async (dados) => { try { await updateDoc(doc(db, 'turmas', t.id), dados); listarVagas(); } catch (e) { aviso(msg, 'Não deu pra salvar. Tenta de novo.'); } };
  if (el.querySelector('[data-m]')) el.querySelector('[data-m]').onclick = () => { if (oc > 0) muda({ ocupadas: oc - 1, avisoVisto: false }); };
  if (el.querySelector('[data-p]')) el.querySelector('[data-p]').onclick = () => { if (oc < t.vagas) muda({ ocupadas: oc + 1 }); };
  if (el.querySelector('[data-at]')) el.querySelector('[data-at]').onclick = async () => {
    if (pausada) {
      let bateu; try { bateu = batidaDaProf(t, await buscarTurmas());
        if (!bateu && ehReposicao(t) && !el.dataset.sim) { el.dataset.sim = '1'; aviso(msg, 'Esse horário é de reposição da ' + t.prof + '. Se quiser usar pra turma mesmo assim, toque de novo.'); return; }
        if (!bateu) await tirarDaReposicao(t); } catch (e) { aviso(msg, 'Não deu pra salvar. Tenta de novo.'); return; }
      if (bateu) { aviso(msg, 'A ' + t.prof + ' já tem aula nesse horário: ' + nomeTurma(bateu) + ', ' + horasTurma(bateu) + '.'); return; }
    }
    muda({ ativo: pausada, fila: false });
  };
  botaoTirar(el.querySelector('[data-del]'), 'apagar o horário ' + horasTurma(t), async () => { await deleteDoc(doc(db, 'turmas', t.id)); listarVagas(); });
  return el;
}
function formTurma() {
  const f = document.createElement('form'); f.className = 'card'; f.noValidate = true;
  const profs = ['Lari'].concat(professoras.map((p) => p.nome || p.email));
  const opDias = (vazio) => (vazio ? '<option value="">—</option>' : '') + DSITE.map((d, i) => '<option value="' + i + '">' + d + '</option>').join('');
  f.innerHTML = '<p class="rot">NOVO HORÁRIO NO SITE</p><div class="form-add dois">' +
    '<div class="campo" style="margin:0"><label>IDIOMA</label><select data-k="idioma"><option value="en">Inglês</option><option value="es">Espanhol</option><option value="lb">Libras</option></select></div>' +
    '<div class="campo" style="margin:0"><label>TIPO</label><select data-k="tipo"><option value="grupo">Grupo</option><option value="dupla">Dupla</option><option value="individual">Individual</option></select></div>' +
    '<div class="campo" style="margin:0"><label>NÍVEL (GRUPO)</label><select data-k="nivel"><option>Iniciante</option><option>Intermediário</option></select></div>' +
    '<div class="campo" style="margin:0"><label>PROFESSORA</label><select data-k="prof">' + profs.map((p) => '<option>' + esc(p) + '</option>').join('') + '</select></div>' +
    '<div class="campo" style="margin:0"><label>DIA</label><select data-k="d1">' + opDias(false) + '</select></div>' +
    '<div class="campo" style="margin:0"><label>2º DIA (SE FOR 2X)</label><select data-k="d2">' + opDias(true) + '</select></div>' +
    '<div class="campo" style="margin:0"><label>HORA</label><input type="text" data-k="h" placeholder="19h ou 19h30"></div>' +
    '<div class="campo" style="margin:0"><label>VAGAS</label><input type="number" data-k="vagas" min="1" max="8" value="4"></div>' +
    '</div><button class="btn" type="submit">Colocar no site</button><p class="msg" hidden></p>';
  const v = (k) => f.querySelector('[data-k="' + k + '"]');
  v('idioma').value = filtroVagas;
  v('tipo').onchange = () => { v('vagas').value = VAGAS_PADRAO[v('tipo').value]; v('nivel').disabled = v('tipo').value !== 'grupo'; };
  f.onsubmit = async (ev) => {
    ev.preventDefault();
    let h = v('h').value.trim().toLowerCase().replace(/\s/g, '').replace(':', 'h').replace(/h00$/, 'h');
    if (/^\d{1,2}$/.test(h)) h += 'h';
    if (!/^([01]?\d|2[0-3])h([0-5]\d)?$/.test(h)) { aviso(f.querySelector('.msg'), 'Escreve a hora assim: 19h, 19h30 ou 20h10.'); return; }
    const d1 = Number(v('d1').value), d2 = v('d2').value;
    const horarios = [{ d: d1, h }];
    if (d2 !== '' && Number(d2) !== d1) horarios.push({ d: Number(d2), h });
    horarios.sort((a, b) => a.d - b.d);
    const tipo = v('tipo').value;
    try {
      const nova = { prof: v('prof').value, horarios }, bateu = batidaDaProf(nova, await buscarTurmas());
      if (bateu) { aviso(f.querySelector('.msg'), 'A ' + nova.prof + ' já tem aula nesse horário: ' + nomeTurma(bateu) + ', ' + horasTurma(bateu) + '. Escolha outra hora ou outra professora.'); return; }
      const chave = nova.prof + JSON.stringify(horarios);
      if (ehReposicao(nova) && f.dataset.sim !== chave) { f.dataset.sim = chave; aviso(f.querySelector('.msg'), 'Esse horário é de reposição da ' + nova.prof + '. Se quiser usar pra turma mesmo assim, toque de novo em "Colocar no site".'); return; }
      await tirarDaReposicao(nova);
      await setDoc(doc(collection(db, 'turmas')), { idioma: v('idioma').value, tipo, nivel: tipo === 'grupo' ? v('nivel').value : '', horarios, prof: v('prof').value, vagas: Math.max(1, Number(v('vagas').value) || VAGAS_PADRAO[tipo]), ocupadas: 0, ativo: true, criadoEm: serverTimestamp() });
      filtroVagas = v('idioma').value; listarVagas();
    } catch (e) { aviso(f.querySelector('.msg'), 'Não deu pra salvar. Tenta de novo.'); }
  };
  return f;
}

// ===== aviso: o horário lotou, dá pra abrir outra turma? (inglês, espanhol e Libras) =====
const LANGID = { en: 'ingles', es: 'espanhol', lb: 'libras' };
const DSITEL = ['segunda', 'terça', 'quarta', 'quinta', 'sexta'];
let acabouDeLotar = [];
function horaApp(h) { const [a, b] = String(h).split('h'); return a.padStart(2, '0') + ':' + (b || '00'); }
function horasLongas(t) {
  const hs = t.horarios || [], h1 = (x) => (x.h === '1h' ? 'à ' : 'às ') + x.h;
  if (hs.length === 2 && hs[0].h === hs[1].h) return DSITEL[hs[0].d] + ' e ' + DSITEL[hs[1].d] + ', ' + h1(hs[0]);
  return hs.map((x) => DSITEL[x.d] + ', ' + h1(x)).join(' e ');
}
// "Melani" e "Melanie", "Lari" e "Larissa Vitória": é a mesma pessoa
function mesmaProf(a, b) { const x = normR(a).split(' ')[0], y = normR(b).split(' ')[0]; return !!x && !!y && (x === y || (Math.min(x.length, y.length) > 3 && (x.startsWith(y) || y.startsWith(x)))); }
function euEmail() { const q = professoras.find((p) => mesmaProf(p.nome, 'Lari')); return q ? q.email : ''; }
function lotada(t) { return (t.ocupadas || 0) >= t.vagas; }
function mesmoTipo(a, b) { return a.idioma === b.idioma && a.tipo === b.tipo && (a.nivel || '') === (b.nivel || '') && a.horarios.length === b.horarios.length; }
function cruza(t, dia, hora) { return (t.horarios || []).some((x) => x.d + 1 === dia && bate(horaApp(x.h), hora)); }
// horários das alunas que já têm aula fixa com cada professora
async function fixasPorProf() {
  const f = {};
  (await getDocs(collection(db, 'alunas'))).forEach((s) => Object.values(s.data().cursos || {}).forEach((c) => {
    if (c && c.prof) (c.horarios || []).forEach((h) => { if (h.hora) (f[c.prof] = f[c.prof] || []).push(h); });
  }));
  return f;
}
// a professora está livre se: tem esse horário na agenda dela, não dá outra turma e não tem aluna fixa na hora
function profLivrePara(p, t, turmas, fixas) {
  return t.horarios.every((x) => {
    const dia = x.d + 1, hora = horaApp(x.h);
    return (p.livres || []).some((h) => h.dia === dia && h.hora === hora)
      && !turmas.some((o) => noAr(o) && mesmaProf(o.prof, p.nome) && cruza(o, dia, hora))
      && ![...(fixas[p.email] || []), ...(p.eu && euEmail(p) ? fixas[euEmail(p)] || [] : [])].some((h) => h.dia === dia && bate(h.hora, hora));
  });
}
async function olharLotados(turmas) {
  const cheias = turmas.filter((t) => t.ativo !== false && t.tipo !== 'clube' && lotada(t));
  if (!cheias.length) return [];
  const fixas = await fixasPorProf();
  let minha = []; try { const m = await getDoc(doc(db, 'financeiro', 'minhaAgenda')); minha = (m.exists() && m.data().livres) || []; } catch (e) {}
  const euProf = professoras.find((p) => mesmaProf(p.nome, 'Lari'));
  const eu = { nome: 'Lari', email: ADMIN, livres: minha.concat((euProf && euProf.livres) || []), eu: true };
  return cheias.map((t) => {
    const comVaga = turmas.filter((o) => o.id !== t.id && o.ativo !== false && !lotada(o) && mesmoTipo(o, t));
    const juntas = comVaga.filter((o) => o.horarios.every((x, i) => x.d === t.horarios[i].d && x.h === t.horarios[i].h));
    let livres = []; // os livres das professoras são só reposição: o app não sugere abrir turma neles
    if (!livres.length && t.idioma === 'en' && profLivrePara(eu, t, turmas, fixas)) livres = [eu]; // a Lari só em último caso
    const dist = (o) => Math.abs(o.horarios[0].d - t.horarios[0].d) * 3 + Math.abs(hNumSite(o.horarios[0].h) - hNumSite(t.horarios[0].h));
    return { t, juntas, livres, perto: comVaga.filter((o) => !juntas.includes(o)).sort((a, b) => dist(a) - dist(b)).slice(0, 3) };
  });
}
function vagasTxt(o) { const n = o.vagas - (o.ocupadas || 0); return n + (n === 1 ? ' vaga' : ' vagas'); }
function cardLotou(a, depois) {
  const { t, juntas, livres, perto } = a, el = document.createElement('div');
  const tipo = juntas.length ? 'tem' : livres.length ? 'pode' : 'nao';
  el.className = 'lotou ' + tipo;
  const q = horasLongas(t), nomes = livres.map((p) => p.eu ? 'você' : 'a ' + p.nome);
  const juntos = nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1] : nomes[0];
  let h = '<small>' + esc(LANGV[t.idioma] + ' · ' + nomeTurma(t) + ' · prof. ' + t.prof) + '</small><b class="tit">' + esc(q.charAt(0).toUpperCase() + q.slice(1)) + ' lotou!</b>';
  if (juntas.length) h += '<p>Ainda tem lugar nesse mesmo horário com ' + juntas.map((o) => '<b>' + (o.prof === 'Lari' ? 'você' : 'a ' + esc(o.prof)) + '</b> (' + vagasTxt(o) + ')').join(' e ') + '.</p>';
  else if (livres.length) h += '<p>' + (livres[0].eu ? 'Nenhuma professora está livre nesse horário, <b>só você</b>.' : '<b>' + esc(juntos.charAt(0).toUpperCase() + juntos.slice(1)) + '</b> também ' + (livres.length > 1 ? 'estão livres' : 'está livre') + ' nesse horário. Dá pra abrir outra turma igual.') + '</p>';
  else h += '<p>Nenhuma outra professora está livre nesse horário.</p>' + (perto.length ? '<p class="sub">Os mais próximos com vaga, pra você oferecer:</p><ul>' + perto.map((o) => '<li><b>' + esc(horasTurma(o)) + '</b> · prof. ' + esc(o.prof) + ' · ' + vagasTxt(o) + '</li>').join('') + '</ul>' : '<p class="sub">E não tem outro horário parecido com vaga agora.</p>');
  el.innerHTML = h + '<div class="acoes"></div><p class="msg" hidden></p>';
  const ac = el.querySelector('.acoes'), msg = el.querySelector('.msg');
  if (tipo === 'pode') livres.forEach((p) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'abre-turma'; b.textContent = p.eu ? 'Abrir comigo' : 'Abrir outra turma com a ' + p.nome;
    b.onclick = async () => {
      ac.querySelectorAll('button').forEach((x) => { x.disabled = true; });
      try {
        await setDoc(doc(collection(db, 'turmas')), { idioma: t.idioma, tipo: t.tipo, nivel: t.nivel || '', horarios: t.horarios.map((x) => ({ d: x.d, h: x.h })), prof: p.nome, vagas: VAGAS_PADRAO[t.tipo] || t.vagas, ocupadas: 0, ativo: true, criadoEm: serverTimestamp() });
        depois();
      } catch (e) { ac.querySelectorAll('button').forEach((x) => { x.disabled = false; }); aviso(msg, 'Não deu pra abrir a turma. Tenta de novo.'); }
    };
    ac.appendChild(b);
  });
  const o = document.createElement('button'); o.type = 'button'; o.className = 'deixa'; o.textContent = tipo === 'pode' ? 'Agora não' : 'Entendi';
  o.onclick = async () => { try { await updateDoc(doc(db, 'turmas', t.id), { avisoVisto: true }); depois(); } catch (e) { aviso(msg, 'Não deu pra salvar. Tenta de novo.'); } };
  ac.appendChild(o);
  return el;
}

// ===== aba Interessadas =====
let filtroInt = 'todas';
// a professora é escolhida sozinha: antes do sinal é a da vez; depois do sinal, a turma em que ela entrou
function profsDela(x, tms) {
  return (x.turmaIds || []).map((id) => tms.find((t) => t.id === id)).filter(Boolean).map((t) => {
    const r = x.sinal || !lotada(t) && !t.fila ? t : irmas(t, tms).find((o) => !lotada(o) && !o.fila) || t;
    return ((x.turmaIds || []).length > 1 ? LANGV[t.idioma] + ': ' : '') + r.prof;
  }).join(' | ');
}
async function listarInteressadas() {
  const box = $('secInter');
  box.innerHTML = '<p>Carregando…</p>';
  let l = [];
  try { (await getDocs(collection(db, 'interessadas'))).forEach((s) => l.push({ id: s.id, ...s.data() })); }
  catch (e) { box.innerHTML = '<p class="msg erro">Não deu pra carregar a lista. Confere a internet e tenta de novo.</p>'; return; }
  l.sort((a, b) => ((b.criadoEm && b.criadoEm.seconds) || 0) - ((a.criadoEm && a.criadoEm.seconds) || 0));
  box.innerHTML = '';
  const cont = (s) => l.filter((x) => (x.status || 'nova') === s).length;
  const filtros = document.createElement('div'); filtros.className = 'filtros-int';
  [['todas', 'Todas', l.length], ['nova', 'Novas', cont('nova')], ['conversando', 'Conversando', cont('conversando')], ['sinal', 'Pagaram o sinal', cont('sinal')], ['desistiu', 'Desistiram', cont('desistiu')]].forEach(([k, n, c]) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'mini' + (filtroInt === k ? ' on' : '');
    b.textContent = n + ' · ' + c; b.onclick = () => { filtroInt = k; listarInteressadas(); };
    filtros.appendChild(b);
  });
  if (acabouDeLotar.length) {
    const ids = acabouDeLotar; acabouDeLotar = [];
    try { await carregarProfs(); (await olharLotados(await buscarTurmas())).filter((a) => ids.includes(a.t.id)).forEach((a) => box.appendChild(cardLotou(a, () => trocarAba('vagas')))); } catch (e) {}
  }
  let tms = []; try { tms = await arrumarFila(await buscarTurmas()); } catch (e) {}
  box.appendChild(filtros);
  const lista = document.createElement('div'); lista.className = 'admin-lista';
  const mostra = l.filter((x) => filtroInt === 'todas' || (x.status || 'nova') === filtroInt);
  if (!mostra.length) lista.innerHTML = '<p>' + (l.length ? 'Ninguém aqui por enquanto.' : 'Ainda não chegou ninguém pelo "Quero estudar". Quando alguém preencher, aparece aqui na hora.') + '</p>';
  mostra.forEach((x) => lista.appendChild(cardInteressada(x, tms)));
  box.appendChild(lista);
}
function cardInteressada(x, tms = []) {
  const el = document.createElement('div');
  const st = x.status || 'nova';
  el.className = 'aluna inter ' + st;
  const zap = String(x.whatsapp || '').replace(/\D/g, '');
  const zapLink = 'https://wa.me/' + (zap.length <= 11 ? '55' + zap : zap) + '?text=' + encodeURIComponent('Oi, ' + String(x.nome || '').split(' ')[0] + '! Aqui é a Lari, da Clack School. Vi que você quer estudar com a gente!');
  const linhas = [
    ['Plano', [x.formato, x.idiomas, x.frequencia].filter(Boolean).join(' · ')],
    ['Valor', x.valor], ['Nível', x.nivel],
    [x.listaEspera ? 'Pode ter aula' : 'Horário escolhido', x.horario],
    ['Professora', profsDela(x, tms)], ['WhatsApp', x.whatsapp], ['E-mail', x.email], ['Estuda junto com', x.par],
  ].filter((r) => r[1]);
  el.innerHTML = '<div class="linha1"><div><b>' + esc(x.nome || 'Sem nome') + '</b><small>chegou em ' + esc(dataHoraTs(x.criadoEm) || '—') + '</small></div>' +
    '<span class="etq ' + (st === 'sinal' ? 'sim' : st === 'nova' ? 'repo' : '') + '">' + STATUS_INT[st] + '</span></div>' +
    (x.listaEspera ? '<p class="aviso-espera">Lista de espera: nenhum horário do site serviu pra ela.</p>' : '') +
    '<dl class="dados-int">' + linhas.map((r) => '<dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd>').join('') + '</dl>' +
    '<div class="acoes"><a class="mini extra" target="_blank" rel="noopener" href="' + zapLink + '">Chamar no WhatsApp</a>' +
    '<button type="button" class="mini' + (x.sinal ? ' on' : '') + '" data-sinal aria-pressed="' + !!x.sinal + '">' + (x.sinal ? '✓ Pagou o sinal' : 'Marcar: pagou o sinal') + '</button>' +
    '<button type="button" class="mini" data-hora>' + (x.listaEspera ? 'Escolher um horário' : 'Trocar o horário') + '</button>' +
    '<select class="mini" data-st aria-label="Mudar a situação"><option value="">mudar situação…</option><option value="nova">Nova</option><option value="conversando">Conversando</option><option value="desistiu">Desistiu</option></select>' +
    '<button type="button" class="mini perigo" data-del>Apagar</button></div><div class="troca" hidden></div><p class="msg" hidden></p>';
  const msg = el.querySelector('.msg');
  el.querySelector('.acoes a').addEventListener('click', () => {
    if (st === 'nova') updateDoc(doc(db, 'interessadas', x.id), { status: 'conversando' }).then(() => setTimeout(listarInteressadas, 600)).catch(() => {});
  });
  // horário: escolhe entre os que ainda têm vaga
  el.querySelector('[data-hora]').onclick = async () => {
    const cx = el.querySelector('.troca');
    if (!cx.hidden) { cx.hidden = true; return; }
    if (x.sinal) { aviso(msg, 'Ela já pagou o sinal. Pra trocar o horário, desmarque o sinal primeiro.'); return; }
    let ts; try { ts = await buscarTurmas(); } catch (e) { aviso(msg, 'Não deu pra carregar os horários. Tenta de novo.'); return; }
    const ls = Object.keys(LANGV).filter((k) => String(x.idiomas || '').includes(LANGV[k])), tipo = Object.keys(TIPOV).find((k) => TIPOV[k] === x.formato), esc2 = new Set(x.turmaIds || []);
    ts = ts.filter((t) => ls.includes(t.idioma) && t.ativo !== false && (!lotada(t) || esc2.has(t.id))).sort((a, b) => (b.tipo === tipo) - (a.tipo === tipo));
    cx.hidden = false; cx.innerHTML = '<p class="rot">HORÁRIOS COM VAGA</p>' + (ts.length ? '' : '<p>Nenhum horário com vaga nesse idioma.</p>');
    ts.forEach((t) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'mini' + (esc2.has(t.id) ? ' on' : ''); b.setAttribute('aria-pressed', esc2.has(t.id));
      b.textContent = (ls.length > 1 ? LANGV[t.idioma] + ': ' : '') + horasTurma(t) + ' · ' + nomeTurma(t) + ' · ' + t.prof + ' · ' + vagasTxt(t);
      b.onclick = () => { if (esc2.has(t.id)) esc2.delete(t.id); else esc2.add(t.id); b.classList.toggle('on', esc2.has(t.id)); b.setAttribute('aria-pressed', esc2.has(t.id)); };
      cx.appendChild(b);
    });
    if (!ts.length) return;
    const s = document.createElement('button'); s.type = 'button'; s.className = 'btn'; s.textContent = 'Salvar horário';
    s.onclick = async () => {
      const l = ts.filter((t) => esc2.has(t.id)); if (!l.length) { aviso(msg, 'Toque em pelo menos um horário.'); return; }
      try { await updateDoc(doc(db, 'interessadas', x.id), { turmaIds: l.map((t) => t.id), horario: l.map((t) => (ls.length > 1 ? LANGV[t.idioma] + ': ' : '') + horasTurma(t)).join(' | '), listaEspera: false }); listarInteressadas(); }
      catch (e) { aviso(msg, 'Não deu pra salvar. Tenta de novo.'); }
    };
    cx.appendChild(s);
  };
  // sinal: ocupa (ou devolve) a vaga dos horários que ela escolheu
  el.querySelector('[data-sinal]').onclick = async (ev) => {
    ev.target.disabled = true;
    const vai = !x.sinal, d = vai ? 1 : -1;
    try {
      await updateDoc(doc(db, 'interessadas', x.id), { sinal: vai, status: vai ? 'sinal' : 'conversando', sinalEm: vai ? serverTimestamp() : null });
      let faltou = 0; const ids = [];
      const turmas = await buscarTurmas();
      for (const id of (x.turmaIds || [])) {
        let t = turmas.find((o) => o.id === id);
        if (!t) { faltou++; ids.push(id); continue; }
        // entra na professora que está enchendo; se a dela já lotou, vai pra próxima da fila
        if (vai) t = irmas(t, turmas).filter((o) => !lotada(o)).sort(ordemFila)[0] || t;
        ids.push(t.id);
        try {
          const oc = Math.max(0, (t.ocupadas || 0) + d);
          await updateDoc(doc(db, 'turmas', t.id), vai ? { ocupadas: oc } : { ocupadas: oc, avisoVisto: false });
          t.ocupadas = oc;
          if (vai && oc >= (t.vagas || 1) && !irmas(t, turmas).some((o) => !lotada(o))) { acabouDeLotar.push(t.id); filtroVagas = t.idioma; }
        } catch (e) { faltou++; }
      }
      if (ids.join() !== (x.turmaIds || []).join()) await updateDoc(doc(db, 'interessadas', x.id), { turmaIds: ids });
      await arrumarFila(turmas);
      listarInteressadas();
      if (faltou) alert('Salvei o sinal, mas o horário dela não existe mais na aba Vagas. Ajuste a vaga lá à mão.');
    } catch (e) { ev.target.disabled = false; aviso(msg, 'Não deu pra salvar. Tenta de novo.'); }
  };
  el.querySelector('[data-st]').onchange = async (ev) => {
    const v = ev.target.value; if (!v) return;
    if (x.sinal) { ev.target.value = ''; aviso(msg, 'Ela já pagou o sinal. Pra mudar, desmarque o sinal primeiro.'); return; }
    try { await updateDoc(doc(db, 'interessadas', x.id), { status: v }); listarInteressadas(); } catch (e) { aviso(msg, 'Não deu pra salvar. Tenta de novo.'); }
  };
  botaoTirar(el.querySelector('[data-del]'), 'apagar ' + (x.nome || 'essa pessoa') + ' da lista', async () => {
    if (x.sinal) for (const id of (x.turmaIds || [])) { try { const s = await getDoc(doc(db, 'turmas', id)); if (s.exists()) await updateDoc(doc(db, 'turmas', id), { ocupadas: Math.max(0, (s.data().ocupadas || 0) - 1) }); } catch (e) {} }
    await deleteDoc(doc(db, 'interessadas', x.id)); listarInteressadas();
  });
  return el;
}

// ===== quantas alunas a Clack tem e já teve =====
async function contarAlunas(agoraN) {
  const box = $('contaAlunas');
  if (!box || painel !== 'admin') { if (box) box.hidden = true; return; }
  box.hidden = false;
  let ex = 0;
  try { ex = (await getDocs(collection(db, 'exAlunas'))).size; } catch (e) {}
  box.innerHTML = '<div><b>' + agoraN + '</b><span>alunas agora</span></div><div><b>' + (agoraN + ex) + '</b><span>já passaram pela Clack</span></div><div><b>' + ex + '</b><span>já saíram</span></div>';
}

// ---------- calendário da escola (2027) ----------
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const FERIADOS = {
  '2027-02-08': 'Carnaval', '2027-02-09': 'Carnaval', '2027-03-26': 'Sexta-feira Santa', '2027-04-21': 'Tiradentes', '2027-05-27': 'Corpus Christi',
  '2027-09-07': 'Independência', '2027-10-12': 'N. Sra. Aparecida', '2027-11-02': 'Finados', '2027-11-15': 'Proclamação da República',
};
const TIPOS = { individual: 'Individual', dupla: 'Dupla', grupo: 'Grupo' };
// o relógio é o de verdade. Os horários das aulas são os de Brasília; se a pessoa estiver em outro fuso, mostramos também a hora de lá
function relogio() { return window.__HORA ? new Date('2027-01-13T' + window.__HORA) : new Date(); }
function emBrasilia(d) { try { return window.__HORA ? d : new Date(d.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' })); } catch (e) { return d; } }
function agora() {
  const d = emBrasilia(relogio());
  if (window.__DIA) { const [y, m, x] = window.__DIA.split('-').map(Number); d.setFullYear(y, m - 1, x); } // só na prévia
  return d;
}
function horaAqui(h) {
  const r = relogio(), dif = Math.round((r - emBrasilia(r)) / 9e5) * 15;
  if (!dif) return '';
  const [a, b] = h.split(':').map(Number), m = (a * 60 + b + dif + 2880) % 1440;
  return horaBR(String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')) + ' aí onde você está';
}
function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function deIso(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function horaAgora(menos) { const d = agora(), hj = d.getDate(); if (menos) { d.setMinutes(d.getMinutes() - menos); if (d.getDate() !== hj) return '00:00'; } return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
function horaBR(h) { const [a, b] = (h || '').split(':'); return Number(a) + 'h' + (b && b !== '00' ? b : ''); }
function asHoras(h) { return (h.slice(0, 2) === '01' ? 'à ' : 'às ') + horaBR(h); }
function dataCurta(s) { const d = deIso(s); return DIAS[d.getDay()].slice(0, 3) + ', ' + String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0'); }
function somaDias(s, n) { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); }
function semAula(s) {
  if (FERIADOS[s]) return 'feriado: ' + FERIADOS[s];
  if (s.slice(5, 7) === '12' || (s >= '2027-01-01' && s < '2027-01-06')) return 'recesso';
  if (s >= '2027-06-07' && s <= '2027-06-25') return 'férias';
  return '';
}

// ---------- configuração da aluna: um curso por idioma (professora, tipo, dia e hora) ----------
function cursoDe(a, idi) {
  const c = (a.cursos || {})[idi];
  return c || { prof: a.professora || '', profNome: '', tipo: 'individual', dupla: '', horarios: [], inicio: '' };
}
function chamar(a) { return a.apelido || (a.nome || a.email || '').split(' ')[0]; }
function meuEmail() { return (usuaria.email || '').toLowerCase(); }
// idiomas da aluna que esta professora pode ver (a dona vê todos)
function idiomasMeus(a) { return ehAdmin ? idiomasDe(a) : idiomasDe(a).filter((i) => cursoDe(a, i).prof === meuEmail()); }
function idAula(idi, data, hora) { return idi + '_' + data + '_' + hora.replace(':', ''); }
// aulas (fixas e reposições) de uma aluna num dia
function aulasNoDia(a, idi, data) {
  const c = cursoDe(a, idi), dia = deIso(data).getDay();
  const lista = [];
  const desde = [c.inicio || '', c.desde || ''].sort().pop();
  if (data >= desde) (c.horarios || []).filter((h) => h.dia === dia && h.hora).forEach((h) => lista.push({ data, hora: h.hora, tipo: 'fixa', sem: semAula(data) }));
  (a.reposicoes || []).filter((r) => r.idioma === idi && r.data === data && r.estado === 'sim').forEach((r) => lista.push({ data, hora: r.hora, tipo: 'reposicao', sem: '', de: r.de || '' }));
  return lista.sort((x, y) => x.hora.localeCompare(y.hora));
}
function proximaAula(a, idiomas) {
  const hj = iso(agora()), h = horaAgora(60); // a aula de agora continua aparecendo até terminar
  for (let n = 0; n < 60; n++) {
    const d = somaDias(hj, n), todas = [];
    idiomas.forEach((i) => aulasNoDia(a, i, d).filter((x) => !x.sem && (n || x.hora >= h) && (confDe(a, i, d, x.hora) || {}).resp !== 'nao').forEach((x) => todas.push({ ...x, idioma: i })));
    if (todas.length) return todas.sort((x, y) => x.hora.localeCompare(y.hora))[0];
  }
  return null;
}
function quando(data) {
  const hj = iso(agora());
  if (data === hj) return 'hoje';
  if (data === somaDias(hj, 1)) return 'amanhã';
  const d = deIso(data);
  return DIAS[d.getDay()] + (data > somaDias(hj, 6) ? ', ' + String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') : '');
}

// ---------- turma: tudo que a professora (ou a dona) precisa na página inicial ----------
let fechados = {}; // meses que a Clack já pagou: 'AAAA-MM_email' (sem valor nenhum)
async function carregarFechados() {
  const novo = {};
  try { (await getDocs(ehAdmin ? collection(db, 'mesesFechados') : query(collection(db, 'mesesFechados'), where('prof', '==', meuEmail())))).forEach((s) => { novo[s.id] = true; }); } catch (e) {}
  fechados = novo;
}
let turma = []; // [{ a, chamadas: {id: dados}, duvidas: [] }]
async function buscarAlunas() {
  const por = {};
  if (ehAdmin) (await getDocs(collection(db, 'alunas'))).forEach((s) => { por[s.id] = { email: s.id, ...s.data() }; });
  else {
    const qs = [where('professoras', 'array-contains', meuEmail()), where('professora', '==', meuEmail())];
    for (const w of qs) {
      try { (await getDocs(query(collection(db, 'alunas'), w))).forEach((s) => { por[s.id] = { email: s.id, ...s.data() }; }); } catch (e) {}
    }
  }
  return Object.values(por).filter((a) => ehAdmin || idiomasMeus(a).length).sort((x, y) => (x.nome || '').localeCompare(y.nome || '', 'pt-BR'));
}
async function carregarTurma(quieto) {
  const ja = {}; if (quieto) turma.forEach((t) => { ja[t.a.email] = t.a; });
  await carregarFechados();
  if (ehAdmin) { try { const m = await getDoc(doc(db, 'financeiro', 'minhaAgenda')); livresDona = (m.exists() && m.data().livres) || []; } catch (e) {} }
  const alunas = await buscarAlunas();
  const de = somaDias(iso(agora()), -35);
  turma = await Promise.all(alunas.map(async (a) => {
    const t = { a, chamadas: {}, duvidas: [] };
    await Promise.all([buscarRepos(a), buscarConf(a)]);
    if (ja[a.email]) { a.onde = ja[a.email].onde; a.gostos = ja[a.email].gostos; }
    await Promise.all([a.onde ? 0 : carregarOnde(a), temGostos(a) || !a.uid ? 0 : carregarGostos(a, a.uid)]);
    try { (await getDocs(query(collection(db, 'alunas', a.email, 'chamadas'), where('data', '>=', de)))).forEach((s) => { t.chamadas[s.id] = s.data(); }); } catch (e) {}
    try { (await getDocs(query(collection(db, 'alunas', a.email, 'duvidas'), where('resolvida', '==', false)))).forEach((s) => { t.duvidas.push({ id: s.id, ...s.data() }); }); } catch (e) {}
    t.duvidas = t.duvidas.filter((d) => idiomasMeus(a).includes(d.idioma));
    await usarAvisos(t);
    return t;
  }));
}
// aulas de um dia, juntando dupla e grupo numa aula só
function aulasDoDia(data, lista) {
  const g = {};
  (lista || turma).forEach((t) => idiomasMeus(t.a).forEach((i) => aulasNoDia(t.a, i, data).filter((x) => !x.sem).forEach((x) => {
    const c = cursoDe(t.a, i);
    const k = [x.hora, c.prof, i, c.tipo === 'individual' || x.tipo === 'reposicao' ? t.a.email : c.tipo].join('|');
    (g[k] = g[k] || { data, hora: x.hora, idioma: i, prof: c.prof, profNome: c.profNome, tipo: c.tipo, itens: [] }).itens.push({ t, aula: x });
  })));
  return Object.keys(g).sort().map((k) => g[k]);
}
function statusDe(t, idi, x) { return (t.chamadas[idAula(idi, x.data, x.hora)] || {}).s || ''; }
// chamadas que ficaram pra trás (até 30 dias)
function pendentes() {
  const lista = [], hj = iso(agora()), h = horaAgora(60);
  for (let n = 30; n >= 0; n--) {
    const d = somaDias(hj, -n);
    aulasDoDia(d).filter((x) => n || x.hora < h).forEach((x) => { if (x.itens.some((i) => !statusDe(i.t, x.idioma, i.aula))) lista.push(x); });
  }
  return lista;
}

// ---------- reposição ----------
function repoDe(a, idi, data, hora) { return (a.reposicoes || []).find((r) => r.idioma === idi && r.de === data && r.deHora === hora && r.estado !== 'nao'); }
// cada reposição: 'esperando' a aluna responder, 'sim' ou 'nao'
async function buscarRepos(a) {
  const l = [];
  try { (await getDocs(collection(db, 'alunas', a.email, 'reposicoes'))).forEach((x) => { l.push({ id: x.id, ...x.data() }); }); } catch (e) {}
  a.reposicoes = l;
  const t = turma.find((x) => x.a.email === a.email); if (t) t.a.reposicoes = l;
}
// confirmação da aluna: 'vou' ou 'nao', por aula
async function buscarConf(a) {
  const m = {};
  try { (await getDocs(query(collection(db, 'alunas', a.email, 'confirmacoes'), where('data', '>=', somaDias(iso(agora()), -35))))).forEach((x) => { m[x.id] = x.data(); }); } catch (e) {}
  a.conf = m;
}
function confDe(a, idi, data, hora) { return (a.conf || {})[idAula(idi, data, hora)]; }
// com quantos minutos de antecedência ela avisou (vale a hora do servidor)
function antecedencia(c) { return window.__DIA || !c.em || !c.em.toDate ? c.antes : Math.floor((new Date(c.data + 'T' + c.hora + ':00-03:00') - c.em.toDate()) / 6e4); }
function tempoBR(m) { return m >= 2880 ? Math.floor(m / 1440) + ' dias antes' : m >= 1440 ? '1 dia antes' : m >= 60 ? Math.floor(m / 60) + 'h antes' : 'menos de 1h antes'; }
// aula individual: o aviso da aluna já entra na chamada sozinho (e sai, se ela mudar de ideia)
async function usarAvisos(t) {
  for (const [id, c] of Object.entries(t.a.conf || {})) {
    const cu = cursoDe(t.a, c.idioma); if (cu.tipo !== 'individual' || cu.prof !== meuEmail()) continue;
    const ja = t.chamadas[id] || {}, x = aulasNoDia(t.a, c.idioma, c.data).find((y) => y.hora === c.hora);
    if (!x || fechados[c.data.slice(0, 7) + '_' + cu.prof]) continue;
    const quer = c.resp === 'nao' ? (antecedencia(c) >= 60 ? 'avisou' : 'faltou') : '';
    if ((quer && !ja.s && !ja.mexeu) || (!quer && ja.auto && ja.s)) { try { await salvarChamada(t, c.idioma, x, { s: quer, auto: true }); } catch (e) {} }
  }
}
function etiquetaConf(a, idi, x) {
  const c = confDe(a, idi, x.data, x.hora);
  if (!c) return jaPassou(x.data, x.hora) ? '' : '<span class="etq">Ainda não confirmou</span>';
  return c.resp === 'vou' ? '<span class="etq sim">Confirmou ✓</span>' : '<span class="etq repo">Não vem · avisou ' + tempoBR(antecedencia(c)) + '</span>';
}
// aulas que vão acontecer mesmo (tira a individual que a aluna cancelou)
function valem(l) { return l.filter((x) => !(x.tipo === 'individual' && x.itens.every((i) => ['avisou'].includes(statusDe(i.t, x.idioma, i.aula))))); }
function jaPassou(data, hora) { const hj = iso(agora()); return data < hj || (data === hj && hora <= horaAgora()); }
function quandoRepo(r) { return dataCurta(r.data) + ', ' + asHoras(r.hora); }

// ---------- horários livres das professoras ----------
let livresDona = [];
function livresDe(prof) { return (prof === ADMIN ? livresDona : ehAdmin ? (professoras.find((p) => p.email === prof) || {}).livres : (fichaProf || {}).livres) || []; }
function minutos(h) { const [x, y] = h.split(':').map(Number); return x * 60 + y; }
function bate(h1, h2) { return Math.abs(minutos(h1) - minutos(h2)) < 60; }
// horários livres de verdade: tira aula marcada, reposição esperando resposta, feriado e férias
function vagas(prof, a, dias) {
  const l = [], hj = iso(agora());
  for (let n = 0; n < dias; n++) {
    const d = somaDias(hj, n); if (semAula(d)) continue;
    const dia = deIso(d).getDay(); if (dia === 0 || dia === 6) continue; // a escola não tem aula no fim de semana
    const hs = livresDe(prof).filter((h) => h.dia === dia && !jaPassou(d, h.hora)).map((h) => h.hora).sort();
    if (!hs.length) continue;
    const ocupadas = aulasDoDia(d).filter((x) => x.prof === prof).map((x) => x.hora);
    turma.forEach((t) => (t.a.reposicoes || []).filter((r) => r.estado === 'esperando' && r.prof === prof && r.data === d).forEach((r) => ocupadas.push(r.hora)));
    idiomasDe(a).forEach((i) => aulasNoDia(a, i, d).forEach((x) => ocupadas.push(x.hora)));
    const ok = hs.filter((h) => !ocupadas.some((o) => bate(o, h)));
    if (ok.length) l.push({ data: d, horas: ok });
  }
  return l;
}
// agenda da semana: livres (dá pra tirar e pôr) e com aluna
// só a dona muda; a professora só vê
function editorLivres(box, prof) {
  const livres = livresDe(prof).slice(), fixas = {};
  turma.forEach((t) => idiomasDe(t.a).forEach((i) => { const c = cursoDe(t.a, i); if (c.prof === prof) (c.horarios || []).forEach((h) => { const k = h.dia + '_' + h.hora; (fixas[k] = fixas[k] || []).push(chamar(t.a)); }); }));
  const guardar = async (nova) => {
    nova.sort((x, y) => x.dia - y.dia || x.hora.localeCompare(y.hora));
    try {
      if (prof === ADMIN) { await setDoc(doc(db, 'financeiro', 'minhaAgenda'), { livres: nova }); livresDona = nova; }
      else { await updateDoc(doc(db, 'professoras', prof), { livres: nova }); professoras.find((p) => p.email === prof).livres = nova; }
      editorLivres(box, prof);
    } catch (e) { box.insertAdjacentHTML('beforeend', '<p class="msg erro">Não deu pra salvar. Tenta de novo.</p>'); }
  };
  box.innerHTML = '<div class="semana">' + [1, 2, 3, 4, 5].map((d) => {
    const it = livres.filter((h) => h.dia === d && !Object.keys(fixas).some((k) => Number(k.split('_')[0]) === d && bate(k.split('_')[1], h.hora))).map((h) => [h.hora, '<span class="hlivre">' + horaBR(h.hora) + (ehAdmin ? '<button type="button" data-tira="' + d + '_' + h.hora + '" aria-label="Tirar ' + DIAS[d] + ' ' + asHoras(h.hora) + '">✕</button>' : '') + '</span>'])
      .concat(Object.keys(fixas).filter((k) => k.startsWith(d + '_')).map((k) => [k.split('_')[1], '<span class="hlivre com">' + horaBR(k.split('_')[1]) + ' · ' + esc(fixas[k].join(' e ')) + '</span>']));
    return '<div><b>' + DIAS[d] + '</b><span>' + (it.sort((x, y) => x[0].localeCompare(y[0])).map((x) => x[1]).join('') || '<small>sem horário</small>') + '</span></div>';
  }).join('') + '</div>' + (!ehAdmin ? '<p style="margin:14px 0 0"><b>Precisa mudar algum horário?</b> Fala com a Lari, que ela arruma pra você.</p>' : '<div class="form-repo"><div class="campo"><label>DIA<select data-nd>' + [1, 2, 3, 4, 5].map((d) => '<option value="' + d + '">' + DIAS[d] + '</option>').join('') + '</select></label></div><div class="campo"><label>HORÁRIO<input type="time" data-nh></label></div><button type="button" class="mini on" data-mais>Adicionar horário</button></div>');
  if (!ehAdmin) return;
  box.querySelectorAll('[data-tira]').forEach((b) => { b.onclick = () => { const [d, h] = b.dataset.tira.split('_'); guardar(livres.filter((x) => !(x.dia === Number(d) && x.hora === h))); }; });
  box.querySelector('[data-mais]').onclick = async () => {
    const dia = Number(box.querySelector('[data-nd]').value), hora = box.querySelector('[data-nh]').value;
    if (!hora) { box.querySelector('[data-nh]').focus(); return; }
    const quem = professoras.find((p) => p.email === prof);
    if (quem) {
      let t; try { t = (await buscarTurmas()).find((o) => noAr(o) && mesmaProf(o.prof, quem.nome) && cruza(o, dia, hora)); } catch (e) {}
      if (t) { box.querySelectorAll('.erro').forEach((x) => x.remove()); box.insertAdjacentHTML('beforeend', '<p class="msg erro">Esse horário já é de aula: ' + esc(nomeTurma(t) + ', ' + horasTurma(t)) + '. Reposição é só hora que sobra.</p>'); return; }
    }
    if (!livres.some((x) => x.dia === dia && x.hora === hora)) guardar(livres.concat({ dia, hora }));
  };
}
function aRepor(t, idi) { return Object.values(t.chamadas).filter((x) => x.idioma === idi && x.s === 'avisou' && (x.modo || 'individual') === 'individual' && !repoDe(t.a, idi, x.data, x.hora)).sort((x, y) => (x.data + x.hora).localeCompare(y.data + y.hora)); }
function selo(tipo) { return tipo === 'reposicao' ? '<span class="etq repo">Reposição</span>' : '<span class="etq">Aula fixa</span>'; }

// ---------- chamada ----------
const STATUS = { veio: '✓ Veio', avisou: 'Avisou antes', faltou: 'Faltou', gravada: 'Aula gravada' };
// dupla e grupo não têm reposição: quem perde recebe a gravação, e a aula conta como dada
function opcoes(tipo) { return tipo === 'individual' ? ['veio', 'avisou', 'faltou'] : ['veio', 'faltou', 'gravada']; }
function rotulo(s, tipo) { return s === 'faltou' && tipo !== 'individual' ? 'Não veio' : STATUS[s] || ''; }
function efeito(s, tipo) {
  if (tipo !== 'individual') return s === 'faltou' || s === 'avisou' ? 'Recebe a gravação da aula.' : s === 'gravada' ? 'A aula não foi ao vivo: você gravou. Conta como aula dada.' : '';
  if (s === 'avisou') return 'Tem direito a reposição.';
  if (s === 'faltou') return 'Sem reposição.';
  return '';
}
async function salvarChamada(t, idi, x, dados) {
  const id = idAula(idi, x.data, x.hora), c = cursoDe(t.a, idi);
  const novo = Object.assign({ obs: '', idioma: idi, data: x.data, hora: x.hora, tipo: x.tipo, modo: c.tipo, prof: c.prof, nome: t.a.nome || t.a.email }, x.de ? { de: x.de } : {}, t.chamadas[id], dados);
  await setDoc(doc(db, 'alunas', t.a.email, 'chamadas', id), novo, { merge: true });
  t.chamadas[id] = novo;
  if (dados.s === 'veio') { updateDoc(doc(db, 'alunas', t.a.email), { ultimaAula: x.data }).catch(() => {}); }
}
// botões Veio / Avisou antes / Faltou
function botoesChamada(box, t, idi, x, depois) {
  const s = statusDe(t, idi, x), tipo = cursoDe(t.a, idi).tipo;
  const feita = t.chamadas[idAula(idi, x.data, x.hora)];
  const dela = (feita && feita.prof) || cursoDe(t.a, idi).prof;
  if (fechados[x.data.slice(0, 7) + '_' + dela] || (!ehAdmin && dela !== meuEmail())) {
    box.innerHTML = '<b>' + (rotulo(s, tipo) || 'Sem chamada') + '</b><small class="efeito">' + (fechados[x.data.slice(0, 7) + '_' + dela] ? 'Mês fechado pela Clack.' : 'Aula de outra professora.') + '</small>';
    return;
  }
  box.innerHTML = '<div class="presenca">' + opcoes(tipo).map((k) => '<button type="button" class="mini st-' + k + (s === k ? ' on' : '') + '" aria-pressed="' + (s === k) + '" data-s="' + k + '">' + rotulo(k, tipo) + '</button>').join('') + '</div>' +
    (efeito(s, tipo) ? '<small class="efeito">' + efeito(s, tipo) + '</small>' : '');
  box.querySelectorAll('[data-s]').forEach((b) => { b.onclick = async () => {
    const rp = s === 'avisou' && repoDe(t.a, idi, x.data, x.hora);
    if (rp) { if (!box.querySelector('.msg')) box.insertAdjacentHTML('beforeend', '<p class="msg erro">Essa aula já tem reposição em ' + dataCurta(rp.data) + '. Pra mudar, apaga a reposição antes.</p>'); return; }
    box.querySelectorAll('button').forEach((y) => { y.disabled = true; });
    try { await salvarChamada(t, idi, x, { s: s === b.dataset.s ? '' : b.dataset.s, auto: false, mexeu: true }); botoesChamada(box, t, idi, x, depois); if (depois) depois(); }
    catch (e) { botoesChamada(box, t, idi, x, depois); box.insertAdjacentHTML('beforeend', '<p class="msg erro">Não deu pra salvar. Confere a internet e tenta de novo.</p>'); }
  }; });
}
function cardAula(x, mostraData) {
  const el = document.createElement('div');
  el.className = 'card-aula';
  const I = IDIOMAS.find((k) => k.id === x.idioma);
  el.innerHTML = '<div class="hora" style="background:' + I.cor + ';color:' + I.tinta + '">' + (mostraData ? '<small>' + dataCurta(x.data) + '</small>' : '') + horaBR(x.hora) + '</div>' +
    '<div class="miolo"><small>' + I.nome + ' · ' + TIPOS[x.tipo] + ' ' + selo(x.itens[0].aula.tipo) + (ehAdmin ? ' · ' + (x.prof ? 'prof. ' + esc(x.prof === ADMIN ? 'Lari (você)' : x.profNome || nomeProf(x.prof)) : 'sem professora') : '') + (horaAqui(x.hora) ? ' · ' + horaAqui(x.hora) : '') + '</small></div>';
  const m = el.querySelector('.miolo');
  const refaz = [];
  x.itens.forEach(({ t, aula }) => {
    const l = document.createElement('div');
    l.className = 'linha-aluna';
    l.innerHTML = '<button type="button" class="nome">' + esc(t.a.nome || t.a.email) + '</button>' + etiquetaConf(t.a, x.idioma, aula) + '<div class="onde"></div>';
    l.querySelector('.nome').onclick = () => abrirFicha(t.a, x.idioma);
    const onde = l.querySelector('.onde');
    const pinta = () => botoesChamada(onde, t, x.idioma, aula, async () => {
      if (x.tipo === 'individual' || statusDe(t, x.idioma, aula) !== 'gravada') return;
      for (const o of x.itens) if (o.t !== t && statusDe(o.t, x.idioma, o.aula) !== 'gravada') await salvarChamada(o.t, x.idioma, o.aula, { s: 'gravada' }).catch(() => {});
      refaz.forEach((f) => f());
    });
    refaz.push(pinta); pinta();
    m.appendChild(l);
  });
  return el;
}

// ---------- ficha da aluna: datas do mês, chamada, reposição e relatório ----------
let fichaAberta = null; // { t, idi, mes }
async function abrirFicha(a, idi, mes, vista) {
  if ($('tela-ficha').hidden) voltaFicha = $('tela-admin').hidden ? 'inicio' : 'admin';
  const t = { a, chamadas: {}, duvidas: [] };
  const esta = fichaAberta = { t, idi, mes: mes || iso(agora()).slice(0, 7), vista: vista || '' };
  mostrar('ficha');
  $('fichaHost').innerHTML = '<p>Carregando…</p>';
  await carregarFechados();
  try { (await getDocs(collection(db, 'alunas', a.email, 'chamadas'))).forEach((s) => { t.chamadas[s.id] = s.data(); }); } catch (e) {}
  await buscarRepos(a); await buscarConf(a);
  if (!turma.length) { try { await carregarTurma(); } catch (e) {} }
  await Promise.all([carregarOnde(a), a.uid ? carregarGostos(a, a.uid) : 0]);
  if (fichaAberta !== esta || $('tela-ficha').hidden) return;
  desenharFicha();
}
async function desenharFicha() {
  const { t, idi, mes } = fichaAberta, a = t.a, c = cursoDe(a, idi), host = $('fichaHost');
  const [ano, m] = mes.split('-').map(Number);
  const hor = (c.horarios || []).filter((h) => h.hora).map((h) => DIAS[h.dia] + ' ' + asHoras(h.hora)).join(' e ');
  const datas = [];
  for (let d = 1; d <= new Date(ano, m, 0).getDate(); d++) datas.push(...aulasNoDia(a, idi, mes + '-' + String(d).padStart(2, '0')));
  const tem = new Set(datas.map((x) => idAula(idi, x.data, x.hora)));
  Object.entries(t.chamadas).forEach(([id, x]) => { if (x.idioma === idi && x.data.startsWith(mes) && x.s && !tem.has(id)) datas.push({ data: x.data, hora: x.hora, tipo: x.tipo, sem: '', de: x.de || '' }); });
  datas.sort((x, y) => (x.data + x.hora).localeCompare(y.data + y.hora));
  const doIdi = Object.values(t.chamadas).filter((x) => x.idioma === idi);
  host.innerHTML =
    '<div class="ola"><p class="script">' + esc(nomeIdioma(idi)) + ' · ' + TIPOS[c.tipo] + (c.tipo === 'dupla' && c.dupla ? ' com ' + esc(c.dupla) : '') + '</p><h2>' + esc(a.nome || a.email) + '</h2>' +
    '<p>' + (hor ? 'Aula de <b>' + hor + '</b>' : 'Sem dia e horário ainda. A Clack coloca na Gestão.') + (ehAdmin && c.prof ? ' · prof. ' + esc(c.prof === ADMIN ? 'Lari' : c.profNome || nomeProf(c.prof)) : '') + '</p></div>' +
    '<div id="caixaAula"></div>' +
    '<div class="mes"><button type="button" class="mini" data-mes="-1" aria-label="Mês anterior">‹</button><b>' + MESES[m - 1] + ' de ' + ano + '</b><button type="button" class="mini" data-mes="1" aria-label="Próximo mês">›</button></div>' +
    '<div class="card"><p class="rot">LISTA DE PRESENÇA</p><p class="conta" id="contaMes"></p><div id="datasMes"></div>' +
    '<details class="regras"><summary>Quando marcar cada um?</summary>' + (c.tipo === 'individual' ? '<p><b>Veio:</b> a aula aconteceu.</p><p><b>Avisou antes:</b> avisou com 1 hora ou mais. Tem reposição.</p><p><b>Faltou:</b> não apareceu ou avisou com menos de 1 hora. Não tem reposição.</p>' : '<p><b>Veio:</b> ela participou da aula ao vivo.</p><p><b>Não veio:</b> ela recebe a gravação. Não tem reposição.</p><p><b>Aula gravada:</b> não deu pra fazer ao vivo e você gravou a aula pra turma.</p>') + '</details></div>' +
    (c.tipo === 'individual' ? '<div class="card az" id="cardRepo"><p class="rot">REPOSIÇÃO</p><div id="propostas"></div><p id="saldoRepo"></p><div id="formRepo" hidden><div class="campo"><label for="repoDe">QUAL AULA VOCÊ VAI REPOR?</label><select id="repoDe"></select></div><p class="rot" style="margin-top:16px">ESCOLHE UM HORÁRIO LIVRE SEU</p><div id="vagas"></div><details class="regras"><summary>Outro dia ou horário, ou uma reposição que você já deu</summary><div class="form-repo" style="margin-top:10px"><div class="campo"><label for="repoData">DIA</label><input type="date" id="repoData"></div><div class="campo"><label for="repoHora">HORÁRIO</label><input type="time" id="repoHora"></div></div></details><button type="button" class="btn" id="btnRepo" style="margin-top:16px">Mandar pra ' + esc(chamar(a)) + '</button></div><p class="msg" id="msgRepo" hidden></p></div>' : '') +
    '<div class="card vi"><p class="rot">RELATÓRIO DE ' + MESES[m - 1].toUpperCase() + '</p><p>Só as professoras dela e a Clack veem.</p>' +
    '<div class="campo"><label for="relParou">RECADO PRA PRÓXIMA AULA</label><textarea id="relParou" rows="2" placeholder="Ex.: falta fazer o diálogo do slide 10."></textarea></div>' +
    '<div class="campo"><label for="relObs">COMO ELA ESTÁ INDO</label><textarea id="relObs" rows="4" placeholder="Ex.: entende bem, mas trava na hora de falar."></textarea></div><small id="relStatus"></small></div>' +
    '<button type="button" class="mini extra" id="fichaLib">Liberar aulas</button><div class="liberar" id="fichaLibBox" hidden></div>';
  caixaAula($('caixaAula'), juntas(a, idi), idi, fichaAberta.vista); fichaAberta.vista = '';
  host.querySelectorAll('[data-mes]').forEach((b) => { b.onclick = () => { const d = new Date(ano, m - 1 + Number(b.dataset.mes), 1); fichaAberta.mes = iso(d).slice(0, 7); desenharFicha(); }; });
  const contar2 = () => {
    const l = datas.map((x) => statusDe(t, idi, x));
    const n = (k) => l.filter((s) => s === k).length, v = n('veio'), av = n('avisou'), f = n('faltou');
    $('contaMes').textContent = datas.filter((x) => !x.sem).length + ' aulas no mês · ' + v + (v === 1 ? ' presença' : ' presenças') + ' · ' + (av + f) + (av + f === 1 ? ' falta' : ' faltas') + (n('gravada') ? ' · ' + plural(n('gravada'), 'aula gravada', 'aulas gravadas') : '');
  };
  const box = $('datasMes');
  if (!datas.length) box.innerHTML = '<p>' + (hor ? 'Não tem aula nesse mês.' : 'As datas aparecem aqui quando a Clack colocar o dia e o horário dela.') + '</p>';
  datas.forEach((x) => {
    const l = document.createElement('div');
    l.className = 'data-aula' + (x.sem ? ' sem' : '');
    l.innerHTML = '<b class="dt">' + dataCurta(x.data) + ' <small>' + horaBR(x.hora) + '</small>' + '<br>' + (x.sem ? '' : selo(x.tipo)) + (x.de ? '<small class="repoe">repõe a aula de ' + dataCurta(x.de) + '</small>' : '') + '</b><div class="onde"></div>';
    const onde = l.querySelector('.onde');
    if (x.sem) onde.textContent = 'Sem aula · ' + x.sem;
    else if (x.data > iso(agora()) && !statusDe(t, idi, x)) onde.innerHTML = '<small>Ainda vai acontecer</small> ' + (confDe(a, idi, x.data, x.hora) ? etiquetaConf(a, idi, x) : '');
    else {
      const aoMudar = () => { contar2(); desenharSaldo(); };
      const bt = document.createElement('div'); onde.appendChild(bt); botoesChamada(bt, t, idi, x, aoMudar);
      const ob = document.createElement('input'); ob.type = 'text'; ob.placeholder = 'O que vocês fizeram na aula? (se quiser)'; ob.setAttribute('aria-label', 'Anotação da aula de ' + dataCurta(x.data));
      ob.value = (t.chamadas[idAula(idi, x.data, x.hora)] || {}).obs || '';
      ob.onchange = () => salvarChamada(t, idi, x, { obs: ob.value.trim() }).catch(() => {});
      onde.appendChild(ob);
    }
    const cf = confDe(a, idi, x.data, x.hora);
    if (cf && cf.resp === 'nao' && (x.data <= iso(agora()) || statusDe(t, idi, x))) onde.insertAdjacentHTML('afterbegin', '<p style="margin:0 0 6px">' + etiquetaConf(a, idi, x) + (cf.recado ? ' “' + esc(cf.recado) + '”' : '') + '</p>');
    const rp = repoDe(a, idi, x.data, x.hora);
    if (rp && statusDe(t, idi, x) === 'avisou') onde.insertAdjacentHTML('beforeend', '<small class="efeito">' + (rp.estado === 'esperando' ? 'Reposição sugerida: ' + quandoRepo(rp) + '. Falta ela responder.' : 'Reposição em ' + quandoRepo(rp)) + '</small>');
    if (x.tipo === 'reposicao' && !fechados[x.data.slice(0, 7) + '_' + c.prof]) {
      const ap = document.createElement('button'); ap.type = 'button'; ap.className = 'link'; ap.style.cssText = 'display:block;padding-left:0'; ap.textContent = 'Apagar esta reposição';
      ap.onclick = async () => {
        if (ap.dataset.ok !== '1') { ap.dataset.ok = '1'; ap.textContent = 'Toca de novo pra apagar'; return; }
        try { if (statusDe(t, idi, x)) await salvarChamada(t, idi, x, { s: '' }); await deleteDoc(doc(db, 'alunas', a.email, 'reposicoes', idAula(idi, x.data, x.hora))); await buscarRepos(a); desenharFicha(); } catch (e) { ap.textContent = 'Não deu pra apagar. Tenta de novo.'; }
      };
      onde.appendChild(ap);
    }
    box.appendChild(l);
  });
  function desenharSaldo() {
    if (!$('saldoRepo')) return;
    const l = aRepor(t, idi);
    const meus = (a.reposicoes || []).filter((r) => r.idioma === idi), P = $('propostas'), nome = esc(chamar(a));
    P.innerHTML = '';
    meus.filter((r) => r.estado === 'esperando').forEach((r) => {
      const passou = jaPassou(r.data, r.hora), d = document.createElement('div'); d.className = 'proposta';
      d.innerHTML = '<p><b>' + (passou ? nome + ' não respondeu' : 'Esperando ' + nome + ' responder') + ':</b> ' + quandoRepo(r) + ', no lugar de ' + dataCurta(r.de) + '.</p><div class="botoes-pag">' + (passou ? '<button type="button" class="mini on" data-foi>Essa aula aconteceu</button>' : '') + '<button type="button" class="mini" data-can>Cancelar e escolher outro</button></div>';
      const faz = async (f) => { try { await f(); await buscarRepos(a); desenharFicha(); } catch (e) { aviso($('msgRepo'), 'Não deu pra salvar. Tenta de novo.'); } };
      d.querySelector('[data-can]').onclick = () => faz(() => deleteDoc(doc(db, 'alunas', a.email, 'reposicoes', r.id)));
      if (passou) d.querySelector('[data-foi]').onclick = () => faz(async () => { await updateDoc(doc(db, 'alunas', a.email, 'reposicoes', r.id), { estado: 'sim' }); await salvarChamada(t, idi, { data: r.data, hora: r.hora, tipo: 'reposicao', de: r.de }, { s: 'veio' }); });
      P.appendChild(d);
    });
    meus.filter((r) => r.estado === 'nao' && l.some((x) => x.data === r.de && x.hora === r.deHora)).forEach((r) => { P.insertAdjacentHTML('beforeend', '<div class="proposta nao"><p><b>' + nome + ' não consegue</b> ' + quandoRepo(r) + '.' + (r.recado ? ' Ela escreveu: “' + esc(r.recado) + '”' : '') + '</p></div>'); });
    $('saldoRepo').innerHTML = l.length ? '<b>' + plural(l.length, 'aula pra repor.', 'aulas pra repor.') + '</b> Você escolhe o horário e ' + nome + ' diz se pode.' : P.innerHTML ? '' : 'Nenhuma aula pra repor. Quando ela avisar que não vem, marca “Avisou antes” na aula e escolhe a reposição aqui.';
    $('formRepo').hidden = !l.length;
    $('repoDe').innerHTML = l.map((x) => '<option value="' + x.data + '_' + x.hora + '">' + dataCurta(x.data) + ', ' + horaBR(x.hora) + '</option>').join('');
    const V = $('vagas'), abertas = l.length ? vagas(c.prof, a, 35) : [];
    let todas = [];
    const mostra = (n) => {
      V.innerHTML = todas.length ? '<div class="semana">' + todas.slice(0, n).map((v) => '<div><b>' + dataCurta(v.data) + '</b><span>' + v.horas.map((h) => '<button type="button" class="mini" data-v="' + v.data + '_' + h + '">' + horaBR(h) + '</button>').join('') + '</span></div>').join('') + '</div>' + (todas.length > n ? '<button type="button" class="link" data-mais style="padding-left:0">Ver mais datas</button>' : '') : '<p>' + (livresDe(c.prof).length ? 'Nenhum horário livre nas próximas 4 semanas.' : 'Você ainda não colocou os seus horários livres. Dá pra colocar na página inicial.') + ' Pode usar a opção aqui embaixo.</p>';
      V.querySelectorAll('[data-v]').forEach((b) => { b.onclick = () => { const on = b.classList.contains('on'); V.querySelectorAll('[data-v]').forEach((y) => y.classList.remove('on')); if (!on) b.classList.add('on'); $('repoData').value = ''; $('repoHora').value = ''; botao(); }; });
      const m = V.querySelector('[data-mais]'); if (m) m.onclick = () => mostra(99);
    };
    const filtra = () => { const de = $('repoDe').value.split('_')[0] || ''; todas = abertas.filter((v) => v.data > de); mostra(6); };
    filtra(); $('repoDe').onchange = filtra;
    $('repoData').onchange = $('repoHora').onchange = () => { V.querySelectorAll('[data-v]').forEach((y) => y.classList.remove('on')); botao(); };
  }
  const escolhido = () => { const b = host.querySelector('#vagas .on'); return b ? b.dataset.v.split('_') : [$('repoData').value, $('repoHora').value]; };
  function botao() { const [d, h] = escolhido(); $('btnRepo').textContent = d && h && jaPassou(d, h) ? 'Salvar reposição já dada' : 'Mandar pra ' + chamar(a); }
  contar2(); desenharSaldo();
  if ($('btnRepo')) $('btnRepo').onclick = async () => {
    const [data, hora] = escolhido();
    if (!data || !hora) { aviso($('msgRepo'), 'Escolhe um horário.'); return; }
    if (aulasNoDia(a, idi, data).some((x) => x.hora === hora)) { aviso($('msgRepo'), 'Ela já tem aula nesse dia e horário.'); return; }
    if ([0, 6].includes(deIso(data).getDay())) { aviso($('msgRepo'), 'A Clack não tem aula no fim de semana. Escolhe de segunda a sexta.'); return; }
    const [de, deHora] = $('repoDe').value.split('_');
    if (data <= de && !(data === de && hora > deHora)) { aviso($('msgRepo'), 'A reposição precisa ser depois da aula que ela perdeu.'); return; }
    if (fechados[data.slice(0, 7) + '_' + c.prof]) { aviso($('msgRepo'), 'Esse mês já foi fechado pela Clack.'); return; }
    const dada = jaPassou(data, hora); // se já aconteceu, entra direto como aula dada
    $('btnRepo').disabled = true;
    try {
      await setDoc(doc(db, 'alunas', a.email, 'reposicoes', idAula(idi, data, hora)), { idioma: idi, data, hora, de, deHora, prof: c.prof, profNome: c.profNome || '', estado: dada ? 'sim' : 'esperando', recado: '' });
      await buscarRepos(a);
      if (dada) { await salvarChamada(t, idi, { data, hora, tipo: 'reposicao', de }, { s: 'veio' }); fichaAberta.mes = data.slice(0, 7); }
      desenharFicha();
    } catch (e) { $('btnRepo').disabled = false; aviso($('msgRepo'), 'Não deu pra marcar. Tenta de novo.'); }
  };
  $('fichaLib').onclick = () => { const b = $('fichaLibBox'); b.hidden = !b.hidden; if (!b.hidden) desenharLiberar(b, a); };
  // relatório do mês
  const ref = doc(db, 'alunas', a.email, 'relatorios', idi + '_' + mes);
  let tm = null;
  const guardar = () => {
    $('relStatus').textContent = 'Salvando…'; clearTimeout(tm);
    const dados = { idioma: idi, mes, parou: $('relParou').value, obs: $('relObs').value, por: meuEmail() }, st = $('relStatus');
    tm = setTimeout(async () => { try { await setDoc(ref, dados, { merge: true }); st.textContent = 'Salvo ✓'; } catch (e) { st.textContent = 'Não deu pra salvar. Confere a internet.'; } }, 600);
  };
  const p = $('relParou'), o = $('relObs');
  try { const s = await getDoc(ref); if (s.exists() && p.isConnected) { p.value = p.value || s.data().parou || ''; o.value = o.value || s.data().obs || ''; } } catch (e) {}
  p.oninput = guardar; o.oninput = guardar;
}

// ---------- dúvidas ----------
async function ligarDuvidas(id) {
  if (!ficha) return;
  const E = EBOOKS[id], col = ['alunas', meuEmail(), 'duvidas'], prof = cursoDe(ficha, E.idioma).profNome;
  const quem = prof ? 'a prof. ' + prof : 'a sua professora';
  let minhas = [];
  try { (await getDocs(query(collection(db, ...col), where('ebook', '==', id)))).forEach((s) => { minhas.push(s.data()); }); } catch (e) {}
  if (ebookAberto !== id) return;
  $('ebookHost').querySelectorAll('section.bloco').forEach((sec) => {
    if (!/^ex\d+$/.test(sec.id) || sec.querySelector('.duvida')) return;
    const tit = (sec.querySelector('h2') || {}).textContent || '';
    const el = document.createElement('div');
    el.className = 'duvida';
    sec.appendChild(el);
    const desenhar = () => {
      el.innerHTML = minhas.filter((d) => d.ex === sec.id).map((d) => '<div class="duvida-ok"><b>Sua dúvida:</b> ' + esc(d.texto || 'Quero ajuda nesse exercício.') + '<br>' +
        (d.resposta ? '<b>Resposta da prof.:</b> ' + esc(d.resposta) : d.resolvida ? 'A sua professora já te respondeu essa na aula ✓' : 'Já foi pra ' + esc(quem.replace(/^a /, '')) + '. Pode seguir pro próximo, tá?') + '</div>').join('') +
        '<button type="button" class="mini">🙋‍♀️ Tenho uma dúvida</button><div class="duvida-form" hidden><label for="dv_' + sec.id + '">O que não ficou claro? Se não souber explicar, pode mandar em branco.</label><textarea id="dv_' + sec.id + '" rows="3"></textarea><button type="button" class="btn">Mandar pra ' + esc(quem.replace(/^a /, '')) + '</button></div>';
      const f = el.querySelector('.duvida-form');
      el.querySelector('.mini').onclick = () => { f.hidden = !f.hidden; if (!f.hidden) f.querySelector('textarea').focus(); };
      f.querySelector('.btn').onclick = async (ev) => {
        ev.target.disabled = true;
        const d = { idioma: E.idioma, ebook: id, ex: sec.id, exTitulo: tit.replace(/\s+/g, ' ').trim(), texto: f.querySelector('textarea').value.trim().slice(0, 1000), em: agora().toISOString(), resposta: '', resolvida: false };
        try { await setDoc(doc(db, ...col, String(Date.now())), d); minhas.push(d); desenhar(); }
        catch (e) { ev.target.disabled = false; f.insertAdjacentHTML('beforeend', '<p class="msg erro">Não deu pra mandar. Confere a internet e tenta de novo.</p>'); }
      };
    };
    desenhar();
  });
}
function cardDuvida(t, d, depois) {
  const el = document.createElement('div');
  el.className = 'card-duvida';
  const E = EBOOKS[d.ebook] || {};
  el.innerHTML = '<b>' + esc(t.a.nome || t.a.email) + '</b><small>' + nomeIdioma(d.idioma) + ' · Aula ' + (E.aula || '') + ' · ' + esc(d.ex.replace('ex', 'Exercício ')) + ' · ' + esc(d.exTitulo) + '</small>' +
    '<p>“' + esc(d.texto || 'Quero ajuda nesse exercício.') + '”</p><textarea rows="2" aria-label="Resposta pra ' + esc(chamar(t.a)) + '" placeholder="Escreve a resposta pra ' + esc(chamar(t.a)) + '"></textarea>' +
    '<div class="botoes"><button type="button" class="mini on" data-r>Responder</button><button type="button" class="mini" data-v>Já respondi na aula</button><button type="button" class="mini" data-c>Ver o exercício</button></div>';
  const fechar = async (resposta) => {
    try { await updateDoc(doc(db, 'alunas', t.a.email, 'duvidas', d.id), { resposta, resolvida: true }); t.duvidas = t.duvidas.filter((x) => x !== d); depois(); }
    catch (e) { el.insertAdjacentHTML('beforeend', '<p class="msg erro">Não deu pra salvar. Tenta de novo.</p>'); }
  };
  el.querySelector('[data-r]').onclick = () => { const x = el.querySelector('textarea'); if (x.value.trim()) fechar(x.value.trim()); else x.focus(); };
  el.querySelector('[data-v]').onclick = () => fechar('');
  el.querySelector('[data-c]').onclick = async () => { await abrirEbook(d.ebook); const s = document.getElementById(d.ex); if (s) s.scrollIntoView(); };
  return el;
}

// ---------- frases de abertura ----------
// muda a cada dia, sem trocar toda hora que ela abre
function sorteia(l) { return l[Math.floor(deIso(iso(agora())).getTime() / 864e5) % l.length]; }
function viuTutorial() { try { return localStorage.getItem('clack_tutorial_' + usuaria.uid) === '1'; } catch (e) { return true; } }
let acessoAnterior = null; // { primeiro, dias }
function fraseAluna(cont) {
  const n = chamar(ficha), hj = iso(agora());
  if (acessoAnterior && acessoAnterior.primeiro) return 'Bem-vinda, ' + n + '! Que alegria ter você aqui.' + (temGostos(ficha) || deixouPraDepois() ? ' Deixa eu te mostrar tudo rapidinho?' : '');
  if (acessoAnterior && acessoAnterior.dias >= 7) return sorteia([n + ', que saudade! Vem, a gente continua de onde você parou.', 'Que alegria te ver, ' + n + '! Tá tudo aqui, do jeitinho que você deixou.', 'Oi, ' + n + '! A semana foi corrida, né? Sem pressa, a gente recomeça devagarinho.']);
  const px = proximaAula(ficha, idiomasDe(ficha));
  if (px && px.data === hj) {
    const h = horaBR(px.hora), c = cursoDe(ficha, px.idioma), p = c.profNome ? 'a prof. ' + c.profNome : 'sua professora';
    const elenco = c.tipo === 'grupo' ? p + ', você e a turma toda!' : c.tipo === 'dupla' ? p + (c.dupla ? ', a ' + c.dupla : ', a sua dupla') + ' e você!' : p + ' e você!';
    return sorteia([n + ', hoje é dia de aula! A gente se vê às ' + h + ', tá?', 'Hoje tem a gente, ' + n + '! Às ' + h + ', já tô contando as horas.', n + ', separa um cantinho gostoso aí, que às ' + h + ' tem aula!', 'Elenco confirmado pra hoje às ' + h + ': ' + elenco]);
  }
  if (ficha.ultimaAula === hj) return sorteia(['Mais uma aula pra conta! Que orgulho de você, ' + n + '.', n + ', você foi muito bem hoje! Agora descansa, que você merece.', 'Palmas pra ' + n + ', que terminou mais uma!', 'Aula concluída, ' + n + '! Olha o tanto que você já caminhou.']);
  if (cont && cont.pct > 0) return sorteia(['Pausa feita, pipoca na mão... vamos continuar de onde você parou?', n + ', guardei tudinho do jeito que você deixou. Vamos continuar?'].concat(cont.pct >= 70 ? ['Falta só um pedacinho, ' + n + '! Quer terminar agora?'] : []));
  const l = cont ? ['Oi, ' + n + '! Tem cinco minutinhos? Dá pra treinar um pouquinho.'] : [];
  if (px) l.push('Que bom te ver por aqui, ' + n + '! Sua próxima aula é ' + quando(px.data) + ', ' + asHoras(px.hora) + '.');
  return l.length ? sorteia(l) : 'Que bom te ver por aqui, ' + n + '!';
}
function nomesDe(x) { const l = x.itens.map((i) => chamar(i.t.a)); return x.tipo === 'grupo' ? 'o grupo' : l.length > 1 ? 'a ' + l.slice(0, -1).join(', a ') + ' e a ' + l[l.length - 1] : 'a ' + l[0]; }
function fraseProf(hoje, pend) {
  const n = chamar(fichaProf), h = horaAgora(60);
  if (!viuTutorial()) return 'Bem-vinda ao time, ' + n + '! Que bom ter você na Clack. Deixa eu te mostrar como funciona?';
  const vem = hoje.filter((x) => x.hora >= h);
  if (vem.length && vem.length === hoje.length) return 'Oi, ' + n + '! Hoje você tem ' + hoje.length + (hoje.length === 1 ? ' aula. É' : ' aulas. A primeira é') + ' com ' + nomesDe(hoje[0]) + ', ' + asHoras(hoje[0].hora) + '.';
  if (pend.length) { const x = pend[pend.length - 1]; return n + ', ficou faltando a chamada ' + nomesDe(x).replace(/^o /, 'do ').replace(/(^|, | e )a /g, '$1da ') + '. É rapidinho!'; }
  if (vem.length) return 'Oi, ' + n + '! Sua próxima aula de hoje é com ' + nomesDe(vem[0]) + ', ' + asHoras(vem[0].hora) + '.';
  if (hoje.length) return 'Por hoje é só, ' + n + '! Obrigada por cuidar tão bem das nossas alunas.';
  const px = turma.map((t) => proximaAula(t.a, idiomasMeus(t.a))).filter(Boolean).sort((x, y) => (x.data + x.hora).localeCompare(y.data + y.hora))[0];
  return n + ', hoje a agenda tá livre!' + (px ? ' Sua próxima aula é ' + quando(px.data) + ', ' + asHoras(px.hora) + '.' : '');
}
function fraseDona(hoje) {
  const meu = hoje.filter((x) => x.prof === ADMIN).length, n = hoje.length, h = relogio().getHours();
  const oi = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  if (!n) return 'Hoje a Clack tá de folga, Lari. Descansa também, viu?';
  if (!meu) return 'Lari, hoje ' + (n === 1 ? 'é 1 aula na Clack e não é sua' : 'são ' + n + ' aulas na Clack e nenhuma é sua') + '. Aproveita!';
  return oi + ', Lari! Hoje a Clack tem ' + n + (n === 1 ? ' aula, e é sua.' : ' aulas, e ' + (meu === n ? 'todas são suas.' : meu + (meu === 1 ? ' é sua.' : ' são suas.')));
}

// ---------- desenhos ----------
const SV = {
  toca: '<svg viewBox="0 0 20 20" fill="#022E4C"><path d="M3 1l16 9-16 9z"/></svg>',
  ok: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="3.4"><path d="M3 11l5 5 9-11"/></svg>',
  cad: '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M5 9V6a5 5 0 0110 0v3h1v9H4V9zm2.4 0h5.2V6a2.6 2.6 0 00-5.2 0z"/></svg>',
  dv: '<svg viewBox="0 0 24 24" fill="#022E4C"><path d="M3 4h18v13h-9l-5 4v-4H3z"/></svg>',
  ch: '<svg viewBox="0 0 24 24" fill="none" stroke="#022E4C" stroke-width="3"><path d="M4 13l5 5L20 6"/></svg>',
  nv: '<svg viewBox="0 0 24 24" fill="none" stroke="#56061D" stroke-width="3.4"><path d="M5 5l14 14M19 5L5 19"/></svg>',
  rp: '<svg viewBox="0 0 24 24" fill="none" stroke="#022E4C" stroke-width="2.6"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/></svg>',
  st: '<svg viewBox="0 0 100 100"><path d="M50 4l11 33h35L68 58l11 34-29-20-29 20 11-34L4 37h35z" fill="#56061D"/></svg>',
  dn: '<svg viewBox="0 0 24 24" fill="none" stroke="#022E4C" stroke-width="2.6"><rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="12" cy="12" r="3.2"/></svg>',
  gente: '<svg viewBox="0 0 40 40" fill="#022E4C"><circle cx="14" cy="13" r="7"/><circle cx="28" cy="15" r="5.5"/><path d="M2 34c0-9 5-12 12-12s12 3 12 12zM28 23c6 0 10 3 10 11h-9c0-5-1-8-3-10z"/></svg>',
  pasta: '<svg viewBox="0 0 40 40" fill="#022E4C"><path d="M3 9h13l4 5h17v20H3z"/></svg>',
  hora: '<svg viewBox="0 0 40 40" fill="none" stroke="#022E4C" stroke-width="4"><circle cx="20" cy="20" r="15"/><path d="M20 11v9l7 4"/></svg>',
  livro: '<svg viewBox="0 0 40 40" fill="#022E4C"><path d="M19 9C14 5 8 5 3 7v25c5-2 11-2 16 2zM21 9c5-4 11-4 16-2v25c-5-2-11-2-16 2z"/></svg>',
  nota: '<svg viewBox="0 0 40 40" fill="none" stroke="#022E4C" stroke-width="4"><rect x="3" y="9" width="34" height="22" rx="3"/><circle cx="20" cy="20" r="5"/></svg>',
  astro: '<svg viewBox="0 0 40 40"><path d="M20 3l5 12h13L28 23l4 13-12-8-12 8 4-13L2 15h13z" fill="#022E4C"/></svg>',
  amor: '<svg viewBox="0 0 40 40" fill="#56061D"><path d="M20 35C4 24 3 16 6 11c4-6 11-5 14 1 3-6 10-7 14-1 3 5 2 13-14 24z"/></svg>',
};
function claquete(l1, l2, l3, id) {
  const ri = [0, 1, 2, 3, 4, 5], tam = (s, max, larg) => Math.min(max, Math.floor(larg / (s.length * 0.68)));
  return '<svg viewBox="0 0 320 270" aria-hidden="true"><defs><clipPath id="h' + id + '"><rect x="10" y="58" width="300" height="40" rx="6"/></clipPath><clipPath id="g' + id + '"><rect x="10" y="98" width="300" height="38"/></clipPath></defs>' +
    '<g ' + (id === 'a' ? 'class="haste"' : 'transform="rotate(-15 22 96)"') + '><rect x="10" y="58" width="300" height="40" rx="6" fill="#022E4C"/><g clip-path="url(#h' + id + ')" fill="#F8F3E8">' + ri.map((i) => '<path d="M' + (22 + i * 58) + ' 58h28l-20 40h-28z"/>').join('') + '</g></g>' +
    '<rect x="10" y="98" width="300" height="166" rx="10" fill="#022E4C"/><g clip-path="url(#g' + id + ')" fill="#F8F3E8">' + ri.map((i) => '<path d="M' + (2 + i * 58) + ' 98h28l20 38h-28z"/>').join('') + '</g><circle cx="22" cy="97" r="7" fill="#E0BC58"/>' +
    '<g font-family="Fraunces,Georgia,serif" font-weight="900"><text x="28" y="186" font-size="' + tam(l1, 41, 264) + '" fill="#E0BC58">' + esc(l1) + '</text><path d="M28 202H292M160 202V252" stroke="#F8F3E8" stroke-opacity=".45" stroke-width="2"/><text x="28" y="237" font-size="' + tam(l2, 22, 126) + '" fill="#F8F3E8">' + esc(l2) + '</text><text x="174" y="237" font-size="' + tam(l3, 22, 116) + '" fill="#F8F3E8">' + esc(l3) + '</text></g></svg>';
}
$('posterEntrar').innerHTML = '<i class="n-raios"></i>' + claquete('CLACK', 'Luz, câmera', 'ação!', 'p');

// ---------- abertura: a claquete bate e a tela abre (uma vez por dia) ----------
let fimAbertura = Promise.resolve(), pulaAbertura = null;
function quemSou() { return ficha && !ehAdmin ? 'aluna' : ehAdmin ? 'gestao' : 'prof'; }
function abertura(pediu) {
  const chave = 'clack_abertura_' + usuaria.uid, hj = iso(agora());
  if (!pediu) {
    try { if (localStorage.getItem(chave) === hj) return; localStorage.setItem(chave, hj); } catch (e) { return; }
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  }
  if (!document.body.animate || pulaAbertura) return;
  const q0 = quemSou();
  let l;
  if (q0 === 'aluna') {
    const libs = cadernosDa(ficha).filter((k) => estaLiberada(ficha, k)), ult = libs[libs.length - 1];
    l = [chamar(ficha).toUpperCase(), 'Cena ' + (ult ? EBOOKS[ult].aula : 1), nomeIdioma(ult ? EBOOKS[ult].idioma : idiomasDe(ficha)[0])];
  } else l = q0 === 'gestao' ? ['LARI', 'Produção', 'Clack'] : [chamar(fichaProf).toUpperCase(), 'Direção', fichaProf.idioma ? nomeIdioma(fichaProf.idioma) : 'Clack'];
  const A = document.createElement('button');
  A.type = 'button'; A.id = 'abre'; A.dataset.quem = q0; A.setAttribute('aria-label', 'Pular a abertura');
  const meia = (c) => '<span class="meia ' + c + ' n-ceu"><i class="n-raios"></i><span class="fil"><i></i></span></span>';
  A.innerHTML = meia('cima') + meia('baixo') + '<span class="cena">' + claquete(l[0], l[1], l[2], 'a') + '</span><span class="marca"><b>CLACK</b><span>SCHOOL</span></span><span class="clarao"></span><span class="pular">Toque pra pular</span>';
  document.body.appendChild(A);
  fimAbertura = new Promise((pronto) => {
    let vivo = true;
    const fim = () => { if (!vivo) return; vivo = false; pulaAbertura = null; A.remove(); pronto(); };
    pulaAbertura = fim; A.onclick = fim;
    const q = (s) => A.querySelector(s), an = (el, k, o) => el.animate(k, Object.assign({ fill: 'both', easing: 'ease-out' }, o)), dorme = (ms) => new Promise((r) => setTimeout(r, ms));
    (async () => {
      A.querySelectorAll('.n-raios').forEach((r) => an(r, [{ transform: 'rotate(0)' }, { transform: 'rotate(24deg)' }], { duration: 4000, easing: 'linear' }));
      A.querySelectorAll('.fil i').forEach((r, i) => an(r, [{ transform: 'translateX(0)' }, { transform: 'translateX(' + (i ? -46 : 46) + 'px)' }], { duration: 500, iterations: 9, easing: 'linear' }));
      an(q('.haste'), [{ transform: 'rotate(-26deg)' }, { transform: 'rotate(-26deg)' }], { duration: 1 });
      an(q('.cena'), [{ transform: 'translateY(-110%) rotate(-14deg)' }, { transform: 'translateY(3%) rotate(3deg)', offset: 0.75 }, { transform: 'none' }], { duration: 650 });
      await dorme(1250); if (!vivo) return;
      an(q('.haste'), [{ transform: 'rotate(-26deg)' }, { transform: 'rotate(-34deg)', offset: 0.55 }, { transform: 'rotate(0)' }], { duration: 330, easing: 'ease-in' });
      await dorme(320); if (!vivo) return;
      an(q('.clarao'), [{ opacity: 0.9 }, { opacity: 0 }], { duration: 300 });
      an(q('.cena'), [{ transform: 'none', opacity: 1 }, { transform: 'scale(1.06) rotate(-2deg)', opacity: 1, offset: 0.25 }, { transform: 'none', opacity: 1, offset: 0.6 }, { transform: 'scale(.7)', opacity: 0 }], { duration: 620 });
      await dorme(430); if (!vivo) return;
      an(q('.marca'), [{ opacity: 0, transform: 'scale(.4) rotate(-8deg)' }, { opacity: 1, transform: 'scale(1.12) rotate(2deg)', offset: 0.65 }, { opacity: 1, transform: 'none' }], { duration: 420 });
      await dorme(1050); if (!vivo) return;
      q('.pular').hidden = true;
      an(q('.marca'), [{ opacity: 1 }, { opacity: 0, transform: 'scale(1.25)' }], { duration: 260 });
      an(q('.cima'), [{ transform: 'none' }, { transform: 'translateY(-30%) rotate(-32deg)', offset: 0.75 }, { transform: 'translateY(-130%) rotate(-38deg)' }], { duration: 720, easing: 'ease-in' });
      an(q('.baixo'), [{ transform: 'none' }, { transform: 'translateY(125%)' }], { duration: 640, easing: 'ease-in' });
      await dorme(740); fim();
    })().catch(fim);
  });
}

// ---------- capa: a frase, com o final marcado ----------
function porFrase(s) {
  let c = -1;
  for (let i = 1; i < s.length - 6; i++) if (/[.!?:]/.test(s[i]) && s[i + 1] === ' ' && !/prof\.$/.test(s.slice(0, i + 1))) c = i + 1;
  if (c < 0) { const m = s.lastIndexOf(', '); if (m > 8) c = m + 1; }
  const a = c < 0 ? s : s.slice(0, c), b = c < 0 ? '' : s.slice(c + 1);
  const h = esc(a) + (b ? ' <mark' + (b.length < 19 ? ' class="cur"' : '') + '>' + esc(b) + '</mark>' : '');
  if ($('frase').innerHTML !== h) $('frase').innerHTML = h;
}
$('btnEu').onclick = () => { const m = $('menuEu'); m.hidden = !m.hidden; $('btnEu').setAttribute('aria-expanded', !m.hidden); };
document.addEventListener('click', (e) => { if (!e.target.closest('#menuEu,#btnEu')) { $('menuEu').hidden = true; $('btnEu').setAttribute('aria-expanded', false); } });

// ---------- notificações no celular ----------
const CHAVE_AVISOS = 'BAT6zRSvz6MPf-THcL7BIoDQ2m26lKf5GN_sQXYH9h5-dBqad65goiY5jhsUZ5B0koQZEpxGdeZlZYgAd2vhqts';
const PREVIA = !!window.__previaZerar, IPHONE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const NA_TELA = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function chaveAvisos() { return 'clack_avisos_' + usuaria.uid; }
function avisosLigados() { try { return localStorage.getItem(chaveAvisos()) || ''; } catch (e) { return ''; } }
async function ligarAvisos() {
  if (PREVIA) return;
  if (await Notification.requestPermission() !== 'granted') throw new Error('negou');
  const sw = await navigator.serviceWorker.register('firebase-messaging-sw.js');
  for (let i = 0; i < 40 && !(sw.active && sw.active.state === 'activated'); i++) await new Promise((r) => setTimeout(r, 250));
  const { getMessaging, getToken } = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging.js');
  const token = await getToken(getMessaging(app), { vapidKey: CHAVE_AVISOS, serviceWorkerRegistration: sw });
  if (!token) throw new Error('sem token');
  const id = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)))].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
  await setDoc(doc(db, 'avisos', id), { token, email: meuEmail(), perfil: quemSou(), aparelho: IPHONE ? 'iPhone' : 'Android', em: serverTimestamp() });
}
// cada celular guarda quando ligou; de vez em quando renova sozinho (e volta pra conta certa, se outra pessoa usou o mesmo celular)
async function renovarAvisos() {
  if (PREVIA || !avisosLigados() || !('Notification' in window) || Notification.permission !== 'granted') return;
  let dono = ''; try { dono = localStorage.getItem('clack_avisos_de') || ''; } catch (e) {}
  if (dono === usuaria.uid && Date.now() - Number(avisosLigados()) < 7 * 864e5) return;
  try { await ligarAvisos(); anotaAvisos(); } catch (e) { /* tenta de novo na próxima vez que abrir */ }
}
function anotaAvisos() { try { localStorage.setItem(chaveAvisos(), String(Date.now())); localStorage.setItem('clack_avisos_de', usuaria.uid); } catch (e) {} }
const AVISO_TXT = {
  gestao: 'Quando alguém quiser estudar na Clack ou um horário lotar, seu celular apita.',
  prof: 'Suas aulas do dia, aluna que não vem, dúvida nova e resposta de reposição chegam direto no seu celular.',
  aluna: 'Eu te lembro do dia da aula, aviso quando a sua dúvida for respondida e quando tiver aula nova.',
};
let ligandoAvisos = false;
function cartaoAvisos(onde) {
  if (!PREVIA && !/Android|iPhone|iPad|iPod/.test(navigator.userAgent) && !IPHONE) return;
  const pode = PREVIA || ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);
  if (PREVIA ? avisosLigados() : pode && avisosLigados() && Notification.permission === 'granted') { renovarAvisos(); return; }
  const adia = 'clack_avisos_depois_' + usuaria.uid; try { if (Date.now() < Number(localStorage.getItem(adia) || 0)) return; } catch (e) {}
  const s = document.createElement('section'); s.className = 'n-pri'; s.id = 'cartaoAvisos'; onde.appendChild(s);
  const depois = () => { const l = document.createElement('button'); l.type = 'button'; l.className = 'n-lk'; l.textContent = 'Agora não'; l.onclick = () => { try { localStorage.setItem(adia, String(Date.now() + 7 * 864e5)); } catch (e) {} s.remove(); }; s.appendChild(l); };
  if (!NA_TELA && !PREVIA) {
    s.innerHTML = '<h2>Quer que eu te avise no celular?</h2><p>Primeiro, coloca o app da Clack na tela inicial:</p><ol>' + (IPHONE ? '<li>Abre esta página no <b>Safari</b> e toca em <b>Compartilhar</b> (o quadradinho com a seta).</li><li>Escolhe <b>Adicionar à Tela de Início</b>.</li>' : '<li>Toca nos <b>três pontinhos</b> do Chrome, lá em cima.</li><li>Escolhe <b>Adicionar à tela inicial</b> e depois <b>Instalar</b>.</li>') + '<li>Abre o app pelo desenho da Clack que apareceu na tela. O botão de ligar as notificações vai estar aqui.</li></ol>';
    depois(); return;
  }
  s.innerHTML = '<h2>Quer que eu te avise no celular?</h2><p>' + AVISO_TXT[quemSou()] + '</p><button type="button" class="n-btn v">Ativar notificações</button><p class="msg" hidden></p>';
  depois();
  const b = s.querySelector('.n-btn'), m = s.querySelector('.msg');
  if (!pode) { b.hidden = true; aviso(m, 'Esse celular ainda não aceita notificação do app. Atualiza o sistema e tenta de novo.'); return; }
  b.onclick = async () => {
    b.disabled = true; b.textContent = 'Ligando…'; ligandoAvisos = true;
    try { await ligarAvisos(); anotaAvisos(); s.innerHTML = '<h2>Prontinho! 🎬</h2><p>As notificações estão ligadas neste celular.</p>'; }
    catch (e) {
      b.disabled = false; b.textContent = 'Tentar de novo';
      aviso(m, !PREVIA && Notification.permission === 'denied' ? 'As notificações da Clack estão bloqueadas no celular. Abre as configurações do app, toca em Notificações, permite e volta aqui.' : 'Não deu pra ligar agora. Confere a internet e tenta de novo.');
    } finally { ligandoAvisos = false; }
  };
}
// quem toca na notificação cai direto no lugar certo
function irPara(l) {
  if (!ehAdmin || !['interessadas', 'vagas'].includes(l)) return;
  abrirPainel('admin'); trocarAba(l === 'vagas' ? 'vagas' : 'inter');
}
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (usuaria && e.data && e.data.ir) irPara(e.data.ir); });

// ---------- páginas iniciais ----------
let verMat = false; // false = página inicial; true = pastas de aulas e materiais
function irMat(sim) {
  verMat = sim;
  $('tela-inicio').classList.toggle('mat', sim);
  $('casa').hidden = sim; $('secMat').hidden = !sim; $('peInicio').hidden = sim;
}
function abrirMateriais() {
  irMat(true); pasta = [];
  if (ficha && !ehAdmin) { const l = idiomasDe(ficha); pastaAluna = l.length === 1 ? [l[0]] : []; desenharPastasAluna(); } else desenharPastas();
  window.scrollTo(0, 0);
}
function irInicio() { limparBusca(); pasta = []; pastaAluna = []; irMat(false); abrirInicio(); }
function trilhaInicio(trilha) { const b = document.createElement('button'); b.type = 'button'; b.textContent = '← Início'; b.onclick = irInicio; trilha.appendChild(b); trilha.appendChild(document.createTextNode(' › ')); }
let colA = null, colB = null, colF = null;
function montaCasa() {
  $('casa').innerHTML = '<div class="n-cols"><div class="n-col" id="colA"></div><div class="n-col" id="colB"></div></div><div id="colF"></div>';
  colA = $('colA'); colB = $('colB'); colF = $('colF');
}
function sec(onde, titulo, id) { const s = document.createElement('section'); if (id) s.id = id; if (titulo) s.innerHTML = '<h2>' + titulo + '</h2>'; onde.appendChild(s); return s; }
// linha com bolinha colorida; "abre" pode ser uma ação ou um conteúdo que aparece embaixo
function coisa(onde, cor, ic, txt, acao, dentro) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'n-co';
  b.innerHTML = '<i style="background:' + cor + '">' + SV[ic] + '</i><span>' + txt + '</span><b class="set" aria-hidden="true">›</b>';
  onde.appendChild(b);
  if (dentro) {
    const d = document.createElement('div'); d.className = 'n-exp'; d.hidden = true; onde.appendChild(d);
    b.setAttribute('aria-expanded', 'false');
    b.onclick = () => { d.hidden = !d.hidden; b.setAttribute('aria-expanded', !d.hidden); if (!d.hidden && !d.firstChild) dentro(d); };
  } else b.onclick = acao;
  return b;
}
function atalhos(titulo, lista) {
  const s = sec(colF, titulo), g = document.createElement('div'); g.className = 'n-dois' + (lista.length > 2 ? ' q4' : ''); s.appendChild(g);
  lista.forEach(([cor, ic, txt, id, acao]) => { const b = document.createElement('button'); b.type = 'button'; b.style.background = cor; b.id = id; b.innerHTML = SV[ic] + txt; b.onclick = acao; g.appendChild(b); });
}
function telaSolta(titulo, texto) {
  voltaFicha = 'inicio'; fichaAberta = null; mostrar('ficha');
  $('fichaHost').innerHTML = '<div class="ola"><h2>' + titulo + '</h2><p>' + texto + '</p></div><div id="soltaBox"></div>';
  return $('soltaBox');
}

// uma aula de hoje (ou a próxima): onde parou, confirmação, slides, personalizar e chamada
function blocoAula(x, destaque) {
  const hj = iso(agora()), el = document.createElement('div'), grupo = x.itens.map((i) => i.t.a);
  const passou = jaPassou(x.data, x.hora), nomes = grupo.length > 1 ? grupo.map(chamar) : [grupo[0].nome || grupo[0].email];
  const nome = nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1] : nomes[0];
  const conf = x.itens.map((i) => confDe(i.t.a, x.idioma, x.data, x.hora)), n = grupo.length, vou = conf.filter((c) => c && c.resp === 'vou').length, nao = conf.filter((c) => c && c.resp === 'nao').length;
  const et = nao && n === 1 ? ['n', 'Não vem · avisou ' + tempoBR(antecedencia(conf[0]))] : nao ? ['n', plural(nao, 'avisou que não vem', 'avisaram que não vêm')] : vou === n ? ['', n > 1 ? 'Vão estar lá' : 'Vai estar lá'] : passou ? null : vou ? ['e', vou + ' de ' + n + ' confirmaram'] : ['e', n > 1 ? 'Ainda não confirmaram' : 'Ainda não confirmou'];
  el.className = 'n-bl' + (destaque ? ' ja' : '');
  el.innerHTML = '<button type="button" class="n-au"><span class="h">' + horaBR(x.hora) + '</span><span><b>' + esc(nome) + '</b><span>' + (x.tipo === 'individual' ? '' : TIPOS[x.tipo] + ' · ') + (ehAdmin || !fichaProf || !fichaProf.idioma ? nomeIdioma(x.idioma) + ' · ' : '') + (x.itens[0].aula.tipo === 'reposicao' ? 'reposição · ' : '') + esc(frasePonto(grupo[0], x.idioma, x.data === hj)) + '</span>' + (et ? '<span class="n-et ' + et[0] + '">' + et[1] + '</span>' : '') + (horaAqui(x.hora) ? '<span>' + horaAqui(x.hora) + '</span>' : '') + '</span></button>';
  el.querySelector('.n-au').onclick = () => abrirAula(grupo, x.idioma);
  const minha = !ehAdmin || x.prof === ADMIN;
  if (destaque) {
    const p = pontoDe(grupo[0], x.idioma), b = document.createElement('div'); b.className = 'n-bs';
    b.innerHTML = (p.id && EBOOKS[p.id].slides ? '<a class="n-btn v" target="_blank" rel="noopener" href="' + linkSlides(p) + '">Abrir os slides</a>' : '') + (p.id ? '<button type="button" class="n-btn" data-per>Personalizar</button>' : '');
    if (p.id) b.querySelector('[data-per]').onclick = () => abrirAula(grupo, x.idioma, 'texto');
    if (b.children.length) el.appendChild(b);
  }
  if (passou) {
    const c = document.createElement('div'); c.className = 'n-cham'; el.appendChild(c);
    const refaz = [];
    x.itens.forEach(({ t, aula }) => {
      const d = document.createElement('div'); if (n > 1) d.innerHTML = '<b>' + esc(chamar(t.a)) + '</b>';
      const on = document.createElement('div'); d.appendChild(on); c.appendChild(d);
      const pinta = () => botoesChamada(on, t, x.idioma, aula, async () => {
        if (x.tipo === 'individual' || statusDe(t, x.idioma, aula) !== 'gravada') return;
        for (const o of x.itens) if (o.t !== t && statusDe(o.t, x.idioma, o.aula) !== 'gravada') await salvarChamada(o.t, x.idioma, o.aula, { s: 'gravada' }).catch(() => {});
        refaz.forEach((f) => f());
      });
      refaz.push(pinta); pinta();
    });
    if (minha && x.data === hj && pontoDe(grupo[0], x.idioma).id) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'n-btn l'; b.textContent = ((grupo[0].onde || {})[x.idioma] || {}).em === hj ? 'Mudar onde paramos' : 'Marcar onde paramos';
      b.onclick = () => abrirAula(grupo, x.idioma, 'marcar'); c.appendChild(b);
    }
  }
  return el;
}
function cartaoDia(onde, titulo, lado, aulas) {
  const d = document.createElement('div'); d.className = 'n-dia'; d.innerHTML = '<div class="cab"><span>' + titulo + '</span><small>' + lado + '</small></div>';
  const h = horaAgora(60), hj = iso(agora());
  const prox = aulas.find((x) => (x.data > hj || x.hora >= h) && !x.itens.every((i) => (confDe(i.t.a, x.idioma, x.data, x.hora) || {}).resp === 'nao'));
  aulas.forEach((x) => d.appendChild(blocoAula(x, x === prox)));
  onde.appendChild(d);
}

async function casaEquipe(quieto) {
  const casa = $('casa');
  if (!quieto) { porFrase('Oi, ' + (ehAdmin ? 'Lari' : chamar(fichaProf)) + '!'); casa.innerHTML = '<p class="n-vazio">Carregando as aulas…</p>'; }
  if (ehAdmin) { painel = 'admin'; await carregarProfs(); }
  try { await carregarTurma(quieto); } catch (e) { casa.innerHTML = '<p class="msg erro">Não deu pra carregar as aulas. Confere a internet e atualiza a página.</p>'; return; }
  let lotou = [], novasInt = [];
  if (ehAdmin) { try { (await getDocs(query(collection(db, 'interessadas'), where('status', '==', 'nova')))).forEach((s) => novasInt.push(s.data())); novasInt.sort((a, b) => ((b.criadoEm && b.criadoEm.seconds) || 0) - ((a.criadoEm && a.criadoEm.seconds) || 0)); } catch (e) {} }
  if (ehAdmin) { try { lotou = (await olharLotados(await buscarTurmas())).filter((x) => !x.t.avisoVisto && !x.juntas.length && x.livres.length); } catch (e) {} }
  if (verMat || !usuaria) return;
  const hj = iso(agora()), hoje = aulasDoDia(hj), pend = pendentes(), minhas = ehAdmin ? hoje.filter((x) => x.prof === ADMIN) : hoje;
  porFrase(ehAdmin ? fraseDona(valem(hoje)) : fraseProf(valem(hoje), pend));
  montaCasa();
  const pre = document.createElement('section'); pre.id = 'blocoPrec'; let n = 0;
  const co = (...a) => { n++; return coisa(pre, ...a); };

  // o que só a dona vê
  if (ehAdmin) {
    const v = valem(hoje), nums = document.createElement('div'); nums.className = 'n-nums'; nums.id = 'nums';
    let volta = ''; if (semAula(hj)) for (let k = 1; k < 90 && !volta; k++) { const d = somaDias(hj, k), s = deIso(d).getDay(); if (!semAula(d) && s && s < 6) volta = Number(d.slice(8)) + '/' + Number(d.slice(5, 7)); }
    nums.innerHTML = [[v.length, v.length === 1 ? 'aula hoje' : 'aulas hoje'], volta ? [volta, 'a Clack volta'] : [v.filter((x) => x.prof === ADMIN).length, v.filter((x) => x.prof === ADMIN).length === 1 ? 'é sua' : 'são suas'], [turma.length, turma.length === 1 ? 'aluna na Clack' : 'alunas na Clack']].map(([a, b]) => '<div><b>' + a + '</b><span>' + b + '</span></div>').join('');
    colA.appendChild(nums); cartaoAvisos(colA);
    const alvo = location.hash.slice(1); if (['interessadas', 'vagas'].includes(alvo)) { history.replaceState(null, '', location.pathname); fimAbertura.then(() => irPara(alvo)); }
    const d1 = deIso(hj), ant = iso(new Date(d1.getFullYear(), d1.getMonth() - 1, 1)).slice(0, 7);
    if (d1.getDate() <= 10) {
      const falta = new Set(); turma.forEach((t) => Object.values(t.chamadas).forEach((x) => { if (x.s && x.prof !== ADMIN && x.data.startsWith(ant) && !fechados[ant + '_' + x.prof]) falta.add(x.prof); }));
      if (falta.size) co('#E0BC58', 'dn', 'O mês de ' + MESES[d1.getMonth() ? d1.getMonth() - 1 : 11] + ' fechou! Vem conferir os pagamentos', () => { mesPag = ant; abrirPainel('admin'); trocarAba('pag'); });
    }
    turma.filter(({ a }) => a.primeiroAcesso && a.primeiroAcesso >= somaDias(hj, -2)).forEach(({ a }) => co('#F2DADF', 'st', 'A ' + esc(chamar(a)) + ' acabou de entrar na Clack' + (temGostos(a) ? ' e já respondeu a ficha' : ''), () => abrirFicha(a, idiomasDe(a)[0])));
    turma.forEach(({ a }) => idiomasDe(a).forEach((i) => {
      const c = cursoDe(a, i);
      if (!c.prof) co('#BFD3DF', 'gente', esc(a.nome || a.email) + ' está sem professora de ' + nomeIdioma(i), () => abrirPainel('admin'));
      else if (!(c.horarios || []).some((h) => h.hora)) co('#BFD3DF', 'rp', esc(a.nome || a.email) + ' está sem dia e horário de ' + nomeIdioma(i), () => abrirPainel('admin'));
    }));
  }
  if (ehAdmin && novasInt.length) co('#F2DADF', 'gente', (novasInt.length === 1 ? '<b>' + esc(String(novasInt[0].nome || 'Uma pessoa').split(' ')[0]) + '</b> quer estudar na Clack!' : '<b>' + novasInt.length + ' pessoas novas</b> querem estudar na Clack!') + '<small>' + (novasInt.length === 1 ? esc([novasInt[0].formato, novasInt[0].idiomas].filter(Boolean).join(' de ')) + (novasInt[0].listaEspera ? ' · lista de espera' : ' · ' + esc(novasInt[0].horario || '')) : esc(novasInt.slice(0, 3).map((x) => String(x.nome || '').split(' ')[0]).join(', ')) + (novasInt.length > 3 ? ' e mais ' + (novasInt.length - 3) : '')) + '</small>', () => { filtroInt = 'nova'; abrirPainel('admin'); trocarAba('inter'); });
  if (ehAdmin) lotou.forEach((a) => co('#E0BC58', 'rp', esc(LANGV[a.t.idioma] + ': ' + horasLongas(a.t)) + ' lotou<small>' + (a.livres[0].eu ? 'só você está livre nesse horário' : 'a ' + esc(a.livres.map((p) => p.nome).join(' e a ')) + (a.livres.length > 1 ? ' também estão livres' : ' também está livre') + ', dá pra abrir outra turma') + '</small>', () => { filtroVagas = a.t.idioma; abrirPainel('admin'); trocarAba('vagas'); }));
  // avisos de quem não vem
  const avisos = [];
  turma.forEach((t) => Object.values(t.a.conf || {}).forEach((c) => { if (c.resp === 'nao' && idiomasMeus(t.a).includes(c.idioma) && !jaPassou(c.data, c.hora) && (!ehAdmin || cursoDe(t.a, c.idioma).prof === ADMIN || c.data === hj)) avisos.push([t, c]); }));
  const comRepo = new Set();
  avisos.sort((x, y) => (x[1].data + x[1].hora).localeCompare(y[1].data + y[1].hora)).forEach(([t, c]) => {
    const cu = cursoDe(t.a, c.idioma), ind = cu.tipo === 'individual', tem = ind && antecedencia(c) >= 60, rp = repoDe(t.a, c.idioma, c.data, c.hora), meu = !ehAdmin || cu.prof === ADMIN;
    if (tem && meu && rp) return; // já tem reposição: aparece logo abaixo
    if (tem && meu) comRepo.add(t.a.email + idAula(c.idioma, c.data, c.hora));
    co('#F2DADF', 'nv', esc(t.a.nome || t.a.email) + ' não vai conseguir vir ' + (c.data === hj ? 'hoje' : quando(c.data)) + ', ' + asHoras(c.hora) + '.' + (tem && !rp && meu ? ' Escolha um horário pra repor.' : '') + (c.recado ? '<small>“' + esc(c.recado) + '”</small>' : '') + '<small>' + nomeIdioma(c.idioma) + (ehAdmin && cu.prof !== ADMIN ? ' · prof. ' + esc(cu.profNome) : '') + ' · avisou ' + tempoBR(antecedencia(c)) + ' · ' + (!ind ? 'recebe a gravação' : tem ? 'tem reposição' : 'sem reposição') + '</small>',
      async () => { await abrirFicha(t.a, c.idioma); if (tem && $('cardRepo')) $('cardRepo').scrollIntoView({ block: 'center' }); });
  });
  // dúvidas
  const duv = []; turma.forEach((t) => t.duvidas.forEach((d) => duv.push([t, d])));
  duv.sort((x, y) => x[1].em.localeCompare(y[1].em)).forEach(([t, d]) => co('#E0BC58', 'dv', 'A ' + esc(chamar(t.a)) + ' tem uma dúvida no ' + esc(d.ex.replace('ex', 'exercício ')) + ' da Aula ' + ((EBOOKS[d.ebook] || {}).aula || '') + (ehAdmin && cursoDe(t.a, d.idioma).prof !== ADMIN ? '<small>aluna da prof. ' + esc(cursoDe(t.a, d.idioma).profNome) + '</small>' : ''), null, (x) => x.appendChild(cardDuvida(t, d, () => casaEquipe(true)))));
  // reposições
  turma.forEach((t) => idiomasMeus(t.a).forEach((i) => {
    const c = cursoDe(t.a, i), nm = esc(t.a.nome || t.a.email); if (c.tipo !== 'individual' || (ehAdmin && c.prof !== ADMIN)) return;
    const rs = (t.a.reposicoes || []).filter((r) => r.idioma === i), ir = async () => { await abrirFicha(t.a, i); if ($('cardRepo')) $('cardRepo').scrollIntoView({ block: 'center' }); };
    aRepor(t, i).forEach((x) => {
      const nao = rs.filter((r) => r.estado === 'nao' && r.de === x.data && r.deHora === x.hora).pop();
      if (!nao && comRepo.has(t.a.email + idAula(i, x.data, x.hora))) return;
      co('#F2DADF', 'rp', nao ? nm + ' não consegue ' + quandoRepo(nao) + '. Escolha outro horário.' + (nao.recado ? '<small>“' + esc(nao.recado) + '”</small>' : '') : 'Falta escolher a reposição de ' + nm + '<small>da aula de ' + dataCurta(x.data) + '</small>', ir);
    });
    rs.filter((r) => r.estado === 'esperando').forEach((r) => co('#BFD3DF', 'rp', (jaPassou(r.data, r.hora) ? nm + ' não respondeu a reposição' : 'Esperando ' + nm + ' responder a reposição') + '<small>' + quandoRepo(r) + '</small>', ir));
    rs.filter((r) => r.estado === 'sim' && r.data > hj).forEach((r) => co('#D5EBDD', 'ch', 'Reposição combinada com ' + nm + '<small>' + quandoRepo(r) + '</small>', ir));
  }));
  // chamadas de outros dias
  const antes = pend.filter((x) => x.data < hj), minhasP = ehAdmin ? antes.filter((x) => x.prof === ADMIN) : antes, outrasP = ehAdmin ? antes.filter((x) => x.prof !== ADMIN) : [];
  const nomesCh = (x) => nomesDe(x).replace(/^o /, 'do ').replace(/(^|, | e )a /g, '$1da ');
  minhasP.forEach((x) => co('#BFD3DF', 'ch', 'Ficou faltando a chamada ' + esc(nomesCh(x)) + ', de ' + dataCurta(x.data), null, (d) => d.appendChild(cardAula(x, true))));
  if (outrasP.length) co('#BFD3DF', 'ch', plural(outrasP.length, 'chamada de professora ficou sem fazer', 'chamadas de professoras ficaram sem fazer'), null, (d) => outrasP.forEach((x) => d.appendChild(cardAula(x, true))));

  const poeDia = (onde) => {
    if (minhas.length) cartaoDia(onde, ehAdmin ? 'Suas aulas de hoje' : 'Aulas de hoje', plural(minhas.length, 'aula', 'aulas'), minhas);
    else {
      let px = null;
      for (let k = 1; k < 60 && !px; k++) { const l = aulasDoDia(somaDias(hj, k)).filter((x) => !ehAdmin || x.prof === ADMIN); if (l.length) px = l; }
      if (px) cartaoDia(onde, ehAdmin ? 'Suas próximas aulas' : px.length > 1 ? 'Suas próximas aulas' : 'Sua próxima aula', quando(px[0].data), px);
      else if (!ehAdmin) onde.insertAdjacentHTML('beforeend', '<p class="n-vazio">Nenhuma aula marcada por enquanto. Quando a Clack colocar uma aluna com você, ela aparece aqui.</p>');
    }
  };
  if (n) pre.insertAdjacentHTML('afterbegin', '<h2>' + (ehAdmin ? plural(n, 'coisinha precisa', 'coisinhas precisam') + ' de você' : 'Precisam de você') + '</h2>');
  else pre.innerHTML = '<h2>Tudo em dia</h2><p>' + (ehAdmin ? 'Nenhuma coisinha precisando de você hoje.' : 'Nenhuma dúvida, chamada ou reposição esperando você.') + '</p>';
  if (ehAdmin) {
    colA.appendChild(pre);
    const s = document.createElement('section'); s.id = 'blocoHoje'; poeDia(s); if (s.firstChild) colB.appendChild(s);
    const outras = {}; hoje.filter((x) => x.prof !== ADMIN).forEach((x) => { (outras[x.prof || ''] = outras[x.prof || ''] || []).push(x); });
    if (Object.keys(outras).length) {
      const o = sec(colB, 'As outras aulas da Clack', 'blocoOutras'), d = document.createElement('div'); d.className = 'n-dia'; o.appendChild(d);
      Object.values(outras).sort((a, b) => a[0].hora.localeCompare(b[0].hora)).forEach((l) => {
        const b = document.createElement('div'); b.className = 'n-bl';
        b.innerHTML = '<button type="button" class="n-au" aria-expanded="false"><span class="h">' + horaBR(l[0].hora) + '</span><span><b>' + (l[0].prof ? 'Prof. ' + esc(l[0].profNome || nomeProf(l[0].prof)) : 'Sem professora') + '</b><span>' + nomeIdioma(l[0].idioma) + ': ' + esc(l.map((x) => x.tipo === 'grupo' ? 'grupo' : x.itens.map((i) => chamar(i.t.a)).join(' e ')).join(', ')) + '</span><span class="n-et e">' + plural(l.length, 'aula', 'aulas') + '</span></span></button><div class="n-exp" hidden style="margin-top:12px"></div>';
        const e = b.querySelector('.n-exp'), k = b.firstChild;
        k.onclick = () => { e.hidden = !e.hidden; k.setAttribute('aria-expanded', !e.hidden); if (!e.firstChild) l.forEach((x) => e.appendChild(cardAula(x))); };
        d.appendChild(b);
      });
    }
    atalhos('Bastidores', [['#669BBC', 'gente', 'Alunas', 'atAlunas', () => abrirPainel('admin')], ['#F2DADF', 'astro', 'Professoras', 'atProfs', () => { abrirPainel('admin'); trocarAba('profs'); }], ['#E0BC58', 'nota', 'Pagamentos', 'atPag', () => { abrirPainel('admin'); trocarAba('pag'); }], ['#BFD3DF', 'pasta', 'Todo o material', 'atMat', abrirMateriais]]);
  } else {
    const s = document.createElement('section'); s.id = 'blocoHoje'; colA.appendChild(s); poeDia(s);
    cartaoAvisos(colA); if ($('cartaoAvisos')) $('cartaoAvisos').style.marginTop = '26px'; colB.appendChild(pre);
    atalhos('Seu camarim', [['#669BBC', 'gente', 'Minhas alunas', 'atAlunas', () => abrirPainel('prof')], ['#F2DADF', 'pasta', 'Slides e material extra', 'atMat', abrirMateriais], ['#E0BC58', 'hora', 'Meus horários livres', 'atLivres', () => editorLivres(telaSolta('Meus horários livres', 'É daqui que saem as opções de reposição. O que tem aluna já fica marcado sozinho.'), meuEmail())], ['#BFD3DF', 'livro', 'Guia da professora', 'atGuia', () => abrirSlides('extras/guia.html')]]);
  }
  const tot = duv.length + avisos.length; document.title = (tot ? '(' + tot + ') ' : '') + TITULO;
  if (!viuTutorial()) fimAbertura.then(() => { if (!$('tela-inicio').hidden && !verMat) abrirTutorial(ehAdmin ? 'dona' : 'prof', true); });
}

const TITULO = document.title;
// com a página aberta, a frase e a próxima aula acompanham o relógio
setInterval(() => {
  if (!usuaria || ligandoAvisos || document.hidden || $('tela-inicio').hidden || verMat || document.querySelector('.tutorial,#abre')) return;
  if (ficha && !ehAdmin) { if (!document.activeElement.matches('textarea') && !document.querySelector('#casa .recusa:not([hidden]),#casa .confirma textarea')) casaAluna(); }
  else if (turma.length) { const h = valem(aulasDoDia(iso(agora()))); porFrase(ehAdmin ? fraseDona(h) : fraseProf(h, pendentes())); }
}, 60000);
// a página da professora busca novidades sozinha (avisos, dúvidas, respostas)
setInterval(() => {
  if (!usuaria || ligandoAvisos || ficha || !(ehAdmin || ehProf) || document.hidden || $('tela-inicio').hidden || verMat || document.querySelector('.tutorial, #abre, .n-exp:not([hidden]), #casa details[open]') || document.activeElement.matches('textarea,input,select') || [...document.querySelectorAll('#casa textarea')].some((x) => x.value)) return;
  casaEquipe(true);
}, 120000);
// o prazo da reposição vira sozinho na tela da aluna
setInterval(() => {
  if (!usuaria || !ficha || document.hidden || $('tela-inicio').hidden || verMat) return;
  document.querySelectorAll('.n-cor .prazo').forEach((p) => { if (p.parentNode.prazo) { const n = p.parentNode.prazo(); if (n !== p.outerHTML) p.outerHTML = n; } });
}, 30000);
async function confirmar(x, resp, recado, el) {
  el.querySelectorAll('button').forEach((b) => { b.disabled = true; });
  const antes = Math.floor((new Date(x.data + 'T' + x.hora) - agora()) / 6e4);
  try { await setDoc(doc(db, 'alunas', meuEmail(), 'confirmacoes', idAula(x.idioma, x.data, x.hora)), { idioma: x.idioma, data: x.data, hora: x.hora, resp, recado, antes, em: serverTimestamp() }); await casaAluna(); }
  catch (e) { el.querySelectorAll('button').forEach((b) => { b.disabled = false; }); if (!el.querySelector('.msg')) el.insertAdjacentHTML('beforeend', '<p class="msg erro">Não deu pra mandar. Confere a internet e tenta de novo.</p>'); }
}
function naoVou(x, el) {
  const cx = el.querySelector('.confirma'), falta = (new Date(x.data + 'T' + x.hora) - agora()) / 6e4, c = cursoDe(ficha, x.idioma);
  const pz = el.querySelector('.prazo'); if (pz) pz.remove();
  cx.innerHTML = '<div style="flex-basis:100%"><p>' + (c.tipo !== 'individual' ? 'Sem problema! A aula vai ficar gravada pra você.' : falta >= 60 ? 'Tudo bem! A sua professora vai te mandar um horário pra repor.' : 'Que pena! Como falta menos de 1 hora pra aula, não dá pra fazer reposição dessa vez.') + '</p><label>Quer deixar um recado? (se quiser)<textarea rows="2" maxlength="300"></textarea></label></div><button type="button" class="mini vou">Avisar que não vou</button><button type="button" class="nvou">Voltar</button>';
  cx.querySelector('.vou').onclick = () => confirmar(x, 'nao', cx.querySelector('textarea').value.trim().slice(0, 300), el);
  cx.querySelector('.nvou').onclick = () => casaAluna();
}
// aula individual: até que horas dá pra avisar e ainda ter reposição (1 hora antes)
function prazoRepo(x, c) {
  if (c.tipo !== 'individual') return '';
  if ((new Date(x.data + 'T' + x.hora) - agora()) / 6e4 < 60) return '<p class="prazo">O prazo pra ter reposição dessa aula já passou.</p>';
  const [h, m] = x.hora.split(':').map(Number), lim = String(h - 1).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  return '<p class="prazo">Não vai conseguir? Pra ter reposição, avise até ' + asHoras(lim).replace(/^às/, 'as').replace(/^à /, 'a ') + (x.data === iso(agora()) ? ' de hoje' : ' do dia da aula') + (horaAqui(lim) ? ' (' + horaAqui(lim) + ')' : '') + '.</p>';
}
async function casaAluna() {
  const casa = $('casa');
  if (verMat) return;
  const eu = { email: meuEmail() }; await buscarRepos(eu); await buscarConf(eu); if (!ficha) return; ficha.reposicoes = eu.reposicoes; ficha.conf = eu.conf;
  if (ficha.gostos === undefined) await carregarGostos(ficha, usuaria.uid);
  const abertas = cadernosDa(ficha).filter((k) => estaLiberada(ficha, k));
  const st = await Promise.all(abertas.map(async (id) => ({ id, pct: Math.min(100, Math.round((contar(await carregarCaderno(id)) / EBOOKS[id].total) * 100)) })));
  const meusFs = await Promise.all(filmesDa(ficha).map(async (F) => ({ F, d: await carregarFilme(F, !!ficha.jw) })));
  if (!ficha || verMat || $('tela-inicio').hidden) return;
  const cont = st.find((x) => x.pct > 0 && x.pct < 100) || st.find((x) => x.pct === 0);
  porFrase(fraseAluna(cont));
  montaCasa();
  const responder = !temGostos(ficha), depois = responder && deixouPraDepois();
  if (responder && !depois) {
    const s = document.createElement('section'); s.className = 'n-pri'; s.id = 'cartaoGostos';
    s.innerHTML = '<h2>Primeiro, me conta do que você gosta</h2><p>São ' + perguntasGostos().length + ' perguntas rapidinhas. A sua professora usa as respostas nos exemplos das aulas.</p><button type="button" class="n-btn v">Bora!</button><button type="button" class="n-lk">Responder depois</button>';
    s.querySelector('.n-btn').onclick = abrirGostos;
    s.querySelector('.n-lk').onclick = () => { try { localStorage.setItem(chaveDepois(), '1'); } catch (e) {} casaAluna(); };
    colA.appendChild(s);
  }
  (ficha.reposicoes || []).filter((r) => r.estado === 'esperando' && !jaPassou(r.data, r.hora)).forEach((r) => {
    const el = document.createElement('div'); el.className = 'convite'; el.style.margin = '0 0 16px';
    const p = r.profNome ? 'A prof. ' + esc(r.profNome) : 'A sua professora';
    el.innerHTML = '<small>REPOSIÇÃO DE ' + nomeIdioma(r.idioma).toUpperCase() + '</small><b>Pode ser ' + quandoRepo(r) + '?</b><p>' + p + ' quer repor a sua aula de ' + dataCurta(r.de) + (horaAqui(r.hora) ? ' (' + horaAqui(r.hora) + ')' : '') + '.</p><div class="botoes-pag"><button type="button" class="btn" data-sim>Pode ser!</button><button type="button" class="mini" data-nao>Não consigo</button></div><div class="recusa" hidden><label>Quais dias são melhores pra você? (se quiser)<textarea rows="2" maxlength="300"></textarea></label><button type="button" class="mini on" data-manda>Mandar resposta</button></div>';
    const responde = async (estado, recado) => {
      el.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      try { await updateDoc(doc(db, 'alunas', meuEmail(), 'reposicoes', r.id), { estado, recado }); await casaAluna(); colA.insertAdjacentHTML('afterbegin', '<p class="n-ok" style="margin-top:0">' + (estado === 'sim' ? 'Combinado! A sua reposição é ' + quandoRepo(r) + '.' : 'Tudo bem! A sua professora vai ver e te mandar outro horário.') + '</p>'); }
      catch (e) { el.querySelectorAll('button').forEach((b) => { b.disabled = false; }); if (!el.querySelector('.msg')) el.insertAdjacentHTML('beforeend', '<p class="msg erro">Não deu pra mandar. Confere a internet e tenta de novo.</p>'); }
    };
    el.querySelector('[data-sim]').onclick = () => responde('sim', '');
    el.querySelector('[data-nao]').onclick = () => { el.querySelector('.recusa').hidden = false; el.querySelector('textarea').focus(); };
    el.querySelector('[data-manda]').onclick = () => responde('nao', el.querySelector('textarea').value.trim().slice(0, 300));
    colA.appendChild(el);
  });
  // em vermelho: aulas que ela avisou que não vem (com proposta esperando resposta, o convite acima já fala dela)
  idiomasDe(ficha).forEach((i) => Object.values(ficha.conf || {}).filter((c) => c.idioma === i && c.resp === 'nao' && !jaPassou(c.data, c.hora)).forEach((c) => {
    const el = document.createElement('div'), ind = cursoDe(ficha, i).tipo === 'individual', rp = repoDe(ficha, i, c.data, c.hora);
    if (rp && rp.estado === 'esperando' && !jaPassou(rp.data, rp.hora)) return;
    el.className = 'ingresso avisei'; el.style.marginBottom = '16px';
    el.innerHTML = '<small>VOCÊ AVISOU QUE NÃO VEM</small><b>' + quando(c.data) + ', ' + asHoras(c.hora) + '</b><span>' + nomeIdioma(i) + '. ' + (!ind ? 'A aula vai ficar gravada pra você.' : antecedencia(c) < 60 ? 'Como faltava menos de 1 hora, essa aula não tem reposição.' : rp && rp.estado === 'sim' ? 'Reposição: ' + quandoRepo(rp) + '.' : rp && rp.estado === 'nao' ? 'A sua professora vai te mandar outro horário pra repor.' : 'A sua professora vai te mandar um horário pra repor.') + '</span>' + (rp ? '' : '<div class="confirma"><button type="button" class="nvou">Mudei de ideia, vou sim!</button></div>');
    const b = el.querySelector('.nvou'); if (b) b.onclick = () => confirmar(c, 'vou', '', el);
    colA.appendChild(el);
  }));
  // o ingresso: uma próxima aula por idioma, cada uma com a confirmação
  const ings = idiomasDe(ficha).map((i) => proximaAula(ficha, [i])).filter(Boolean).sort((x, y) => (x.data + x.hora).localeCompare(y.data + y.hora));
  const poeIng = (onde) => ings.forEach((x, n) => {
    const c = cursoDe(ficha, x.idioma), cf = confDe(ficha, x.idioma, x.data, x.hora), el = document.createElement('div'), q = quando(x.data).split(', ')[0], hb = horaBR(x.hora);
    el.className = 'n-ing'; if (!n) el.id = 'cartaoAula';
    el.innerHTML = '<div class="n-can"><small>' + q + '</small><b' + (hb.length > 3 ? ' class="gr"' : '') + '>' + hb + '</b></div><div class="n-cor"><b>' + nomeIdioma(x.idioma) + (c.profNome ? ' com a prof. ' + esc(c.profNome) : '') + '</b>' +
      (x.data !== iso(agora()) || x.tipo === 'reposicao' || horaAqui(x.hora) ? '<p class="peq">' + [x.data === iso(agora()) ? '' : Number(x.data.slice(8)) + ' de ' + MESES[Number(x.data.slice(5, 7)) - 1], x.tipo === 'reposicao' ? 'reposição' : '', horaAqui(x.hora)].filter(Boolean).join(' · ') + '</p>' : '') +
      (jaPassou(x.data, x.hora) ? '<p class="peq">A sua aula já começou!</p>' : prazoRepo(x, c) + '<div class="confirma">' + (cf ? '<strong>Presença confirmada ✓</strong>' : '<button type="button" class="vou">Vou estar lá!</button>') + '<button type="button" class="nvou">Não vou conseguir</button></div>') + '</div>';
    el.querySelector('.n-cor').prazo = () => prazoRepo(x, c);
    const v = el.querySelector('.vou'), nv = el.querySelector('.nvou');
    if (v) v.onclick = () => confirmar(x, 'vou', '', el);
    if (nv) nv.onclick = () => naoVou(x, el);
    onde.appendChild(el);
  });
  const poeCont = (onde, titulo) => {
    if (!cont) return;
    const e = EBOOKS[cont.id], s = sec(onde, titulo);
    s.insertAdjacentHTML('beforeend', '<button type="button" class="n-cont" id="cartaoCont"><span class="n-furo"></span><span class="m"><span class="n-play">' + SV.toca + '</span><span><b>' + esc(e.titulo) + '</b>' + esc(e.aulaNome) + '<span class="n-pg"><i style="width:' + cont.pct + '%"></i></span><small>' + (cont.pct ? cont.pct + '% do caderno feito' : 'Ainda não começou. Bora?') + '</small></span></span><span class="n-furo"></span></button>');
    s.querySelector('.n-cont').onclick = () => abrirEbook(cont.id);
  };
  const hojeTem = ings.some((x) => x.data === iso(agora())), tCont = cont && cont.pct ? 'Continue de onde parou' : 'Comece por aqui';
  if (hojeTem || !cont || (responder && !depois)) { const s = document.createElement('section'); if (responder && !depois && ings.length) s.innerHTML = '<h2>' + (ficha.ultimaAula ? 'Sua próxima aula' : 'Sua primeira aula') + '</h2>'; poeIng(s); if (s.firstChild) colA.appendChild(s); poeCont(colB, tCont); }
  else { poeCont(colA, colA.firstChild ? tCont : ''); if (ings.length) { const s = sec(colB, 'Sua próxima aula'); poeIng(s); } }
  if (depois) coisa(sec(colB, ''), '#F2DADF', 'st', 'Me conta do que você gosta<small>A sua professora usa nos exemplos das aulas</small>', abrirGostos);
  if (!colA.firstChild) colA.innerHTML = '<p class="n-vazio">A sua primeira aula aparece aqui assim que a Clack marcar o dia e o horário.</p>';
  if (!responder || depois) cartaoAvisos(colA);
  if (meusFs.length) cartoesFilmes(colF, meusFs);
  // a tira: as aulas do módulo em que ela está, em cada idioma
  const cores = ['#669BBC', '#E0BC58', '#F2DADF', '#BFD3DF', '#E9A45B', '#A9C7A0'], idis = idiomasDe(ficha);
  idis.forEach((idi) => {
    const tr = trilhaDe(idi, !!ficha.jw); if (!tr.length) return;
    const lib = tr.filter((k) => estaLiberada(ficha, k)), ult = lib[lib.length - 1] || tr[0], E = EBOOKS[ult], doMod = tr.filter((k) => EBOOKS[k].nivel === E.nivel && EBOOKS[k].modulo === E.modulo);
    const s = sec(colF, (lib.length ? 'Suas aulas até aqui' : 'Suas aulas vão começar') + (idis.length > 1 ? ' · ' + nomeIdioma(idi) : '')), q = [];
    for (let n = 0; n < Math.max(6, doMod.length); n++) {
      const k = doMod[n], ab = k && estaLiberada(ficha, k), pr = ab && ((st.find((x) => x.id === k) || {}).pct === 100 || doMod.slice(n + 1).some((y) => estaLiberada(ficha, y)));
      q.push('<button type="button" class="n-q' + (ab ? '' : ' f') + '"' + (ab ? ' style="background:' + cores[n % cores.length] + '" data-k="' + k + '"' : ' disabled') + '><b>' + (k ? EBOOKS[k].aula : n + 1) + '</b><span>' + (k ? esc(EBOOKS[k].aulaNome) : 'Em breve') + '</span><i>' + (ab ? (pr ? SV.ok : SV.toca) : SV.cad) + '</i></button>');
    }
    s.insertAdjacentHTML('beforeend', '<div class="n-filme" tabindex="0" role="group" aria-label="Aulas do módulo ' + E.modulo + '"><div class="n-fita">' + q.join('') + '</div></div>');
    s.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { irMat(true); pastaAluna = [idi, E.nivel, E.modulo]; desenharPastasAluna(); window.scrollTo(0, 0); }; });
    const f = s.querySelector('.n-filme'), at = [...s.querySelectorAll('[data-k]')].pop(); if (at) f.scrollLeft = Math.max(0, at.offsetLeft - f.clientWidth / 2 + at.offsetWidth / 2);
  });
  if (meusFs.length) paredePosteres(colF, meusFs);
  atalhos('Tudo seu', [['#669BBC', 'pasta', 'Todas as aulas', 'atMat', abrirMateriais], ['#F2DADF', 'amor', 'Do que eu gosto', 'atGosto', abrirGostos]]);
  // na primeira vez, a ficha vem antes do mini tutorial
  if (!viuTutorial() && (!responder || depois)) fimAbertura.then(() => { if (!$('tela-inicio').hidden && !verMat) abrirTutorial('aluna', true); });
}

// ---------- "do que eu gosto": a ficha que a aluna responde ----------
// fica junto das respostas dela: só ela escreve; a professora dela e a Clack leem
const ROT_GOSTOS = { pq: 'Pra que ela quer o idioma', serie: 'Série ou filme', perso: 'Personagem', musica: 'Música', come: 'Ama comer', naocome: 'Não come', lugar: 'Lugar', livre: 'Dia livre', sorrir: 'O que faz ela sorrir', biblia: 'Personagem da Bíblia' };
function temGostos(a) { return !!(a.gostos && Object.keys(ROT_GOSTOS).some((k) => a.gostos[k])); }
function linhasGostos(a) {
  const d = a.gostos || {};
  return Object.keys(ROT_GOSTOS).filter((k) => d[k] && (k !== 'biblia' || a.jw) && !(k === 'pq' && d[k] === 'Pregação' && !a.jw)).map((k) => [ROT_GOSTOS[k], k === 'pq' && d.pq === 'Viagem' && d.onde ? 'Viagem: ' + d.onde : d[k]]);
}
async function carregarGostos(a, uid) {
  try { const s = await getDoc(doc(db, 'usuarias', uid, 'ebooks', 'gostos')); a.gostos = s.exists() ? s.data().campos || {} : null; } catch (e) { if (a.gostos === undefined) a.gostos = null; }
}
const oIdioma = { ingles: 'o inglês', espanhol: 'o espanhol', libras: 'a Libras' };
function perguntasGostos() {
  const l = idiomasDe(ficha).map((i) => oIdioma[i]);
  return [
    { ops: ['Viagem', 'Trabalho', 'Dia a dia', 'Família e amigos'].concat(ficha.jw ? ['Pregação'] : []), q: 'Pra que você quer usar ' + l.join(' e ') + '?' },
    { c: [['serie', 'Qual série ou filme você assistiria de novo hoje?'], ['perso', 'E qual personagem você ama?']] },
    { c: [['musica', 'Que música ou cantora não sai da sua playlist?']] },
    { c: [['come', 'O que você ama comer?'], ['naocome', 'E o que não come de jeito nenhum?']] },
    { c: [['lugar', 'Que lugar você ama, ou sonha em conhecer?']] },
    { c: [['livre', 'O que você faz quando tem um dia livre?']] },
    { c: [['sorrir', 'Quem ou o que te faz sorrir: uma amiga, a família, um bichinho? Como se chama?']] },
  ].concat(ficha.jw ? [{ c: [['biblia', 'Qual personagem da Bíblia você mais gosta, e por quê?']] }] : []);
}
function chaveDepois() { return 'clack_gostos_depois_' + usuaria.uid; }
function deixouPraDepois() { try { return localStorage.getItem(chaveDepois()) === '1'; } catch (e) { return false; } }
function abrirGostos() {
  const R = Object.assign({}, ficha.gostos || {}), P = perguntasGostos(), T = $('gostosHost'), nova = !temGostos(ficha);
  let passo = nova ? 1 : 0;
  mostrar('gostos');
  const sair = () => { irMat(false); abrirInicio(); };
  $('btnVoltarGostos').onclick = async () => { await guarda(); sair(); };
  const guarda = async () => {
    const campos = {}; Object.keys(R).forEach((k) => { campos[k] = String(R[k] || '').slice(0, 300); });
    if (JSON.stringify(campos) === JSON.stringify(ficha.gostos || {})) return true;
    try { await setDoc(doc(db, 'usuarias', usuaria.uid, 'ebooks', 'gostos'), { campos, email: meuEmail(), atualizadoEm: serverTimestamp() }); ficha.gostos = campos; return true; } catch (e) { return false; }
  };
  const lista = () => {
    const l = linhasGostos({ gostos: R, jw: ficha.jw });
    return l.length ? '<div class="card"><dl class="n-dl">' + l.map((x) => '<dt>' + esc(x[0].replace('Pra que ela quer', 'Pra que você quer').replace('faz ela sorrir', 'te faz sorrir')) + '</dt><dd>' + esc(x[1]) + '</dd>').join('') + '</dl></div>' : '<p>Você pulou todas. Quando quiser, é só voltar aqui.</p>';
  };
  const desenha = async () => {
    window.scrollTo(0, 0);
    if (!passo) {
      T.innerHTML = '<h1>Do que eu gosto</h1><p>A sua professora usa as respostas nos exemplos das aulas. Só ela e a Clack veem.</p>' + lista() + '<div class="n-pe"><button type="button" class="n-btn" data-m>Mudar respostas</button></div>';
      T.querySelector('[data-m]').onclick = () => { passo = 1; desenha(); }; return;
    }
    if (passo > P.length) {
      T.innerHTML = '<p>Salvando…</p>';
      const deu = await guarda(), algo = temGostos({ gostos: R });
      T.innerHTML = deu ? '<p class="script">Prontinho, ' + esc(chamar(ficha)) + '!</p><h1>' + (algo ? 'A sua professora já pode ver' : 'Tudo bem, fica pra depois') + '</h1>' + lista() + '<div class="n-pe"><button type="button" class="n-btn" data-f>Ir pra página inicial</button><div class="dois"><span></span><button type="button" class="n-lk" data-m>Mudar respostas</button></div></div>'
        : '<h1>Não deu pra salvar</h1><p>Confere a internet e tenta de novo. As suas respostas continuam aqui.</p><div class="n-pe"><button type="button" class="n-btn" data-t>Tentar de novo</button></div>';
      if (!deu) { T.querySelector('[data-t]').onclick = desenha; return; }
      if (!algo) try { localStorage.setItem(chaveDepois(), '1'); } catch (e) {}
      T.querySelector('[data-f]').onclick = sair; T.querySelector('[data-m]').onclick = () => { passo = 1; desenha(); }; return;
    }
    const p = P[passo - 1];
    let h = '<div class="n-passos" role="img" aria-label="Pergunta ' + passo + ' de ' + P.length + '">' + P.map((_, i) => '<i' + (i < passo ? ' class="on"' : '') + '></i>').join('') + '</div>';
    if (p.ops) h += '<h2 class="n-per" style="text-transform:none;color:inherit">' + p.q + '</h2><div class="n-ops">' + p.ops.map((o) => '<button type="button" aria-pressed="' + (R.pq === o) + '">' + o + '</button>').join('') + '</div><div data-onde' + (R.pq === 'Viagem' ? '' : ' hidden') + '><label class="n-per" style="font-size:19px" for="g_onde">Pra onde?</label><input type="text" id="g_onde" data-k="onde" maxlength="300" value="' + esc(R.onde || '') + '"></div>';
    else h += p.c.map(([k, q]) => '<label class="n-per" for="g_' + k + '">' + q + '</label><textarea id="g_' + k + '" data-k="' + k + '" rows="2" maxlength="300">' + esc(R[k] || '') + '</textarea>').join('');
    T.innerHTML = h + '<div class="n-pe"><button type="button" class="n-btn" data-c>' + (passo === P.length ? 'Terminar' : 'Continuar') + '</button><div class="dois"><button type="button" class="n-lk" data-v>Voltar</button><button type="button" class="n-lk" data-p>Pular</button></div></div>';
    T.querySelectorAll('[data-k]').forEach((e) => { e.oninput = () => { R[e.dataset.k] = e.value.trim(); }; });
    T.querySelectorAll('.n-ops button').forEach((b) => { b.onclick = () => { R.pq = R.pq === b.textContent ? '' : b.textContent; T.querySelectorAll('.n-ops button').forEach((x) => x.setAttribute('aria-pressed', x.textContent === R.pq)); const o = T.querySelector('[data-onde]'); o.hidden = R.pq !== 'Viagem'; if (!o.hidden) o.querySelector('input').focus(); }; });
    T.querySelector('[data-c]').onclick = T.querySelector('[data-p]').onclick = () => { passo++; desenha(); };
    T.querySelector('[data-v]').onclick = () => { if (passo === 1) { $('btnVoltarGostos').click(); return; } passo--; desenha(); };
  };
  desenha();
}

// ---------- onde a gente parou ----------
// guardado por aluna e idioma; vale de um mês pro outro
async function carregarOnde(a) {
  const o = {};
  await Promise.all(idiomasMeus(a).map(async (i) => { try { const s = await getDoc(doc(db, 'alunas', a.email, 'relatorios', i + '_onde')); if (s.exists()) o[i] = s.data(); } catch (e) {} }));
  a.onde = o;
}
function pontoDe(a, idi) {
  const tr = trilhaDe(idi, !!a.jw), o = (a.onde || {})[idi], n = o ? tr.findIndex((k) => chaveAula(k) === o.aula) : -1;
  if (n < 0) { const l = tr.filter((k) => estaLiberada(a, k)); return { id: l[l.length - 1] || tr[0] || null, slide: 1, novo: true }; }
  if (o.fim) return { id: tr[n + 1] || null, slide: 1, terminou: tr[n] };
  return { id: tr[n], slide: o.slide || 1, parou: true };
}
function nomeAula(id) { const e = EBOOKS[id]; return 'Aula ' + e.aula + (e.modulo > 1 ? ' do Módulo ' + e.modulo : ''); }
function frasePonto(a, idi, hoje) {
  const p = pontoDe(a, idi);
  if (p.terminou) return p.id ? (hoje ? 'Hoje começa a ' : 'Começa a ') + nomeAula(p.id) : 'Terminaram a ' + nomeAula(p.terminou);
  if (p.parou) return 'Paramos na ' + nomeAula(p.id) + ', slide ' + p.slide;
  return a.ultimaAula ? 'Marque onde vocês pararam' : 'Primeira aula dela na Clack';
}
function linkSlides(p) { return EBOOKS[p.id].slides + '?prof=1#' + p.slide; }
// quem faz a aula junto: a dupla ou o grupo inteiro
function juntas(a, idi) {
  const c = cursoDe(a, idi); if (c.tipo === 'individual') return [a];
  const ch = (x) => { const k = cursoDe(x, idi); return [k.prof, k.tipo, JSON.stringify((k.horarios || []).map((h) => h.dia + h.hora).sort())].join('|'); };
  return [a].concat(turma.map((t) => t.a).filter((x) => x.email !== a.email && idiomasDe(x).includes(idi) && ch(x) === ch(a)));
}

// lê os slides e o material extra da aula, na hora, direto do que está no app
const aulasLidas = {};
const soTexto = (s, junto) => { const d = new DOMParser().parseFromString(s.replace(/<[^>]+>/g, junto ? '' : ' '), 'text/html'); return d.documentElement.textContent.replace(/\s+/g, ' ').trim(); };
async function lerAula(id) {
  if (aulasLidas[id]) return aulasLidas[id];
  const pega = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.text(); };
  const [sl, ex] = await Promise.all([pega(EBOOKS[id].slides), pega('extras/' + id + '.html').catch(() => '')]);
  const secs = sl.slice(sl.indexOf('id="deck"')).match(/<section\b[\s\S]*?<\/section>/g) || [];
  const slides = secs.map((s, i) => {
    const h = s.match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/);
    const t = s.replace(/<svg[\s\S]*?<\/svg>|<p class="foot">[\s\S]*?<\/p>|<div class="tags">[\s\S]*?<\/div>|<img[^>]*>|<p class="legenda">[\s\S]*?<\/p>/g, '').replace(/<h[12][^>]*>[\s\S]*?<\/h[12]>/, '')
      .replace(/<p class="quem">([\s\S]*?)<\/p>\s*<p class="frase">([\s\S]*?)<\/p>/g, '\n$1: $2\n').replace(/<\/t[dh]>\s*<t[dh][^>]*>/g, ' | ').replace(/<br\s*\/?>|<\/(p|div|tr|li|h3)>/g, '\n')
      .split('\n').map((l) => soTexto(l, true).replace(/^[ |]+|[ |]+$/g, '')).filter((l) => l && !/^[▶\s\W_]*(ver a cena|ver|ouvir|cantar.*)?[\s\W_]*$/i.test(l));
    return { t: i ? (h ? soTexto(h[1]) : 'Slide') : 'Capa', x: t.join('\n') };
  });
  const A = { slides, tema: '', extra: [] };
  const m = ex.match(/<td>\s*Temas?\s*<\/td>\s*<td>([\s\S]*?)<\/td>/); A.tema = m ? soTexto(m[1]) : EBOOKS[id].aulaNome;
  const ini = ex.search(/<h2[^>]*>\s*Onde\s+usar\s+cada\s+extra/);
  if (ini >= 0) {
    const nrm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}_]/gu, ''), res = {};
    for (const x of ex.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>([\s\S]*?)(?=<h[23]|<\/main>)/g)) {
      const nome = soTexto(x[1]).split(' · '), ps = (x[2].match(/<p>[\s\S]*?<\/p>/g) || []).map(soTexto).filter((p) => p.length > 25 && !p.startsWith('Perguntas'));
      res[nrm(nome.length > 1 ? nome.slice(1).join(' · ') : nome[0])] = ps[0] || '';
    }
    const tb = ex.slice(ex.indexOf('<tbody>', ini), ex.indexOf('</tbody>', ini));
    (tb.match(/<tr[\s\S]*?<\/tr>/g) || []).forEach((r) => {
      const c = (r.match(/<td[^>]*>[\s\S]*?<\/td>/g) || []).map(soTexto); if (c.length < 3) return;
      const k = nrm(c[1]); let d = res[k];
      if (d === undefined) { const a = Object.keys(res).find((y) => y.includes(k.slice(0, 14)) || k.includes(y.slice(0, 14))); d = a ? res[a] : ''; }
      let s = ''; for (const f of d.split(/([.!?])\s+/).reduce((l, y, i) => { if (i % 2) l[l.length - 1] += y; else if (y) l.push(y); return l; }, [])) { if (s.length + f.length > 230) break; s += (s ? ' ' : '') + f; }
      if (s.endsWith(':')) s = ''; if (c[1].startsWith('Banco') && s.endsWith('?')) s = 'Perguntas como: ' + s;
      A.extra.push({ s: (c[0].split(' · ')[0].match(/\d+/g) || []).map(Number), n: c[1], q: c[2], r: s });
    });
  }
  aulasLidas[id] = A;
  return A;
}

// texto pronto pra professora colar no Claude
function textoClaude(grupo, idi, p, A) {
  const LG = { ingles: 'inglês', espanhol: 'espanhol', libras: 'Libras' }[idi], lib = idi === 'libras', jw = EBOOKS[p.id].versao === 'jw', varias = grupo.length > 1, i = p.slide - 1;
  const delas = varias ? 'delas' : 'dela', al = varias ? 'das alunas' : 'da aluna';
  const gostos = grupo.map((a) => { const l = linhasGostos(a); return (varias ? chamar(a).toUpperCase() + ':\n' : '') + (l.length ? l.map((x) => '- ' + x[0] + ': ' + x[1]).join('\n') : '- Ela ainda não respondeu a ficha.'); }).join('\n\n');
  return 'Você vai me ajudar a personalizar uma aula de ' + LG + ' da Clack School, uma escola de idiomas só pra mulheres. Os slides já estão prontos e não mudam. Eu quero só exemplos com a cara ' + al + '.\n\n' +
    (varias ? 'ALUNAS: ' + grupo.map(chamar).join(', ') : 'ALUNA: ' + chamar(grupo[0])) + ', nível ' + EBOOKS[p.id].nivel + (EBOOKS[p.id].nivel === 'A1' ? ' (iniciante)' : '') + '\n\nAULA ' + EBOOKS[p.id].aula + ': ' + A.tema + '\n' +
    (i < 1 ? 'Vamos começar do primeiro slide.' : 'Paramos no slide ' + p.slide + ' (' + A.slides[i].t + '). Continue daí.') + (i > 1 ? '\n\nJÁ VIMOS NESTA AULA: ' + A.slides.slice(1, i).map((s) => s.t).join('; ') + '.' : '') +
    '\n\nO QUE ESTÁ ESCRITO NOS SLIDES QUE FALTAM:\n\n' + A.slides.map((s, k) => [k + 1, s.t, s.x]).slice(Math.max(i, 1)).map((x) => '[Slide ' + x[0] + ': ' + x[1] + ']\n' + x[2]).join('\n\n') +
    '\n\nMATERIAL EXTRA QUE A PROFESSORA TEM PRA ESSES SLIDES (resumo):\n' + (A.extra.filter((e) => Math.max(1, ...e.s) > i).map((e) => '- ' + (e.s.length ? 'Slide' + (e.s.length > 1 ? 's ' : ' ') + e.s.join(' e ') + ': ' : '') + e.n + '. ' + (e.r ? e.r + ' ' : '') + 'Quando usar: ' + e.q).join('\n') || '- Nenhum pra esses slides.') +
    '\n\nDO QUE ' + (varias ? 'ELAS GOSTAM' : 'ELA GOSTA') + ':\n' + gostos +
    '\n\nME DEVOLVA:\n1. Cinco frases de exemplo com o conteúdo desta aula e os gostos ' + delas + (varias ? ', misturando os gostos de todas' : '') + '.\n2. Três perguntas pra eu fazer na conversa, com uma resposta possível pra cada.\n3. Um diálogo curto, de 6 a 8 falas, numa cena que combine com ' + (varias ? 'elas' : 'ela') + '.\n4. Um exercício de completar, com 5 frases e o gabarito.\n5. Um ou dois extras da lista acima que mais combinam com ' + (varias ? 'elas' : 'ela') + ', e como adaptar cada um aos gostos ' + delas + '.\n\nREGRAS:\n' +
    (lib ? '- Escreva em glosa, com os sinais em MAIÚSCULAS, na ordem da Libras, do jeito que está nos slides.\n- Use só os sinais que aparecem nos slides e no material extra. Nomes próprios vão em datilologia (M-A-R-I-A).\n- Se precisar de um sinal que não está ali, escreva [CONFERIR O SINAL] do lado. Não explique como se faz um sinal: quem mostra é a professora.\n- Coloque o sentido em português embaixo de cada frase e diga quando a expressão do rosto muda.\n' : '- Use só ' + LG + ' de nível ' + EBOOKS[p.id].nivel + ' e o conteúdo desta aula e das anteriores.\n- Coloque a tradução em português embaixo de cada frase.\n') +
    '- Diga em qual slide encaixar cada coisa.\n- Não copie letra de música nem fala de série.\n- Se não souber algo sobre um gosto ' + delas + ', não invente: me pergunte.' +
    (jw ? '\n- Este material é da versão JW da escola. Pra assuntos da Bíblia, use só o jw.org, e não crie explicação de doutrina.\n- Nas cenas, as mulheres não são missionárias, anciãs nem oradoras.\n- Não use aniversário nem feriado religioso nos exemplos.' : '');
}

// caixa "onde paramos": aparece na ficha da aluna e na página da dupla ou do grupo
function caixaAula(host, grupo, idi, vista, recado) {
  const nome = grupo.map(chamar).reduce((s, x, i, l) => s + (i ? (i === l.length - 1 ? ' e ' : ', ') : '') + x, ''), volta = (r) => { caixaAula(host, grupo, idi, '', r); host.scrollIntoView({ block: 'start' }); window.scrollBy(0, -80); };
  const p = pontoDe(grupo[0], idi), falha = '<p class="msg erro">Não deu pra abrir os slides. Confere a internet e tenta de novo.</p>';
  if (vista === 'texto' && p.id) {
    host.innerHTML = '<div class="card"><p>Lendo os slides e o material extra…</p></div>';
    lerAula(p.id).then((A) => {
      host.innerHTML = '<div class="card"><h3>Seu texto está pronto</h3><p>Ele já leva o que está escrito em cada slide e um resumo do material extra, então não precisa anexar nada. Copie, cole no Claude e leia antes de usar na aula.</p><textarea id="txtClaude" aria-label="Texto pra colar no Claude">' + esc(textoClaude(grupo, idi, { ...p, slide: Math.min(p.slide, A.slides.length) }, A)) + '</textarea><div class="n-pilha par" style="margin-top:14px"><button type="button" class="n-btn" data-cp>Copiar texto</button><button type="button" class="n-btn l" data-vt>Voltar</button></div><p role="status" data-st style="margin:10px 0 0;font-size:15px">Vai só o primeiro nome dela. E-mail e telefone ficam de fora.</p></div>';
      host.querySelector('[data-vt]').onclick = () => volta();
      host.querySelector('[data-cp]').onclick = async () => { const e = $('txtClaude'), st = host.querySelector('[data-st]'); try { await navigator.clipboard.writeText(e.value); st.innerHTML = '<b>Copiado! Agora é só colar no Claude.</b>'; } catch (x) { e.focus(); e.select(); st.innerHTML = '<b>Selecionei tudo. Agora é só copiar.</b>'; } };
    }).catch(() => { host.innerHTML = falha; });
    return;
  }
  if (vista === 'marcar') {
    const tr = trilhaDe(idi, !!grupo[0].jw); let id = p.id || p.terminou, sl = null;
    const desenha = async () => {
      let A; try { A = await lerAula(id); } catch (e) { host.innerHTML = falha; return; }
      const pin = () => {
        host.innerHTML = '<div class="card"><h3>Onde vocês pararam?</h3><p style="margin:10px 0 0"><b>Qual aula?</b></p><div class="n-chips">' + tr.map((k) => '<button type="button" data-a="' + k + '" aria-pressed="' + (k === id) + '">' + nomeAula(k) + '</button>').join('') + '</div><button type="button" class="n-btn az" data-tudo>Terminamos a ' + nomeAula(id) + ' inteira</button><p style="text-align:center;margin:14px 0 10px"><b>ou toque no slide em que pararam</b></p><div class="n-num">' + A.slides.map((x, i) => '<button type="button" data-s="' + (i + 1) + '" aria-pressed="' + (sl === i + 1) + '" aria-label="Slide ' + (i + 1) + ': ' + esc(x.t) + '">' + (i + 1) + '</button>').join('') + '</div><p role="status" style="min-height:26px"><b>' + (sl ? 'Slide ' + sl + ': ' + esc(A.slides[sl - 1].t) : '') + '</b></p><div class="n-pilha par"><button type="button" class="n-btn" data-ok' + (sl ? '' : ' disabled') + '>Salvar</button><button type="button" class="n-btn l" data-vt>Voltar sem salvar</button></div></div>';
        host.querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => { id = b.dataset.a; sl = null; desenha(); }; });
        host.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => { sl = Number(b.dataset.s); pin(); host.querySelector('[data-s="' + sl + '"]').focus({ preventScroll: true }); }; });
        const salva = async (fim) => {
          host.querySelectorAll('button').forEach((b) => { b.disabled = true; });
          const d = { idioma: idi, aula: chaveAula(id), slide: fim ? 1 : sl, fim, por: meuEmail(), em: iso(agora()) };
          try { for (const a of grupo) { await setDoc(doc(db, 'alunas', a.email, 'relatorios', idi + '_onde'), d); a.onde = { ...(a.onde || {}), [idi]: d }; const t = turma.find((x) => x.a.email === a.email); if (t) t.a.onde = a.onde; } volta('Salvo! Na próxima aula, é isso que aparece aqui.'); }
          catch (e) { pin(); host.insertAdjacentHTML('beforeend', '<p class="msg erro">Não deu pra salvar. Confere a internet e tenta de novo.</p>'); }
        };
        host.querySelector('[data-tudo]').onclick = () => salva(true); host.querySelector('[data-ok]').onclick = () => salva(sl === A.slides.length); host.querySelector('[data-vt]').onclick = () => volta();
      };
      pin();
    };
    host.innerHTML = '<div class="card"><p>Abrindo os slides…</p></div>'; desenha();
    return;
  }
  const falta = p.id ? grupo.filter((a) => !estaLiberada(a, p.id)) : [];
  host.innerHTML = (recado ? '<p class="n-ok" role="status">' + esc(recado) + '</p>' : '') + '<div class="n-parou">' +
    (p.terminou ? '<small>' + (p.id ? 'AGORA COMEÇA A' : 'TERMINARAM A') + '</small><b>' + (p.id ? nomeAula(p.id) + ', do começo' : nomeAula(p.terminou) + ' inteira') + '</b>' + (p.id ? 'Vocês terminaram a ' + nomeAula(p.terminou) + ' inteira.' : 'A próxima aula ainda não está no aplicativo.')
      : p.parou ? '<small>PARAMOS NA</small><b>' + nomeAula(p.id) + ', slide ' + p.slide + '</b><span data-tit></span>'
        : p.id ? '<small>' + (grupo[0].ultimaAula ? 'AINDA NÃO MARCARAM ONDE PARARAM' : 'COMEÇAM NA') + '</small><b>' + nomeAula(p.id) + '</b>' + (grupo[0].ultimaAula ? 'Toque em “A aula terminou” e marque o slide.' : esc(EBOOKS[p.id].aulaNome)) : '<small>SEM AULAS AINDA</small><b>O material desse idioma está chegando</b>') + '</div>' +
    (p.id || p.terminou ? '<div class="n-pilha par">' + (falta.length ? '<button type="button" class="n-btn az" data-lib>Liberar a ' + nomeAula(p.id) + ' pra ' + esc(falta.map(chamar).join(' e ')) + '</button>' : '') + (p.id ? '<a class="n-btn v" target="_blank" rel="noopener" href="' + linkSlides(p) + '">Abrir os slides</a><button type="button" class="n-btn" data-per>Personalizar esta aula</button>' : '') + '<button type="button" class="n-btn l" data-fim>A aula terminou</button></div>' : '') +
    grupo.map((a) => { const l = linhasGostos(a); return '<div class="card"><h3>Sobre a ' + esc(chamar(a)) + '</h3>' + (l.length ? '<dl class="n-dl">' + l.map((x) => '<dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd>').join('') + '</dl>' : '<p>Ela ainda não respondeu a ficha dos gostos.</p>') + '</div>'; }).join('');
  if (p.parou) lerAula(p.id).then((A) => { const s = host.querySelector('[data-tit]'); if (s && A.slides[p.slide - 1]) s.textContent = A.slides[p.slide - 1].t; }).catch(() => {});
  const L = host.querySelector('[data-lib]'), P = host.querySelector('[data-per]'), F = host.querySelector('[data-fim]');
  if (P) P.onclick = () => caixaAula(host, grupo, idi, 'texto');
  if (F) F.onclick = () => caixaAula(host, grupo, idi, 'marcar');
  if (L) L.onclick = async () => {
    L.disabled = true;
    try {
      for (const a of falta) { const nova = liberadasDe(a).concat(chaveAula(p.id)); await updateDoc(doc(db, 'alunas', a.email), { liberadas: nova }); a.liberadas = nova; const t = turma.find((x) => x.a.email === a.email); if (t) t.a.liberadas = nova; }
      volta('A ' + nomeAula(p.id) + ' está aberta pra ' + nome + '.');
    } catch (e) { L.disabled = false; host.insertAdjacentHTML('beforeend', '<p class="msg erro">Não deu pra liberar. Confere a internet e tenta de novo.</p>'); }
  };
}
// abre a aula a partir da página inicial: sozinha vai pra ficha; dupla e grupo têm a página da turma
async function abrirAula(grupo, idi, vista) {
  if (grupo.length === 1) { await abrirFicha(grupo[0], idi, '', vista); return; }
  const c = cursoDe(grupo[0], idi), B = telaSolta(esc(grupo.map(chamar).reduce((s, x, i, l) => s + (i ? (i === l.length - 1 ? ' e ' : ', ') : '') + x, '')), nomeIdioma(idi) + ' · ' + TIPOS[c.tipo] + ' · ' + (c.horarios || []).filter((h) => h.hora).map((h) => DIAS[h.dia] + ', ' + asHoras(h.hora)).join(' e '));
  B.innerHTML = '<div id="caixaAula"></div><h3 style="margin:26px 0 10px">Presença e relatório de cada uma</h3><div class="n-pilha par"></div>';
  grupo.forEach((a) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'n-btn l'; b.textContent = a.nome || a.email; b.onclick = () => abrirFicha(a, idi); B.lastChild.appendChild(b); });
  caixaAula($('caixaAula'), grupo, idi, vista);
}

// ---------- mini tutorial ----------
const TUTORIAIS = {
  aluna: [
    ['#cartaoAula', 'Sua próxima aula', 'Aqui aparece o dia e a hora. Toca em “Vou estar lá!” pra confirmar, ou avisa se não conseguir. A sua professora fica sabendo.'],
    [null, 'Não vai conseguir ir?', 'Avisa até 1 hora antes da aula. Na individual, a sua professora te manda um horário pra repor. Na dupla e no grupo, a aula fica gravada pra você.'],
    [null, 'Ficou vermelho? Olha lá!', 'Vermelho é recado importante: uma aula que você avisou que não vem, ou um horário de reposição esperando a sua resposta. Toca em “Pode ser!” ou “Não consigo”.'],
    ['#atMat', 'Todas as aulas', 'Aqui ficam as suas aulas, separadas por módulo. Cada uma tem o caderno e os slides.'],
    ['#meusFilmes', 'Meus filmes', 'Cada módulo tem um filme, e a estrela é você. A cena 1 abre depois da Aula 1, a cena 2 depois da Aula 2, e no final você ganha o seu pôster.'],
    ['#atGosto', 'Do que eu gosto', 'São as suas respostas sobre séries, comidas, lugares… A sua professora usa nos exemplos das aulas. Muda quando quiser.'],
    [null, 'Uma aula de cada vez', 'A aula que aparece como “em breve” ainda vai chegar. Quem libera é a sua professora, conforme vocês avançam.'],
    [null, 'Tudo fica salvo', 'Respondeu no caderno? Já salvou. Pode fechar e voltar quando quiser.'],
    [null, 'Travou num exercício?', 'Embaixo de cada um tem o botão “Tenho uma dúvida”. A sua professora recebe e te responde ali mesmo.'],
    [null, 'Coloca o app no celular', 'No iPhone: toca em Compartilhar e depois em “Adicionar à Tela de Início”. No Android: toca nos três pontinhos e em “Adicionar à tela inicial”.'],
  ],
  prof: [
    ['#blocoHoje', 'Suas aulas de hoje', 'As aulas do dia aparecem aqui sozinhas, com onde vocês pararam e quem já confirmou. Depois que a aula começa, aparece a chamada pra marcar quem veio e quem faltou. Na dupla e no grupo, também dá pra marcar que a aula foi gravada.'],
    [null, 'Onde vocês pararam', 'Quando a aula acabar, toca em “Marcar onde paramos” e escolhe o slide. Na próxima aula, o botão “Abrir os slides” já abre no lugar certo.'],
    [null, 'Personalizar', 'Esse botão monta um texto com os slides que faltam, o material extra e os gostos da aluna. É só copiar, colar no Claude e receber exemplos com a cara dela.'],
    ['#blocoPrec', 'Precisam de você', 'Aluna que não vem, dúvida, reposição e chamada que faltou: tudo aparece aqui. Não apita no celular, então dá uma olhadinha antes das aulas.'],
    [null, 'Reposição', 'É só na aula individual, quando a aluna avisa pelo menos 1 hora antes. Aparece o botão “Escolher horário” e você manda um dos seus horários livres.'],
    [null, 'Dúvidas das alunas', 'Quando a aluna toca em “Tenho uma dúvida”, chega em “Precisam de você”. Você responde e ela vê no exercício.'],
    ['#atAlunas', 'Minhas alunas', 'Aqui você libera a próxima aula, vê as respostas e abre a ficha de cada aluna.'],
    [null, 'A ficha da aluna', 'Tem todas as datas do mês, a lista de presença, onde vocês pararam, do que ela gosta e um relatório curtinho.'],
    ['#atLivres', 'Seus horários livres', 'São eles que aparecem na hora de repor uma aula. A aluna recebe e diz se pode. Se algum mudar, avisa a Lari, que ela arruma pra você.'],
    ['#atMat', 'Materiais', 'Caderno, slides e material extra de cada aula, mais o guia da professora.'],
  ],
  dona: [
    ['#nums', 'O dia da Clack', 'Quantas aulas a escola tem hoje, quantas são suas e quantas alunas estão na Clack.'],
    ['#blocoHoje', 'Suas aulas', 'Com onde vocês pararam, os slides e o “Personalizar”, que monta um texto com os gostos da aluna pra colar no Claude.'],
    ['#blocoOutras', 'As outras aulas', 'Toca no nome da professora pra ver as aulas dela e a chamada.'],
        ['#blocoPrec', 'O que precisa de você', 'Aluna nova, aluna que não vem hoje, chamada que ninguém fez, dúvida parada: aparece aqui.'],
    ['#atAlunas', 'Alunas', 'Aqui você cadastra a aluna e escolhe os idiomas, a professora de cada um, o dia e o horário. As datas do mês se preenchem sozinhas.'],
    ['#atPag', 'Pagamentos', 'Soma sozinho as aulas que cada professora marcou e quanto você tem que pagar. Só você vê.'],
    ['#atMat', 'Materiais', 'Os cadernos, os slides e o material extra dos 3 idiomas.'],
  ],
};
function abrirTutorial(perfil, primeira) {
  if (document.querySelector('.tutorial')) return;
  const passos = TUTORIAIS[perfil].filter(([s]) => !s || (document.querySelector(s) && document.querySelector(s).offsetParent));
  const ov = document.createElement('div');
  ov.className = 'tutorial';
  ov.innerHTML = '<div class="foco"></div><div class="balao" role="dialog" aria-label="Mini tutorial"><small></small><h3></h3><p></p><div class="botoes"><button type="button" class="mini" data-pular></button><button type="button" class="btn" data-ir></button></div></div>';
  document.body.appendChild(ov);
  let i = primeira ? -1 : 0;
  const foco = ov.querySelector('.foco'), bal = ov.querySelector('.balao');
  const fim = () => { window.removeEventListener('resize', desenha); ov.remove(); try { localStorage.setItem('clack_tutorial_' + usuaria.uid, '1'); } catch (e) {} if (primeira) { if (acessoAnterior) acessoAnterior.primeiro = false; window.scrollTo(0, 0); if (perfil === 'aluna') casaAluna(); else porFrase(ehAdmin ? fraseDona(valem(aulasDoDia(iso(agora())))) : fraseProf(valem(aulasDoDia(iso(agora()))), pendentes())); } };
  const desenha = () => {
    const p = i < 0 ? [null, 'Deixa eu te mostrar?', perfil === 'dona' ? 'É rapidinho, Lari. Só o que mudou na sua página.' : 'É rapidinho, e depois você pode ver de novo quando quiser.'] : passos[i];
    ov.querySelector('small').textContent = i < 0 ? 'MINI TUTORIAL' : (i + 1) + ' de ' + passos.length;
    ov.querySelector('h3').textContent = p[1]; ov.querySelector('p').textContent = p[2];
    ov.querySelector('[data-pular]').textContent = i < 0 ? 'Agora não' : 'Pular';
    ov.querySelector('[data-pular]').hidden = i === passos.length - 1;
    ov.querySelector('[data-ir]').textContent = i < 0 ? 'Bora!' : i === passos.length - 1 ? 'Pronto!' : 'Próximo';
    const alvo = p[0] && document.querySelector(p[0]);
    if (alvo) {
      const topo = alvo.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: Math.max(0, topo - 90), behavior: 'instant' });
      const r = alvo.getBoundingClientRect(), alt = Math.min(r.height, innerHeight * 0.45);
      foco.style.cssText = 'display:block;left:' + (r.left - 8) + 'px;top:' + (r.top - 8) + 'px;width:' + (r.width + 16) + 'px;height:' + (alt + 16) + 'px';
      const baixo = r.top + alt + 24;
      bal.style.top = (baixo + bal.offsetHeight > innerHeight ? Math.max(12, innerHeight - bal.offsetHeight - 12) : baixo) + 'px'; bal.style.transform = 'translateX(-50%)';
    } else { foco.style.cssText = 'display:block;left:50%;top:50%;width:0;height:0'; bal.style.top = '50%'; bal.style.transform = 'translate(-50%,-50%)'; }
  };
  ov.querySelector('[data-pular]').onclick = fim;
  ov.querySelector('[data-ir]').onclick = () => { if (i >= passos.length - 1) fim(); else { i++; desenha(); } };
  window.addEventListener('resize', desenha);
  desenha(); ov.querySelector('[data-ir]').focus({ preventScroll: true });
}
$('btnAbertura').onclick = () => { window.scrollTo(0, 0); abertura(true); };
$('btnTutorial').onclick = () => { abrirTutorial(ehAdmin ? 'dona' : ficha ? 'aluna' : 'prof', false); };

// ---------- cadastro da aluna: até 2 idiomas, cada um com a sua professora ----------
function camposAluna(box, a) {
  const novo = !a, meus = a ? idiomasDe(a) : ['ingles'];
  const op = (v, t, s) => '<option value="' + esc(v) + '"' + (v === s ? ' selected' : '') + '>' + esc(t) + '</option>';
  const umCurso = (n) => {
    const idi = meus[n] || '', c = a && idi ? cursoDe(a, idi) : { prof: '', tipo: 'individual', dupla: '', horarios: [], inicio: '' };
    const h = [0, 1].map((k) => (c.horarios || [])[k] || { dia: '', hora: '' });
    return '<fieldset class="curso" data-n="' + n + '"><legend>' + (n ? '2º IDIOMA (SE TIVER)' : 'IDIOMA') + '</legend><div class="grade-form">' +
      '<div class="campo"><label>IDIOMA<select data-c="idi">' + (n ? op('', 'não faz', idi) : '') + IDIOMAS.map((I) => op(I.id, I.nome, idi)).join('') + '</select></label></div>' +
      '<div class="so campo"><label>PROFESSORA<select data-c="prof" data-v="' + esc(c.prof || '') + '"></select></label></div>' +
      '<div class="so campo"><label>TIPO DE AULA<select data-c="tipo">' + Object.keys(TIPOS).map((k) => op(k, TIPOS[k], c.tipo)).join('') + '</select></label></div>' +
      '<div class="so campo"><label>COMEÇA EM<input type="date" data-c="inicio" value="' + (c.inicio || (iso(agora()) < '2027-01-06' ? '2027-01-06' : iso(agora()))) + '"></label></div>' +
      '<div class="so campo so-dupla"><label>NOME DA DUPLA DELA<input type="text" data-c="dupla" value="' + esc(c.dupla || '') + '" placeholder="Camila"></label></div></div>' +
      '<div class="so grade-form">' + h.map((x, k) => '<div class="campo"><label>' + (k ? '2ª AULA DA SEMANA' : 'DIA DA AULA') + '<select data-c="dia' + k + '">' + op('', k ? 'não tem' : 'escolher', String(x.dia)) + [1, 2, 3, 4, 5].map((d) => op(String(d), DIAS[d], String(x.dia))).join('') + '</select></label></div><div class="campo"><label>HORÁRIO<input type="time" data-c="hora' + k + '" value="' + (x.hora || '') + '"></label></div>').join('') + '</div></fieldset>';
  };
  box.innerHTML = '<div class="grade-form"><div class="campo"><label>NOME<input type="text" data-a="nome" value="' + esc((a && a.nome) || '') + '" placeholder="Ana Clara"></label></div>' +
    '<div class="campo"><label>COMO ELA GOSTA DE SER CHAMADA<input type="text" data-a="apelido" value="' + esc((a && a.apelido) || '') + '" placeholder="Aninha (se quiser)"></label></div>' +
    (novo ? '<div class="campo"><label>E-MAIL DELA<input type="text" inputmode="email" data-a="email" placeholder="ana@gmail.com"></label></div>' : '') + '</div>' +
    '<label class="check"><input type="checkbox" data-a="jw"' + (a && a.jw ? ' checked' : '') + '> Aluna JW (recebe o caderno e os slides da versão JW)</label>' + umCurso(0) + umCurso(1);
  box.querySelectorAll('.curso').forEach((f) => {
    const q = (k) => f.querySelector('[data-c=' + k + ']');
    const atualiza = () => {
      const idi = q('idi').value, sel = q('prof'), v = sel.value || sel.dataset.v;
      f.querySelectorAll('.so').forEach((x) => { x.hidden = !idi; });
      f.querySelector('.so-dupla').hidden = !idi || q('tipo').value !== 'dupla';
      const ps = professoras.filter((p) => !p.idioma || p.idioma === idi).map((p) => [p.email, p.nome || p.email]).concat([[ADMIN, 'Lari (você)']]);
      sel.innerHTML = op('', 'escolher professora', '') + ps.map(([e, n]) => op(e, n, v)).join('');
      sel.dataset.v = sel.value;
    };
    q('idi').onchange = atualiza; q('tipo').onchange = atualiza; q('prof').onchange = () => { q('prof').dataset.v = q('prof').value; };
    atualiza();
  });
}
// lê os campos; devolve { erro } ou { email, dados }
function lerAluna(box, a) {
  const A = (k) => box.querySelector('[data-a=' + k + ']');
  const nome = A('nome').value.trim(), email = a ? a.email : A('email').value.trim().toLowerCase();
  if (!nome || !/^[^@\s\/]+@[^@\s\/]+\.[^@\s\/]+$/.test(email)) return { erro: 'Preenche o nome e um e-mail válido.' };
  const cursos = {}; let erro = '';
  box.querySelectorAll('.curso').forEach((f) => {
    const v = (k) => f.querySelector('[data-c=' + k + ']').value;
    const idi = v('idi'); if (!idi || erro) return;
    if (cursos[idi]) { erro = 'Os dois idiomas estão iguais. Troca um deles.'; return; }
    if (!v('prof')) { erro = 'Falta escolher a professora de ' + nomeIdioma(idi) + '.'; return; }
    const horarios = [0, 1].filter((k) => v('dia' + k) && v('hora' + k)).map((k) => ({ dia: Number(v('dia' + k)), hora: v('hora' + k) }));
    if ([0, 1].some((k) => !!v('dia' + k) !== !!v('hora' + k))) { erro = 'Em ' + nomeIdioma(idi) + ', coloca o dia e o horário juntos.'; return; }
    const velho = a && (a.cursos || {})[idi];
    const mudou = velho && (velho.horarios || []).length && JSON.stringify(velho.horarios) !== JSON.stringify(horarios);
    const P = professoras.find((p) => p.email === v('prof'));
    cursos[idi] = { prof: v('prof'), profNome: v('prof') === ADMIN ? 'Lari' : ((P && P.nome) || '').split(' ')[0], tipo: v('tipo'), dupla: v('tipo') === 'dupla' ? v('dupla').trim() : '', horarios, inicio: v('inicio'), desde: mudou ? iso(agora()) : (velho && velho.desde) || '' };
  });
  if (erro) return { erro };
  const idiomas = IDIOMAS.map((I) => I.id).filter((i) => cursos[i]), profs = [...new Set(idiomas.map((i) => cursos[i].prof))];
  return { email, dados: { nome, apelido: A('apelido').value.trim(), jw: A('jw').checked, idiomas, idioma: idiomas[0], cursos, professoras: profs, professora: profs[0] } };
}
$('formAdd').onsubmit = async (ev) => {
  ev.preventDefault();
  const r = lerAluna($('camposAdd'));
  if (r.erro) { aviso($('msgAdd'), r.erro); return; }
  try {
    const ja = await getDoc(doc(db, 'alunas', r.email));
    if (ja.exists()) { aviso($('msgAdd'), 'Esse e-mail já é da ' + (ja.data().nome || 'uma aluna') + '. Pra mudar alguma coisa, toca em "Configurar" na ficha dela, aqui embaixo.'); return; }
    await setDoc(doc(db, 'alunas', r.email), { ...r.dados, liberadas: [], criadoEm: serverTimestamp() });
    aviso($('msgAdd'), r.dados.nome + ' foi cadastrada! Ela já pode entrar no app com ' + r.email + '. As aulas começam trancadas: a professora libera.', 'ok');
    camposAluna($('camposAdd')); listarAlunas();
  } catch (e) { aviso($('msgAdd'), 'Não deu pra cadastrar. Confere se você entrou com ' + ADMIN + '.'); }
};

// ---------- pagamentos das professoras (só a dona) ----------
let mesPag = '';
const PADRAO = { individual: 30, dupla: 35, grupo: 40 };
function reais(v) { return 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }
// regra: individual paga se veio ou faltou (avisou antes só paga na reposição);
// dupla e grupo pagam uma vez por aula, sempre: ao vivo ou gravada
function contaAulas(lista, precos, ajustes) {
  const g = {};
  lista.forEach((x) => {
    const modo = x.tipo === 'reposicao' ? 'individual' : x.modo || 'individual';
    const k = [x.data, x.hora, x.idioma, modo === 'individual' ? x.email : modo].join('_').replace(/[.]/g, ',');
    (g[k] = g[k] || { k, data: x.data, hora: x.hora, idioma: x.idioma, modo, repo: x.tipo === 'reposicao', de: x.de || '', alunas: [] }).alunas.push({ nome: x.nome, s: x.s });
  });
  return Object.values(g).sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora)).map((x) => {
    const regra = x.modo !== 'individual' || x.alunas.some((a) => a.s === 'veio' || a.s === 'faltou');
    const paga = ajustes && x.k in ajustes ? ajustes[x.k] : regra;
    return { ...x, regra, paga, valor: paga ? precos[x.modo] : 0 };
  });
}
let vezPag = 0;
async function desenharPagamentos() {
  const vez = ++vezPag;
  const box = $('secPag');
  if (!mesPag) mesPag = iso(agora()).slice(0, 7);
  const mes = mesPag, [ano, m] = mes.split('-').map(Number), ultimo = mes + '-' + String(new Date(ano, m, 0).getDate()).padStart(2, '0');
  box.innerHTML = '<p>Somando as aulas…</p>';
  let precos = { ...PADRAO }, pagos = {}, pessoas = [];
  try {
    const c = await getDoc(doc(db, 'financeiro', 'repasses')); if (c.exists()) precos = { ...precos, ...c.data() };
    (await getDocs(query(collection(db, 'financeiro'), where('mes', '==', mes)))).forEach((s) => { pagos[s.data().prof] = s.data(); });
    await carregarFechados();
    for (const [col, ex] of [['alunas', false], ['exAlunas', true]]) (await getDocs(collection(db, col))).forEach((s) => { pessoas.push({ a: { email: s.id, ...s.data() }, ex, chamadas: {}, duvidas: [] }); });
    await Promise.all(pessoas.map(async (t) => { await buscarRepos(t.a); (await getDocs(query(collection(db, 'alunas', t.a.email, 'chamadas'), where('data', '>=', mes + '-01'), where('data', '<=', ultimo)))).forEach((s) => { t.chamadas[s.id] = s.data(); }); }));
  } catch (e) { box.innerHTML = '<p class="msg erro">Não deu pra carregar. Confere a internet e tenta de novo.</p>'; return; }
  if (vez !== vezPag || box.hidden) return;
  const vistos = new Set(), por = {};
  pessoas.forEach((t) => Object.entries(t.chamadas).forEach(([id, x]) => {
    if (!x.s || vistos.has(t.a.email + id) || !jaPassou(x.data, x.hora)) return;
    vistos.add(t.a.email + id);
    (por[x.prof] = por[x.prof] || []).push({ ...x, email: t.a.email, nome: t.a.nome || x.nome || t.a.email });
  }));
  // aulas que já passaram e ninguém marcou
  const faltam = {}, hj = iso(agora()), h = horaAgora(60), ativas = pessoas.filter((t) => !t.ex);
  for (let d = mes + '-01'; d <= ultimo && d <= hj; d = somaDias(d, 1)) {
    aulasDoDia(d, ativas).filter((x) => d < hj || x.hora < h).forEach((x) => { if (x.prof && x.itens.some((i) => !statusDe(i.t, x.idioma, i.aula))) (faltam[x.prof] = faltam[x.prof] || []).push(x); });
  }
  const lista = [...new Set(professoras.map((p) => p.email))];
  [...Object.keys(por), ...Object.keys(pagos)].forEach((e) => { if (e && e !== ADMIN && !lista.includes(e)) lista.push(e); });
  const contas = lista.map((e) => {
    const pg = pagos[e] || {};
    const aulas = pg.pago ? pg.aulas : contaAulas(por[e] || [], precos, pg.ajustes);
    return { e, nome: nomeProf(e), pg, aulas, total: aulas.reduce((s, x) => s + x.valor, 0), faltam: faltam[e] || [] };
  });
  const geral = contas.reduce((s, c) => s + c.total, 0), jaPago = contas.filter((c) => c.pg.pago).reduce((s, c) => s + c.total, 0);
  const minhas = contaAulas(por[ADMIN] || [], precos).filter((x) => x.paga).length;
  box.innerHTML = '<div class="mes"><button type="button" class="mini" data-mes="-1" aria-label="Mês anterior">‹</button><b>' + MESES[m - 1] + ' de ' + ano + '</b><button type="button" class="mini" data-mes="1" aria-label="Próximo mês">›</button></div>' +
    '<div class="duo"><div class="ingresso"><small>TOTAL DO MÊS</small><b>' + reais(geral) + '</b><span>' + (mes === hj.slice(0, 7) ? 'até hoje, ' : '') + plural(contas.reduce((s, c) => s + c.aulas.filter((x) => x.paga).length, 0), 'aula', 'aulas') + '</span></div>' +
    '<div class="ingresso claro" style="cursor:default"><small>FALTA PAGAR</small><b>' + reais(geral - jaPago) + '</b><span>já pago: ' + reais(jaPago) + '</span></div></div>' +
    (minhas ? '<p class="conta" style="margin-top:14px">Você deu ' + plural(minhas, 'aula', 'aulas') + ' neste mês. As suas não entram na conta.</p>' : '') + '<div id="pagLista"></div>' +
    '<details class="card regras"><summary>Quanto você paga por aula</summary><div class="grade-form" style="margin-top:12px">' + Object.keys(TIPOS).map((k) => '<div class="campo"><label>' + TIPOS[k].toUpperCase() + ' (R$)<input type="text" inputmode="decimal" data-preco="' + k + '" value="' + String(precos[k]).replace('.', ',') + '"></label></div>').join('') + '</div><button type="button" class="mini on" id="btnPrecos" style="margin-top:12px">Salvar valores</button><p class="msg" id="msgPrecos" hidden></p><p>Reposição vale o mesmo que a individual. Mudar o valor não mexe nos meses que você já pagou.</p></details>' +
    '<details class="card regras"><summary>Como a conta é feita</summary><p><b>Individual:</b> paga se a aluna veio ou faltou sem avisar. Se ela avisou antes, não paga nessa data: paga na reposição.</p><p><b>Dupla e grupo:</b> paga uma vez por aula, não por aluna. Conta sempre como aula dada, mesmo se alguém faltou ou se a aula foi gravada. Não tem reposição.</p></details>';
  box.querySelectorAll('[data-mes]').forEach((b) => { b.onclick = () => { mesPag = iso(new Date(ano, m - 1 + Number(b.dataset.mes), 1)).slice(0, 7); desenharPagamentos(); }; });
  $('btnPrecos').onclick = async () => {
    const n = {}; let ok = true;
    box.querySelectorAll('[data-preco]').forEach((i) => { const v = Number(i.value.trim().replace(',', '.')); if (!i.value.trim() || !(v >= 0)) ok = false; n[i.dataset.preco] = v; });
    if (!ok) { aviso($('msgPrecos'), 'Coloca só números, como 30 ou 32,50.'); return; }
    try { await setDoc(doc(db, 'financeiro', 'repasses'), n); desenharPagamentos(); } catch (e) { aviso($('msgPrecos'), 'Não deu pra salvar. Tenta de novo.'); }
  };
  const L = $('pagLista');
  if (!contas.length) L.innerHTML = '<p>Nenhuma professora cadastrada ainda.</p>';
  contas.forEach((c) => {
    const el = document.createElement('div'); el.className = 'card pag';
    const ok = c.aulas.filter((x) => x.paga), n = (f) => ok.filter(f).length;
    const partes = [[n((x) => x.modo === 'individual' && !x.repo), 'individual', 'individuais'], [n((x) => x.modo === 'dupla'), 'dupla', 'duplas'], [n((x) => x.modo === 'grupo'), 'grupo', 'grupos']].filter((p) => p[0]).map((p) => plural(...p)), nRepo = n((x) => x.repo);
    el.innerHTML = '<div class="pag-topo"><div><h3>' + esc(c.nome) + '</h3><span>' + (ok.length ? selo('fixa') + ' ' + plural(ok.length - nRepo, 'aula', 'aulas') + (partes.length ? ': ' + partes.join(', ') : '') + '<br>' + selo('reposicao') + ' ' + (nRepo ? plural(nRepo, 'aula', 'aulas') : 'nenhuma') : 'Nenhuma aula pra pagar neste mês') + '</span></div><b class="valor">' + reais(c.total) + '</b></div>' +
      (c.pg.pago ? '<p class="msg ok">Pago ✓ em ' + dataCurta(c.pg.em) + '. O mês está travado pra ela.</p>' : '') +
      (!c.pg.pago && c.faltam.length ? '<div class="msg erro"><b>' + plural(c.faltam.length, 'aula sem chamada', 'aulas sem chamada') + '</b>, ainda fora da conta: ' + c.faltam.map((x) => esc(x.itens.map((i) => chamar(i.t.a)).join(' e ')) + ' (' + dataCurta(x.data) + ')').join(', ') + '.</div>' : '') +
      '<div class="botoes-pag">' + (c.aulas.length ? '<button type="button" class="mini" data-abre>Ver as aulas</button>' : '') + (c.pg.pago ? '<button type="button" class="mini" data-reabre>Reabrir o mês</button>' : ok.length ? '<button type="button" class="mini on" data-pago>Marcar como pago</button>' : '') + '</div><div class="pag-aulas" hidden></div>';
    const pa = el.querySelector('.pag-aulas');
    c.aulas.forEach((x) => {
      const l = document.createElement('div'); l.className = 'pag-aula' + (x.paga ? '' : ' nao');
      l.innerHTML = '<b>' + dataCurta(x.data) + ' <small>' + horaBR(x.hora) + '</small></b><span>' + x.alunas.map((a) => esc(a.nome) + ' <small>(' + rotulo(a.s, x.modo).replace('✓ ', '').toLowerCase() + ')</small>').join(', ') + '<br><small>' + nomeIdioma(x.idioma) + ' · ' + TIPOS[x.modo] + ' ' + selo(x.repo ? 'reposicao' : 'fixa') + (x.de ? ' repõe a aula de ' + dataCurta(x.de) : '') + (x.paga !== x.regra ? ' · mudado por você' : '') + '</small></span><b class="vl">' + (x.paga ? reais(x.valor) : 'não paga') + '</b>' + (c.pg.pago ? '' : '<button type="button" class="link">' + (x.paga ? 'Não pagar' : 'Pagar') + '</button>');
      const b = l.querySelector('.link');
      if (b) b.onclick = async () => {
        b.disabled = true;
        const aj = { ...(c.pg.ajustes || {}) }; aj[x.k] = !x.paga;
        try { await setDoc(doc(db, 'financeiro', mes + '_' + c.e), { mes, prof: c.e, ajustes: aj }, { merge: true }); abertaPag = c.e; desenharPagamentos(); } catch (e) { b.disabled = false; }
      };
      pa.appendChild(l);
    });
    const ab = el.querySelector('[data-abre]');
    if (ab) { ab.onclick = () => { pa.hidden = !pa.hidden; ab.textContent = pa.hidden ? 'Ver as aulas' : 'Esconder as aulas'; }; if (abertaPag === c.e) ab.click(); }
    const erro = () => { el.insertAdjacentHTML('beforeend', '<p class="msg erro">Não deu pra salvar. Tenta de novo.</p>'); };
    const bp = el.querySelector('[data-pago]');
    if (bp) bp.onclick = async () => {
      const porem = c.faltam.length ? 'ainda tem aula sem chamada' : ultimo >= hj ? 'o mês ainda não acabou' : '';
      if (!bp.classList.contains('sim')) { bp.classList.add('sim'); bp.textContent = 'Confirmar: paguei ' + reais(c.total) + (porem ? ' (' + porem + ')' : ''); return; }
      bp.disabled = true;
      try {
        await setDoc(doc(db, 'financeiro', mes + '_' + c.e), { mes, prof: c.e, ajustes: c.pg.ajustes || {}, pago: true, em: hj, total: c.total, aulas: c.aulas });
        await setDoc(doc(db, 'mesesFechados', mes + '_' + c.e), { prof: c.e, mes });
        desenharPagamentos();
      } catch (e) { bp.disabled = false; erro(); }
    };
    const br = el.querySelector('[data-reabre]');
    if (br) br.onclick = async () => {
      try { await deleteDoc(doc(db, 'mesesFechados', mes + '_' + c.e)); await setDoc(doc(db, 'financeiro', mes + '_' + c.e), { mes, prof: c.e, ajustes: c.pg.ajustes || {} }); desenharPagamentos(); } catch (e) { erro(); }
    };
    L.appendChild(el);
  });
}
let abertaPag = '';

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
  const travado = ehProf && !ehAdmin && fichaProf && fichaProf.idioma;
  if (travado && pasta[0] !== fichaProf.idioma) pasta = [fichaProf.idioma];
  const [idi, niv, mod] = pasta;
  // trilha (breadcrumb)
  const trilha = document.createElement('nav');
  trilha.className = 'trilha-pastas';
  trilha.setAttribute('aria-label', 'Onde você está');
  trilhaInicio(trilha);
  const partes = travado ? [] : [['Materiais', 0]];
  if (idi) partes.push([nomeIdioma(idi), 1]);
  if (niv) partes.push([niv, 2]);
  if (mod) partes.push(['Módulo ' + mod, 3]);
  partes.forEach(([txt, nivelPasta], i) => {
    if (i) trilha.appendChild(document.createTextNode(' › '));
    if (travado && nivelPasta === 1) nivelPasta = 1;
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = txt;
    b.disabled = i === partes.length - 1;
    b.onclick = () => { pasta = pasta.slice(0, nivelPasta); desenharPastas(); };
    trilha.appendChild(b);
  });
  const guia = document.createElement('button');
  guia.type = 'button'; guia.className = 'btn-guia';
  guia.innerHTML = '📖 <b>Guia da professora</b><small>Como conduzir qualquer aula da Clack</small>';
  guia.onclick = () => abrirSlides('extras/guia.html');
  lista.appendChild(guia);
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
  FILMES.filter((F) => F.idioma === idi && F.nivel === niv && F.modulo === mod).forEach((F) => {
    const c = document.createElement('div'); c.className = 'aula-card';
    c.innerHTML = '<span class="num" style="background:var(--navy);color:var(--creme)">🎬</span><div class="info"><small>O JOGO DO MÓDULO</small><b>' + esc(F.titulo) + '</b><p style="margin:4px 0 0;font-size:15px">A cena 1 abre pra aluna junto com a Aula 1, a cena 2 com a Aula 2, e assim por diante. Você não precisa liberar nada a mais.</p><div class="botoes"><button type="button" class="mini">Jogar</button><button type="button" class="mini jw">Jogar JW</button></div></div>';
    const b = c.querySelectorAll('button'); b[0].onclick = () => abrirFilme(F, false, 'mapa'); b[1].onclick = () => abrirFilme(F, true, 'mapa');
    grade.appendChild(c);
  });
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
        (EBOOKS[A.normal].slides ? '<a class="mini" href="' + EBOOKS[A.normal].slides + '?prof=1" target="_blank" rel="noopener">▶ Slides</a>' : '') +
        '<a class="mini extra" href="extras/' + A.normal + '.html" target="_blank" rel="noopener">📋 Material extra</a>';
    }
    if (A.jw) {
      botoes += '<button type="button" class="mini jw" data-cad="' + A.jw + '">Caderno JW</button>' +
        (EBOOKS[A.jw].slides ? '<a class="mini jw" href="' + EBOOKS[A.jw].slides + '?prof=1" target="_blank" rel="noopener">▶ Slides JW</a>' : '') +
        '<a class="mini jw extra" href="extras/' + A.jw + '.html" target="_blank" rel="noopener">📋 Material extra JW</a>';
    }
    card.innerHTML = '<span class="num" style="background:' + I.cor + ';color:' + I.tinta + '">' + n + '</span>' +
      '<div class="info"><small>AULA ' + n + '</small><b>' + esc(A.nome) + '</b><div class="botoes">' + botoes + '</div></div>';
    card.querySelectorAll('[data-cad]').forEach((b) => { b.onclick = () => abrirEbook(b.dataset.cad); });
    grade.appendChild(card);
  });
}

// ---------- busca: palavras, aulas, cenas, músicas, exercícios (e alunas, pra equipe) ----------
const semAc = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const lerTxt = (el) => { const c = el.cloneNode(true); c.querySelectorAll('button,a,svg,script').forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
// o caderno explica quando usar estas, mas não traduz: assim a aluna acha em português também
const EM_PT = { 'good morning': 'bom dia', 'good afternoon': 'boa tarde', 'good evening': 'boa noite', 'good night': 'boa noite', 'hello hi': 'oi, olá', hello: 'oi, olá', hi: 'oi, olá', goodbye: 'tchau', bye: 'tchau', 'see you': 'até mais', 'thank you': 'obrigada, obrigado', thanks: 'obrigada, obrigado', please: 'por favor', sorry: 'desculpa', 'how are you': 'tudo bem, como você está', 'nice to meet you': 'prazer em conhecer', 'buenos dias': 'bom dia', 'buenas tardes': 'boa tarde', 'buenas noches': 'boa noite', hola: 'oi, olá', adios: 'tchau', chao: 'tchau', gracias: 'obrigada, obrigado', 'como estas': 'tudo bem, como você está', 'mucho gusto': 'prazer em conhecer' };
// "alto, alta" vira duas palavras em português; serve pra juntar a mesma palavra nos 3 idiomas
const pedacos = (s) => [...new Set(String(s || '').replace(/\([^)]*\)/g, '').split(/[,;\/·]| ou /).map((x) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()).filter(Boolean))];
const comAc = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/^(o|os|as|um|uma) (?=.)/, ''); // "avó" e "avô" são palavras diferentes
const semArtigo = (s) => semAc(s).replace(/^(the|a|an|el|la|los|las|un|una|o|os|as|um|uma) (?=.)/, '');
const indices = {}; let interBusca = null, somBusca = null, timerBusca = null;
// lê o caderno uma vez só e guarda o que dá pra encontrar nele
function indiceDe(id) {
  if (indices[id]) return indices[id];
  const l = [], tpl = $('tpl-' + id), cola = tpl && tpl.content.querySelector('#cola');
  if (!cola) return (indices[id] = l);
  const jaTem = new Set(), add = (o) => { o.id = id; o.alvo = o.alvo || o.t; o.k = ' ' + semAc([o.t, o.s, o.extra].join(' ')) + ' '; o.kt = ' ' + semAc(o.t) + ' '; l.push(o); };
  const palavra = (o) => { const c = semAc(o.t); o.extra = Object.keys(EM_PT).filter((k) => (' ' + c + ' ').includes(' ' + k + ' ')).map((k) => EM_PT[k]).join(' '); o.pts = pedacos((o.pt || '') + ',' + (EM_PT[c] || '') + (o.libras ? ',' + o.t : '')); if (c && !jaTem.has(c)) { jaTem.add(c); add(Object.assign(o, { g: 'pal' })); } };
  cola.querySelectorAll('.ouvir[data-som]').forEach((b) => {
    const td = b.closest('td'), tr = b.closest('tr'), t = b.dataset.say || ''; let pron = '', pt = '';
    if (t.length > 90) return;
    if (td) {
      const p = td.querySelector('.p'), sp = [...td.querySelectorAll('span')].filter((x) => !x.classList.contains('p')).pop(), tds = [...tr.children].filter((x) => x !== td);
      pron = p ? lerTxt(p) : ''; pt = sp ? lerTxt(sp) : '';
      tds.forEach((x) => { if (x.querySelector('.ouvir')) return; if (x.classList.contains('p') && !pron && tr.firstElementChild === td) pron = lerTxt(x); else if (!pt) pt = lerTxt(x); });
    } else { const p = b.closest('p'); if (p && p.querySelectorAll('.ouvir').length === 1) { pt = lerTxt(p); if (pt.startsWith(t)) pt = pt.slice(t.length); pt = pt.replace(/^[\s·=:→.-]+/, ''); if (pt.length > 110) pt = ''; } }
    palavra({ t, pt, s: [pron, pt].filter(Boolean).join(' · '), som: b.dataset.som, sel: '[data-som="' + b.dataset.som + '"]' });
  });
  cola.querySelectorAll('.grid2 p').forEach((p) => { const b = p.querySelector('b'); if (b && !p.querySelector('.ouvir') && lerTxt(p).includes('·')) palavra({ t: lerTxt(b), pt: lerTxt(p).split('·').pop(), s: lerTxt(p).split('·').slice(1).map((x) => x.trim()).join(' · '), achaTxt: lerTxt(p) }); });
  cola.querySelectorAll('.sinais a').forEach((a) => { const t = (a.firstChild.textContent || '').replace(/^[^\p{L}]+/u, '').trim(); palavra({ t, libras: true, s: 'sinal em Libras', ver: a.href, achaTxt: t }); });
  cola.querySelectorAll('td.glosa').forEach((d) => { const a = d.querySelector('a.ouvir'); palavra({ t: lerTxt(d), libras: true, s: [...d.parentNode.children].slice(1).map(lerTxt).join(' · '), ver: a ? a.href : '', achaTxt: lerTxt(d) }); });
  cola.querySelectorAll('td .glosa').forEach((d) => { const pt = d.closest('tr').firstElementChild; palavra({ t: lerTxt(d), libras: true, pt: pt.contains(d) ? '' : lerTxt(pt), s: pt.contains(d) ? '' : lerTxt(pt), achaTxt: lerTxt(d) }); });
  // sinais que ainda não têm vídeo: "SOFÁ, CADEIRA e GELADEIRA você aprende ao vivo"
  cola.querySelectorAll('p').forEach((p) => { const m = lerTxt(p).match(/([\p{Lu}][\p{Lu}\s,/-]*(?: e [\p{Lu}][\p{Lu}\s/-]*)?)\s+você aprende ao vivo/u); if (m) m[1].split(/,| e /).map((x) => x.trim()).filter((x) => x.length > 1).forEach((t) => palavra({ t, libras: true, s: 'aprende ao vivo, com a professora', achaTxt: m[0].slice(0, 30) })); });
  cola.querySelectorAll('.card p').forEach((p) => {
    const m = p.textContent.trim().match(/^(🎬|🎵|📺|▶)/u), b = p.querySelector('b'); if (!m || !b || p.classList.contains('rot')) return;
    const mus = m[1] === '🎵', a = p.querySelector('a[href]') || (p.nextElementSibling && p.nextElementSibling.querySelector('a[href]'));
    const t = lerTxt(b), s = lerTxt(p).replace(/^[^\p{L}¿¡“"]+/u, '').replace(t, '').replace(/^[\s,.·:]+/, '').trim();
    add({ g: 'cena', t, s, ver: a ? a.href : '', achaTxt: t, extra: (mus ? 'musica musicas cancao cantar letra' : 'cena cenas video videos serie filme assistir') });
  });
  cola.querySelectorAll('.card > .rot').forEach((r) => { const t = lerTxt(r); if (/^CENA|^VÍDEO|MÚSICA/.test(t)) return; add({ g: 'ex', t: t.charAt(0) + t.slice(1).toLowerCase(), s: 'Resumo da aula', achaTxt: t, extra: 'cola resumo ' + (/ERROS/.test(t) ? 'cuidado erro' : '') }); });
  tpl.content.querySelectorAll('section.bloco[id^="ex"]').forEach((x) => { const h = x.querySelector('h2'); if (!h) return; const tags = [...x.querySelectorAll('.tags .tag')].map(lerTxt); add({ g: 'ex', t: lerTxt(h), s: tags.map((y) => y.charAt(0) + y.slice(1).toLowerCase()).join(' · '), sel: '#' + x.id, extra: 'exercicio exercicios atividade' }); });
  return (indices[id] = l);
}
const pedacosBonitos = (o) => ((o.pt || '') + (o.libras ? ',' + o.t.toLowerCase() : '')).replace(/\([^)]*\)/g, '').split(/[,;\/·]| ou /).map((x) => x.trim()).filter(Boolean);
function bate2(k, ps) { return ps.every((p) => k.includes(' ' + p + (/^\d+$/.test(p) ? ' ' : ''))); }
function pinta(txt, ps) {
  const a = String(txt || ''); let r = '', i = 0;
  a.replace(/[\p{L}\p{N}]+/gu, (w, pos) => { const n = semAc(w), p = ps.find((x) => n.startsWith(x)); r += esc(a.slice(i, pos)); r += p ? '<mark>' + esc(w) + '</mark>' : esc(w); i = pos + w.length; return w; });
  return r + esc(a.slice(i));
}
async function irPraAula(x) {
  await abrirEbook(x.id);
  const host = $('ebookHost'); let el = x.sel ? host.querySelector(x.sel) : null;
  if (!el && x.achaTxt) el = [...host.querySelectorAll('#cola td,#cola p,#cola .sinais a,#cola .glosa')].filter((y) => lerTxt(y).includes(x.achaTxt) || y.textContent.includes(x.achaTxt)).sort((p, q) => p.textContent.length - q.textContent.length)[0];
  if (!el) return;
  const m = el.closest('td,p') || el;
  setTimeout(() => { m.scrollIntoView({ block: el.matches('section') ? 'start' : 'center' }); m.classList.remove('achou'); void m.offsetWidth; m.classList.add('achou'); }, 120);
}
function tocarBusca(b, url) {
  document.querySelectorAll('.n-ac .som.on').forEach((x) => x.classList.remove('on'));
  if (somBusca) { const era = somBusca.dono === b && !somBusca.a.paused; somBusca.a.pause(); if (era) { somBusca = null; return; } }
  const a = new Audio(url); somBusca = { a, dono: b }; b.classList.add('on'); a.onended = a.onerror = () => b.classList.remove('on'); a.play().catch(() => b.classList.remove('on'));
}
function equipeBusca() { return (ehAdmin || ehProf) && !(ficha && !ehAdmin); }
function cadernosBusca() {
  if (!equipeBusca()) return cadernosDa(ficha).filter((k) => estaLiberada(ficha, k));
  const so = !ehAdmin && fichaProf && fichaProf.idioma;
  return Object.keys(EBOOKS).filter((k) => !so || EBOOKS[k].idioma === so).sort((a, b) => IDIOMAS.findIndex((I) => I.id === EBOOKS[a].idioma) - IDIOMAS.findIndex((I) => I.id === EBOOKS[b].idioma) || ordemCaderno(a, b) || (EBOOKS[a].versao === 'jw') - (EBOOKS[b].versao === 'jw'));
}
function ondeFica(id) { const e = EBOOKS[id]; return 'Módulo ' + e.modulo + ' · Aula ' + e.aula + (equipeBusca() || idiomasDe(ficha).length > 1 ? ' · ' + nomeIdioma(e.idioma) : ''); }
function pessoasBusca(ps) {
  const l = []; if (!equipeBusca()) return l;
  turma.forEach(({ a }) => { const idi = idiomasMeus(a)[0] || idiomasDe(a)[0]; if (bate2(' ' + semAc([a.nome, a.apelido, a.email].join(' ')) + ' ', ps)) l.push({ t: a.nome || a.email, s: 'Aluna · ' + idiomasDe(a).map(nomeIdioma).join(' e '), o: ehAdmin && cursoDe(a, idi).profNome ? 'prof. ' + cursoDe(a, idi).profNome : '', cor: '#E0BC58', ir: () => { voltaFicha = 'inicio'; abrirFicha(a, idi); } }); });
  if (ehAdmin) {
    professoras.forEach((p) => { if (bate2(' ' + semAc([p.nome, p.email].join(' ')) + ' ', ps)) l.push({ t: p.nome || p.email, s: 'Professora' + (p.idioma ? ' · ' + nomeIdioma(p.idioma) : ''), cor: '#56061D', ir: () => { abrirPainel('admin'); trocarAba('profs'); } }); });
    (interBusca || []).forEach((x) => { if (bate2(' ' + semAc([x.nome, x.email].join(' ')) + ' ', ps)) l.push({ t: x.nome || x.email, s: 'Interessada · ' + (STATUS_INT[x.status || 'nova'] || ''), cor: '#669BBC', ir: () => { filtroInt = 'todas'; abrirPainel('admin'); trocarAba('inter'); } }); });
  }
  return l;
}
// só pra gestão: a mesma palavra lado a lado em inglês, espanhol e Libras
function nosTresIdiomas(q, ids, escrito) {
  const tudo = [], vistos = new Set();
  ids.forEach((id) => indiceDe(id).forEach((o) => { if (o.g !== 'pal' || !o.pts.length) return; const c = EBOOKS[id].idioma + semAc(o.t); if (!vistos.has(c)) { vistos.add(c); tudo.push(o); } }));
  const alvo = semArtigo(q), cand = new Map(), raiz = (s) => (s.length > 4 ? s.replace(/[ao]$/, '') : s);
  tudo.forEach((o) => {
    const tit = semArtigo(o.t);
    o.pts.forEach((p) => { const pp = comAc(p), pa = semArtigo(p), n = pa === alvo || tit === alvo ? 0 : pa.startsWith(alvo) || tit.startsWith(alvo) ? 1 : 9; if (n < 9 && !(cand.get(pp) <= n)) cand.set(pp, n); });
  });
  const acha = (idi, p) => {
    const l = tudo.filter((o) => EBOOKS[o.id].idioma === idi), curta = (a, b) => a.t.length - b.t.length;
    return l.filter((o) => o.pts.some((x) => comAc(x) === p)).sort(curta)[0] || (idi === 'libras' ? l.filter((o) => o.pts.some((x) => raiz(semArtigo(x)) === raiz(semArtigo(p)))).sort(curta)[0] : null);
  };
  const l = [...cand].map(([p, n]) => ({ p, n, tr: IDIOMAS.map((I) => [I, acha(I.id, p)]) })), usados = new Set();
  l.forEach((x) => { x.k = x.tr.map((y) => (y[1] ? y[1].t : '')).join('|'); x.q = x.tr.filter((y) => y[1]).length; });
  l.sort((a, b) => a.n - b.n || b.q - a.q || a.p.length - b.p.length);
  const so = l.filter((x) => (l[0].n ? x.q > 1 : x.n === 0) && !usados.has(x.k) && usados.add(x.k));
  const certinha = so.filter((x) => x.p === comAc(escrito));
  return certinha.length && semAc(escrito) !== comAc(escrito) ? certinha : so.slice(0, 3);
}
function lugaresBusca(ps) {
  const L = [];
  if (equipeBusca()) L.push(['Slides e material extra', 'materiais pastas aulas', abrirMateriais], ['Guia da professora', 'como conduzir a aula', () => abrirSlides('extras/guia.html')]);
  if (ehAdmin && equipeBusca()) L.push(['Pagamentos', 'pagar professoras dinheiro salario', () => { abrirPainel('admin'); trocarAba('pag'); }], ['Vagas dos horários', 'horarios turmas', () => { abrirPainel('admin'); trocarAba('vagas'); }], ['Alunas interessadas', 'quero estudar', () => { filtroInt = 'todas'; abrirPainel('admin'); trocarAba('inter'); }], ['Cadastrar aluna', 'alunas nova gestao', () => abrirPainel('admin')]);
  return L.filter((x) => bate2(' ' + semAc(x[0] + ' ' + x[1]) + ' ', ps)).map((x) => ({ t: x[0], s: 'Abrir esta página', cor: '#022E4C', ir: x[2] }));
}
function buscar() {
  const q = semAc($('busca').value), ps = q.split(' ').filter(Boolean), onde = $('achados'), tela = $('tela-inicio');
  $('limpaBusca').hidden = !$('busca').value; $('ideiasBusca').hidden = !!$('busca').value || document.activeElement !== $('busca');
  const vale = q.length >= 2 || /^\d$/.test(q); tela.classList.toggle('buscando', vale); onde.innerHTML = '';
  if (!vale) return;
  const ids = cadernosBusca(), eq = equipeBusca(), nota = (o) => (o.kt === ' ' + q + ' ' ? 0 : (' ' + semAc(o.s) + ' ').includes(' ' + q + ' ') ? 1 : o.kt.startsWith(' ' + q) ? 2 : bate2(o.kt, ps) ? 3 : 4) * 100 + Math.min(99, o.t.length);
  const G = { pal: [], cena: [], ex: [] }, vistos = new Set();
  ids.forEach((id) => indiceDe(id).forEach((o) => { if (!bate2(o.k, ps)) return; const c = o.g + chaveAula(id) + semAc(o.t); if (vistos.has(c)) return; vistos.add(c); G[o.g].push(o); }));
  Object.values(G).forEach((l) => l.sort((a, b) => nota(a) - nota(b)));
  const aulas = [], ja = new Set(), nAula = q.match(/\baula (\d+)/), nMod = q.match(/\bmodulo (\d+)/); if (nAula || nMod) G.ex.length = G.cena.length = G.pal.length = 0;
  ids.forEach((id) => { const e = EBOOKS[id], c = chaveAula(id); if (ja.has(c) || (nAula && e.aula !== Number(nAula[1])) || (nMod && e.modulo !== Number(nMod[1])) || !bate2(' ' + semAc(['aula ' + e.aula, 'modulo ' + e.modulo, e.moduloNome, e.aulaNome, nomeIdioma(e.idioma), eq ? 'slides caderno material extra' : 'slides caderno'].join(' ')) + ' ', ps)) return; ja.add(c); aulas.push(id); });
  const filmes = (eq ? FILMES.filter((F) => ids.some((k) => EBOOKS[k].idioma === F.idioma)) : filmesDa(ficha)).filter((F) => bate2(' ' + semAc(F.titulo + ' filme jogo cena poster modulo ' + F.modulo + ' ' + nomeIdioma(F.idioma)) + ' ', ps));
  const grupo = (titulo, l, cada, max) => {
    if (!l.length) return; const s = document.createElement('section'), g = document.createElement('div'); s.innerHTML = '<h2>' + titulo + (titulo === 'Nos 3 idiomas' ? '' : ' <small>' + l.length + '</small>') + '</h2>'; g.className = 'n-ach'; s.appendChild(g); onde.appendChild(s);
    l.slice(0, max).forEach((x) => g.appendChild(cada(x)));
    if (l.length > max) { const b = document.createElement('button'); b.type = 'button'; b.className = 'n-lk'; b.textContent = 'Ver mais ' + (l.length - max); b.onclick = () => { l.slice(max).forEach((x) => g.appendChild(cada(x))); b.remove(); }; s.appendChild(b); }
  };
  const cartao = (cor, t, s, o, ir, som, ver) => {
    const d = document.createElement('div'); d.className = 'n-ac'; d.style.setProperty('--cor', cor);
    d.innerHTML = '<button type="button" class="t"><b>' + pinta(t, ps) + '</b>' + (s ? '<span class="s">' + pinta(s, ps) + '</span>' : '') + (o ? '<span class="o">' + esc(o) + '</span>' : '') + '</button>' + (som ? '<button type="button" class="som" aria-label="Ouvir ' + esc(t) + '">' + SV.toca + '</button>' : /^https?:/.test(ver || '') ? '<a class="som" target="_blank" rel="noopener" aria-label="Ver ' + esc(t) + '">' + SV.toca + '</a>' : '');
    d.querySelector('.t').onclick = ir; if (som) d.querySelector('.som').onclick = (ev) => tocarBusca(ev.currentTarget, som); else if (d.querySelector('a.som')) d.querySelector('a.som').href = ver;
    return d;
  };
  const cor = (id) => (IDIOMAS.find((I) => I.id === EBOOKS[id].idioma) || {}).cor, item = (x) => cartao(cor(x.id), x.t, x.s, ondeFica(x.id), () => irPraAula(x), x.som, x.ver), pessoa = (x) => cartao(x.cor, x.t, x.s, x.o, x.ir);
  const deAula = /^(aula|modulo|slide|caderno|material)/.test(q);
  const gAulas = () => grupo('Aulas', aulas, (id) => {
    const e = EBOOKS[id], d = cartao(cor(id), 'Aula ' + e.aula + ' · ' + e.aulaNome, 'Módulo ' + e.modulo + ' · ' + e.moduloNome + (eq || idiomasDe(ficha).length > 1 ? ' · ' + nomeIdioma(e.idioma) : ''), '', () => abrirEbook(id)), b = document.createElement('div'); b.className = 'bt';
    const base = chaveAula(id), vs = eq ? [[base, ''], [base + '-jw', ' JW']].filter((v) => EBOOKS[v[0]]) : [[id, '']];
    vs.forEach(([k, n]) => { if (EBOOKS[k].slides) b.insertAdjacentHTML('beforeend', eq ? '<a class="mini' + (n ? ' jw' : '') + '" target="_blank" rel="noopener" href="' + EBOOKS[k].slides + '?prof=1">▶ Slides' + n + '</a><a class="mini extra' + (n ? ' jw' : '') + '" target="_blank" rel="noopener" href="extras/' + k + '.html">📋 Extra' + n + '</a>' : '<button type="button" class="mini">▶ Slides da aula</button>'); });
    if (!eq && b.querySelector('button')) b.querySelector('button').onclick = () => abrirSlides(e.slides);
    const caixa = document.createElement('div'); caixa.style.cssText = 'flex:1;min-width:0'; d.prepend(caixa); caixa.appendChild(d.querySelector('.t')); caixa.appendChild(b); return d;
  }, 4);
  const pessoas = pessoasBusca(ps), tres = ehAdmin && eq && !nAula && !nMod ? nosTresIdiomas(q, ids, $('busca').value) : [];
  const poeTres = () => { if (!tres.length) return; grupo('Nos 3 idiomas', tres, (x) => {
    const d = document.createElement('div'), pt = x.tr.map((y) => y[1]).filter(Boolean).map((o) => pedacosBonitos(o).find((z) => comAc(z) === x.p)).find(Boolean) || x.p; d.className = 'n-tres';
    d.innerHTML = '<h3>' + esc(pt) + '</h3>';
    x.tr.forEach(([I, o]) => {
      const c = o ? cartao(I.cor, o.t, o.libras ? (o.ver ? '' : o.s.startsWith('aprende') ? o.s : '') : o.s.split(' · ')[0] === o.pt ? '' : o.s.split(' · ')[0], 'Módulo ' + EBOOKS[o.id].modulo + ' · Aula ' + EBOOKS[o.id].aula, () => irPraAula(o), o.som, o.ver) : document.createElement('div');
      if (!o) { c.className = 'n-ac falta'; c.innerHTML = '<span class="t">Ainda não está no caderno de nenhuma aula</span>'; }
      c.querySelector('.t').insertAdjacentHTML('afterbegin', '<i class="idi" style="background:' + I.cor + ';color:' + I.tinta + '">' + I.nome + '</i>'); d.appendChild(c);
    });
    return d;
  }, 3); };
  if (tres.length && !tres[0].n) poeTres();
  grupo('Pessoas', pessoas, pessoa, 6);
  if (tres.length && tres[0].n) poeTres();
  const jaFoi = new Set(tres.flatMap((x) => x.tr.map((y) => y[1])).filter(Boolean)); G.pal = G.pal.filter((o) => ![...jaFoi].some((z) => semAc(z.t) === semAc(o.t) && EBOOKS[z.id].idioma === EBOOKS[o.id].idioma));
  grupo('Páginas', lugaresBusca(ps), pessoa, 4);
  if (deAula) gAulas();
  grupo(ids.every((k) => EBOOKS[k].idioma === 'libras') ? 'Sinais' : tres.length ? 'Em outras frases' : 'Palavras e frases', G.pal, item, 5);
  if (!deAula) gAulas();
  grupo('Cenas e músicas', G.cena, item, 4);
  grupo('Exercícios e resumos', G.ex, item, 4);
  grupo('Filmes', filmes, (F) => cartao('#022E4C', F.titulo, 'O jogo do Módulo ' + F.modulo, '', () => abrirFilme(F, !!(ficha && ficha.jw), 'mapa')), 3);
  if (!onde.children.length) { const d = document.createElement('div'); d.className = 'n-nada'; d.innerHTML = '<b>Não achei “' + esc($('busca').value.trim()) + '”</b>' + (eq ? 'Tenta com outra palavra ou só o comecinho dela.' : 'Tenta em português ou só o comecinho da palavra. Aqui aparece tudo das aulas que a sua professora já liberou.'); onde.appendChild(d); }
}
function limparBusca() { if (somBusca) { somBusca.a.pause(); somBusca = null; } $('busca').value = ''; buscar(); $('ideiasBusca').hidden = true; }
function prepararBusca() {
  const eq = equipeBusca();
  $('busca').placeholder = !eq ? 'O que você quer achar?' : ehAdmin ? 'Buscar aluna, aula, palavra…' : 'Buscar aluna, aula, palavra…';
  const id0 = cadernosBusca().slice(-1)[0], lib = id0 && EBOOKS[id0].idioma === 'libras';
  $('ideiasBusca').innerHTML = (eq ? ['aula 3', 'música', 'família', ehAdmin ? 'pagamentos' : 'guia'] : ['música', 'cena', 'família', lib ? 'bom dia' : 'números']).map((x) => '<button type="button">' + x + '</button>').join('');
  $('ideiasBusca').querySelectorAll('button').forEach((b) => { b.onmousedown = (e) => e.preventDefault(); b.onclick = () => { $('busca').value = b.textContent; buscar(); }; });
  buscar();
}
$('busca').oninput = () => { clearTimeout(timerBusca); timerBusca = setTimeout(buscar, 140); };
$('busca').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('busca').blur(); buscar(); } if (e.key === 'Escape') limparBusca(); };
$('busca').onfocus = async () => {
  buscar();
  if (ehAdmin && equipeBusca() && !interBusca) { interBusca = []; try { (await getDocs(collection(db, 'interessadas'))).forEach((s) => interBusca.push(s.data())); buscar(); } catch (e) { interBusca = null; } }
};
$('busca').onblur = () => setTimeout(() => { $('ideiasBusca').hidden = true; }, 200);
$('limpaBusca').onclick = () => { limparBusca(); $('busca').focus(); };

// ---------- botão "Clack School" lá em cima: volta pra página inicial ----------
document.querySelectorAll('[data-home]').forEach((b) => {
  b.onclick = () => {
    if ($('slidesOverlay')) { $('slidesOverlay').hidden = true; document.body.style.overflow = ''; }
    if (filmeAberto) fecharFilme();
    pasta = [];
    pastaAluna = [];
    limparBusca(); irMat(false);
    if (usuaria) abrirInicio();
  };
});
