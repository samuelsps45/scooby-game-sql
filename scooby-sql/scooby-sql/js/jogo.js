/* MOTOR DO JOGO: telas, cutscenes, níveis, missões, recompensas, progresso e restauração.
   O banco da investigação (Banco.db()) é único: o que o jogador faz numa missão vale para as seguintes. */
'use strict';

const CHAVE = 'scoobySqlProgresso2';
const novoEstado = () => ({ feitos: {}, vistas: {}, backup: false });
let estado = carregar();      // { feitos: {idMissao: pontos}, vistas: {cena: true}, backup: bool }
let atual = null;             // missão aberta: { id, m, erros, dica, rev, snap, iniciais, clone }
let cena = null, aoConfirmar = null;
let hist = [], histPos = 0;   // histórico de comandos (Alt + ↑/↓)

const $ = s => document.querySelector(s);
const M = id => MISSOES[id - 1];
function carregar() { try { return Object.assign(novoEstado(), JSON.parse(localStorage.getItem(CHAVE)) || {}); } catch (e) { return novoEstado(); } }
function salvar() { try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (e) {} }
const total = () => Object.values(estado.feitos).reduce((a, b) => a + b, 0);
const dbAtual = () => atual.rev ? atual.clone : Banco.db();

/* ---------- Telas ---------- */
function mostrar(nome) {
  document.querySelectorAll('.tela').forEach(t => t.classList.remove('ativa'));
  $('#tela-' + nome).classList.add('ativa'); window.scrollTo(0, 0);
  const c = $('#cortina'); c.className = 'cortina'; void c.offsetWidth; c.className = 'cortina rodar';   // transição: sai do preto
  if (nome === 'menu') atualizarMenu();
}
function irMapa() { $('#modal').hidden = true; desenharMapa(); mostrar('mapa'); }

/* ---------- Cutscenes: abertura animada, texto digitado, atores em cena e transições ----------
   Avançar: clique no palco, botão Próximo, Enter, Espaço ou seta. O primeiro toque completa o texto.
   Pular: botão "Pular cena" ou Esc. */
const VELOCIDADE = 18;   // ms por letra
function tocarCena(nome, depois, vars) {
  if (cena) clearInterval(cena.timer);   // nunca deixa o texto de uma cena anterior rodando
  const c = CENAS[nome];
  cena = { nome, c, falas: c.falas, i: -1, depois, vars: Object.assign({ nome: 'Silas Crane', n: 6 }, vars), recentes: [], timer: null, fase: 'fala', digitando: false };
  $('#cena-palco').className = 'cena-palco cen-' + c.cenario;
  $('#cena-atores').innerHTML = '';
  mostrar('cena'); if (c.abertura) Som.tocar('cena');
  if (c.abertura) { cena.fase = 'abertura'; cena.ab = 0; $('#cena-abertura').hidden = false; $('#cena-balao').classList.add('oculto'); cartao(); }
  else avancar();
}
function cenaUmaVez(nome, depois, vars) { estado.vistas[nome] ? depois() : tocarCena(nome, depois, vars); }
function cartao() {
  const e = $('#cena-abertura-texto'); e.textContent = cena.c.abertura[cena.ab]; e.className = ''; void e.offsetWidth; e.className = 'surge';
  const me = cena;
  cena.timer = setTimeout(() => { if (cena !== me || cena.fase !== 'abertura') return; if (++cena.ab < cena.c.abertura.length) cartao(); else fimAbertura(); }, 1700);
}
function fimAbertura() {
  clearInterval(cena.timer); cena.fase = 'fala';
  $('#cena-abertura').hidden = true; $('#cena-balao').classList.remove('oculto'); avancar();
}
function proxFala() {
  if (!cena) return;
  if (cena.fase === 'abertura') return fimAbertura();
  if (cena.digitando) return completar();
  avancar();
}
function avancar() {
  if (++cena.i >= cena.falas.length) return fimCena();
  const f = cena.falas[cena.i];
  cena.recentes = [f.quem].concat(cena.recentes.filter(q => q !== f.quem)).slice(0, 3);
  const box = $('#cena-atores');
  box.innerHTML = cena.recentes.slice().reverse().map(q =>
    `<div class="ator ${q === f.quem ? 'fala' : 'quieto'}">${Avatar.svg(q, q === f.quem ? (f.humor || 'neutro') : 'neutro')}</div>`).join('');
  if (f.efeito) { Som.tocar('revelacao'); const p = $('#cena-palco'); p.classList.remove('flash'); void p.offsetWidth; p.classList.add('flash'); }
  $('#cena-nome').textContent = PERSONAGENS[f.quem].nome;
  cena.texto = f.fala.replace(/\{(\w+)\}/g, (m, k) => cena.vars[k] !== undefined ? cena.vars[k] : m);
  $('#cena-progresso').textContent = (cena.i + 1) + ' / ' + cena.falas.length;
  $('#cena-prox').textContent = cena.i === cena.falas.length - 1 ? 'Continuar ▶' : 'Próximo ▶';
  let k = 0; cena.digitando = true; $('#cena-texto').textContent = '';
  clearInterval(cena.timer);
  const me = cena;
  cena.timer = setInterval(() => { if (cena !== me) return clearInterval(cena ? cena.timer : undefined); $('#cena-texto').textContent = cena.texto.slice(0, ++k); if (k >= cena.texto.length) completar(); }, VELOCIDADE);
}
function completar() { clearInterval(cena.timer); cena.digitando = false; $('#cena-texto').textContent = cena.texto; }
function fimCena() {
  if (!cena) return;
  clearInterval(cena.timer);
  estado.vistas[cena.nome] = true; salvar();
  const depois = cena.depois; cena = null; depois();
}

/* ---------- Personagem acompanhando a missão: fala de abertura e reações ---------- */
let ultimaReacao = {};
function falar(quem, texto, humor) {
  $('#mentor-av').innerHTML = Avatar.svg(quem, humor || 'neutro');
  $('#mentor-nome').textContent = PERSONAGENS[quem].nome; $('#mentor-fala').textContent = texto;
  const b = $('#mentor'); b.classList.remove('fala'); void b.offsetWidth; b.classList.add('fala');
}
/* Sorteia uma reação do tipo (ok, erro, incompleto, bloqueio, ajuda, dica, desfazer) sem repetir a anterior.
   Com "exceto", só devolve a reação (não mexe no painel do personagem). */
function reagir(tipo, exceto) {
  const todas = REACOES[tipo], outras = todas.filter(r => r.quem !== exceto), lista = outras.length ? outras : todas;
  let r; do { r = lista[Math.floor(Math.random() * lista.length)]; } while (lista.length > 1 && r === ultimaReacao[tipo]);
  ultimaReacao[tipo] = r;
  if (!exceto) falar(r.quem, r.fala, r.humor);
  return r;
}

/* ---------- Mapa: missões só liberam em sequência, então cada nível exige o anterior completo ---------- */
const liberada = id => id === 1 || (id - 1) in estado.feitos;
const feitas = () => Object.keys(estado.feitos).length;
const proximaMissao = () => { for (let id = 1; id <= 19; id++) if (!(id in estado.feitos)) return id; return null; };
function barraHTML(v, max, rotulo) {
  return `<div class="barra-prog" role="progressbar" aria-label="${esc(rotulo)}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${v}"><span style="width:${Math.round(100 * v / max)}%"></span></div>`;
}
function atualizarMenu() { $('#menu-continuar').textContent = feitas() ? `🗺️ Continuar aventura · ${feitas()}/19` : '🗺️ Continuar aventura'; }
/* Mapa ilustrado: cada nível é um cenário com trilha tracejada (em zigue-zague) e as missões como pontos no caminho. */
function desenharMapa() {
  $('#mapa-pontos').textContent = total();
  $('#progresso-geral').innerHTML = barraHTML(feitas(), 19, 'Progresso da investigação') + `<span class="status">${feitas()}/19 missões</span>`;
  const prox = proximaMissao();
  $('#btn-proxima').textContent = prox ? `▶ ${feitas() ? 'Continuar' : 'Começar'}: missão ${prox} · ${M(prox).titulo}` : '🏆 Rever o caderno de evidências';
  const caixa = $('#mapa-fases'); caixa.innerHTML = '';
  NIVEIS.forEach((nv, n) => {
    const fe = nv.missoes.filter(id => id in estado.feitos).length, bloq = !liberada(nv.missoes[0]);
    const linhas = Math.ceil(nv.missoes.length / 5), ALT = linhas === 1 ? 150 : 100;   // níveis de uma linha ganham mais cenário
    const pos = nv.missoes.map((id, i) => { const r = Math.floor(i / 5), c = r % 2 ? 4 - (i % 5) : i % 5; return { id, x: 10 + c * 20, y: r * ALT + ALT / 2 }; });
    const nos = pos.map(p => {
      const feito = p.id in estado.feitos, livre = liberada(p.id), t = esc(M(p.id).titulo);
      const cls = 'no' + (feito ? ' feito' : p.id === prox ? ' atual' : livre ? '' : ' trancado');
      return `<button class="${cls}" style="left:${p.x}%;top:${p.y}px" data-acao="abrirmissao" data-id="${p.id}"${livre ? '' : ' disabled'} title="${t}" aria-label="Missão ${p.id}: ${t}, ${feito ? 'concluída' : livre ? 'disponível' : 'bloqueada'}">${feito ? `✔<span class="n">${p.id}</span>` : livre ? p.id : '🔒'}</button>`;
    }).join('');
    const card = document.createElement('div'); card.className = 'nivel' + (bloq ? ' bloqueado' : '');
    card.innerHTML = `<div class="nivel-topo"><div><h3>${nv.icone} Nível ${n + 1}: ${esc(nv.nome)}</h3><p class="status">${esc(nv.episodio)}${bloq ? ' · 🔒 conclua o nível anterior' : ''}</p></div>`
      + `<div class="nivel-prog">${barraHTML(fe, nv.missoes.length, 'Progresso do nível ' + (n + 1))}<span>${fe}/${nv.missoes.length}</span></div></div>`
      + `<div class="mapa n${n + 1}" style="height:${linhas * ALT}px"><svg viewBox="0 0 100 ${linhas * ALT}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pos.map(p => p.x + ',' + p.y).join(' ')}"/></svg>${nos}</div>`;
    caixa.appendChild(card);
  });
}
function desenharCaderno() {
  const itens = MISSOES.filter(m => m.id in estado.feitos);
  $('#caderno-lista').innerHTML = itens.length
    ? itens.map(m => `<div class="item-caderno"><span class="icone">${m.premio.icone}</span><div><b>${esc(m.premio.nome)}</b><br>${esc(m.premio.texto)}<br><small>Missão ${m.id} · ${estado.feitos[m.id]} pts</small></div></div>`).join('')
    : '<p>Ainda não há evidências. Cumpra missões para ganhar recompensas!</p>';
}

/* ---------- Missões ---------- */
function abrirMissao(id) {
  if (!Banco.pronto()) return alert('O banco de dados ainda não carregou. Verifique a internet e recarregue a página.');
  cenaUmaVez(NIVEIS[M(id).nivel - 1].cenaInicio, () => iniciar(id));
}
function iniciar(id) {
  const m = M(id), rev = id in estado.feitos;
  if (atual && atual.clone) atual.clone.close();
  atual = { id, m, erros: 0, dica: false, rev };
  if (rev) { atual.clone = Banco.clonar(Banco.db()); atual.iniciais = Banco.nomes(atual.clone); }
  else { atual.snap = Banco.exportar(Banco.db()); atual.iniciais = Banco.nomes(Banco.db()); }   // ponto de restauração da missão
  $('#d-fase').textContent = `${NIVEIS[m.nivel - 1].icone} Nível ${m.nivel} · Missão ${id}/19`;
  $('#d-titulo').textContent = m.titulo; $('#d-historia').textContent = m.situacao;
  $('#d-objetivo').textContent = m.objetivo; $('#d-conceito').textContent = m.conceito;
  $('#d-dica').hidden = true; $('#sql').value = ''; $('#resultado').innerHTML = ''; $('#painel-tabelas').hidden = true;
  $('#d-pontos').textContent = total();
  $('#barra-missao').innerHTML = barraHTML(feitas(), 19, 'Progresso da investigação');
  $('#chips').innerHTML = CHIPS[m.nivel - 1].map(c => `<button type="button" class="chip" data-acao="chip" data-t="${esc(c)}">${esc(c)}</button>`).join('');
  $('#term-estado').textContent = '● pronto'; ajustarAltura();
  msg(rev ? '🔁 Missão já concluída: aqui você treina numa cópia, sem alterar a investigação.' : '', 'info');
  falar(m.guia, ABERTURAS[id], 'neutro');
  mostrar('desafio'); $('#sql').focus();
}
function msg(t, tipo) { const e = $('#mensagem'); e.textContent = t; e.className = 'mensagem ' + tipo; }
function atualizarPainel() { if (!$('#painel-tabelas').hidden) $('#painel-tabelas').innerHTML = Banco.tabelasHTML(dbAtual()); }

/* Executar: roda no banco real e a missão é conferida automaticamente pelos efeitos produzidos. */
const CHIPS = [   // atalhos de palavras SQL por nível (úteis no celular)
  ['CREATE TABLE', 'INTEGER', 'TEXT', 'REAL', 'PRIMARY KEY', 'FOREIGN KEY', 'REFERENCES', 'SELECT', 'FROM', 'WHERE'],
  ['SELECT', 'FROM', 'WHERE', 'AS', 'AND', 'OR', 'ORDER BY', 'DESC', 'LIMIT', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM'],
  ['SELECT', 'FROM', 'WHERE', 'GROUP BY', 'COUNT(*)', 'SUM()', 'MAX()', 'DISTINCT', 'JOIN', 'ON', 'CREATE VIEW', 'AS']];
function ajustarAltura() { const ta = $('#sql'); if (!ta.style) return; ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight || 0, 260) + 'px'; }
function inserir(txt) {
  const ta = $('#sql'), v = ta.value, i = ta.selectionStart === undefined ? v.length : ta.selectionStart, f = ta.selectionEnd === undefined ? i : ta.selectionEnd;
  const antes = v.slice(0, i), pre = antes && !/\s$/.test(antes) ? ' ' : '', novo = antes + pre + txt + ' ';
  ta.value = novo + v.slice(f); if (ta.setSelectionRange) ta.setSelectionRange(novo.length, novo.length);
  ta.focus(); ajustarAltura();
}
function fxTerminal(ok) { const e = $('#terminal'); e.className = 'terminal'; void e.offsetWidth; e.className = 'terminal ' + (ok ? 'ok' : 'erro'); $('#term-estado').textContent = ok ? '✔ missão cumprida' : '● erro'; }
const CORES = ['#7ed957', '#ff9f1c', '#3da5ff', '#b48cff', '#fff6d6'];
function efeitos(n, texto) {   // confete e pontos flutuantes (desligados com "reduzir animações")
  const fx = $('#fx');
  if (Som.semMovimento()) { fx.innerHTML = ''; return; }
  let h = texto ? `<span class="pts-flutuante">${esc(texto)}</span>` : '';
  for (let i = 0; i < n; i++) h += `<i class="confete" style="--x:${(Math.random() * 100).toFixed(1)}%;--c:${CORES[i % 5]};--d:${(Math.random() * 0.7).toFixed(2)}s;--r:${Math.floor(Math.random() * 360)}deg"></i>`;
  fx.innerHTML = h;
}
function popPontos() { const e = $('#d-pontos'); e.className = ''; void e.offsetWidth; e.className = 'pop'; }

/* Executar: roda no banco real e a missão é conferida automaticamente pelos efeitos produzidos. */
function executar() {
  const sql = $('#sql').value.trim(), m = atual.m;
  if (!sql) return msg('Digite um comando SQL primeiro.', 'info');
  if (hist[hist.length - 1] !== sql) hist.push(sql);
  histPos = hist.length;
  const d = dbAtual(), r = Banco.executar(d, sql, atual.iniciais, m.tipo === 'consulta');
  $('#resultado').innerHTML = '';
  if (r.erro) { reagir(r.bloqueado ? 'bloqueio' : 'erro'); Som.tocar(r.bloqueado ? 'bloqueio' : 'erro'); fxTerminal(false); return msg('❌ ' + r.erro, 'erro'); }
  $('#resultado').innerHTML = r.tabelas.length ? r.tabelas.map(Banco.tabelaHTML).join('')
    : `<div class="res-vazio">${/^\s*(select|with)/i.test(sql) ? '🔎 A consulta não encontrou nenhuma linha.' : '✔ Comando executado · ' + r.afetadas + ' linha(s) afetada(s)'}</div>`;
  atualizarPainel();
  if (atual.rev) { $('#term-estado').textContent = '● treino'; return msg('✔ Executado na cópia de treino.', 'info'); }
  const v = Banco.validar(m, { db: d, snap: atual.snap, iniciais: atual.iniciais, cache: atual,
    resultado: r.tabelas.length ? r.tabelas[r.tabelas.length - 1] : null });
  if (v.ok) return concluir();
  atual.erros++; Som.tocar('incompleto'); $('#term-estado').textContent = '● executado';
  const rx = reagir(atual.erros >= 3 ? 'ajuda' : 'incompleto');
  msg(`${PERSONAGENS[rx.quem].nome}: ${v.motivo}`, 'info');
}
function concluir() {
  const { id, m } = atual, nv = NIVEIS[m.nivel - 1];
  const pts = Math.max(30, 100 - 10 * atual.erros - (atual.dica ? 20 : 0));
  estado.feitos[id] = pts;
  let extra = '';
  if (id === 5 && !estado.backup) { estado.backup = Banco.backup(); extra = estado.backup ? '📦 Backup do museu restaurado no banco!' : '⚠ Não foi possível restaurar o backup. Use "Restaurar investigação".'; }
  salvar(); Banco.salvar();                                  // progresso e estado real do banco
  $('#d-pontos').textContent = total();
  const ultima = nv.missoes[nv.missoes.length - 1] === id;
  $('#modal-titulo').textContent = '🎉 Missão cumprida!';
  const ro = reagir('ok', m.guia), linha = (q, h, txt) => `<div class="fala-linha"><span class="mini-avatar">${Avatar.svg(q, h)}</span><span><b>${PERSONAGENS[q].nome}:</b> ${esc(txt)}</span></div>`;
  $('#modal-fala').innerHTML = linha(m.guia, 'feliz', m.sucesso) + linha(ro.quem, ro.humor, ro.fala);
  $('#modal-texto').textContent = `+${pts} pontos (total: ${total()}). ${extra}`;
  $('#modal-premio').innerHTML = `<span class="icone">${m.premio.icone}</span><div><b>Recompensa: ${esc(m.premio.nome)}</b><br>${esc(m.premio.texto)}</div>`;
  $('#modal-ok').textContent = !ultima ? 'Próxima missão ▶' : id === 19 ? 'Revelar o fantasma ▶' : 'Concluir nível ▶';
  aoConfirmar = () => {
    $('#modal').hidden = true;
    if (!ultima) return iniciar(id + 1);
    cenaUmaVez(nv.cenaFim, () => id === 19 ? cenaUmaVez('final', telaFinal, varsFinal()) : irMapa());
  };
  $('#modal').hidden = false; $('#modal-ok').focus();
  $('#barra-missao').innerHTML = barraHTML(feitas(), 19, 'Progresso da investigação');
  const est = pts >= 90 ? 3 : pts >= 60 ? 2 : 1;
  $('#modal-estrelas').innerHTML = `<span class="sr">${est} de 3 estrelas</span>` + [1, 2, 3].map(i => `<span class="${i <= est ? 'cheia' : 'vazia'}" aria-hidden="true" style="animation-delay:${(0.3 + i * 0.18).toFixed(2)}s">${i <= est ? '★' : '☆'}</span>`).join('');
  $('#modal-carimbo').textContent = id === 19 ? 'CASO RESOLVIDO' : ultima ? 'NÍVEL CONCLUÍDO' : 'MISSÃO CUMPRIDA';
  fxTerminal(true); popPontos(); efeitos(ultima ? 90 : 45, '+' + pts); Som.tocar(ultima ? 'nivel' : 'acerto');
}
function dica() { atual.dica = true; reagir('dica'); $('#d-dica').textContent = '💡 ' + atual.m.dica; $('#d-dica').hidden = false; }
function tabelas() {
  const p = $('#painel-tabelas');
  if (!p.hidden) { p.hidden = true; return; }
  p.innerHTML = Banco.tabelasHTML(dbAtual()); p.hidden = false;
}
function desfazer() {
  if (atual.rev) { atual.clone.close(); atual.clone = Banco.clonar(Banco.db()); }
  else Banco.restaurar(atual.snap);
  $('#resultado').innerHTML = ''; atualizarPainel(); reagir('desfazer');
  msg('↩ Missão desfeita: o banco voltou ao estado do início desta missão.', 'info');
}

/* ---------- Final, reinício e menu ---------- */
function varsFinal() {   // o nome revelado vem da view criada pelo jogador na missão 19
  try { const r = Banco.db().exec('SELECT * FROM dossie_fantasma')[0].values.slice().sort((a, b) => b[1] - a[1]); return { nome: r[0][0], n: r[0][1] }; }
  catch (e) { return {}; }
}
function telaFinal() {
  $('#f-equipe').innerHTML = ['fred', 'daphne', 'velma', 'salsicha', 'scooby'].map(q => `<div>${Avatar.svg(q, 'feliz')}</div>`).join('');
  const p = total();
  $('#f-pontos').textContent = p;
  $('#f-rank').textContent = p >= 1600 ? 'Detetive lendário de SQL! 🕵️' : p >= 1100 ? 'Ótimo detetive! 🔦' : 'Caso resolvido! Refaça missões para ganhar mais pontos. 💪';
  let dossie = '';
  try {
    const r = Banco.db().exec('SELECT * FROM dossie_fantasma')[0];
    if (r) dossie = '<h3>🕵️ Dossiê do Fantasma</h3>' + Banco.tabelaHTML({ columns: r.columns, values: r.values.slice().sort((a, b) => b[1] - a[1]) });
  } catch (e) {}
  $('#f-dossie').innerHTML = dossie; mostrar('final'); efeitos(110); Som.tocar('nivel');
}
function zerar() {
  if (Object.keys(estado.feitos).length && !confirm('Isso apaga todo o progresso e restaura o banco ao estado inicial. Continuar?')) return false;
  Banco.reiniciar(); estado = novoEstado(); salvar(); return true;
}
function novo() { if (zerar()) tocarCena('intro', irMapa); }
function restaurar() { if (zerar()) irMapa(); }
function continuar() { cenaUmaVez('intro', irMapa); }

/* ---------- Ajustes: volume, legendas e acessibilidade (salvos no navegador) ---------- */
const CFG = { 'cfg-volume': ['volume', Number], 'cfg-mudo': ['mudo'], 'cfg-musica': ['musica'], 'cfg-legendas': ['legendas'],
  'cfg-contraste': ['contraste'], 'cfg-anim': ['semAnim'], 'cfg-texto': ['texto', Number] };
function abrirConfig() {
  const c = Som.cfg();
  for (const id in CFG) { const el = $('#' + id), v = c[CFG[id][0]]; if (typeof v === 'boolean') el.checked = v; else el.value = v; }
  $('#cfg-volume-v').textContent = c.volume; $('#cfg-texto-v').textContent = c.texto;
  $('#config').hidden = false; $('#cfg-volume').focus();
}
const fecharConfig = () => { $('#config').hidden = true; };
function ajustar(el) {
  const d = el && CFG[el.id]; if (!d) return false;
  Som.definir(d[0], d[1] ? d[1](el.value) : !!el.checked);
  if (el.id === 'cfg-volume') $('#cfg-volume-v').textContent = el.value;
  if (el.id === 'cfg-texto') $('#cfg-texto-v').textContent = el.value;
  return true;
}

const ACOES = {
  proxima: () => { const p = proximaMissao(); p ? abrirMissao(p) : ACOES.caderno(); },
  abrirmissao: b => abrirMissao(Number(b.dataset.id)),
  chip: b => inserir(b.dataset.t),
  config: abrirConfig, configfechar: fecharConfig,
  novo, continuar, restaurar, reiniciar: novo, executar, dica, tabelas, desfazer,
  ajuda: () => mostrar('ajuda'),
  menu: () => { $('#modal').hidden = true; mostrar('menu'); },
  mapa: irMapa, modalmapa: irMapa,
  caderno: () => { desenharCaderno(); mostrar('caderno'); },
  limpar: () => { $('#sql').value = ''; $('#sql').focus(); ajustarAltura(); },
  proxfala: proxFala, pular: fimCena,
  modalok: () => aoConfirmar && aoConfirmar()
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-acao]');
  if (b && ACOES[b.dataset.acao]) { Som.tocar('clique'); ACOES[b.dataset.acao](b); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#config').hidden) { fecharConfig(); return; }
  if (!cena || (e.target && e.target.tagName === 'BUTTON')) return;
  if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); proxFala(); }
  else if (e.key === 'Escape') fimCena();
});
$('#menu-equipe').innerHTML = ['fred', 'daphne', 'velma', 'salsicha', 'scooby'].map(q => `<div>${Avatar.svg(q, 'feliz')}</div>`).join('');
document.addEventListener('input', e => { if (!ajustar(e.target) && e.target && e.target.id === 'sql') ajustarAltura(); });
$('#sql').addEventListener('keydown', e => {
  if (e.ctrlKey && e.key === 'Enter') return executar();
  if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && hist.length) {   // histórico de comandos
    e.preventDefault(); histPos = Math.max(0, Math.min(hist.length, histPos + (e.key === 'ArrowUp' ? -1 : 1)));
    $('#sql').value = hist[histPos] || ''; ajustarAltura();
  }
});
$('#menu-fantasma').innerHTML = Avatar.svg('vilao', 'neutro');
Som.aplicar(); atualizarMenu();

Banco.iniciar()
  .then(() => { $('#status-sql').textContent = '✔ Banco de dados SQLite pronto.'; })
  .catch(() => { $('#status-sql').textContent = '⚠ Não foi possível iniciar o SQLite (sql.js). Verifique a internet e recarregue.'; });
