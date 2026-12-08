import { alerts } from './domain.js';
import { useStore } from './services.jsx';
import { Bell, Boxes, LogOut, Menu, Moon, Sun, Sparkles, X, LayoutDashboard, Package, ShoppingCart, CalendarDays, ChartNoAxesCombined, Users, Settings as SettingsIcon, Receipt, Truck, Wallet, Store } from 'lucide-react';
import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
export function Page({ title, subtitle, action, children }) {
    return <>
    <div className="page-heading">
    <div><small>SMARTSTOCK / WORKSPACE</small>
    <h1>{title}</h1>
    <p>{subtitle}</p>
    </div>{action}</div>{children}</>;
}
export function Card({ title, children }) {
    return <section className="card">
    <h3>{title}</h3>{children}</section>;
}
export function Empty({ text = 'No records yet. Add your first entry.' }) { return <div className="empty">{text}</div>; }
export function Field({ label, ...props }) {
    return <label>{label}<input {...props}/>
    </label>;
}
export function Status({ value }) { return <span className={'status ' + value.toLowerCase().replaceAll(' ', '-')}>{value}</span>; }
export function Table({ headers, children }) {
    return <div className="table-wrap">
    <table>
    <thead>
    <tr>{headers.map(h => <th key={h}>{h}</th>)}</tr>
    </thead>
    <tbody>{children}</tbody>
    </table>
    </div>;
}
export const links = [['dashboard', 'Overview'], ['inventory', 'Inventory'], ['products', 'Products'], ['pos', 'New bill / POS'], ['billing', 'Invoices'], ['purchases', 'Purchases'], ['suppliers', 'Suppliers'], ['customers', 'Customers'], ['khata', 'Khata'], ['returns', 'Returns'], ['expenses', 'Expenses'], ['calendar', 'Smart Calendar'], ['notifications', 'Notifications'], ['analytics', 'Analytics'], ['ai', 'AI insights'], ['shops', 'Shops'], ['settings', 'Settings']];
export function Layout() {
    const { data, setData, products, error } = useStore();
    const [collapsed, setCollapsed] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    const [copilot, setCopilot] = useState(false);
    const navigate = useNavigate();
    return <div className={'shell ' + (collapsed ? 'collapsed' : '') + (mobileOpen ? ' mobile-open' : '')}>
    <aside>
    <div className="brand"><Boxes /> <span>smartstock.</span>
    </div>
    <nav>{links.map(([path, label]) => <NavLink key={path} to={'/app/' + path} title={label} onClick={() => setMobileOpen(false)}>{React.createElement(({ dashboard: LayoutDashboard, inventory: Package, products: Package, pos: ShoppingCart, billing: Receipt, purchases: Truck, suppliers: Users, customers: Users, khata: Wallet, returns: Receipt, expenses: Wallet, calendar: CalendarDays, notifications: Bell, analytics: ChartNoAxesCombined, ai: Sparkles, shops: Store, settings: SettingsIcon })[path], { className: "nav-icon", size: 18 })}<span>{label}</span>
        </NavLink>)}</nav>
    </aside>
    <main>
    <header>
    <button className="icon" aria-label="Toggle menu" onClick={() => {
            if (window.innerWidth < 768)
                setMobileOpen(!mobileOpen);
            else
                setCollapsed(!collapsed);
        }}><Menu />
    </button><select aria-label="Active shop" value={data.shop} onChange={e => setData(d => ({ ...d, shop: e.target.value }))}>{data.shops.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
    <div className="spacer"/>
    <button className="icon" aria-label="Notifications" onClick={() => navigate('/app/notifications')}><Bell /> {alerts(products).length}</button>
    <button className="icon" aria-label="Toggle theme" onClick={() => setData(d => ({ ...d, theme: d.theme === 'dark' ? 'light' : 'dark' }))}>{data.theme === 'dark' ? <Sun /> : <Moon />}</button>
    <button className="icon" aria-label="Sign out" onClick={() => setData(d => ({ ...d, user: null }))}><LogOut />
    </button>
    </header>
    <div className="content">{error && <p role="alert">{error}</p>}<p className="local-note">Local preview · Not connected to a secure backend</p><Outlet />
    </div>
    </main>
    <div className="mobile-nav">{[["dashboard", "Home"], ["inventory", "Stock"], ["pos", "POS"], ["calendar", "Calendar"]].map(([path, label]) => <NavLink key={path} to={"/app/" + path}>{label}</NavLink>)}<button onClick={() => setMobileOpen(!mobileOpen)}>More</button>
    </div>
    <button className="copilot-toggle" onClick={() => setCopilot(!copilot)}><Sparkles /> Insights</button>{copilot && <section className="card copilot">
        <div className="line">
        <h3>Stock copilot</h3>
        <button className="icon" onClick={() => setCopilot(false)} aria-label="Close"><X />
        </button>
        </div>
        <p>{alerts(products).length} active stock alerts.</p>{alerts(products).slice(0, 5).map(a => <p key={a.id}>{a.title} · {a.detail}</p>)}<button onClick={() => { setCopilot(false); navigate("/app/ai"); }}>Open intelligence workspace</button>
        </section>}</div>;
}
