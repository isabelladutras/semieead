/* Painel Semipresencial · Polo 1740 — interface */
(function () {
  'use strict';
  const L = window.Logic, esc = L.esc;
  const DATA = window.CALENDARIO_DATA || { rows: [], atualizado: '' };
  const $ = function (s, el) { return (el || document).querySelector(s); };
  const $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  /* ---------- Armazenamento local (por navegador) + sincronização opcional entre navegadores ---------- */
  const Sync = window.Sync || { configured: function () { return false; }, init: function () {}, push: function () { return Promise.resolve(false); } };
  const CHAVES_SYNC = ['rows', 'contatos', 'pend', 'prat', 'status', 'tarefas', 'cfg', 'aulaChk', 'matriculas', 'turmaCfg', 'log', 'pratItens', 'ignorados', 'ocorrencias', 'estoque', 'afazeres', 'provas', 'materiaisChk', 'mural'];
  const LS = {
    get: function (k, def) { try { const v = localStorage.getItem('sp1740.' + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
    set: function (k, v) {
      try { localStorage.setItem('sp1740.' + k, JSON.stringify(v)); } catch (e) { /* ignora */ }
      if (CHAVES_SYNC.indexOf(k) >= 0 && Sync.configured()) { const p = {}; p[k] = v; Sync.push(p); }
      return true;
    },
    setLocal: function (k, v) { try { localStorage.setItem('sp1740.' + k, JSON.stringify(v)); } catch (e) { /* ignora */ } },
    del: function (k) { try { localStorage.removeItem('sp1740.' + k); } catch (e) { /* ignora */ } }
  };
  const params = new URLSearchParams(location.search);
  const HOJE = /^\d{4}-\d{2}-\d{2}$/.test(params.get('hoje') || '') ? params.get('hoje') : L.iso(new Date());
  const YM_HOJE = HOJE.slice(0, 7);

  const baseRows = function () { return DATA.rows.map(function (r, i) { return Object.assign({ id: 'a' + (i + 1) }, r); }); };
  const basePratItens = function () { return ((DATA.praticas && DATA.praticas.itens) || []).map(function (p) { return Object.assign({}, p); }); };
  const PUBLICO = !!DATA.publico;
  const S = {
    rows: LS.get('rows', null) || baseRows(),
    contatos: LS.get('contatos', null) || Object.assign({}, DATA.contatos || {}),
    pend: LS.get('pend', null) || (DATA.pendencias || []).map(function (p) { return Object.assign({ feito: false }, p); }),
    prat: LS.get('prat', {}),
    status: LS.get('status', {}),
    tarefas: LS.get('tarefas', {}),
    cfg: Object.assign({ assinatura: 'Coordenação Acadêmica — Polo 1740' }, LS.get('cfg', {})),
    aulaChk: LS.get('aulaChk', {}),
    matriculas: LS.get('matriculas', null),
    turmaCfg: LS.get('turmaCfg', {}),
    log: LS.get('log', []),
    pratItens: LS.get('pratItens', null) || basePratItens(),
    ignorados: LS.get('ignorados', {}),
    ocorrencias: LS.get('ocorrencias', null) || (DATA.ocorrencias || []).map(function (o) { return Object.assign({}, o); }),
    estoque: LS.get('estoque', null) || (DATA.estoque || []).map(function (e) { return Object.assign({}, e); }),
    afazeres: LS.get('afazeres', null) || (DATA.afazeres || []).map(function (t) { return Object.assign({}, t); }),
    provas: LS.get('provas', []),
    materiaisChk: LS.get('materiaisChk', {}),
    mural: LS.get('mural', [])
  };
  const V = {
    alunos: null, aCurso: '', aCoorte: '', aRisco: false, aBusca: '', view: 'semana', semana: L.mondayOf(HOJE), mes: YM_HOJE, mesRot: YM_HOJE, fCurso: '', fProf: '', passado: false, pratPassado: false, verIgnorados: false, ocorAba: 'abertas', tarefaAba: 'hoje', tarefaView: 'lista', tarefaMes: YM_HOJE, equipe: [], equipeSaindo: '', equipeSenhaPara: '', equipeSenhaMsg: '', msgs: [], msgTel: '', syncStatus: 'sem-config', provaVerData: '', provaPassadas: false,
    matSub: 'check', matCurso: (window.MATERIAIS_CATALOGO && MATERIAIS_CATALOGO.cursos[0] && MATERIAIS_CATALOGO.cursos[0].slug) || '', matFase: null, matDisc: '',
    matOrcCurso: (window.MATERIAIS_ORCAMENTO && MATERIAIS_ORCAMENTO.cursos[0] && MATERIAIS_ORCAMENTO.cursos[0].slug) || ''
  };
  const D = {};

  const PROF_CORES = { Marcelo: '#2454c5', Marcos: '#c2410c', Michele: '#b0245a', Olavo: '#6b3fc4', Rafael: '#0e7490', Vitor: '#4d7c0f', 'Fabrício': '#7a6f5b' };
  const corProf = function (p) { return p ? (PROF_CORES[p] || '#5b6b73') : '#9aa5ab'; };
  const plural = function (n, s, p) { return n + ' ' + (n === 1 ? s : p); };
  const cap = function (t) { return String(t).charAt(0).toUpperCase() + String(t).slice(1); };

  /* ---------- Dados derivados ---------- */
  function recalc() {
    D.aulas = L.fromRows(S.rows);
    D.porId = {}; D.aulas.forEach(function (a) { D.porId[a.id] = a; });
    D.eventos = L.eventos(D.aulas);
    D.grupos = L.agrupar(D.eventos);
    D.grupoPorKey = {}; D.grupos.forEach(function (g) { D.grupoPorKey[g.key] = g; });
    D.issues = L.auditar(D.aulas);
    D.sevAula = {};
    D.issues.forEach(function (i) { i.aulaIds.forEach(function (id) { D.sevAula[id] = (D.sevAula[id] === 'erro' || i.sev === 'erro') ? 'erro' : 'atencao'; }); });
    const nomes = {}; D.aulas.forEach(function (a) { if (a.prof) nomes[a.prof] = 1; });
    Object.keys(S.contatos).forEach(function (n) { if (PROF_CORES[n]) nomes[n] = 1; });
    D.profs = Object.keys(nomes).sort(function (a, b) { return a.localeCompare(b, 'pt-BR'); });
    D.cursos = Array.from(new Set(D.aulas.map(function (a) { return a.curso; }))).sort(function (a, b) { return a.localeCompare(b, 'pt-BR'); });
    gerarTarefasMaterial();
  }
  const sevGrupo = function (g) { let s = ''; g.aulaIds.forEach(function (id) { if (D.sevAula[id] === 'erro') s = 'erro'; else if (D.sevAula[id] && !s) s = 'atencao'; }); return s; };
  const issuesFuturas = function (sev) { return D.issues.filter(function (i) { return i.fim >= HOJE && (!sev || i.sev === sev) && !S.ignorados[sigIssue(i)]; }); };
  /* Salva só as aulas que mudaram, em cima do que está no banco agora. Antes o calendário inteiro era
     regravado a cada edição, e uma tela desatualizada podia trazer de volta aulas já excluídas. */
  let rowsBanco = null;
  function guardarRowsBanco(rows) { rowsBanco = Array.isArray(rows) ? rows.map(function (r) { return { id: r.id, j: JSON.stringify(r) }; }) : null; }
  function idsUnicos(lista) { const v = {}; return lista.every(function (r) { if (!r.id || v[r.id]) return false; v[r.id] = 1; return true; }); }
  function persistir() {
    if (Sync.configured() && Sync.mudarRows && rowsBanco && idsUnicos(rowsBanco) && idsUnicos(S.rows)) {
      const antes = {}, agora = {}, novas = [], mudadas = [];
      rowsBanco.forEach(function (r) { antes[r.id] = r.j; });
      S.rows.forEach(function (r) { agora[r.id] = 1; if (antes[r.id] === undefined) novas.push(r); else if (antes[r.id] !== JSON.stringify(r)) mudadas.push(r); });
      const excluidas = rowsBanco.filter(function (r) { return !agora[r.id]; }).map(function (r) { return r.id; });
      LS.setLocal('rows', S.rows);
      Sync.mudarRows({ novas: novas, mudadas: mudadas, excluidas: excluidas }).then(function (ok) { if (!ok) toast('Não consegui salvar. Confira a internet e tente de novo.'); });
    } else LS.set('rows', S.rows);
    LS.set('rowsBase', DATA.atualizado || ''); recalc();
  }

  /* ---------- Aulas repetidas ----------
     Repetida = mesmo curso, fase, mês e disciplina em mais de uma linha. Só são "certas" (podem sair num
     clique) as linhas sem professor quando a outra tem professor, ou as linhas idênticas. O resto a pessoa decide. */
  function chaveAula(a, semDisc) { return [L.norm(a.curso), a.fase, (a.datas[0] || '').slice(0, 4), a.mes || L.norm(a.mesTxt), semDisc ? '' : L.norm(a.disc)].join('|'); }
  function aConfirmar(a) { return /a confirmar/i.test(a.disc); }
  function acharRepetidas() {
    const porChave = {}, porMes = {}, certas = [], decidir = [];
    D.aulas.forEach(function (a) {
      if (!a.datas.length) return;
      (porChave[chaveAula(a)] = porChave[chaveAula(a)] || []).push(a);
      (porMes[chaveAula(a, true)] = porMes[chaveAula(a, true)] || []).push(a);
    });
    const igual = function (x, y) { return x.datas.join() === y.datas.join() && x.ini === y.ini && x.fim === y.fim && x.prof === y.prof; };
    Object.keys(porChave).forEach(function (k) {
      const g = porChave[k]; if (g.length < 2) return;
      const comProf = g.filter(function (a) { return a.prof; });
      let resto = comProf.length ? comProf : g;
      if (comProf.length) g.forEach(function (a) { if (!a.prof) certas.push({ sai: a, fica: comProf[0] }); });
      const unicas = [];
      resto.slice().sort(function (x, y) { return (y.obs ? 2 : 0) + (y.sala ? 1 : 0) - (x.obs ? 2 : 0) - (x.sala ? 1 : 0); }).forEach(function (a) {
        const par = unicas.find(function (u) { return igual(u, a) && (!a.obs || a.obs === u.obs); });
        if (par) certas.push({ sai: a, fica: par }); else unicas.push(a);
      });
      if (unicas.length > 1) decidir.push(unicas);
    });
    const saindo = new Set(certas.map(function (c) { return c.sai; }));
    Object.keys(porMes).forEach(function (k) {
      const g = porMes[k].filter(function (a) { return !saindo.has(a); });
      if (g.length > 1 && g.some(aConfirmar) && !g.every(aConfirmar)) decidir.push(g);
    });
    return { certas: certas, decidir: decidir };
  }
  function linhaAula(a) { return esc(a.cursoCurto) + ' · Fase ' + a.fase + ' · ' + esc(a.disc) + ' · ' + esc(Array.from(new Set(a.datas)).map(L.fmtCurta).join(' e ')) + ' · ' + esc(a.prof || 'sem professor'); }
  function blocoRepetidas() {
    const R = acharRepetidas(); if (!R.certas.length && !R.decidir.length) return '';
    return '<section class="bloco"><h2>Aulas repetidas</h2>' +
      (R.certas.length ? '<p>' + plural(R.certas.length, 'linha repetida pode sair', 'linhas repetidas podem sair') + '. Fica sempre a que tem professor; se forem iguais, fica uma.</p><details><summary>Ver o que sai</summary><ul>' +
        R.certas.map(function (c) { return '<li>' + linhaAula(c.sai) + '<br><small class="muted">Fica: ' + linhaAula(c.fica) + '</small></li>'; }).join('') + '</ul></details>' +
        '<div class="acoes"><button type="button" class="btn primario" data-act="limpar-repetidas">Limpar ' + plural(R.certas.length, 'repetida', 'repetidas') + '</button></div>' : '') +
      (R.decidir.length ? '<h3>Para você decidir</h3>' + R.decidir.map(function (g) {
        return '<ul>' + g.map(function (a) { return '<li>' + linhaAula(a) + ' <button type="button" class="linkbtn" data-act="excluir-repetida" data-id="' + esc(a.id) + '">Excluir esta</button></li>'; }).join('') + '</ul>';
      }).join('') : '') + '</section>';
  }

  /* ---------- Registro de quem mudou o quê ---------- */
  function autorAtual() {
    // Quando o painel está sincronizado, cada pessoa entra com o próprio e-mail (login da equipe) —
    // é esse e-mail que identifica quem fez a alteração, não um nome digitado manualmente.
    if (Sync.configured()) { const em = Sync.email && Sync.email(); if (em) return em; }
    if (!S.cfg.autor) {
      const n = (typeof prompt === 'function') ? prompt('Como você se chama? (aparece no registro de alterações do painel)') : '';
      if (n && n.trim()) { S.cfg.autor = n.trim(); LS.set('cfg', S.cfg); }
    }
    return S.cfg.autor || 'Alguém';
  }
  function registrar(acao, detalhe) {
    S.log = S.log || [];
    S.log.unshift({ ts: new Date().toISOString(), autor: autorAtual(), acao: acao, detalhe: detalhe || '' });
    if (S.log.length > 200) S.log.length = 200;
    LS.set('log', S.log);
  }
  function relTempo(iso) {
    const d = new Date(iso), min = Math.round((Date.now() - d.getTime()) / 60000);
    if (min < 1) return 'agora';
    if (min < 60) return 'há ' + min + ' min';
    const h = Math.round(min / 60);
    if (h < 24) return 'há ' + h + 'h';
    const dias = Math.round(h / 24);
    if (dias === 1) return 'ontem';
    if (dias < 7) return 'há ' + dias + ' dias';
    return L.fmtCurta(L.iso(d));
  }

  /* ---------- Utilidades de interface ---------- */
  const ICON = {
    semana: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>',
    calendario: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 13h2M12 13h2M16 13h2M8 17h2M12 17h2"/>',
    professores: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-3.5 3-5.5 6.5-5.5s6 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c2 .6 3.3 2.3 3.5 5.2"/>',
    conferencia: '<path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17v.5"/>',
    rotina: '<path d="M4 6h16M4 12h10M4 18h7"/><path d="m16 15 2 2 4-4"/>',
    praticas: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 18l-5-9V3"/><path d="M7.5 14h9"/>',
    guia: '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5V4.5"/>',
    dados: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    buscar: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    permanencia: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="m9 12 2 2 4-4"/>',
    linksUteis: '<path d="M10 14a4 4 0 0 0 5.7 0l2.6-2.6a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0L5.7 12.6a4 4 0 0 0 5.7 5.7l1-1"/>',
    ocorrencias: '<path d="M12 9v4M12 16.5v.01"/><path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
    mural: '<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M7 9h10M7 13h6"/><path d="m9 18-2 3M15 18l2 3"/>',
    estoque: '<path d="M3 7l9-4 9 4-9 4-9-4Z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/>',
    provas: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/><path d="m9 15 2 2 4-4"/>',
    afazeres: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/><path d="m8 15 2.5 2.5L16 12"/>',
    materiais: '<path d="M3 7l9-4 9 4-9 4-9-4Z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/><path d="m7 9.5 5-2.2 5 2.2"/>',
    onde: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    alunos: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>',
    leads: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    sair: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>'
  };
  const VIEWS = [
    { id: 'semana', nome: 'Semana' }, { id: 'calendario', nome: 'Calendário' }, { id: 'professores', nome: 'Professores' }, { id: 'provas', nome: 'Provas' },
    { id: 'alunos', nome: 'Alunos' },
    { id: 'conferencia', nome: 'Conferência' }, { id: 'rotina', nome: 'Rotina do mês' }, { id: 'praticas', nome: 'Práticas EAD' },
    { id: 'ocorrencias', nome: 'Ocorrências' }, { id: 'estoque', nome: 'Estoque' }, { id: 'afazeres', nome: 'Tarefas' }, { id: 'materiais', nome: 'Materiais' }, { id: 'mural', nome: 'Mural de recados' }, { id: 'onde', nome: 'Onde está' },
    { id: 'buscar', nome: 'Buscar' }, { id: 'guia', nome: 'Guia rápido' }, { id: 'dados', nome: 'Dados' }
  ];
  // Links externos fixos do dia a dia da coordenação (abrem em outra aba; não fazem parte da navegação por hash).
  const EXT_LINKS = [
    { id: 'permanencia', nome: 'Permanência', url: L.LINKS.permanencia },
    { id: 'linksUteis', nome: 'Links úteis', url: L.LINKS.linksUteis },
    { id: 'leads', nome: 'Sistema de leads', url: window.LINK_SISTEMA_LEADS || 'https://isabelladutras.github.io/leadsunifecaf/' }
  ];
  function svg(id) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[id] + '</svg>'; }

  let toastT;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 3200); }
  function baixar(nome, conteudo, mime) {
    const direto = function () {
      const blob = new Blob([conteudo], { type: mime || 'text/plain;charset=utf-8' }); const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    };
    if (window.claude && typeof window.claude.use === 'function') {
      window.claude.use('downloads').then(function (dl) {
        if (!dl) { direto(); return; }
        return dl.save({ filename: nome, data: conteudo }).then(function () { toast('Arquivo salvo'); }, function (e) {
          if (e && e.code === 'declined') return;
          if (e && e.code === 'rejected_extension') { toast('Este tipo de arquivo só baixa na versão publicada no GitHub.'); return; }
          toast('Não consegui baixar o arquivo.');
        });
      }, direto);
      return;
    }
    direto();
  }
  function copiar(texto) {
    const fallback = function () { const t = document.createElement('textarea'); t.value = texto; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); toast('Copiado'); } catch (e) { toast('Não consegui copiar. Selecione e copie manualmente.'); } t.remove(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(function () { toast('Copiado'); }, fallback); else fallback();
  }
  function abrirDlg(html) { const d = $('#dlg'); d.innerHTML = html; if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); } }
  function fecharDlg() { const d = $('#dlg'); if (d.open) { if (d.close) d.close(); else d.removeAttribute('open'); } }
  const nomeMes = function (ym) { const p = ym.split('-'); return L.MESES[Number(p[1]) - 1] + ' de ' + p[0]; };
  // Se por acaso subir um app.js mais novo que o logic.js (upload parcial no GitHub), evita que
  // o calendário/semana quebrem por causa de uma função nova que o logic.js antigo ainda não tem.
  const juntarCursos = function (lista) { return typeof L.juntarNatural === 'function' ? L.juntarNatural(lista) : (lista || []).join(', '); };
  const somaMes = function (ym, n) { const p = ym.split('-').map(Number); const d = new Date(p[0], p[1] - 1 + n, 1); return d.getFullYear() + '-' + L.pad(d.getMonth() + 1); };
  const tel = function (nome) { return S.contatos[nome] || ''; };

  function imprimirListaProf(prof, ym) {
    const evs = D.eventos.filter(function (e) {
      return e.iso.slice(0, 7) === ym && (prof === '__sem' ? !e.prof : e.prof === prof);
    }).slice().sort(function (a, b) { return a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : ((a.ini || 0) - (b.ini || 0)); });
    const titulo = 'Calendário de ' + nomeMes(ym) + (prof && prof !== '__sem' ? ' — ' + prof : ' — sem professor');
    const linhas = evs.map(function (e) {
      return '<tr><td>' + esc(L.DIAS_CURTO[L.weekday(e.iso)]) + ' ' + esc(L.fmtCurta(e.iso)) + '</td>' +
        '<td>' + esc(L.faixa(e.ini, e.fim)) + '</td>' +
        '<td>' + esc(e.disc) + '</td>' +
        '<td>' + esc(e.cursoCurto || e.curso || '') + '</td>' +
        '<td>' + esc(e.sala || '') + '</td></tr>';
    }).join('');
    const corpo = evs.length
      ? '<table class="lista-impressao"><thead><tr><th>Data</th><th>Horário</th><th>Disciplina</th><th>Curso</th><th>Sala</th></tr></thead><tbody>' + linhas + '</tbody></table>'
      : '<p>Nenhuma aula neste mês.</p>';
    let cont = document.getElementById('impressao-prof');
    if (!cont) { cont = document.createElement('div'); cont.id = 'impressao-prof'; document.body.appendChild(cont); }
    cont.innerHTML = '<h1>' + esc(titulo) + '</h1>' + corpo;
    const nomeArq = 'Calendario ' + nomeMes(ym) + (prof && prof !== '__sem' ? ' - ' + prof : ' - sem professor');
    const antigo = document.title; document.title = nomeArq;
    document.body.classList.add('imprimindo-lista');
    toast('Escolha "Salvar como PDF" na janela de impressão');
    setTimeout(function () {
      window.print();
      document.title = antigo;
      document.body.classList.remove('imprimindo-lista');
    }, 150);
  }

  /* Etiqueta da fase, com as mesmas cores do painel dos alunos: azul = Fase 1, verde = Fase 2, roxo = Fase 3, laranja = Fase 4. */
  const COR_FASE = { 1: '#1e88e5', 2: '#43a047', 3: '#8e44ad', 4: '#ef6c00' };
  /* Práticas EAD juntam alunos de várias fases: nunca mostram fase nem turma de ingresso. */
  function semFase(g) { return !!g.pratica || (g.cursos || []).every(function (c) { return L.norm(c) === 'praticas ead'; }); }
  function fasesDe(g) { return semFase(g) ? [] : (g.fases || []).slice().sort(); }
  function coortesDe(g) { return semFase(g) ? [] : g.coortes; }
  function chipsFase(g) {
    return fasesDe(g).map(function (f) { return '<span class="chip fase" style="background:' + (COR_FASE[f] || '#455a64') + ';color:#fff">Fase ' + esc(f) + '</span>'; }).join('');
  }

  /* ---------- Práticas EAD no calendário + salas em uso ----------
     As práticas continuam cadastradas só no menu Práticas EAD; aqui elas são lidas na hora e mostradas
     junto com as aulas. Não entram em D.grupos, para não mexer em lembretes, conferência e carga dos professores. */
  function horaPratica(txt) {
    const m = /(\d{1,2})(?:\s*(?:h|:)\s*(\d{2})?)?\s*(?:às|as|a|até|-|–)\s*(\d{1,2})(?:\s*(?:h|:)\s*(\d{2})?)?/i.exec(String(txt || ''));
    if (m) return { ini: Number(m[1]) * 60 + Number(m[2] || 0), fim: Number(m[3]) * 60 + Number(m[4] || 0) };
    return L.parseHorario(txt) || { ini: null, fim: null };
  }
  function gruposPraticas() {
    return (S.pratItens || []).filter(function (p) { return p.data; }).map(function (p) {
      const h = horaPratica(p.hora), st = (S.prat && S.prat[p.id]) || {};
      return { key: 'pratica|' + p.id, pratica: p.id, iso: p.data, ini: h.ini, fim: h.fim, disc: p.tema || 'Prática', prof: L.profCanon(st.prof || p.prof || ''), n: 1, cursos: ['Práticas EAD'], cursosCurto: ['Prática EAD'], aulaIds: [], fases: [], coortes: [], sala: p.sala || '', obs: p.obs || '' };
    });
  }
  const ordemGrupo = function (a, b) { return a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : ((a.ini || 0) - (b.ini || 0)); };
  function gruposComPraticas() { return D.grupos.concat(gruposPraticas()).sort(ordemGrupo); }
  const fimDe = function (x) { return x.fim != null ? x.fim : x.ini + L.DURACAO_PADRAO; };
  const mesmoHorario = function (a, b) { return a.ini != null && b.ini != null && a.ini < fimDe(b) && b.ini < fimDe(a); };
  /* Aula conjunta (mesma disciplina, mesmo horário) ocupa uma sala só, mesmo com vários cursos. */
  function ocupacaoDoDia(iso, praticas) {
    const usos = [];
    D.aulas.forEach(function (a) {
      if (a.datas.indexOf(iso) < 0) return;
      const k = L.norm(a.disc).split(L.norm(a.curso)).join('').replace(/[^a-z0-9]+/g, ' ').trim();
      let u = usos.find(function (x) { return x.k === k && (mesmoHorario(x, a) || (x.ini == null && a.ini == null)); });
      if (!u) { u = { k: k, ini: a.ini, fim: a.fim, disc: a.disc, salas: [] }; usos.push(u); }
      if (a.sala && u.salas.indexOf(a.sala) < 0) u.salas.push(a.sala);
    });
    (praticas || gruposPraticas()).forEach(function (g) { if (g.iso === iso) usos.push({ ini: g.ini, fim: g.fim, disc: g.disc, salas: g.sala ? [g.sala] : [], pratica: g.pratica }); });
    const turnos = [['Manhã', 0, 720], ['Tarde', 720, 1080], ['Noite', 1080, 1440]].map(function (t) {
      const l = usos.filter(function (u) { return u.ini != null && u.ini < t[2] && fimDe(u) > t[1]; });
      const salas = Array.from(new Set([].concat.apply([], l.map(function (u) { return u.salas; })))).sort();
      const semSala = l.filter(function (u) { return !u.salas.length; }).length;
      return { nome: t[0], salas: salas, semSala: semSala, total: salas.length + semSala };
    }).filter(function (t) { return t.total; });
    const choques = [];
    usos.forEach(function (x, i) { usos.slice(i + 1).forEach(function (y) {
      const s = mesmoHorario(x, y) ? x.salas.filter(function (z) { return y.salas.indexOf(z) >= 0; }) : [];
      if (s.length) choques.push({ iso: iso, sala: s.join(', '), x: x, y: y, pratica: x.pratica || y.pratica || '' });
    }); });
    return { turnos: turnos, max: turnos.reduce(function (m, t) { return Math.max(m, t.total); }, 0), choques: choques, semHora: usos.filter(function (u) { return u.ini == null; }).length };
  }
  function chipSalas(iso, praticas, curto) {
    const o = ocupacaoDoDia(iso, praticas); if (!o.max) return '';
    const n = L.SALAS.length, cheio = o.max > n || o.choques.length;
    const dica = o.turnos.map(function (t) { return t.nome + ': ' + t.total + ' de ' + n; }).join(' · ') + (o.choques.length ? ' · Choque de sala' : '');
    return '<span class="chip salas-uso"' + (cheio ? ' style="background:var(--erro);color:#fff"' : '') + ' title="' + esc(dica) + '">' + o.max + '/' + n + (curto ? '' : ' salas') + '</span>';
  }
  function resumoSalas(iso) {
    const o = ocupacaoDoDia(iso), n = L.SALAS.length; if (!o.turnos.length && !o.semHora) return '';
    return '<section class="bloco" style="margin-bottom:.8rem"><h2>Salas em uso</h2>' + o.turnos.map(function (t) {
      const livres = L.SALAS.filter(function (s) { return t.salas.indexOf(s) < 0; });
      return '<p style="margin:.35rem 0"><b>' + t.nome + ': ' + t.total + ' de ' + n + '</b>' + (t.salas.length ? ' · ' + esc(t.salas.join(', ')) : '') + (t.semSala ? ' · ' + t.semSala + ' sem sala definida' : '') +
        '<br><small class="muted">' + (livres.length ? 'Ninguém marcado em: ' + esc(livres.join(', ')) : 'Nenhuma sala livre') + '</small></p>';
    }).join('') + (o.semHora ? '<p class="muted small">' + plural(o.semHora, 'aula sem horário não entrou', 'aulas sem horário não entraram') + ' na conta.</p>' : '') +
      (o.choques.length ? '<div class="alertas">' + o.choques.map(function (c) { return '<div class="erro"><b>Erro: </b>' + esc('"' + c.x.disc + '" e "' + c.y.disc + '" estão na mesma sala (' + c.sala + ') no mesmo horário') + '</div>'; }).join('') + '</div>' : '') + '</section>';
  }
  function choquesPraticas() {
    const ps = gruposPraticas(), dias = Array.from(new Set(ps.filter(function (g) { return g.iso >= HOJE; }).map(function (g) { return g.iso; }))).sort();
    return [].concat.apply([], dias.map(function (d) { return ocupacaoDoDia(d, ps).choques.filter(function (c) { return c.pratica; }); }));
  }
  function blocoChoquesPraticas() {
    const l = choquesPraticas(); if (!l.length) return '';
    return '<section class="bloco" style="margin-bottom:1.2rem"><h2>Práticas EAD com choque de sala</h2><ul class="itens">' + l.map(function (c) {
      return '<li><span class="quando">' + esc(L.fmtCurta(c.iso)) + '</span><span class="t"><button type="button" class="linkbtn" data-act="editar-pratica" data-id="' + esc(c.pratica) + '">' + esc(c.sala) + '</button><small>' + esc('"' + c.x.disc + '" e "' + c.y.disc + '" no mesmo horário') + '</small></span></li>';
    }).join('') + '</ul></section>';
  }
  function cardGrupo(g) {
    const sev = sevGrupo(g), cor = corProf(g.prof);
    return '<button type="button" class="gcard' + (g.prof ? '' : ' sem-prof') + '" style="--c:' + cor + '" ' + (g.pratica ? 'data-act="editar-pratica" data-id="' + esc(g.pratica) + '"' : 'data-act="grupo" data-key="' + esc(g.key) + '"') + '>' +
      '<span class="h">' + (g.ini != null ? esc(L.faixa(g.ini, g.fim)) : 'Sem horário') + (sev ? '<span class="badge ' + sev + ' flag">' + (sev === 'erro' ? 'Conferir' : 'Atenção') + '</span>' : '') + '</span>' +
      '<span class="d">' + esc(g.disc) + '</span>' +
      '<span class="cs">' + g.cursosCurto.map(function (c) { return '<span class="chip curso">' + esc(c) + '</span>'; }).join('') +
      chipsFase(g) + coortesDe(g).map(function (c) { return '<span class="chip coorte">' + esc(c) + '</span>'; }).join('') +
      (g.sala ? '<span class="chip sala">' + esc(g.sala) + '</span>' : '') + '</span>' +
      '<span class="p"><i class="dot" style="--c:' + cor + '"></i>' + esc(g.prof || 'Sem professor') + '</span></button>';
  }

  /* ---------- Semana ---------- */
  function rotuloSemana(ini) {
    const fim = L.addDays(ini, 5), a = ini.split('-'), b = fim.split('-');
    return a[1] === b[1] ? Number(a[2]) + ' a ' + Number(b[2]) + ' de ' + L.MESES[Number(a[1]) - 1] : L.fmtCurta(ini) + ' a ' + L.fmtCurta(fim);
  }
  function prazosProximos(n) {
    const p = L.prazosDoMes(Number(YM_HOJE.slice(0, 4)), Number(YM_HOJE.slice(5))).concat((function () { const y = somaMes(YM_HOJE, 1); return L.prazosDoMes(Number(y.slice(0, 4)), Number(y.slice(5))); })());
    return p.filter(function (x) { return (x.fim || x.iso) >= HOJE; }).sort(function (a, b) { return a.iso < b.iso ? -1 : 1; }).slice(0, n);
  }
  function quandoTxt(iso) { const d = L.diffDays(HOJE, iso); return d === 0 ? 'hoje' : d === 1 ? 'amanhã' : d > 1 ? 'em ' + d + ' dias' : 'há ' + (-d) + ' dias'; }

  /* Provas agendadas numa data (qualquer horário) — usado pra mostrar um aviso em Semana/Calendário
     sem misturar a lista de provas com a grade de aulas das turmas. */
  function provasDoDia(dataISO) { return (S.provas || []).filter(function (p) { return p.data === dataISO; }); }
  function materiaisDoDia(dataISO) { return (S.afazeres || []).filter(function (t) { return t.origemMaterial && !t.feito && t.prazo === dataISO; }); }
  function viewSemana() {
    const ini = V.semana, fimSem = L.addDays(ini, 6);
    const todosG = gruposComPraticas(), pratsG = todosG.filter(function (g) { return g.pratica; });
    const gs = todosG.filter(function (g) { return g.iso >= ini && g.iso <= fimSem; });
    const nPrat = gs.filter(function (g) { return g.pratica; }).length, nAulas = gs.length - nPrat;
    const temDom = gs.some(function (g) { return L.weekday(g.iso) === 0; });
    const dias = Array.from({ length: temDom ? 7 : 6 }, function (_, i) { return L.addDays(ini, i); });
    const naSemana = dias.indexOf(HOJE) >= 0;
    const hojeG = todosG.filter(function (g) { return g.iso === HOJE; });
    const profs = new Set(gs.map(function (g) { return g.prof; }).filter(Boolean)).size;
    let resumo = gs.length ? [nAulas ? plural(nAulas, 'aula presencial', 'aulas presenciais') : '', nPrat ? plural(nPrat, 'prática EAD', 'práticas EAD') : ''].filter(Boolean).join(' e ') + ' com ' + plural(profs, 'professor', 'professores') + ' nesta semana.' : 'Nenhuma aula presencial nesta semana.';
    if (naSemana) resumo = (hojeG.length ? 'Hoje: ' + plural(hojeG.length, 'aula', 'aulas') + '. ' : 'Hoje não há aula presencial. ') + resumo;

    let quadro;
    if (!gs.length) {
      const prox = todosG.find(function (g) { return g.iso > fimSem; });
      quadro = '<div class="vazio">Sem aulas nesta semana.' + (prox ? ' A próxima é em ' + L.fmtLonga(prox.iso) + '. <button type="button" class="linkbtn" data-act="sem-ir" data-iso="' + prox.iso + '">Ir para essa semana</button>' : '') + '</div>';
    } else if (window.matchMedia('(max-width: 820px)').matches) {
      quadro = dias.filter(function (d) { return gs.some(function (g) { return g.iso === d; }) || provasDoDia(d).length; }).map(function (d) {
        const aulasDia = gs.filter(function (g) { return g.iso === d; }), provasDia = provasDoDia(d);
        return '<section class="dia-lista' + (d === HOJE ? ' hoje' : '') + '"><h3>' + esc(cap(L.fmtLonga(d))) + (d === HOJE ? ' (hoje)' : '') + ' ' + chipSalas(d, pratsG) +
          (provasDia.length ? ' <a href="#provas" class="chip provas" title="Ver na aba Provas">' + plural(provasDia.length, 'prova agendada', 'provas agendadas') + '</a>' : '') + '</h3>' +
          (aulasDia.length ? aulasDia.map(cardGrupo).join('') : (provasDia.length ? '<p class="muted small">Sem aula presencial nesse dia.</p>' : '')) + '</section>';
      }).join('');
    } else {
      const bandas = [['manha', 'Manhã'], ['tarde', 'Tarde'], ['noite', 'Noite'], ['definir', 'Sem horário']].filter(function (b) { return gs.some(function (g) { return L.faixaTurno(g.ini) === b[0]; }); });
      quadro = '<div class="board" style="--cols:' + dias.length + '"><div class="corner"></div>' +
        dias.map(function (d) {
          const provasDia = provasDoDia(d);
          return '<div class="dh' + (d === HOJE ? ' hoje' : '') + '" style="flex-wrap:wrap"><span>' + L.DIAS_CURTO[L.weekday(d)] + '</span><b>' + Number(d.slice(8)) + '</b>' + chipSalas(d, pratsG) +
            (provasDia.length ? '<a href="#provas" class="chip provas" title="' + provasDia.length + ' prova(s) agendada(s) — ver na aba Provas">' + provasDia.length + ' prova(s)</a>' : '') + '</div>';
        }).join('') +
        bandas.map(function (b) {
          return '<div class="bl">' + b[1] + '</div>' + dias.map(function (d) {
            return '<div class="cell' + (d === HOJE ? ' hoje' : '') + '">' + gs.filter(function (g) { return g.iso === d && L.faixaTurno(g.ini) === b[0]; }).map(cardGrupo).join('') + '</div>';
          }).join('');
        }).join('') + '</div>';
    }

    const vistos = {}, erros = [];
    issuesFuturas('erro').forEach(function (i) { const k = i.aulaTxt + '|' + i.iso; if (vistos[k]) { vistos[k].mais++; return; } vistos[k] = { i: i, mais: 0 }; erros.push(vistos[k]); });
    erros.splice(4);
    const prazos = prazosProximos(4);
    const lem = L.lembretes(D.grupos, HOJE).filter(function (l) { return (l.tipo !== 'lembrar' || l.dias <= 1) && (l.tipo !== 'checklist' || !chkAulaCompleto(l.grupo.key)); }).slice(0, 6);
    const lateral = '<div class="tres">' +
      '<section class="bloco"><h2>Para resolver</h2>' + pendResumo() + (erros.length ? '<ul class="itens">' + erros.map(function (x) {
        const i = x.i; return '<li><span class="quando">' + esc(L.fmtCurta(i.iso)) + '</span><span class="t"><b>' + esc(i.aulaTxt) + '</b><small>' + esc(i.msg) + (x.mais ? ' (+' + x.mais + ' na mesma aula)' : '') + '</small></span></li>';
      }).join('') + '</ul><p style="margin-top:.7rem"><a href="#conferencia">Ver todas as pendências</a></p>' : '<p class="muted">Nenhum erro nas próximas datas.</p>' + (issuesFuturas().length ? '<p><a href="#conferencia">' + plural(issuesFuturas().length, 'ponto de atenção', 'pontos de atenção') + '</a></p>' : '')) + '</section>' +
      '<section class="bloco"><h2>Próximos prazos</h2><ul class="itens">' + prazos.map(function (p) {
        return '<li><span class="quando">' + (p.fim ? Number(p.iso.slice(8)) + '–' + Number(p.fim.slice(8)) : Number(p.iso.slice(8))) + '/' + p.iso.slice(5, 7) + '</span><span class="t">' + esc(p.titulo) + '<small>' + esc(quandoTxt(p.iso <= HOJE ? HOJE : p.iso)) + '</small></span></li>';
      }).join('') + '</ul><p style="margin-top:.7rem"><a href="#rotina">Rotina do mês</a></p></section>' +
      '<section class="bloco"><h2>Lembretes</h2>' + lembretesPratHtml() + (lem.length ? '<ul class="itens">' + lem.map(function (l) {
        return '<li><span class="quando">' + esc(l.quando) + '</span><span class="t"><button type="button" class="linkbtn" data-act="grupo" data-key="' + esc(l.grupo.key) + '">' + esc(l.texto) + '</button><small>' + esc(l.grupo.disc) + ' · ' + esc(juntarCursos(l.grupo.cursosCurto)) + '</small></span></li>';
      }).join('') + '</ul>' : (lembretesPratHtml() ? '' : '<p class="muted">Nada para lembrar nos próximos dias.</p>')) + '</section></div>';

    return '<div class="topo"><div><h1>Semana de ' + rotuloSemana(ini) + '</h1><p>' + esc(resumo) + '</p></div>' +
      '<div class="acoes nav-sem"><button type="button" class="btn" data-act="sem-prev" aria-label="Semana anterior">‹</button><button type="button" class="btn" data-act="sem-hoje">Hoje</button><button type="button" class="btn" data-act="sem-next" aria-label="Próxima semana">›</button></div></div>' +
      quadro + lateral;
  }

  /* ---------- Calendário ---------- */
  function gruposFiltrados() {
    return gruposComPraticas().filter(function (g) {
      return (!V.fCurso || g.cursos.indexOf(V.fCurso) >= 0) && (!V.fProf || (V.fProf === '__sem' ? !g.prof : g.prof === V.fProf));
    });
  }
  function filtrosHtml() {
    return '<div class="filtros"><div><label for="f-curso">Curso</label><select id="f-curso" data-chg="fCurso"><option value="">Todos os cursos</option>' +
      D.cursos.concat(D.cursos.indexOf('Práticas EAD') < 0 && (S.pratItens || []).length ? ['Práticas EAD'] : []).map(function (c) { return '<option' + (V.fCurso === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></div>' +
      '<div><label for="f-prof">Professor</label><select id="f-prof" data-chg="fProf"><option value="">Todos</option>' +
      D.profs.map(function (p) { return '<option value="' + esc(p) + '"' + (V.fProf === p ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') +
      '<option value="__sem"' + (V.fProf === '__sem' ? ' selected' : '') + '>Sem professor</option></select></div></div>';
  }
  function viewCalendario() {
    const p = V.mes.split('-').map(Number), primeiro = V.mes + '-01', inicio = L.mondayOf(primeiro);
    const total = Math.ceil(((L.weekday(primeiro) + 6) % 7 + L.ultimoDia(p[0], p[1])) / 7) * 7;
    const gs = gruposFiltrados(), pratsG = gruposPraticas(), porDia = {}; gs.forEach(function (g) { (porDia[g.iso] = porDia[g.iso] || []).push(g); });
    const errosPorDia = {}; D.issues.forEach(function (i) { if (i.sev === 'erro') errosPorDia[i.iso] = 1; });
    let cel = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map(function (d) { return '<div class="cab">' + d + '</div>'; }).join('');
    for (let i = 0; i < total; i++) {
      const d = L.addDays(inicio, i), lista = porDia[d] || [], visiveis = lista.filter(function (g) { return g.pratica; }).concat(lista.filter(function (g) { return !g.pratica; })).slice(0, 3).sort(ordemGrupo), dentro = d.slice(0, 7) === V.mes, provasDia = provasDoDia(d), materiaisDia = materiaisDoDia(d);
      cel += '<button type="button" class="dia' + (dentro ? '' : ' fora') + (d === HOJE ? ' hoje' : '') + (errosPorDia[d] ? ' issue' : '') + '" data-act="dia" data-iso="' + d + '" aria-label="' + esc(L.fmtLonga(d)) + ', ' + plural(lista.length, 'aula', 'aulas') + (provasDia.length ? ', ' + plural(provasDia.length, 'prova agendada', 'provas agendadas') : '') + (materiaisDia.length ? ', ' + plural(materiaisDia.length, 'pendência de material', 'pendências de material') : '') + '">' +
        '<span style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:.2rem"><span class="num">' + Number(d.slice(8)) + '</span>' + chipSalas(d, pratsG, window.matchMedia('(max-width: 820px)').matches) + '</span>' +
        (provasDia.length ? '<span class="chip provas-mini">' + provasDia.length + ' prova(s)</span>' : '') +
        (materiaisDia.length ? '<span class="chip material-mini" title="Ver na aba Tarefas">' + materiaisDia.length + ' material</span>' : '') +
        visiveis.map(function (g) { if (semFase(g)) return '<span class="ch" style="--c:' + corProf(g.prof) + '" title="' + esc('Prática EAD · ' + g.disc + (g.sala ? ' · ' + g.sala : ' · sem sala definida')) + '"><b>EAD</b> ' + esc((g.ini != null ? L.hhmm(g.ini) + ' ' : '') + g.disc) + '</span>'; return '<span class="ch" style="--c:' + corProf(g.prof) + '" title="' + esc(g.disc + ' · Fase ' + fasesDe(g).join('/') + ' · ' + g.coortes.join(', ') + (g.sala ? ' · ' + g.sala : '')) + '"><b>F' + esc(fasesDe(g).join('/')) + '</b> ' + esc(L.hhmm(g.ini) + ' ' + juntarCursos(g.cursosCurto)) + ' <b class="mini-coorte">' + esc(g.coortes.join('/')) + '</b></span>'; }).join('') +
        (lista.length > 3 ? '<span class="mais">+' + (lista.length - 3) + '</span>' : '') +
        '<span class="pontos">' + lista.map(function (g) { return '<i style="--c:' + corProf(g.prof) + '"></i>'; }).join('') + '</span></button>';
    }
    const usados = Array.from(new Set(gs.map(function (g) { return g.prof; })));
    const filtroTxt = (V.fCurso ? V.fCurso : '') + (V.fCurso && (V.fProf || V.fProf === '__sem') ? ' · ' : '') + (V.fProf === '__sem' ? 'Sem professor' : V.fProf || '');
    return '<div class="topo mes-fixo"><div><h1>' + esc(nomeMes(V.mes)).replace(/^./, function (c) { return c.toUpperCase(); }) + (filtroTxt ? ' <small class="subt-filtro">— ' + esc(filtroTxt) + '</small>' : '') + '</h1><p>Cada cor é um professor. Toque em um dia para ver as aulas e as salas. O número “2/' + L.SALAS.length + ' salas” é o máximo de salas em uso no mesmo turno, já com as Práticas EAD.</p></div>' +
      '<div class="acoes nav-sem"><button type="button" class="btn" data-act="mes-prev" aria-label="Mês anterior">‹</button><button type="button" class="btn" data-act="mes-hoje">Hoje</button><button type="button" class="btn" data-act="mes-next" aria-label="Próximo mês">›</button>' +
      '<button type="button" class="btn primario" data-act="nova">Nova aula</button></div></div>' +
      filtrosHtml() +
      '<div class="legenda">' + usados.map(function (n) { return '<span><i class="dot" style="--c:' + corProf(n) + '"></i>' + esc(n || 'Sem professor') + '</span>'; }).join('') +
      '<span><b style="color:var(--erro)">●</b> erro naquela data (veja Conferência)</span><span style="margin-left:auto" class="acoes"><button type="button" class="linkbtn" data-act="ics">Baixar agenda (.ics) do filtro atual</button><button type="button" class="linkbtn" data-act="pdf-mes">Baixar este mês em PDF' + (filtroTxt ? ' (filtro atual)' : '') + '</button></span></div>' +
      '<div class="mes">' + cel + '</div>';
  }

  /* ---------- Professores ---------- */
  const CHECKS = [['indicacao', 'Indicação de tutor enviada'], ['prestador', 'Cadastro de prestador (DP)'], ['mentor', 'Cadastro no Mentor'], ['capacitado', 'Capacitado']];
  function linksEvidenciasProf(p, gsMes) {
    const mapa = DATA.evidenciasDrive || {}, ano = Number(YM_HOJE.slice(0, 4)), mesNum = Number(YM_HOJE.slice(5));
    const vistos = {};
    return gsMes.map(function (g) {
      const aulasDoGrupo = g.aulaIds.map(function (id) { return D.porId[id]; });
      return aulasDoGrupo.map(function (a) {
        if (vistos[a.curso]) return ''; vistos[a.curso] = 1;
        const url = L.urlEvidencias(mapa, a.curso, p, mesNum, ano, a.fase) || L.DRIVE_RAIZ;
        return '<a class="btn sm" href="' + esc(url) + '" target="_blank" rel="noopener" title="Pasta de evidências de ' + esc(a.cursoCurto) + ' em ' + esc(nomeMes(YM_HOJE)) + '">Evidências ' + esc(a.cursoCurto) + '</a>';
      }).join('');
    }).join('');
  }
  function viewProfessores() {
    const cards = D.profs.map(function (p) {
      const gs = D.grupos.filter(function (g) { return g.prof === p; }), fut = gs.filter(function (g) { return g.iso >= HOJE; }), prox = fut[0];
      const cursos = Array.from(new Set([].concat.apply([], gs.map(function (g) { return g.cursosCurto; }))));
      const gsMes = gs.filter(function (g) { return g.iso.slice(0, 7) === YM_HOJE; });
      const evid = linksEvidenciasProf(p, gsMes);
      const mesesProf = Array.from(new Set(gs.map(function (g) { return g.iso.slice(0, 7); }))).sort();
      const mesPadraoPdf = mesesProf.indexOf(YM_HOJE) >= 0 ? YM_HOJE : (mesesProf.filter(function (m) { return m >= YM_HOJE; })[0] || mesesProf[mesesProf.length - 1] || YM_HOJE);
      const selMesPdf = mesesProf.length > 1
        ? '<select class="sel-mes-pdf" aria-label="Mês do calendário em PDF" data-prof="' + esc(p) + '">' + mesesProf.map(function (m) {
          return '<option value="' + m + '"' + (m === mesPadraoPdf ? ' selected' : '') + '>' + esc(nomeMes(m)).replace(/^./, function (c) { return c.toUpperCase(); }) + '</option>';
        }).join('') + '</select>'
        : '';
      const st = S.status[p] || {}, t = tel(p), completos = CHECKS.filter(function (c) { return st[c[0]]; }).length;
      const msg = L.msgCadastro(p, st, S.cfg);
      return '<article class="pcard" style="--c:' + corProf(p) + '"><header><div><h3>' + esc(p) + '</h3><div class="fone">' + (t ? esc(t) : 'Sem telefone cadastrado') + '</div></div>' +
        '<span class="badge ' + (completos === 4 ? 'ok' : 'atencao') + '">' + completos + '/4 em dia</span></header>' +
        '<div class="cs">' + (cursos.length ? cursos.map(function (c) { return '<span class="chip curso">' + esc(c) + '</span>'; }).join('') : '<span class="muted small">Sem aulas no calendário</span>') + '</div>' +
        '<div class="prox">' + (prox ? '<b>Próxima:</b> ' + esc(L.fmtLonga(prox.iso)) + ', ' + esc(L.faixa(prox.ini, prox.fim)) + '<br><span class="muted">' + esc(prox.disc) + '</span>' : '<span class="muted">Nenhuma aula futura.</span>') + '<div class="muted small" style="margin-top:.2rem">' + plural(fut.length, 'aula futura', 'aulas futuras') + ' de ' + gs.length + ' no calendário</div></div>' +
        '<fieldset><legend>Pendências de cadastro</legend>' + CHECKS.map(function (c) {
          return '<label class="check"><input type="checkbox" data-chg="status" data-prof="' + esc(p) + '" data-k="' + c[0] + '"' + (st[c[0]] ? ' checked' : '') + '>' + c[1] + '</label>';
        }).join('') + '</fieldset>' +
        '<div class="rod"><a class="btn sm primario' + (t ? '' : '" aria-disabled="true') + '" ' + (t ? 'href="' + esc(L.waUrl(t, msg)) + '" target="_blank" rel="noopener"' : '') + '>Cobrar cadastro no WhatsApp</a>' +
        '<button type="button" class="btn sm" data-act="copiar-cad" data-prof="' + esc(p) + '">Copiar mensagem</button>' +
        '<button type="button" class="btn sm" data-act="agenda-prof" data-prof="' + esc(p) + '">Ver agenda</button>' +
        selMesPdf + '<button type="button" class="btn sm" data-act="pdf-prof" data-prof="' + esc(p) + '" data-ym-padrao="' + esc(mesPadraoPdf) + '">Calendário do mês em PDF</button>' + evid + '</div></article>';
    }).join('');
    const meses = Array.from(new Set(D.grupos.map(function (g) { return g.iso.slice(0, 7); }))).sort();
    const linhas = D.profs.concat(['']).map(function (p) {
      const n = meses.map(function (m) { return D.grupos.filter(function (g) { return (g.prof || '') === p && g.iso.slice(0, 7) === m; }).length; });
      if (!p && !n.some(Boolean)) return '';
      return '<tr><td>' + (p ? '<i class="dot" style="--c:' + corProf(p) + '"></i> ' + esc(p) : '<i>Sem professor</i>') + '</td>' + n.map(function (c) { return '<td class="num' + (c ? ' h' + Math.min(3, Math.ceil(c / 4)) : '') + '">' + (c || '') + '</td>'; }).join('') + '<td class="num"><b>' + n.reduce(function (a, b) { return a + b; }, 0) + '</b></td></tr>';
    }).join('');
    const semTel = !D.profs.some(function (p) { return tel(p); });
    const convite = semTel ? '<section class="bloco" style="margin-bottom:1rem"><h2>Cadastre os telefones para usar o WhatsApp</h2><p class="muted small">Um por linha ou separados por “/”, como “Marcelo 21 99999-9999”. ' + (PUBLICO ? 'Os números ficam só neste navegador; não vão para o site.' : 'Os números vão junto no site; quem tem o link consegue vê-los.') + '</p><label class="sr" for="tels">Telefones</label><textarea id="tels" style="min-height:5.5rem"></textarea><div class="acoes" style="margin-top:.6rem"><button type="button" class="btn primario" data-act="salvar-tels">Salvar telefones</button></div></section>' : '';
    return '<div class="topo"><div><h1>Professores</h1><p>Cadastro, contato e carga de cada tutor. As caixas de pendência alimentam as colunas “Preencheu formulário” e “Capacitado?” da planilha exportada.</p></div></div>' +
      convite + '<div class="profs">' + cards + '</div>' +
      '<section class="bloco" style="margin-top:1.2rem"><h2>Encontros por mês</h2><p class="muted small">Aulas conjuntas de vários cursos contam uma vez. Cada aula tem 2 encontros por mês.</p><div class="rolagem"><table class="tabela"><thead><tr><th>Professor</th>' + meses.map(function (m) { return '<th class="num">' + esc(L.MESES[Number(m.slice(5)) - 1].slice(0, 3)) + '</th>'; }).join('') + '<th class="num">Total</th></tr></thead><tbody>' + linhas + '</tbody></table></div></section>';
  }

  /* ---------- Decisões pendentes (responsável: quem monta o cronograma) ---------- */
  const RESP = DATA.responsavelCronograma || 'Carla';
  const pendAbertas = function () { return S.pend.filter(function (p) { return !p.feito; }); };
  function pendResumo() {
    const n = pendAbertas().length;
    return n ? '<p style="margin:0 0 .8rem"><a href="#conferencia"><b>' + plural(n, 'decisão pendente', 'decisões pendentes') + '</b></a> com a ' + esc(RESP) + '.</p>' : '';
  }
  function blocoPendencias() {
    const ab = pendAbertas().length;
    const lista = S.pend.map(function (p) {
      return '<li class="dec-item' + (p.feito ? ' feito' : '') + '"><label class="check"><input type="checkbox" data-chg="pend-feito" data-id="' + esc(p.id) + '"' + (p.feito ? ' checked' : '') + '><span><b>' + esc(p.titulo) + '</b>' + (p.detalhe ? '<small>' + esc(p.detalhe) + '</small>' : '') + '</span></label>' +
        '<span class="chip curso">' + esc(p.resp || RESP) + '</span>' + (String(p.id).charAt(0) === 'u' ? '<button type="button" class="btn sm" data-act="pend-del" data-id="' + esc(p.id) + '">Excluir</button>' : '') + '</li>';
    }).join('');
    return '<section class="bloco dec" style="margin-bottom:1.2rem"><h2>Decisões pendentes' + (ab ? ' <span class="badge atencao">' + ab + ' em aberto</span>' : '') + '</h2>' +
      '<p class="muted small">Quem monta o cronograma é a ' + esc(RESP) + ' (coordenação acadêmica). São decisões dela; marque quando resolver.</p>' +
      (lista ? '<ul class="decs">' + lista + '</ul>' : '<p class="muted">Nenhuma decisão pendente.</p>') +
      '<div class="add-dec"><label for="pend-t">Nova pendência</label><input type="text" id="pend-t" placeholder="O que precisa ser decidido?"><input type="text" id="pend-d" placeholder="Detalhes (opcional)"><input type="text" id="pend-r" value="' + esc(RESP) + '" aria-label="Responsável"><button type="button" class="btn primario" data-act="pend-add">Adicionar</button></div></section>';
  }

  /* ---------- Práticas EAD ---------- */
  const PRAT_CHK = [['mat', 'Materiais da UniFECAF recebidos e conferidos'], ['polo', 'Materiais do polo providenciados'], ['cap', 'Professor assistiu à capacitação e leu o PAP'], ['evid', 'Evidências enviadas']];
  function quandoRel(iso) { const d = L.diffDays(HOJE, iso); return d === 0 ? 'hoje' : d === 1 ? 'amanhã' : d > 1 ? 'em ' + d + ' dias' : d === -1 ? 'ontem' : 'há ' + (-d) + ' dias'; }
  function lembretesPratHtml() {
    const P = DATA.praticas; if (!P) return '';
    const l = L.lembretesPraticas(P.itens, HOJE); if (!l.length) return '';
    return '<ul class="itens">' + l.map(function (x) {
      return '<li><span class="quando">' + esc(x.quando) + '</span><span class="t"><a href="#praticas">' + esc(x.texto) + '</a><small>Prática EAD · ' + esc(x.p.tema) + '</small></span></li>';
    }).join('') + '</ul>';
  }
  function viewPraticas() {
    const P = DATA.praticas;
    if (!P) return '<div class="topo"><div><h1>Práticas EAD</h1><p>Nenhuma prática cadastrada.</p></div></div>';
    const todas = S.pratItens || [];
    const passadas = todas.filter(function (p) { return L.diffDays(HOJE, p.data) < 0; }).length;
    const itensVisiveis = todas.filter(function (p) { return V.pratPassado || L.diffDays(HOJE, p.data) >= 0; });
    const lis = function (arr) { return arr && arr.length ? '<ul>' + arr.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '<p class="muted small">Nada além dos materiais enviados pela UniFECAF.</p>'; };
    const cards = itensVisiveis.slice().sort(function (a, b) { return a.data < b.data ? -1 : 1; }).map(function (p) {
      const st = S.prat[p.id] || { chk: {}, prof: '' }, chk = st.chk || {};
      const profSel = st.prof || p.prof || '', t = profSel ? tel(profSel) : '';
      const msg = L.mensagemPratica(p, { prof: profSel, assinatura: S.cfg.assinatura, curso: P.curso });
      const avisos = [];
      if (L.weekday(p.data) !== 6) avisos.push('Esta data cai numa ' + L.DIAS[L.weekday(p.data)] + '. As práticas são aos sábados.');
      if (profSel) {
        const ph = p.hora ? L.parseHorario(p.hora) : null, vistos = {};
        D.eventos.filter(function (e) { return e.iso === p.data && L.profCanon(e.prof || '') === profSel; }).forEach(function (e) {
          if (vistos[e.disc]) return; vistos[e.disc] = 1;
          const choca = ph && ph.ini != null && e.ini != null ? (ph.ini < e.fim && e.ini < ph.fim) : null;
          if (choca === false) return;
          avisos.push(profSel + ' também dá ' + e.disc + ' (' + e.cursoCurto + ', ' + L.faixa(e.ini, e.fim) + ') nesse dia' + (choca === true ? ': choca com o horário da prática.' : '. Defina um horário da prática sem choque.'));
        });
      }
      const dias = L.diffDays(HOJE, p.data);
      const ref = p.sedeRef ? (p.sedeRef.data === p.data ? 'Igual ao cronograma da sede (' + esc(p.sedeRef.hora) + ').' : 'No cronograma da sede: ' + esc(L.fmtCurta(p.sedeRef.data)) + ' (' + L.DIAS_CURTO[L.weekday(p.sedeRef.data)].toLowerCase() + '), ' + esc(p.sedeRef.hora) + '.') : '';
      const opcoes = '<option value="">Escolher professor</option>' + D.profs.map(function (n) { return '<option' + (profSel === n ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('');
      const wa = t ? '<a class="btn sm primario" href="' + esc(L.waUrl(t, msg)) + '" target="_blank" rel="noopener">Avisar professor no WhatsApp</a>' : '<span class="btn sm" aria-disabled="true">' + (profSel ? 'Sem telefone cadastrado' : 'Escolha o professor para avisar') + '</span>';
      return '<article class="prat" id="' + esc(p.id) + '"><header><div class="pdata"><b>' + Number(p.data.slice(8)) + '/' + p.data.slice(5, 7) + '</b><span>' + L.DIAS_CURTO[L.weekday(p.data)] + '</span></div>' +
        '<div class="ptema"><h3>' + esc(p.tema) + '</h3><div class="meta">' + esc(P.curso) + ' · ' + esc(p.semestre) + ' · 3 horas · ' + (p.hora ? esc(p.hora) : 'horário a confirmar') + '</div><div class="meta">' + ref + '</div></div>' +
        '<span class="badge ' + (dias < 0 ? 'ok' : (dias <= 7 ? 'atencao' : '')) + '">' + (dias < 0 ? 'Já passou' : quandoRel(p.data)) + '</span></header>' + (avisos.length ? '<div class="alertas">' + avisos.map(function (a) { return '<div>' + esc(a) + '</div>'; }).join('') + '</div>' : '') +
        '<div class="mats"><div><h4>A UniFECAF envia <small>(referência: para cada 10 alunos)</small></h4>' + lis(p.sede) + '</div><div><h4>O polo providencia</h4>' + lis(p.polo) + '<p class="muted small">Alunos: ' + esc(P.alunos) + '.</p></div></div>' +
        '<div class="capac"><b>Para o professor se preparar:</b> <a href="' + esc(p.video) + '" target="_blank" rel="noopener">vídeo da capacitação</a> · <a href="' + esc(p.pap) + '" target="_blank" rel="noopener">PAP (material da prática)</a></div>' +
        '<fieldset><legend>Andamento</legend>' + PRAT_CHK.map(function (c) {
          const rot = c[0] === 'mat' ? c[1] + ' (chegam até ' + esc(L.fmtCurta(L.addDays(p.data, -7))) + ')' : c[1];
          return '<label class="check"><input type="checkbox" data-chg="prat-chk" data-id="' + esc(p.id) + '" data-k="' + c[0] + '"' + (chk[c[0]] ? ' checked' : '') + '>' + rot + '</label>';
        }).join('') + '</fieldset>' +
        '<div class="rod"><select data-chg="prat-prof" data-id="' + esc(p.id) + '" aria-label="Professor da prática">' + opcoes + '</select>' + wa +
        '<button type="button" class="btn sm" data-act="prat-copiar" data-id="' + esc(p.id) + '">Copiar mensagem</button>' +
        '<button type="button" class="btn sm" data-act="editar-pratica" data-id="' + esc(p.id) + '">Editar</button></div></article>';
    }).join('');
    return '<div class="topo"><div><h1>Práticas EAD · ' + esc(P.curso) + '</h1><p>Encontros de prática dos alunos EAD no polo: datas, materiais, preparação do professor e evidências. Profissional apto para a aula: ' + esc(P.apto) + '.</p></div>' +
      '<div class="acoes nav-sem"><button type="button" class="btn primario" data-act="nova-pratica">Nova prática</button></div></div>' +
      '<div class="acoes"><label class="check"><input type="checkbox" data-chg="pratPassado"' + (V.pratPassado ? ' checked' : '') + '> Incluir práticas já realizadas' + (passadas ? ' (' + passadas + ')' : '') + '</label></div>' +
      '<div class="prats">' + (cards || '<p class="muted small">Nenhuma prática futura cadastrada.</p>') + '</div>' +
      '<section class="bloco" style="margin-top:1.2rem"><h2>Depois de cada aula</h2><p class="muted small">O professor envia as evidências pelo formulário da UniFECAF:</p><ul>' + P.evidencias.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>' +
      '<p class="muted small" style="margin-top:.6rem">Formulário de experiência do aluno (o mesmo para todas as práticas): <a href="' + esc(P.formExperiencia) + '" target="_blank" rel="noopener">abrir</a> · Grupo de tutores no WhatsApp: <a href="' + esc(P.whatsappTutores) + '" target="_blank" rel="noopener">entrar</a></p></section>';
  }

  /* ---------- Ocorrências de alunos ---------- */
  const OCOR_CATEGORIAS = ['Alterações Cadastrais', 'Alterações Financeiras', 'Análise Curricular', 'Análise Documental', 'Cobrança', 'Cancelamento', 'Lançamento de notas', 'Transferência de Polo', 'Mudança de Eixo', 'Outros Acadêmico'];
  const OCOR_RESPONSAVEIS = ['Resolvido', 'P. Aluno', 'P. Aline', 'P. Naiane', 'P. Suporte Acadêmico', 'P. Suporte Financeiro', 'P. Gerência FECAF', 'P. Gerência F5'];
  /* Histórico de respostas/atualizações de uma ocorrência: cada item tem o texto, quem anotou e
     quando — nunca apaga o que já foi escrito, só acrescenta (igual o "Atividade recente"). */
  function atualizacoesDaOcorrencia(o) {
    return (o.atualizacoes || []).slice().sort(function (a, b) { return (b.data || '').localeCompare(a.data || ''); });
  }
  function listaAtualizacoesHTML(o) {
    const itens = atualizacoesDaOcorrencia(o);
    if (!itens.length) return '';
    return '<ul class="lista-atividade lista-atualizacoes">' + itens.map(function (a) {
      return '<li><span class="muted small">' + esc(relTempo(a.data)) + '</span> · <b>' + esc(a.autor || 'Alguém') + '</b><div>' + esc(a.texto) + '</div></li>';
    }).join('') + '</ul>';
  }
  function viewOcorrencias() {
    const todas = S.ocorrencias || [];
    const abertas = todas.filter(function (o) { return o.responsavel !== 'Resolvido'; });
    const resolvidas = todas.filter(function (o) { return o.responsavel === 'Resolvido'; });
    const aba = V.ocorAba === 'resolvidas' ? 'resolvidas' : 'abertas';
    const visiveis = (aba === 'resolvidas' ? resolvidas : abertas).slice().sort(function (a, b) {
      const pa = a.prazo || '9999-99-99', pb = b.prazo || '9999-99-99';
      return pa < pb ? -1 : pa > pb ? 1 : 0;
    });
    const resp = '<option value="">Escolher</option>' + OCOR_RESPONSAVEIS.map(function (r) { return '<option value="' + esc(r) + '">' + esc(r) + '</option>'; }).join('');
    const cards = visiveis.map(function (o) {
      const atrasada = o.responsavel !== 'Resolvido' && o.prazo && o.prazo < HOJE;
      const sev = o.responsavel === 'Resolvido' ? 'ok' : (atrasada ? 'erro' : 'atencao');
      return '<article class="pitem ' + sev + '"><div><h3>' + esc(o.aluno || 'Sem nome') + (o.ra ? ' <small class="muted">RA ' + esc(o.ra) + '</small>' : '') + '</h3>' +
        '<div class="meta">' + esc(o.categoria || 'Sem categoria') + (o.dataOcorrencia ? ' · aberta em ' + esc(L.fmtCurta(o.dataOcorrencia)) : '') + (o.prazo ? ' · prazo ' + esc(L.fmtCurta(o.prazo)) + (atrasada ? ' (atrasado)' : '') : '') + (o.solucaoEm ? ' · resolvida em ' + esc(L.fmtCurta(o.solucaoEm)) : '') + '</div>' +
        (o.evento ? '<p class="small" style="margin:.4rem 0 0">' + esc(o.evento) + '</p>' : '') +
        listaAtualizacoesHTML(o) +
        '<div class="campo-atualizacao"><textarea id="ocor-att-' + esc(o.id) + '" rows="2" placeholder="Registrar nova resposta/atualização…"></textarea>' +
        '<button type="button" class="btn sm" data-act="ocor-add-att" data-id="' + esc(o.id) + '">Adicionar atualização</button></div>' +
        '</div>' +
        '<div class="acoes"><select data-chg="ocor-resp" data-id="' + esc(o.id) + '" aria-label="Responsável">' + resp.replace('value="' + esc(o.responsavel || '') + '"', 'value="' + esc(o.responsavel || '') + '" selected') + '</select>' +
        '<button type="button" class="btn sm" data-act="editar-ocorrencia" data-id="' + esc(o.id) + '">Editar</button></div></article>';
    }).join('');
    return '<div class="topo"><div><h1>Ocorrências de alunos</h1><p>Registro de solicitações e problemas de alunos em andamento: quem está tratando, prazo e o que já foi feito.</p></div>' +
      '<div class="acoes nav-sem"><button type="button" class="btn primario" data-act="nova-ocorrencia">Nova ocorrência</button></div></div>' +
      '<div class="acoes subnav">' +
      '<button type="button" class="btn sm' + (aba === 'abertas' ? ' on' : '') + '" data-act="ocor-aba" data-aba="abertas">Abertas (' + abertas.length + ')</button>' +
      '<button type="button" class="btn sm' + (aba === 'resolvidas' ? ' on' : '') + '" data-act="ocor-aba" data-aba="resolvidas">Resolvidas (' + resolvidas.length + ')</button>' +
      '</div>' +
      '<div class="pend">' + (cards || ('<div class="vazio">Nenhuma ocorrência ' + (aba === 'resolvidas' ? 'resolvida ainda' : 'em aberto') + '.</div>')) + '</div>';
  }
  function abrirEditarOcorrencia(id) {
    const novo = !id, o = novo ? null : S.ocorrencias.find(function (x) { return x.id === id; });
    if (!novo && !o) return;
    abrirDlg(cabDlg(novo ? 'Nova ocorrência' : 'Editar ocorrência', '') +
      '<div class="corpo" data-id="' + esc(id || '') + '" id="form-ocor"><div class="campos">' +
      '<div class="largo"><label for="o-aluno">Aluno</label><input type="text" id="o-aluno" value="' + esc(o ? o.aluno : '') + '"></div>' +
      '<div><label for="o-ra">RA</label><input type="text" id="o-ra" value="' + esc(o ? o.ra : '') + '"></div>' +
      '<div><label for="o-cat">Categoria</label><select id="o-cat"><option value="">Escolher</option>' + OCOR_CATEGORIAS.map(function (c) { return '<option' + (o && o.categoria === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></div>' +
      '<div><label for="o-resp">Responsável</label><select id="o-resp"><option value="">Escolher</option>' + OCOR_RESPONSAVEIS.map(function (r) { return '<option' + (o && o.responsavel === r ? ' selected' : '') + '>' + esc(r) + '</option>'; }).join('') + '</select></div>' +
      '<div><label for="o-data">Data da ocorrência</label><input type="date" id="o-data" value="' + esc(o ? o.dataOcorrencia : '') + '"></div>' +
      '<div><label for="o-prazo">Prazo</label><input type="date" id="o-prazo" value="' + esc(o ? o.prazo : '') + '"></div>' +
      '<div><label for="o-sol">Solução em</label><input type="date" id="o-sol" value="' + esc(o ? o.solucaoEm : '') + '"></div>' +
      '<div class="largo"><label for="o-evento">O que aconteceu / andamento</label><textarea id="o-evento" style="min-height:5rem">' + esc(o ? o.evento : '') + '</textarea></div>' +
      '</div>' +
      (o && atualizacoesDaOcorrencia(o).length ? ('<div class="largo" style="margin-top:.8rem"><label>Histórico de atualizações</label>' + listaAtualizacoesHTML(o) + '</div>') : '') +
      '</div>' +
      '<footer><button type="button" class="btn primario" data-act="salvar-ocorrencia">Salvar</button>' + (novo ? '' : '<button type="button" class="btn perigo" data-act="excluir-ocorrencia">Excluir</button>') + '<button type="button" class="btn fim" data-act="fechar">Cancelar</button></footer>');
  }
  function salvarOcorrencia() {
    const f = $('#form-ocor'); if (!f) return;
    const id = f.dataset.id, novo = !id;
    const aluno = $('#o-aluno').value.trim(); if (!aluno) { toast('Informe o nome do aluno'); return; }
    const campos = {
      aluno: aluno, ra: $('#o-ra').value.trim(), categoria: $('#o-cat').value, responsavel: $('#o-resp').value,
      dataOcorrencia: $('#o-data').value, prazo: $('#o-prazo').value, solucaoEm: $('#o-sol').value, evento: $('#o-evento').value.trim()
    };
    if (novo) { S.ocorrencias.push(Object.assign({ id: 'o' + Date.now().toString(36) }, campos)); }
    else { const o = S.ocorrencias.find(function (x) { return x.id === id; }); if (o) Object.assign(o, campos); }
    LS.set('ocorrencias', S.ocorrencias);
    registrar(novo ? 'Criou ocorrência' : 'Editou ocorrência', aluno);
    fecharDlg(); render(); toast('Ocorrência salva' + (Sync.configured() ? '' : ' neste navegador'));
  }

  /* ---------- Provas presenciais (agendamento por horário, limitado pelos computadores da unidade) ---------- */
  // A unidade só tem 5 computadores, então cada horário de prova comporta no máximo 5 alunos. As
  // provas duram 2h, dentro do horário de funcionamento: seg a qui 9h–20h, sex 9h–17h, sáb 8h–14h
  // (domingo fechado). Os horários de cada dia são gerados a partir dessa janela.
  const PROVA_DURACAO_HORAS = 2;
  const PROVA_VAGAS_POR_HORARIO = 5;
  const CURSOS_PROVA = ['Biomedicina', 'Farmácia', 'Educação Física', 'Terapia Ocupacional', 'Fisioterapia', 'Pedagogia', 'Psicopedagogia', 'Estética e Cosmética'];
  const PROVA_JANELA_POR_DIA = { // getDay(): 0=domingo … 6=sábado
    1: { abre: 9, fecha: 20 }, 2: { abre: 9, fecha: 20 }, 3: { abre: 9, fecha: 20 }, 4: { abre: 9, fecha: 20 },
    5: { abre: 9, fecha: 17 },
    6: { abre: 8, fecha: 14 }
  };
  function horaParaHHMM(h) { const hh = Math.floor(h), mm = Math.round((h - hh) * 60); return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); }
  function fmtHoraCurta(hhmm) { const m = /^(\d{2}):(\d{2})$/.exec(hhmm || ''); if (!m) return '—'; const hh = Number(m[1]); return m[2] === '00' ? (hh + 'h') : (hh + 'h' + m[2]); }
  /* Lista os horários de 2h que cabem no dia (ex.: seg 9h–20h → 9h–11h, 11h–13h … 17h–19h); dia
     sem janela cadastrada (domingo) devolve lista vazia — "fechado". */
  function horariosDisponiveisNoDia(dataISO) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dataISO || '')) return [];
    const dow = new Date(dataISO + 'T00:00:00').getDay();
    const cfg = PROVA_JANELA_POR_DIA[dow];
    if (!cfg) return [];
    const lista = [];
    for (let h = cfg.abre; h + PROVA_DURACAO_HORAS <= cfg.fecha; h += PROVA_DURACAO_HORAS) {
      const inicio = horaParaHHMM(h), fim = horaParaHHMM(h + PROVA_DURACAO_HORAS);
      lista.push({ inicio: inicio, fim: fim, label: fmtHoraCurta(inicio) + '–' + fmtHoraCurta(fim) });
    }
    return lista;
  }
  /* Provas que se sobrepõem a um intervalo numa data (pra saber quantos dos 5 computadores já
     estão ocupados naquele intervalo) — usa sobreposição, não igualdade exata, pra contar certo
     mesmo quando alguém marca um "horário específico" que não bate com a grade de 2h. `idExcluir`
     tira a própria prova da contagem ao editá-la. */
  function provasSobrepostas(dataISO, horaInicio, horaFim, idExcluir) {
    return (S.provas || []).filter(function (x) {
      return x.data === dataISO && x.id !== idExcluir && x.horaInicio < horaFim && horaInicio < (x.horaFim || x.horaInicio);
    });
  }
  /* Lê os campos do formulário de prova como estão na tela AGORA (antes de redesenhar o diálogo),
     pra não perder o que já foi digitado quando a data muda e os horários são recalculados. */
  function valoresAtuaisFormProva() {
    const f = $('#form-prova');
    if (!f) return {};
    return {
      data: $('#pv-data') ? $('#pv-data').value : '', horaInicio: $('#pv-horario') ? $('#pv-horario').value : '',
      customInicio: $('#pv-custom-inicio') ? $('#pv-custom-inicio').value : '', customFim: $('#pv-custom-fim') ? $('#pv-custom-fim').value : '',
      aluno: $('#pv-aluno') ? $('#pv-aluno').value : '', ra: $('#pv-ra') ? $('#pv-ra').value : '',
      curso: $('#pv-curso') ? $('#pv-curso').value : '',
      prova: $('#pv-prova') ? $('#pv-prova').value : '', disciplina: $('#pv-disciplina') ? $('#pv-disciplina').value : ''
    };
  }
  function abrirEditarProva(id, valoresForcados) {
    const novo = !id, p = novo ? null : S.provas.find(function (x) { return x.id === id; });
    if (!novo && !p) return;
    const v = Object.assign({ data: HOJE, horaInicio: '', customInicio: '', customFim: '', aluno: '', ra: '', curso: '', prova: '', disciplina: '' }, p || {}, valoresForcados || {});
    const horarios = horariosDisponiveisNoDia(v.data);
    // "custom" tanto quando a pessoa escolheu explicitamente "Outro horário" quanto quando está
    // editando uma prova cujo horário não bate com nenhum dos horários padrão daquele dia (ex.:
    // horário específico marcado antes de mudar a data no formulário).
    const ehPadrao = horarios.some(function (h) { return h.inicio === v.horaInicio; });
    const usaCustom = v.horaInicio === 'custom' || (!!v.horaInicio && !ehPadrao);
    if (usaCustom && !v.customInicio && v.horaInicio && v.horaInicio !== 'custom') { v.customInicio = v.horaInicio; v.customFim = v.horaFim || ''; }
    abrirDlg(cabDlg(novo ? 'Nova prova agendada' : 'Editar prova agendada', '') +
      '<div class="corpo" data-id="' + esc(id || '') + '" id="form-prova"><div class="campos">' +
      '<div><label for="pv-data">Data</label><input type="date" id="pv-data" data-chg="prova-data-preview" value="' + esc(v.data) + '"></div>' +
      '<div><label for="pv-horario">Horário (2h cada, 5 computadores por horário)</label><select id="pv-horario" data-chg="prova-horario-preview">' +
      horarios.map(function (h) {
        const ocupadas = provasSobrepostas(v.data, h.inicio, h.fim, id || null).length;
        const cheio = ocupadas >= PROVA_VAGAS_POR_HORARIO;
        return '<option value="' + h.inicio + '"' + (!usaCustom && v.horaInicio === h.inicio ? ' selected' : '') + (cheio ? ' disabled' : '') + '>' + h.label + ' · ' + ocupadas + '/' + PROVA_VAGAS_POR_HORARIO + (cheio ? ' — ESGOTADO' : ' vaga(s)') + '</option>';
      }).join('') +
      '<option value="custom"' + (usaCustom ? ' selected' : '') + '>Outro horário (caso específico)…</option>' +
      '</select>' + (horarios.length ? '' : '<div class="muted small" style="margin-top:.3rem">A unidade fica fechada nesse dia da semana — só dá pra marcar como "Outro horário (caso específico)".</div>') + '</div>' +
      (usaCustom ? (
        '<div><label for="pv-custom-inicio">Início (horário específico)</label><input type="time" id="pv-custom-inicio" value="' + esc(v.customInicio) + '"></div>' +
        '<div><label for="pv-custom-fim">Término (horário específico)</label><input type="time" id="pv-custom-fim" value="' + esc(v.customFim) + '"></div>'
      ) : '') +
      '<div class="largo"><label for="pv-aluno">Aluno</label><input type="text" id="pv-aluno" value="' + esc(v.aluno) + '"></div>' +
      '<div><label for="pv-ra">RA</label><input type="text" id="pv-ra" value="' + esc(v.ra) + '"></div>' +
      '<div><label for="pv-curso">Curso</label><select id="pv-curso"><option value="">Escolher</option>' + CURSOS_PROVA.map(function (c) { return '<option' + (v.curso === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></div>' +
      '<div><label for="pv-prova">Prova</label><input type="text" id="pv-prova" value="' + esc(v.prova) + '" placeholder="Ex.: Prova Final, 2ª chamada…"></div>' +
      '<div class="largo"><label for="pv-disciplina">Disciplina</label><input type="text" id="pv-disciplina" value="' + esc(v.disciplina) + '" placeholder="Ex.: Anatomia Humana"></div>' +
      '</div></div>' +
      '<footer><button type="button" class="btn primario" data-act="salvar-prova">Salvar</button>' + (novo ? '' : '<button type="button" class="btn perigo" data-act="excluir-prova">Excluir</button>') + '<button type="button" class="btn fim" data-act="fechar">Cancelar</button></footer>');
  }
  function salvarProva() {
    const f = $('#form-prova'); if (!f) return;
    const id = f.dataset.id, novo = !id;
    const aluno = $('#pv-aluno').value.trim(); if (!aluno) { toast('Informe o nome do aluno'); return; }
    const data = $('#pv-data').value; if (!data) { toast('Escolha a data da prova'); return; }
    const selecao = $('#pv-horario').value;
    let horaInicio, horaFim, rotuloHorario;
    if (selecao === 'custom') {
      horaInicio = $('#pv-custom-inicio') ? $('#pv-custom-inicio').value : '';
      horaFim = $('#pv-custom-fim') ? $('#pv-custom-fim').value : '';
      if (!horaInicio || !horaFim) { toast('Informe o horário de início e término desse caso específico.'); return; }
      if (horaFim <= horaInicio) { toast('O horário de término precisa ser depois do início.'); return; }
      rotuloHorario = fmtHoraCurta(horaInicio) + '–' + fmtHoraCurta(horaFim) + ' (horário específico)';
    } else {
      const slot = horariosDisponiveisNoDia(data).find(function (h) { return h.inicio === selecao; });
      if (!slot) { toast('Escolha um horário válido.'); return; }
      horaInicio = slot.inicio; horaFim = slot.fim; rotuloHorario = slot.label;
    }
    const ocupadas = provasSobrepostas(data, horaInicio, horaFim, novo ? null : id).length;
    if (ocupadas >= PROVA_VAGAS_POR_HORARIO) { toast('Esse horário já está com os ' + PROVA_VAGAS_POR_HORARIO + ' computadores ocupados nesse intervalo. Escolha outro horário.'); return; }
    const campos = {
      data: data, horaInicio: horaInicio, horaFim: horaFim, aluno: aluno,
      ra: $('#pv-ra').value.trim(), curso: $('#pv-curso').value, prova: $('#pv-prova').value.trim(), disciplina: $('#pv-disciplina').value.trim()
    };
    if (novo) { S.provas.push(Object.assign({ id: 'pv' + Date.now().toString(36), criadoEm: new Date().toISOString(), criadoPor: autorAtual() }, campos)); }
    else { const p = S.provas.find(function (x) { return x.id === id; }); if (p) Object.assign(p, campos); }
    LS.set('provas', S.provas);
    registrar(novo ? 'Agendou prova' : 'Editou prova agendada', aluno + ' · ' + L.fmtCurta(data) + ' ' + rotuloHorario);
    fecharDlg(); render(); toast('Prova agendada' + (Sync.configured() ? '' : ' neste navegador'));
  }
  function viewProvas() {
    const verData = V.provaVerData || HOJE;
    const horariosDoDiaVisto = horariosDisponiveisNoDia(verData);
    // Além dos horários padrão de 2h, mostra também qualquer "horário específico" marcado nesse
    // dia que não bate com nenhum deles, pra ele não ficar invisível na agenda do dia.
    const provasDoDiaVisto = (S.provas || []).filter(function (p) { return p.data === verData; });
    const extrasPorChave = {};
    provasDoDiaVisto.forEach(function (p) {
      const jaPadrao = horariosDoDiaVisto.some(function (h) { return h.inicio === p.horaInicio && h.fim === p.horaFim; });
      if (!jaPadrao) extrasPorChave[p.horaInicio + '-' + p.horaFim] = { inicio: p.horaInicio, fim: p.horaFim, label: fmtHoraCurta(p.horaInicio) + '–' + fmtHoraCurta(p.horaFim) + ' (horário específico)' };
    });
    const blocosDoDia = horariosDoDiaVisto.concat(Object.keys(extrasPorChave).sort().map(function (k) { return extrasPorChave[k]; }));
    const agendaDia = blocosDoDia.map(function (h) {
      const ocupantes = provasSobrepostas(verData, h.inicio, h.fim);
      const cheio = ocupantes.length >= PROVA_VAGAS_POR_HORARIO;
      return '<div class="horario-prova' + (cheio ? ' cheio' : '') + '"><b>' + esc(h.label) + '</b> <span class="vagas">' + ocupantes.length + '/' + PROVA_VAGAS_POR_HORARIO + ' vaga(s) ocupada(s)' + (cheio ? ' — esgotado' : '') + '</span>' +
        (ocupantes.length ? ('<div class="ocupantes">' + ocupantes.map(function (p) { return esc(p.aluno) + (p.curso || p.disciplina ? (' (' + [p.curso, p.disciplina].filter(Boolean).map(esc).join(' · ') + ')') : ''); }).join(' · ') + '</div>') : '') +
        '</div>';
    }).join('');
    const todas = (S.provas || []).slice().sort(function (a, b) { return (a.data + a.horaInicio).localeCompare(b.data + b.horaInicio); });
    const futuras = todas.filter(function (p) { return p.data >= HOJE; });
    const visiveis = V.provaPassadas ? todas : futuras;
    const linhas = visiveis.map(function (p) {
      return '<tr><td>' + esc(L.fmtCurta(p.data)) + '</td><td>' + esc(fmtHoraCurta(p.horaInicio)) + '–' + esc(fmtHoraCurta(p.horaFim)) + '</td>' +
        '<td><b>' + esc(p.aluno) + '</b></td><td>' + esc(p.ra || '—') + '</td><td>' + esc(p.curso || '—') + '</td><td>' + esc(p.prova || '—') + '</td><td>' + esc(p.disciplina || '—') + '</td>' +
        '<td><button type="button" class="btn sm" data-act="editar-prova" data-id="' + esc(p.id) + '">Editar</button></td></tr>';
    }).join('');
    return '<div class="topo"><div><h1>Provas agendadas</h1><p>Agendamento de provas presenciais na unidade — ' + PROVA_VAGAS_POR_HORARIO + ' computadores disponíveis por horário (2h cada). Funcionamento: seg a qui 9h–20h, sex 9h–17h, sáb 8h–14h.</p></div>' +
      '<div class="acoes nav-sem"><button type="button" class="btn primario" data-act="novo-prova">Nova prova</button></div></div>' +
      '<section class="bloco">' +
      '<h2>Agenda do dia</h2>' +
      '<div class="filtros"><div><label for="pv-ver-data">Ver vagas do dia</label><input type="date" id="pv-ver-data" data-chg="prova-ver-data" value="' + esc(verData) + '"></div></div>' +
      (horariosDoDiaVisto.length ? ('<div class="horarios-prova">' + agendaDia + '</div>') : '<p class="muted">A unidade fica fechada nesse dia — sem horário de prova disponível.</p>') +
      '</section>' +
      '<section class="bloco">' +
      '<h2>Próximas provas (' + futuras.length + ')</h2>' +
      '<div class="acoes"><label class="check"><input type="checkbox" data-chg="prova-passadas"' + (V.provaPassadas ? ' checked' : '') + '> Mostrar também as já realizadas</label></div>' +
      (visiveis.length ? ('<table class="tabela"><thead><tr><th>Data</th><th>Horário</th><th>Aluno</th><th>RA</th><th>Curso</th><th>Prova</th><th>Disciplina</th><th></th></tr></thead><tbody>' + linhas + '</tbody></table>') : '<div class="vazio">Nenhuma prova agendada.</div>') +
      '</section>';
  }

  /* ---------- Estoque ---------- */
  const ESTOQUE_CATEGORIAS = ['Escritório', 'Cozinha', 'Limpeza', 'Manutenção', 'Papelaria', 'Outro'];
  function viewEstoque() {
    const todos = S.estoque || [];
    const comprar = todos.filter(function (i) { return i.comprar; }).length;
    const grupos = ESTOQUE_CATEGORIAS.map(function (cat) {
      const itens = todos.filter(function (i) { return (i.categoria || 'Outro') === cat; });
      if (!itens.length) return '';
      const linhas = itens.map(function (i) {
        return '<tr' + (i.comprar ? ' class="risco"' : '') + '><td><label class="check"><input type="checkbox" data-chg="estoque-comprar" data-id="' + esc(i.id) + '"' + (i.comprar ? ' checked' : '') + '>' + esc(i.item) + '</label></td>' +
          '<td class="num">' + (i.qtd != null && i.qtd !== '' ? esc(String(i.qtd)) : '—') + '</td>' +
          '<td>' + esc(i.fornecedor || '') + '</td><td>' + (i.preco != null && i.preco !== '' ? 'R$ ' + esc(String(i.preco)) : '') + '</td>' +
          '<td>' + esc(i.obs || '') + '</td>' +
          '<td><button type="button" class="btn sm" data-act="editar-estoque" data-id="' + esc(i.id) + '">Editar</button></td></tr>';
      }).join('');
      return '<section class="bloco" style="margin-bottom:1rem"><h2>' + esc(cat) + '</h2><div class="rolagem"><table class="tabela"><thead><tr><th>Item</th><th class="num">Qtd.</th><th>Fornecedor</th><th>Preço</th><th>Observação</th><th></th></tr></thead><tbody>' + linhas + '</tbody></table></div></section>';
    }).join('');
    return '<div class="topo"><div><h1>Estoque e compras</h1><p>Itens de escritório, cozinha, limpeza, papelaria e manutenção do polo. Marque "Precisa comprar" para não esquecer.</p></div>' +
      '<div class="acoes nav-sem"><button type="button" class="btn primario" data-act="novo-estoque">Novo item</button></div></div>' +
      (comprar ? '<p class="aviso"><b>' + plural(comprar, 'item', 'itens') + '</b> marcado' + (comprar === 1 ? '' : 's') + ' para comprar.</p>' : '') +
      (grupos || '<div class="vazio">Nenhum item cadastrado ainda.</div>');
  }
  function abrirEditarEstoque(id) {
    const novo = !id, i = novo ? null : S.estoque.find(function (x) { return x.id === id; });
    if (!novo && !i) return;
    abrirDlg(cabDlg(novo ? 'Novo item de estoque' : 'Editar item', '') +
      '<div class="corpo" data-id="' + esc(id || '') + '" id="form-estoque"><div class="campos">' +
      '<div class="largo"><label for="es-item">Item</label><input type="text" id="es-item" value="' + esc(i ? i.item : '') + '"></div>' +
      '<div><label for="es-cat">Categoria</label><select id="es-cat">' + ESTOQUE_CATEGORIAS.map(function (c) { return '<option' + (i && i.categoria === c || (!i && c === 'Outro') ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></div>' +
      '<div><label for="es-qtd">Quantidade atual</label><input type="number" id="es-qtd" min="0" step="1" value="' + esc(i && i.qtd != null ? i.qtd : '') + '"></div>' +
      '<div><label for="es-fornecedor">Fornecedor</label><input type="text" id="es-fornecedor" value="' + esc(i ? i.fornecedor : '') + '"></div>' +
      '<div><label for="es-preco">Preço (R$)</label><input type="number" id="es-preco" min="0" step="0.01" value="' + esc(i && i.preco != null ? i.preco : '') + '"></div>' +
      '<div class="largo"><label for="es-obs">Observação</label><input type="text" id="es-obs" value="' + esc(i ? i.obs : '') + '"></div>' +
      '<label class="check"><input type="checkbox" id="es-comprar"' + (i && i.comprar ? ' checked' : '') + '> Precisa comprar</label>' +
      '</div></div>' +
      '<footer><button type="button" class="btn primario" data-act="salvar-estoque">Salvar</button>' + (novo ? '' : '<button type="button" class="btn perigo" data-act="excluir-estoque">Excluir</button>') + '<button type="button" class="btn fim" data-act="fechar">Cancelar</button></footer>');
  }
  function salvarEstoque() {
    const f = $('#form-estoque'); if (!f) return;
    const id = f.dataset.id, novo = !id;
    const item = $('#es-item').value.trim(); if (!item) { toast('Informe o item'); return; }
    const campos = {
      item: item, categoria: $('#es-cat').value, qtd: $('#es-qtd').value === '' ? null : Number($('#es-qtd').value),
      fornecedor: $('#es-fornecedor').value.trim(), preco: $('#es-preco').value === '' ? null : Number($('#es-preco').value),
      obs: $('#es-obs').value.trim(), comprar: $('#es-comprar').checked
    };
    if (novo) { S.estoque.push(Object.assign({ id: 'e' + Date.now().toString(36) }, campos)); }
    else { const i = S.estoque.find(function (x) { return x.id === id; }); if (i) Object.assign(i, campos); }
    LS.set('estoque', S.estoque);
    registrar(novo ? 'Criou item de estoque' : 'Editou item de estoque', item);
    fecharDlg(); render(); toast('Item salvo' + (Sync.configured() ? '' : ' neste navegador'));
  }

  /* ---------- Tarefas administrativas (afazeres) ---------- */
  // Mesma lógica de abas do painel de Leads: Entregues = concluída; Atrasados = passou o prazo e
  // não foi concluída; Resolver até hoje = todo o resto em aberto (prazo hoje, futuro ou sem prazo),
  // ordenado pelo prazo mais próximo primeiro — é a aba "o que falta fazer, com prioridade".
  function tarefaAtrasada(t) { return !t.feito && t.prazo && t.prazo < HOJE; }
  function atualizacoesDaTarefa(t) {
    return (t.atualizacoes || []).slice().sort(function (a, b) { return (b.data || '').localeCompare(a.data || ''); });
  }
  function listaAtualizacoesTarefaHTML(t) {
    const itens = atualizacoesDaTarefa(t);
    if (!itens.length) return '';
    return '<ul class="lista-atividade lista-atualizacoes">' + itens.map(function (a) {
      return '<li><span class="muted small">' + esc(relTempo(a.data)) + '</span> · <b>' + esc(a.autor || 'Alguém') + '</b><div>' + esc(a.texto) + '</div></li>';
    }).join('') + '</ul>';
  }
  function cardTarefa(t) {
    const atrasada = tarefaAtrasada(t);
    const sev = t.feito ? 'ok' : (atrasada ? 'erro' : 'atencao');
    return '<article class="pitem ' + sev + '"><div><h3>' + esc(t.demanda) + (t.origemMaterial ? ' <span class="chip">Material</span>' : '') + '</h3>' +
      '<div class="meta">' + (t.responsavel ? esc(t.responsavel) : 'sem responsável') + (t.data ? ' · a partir de ' + esc(L.fmtCurta(t.data)) : '') + (t.prazo ? ' · prazo ' + esc(L.fmtCurta(t.prazo)) + (atrasada ? ' (atrasado)' : '') : ' · sem prazo') + (t.feito ? ' · concluída' : '') + '</div>' +
      listaAtualizacoesTarefaHTML(t) +
      (t.feito ? '' : ('<div class="campo-atualizacao"><textarea id="taf-att-' + esc(t.id) + '" rows="2" placeholder="Registrar que começou a resolver, ou como está o andamento…"></textarea>' +
        '<button type="button" class="btn sm" data-act="afazer-add-att" data-id="' + esc(t.id) + '">Adicionar atualização</button></div>')) +
      '</div>' +
      '<div class="acoes"><label class="check"><input type="checkbox" data-chg="afazer-feito" data-id="' + esc(t.id) + '"' + (t.feito ? ' checked' : '') + '> Concluída</label>' +
      '<button type="button" class="btn sm" data-act="editar-afazer" data-id="' + esc(t.id) + '">Editar</button></div></article>';
  }
  function tarefasDoDia(iso) { return (S.afazeres || []).filter(function (t) { return t.prazo === iso || (!t.prazo && t.data === iso); }); }
  function viewAfazeresCalendario() {
    const p = V.tarefaMes.split('-').map(Number), primeiro = V.tarefaMes + '-01', inicio = L.mondayOf(primeiro);
    const total = Math.ceil(((L.weekday(primeiro) + 6) % 7 + L.ultimoDia(p[0], p[1])) / 7) * 7;
    let cel = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map(function (d) { return '<div class="cab">' + d + '</div>'; }).join('');
    for (let i = 0; i < total; i++) {
      const d = L.addDays(inicio, i), lista = tarefasDoDia(d), dentro = d.slice(0, 7) === V.tarefaMes;
      const atrasadas = lista.filter(tarefaAtrasada).length, pendentes = lista.filter(function (t) { return !t.feito && !tarefaAtrasada(t); }).length, feitas = lista.filter(function (t) { return t.feito; }).length;
      cel += '<button type="button" class="dia' + (dentro ? '' : ' fora') + (d === HOJE ? ' hoje' : '') + (atrasadas ? ' issue' : '') + '" data-act="tarefa-dia" data-iso="' + d + '" aria-label="' + esc(L.fmtLonga(d)) + ', ' + plural(lista.length, 'tarefa', 'tarefas') + '">' +
        '<span class="num">' + Number(d.slice(8)) + '</span>' +
        (atrasadas ? '<span class="chip material-mini">' + atrasadas + ' atrasada(s)</span>' : '') +
        (pendentes ? '<span class="chip provas-mini">' + pendentes + ' a fazer</span>' : '') +
        (feitas && !atrasadas && !pendentes ? '<span class="chip" style="display:block;margin-top:.15rem;width:fit-content">' + feitas + ' concluída(s)</span>' : '') +
        '</button>';
    }
    return '<div class="topo mes-fixo"><div><h1>' + esc(nomeMes(V.tarefaMes)).replace(/^./, function (c) { return c.toUpperCase(); }) + '</h1><p>Toque em um dia pra ver as tarefas com prazo ali.</p></div>' +
      '<div class="acoes nav-sem"><button type="button" class="btn" data-act="tarefa-mes-prev" aria-label="Mês anterior">‹</button><button type="button" class="btn" data-act="tarefa-mes-hoje">Hoje</button><button type="button" class="btn" data-act="tarefa-mes-next" aria-label="Próximo mês">›</button>' +
      '<button type="button" class="btn primario" data-act="novo-afazer">Nova tarefa</button></div></div>' +
      '<div class="mes">' + cel + '</div>';
  }
  function abrirDiaTarefas(iso) {
    const lista = tarefasDoDia(iso);
    abrirDlg(cabDlg(esc(L.fmtLonga(iso).replace(/^./, function (c) { return c.toUpperCase(); })), plural(lista.length, 'tarefa', 'tarefas')) +
      '<div class="corpo">' + (lista.length ? lista.slice().sort(function (a, b) { return a.feito - b.feito; }).map(cardTarefa).join('') : '<div class="vazio">Sem tarefas com prazo neste dia.</div>') + '</div>' +
      '<footer><button type="button" class="btn" data-act="novo-afazer-dia" data-iso="' + iso + '">Nova tarefa neste dia</button><button type="button" class="btn fim" data-act="fechar">Fechar</button></footer></div>');
  }
  function viewAfazeres() {
    const todas = S.afazeres || [];
    const entregues = todas.filter(function (t) { return t.feito; });
    const atrasados = todas.filter(tarefaAtrasada);
    const hoje = todas.filter(function (t) { return !t.feito && !tarefaAtrasada(t); });
    const aba = V.tarefaAba === 'atrasados' ? 'atrasados' : V.tarefaAba === 'entregues' ? 'entregues' : 'hoje';
    const visiveis = (aba === 'atrasados' ? atrasados : aba === 'entregues' ? entregues : hoje).slice().sort(function (a, b) {
      const pa = a.prazo || a.data || '9999-99-99', pb = b.prazo || b.data || '9999-99-99';
      return pa < pb ? -1 : pa > pb ? 1 : 0;
    });
    const cards = visiveis.map(cardTarefa).join('');
    const calendario = V.tarefaView === 'calendario';
    return '<div class="topo"><div><h1>Tarefas administrativas</h1><p>Lista contínua de demandas da unidade (eventos, matrículas, organização) — quem tem que fazer, até quando, e o andamento de cada uma.</p></div>' +
      '<div class="acoes nav-sem"><button type="button" class="btn primario" data-act="novo-afazer">Nova tarefa</button></div></div>' +
      '<div class="acoes subnav">' +
      '<button type="button" class="btn sm' + (!calendario ? ' on' : '') + '" data-act="tarefa-view" data-view="lista">Lista</button>' +
      '<button type="button" class="btn sm' + (calendario ? ' on' : '') + '" data-act="tarefa-view" data-view="calendario">Calendário</button>' +
      '</div>' +
      (calendario ? viewAfazeresCalendario() : (
        '<div class="acoes subnav">' +
        '<button type="button" class="btn sm' + (aba === 'hoje' ? ' on' : '') + '" data-act="tarefa-aba" data-aba="hoje">Resolver até hoje (' + hoje.length + ')</button>' +
        '<button type="button" class="btn sm' + (aba === 'atrasados' ? ' on' : '') + '" data-act="tarefa-aba" data-aba="atrasados">Atrasados (' + atrasados.length + ')</button>' +
        '<button type="button" class="btn sm' + (aba === 'entregues' ? ' on' : '') + '" data-act="tarefa-aba" data-aba="entregues">Entregues (' + entregues.length + ')</button>' +
        '</div>' +
        '<div class="pend">' + (cards || ('<div class="vazio">Nenhuma tarefa ' + (aba === 'atrasados' ? 'atrasada' : aba === 'entregues' ? 'entregue ainda' : 'por aqui') + '.</div>')) + '</div>'
      ));
  }
  function abrirEditarAfazer(id, isoDefault) {
    const novo = !id, t = novo ? null : S.afazeres.find(function (x) { return x.id === id; });
    if (!novo && !t) return;
    abrirDlg(cabDlg(novo ? 'Nova tarefa' : 'Editar tarefa', '') +
      '<div class="corpo" data-id="' + esc(id || '') + '" id="form-afazer"><div class="campos">' +
      '<div class="largo"><label for="t-demanda">Demanda</label><input type="text" id="t-demanda" value="' + esc(t ? t.demanda : '') + '"></div>' +
      '<div><label for="t-resp">Responsável (quem vai fazer)</label><input type="text" id="t-resp" value="' + esc(t ? t.responsavel : '') + '"></div>' +
      '<div><label for="t-data">Data</label><input type="date" id="t-data" value="' + esc(t ? t.data : '') + '"></div>' +
      '<div><label for="t-prazo">Prazo</label><input type="date" id="t-prazo" value="' + esc(t ? t.prazo : (isoDefault || '')) + '"></div>' +
      (novo ? '' : '<label class="check"><input type="checkbox" id="t-feito"' + (t && t.feito ? ' checked' : '') + '> Concluída</label>') +
      '</div>' +
      (t && atualizacoesDaTarefa(t).length ? ('<div class="largo" style="margin-top:.8rem"><label>Histórico de atualizações</label>' + listaAtualizacoesTarefaHTML(t) + '</div>') : '') +
      '</div>' +
      '<footer><button type="button" class="btn primario" data-act="salvar-afazer">Salvar</button>' + (novo ? '' : '<button type="button" class="btn perigo" data-act="excluir-afazer">Excluir</button>') + '<button type="button" class="btn fim" data-act="fechar">Cancelar</button></footer>');
  }
  function salvarAfazer() {
    const f = $('#form-afazer'); if (!f) return;
    const id = f.dataset.id, novo = !id;
    const demanda = $('#t-demanda').value.trim(); if (!demanda) { toast('Informe a demanda'); return; }
    const campos = { demanda: demanda, responsavel: $('#t-resp').value.trim(), data: $('#t-data').value, prazo: $('#t-prazo').value };
    if (novo) { S.afazeres.push(Object.assign({ id: 't' + Date.now().toString(36), feito: false }, campos)); }
    else { const t = S.afazeres.find(function (x) { return x.id === id; }); if (t) { Object.assign(t, campos); const chk = $('#t-feito'); if (chk) t.feito = chk.checked; } }
    LS.set('afazeres', S.afazeres);
    registrar(novo ? 'Criou tarefa' : 'Editou tarefa', demanda);
    fecharDlg(); render(); toast('Tarefa salva' + (Sync.configured() ? '' : ' neste navegador'));
  }

  /* ---------- Materiais das aulas práticas ----------
     Catálogo fixo (não sincronizado — igual a DATA, vem de materiais-data.js): por curso, fase e
     disciplina, a lista de material de responsabilidade do Polo e a enviada pela Sede, oficina por
     oficina (fonte: portal oficial da sede). Só o que é marcado (comprado/recebido) é estado do
     usuário e vai pro CHAVES_SYNC (materiaisChk) — o catálogo em si nunca muda pelo painel.
     Separado disso, MATERIAIS_ORCAMENTO é só referência de preços/links por curso e semestre (vindo
     da planilha da coordenação), pra orçamento — não tem check, não é a lista oficial. */
  const MAT_SEMANAS_ANTES = 3;
  function materiaCatalogo() { return (window.MATERIAIS_CATALOGO && MATERIAIS_CATALOGO.cursos) || []; }
  function materiaOrcamento() { return (window.MATERIAIS_ORCAMENTO && MATERIAIS_ORCAMENTO.cursos) || []; }
  function chaveMaterial(cursoSlug, fase, discIdx, oficinaId, tipo, itemIdx) { return cursoSlug + '|f' + fase + '|d' + discIdx + '|' + oficinaId + '|' + tipo + '|' + itemIdx; }
  function oficinaTemMaterial(o) { return !!((o.materialPolo && o.materialPolo.length) || (o.materialSede && o.materialSede.length)); }
  /* Casa uma aula do calendário (curso + disciplina, texto livre digitado na planilha de aulas) com
     a disciplina correspondente no catálogo (texto vindo do portal da sede) — por nome normalizado,
     já que são os mesmos nomes oficiais da grade curricular, só podem variar maiúsculas/acentos. Se
     não achar, não gera nada pra essa aula (silencioso: evita tarefa errada por falso positivo). */
  function discCatalogoParaAula(a) {
    const alvo = L.norm(a.curso || '');
    if (!alvo) return null;
    const candidatos = materiaCatalogo().filter(function (c) { const n = L.norm(c.curso); return n === alvo || n.indexOf(alvo) === 0; });
    for (let ci = 0; ci < candidatos.length; ci++) {
      const c = candidatos[ci], fases = c.fases || [];
      for (let fi = 0; fi < fases.length; fi++) {
        const f = fases[fi], discs = f.disciplinas || [];
        for (let di = 0; di < discs.length; di++) {
          if (discs[di].nome && L.norm(discs[di].nome) === L.norm(a.disc || '')) return { curso: c, fase: f, disc: discs[di], discIdx: di };
        }
      }
    }
    return null;
  }
  /* Gera (uma única vez por aula — id estável, não duplica em execuções seguintes) duas tarefas na
     aba Tarefas: verificar a compra com MAT_SEMANAS_ANTES de antecedência, e separar o material
     2 dias antes da aula — só para aulas futuras cuja disciplina tenha material cadastrado. */
  function gerarTarefasMaterial() {
    if (!materiaCatalogo().length || !S.afazeres) return;
    let mudou = false, criadas = 0;
    (D.aulas || []).forEach(function (a) {
      if (!a.datas || !a.datas.length) return;
      const dataAula = a.datas.slice().sort()[0];
      if (dataAula < HOJE) return;
      const achado = discCatalogoParaAula(a);
      if (!achado || !(achado.disc.oficinas || []).some(oficinaTemMaterial)) return;
      const base = achado.disc.nome + ' — ' + a.curso + ' (Fase ' + achado.fase.fase + ')';
      const idVerif = 'mat-compra-' + a.id, idSep = 'mat-separar-' + a.id;
      if (!S.afazeres.some(function (x) { return x.id === idVerif; })) {
        S.afazeres.push({ id: idVerif, demanda: 'Verificar compra de material — ' + base, responsavel: '', data: '', prazo: L.addDays(dataAula, -7 * MAT_SEMANAS_ANTES), feito: false, origemMaterial: 'compra' });
        mudou = true; criadas++;
      }
      if (!S.afazeres.some(function (x) { return x.id === idSep; })) {
        S.afazeres.push({ id: idSep, demanda: 'Separar material — ' + base, responsavel: '', data: '', prazo: L.addDays(dataAula, -2), feito: false, origemMaterial: 'separar' });
        mudou = true; criadas++;
      }
    });
    if (mudou) { LS.set('afazeres', S.afazeres); if (criadas) registrar('Gerou tarefas de material automaticamente', criadas + ' tarefa(s)'); }
  }
  /* ---------- Onde está (índice de materiais do laboratório) ----------
     Catálogo fixo, gerado da planilha "Índice de Materiais – Laboratório Polo 1740". Não sincroniza:
     para mudar um item, atualize a planilha e gere de novo. */
  const ONDE_ITENS = [{"i": "Adaptador de agulha (camisa / holder)", "d": "Cilindro de plástico com abas. A agulha rosqueia no furinho; o tubo roxo encaixa na ponta larga", "o": "Caixa Lab 1 (coleta) – Estante de ferro, prat. 3 · Kits 3 e 4", "x": ""}, {"i": "Agulha 21G", "d": "Agulha de tirar sangue do braço (21G = grossura)", "o": "Caixa Lab 1 (coleta) – Estante de ferro, prat. 3 · Kits 3 e 4", "x": ""}, {"i": "Alça de inoculação", "d": "Palito azul com uma argolinha na ponta", "o": "Kit 6", "x": ""}, {"i": "Álcool 70%", "d": "Álcool comum de limpeza", "o": "Armário branco – Porta 4 · Kit 8", "x": "Qtd: 3 · 3 frascos de 50 ml (Needs). Inflamável: longe de calor"}, {"i": "Álcool 92,8% / 96%", "d": "Álcool forte, frasco grande", "o": "Armário branco – Porta 4 · Kit 8", "x": "Inflamável: longe de calor"}, {"i": "Algodão", "d": "Pacote de bolinhas de algodão", "o": "Insumos Descartáveis", "x": ""}, {"i": "Aparelho de pressão (esfigmomanômetro)", "d": "Estojo preto com braçadeira, bomba e estetoscópio dentro", "o": "Gaveta 2", "x": "Qtd: 1 · Kit pressão + estetoscópio"}, {"i": "Autoteste COVID-19 (antígeno)", "d": "Caixinha G-Tech, teste de nariz", "o": "Caixa Lab 1 (coleta) – Estante de ferro, prat. 3", "x": ""}, {"i": "Azul de metileno 1%", "d": "Líquido azul-escuro", "o": "Armário branco – Porta 4 (caixa de isopor)", "x": ""}, {"i": "Balança (pesar pessoas)", "d": "Balança de vidro de pesar pessoas", "o": "Antropometria", "x": ""}, {"i": "Balança digital de cozinha (Nutrição)", "d": "Balança branca pequena com prato redondo e visor", "o": "Gaveta 4", "x": "Curso de Nutrição"}, {"i": "Balão volumétrico 50 ml", "d": "Garrafinha de vidro com barriga redonda, pescoço comprido e tampa", "o": "Estante de ferro", "x": ""}, {"i": "Bastão de massagem (reflexologia)", "d": "Peça laranja em formato de Y, para pressionar pontos", "o": "Gaveta 2", "x": "Qtd: 1 · Fisioterapia"}, {"i": "Bastão de vidro", "d": "Palito de vidro liso para misturar", "o": "Estante de ferro (dentro dos béqueres grandes)", "x": ""}, {"i": "Béquer 100 ml", "d": "Copo com bico e medida. Temos de plástico (escala azul, empilhados)", "o": "Estante de ferro", "x": "De plástico. Os grandes de vidro são de outro tamanho"}, {"i": "Béquer 50 ml (plástico)", "d": "Copo de plástico com bico e medida", "o": "Estante de ferro", "x": ""}, {"i": "Béquer 50 ml (vidro)", "d": "Copo com bico e medida, tamanho menor", "o": "Estante de ferro", "x": ""}, {"i": "Béquer 500 ml (vidro)", "d": "Copo de vidro grande com bico e escala até 500 ml", "o": "Estante de ferro – prateleira 'Cuidado, Frágil' · reserva no Armário 3, parte de baixo", "x": "Qtd: 32 · 16 em uso + 16 de reserva (2 caixas de papelão)"}, {"i": "Bicarbonato de sódio PA", "d": "Frasco plástico branco de tampa azul, pó branco (Nox)", "o": "Armário branco – Porta 4", "x": ""}, {"i": "Blocos de montar", "d": "Blocos grandes de espuma amarela, embalados em plástico", "o": "Estante de ferro · Kit 7", "x": ""}, {"i": "Blood Stop / Curativo pós-coleta", "d": "Adesivo redondo para o braço depois de tirar sangue (caixa Descarpack 500 un)", "o": "Gaveta 3 (microscopia) · Kits 3 e 4", "x": "Qtd: 1 · 1 caixa de 500 un. Blood Stop e Curativo pós-coleta são a mesma coisa"}, {"i": "Bolinhas", "d": "Kit de bolinhas", "o": "Kit 7 · avulsas na Caixa Pedagogia – Armário branco, Porta 2", "x": "Qtd: 2 · 2 bolinhas de borracha extras (rosa e laranja) na Pedagogia"}, {"i": "Câmara de Neubauer", "d": "Lâmina de vidro grossa com risquinhos no meio, para contar células", "o": "Não encontrada", "x": "Procurar"}, {"i": "Canetinha hidrocor (12 cores)", "d": "Estojo de canetinhas grossas Leo&Leo", "o": "Caixa Pedagogia – Armário branco, Porta 2", "x": "Qtd: 2 · 2 estojos"}, {"i": "Coletor universal", "d": "Potinho de exame de urina com tampa de rosca", "o": "Caixa Lab 2 (tubos e pipetas) – Estante de ferro, prat. 3", "x": ""}, {"i": "Cones e acessórios", "d": "Cones de treino", "o": "Kit 7", "x": ""}, {"i": "Copos de plástico", "d": "Copos descartáveis", "o": "Insumos Descartáveis", "x": ""}, {"i": "Corante azul / vermelho", "d": "Frasquinhos conta-gotas de líquido vermelho e azul, lacrados", "o": "Armário branco – Porta 4 (caixa de isopor) · Kit 1", "x": "Qtd: 2 · Usados na aula de Preparo e Diluição de Soluções"}, {"i": "Cotonete (haste flexível)", "d": "Caixa Cottonbaby", "o": "Caixa Lab 1 (coleta) – Estante de ferro, prat. 3 · Kit 2", "x": ""}, {"i": "Cronômetro digital", "d": "Cronômetro preto com visor digital e cordão", "o": "Gaveta 5", "x": "Qtd: 2 · Educação Física / Fisioterapia"}, {"i": "Dentes soltos (modelo anatômico)", "d": "Saquinho pequeno com dentes de plástico brancos", "o": "Gaveta 5", "x": ""}, {"i": "Detergente neutro", "d": "Detergente comum", "o": "Armário branco – Porta 4", "x": "Qtd: 2 · 2 garrafas (Ypê)"}, {"i": "Esponjas", "d": "Kit de esponjas", "o": "Kit 7", "x": ""}, {"i": "Estadiômetro", "d": "Aparelho azul escrito \"Height 200 cm\" que mede altura", "o": "Antropometria", "x": ""}, {"i": "Estante para tubos", "d": "Grade amarela/laranja cheia de furos", "o": "Estante de ferro (já montadas)", "x": ""}, {"i": "Estetoscópio Rappaport", "d": "Aparelho de ouvir coração e pulmão, caixa azul", "o": "Gaveta 2", "x": ""}, {"i": "Garrote (torniquete elástico)", "d": "Faixa elástica que aperta o braço para a veia aparecer (laranja e azul com trava)", "o": "Caixa Lab 1 (coleta) – Estante de ferro, prat. 3", "x": "Qtd: 2 · Validade: 10/2029 · Usado na coleta de sangue"}, {"i": "Gaze", "d": "Compressa de tecido branco quadriculado", "o": "Insumos Descartáveis", "x": ""}, {"i": "Gelatina incolor", "d": "Sachê de gelatina sem sabor (vira o meio onde a bactéria cresce)", "o": "Kit 6", "x": ""}, {"i": "Glicosímetro (G-Tech)", "d": "Aparelhinho de medir glicose (açúcar no sangue)", "o": "Gaveta 2", "x": "Qtd: 2 · Usa tiras e lancetas próprias"}, {"i": "Jaleco / avental descartável", "d": "Avental de TNT branco", "o": "Insumos Descartáveis", "x": ""}, {"i": "Kit coloração de Gram", "d": "4 tubos de tampa azul com líquido roxo, marrom e transparente", "o": "Kit 2", "x": ""}, {"i": "Kit panótico rápido (Rápido 1, 2 e 3)", "d": "Frascos 500 ml: verde (1 – fixador), vermelho (2), azul (3)", "o": "Armário branco – Porta 4", "x": "Rápido 1 tem metanol (inflamável). Conferir validade"}, {"i": "Lâmina para microscopia", "d": "Retângulo de vidro do tamanho de um dedo, caixa com 50", "o": "Gaveta 3 (microscopia) · Kits 2, 3 e 4", "x": ""}, {"i": "Lamínula", "d": "Vidrinho bem fino (quadrado ou redondo) que cobre a lâmina", "o": "Gaveta 3 (microscopia) · Kits 2, 3 e 4", "x": ""}, {"i": "Lanceta (G-Tech)", "d": "Agulhinha de furar o dedo (caixa G-Tech)", "o": "Caixa Lab 1 (coleta) – Estante de ferro, prat. 3 · Kit 3", "x": ""}, {"i": "Lanceta de segurança (Descarpack 28G)", "d": "Caixa azul-clara, 100 un. Agulhinha de furar o dedo com proteção", "o": "Gaveta 2", "x": "Qtd: 100 · Lancetas G-Tech ficam na Caixa Lab 1"}, {"i": "Lixas", "d": "Kit de lixas", "o": "Kit 7", "x": ""}, {"i": "Lugol (2% e 5%)", "d": "Frasco marrom, líquido cor de iodo", "o": "Armário branco – Porta 4 (caixa de isopor)", "x": "Proteger da luz. Corante do Gram"}, {"i": "Luva de procedimento (M)", "d": "Luva azul descartável", "o": "Insumos Descartáveis · todos os kits", "x": ""}, {"i": "Máscara descartável", "d": "Máscara tripla branca (Medix)", "o": "Insumos Descartáveis · Kits 4, 7 e 8", "x": ""}, {"i": "Massinha de modelar", "d": "Caixa de massinha colorida", "o": "Kit 7 · avulsa na Caixa Pedagogia – Armário branco, Porta 2", "x": "Qtd: 2 · 2 caixas avulsas"}, {"i": "Meias de reflexologia podal", "d": "Par de meias brancas com o mapa dos pontos do pé desenhado em azul", "o": "Gaveta 2", "x": "Qtd: 1 · Fisioterapia"}, {"i": "Modelo anatômico – coração", "d": "Coração de plástico com suporte", "o": "Modelos anatômicos", "x": ""}, {"i": "Óleo de imersão", "d": "Frasquinho de óleo transparente", "o": "Kit 2", "x": ""}, {"i": "Palito de dente", "d": "Caixinha amarela Paraná, 200 unidades", "o": "Caixa Lab 2 (tubos e pipetas) – Estante de ferro, prat. 3", "x": "Qtd: 3 · 3 caixas de 200 un"}, {"i": "Palitos de sorvete", "d": "Palitos de madeira", "o": "Caixa Lab 2 (tubos e pipetas) – Estante de ferro, prat. 3 · Kit 8", "x": ""}, {"i": "Papel alumínio", "d": "Rolo laranja (Mello)", "o": "Armário branco – Porta 1", "x": "Qtd: 1"}, {"i": "Parasitofiltro", "d": "Copinho branco com gaze (exame de fezes)", "o": "Gaveta 3 (microscopia)", "x": "Qtd: 100 · Validade: 08/2028 · 1 pacote de 100 un."}, {"i": "Peças soltas dos modelos anatômicos", "d": "Saquinhos com partes de órgãos (vermelhas com vasos azuis)", "o": "Gaveta 5", "x": ""}, {"i": "Pente", "d": "Pentes de plástico (2 pretos e 1 azul)", "o": "Gaveta 5", "x": "Qtd: 3 · Terapia Ocupacional"}, {"i": "Pera de borracha (pipetador de 3 vias)", "d": "Bolinha vermelha de borracha com 3 saídas, encaixa na pipeta de vidro", "o": "Gaveta 2", "x": "Qtd: 2"}, {"i": "Pipeta graduada 2 / 5 / 10 ml", "d": "Canudo comprido de vidro com risquinhos", "o": "Gaveta 6 (pipetas de vidro)", "x": "Pipetas de vidro de vários tamanhos"}, {"i": "Pipeta Pasteur (3 ml)", "d": "Conta-gotas de plástico com bolinha na ponta", "o": "Caixa Lab 2 (tubos e pipetas) – Estante de ferro, prat. 3 · Kits 2, 4 e 8", "x": ""}, {"i": "Pipetador Pi-Pump 2 ml (Perfecta)", "d": "Caixa azul-turquesa; encaixa na pipeta graduada de 2 ml", "o": "Gaveta 2", "x": "Qtd: 1"}, {"i": "Pipetador tipo pump (verde/azul)", "d": "Peça com rodinha serrilhada que encaixa na pipeta e puxa o líquido", "o": "Gaveta 2", "x": ""}, {"i": "Pisseta 250 ml", "d": "Frasco de plástico com bico curvo azul, para esguichar água ao lavar lâminas (Nalgon)", "o": "Estante de ferro", "x": "Qtd: 1 · Encher com água destilada e etiquetar"}, {"i": "Placa de Petri", "d": "Tampinhas redondas, rasas e transparentes", "o": "Estante de ferro · Kit 6", "x": "Avulsas ficam empilhadas com tampa na estante de ferro"}, {"i": "Ponteira amarela", "d": "Pontinha cônica de plástico amarelo", "o": "Caixa Lab 2 (tubos e pipetas) – Estante de ferro, prat. 3 · conferir", "x": ""}, {"i": "Proveta 25 ml", "d": "Tubo alto e fino com pezinho vermelho", "o": "Estante de ferro", "x": ""}, {"i": "Proveta 50 ml", "d": "Tubo alto e fino com pezinho azul", "o": "Estante de ferro", "x": ""}, {"i": "Rodinhas das macas", "d": "Rodízios de reposição das macas", "o": "Gaveta 5", "x": ""}, {"i": "Saco branco infectante", "d": "Saco de lixo branco para material com sangue", "o": "Armário branco – Porta 1 · Kits 3 e 4", "x": "Sacos de 15 litros. Só para material com sangue ou contaminado"}, {"i": "Seringa de insulina 1 ml com agulha", "d": "Seringa pequena, embalada uma a uma em papel (Descarpack)", "o": "Caixa Lab 1 (coleta) – Estante de ferro, prat. 3", "x": "Agulha usada vai na caixa de perfurocortante"}, {"i": "Solução de Hayem", "d": "Frasquinho branco escrito à mão", "o": "Armário branco – Porta 4 (caixa de isopor) · Kit 4", "x": "Conferir validade (rótulo apagado)"}, {"i": "Solução de Turk", "d": "Frasquinho de líquido azul escrito à mão", "o": "Armário branco – Porta 4 (caixa de isopor) · Kit 4", "x": "Conferir validade (rótulo apagado)"}, {"i": "Solução salina 0,9% / Cloreto de sódio 0,9%", "d": "Soro fisiológico em ampolas plásticas de 10 ml (Equiplex, faixa amarela)", "o": "Caixa Lab 1 (coleta) – Estante de ferro, prat. 3 · Kit 8", "x": "Validade: 08/2027 e 09/2027 · Mesma coisa: salina 0,9% = cloreto de sódio 0,9% = soro fisiológico"}, {"i": "Soro Anti-A (tipagem sanguínea)", "d": "Frasco conta-gotas 10 ml, caixa azul-marinho Ebram", "o": "Geladeira (2 a 8 °C)", "x": "Ficou fora da geladeira: não usar até o professor confirmar"}, {"i": "Soro Anti-B (tipagem sanguínea)", "d": "Frasco conta-gotas 10 ml, caixa azul-marinho Ebram", "o": "Geladeira (2 a 8 °C)", "x": "Ficou fora da geladeira: não usar até o professor confirmar"}, {"i": "Soro Anti-D / Anti-Rho (tipagem sanguínea)", "d": "Frasco conta-gotas 10 ml, caixa azul-marinho Ebram", "o": "Geladeira (2 a 8 °C)", "x": "Ficou fora da geladeira: não usar até o professor confirmar"}, {"i": "Swab estéril (coleta de amostra)", "d": "Haste de plástico com ponta de algodão, em envelope de papel individual (Absorve)", "o": "Caixa Lab 1 (coleta) – Estante de ferro, prat. 3", "x": "Validade: 11/2030 · Estéril: não abrir o envelope antes do uso"}, {"i": "Teste de gravidez", "d": "Caixinha de teste rápido", "o": "Caixa Lab 1 (coleta) – Estante de ferro, prat. 3", "x": ""}, {"i": "Tinta guache", "d": "Caixa de tinta guache colorida", "o": "Caixa Pedagogia – Armário branco, Porta 2", "x": ""}, {"i": "Tiras de glicemia (G-Tech)", "d": "Caixinha pequena de tiras que vão no glicosímetro", "o": "Gaveta 2", "x": "Conferir validade na caixa"}, {"i": "Tripé", "d": "Tripé usado no laboratório", "o": "Gaveta 5", "x": "Qtd: 2"}, {"i": "Tubo de poliestireno 5 ml", "d": "Tubinho transparente simples, sem tampa", "o": "Kits 3 e 4", "x": ""}, {"i": "Tubo EDTA (tampa roxa)", "d": "Tubinho de coleta de sangue com tampa roxa", "o": "Caixa Lab 1 (coleta) – Estante de ferro, prat. 3 · Kits 3 e 4", "x": "Conferir validade antes da aula"}, {"i": "Tubo Falcon 15 ml", "d": "Tubo fino de plástico com tampa de rosca e ponta em cone", "o": "Caixa Lab 2 (tubos e pipetas) – Estante de ferro, prat. 3 · Kits 1 e 8", "x": "Qtd: 40 · Validade: 02/2028 · 1 pacote fechado, estéril"}, {"i": "Tubo Falcon 50 ml", "d": "Tubo grosso com tampa de rosca, ponta em cone, escrito \"50 mL\"", "o": "Caixa Lab 2 (tubos e pipetas) – Estante de ferro, prat. 3", "x": ""}, {"i": "Violeta genciana 1%", "d": "Frasco 30 ml, líquido roxo (Uniphar)", "o": "Armário branco – Porta 4 (caixa de isopor)", "x": "Corante do Gram"}];
  const ONDE_LUGARES = [{"l": "Gaveta 2 · Aparelhos", "c": "Aparelho de pressão com estetoscópio, estetoscópio Rappaport, glicosímetros e tiras, peras de borracha, pipetadores (pump verde e Pi-Pump 2 ml), lancetas de segurança Descarpack, meias de reflexologia, bastão de massagem"}, {"l": "Gaveta 3 · Microscopia", "c": "Lâminas, lamínulas, parasitofiltros, curativo pós-coleta"}, {"l": "Gaveta 4 · Nutrição", "c": "Balanças do curso de Nutrição"}, {"l": "Gaveta 5 · Diversos", "c": "2 tripés, 2 cronômetros, 3 pentes, peças soltas dos modelos anatômicos (com saquinho de dentes), rodinhas das macas"}, {"l": "Gaveta 6 · Pipetas de vidro", "c": "Pipetas de vidro de vários tamanhos (em caixa com plástico)"}, {"l": "Armário branco · Porta 1", "c": "Cesto de kits de aula, papel alumínio, sacos de lixo infectante (15 L)"}, {"l": "Armário branco · Porta 2", "c": "Cesto de kits de aula, Caixa Pedagogia"}, {"l": "Armário 3 · parte de baixo", "c": "2 caixas de papelão com 16 béqueres de vidro 500 ml de reserva"}, {"l": "Armário branco · Porta 4 · Reagentes (inflamável)", "c": "Álcool 70% e 92,8%, Rápido 1, 2 e 3 (panótico), bicarbonato de sódio, 2 detergentes, caixa de isopor de corantes"}, {"l": "Porta 4 · Caixa de isopor (corantes)", "c": "Azul de metileno, violeta genciana, lugol 2% e 5%, solução de Turk, solução de Hayem, corantes vermelho e azul"}, {"l": "Caixa Lab 1 · Coleta (estante de ferro, prat. 3)", "c": "Swabs, seringas de insulina, adaptadores de agulha, garrotes, lancetas G-Tech, tubos roxos EDTA, soro fisiológico (ampolas), cotonetes, testes rápidos (COVID e gravidez)"}, {"l": "Caixa Lab 2 · Tubos e pipetas (estante de ferro, prat. 3)", "c": "Tubos Falcon 15 e 50 ml, pipetas Pasteur, coletores universais, palitos de sorvete, palitos de dente"}, {"l": "Insumos Descartáveis", "c": "Luvas, máscaras, aventais/jalecos, algodão, gaze, copos de plástico"}, {"l": "Caixa Pedagogia (Porta 2)", "c": "Tinta guache, massinha, canetinhas hidrocor, bolinhas de borracha"}, {"l": "Estante de ferro", "c": "Prateleira \"Cuidado, Frágil\": 16 béqueres de vidro 500 ml, balão volumétrico, provetas, bastões de vidro, béqueres de plástico 50 e 100 ml, estantes de tubos montadas, placas de Petri, pisseta, blocos de espuma (TO)"}, {"l": "Kits de aula prática (cestos nas portas 1 e 2)", "c": "Kit 2 Esfregaço e Gram · Kit 3 Coleta de esfregaço e Gram · Kit 4 Hemácias e leucócitos (Neubauer, 2 sacos) · Kit 6 Plaqueamento de bactérias · Kit 7 1º sem. Terapia Ocupacional · Kit 8 1º sem. Fisioterapia. Os Kits 1 e 5 não são montados: os itens ficam nos lugares fixos acima"}, {"l": "Geladeira (2 a 8 °C)", "c": "Soros Anti-A, Anti-B e Anti-D (tipagem sanguínea). Ficaram fora da geladeira: não usar até o professor confirmar"}, {"l": "Antropometria", "c": "Balança de pesar pessoas, estadiômetro"}, {"l": "Modelos anatômicos", "c": "Coração, esqueletos"}];
  const semAcento = function (t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
  // Mesmas cores das etiquetas impressas: gavetas azul, portas verde, reagentes vermelho etc.
  function corOnde(o) {
    const t = semAcento(o);
    if (t.indexOf('porta 4') >= 0) return { fundo: '#fbe4dd', texto: '#9a2f17' };
    if (t.indexOf('geladeira') === 0) return { fundo: '#dcedfb', texto: '#155a8a' };
    if (t.indexOf('gaveta') === 0) return { fundo: '#dde8f3', texto: '#1f4e79' };
    if (t.indexOf('caixa lab') === 0) return { fundo: '#dde8f3', texto: '#1f4e79' };
    if (t.indexOf('insumos') === 0) return { fundo: '#e1efdc', texto: '#2e6b2e' };
    if (t.indexOf('pedagogia') >= 0) return { fundo: '#ece2f4', texto: '#6a3d8f' };
    if (t.indexOf('armario') === 0 || t.indexOf('kit') === 0) return { fundo: '#d9efea', texto: '#0f6b5c' };
    if (t.indexOf('estante') === 0) return { fundo: '#fdf0d5', texto: '#8a5a00' };
    if (t.indexOf('nao encontrad') === 0) return { fundo: '#fff4c2', texto: '#7a5a00' };
    return { fundo: '#eef1f0', texto: '#33424a' };
  }
  function renderOndeResultados(q) {
    const termos = semAcento(q).split(/\s+/).filter(Boolean);
    const lista = ONDE_ITENS.filter(function (it) {
      if (!termos.length) return true;
      const alvo = semAcento(it.i + ' ' + it.d + ' ' + it.o + ' ' + it.x);
      return termos.every(function (t) { return alvo.indexOf(t) >= 0; });
    });
    if (!lista.length) return '<div class="vazio">Nada encontrado para "' + esc(q) + '". Tente outro nome (ex.: soro, lâmina, tubo roxo) ou veja a lista por lugar abaixo. Se o item não estiver aqui, avise a coordenação.</div>';
    const linhas = lista.map(function (it) {
      const c = corOnde(it.o);
      return '<tr><td><b>' + esc(it.i) + '</b><div class="muted small">' + esc(it.d) + '</div></td><td style="background:' + c.fundo + ';border-bottom-color:#fff"><b style="color:' + c.texto + '">' + esc(it.o) + '</b>' + (it.x ? '<div class="small" style="color:#3d4a50">' + esc(it.x) + '</div>' : '') + '</td></tr>';
    }).join('');
    return '<p class="muted small">' + plural(lista.length, 'item', 'itens') + (termos.length ? ' encontrado' + (lista.length === 1 ? '' : 's') : ' no laboratório') + '</p>' +
      '<div class="rolagem"><table class="tabela"><thead><tr><th style="width:52%">Item · como reconhecer</th><th>Onde está</th></tr></thead><tbody>' + linhas + '</tbody></table></div>';
  }
  function viewOnde() {
    const q = V.ondeQ || '';
    const lugares = ONDE_LUGARES.map(function (l) { return '<details class="guia"><summary>' + esc(l.l) + '</summary><p>' + esc(l.c) + '</p></details>'; }).join('');
    return '<div class="topo"><div><h1>Onde está</h1><p>Onde fica cada material do laboratório. Quando um professor ou a sede pedir um item, procure aqui pelo nome antes de comprar ou pedir: muitas vezes já temos.</p></div></div>' +
      '<label class="sr" for="onde-q">Procurar material</label><input type="text" id="onde-q" placeholder="Ex.: soro fisiológico, lâmina, tubo roxo, garrote…" value="' + esc(q) + '" style="font-size:1rem;padding:.7rem .9rem;margin-bottom:1rem" autofocus>' +
      '<div id="onde-resultados">' + renderOndeResultados(q) + '</div>' +
      '<section class="bloco" style="margin-top:1rem"><h2>Por lugar</h2><p class="muted small">O que tem em cada gaveta, porta e caixa (igual às etiquetas).</p>' + lugares + '</section>';
  }
  function viewMateriais() {
    const sub = V.matSub === 'orcamento' ? 'orcamento' : 'check';
    const cabeca = '<div class="topo"><div><h1>Materiais das aulas práticas</h1><p>O que é responsabilidade do polo comprar e o que a sede envia, por curso e disciplina — lista oficial da sede, pra separar do que os professores sugerem a mais.</p></div></div>' +
      '<div class="acoes subnav">' +
      '<button type="button" class="btn sm' + (sub === 'check' ? ' on' : '') + '" data-act="mat-sub" data-sub="check">Checklist por disciplina</button>' +
      '<button type="button" class="btn sm' + (sub === 'orcamento' ? ' on' : '') + '" data-act="mat-sub" data-sub="orcamento">Orçamento de referência</button>' +
      '</div>';
    return cabeca + (sub === 'orcamento' ? viewMateriaisOrcamento() : viewMateriaisCheck());
  }
  function viewMateriaisCheck() {
    const cursos = materiaCatalogo();
    if (!cursos.length) return '<div class="vazio">Catálogo de materiais não carregado.</div>';
    const curso = cursos.find(function (c) { return c.slug === V.matCurso; }) || cursos[0];
    const fases = curso.fases || [];
    const selCurso = '<select id="mat-curso" data-chg="matCurso">' + cursos.map(function (c) { return '<option value="' + esc(c.slug) + '"' + (c.slug === curso.slug ? ' selected' : '') + '>' + esc(c.curso) + '</option>'; }).join('') + '</select>';

    // Lista de disciplinas com material, de todas as fases, pra pular direto sem descer a página.
    const discsComMaterial = [];
    fases.forEach(function (f) {
      (f.disciplinas || []).forEach(function (disc, discIdx) {
        if ((disc.oficinas || []).some(oficinaTemMaterial)) discsComMaterial.push({ fase: f.fase, discIdx: discIdx, nome: disc.nome });
      });
    });
    const discValor = function (d) { return d.fase + '|' + d.discIdx; };
    const matDiscAtual = discsComMaterial.some(function (d) { return discValor(d) === V.matDisc; }) ? V.matDisc : '';
    const selDisc = '<select id="mat-disc" data-chg="matDisc"><option value="">Todas as disciplinas</option>' +
      discsComMaterial.map(function (d) { return '<option value="' + esc(discValor(d)) + '"' + (discValor(d) === matDiscAtual ? ' selected' : '') + '>Fase ' + d.fase + ' — ' + esc(d.nome) + '</option>'; }).join('') + '</select>';

    const faseSel = matDiscAtual ? Number(matDiscAtual.split('|')[0]) : V.matFase;
    const botFases = '<div class="acoes subnav" style="margin-top:.5rem">' +
      '<button type="button" class="btn sm' + (faseSel == null ? ' on' : '') + '" data-act="mat-fase" data-fase="">Todas as fases</button>' +
      fases.map(function (f) { return '<button type="button" class="btn sm' + (faseSel === f.fase ? ' on' : '') + '" data-act="mat-fase" data-fase="' + f.fase + '">Fase ' + f.fase + '</button>'; }).join('') +
      '</div>';
    const fasesVisiveis = faseSel == null ? fases : fases.filter(function (f) { return f.fase === faseSel; });
    const discIdxFiltro = matDiscAtual ? Number(matDiscAtual.split('|')[1]) : null;

    let totalPolo = 0, feitasPolo = 0, totalSede = 0, feitasSede = 0;
    const cards = [];
    fasesVisiveis.forEach(function (f) {
      (f.disciplinas || []).forEach(function (disc, discIdx) {
        if (discIdxFiltro != null && discIdx !== discIdxFiltro) return;
        const ofs = (disc.oficinas || []).filter(oficinaTemMaterial);
        if (!ofs.length) return;
        const itemLinha = function (tipo, texto, idx, of) {
          const key = chaveMaterial(curso.slug, f.fase, discIdx, of.id, tipo, idx);
          const chk = S.materiaisChk[key];
          if (tipo === 'polo') { totalPolo++; if (chk) feitasPolo++; } else { totalSede++; if (chk) feitasSede++; }
          return '<label class="check"><input type="checkbox" data-chg="mat-item" data-tipo="' + tipo + '" data-key="' + esc(key) + '"' + (chk ? ' checked' : '') + '> ' + esc(texto) + (chk && chk.por ? (' <span class="muted small">— ' + esc(chk.por) + '</span>') : '') + '</label>';
        };
        const blocos = ofs.map(function (of) {
          const colPolo = of.materialPolo.length ? of.materialPolo.map(function (texto, idx) { return itemLinha('polo', texto, idx, of); }).join('') : '<p class="muted small">Sem material do polo nesta oficina.</p>';
          const colSede = of.materialSede.length ? of.materialSede.map(function (texto, idx) { return itemLinha('sede', texto, idx, of); }).join('') : '<p class="muted small">A sede não envia material pra esta oficina.</p>';
          return '<div class="oficina"><h4>' + esc(of.nome || ('Oficina ' + of.numero + (of.opcao ? ' · opção ' + of.opcao : ''))) + '</h4>' +
            '<div class="campos"><div><label>Material do Polo</label>' + colPolo + '</div><div><label>Material da Sede</label>' + colSede + '</div></div></div>';
        }).join('');
        cards.push('<section class="bloco"><h3>' + esc(disc.nome) + (disc.obrigatoria === false ? ' <span class="chip">eletiva</span>' : '') + '</h3>' + blocos + '</section>');
      });
    });
    const resumo = '<p class="muted small">' + feitasPolo + '/' + totalPolo + ' itens de polo comprados · ' + feitasSede + '/' + totalSede + ' itens de sede recebidos nesta seleção</p>';
    return '<div class="campos" style="margin-top:.6rem"><div><label for="mat-curso">Curso</label>' + selCurso + '</div><div><label for="mat-disc">Disciplina</label>' + selDisc + '</div></div>' + botFases + resumo +
      (cards.length ? cards.join('') : '<div class="vazio">Nenhuma oficina com material cadastrado nesta fase.</div>');
  }
  function viewMateriaisOrcamento() {
    const cursos = materiaOrcamento();
    if (!cursos.length) return '<div class="vazio">Planilha de orçamento não carregada.</div>';
    const curso = cursos.find(function (c) { return c.slug === V.matOrcCurso; }) || cursos[0];
    const selCurso = '<select id="mat-orc-curso" data-chg="matOrcCurso">' + cursos.map(function (c) { return '<option value="' + esc(c.slug) + '"' + (c.slug === curso.slug ? ' selected' : '') + '>' + esc(c.curso) + '</option>'; }).join('') + '</select>';
    const fmtRS = function (n) { return (typeof n === 'number') ? ('R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })) : '—'; };
    const tabelaItens = function (itens) {
      if (!itens.length) return '<p class="muted small">Sem itens.</p>';
      return '<table class="tabela" style="margin-top:.5rem"><thead><tr><th>Item</th><th>Tipo</th><th>Qtd</th><th>Preço unit.</th><th>Total</th><th></th></tr></thead><tbody>' +
        itens.map(function (it) {
          return '<tr><td>' + esc(it.item) + '</td><td>' + esc(it.tipo || '') + '</td><td>' + (it.quantidade != null ? esc(String(it.quantidade)) : '—') + '</td><td>' + fmtRS(it.precoUnitario) + '</td><td>' + fmtRS(it.precoTotal) + '</td><td>' + (it.link ? ('<a href="' + esc(it.link) + '" target="_blank" rel="noopener">link</a>') : '') + '</td></tr>';
        }).join('') + '</tbody></table>';
    };
    const blocosSem = (curso.semestres || []).map(function (s) {
      const totalCusto = s.itens.reduce(function (acc, it) { return acc + (typeof it.precoTotal === 'number' ? it.precoTotal : 0); }, 0);
      return '<section class="bloco"><h3>' + s.semestre + 'º semestre <span class="muted small">(' + fmtRS(totalCusto) + ')</span></h3>' + tabelaItens(s.itens) + '</section>';
    }).join('');
    const blocoSemSem = (curso.semSemestreDefinido || []).length ? ('<section class="bloco"><h3>Sem semestre definido na planilha</h3><p class="muted small">Itens de uma planilha de orçamento geral do curso, sem indicação de qual semestre usa — pode ter alguma sobreposição com as listas acima.</p>' + tabelaItens(curso.semSemestreDefinido) + '</section>') : '';
    return '<div class="campos" style="margin-top:.6rem"><div><label for="mat-orc-curso">Curso</label>' + selCurso + '</div></div>' +
      '<p class="muted small">Referência de preços e links de compra, vindos da planilha da coordenação — não é a lista oficial de responsabilidade (essa fica na aba Checklist por disciplina).</p>' +
      (blocosSem || '<div class="vazio">Sem dados de orçamento pra este curso.</div>') + blocoSemSem;
  }

  /* ---------- Conferência ---------- */
  function sigIssue(i) { return (i.aulaId || i.aulaIds.join(',')) + '|' + i.tipo + '|' + i.msg; }
  function viewConferencia() {
    const porData = D.issues.filter(function (i) { return V.passado || i.fim >= HOJE; });
    const passadas = D.issues.length - D.issues.filter(function (i) { return i.fim >= HOJE; }).length;
    const ignoradas = porData.filter(function (i) { return S.ignorados[sigIssue(i)]; }).length;
    const todos = porData.filter(function (i) { return V.verIgnorados || !S.ignorados[sigIssue(i)]; });
    const itens = []; const porAula = {};
    todos.forEach(function (i) {
      if (i.tipo === 'conflito-prof') { itens.push({ iso: i.iso, sev: i.sev, ids: i.aulaIds, titulo: 'Professor em duas aulas ao mesmo tempo', aulas: i.aulaIds.map(function (id) { return D.porId[id]; }), issues: [i], conflito: true }); return; }
      if (i.tipo === 'conflito-sala' || i.tipo === 'sala-capacidade') { itens.push({ iso: i.iso, sev: i.sev, ids: i.aulaIds, titulo: i.tipo === 'conflito-sala' ? 'Duas aulas na mesma sala' : 'Mais aulas do que salas', aulas: i.aulaIds.map(function (id) { return D.porId[id]; }), issues: [i], conflitoSala: true }); return; }
      if (!porAula[i.aulaId]) { const a = D.porId[i.aulaId]; porAula[i.aulaId] = { iso: i.iso, sev: 'atencao', ids: [a.id], titulo: a.disc, aulas: [a], issues: [] }; itens.push(porAula[i.aulaId]); }
      const it = porAula[i.aulaId]; it.issues.push(i); if (i.sev === 'erro') it.sev = 'erro'; if (i.iso < it.iso) it.iso = i.iso;
    });
    // Aulas de cursos diferentes com o mesmo problema viram um só cartão
    const unidos = []; const porSig = {};
    itens.forEach(function (it) {
      if (it.conflito || it.conflitoSala) { unidos.push(it); return; }
      const a = it.aulas[0], sig = [L.norm(a.disc), a.datasTxt, a.horarioTxt, a.prof, a.diaTxt, it.issues.map(function (i) { return i.msg; }).join(';')].join('|');
      if (porSig[sig]) { porSig[sig].ids = porSig[sig].ids.concat(it.ids); porSig[sig].aulas = porSig[sig].aulas.concat(it.aulas); } else { porSig[sig] = it; unidos.push(it); }
    });
    itens.length = 0; unidos.forEach(function (u) { itens.push(u); });
    itens.sort(function (a, b) { return (a.sev === 'erro' ? 0 : 1) - (b.sev === 'erro' ? 0 : 1) || (a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : 0); });
    const nErro = itens.filter(function (i) { return i.sev === 'erro'; }).length;
    const lista = itens.map(function (it) {
      const a0 = it.aulas[0];
      const cursos = Array.from(new Set(it.aulas.map(function (a) { return a.cursoCurto; })));
      return '<article class="pitem ' + it.sev + '"><div><h3>' + esc(it.titulo) + '</h3><div class="meta">' + esc(cursos.join(', ')) + (a0 && !it.conflito && !it.conflitoSala ? ' · ' + esc(a0.mesTxt.toLowerCase()) + ' · planilha: “' + esc(a0.datasTxt) + '”, ' + esc(a0.diaTxt || 'sem dia') + ', ' + esc(a0.horarioTxt || 'sem horário') + ', ' + esc(a0.prof || 'sem professor') : '') + '</div></div>' +
        '<div class="acoes">' + (it.conflito ? it.issues[0].lados.map(function (l) { return '<button type="button" class="btn sm" data-act="editar" data-ids="' + esc(l.aulaIds.join(',')) + '" data-primary="' + esc(l.aulaIds[0]) + '" title="Editar ' + esc(l.disc) + '">Ajustar “' + esc(l.disc.length > 22 ? l.disc.slice(0, 21) + '…' : l.disc) + '”</button>'; }).join('') : it.conflitoSala ? Array.from(new Map(it.aulas.map(function (a) { return [a.disc + '|' + a.curso, a]; })).values()).map(function (a) { return '<button type="button" class="btn sm" data-act="editar" data-ids="' + esc(a.id) + '" data-primary="' + esc(a.id) + '" title="Editar ' + esc(a.disc) + '">Ajustar “' + esc(a.disc.length > 22 ? a.disc.slice(0, 21) + '…' : a.disc) + '”</button>'; }).join('') : '<button type="button" class="btn sm" data-act="editar" data-ids="' + esc(it.ids.join(',')) + '" data-primary="' + esc(it.ids[0]) + '">Corrigir</button>') + '</div>' +
        '<ul>' + it.issues.map(function (i) {
          const ignorado = !!S.ignorados[sigIssue(i)];
          return '<li' + (ignorado ? ' class="ignorado"' : '') + '><span class="badge ' + i.sev + '">' + (i.sev === 'erro' ? 'Erro' : 'Atenção') + '</span><span>' + esc(i.msg) + (i.dica ? '<small>' + esc(i.dica) + '</small>' : '') +
            (ignorado ? '<button type="button" class="linkbtn" data-act="reativar-aviso" data-sig="' + esc(sigIssue(i)) + '">Voltar a avisar</button>' : '<button type="button" class="linkbtn" data-act="ignorar-aviso" data-sig="' + esc(sigIssue(i)) + '" title="Use quando já revisou e decidiu manter assim de propósito">Já revisei, não é erro</button>') +
            '</span></li>';
        }).join('') + '</ul></article>';
    }).join('');
    return '<div class="topo"><div><h1>Conferência do calendário</h1><p>' + (itens.length ? plural(itens.length, 'aula precisa', 'aulas precisam') + ' de revisão' + (nErro ? ', ' + plural(nErro, 'com erro que muda a data ou o professor', 'com erros que mudam data ou professor') : '') + '.' : 'Nenhuma pendência' + (V.passado ? '' : ' nas datas de hoje em diante') + '.') + ' A conferência cruza dias da semana, meses, intervalo quinzenal, dias de live, horários e disponibilidade dos professores.</p></div>' +
      '<div class="acoes"><label class="check"><input type="checkbox" data-chg="passado"' + (V.passado ? ' checked' : '') + '> Incluir datas que já passaram' + (passadas ? ' (' + passadas + ')' : '') + '</label>' +
      '<label class="check"><input type="checkbox" data-chg="verIgnorados"' + (V.verIgnorados ? ' checked' : '') + '> Mostrar avisos já revisados' + (ignoradas ? ' (' + ignoradas + ')' : '') + '</label></div></div>' +
      blocoRepetidas() + blocoChoquesPraticas() + blocoPendencias() + '<div class="pend">' + (lista || '<div class="vazio">Tudo certo por aqui.</div>') + '</div>';
  }

  /* ---------- Rotina do mês ---------- */
  const PASSOS_CURSO = [
    ['Formulário de Infraestrutura Mínima', 'O polo preenche um formulário por curso: <a href="' + L.LINKS.formInfra + '" target="_blank" rel="noopener">' + L.LINKS.formInfra + '</a>. Sem esse envio a solicitação não abre.'],
    ['Análise do Núcleo da Saúde', 'Até 7 dias úteis para avaliar estrutura física, tecnologia, acessibilidade e alinhamento com o MEC. O parecer (deferido ou indeferido) chega por e-mail, com cópia para o Relacionamento com Polos. Se indeferir, ajuste o que foi pedido e reenvie o formulário.'],
    ['Resposta ao deferimento', 'Informe: dia da semana e horário dos presenciais (quinzenais, 3h30, sem coincidir com o dia das lives); endereço completo e sala; e dois tutores, um de formação ampla (disciplinas institucionais) e um técnico do curso.'],
    ['Formulários do tutor', 'Indicação de tutor, cadastro de prestador de serviços (DP) e cadastro no Mentor, onde o tutor faz a chamada. Os três são indispensáveis.'],
    ['Liberação no sistema', 'O Núcleo pede a liberação da oferta ao Relacionamento com Polos, que vincula o curso no UniFECAF Polos e avisa o polo. Só então a captação começa.'],
    ['Captação e abertura da turma', 'São necessárias 15 matrículas confirmadas. Se chegarem até o dia 20, a turma inicia no mês seguinte; depois do dia 20, o início adia mais um mês.'],
    ['Capacitação do tutor', 'Em até 10 dias corridos após a confirmação da turma, com o tutor e o responsável pelo polo presentes. Saúde: Núcleo da Saúde. Arquitetura, Engenharias e Pedagogia: coordenador do curso.'],
    ['Aulas e pagamento', 'As oficinas seguem o material instrutivo validado. Depois de cada aula, o tutor envia as evidências pelo formulário (<a href="' + L.LINKS.formEvidencias + '" target="_blank" rel="noopener">' + L.LINKS.formEvidencias + '</a>); é a base do pagamento.']
  ];
  function viewRotina() {
    const p = V.mesRot.split('-').map(Number), prazos = L.prazosDoMes(p[0], p[1]);
    const passou = V.mesRot < YM_HOJE;
    const lista = prazos.map(function (x) {
      const key = V.mesRot + ':' + x.id, feito = !!S.tarefas[key], fim = x.fim || x.iso;
      const est = feito ? 'feito' : passou ? 'passou' : fim < HOJE ? 'atrasado' : (x.iso <= HOJE && HOJE <= fim) ? 'hoje' : 'futuro';
      const rot = x.fim ? 'Dia ' + Number(x.iso.slice(8)) + ' a ' + Number(x.fim.slice(8)) : 'Dia ' + Number(x.iso.slice(8));
      const badge = est === 'atrasado' ? '<span class="badge erro">Passou do prazo</span>' : est === 'hoje' ? '<span class="badge ok">Em andamento</span>' : est === 'feito' ? '<span class="badge ok">Feito</span>' : '';
      return '<li class="prazo ' + est + '"><div class="dt">' + rot.replace('Dia ', '') + '<small>' + esc(L.MESES[p[1] - 1].slice(0, 3)) + '</small></div><div><label class="check"><input type="checkbox" data-chg="tarefa" data-id="' + esc(key) + '"' + (feito ? ' checked' : '') + '><b>' + esc(x.titulo) + '</b> ' + badge + '</label><div class="muted">' + esc(x.detalhe) + '</div><div class="fonte">Fonte: ' + esc(x.fonte) + '</div></div></li>';
    }).join('');
    const gs = D.grupos.filter(function (g) { return g.iso.slice(0, 7) === V.mesRot; });
    const linhasAulas = gs.map(function (g) {
      return '<tr><td>' + esc(L.fmtCurta(g.iso)) + '<br><span class="muted small">' + L.DIAS_CURTO[L.weekday(g.iso)] + ', ' + esc(L.faixa(g.ini, g.fim)) + '</span></td><td><button type="button" class="linkbtn" data-act="grupo" data-key="' + esc(g.key) + '">' + esc(g.disc) + '</button><br>' + g.cursosCurto.map(function (c) { return '<span class="chip curso">' + esc(c) + '</span> '; }).join('') + '</td><td>' + (g.prof ? '<i class="dot" style="--c:' + corProf(g.prof) + '"></i> ' + esc(g.prof) : '<i>—</i>') + '</td><td>' + esc(L.fmtCurta(L.addDays(g.iso, -7))) + '</td></tr>';
    }).join('');
    return '<div class="topo"><div><h1>Rotina de ' + esc(L.MESES[p[1] - 1]) + '</h1><p>Prazos que se repetem todo mês no Semipresencial e o que fazer antes de cada aula. Marque o que já foi feito; a marcação fica neste navegador.</p></div>' +
      '<div class="acoes nav-sem"><button type="button" class="btn" data-act="rot-prev" aria-label="Mês anterior">‹</button><button type="button" class="btn" data-act="rot-hoje">Hoje</button><button type="button" class="btn" data-act="rot-next" aria-label="Próximo mês">›</button></div></div>' +
      '<div class="dois"><div><ul class="linha-tempo">' + lista + '</ul></div><div class="lateral"><section class="bloco"><h2>Aulas do mês</h2>' + (gs.length ? '<div class="rolagem"><table class="tabela"><thead><tr><th>Data</th><th>Aula</th><th>Professor</th><th>Materiais até</th></tr></thead><tbody>' + linhasAulas + '</tbody></table></div><p class="muted small" style="margin-top:.6rem">A sede envia os insumos com até 7 dias de antecedência. O que o polo precisa providenciar está no <a href="' + L.LINKS.portal + '" target="_blank" rel="noopener">portal de materiais</a>.</p>' : '<p class="muted">Sem aulas neste mês.</p>') + '</section></div></div>' +
      '<section class="bloco" style="margin-top:1.4rem"><h2>Abrir um curso novo no polo</h2><p class="muted">Fluxo oficial do Semipresencial, na ordem em que acontece.</p><ol class="passos">' + PASSOS_CURSO.map(function (s) { return '<li><b>' + s[0] + '</b><div class="muted">' + s[1] + '</div></li>'; }).join('') + '</ol></section>';
  }

  /* ---------- Buscar ---------- */
  function buscarTudo(q0) {
    const q = L.norm((q0 || '').trim());
    if (!q) return [];
    const out = [];
    const vistosGrupo = {};
    D.grupos.forEach(function (g) {
      if (vistosGrupo[g.key]) return;
      const texto = L.norm([g.disc, g.cursos.join(' '), g.prof || '', g.sala || '', coortesDe(g).join(' '), fasesDe(g).map(function (f) { return 'fase ' + f; }).join(' ')].join(' '));
      if (texto.indexOf(q) < 0) return;
      vistosGrupo[g.key] = 1;
      out.push({ tipo: 'Aula', titulo: g.disc, sub: juntarCursos(g.cursos) + ' · ' + L.fmtCurta(g.iso) + (g.prof ? ' · ' + g.prof : '') + (g.sala ? ' · ' + g.sala : ''), act: 'grupo', key: g.key });
    });
    S.pend.forEach(function (p) {
      const texto = L.norm([p.titulo, p.detalhe || ''].join(' '));
      if (texto.indexOf(q) < 0) return;
      out.push({ tipo: 'Decisão pendente', titulo: p.titulo, sub: p.detalhe || '', act: 'ir-view', view: 'conferencia' });
    });
    (S.pratItens || []).forEach(function (p) {
      const texto = L.norm([p.tema, p.semestre || '', p.prof || ''].join(' '));
      if (texto.indexOf(q) < 0) return;
      out.push({ tipo: 'Prática EAD', titulo: p.tema, sub: L.fmtCurta(p.data) + (p.prof ? ' · ' + p.prof : ''), act: 'ir-view', view: 'praticas' });
    });
    D.profs.forEach(function (n) {
      if (L.norm(n).indexOf(q) < 0) return;
      out.push({ tipo: 'Professor', titulo: n, sub: tel(n) || 'Sem telefone cadastrado', act: 'ir-view', view: 'professores' });
    });
    (S.ocorrencias || []).forEach(function (o) {
      const texto = L.norm([o.aluno, o.ra || '', o.categoria || '', o.responsavel || '', o.evento || ''].join(' '));
      if (texto.indexOf(q) < 0) return;
      out.push({ tipo: 'Ocorrência', titulo: o.aluno, sub: (o.categoria || 'Sem categoria') + ' · ' + (o.responsavel || 'sem responsável'), act: 'ir-view', view: 'ocorrencias' });
    });
    (S.estoque || []).forEach(function (i) {
      const texto = L.norm([i.item, i.categoria || '', i.fornecedor || '', i.obs || ''].join(' '));
      if (texto.indexOf(q) < 0) return;
      out.push({ tipo: 'Estoque', titulo: i.item, sub: (i.categoria || 'Outro') + (i.comprar ? ' · precisa comprar' : ''), act: 'ir-view', view: 'estoque' });
    });
    (S.afazeres || []).forEach(function (t) {
      const texto = L.norm([t.demanda, t.responsavel || ''].join(' '));
      if (texto.indexOf(q) < 0) return;
      out.push({ tipo: 'Tarefa', titulo: t.demanda, sub: (t.responsavel ? t.responsavel + ' · ' : '') + (t.feito ? 'concluída' : (t.prazo ? 'prazo ' + L.fmtCurta(t.prazo) : 'sem prazo')), act: 'ir-view', view: 'afazeres' });
    });
    return out;
  }
  function renderResultadosBusca(q) {
    if (!q.trim()) return '<p class="muted small">Comece a digitar para ver resultados.</p>';
    const res = buscarTudo(q);
    const lista = res.map(function (r) {
      return '<article class="pitem"><div><h3>' + esc(r.titulo) + '</h3><div class="meta">' + esc(r.tipo) + (r.sub ? ' · ' + esc(r.sub) : '') + '</div></div>' +
        '<div class="acoes">' + (r.act === 'grupo' ? '<button type="button" class="btn sm" data-act="grupo" data-key="' + esc(r.key) + '">Abrir</button>' : '<button type="button" class="btn sm" data-act="ir-view" data-view="' + esc(r.view) + '">Abrir</button>') + '</div></article>';
    }).join('');
    return lista || '<div class="vazio">Nada encontrado para “' + esc(q) + '”.</div>';
  }
  function viewBusca() {
    const q = V.busca || '';
    return '<div class="topo"><div><h1>Buscar</h1><p>Procure por disciplina, curso, professor, sala, decisão pendente ou prática EAD.</p></div></div>' +
      '<label class="sr" for="busca-q">Buscar</label><input type="text" id="busca-q" placeholder="Ex.: Bases Morfofuncionais, Marcelo, Sala 4…" value="' + esc(q) + '" style="font-size:1rem;padding:.7rem .9rem;margin-bottom:1rem" autofocus>' +
      '<div id="busca-resultados" class="pend">' + renderResultadosBusca(q) + '</div>';
  }

  /* ---------- Guia rápido ---------- */
  const CONTATOS_SEDE = [
    ['Núcleo da Saúde', [['Juliana Pachioni', 'Diretora'], ['Rafaela Mendonça', 'Gerente'], ['Juliana Sanchez', 'Especialista em operações acadêmicas (analisa a estrutura do polo)']]],
    ['Coordenadores de curso', [['Marcela Granda', 'Arquitetura'], ['Sebastião Garcia', 'Engenharias'], ['Ataíde Junior', 'Pedagogia']]],
    ['Relacionamento com Polos', [['Joel Domingues', 'Head de Relacionamento (vincula cursos no UniFECAF Polos)']]]
  ];
  function viewGuia() {
    const l = L.LINKS;
    const lk = function (href, t, d) { return '<a href="' + href + '" target="_blank" rel="noopener"><b>' + t + '</b><span>' + d + '</span></a>'; };
    return '<div class="topo"><div><h1>Guia rápido</h1><p>As regras do Semipresencial reunidas para responder professor e aluno sem procurar em cinco documentos. Baseado no Guia dos cursos, no FAQ e no Fluxo do Semipresencial.</p></div></div>' +
      '<div class="aviso"><b>Antes de repassar valores e prazos:</b> os documentos têm divergências entre si. Veja “Pontos para confirmar com a sede”, no fim desta página.</div>' +
      '<details class="guia" open><summary>Como funciona uma disciplina</summary><ul>' +
      '<li>Cada disciplina dura um mês: <b>4 lives semanais</b> (3h, obrigatórias, 19h às 22h, terça ou quinta conforme o curso) e <b>2 encontros presenciais quinzenais</b> de 3h30 no polo, em oficinas com metodologias ativas.</li>' +
      '<li>O presencial não pode cair no dia da live do curso. Terça: cursos da saúde, exatas, gestão e tecnologia. Quinta: Pedagogia, Psicopedagogia e Serviço Social.</li>' +
      '<li>Reprova quem não atinge <b>75% de presença</b>, somando lives e presenciais. São 6 encontros, cada um pesa cerca de 16,67%. Na conta, 4 de 6 dá 66,7%, então na prática o aluno precisa de 5 presenças. O aluno não vê a própria frequência na plataforma.</li>' +
      '<li>Live: o aluno entra pelo AVA (UniFECAF One › Meus cursos › Acessar AVA › disciplina do mês › Aulas ao vivo › Aulas Meet) com CPF e data de nascimento; a presença é registrada pelo CPF.</li>' +
      '<li>Presencial: a presença é lançada pelo tutor no Mentor. O presencial não é gravado nem tem conteúdo expositivo para repassar a quem faltou.</li></ul></details>' +
      '<details class="guia"><summary>Faltas e justificativas</summary><ul>' +
      '<li>Atestado: o aluno envia em Portal do aluno › Agiliza › Outros requerimentos › Abono de faltas com Atestado. Com o atestado aceito, ele apenas não fica com falta.</li>' +
      '<li>Força maior (chuva, por exemplo): vale foto da estrada ou qualquer documento que justifique.</li>' +
      '<li>Não há limite de justificativas por aula ao vivo ou presencial.</li>' +
      '<li>Se ninguém aparece ou o aluno não comprova, o tutor ainda é remunerado. Repor a aula é permitido, mas o dia extra do tutor é custo do polo; avise os alunos e a sede pela planilha de planejamento.</li></ul></details>' +
      '<details class="guia"><summary>Provas e notas</summary><ul>' +
      '<li>A composição da nota está no plano avaliativo de cada disciplina (questionários, prova online, prova presencial, trabalho). Oriente sempre o aluno a consultá-lo.</li>' +
      '<li><b>Prova presencial:</b> de 1 a 15 do mês seguinte à disciplina (disciplina de fevereiro, prova de 1 a 15 de março). 10 questões objetivas de 0,3 e 1 discursiva de 2,0, somando 5,0. Sem consulta, até 3h (média de 2h).</li>' +
      '<li>O polo define dias e horários, avisa os alunos e agenda no UniFECAF Polos. A prova só é liberada no AVA quando o aluno chega ao polo. Os tutores corrigem a discursiva. Gabaritos e notas saem até o último dia do mês da aplicação.</li>' +
      '<li><b>Substitutiva:</b> pedida pelo Mentor (protocolo “Prova substitutiva – Avaliação final (388)”), feita no polo de 16 a 25, custa R$ 80,00, com primeiro vencimento 5 dias após o deferimento. A nota sai até o dia 10 do mês seguinte.</li>' +
      '<li>Quem não fez a prova online pode fazer a presencial, mas precisa praticamente gabaritá-la para passar.</li>' +
      '<li>Atividades online perdidas: requerimento no Portal do Aluno (Mentor) entre os dias 15 e 25 do mês seguinte à oferta.</li></ul></details>' +
      '<details class="guia"><summary>Tutores, materiais e capacitação</summary><ul>' +
      '<li>Indique dois perfis: um tutor de formação ampla, para disciplinas institucionais e comuns, e um técnico do curso. Os tutores podem mudar de uma disciplina para outra.</li>' +
      '<li>Pagamento pela sede via nota fiscal ou RPS, com base nas evidências enviadas pelo formulário. Valor de referência no Guia: R$ 70,00 por hora-aula.</li>' +
      '<li>A sede compra e envia os insumos das aulas práticas, que chegam ao polo até 7 dias antes. Várias disciplinas não recebem nada da sede; a lista do que o polo providencia está no portal de materiais.</li>' +
      '<li>Capacitação em até 10 dias corridos após a confirmação da turma. As oficinas seguem o material instrutivo validado pelo Núcleo da Saúde (ou pelo coordenador do curso, em Arquitetura, Engenharias e Pedagogia).</li></ul></details>' +
      '<details class="guia"><summary>Pontos para confirmar com a sede</summary><ul>' +
      '<li><b>Dia 20 ou dia 26?</b> O Fluxo usa dia 20 como corte de matrículas; o FAQ diz que o time do Semi fecha as turmas no dia 26. Provavelmente são etapas diferentes, mas vale confirmar o que cada data trava.</li>' +
      '<li><b>Mínimo de alunos.</b> O Fluxo exige 15 matrículas para abrir turma. O Guia dos cursos fala em 15 apenas na primeira abertura, depois 5 em janeiro e julho e 1 nos demais meses, com 10 alunos ativos por ano de curso para manter a turma.</li>' +
      '<li><b>Carga do presencial.</b> O Guia paga 8h por mês (2 encontros de 4h, R$ 560,00), mas o FAQ, o Fluxo e os calendários do polo usam 2 encontros de 3h30 (7h).</li>' +
      '<li><b>Valor das lives.</b> O Guia lista R$ 50,00 “por live de 3 horas” e R$ 600,00 por 12h no mês. Como 4 lives de R$ 50,00 dão R$ 200,00, o R$ 50,00 parece ser por hora.</li>' +
      '<li><b>Requerimento de atividades online.</b> O FAQ dizia que ainda não estava disponível para o Semi e que seria habilitado em abril. Confirme se já está ativo.</li></ul></details>' +
      '<section class="bloco" style="margin-top:1rem"><h2>Ferramentas e formulários</h2><div class="links">' +
      lk(l.portal, 'Portal de materiais e oficinas', 'Lista de materiais por disciplina, oficinas e mês de referência') +
      lk(l.ensalamento, 'Análise de ensalamento', 'Cronograma de disciplinas por mês e curso') +
      lk(l.qrcode, 'QR Code de presença dos alunos', 'Portaria e presença nos encontros') +
      lk(l.linktree, 'Linktree do Semipresencial', 'Sugestões de compra e habilitação dos polos') +
      lk(l.tutorialEnsalamento, 'Tutorial · ensalamento', 'Vídeo no Drive') + lk(l.tutorialQr, 'Tutorial · QR Code de presença', 'Vídeo no Drive') + lk(l.tutorialPortal, 'Tutorial · portal da universidade corporativa', 'Vídeo no Drive') +
      lk(l.formInfra, 'Formulário de infraestrutura mínima', 'Um por curso a abrir') + lk(l.formIndicacao, 'Indicação de tutor', 'Formulário do tutor 1 de 3') + lk(l.formPrestador, 'Cadastro de prestador (DP)', 'Formulário do tutor 2 de 3') + lk(l.formMentor, 'Cadastro no Mentor', 'Formulário do tutor 3 de 3, onde o tutor faz a chamada') + lk(l.formEvidencias, 'Evidências das aulas presenciais', 'Enviado pelo tutor depois de cada aula; base do pagamento') +
      '</div></section>' +
      '<section class="bloco"><h2>Contatos na sede</h2><p class="muted small">Os telefones aparecem aqui se você os cadastrar em Dados › Telefones. Eles ficam só neste navegador.</p>' +
      CONTATOS_SEDE.map(function (g) {
        return '<h3 style="margin:.8rem 0 .3rem">' + g[0] + '</h3><ul class="itens">' + g[1].map(function (c) {
          const t = tel(L.profCanon(c[0])); return '<li><span class="t"><b>' + esc(c[0]) + '</b><small>' + esc(c[1]) + (t ? ' · ' + esc(t) : '') + '</small></span>' + (t ? '<a class="btn sm" style="margin-left:auto" href="' + esc(L.waUrl(t, 'Olá, ' + c[0].split(' ')[0] + '! Sou da coordenação acadêmica do Polo 1740.')) + '" target="_blank" rel="noopener">WhatsApp</a>' : '') + '</li>';
        }).join('') + '</ul>';
      }).join('') + '</section>';
  }

  /* ---------- Alunos (vindos do sistema de leads) ---------- */
  function mapCurso(txt) {
    const n = L.norm(txt); if (!n) return 'Curso não informado';
    if (n.indexOf('psicoped') >= 0) return 'Psicopedagogia';
    if (n.indexOf('pedag') >= 0) return 'Pedagogia';
    if (n.indexOf('biomed') >= 0) return 'Biomedicina';
    if (n.indexOf('farm') >= 0) return 'Farmácia';
    if (n.indexOf('terapia') >= 0 || n.indexOf('ocupac') >= 0 || n === 'to') return 'Terapia Ocupacional';
    if (n.indexOf('fisio') >= 0) return 'Fisioterapia';
    if (n.indexOf('nutri') >= 0) return 'Nutrição';
    if (n.indexOf('radio') >= 0) return 'Radiologia';
    if (n.indexOf('estet') >= 0) return 'Estética e Cosmética';
    if (n.indexOf('servico social') >= 0) return 'Serviço Social';
    if (n.indexOf('fisica') >= 0 || n.indexOf('ed fis') >= 0) return n.indexOf('bach') >= 0 ? 'Educação Física Bacharelado' : 'Educação Física Licenciatura';
    const k = Object.keys(L.CURSOS).find(function (c) { return n === c || n.indexOf(c) >= 0; });
    return k ? L.CURSOS[k].nome : String(txt).trim();
  }
  function coorteDe(iso) { if (!iso) return ''; const m = Number(iso.slice(5, 7)); return iso.slice(0, 4) + '.' + (m <= 6 ? 1 : 2); }
  function alunosCRM() {
    return (V.alunos || []).map(function (a) {
      const curso = mapCurso(a.curso), dm = String(a.dataMatricula || a.matriculadoEm || '').slice(0, 10);
      return { id: a.id, nome: a.nome || '', tel: a.telefone || '', curso: curso, cursoOrig: a.curso || '', grupo: L.grupoMatricula(curso), coorte: coorteDe(dm), data: dm,
        vend: a.responsavel || '', risco: !!a.risco, avisado: !!a.riscoAvisado, venc: a.diaVencimento || '', notas: a.notas || [] };
    });
  }
  function viewAlunos() {
    const topo = '<div class="topo"><div><h1>Alunos</h1><p>Alunos matriculados pelo comercial no sistema de leads. A lista se atualiza sozinha quando uma vendedora marca uma matrícula.</p></div></div>';
    if (V.alunos === null) return topo + '<section class="bloco"><p class="muted">' + (V.syncStatus === 'login' ? 'Entre com seu e-mail e senha para ver os alunos.' : 'Carregando alunos…') + '</p></section>';
    const todos = alunosCRM();
    const grupos = Array.from(new Set(todos.map(function (a) { return a.grupo; }))).sort();
    const coortes = Array.from(new Set(todos.map(function (a) { return a.coorte; }).filter(Boolean))).sort().reverse();
    const q = L.norm(V.aBusca);
    const lista = todos.filter(function (a) {
      return (!V.aCurso || a.grupo === V.aCurso) && (!V.aCoorte || a.coorte === V.aCoorte) && (!V.aRisco || a.risco) &&
        (!q || L.norm(a.nome).indexOf(q) >= 0 || L.norm(a.cursoOrig).indexOf(q) >= 0 || String(a.tel).replace(/\D/g, '').indexOf(q.replace(/\D/g, '') || '§') >= 0);
    }).sort(function (x, y) { return (y.risco && !y.avisado) - (x.risco && !x.avisado) || y.risco - x.risco || x.nome.localeCompare(y.nome); });
    const emRisco = todos.filter(function (a) { return a.risco; }).length, semAviso = todos.filter(function (a) { return a.risco && !a.avisado; }).length;
    const porCoorte = coortes.map(function (c) { return esc(c) + ': <b>' + todos.filter(function (a) { return a.coorte === c; }).length + '</b>'; }).join(' · ');
    const linhas = lista.map(function (a) {
      const nota = a.notas.length ? a.notas[a.notas.length - 1] : null;
      return '<tr' + (a.risco ? ' class="risco"' : '') + '><td><b>' + esc(a.nome) + '</b>' + (a.tel ? '<br><span class="muted small">' + esc(L.fmtTel(a.tel)) + '</span>' : '') + (nota ? '<br><span class="muted small">Nota: ' + esc(nota.texto) + '</span>' : '') + '</td>' +
        '<td>' + esc(a.curso) + (a.cursoOrig && L.norm(a.cursoOrig) !== L.norm(a.curso) ? '<br><span class="muted small">no cadastro: ' + esc(a.cursoOrig) + '</span>' : '') + '</td>' +
        '<td>' + esc(a.coorte || '—') + '</td><td>' + (a.data ? esc(L.fmtBR ? L.fmtBR(a.data) : a.data) : '—') + '</td>' +
        '<td>' + esc(a.venc ? 'dia ' + a.venc : '—') + '</td><td>' + esc(a.vend || '—') + '</td>' +
        '<td>' + (a.risco ? (a.avisado ? '<span class="badge atencao">Em risco · em tratamento</span>' : '<span class="badge erro">Em risco</span>') : '<span class="badge ok">Ok</span>') + '</td>' +
        '<td>' + (a.tel ? '<a class="btn" href="' + esc(L.waUrl(a.tel, 'Oi, ' + a.nome.split(' ')[0] + '! ')) + '" target="_blank" rel="noopener">WhatsApp</a>' : '') + '</td></tr>';
    }).join('');
    return topo +
      '<section class="bloco"><p><b>' + plural(todos.length, 'aluno matriculado', 'alunos matriculados') + '</b> · ' + (emRisco ? '<span class="badge erro">' + emRisco + ' em risco</span>' + (semAviso ? ' <span class="muted small">(' + semAviso + ' ainda sem tratamento)</span>' : '') : 'nenhum em risco') + (porCoorte ? '<br><span class="muted small">Por turma de ingresso: ' + porCoorte + '</span>' : '') + '</p></section>' +
      '<div class="filtros"><div><label for="a-curso">Curso</label><select id="a-curso" data-chg="aCurso"><option value="">Todos</option>' + grupos.map(function (g) { return '<option' + (g === V.aCurso ? ' selected' : '') + '>' + esc(g) + '</option>'; }).join('') + '</select></div>' +
      '<div><label for="a-coorte">Turma de ingresso</label><select id="a-coorte" data-chg="aCoorte"><option value="">Todas</option>' + coortes.map(function (c) { return '<option' + (c === V.aCoorte ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></div>' +
      '<div><label for="a-busca">Buscar</label><input type="search" id="a-busca" value="' + esc(V.aBusca) + '" placeholder="Nome, curso ou telefone"></div>' +
      '<div><label class="check"><input type="checkbox" data-chg="aRisco"' + (V.aRisco ? ' checked' : '') + '> Só em risco</label></div></div>' +
      (lista.length ? '<div class="rolagem"><table class="tabela"><thead><tr><th>Aluno</th><th>Curso</th><th>Turma</th><th>Matrícula</th><th>Boleto</th><th>Vendedora</th><th>Situação</th><th></th></tr></thead><tbody>' + linhas + '</tbody></table></div>'
        : '<section class="bloco"><p class="muted">' + (todos.length ? 'Nenhum aluno com esses filtros.' : 'Nenhum aluno matriculado no sistema de leads ainda.') + '</p></section>') +
      '<p class="muted small" style="margin-top:.8rem">A turma de ingresso vem da data da matrícula (janeiro a junho = .1, julho a dezembro = .2). Para registrar contatos e marcar o tratamento de alunos em risco, use o <a href="' + esc(window.LINK_SISTEMA_LEADS || 'https://isabelladutras.github.io/leadsunifecaf/') + '" target="_blank" rel="noopener">sistema de leads</a> (aba Pós-matrícula).</p>';
  }

  /* ---------- Dados ---------- */
  function contatosTexto() { return Object.keys(S.contatos).map(function (n) { return n + ' ' + S.contatos[n]; }).join('\n'); }
  function blocoMatriculas() {
    const resumo = S.matriculas ? L.resumoMatriculas(S.matriculas) : null;
    const COORTES = ['2026.1', '2026.2'];
    const sede = resumo ? resumo.grupos.filter(function (g) { return COORTES.indexOf(g.coorte) >= 0; }) : [];
    // Matrículas do comercial que ainda não aparecem na lista da sede (comparação pelo nome, dentro do mesmo grupo e turma).
    const crm = alunosCRM().filter(function (a) { return COORTES.indexOf(a.coorte) >= 0; });
    const mapa = {};
    sede.forEach(function (g) { mapa[g.grupo + '|' + g.coorte] = Object.assign({}, g, { comercial: 0 }); });
    crm.forEach(function (a) {
      const k = a.grupo + '|' + a.coorte;
      if (!mapa[k]) mapa[k] = { grupo: a.grupo, coorte: a.coorte, total: 0, realocados: 0, alunos: [], comercial: 0 };
      const jaNaSede = (mapa[k].alunos || []).some(function (x) { return L.norm(x.nome) === L.norm(a.nome); });
      if (!jaNaSede) mapa[k].comercial++;
    });
    const atuais = Object.keys(mapa).map(function (k) { return mapa[k]; }).sort(function (a, b) { return (a.total + a.comercial) - (b.total + b.comercial); });
    const linhas = atuais.map(function (g) {
      const chave = g.grupo + '|' + g.coorte, cfg = S.turmaCfg[chave] || {};
      const soma = g.total + g.comercial;
      const corte = cfg.corte != null ? cfg.corte : 15, formada = !!cfg.formada, risco = !formada && soma < corte;
      return '<tr' + (risco ? ' class="risco"' : '') + '><td>' + esc(g.grupo) + '<br><span class="muted small">' + esc(g.coorte) + '</span></td>' +
        '<td><b>' + soma + '</b><br><span class="muted small">' + g.total + ' na lista da sede' + (g.comercial ? ' + ' + g.comercial + ' do comercial' : '') + '</span>' + (g.realocados ? ' <span class="muted small">(' + g.realocados + ' realocado' + (g.realocados > 1 ? 's' : '') + ')</span>' : '') + '</td>' +
        '<td><input type="number" min="1" max="99" data-chg="matr-corte" data-key="' + esc(chave) + '" value="' + corte + '" style="width:4.5rem"></td>' +
        '<td><label class="check"><input type="checkbox" data-chg="matr-formada" data-key="' + esc(chave) + '"' + (formada ? ' checked' : '') + '>Já formada</label></td>' +
        '<td>' + (risco ? '<span class="badge atencao">Abaixo do corte</span>' : formada ? '<span class="badge ok">Formada</span>' : '<span class="badge ok">Dentro do corte</span>') + '</td></tr>';
    }).join('');
    return '<section class="bloco"><h2>Matrículas por turma</h2>' +
      '<p class="muted small">Importe a exportação de matrículas da sede (colunas RA, Nome, Curso, Entrada, Turma). O total é contado agrupado como a sede fecha o corte: Biomedicina+Farmácia, Terapia Ocupacional+Fisioterapia, Pedagogia+Psicopedagogia e Educação Física (Lic.+Bach.) juntos; os demais cursos contam sozinhos — sempre por semestre de ingresso (2026.1/2026.2). "Realocado" é aluno cuja turma original não fechou e foi remanejado pela sede para o eixo seguinte. Marque "Já formada" nas turmas que a sede já abriu, mesmo que o total mostrado esteja abaixo do corte hoje (alunos saem depois de a turma abrir); ajuste o corte para 10 quando for o caso.</p>' +
      '<div class="acoes"><button type="button" class="btn primario" data-act="importar-matriculas">Importar lista de matrículas (.xlsx)</button>' +
      (S.matriculas ? '<span class="muted small" style="align-self:center">' + plural(resumo.totalAlunos, 'aluno', 'alunos') + ' na última importação</span>' : '') + '</div>' +
      '<input type="file" id="arquivo-matriculas" accept=".xlsx,.xls" hidden>' +
      (linhas ? '<p class="muted small" style="margin-top:.6rem">Matriculados = lista da sede + matrículas registradas pelo comercial no sistema de leads que ainda não aparecem na lista da sede (comparadas pelo nome).</p><div class="rolagem" style="margin-top:.4rem"><table class="tabela"><thead><tr><th>Turma (grupo)</th><th>Matriculados</th><th>Corte mínimo</th><th></th><th></th></tr></thead><tbody>' + linhas + '</tbody></table></div>' :
        '<p class="muted small" style="margin-top:.6rem">' + (S.matriculas ? 'Nenhum grupo de 2026.1/2026.2 encontrado nessa lista.' : 'Nenhuma lista da sede importada e nenhuma matrícula do comercial em 2026.1/2026.2 ainda.') + '</p>') + '</section>';
  }
  function viewDados() {
    const rascunho = !!LS.get('rows', null), sinc = Sync.configured();
    const fases = Array.from(new Set(D.aulas.map(function (a) { return a.fase; }))).sort();
    const statusTxt = sinc
      ? (V.syncStatus === 'sincronizado' ? 'Este painel está <b>sincronizado com a equipe</b>: o que você mudar aqui aparece para as outras coordenadoras em poucos segundos, em qualquer navegador.' : V.syncStatus === 'erro' ? 'Não consegui conectar à sincronização agora — as mudanças ficam salvas neste navegador e sobem assim que a conexão voltar.' : 'Conectando à sincronização entre navegadores…')
      : (rascunho ? 'Você está vendo um <b>rascunho local</b>: as alterações feitas aqui ainda não foram publicadas para os outros computadores.' : 'Você está vendo o calendário publicado no site (' + esc(DATA.atualizado || 's/d') + ').');
    return '<div class="topo"><div><h1>Dados</h1><p>' + statusTxt + ' Hoje são ' + plural(D.aulas.length, 'linha', 'linhas') + ' em ' + plural(fases.length, 'fase', 'fases') + '.</p></div></div>' +
      '<section class="bloco"><h2>Calendário das aulas</h2><div class="acoes">' +
      '<button type="button" class="btn primario" data-act="importar">Importar planilha (.xlsx)</button>' +
      '<button type="button" class="btn" data-act="exportar-xlsx">Baixar Excel</button>' +
      '<button type="button" class="btn" data-act="datajs">Baixar data.js' + (sinc ? ' (backup)' : ' para publicar') + '</button>' +
      '<button type="button" class="btn" data-act="ics-tudo">Baixar agenda completa (.ics)</button>' +
      (sinc ? '' : '<button type="button" class="btn perigo" data-act="restaurar"' + (rascunho ? '' : ' disabled') + '>Descartar rascunho</button>') + '</div>' +
      '<input type="file" id="arquivo" accept=".xlsx,.xls" multiple hidden>' +
      '<p class="muted small" style="margin-top:.7rem">Importar: escolha uma ou as duas planilhas (Fase 1 e Fase 2) no mesmo modelo de sempre — colunas Curso, Semestre, Mês, Disciplina, Dia da Semana, Data das aulas, Horário, Professor e Sala. Elas substituem o calendário atual depois que você confirmar.<br>' + (sinc ? 'Como a sincronização está ativa, isso já vale para todo mundo assim que você confirmar — o data.js aqui é só um backup para guardar no computador.' : 'Publicar: baixe o data.js e troque o arquivo no repositório do GitHub; todos passam a ver a nova versão.') + '</p></section>' +
      blocoMatriculas() +
      '<section class="bloco"><h2>Telefones</h2><p class="muted small">Um por linha, no formato “Nome (21) 99999-9999”. ' + (PUBLICO ? 'Ficam apenas neste navegador; não vão para o site nem para o data.js. Cada computador precisa cadastrar uma vez.' : 'Os telefones dos professores já vêm cadastrados no site. Quem tem o link consegue vê-los.') + '</p>' +
      '<label class="sr" for="tels">Telefones</label><textarea id="tels" placeholder="Marcelo (21) 99999-9999">' + esc(contatosTexto()) + '</textarea><div class="acoes" style="margin-top:.6rem"><button type="button" class="btn primario" data-act="salvar-tels">Salvar telefones</button></div></section>' +
      '<section class="bloco"><h2>Assinatura das mensagens</h2><label for="ass">Texto que fecha cada mensagem de WhatsApp</label><input type="text" id="ass" value="' + esc(S.cfg.assinatura) + '"><div class="acoes" style="margin-top:.6rem"><button type="button" class="btn" data-act="salvar-ass">Salvar assinatura</button></div>' +
      '<label for="autor" style="margin-top:.8rem;display:block">Seu nome (aparece no registro de alterações)</label><input type="text" id="autor" value="' + esc(S.cfg.autor || '') + '"><div class="acoes" style="margin-top:.6rem"><button type="button" class="btn" data-act="salvar-autor">Salvar nome</button></div></section>' +
      blocoEquipe() +
      blocoAtividade() +
      '<section class="bloco"><h2>Levar para outro computador</h2><p class="muted small">Gera um arquivo com rascunho, telefones, pendências de cadastro e marcações da rotina, para a coordenadora abrir em outro navegador.</p><div class="acoes"><button type="button" class="btn" data-act="backup">Baixar backup</button><button type="button" class="btn" data-act="restaurar-backup">Carregar backup</button></div><input type="file" id="arquivo-backup" accept=".json" hidden></section>';
  }

  /* ---------- Equipe (vendedoras do sistema de leads + Permanência deste painel) ----------
     Mesmo documento config/equipe do sistema de leads — gravação sempre do array completo (nunca
     parcial), senão perderíamos quem já estava cadastrado lá. Só aparece pra administradora. */
  function blocoEquipe() {
    if (!Sync.configured() || !Sync.souAdmin || !Sync.souAdmin()) return '';
    const membros = V.equipe || [];
    const ativos = membros.filter(function (x) { return x.ativa !== false; });
    const inativos = membros.filter(function (x) { return x.ativa === false; });
    const linhaAtivo = function (x) {
      return '<tr><td>' + esc(x.nome) + ' <span class="chip">' + (x.papel === 'permanencia' ? 'Permanência' : 'Vendedora') + '</span></td><td>' + esc(x.email || '—') + '</td>' +
        '<td><button type="button" class="btn sm" data-act="equipe-senha-abrir" data-nome="' + esc(x.nome) + '">Senha de acesso</button> <button type="button" class="btn sm perigo" data-act="equipe-desativar" data-nome="' + esc(x.nome) + '">Desativar</button></td></tr>';
    };
    const boxSaida = V.equipeSaindo ? ('<div class="corpo" style="margin-top:.6rem;padding:.7rem .9rem;border:1px solid var(--line);border-radius:8px"><b>Desativar ' + esc(V.equipeSaindo) + '</b>' +
      '<p class="muted small">Ela perde o acesso na hora, mesmo que ainda tenha senha. Dá para reativar depois.</p>' +
      '<div class="acoes" style="margin-top:.4rem"><button type="button" class="btn perigo" data-act="equipe-desativar-ok">Desativar</button><button type="button" class="btn fim" data-act="equipe-desativar-cancelar">Cancelar</button></div></div>') : '';
    const membroSenha = V.equipeSenhaPara ? membros.find(function (x) { return x.nome === V.equipeSenhaPara; }) : null;
    const boxSenha = membroSenha ? ('<div class="corpo" style="margin-top:.6rem;padding:.7rem .9rem;border:1px solid var(--line);border-radius:8px"><b>Senha de acesso de ' + esc(membroSenha.nome) + '</b>' +
      '<p class="muted small">E-mail: ' + esc(membroSenha.email || '—') + '. É a mesma conta do sistema de leads e deste painel — ao definir aqui, a senha muda nos dois. Depois, avise ela por fora (WhatsApp, por exemplo) com o e-mail e a senha.</p>' +
      '<div class="campos" style="margin-top:.4rem"><div><label for="eq-senha-nova">Nova senha</label><input type="text" id="eq-senha-nova" autocomplete="off" placeholder="mínimo 6 caracteres"></div></div>' +
      (V.equipeSenhaMsg ? '<p class="muted small" style="margin-top:.4rem">' + esc(V.equipeSenhaMsg) + '</p>' : '') +
      '<div class="acoes" style="margin-top:.5rem"><button type="button" class="btn primario" data-act="equipe-senha-salvar">Definir senha</button><button type="button" class="btn fim" data-act="equipe-senha-cancelar">Cancelar</button></div></div>') : '';
    return '<section class="bloco"><h2>Equipe (acesso ao sistema de leads e a este painel)</h2>' +
      '<p class="muted small">Quem tiver a função <b>Permanência</b> entra também aqui no painel, com o mesmo e-mail e senha. Vendedoras só acessam o sistema de leads — gerencie as duas listas por aqui ou por lá, é a mesma equipe.</p>' +
      '<div class="campos" style="margin-top:.6rem">' +
      '<div><label for="eq-nome">Nome</label><input type="text" id="eq-nome" autocomplete="off"></div>' +
      '<div><label for="eq-email">E-mail</label><input type="email" id="eq-email" autocomplete="off"></div>' +
      '<div><label for="eq-senha">Senha de acesso</label><input type="text" id="eq-senha" autocomplete="off" placeholder="mínimo 6 caracteres"></div>' +
      '<div><label for="eq-papel">Função</label><select id="eq-papel"><option value="permanencia">Permanência (este painel)</option><option value="vendedora">Vendedora (sistema de leads)</option></select></div>' +
      '</div><div class="acoes" style="margin-top:.5rem"><button type="button" class="btn primario" data-act="equipe-adicionar">Adicionar à equipe</button></div>' +
      '<p class="muted small" style="margin-top:.5rem">Isso já cria o acesso dela com esse e-mail e senha — ela não precisa fazer nada. Depois, avise ela por fora (WhatsApp, por exemplo) com o e-mail e a senha pra ela entrar.</p>' +
      (ativos.length ? ('<table class="tabela" style="margin-top:.7rem"><thead><tr><th>Pessoa</th><th>E-mail</th><th></th></tr></thead><tbody>' + ativos.map(linhaAtivo).join('') + '</tbody></table>') : '<p class="muted small" style="margin-top:.6rem">Ninguém cadastrado ainda.</p>') +
      boxSaida + boxSenha +
      (inativos.length ? ('<p class="muted small" style="margin-top:.6rem"><b>Inativas:</b> ' + inativos.map(function (x) { return esc(x.nome) + ' (<button type="button" class="btn sm" data-act="equipe-reativar" data-nome="' + esc(x.nome) + '">reativar</button>)'; }).join(' · ') + '</p>') : '') +
      '</section>';
  }
  function blocoAtividade() {
    const itens = (S.log || []).slice(0, 20);
    const linhas = itens.map(function (l) {
      return '<li><span class="muted small">' + esc(relTempo(l.ts)) + '</span> · <b>' + esc(l.autor) + '</b> · ' + esc(l.acao) + (l.detalhe ? ': ' + esc(l.detalhe) : '') + '</li>';
    }).join('');
    return '<section class="bloco"><h2>Atividade recente</h2>' +
      (linhas ? '<ul class="lista-atividade">' + linhas + '</ul>' : '<p class="muted small">Nenhuma alteração registrada ainda.</p>') + '</section>';
  }

  /* ---------- Modais ---------- */
  function cabDlg(titulo, sub) { return '<div class="dlg"><header><div><h2 id="dlg-titulo">' + titulo + '</h2>' + (sub ? '<div class="muted small" style="margin-top:.3rem">' + sub + '</div>' : '') + '</div><button type="button" class="fechar" data-act="fechar" aria-label="Fechar">×</button></header>'; }

  const AULA_CHK = [['chamada', 'Chamada registrada no Mentor'], ['fotos', 'Fotos da aula'], ['video', 'Vídeo da aula']];
  const chkAula = function (key) { return S.aulaChk[key] || {}; };
  const chkAulaCompleto = function (key) { const c = chkAula(key); return AULA_CHK.every(function (x) { return c[x[0]]; }); };
  function linksEvidenciasGrupo(g, aulas) {
    if (!g.prof) return '';
    const mapa = DATA.evidenciasDrive || {};
    const mesNum = Number(g.iso.slice(5, 7)), ano = Number(g.iso.slice(0, 4));
    const vistos = {};
    const btns = aulas.map(function (a) {
      if (vistos[a.curso]) return ''; vistos[a.curso] = 1;
      const url = L.urlEvidencias(mapa, a.curso, g.prof, mesNum, ano, a.fase) || L.DRIVE_RAIZ;
      return '<a class="btn sm" href="' + esc(url) + '" target="_blank" rel="noopener" title="Fotos e vídeos desta aula no Drive">Pasta de evidências' + (aulas.length > 1 ? ' (' + esc(a.cursoCurto) + ')' : '') + '</a>';
    }).join('');
    return btns;
  }
  function abrirGrupo(key) {
    const g = D.grupoPorKey[key]; if (!g) return;
    const aulas = g.aulaIds.map(function (id) { return D.porId[id]; }), a0 = aulas[0], t = tel(g.prof);
    const iss = D.issues.filter(function (i) { return i.aulaIds.some(function (id) { return g.aulaIds.indexOf(id) >= 0; }); });
    V.msgs = L.mensagens(g, S.cfg); V.msgTel = t;
    const dist = L.diffDays(HOJE, g.iso), vespera = L.diffDays(HOJE, L.vesperaUtil(g.iso)) === 0;
    const padrao = dist < 0 ? 'evidencias' : vespera ? 'preparo' : dist <= 2 ? 'lembrete' : 'materiais';
    const atual = V.msgs.find(function (m) { return m.id === padrao; });
    const chk = chkAula(key);
    abrirDlg(cabDlg(esc(g.disc), g.cursos.map(function (c) { return '<span class="chip curso">' + esc(c) + '</span>'; }).join(' ')) +
      '<div class="corpo"><dl class="info"><dt>Encontros</dt><dd class="enc">' + a0.datas.map(function (d) { return '<span class="chip' + (d === g.iso ? ' atual' : '') + '">' + esc(L.DIAS_CURTO[L.weekday(d)] + ' ' + L.fmtCurta(d)) + '</span>'; }).join('') + '</dd>' +
      '<dt>Horário</dt><dd>' + (g.ini != null ? esc(L.faixa(g.ini, g.fim)) : 'A definir') + '</dd>' +
      '<dt>Professor</dt><dd>' + (g.prof ? '<i class="dot" style="--c:' + corProf(g.prof) + '"></i> ' + esc(g.prof) + (t ? ' · ' + esc(t) : ' · <span class="muted">sem telefone cadastrado</span>') : 'Sem professor definido') + '</dd>' +
      (semFase(g) ? '<dt>Turma</dt><dd>Todas as fases</dd>' : '<dt>Semestre</dt><dd>' + esc(a0.semestre) + ' · ' + esc(a0.mesTxt.toLowerCase()) + '</dd>' +
      '<dt>Fase</dt><dd>' + chipsFase(g) + '</dd>' +
      '<dt>Turma (ingresso)</dt><dd>' + g.coortes.map(function (c) { return '<span class="chip coorte">' + esc(c) + '</span>'; }).join(' ') + '</dd>') +
      '<dt>Sala</dt><dd>' + (g.sala ? esc(g.sala) : '<span class="muted">Sem sala definida</span>') + '</dd>' +
      (g.obs ? '<dt>Observação</dt><dd>' + esc(g.obs) + ' <span class="muted small">(aparece pros alunos)</span></dd>' : '') +
      '<dt>Materiais</dt><dd><a href="' + L.LINKS.portal + '" target="_blank" rel="noopener">Abrir portal de materiais</a> e procurar a disciplina</dd></dl>' +
      (iss.length ? '<div class="alertas">' + iss.map(function (i) { return '<div class="' + i.sev + '"><b>' + (i.sev === 'erro' ? 'Erro: ' : 'Atenção: ') + '</b>' + esc(i.msg) + '</div>'; }).join('') + '</div>' : '') +
      '<fieldset><legend>Checklist da aula</legend>' + AULA_CHK.map(function (c) {
        return '<label class="check"><input type="checkbox" data-chg="aula-chk" data-key="' + esc(key) + '" data-k="' + c[0] + '"' + (chk[c[0]] ? ' checked' : '') + '>' + c[1] + '</label>';
      }).join('') + '</fieldset>' +
      '<div><label for="msgSel">Mensagem para o professor</label><select id="msgSel" data-chg="msgSel">' + V.msgs.map(function (m) { return '<option value="' + m.id + '"' + (m.id === padrao ? ' selected' : '') + '>' + esc(m.label) + '</option>'; }).join('') + '</select>' +
      '<label class="sr" for="msgTxt">Texto</label><textarea id="msgTxt" style="margin-top:.5rem;min-height:11rem">' + esc(atual.texto) + '</textarea>' +
      '<div class="msg-linha"><a class="btn primario' + (t ? '' : '" aria-disabled="true') + '" id="waBtn" ' + (t ? 'href="' + esc(L.waUrl(t, atual.texto)) + '" target="_blank" rel="noopener"' : '') + '>Abrir no WhatsApp</a><button type="button" class="btn" data-act="copiar-msg">Copiar texto</button></div>' +
      (t ? '' : '<p class="muted small" style="margin-top:.4rem">Cadastre o telefone em Dados › Telefones para abrir direto no WhatsApp.</p>') + '</div></div>' +
      '<footer><button type="button" class="btn" data-act="editar" data-ids="' + esc(g.aulaIds.join(',')) + '" data-primary="' + esc(g.aulaIds[0]) + '">Editar aula</button>' + linksEvidenciasGrupo(g, aulas) + '<button type="button" class="btn" data-act="ics-grupo" data-key="' + esc(g.key) + '">Baixar .ics</button><button type="button" class="btn fim" data-act="fechar">Fechar</button></footer></div>');
  }
  function abrirDia(iso) {
    const gs = gruposFiltrados().filter(function (g) { return g.iso === iso; });
    abrirDlg(cabDlg(esc(L.fmtLonga(iso).replace(/^./, function (c) { return c.toUpperCase(); })), plural(gs.length, 'aula', 'aulas')) +
      '<div class="corpo">' + resumoSalas(iso) + (gs.length ? '<div class="dia-lista">' + gs.map(cardGrupo).join('') + '</div>' : '<div class="vazio">Sem aulas neste dia.</div>') + '</div><footer><button type="button" class="btn" data-act="nova" data-iso="' + iso + '">Nova aula neste dia</button><button type="button" class="btn fim" data-act="fechar">Fechar</button></footer></div>');
  }

  const SEMESTRES = ['1º Semestre', '2º Semestre', '3º Semestre', '4º Semestre'];
  function nomesCursos() { const s = new Set(D.cursos); Object.keys(L.CURSOS).forEach(function (k) { const n = L.CURSOS[k].nome; if (k !== 'estetica' && k !== 'educacao fisica') s.add(n); }); return Array.from(s).sort(function (a, b) { return a.localeCompare(b, 'pt-BR'); }); }
  const horaVal = function (m) { return m == null ? '' : L.pad(Math.floor(m / 60)) + ':' + L.pad(m % 60); };

  function abrirEditar(ids, primary, isoInicial) {
    const novo = !ids.length, a = novo ? null : D.porId[primary];
    if (!novo && !a) return;
    const d = a ? a.datas : [];
    const mesSel = a && a.mes ? a.mes : (isoInicial ? Number(isoInicial.slice(5, 7)) : Number(HOJE.slice(5, 7)));
    abrirDlg(cabDlg(novo ? 'Nova aula' : 'Editar aula', novo ? '' : esc(a.curso) + ' · ' + esc(a.mesTxt.toLowerCase())) +
      '<div class="corpo" data-ids="' + esc(ids.join(',')) + '" data-primary="' + esc(primary || '') + '" id="form-edit"><div class="campos">' +
      (novo ? '<div class="largo"><label for="e-curso">Curso</label><select id="e-curso">' + nomesCursos().map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select></div>' : '') +
      '<div class="largo"><label for="e-disc">Disciplina</label><input type="text" id="e-disc" value="' + esc(a ? a.disc : '') + '"></div>' +
      '<div><label for="e-d1">1º encontro</label><input type="date" id="e-d1" value="' + esc(d[0] || isoInicial || '') + '"></div>' +
      '<div><label for="e-d2">2º encontro</label><input type="date" id="e-d2" value="' + esc(d[1] || (isoInicial ? L.addDays(isoInicial, 14) : '')) + '"></div>' +
      '<div><label for="e-ini">Início</label><input type="time" id="e-ini" value="' + esc(horaVal(a ? a.ini : null)) + '"></div>' +
      '<div><label for="e-fim">Fim</label><input type="time" id="e-fim" value="' + esc(horaVal(a ? a.fim : null)) + '"></div>' +
      '<div><label for="e-prof">Professor</label><input type="text" id="e-prof" list="lista-profs" placeholder="Digite o nome (novo ou já cadastrado)" value="' + esc(a ? a.prof : '') + '"><datalist id="lista-profs">' + D.profs.map(function (p) { return '<option value="' + esc(p) + '">'; }).join('') + '</datalist><small class="muted">Pode digitar um nome que ainda não está na lista — ele é cadastrado sozinho ao salvar.</small></div>' +
      '<div><label for="e-mes">Mês de referência</label><select id="e-mes">' + L.MESES.map(function (m, i) { return '<option value="' + (i + 1) + '"' + (i + 1 === mesSel ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select></div>' +
      (novo ? '<div><label for="e-sem">Semestre</label><select id="e-sem">' + SEMESTRES.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select></div>' : '') +
      '<div><label for="e-sala">Sala</label><select id="e-sala"><option value="">A definir</option>' + L.SALAS.map(function (s) { return '<option' + (a && a.sala === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></div>' +
      '<div class="largo"><label for="e-obs">Observação para os alunos (opcional)</label><textarea id="e-obs" rows="2" placeholder="Ex.: Aula da quarta passou para quinta por causa do feriado.">' + esc(a ? a.obs || '' : '') + '</textarea><small class="muted">Aparece ao lado da aula no painel dos alunos. Use quando precisar trocar o dia original (feriado, reposição…).</small></div>' +
      '</div>' +
      (ids.length > 1 ? '<label class="check"><input type="checkbox" id="e-todos" checked>Aplicar a todos os cursos desta aula (' + ids.length + ': ' + esc(ids.map(function (id) { return D.porId[id].cursoCurto; }).join(', ')) + ')</label>' : '') +
      '<p class="muted small">O dia da semana é preenchido sozinho a partir da data do 1º encontro. Depois de salvar, confira a aba Conferência.</p></div>' +
      '<footer><button type="button" class="btn primario" data-act="salvar-edicao">Salvar</button>' + (novo ? '' : '<button type="button" class="btn perigo" data-act="excluir-aula">Excluir</button>') + '<button type="button" class="btn fim" data-act="fechar">Cancelar</button></footer></div>');
  }
  function salvarEdicao() {
    const f = $('#form-edit'); if (!f) return;
    const ids = f.dataset.ids ? f.dataset.ids.split(',') : [], novo = !ids.length, primary = f.dataset.primary;
    const disc = $('#e-disc').value.trim(); if (!disc) { toast('Informe a disciplina'); return; }
    const d1 = $('#e-d1').value, d2 = $('#e-d2').value; if (!d1) { toast('Informe a data do 1º encontro'); return; }
    const ini = $('#e-ini').value, fim = $('#e-fim').value;
    const min = function (v) { const p = v.split(':').map(Number); return p[0] * 60 + p[1]; };
    if (ini && fim && min(fim) <= min(ini)) { toast('O horário final precisa ser depois do inicial'); return; }
    const datas = [d1, d2].filter(Boolean).map(L.fmtBR).join(' e ');
    const horario = ini ? L.hhmm(min(ini)) + (fim ? ' às ' + L.hhmm(min(fim)) : '') : '';
    const mes = L.MESES[Number($('#e-mes').value) - 1].toUpperCase();
    const prof = $('#e-prof').value.trim();
    const sala = $('#e-sala') ? $('#e-sala').value : '';
    const obs = $('#e-obs') ? $('#e-obs').value.trim() : '';
    const dia = L.DIAS[L.weekday(d1)];
    if (novo) {
      const nova = L.fromRows([{ curso: $('#e-curso').value, semestre: $('#e-sem').value, mes: mes, disciplina: disc, datas: datas, horario: horario }])[0];
      if (D.aulas.some(function (a) { return chaveAula(a) === chaveAula(nova); }) && !confirm('Já existe uma aula de ' + disc + ' para ' + nova.curso + ', Fase ' + nova.fase + ', nesse mês.\n\nPara colocar professor, sala ou data, cancele e use "Editar aula" na que já existe.\n\nCriar outra mesmo assim?')) return;
      S.rows.push({ id: 'n' + Date.now().toString(36), curso: $('#e-curso').value, semestre: $('#e-sem').value, mes: mes, disciplina: disc, dia: dia, datas: datas, horario: horario, professor: prof, sala: sala, obs: obs });
    } else {
      const todos = $('#e-todos'), alvo = (todos && !todos.checked) ? [primary] : ids;
      alvo.forEach(function (id) {
        const r = S.rows.find(function (x) { return x.id === id; }); if (!r) return;
        const mudouDatas = r.datas.replace(/\s+/g, ' ').trim() !== datas;
        r.disciplina = disc; r.datas = datas; r.horario = horario; r.mes = mes; r.professor = prof; r.sala = sala; r.obs = obs;
        if (mudouDatas || !r.dia) r.dia = dia;
      });
    }
    persistir();
    registrar(novo ? 'Criou aula' : 'Editou aula', disc + (sala ? ' · ' + sala : ''));
    fecharDlg(); render(); toast('Alteração salva' + (Sync.configured() ? '' : ' neste navegador'));
  }

  function abrirEditarPratica(id) {
    const novo = !id, p = novo ? null : S.pratItens.find(function (x) { return x.id === id; });
    if (!novo && !p) return;
    abrirDlg(cabDlg(novo ? 'Nova prática EAD' : 'Editar prática EAD', novo ? '' : esc(DATA.praticas.curso)) +
      '<div class="corpo" data-id="' + esc(id || '') + '" id="form-pratica"><div class="campos">' +
      '<div class="largo"><label for="p-tema">Tema da prática</label><input type="text" id="p-tema" value="' + esc(p ? p.tema : '') + '"></div>' +
      '<div><label for="p-data">Data do encontro</label><input type="date" id="p-data" value="' + esc(p ? p.data : '') + '"></div>' +
      '<div><label for="p-hora">Horário</label><input type="text" id="p-hora" placeholder="9h às 12h" value="' + esc(p ? p.hora || '' : '') + '"></div>' +
      '<div><label for="p-semestre">Semestre do curso</label><input type="text" id="p-semestre" placeholder="3º semestre" value="' + esc(p ? p.semestre || '' : '') + '"></div>' +
      '<div><label for="p-prof">Professor padrão</label><input type="text" id="p-prof" list="lista-profs" value="' + esc(p ? p.prof || '' : '') + '"><datalist id="lista-profs">' + D.profs.map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist></div>' +
      '<div><label for="p-sala">Sala</label><select id="p-sala"><option value="">A definir</option>' + L.SALAS.map(function (x) { return '<option' + (p && p.sala === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></div>' +
      '<div class="largo"><label for="p-obs">Observação para os alunos (opcional)</label><textarea id="p-obs" rows="2" placeholder="Ex.: Encontro passou de sábado para domingo por causa do feriado.">' + esc(p ? p.obs || '' : '') + '</textarea><small class="muted">Aparece no painel dos alunos, na turma Práticas EAD.</small></div>' +
      '<div class="largo"><label for="p-video">Link do vídeo de capacitação</label><input type="text" id="p-video" value="' + esc(p ? p.video || '' : '') + '"></div>' +
      '<div class="largo"><label for="p-pap">Link do PAP (material da prática)</label><input type="text" id="p-pap" value="' + esc(p ? p.pap || '' : '') + '"></div>' +
      '<div class="largo"><label for="p-sede">A UniFECAF envia (um item por linha)</label><textarea id="p-sede" style="min-height:5rem">' + esc((p && p.sede || []).join('\n')) + '</textarea></div>' +
      '<div class="largo"><label for="p-polo">O polo providencia (um item por linha)</label><textarea id="p-polo" style="min-height:4rem">' + esc((p && p.polo || []).join('\n')) + '</textarea></div>' +
      '</div>' +
      '<p class="muted small">Depois que a data passar, a prática some da lista sozinha — dá pra ver de novo marcando "Incluir práticas já realizadas".</p></div>' +
      '<footer><button type="button" class="btn primario" data-act="salvar-pratica">Salvar</button>' + (novo ? '' : '<button type="button" class="btn perigo" data-act="excluir-pratica">Excluir</button>') + '<button type="button" class="btn fim" data-act="fechar">Cancelar</button></footer></div>');
  }
  function salvarPratica() {
    const f = $('#form-pratica'); if (!f) return;
    const id = f.dataset.id, novo = !id;
    const tema = $('#p-tema').value.trim(); if (!tema) { toast('Informe o tema da prática'); return; }
    const data = $('#p-data').value; if (!data) { toast('Informe a data do encontro'); return; }
    const campos = {
      tema: tema, data: data, hora: $('#p-hora').value.trim(), semestre: $('#p-semestre').value.trim(), prof: $('#p-prof').value.trim(), sala: $('#p-sala').value, obs: $('#p-obs').value.trim(),
      video: $('#p-video').value.trim(), pap: $('#p-pap').value.trim(),
      sede: $('#p-sede').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean),
      polo: $('#p-polo').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean)
    };
    if (novo) {
      S.pratItens.push(Object.assign({ id: 'pr' + Date.now().toString(36) }, campos));
    } else {
      const p = S.pratItens.find(function (x) { return x.id === id; }); if (!p) return;
      Object.assign(p, campos);
    }
    LS.set('pratItens', S.pratItens);
    registrar(novo ? 'Criou prática EAD' : 'Editou prática EAD', tema + ' · ' + L.fmtCurta(data));
    fecharDlg(); render(); toast('Prática salva' + (Sync.configured() ? '' : ' neste navegador'));
  }

  /* ---------- Mural de recados (aparece no painel dos alunos) ---------- */
  function recadoAtivo(r) { return !r.ate || r.ate >= HOJE; }
  function viewMural() {
    const todos = (S.mural || []).slice().sort(function (a, b) {
      return (b.fixado ? 1 : 0) - (a.fixado ? 1 : 0) || String(b.criadoEm || '').localeCompare(String(a.criadoEm || ''));
    });
    const cards = todos.map(function (r) {
      const ativo = recadoAtivo(r);
      return '<article class="pitem ' + (!ativo ? '' : (r.fixado ? 'atencao' : 'ok')) + '"><div><h3>' + (r.fixado ? '📌 ' : '') + esc(r.titulo || 'Recado') + (ativo ? '' : ' <span class="chip">encerrado</span>') + '</h3>' +
        (r.texto ? '<p style="white-space:pre-line;margin:.3rem 0">' + esc(r.texto) + '</p>' : '') +
        '<div class="meta">' + (r.criadoEm ? 'Publicado em ' + esc(L.fmtCurta(r.criadoEm.slice(0, 10))) : '') + (r.autor ? ' por ' + esc(r.autor) : '') + (r.ate ? ' · aparece até ' + esc(L.fmtCurta(r.ate)) : ' · sem data para sair') + '</div></div>' +
        '<div class="acoes"><button type="button" class="btn sm" data-act="recado-fixar" data-id="' + esc(r.id) + '">' + (r.fixado ? 'Desafixar' : 'Fixar no topo') + '</button>' +
        '<button type="button" class="btn sm" data-act="editar-recado" data-id="' + esc(r.id) + '">Editar</button></div></article>';
    }).join('');
    return '<div class="topo"><div><h1>Mural de recados</h1><p>Avisos que aparecem no topo do painel de horários dos alunos (feriado, mudança de sala, prova, evento…). Quem estiver fixado fica sempre em cima; com data de saída, o recado some sozinho.</p></div>' +
      '<div class="acoes nav-sem"><button type="button" class="btn primario" data-act="novo-recado">Novo recado</button></div></div>' +
      '<div class="pend">' + (cards || '<div class="vazio">Nenhum recado ainda. Clique em "Novo recado" pra publicar o primeiro.</div>') + '</div>';
  }
  function abrirEditarRecado(id) {
    const novo = !id, r = novo ? null : S.mural.find(function (x) { return x.id === id; });
    if (!novo && !r) return;
    abrirDlg(cabDlg(novo ? 'Novo recado' : 'Editar recado', 'Aparece no painel dos alunos') +
      '<div class="corpo" data-id="' + esc(id || '') + '" id="form-recado"><div class="campos">' +
      '<div class="largo"><label for="r-titulo">Título</label><input type="text" id="r-titulo" maxlength="90" value="' + esc(r ? r.titulo || '' : '') + '"></div>' +
      '<div class="largo"><label for="r-texto">Recado</label><textarea id="r-texto" rows="4">' + esc(r ? r.texto || '' : '') + '</textarea></div>' +
      '<div><label for="r-ate">Mostrar até (opcional)</label><input type="date" id="r-ate" value="' + esc(r ? r.ate || '' : '') + '"></div>' +
      '<div><label class="check" style="margin-top:1.7rem"><input type="checkbox" id="r-fixado"' + (r && r.fixado ? ' checked' : '') + '> Fixar no topo</label></div>' +
      '</div></div>' +
      '<footer><button type="button" class="btn primario" data-act="salvar-recado">Publicar</button>' + (novo ? '' : '<button type="button" class="btn perigo" data-act="excluir-recado">Apagar</button>') + '<button type="button" class="btn fim" data-act="fechar">Cancelar</button></footer></div>');
  }
  function salvarRecado() {
    const f = $('#form-recado'); if (!f) return;
    const id = f.dataset.id, novo = !id;
    const titulo = $('#r-titulo').value.trim(), texto = $('#r-texto').value.trim();
    if (!titulo && !texto) { toast('Escreva o título ou o recado'); return; }
    const campos = { titulo: titulo, texto: texto, ate: $('#r-ate').value, fixado: $('#r-fixado').checked };
    if (novo) S.mural.push(Object.assign({ id: 'rc' + Date.now().toString(36), criadoEm: new Date().toISOString(), autor: autorAtual() }, campos));
    else { const r = S.mural.find(function (x) { return x.id === id; }); if (!r) return; Object.assign(r, campos); }
    LS.set('mural', S.mural);
    registrar(novo ? 'Publicou recado no mural' : 'Editou recado do mural', titulo || texto.slice(0, 40));
    fecharDlg(); render(); toast('Recado publicado' + (Sync.configured() ? '' : ' (só neste navegador — a sincronização não está ativa)'));
  }

  /* ---------- Importar / exportar ---------- */
  function lerArquivos(files) {
    const lidos = Array.from(files).map(function (f) {
      return f.arrayBuffer().then(function (buf) {
        const wb = XLSX.read(buf, { type: 'array' }); const ws = wb.Sheets[wb.SheetNames[0]];
        return L.lerLinhasPlanilha(XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false })).map(function (r) { return Object.assign({}, r); });
      });
    });
    Promise.all(lidos).then(function (listas) {
      const rows = [].concat.apply([], listas).map(function (r, i) { return Object.assign({ id: 'a' + (i + 1) }, r); });
      if (!rows.length) { toast('Não encontrei linhas de aulas nesse arquivo'); return; }
      /* Preencher "Disciplina a confirmar": se a planilha traz as mesmas aulas (curso, semestre, mês e datas), só troca o nome da disciplina. */
      const chv = function (r) { return [r.curso, r.semestre, r.mes, String(r.datas || '').replace(/\s+/g, ' ')].map(function (x) { return L.norm ? L.norm(x) : String(x || '').toLowerCase().trim(); }).join('|'); };
      const pend = S.rows.filter(function (r) { return /a confirmar/i.test(r.disciplina || ''); });
      const mapaNovo = {}; rows.forEach(function (r) { if (!/a confirmar/i.test(r.disciplina || '')) mapaNovo[chv(r)] = r; });
      const casam = pend.filter(function (r) { return mapaNovo[chv(r)]; });
      if (casam.length && confirm('Encontrei ' + casam.length + ' aulas "Disciplina a confirmar" que esta planilha já preenche.\n\nOK = só preencher o nome das disciplinas (nada é duplicado, o resto fica como está)\nCancelar = ver as outras opções (adicionar ou substituir tudo)')) {
        casam.forEach(function (r) { r.disciplina = mapaNovo[chv(r)].disciplina; });
        persistir(); registrar('Preencheu disciplinas a confirmar pela planilha', casam.length + ' aulas'); render(); toast(casam.length + ' disciplinas preenchidas.');
        return;
      }
      /* Nunca adiciona uma aula que o calendário já tem (mesmo curso, fase e mês, com a mesma disciplina ou as mesmas datas). */
      const jaTem = {}; D.aulas.forEach(function (a) { jaTem[chaveAula(a)] = 1; jaTem[chaveAula(a, true) + a.datas.join()] = 1; });
      const lidas = L.fromRows(rows), ineditas = rows.filter(function (r, i) { return !jaTem[chaveAula(lidas[i])] && !jaTem[chaveAula(lidas[i], true) + lidas[i].datas.join()]; });
      const puladas = rows.length - ineditas.length;
      const somar = S.rows.length && confirm('ADICIONAR ' + ineditas.length + ' aulas novas ao calendário atual (as ' + S.rows.length + ' linhas que já existem continuam)?' + (puladas ? '\n\n' + puladas + ' aulas da planilha já estão no calendário e serão ignoradas, para não duplicar.' : '') + '\n\nOK = adicionar\nCancelar = ver a opção de substituir tudo');
      if (somar) { const base = Date.now().toString(36); S.rows = S.rows.concat(ineditas.map(function (r, i) { return Object.assign({}, r, { id: 'a' + base + i }); })); }
      else { if (!confirm('SUBSTITUIR as ' + S.rows.length + ' linhas atuais por ' + rows.length + ' linhas importadas? As atuais serão apagadas.')) return; S.rows = rows; }
      const nImp = somar ? ineditas.length : rows.length;
      persistir(); registrar('Importou planilha do calendário', nImp + ' linhas'); render(); toast(nImp + ' linhas importadas. Confira a aba Conferência.');
    }).catch(function (e) { toast(e && e.message ? e.message : 'Não consegui ler o arquivo'); });
  }
  function lerMatriculas(file) {
    file.arrayBuffer().then(function (buf) {
      const wb = XLSX.read(buf, { type: 'array' }); const ws = wb.Sheets[wb.SheetNames[0]];
      const alunos = L.lerMatriculas(XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false }));
      if (!alunos.length) { toast('Não encontrei linhas de alunos nesse arquivo'); return; }
      S.matriculas = alunos; LS.set('matriculas', S.matriculas); registrar('Importou lista de matrículas', plural(alunos.length, 'linha', 'linhas')); render(); toast(plural(alunos.length, 'linha importada', 'linhas importadas'));
    }).catch(function (e) { toast(e && e.message ? e.message : 'Não consegui ler o arquivo'); });
  }
  function exportarXlsx() {
    const wb = XLSX.utils.book_new(); const fases = Array.from(new Set(D.aulas.map(function (a) { return a.fase; }))).sort();
    fases.forEach(function (f) {
      const aoa = [L.CABECALHO].concat(D.aulas.filter(function (a) { return a.fase === f; }).map(function (a) {
        const st = S.status[a.prof];
        return [a.row.curso, a.row.semestre, a.row.mes, a.row.disciplina, a.row.dia, a.row.datas, a.row.horario, a.row.professor, tel(a.prof), '',
          st ? ((st.indicacao && st.prestador && st.mentor) ? 'Sim' : 'Não') : '', st ? (st.capacitado ? 'Sim' : 'Não') : '', a.sala || ''];
      }));
      const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = [28, 12, 12, 46, 16, 26, 16, 22, 18, 22, 20, 13, 14].map(function (w) { return { wch: w }; });
      XLSX.utils.book_append_sheet(wb, ws, 'Fase ' + f);
    });
    baixar('calendario-polo-1740.xlsx', XLSX.write(wb, { type: 'array', bookType: 'xlsx' }), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }
  function backup() {
    baixar('backup-painel-1740.json', JSON.stringify({ versao: 1, rows: S.rows, contatos: S.contatos, status: S.status, tarefas: S.tarefas, cfg: S.cfg, pend: S.pend, prat: S.prat, pratItens: S.pratItens, ocorrencias: S.ocorrencias, estoque: S.estoque, afazeres: S.afazeres, provas: S.provas, materiaisChk: S.materiaisChk, mural: S.mural }, null, 1), 'application/json');
  }

  /* ---------- Ações ---------- */
  const ACTS = {
    fechar: function () { fecharDlg(); },
    sair: function (el, e) { if (e) e.preventDefault(); if (Sync.sair) Sync.sair(); },
    grupo: function (el) { abrirGrupo(el.dataset.key); },
    dia: function (el) { abrirDia(el.dataset.iso); },
    'sem-prev': function () { V.semana = L.addDays(V.semana, -7); render(); },
    'sem-next': function () { V.semana = L.addDays(V.semana, 7); render(); },
    'sem-hoje': function () { V.semana = L.mondayOf(HOJE); render(); },
    'sem-ir': function (el) { V.semana = L.mondayOf(el.dataset.iso); render(); },
    'mes-prev': function () { V.mes = somaMes(V.mes, -1); render(); },
    'mes-next': function () { V.mes = somaMes(V.mes, 1); render(); },
    'mes-hoje': function () { V.mes = YM_HOJE; render(); },
    'rot-prev': function () { V.mesRot = somaMes(V.mesRot, -1); render(); },
    'rot-next': function () { V.mesRot = somaMes(V.mesRot, 1); render(); },
    'rot-hoje': function () { V.mesRot = YM_HOJE; render(); },
    nova: function (el) { fecharDlg(); abrirEditar([], '', el.dataset.iso || ''); },
    editar: function (el) { abrirEditar(el.dataset.ids.split(','), el.dataset.primary); },
    'salvar-edicao': salvarEdicao,
    'limpar-repetidas': function () {
      const R = acharRepetidas(), sai = new Set(R.certas.map(function (c) { return c.sai.row; }));
      if (!sai.size || !confirm('Excluir ' + plural(sai.size, 'linha repetida', 'linhas repetidas') + ' do calendário?\n\nAntes, um backup é baixado neste aparelho.')) return;
      backup();
      S.rows = S.rows.filter(function (r) { return !sai.has(r); }); persistir();
      registrar('Limpou aulas repetidas', plural(sai.size, 'linha', 'linhas'));
      render(); toast(plural(sai.size, 'linha repetida excluída', 'linhas repetidas excluídas'));
    },
    'excluir-repetida': function (el) {
      const a = D.porId[el.dataset.id]; if (!a || !confirm('Excluir esta aula?\n\n' + a.curso + ' · Fase ' + a.fase + '\n' + a.disc + '\n' + a.datas.map(L.fmtBR).join(' e ') + '\n' + (a.prof || 'Sem professor'))) return;
      S.rows = S.rows.filter(function (r) { return r !== a.row; }); persistir();
      registrar('Excluiu aula', a.disc); render(); toast('Aula excluída');
    },
    'excluir-aula': function () {
      const f = $('#form-edit'), ids = f.dataset.ids.split(','), todos = $('#e-todos'), alvo = (todos && !todos.checked) ? [f.dataset.primary] : ids;
      if (!confirm('Excluir ' + plural(alvo.length, 'linha', 'linhas') + ' do calendário?')) return;
      const disc = alvo.map(function (id) { const r = S.rows.find(function (x) { return x.id === id; }); return r ? r.disciplina : ''; }).filter(Boolean)[0] || '';
      S.rows = S.rows.filter(function (r) { return alvo.indexOf(r.id) < 0; }); persistir();
      registrar('Excluiu aula', disc);
      fecharDlg(); render(); toast('Aula excluída' + (Sync.configured() ? '' : ' neste navegador'));
    },
    'copiar-msg': function () { copiar($('#msgTxt').value); },
    'copiar-cad': function (el) { copiar(L.msgCadastro(el.dataset.prof, S.status[el.dataset.prof], S.cfg)); },
    'agenda-prof': function (el) { V.fProf = el.dataset.prof; V.fCurso = ''; location.hash = '#calendario'; },
    'pdf-prof': function (el) {
      const sel = el.parentElement && el.parentElement.querySelector('.sel-mes-pdf[data-prof="' + el.dataset.prof.replace(/"/g, '\\"') + '"]');
      imprimirListaProf(el.dataset.prof, (sel && sel.value) || el.dataset.ymPadrao || YM_HOJE);
    },
    ics: function () { const gs = gruposFiltrados(); if (!gs.length) { toast('Nenhuma aula no filtro atual'); return; } baixar('agenda-polo-1740.ics', L.ics(gs), 'text/calendar;charset=utf-8'); },
    'pdf-mes': function () {
      const nomeArq = 'Calendario ' + nomeMes(V.mes) + (V.fProf && V.fProf !== '__sem' ? ' - ' + V.fProf : V.fCurso ? ' - ' + V.fCurso : '');
      const antigo = document.title; document.title = nomeArq;
      toast('Escolha "Salvar como PDF" na janela de impressão');
      setTimeout(function () { window.print(); document.title = antigo; }, 150);
    },
    'ics-tudo': function () { baixar('agenda-polo-1740.ics', L.ics(D.grupos), 'text/calendar;charset=utf-8'); },
    'ics-grupo': function (el) { const g = D.grupoPorKey[el.dataset.key]; baixar('aula-' + g.iso + '.ics', L.ics([g], g.disc), 'text/calendar;charset=utf-8'); },
    importar: function () { $('#arquivo').click(); },
    'importar-matriculas': function () { $('#arquivo-matriculas').click(); },
    'exportar-xlsx': exportarXlsx,
    datajs: function () { const rows = S.rows.map(function (r) { const o = Object.assign({}, r); delete o.id; return o; }); baixar('data.js', L.dataJs(rows, L.iso(new Date()), { responsavelCronograma: RESP, contatos: PUBLICO ? {} : S.contatos, pendencias: S.pend, praticas: Object.assign({}, DATA.praticas, { itens: S.pratItens }) }), 'text/javascript;charset=utf-8'); toast('Troque o data.js do repositório por este arquivo'); },
    restaurar: function () { if (!confirm('Descartar o rascunho local e voltar ao calendário publicado?')) return; LS.del('rows'); LS.del('rowsBase'); S.rows = baseRows(); recalc(); render(); toast('Rascunho descartado'); },
    'salvar-tels': function () { S.contatos = L.parseContatos($('#tels').value); LS.set('contatos', S.contatos); recalc(); registrar('Atualizou telefones', plural(Object.keys(S.contatos).length, 'contato', 'contatos')); render(); toast(plural(Object.keys(S.contatos).length, 'telefone salvo', 'telefones salvos')); },
    'salvar-ass': function () { S.cfg.assinatura = $('#ass').value.trim() || 'Coordenação Acadêmica — Polo 1740'; LS.set('cfg', S.cfg); toast('Assinatura salva'); },
    'salvar-autor': function () { const v = $('#autor').value.trim(); if (!v) { toast('Digite seu nome'); return; } S.cfg.autor = v; LS.set('cfg', S.cfg); toast('Nome salvo'); render(); },
    /* Equipe: sempre lê V.equipe (o array completo, vindo do sync) e grava de volta o array
       completo com a mudança — nunca um subconjunto, pra não perder quem já estava cadastrado,
       inclusive vendedoras do sistema de leads que não aparecem filtradas aqui. */
    'equipe-adicionar': function () {
      const nome = ($('#eq-nome').value || '').trim().replace(/\s+/g, ' ');
      const emailNovo = ($('#eq-email').value || '').trim().toLowerCase();
      const senha = ($('#eq-senha').value || '');
      const papel = $('#eq-papel').value;
      if (!nome) { toast('Informe o nome'); return; }
      const atuais = (V.equipe || []).map(function (x) { return Object.assign({}, x); });
      if (atuais.some(function (x) { return L.norm(x.nome) === L.norm(nome); })) { toast('Já existe alguém com esse nome na equipe'); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNovo)) { toast('Informe um e-mail válido'); return; }
      if (emailNovo && atuais.some(function (x) { return String(x.email || '').toLowerCase() === emailNovo; })) { toast('Esse e-mail já está na equipe'); return; }
      if (senha.length < 6) { toast('A senha precisa ter pelo menos 6 caracteres'); return; }
      atuais.push({ nome: nome, email: emailNovo, ativa: true, desde: HOJE, papel: papel });
      Sync.salvarEquipe(atuais).then(function (ok) {
        if (!ok) { toast('Não salvou — confira se é mesmo o seu login de administradora.'); return; }
        registrar('Adicionou à equipe', nome + ' · ' + (papel === 'permanencia' ? 'Permanência' : 'Vendedora'));
        render();
        if (!Sync.criarAcesso) { toast(nome + ' adicionada à equipe'); return; }
        Sync.criarAcesso(emailNovo, senha).then(function (r) {
          if (r.ok) toast(nome + ' adicionada, acesso pronto');
          else if (r.erro === 'auth/email-already-in-use') toast(nome + ' adicionada, mas esse e-mail já tinha conta — use "Senha de acesso" na lista pra trocar a senha');
          else toast(nome + ' adicionada, mas não deu pra criar o acesso agora — tente de novo em "Senha de acesso"');
        });
      });
    },
    'equipe-senha-abrir': function (el) { V.equipeSenhaPara = el.dataset.nome; V.equipeSenhaMsg = ''; render(); },
    'equipe-senha-cancelar': function () { V.equipeSenhaPara = ''; V.equipeSenhaMsg = ''; render(); },
    'equipe-senha-salvar': function () {
      const nome = V.equipeSenhaPara; if (!nome) return;
      const m = (V.equipe || []).find(function (x) { return x.nome === nome; });
      if (!m || !m.email) { toast('Essa pessoa não tem e-mail cadastrado'); return; }
      if (!Sync.criarAcesso) { toast('Essa ação não está disponível agora'); return; }
      const senha = ($('#eq-senha-nova') && $('#eq-senha-nova').value) || '';
      if (senha.length < 6) { toast('A senha precisa ter pelo menos 6 caracteres'); return; }
      Sync.criarAcesso(m.email, senha).then(function (r) {
        if (r.ok) {
          registrar('Definiu senha de acesso', nome);
          V.equipeSenhaPara = ''; V.equipeSenhaMsg = '';
          toast('Senha definida — avise ' + nome + ' por fora com o e-mail e a senha');
        } else if (r.erro === 'auth/email-already-in-use') {
          V.equipeSenhaMsg = 'Essa conta já existe. Pra trocar a senha: entre em console.firebase.google.com → projeto leads-unifecaf → Authentication → ache o e-mail dela → exclua o acesso → clique em "Definir senha" de novo aqui.';
        } else if (r.erro === 'auth/invalid-email') {
          V.equipeSenhaMsg = 'O e-mail cadastrado para essa pessoa não é válido.';
        } else {
          V.equipeSenhaMsg = 'Não consegui criar o acesso agora — confira a internet e tente de novo.';
        }
        render();
      });
    },
    'equipe-desativar': function (el) { V.equipeSaindo = el.dataset.nome; render(); },
    'equipe-desativar-cancelar': function () { V.equipeSaindo = ''; render(); },
    'equipe-desativar-ok': function () {
      const nome = V.equipeSaindo; if (!nome) return;
      const atuais = (V.equipe || []).map(function (x) { return x.nome === nome ? Object.assign({}, x, { ativa: false, saiuEm: HOJE }) : x; });
      Sync.salvarEquipe(atuais).then(function (ok) {
        if (ok) { registrar('Desativou da equipe', nome); toast(nome + ' desativada'); V.equipeSaindo = ''; }
        else toast('Não salvou — tente de novo.');
        render();
      });
    },
    'equipe-reativar': function (el) {
      const nome = el.dataset.nome;
      const atuais = (V.equipe || []).map(function (x) { return x.nome === nome ? Object.assign({}, x, { ativa: true, saiuEm: null }) : x; });
      Sync.salvarEquipe(atuais).then(function (ok) {
        if (ok) { registrar('Reativou na equipe', nome); toast(nome + ' reativada'); }
        else toast('Não salvou — tente de novo.');
        render();
      });
    },
    backup: backup,
    'restaurar-backup': function () { $('#arquivo-backup').click(); },
    'pend-add': function () {
      const t = $('#pend-t').value.trim(); if (!t) { toast('Escreva o que precisa ser decidido'); return; }
      S.pend.push({ id: 'u' + Date.now(), titulo: t, detalhe: $('#pend-d').value.trim(), resp: $('#pend-r').value.trim() || RESP, feito: false }); LS.set('pend', S.pend); registrar('Criou pendência', t); render(); toast('Pendência adicionada');
    },
    'pend-del': function (el) {
      if (!confirm('Excluir esta pendência?')) return;
      const p = S.pend.find(function (x) { return x.id === el.dataset.id; });
      S.pend = S.pend.filter(function (x) { return x.id !== el.dataset.id; }); LS.set('pend', S.pend);
      if (p) registrar('Excluiu pendência', p.titulo);
      render();
    },
    'prat-copiar': function (el) {
      const P = DATA.praticas, p = S.pratItens.find(function (x) { return x.id === el.dataset.id; }); if (!p) return;
      const st = S.prat[p.id] || {};
      copiar(L.mensagemPratica(p, { prof: st.prof || p.prof, assinatura: S.cfg.assinatura, curso: P.curso }));
    },
    'nova-pratica': function () { abrirEditarPratica(null); },
    'editar-pratica': function (el) { abrirEditarPratica(el.dataset.id); },
    'salvar-pratica': salvarPratica,
    'excluir-pratica': function () {
      const f = $('#form-pratica'); if (!f) return;
      const id = f.dataset.id; if (!confirm('Excluir esta prática?')) return;
      const p = S.pratItens.find(function (x) { return x.id === id; });
      S.pratItens = S.pratItens.filter(function (x) { return x.id !== id; }); LS.set('pratItens', S.pratItens);
      if (p) registrar('Excluiu prática EAD', p.tema);
      fecharDlg(); render(); toast('Prática excluída');
    },
    'usar-publicado': function () { LS.del('rows'); LS.set('rowsBase', DATA.atualizado || ''); S.rows = baseRows(); recalc(); render(); toast('Mostrando o calendário publicado'); },
    'ir-view': function (el) { location.hash = '#' + el.dataset.view; },
    'ignorar-aviso': function (el) {
      const sig = el.dataset.sig; S.ignorados[sig] = true; LS.set('ignorados', S.ignorados);
      registrar('Marcou aviso como revisado', sig.split('|').slice(1).join(' · '));
      render(); toast('Não vamos mais avisar sobre isso, a não ser que os dados mudem');
    },
    'reativar-aviso': function (el) {
      const sig = el.dataset.sig; delete S.ignorados[sig]; LS.set('ignorados', S.ignorados);
      registrar('Voltou a avisar sobre um item', sig.split('|').slice(1).join(' · '));
      render(); toast('Aviso reativado');
    },
    'manter-rascunho': function () { LS.set('rowsBase', DATA.atualizado || ''); render(); },
    'nova-ocorrencia': function () { abrirEditarOcorrencia(null); },
    'editar-ocorrencia': function (el) { abrirEditarOcorrencia(el.dataset.id); },
    'salvar-ocorrencia': salvarOcorrencia,
    'ocor-aba': function (el) { V.ocorAba = el.dataset.aba; render(); },
    /* Registrar uma nova resposta/atualização direto no card, sem precisar abrir "Editar" —
       guarda o texto, quem anotou (o nome salvo em Config) e quando (data/hora exatas). */
    'ocor-add-att': function (el) {
      const id = el.dataset.id;
      const campo = $('#ocor-att-' + CSS.escape(id));
      const texto = campo ? campo.value.trim() : '';
      if (!texto) { toast('Escreva a atualização antes de adicionar'); return; }
      const o = S.ocorrencias.find(function (x) { return x.id === id; });
      if (!o) return;
      o.atualizacoes = o.atualizacoes || [];
      o.atualizacoes.push({ texto: texto, autor: autorAtual(), data: new Date().toISOString() });
      LS.set('ocorrencias', S.ocorrencias);
      registrar('Adicionou atualização em ocorrência', o.aluno);
      render();
      toast('Atualização adicionada' + (Sync.configured() ? '' : ' neste navegador'));
    },
    'excluir-ocorrencia': function () {
      const f = $('#form-ocor'); if (!f) return;
      const id = f.dataset.id; if (!confirm('Excluir esta ocorrência?')) return;
      const o = S.ocorrencias.find(function (x) { return x.id === id; });
      S.ocorrencias = S.ocorrencias.filter(function (x) { return x.id !== id; }); LS.set('ocorrencias', S.ocorrencias);
      if (o) registrar('Excluiu ocorrência', o.aluno);
      fecharDlg(); render(); toast('Ocorrência excluída');
    },
    'novo-prova': function () { abrirEditarProva(null); },
    'editar-prova': function (el) { abrirEditarProva(el.dataset.id); },
    'salvar-prova': salvarProva,
    'excluir-prova': function () {
      const f = $('#form-prova'); if (!f) return;
      const id = f.dataset.id; if (!id || !confirm('Cancelar esta prova agendada?')) return;
      const p = S.provas.find(function (x) { return x.id === id; });
      S.provas = S.provas.filter(function (x) { return x.id !== id; }); LS.set('provas', S.provas);
      if (p) registrar('Cancelou prova agendada', p.aluno);
      fecharDlg(); render(); toast('Prova cancelada');
    },
    'novo-estoque': function () { abrirEditarEstoque(null); },
    'editar-estoque': function (el) { abrirEditarEstoque(el.dataset.id); },
    'salvar-estoque': salvarEstoque,
    'excluir-estoque': function () {
      const f = $('#form-estoque'); if (!f) return;
      const id = f.dataset.id; if (!confirm('Excluir este item?')) return;
      const i = S.estoque.find(function (x) { return x.id === id; });
      S.estoque = S.estoque.filter(function (x) { return x.id !== id; }); LS.set('estoque', S.estoque);
      if (i) registrar('Excluiu item de estoque', i.item);
      fecharDlg(); render(); toast('Item excluído');
    },
    'tarefa-aba': function (el) { V.tarefaAba = el.dataset.aba; render(); },
    'mat-sub': function (el) { V.matSub = el.dataset.sub; render(); },
    'mat-fase': function (el) { V.matFase = el.dataset.fase ? Number(el.dataset.fase) : null; V.matDisc = ''; render(); },
    'novo-afazer': function () { abrirEditarAfazer(null); },
    'novo-recado': function () { abrirEditarRecado(null); },
    'editar-recado': function (el) { abrirEditarRecado(el.dataset.id); },
    'salvar-recado': salvarRecado,
    'excluir-recado': function () {
      const f = $('#form-recado'); if (!f) return;
      const id = f.dataset.id; if (!confirm('Apagar este recado? Ele some do painel dos alunos.')) return;
      const r = S.mural.find(function (x) { return x.id === id; });
      S.mural = S.mural.filter(function (x) { return x.id !== id; }); LS.set('mural', S.mural);
      if (r) registrar('Apagou recado do mural', r.titulo || '');
      fecharDlg(); render(); toast('Recado apagado');
    },
    'recado-fixar': function (el) { const r = S.mural.find(function (x) { return x.id === el.dataset.id; }); if (!r) return; r.fixado = !r.fixado; LS.set('mural', S.mural); render(); },
    'novo-afazer-dia': function (el) { abrirEditarAfazer(null, el.dataset.iso); },
    'editar-afazer': function (el) { abrirEditarAfazer(el.dataset.id); },
    'tarefa-view': function (el) { V.tarefaView = el.dataset.view === 'calendario' ? 'calendario' : 'lista'; render(); },
    'tarefa-mes-prev': function () { V.tarefaMes = somaMes(V.tarefaMes, -1); render(); },
    'tarefa-mes-next': function () { V.tarefaMes = somaMes(V.tarefaMes, 1); render(); },
    'tarefa-mes-hoje': function () { V.tarefaMes = YM_HOJE; render(); },
    'tarefa-dia': function (el) { abrirDiaTarefas(el.dataset.iso); },
    'salvar-afazer': salvarAfazer,
    /* Registrar uma nova atualização direto no card, sem precisar abrir "Editar" — guarda o texto,
       quem anotou (o e-mail de login, ou o nome salvo em Config) e quando. */
    'afazer-add-att': function (el) {
      const id = el.dataset.id;
      const campo = $('#taf-att-' + CSS.escape(id));
      const texto = campo ? campo.value.trim() : '';
      if (!texto) { toast('Escreva a atualização antes de adicionar'); return; }
      const t = S.afazeres.find(function (x) { return x.id === id; });
      if (!t) return;
      t.atualizacoes = t.atualizacoes || [];
      t.atualizacoes.push({ texto: texto, autor: autorAtual(), data: new Date().toISOString() });
      LS.set('afazeres', S.afazeres);
      registrar('Adicionou atualização em tarefa', t.demanda);
      render();
      toast('Atualização adicionada' + (Sync.configured() ? '' : ' neste navegador'));
    },
    'excluir-afazer': function () {
      const f = $('#form-afazer'); if (!f) return;
      const id = f.dataset.id; if (!confirm('Excluir esta tarefa?')) return;
      const t = S.afazeres.find(function (x) { return x.id === id; });
      S.afazeres = S.afazeres.filter(function (x) { return x.id !== id; }); LS.set('afazeres', S.afazeres);
      if (t) registrar('Excluiu tarefa', t.demanda);
      fecharDlg(); render(); toast('Tarefa excluída');
    }
  };
  const CHG = {
    fCurso: function (el) { V.fCurso = el.value; render(); },
    aCurso: function (el) { V.aCurso = el.value; render(); },
    aCoorte: function (el) { V.aCoorte = el.value; render(); },
    aRisco: function (el) { V.aRisco = el.checked; render(); },
    fProf: function (el) { V.fProf = el.value; render(); },
    passado: function (el) { V.passado = el.checked; render(); },
    pratPassado: function (el) { V.pratPassado = el.checked; render(); },
    verIgnorados: function (el) { V.verIgnorados = el.checked; render(); },
    'ocor-resp': function (el) { const o = S.ocorrencias.find(function (x) { return x.id === el.dataset.id; }); if (!o) return; o.responsavel = el.value; LS.set('ocorrencias', S.ocorrencias); if (el.value === 'Resolvido' && !o.solucaoEm) o.solucaoEm = HOJE; registrar('Atualizou responsável da ocorrência', o.aluno + ' · ' + (el.value || 'sem responsável')); render(); },
    /* Trocar a data no diálogo de "Nova prova" precisa recalcular os horários daquele dia (cada
       dia da semana tem uma janela diferente) — redesenha o diálogo preservando o que já foi
       digitado nos outros campos. */
    'prova-data-preview': function (el) {
      const f = $('#form-prova'); const id = f ? f.dataset.id : '';
      const valores = valoresAtuaisFormProva();
      valores.data = el.value; valores.horaInicio = '';
      abrirEditarProva(id || null, valores);
    },
    /* Trocar entre um horário padrão e "Outro horário (caso específico)" precisa redesenhar o
       diálogo pra mostrar/escoder os campos de início e término do horário específico. */
    'prova-horario-preview': function (el) {
      const f = $('#form-prova'); const id = f ? f.dataset.id : '';
      const valores = valoresAtuaisFormProva();
      valores.horaInicio = el.value;
      if (el.value !== 'custom') { valores.customInicio = ''; valores.customFim = ''; }
      abrirEditarProva(id || null, valores);
    },
    'prova-ver-data': function (el) { V.provaVerData = el.value; render(); },
    'prova-passadas': function (el) { V.provaPassadas = el.checked; render(); },
    'estoque-comprar': function (el) { const i = S.estoque.find(function (x) { return x.id === el.dataset.id; }); if (!i) return; i.comprar = el.checked; LS.set('estoque', S.estoque); render(); const n = $('input[data-chg="estoque-comprar"][data-id="' + CSS.escape(i.id) + '"]'); if (n) n.focus(); },
    'afazer-feito': function (el) { const t = S.afazeres.find(function (x) { return x.id === el.dataset.id; }); if (!t) return; t.feito = el.checked; LS.set('afazeres', S.afazeres); if (el.checked) registrar('Concluiu tarefa', t.demanda); render(); const n = $('input[data-chg="afazer-feito"][data-id="' + CSS.escape(t.id) + '"]'); if (n) n.focus(); },
    status: function (el) { const p = el.dataset.prof, k = el.dataset.k; S.status[p] = S.status[p] || {}; S.status[p][k] = el.checked; LS.set('status', S.status); render(); const n = $('input[data-chg="status"][data-prof="' + CSS.escape(p) + '"][data-k="' + k + '"]'); if (n) n.focus(); },
    tarefa: function (el) { const id = el.dataset.id; S.tarefas[id] = el.checked; LS.set('tarefas', S.tarefas); render(); const n = $('input[data-chg="tarefa"][data-id="' + CSS.escape(id) + '"]'); if (n) n.focus(); },
    'pend-feito': function (el) { const p = S.pend.find(function (x) { return x.id === el.dataset.id; }); if (!p) return; p.feito = el.checked; LS.set('pend', S.pend); if (el.checked) registrar('Resolveu pendência', p.titulo); render(); const n = $('input[data-chg="pend-feito"][data-id="' + CSS.escape(p.id) + '"]'); if (n) n.focus(); },
    'prat-chk': function (el) { const id = el.dataset.id; S.prat[id] = S.prat[id] || { chk: {}, prof: '' }; S.prat[id].chk = S.prat[id].chk || {}; S.prat[id].chk[el.dataset.k] = el.checked; LS.set('prat', S.prat); render(); const n = $('input[data-chg="prat-chk"][data-id="' + CSS.escape(id) + '"][data-k="' + el.dataset.k + '"]'); if (n) n.focus(); },
    'prat-prof': function (el) { const id = el.dataset.id; S.prat[id] = S.prat[id] || { chk: {}, prof: '' }; S.prat[id].prof = el.value; LS.set('prat', S.prat); render(); },
    'aula-chk': function (el) { const key = el.dataset.key; S.aulaChk[key] = S.aulaChk[key] || {}; S.aulaChk[key][el.dataset.k] = el.checked; LS.set('aulaChk', S.aulaChk); render(); const n = $('input[data-chg="aula-chk"][data-key="' + CSS.escape(key) + '"][data-k="' + el.dataset.k + '"]'); if (n) n.focus(); },
    'matr-corte': function (el) { const key = el.dataset.key; S.turmaCfg[key] = S.turmaCfg[key] || {}; S.turmaCfg[key].corte = Math.max(1, parseInt(el.value, 10) || 15); LS.set('turmaCfg', S.turmaCfg); registrar('Ajustou corte mínimo', key.replace('|', ' · ') + ' → ' + S.turmaCfg[key].corte); render(); },
    'matr-formada': function (el) { const key = el.dataset.key; S.turmaCfg[key] = S.turmaCfg[key] || {}; S.turmaCfg[key].formada = el.checked; LS.set('turmaCfg', S.turmaCfg); registrar(el.checked ? 'Marcou turma como formada' : 'Desmarcou turma como formada', key.replace('|', ' · ')); render(); },
    msgSel: function (el) {
      const m = V.msgs.find(function (x) { return x.id === el.value; }); if (!m) return; $('#msgTxt').value = m.texto; atualizarWa();
    },
    matCurso: function (el) { V.matCurso = el.value; V.matFase = null; V.matDisc = ''; render(); },
    matDisc: function (el) {
      V.matDisc = el.value;
      if (el.value) { const partes = el.value.split('|'); V.matFase = Number(partes[0]); } else { V.matFase = null; }
      render();
    },
    matOrcCurso: function (el) { V.matOrcCurso = el.value; render(); },
    'mat-item': function (el) {
      const key = el.dataset.key, tipo = el.dataset.tipo;
      if (el.checked) { S.materiaisChk[key] = { por: autorAtual(), em: new Date().toISOString() }; registrar(tipo === 'sede' ? 'Marcou item de material da sede como recebido' : 'Marcou item de material do polo como comprado', key); }
      else { delete S.materiaisChk[key]; }
      LS.set('materiaisChk', S.materiaisChk);
      render(); const n = $('input[data-chg="mat-item"][data-key="' + CSS.escape(key) + '"]'); if (n) n.focus();
    }
  };
  function atualizarWa() { const b = $('#waBtn'); if (b && V.msgTel) b.href = L.waUrl(V.msgTel, $('#msgTxt').value); }

  document.addEventListener('click', function (e) {
    if (e.target === $('#dlg')) { fecharDlg(); return; }
    const el = e.target.closest('[data-act]'); if (!el) return;
    const fn = ACTS[el.dataset.act]; if (fn) fn(el, e);
  });
  document.addEventListener('change', function (e) {
    const el = e.target;
    if (el.id === 'arquivo' && el.files.length) { lerArquivos(el.files); el.value = ''; return; }
    if (el.id === 'arquivo-matriculas' && el.files.length) { lerMatriculas(el.files[0]); el.value = ''; return; }
    if (el.id === 'arquivo-backup' && el.files.length) {
      el.files[0].text().then(function (t) {
        const b = JSON.parse(t); if (!b || !Array.isArray(b.rows)) throw new Error('Arquivo de backup inválido');
        if (!confirm('Substituir os dados deste navegador pelo backup?')) return;
        S.rows = b.rows; S.contatos = b.contatos || {}; S.status = b.status || {}; S.tarefas = b.tarefas || {}; S.cfg = Object.assign(S.cfg, b.cfg || {}); if (b.pend) { S.pend = b.pend; LS.set('pend', S.pend); } if (b.prat) { S.prat = b.prat; LS.set('prat', S.prat); } if (b.pratItens) { S.pratItens = b.pratItens; LS.set('pratItens', S.pratItens); }
        if (b.ocorrencias) { S.ocorrencias = b.ocorrencias; LS.set('ocorrencias', S.ocorrencias); } if (b.estoque) { S.estoque = b.estoque; LS.set('estoque', S.estoque); } if (b.afazeres) { S.afazeres = b.afazeres; LS.set('afazeres', S.afazeres); } if (b.provas) { S.provas = b.provas; LS.set('provas', S.provas); } if (b.mural) { S.mural = b.mural; LS.set('mural', S.mural); }
        LS.set('contatos', S.contatos); LS.set('status', S.status); LS.set('tarefas', S.tarefas); LS.set('cfg', S.cfg); persistir(); render(); toast('Backup carregado');
      }).catch(function (err) { toast(err.message || 'Não consegui ler o backup'); }); el.value = ''; return;
    }
    if (el.dataset && el.dataset.chg && CHG[el.dataset.chg]) CHG[el.dataset.chg](el);
    if (el.id === 'e-d1' && el.value) { $('#e-mes').value = String(Number(el.value.slice(5, 7))); const d2 = $('#e-d2'); if (!d2.value) d2.value = L.addDays(el.value, 14); }
  });
  document.addEventListener('input', function (e) {
    if (e.target.id === 'msgTxt') atualizarWa();
    if (e.target.id === 'a-busca') { V.aBusca = e.target.value; clearTimeout(V.aBuscaT); V.aBuscaT = setTimeout(function () { render(); const i = $('#a-busca'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); }
    if (e.target.id === 'onde-q') { V.ondeQ = e.target.value; const alvoOnde = $('#onde-resultados'); if (alvoOnde) alvoOnde.innerHTML = renderOndeResultados(V.ondeQ); }
    if (e.target.id === 'busca-q') {
      V.busca = e.target.value;
      const alvo = $('#busca-resultados');
      if (alvo) alvo.innerHTML = renderResultadosBusca(V.busca);
    }
  });

  /* ---------- Render e rotas ---------- */
  const RENDER = { semana: viewSemana, calendario: viewCalendario, professores: viewProfessores, conferencia: viewConferencia, rotina: viewRotina, praticas: viewPraticas, ocorrencias: viewOcorrencias, provas: viewProvas, estoque: viewEstoque, afazeres: viewAfazeres, materiais: viewMateriais, mural: viewMural, onde: viewOnde, buscar: viewBusca, guia: viewGuia, dados: viewDados, alunos: viewAlunos };
  function banner() {
    if (Sync.configured()) return '';
    const rascunho = LS.get('rows', null), base = LS.get('rowsBase', '');
    if (rascunho && DATA.atualizado && base !== DATA.atualizado) {
      return '<div class="aviso"><b>O calendário publicado foi atualizado (' + esc(DATA.atualizado) + ').</b> Este navegador tem um rascunho de uma versão anterior. <button type="button" class="linkbtn" data-act="usar-publicado">Usar o publicado</button> ou <button type="button" class="linkbtn" data-act="manter-rascunho">manter meu rascunho</button>.</div>';
    }
    return '';
  }
  function render() {
    const id = RENDER[V.view] ? V.view : 'semana';
    const nErr = issuesFuturas('erro').length + pendAbertas().length, rasc = !!LS.get('rows', null);
    $('#nav').innerHTML = VIEWS.map(function (v) {
      return '<a href="#' + v.id + '"' + (v.id === id ? ' aria-current="page"' : '') + '>' + svg(v.id) + v.nome + (v.id === 'conferencia' && nErr ? '<span class="n" title="Erros de hoje em diante e decisões pendentes">' + nErr + '</span>' : '') + '</a>';
    }).join('') + '<hr class="sep-nav">' + EXT_LINKS.map(function (l) {
      return '<a href="' + esc(l.url) + '" target="_blank" rel="noopener" class="nav-ext">' + svg(l.id) + l.nome + '</a>';
    }).join('') + (Sync.email && Sync.email() ? '<a href="#" class="nav-ext" data-act="sair" title="' + esc(Sync.email()) + '">' + svg('sair') + 'Sair</a>' : '');
    const foot = $('.rodape');
    if (foot) {
      const rotFoot = { login: 'Entre com seu e-mail e senha para carregar os dados da equipe.', 'sem-acesso': 'Seu e-mail ainda não tem acesso ao painel.', 'sem-config': 'Os dados ficam neste navegador. Para publicar mudanças, use Dados › Baixar data.js.', conectando: 'Conectando à sincronização entre navegadores…', sincronizado: 'Sincronizado: as alterações aparecem para toda a equipe.', erro: 'Não consegui sincronizar agora. Os dados continuam salvos neste navegador.' };
      foot.textContent = Sync.configured() ? rotFoot[V.syncStatus] : (rasc ? 'Rascunho local: as mudanças ainda não foram publicadas. Dados › Baixar data.js.' : rotFoot['sem-config']);
    }
    const app = $('#app'); app.innerHTML = banner() + RENDER[id]();
  }
  function rota() {
    const h = (location.hash || '#semana').slice(1); V.view = RENDER[h] ? h : 'semana'; render(); window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', rota);
  try { window.matchMedia('(max-width: 820px)').addEventListener('change', function () { if (V.view === 'semana') render(); }); } catch (e) { /* navegadores antigos */ }

  /* ---------- Evita que uma aba esquecida aberta por dias sobrescreva alterações mais novas ----------
     Cada tecla sincronizada (tarefas, ocorrências, etc.) é enviada ao banco por inteiro sempre que
     alguém altera algo nela nesta aba. Se o computador ficar em espera/a aba ficar em segundo plano
     por muito tempo, o conteúdo que essa aba tem na memória fica velho; ao voltar, se a pessoa editar
     algo antes do navegador receber a atualização mais recente do banco, a edição envia de volta a
     versão velha por inteiro — apagando o que outras pessoas alteraram nesses dias. Por isso, quando a
     aba volta a ficar visível depois de passar um tempo escondida, ela recarrega a página pra garantir
     que começa do estado mais recente antes de aceitar qualquer edição nova. */
  (function () {
    let escondidoDesde = null;
    const LIMITE_MS = 3 * 60 * 1000; /* 3 minutos escondida já é sinal de computador em espera ou aba trocada por muito tempo */
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') { escondidoDesde = Date.now(); return; }
      if (!escondidoDesde) return;
      const parado = Date.now() - escondidoDesde;
      escondidoDesde = null;
      if (parado <= LIMITE_MS) return;
      const ae = document.activeElement;
      const editando = ae && (ae.tagName === 'TEXTAREA' || ae.tagName === 'INPUT') && ae.value;
      if (editando) return; /* não recarrega e perde o que a pessoa está digitando agora */
      location.reload();
    });
  })();

  /* ---------- Sincronização entre navegadores (se configurada em sync-config.js) ---------- */
  function aplicarRemoto(dados) {
    let mudou = false;
    guardarRowsBanco(dados.rows);
    CHAVES_SYNC.forEach(function (k) {
      if (dados[k] === undefined) return;
      S[k] = k === 'cfg' ? Object.assign({ assinatura: 'Coordenação Acadêmica — Polo 1740' }, dados[k]) : dados[k];
      LS.setLocal(k, S[k]); mudou = true;
    });
    /* Migração única: as abas Ocorrências/Estoque/Tarefas foram sincronizadas vazias antes de
       existirem os itens das planilhas. Na primeira vez que qualquer navegador abrir o painel
       depois desta atualização, se estiverem vazias no banco compartilhado, preenche com os
       itens que já vieram no data.js e marca a migração como feita (pra nunca repetir, mesmo
       se depois alguém apagar tudo de propósito). */
    if (!S.cfg.seedNovasAbasV1) {
      const semear = { ocorrencias: DATA.ocorrencias || [], estoque: DATA.estoque || [], afazeres: DATA.afazeres || [] };
      let algumaSemeada = false;
      ['ocorrencias', 'estoque', 'afazeres'].forEach(function (k) {
        if ((!S[k] || !S[k].length) && semear[k].length) {
          S[k] = semear[k].map(function (x) { return Object.assign({}, x); });
          LS.setLocal(k, S[k]);
          algumaSemeada = true;
        }
      });
      S.cfg = Object.assign({}, S.cfg, { seedNovasAbasV1: true });
      LS.set('cfg', S.cfg);
      if (algumaSemeada) { LS.set('ocorrencias', S.ocorrencias); LS.set('estoque', S.estoque); LS.set('afazeres', S.afazeres); }
      mudou = true;
    }
    if (mudou) { recalc(); render(); }
  }
  function estadoAtual() {
    const o = {}; CHAVES_SYNC.forEach(function (k) { o[k] = S[k]; }); return o;
  }

  /* Cópia pública (painel dos alunos): aulas do calendário + encontros de Práticas EAD (turma própria) + mural. */
  function linhasPublicas() {
    const base = S.rows.slice(), P = DATA.praticas || {};
    (S.pratItens || []).forEach(function (p) {
      if (!p.data) return;
      const st = (S.prat && S.prat[p.id]) || {};
      base.push({ curso: 'Práticas EAD', mes: L.MESES[Number(p.data.slice(5, 7)) - 1].toUpperCase(), disciplina: p.tema + ' · Biomedicina e Farmácia', semestre: '', dia: L.DIAS[L.weekday(p.data)], datas: L.fmtBR(p.data), horario: p.hora || '', professor: st.prof || p.prof || '', sala: p.sala || '', obs: p.obs || '' });
    });
    return base;
  }
  if (Sync.definirPublico) Sync.definirPublico(function () {
    return { rows: linhasPublicas(), mural: (S.mural || []).filter(recadoAtivo).map(function (r) { return { id: r.id, titulo: r.titulo || '', texto: r.texto || '', fixado: !!r.fixado, ate: r.ate || '', criadoEm: r.criadoEm || '' }; }) };
  });
  recalc();
  Sync.init(aplicarRemoto, function (status) { V.syncStatus = status; render(); }, estadoAtual);
  if (Sync.onAlunos) Sync.onAlunos(function (lista) { V.alunos = lista; if (V.view === 'alunos' || V.view === 'dados') render(); });
  if (Sync.onEquipe) Sync.onEquipe(function (lista) { V.equipe = lista || []; if (V.view === 'dados') render(); });
  rota();
  window.__painel = { S: S, D: D, V: V, render: render, recalc: recalc, abrirGrupo: abrirGrupo, abrirEditar: abrirEditar };
})();
