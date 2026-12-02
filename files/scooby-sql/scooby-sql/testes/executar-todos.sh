#!/bin/sh
# Requer Node.js 22 ou superior (usa o SQLite embutido). Execute a partir da raiz do projeto: sh testes/executar-todos.sh
for t in banco-regras interface-narrativa-arte jogada-completa; do echo "=== $t ==="; node --no-warnings testes/$t.js | grep -E "^(OK|FALHA)|TODOS|após|dossiê|mapa/caderno" | sed 's/^OK    /  ok  /'; done
