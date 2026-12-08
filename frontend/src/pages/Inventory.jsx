import { Card, Empty, Field, Page, Status, Table } from '../components.jsx';
import { id, money, status, today } from '../domain.js';
import { useStore } from '../services.jsx';
import React, { useState } from 'react';
const blank = { name: '', sku: '', qty: 0, min: 10, price: 0, cost: 0, tax: 0, expiry: '', category: '', unit: '', batch: '', variant: '', serial: '', warranty: '' };
export function Inventory() {
    const { data, setData, products } = useStore();
    const [form, setForm] = useState(blank);
    const [edit, setEdit] = useState(null);
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState('All');
    const [grid, setGrid] = useState(false);
    const list = products.filter(p => (p.name + ' ' + p.sku).toLowerCase().includes(search.toLowerCase()) && (filter === 'All' || status(p) === filter));
    function submit(e) { e.preventDefault(); const item = { ...form, id: edit || id(), shop: data.shop }; setData(d => ({ ...d, products: edit ? d.products.map(p => p.id === edit ? item : p) : [...d.products, item] })); setForm(blank); setEdit(null); }
    return <Page title="Inventory" subtitle="Track quantities, prices and stock health.">
    <Card title={edit ? 'Edit product' : 'Add product'}>
    <form className="form-grid" onSubmit={submit}>{Object.keys(blank).map(k => <Field key={k} label={k} required={k === 'name'} type={typeof blank[k] === 'number' ? 'number' : k === 'expiry' ? 'date' : 'text'} min="0" step={['qty', 'min'].includes(k) ? 1 : 'any'} value={form[k]} onChange={e => setForm(f => ({ ...f, [k]: typeof blank[k] === 'number' ? Number(e.target.value) : e.target.value }))}/>)}<button>Save product</button>{edit && <button type="button" onClick={() => { setEdit(null); setForm(blank); }}>Cancel</button>}</form>
    </Card>
    <div className="toolbar">
    <input placeholder="Search name or barcode" value={search} onChange={e => setSearch(e.target.value)}/><select value={filter} onChange={e => setFilter(e.target.value)}>{['All', 'Healthy', 'Low stock', 'Critical', 'Out of stock'].map(s => <option key={s}>{s}</option>)}</select>
    <button onClick={() => setGrid(!grid)}>{grid ? 'Table' : 'Grid'} view</button>
    </div>{!list.length ? <Empty /> : grid ? <div className="grid three">{list.map(p => <Card key={p.id} title={p.name}><Status value={status(p)}/>
            <p>{p.qty} units · {money(p.price)}</p>
            <button onClick={() => { setForm({ ...blank, ...p }); setEdit(p.id); }}>Edit</button>
            </Card>)}</div> : <Table headers={['Product', 'SKU', 'Quantity', 'Price', 'Status', 'Actions']}>{list.map(p => <tr key={p.id}><td>{p.name}</td><td>{p.sku}</td><td>{p.qty}</td><td>{money(p.price)}</td><td><Status value={status(p)}/></td><td>
            <button onClick={() => { setForm({ ...blank, ...p }); setEdit(p.id); }}>Edit</button> <button onClick={() => {
                    if (confirm('Delete product?'))
                        setData(d => ({ ...d, products: d.products.filter(x => x.id !== p.id) }));
                }}>Delete</button></td>
            </tr>)}</Table>}</Page>;
}
export function Purchases() {
    const { data, setData, products } = useStore();
    const [product, setProduct] = useState('');
    const [qty, setQty] = useState(1);
    const [supplier, setSupplier] = useState('');
    return <Page title="Purchases" subtitle="Receive stock and record supplier deliveries.">
    <Card title="Receive stock">
    <form className="form-grid" onSubmit={e => {
            e.preventDefault();
            const p = products.find(x => x.id === product);
            if (!p || !Number.isInteger(qty) || qty < 1)
                return;
            setData(d => ({ ...d, products: d.products.map(x => x.id === p.id ? { ...x, qty: x.qty + qty } : x), records: [{ id: id(), shop: d.shop, kind: 'purchase', name: p.name, qty, supplier, date: today() }, ...d.records] }));
            setQty(1);
        }}>
    <label>Product<select required value={product} onChange={e => setProduct(e.target.value)}><option value="">Select product</option>{products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
    </label>
    <Field label="Quantity" type="number" min="1" step="1" required value={qty} onChange={e => setQty(Number(e.target.value))}/>
    <Field label="Supplier" value={supplier} onChange={e => setSupplier(e.target.value)}/>
    <button>Receive stock</button>
    </form>
    </Card><Table headers={['Date', 'Product', 'Quantity', 'Supplier']}>{data.records.filter(r => r.kind === 'purchase' && r.shop === data.shop).map(r => <tr key={r.id}><td>{r.date}</td><td>{r.name}</td><td>{r.qty}</td><td>{r.supplier}</td>
        </tr>)}</Table>
    </Page>;
}
