/* Sincronização do Painel acadêmico · Polo 1740
   ------------------------------------------------
   Usa o mesmo projeto Firebase do sistema de leads (leads-unifecaf), com login por e-mail e senha.
   - Os dados do painel ficam em academico/estado (um documento só, como antes).
   - Na primeira vez, se academico/estado estiver vazio, os dados são copiados do banco antigo
     (projeto polo-1740, configurado em sync-config.js como FIREBASE_CONFIG_ANTIGO).
   - Os alunos matriculados vêm da coleção leads do sistema de leads (somente leitura aqui).
   Quem acessa: a administradora (ADMIN_EMAILS) e as pessoas com função Permanência na aba Equipe
   do sistema de leads (regras do Firestore).
*/
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Sync = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const CONFIG = (typeof window !== 'undefined' && window.FIREBASE_CONFIG) || null;
  const ANTIGO = (typeof window !== 'undefined' && window.FIREBASE_CONFIG_ANTIGO) || null;
  const ADMINS = (typeof window !== 'undefined' && window.ADMIN_EMAILS) || [];
  const FIREBASE_VERSION = '10.14.1';
  let docRef = null, auth = null, db = null, carregando = null, unsubs = [];
  let alunosCb = null, alunos = null, usuario = null;
  let equipeCb = null, equipe = null;
  /* Cópia pública só com os horários (publico/horarios), lida pelo painel dos alunos.
     Não leva alunos, equipe nem contatos — só curso, semestre, mês, disciplina, dia, datas, horário, professor e sala. */
  let ultimoPublico = '', ultimoMural = '', fontePublica = null;
  /* app.js informa de onde tirar o que vai pra cópia pública (aulas + Práticas EAD + mural). */
  function definirPublico(fn) { fontePublica = fn; }
  function publicar(rowsAvulsas) {
    if (!db) return;
    const fonte = fontePublica ? fontePublica() : { rows: rowsAvulsas, mural: null };
    const rows = fonte.rows;
    if (!Array.isArray(rows)) return;
    const pub = rows.map(function (r) { return { curso: r.curso || '', semestre: r.semestre || '', mes: r.mes || '', disciplina: r.disciplina || '', dia: r.dia || '', datas: r.datas || '', horario: r.horario || '', professor: r.professor || '', sala: r.sala || '', obs: r.obs || '' }; });
    const j = JSON.stringify(pub);
    if (j !== ultimoPublico) {
      ultimoPublico = j;
      const fer = (typeof window !== 'undefined' && window.Logic && window.Logic.FERIADOS) || {};
      db.collection('publico').doc('horarios').set({ rows: pub, feriados: fer, atualizadoEm: new Date().toISOString() }).catch(function () { ultimoPublico = ''; });
    }
    if (Array.isArray(fonte.mural)) {
      const jm = JSON.stringify(fonte.mural);
      if (jm !== ultimoMural) {
        ultimoMural = jm;
        db.collection('publico').doc('mural').set({ recados: fonte.mural, atualizadoEm: new Date().toISOString() }).catch(function () { ultimoMural = ''; });
      }
    }
  }

  function configured() { return !!CONFIG; }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      const s = document.createElement('script');
      s.src = src; s.onload = function () { resolve(); }; s.onerror = function () { reject(new Error('Falha ao carregar ' + src)); };
      document.head.appendChild(s);
    });
  }
  function garantirFirebase() {
    if (carregando) return carregando;
    const base = 'https://www.gstatic.com/firebasejs/' + FIREBASE_VERSION + '/';
    carregando = Promise.resolve()
      .then(function () { return (typeof firebase === 'undefined') ? loadScript(base + 'firebase-app-compat.js') : null; })
      .then(function () { return !firebase.auth ? loadScript(base + 'firebase-auth-compat.js') : null; })
      .then(function () { return !firebase.firestore ? loadScript(base + 'firebase-firestore-compat.js') : null; });
    return carregando;
  }

  /* ---------- Tela de login ---------- */
  function telaLogin() {
    let el = document.getElementById('login-painel');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'login-painel';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'login-titulo');
    el.innerHTML =
      '<style>#login-painel{position:fixed;inset:0;z-index:50;background:var(--rail,#0a4b3e);display:grid;place-items:center;padding:1rem;overflow:auto}' +
      '#login-painel form{background:var(--card,#fff);color:var(--ink,#13242b);border-radius:12px;padding:1.4rem;width:100%;max-width:380px;display:flex;flex-direction:column;gap:.8rem;box-shadow:0 10px 40px rgba(0,0,0,.25)}' +
      '#login-painel h1{font:800 1.4rem/1.1 var(--font-display,system-ui);margin:0}' +
      '#login-painel p{margin:0;font-size:.9rem;color:var(--ink-2,#4b5b61)}' +
      '#login-painel label{display:flex;flex-direction:column;gap:.3rem;font-size:.82rem;font-weight:600}' +
      '#login-painel input{font:inherit;padding:.6rem .7rem;border:1px solid var(--line,#d5ddda);border-radius:8px}' +
      '#login-painel .lp-row{display:flex;flex-wrap:wrap;gap:.5rem}' +
      '#login-painel button{font:inherit;font-weight:600;padding:.55rem .9rem;border-radius:8px;border:1px solid var(--line,#d5ddda);background:var(--card,#fff);cursor:pointer;color:inherit}' +
      '#login-painel button.pri{background:var(--brand,#0b7a63);color:#fff;border-color:var(--brand,#0b7a63)}' +
      '#login-painel .lp-msg{min-height:1.2em;font-size:.85rem;color:var(--erro,#b42318)}#login-painel[hidden],#login-painel [hidden]{display:none!important}</style>' +
      '<form id="lp-form" novalidate>' +
      '<h1 id="login-titulo">Painel acadêmico · Polo 1740</h1>' +
      '<p id="lp-sub">Entre com o e-mail e a senha que a Isabella criou para você.</p>' +
      '<label>E-mail<input type="email" id="lp-email" autocomplete="username" required></label>' +
      '<label>Senha<input type="password" id="lp-senha" autocomplete="current-password" required minlength="6"></label>' +
      '<div class="lp-row"><button type="submit" class="pri" id="lp-btn">Entrar</button><button type="button" id="lp-reset">Esqueci minha senha</button></div>' +
      '<div class="lp-msg" id="lp-msg" aria-live="polite"></div>' +
      '</form>';
    document.body.appendChild(el);
    const msg = function (t) { document.getElementById('lp-msg').textContent = t || ''; };
    document.getElementById('lp-reset').addEventListener('click', function () {
      const em = document.getElementById('lp-email').value.trim();
      if (!em) { msg('Digite seu e-mail acima e clique de novo.'); return; }
      auth.sendPasswordResetEmail(em).then(function () { msg('Se esse e-mail estiver cadastrado, chega um link para criar nova senha.'); }, function () { msg('Não foi possível enviar. Confira o e-mail.'); });
    });
    document.getElementById('lp-form').addEventListener('submit', function (e) {
      e.preventDefault();
      const em = document.getElementById('lp-email').value.trim(), se = document.getElementById('lp-senha').value;
      msg('Entrando…');
      auth.signInWithEmailAndPassword(em, se).then(function () { msg(''); }, function (err) {
        msg(['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email'].indexOf(err.code) >= 0 ? 'E-mail ou senha incorretos.' : err.code === 'auth/too-many-requests' ? 'Muitas tentativas. Espere alguns minutos.' : 'Não foi possível entrar. Verifique a internet.');
      });
    });
    return el;
  }
  function semAcesso() {
    const el = telaLogin(); el.hidden = false;
    document.getElementById('lp-form').innerHTML = '<h1 id="login-titulo">Acesso não liberado</h1><p>O e-mail <b>' + (usuario && usuario.email || '') + '</b> ainda não tem acesso ao painel acadêmico. Peça para a Isabella incluir você na aba <b>Equipe</b> do sistema de leads com a função <b>Permanência</b>, depois recarregue esta página.</p><div class="lp-row"><button type="button" class="pri" id="lp-sair">Sair</button></div>';
    document.getElementById('lp-sair').addEventListener('click', function () { auth.signOut().then(function () { location.reload(); }); });
  }

  /* ---------- Cópia única do banco antigo ---------- */
  function copiarDoAntigo() {
    if (!ANTIGO) return Promise.resolve(null);
    let app;
    try { app = firebase.app('antigo'); } catch (e) { app = firebase.initializeApp(ANTIGO, 'antigo'); }
    return app.firestore().collection('polo1740').doc('estado').get().then(function (s) { return s.exists ? s.data() : null; }, function () { return null; });
  }

  /**
   * onRemoto(dados): chamado quando o documento compartilhado muda.
   * onStatus(status): 'sem-config' | 'login' | 'conectando' | 'sincronizado' | 'erro' | 'sem-acesso'.
   * estadoAtual(): estado local, usado para semear o banco se ele estiver vazio e não houver banco antigo.
   */
  function init(onRemoto, onStatus, estadoAtual) {
    if (!CONFIG) { onStatus && onStatus('sem-config'); return; }
    onStatus && onStatus('conectando');
    garantirFirebase().then(function () {
      if (!firebase.apps.some(function (a) { return a.name === '[DEFAULT]'; })) firebase.initializeApp(CONFIG);
      auth = firebase.auth(); db = firebase.firestore();
      auth.onAuthStateChanged(function (u) {
        unsubs.forEach(function (f) { f(); }); unsubs = []; usuario = u;
        if (!u) { docRef = null; telaLogin().hidden = false; onStatus && onStatus('login'); return; }
        const tl = document.getElementById('login-painel'); if (tl) tl.hidden = true;
        onStatus && onStatus('conectando');
        docRef = db.collection('academico').doc('estado');
        let primeira = true;
        unsubs.push(docRef.onSnapshot(function (snap) {
          onStatus && onStatus('sincronizado');
          if (snap.exists) { const dd = snap.data() || {}; onRemoto(dd); publicar(dd.rows); }
          else if (primeira) {
            copiarDoAntigo().then(function (antigo) {
              const base = antigo || (estadoAtual ? estadoAtual() : {});
              return docRef.set(Object.assign({}, base, { atualizadoEm: new Date().toISOString(), migradoDe: antigo ? 'polo-1740' : 'navegador' }));
            }).catch(function () { /* tenta de novo no próximo acesso */ });
          }
          primeira = false;
        }, function (err) {
          if (err && err.code === 'permission-denied') { onStatus && onStatus('sem-acesso'); semAcesso(); }
          else onStatus && onStatus('erro');
        }));
        unsubs.push(db.collection('leads').where('etapa', '==', 'matriculado').onSnapshot(function (s) {
          alunos = s.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
          alunosCb && alunosCb(alunos);
        }, function () { alunos = alunos || []; alunosCb && alunosCb(alunos); }));
        /* Equipe (vendedoras + Permanência): o mesmo documento config/equipe usado pelo sistema de
           leads. Só a administradora consegue gravar nele (regra do Firestore), mas qualquer pessoa
           com acesso ao painel consegue ler, pra sabermos nomes/e-mails de quem está ativo. */
        unsubs.push(db.collection('config').doc('equipe').onSnapshot(function (s) {
          equipe = (s.exists && Array.isArray(s.data().membros)) ? s.data().membros : [];
          equipeCb && equipeCb(equipe);
        }, function () { equipe = equipe || []; equipeCb && equipeCb(equipe); }));
      });
    }).catch(function () { onStatus && onStatus('erro'); });
  }

  function push(parcial) {
    if (!CONFIG || !docRef) return Promise.resolve(false);
    const corpo = Object.assign({}, parcial, { atualizadoEm: new Date().toISOString() });
    if (parcial && (parcial.rows || parcial.pratItens || parcial.prat || parcial.mural)) publicar(parcial.rows);
    return docRef.set(corpo, { merge: true }).then(function () { return true; }, function () { return false; });
  }
  /* Grava só as aulas que mudaram, lendo o calendário atual do banco dentro de uma transação. */
  function mudarRows(dif) {
    if (!CONFIG || !docRef || !db) return Promise.resolve(false);
    const ref = docRef, copia = function (x) { return JSON.parse(JSON.stringify(x)); };
    return db.runTransaction(function (t) {
      return t.get(ref).then(function (snap) {
        const mapa = {}, fora = {}, vistas = {};
        dif.mudadas.concat(dif.novas).forEach(function (r) { mapa[r.id] = copia(r); });
        dif.excluidas.forEach(function (id) { fora[id] = 1; });
        const rows = ((snap.exists && snap.data().rows) || []).filter(function (r) { return !fora[r.id]; }).map(function (r) { vistas[r.id] = 1; return mapa[r.id] || r; });
        dif.novas.forEach(function (r) { if (!vistas[r.id]) rows.push(mapa[r.id]); });
        t.set(ref, { rows: rows, atualizadoEm: new Date().toISOString() }, { merge: true });
      });
    }).then(function () { return true; }, function () { return false; });
  }
  function onAlunos(cb) { alunosCb = cb; if (alunos) cb(alunos); }
  function email() { return usuario && usuario.email || ''; }
  function sair() { if (auth) auth.signOut().then(function () { location.reload(); }); }

  function onEquipe(cb) { equipeCb = cb; if (equipe) cb(equipe); }
  /* Só a administradora (mesmo e-mail da regra do Firestore, em sync-config.js) consegue gravar
     a equipe — usado só para decidir se mostra o formulário de adicionar/desativar no painel. */
  function souAdmin() {
    const em = email().toLowerCase();
    if (!em) return false;
    return ADMINS.map(function (x) { return String(x).toLowerCase(); }).indexOf(em) >= 0;
  }
  /* Grava o documento config/equipe inteiro — é o mesmo documento que o sistema de leads usa, e a
     gravação lá também é sempre do array completo (nunca parcial), senão perderíamos quem já
     estava cadastrado. Reproduz exatamente a mesma derivação de campos (nomes/emails/
     emailsAcademico/nomePorEmail) que o sistema de leads faz, pra tudo continuar compatível. */
  function salvarEquipe(membros) {
    if (!CONFIG || !db) return Promise.resolve(false);
    const ativos = membros.filter(function (x) { return x.ativa !== false; });
    const corpo = {
      membros: membros,
      nomes: ativos.filter(function (x) { return x.papel !== 'permanencia'; }).map(function (x) { return x.nome; }),
      emails: ativos.map(function (x) { return String(x.email || '').toLowerCase(); }).filter(Boolean),
      emailsAcademico: ativos.filter(function (x) { return x.papel === 'permanencia'; }).map(function (x) { return String(x.email || '').toLowerCase(); }).filter(Boolean),
      nomePorEmail: ativos.filter(function (x) { return x.email; }).reduce(function (acc, x) { acc[String(x.email).toLowerCase()] = x.nome; return acc; }, {})
    };
    return db.collection('config').doc('equipe').set(corpo).then(function () { return true; }, function () { return false; });
  }

  /* A administradora cria o acesso de alguém: usa um app Firebase secundário para não derrubar a própria sessão. */
  function criarAcesso(email, senha) {
    if (!CONFIG) return Promise.resolve({ ok: false, erro: 'sem-config' });
    return garantirFirebase().then(function () {
      let secApp;
      try { secApp = firebase.app('criarConta'); } catch (e) { secApp = firebase.initializeApp(CONFIG, 'criarConta'); }
      const secAuth = secApp.auth();
      return secAuth.createUserWithEmailAndPassword(email, senha).then(function () {
        return secAuth.signOut().catch(function () {}).then(function () { return secApp.delete(); }).then(function () { return { ok: true }; });
      }, function (err) {
        return secApp.delete().catch(function () {}).then(function () { return { ok: false, erro: err && err.code }; });
      });
    }, function () { return { ok: false, erro: 'falha-carregar' }; });
  }

  return { configured: configured, definirPublico: definirPublico, criarAcesso: criarAcesso, init: init, push: push, mudarRows: mudarRows, onAlunos: onAlunos, email: email, sair: sair, onEquipe: onEquipe, salvarEquipe: salvarEquipe, souAdmin: souAdmin };
});
