import { Card, Empty, Page, Table } from '../components.jsx';
import { useStore } from '../services.jsx';
import React from 'react';
export function Insights() {
    const { products, sales } = useStore();
    const cutoff = Date.now() - 14 * 86400000;
    const recent = sales.filter(s => Date.parse(s.date) >= cutoff);
    const rows = products.map(p => { const sold = recent.reduce((a, s) => a + s.lines.filter(l => l.id === p.id).reduce((n, l) => n + l.qty, 0), 0); const rate = sold / 14; return { ...p, rate, days: rate ? p.qty / rate : null }; });
    return <Page title="Business intelligence" subtitle="Transparent rule-based estimates, not a trained AI model.">
    <Card title="14-day stock outlook">{!rows.length ? <Empty /> : <Table headers={['Product', 'Stock', 'Units/day', 'Estimated days', 'Suggested order']}>{rows.map(p => <tr key={p.id}><td>{p.name}</td><td>{p.qty}</td><td>{p.rate.toFixed(2)}</td><td>{p.days === null || recent.length < 7 ? 'Insufficient history' : p.days.toFixed(1)}</td><td>{recent.length < 7 ? Math.max(0, p.min - p.qty) : Math.max(0, Math.ceil(p.rate * 7 + p.min - p.qty))}</td>
            </tr>)}</Table>}<p>Assumes a seven-day replenishment horizon and recorded sales only. Verify before ordering.</p>
    </Card>
    </Page>;
}
