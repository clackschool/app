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
const TELAS = ['carregando', 'config', 'login', 'verificar', 'bloqueada', 'inicio', 'admin', 'ebook', 'ficha'];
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
      const acertou = i.alt ? i.alt.some((a) => normAlt(a) === normAlt(r)) : normR(r) === normR(i.r);
      if (acertou) ok++;
      corpo += '<li>' + esc(i.p) + ' → <b>' + esc(r) + '</b> ' +
        (acertou ? '<span class="ok">✓</span>' : '<span class="no">✗</span> <small>(certo: ' + esc(i.r) + ')</small>') + '</li>';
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
  pastaAluna = [];
  if (pararFicha) { pararFicha(); pararFicha = null; }
  Object.keys(cadernos).forEach((k) => delete cadernos[k]);
  ebookAberto = null;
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
      ficha = { ...s.data(), reposicoes: ficha.reposicoes || [] };
      if (antes !== resumo(ficha) && !$('tela-inicio').hidden) desenharPastasAluna();
    }, () => {});
  }
  abrirInicio();
}

// ---------- início ----------
async function abrirInicio() {
  const equipe = (ehAdmin || ehProf) && !ficha;
  $('tituloInicio').innerHTML = equipe ? 'Materiais <span class="hl">das aulas</span>' : 'Suas <span class="hl">aulas</span>';
  $('textoInicio').textContent = equipe
    ? 'Tudo organizado por idioma, nível e módulo.'
    : 'Escolha o idioma e o módulo pra ver as suas aulas. Tudo o que você responde fica salvo na sua conta.';
  $('frase').textContent = '';
  $('btnAdmin').hidden = !ehAdmin;
  $('btnProf').hidden = !ehProf;
  $('avisoAdmin').hidden = !ehAdmin;
  $('avisoAdmin').innerHTML = 'No caderno aberto pela conta da escola, as respostas ficam só neste aparelho.';
  if ((ehAdmin || ehProf) && !ficha) { mostrar('inicio'); desenharPastas(); casaEquipe(); return; }
  mostrar('inicio');
  desenharPastasAluna();
}

// ---------- pastas da aluna: idioma › módulo › aulas ----------
function desenharPastasAluna() {
  const lista = $('listaEbooks');
  lista.innerHTML = '';
  casaAluna();
  const meus = cadernosDa(ficha);
  const idiomas = IDIOMAS.filter((I) => idiomasDe(ficha).includes(I.id));
  if (pastaAluna[0] && !idiomas.some((I) => I.id === pastaAluna[0])) pastaAluna = [];
  const [idi, niv, mod] = pastaAluna;
  const abrir = (p) => { pastaAluna = p; desenharPastasAluna(); window.scrollTo(0, 0); };

  if (idi) {
    const trilha = document.createElement('nav');
    trilha.className = 'trilha-pastas';
    trilha.setAttribute('aria-label', 'Onde você está');
    const partes = [['Início', []], [nomeIdioma(idi), [idi]]];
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
document.addEventListener('visibilitychange', () => { if (!document.hidden && usuaria && !ficha && (ehAdmin || ehProf) && !$('tela-inicio').hidden && !document.activeElement.matches('textarea,input')) casaEquipe(); });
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
    $('tituloAdmin').innerHTML = aba === 'pag' ? 'Pagamento das <span class="hl">professoras</span>' : aba === 'alunas' ? 'Gestão das <span class="hl">alunas</span>' : 'Cadastrar <span class="hl">professoras</span>';
    $('textoAdmin').textContent = aba === 'pag' ? 'A conta sai da chamada que cada professora marca. Só você vê esta página.' : aba === 'alunas'
      ? 'Cadastre a aluna com o idioma, a professora, o dia e o horário. Só entra no app quem estiver nesta lista.'
      : 'A professora entra no app com o e-mail cadastrado aqui e vê só as alunas que você colocar com ela.';
  }
  $('abaAlunas').classList.toggle('on', aba === 'alunas');
  $('abaProfs').classList.toggle('on', aba === 'profs');
  $('secAlunas').hidden = aba !== 'alunas';
  $('secProfs').hidden = aba !== 'profs';
  $('abaPag').classList.toggle('on', aba === 'pag');
  $('secPag').hidden = aba !== 'pag';
  if (aba === 'pag') carregarProfs().then(desenharPagamentos);
  else if (aba === 'alunas') carregarProfs().then(listarAlunas);
  else carregarProfs().then(listarProfs);
}
$('abaAlunas').onclick = () => trocarAba('alunas');
$('abaProfs').onclick = () => trocarAba('profs');
$('abaPag').onclick = () => trocarAba('pag');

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
  box.innerHTML = '';
  if (!professoras.length) { box.innerHTML = '<p>Nenhuma professora cadastrada ainda.</p>'; return; }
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
async function carregarTurma() {
  await carregarFechados();
  if (ehAdmin) { try { const m = await getDoc(doc(db, 'financeiro', 'minhaAgenda')); livresDona = (m.exists() && m.data().livres) || []; } catch (e) {} }
  const alunas = await buscarAlunas();
  const de = somaDias(iso(agora()), -35);
  turma = await Promise.all(alunas.map(async (a) => {
    const t = { a, chamadas: {}, duvidas: [] };
    await buscarRepos(a); await buscarConf(a);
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
  box.querySelector('[data-mais]').onclick = () => {
    const dia = Number(box.querySelector('[data-nd]').value), hora = box.querySelector('[data-nh]').value;
    if (!hora) { box.querySelector('[data-nh]').focus(); return; }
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
async function abrirFicha(a, idi, mes) {
  voltaFicha = $('tela-admin').hidden ? 'inicio' : 'admin';
  const t = { a, chamadas: {}, duvidas: [] };
  fichaAberta = { t, idi, mes: mes || iso(agora()).slice(0, 7) };
  mostrar('ficha');
  $('fichaHost').innerHTML = '<p>Carregando…</p>';
  await carregarFechados();
  try { (await getDocs(collection(db, 'alunas', a.email, 'chamadas'))).forEach((s) => { t.chamadas[s.id] = s.data(); }); } catch (e) {}
  await buscarRepos(a); await buscarConf(a);
  if (!turma.length) { try { await carregarTurma(); } catch (e) {} }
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
    '<div class="mes"><button type="button" class="mini" data-mes="-1" aria-label="Mês anterior">‹</button><b>' + MESES[m - 1] + ' de ' + ano + '</b><button type="button" class="mini" data-mes="1" aria-label="Próximo mês">›</button></div>' +
    '<div class="card"><p class="rot">LISTA DE PRESENÇA</p><p class="conta" id="contaMes"></p><div id="datasMes"></div>' +
    '<details class="regras"><summary>Quando marcar cada um?</summary>' + (c.tipo === 'individual' ? '<p><b>Veio:</b> a aula aconteceu.</p><p><b>Avisou antes:</b> avisou com 1 hora ou mais. Tem reposição.</p><p><b>Faltou:</b> não apareceu ou avisou com menos de 1 hora. Não tem reposição.</p>' : '<p><b>Veio:</b> ela participou da aula ao vivo.</p><p><b>Não veio:</b> ela recebe a gravação. Não tem reposição.</p><p><b>Aula gravada:</b> não deu pra fazer ao vivo e você gravou a aula pra turma.</p>') + '</details></div>' +
    (c.tipo === 'individual' ? '<div class="card az" id="cardRepo"><p class="rot">REPOSIÇÃO</p><div id="propostas"></div><p id="saldoRepo"></p><div id="formRepo" hidden><div class="campo"><label for="repoDe">QUAL AULA VOCÊ VAI REPOR?</label><select id="repoDe"></select></div><p class="rot" style="margin-top:16px">ESCOLHE UM HORÁRIO LIVRE SEU</p><div id="vagas"></div><details class="regras"><summary>Outro dia ou horário, ou uma reposição que você já deu</summary><div class="form-repo" style="margin-top:10px"><div class="campo"><label for="repoData">DIA</label><input type="date" id="repoData"></div><div class="campo"><label for="repoHora">HORÁRIO</label><input type="time" id="repoHora"></div></div></details><button type="button" class="btn" id="btnRepo" style="margin-top:16px">Mandar pra ' + esc(chamar(a)) + '</button></div><p class="msg" id="msgRepo" hidden></p></div>' : '') +
    '<div class="card vi"><p class="rot">RELATÓRIO DE ' + MESES[m - 1].toUpperCase() + '</p><p>Só as professoras dela e a Clack veem.</p>' +
    '<div class="campo"><label for="relParou">ONDE A GENTE PAROU</label><textarea id="relParou" rows="2" placeholder="Ex.: Aula 2, slide 9. Falta o diálogo."></textarea></div>' +
    '<div class="campo"><label for="relObs">COMO ELA ESTÁ INDO</label><textarea id="relObs" rows="4" placeholder="Ex.: entende bem, mas trava na hora de falar. Adora séries."></textarea></div><small id="relStatus"></small></div>' +
    '<button type="button" class="mini extra" id="fichaLib">Liberar aulas</button><div class="liberar" id="fichaLibBox" hidden></div>';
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
  if (acessoAnterior && acessoAnterior.primeiro) return 'Bem-vinda, ' + n + '! Que alegria ter você aqui. Deixa eu te mostrar tudo rapidinho?';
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

// ---------- páginas iniciais ----------
function bloco(titulo, id) { const s = document.createElement('section'); s.className = 'inicio-bloco'; if (id) s.id = id; s.innerHTML = titulo ? '<h3>' + titulo + '</h3>' : ''; $('casa').appendChild(s); return s; }
async function casaEquipe(quieto) {
  const casa = $('casa');
  if (!quieto) { $('frase').textContent = 'Oi, ' + (ehAdmin ? 'Lari' : chamar(fichaProf)) + '!'; casa.innerHTML = '<p>Carregando as aulas…</p>'; }
  if (ehAdmin) { painel = 'admin'; await carregarProfs(); }
  try { await carregarTurma(); } catch (e) { casa.innerHTML = '<p class="msg erro">Não deu pra carregar as aulas. Confere a internet e atualiza a página.</p>'; return; }
  const hj = iso(agora()), hoje = aulasDoDia(hj), pend = pendentes();
  $('frase').textContent = ehAdmin ? fraseDona(valem(hoje)) : fraseProf(valem(hoje), pend);
  casa.innerHTML = '';
  const duv = []; turma.forEach((t) => t.duvidas.forEach((d) => duv.push([t, d])));
  if (ehAdmin) {
    const itens = [];
    turma.forEach(({ a }) => idiomasDe(a).forEach((i) => {
      const c = cursoDe(a, i);
      if (!c.prof) itens.push([esc(a.nome || a.email) + ' está sem professora de ' + nomeIdioma(i), () => abrirPainel('admin')]);
      else if (!(c.horarios || []).some((h) => h.hora)) itens.push([esc(a.nome || a.email) + ' está sem dia e horário de ' + nomeIdioma(i), () => abrirPainel('admin')]);
    }));
    const outras = pend.filter((x) => x.prof !== ADMIN && x.data < hj).length;
    if (outras) itens.push([outras + (outras === 1 ? ' chamada de professora ficou sem fazer' : ' chamadas de professoras ficaram sem fazer'), () => $('blocoPend') && $('blocoPend').scrollIntoView()]);
    const d1 = deIso(hj), ant = iso(new Date(d1.getFullYear(), d1.getMonth() - 1, 1)).slice(0, 7);
    if (d1.getDate() <= 10) {
      const falta = new Set(); turma.forEach((t) => Object.values(t.chamadas).forEach((x) => { if (x.s && x.prof !== ADMIN && x.data.startsWith(ant) && !fechados[ant + '_' + x.prof]) falta.add(x.prof); }));
      if (falta.size) itens.unshift(['O mês de ' + MESES[d1.getMonth() ? d1.getMonth() - 1 : 11] + ' fechou! Vem conferir os pagamentos', () => { mesPag = ant; abrirPainel('admin'); trocarAba('pag'); }]);
    }
    if (duv.length) itens.push([duv.length + (duv.length === 1 ? ' dúvida de aluna esperando resposta' : ' dúvidas de alunas esperando resposta'), () => $('blocoDuv').scrollIntoView()]);
    const novas = turma.filter(({ a }) => a.primeiroAcesso && a.primeiroAcesso >= somaDias(hj, -2));
    if (novas.length) bloco('').insertAdjacentHTML('beforeend', novas.map(({ a }) => '<p class="novidade">🎬 Tem aluna nova na Clack! A ' + esc(chamar(a)) + ' acabou de entrar.</p>').join(''));
    if (itens.length) {
      const s = bloco('Lari, ' + itens.length + (itens.length === 1 ? ' coisinha precisa' : ' coisinhas precisam') + ' de você hoje', 'blocoCoisas');
      itens.forEach(([txt, ir]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'coisa'; b.innerHTML = txt + ' <span aria-hidden="true">›</span>'; b.onclick = ir; s.appendChild(b); });
    }
  }
  const avisos = [];
  turma.forEach((t) => Object.values(t.a.conf || {}).forEach((c) => { if (c.resp === 'nao' && idiomasMeus(t.a).includes(c.idioma) && !jaPassou(c.data, c.hora) && (!ehAdmin || cursoDe(t.a, c.idioma).prof === ADMIN || c.data === hj)) avisos.push([t, c]); }));
  if (avisos.length) {
    const s = bloco('Avisos das alunas <span class="bolinha">' + avisos.length + '</span>', 'blocoAvisos');
    avisos.sort((x, y) => (x[1].data + x[1].hora).localeCompare(y[1].data + y[1].hora)).forEach(([t, c]) => {
      const cu = cursoDe(t.a, c.idioma), ind = cu.tipo === 'individual', b = document.createElement('button'); b.type = 'button'; b.className = 'coisa aviso';
      b.innerHTML = '<span>' + esc(t.a.nome || t.a.email) + ' não vai conseguir vir ' + (c.data === hj ? 'hoje' : quando(c.data)) + ', ' + asHoras(c.hora) + '.' + (c.recado ? ' “' + esc(c.recado) + '”' : '') + '<small>' + nomeIdioma(c.idioma) + ' · ' + TIPOS[cu.tipo] + (ehAdmin ? ' · prof. ' + esc(cu.profNome) : '') + ' · avisou ' + tempoBR(antecedencia(c)) + ' · ' + (ind ? (antecedencia(c) >= 60 ? 'tem reposição' : 'sem reposição') : 'recebe a gravação') + '</small></span><span aria-hidden="true">›</span>';
      b.onclick = () => abrirFicha(t.a, c.idioma); s.appendChild(b);
    });
  }
  const sd = bloco((ehAdmin ? 'Aulas da Clack hoje' : 'Suas aulas de hoje') + ' <small>' + dataCurta(hj) + '</small>', 'blocoHoje');
  if (hoje.length) hoje.forEach((x) => sd.appendChild(cardAula(x)));
  else sd.insertAdjacentHTML('beforeend', '<p>' + (semAula(hj) ? 'A escola não tem aula hoje (' + semAula(hj) + ').' : 'Nenhuma aula hoje.') + '</p>');
  const antes = pend.filter((x) => x.data < hj);
  if (antes.length) { const s = bloco('Chamadas que faltam <small>' + antes.length + '</small>', 'blocoPend'); antes.forEach((x) => s.appendChild(cardAula(x, true))); }
  const rep = [];
  turma.forEach((t) => idiomasMeus(t.a).forEach((i) => {
    const c = cursoDe(t.a, i), n = esc(t.a.nome || t.a.email); if (c.tipo !== 'individual' || (ehAdmin && c.prof !== ADMIN)) return;
    const rs = (t.a.reposicoes || []).filter((r) => r.idioma === i);
    aRepor(t, i).forEach((x) => {
      const nao = rs.filter((r) => r.estado === 'nao' && r.de === x.data && r.deHora === x.hora).pop();
      rep.push([t, i, nao ? n + ' não consegue ' + quandoRepo(nao) + (nao.recado ? ': “' + esc(nao.recado) + '”' : '') : n + ' avisou que não vinha em ' + dataCurta(x.data), '<span class="etq repo">' + (nao ? 'Escolher outro horário' : 'Escolher horário') + '</span>']);
    });
    rs.filter((r) => r.estado === 'esperando').forEach((r) => rep.push([t, i, n + ': ' + quandoRepo(r), '<span class="etq">' + (jaPassou(r.data, r.hora) ? 'Não respondeu' : 'Esperando resposta') + '</span>']));
    rs.filter((r) => r.estado === 'sim' && !jaPassou(r.data, r.hora)).forEach((r) => rep.push([t, i, n + ' vai fazer a reposição ' + quandoRepo(r), '<span class="etq sim">Combinado ✓</span>']));
  }));
  if (rep.length) {
    const s = bloco('Reposições', 'blocoRepo');
    rep.forEach(([t, i, txt, et]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'coisa'; b.innerHTML = '<span>' + txt + '</span>' + et; b.onclick = async () => { await abrirFicha(t.a, i); if ($('cardRepo')) $('cardRepo').scrollIntoView({ block: 'center' }); }; s.appendChild(b); });
  }
  const desenhaDuv = () => {
    const velho = $('blocoDuv'); const l = []; turma.forEach((t) => t.duvidas.forEach((d) => l.push([t, d])));
    const s = velho || bloco('', 'blocoDuv');
    s.innerHTML = '<h3>Dúvidas das alunas' + (l.length ? ' <span class="bolinha">' + l.length + '</span>' : '') + '</h3>';
    if (!l.length) s.insertAdjacentHTML('beforeend', '<p>Nenhuma dúvida esperando você.</p>');
    l.sort((x, y) => x[1].em.localeCompare(y[1].em)).forEach(([t, d]) => s.appendChild(cardDuvida(t, d, desenhaDuv)));
    const tot = l.length + avisos.length; document.title = (tot ? '(' + tot + ') ' : '') + TITULO;
  };
  desenhaDuv();
  const sl = bloco('', 'blocoLivres');
  sl.innerHTML = '<details class="card regras"><summary>Seus horários livres</summary><p>É daqui que saem as opções de reposição. O que tem aluna já fica marcado sozinho.</p><div class="ed"></div></details>';
  editorLivres(sl.querySelector('.ed'), ehAdmin ? ADMIN : meuEmail());
  if (!viuTutorial()) abrirTutorial(ehAdmin ? 'dona' : 'prof', true);
}
const TITULO = document.title;
// com a página aberta, a frase e a próxima aula acompanham o relógio
setInterval(() => {
  if (!usuaria || document.hidden || $('tela-inicio').hidden || document.querySelector('.tutorial')) return;
  if (ficha && !ehAdmin) { if (!document.activeElement.matches('textarea')) casaAluna(); }
  else if (turma.length) { const h = valem(aulasDoDia(iso(agora()))); $('frase').textContent = ehAdmin ? fraseDona(h) : fraseProf(h, pendentes()); }
}, 60000);
// a página da professora busca novidades sozinha (avisos, dúvidas, respostas)
setInterval(() => {
  if (!usuaria || ficha || !(ehAdmin || ehProf) || document.hidden || $('tela-inicio').hidden || document.querySelector('.tutorial, #casa details[open]') || document.activeElement.matches('textarea,input,select') || [...document.querySelectorAll('#casa textarea')].some((x) => x.value)) return;
  casaEquipe(true);
}, 120000);
// o prazo da reposição vira sozinho na tela da aluna
setInterval(() => {
  if (!usuaria || !ficha || document.hidden || $('tela-inicio').hidden || pastaAluna.length) return;
  document.querySelectorAll('.ingresso .prazo').forEach((p) => { if (p.parentNode.prazo) { const n = p.parentNode.prazo(); if (n !== p.outerHTML) p.outerHTML = n; } });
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
  if (pastaAluna.length) { casa.innerHTML = ''; return; }
  const eu = { email: meuEmail() }; await buscarRepos(eu); await buscarConf(eu); if (!ficha) return; ficha.reposicoes = eu.reposicoes; ficha.conf = eu.conf;
  const abertas = cadernosDa(ficha).filter((k) => estaLiberada(ficha, k));
  const st = await Promise.all(abertas.map(async (id) => ({ id, pct: Math.round((contar(await carregarCaderno(id)) / EBOOKS[id].total) * 100) })));
  if (pastaAluna.length || $('tela-inicio').hidden) return;
  const cont = st.find((x) => x.pct > 0 && x.pct < 100) || st.find((x) => x.pct === 0);
  $('frase').textContent = fraseAluna(cont);
  casa.innerHTML = '';
  const px = proximaAula(ficha, idiomasDe(ficha));
  (ficha.reposicoes || []).filter((r) => r.estado === 'esperando' && !jaPassou(r.data, r.hora)).forEach((r) => {
    const el = document.createElement('div'); el.className = 'convite';
    const p = r.profNome ? 'A prof. ' + esc(r.profNome) : 'A sua professora';
    el.innerHTML = '<small>REPOSIÇÃO DE ' + nomeIdioma(r.idioma).toUpperCase() + '</small><b>Pode ser ' + quandoRepo(r) + '?</b><p>' + p + ' quer repor a sua aula de ' + dataCurta(r.de) + (horaAqui(r.hora) ? ' (' + horaAqui(r.hora) + ')' : '') + '.</p><div class="botoes-pag"><button type="button" class="btn" data-sim>Pode ser!</button><button type="button" class="mini" data-nao>Não consigo</button></div><div class="recusa" hidden><label>Quais dias são melhores pra você? (se quiser)<textarea rows="2" maxlength="300"></textarea></label><button type="button" class="mini on" data-manda>Mandar resposta</button></div>';
    const responde = async (estado, recado) => {
      el.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      try { await updateDoc(doc(db, 'alunas', meuEmail(), 'reposicoes', r.id), { estado, recado }); await casaAluna(); $('casa').insertAdjacentHTML('afterbegin', '<p class="msg ok" style="font-size:16px">' + (estado === 'sim' ? 'Combinado! A sua reposição é ' + quandoRepo(r) + '.' : 'Tudo bem! A sua professora vai ver e te mandar outro horário.') + '</p>'); }
      catch (e) { el.querySelectorAll('button').forEach((b) => { b.disabled = false; }); if (!el.querySelector('.msg')) el.insertAdjacentHTML('beforeend', '<p class="msg erro">Não deu pra mandar. Confere a internet e tenta de novo.</p>'); }
    };
    el.querySelector('[data-sim]').onclick = () => responde('sim', '');
    el.querySelector('[data-nao]').onclick = () => { el.querySelector('.recusa').hidden = false; el.querySelector('textarea').focus(); };
    el.querySelector('[data-manda]').onclick = () => responde('nao', el.querySelector('textarea').value.trim().slice(0, 300));
    casa.appendChild(el);
  });
  const g = document.createElement('div'); g.className = 'duo'; casa.appendChild(g);
  // primeiro, em vermelho: aulas que ela avisou que não vem (com proposta esperando resposta, o convite acima já fala dela)
  idiomasDe(ficha).forEach((i) => Object.values(ficha.conf || {}).filter((c) => c.idioma === i && c.resp === 'nao' && !jaPassou(c.data, c.hora)).forEach((c) => {
    const el = document.createElement('div'), ind = cursoDe(ficha, i).tipo === 'individual', rp = repoDe(ficha, i, c.data, c.hora);
    if (rp && rp.estado === 'esperando' && !jaPassou(rp.data, rp.hora)) return;
    el.className = 'ingresso avisei';
    el.innerHTML = '<small>VOCÊ AVISOU QUE NÃO VEM</small><b>' + quando(c.data) + ', ' + asHoras(c.hora) + '</b><span>' + nomeIdioma(i) + '. ' + (!ind ? 'A aula vai ficar gravada pra você.' : antecedencia(c) < 60 ? 'Como faltava menos de 1 hora, essa aula não tem reposição.' : rp && rp.estado === 'sim' ? 'Reposição: ' + quandoRepo(rp) + '.' : rp && rp.estado === 'nao' ? 'A sua professora vai te mandar outro horário pra repor.' : 'A sua professora vai te mandar um horário pra repor.') + '</span>' + (rp ? '' : '<div class="confirma"><button type="button" class="nvou">Mudei de ideia, vou sim!</button></div>');
    const b = el.querySelector('.nvou'); if (b) b.onclick = () => confirmar(c, 'vou', '', el);
    g.appendChild(el);
  }));
  // uma próxima aula por idioma, cada uma com a confirmação
  idiomasDe(ficha).map((i) => proximaAula(ficha, [i])).filter(Boolean).sort((x, y) => (x.data + x.hora).localeCompare(y.data + y.hora)).forEach((x, n) => {
    const c = cursoDe(ficha, x.idioma), cf = confDe(ficha, x.idioma, x.data, x.hora), el = document.createElement('div');
    el.className = 'ingresso'; if (!n) el.id = 'cartaoAula';
    el.innerHTML = '<small>SUA PRÓXIMA AULA</small><b>' + quando(x.data) + ', ' + asHoras(x.hora) + '</b><span>' + nomeIdioma(x.idioma) + (c.profNome ? ' com a prof. ' + esc(c.profNome) : '') + (x.tipo === 'reposicao' ? ' · reposição' : '') + (horaAqui(x.hora) ? ' · ' + horaAqui(x.hora) : '') + '</span>' +
      (jaPassou(x.data, x.hora) ? '' : '<div class="confirma">' + (cf ? '<strong>Presença confirmada ✓</strong>' : '<button type="button" class="mini vou">Vou estar lá!</button>') + '<button type="button" class="nvou">Não vou conseguir</button></div>' + prazoRepo(x, c));
    el.prazo = () => prazoRepo(x, c);
    const v = el.querySelector('.vou'), nv = el.querySelector('.nvou');
    if (v) v.onclick = () => confirmar(x, 'vou', '', el);
    if (nv) nv.onclick = () => naoVou(x, el);
    g.appendChild(el);
  });
  if (cont) {
    const e = EBOOKS[cont.id];
    g.insertAdjacentHTML('beforeend', '<button type="button" class="ingresso claro" id="cartaoCont"><small>' + (cont.pct ? 'CONTINUAR' : 'COMEÇAR') + '</small><b>' + esc(e.titulo) + '</b><span>' + esc(e.aulaNome) + '</span><span class="barra"><i style="width:' + cont.pct + '%"></i></span></button>');
    $('cartaoCont').onclick = () => abrirEbook(cont.id);
  }
  if (!viuTutorial()) abrirTutorial('aluna', true);
}

// ---------- mini tutorial ----------
const TUTORIAIS = {
  aluna: [
    ['#cartaoAula', 'Sua próxima aula', 'Aqui aparece o dia e a hora. Toca em “Vou estar lá!” pra confirmar, ou avisa se não conseguir. A sua professora fica sabendo.'],
    [null, 'Não vai conseguir ir?', 'Avisa até 1 hora antes da aula. Na individual, a sua professora te manda um horário pra repor. Na dupla e no grupo, a aula fica gravada pra você.'],
    [null, 'Ficou vermelho? Olha lá!', 'Vermelho é recado importante: uma aula que você avisou que não vem, ou um horário de reposição esperando a sua resposta. Toca em “Pode ser!” ou “Não consigo”.'],
    ['#listaEbooks', 'Suas pastas', 'Toca no idioma, depois no módulo, e as aulas estão lá dentro. Cada aula tem o caderno e os slides.'],
    [null, 'Uma aula de cada vez', 'A aula que aparece como “em breve” ainda vai chegar. Quem libera é a sua professora, conforme vocês avançam.'],
    [null, 'Tudo fica salvo', 'Respondeu no caderno? Já salvou. Pode fechar e voltar quando quiser.'],
    [null, 'Travou num exercício?', 'Embaixo de cada um tem o botão “Tenho uma dúvida”. A sua professora recebe e te responde ali mesmo.'],
    [null, 'Coloca o app no celular', 'No iPhone: toca em Compartilhar e depois em “Adicionar à Tela de Início”. No Android: toca nos três pontinhos e em “Adicionar à tela inicial”.'],
  ],
  prof: [
    ['#blocoHoje', 'Suas aulas de hoje', 'As aulas do dia aparecem aqui sozinhas, com quem já confirmou e quem avisou que não vem. Depois da aula, marca quem veio e quem faltou. Na dupla e no grupo, também dá pra marcar que a aula foi gravada.'],
    [null, 'Avisos das alunas', 'Se uma aluna não puder ir, o aviso aparece no topo desta página, com o recado dela. Não apita no celular, então dá uma olhadinha aqui antes das aulas.'],
    [null, 'Reposição', 'É só na aula individual, quando a aluna avisa pelo menos 1 hora antes. Aparece o botão “Escolher horário” e você manda um dos seus horários livres.'],
    ['#blocoDuv', 'Dúvidas das alunas', 'Quando a aluna toca em “Tenho uma dúvida”, chega aqui. Você responde e ela vê no exercício.'],
    ['#btnProf', 'Minhas alunas', 'Aqui você libera a próxima aula, vê as respostas e abre a ficha de cada aluna.'],
    [null, 'A ficha da aluna', 'Tem todas as datas do mês, a lista de presença e um relatório curtinho: onde vocês pararam e como ela está indo.'],
    ['#blocoLivres', 'Seus horários livres', 'São eles que aparecem na hora de repor uma aula. A aluna recebe e diz se pode. Se algum mudar, avisa a Lari, que ela arruma pra você.'],
    ['#listaEbooks', 'Materiais', 'Caderno, slides e material extra de cada aula, mais o guia da professora.'],
  ],
  dona: [
    ['#blocoHoje', 'O dia da Clack', 'Todas as aulas de hoje, de todas as professoras, com a chamada de cada uma e quem já confirmou.'],
    [null, 'Quem não vem hoje', 'Quando uma aluna avisa que não vai conseguir ir hoje, aparece no topo pra você também, com o nome da professora.'],
    ['#blocoCoisas', 'O que precisa de você', 'Aluna sem professora, chamada que ninguém fez, dúvida parada: aparece aqui.'],
    ['#btnAdmin', 'Gestão', 'Aqui você cadastra a aluna e escolhe os idiomas, a professora de cada um, o dia e o horário. As datas do mês se preenchem sozinhas.'],
    [null, 'Pagamentos', 'Dentro da Gestão. Soma sozinho as aulas que cada professora marcou e quanto você tem que pagar. Só você vê.'],
    ['#listaEbooks', 'Materiais', 'Os cadernos, os slides e o material extra dos 3 idiomas.'],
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
  const fim = () => { window.removeEventListener('resize', desenha); ov.remove(); try { localStorage.setItem('clack_tutorial_' + usuaria.uid, '1'); } catch (e) {} if (primeira) { if (acessoAnterior) acessoAnterior.primeiro = false; window.scrollTo(0, 0); if (perfil === 'aluna') casaAluna(); else $('frase').textContent = ehAdmin ? fraseDona(valem(aulasDoDia(iso(agora())))) : fraseProf(valem(aulasDoDia(iso(agora()))), pendentes()); } };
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
$('btnTutorial').onclick = () => { pastaAluna = []; if (ficha && !ehAdmin) desenharPastasAluna(); abrirTutorial(ehAdmin ? 'dona' : ficha ? 'aluna' : 'prof', false); };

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

// ---------- botão "Clack School" lá em cima: volta pra página inicial ----------
document.querySelectorAll('[data-home]').forEach((b) => {
  b.onclick = () => {
    if ($('slidesOverlay')) { $('slidesOverlay').hidden = true; document.body.style.overflow = ''; }
    pasta = [];
    pastaAluna = [];
    if (usuaria) abrirInicio();
  };
});
