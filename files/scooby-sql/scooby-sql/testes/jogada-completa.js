/* Teste: joga as 19 missões pela interface (DOM simulado + SQLite real do Node). Execute na raiz: node --no-warnings testes/jogada-completa.js */
const vm=require('vm'),fs=require('fs'),os=require('os'),path=require('path');
const {DatabaseSync}=require('node:sqlite');let n=0;
class Database{constructor(b){this.p=path.join(os.tmpdir(),`u${process.pid}_${n++}.db`);if(b)fs.writeFileSync(this.p,b);else if(fs.existsSync(this.p))fs.unlinkSync(this.p);this.db=new DatabaseSync(this.p);this.mod=0;}
 exec(sql){const o=[];for(const s of sql.split(';').map(x=>x.trim()).filter(Boolean)){const st=this.db.prepare(s);if(st.columns().length){st.setReturnArrays(true);o.push({columns:st.columns().map(c=>c.name),values:st.all()});}else this.mod=Number(st.run().changes);}return o.filter(x=>x.values.length);}
 getRowsModified(){return this.mod}export(){this.db.close();const b=new Uint8Array(fs.readFileSync(this.p));this.db=new DatabaseSync(this.p);return b}close(){this.db.close()}}
// DOM falso: um elemento por id do HTML
const html=fs.readFileSync('html/jogo.html','utf8');const els={};
const mk=(id)=>({id,textContent:'',innerHTML:'',value:'',hidden:false,className:'',children:[],dataset:{},
  style:{},classList:{s:new Set(),add(c){this.s.add(c)},remove(c){this.s.delete(c)},toggle(c,on){on?this.s.add(c):this.s.delete(c)}},focus(){},addEventListener(t,f){(this.l=this.l||{})[t]=f},appendChild(c){this.children.push(c)}});
for(const m of html.matchAll(/id="([\w-]+)"/g))els[m[1]]=mk(m[1]);
const telas=Object.keys(els).filter(k=>k.startsWith('tela-'));telas.forEach(k=>{els[k].classList.s.add('tela');});els['tela-menu'].classList.add('ativa');
for(const m of html.matchAll(/id="([\w-]+)"[^>]*\bhidden\b/g))els[m[1]].hidden=true;
const doc={listeners:{},body:mk('body'),documentElement:mk('html'),querySelector:s=>els[s.slice(1)]||(()=>{throw new Error('seletor sem elemento: '+s)})(),
  querySelectorAll:s=>s==='.tela'?telas.map(k=>els[k]):[],createElement:()=>mk('novo'),addEventListener(t,f){this.listeners[t]=f}};
const errs=[];const store={};
const ctx={document:doc,window:{scrollTo(){}},alert:m=>errs.push('alert: '+m),confirm:()=>true,console,btoa,atob,setTimeout,setInterval,clearInterval,clearTimeout,
  localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v,removeItem:k=>delete store[k]},initSqlJs:async()=>({Database})};
vm.createContext(ctx);
const run=(f)=>vm.runInContext(fs.readFileSync(`js/${f}.js`,'utf8'),ctx,{filename:f});
const click=a=>doc.listeners.click({target:{closest:()=>({dataset:{acao:a}})}});
const ativa=()=>telas.find(k=>els[k].classList.s.has('ativa'));
(async()=>{
 try{ for(const f of ['esquema','banco','personagens','narrativa','dados','audio','jogo'])run(f); }catch(e){console.log('ERRO AO CARREGAR SCRIPTS:',e.message);process.exit(1);}
 await new Promise(r=>setTimeout(r,50));
 console.log('status do menu:',els['status-sql'].textContent);
 try{
  click('novo');console.log('após "Nova aventura":',ativa());
  let g=0;while(ativa()==='tela-cena'&&g++<80)click('proxfala');console.log('após cutscene intro:',ativa());
  const MIS=vm.runInContext('MISSOES',ctx);
  for(const m of MIS){
    vm.runInContext(`abrirMissao(${m.id})`,ctx);
    g=0;while(ativa()==='tela-cena'&&g++<80)click('proxfala');
    if(ativa()!=='tela-desafio')throw new Error(`missão ${m.id}: tela ativa = ${ativa()}`);
    els['sql'].value=m.ref;click('executar');
    if(els['modal'].hidden)throw new Error(`missão ${m.id} não concluiu. Mensagem: ${els['mensagem'].textContent}`);
    click('modalok'); // próxima missão, ou cutscene de fim de nível
    g=0;while(ativa()==='tela-cena'&&g++<80)click('proxfala');
  }
  console.log('após a missão 19:',ativa(),'| pontos:',els['f-pontos'].textContent);
  console.log('dossiê tem Silas Crane:',/Silas Crane/.test(els['f-dossie'].innerHTML));
  click('mapa');console.log('mapa/caderno:',ativa());click('caderno');console.log('caderno:',ativa(),'| itens:',(els['caderno-lista'].innerHTML.match(/item-caderno/g)||[]).length);
  click('menu');click('ajuda');console.log('ajuda:',ativa());
 }catch(e){console.log('ERRO NO JOGO:',e.stack.split('\n').slice(0,4).join('\n'));}
 if(errs.length)console.log(errs);
})();
