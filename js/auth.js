//Contas e sessão. Não mexe na tela: devolve { ok, ... } e quem chama decide o que mostrar.

import { KEYS, store } from './storage.js';

const fail = (error) => ({ ok: false, error });
const cleanName = (raw) => raw.trim().toLowerCase();

async function hashPassword(password, salt) {
    //sem crypto.subtle (página fora de https/localhost) cai para texto simples; é só um projeto de estudo
    if (!(globalThis.crypto && globalThis.crypto.subtle)) return `plain:${password}`;
    const data = new TextEncoder().encode(`${salt}:${password}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function register(rawUsername, password) {
    const username = cleanName(rawUsername);
    if (!username || !password) return fail('Preencha usuário e senha.');
    if (username.length < 3) return fail('Use pelo menos 3 caracteres no usuário.');
    if (password.length < 4) return fail('Use pelo menos 4 caracteres na senha.');

    const users = store.read(KEYS.users, []);
    if (users.some((u) => u.username === username)) {
        return fail('Esse usuário já existe. Escolha outro ou entre na sua conta.');
    }

    const salt = Math.random().toString(36).slice(2);
    users.push({ username, salt, hash: await hashPassword(password, salt) });
    if (!store.write(KEYS.users, users)) return fail('Não foi possível salvar a conta neste navegador.');
    return { ok: true, username };
}

export async function login(rawUsername, password) {
    const username = cleanName(rawUsername);
    if (!username || !password) return fail('Preencha usuário e senha.');

    const user = store.read(KEYS.users, []).find((u) => u.username === username);
    if (!user || user.hash !== (await hashPassword(password, user.salt))) {
        return fail('Usuário ou senha incorretos.');
    }
    return { ok: true, username };
}

//usuário que continua logado desde a última visita (ou null)
export function getSessionUser() {
    const saved = store.read(KEYS.session, null);
    const known = saved && store.read(KEYS.users, []).some((u) => u.username === saved);
    return known ? saved : null;
}

export const saveSession = (username) => store.write(KEYS.session, username);
export const clearSession = () => store.remove(KEYS.session);
