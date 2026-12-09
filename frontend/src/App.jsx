
import React from "react";

import {
    Navigate,
    NavLink,
    Route,
    Routes
} from "react-router-dom";

import {
    Layout,
    Page,
    Card
} from "./components.jsx";

import {
    Auth,
    Landing
} from "./pages/Public.jsx";

import {
    Inventory,
    Purchases
} from "./pages/Inventory.jsx";

import {
    Products
} from "./pages/Products.jsx";

import {
    POS,
    Billing
} from "./pages/POS.jsx";

import {
    Shops,
    Records,
    Settings
} from "./pages/Business.jsx";

import {
    Dashboard,
    Analytics
} from "./pages/Dashboard.jsx";

import {
    Calendar
} from "./pages/Calendar.jsx";

import {
    Insights
} from "./pages/Assistant.jsx";

import {
    Khata,
    Transactions
} from "./pages/Ledger.jsx";

import {
    Notifications,
    NotificationProvider
} from "./pages/Notifications.jsx";

import {
    Returns
} from "./pages/Returns.jsx";

import {
    useStore
} from "./services.jsx";

// =============================================
// SESSION LOADING SCREEN
// =============================================

function SessionLoading() {
    return (
        <div
            className="auth"
            role="status"
            aria-live="polite"
        >
            <section>

                <small>SMARTSTOCK</small>

                <h1>Opening your workspace.</h1>

                <p>
                    Verifying your account and
                    restoring your session...
                </p>

            </section>
        </div>
    );
}

// =============================================
// PUBLIC AUTHENTICATION ROUTE
// =============================================

function AuthRoute() {

    const { data, session } = useStore();

    if (session === "checking") {
        return <SessionLoading />;
    }

    if (
        session === "authenticated" &&
        data.user
    ) {

        const validShop = data.shops.some(
            shop => shop.id === data.shop
        );

        return (
            <Navigate
                to={
                    validShop
                        ? "/app/dashboard"
                        : "/app/shops"
                }
                replace
            />
        );
    }

    return <Auth />;
}

// =============================================
// PROTECTED APPLICATION LAYOUT
// =============================================

function ProtectedLayout() {

    const { data, session } = useStore();

    if (session === "checking") {
        return <SessionLoading />;
    }

    if (
        session !== "authenticated" ||
        !data.user
    ) {
        return (
            <Navigate
                to="/login"
                replace
            />
        );
    }

    const notificationScope =
        `${data.user.id}:${data.shop || "no-shop"}`;

    return (
        <NotificationProvider
            key={notificationScope}
        >
            <Layout />
        </NotificationProvider>
    );
}

// =============================================
// CUSTOMER DIRECTORY
// =============================================

function CustomersPage() {

    return (
        <Records
            kind="customers"
            title="Customers"
            description="Manage customer information and business contacts."
        />
    );
}

// =============================================
// SUPPLIER DIRECTORY
// =============================================

function SuppliersPage() {

    return (
        <Records
            kind="suppliers"
            title="Suppliers"
            description="Manage your suppliers and business contacts."
        />
    );
}

// =============================================
// EXPENSE MANAGEMENT
// =============================================

function ExpensesPage() {

    return (
        <Records
            kind="expenses"
            title="Expenses"
            description="Record and monitor your business expenses."
        />
    );
}

// =============================================
// LEDGER NAVIGATION
// =============================================

function LedgerNavigation() {

    return (
        <div
            className="toolbar"
            aria-label="Ledger navigation"
        >

            <NavLink
                to="/app/khata"
                className={({ isActive }) =>
                    isActive
                        ? "button active"
                        : "button"
                }
            >
                Customer Khata
            </NavLink>

            <NavLink
                to="/app/transactions"
                className={({ isActive }) =>
                    isActive
                        ? "button active"
                        : "button"
                }
            >
                Transaction history
            </NavLink>

        </div>
    );
}

// =============================================
// KHATA WORKSPACE
// =============================================

function KhataPage() {

    return (
        <>
            <LedgerNavigation />

            <Khata />
        </>
    );
}

// =============================================
// TRANSACTION HISTORY WORKSPACE
// =============================================

function TransactionsPage() {

    return (
        <>
            <LedgerNavigation />

            <Transactions />
        </>
    );
}

// =============================================
// APPLICATION PAGE REGISTRY
// =============================================

const pages = {

    dashboard: {
        component: Dashboard,
        title: "Overview"
    },

    inventory: {
        component: Inventory,
        title: "Inventory"
    },

    products: {
        component: Products,
        title: "Products"
    },

    pos: {
        component: POS,
        title: "Universal POS"
    },

    billing: {
        component: Billing,
        title: "Invoices"
    },

    purchases: {
        component: Purchases,
        title: "Purchases"
    },

    customers: {
        component: CustomersPage,
        title: "Customers"
    },

    suppliers: {
        component: SuppliersPage,
        title: "Suppliers"
    },

    khata: {
        component: KhataPage,
        title: "Khata"
    },

    transactions: {
        component: TransactionsPage,
        title: "Transactions"
    },

    expenses: {
        component: ExpensesPage,
        title: "Expenses"
    },

    // RETURNS AND REFUNDS INTEGRATION

    returns: {
        component: Returns,
        title: "Returns & Refunds"
    },

    analytics: {
        component: Analytics,
        title: "Analytics"
    },

    calendar: {
        component: Calendar,
        title: "Smart Calendar"
    },

    notifications: {
        component: Notifications,
        title: "Notifications"
    },

    ai: {
        component: Insights,
        title: "AI Insights"
    },

    shops: {
        component: Shops,
        title: "Shops"
    },

    settings: {
        component: Settings,
        title: "Settings"
    }
};

// =============================================
// BACKEND-INTEGRATED MODULES
// =============================================

const integratedPages = new Set([

    "shops",

    "inventory",

    "products",

    "purchases",

    "pos",

    "billing",

    "customers",

    "suppliers",

    "expenses",

    "settings",

    "khata",

    "transactions",

    "dashboard",

    "analytics",

    "calendar",

    "notifications",

    // AI Intelligence Engine

    "ai",

    // Returns and Refunds System

    "returns"
]);

// =============================================
// PENDING MODULE INFORMATION
// =============================================

// Reserved for future modules.

const pendingMessages = {};

// =============================================
// PENDING MODULE COMPONENT
// =============================================

function ModulePreview({
    path,
    title
}) {

    return (
        <Page
            title={title}
            subtitle="SmartStock workspace"
        >

            <Card title="Integration pending">

                <p>
                    {
                        pendingMessages[path] ||
                        "This module is awaiting backend integration."
                    }
                </p>

                <p className="local-note">
                    No simulated or fabricated
                    business records are displayed.
                </p>

                <div className="toolbar">

                    <NavLink
                        className="button"
                        to="/app/dashboard"
                    >
                        Open dashboard
                    </NavLink>

                    <NavLink
                        className="button"
                        to="/app/inventory"
                    >
                        Open inventory
                    </NavLink>

                    <NavLink
                        className="button"
                        to="/app/products"
                    >
                        Open products
                    </NavLink>

                    <NavLink
                        className="button"
                        to="/app/pos"
                    >
                        Open POS
                    </NavLink>

                    <NavLink
                        className="button"
                        to="/app/calendar"
                    >
                        Open Smart Calendar
                    </NavLink>

                    <NavLink
                        className="button"
                        to="/app/notifications"
                    >
                        Open notifications
                    </NavLink>

                </div>

            </Card>

        </Page>
    );
}

// =============================================
// SHOP-SPECIFIC ROUTE PROTECTION
// =============================================

function WorkspaceRoute({ path }) {

    const { data, session } = useStore();

    const page = pages[path];

    if (session === "checking") {
        return <SessionLoading />;
    }

    if (
        session !== "authenticated" ||
        !data.user
    ) {

        return (
            <Navigate
                to="/login"
                replace
            />
        );
    }

    if (!page) {

        return (
            <Navigate
                to="/app/dashboard"
                replace
            />
        );
    }

    const requiresShop =
        path !== "shops" &&
        path !== "settings";

    const validShop = data.shops.some(
        shop => shop.id === data.shop
    );

    if (requiresShop && !validShop) {

        return (
            <Navigate
                to="/app/shops"
                replace
            />
        );
    }

    const Component = page.component;

    const workspaceKey =
        `${data.user.id}:${data.shop}:${path}`;

    if (!integratedPages.has(path)) {

        return (
            <ModulePreview
                key={workspaceKey}
                path={path}
                title={page.title}
            />
        );
    }

    return (
        <Component
            key={workspaceKey}
        />
    );
}

// =============================================
// DEFAULT WORKSPACE ROUTE
// =============================================

function WorkspaceIndex() {

    const { data } = useStore();

    const validShop = data.shops.some(
        shop => shop.id === data.shop
    );

    return (
        <Navigate
            to={
                validShop
                    ? "/app/dashboard"
                    : "/app/shops"
            }
            replace
        />
    );
}

// =============================================
// MAIN APPLICATION ROUTER
// =============================================

export function App() {

    return (
        <Routes>

            <Route
                path="/"
                element={<Landing />}
            />

            <Route
                path="/login"
                element={<AuthRoute />}
            />

            <Route
                path="/register"
                element={
                    <Navigate
                        to="/login"
                        replace
                    />
                }
            />

            <Route
                path="/app"
                element={<ProtectedLayout />}
            >

                <Route
                    index
                    element={<WorkspaceIndex />}
                />

                {Object.keys(pages).map(path => (

                    <Route
                        key={path}
                        path={path}
                        element={
                            <WorkspaceRoute
                                path={path}
                            />
                        }
                    />

                ))}

                <Route
                    path="*"
                    element={
                        <Navigate
                            to="/app/dashboard"
                            replace
                        />
                    }
                />

            </Route>

            <Route
                path="*"
                element={
                    <Navigate
                        to="/"
                        replace
                    />
                }
            />

        </Routes>
    );
}

export default App;
