//Armazenamento: usa localStorage.

export const KEYS = {
    users: 'brokebank.users',
    session: 'brokebank.session',
    tx: (user) => `brokebank.tx.${user}`,
};

export const store = {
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

    remove(key) {
        try {
            localStorage.removeItem(key);
        } catch {}
    },
};
