import { Layout } from './components.jsx';
import { Insights } from './pages/Assistant.jsx';
import { Notifications, Records, Settings, Shops } from './pages/Business.jsx';
import { Analytics, Calendar, Dashboard } from './pages/Dashboard.jsx';
import { Inventory, Purchases } from './pages/Inventory.jsx';
import { Billing, POS } from './pages/POS.jsx';
import { Auth, Landing } from './pages/Public.jsx';
import { useStore } from './services.jsx';
import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
const pages = { dashboard: Dashboard, inventory: Inventory, products: Inventory, pos: POS, billing: Billing, calendar: Calendar, shops: Shops, settings: Settings, notifications: Notifications, ai: Insights, analytics: Analytics, purchases: Purchases, suppliers: () => <Records kind="suppliers" title="Suppliers" description="Local supplier directory."/>, customers: () => <Records kind="customers" title="Customers" description="Local customer directory."/>, khata: () => <Records kind="khata" title="Khata" description="Manual credit ledger notes; not linked to POS payments."/>, expenses: () => <Records kind="expenses" title="Expenses" description="Record business expenses."/>, returns: () => <Records kind="returns" title="Returns" description="Record return notes; adjust inventory separately."/> };
export function App() { const { data } = useStore(); return <Routes><Route path="/" element={<Landing />}/><Route path="/login" element={<Auth />}/><Route path="/app" element={data.user ? <Layout /> : <Navigate to="/login" replace/>}><Route index element={<Navigate to="dashboard" replace/>}/>{Object.entries(pages).map(([path, Component]) => <Route key={path} path={path} element={(data.shops.length || path === 'shops' ? <Component key={data.shop}/> : <Navigate to="/app/shops" replace/>)}/>)}</Route><Route path="*" element={<Navigate to="/" replace/>}/></Routes>; }
