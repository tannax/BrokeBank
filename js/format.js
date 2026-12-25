//Formatação de dinheiro e datas. Valores em dinheiro são guardados em centavos (inteiros)
//para evitar erros de ponto flutuante.

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const compact = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });

export const money = (cents) => brl.format(cents / 100);

//versão curta para espaços apertados: -298, 2,7 mil
export const shortMoney = (cents) =>
    Math.abs(cents) < 100000 ? String(Math.round(cents / 100)) : compact.format(cents / 100);

export const pad = (n) => String(n).padStart(2, '0');

export const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const formatDate = (iso) => iso.split('-').reverse().join('/');

//'2026-11' -> 'novembro de 2026'
export const monthLabel = (ym) => {
    const [y, m] = ym.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
};

//'2026-11' -> 'nov/26'
export const monthShort = (ym) => {
    const [y, m] = ym.split('-');
    const name = new Date(Number(y), Number(m) - 1, 1)
        .toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
    return `${name}/${y.slice(2)}`;
};

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
