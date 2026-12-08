import React, { createContext, useContext, useEffect, useState } from 'react';
const Context = createContext(null);
export function StoreProvider({ children }) {
    const [data, setData] = useState(load);
    const [error, setError] = useState('');
    useEffect(() => {
        try {
            save(data);
        }
        catch {
            setError('Local storage is full or unavailable. Export your data.');
        }
        document.documentElement.dataset.theme = data.theme;
    }, [data]);
    const products = data.products.filter(p => p.shop === data.shop);
    const sales = data.sales.filter(p => p.shop === data.shop);
    return <Context.Provider value={{ data, setData, products, sales, error }}>{children}</Context.Provider>;
}
export const useStore = () => useContext(Context);
const KEY = 'smartstock.local.v1';
export const initial = { user: null, theme: 'dark', shop: '', shops: [], products: [], sales: [], records: [], reminders: [] };
export function load() {
    try {
        return JSON.parse(localStorage.getItem(KEY)) || initial;
    }
    catch {
        return initial;
    }
}
export function save(data) { localStorage.setItem(KEY, JSON.stringify(data)); }
export function download(data, name = 'smartstock-backup.json') { const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url); }
// Integration boundary: use only after a compatible backend is configured.
export async function api(path, options = {}) {
    const base = import.meta.env.VITE_API_URL;
    if (!base)
        throw new Error('Backend URL is not configured');
    const response = await fetch(base.replace(/\/$/, '') + path, { ...options, credentials: 'include', headers: { 'Content-Type': 'application/json', ...options.headers } });
    if (!response.ok)
        throw new Error(`API request failed: ${response.status}`);
    return response.status === 204 ? null : response.json();
}
