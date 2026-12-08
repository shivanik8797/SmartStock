export const id = () => crypto.randomUUID();
export const today = () => new Date().toLocaleDateString('en-CA');
export const money = n => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(n || 0);
export const status = p => p.qty === 0 ? 'Out of stock' : p.qty <= Math.min(5, p.min) ? 'Critical' : p.qty <= p.min ? 'Low stock' : 'Healthy';
export const total = lines => lines.reduce((sum, l) => sum + l.price * l.qty * (1 + (l.tax || 0) / 100), 0);
export function sell(data, lines, shop, payment) {
    if (!lines.length)
        throw Error('Add at least one product');
    const counts = new Map();
    for (const l of lines) {
        if (!Number.isInteger(l.qty) || l.qty <= 0)
            throw Error('Invalid quantity');
        counts.set(l.id, (counts.get(l.id) || 0) + l.qty);
    }
    for (const [key, qty] of counts) {
        const p = data.products.find(p => p.id === key && p.shop === shop);
        if (!p || p.qty < qty)
            throw Error('Insufficient stock');
    }
    const priced = lines.map(l => ({ ...data.products.find(p => p.id === l.id), qty: l.qty }));
    const sale = { id: id(), shop, date: new Date().toISOString(), lines: priced, total: total(priced), payment };
    return { ...data, products: data.products.map(p => p.shop === shop && counts.has(p.id) ? { ...p, qty: p.qty - counts.get(p.id) } : p), sales: [sale, ...data.sales] };
}
export function alerts(products) {
    return products.filter(p => status(p) !== 'Healthy').map(p => ({ id: p.id, title: `Restock ${p.name}`, detail: `${p.qty} remaining`, status: status(p), date: today() }));
}
