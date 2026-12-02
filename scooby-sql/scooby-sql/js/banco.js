/* CAMADA DO BANCO: sql.js (SQLite real em WebAssembly).
   Há UM banco da investigação, que mantém seu estado entre as missões e é salvo no navegador.
   Nada é simulado: comandos rodam no SQLite e as missões são conferidas pelos efeitos reais. */
'use strict';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const Banco = (() => {
  const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/';
  const CHAVE_DB = 'scoobySqlBanco2';
  const MAX_LINHAS = 200;
  let SQL = null, vivo = null;

  /* ---------- Abertura, persistência e restauração ---------- */
  const ligarFK = d => { d.exec('PRAGMA foreign_keys = ON'); return d; };       // integridade referencial
  const exportar = d => { const b = d.export(); ligarFK(d); return b; };        // export() reinicia os PRAGMAs
  const abrirBytes = b => ligarFK(new SQL.Database(b));
  const semente = () => { const d = ligarFK(new SQL.Database()); d.exec(ESQUEMA_INICIAL); return d; };
  const clonar = d => abrirBytes(exportar(d));
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); };
  const deB64 = t => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };

  function iniciar() {
    if (typeof initSqlJs !== 'function') return Promise.reject(new Error('sql.js não carregou'));
    return initSqlJs({ locateFile: arq => CDN + arq }).then(lib => { SQL = lib; abrir(); });
  }
  const pronto = () => SQL !== null && vivo !== null;
  const db = () => vivo;
  function abrir() {
    let salvo = null; try { salvo = localStorage.getItem(CHAVE_DB); } catch (e) {}
    try { vivo = salvo ? abrirBytes(deB64(salvo)) : semente(); } catch (e) { vivo = semente(); }
  }
  function salvar() { try { localStorage.setItem(CHAVE_DB, b64(exportar(vivo))); } catch (e) {} }
  function reiniciar() { if (vivo) vivo.close(); vivo = semente(); try { localStorage.removeItem(CHAVE_DB); } catch (e) {} }
  function restaurar(bytes) { vivo.close(); vivo = abrirBytes(bytes); }
  function backup() {      // devolve os registros do museu (usa as tabelas reconstruídas pelo jogador)
    try { vivo.exec('SAVEPOINT bk'); vivo.exec(ESQUEMA_BACKUP); vivo.exec('RELEASE bk'); return true; }
    catch (e) { try { vivo.exec('ROLLBACK TO bk; RELEASE bk'); } catch (e2) {} console.error(e); return false; }
  }
  const nomes = d => { const r = d.exec("SELECT name FROM sqlite_master WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%'"); return r.length ? r[0].values.map(v => v[0].toLowerCase()) : []; };

  /* ---------- Segurança ---------- */
  function separar(sql) {
    const out = []; let cur = '', asp = null;
    for (const c of sql) {
      if (asp) { cur += c; if (c === asp) asp = null; }
      else if (c === "'" || c === '"') { asp = c; cur += c; }
      else if (c === ';') { out.push(cur); cur = ''; }
      else cur += c;
    }
    out.push(cur); return out.map(s => s.trim()).filter(Boolean);
  }
  const PROIBIDOS = ['ATTACH', 'DETACH', 'PRAGMA', 'VACUUM', 'BEGIN', 'COMMIT', 'END', 'ROLLBACK', 'SAVEPOINT', 'RELEASE', 'REINDEX', 'ANALYZE', 'ALTER'];
  function checar(sql, iniciais) {
    for (const bruto of separar(sql)) {
      const s = bruto.replace(/'(?:[^']|'')*'|"(?:[^"]|"")*"/g, "''").replace(/--.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').trim();
      if (!s) continue;
      const w = (s.match(/^\w+/) || [''])[0].toUpperCase();
      if (PROIBIDOS.includes(w)) return `O comando ${w} não é permitido: ele poderia comprometer a investigação.`;
      if (/^CREATE\s+(TEMP\w*\s+)?(TRIGGER|VIRTUAL|INDEX|UNIQUE)/i.test(s)) return 'Esse tipo de CREATE não faz parte da investigação. Use CREATE TABLE ou CREATE VIEW.';
      if (/^(INSERT|UPDATE|DELETE|REPLACE)/i.test(s) && /sqlite_(master|schema|temp)/i.test(s)) return 'O catálogo do SGBD é protegido e não pode ser alterado.';
      if ((w === 'UPDATE' || w === 'DELETE' || (w === 'WITH' && /\b(UPDATE|DELETE)\b/i.test(s))) && !/\bWHERE\b/i.test(s))
        return 'Esse comando não tem WHERE e alteraria todas as linhas da tabela. Use uma condição para atingir só o necessário.';
      if (w === 'DROP') {
        const t = bruto.match(/^DROP\s+(TABLE|VIEW)\s+(?:IF\s+EXISTS\s+)?(\S+)/i);
        if (!t) return 'DROP só é permitido para tabelas e views criadas na missão atual.';
        const nome = t[2].replace(/["`\[\]';]/g, '').toLowerCase();
        if (iniciais.includes(nome)) return `"${nome}" é protegida: já faz parte da investigação e não pode ser apagada. Use "Desfazer missão" se precisar voltar atrás.`;
      }
    }
    return null;
  }
  function traduzir(m) {
    let x;
    if ((x = m.match(/no such table: (.+)/))) return `A tabela "${x[1]}" não existe. Clique em "Ver tabelas" para conferir os nomes.`;
    if ((x = m.match(/no such column: (.+)/))) return `A coluna "${x[1]}" não existe. Confira os nomes em "Ver tabelas".`;
    if ((x = m.match(/(?:table|view) (\S+) already exists/))) return `"${x[1]}" já existe. Se criou errado, use "Desfazer missão" e tente de novo.`;
    if (/FOREIGN KEY constraint failed/.test(m)) return 'Integridade referencial: esse registro aponta para um id que não existe na tabela ligada (FOREIGN KEY).';
    if (/UNIQUE constraint failed/.test(m)) return `Já existe um registro com esse identificador (${m.split(': ')[1]}). Use outro id ou "Desfazer missão".`;
    if (/NOT NULL constraint failed/.test(m)) return 'Faltou preencher uma coluna obrigatória.';
    if (/values for \d+ columns|columns but \d+ values|has \d+ columns but/.test(m)) return 'A quantidade de valores não bate com a quantidade de colunas.';
    if (/incomplete input/.test(m)) return 'Comando incompleto: falta fechar aspas ou parênteses, ou terminar o comando.';
    if ((x = m.match(/near "(.*)": syntax error/))) return `Erro de sintaxe perto de "${x[1]}". Confira palavras-chave, vírgulas e aspas.`;
    if (/syntax error/.test(m)) return 'Erro de sintaxe. Confira palavras-chave, vírgulas e aspas.';
    if (/unrecognized token/.test(m)) return "Há um texto sem aspas de fechamento. Textos vão entre aspas simples, como 'Sala de Restauro'.";
    return 'Erro do SQLite: ' + m;
  }
  const marca = d => d.exec('SELECT total_changes(), (SELECT COUNT(*) FROM sqlite_master)')[0].values[0].join('|');
  function contagens(d) {
    const o = {};
    nomes(d).forEach(n => { try { o[n] = d.exec(`SELECT COUNT(*) FROM "${n}"`)[0].values[0][0]; } catch (e) {} });
    return o;
  }

  /* Executa SQL do jogador de forma atômica (SAVEPOINT): em caso de erro ou bloqueio nada é mantido. */
  function executar(d, sql, iniciais, soConsulta) {
    const bloq = checar(sql, iniciais);
    if (bloq) return { erro: bloq, bloqueado: true };
    const antes = contagens(d), m0 = marca(d);
    d.exec('SAVEPOINT jogada');
    const desfazer = () => { try { d.exec('ROLLBACK TO jogada; RELEASE jogada'); } catch (e) {} };
    let tabelas, afetadas;
    try { tabelas = d.exec(sql); afetadas = d.getRowsModified(); }
    catch (e) { desfazer(); return { erro: traduzir(String(e.message || e)) }; }
    const alterou = marca(d) !== m0;
    if (soConsulta && alterou) { desfazer(); return { erro: 'Nesta missão use apenas consultas (SELECT). A alteração foi cancelada.', bloqueado: true }; }
    const depois = contagens(d);
    for (const n in antes) if (antes[n] > 0 && depois[n] === 0) { desfazer(); return { erro: `Operação cancelada: ela apagaria todos os registros da tabela "${n}".`, bloqueado: true }; }
    d.exec('RELEASE jogada');
    return { tabelas, afetadas, alterou };
  }

  /* ---------- Apresentação ---------- */
  function tabelaHTML(r) {
    const cab = r.columns.map(c => `<th scope="col">${esc(c)}</th>`).join('');
    const cel = v => v === null ? '<td class="nulo">NULL</td>' : `<td${typeof v === 'number' ? ' class="num"' : ''}>${esc(v)}</td>`;
    const lin = r.values.slice(0, MAX_LINHAS).map(l => '<tr>' + l.map(cel).join('') + '</tr>').join('');
    const aviso = r.values.length > MAX_LINHAS ? ` (mostrando ${MAX_LINHAS})` : '';
    return `<div class="rolagem" tabindex="0" role="region" aria-label="Resultado da consulta"><table><caption>${r.values.length} linha(s) · ${r.columns.length} coluna(s)${aviso}</caption><thead><tr>${cab}</tr></thead><tbody>${lin}</tbody></table></div>`;
  }
  function tabelasHTML(d) {
    const objs = d.exec("SELECT name, type FROM sqlite_master WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%' ORDER BY type, name");
    if (!objs.length) return '<p>O banco está sem tabelas.</p>';
    return objs[0].values.map(([n, t]) => {
      const lit = n.replace(/'/g, "''");
      const cols = d.exec(`SELECT name, type, pk FROM pragma_table_info('${lit}')`)[0].values.map(([c, ty, pk]) => `${pk ? '🔑 ' : ''}${esc(c)} <small>${esc(ty || '')}</small>`).join(', ');
      const fk = d.exec(`SELECT "from", "table", "to" FROM pragma_foreign_key_list('${lit}')`);
      const fks = fk.length ? ' · 🔗 ' + fk[0].values.map(([a, b, c]) => `${esc(a)} → ${esc(b)}(${esc(c)})`).join(', ') : '';
      const dados = d.exec(`SELECT * FROM "${n.replace(/"/g, '""')}"`);
      return `<h4>${t === 'view' ? '👁️ View' : '📋 Tabela'} ${esc(n)}</h4><p class="colunas">${cols}${fks}</p>` + (dados.length ? tabelaHTML(dados[0]) : '<p>(vazia)</p>');
    }).join('');
  }

  /* ---------- Validação por efeitos reais ---------- */
  const ultimo = r => r.length ? r[r.length - 1] : null;
  const num = v => typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v;
  const linha = l => JSON.stringify(l.map(num));
  const normTipo = t => { t = (t || '').toUpperCase().replace(/\s/g, ''); return t === 'INT' ? 'INTEGER' : t; };

  /* Consultas: compara o resultado do jogador com o da consulta de referência rodada no banco atual.
     Colunas/linhas equivalentes são aceitas; a ordem só importa quando a missão pede ORDER BY. */
  function compararConjuntos(u, s, m) {
    if (u.columns.length !== s.columns.length) return { ok: false, motivo: 'A quantidade de colunas está diferente do que a missão pede.' };
    if (m.colunas && u.columns.map(c => c.toLowerCase()).join() !== m.colunas.join()) return { ok: false, motivo: `Os nomes das colunas devem ser: ${m.colunas.join(', ')} (use AS).` };
    let a = u.values.map(linha), b = s.values.map(linha);
    if (a.length !== b.length) return { ok: false, motivo: 'O número de linhas retornadas não é o esperado. Confira filtros, agrupamentos e limites.' };
    if (!m.ordenado) { a.sort(); b.sort(); }
    if (a.some((x, i) => x !== b[i])) return { ok: false, motivo: m.ordenado ? 'As linhas ou a ordem não estão como a missão pede.' : 'As linhas retornadas não são as esperadas. Releia o objetivo.' };
    return { ok: true };
  }
  /* "Foto" de tabelas/views: estrutura (colunas, tipos, PK), chaves estrangeiras e dados. */
  function foto(d, lista, semPk) {
    const f = {}, objs = d.exec("SELECT name, type FROM sqlite_master WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%'");
    (objs.length ? objs[0].values : []).forEach(([n, t]) => {
      const ln = n.toLowerCase(); if (!lista.includes(ln)) return;
      const lit = n.replace(/'/g, "''"), cols = d.exec(`SELECT name, type, pk FROM pragma_table_info('${lit}')`)[0].values;
      const fks = d.exec(`SELECT "table", "from", "to" FROM pragma_foreign_key_list('${lit}')`);
      const dados = d.exec(`SELECT * FROM "${n.replace(/"/g, '""')}"`);
      f[ln] = {
        tipo: t,
        cols: t === 'view' ? cols.length : cols.map(([c, ty, pk]) => [c.toLowerCase(), normTipo(ty), semPk ? 0 : (pk ? 1 : 0)]),
        fks: fks.length ? fks[0].values.map(x => x.map(y => String(y).toLowerCase())) : [],
        linhas: (dados.length ? dados[0].values.map(linha) : []).sort()
      };
    });
    return f;
  }
  function compararFotos(a, b, lista) {
    for (const n of lista) {
      const x = a[n], y = b[n], J = JSON.stringify;
      if (J(x) === J(y)) continue;
      if (!x) return `O objeto "${n}" ainda não existe.`;
      if (!y) return `O objeto "${n}" não deveria existir.`;
      if (x.tipo !== y.tipo) return `"${n}" deveria ser ${y.tipo === 'view' ? 'uma VIEW' : 'uma tabela'}.`;
      if (J(x.cols) !== J(y.cols)) return `A estrutura de "${n}" (colunas, tipos ou chaves) não está como a missão pede.`;
      if (J(x.fks) !== J(y.fks)) return `A FOREIGN KEY de "${n}" não está como a missão pede.`;
      return `Os dados de "${n}" não estão como a missão pede.`;
    }
    return null;
  }
  /* Estrutura/dados: aplica a solução de referência numa cópia do banco do início da missão e
     compara o estado real. Depois testa as restrições (PK/FK) tentando inserir dados inválidos. */
  function validar(m, ctx) {
    const d = ctx.db;
    if (m.tipo === 'consulta') {
      if (!ctx.resultado) return { ok: false, motivo: 'Seu comando não retornou uma tabela de resultado. Use SELECT.' };
      return compararConjuntos(ctx.resultado, ultimo(d.exec(m.ref)), m);
    }
    const lista = [...new Set([...ctx.iniciais, ...(m.alvo || [])])];
    if (!ctx.cache.refFoto) {
      const r = abrirBytes(ctx.snap);
      try { r.exec(m.ref); ctx.cache.refFoto = foto(r, lista, m.semPk); } finally { r.close(); }
    }
    const erro = compararFotos(foto(d, lista, m.semPk), ctx.cache.refFoto, lista);
    if (erro) return { ok: false, motivo: erro };
    if (m.testes) {
      const c = clonar(d);
      try {
        for (const t of m.testes) {
          let falhou = false; try { c.exec(t.sql); } catch (e) { falhou = true; }
          if (falhou !== (t.espera === 'erro')) return { ok: false, motivo: 'A tabela existe, mas a restrição (PRIMARY KEY ou FOREIGN KEY) ainda não funciona como deveria.' };
        }
      } finally { c.close(); }
    }
    return { ok: true };
  }

  return { iniciar, pronto, db, salvar, reiniciar, restaurar, backup, exportar, clonar, nomes, executar, validar, tabelaHTML, tabelasHTML };
})();
