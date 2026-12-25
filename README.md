# Broke Bank – Painel financeiro

Painel de finanças pessoais que roda 100% no navegador (sem servidor). Os dados ficam no `localStorage`, separados por usuário.

## Funcionalidades

- **Conta:** criar conta e entrar (senha guardada com hash SHA-256 + salt).
- **Cadastro de movimentações:** receitas e despesas com descrição, valor, categoria e data. Dá para editar e excluir.
- **Filtros:** por mês, categoria e tipo (receita/despesa), combináveis.
- **Resumo:** saldo, total de receitas e total de despesas, sempre calculados sobre o que está filtrado.
- **Evolução mensal:** gráfico de barras com receitas e despesas de cada mês (até 12 meses) e o saldo de cada um. Clicar em um mês filtra a lista.
- **Exportar CSV:** baixa a lista que está na tela (respeitando os filtros) em um arquivo que abre direto no Excel em português.
- **Despesas por categoria:** barras com o peso de cada categoria no período filtrado.
- **Exemplos:** botão para carregar dados de demonstração em uma conta vazia.
 ## Prévia

| Login | Painel |
|-------|--------|
| <img src="img/login.png" alt="Tela de login do Broke Bank" width="380"> | <img src="img/painel.png" alt="Painel com saldo, filtros e lista de movimentações" width="560"> |

## Estrutura

```
index.html          única página (entrar, criar conta e painel)
css/styles.css      estilos
img/                prints usados no README
js/
  app.js            ponto de entrada: estado e eventos
  auth.js           contas e sessão
  transactions.js   regras das movimentações: filtros, totais, série mensal, validação
  csv.js            exportação para CSV
  format.js         dinheiro e datas
  storage.js        acesso ao localStorage
  ui.js             tudo que desenha na tela (DOM)
```

A lógica (`auth`, `transactions`, `csv`, `format`) não mexe na tela, só `ui.js` faz isso. Para trocar o `localStorage` por um backend, o ponto de partida é o `storage.js`.

## Como rodar

O JavaScript usa módulos ES (`import`/`export`), e o navegador **não carrega módulos quando a página é aberta com duplo clique** (`file://`). Use um servidor local:

- **VS Code / VSCodium:** extensão *Live Server* e "Open with Live Server" no `index.html`.
- **Terminal:** `python3 -m http.server 8000` na pasta do projeto e abra `http://localhost:8000`.

Pelo GitHub Pages funciona normalmente (o workflow em `.github/workflows` já está configurado).

## Observação

É um projeto de estudo: como não há servidor, qualquer pessoa com acesso ao navegador pode ver os dados salvos. Não use senhas reais.
