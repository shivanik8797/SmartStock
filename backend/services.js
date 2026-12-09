import { fail } from './auth.js';

export async function moveStock(tx, shopId, productId, delta, reason, reference) {
    const result = await tx.product.updateMany({ where: { id: productId, shopId, active: true, ...(delta < 0 ? { quantity: { gte: -delta } } : {}) }, data: { quantity: { increment: delta } } });
    if (result.count !== 1) throw fail(409, 'Product unavailable or insufficient stock');
    return tx.movement.create({ data: { shopId, productId, delta, reason, reference } });
}
export function lineTotal(price, quantity, taxBps) {
    const subtotal = price * quantity;
    return subtotal + Math.round(subtotal * taxBps / 10000);
}
export async function checkout(db, shopId, input) {
    const existing = await db.sale.findUnique({ where: { shopId_requestId: { shopId, requestId: input.requestId } } });
    if (existing) return existing;
    try {
        return await db.$transaction(async tx => {
            if (input.customerId && !await tx.record.findFirst({ where: { id: input.customerId, shopId, kind: 'customer' } })) throw fail(400, 'Invalid customer');
            const lines = [];
            let total = 0, cost = 0;
            for (const item of [...input.items].sort((a,b) => a.productId.localeCompare(b.productId))) {
                const product = await tx.product.findFirst({ where: { id: item.productId, shopId, active: true } });
                if (!product) throw fail(404, 'Product not found');
                await moveStock(tx, shopId, product.id, -item.quantity, 'sale', input.requestId);
                const amount = lineTotal(product.price, item.quantity, product.taxBps);
                total += amount;
                cost += product.cost * item.quantity;
                lines.push({ productId: product.id, name: product.name, quantity: item.quantity, price: product.price, taxBps: product.taxBps, amount });
            }
            if (total > 2147483647 || cost > 2147483647 || input.paid > total) throw fail(400, 'Invalid transaction amount');
            if (input.paid < total && !input.customerId) throw fail(400, 'Credit requires a customer');
            return tx.sale.create({ data: { shopId, requestId: input.requestId, lines, total, cost, paid: input.paid, method: input.method, customerId: input.customerId } });
        });
    } catch (error) {
        if (error.code === 'P2002') {
            const sale = await db.sale.findUnique({ where: { shopId_requestId: { shopId, requestId: input.requestId } } });
            if (sale) return sale;
        }
        throw error;
    }
}
export function stockAlerts(products, now = new Date()) {
    return products.flatMap(p => {
        const alerts = [];
        if (p.quantity <= p.reorder) alerts.push({ id: `${p.id}:stock`, productId: p.id, name: p.name, type: p.quantity === 0 ? 'out-of-stock' : 'low-stock' });
        if (p.expiry && new Date(p.expiry).getTime() <= now.getTime() + 7 * 86400000) alerts.push({ id: `${p.id}:expiry`, productId: p.id, name: p.name, type: new Date(p.expiry) < now ? 'expired' : 'expiring' });
        return alerts;
    });
}
