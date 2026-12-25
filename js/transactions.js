//Regras das movimentações: filtros, totais, série mensal, validação e exemplos.

import { KEYS, store } from './storage.js';
import { isoDate, newId, pad } from './format.js';

export const CATEGORIES = {
    expense: ['Moradia', 'Alimentação', 'Transporte', 'Saúde', 'Educação', 'Lazer', 'Outros'],
    income: ['Salário', 'Freelance', 'Investimentos', 'Outros'],
};

export const NO_FILTERS = Object.freeze({ month: '', category: '', type: '' });

//Dados salvos
export const loadTx = (user) => store.read(KEYS.tx(user), []);
export const saveTx = (user, list) => store.write(KEYS.tx(user), list);

export const createTx = (data) => ({ id: newId(), createdAt: Date.now(), ...data });
export const updateTx = (list, id, data) => list.map((t) => (t.id === id ? { ...t, ...data } : t));
export const removeTx = (list, id) => list.filter((t) => t.id !== id);

//Validação do formulário: devolve { data } ou { error, field }
export function validateTx({ type, description, amount, category, date }) {
    const text = String(description).trim();
    const cents = Math.round(parseFloat(amount) * 100);

    if (!text) return { error: 'Informe uma descrição.', field: 'description' };
    if (!Number.isFinite(cents) || cents <= 0) return { error: 'Informe um valor maior que zero.', field: 'amount' };
    if (!date) return { error: 'Informe a data.', field: 'date' };
    return { data: { type, description: text, amount: cents, category, date } };
}

//Filtros
export const matches = (t, f) =>
    (!f.month || t.date.startsWith(f.month)) &&
    (!f.category || t.category === f.category) &&
    (!f.type || t.type === f.type);

//filtra e ordena: data mais recente primeiro; na mesma data, o lançado por último
export function filterAndSort(list, filters) {
    return list
        .filter((t) => matches(t, filters))
        .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));
}

//categorias para o filtro: as padrão mais as que já existem nos dados
export function categoryOptions(list) {
    const all = new Set([...CATEGORIES.expense, ...CATEGORIES.income, ...list.map((t) => t.category)]);
    return [...all].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

//Totais
export function summarize(list) {
    const sum = (type) => list.filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0);
    const income = sum('income');
    const expense = sum('expense');
    return { income, expense, balance: income - expense };
}

//despesas somadas por categoria, da maior para a menor
export function expensesByCategory(list) {
    const byCategory = new Map();
    let total = 0;
    for (const t of list) {
        if (t.type !== 'expense') continue;
        byCategory.set(t.category, (byCategory.get(t.category) || 0) + t.amount);
        total += t.amount;
    }
    const rows = [...byCategory.entries()]
        .map(([category, cents]) => ({ category, cents }))
        .sort((a, b) => b.cents - a.cents);
    return { total, rows };
}

//receitas e despesas por mês, com todos os meses entre o primeiro e o último
//(inclusive os sem movimento) e limitado aos mais recentes
export function monthlySeries(list, limit = 12) {
    if (!list.length) return [];

    const totals = new Map();
    for (const t of list) {
        const key = t.date.slice(0, 7);
        const m = totals.get(key) || { income: 0, expense: 0 };
        m[t.type] += t.amount;
        totals.set(key, m);
    }

    const keys = [...totals.keys()].sort();
    let [y, m] = keys[0].split('-').map(Number);
    const [lastY, lastM] = keys[keys.length - 1].split('-').map(Number);
    const months = [];
    while (y < lastY || (y === lastY && m <= lastM)) {
        months.push(`${y}-${pad(m)}`);
        if (++m > 12) { m = 1; y++; }
    }

    return months.slice(-limit).map((key) => {
        const { income, expense } = totals.get(key) || { income: 0, expense: 0 };
        return { key, income, expense, balance: income - expense };
    });
}

//Exemplos de demonstração, relativos ao mês atual
export function exampleTx(today = new Date()) {
    const day = (monthsAgo, d) => isoDate(new Date(today.getFullYear(), today.getMonth() - monthsAgo, d));
    const sample = [
        ['income', 'Salário', 'Salário', 4800, day(0, 5)],
        ['expense', 'Aluguel', 'Moradia', 1500, day(0, 6)],
        ['expense', 'Mercado da semana', 'Alimentação', 312.4, day(0, 8)],
        ['expense', 'Cinema com amigos', 'Lazer', 64, day(0, 12)],
        ['income', 'Projeto de site', 'Freelance', 900, day(1, 18)],
        ['expense', 'Aluguel', 'Moradia', 1500, day(1, 6)],
        ['expense', 'Consulta', 'Saúde', 220, day(1, 14)],
        ['expense', 'Passagens e transporte', 'Transporte', 180.9, day(1, 20)],
        ['income', 'Salário', 'Salário', 4800, day(1, 5)],
        ['expense', 'Curso online', 'Educação', 129.9, day(2, 10)],
        ['income', 'Salário', 'Salário', 4800, day(2, 5)],
        ['expense', 'Aluguel', 'Moradia', 1500, day(2, 6)],
    ];
    return sample.map(([type, description, category, value, date], i) => ({
        id: newId(), createdAt: Date.now() + i, type, description, category, amount: Math.round(value * 100), date,
    }));
}
