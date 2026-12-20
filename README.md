# Broke Bank – Painel financeiro

Painel de finanças pessoais que roda 100% no navegador (sem servidor). Os dados ficam no `localStorage`, separados por usuário.

## Prévia

| Login | Painel |
|-------|--------|
| <img src="img/login.png" alt="Tela de login do Broke Bank" width="380"> | <img src="img/painel.png" alt="Painel com saldo, filtros e lista de movimentações" width="560"> |

## Funcionalidades

- **Conta:** criar conta e entrar (senha guardada com hash SHA-256 + salt).
- **Cadastro de movimentações:** receitas e despesas com descrição, valor, categoria e data. Dá para editar e excluir.
- **Filtros:** por mês, categoria e tipo (receita/despesa), combináveis.
- **Resumo:** saldo, total de receitas e total de despesas, sempre calculados sobre o que está filtrado.
- **Despesas por categoria:** barras com o peso de cada categoria no período filtrado.
- **Exemplos:** botão para carregar dados de demonstração em uma conta vazia.

## Estrutura

```
index.html      única página (entrar, criar conta e painel)
css/styles.css  estilos
img/            prints usados no README
js/app.js       toda a lógica
```

Para rodar, abra `index.html` no navegador ou publique pelo GitHub Pages (o workflow em `.github/workflows` já está configurado).

## Observação

É um projeto de estudo: como não há servidor, qualquer pessoa com acesso ao navegador pode ver os dados salvos. Não use senhas reais.
