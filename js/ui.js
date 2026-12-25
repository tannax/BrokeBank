//Tudo que mexe na tela (DOM). Não decide regras: recebe o estado pronto e desenha.

import { money, formatDate, isoDate, monthLabel, monthShort, shortMoney } from './format.js';
import {
    CATEGORIES, matches, filterAndSort, summarize, expensesByCategory, categoryOptions, monthlySeries,
} from './transactions.js';

//Utilidades
const $ = (id) => document.getElementById(id);

export function h(tag, attrs = {}, ...children) {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
        if (value === false || value == null) continue;
        if (key === 'class') el.className = value;
        else el.setAttribute(key, value === true ? '' : value);
    }
    el.append(...children);
    return el;
}

export const els = {
    session: $('session'), sessionUser: $('session-user'), logout: $('logout'),
    viewAuth: $('view-auth'), viewApp: $('view-app'),
    authForm: $('auth-form'), authTitle: $('auth-title'), authIntro: $('auth-intro'),
    authUser: $('auth-user'), authPass: $('auth-pass'), authError: $('auth-error'),
    authSubmit: $('auth-submit'), authToggle: $('auth-toggle'), authSwitchText: $('auth-switch-text'),
    sumTitle: $('sum-title'), sumBalance: $('sum-balance'), sumIncome: $('sum-income'), sumExpense: $('sum-expense'),
    splitIn: $('split-in'), splitOut: $('split-out'),
    status: $('status'),
    txForm: $('tx-form'), formTitle: $('form-title'), txDesc: $('tx-desc'), txAmount: $('tx-amount'),
    txCategory: $('tx-category'), txDate: $('tx-date'), txError: $('tx-error'),
    txSubmit: $('tx-submit'), txCancel: $('tx-cancel'),
    breakdownPanel: $('breakdown-panel'), breakdown: $('breakdown'),
    fMonth: $('f-month'), fCategory: $('f-category'), fType: $('f-type'), fClear: $('f-clear'),
    exportCsv: $('export-csv'), chartPanel: $('chart-panel'), chart: $('chart'),
    listCount: $('list-count'), txList: $('tx-list'), empty: $('empty'), emptyText: $('empty-text'), seed: $('seed'),
};

//Telas
export function showAuthView() {
    els.session.hidden = true;
    els.viewApp.hidden = true;
    els.viewAuth.hidden = false;
    els.authForm.reset();
    els.authUser.focus();
}

export function showAppView(username) {
    els.sessionUser.textContent = username;
    els.session.hidden = false;
    els.viewAuth.hidden = true;
    els.viewApp.hidden = false;
    els.authForm.reset();
}

//Entrar / criar conta
export function setAuthMode(mode) {
    const register = mode === 'register';
    els.authTitle.textContent = register ? 'Criar conta' : 'Entrar';
    els.authIntro.textContent = register
        ? 'Escolha um usuário e uma senha para começar a organizar suas finanças.'
        : 'Acesse seu painel para ver o saldo e registrar receitas e despesas.';
    els.authSubmit.textContent = register ? 'Criar conta' : 'Entrar';
    els.authSwitchText.textContent = register ? 'Já tem conta?' : 'Ainda não tem conta?';
    els.authToggle.textContent = register ? 'Entrar' : 'Criar conta';
    els.authPass.autocomplete = register ? 'new-password' : 'current-password';
    els.authError.textContent = '';
}

export const readAuthForm = () => ({ username: els.authUser.value, password: els.authPass.value });
export const setAuthError = (message) => { els.authError.textContent = message; };

//Mensagem de status (some sozinha depois de 5 segundos)
let statusTimer;
export function setStatus(message) {
    els.status.textContent = message;
    clearTimeout(statusTimer);
    if (message) statusTimer = setTimeout(() => { els.status.textContent = ''; }, 5000);
}

//Formulário de movimentação
export const currentType = () => els.txForm.elements.type.value;

export function fillCategoryOptions(selected) {
    const list = CATEGORIES[currentType()];
    els.txCategory.replaceChildren(...list.map((c) => h('option', { value: c }, c)));
    els.txCategory.value = list.includes(selected) ? selected : list[0];
}

export function resetTxForm() {
    els.txForm.reset();
    els.txDate.value = isoDate(new Date());
    fillCategoryOptions();
    els.txError.textContent = '';
    els.formTitle.textContent = 'Nova movimentação';
    els.txSubmit.textContent = 'Salvar movimentação';
    els.txCancel.hidden = true;
}

export function fillTxForm(t) {
    els.txForm.elements.type.value = t.type;
    fillCategoryOptions(t.category);
    els.txDesc.value = t.description;
    els.txAmount.value = (t.amount / 100).toFixed(2);
    els.txDate.value = t.date;
    els.txError.textContent = '';
    els.formTitle.textContent = 'Editar movimentação';
    els.txSubmit.textContent = 'Salvar alterações';
    els.txCancel.hidden = false;
    els.txDesc.focus();
    els.txForm.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

export const readTxForm = () => ({
    type: currentType(),
    description: els.txDesc.value,
    amount: els.txAmount.value,
    category: els.txCategory.value,
    date: els.txDate.value,
});

//mostra o erro e leva o foco para o campo com problema
export function setTxError(message, field) {
    els.txError.textContent = message;
    const target = { description: els.txDesc, amount: els.txAmount, date: els.txDate }[field];
    if (target) target.focus();
}

//Renderização
export function render(state) {
    const list = filterAndSort(state.tx, state.filters);
    renderFilterControls(state);
    renderSummary(state, list);
    renderChart(state);
    renderBreakdown(list);
    renderList(state, list);
}

function renderFilterControls({ tx, filters }) {
    els.fCategory.replaceChildren(
        h('option', { value: '' }, 'Todas'),
        ...categoryOptions(tx).map((c) => h('option', { value: c }, c))
    );
    els.fCategory.value = filters.category;
    els.fMonth.value = filters.month;
    els.fType.value = filters.type;
}

function renderSummary({ filters }, list) {
    const { income, expense, balance } = summarize(list);
    const { month, category, type } = filters;

    els.sumTitle.textContent =
        'Saldo ' + (month ? `de ${monthLabel(month)}` : 'de todo o período') +
        (category || type ? ' (com filtros)' : '');
    els.sumBalance.textContent = money(balance);
    els.sumBalance.classList.toggle('neg', balance < 0);
    els.sumIncome.textContent = money(income);
    els.sumExpense.textContent = money(expense);

    const total = income + expense;
    els.splitIn.style.width = total ? `${(income / total) * 100}%` : '0';
    els.splitOut.style.width = total ? `${(expense / total) * 100}%` : '0';
}

//na primeira vez o gráfico mostra o mês mais recente (fim da barra de rolagem)
let chartFresh = true;
export const resetChartScroll = () => { chartFresh = true; };

//o gráfico ignora o filtro de mês, mas respeita categoria e tipo
function renderChart({ tx, filters }) {
    const rows = tx.filter((t) => matches(t, { ...filters, month: '' }));
    els.chartPanel.hidden = rows.length === 0;
    if (!rows.length) return;

    const series = monthlySeries(rows);
    const top = Math.max(1, ...series.map((m) => Math.max(m.income, m.expense)));
    const height = (cents) => (cents ? `height:max(3px, ${(cents / top) * 100}%)` : 'height:0');

    const keepScroll = els.chart.scrollLeft;
    els.chart.replaceChildren(...series.map(({ key, income, expense, balance }) => {
        const selected = filters.month === key;
        return h('button', {
            type: 'button',
            class: selected ? 'col on' : 'col',
            'data-month': key,
            'aria-pressed': String(selected),
            'aria-label': `${monthLabel(key)}: receitas ${money(income)}, despesas ${money(expense)}, saldo ${money(balance)}`,
        },
            h('span', { class: 'bars' },
                h('span', { class: 'bar-in', style: height(income) }),
                h('span', { class: 'bar-out', style: height(expense) })),
            h('span', { class: 'col-month' }, monthShort(key)),
            h('span', { class: `col-bal ${balance < 0 ? 'out' : 'in'}` }, shortMoney(balance)));
    }));

    els.chart.scrollLeft = chartFresh ? els.chart.scrollWidth : keepScroll;
    chartFresh = false;
}

export function focusChartMonth(month) {
    const col = els.chart.querySelector(`[data-month="${month}"]`);
    if (col) col.focus();
}

function renderBreakdown(list) {
    const { total, rows } = expensesByCategory(list);
    els.breakdownPanel.hidden = total === 0;
    els.breakdown.replaceChildren(...rows.map(({ category, cents }) =>
        h('li', {},
            h('div', { class: 'row' }, h('span', {}, category), h('span', {}, `${money(cents)} (${Math.round((cents / total) * 100)}%)`)),
            h('div', { class: 'bar' }, h('span', { style: `width:${(cents / total) * 100}%` }))
        )
    ));
}

function renderList({ tx }, list) {
    const n = list.length;
    els.exportCsv.disabled = n === 0;
    els.listCount.textContent = n === 0 ? '' : `${n} ${n === 1 ? 'movimentação' : 'movimentações'}`;

    els.txList.replaceChildren(...list.map((t) =>
        h('li', { class: 'tx', 'data-id': t.id },
            h('time', { class: 'tx-date', datetime: t.date }, formatDate(t.date)),
            h('div', { class: 'tx-main' },
                h('span', { class: 'tx-desc' }, t.description),
                h('span', { class: 'tx-cat' }, t.category)),
            h('span', { class: `tx-amount ${t.type}` },
                h('span', { class: 'sr-only' }, t.type === 'income' ? 'Receita ' : 'Despesa '),
                (t.type === 'income' ? '+ ' : '− ') + money(t.amount)),
            h('div', { class: 'tx-actions' },
                h('button', { type: 'button', 'data-action': 'edit', 'aria-label': `Editar ${t.description}` }, 'Editar'),
                h('button', { type: 'button', 'data-action': 'delete', 'aria-label': `Excluir ${t.description}` }, 'Excluir'))
        )
    ));

    els.empty.hidden = n > 0;
    if (n === 0) {
        const noData = tx.length === 0;
        els.emptyText.textContent = noData
            ? 'Você ainda não registrou nada. Use o formulário ao lado para adicionar sua primeira receita ou despesa.'
            : 'Nenhuma movimentação com esses filtros. Ajuste ou limpe os filtros para ver mais resultados.';
        els.seed.hidden = !noData;
    }
}

//Download
//o BOM no começo faz o Excel em português reconhecer os acentos
export function downloadCsv(content, filename) {
    const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = h('a', { href: url, download: filename });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
