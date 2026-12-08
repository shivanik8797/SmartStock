import { Card, Empty, Field, Page, Status, Table } from '../components.jsx';
import { alerts, id, money, today } from '../domain.js';
import { download, useStore } from '../services.jsx';
import React, { useState } from 'react';
export function Records({ kind, title, description }) {
    const { data, setData } = useStore();
    const [name, setName] = useState('');
    const [amount, setAmount] = useState(0);
    const [note, setNote] = useState('');
    const records = data.records.filter(r => r.shop === data.shop && r.kind === kind);
    return <Page title={title} subtitle={description}>
    <Card title="Add record">
    <form className="form-grid" onSubmit={e => { e.preventDefault(); setData(d => ({ ...d, records: [{ id: id(), shop: d.shop, kind, name, amount, note, date: today() }, ...d.records] })); setName(''); setAmount(0); setNote(''); }}>
    <Field label="Name / reference" required value={name} onChange={e => setName(e.target.value)}/>
    <Field label="Amount (optional)" type="number" min="0" step=".01" value={amount} onChange={e => setAmount(Number(e.target.value))}/>
    <Field label="Notes" value={note} onChange={e => setNote(e.target.value)}/>
    <button>Save record</button>
    </form>
    </Card>{!records.length ? <Empty /> : <Table headers={['Date', 'Name', 'Amount', 'Notes', 'Action']}>{records.map(r => <tr key={r.id}><td>{r.date}</td><td>{r.name}</td><td>{money(r.amount)}</td><td>{r.note}</td><td>
            <button onClick={() => setData(d => ({ ...d, records: d.records.filter(x => x.id !== r.id) }))}>Remove</button></td>
            </tr>)}</Table>}</Page>;
}
export function Shops() {
    const { data, setData } = useStore();
    const [name, setName] = useState('');
    const [type, setType] = useState('Grocery');
    return <Page title="Shops" subtitle="Switch between independent local shop workspaces.">
    <Card title="Create shop">
    <form className="form-grid" onSubmit={e => { e.preventDefault(); const shop = { id: id(), name, type }; setData(d => ({ ...d, shops: [...d.shops, shop], shop: shop.id })); setName(''); }}>
    <Field label="Shop name" required value={name} onChange={e => setName(e.target.value)}/>
    <label>Shop type<select value={type} onChange={e => setType(e.target.value)}>{['Grocery', 'Clothing', 'Electronics', 'Pharmacy', 'Hardware', 'Cosmetics', 'Wholesale', 'General retail'].map(t => <option key={t}>{t}</option>)}</select>
    </label>
    <button>Create shop</button>
    </form>
    </Card>
    <div className="grid three">{data.shops.map(s => <Card key={s.id} title={s.name}>
        <p>{s.type}</p>
        <button onClick={() => setData(d => ({ ...d, shop: s.id }))}>{data.shop === s.id ? 'Active' : 'Switch'}</button>
        </Card>)}</div>
    </Page>;
}
export function Settings() {
    const { data, setData } = useStore();
    return <Page title="Settings" subtitle="Workspace preferences and local backup.">
    <Card title="Appearance"><select value={data.theme} onChange={e => setData(d => ({ ...d, theme: e.target.value }))}><option value="dark">Emerald dark</option><option value="light">Emerald light</option></select>
    </Card>
    <Card title="Local data">
    <p>Data is stored in this browser only. Export regularly. Do not enter sensitive customer information in this prototype.</p>
    <button onClick={() => download(data)}>Export JSON backup</button>
    </Card>
    </Page>;
}
export function Notifications() {
    const { products } = useStore();
    const items = alerts(products);
    return <Page title="Notifications" subtitle="Live in-app stock alerts. Replenishing stock clears resolved alerts.">
    <Card title="Stock alerts">{items.map(a => <div className="line" key={a.id}><span>{a.title}<small>{a.detail}</small></span><Status value={a.status}/>
        </div>)}{!items.length && <Empty text="All caught up"/>}</Card>
    </Page>;
}
