# Relatório final

## Erros encontrados e correções
| # | Problema | Correção |
|---|---|---|
| 1 | Os botões do jogo não respondiam: uma linha do `jogo.js` usava uma função antes de ela existir e o navegador interrompia o arquivo inteiro | Ordem corrigida |
| 2 | O visual novo nunca tinha chegado ao projeto: o `audio.js` não estava ligado ao HTML e o CSS não usava os cenários | HTML, CSS e `jogo.js` reescritos e integrados |
| 3 | Risco de página quebrada no GitHub Pages por arquivos antigos em cache ou envio incompleto | Versão (`?v=3`) nos arquivos e aviso na tela se algum arquivo faltar |
| 4 | Texto digitado de uma cutscene continuava rodando se outra cena a substituísse | Timers encerrados ao trocar de cena e conferidos a cada passo |
| 5 | Legenda das tabelas ficava invisível sobre cartões claros (contraste) | Legenda com cor e fundo próprios |
| 6 | Cutscenes continham bordões oficiais do desenho | Falas reescritas, com teste automático que impede a volta |
| 7 | O círculo do frontão do museu parecia um chapéu atrás de um personagem | Removido do cenário |
| 8 | Níveis de uma linha no mapa mostravam o cenário cortado | Mais altura para o cenário |
| 9 | O botão de próxima cena podia disparar sem cena aberta | Ignorado quando não há cena |

## Funcionalidades testadas
Resultado final: **116 verificações automáticas aprovadas, 0 falhas**, mais a jogada completa das 19 missões pela interface. Também conferi visualmente, em imagens renderizadas, a tela inicial, o mapa e a missão em computador e celular.

| Área | O que foi testado | Resultado |
|---|---|---|
| Banco | 19 missões válidas; comandos equivalentes aceitos; comandos errados recusados; PK/FK; bloqueios (`DROP`, `UPDATE`/`DELETE` sem `WHERE`, `PRAGMA`); `DELETE ... WHERE 1=1` desfeito; desfazer e restaurar; salvar e recarregar | Aprovado |
| Telas | Menu, cutscene, mapa, missão, caderno, ajuda e final; todos os botões têm ação; ids e telas consistentes | Aprovado |
| Progressão | Níveis 2 e 3 começam bloqueados; cada missão só abre após a anterior; progresso salvo e restaurado | Aprovado |
| Narrativa | Abertura animada; cutscene de cada nível; digitação e avanço por clique, Enter, Espaço e seta; pular e Esc; revelação final com nome vindo do dossiê | Aprovado |
| Reações | Acerto, erro de SQL, bloqueio, resposta incompleta, ajuda após 3 tentativas, dica e desfazer, com personagens e expressões diferentes | Aprovado |
| Arte e interface | Mapa com trilha e barras de progresso; terminal com atalhos e histórico; tabela visual; carimbo, estrelas, confete e pontos flutuantes | Aprovado |
| Ajustes | Volume, silenciar, legendas (aparecem mesmo sem som), alto contraste, texto maior, reduzir animações; tudo salvo ao recarregar | Aprovado |
| Publicação | Arquivos referenciados existem; cenários SVG usados no CSS; versão contra cache; aviso de arquivo faltando | Aprovado |

## Limitações
- **Sem internet o jogo não inicia:** o sql.js e as fontes vêm de CDN. Sem as fontes, o jogo usa fontes do sistema.
- **O som real não foi ouvido:** os efeitos são sintetizados pelo navegador, e aqui só pude testar o controle, as legendas e a lógica. Teste o áudio uma vez no seu aparelho.
- **Os testes simulam o navegador:** foram feitos com um DOM simulado e o SQLite do Node, no lugar do sql.js. O carregamento real pelo CDN e as animações só podem ser confirmados abrindo o jogo no navegador.
