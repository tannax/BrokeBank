//Broke Bank – Painel financeiro
//Ponto de entrada: guarda o estado e liga os eventos aos outros módulos.
//  auth.js          contas e sessão
//  transactions.js  regras das movimentações (filtros, totais, validação)
//  csv.js           exportação para CSV
//  format.js        dinheiro e datas
//  storage.js       localStorage
//  ui.js            tudo que desenha na tela

import * as ui from './ui.js';
import { register, login, getSessionUser, saveSession, clearSession } from './auth.js';
import {
    NO_FILTERS, matches, filterAndSort, validateTx,
    loadTx, saveTx, createTx, updateTx, removeTx, exampleTx,
} from './transactions.js';
import { toCsv, csvFilename } from './csv.js';
import { money } from './format.js';

//Estado
const state = {
    user: null,
    tx: [],
    filters: { ...NO_FILTERS },
    editingId: null,
    authMode: 'login',
};

const { els } = ui;

//Login
function goToLogin() {
    state.user = null;
    state.tx = [];
    state.authMode = 'login';
    ui.setAuthMode('login');
    ui.showAuthView();
}

function startSession(username) {
    state.user = username;
    state.tx = loadTx(username);
    state.filters = { ...NO_FILTERS };
    saveSession(username);

    ui.showAppView(username);
    ui.resetChartScroll();
    resetForm();
    ui.render(state);
}

async function onAuthSubmit(event) {
    event.preventDefault();
    ui.setAuthError('');

    const { username, password } = ui.readAuthForm();
    const action = state.authMode === 'register' ? register : login;
    const result = await action(username, password);

    if (!result.ok) {
        ui.setAuthError(result.error);
        return;
    }
    startSession(result.username);
}

function logout() {
    clearSession();
    goToLogin();
}

//Movimentações
function persist() {
    if (!saveTx(state.user, state.tx)) {
        ui.setStatus('Não foi possível salvar no navegador. Os dados podem se perder ao recarregar.');
    }
}

function resetForm() {
    state.editingId = null;
    ui.resetTxForm();
}

function startEdit(id) {
    const t = state.tx.find((item) => item.id === id);
    if (!t) return;
    state.editingId = id;
    ui.fillTxForm(t);
}

function onTxSubmit(event) {
    event.preventDefault();

    const { data, error, field } = validateTx(ui.readTxForm());
    if (error) {
        ui.setTxError(error, field);
        return;
    }

    const editing = state.editingId !== null;
    state.tx = editing
        ? updateTx(state.tx, state.editingId, data)
        : [...state.tx, createTx(data)];
    persist();

    //se os filtros escondem a movimentação salva, limpa-os para ela aparecer
    const hidden = !matches(data, state.filters);
    if (hidden) state.filters = { ...NO_FILTERS };

    resetForm();
    ui.render(state);
    ui.setStatus(
        (editing ? 'Alterações salvas.' : 'Movimentação salva.') +
        (hidden ? ' Os filtros foram limpos para mostrá-la.' : '')
    );
}

function deleteTx(id) {
    const t = state.tx.find((item) => item.id === id);
    if (!t || !window.confirm(`Excluir "${t.description}" (${money(t.amount)})?`)) return;

    state.tx = removeTx(state.tx, id);
    if (state.editingId === id) resetForm();
    persist();
    ui.render(state);
    ui.setStatus('Movimentação excluída.');
}

function loadExamples() {
    state.tx = [...state.tx, ...exampleTx()];
    persist();
    ui.render(state);
    ui.setStatus('Exemplos carregados. Você pode editar ou excluir qualquer um.');
}

function exportCsv() {
    const list = filterAndSort(state.tx, state.filters);
    if (!list.length) return;

    ui.downloadCsv(toCsv(list), csvFilename(state.filters.month));
    ui.setStatus(`${list.length} ${list.length === 1 ? 'movimentação exportada' : 'movimentações exportadas'} para CSV.`);
}

//Eventos
els.authForm.addEventListener('submit', onAuthSubmit);
els.authToggle.addEventListener('click', () => {
    state.authMode = state.authMode === 'login' ? 'register' : 'login';
    ui.setAuthMode(state.authMode);
});
els.logout.addEventListener('click', logout);

els.txForm.addEventListener('submit', onTxSubmit);
els.txForm.elements.type.forEach((radio) =>
    radio.addEventListener('change', () => ui.fillCategoryOptions(els.txCategory.value)));
els.txCancel.addEventListener('click', resetForm);

els.txList.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const id = button.closest('.tx').dataset.id;
    if (button.dataset.action === 'edit') startEdit(id);
    else deleteTx(id);
});

const onFilterChange = () => {
    state.filters = { month: els.fMonth.value, category: els.fCategory.value, type: els.fType.value };
    ui.render(state);
};
[els.fMonth, els.fCategory, els.fType].forEach((el) => el.addEventListener('input', onFilterChange));
els.fClear.addEventListener('click', () => {
    state.filters = { ...NO_FILTERS };
    ui.render(state);
});

els.seed.addEventListener('click', loadExamples);
els.exportCsv.addEventListener('click', exportCsv);

//clicar num mês do gráfico filtra a lista; clicar de novo limpa
els.chart.addEventListener('click', (event) => {
    const col = event.target.closest('.col');
    if (!col) return;
    const month = col.dataset.month;
    state.filters.month = state.filters.month === month ? '' : month;
    ui.render(state);
    ui.focusChartMonth(month);
});

//Início
const savedUser = getSessionUser();
if (savedUser) startSession(savedUser);
else goToLogin();
