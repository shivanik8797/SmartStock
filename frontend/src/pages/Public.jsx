import { Field } from '../components.jsx';
import { useStore } from '../services.jsx';
import React, { Suspense, lazy, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
const Hero = lazy(() => import('../Scene3D.jsx').then(m => ({ default: m.Hero })));
export function Landing() {
    return <div className="landing">
    <div className="landing-nav"><strong>smartstock.</strong>
    <Link className="button" to="/login">Open workspace</Link>
    </div>
    <div className="hero">
    <div><small>THE RETAIL OPERATING SYSTEM</small>
    <h1>Your store.<br />Your control.<br /><em>Your growth.</em>
    </h1>
    <p>Inventory, billing and proactive stock reminders in one workspace.</p>
    <Link className="button" to="/login">Start your workspace →</Link>
    </div><Suspense fallback={<div>Loading visualization…</div>}><Hero /></Suspense>
    </div>
    <div className="grid three">{['Inventory intelligence', 'Universal billing', 'Smart Calendar', 'Multi-shop workspace', 'Business insights', 'Sales analytics'].map(x => <section className="card" key={x}>
        <h2>{x}</h2>
        <p>Manage your daily retail operations in one place.</p>
        </section>)}</div>
    </div>;
}
export function Auth() {
    const { setData } = useStore();
    const navigate = useNavigate();
    const [name, setName] = useState('');
    return <div className="auth">
    <section><small>SMARTSTOCK</small>
    <h1>Make retail simpler.</h1>
    <p>Local prototype workspace. No secure account is created.</p>
    </section>
    <form className="card" onSubmit={e => { e.preventDefault(); setData(d => ({ ...d, user: { name } })); navigate('/app/dashboard'); }}>
    <h2>Open your workspace</h2>
    <Field label="Your name" required value={name} onChange={e => setName(e.target.value)}/>
    <button>Continue locally</button>
    <Link to="/">Back to home</Link>
    </form>
    </div>;
}
