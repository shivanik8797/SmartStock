import * as echarts from 'echarts';
import { Card, Empty, Field, Page, Status, Table } from '../components.jsx';
import { alerts, id, money, status, today } from '../domain.js';
import { useStore } from '../services.jsx';
import { AlertTriangle, ArrowUpRight, CalendarDays, Package, Plus, ShoppingBag, Sparkles, Wallet } from 'lucide-react';
import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
function SalesChart({ days, totals }) {
    const ref = useRef(null);
    useEffect(() => {
        const chart = echarts.init(ref.current);
        chart.setOption({ tooltip: { trigger: 'axis' }, grid: { left: 55, right: 15, top: 15, bottom: 35 }, xAxis: { type: 'category', data: days.map(d => d.toLocaleDateString('en-IN', { weekday: 'short' })) }, yAxis: { type: 'value' }, series: [{ type: 'bar', data: totals, itemStyle: { color: '#10B981', borderRadius: [5, 5, 0, 0] } }] });
        const observer = new ResizeObserver(() => chart.resize());
        observer.observe(ref.current);
        return () => { observer.disconnect(); chart.dispose(); };
    }, [days, totals]);
    return <div ref={ref} className="chart" aria-label="Recorded sales chart"/>;
}
export function Dashboard() {
    const { products, sales, data } = useStore();
    const shop = data.shops.find(s => s.id === data.shop);
    const warnings = alerts(products);
    const revenue = sales.reduce((sum, s) => sum + s.total, 0);
    const profit = sales.reduce((sum, s) => sum + s.lines.reduce((n, l) => n + (l.price - l.cost) * l.qty, 0), 0);
    const metrics = [
        ['Recorded revenue', money(revenue), Wallet, 'All recorded sales', ''],
        ['Gross profit estimate', money(profit), ShoppingBag, 'Before expenses and tax', ''],
        ['Low / critical stock', warnings.filter(x => x.status !== 'Out of stock').length, AlertTriangle, 'Needs replenishment', 'warning'],
        ['Out of stock', products.filter(p => p.qty === 0).length, Package, 'Unavailable products', 'danger']
    ];
    const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; });
    const totals = days.map(d => sales.filter(s => new Date(s.date).toDateString() === d.toDateString()).reduce((n, s) => n + s.total, 0));
    const peak = Math.max(1, ...totals);
    const agenda = [...warnings, ...data.reminders.filter(r => r.shop === data.shop && r.date === today()), ...products.filter(p => p.expiry === today()).map(p => ({ id: 'expiry-' + p.id, title: 'Expiry: ' + p.name, status: 'Expiry' }))];
    return <div className="overview">
    <div className="overview-intro">
    <div>
    <div className="eyebrow">WORKSPACE / {shop?.type}</div>
    <h1>Business overview<span className="accent">.</span>
    </h1>
    <p>{shop?.name} · {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    </div>
    <div className="toolbar">
    <Link className="button secondary" to="/app/purchases"><Package /> Receive stock</Link>
    <Link className="button" to="/app/pos"><Plus /> New bill</Link>
    </div>
    </div>
    <div className="grid four">{metrics.map(([label, value, Icon, note, tone]) => <section className="card kpi" key={label}>
        <div className="kpi-top"><span>{label}</span><Icon />
        </div>
        <div className={'metric ' + tone}>{value}</div><small>{note}</small>
        </section>)}</div>
    <div className="dashboard-grid">
      <section className="card sales-panel">
    <div className="panel-heading">
    <div><small>01 / PERFORMANCE</small>
    <h2>Sales activity</h2>
    </div>
    <Link to="/app/analytics" aria-label="View analytics"><ArrowUpRight />
    </Link>
    </div>
    <div className="chart-caption">Last 7 days <strong>{money(totals.reduce((a, b) => a + b, 0))}</strong>
    </div>{totals.some(Boolean) ? <SalesChart days={days} totals={totals}/> : <div className="blank-chart"><ShoppingBag /><strong>No sales this week</strong>
        <p>Record a bill to see actual sales activity.</p>
        <Link to="/app/pos">Create a bill →</Link>
        </div>}</section>
      <section className="card agenda-panel">
    <div className="panel-heading">
    <div><small>02 / YOUR AGENDA</small>
    <h2>Smart Calendar</h2>
    </div><CalendarDays />
    </div>
    <div className="date-strip">{days.slice(2).map((d, i) => <div className={i === 4 ? 'current-day' : ''} key={i}><small>{d.toLocaleDateString('en', { weekday: 'short' })}</small><strong>{d.getDate()}</strong>
        </div>)}</div>{agenda.length ? agenda.slice(0, 4).map(r => <div className="line" key={r.id}><span>{r.title}<small>{r.detail}</small></span><Status value={r.status || 'Reminder'}/>
        </div>) : <div className="quiet-state">No reminders for today.</div>}<Link className="panel-link" to="/app/calendar">Open calendar <ArrowUpRight />
    </Link>
    </section>
      <section className="card">
    <div className="panel-heading">
    <div><small>03 / INVENTORY</small>
    <h2>Stock requiring attention</h2>
    </div>
    <Link to="/app/inventory"><ArrowUpRight />
    </Link>
    </div>{warnings.length ? warnings.slice(0, 6).map(r => <div className="line" key={r.id}><span>{r.title}<small>{r.detail}</small></span><Status value={r.status}/>
        </div>) : <div className="quiet-state">{products.length ? 'No stock shortages recorded.' : 'Add your first product to monitor inventory.'}</div>}<div className="health-strip">{['Healthy', 'Low stock', 'Critical', 'Out of stock'].map(s => <div key={s}><strong>{products.filter(p => status(p) === s).length}</strong><small>{s}</small>
        </div>)}</div>
    </section>
      <section className="card insight-panel">
    <div className="panel-heading">
    <div><small>04 / INTELLIGENCE</small>
    <h2>Business insights</h2>
    </div><Sparkles />
    </div>
    <p>{warnings.length ? `${warnings.length} products require stock attention.` : 'No current stock alerts.'}</p>
    <p>{sales.length ? 'Review estimates based on recorded sales.' : 'Record sales to unlock stock outlook estimates.'}</p>
    <Link className="panel-link" to="/app/ai">Explore insights <ArrowUpRight />
    </Link>
    </section>
    </div>
  </div>;
}
export function Calendar() {
    const { data, setData, products } = useStore();
    const [date, setDate] = useState(today());
    const [title, setTitle] = useState('');
    const [month, setMonth] = useState(new Date());
    const reminders = [...alerts(products), ...products.filter(p => p.expiry).map(p => ({ id: 'expiry-' + p.id, title: 'Expiry: ' + p.name, date: p.expiry, status: 'Expiry' })), ...data.reminders.filter(r => r.shop === data.shop)];
    const year = month.getFullYear(), m = month.getMonth();
    const days = new Date(year, m + 1, 0).getDate();
    return <Page title="Smart Calendar" subtitle="Automatic stock alerts and manual reminders.">
    <div className="grid two">
    <Card title={month.toLocaleDateString('en', { month: 'long', year: 'numeric' })}>
    <div className="toolbar">
    <button onClick={() => setMonth(new Date(year, m - 1, 1))}>Previous</button>
    <button onClick={() => setMonth(new Date(year, m + 1, 1))}>Next</button>
    </div>
    <div className="calendar">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => <small key={d}>{d}</small>)}{Array.from({ length: new Date(year, m, 1).getDay() }, (_, i) => <span key={'blank' + i}/>)}{Array.from({ length: days }, (_, i) => { const d = `${year}-${String(m + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`; return <button className={date === d ? 'selected' : ''} key={d} onClick={() => setDate(d)}>{i + 1}{reminders.some(r => r.date === d) && <b>•</b>}</button>; })}</div>
    </Card>
    <Card title={'Agenda · ' + date}>{reminders.filter(r => r.date === date).map(r => <div className="line" key={r.id}><span>{r.title}<small>{r.detail}</small></span><Status value={r.status || 'Reminder'}/>{r.shop && <button onClick={() => setData(d => ({ ...d, reminders: d.reminders.filter(x => x.id !== r.id) }))}>Done</button>}</div>)}{!reminders.some(r => r.date === date) && <Empty text="Nothing scheduled"/>}<form onSubmit={e => { e.preventDefault(); setData(d => ({ ...d, reminders: [...d.reminders, { id: id(), shop: d.shop, date, title }] })); setTitle(''); }}>
    <Field label="Reminder" required value={title} onChange={e => setTitle(e.target.value)}/>
    <Field label="Date" type="date" required value={date} onChange={e => setDate(e.target.value)}/>
    <button>Add reminder</button>
    </form>
    </Card>
    </div>
    </Page>;
}
export function Analytics() {
    const { sales, products } = useStore();
    return <Page title="Analytics" subtitle="Recorded sales and inventory valuation.">
    <div className="grid two">
    <Card title="Total sales">
    <div className="metric">{money(sales.reduce((a, s) => a + s.total, 0))}</div>
    </Card>
    <Card title="Stock at cost">
    <div className="metric">{money(products.reduce((a, p) => a + p.qty * p.cost, 0))}</div>
    </Card>
    </div>
    <Card title="Product performance"><Table headers={['Product', 'Units sold', 'Sales before tax']}>{products.map(p => {
            const lines = sales.flatMap(s => s.lines).filter(l => l.id === p.id);
            return <tr key={p.id}><td>{p.name}</td><td>{lines.reduce((a, l) => a + l.qty, 0)}</td><td>{money(lines.reduce((a, l) => a + l.qty * l.price, 0))}</td>
            </tr>;
        })}</Table>
    </Card>
    </Page>;
}
