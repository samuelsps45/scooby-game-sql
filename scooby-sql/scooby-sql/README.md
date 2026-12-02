# Scooby-Doo: O Mistério do Banco de Dados

Aventura investigativa para aprender SQL de verdade: 3 níveis, 19 missões, SQLite real no navegador (sql.js / WebAssembly),
cutscenes, personagens ilustrados, sons, legendas e opções de acessibilidade. Não é um quiz: toda missão exige comandos executados no banco.

## Como executar
**Opção 1 (mais simples):** extraia o zip e abra `index.html` no navegador (Chrome, Edge, Firefox ou Safari). Precisa de internet, porque o sql.js é baixado de um CDN.
**Opção 2 (servidor local):** na pasta do projeto, `python -m http.server 8000` e abra `http://localhost:8000`.
**Opção 3 (online):** veja "Publicar no GitHub Pages" abaixo.
Não há instalação, build nem dependências locais. Dependências externas (carregadas pela internet): sql.js 1.10.3 (cdnjs) e as fontes Fredoka e Bangers (Google Fonts, com fonte alternativa se falharem).

## Como jogar
1. Menu > **Nova aventura** (ou **Continuar**). Avance as cenas com clique, Enter, Espaço ou seta; **Pular cena** ou Esc pulam.
2. No **mapa**, clique na missão liberada (ou no botão grande "Continuar"). Cada nível é um cenário com a trilha das missões.
3. Leia a situação, o objetivo e o conceito. Digite o SQL no **terminal** (use os atalhos de palavras, `Ctrl + Enter` executa, `Alt + ↑/↓` navega no histórico).
4. A missão é conferida automaticamente a cada execução. Acertar dá carimbo, estrelas, confete, pontos e uma recompensa no **Caderno de evidências**.
5. **Dica** custa 20 pontos, **Desfazer missão** volta ao início da missão e **Restaurar investigação** (no mapa) reinicia tudo.
6. O botão **⚙** (canto inferior direito) ajusta volume, silenciar, música ambiente, legendas dos sons, alto contraste, reduzir animações e tamanho do texto.

Pontuação: até 100 por missão (−10 por tentativa que não cumpre o objetivo, −20 pela dica, mínimo 30). Máximo: 1900. Cada missão só abre depois da anterior, então o nível seguinte exige o nível atual completo.

## Níveis e missões
| Nível | Missões |
|---|---|
| 1. O Laboratório Abandonado | 1 SGBD, 2 Tipos de dados, 3 PRIMARY KEY, 4 FOREIGN KEY, 5 CREATE TABLE |
| 2. Os Arquivos Desaparecidos | 6 SELECT, 7 Alias (AS), 8 WHERE, 9 Operadores de comparação e lógicos, 10 ORDER BY, 11 LIMIT, 12 INSERT INTO, 13 UPDATE, 14 DELETE |
| 3. A Identidade do Fantasma | 15 GROUP BY, 16 Funções de agregação, 17 DISTINCT, 18 JOIN, 19 VIEWS |

## Como o banco funciona
- Existe **um** banco da investigação, salvo no navegador ao concluir cada missão. O que se cria ou altera numa missão vale para as seguintes.
- Ao concluir a missão 5, o "backup do museu" insere os dados fictícios (suspeitos, pistas, acessos, arquivos) nas tabelas que o jogador criou. `FOREIGN KEY` é ligada com `PRAGMA foreign_keys = ON`.
- **Validação por efeitos reais:** consultas comparam o resultado com o de uma consulta de referência; criação de tabelas/views, `INSERT`, `UPDATE` e `DELETE` comparam o estado real do banco com o que a solução produziria e testam PK/FK com inserções inválidas. Comandos equivalentes são aceitos.
- **Proteções:** `UPDATE`/`DELETE` sem `WHERE`, `PRAGMA`, `ALTER`, transações, `ATTACH` e `DROP` de objetos existentes são bloqueados. Comandos que esvaziariam uma tabela são desfeitos. Cada execução é atômica.

## Estrutura
```
index.html           redireciona para html/jogo.html (necessário no GitHub Pages)
html/jogo.html       todas as telas
css/style.css        visual, responsividade e acessibilidade
js/esquema.js        banco inicial e backup com os dados fictícios do museu
js/banco.js          SQLite: execução segura, validação, persistência, tabelas visuais
js/personagens.js    personagens e avatares em SVG com 6 expressões
js/narrativa.js      cutscenes, aberturas das missões e reações (edite aqui os diálogos)
js/dados.js          níveis e 19 missões (edite aqui para criar missões)
js/audio.js          sons sintetizados, volume, legendas e ajustes de acessibilidade
js/jogo.js           motor: telas, mapa, progresso, efeitos
assets/img/          logo e 5 cenários ilustrados (SVG)
testes/              testes automáticos (Node.js 22+)
RELATORIO.md         erros encontrados, correções e testes realizados
```

## Publicar no GitHub Pages
1. Envie **todo o conteúdo da pasta** para a raiz do repositório (o `index.html` deve ficar na raiz, e as pastas `html`, `css`, `js` e `assets` ao lado dele).
2. Settings > Pages > Deploy from a branch > `main` / `(root)` > Save.
3. Acesse `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/` depois de 1 a 2 minutos.

**Se a página aparecer sem estilo, em branco ou com botões parados:**
- Aperte **Ctrl + F5** (o navegador pode estar usando arquivos antigos).
- Confira se **todas** as pastas e arquivos foram enviados. Se faltar algum, a tela inicial mostra um aviso com o nome do que falta.
- Se você alterar algum arquivo `.js` ou `.css`, troque `?v=3` por `?v=4` (e assim por diante) em `html/jogo.html` para forçar a atualização.

## Testes automáticos
Requer Node.js 22 ou superior. Na raiz do projeto: `sh testes/executar-todos.sh`. Eles jogam as 19 missões pela interface (com DOM simulado e SQLite real), validam banco, narrativa, efeitos, ajustes e arquivos de publicação.

## Créditos e direitos
Ilustrações vetoriais (SVG) e sons sintetizados criados do zero para este projeto, sem imagens, cenas, músicas ou diálogos oficiais. Os nomes dos personagens remetem a uma obra de terceiros, e o jogo é um trabalho acadêmico sem fins comerciais.
