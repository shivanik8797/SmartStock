import { Card, Empty, Page, Table } from '../components.jsx';
import { money, sell, total } from '../domain.js';
import { useStore } from '../services.jsx';
import React, { useState } from 'react';
export function POS() {
    const { data, setData, products } = useStore();
    const [cart, setCart] = useState({});
    const [query, setQuery] = useState('');
    const [payment, setPayment] = useState('Cash');
    const [message, setMessage] = useState('');
    const lines = products.filter(p => cart[p.id] > 0).map(p => ({ ...p, qty: cart[p.id] }));
    return <Page title="Universal POS" subtitle="Create a sale and update inventory automatically.">
    <div className="grid two">
    <Card title="Select products">
    <input placeholder="Search or scan barcode" value={query} onChange={e => setQuery(e.target.value)}/>{products.filter(p => (p.name + ' ' + p.sku).toLowerCase().includes(query.toLowerCase())).map(p => <div className="line" key={p.id}><span>{p.name}<small>{p.qty} available · {money(p.price)}</small></span>
        <button disabled={(cart[p.id] || 0) >= p.qty} onClick={() => setCart(c => ({ ...c, [p.id]: (c[p.id] || 0) + 1 }))}>Add</button>
        </div>)}</Card>
    <Card title="Current bill">{!lines.length && <Empty text="Cart is empty"/>}{lines.map(l => <div className="line" key={l.id}><span>{l.name}</span>
        <input aria-label={'Quantity ' + l.name} type="number" min="0" max={products.find(p => p.id === l.id).qty} value={l.qty} onChange={e => setCart(c => ({ ...c, [l.id]: Number(e.target.value) }))}/><span>{money(l.qty * l.price)}</span>
        </div>)}<h2>{money(total(lines))}</h2>
    <label>Payment method<select value={payment} onChange={e => setPayment(e.target.value)}>{['Cash', 'UPI', 'Card', 'Credit'].map(p => <option key={p}>{p}</option>)}</select>
    </label>
    <button disabled={!lines.length} onClick={() => {
            try {
                setData(sell(data, lines, data.shop, payment));
                setCart({});
                setMessage('Sale saved. Inventory updated.');
            }
            catch (e) {
                setMessage(e.message);
            }
        }}>Complete sale</button>
    <p role="status">{message}</p>
    </Card>
    </div>
    </Page>;
}
export function Billing() {
    const { sales, data } = useStore();
    const [selected, setSelected] = useState(null);
    return <Page title="Invoices" subtitle="View completed sales and print receipts.">{!sales.length ? <Empty /> : <Table headers={['Date', 'Reference', 'Payment', 'Total', 'Action']}>{sales.map(s => <tr key={s.id}><td>{new Date(s.date).toLocaleString()}</td><td>{s.id.slice(0, 8)}</td><td>{s.payment}</td><td>{money(s.total)}</td><td>
            <button onClick={() => setSelected(s)}>View</button></td>
            </tr>)}</Table>}{selected && <div className="print-area">
        <Card title={data.shops.find(s => s.id === selected.shop)?.name || 'SmartStock'}>
        <p>Receipt {selected.id}</p><Table headers={['Product', 'Qty', 'Unit price', 'Tax %']}>{selected.lines.map(l => <tr key={l.id}><td>{l.name}</td><td>{l.qty}</td><td>{money(l.price)}</td><td>{l.tax}</td>
            </tr>)}</Table>
        <h2>Total {money(selected.total)}</h2>
        <button onClick={() => window.print()}>Print / Save PDF</button>
        </Card>
        </div>}</Page>;
}
