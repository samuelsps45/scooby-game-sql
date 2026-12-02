/* Teste: interface, narrativa, direção de arte, ajustes e publicação. Execute na raiz: node --no-warnings testes/interface-narrativa-arte.js */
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
function boot(store){
const errs=[];
const ctx={document:doc,window:{scrollTo(){}},alert:m=>errs.push('alert: '+m),confirm:()=>true,console,btoa,atob,setTimeout,setInterval,clearInterval,clearTimeout,
  localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v,removeItem:k=>delete store[k]},initSqlJs:async()=>({Database})};
vm.createContext(ctx);

 const run=f=>vm.runInContext(fs.readFileSync(`js/${f}.js`,'utf8'),ctx,{filename:f});
 for(const f of ['esquema','banco','personagens','narrativa','dados','audio','jogo'])run(f);
 return {ctx,els,click:a=>doc.listeners.click({target:{closest:()=>({dataset:{acao:a}})}}),ativa:()=>telas.find(k=>els[k].classList.s.has('ativa')),ev:s=>vm.runInContext(s,ctx),errs};
}
const T=(nome,ok)=>{console.log(ok?'OK   ':'FALHA',nome);if(!ok)process.exitCode=1;};
const esp=()=>new Promise(r=>setTimeout(r,50));
async function parte1(){
 const store={};let J=boot(store);await esp();
 const pul=J=>{let g=0;while(J.ativa()==='tela-cena'&&g++<20)J.click('pular');};
 J.click('novo');pul(J);
 T('nível 2 e 3 trancados no início',J.ev('liberada(1)')&&!J.ev('liberada(2)')&&!J.ev('liberada(6)')&&!J.ev('liberada(15)'));
 J.ev('abrirMissao(1)');pul(J);
 J.els['sql'].value='SELECT type FROM sqlite_master';J.click('executar');
 T('resposta incompleta não conclui e dá feedback do personagem',J.els['modal'].hidden&&/(Fred|Daphne|Velma|Salsicha|Scooby):/.test(J.els['mensagem'].textContent));
 J.els['sql'].value="DROP TABLE diario_laboratorio";J.click('executar');
 T('DROP em tabela protegida mostra bloqueio',/protegida/.test(J.els['mensagem'].textContent));
 J.els['sql'].value="SELECT nomee FROM diario_laboratorio";J.click('executar');
 T('erro de SQL aparece em português',/não existe/.test(J.els['mensagem'].textContent));
 J.els['sql'].value="SELECT name FROM sqlite_master WHERE type='table'";J.click('executar');
 T('missão 1 conclui e abre o modal com recompensa',!J.els['modal'].hidden&&/Diário/.test(J.els['modal-premio'].innerHTML));
 J.click('modalok');
 J.els['sql'].value="CREATE TABLE amostras (id TEXT)";J.click('executar');
 T('missão 2 errada: banco alterado mas missão não conclui',J.els['modal'].hidden&&J.ev("Banco.db().exec(\"SELECT name FROM sqlite_master WHERE name='amostras'\").length")===1);
 J.click('desfazer');
 T('Desfazer missão remove a tabela errada',J.ev("Banco.db().exec(\"SELECT name FROM sqlite_master WHERE name='amostras'\").length")===0);
 // fecha e reabre o jogo
 J=boot(store);await esp();
 T('após recarregar: pontos e missão 1 salvos',J.ev('total()')>=30&&J.ev('1 in estado.feitos')&&J.ev('liberada(2)'));
 J.els['mapa-fases'].children.length=0;J.ev('globalThis.__n=0;{const o=desenharMapa;desenharMapa=function(){__n++;globalThis.__pilha=new Error().stack;return o()}}');J.click('continuar');console.log('   chamadas a desenharMapa:',J.ev('__n'),'\n'+J.ev('__pilha').split('\n').slice(1,4).join('\n'));T('"Continuar aventura" abre o mapa',J.ativa()==='tela-mapa');
 console.log('   filhos do mapa:',J.els['mapa-fases'].children.length,'| pontos no mapa:',J.els['mapa-pontos'].textContent);T('mapa desenha os 3 níveis',J.els['mapa-fases'].children.length===3);
 J.click('restaurar');
 T('Restaurar investigação zera progresso e banco',J.ev('total()')===0&&J.ev("Banco.db().exec(\"SELECT name FROM sqlite_master WHERE type='table'\")[0].values.length")===1);
}

async function parte2(){
 const store={};const J=boot(store);await esp();const E=J.els;
 const pul=()=>{let g=0;while(J.ativa()==='tela-cena'&&g++<20)J.click('pular');};
 const js=s=>JSON.parse(J.ev(`JSON.stringify(${s})`));
 const CE=js('CENAS'),AB=js('ABERTURAS'),RE=js('REACOES'),MIS=js('MISSOES');
 const falas=Object.values(CE).flatMap(c=>c.falas),PE=js('PERSONAGENS'),HUM=['neutro','feliz','assustado','surpreso','pensativo','bravo'];
 const nomes=a=>a.map(r=>r.fala);
 console.log('--- narrativa ---');
 T('8 cenas, 19 aberturas, 7 tipos de reação',Object.keys(CE).length===8&&Object.keys(AB).length===19&&['ok','erro','incompleto','bloqueio','ajuda','dica','desfazer'].every(k=>RE[k]&&RE[k].length>=2));
 T('cada nível tem cena de início e de fim',js('NIVEIS').every(n=>CE[n.cenaInicio]&&CE[n.cenaFim]));
 T('personagens e humores válidos em falas e reações',falas.concat(Object.values(RE).flat()).every(f=>PE[f.quem]&&(!f.humor||HUM.includes(f.humor))));
 T('falas curtas (máx. 110 caracteres)',falas.concat(Object.values(RE).flat()).every(f=>f.fala.length<=110)&&Object.values(AB).every(s=>s.length<=110));
 T('sem bordões ou falas oficiais do desenho',!/ruh-?roh|dooby|scooby-doo!|zoinks|jinkies|meddling/i.test(JSON.stringify([CE,AB,RE])));
 T('as 5 personagens principais aparecem nas cutscenes',['fred','daphne','velma','salsicha','scooby'].every(q=>falas.some(f=>f.quem===q)));
 console.log('--- introdução animada e diálogos ---');
 J.click('novo');
 T('abertura animada: cartão de título e balão escondido',!E['cena-abertura'].hidden&&E['cena-balao'].classList.s.has('oculto')&&/Museu Blackwood/.test(E['cena-abertura-texto'].textContent));
 J.click('proxfala');
 T('toque pula a abertura e abre o diálogo com o nome do personagem',E['cena-abertura'].hidden&&!E['cena-balao'].classList.s.has('oculto')&&E['cena-nome'].textContent==='Fred');
 T('texto é digitado e o 1º toque completa a fala',E['cena-texto'].textContent.length<CE.intro.falas[0].fala.length&&(J.click('proxfala'),E['cena-texto'].textContent===CE.intro.falas[0].fala));
 J.click('proxfala');
 T('próxima fala: Velma, com 2 personagens em cena e 1 em destaque',E['cena-nome'].textContent==='Velma'&&(E['cena-atores'].innerHTML.match(/<svg/g)||[]).length===2&&(E['cena-atores'].innerHTML.match(/ator fala/g)||[]).length===1);
 const tecla=k=>J.ctx.document.listeners.keydown({key:k,preventDefault(){},target:{tagName:'DIV'}});
 tecla('Enter');tecla('Enter');
 T('teclado: Enter completa e avança',E['cena-nome'].textContent==='Daphne');
 T('transição: a cortina anima a troca de tela',/rodar/.test(E['cortina'].className));
 tecla('Escape');
 T('Esc pula a cena e abre o mapa',J.ativa()==='tela-mapa'&&J.ev('estado.vistas.intro')===true);
 console.log('--- personagens durante os desafios ---');
 J.ev('abrirMissao(1)');
 T('cutscene do nível 1 usa o cenário do laboratório',/cen-lab/.test(E['cena-palco'].className));pul();
 const falasDe=k=>nomes(RE[k]);
 T('personagem-guia abre a missão com avatar e fala',E['mentor-nome'].textContent==='Velma'&&E['mentor-fala'].textContent===AB[1]&&/<svg/.test(E['mentor-av'].innerHTML));
 const rodar=sql=>{E['sql'].value=sql;J.click('executar');};
 rodar('SELECT type FROM sqlite_master');
 T('reação a resposta incompleta',falasDe('incompleto').includes(E['mentor-fala'].textContent));
 rodar('SELECT x FROM tabela_inexistente');
 T('reação a erro de SQL (diferente da anterior)',falasDe('erro').includes(E['mentor-fala'].textContent));
 rodar('DROP TABLE diario_laboratorio');
 T('reação a comando bloqueado',falasDe('bloqueio').includes(E['mentor-fala'].textContent));
 rodar('SELECT type FROM sqlite_master');rodar('SELECT type FROM sqlite_master');
 T('após 3 tentativas incompletas, personagem oferece ajuda',falasDe('ajuda').includes(E['mentor-fala'].textContent));
 J.click('dica');T('reação ao pedir dica',falasDe('dica').includes(E['mentor-fala'].textContent));
 J.click('desfazer');T('reação ao desfazer',falasDe('desfazer').includes(E['mentor-fala'].textContent));
 rodar("SELECT name FROM sqlite_master WHERE type='table'");
 const quem=(E['modal-fala'].innerHTML.match(/<b>(\w+):<\/b>/g)||[]).map(s=>s.replace(/<\/?b>|:/g,''));
 T('acerto: duas personagens comemoram (guia + outra)',!E['modal'].hidden&&quem.length===2&&quem[0]==='Velma'&&quem[1]!=='Velma'&&(E['modal-fala'].innerHTML.match(/<svg/g)||[]).length===2);
 console.log('--- revelação final com dados reais ---');
 J.click('modalok');
 for(const m of MIS.slice(1)){pul();if(J.ativa()==='tela-mapa'){J.ev('abrirMissao('+m.id+')');pul();}if(J.ativa()!=='tela-desafio')throw new Error('missão '+m.id+': '+J.ativa());E['sql'].value=m.ref;J.click('executar');if(E['modal'].hidden)throw new Error('missão '+m.id+' não concluiu');J.click('modalok');}
 T('fim do nível 3 usa o cenário da galeria',/cen-galeria/.test(E['cena-palco'].className));
 J.click('pular');
 T('revelação: cenário final e cartão de abertura',J.ativa()==='tela-cena'&&/cen-final/.test(E['cena-palco'].className)&&/revelação/i.test(E['cena-abertura-texto'].textContent));
 J.click('proxfala');
 const vistos=[];let flash=false,g=0;
 while(J.ativa()==='tela-cena'&&g++<30){J.click('proxfala');vistos.push([E['cena-nome'].textContent,E['cena-texto'].textContent]);if(E['cena-palco'].classList.s.has('flash'))flash=true;J.click('proxfala');}
 T('1ª fala da revelação traz o culpado e a contagem lidos do dossiê (sem {chaves})',/Silas Crane reúne 6 pistas/.test(vistos[0][1])&&!/[{}]/.test(vistos[0][1]));
 T('desmascaramento: o Fantasma dá lugar a Silas Crane, com efeito de clarão',vistos.some(v=>v[0]==='Fantasma')&&vistos.some(v=>v[0]==='Silas Crane')&&flash);
 T('revelação tem 8 falas e termina na tela final',vistos.length===8&&J.ativa()==='tela-final');
 T('tela final mostra a equipe (5 avatares) e o dossiê',(E['f-equipe'].innerHTML.match(/<svg/g)||[]).length===5&&/Silas Crane/.test(E['f-dossie'].innerHTML));
}

async function parte3(){
 console.log('--- direção de arte: mapa, terminal, efeitos e ajustes ---');
 const store={};const J=boot(store);await esp();const E=J.els,D=()=>J.ctx.document;
 const pul=()=>{let g=0;while(J.ativa()==='tela-cena'&&g++<20)J.click('pular');};
 const clickEl=(a,ds)=>D().listeners.click({target:{closest:()=>({dataset:Object.assign({acao:a},ds||{})})}});
 const inp=o=>D().listeners.input({target:o});
 const rodar=s=>{E['sql'].value=s;J.click('executar');};
 E['mapa-fases'].children.length=0;J.click('novo');pul();
 const mapa=()=>E['mapa-fases'].children.map(c=>c.innerHTML).join('');
 T('mapa ilustrado: 3 níveis e 19 pontos de missão clicáveis',E['mapa-fases'].children.length===3&&(mapa().match(/data-acao="abrirmissao"/g)||[]).length===19);
 T('mapa: só a missão 1 liberada (18 bloqueadas) e ela é a "atual"',(mapa().match(/ disabled/g)||[]).length===18&&/class="no atual"[^>]*data-id="1"/.test(mapa()));
 T('mapa: trilha tracejada em SVG e cenário por nível',(mapa().match(/<polyline/g)||[]).length===3&&/mapa n1/.test(mapa())&&/mapa n3/.test(mapa()));
 T('barra de progresso geral acessível (0/19) e botão de continuar',/role="progressbar"[^>]*aria-valuenow="0"/.test(E['progresso-geral'].innerHTML)&&/Começar: missão 1/.test(E['btn-proxima'].textContent));
 clickEl('abrirmissao',{id:'1'});pul();
 T('clicar numa missão do mapa abre o desafio',J.ativa()==='tela-desafio'&&/Missão 1\/19/.test(E['d-fase'].textContent));
 T('terminal: 10 atalhos de palavras SQL do nível 1',(E['chips'].innerHTML.match(/class="chip"/g)||[]).length===10);
 clickEl('chip',{t:'SELECT'});clickEl('chip',{t:'FROM'});
 T('atalho insere a palavra no terminal',E['sql'].value==='SELECT FROM ');
 rodar('SELECT id, pagina FROM diario_laboratorio');
 T('tabela visual: cabeçalho com escopo, números alinhados e contagem',/<th scope="col">id<\/th>/.test(E['resultado'].innerHTML)&&/class="num"/.test(E['resultado'].innerHTML)&&/3 linha\(s\) · 2 coluna\(s\)/.test(E['resultado'].innerHTML)&&/role="region"/.test(E['resultado'].innerHTML));
 rodar('SELECT * FROM diario_laboratorio WHERE id = 99');
 T('consulta sem linhas mostra cartão explicativo',/não encontrou nenhuma linha/.test(E['resultado'].innerHTML));
 rodar('SELEC');
 T('erro: terminal treme e estado muda',/erro/.test(E['terminal'].className)&&/erro/.test(E['term-estado'].textContent));
 E['sql'].l.keydown({key:'ArrowUp',altKey:true,preventDefault(){}});
 T('histórico: Alt+↑ recupera o comando anterior',E['sql'].value==='SELEC');
 E['sql'].l.keydown({key:'ArrowUp',altKey:true,preventDefault(){}});
 T('histórico: segundo Alt+↑ volta mais um',/id = 99/.test(E['sql'].value));
 rodar("SELECT name FROM sqlite_master WHERE type='table'");
 T('acerto: terminal brilha, carimbo, estrelas, confete e pontos flutuantes',/ok/.test(E['terminal'].className)&&E['modal-carimbo'].textContent==='MISSÃO CUMPRIDA'&&(E['modal-estrelas'].innerHTML.match(/cheia/g)||[]).length===2&&/confete/.test(E['fx'].innerHTML)&&/\+80/.test(E['fx'].innerHTML));
 T('pontos do cabeçalho animam (pop)',E['d-pontos'].className==='pop');
 J.click('modalok');
 T('barra de progresso da missão avança (1/19)',/aria-valuenow="1"/.test(E['barra-missao'].innerHTML));
 E['mapa-fases'].children.length=0;J.click('mapa');
 T('mapa atualiza: missão 1 concluída, barra 1/19 e próximo passo',/class="no feito"[^>]*data-id="1"/.test(mapa())&&/aria-valuenow="1"/.test(E['progresso-geral'].innerHTML)&&/Continuar: missão 2/.test(E['btn-proxima'].textContent));
 clickEl('proxima');
 T('botão "Continuar" do mapa abre a próxima missão',J.ativa()==='tela-desafio'&&/Missão 2\/19/.test(E['d-fase'].textContent));
 console.log('--- volume, legendas e acessibilidade ---');
 J.click('config');
 T('ajustes abrem com os valores atuais',!E['config'].hidden&&Number(E['cfg-volume'].value)===70&&E['cfg-legendas'].checked===true);
 inp({id:'cfg-volume',value:'40'});
 T('volume é aplicado e salvo',J.ev('Som.cfg().volume')===40&&E['cfg-volume-v'].textContent==='40'&&JSON.parse(store['scoobySqlConfig']).volume===40);
 inp({id:'cfg-mudo',checked:true});J.ev("Som.tocar('acerto')");
 T('legendas aparecem mesmo com o som silenciado',!E['legenda'].hidden&&/acorde alegre de sucesso/.test(E['legenda'].textContent));
 inp({id:'cfg-legendas',checked:false});J.ev("Som.tocar('erro')");
 T('legendas desligadas escondem a legenda',E['legenda'].hidden===true);
 inp({id:'cfg-contraste',checked:true});
 T('alto contraste liga a classe no corpo da página',D().body.classList.s.has('alto-contraste'));
 inp({id:'cfg-texto',value:'120'});
 T('tamanho do texto altera a fonte base (120%)',D().documentElement.style.fontSize==='120%');
 inp({id:'cfg-anim',checked:true});E['fx'].innerHTML='x';J.ev("efeitos(10,'+1')");
 T('"reduzir animações" desliga confete e pontos flutuantes',J.ev('Som.semMovimento()')===true&&E['fx'].innerHTML==='');
 D().listeners.keydown({key:'Escape',preventDefault(){},target:{tagName:'DIV'}});
 T('Esc fecha os ajustes',E['config'].hidden===true);
 const J2=boot(store);await esp();
 T('ajustes e progresso sobrevivem ao recarregar a página',J2.ev('Som.cfg().volume')===40&&J2.ev('Som.cfg().contraste')===true&&/1\/19/.test(J2.els['menu-continuar'].textContent));
 console.log('--- arquivos e publicação ---');
 const fs=require('fs'),h=fs.readFileSync('html/jogo.html','utf8'),c=fs.readFileSync('css/style.css','utf8');
 T('HTML carrega o audio.js e usa versão (?v=3) contra cache antigo',/audio\.js\?v=3/.test(h)&&/style\.css\?v=3/.test(h)&&/jogo\.js\?v=3/.test(h));
 T('CSS usa os 5 fundos ilustrados e todos existem',['museu','lab','arquivo','galeria','final'].every(n=>c.includes(`fundo-${n}.svg`)&&fs.existsSync(`assets/img/fundo-${n}.svg`)));
 T('diagnóstico avisa se faltar arquivo no servidor',/Arquivos faltando ou desatualizados/.test(h));
}
parte1().then(parte2).then(parte3);
