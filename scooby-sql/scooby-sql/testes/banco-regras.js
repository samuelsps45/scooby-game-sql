/* Teste: regras do banco, validação por efeitos, proteções e persistência. Execute na raiz: node --no-warnings testes/banco-regras.js */
const vm=require('vm'),fs=require('fs'),os=require('os'),path=require('path');
const {DatabaseSync}=require('node:sqlite');
let n=0;
class Database{ // mesma API do sql.js (exec, export, getRowsModified, close), com SQLite real
  constructor(bytes){this.p=path.join(os.tmpdir(),`t${process.pid}_${n++}.db`);if(bytes)fs.writeFileSync(this.p,bytes);else if(fs.existsSync(this.p))fs.unlinkSync(this.p);this.db=new DatabaseSync(this.p);this.mod=0;}
  exec(sql){const out=[];for(const s of sql.split(';').map(x=>x.trim()).filter(Boolean)){const st=this.db.prepare(s);
      if(st.columns().length){st.setReturnArrays(true);const v=st.all();if(v.length||true)out.push({columns:st.columns().map(c=>c.name),values:v});}
      else{this.mod=Number(st.run().changes);}}
    return out.filter(o=>o.values.length||o.columns.length);}
  getRowsModified(){return this.mod}
  export(){this.db.close();const b=new Uint8Array(fs.readFileSync(this.p));this.db=new DatabaseSync(this.p);return b;}
  close(){this.db.close();}
}
const store={};const ctx={initSqlJs:async()=>({Database}),console,btoa,atob,localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v,removeItem:k=>delete store[k]}};
vm.createContext(ctx);
for(const f of ['esquema','banco','personagens','narrativa','dados'])vm.runInContext(fs.readFileSync(`js/${f}.js`,'utf8').replace(/^'use strict';/m,''),ctx);
vm.runInContext('this.Banco=Banco;this.MISSOES=MISSOES;this.NIVEIS=NIVEIS;this.CENAS=CENAS;this.PERSONAGENS=PERSONAGENS;',ctx);
const {Banco,MISSOES,NIVEIS,CENAS,PERSONAGENS}=ctx;
let falhas=0;const T=(nome,ok)=>{console.log(ok?'OK   ':'FALHA',nome);if(!ok){falhas++;process.exitCode=1;}};
// motor mínimo igual ao de jogo.js
function abrir(id){const m=MISSOES[id-1];return {m,snap:Banco.exportar(Banco.db()),iniciais:Banco.nomes(Banco.db())};}
function jogar(a,sql){const d=Banco.db();const r=Banco.executar(d,sql,a.iniciais,a.m.tipo==='consulta');
  if(r.erro)return {erro:r.erro,bloq:r.bloqueado};
  const v=Banco.validar(a.m,{db:d,snap:a.snap,iniciais:a.iniciais,cache:a,resultado:r.tabelas.length?r.tabelas[r.tabelas.length-1]:null});
  if(v.ok){ if(a.m.id===5)T('backup restaurado',Banco.backup()); Banco.salvar(); }
  return {ok:v.ok,motivo:v.motivo,r};}
const q=sql=>{const r=Banco.db().exec(sql);return r.length?r[0].values:[]};
(async()=>{
await Banco.iniciar();
// estrutura narrativa
T('19 missões, ids 1..19',MISSOES.length===19&&MISSOES.every((m,i)=>m.id===i+1));
T('níveis 5/9/5',NIVEIS.map(x=>x.missoes.length).join()==='5,9,5');
T('cenas e personagens válidos',NIVEIS.every(l=>CENAS[l.cenaInicio]&&CENAS[l.cenaFim])&&Object.values(CENAS).every(c=>c.falas.every(l=>PERSONAGENS[l.quem]))&&MISSOES.every(m=>PERSONAGENS[m.guia]));
T('FOREIGN KEY ativa',q('PRAGMA foreign_keys')[0][0]===1);
// ---- Nível 1 ----
let a=abrir(1);
T('M1 errada (sem WHERE/ coluna)',jogar(a,"SELECT name, type FROM sqlite_master").ok===false);
T('M1 equivalente (sqlite_schema, NOT LIKE)',jogar(a,"select name from sqlite_schema where type='table' and name not like 'sqlite_%'").ok===true);
a=abrir(2);T('M2 tipo errado recusado',jogar(a,"CREATE TABLE amostras (id TEXT, codigo TEXT, peso_g REAL, coletada_em TEXT, lacrada INTEGER)").ok===false);
Banco.restaurar(a.snap);T('desfazer missão restaura (tabela some)',q("SELECT name FROM sqlite_master WHERE name='amostras'").length===0);
T('M2 certa (INT aceito como INTEGER)',jogar(a,"CREATE TABLE amostras (id INT, codigo TEXT, peso_g REAL, coletada_em TEXT, lacrada INTEGER)").ok===true);
a=abrir(3);T('M3 sem PRIMARY KEY recusada',jogar(a,"CREATE TABLE suspeitos (id INTEGER, nome TEXT, profissao TEXT, status TEXT)").ok===false);
Banco.restaurar(a.snap);
T('M3 certa (PRIMARY KEY em tabela-level)',jogar(a,"CREATE TABLE suspeitos (id INTEGER, nome TEXT, profissao TEXT, status TEXT, PRIMARY KEY (id))").ok===true);
a=abrir(4);T('M4 sem FOREIGN KEY recusada',jogar(a,"CREATE TABLE pistas (id INTEGER PRIMARY KEY, descricao TEXT, local TEXT, suspeito_id INTEGER)").ok===false);
Banco.restaurar(a.snap);
T('M4 certa',jogar(a,"CREATE TABLE pistas (id INTEGER PRIMARY KEY, descricao TEXT, local TEXT, suspeito_id INTEGER REFERENCES suspeitos(id))").ok===true);
a=abrir(5);
let p=jogar(a,"DROP TABLE suspeitos");T('DROP em tabela protegida bloqueado',p.bloq===true);
T('M5 certa',jogar(a,MISSOES[4].ref).ok===true);
T('backup: 7 suspeitos, 10 pistas, 14 acessos, 8 arquivos',[q('SELECT COUNT(*) FROM suspeitos')[0][0],q('SELECT COUNT(*) FROM pistas')[0][0],q('SELECT COUNT(*) FROM acessos')[0][0],q('SELECT COUNT(*) FROM arquivos')[0][0]].join()==='7,10,14,8');
// ---- Nível 2 ----
a=abrir(6);T('M6',jogar(a,"SELECT * FROM suspeitos").ok);
a=abrir(7);T('M7 sem alias recusado (nomes das colunas)',jogar(a,"SELECT nome, profissao FROM suspeitos").ok===false);
T('M7 com alias',jogar(a,"SELECT nome AS suspeito, profissao AS cargo FROM suspeitos").ok);
a=abrir(8);T('M8 equivalente (LIKE)',jogar(a,"SELECT * FROM pistas WHERE local LIKE 'sala de restauro'").ok);
a=abrir(9);T('M9 equivalente (NOT, >=, parênteses)',jogar(a,"SELECT titulo, ano, valor FROM arquivos WHERE NOT situacao <> 'desaparecido' AND (ano <= 1899) AND valor > 8999").ok);
a=abrir(10);T('M10 ordem errada (ASC) recusada',jogar(a,"SELECT titulo, valor FROM arquivos ORDER BY valor").ok===false);
T('M10 certa',jogar(a,"SELECT titulo, valor FROM arquivos ORDER BY valor DESC").ok);
a=abrir(11);T('M11 sem LIMIT recusada',jogar(a,"SELECT titulo, valor FROM arquivos ORDER BY valor DESC").ok===false);
T('M11 certa',jogar(a,"SELECT titulo, valor FROM arquivos ORDER BY valor DESC LIMIT 3").ok);
a=abrir(12);
T('INSERT com suspeito inexistente: erro de FK',/Integridade referencial/.test(jogar(a,"INSERT INTO pistas VALUES (11,'x','y',999)").erro));
T('M12 certa (sem lista de colunas)',jogar(a,"INSERT INTO pistas VALUES (11,'Tinta azul na maçaneta do arquivo','Arquivo Geral',2)").ok);
a=abrir(13);
T('UPDATE sem WHERE bloqueado',jogar(a,"UPDATE suspeitos SET status='descartado'").bloq===true);
T('UPDATE colateral recusado (id 5 e 6)',jogar(a,"UPDATE suspeitos SET status='descartado' WHERE id IN (5,6)").ok===false);
Banco.restaurar(a.snap);
T('M13 equivalente (WHERE por nome)',jogar(a,"UPDATE suspeitos SET status='descartado' WHERE nome='Dr. Alaric Moon'").ok);
a=abrir(14);
T('DELETE sem WHERE bloqueado',jogar(a,"DELETE FROM pistas").bloq===true);
const antes=q('SELECT COUNT(*) FROM pistas')[0][0];
p=jogar(a,"DELETE FROM pistas WHERE 1=1");T('DELETE WHERE 1=1 desfeito automaticamente',p.bloq===true&&q('SELECT COUNT(*) FROM pistas')[0][0]===antes);
T('PRAGMA bloqueado (não desliga FK)',jogar(a,"PRAGMA foreign_keys = OFF").bloq===true&&q('PRAGMA foreign_keys')[0][0]===1);
T('consulta que altera é desfeita (M6-style)',(()=>{const b=abrir(15);const r=jogar(b,"DELETE FROM acessos WHERE id=1; SELECT sala, COUNT(*) FROM acessos GROUP BY sala");return r.bloq&&q('SELECT COUNT(*) FROM acessos')[0][0]===14;})());
T('M14 certa',jogar(a,"DELETE FROM pistas WHERE id = 8").ok);
// ---- Nível 3 ----
a=abrir(15);T('M15',jogar(a,"SELECT sala, COUNT(*) FROM acessos GROUP BY sala").ok);
a=abrir(16);T('M16',jogar(a,"SELECT COUNT(*), SUM(valor), MAX(valor) FROM arquivos WHERE situacao='desaparecido'").ok);
a=abrir(17);T('M17 sem DISTINCT recusada',jogar(a,"SELECT sala FROM acessos WHERE suspeito_id = 2").ok===false);
T('M17 certa',jogar(a,"SELECT DISTINCT sala FROM acessos WHERE suspeito_id = 2").ok);
a=abrir(18);T('M18 INNER JOIN com ordem diferente',jogar(a,"SELECT suspeitos.nome, pistas.descricao FROM suspeitos INNER JOIN pistas ON suspeitos.id = pistas.suspeito_id ORDER BY 1").ok);
a=abrir(19);
T('M19 tabela em vez de view recusada',jogar(a,"CREATE TABLE dossie_fantasma AS SELECT s.nome, COUNT(p.id) AS total_pistas FROM suspeitos s JOIN pistas p ON p.suspeito_id=s.id WHERE s.status<>'descartado' GROUP BY s.id").ok===false);
Banco.restaurar(a.snap);
T('M19 view sem filtrar descartados recusada',jogar(a,"CREATE VIEW dossie_fantasma AS SELECT s.nome AS nome, COUNT(p.id) AS total_pistas FROM suspeitos s JOIN pistas p ON p.suspeito_id=s.id GROUP BY s.id").ok===false);
Banco.restaurar(a.snap);
T('M19 view equivalente (status NOT IN)',jogar(a,"CREATE VIEW dossie_fantasma AS SELECT nome, (SELECT COUNT(*) FROM pistas WHERE suspeito_id = suspeitos.id) AS total_pistas FROM suspeitos WHERE status NOT IN ('descartado') AND id IN (SELECT suspeito_id FROM pistas)").ok);
const dos=q('SELECT * FROM dossie_fantasma').sort((x,y)=>y[1]-x[1]);
T('dossiê revela Silas Crane com 6 pistas',dos[0][0]==='Silas Crane'&&dos[0][1]===6);
// ---- Persistência e reinício ----
const dump=q('SELECT COUNT(*) FROM pistas')[0][0];
Banco.salvar();await Banco.iniciar();   // recarrega do "localStorage"
T('banco salvo é restaurado ao recarregar (pistas e view)',q('SELECT COUNT(*) FROM pistas')[0][0]===dump&&q('SELECT COUNT(*) FROM dossie_fantasma').length===1);
T('FK continua ativa após recarregar',q('PRAGMA foreign_keys')[0][0]===1);
Banco.reiniciar();
T('restaurar investigação: volta ao laboratório devastado',q("SELECT name FROM sqlite_master WHERE type='table'").map(x=>x[0]).join()==='diario_laboratorio');
console.log(falhas?`\n${falhas} FALHA(S)`:'\nTODOS OS TESTES PASSARAM');
})();
