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
      '<span class="capinha" style="background:' + e.capa + ';color:' + ((IDIOMAS.find((I) => I.id === e.idioma) || {}).tinta || '#F8F3E8') + '">' + e.capaTexto + '</span>' +
      '<span style="flex:1"><small>' + e.rotulo + '</small><b>' + e.titulo + '</b>' +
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
  const idiomas = Array.from(document.querySelectorAll('input[name=addIdi]:checked')).map((x) => x.value);
  if (!nome || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    aviso($('msgAdd'), 'Preenche o nome e um e-mail válido.');
    return;
  }
  if (!idiomas.length) { aviso($('msgAdd'), 'Marca pelo menos um idioma.'); return; }
  try {
    await setDoc(doc(db, 'alunas', email), { nome, professora, jw, idiomas, idioma: idiomas[0], criadoEm: serverTimestamp() }, { merge: true });
    aviso($('msgAdd'), nome + ' foi liberada! Ela já pode entrar no app com ' + email + '.', 'ok');
    $('addNome').value = ''; $('addEmail').value = ''; $('addProf').value = ''; $('addJW').checked = false;
    document.querySelectorAll('input[name=addIdi]').forEach((x) => { x.checked = x.value === 'ingles'; });
    listarAlunas();
  } catch (e) {
    aviso($('msgAdd'), 'Não deu pra liberar. Confere se você entrou com ' + ADMIN + '.');
  }
};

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
    el.innerHTML = '<div class="linha1"><div><b>' + esc(p.nome || p.email) + '</b><small>' + esc(p.email) + '</small>' +
      '<span class="chip idi">' + (p.idioma ? 'ensina ' + nomeIdioma(p.idioma) : 'idioma não escolhido') + '</span></div></div>' +
      '<div class="acoes"><select class="mini" data-pidi aria-label="Idioma que ensina"><option value="">trocar idioma…</option>' +
      IDIOMAS.map((I) => '<option value="' + I.id + '">' + I.nome + '</option>').join('') + '</select>' +
      '<button type="button" class="mini perigo">Tirar acesso</button></div>';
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
    const chipJW = idiomasDe(a).map((i) => '<span class="chip idi">' + nomeIdioma(i) + '</span>').join('') + (a.jw ? '<span class="chip jw">JW</span>' : '');
    el.innerHTML =
      '<div class="linha1"><div><b>' + esc(a.nome || a.email) + '</b><small>' + esc(a.email) + ' · ' + dataBR(a.ultimoAcesso) + '</small>' + prof + chipJW + '</div></div>' +
      '<div class="acoes"><button type="button" class="mini" data-ver>Ver respostas</button>' +
      (painel === 'admin' ? '<select class="mini" data-prof aria-label="Professora"></select>' + IDIOMAS.map((I) => '<button type="button" class="mini' + (idiomasDe(a).includes(I.id) ? ' on' : '') + '" data-tidi="' + I.id + '" aria-pressed="' + idiomasDe(a).includes(I.id) + '">' + (idiomasDe(a).includes(I.id) ? '✓ ' : '+ ') + I.nome + '</button>').join('') + '<button type="button" class="mini" data-jw>' + (a.jw ? 'Mudar pra versão normal' : 'Mudar pra versão JW') + '</button><button type="button" class="mini perigo" data-tirar>Tirar acesso</button>' : '') +
      '</div><div class="respostas" hidden></div>';
    const resp = el.querySelector('.respostas');
    el.querySelector('[data-ver]').onclick = async () => {
      if (!resp.hidden) { resp.hidden = true; return; }
      resp.hidden = false;
      if (!a.uid) { resp.innerHTML = '<p>Ela ainda não entrou no app.</p>'; return; }
      resp.innerHTML = '<p>Carregando…</p>';
      try {
        let html = '';
        const soMeu = painel === 'prof' && fichaProf && fichaProf.idioma;
        for (const id of cadernosDa(a).filter((k) => !soMeu || EBOOKS[k].idioma === fichaProf.idioma)) {
          let campos = {};
          try {
            const s = await getDoc(doc(db, 'usuarias', a.uid, 'ebooks', id));
            campos = (s.exists() && s.data().campos) || {};
          } catch (e) { /* ainda sem respostas */ }
          html += relatorio(id, campos);
        }
        resp.innerHTML = html || '<p>Ainda não tem caderno pra esse idioma.</p>';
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
      el.querySelectorAll('[data-tidi]').forEach((b) => {
        b.onclick = async () => {
          const atual = idiomasDe(a);
          const novos = atual.includes(b.dataset.tidi) ? atual.filter((x) => x !== b.dataset.tidi) : atual.concat(b.dataset.tidi);
          if (!novos.length) { b.textContent = 'Precisa de 1 idioma'; return; }
          const ordem = IDIOMAS.map((I) => I.id).filter((x) => novos.includes(x));
          try { await updateDoc(doc(db, 'alunas', a.email), { idiomas: ordem, idioma: ordem[0] }); listarAlunas(); } catch (e) {}
        };
      });
      el.querySelector('[data-jw]').onclick = async () => {
        const novo = !a.jw;
        try { await updateDoc(doc(db, 'alunas', a.email), { jw: novo }); listarAlunas(); }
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
    if (usuaria) abrirInicio();
  };
});
