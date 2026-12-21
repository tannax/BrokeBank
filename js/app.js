/* Broke Bank – Painel financeiro
 * Tudo roda no navegador; os dados ficam no localStorage, separados por usuário.
 * Valores em dinheiro são guardados em centavos (inteiros) para evitar erros de ponto flutuante.
 */
(() => {
    'use strict';

    //Constantes
    const KEYS = {
        users: 'brokebank.users',
        session: 'brokebank.session',
        tx: (user) => `brokebank.tx.${user}`,
    };

    const CATEGORIES = {
        expense: ['Moradia', 'Alimentação', 'Transporte', 'Saúde', 'Educação', 'Lazer', 'Outros'],
        income: ['Salário', 'Freelance', 'Investimentos', 'Outros'],
    };

    const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
    const money = (cents) => brl.format(cents / 100);

    //Utilidades
    const $ = (id) => document.getElementById(id);

    function h(tag, attrs = {}, ...children) {
        const el = document.createElement(tag);
        for (const [key, value] of Object.entries(attrs)) {
            if (value === false || value == null) continue;
            if (key === 'class') el.className = value;
            else el.setAttribute(key, value === true ? '' : value);
        }
        el.append(...children); // strings viram texto, nunca HTML
        return el;
    }

    const store = {
        read(key, fallback) {
            try {
                const raw = localStorage.getItem(key);
                return raw ? JSON.parse(raw) : fallback;
            } catch {
                return fallback;
            }
        },
        write(key, value) {
            try {
                localStorage.setItem(key, JSON.stringify(value));
                return true;
            } catch (err) {
                console.error('Não foi possível salvar no navegador:', err);
                return false;
            }
        },
    };

    const pad = (n) => String(n).padStart(2, '0');
    const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const formatDate = (iso) => iso.split('-').reverse().join('/');
    const monthLabel = (ym) => {
        const [y, m] = ym.split('-').map(Number);
        return new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    };
    const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

    async function hashPassword(password, salt) {
        if (!(window.crypto && crypto.subtle)) return `plain:${password}`;
        const data = new TextEncoder().encode(`${salt}:${password}`);
        const digest = await crypto.subtle.digest('SHA-256', data);
        return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
    }

    //Estado
    const state = {
        user: null,
        tx: [],
        filters: { month: '', category: '', type: '' },
        editingId: null,
        authMode: 'login',
        chartFresh: true,
    };

    const els = {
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

    const currentType = () => els.txForm.elements.type.value;

    //Sessão e autenticação
    function showAuth() {
        state.user = null;
        state.tx = [];
        els.session.hidden = true;
        els.viewApp.hidden = true;
        els.viewAuth.hidden = false;
        setAuthMode('login');
        els.authForm.reset();
        els.authUser.focus();
    }

    function startSession(username) {
        state.user = username;
        state.tx = store.read(KEYS.tx(username), []);
        state.filters = { month: '', category: '', type: '' };
        state.editingId = null;
        state.chartFresh = true;
        store.write(KEYS.session, username);

        els.sessionUser.textContent = username;
        els.session.hidden = false;
        els.viewAuth.hidden = true;
        els.viewApp.hidden = false;
        els.authForm.reset();

        resetForm();
        render();
    }

    function setAuthMode(mode) {
        state.authMode = mode;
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

    async function onAuthSubmit(event) {
        event.preventDefault();
        const username = els.authUser.value.trim().toLowerCase();
        const password = els.authPass.value;
        els.authError.textContent = '';

        if (!username || !password) {
            els.authError.textContent = 'Preencha usuário e senha.';
            return;
        }

        const users = store.read(KEYS.users, []);
        const existing = users.find((u) => u.username === username);

        if (state.authMode === 'register') {
            if (username.length < 3) {
                els.authError.textContent = 'Use pelo menos 3 caracteres no usuário.';
                return;
            }
            if (password.length < 4) {
                els.authError.textContent = 'Use pelo menos 4 caracteres na senha.';
                return;
            }
            if (existing) {
                els.authError.textContent = 'Esse usuário já existe. Escolha outro ou entre na sua conta.';
                return;
            }
            const salt = Math.random().toString(36).slice(2);
            users.push({ username, salt, hash: await hashPassword(password, salt) });
            if (!store.write(KEYS.users, users)) {
                els.authError.textContent = 'Não foi possível salvar a conta neste navegador.';
                return;
            }
            startSession(username);
            return;
        }

        if (!existing || existing.hash !== (await hashPassword(password, existing.salt))) {
            els.authError.textContent = 'Usuário ou senha incorretos.';
            return;
        }
        startSession(username);
    }

    function logout() {
        try { localStorage.removeItem(KEYS.session); } catch {}
        showAuth();
    }

    //Movimentações
    function persist() {
        if (!store.write(KEYS.tx(state.user), state.tx)) {
            setStatus('Não foi possível salvar no navegador. Os dados podem se perder ao recarregar.');
        }
    }

    let statusTimer;
    function setStatus(message) {
        els.status.textContent = message;
        clearTimeout(statusTimer);
        if (message) statusTimer = setTimeout(() => { els.status.textContent = ''; }, 5000);
    }

    function fillCategoryOptions(selected) {
        const list = CATEGORIES[currentType()];
        els.txCategory.replaceChildren(...list.map((c) => h('option', { value: c }, c)));
        els.txCategory.value = list.includes(selected) ? selected : list[0];
    }

    function resetForm() {
        state.editingId = null;
        els.txForm.reset();
        els.txDate.value = isoDate(new Date());
        fillCategoryOptions();
        els.txError.textContent = '';
        els.formTitle.textContent = 'Nova movimentação';
        els.txSubmit.textContent = 'Salvar movimentação';
        els.txCancel.hidden = true;
    }

    function startEdit(id) {
        const t = state.tx.find((item) => item.id === id);
        if (!t) return;
        state.editingId = id;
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

    function onTxSubmit(event) {
        event.preventDefault();
        const description = els.txDesc.value.trim();
        const amount = Math.round(parseFloat(els.txAmount.value) * 100);
        const date = els.txDate.value;

        if (!description) { els.txError.textContent = 'Informe uma descrição.'; els.txDesc.focus(); return; }
        if (!Number.isFinite(amount) || amount <= 0) { els.txError.textContent = 'Informe um valor maior que zero.'; els.txAmount.focus(); return; }
        if (!date) { els.txError.textContent = 'Informe a data.'; els.txDate.focus(); return; }

        const data = { type: currentType(), description, amount, category: els.txCategory.value, date };
        const editing = state.editingId !== null;

        if (editing) {
            state.tx = state.tx.map((t) => (t.id === state.editingId ? { ...t, ...data } : t));
        } else {
            state.tx.push({ id: newId(), createdAt: Date.now(), ...data });
        }
        persist();

        // Se os filtros escondem a movimentação salva, limpa-os para ela aparecer.
        const saved = data;
        const hidden = !matches(saved, state.filters);
        if (hidden) state.filters = { month: '', category: '', type: '' };

        resetForm();
        render();
        setStatus(
            (editing ? 'Alterações salvas.' : 'Movimentação salva.') +
            (hidden ? ' Os filtros foram limpos para mostrá-la.' : '')
        );
    }

    function deleteTx(id) {
        const t = state.tx.find((item) => item.id === id);
        if (!t || !window.confirm(`Excluir "${t.description}" (${money(t.amount)})?`)) return;
        state.tx = state.tx.filter((item) => item.id !== id);
        if (state.editingId === id) resetForm();
        persist();
        render();
        setStatus('Movimentação excluída.');
    }

    function loadExamples() {
        const today = new Date();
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
        sample.forEach(([type, description, category, value, date], i) => {
            state.tx.push({ id: newId(), createdAt: Date.now() + i, type, description, category, amount: Math.round(value * 100), date });
        });
        persist();
        render();
        setStatus('Exemplos carregados. Você pode editar ou excluir qualquer um.');
    }

    //Exportar CSV
    //separador ; e BOM para o Excel em português abrir com acentos e colunas certas
    function exportCsv() {
        const list = visibleTx();
        if (!list.length) return;

        //texto que começa com = + - @ vira fórmula no Excel, então ganha um apóstrofo na frente
        const text = (value) => {
            let s = String(value);
            if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
            return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        };
        const number = (t) => (t.type === 'income' ? '' : '-') + (t.amount / 100).toFixed(2).replace('.', ',');

        const lines = [
            ['Data', 'Tipo', 'Categoria', 'Descrição', 'Valor (R$)'].join(';'),
            ...list.map((t) => [
                formatDate(t.date),
                t.type === 'income' ? 'Receita' : 'Despesa',
                text(t.category),
                text(t.description),
                number(t),
            ].join(';')),
        ];

        const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = h('a', { href: url, download: `broke-bank-${state.filters.month || 'todos'}.csv` });
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setStatus(`${list.length} ${list.length === 1 ? 'movimentação exportada' : 'movimentações exportadas'} para CSV.`);
    }

    //Filtros
    const matches = (t, f) =>
        (!f.month || t.date.startsWith(f.month)) &&
        (!f.category || t.category === f.category) &&
        (!f.type || t.type === f.type);

    function visibleTx() {
        return state.tx
            .filter((t) => matches(t, state.filters))
            .sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));
    }

    function renderFilterControls() {
        const all = [...new Set([...CATEGORIES.expense, ...CATEGORIES.income, ...state.tx.map((t) => t.category)])].sort((a, b) => a.localeCompare(b, 'pt-BR'));
        els.fCategory.replaceChildren(h('option', { value: '' }, 'Todas'), ...all.map((c) => h('option', { value: c }, c)));
        els.fCategory.value = state.filters.category;
        els.fMonth.value = state.filters.month;
        els.fType.value = state.filters.type;
    }

    //Renderização
    function render() {
        renderFilterControls();
        const list = visibleTx();
        renderSummary(list);
        renderChart();
        renderBreakdown(list);
        renderList(list);
    }

    function renderSummary(list) {
        const income = list.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
        const expense = list.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
        const balance = income - expense;
        const { month, category, type } = state.filters;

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

    //o gráfico ignora o filtro de mês (senão mostraria um mês só), mas respeita categoria e tipo
    function renderChart() {
        const rows = state.tx.filter((t) => matches(t, { ...state.filters, month: '' }));
        els.chartPanel.hidden = rows.length === 0;
        if (!rows.length) return;

        const totals = new Map();
        for (const t of rows) {
            const key = t.date.slice(0, 7);
            const m = totals.get(key) || { income: 0, expense: 0 };
            m[t.type] += t.amount;
            totals.set(key, m);
        }

        //todos os meses entre o primeiro e o último, inclusive os sem movimento; mostra os 12 mais recentes
        const keys = [...totals.keys()].sort();
        let [y, m] = keys[0].split('-').map(Number);
        const [lastY, lastM] = keys[keys.length - 1].split('-').map(Number);
        const months = [];
        while (y < lastY || (y === lastY && m <= lastM)) {
            months.push(`${y}-${pad(m)}`);
            if (++m > 12) { m = 1; y++; }
        }
        const shown = months.slice(-12);

        const get = (key) => totals.get(key) || { income: 0, expense: 0 };
        const top = Math.max(1, ...shown.map((key) => Math.max(get(key).income, get(key).expense)));
        const height = (cents) => (cents ? `height:max(3px, ${(cents / top) * 100}%)` : 'height:0');
        const short = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });

        const keepScroll = els.chart.scrollLeft;
        els.chart.replaceChildren(...shown.map((key) => {
            const { income, expense } = get(key);
            const balance = income - expense;
            const [yy, mm] = key.split('-');
            const name = new Date(Number(yy), Number(mm) - 1, 1)
                .toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
            const selected = state.filters.month === key;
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
                h('span', { class: 'col-month' }, `${name}/${yy.slice(2)}`),
                h('span', { class: `col-bal ${balance < 0 ? 'out' : 'in'}` }, (Math.abs(balance) < 100000 ? String(Math.round(balance / 100)) : short.format(balance / 100))));
        }));

        //na primeira vez mostra o mês mais recente (fim da barra de rolagem)
        els.chart.scrollLeft = state.chartFresh ? els.chart.scrollWidth : keepScroll;
        state.chartFresh = false;
    }

    function renderBreakdown(list) {
        const byCategory = new Map();
        let total = 0;
        for (const t of list) {
            if (t.type !== 'expense') continue;
            byCategory.set(t.category, (byCategory.get(t.category) || 0) + t.amount);
            total += t.amount;
        }
        els.breakdownPanel.hidden = total === 0;
        const rows = [...byCategory.entries()].sort((a, b) => b[1] - a[1]).map(([cat, cents]) =>
            h('li', {},
                h('div', { class: 'row' }, h('span', {}, cat), h('span', {}, `${money(cents)} (${Math.round((cents / total) * 100)}%)`)),
                h('div', { class: 'bar' }, h('span', { style: `width:${(cents / total) * 100}%` }))
            )
        );
        els.breakdown.replaceChildren(...rows);
    }

    function renderList(list) {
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
            const noData = state.tx.length === 0;
            els.emptyText.textContent = noData
                ? 'Você ainda não registrou nada. Use o formulário ao lado para adicionar sua primeira receita ou despesa.'
                : 'Nenhuma movimentação com esses filtros. Ajuste ou limpe os filtros para ver mais resultados.';
            els.seed.hidden = !noData;
        }
    }

    //Eventos
    els.authForm.addEventListener('submit', onAuthSubmit);
    els.authToggle.addEventListener('click', () => setAuthMode(state.authMode === 'login' ? 'register' : 'login'));
    els.logout.addEventListener('click', logout);

    els.txForm.addEventListener('submit', onTxSubmit);
    els.txForm.elements.type.forEach((radio) =>
        radio.addEventListener('change', () => fillCategoryOptions(els.txCategory.value)));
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
        render();
    };
    [els.fMonth, els.fCategory, els.fType].forEach((el) => el.addEventListener('input', onFilterChange));
    els.fClear.addEventListener('click', () => {
        state.filters = { month: '', category: '', type: '' };
        render();
    });
    els.seed.addEventListener('click', loadExamples);
    els.exportCsv.addEventListener('click', exportCsv);
    els.chart.addEventListener('click', (event) => {
        const col = event.target.closest('.col');
        if (!col) return;
        const month = col.dataset.month;
        state.filters.month = state.filters.month === month ? '' : month;
        render();
        els.chart.querySelector(`[data-month="${month}"]`).focus();
    });

    //Início
    const savedUser = store.read(KEYS.session, null);
    const knownUser = savedUser && store.read(KEYS.users, []).some((u) => u.username === savedUser);
    if (knownUser) startSession(savedUser);
    else showAuth();
})();
