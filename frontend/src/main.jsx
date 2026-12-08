import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { StoreProvider } from './services.jsx';
import { App } from './App.jsx';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/space-grotesk/600.css';
import './styles.css';
createRoot(document.getElementById('root')).render(<BrowserRouter><StoreProvider><App /></StoreProvider></BrowserRouter>);
if (import.meta.env.PROD && 'serviceWorker' in navigator)
    navigator.serviceWorker.register('/sw.js').catch(console.error);
