
import React, { useState, useEffect } from "react";

import {
    Bell,
    Boxes,
    LogOut,
    Menu,
    Moon,
    Sun,
    Sparkles,
    X,
    LayoutDashboard,
    Package,
    ShoppingCart,
    CalendarDays,
    ChartNoAxesCombined,
    Users,
    Settings as SettingsIcon,
    Receipt,
    Truck,
    Wallet,
    Store,
    History,
    AlertTriangle,
    RefreshCw
} from "lucide-react";

import {
    NavLink,
    Outlet,
    useNavigate,
    useLocation
} from "react-router-dom";

import { useStore, api } from "./services.jsx";

import {
    useNotifications
} from "./pages/Notifications.jsx";

// =============================================
// COMMON PAGE COMPONENT
// =============================================

export function Page({
    title,
    subtitle,
    action,
    children
}) {
    return (
        <>
            <div className="page-heading">
                <div>
                    <small>SMARTSTOCK / WORKSPACE</small>

                    <h1>{title}</h1>

                    {subtitle && <p>{subtitle}</p>}
                </div>

                {action}
            </div>

            {children}
        </>
    );
}

// =============================================
// CARD COMPONENT
// =============================================

export function Card({ title, children }) {
    return (
        <section className="card">
            {title && <h3>{title}</h3>}
            {children}
        </section>
    );
}

// =============================================
// EMPTY STATE
// =============================================

export function Empty({
    text = "No records yet. Add your first entry."
}) {
    return (
        <div className="empty">
            {text}
        </div>
    );
}

// =============================================
// FORM FIELD
// =============================================

export function Field({ label, ...props }) {
    return (
        <label>
            {label}
            <input {...props} />
        </label>
    );
}

// =============================================
// STATUS COMPONENT
// =============================================

export function Status({ value }) {
    const label = String(value || "Unknown");

    const statusClass = label
        .toLowerCase()
        .replaceAll(" ", "-");

    return (
        <span className={`status ${statusClass}`}>
            {label}
        </span>
    );
}

// =============================================
// RESPONSIVE TABLE
// =============================================

export function Table({ headers, children }) {
    return (
        <div className="table-wrap">
            <table>
                <thead>
                    <tr>
                        {headers.map(header => (
                            <th key={header}>
                                {header}
                            </th>
                        ))}
                    </tr>
                </thead>

                <tbody>{children}</tbody>
            </table>
        </div>
    );
}

// =============================================
// SIDEBAR NAVIGATION
// =============================================

export const links = [
    ["dashboard", "Overview"],
    ["inventory", "Inventory"],
    ["products", "Products"],
    ["pos", "New bill / POS"],
    ["billing", "Invoices"],
    ["purchases", "Purchases"],
    ["suppliers", "Suppliers"],
    ["customers", "Customers"],
    ["khata", "Khata"],
    ["transactions", "Transactions"],
    ["returns", "Returns"],
    ["expenses", "Expenses"],
    ["calendar", "Smart Calendar"],
    ["notifications", "Notifications"],
    ["analytics", "Analytics"],
    ["ai", "AI Insights"],
    ["shops", "Shops"],
    ["settings", "Settings"]
];

const navigationIcons = {
    dashboard: LayoutDashboard,
    inventory: Package,
    products: Package,
    pos: ShoppingCart,
    billing: Receipt,
    purchases: Truck,
    suppliers: Truck,
    customers: Users,
    khata: Wallet,
    transactions: History,
    returns: Receipt,
    expenses: Wallet,
    calendar: CalendarDays,
    notifications: Bell,
    analytics: ChartNoAxesCombined,
    ai: Sparkles,
    shops: Store,
    settings: SettingsIcon
};

// =============================================
// NOTIFICATION BADGE
// =============================================

function NotificationBadge({
    count,
    critical = false
}) {
    if (!count) return null;

    return (
        <span
            style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                minWidth: 18,
                height: 18,
                padding: "0 4px",
                borderRadius: 20,
                fontSize: 10,
                fontWeight: 700,
                background: critical
                    ? "#EF4444"
                    : "#10B981",
                color: critical
                    ? "#FFFFFF"
                    : "#090E0C",
                flexShrink: 0
            }}
        >
            {count > 99 ? "99+" : count}
        </span>
    );
}

// =============================================
// AI COPILOT QUESTIONS
// =============================================

const copilotQuestions = [
    {
        id: "stock",
        label: "Which stock needs attention?"
    },
    {
        id: "actions",
        label: "What should I do next?"
    },
    {
        id: "sales",
        label: "Show business and sales insights"
    },
    {
        id: "forecast",
        label: "Show demand forecasts"
    }
];

// =============================================
// AI DATA FORMATTER
// =============================================

function insightLabel(key) {
    return String(key)
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/[_-]/g, " ")
        .replace(/^./, letter => letter.toUpperCase());
}

function InsightValue({ value }) {
    if (value == null) {
        return <span>Not available</span>;
    }

    if (Array.isArray(value)) {
        if (!value.length) {
            return <span>No data available</span>;
        }

        return (
            <ul style={{ paddingLeft: 18 }}>
                {value.map((item, index) => (
                    <li key={index}>
                        <InsightValue value={item} />
                    </li>
                ))}
            </ul>
        );
    }

    if (typeof value === "object") {
        const entries = Object.entries(value).filter(
            ([key]) =>
                !/^(id|productId|shopId|userId|ownerId)$/i
                    .test(key)
        );

        if (!entries.length) {
            return <span>No data available</span>;
        }

        return (
            <dl
                style={{
                    margin: "8px 0",
                    overflowWrap: "anywhere"
                }}
            >
                {entries.map(([key, item]) => (
                    <React.Fragment key={key}>
                        <dt style={{ opacity: 0.75 }}>
                            {insightLabel(key)}
                        </dt>

                        <dd style={{ margin: "2px 0 8px" }}>
                            <InsightValue value={item} />
                        </dd>
                    </React.Fragment>
                ))}
            </dl>
        );
    }

    return (
        <span>
            {typeof value === "boolean"
                ? value ? "Yes" : "No"
                : typeof value === "number"
                    ? value.toLocaleString("en-IN", {
                        maximumFractionDigits: 4
                    })
                    : String(value)}
        </span>
    );
}

// =============================================
// REAL AI BUSINESS COPILOT
// =============================================

function BusinessCopilot({
    shopId,
    stockNotifications,
    notificationState,
    openIntelligence
}) {
    const [topic, setTopic] = useState("actions");

    const [result, setResult] = useState(null);

    const [loading, setLoading] = useState(true);

    const [error, setError] = useState("");

    const [refreshKey, setRefreshKey] = useState(0);

    const [updatedAt, setUpdatedAt] = useState(null);

    useEffect(() => {
        let cancelled = false;

        const controller = new AbortController();

        setLoading(true);
        setError("");
        setResult(null);
        setUpdatedAt(null);

        async function load() {
            try {
                const response = await api(
                    `/shops/${encodeURIComponent(shopId)}/ai/insights`,
                    {
                        signal: controller.signal
                    }
                );

                if (
                    !response ||
                    typeof response !== "object" ||
                    !("summary" in response) ||
                    !Array.isArray(response.products) ||
                    !Array.isArray(response.recommendations)
                ) {
                    throw new Error(
                        "Unexpected AI insights response."
                    );
                }

                if (!cancelled) {
                    setResult(response);
                    setUpdatedAt(new Date());
                }

            } catch (err) {
                if (!cancelled) {
                    setError(
                        err?.message ||
                        "Unable to load AI insights."
                    );
                }

            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        load();

        return () => {
            cancelled = true;
            controller.abort();
        };

    }, [shopId, refreshKey]);

    const recommendations =
        result?.recommendations ?? [];

    const products =
        result?.products ?? [];

    const limitations =
        result?.limitations;

    function refreshAI() {
        setRefreshKey(value => value + 1);
    }

    // =========================================
    // COPILOT ANSWERS
    // =========================================

    function renderAnswer() {
        if (topic === "stock") {
            if (notificationState.error) {
                return (
                    <p>
                        Stock alerts could not be refreshed.
                        Check the notifications below.
                    </p>
                );
            }

            if (!notificationState.lastUpdated) {
                return <p>Waiting for inventory alerts.</p>;
            }

            if (!stockNotifications.length) {
                return (
                    <p>
                        No active stock or expiry alerts
                        in the latest synchronization.
                    </p>
                );
            }

            return (
                <>
                    <p>
                        {stockNotifications.length}
                        {" "}active stock or expiry alerts.
                    </p>

                    {stockNotifications
                        .slice(0, 5)
                        .map(item => (
                            <div
                                key={item.id}
                                style={{ marginBottom: 10 }}
                            >
                                <strong>{item.title}</strong>
                                <p>{item.message}</p>
                            </div>
                        ))}

                    <small>
                        Use the alert details below
                        to review affected products.
                    </small>
                </>
            );
        }

        if (loading) {
            return (
                <p role="status">
                    Analyzing business data...
                </p>
            );
        }

        if (error) {
            return (
                <>
                    <p role="alert">{error}</p>

                    <button
                        type="button"
                        onClick={refreshAI}
                    >
                        Retry
                    </button>
                </>
            );
        }

        if (!result) {
            return <p>No AI insights available.</p>;
        }

        // AI recommendations

        if (topic === "actions") {
            if (!recommendations.length) {
                return (
                    <p>
                        The engine has not returned
                        any recommendations.
                    </p>
                );
            }

            return recommendations
                .slice(0, 5)
                .map((item, index) => (
                    <div
                        key={index}
                        style={{ marginBottom: 12 }}
                    >
                        <small>
                            {String(
                                item?.priority ?? "info"
                            ).toUpperCase()}
                        </small>

                        <div>
                            <strong>
                                {item?.title ??
                                    "Recommendation"}
                            </strong>
                        </div>

                        <p>
                            {item?.message ??
                                "No details returned."}
                        </p>
                    </div>
                ));
        }

        // Business and sales intelligence

        if (topic === "sales") {
            return (
                <>
                    <p>
                        Business summary returned
                        by the AI engine:
                    </p>

                    <InsightValue
                        value={result.summary}
                    />

                    <small>
                        Historical window:{" "}
                        <InsightValue
                            value={result.historyDays}
                        />
                        {" "}days. A sales trend is not
                        inferred unless supported by
                        the returned data.
                    </small>
                </>
            );
        }

        // Demand forecasting

        return (
            <>
                <p>
                    Forecast window:{" "}
                    <InsightValue
                        value={result.forecastPeriodDays}
                    />
                    {" "}days.
                </p>

                {products.length ? (
                    products
                        .slice(0, 3)
                        .map((item, index) => (
                            <div
                                key={
                                    item?.productId ??
                                    item?.id ??
                                    index
                                }
                                style={{ marginBottom: 12 }}
                            >
                                <strong>
                                    {item?.name ??
                                        item?.productName ??
                                        item?.product?.name ??
                                        `Product insight ${index + 1}`}
                                </strong>

                                <InsightValue value={item} />
                            </div>
                        ))
                ) : (
                    <p>
                        No product forecast data returned.
                        Continue recording real sales.
                    </p>
                )}

                <small>
                    Forecasts are estimates,
                    not guaranteed future demand.
                </small>
            </>
        );
    }

    // =========================================
    // COPILOT INTERFACE
    // =========================================

    return (
        <div
            style={{
                display: "grid",
                gap: 10,
                marginBottom: 16
            }}
        >
            <p style={{ margin: 0 }}>
                Ask about your active shop.
                Answers use recorded inventory,
                sales and the existing AI insights engine.
            </p>

            <div
                style={{
                    display: "grid",
                    gap: 6
                }}
                aria-label="Copilot questions"
            >
                {copilotQuestions.map(question => (
                    <button
                        key={question.id}
                        type="button"
                        aria-pressed={topic === question.id}
                        onClick={() =>
                            setTopic(question.id)
                        }
                        style={{
                            textAlign: "left",
                            whiteSpace: "normal",
                            outline:
                                topic === question.id
                                    ? "2px solid #10B981"
                                    : undefined
                        }}
                    >
                        {question.label}
                    </button>
                ))}
            </div>

            <div
                className="line"
                style={{
                    justifyContent: "space-between"
                }}
            >
                <strong>Copilot answer</strong>

                <button
                    type="button"
                    className="icon"
                    aria-label="Refresh AI insights"
                    disabled={loading}
                    onClick={refreshAI}
                >
                    <RefreshCw size={17} />
                </button>
            </div>

            <div
                aria-live="polite"
                style={{
                    border:
                        "1px solid rgba(128,128,128,0.25)",
                    borderRadius: 8,
                    padding: 12,
                    overflowWrap: "anywhere"
                }}
            >
                {renderAnswer()}

                {topic !== "stock" &&
                    result &&
                    limitations != null &&
                    (
                        !Array.isArray(limitations) ||
                        limitations.length > 0
                    ) && (
                        <details style={{ marginTop: 10 }}>
                            <summary>
                                Data limitations
                            </summary>

                            <InsightValue
                                value={limitations}
                            />
                        </details>
                    )}
            </div>

            {updatedAt && (
                <small>
                    AI data refreshed at{" "}
                    {updatedAt.toLocaleTimeString("en-IN")}.
                </small>
            )}

            <button
                type="button"
                onClick={openIntelligence}
            >
                View full AI analysis
            </button>

            <small>
                Read-only, guided answers.
                No external chatbot or automatic
                stock changes.
            </small>
        </div>
    );
}

// =============================================
// MAIN WORKSPACE LAYOUT
// =============================================

export function Layout() {
    const {
        data,
        setData,
        error,
        signOut
    } = useStore();

    const notificationState =
        useNotifications();

    const navigate = useNavigate();

    const location = useLocation();

    const [collapsed, setCollapsed] =
        useState(false);

    const [mobileOpen, setMobileOpen] =
        useState(false);

    const [copilot, setCopilot] =
        useState(false);

    const [signingOut, setSigningOut] =
        useState(false);

    const [layoutError, setLayoutError] =
        useState("");

    const hasActiveShop = data.shops.some(
        shop => shop.id === data.shop
    );

    // =========================================
    // NOTIFICATION DATA
    // =========================================

    const notifications = hasActiveShop
        ? notificationState.notifications
        : [];

    const unreadCount = hasActiveShop
        ? notificationState.unreadCount
        : 0;

    const unreadCriticalCount =
        notifications.filter(item =>
            item.severity === "critical" &&
            !notificationState.readIds.includes(item.id)
        ).length;

    const stockNotifications =
        notifications.filter(item =>
            item.category === "Stock" ||
            item.category === "Expiry"
        );

    // =========================================
    // RESPONSIVE MENU
    // =========================================

    function toggleMenu() {
        if (window.innerWidth < 768) {
            setMobileOpen(previous => !previous);
        } else {
            setCollapsed(previous => !previous);
        }
    }

    // =========================================
    // SHOP SWITCHING
    // =========================================

    function switchShop(shopId) {
        if (
            !data.shops.some(
                shop => shop.id === shopId
            )
        ) {
            return;
        }

        setCopilot(false);
        setMobileOpen(false);

        setData(previous => ({
            ...previous,
            shop: shopId
        }));
    }

    // =========================================
    // THEME SWITCHING
    // =========================================

    function toggleTheme() {
        setData(previous => ({
            ...previous,

            theme:
                previous.theme === "dark"
                    ? "light"
                    : "dark"
        }));
    }

    // =========================================
    // AUTHENTICATED LOGOUT
    // =========================================

    async function handleLogout() {
        if (signingOut) return;

        setSigningOut(true);
        setLayoutError("");

        try {
            await signOut();

            navigate("/login", {
                replace: true
            });

        } catch (err) {
            setLayoutError(
                err.message || "Unable to sign out."
            );

        } finally {
            setSigningOut(false);
        }
    }

    // =========================================
    // NOTIFICATION NAVIGATION
    // =========================================

    function openNotifications() {
        setMobileOpen(false);
        setCopilot(false);

        navigate("/app/notifications");
    }

    function openNotification(item) {
        notificationState.markRead(item.id);

        setCopilot(false);

        navigate(item.path);
    }

    // =========================================
    // AI WORKSPACE NAVIGATION
    // =========================================

    function openIntelligence() {
        setCopilot(false);
        setMobileOpen(false);

        navigate("/app/ai");
    }

    // =========================================
    // APPLICATION SHELL
    // =========================================

    return (
        <div
            className={
                "shell" +
                (collapsed ? " collapsed" : "") +
                (mobileOpen ? " mobile-open" : "")
            }
        >

            {/* SIDEBAR */}

            <aside>

                <div className="brand">
                    <Boxes />
                    <span>smartstock.</span>
                </div>

                <nav>
                    {links.map(([path, label]) => {
                        const Icon =
                            navigationIcons[path] ||
                            Package;

                        return (
                            <NavLink
                                key={path}
                                to={`/app/${path}`}
                                title={label}
                                onClick={() =>
                                    setMobileOpen(false)
                                }
                            >
                                <Icon
                                    className="nav-icon"
                                    size={18}
                                />

                                <span>{label}</span>

                                {path === "notifications" &&
                                    !collapsed && (
                                        <NotificationBadge
                                            count={unreadCount}
                                            critical={
                                                unreadCriticalCount > 0
                                            }
                                        />
                                    )}
                            </NavLink>
                        );
                    })}
                </nav>

            </aside>

            {/* MAIN WORKSPACE */}

            <main>

                {/* HEADER */}

                <header>

                    <button
                        type="button"
                        className="icon"
                        aria-label="Toggle navigation menu"
                        onClick={toggleMenu}
                    >
                        <Menu />
                    </button>

                    {/* ACTIVE SHOP SELECTOR */}

                    <select
                        aria-label="Active shop"
                        value={
                            hasActiveShop
                                ? data.shop
                                : ""
                        }
                        onChange={event =>
                            switchShop(event.target.value)
                        }
                    >
                        <option value="" disabled>
                            Select a shop
                        </option>

                        {data.shops.map(shop => (
                            <option
                                key={shop.id}
                                value={shop.id}
                            >
                                {shop.name}
                            </option>
                        ))}
                    </select>

                    <div className="spacer" />

                    {/* LIVE NOTIFICATION BELL */}

                    <button
                        type="button"
                        className="icon"
                        title={
                            `${unreadCount} unread notifications`
                        }
                        aria-label={
                            `Notifications, ${unreadCount} unread`
                        }
                        onClick={openNotifications}
                        style={{
                            position: "relative"
                        }}
                    >
                        <Bell size={22} />

                        {unreadCount > 0 && (
                            <span
                                style={{
                                    position: "absolute",
                                    top: -4,
                                    right: -5
                                }}
                            >
                                <NotificationBadge
                                    count={unreadCount}
                                    critical={
                                        unreadCriticalCount > 0
                                    }
                                />
                            </span>
                        )}
                    </button>

                    {/* THEME TOGGLE */}

                    <button
                        type="button"
                        className="icon"
                        title="Switch theme"
                        aria-label="Switch workspace theme"
                        onClick={toggleTheme}
                    >
                        {data.theme === "dark"
                            ? <Sun size={22} />
                            : <Moon size={22} />}
                    </button>

                    {/* LOGOUT */}

                    <button
                        type="button"
                        className="icon"
                        title="Sign out"
                        aria-label="Sign out"
                        disabled={signingOut}
                        onClick={handleLogout}
                    >
                        <LogOut size={22} />
                    </button>

                </header>

                {/* MAIN PAGE CONTENT */}

                <div className="content">

                    {(error || layoutError) && (
                        <p role="alert">
                            {layoutError || error}
                        </p>
                    )}

                    {hasActiveShop &&
                        notificationState.error && (
                            <p className="local-note">
                                Notification synchronization
                                is temporarily unavailable.
                            </p>
                        )}

                    <Outlet />

                </div>

            </main>

            {/* MOBILE BOTTOM NAVIGATION */}

            <div className="mobile-nav">

                {[
                    ["dashboard", "Home"],
                    ["inventory", "Stock"],
                    ["pos", "POS"],
                    ["calendar", "Calendar"]
                ].map(([path, label]) => (
                    <NavLink
                        key={path}
                        to={`/app/${path}`}
                        onClick={() =>
                            setMobileOpen(false)
                        }
                    >
                        {label}
                    </NavLink>
                ))}

                <button
                    type="button"
                    onClick={() =>
                        setMobileOpen(previous => !previous)
                    }
                >
                    More
                </button>

            </div>

            {/* FLOATING AI COPILOT BUTTON */}

            {hasActiveShop &&
                location.pathname !== "/app/pos" && (
                    <button
                        type="button"
                        className="copilot-toggle"
                        aria-expanded={copilot}
                        onClick={() =>
                            setCopilot(previous => !previous)
                        }
                    >
                        <Sparkles size={20} />

                        {" "}Insights

                        <NotificationBadge
                            count={stockNotifications.length}
                            critical={
                                stockNotifications.some(
                                    item =>
                                        item.severity === "critical"
                                )
                            }
                        />

                    </button>
                )}

            {/* AI BUSINESS COPILOT PANEL */}

            {copilot &&
                hasActiveShop &&
                location.pathname !== "/app/pos" && (

                    <section
                        className="card copilot"
                        aria-label="Business copilot"
                        style={{
                            maxHeight: "min(72vh, 680px)",
                            overflowY: "auto"
                        }}
                    >

                        <div className="line">

                            <Sparkles
                                size={22}
                                color="#10B981"
                            />

                            <h3>AI Business Copilot</h3>

                            <button
                                type="button"
                                className="icon"
                                aria-label="Close business copilot"
                                onClick={() =>
                                    setCopilot(false)
                                }
                            >
                                <X size={20} />
                            </button>

                        </div>

                        {/* REAL AI ENGINE CONNECTION */}

                        <BusinessCopilot
                            key={`${data.user.id}:${data.shop}`}
                            shopId={data.shop}
                            stockNotifications={
                                stockNotifications
                            }
                            notificationState={
                                notificationState
                            }
                            openIntelligence={
                                openIntelligence
                            }
                        />

                        {/* NOTIFICATION SYNC STATUS */}

                        {notificationState.loading &&
                            !notificationState.lastUpdated && (
                                <p role="status">
                                    Loading inventory alerts...
                                </p>
                            )}

                        {notificationState.error && (
                            <p role="alert">
                                Unable to refresh alerts.
                            </p>
                        )}

                        {/* LIVE STOCK ALERT SUMMARY */}

                        {notificationState.lastUpdated && (
                            <>

                                <div className="line">

                                    <strong>
                                        {stockNotifications.length}
                                        {" "}active stock alerts
                                    </strong>

                                    <button
                                        type="button"
                                        className="icon"
                                        aria-label="Refresh stock alerts"
                                        disabled={
                                            notificationState.loading
                                        }
                                        onClick={
                                            notificationState.refresh
                                        }
                                    >
                                        <RefreshCw size={17} />
                                    </button>

                                </div>

                                {!stockNotifications.length ? (
                                    <Empty
                                        text="No active stock or expiry alerts."
                                    />
                                ) : (
                                    stockNotifications
                                        .slice(0, 5)
                                        .map(item => (

                                            <div
                                                key={item.id}
                                                style={{
                                                    padding: 12,
                                                    marginBottom: 8,
                                                    borderRadius: 8,
                                                    background:
                                                        "rgba(127,127,127,0.06)",
                                                    borderLeft:
                                                        item.severity === "critical"
                                                            ? "3px solid #EF4444"
                                                            : "3px solid #F59E0B"
                                                }}
                                            >

                                                <div className="line">

                                                    <AlertTriangle
                                                        size={17}
                                                        color={
                                                            item.severity === "critical"
                                                                ? "#EF4444"
                                                                : "#F59E0B"
                                                        }
                                                    />

                                                    <strong>
                                                        {item.title}
                                                    </strong>

                                                </div>

                                                <p>
                                                    {item.message}
                                                </p>

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        openNotification(item)
                                                    }
                                                >
                                                    View details
                                                </button>

                                            </div>
                                        ))
                                )}

                            </>
                        )}

                        {/* QUICK ACTIONS */}

                        <div className="toolbar">

                            <button
                                type="button"
                                onClick={openNotifications}
                            >
                                View all alerts
                            </button>

                            <button
                                type="button"
                                onClick={openIntelligence}
                            >
                                Open AI insights
                            </button>

                        </div>

                        <small>
                            Inventory-based insights
                            updated automatically.
                        </small>

                    </section>
                )}

        </div>
    );
}
