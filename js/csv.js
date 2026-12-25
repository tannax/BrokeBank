//Exportação para CSV: separador ; e vírgula nos valores, o formato que o Excel em português abre direto.

import { formatDate } from './format.js';

//texto que começa com = + - @ vira fórmula no Excel, então ganha um apóstrofo na frente
function text(value) {
    let s = String(value);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

//despesas saem negativas, para dar para somar na planilha
const number = (t) => (t.type === 'income' ? '' : '-') + (t.amount / 100).toFixed(2).replace('.', ',');

export function toCsv(list) {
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
    return lines.join('\r\n');
}

export const csvFilename = (month) => `broke-bank-${month || 'todos'}.csv`;
