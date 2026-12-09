
import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState
} from "react";

import {
    Bell,
    BellRing,
    BellOff,
    AlertTriangle,
    Package,
    Clock,
    CheckCircle2,
    RefreshCw,
    Search,
    Smartphone,
    ShieldCheck
} from "lucide-react";

import { Link } from "react-router-dom";

import {
    Page,
    Card,
    Empty,
    Status
} from "../components.jsx";

import {
    api,
    shopApi,
    getToken,
    useStore
} from "../services.jsx";

// =============================================
// CONFIGURATION
// =============================================

const NotificationContext = createContext(null);

const REFRESH_INTERVAL = 30000;

const colors = {
    critical: "#EF4444",
    warning: "#F59E0B",
    info: "#10B981"
};

// =============================================
// STORAGE UTILITIES
// =============================================

function readStorage(key, fallback) {
    try {
        return JSON.parse(
            localStorage.getItem(key)
        ) ?? fallback;
    } catch {
        return fallback;
    }
}

function writeStorage(key, value) {
    try {
        localStorage.setItem(
            key,
            JSON.stringify(value)
        );
    } catch {
        // Local preferences are optional.
    }
}

// =============================================
// DATE UTILITIES
// =============================================

function dateKey(date = new Date()) {
    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");
}

function storedDate(value) {
    if (!value) return "";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
        ? ""
        : date.toISOString().slice(0, 10);
}

function futureDate(days) {
    const date = new Date();

    date.setDate(date.getDate() + days);

    return dateKey(date);
}

// =============================================
// INVENTORY NOTIFICATIONS
// =============================================

function inventoryNotifications(products) {
    const notifications = [];

    const today = dateKey();
    const expiryLimit = futureDate(7);

    for (const product of products) {

        if (product.quantity === 0) {
            notifications.push({
                id: `out:${product.id}`,

                title: `${product.name} is out of stock`,

                message:
                    "No stock available. Replenishment required.",

                severity: "critical",

                category: "Stock",

                path: "/app/purchases"
            });

        } else if (
            product.quantity <= product.reorder
        ) {
            notifications.push({
                id: `low:${product.id}`,

                title: `${product.name} is running low`,

                message:
                    `${product.quantity} units remaining. ` +
                    `Reorder level: ${product.reorder}.`,

                severity: "warning",

                category: "Stock",

                path: "/app/purchases"
            });
        }

        const expiry = storedDate(product.expiry);

        if (!expiry || product.quantity <= 0) {
            continue;
        }

        if (expiry < today) {
            notifications.push({
                id: `expired:${product.id}:${expiry}`,

                title: `${product.name} has expired`,

                message:
                    `${product.quantity} units remain in stock. ` +
                    `Expiry date: ${expiry}.`,

                severity: "critical",

                category: "Expiry",

                path: "/app/inventory"
            });

        } else if (expiry <= expiryLimit) {
            notifications.push({
                id: `expiry:${product.id}:${expiry}`,

                title: `${product.name} is nearing expiry`,

                message: `Expiry date: ${expiry}.`,

                severity: "warning",

                category: "Expiry",

                path: "/app/calendar"
            });
        }
    }

    return notifications;
}

// =============================================
// BUSINESS REMINDER NOTIFICATIONS
// =============================================

function reminderNotifications(reminders) {
    const today = dateKey();

    return reminders.flatMap(reminder => {

        const dueDate = storedDate(
            reminder.dueAt
        );

        if (
            !dueDate ||
            dueDate > today ||
            reminder.details?.completed === true
        ) {
            return [];
        }

        const overdue = dueDate < today;

        return [{
            id:
                `reminder:${reminder.id}:` +
                `${dueDate}:${overdue ? "overdue" : "today"}`,

            title: reminder.name,

            message:
                `${overdue ? "Past due" : "Due today"}: ` +
                `${dueDate}. ` +
                (reminder.details?.notes || ""),

            severity: overdue
                ? "warning"
                : "info",

            category:
                reminder.details?.category ||
                "Business reminder",

            path: "/app/calendar"
        }];
    });
}

// =============================================
// BACKGROUND PUSH API
// =============================================

function pushApi(shopId) {
    const base =
        `shops/${encodeURIComponent(shopId)}/push`;

    function post(path, body) {
        return api(`${base}/${path}`, {
            method: "POST",

            body: JSON.stringify(body)
        });
    }

    return {
        config() {
            return api(`${base}/config`);
        },

        subscribe(subscription) {
            return post("subscribe", subscription);
        },

        unsubscribe(endpoint) {
            return post("unsubscribe", {
                endpoint
            });
        },

        test(endpoint) {
            return post("test", {
                endpoint
            });
        }
    };
}

// =============================================
// BROWSER PUSH SUPPORT
// =============================================

function supportsPush() {
    return (
        window.isSecureContext &&
        "Notification" in window &&
        "serviceWorker" in navigator &&
        "PushManager" in window
    );
}

function decodeVapidKey(value) {
    if (
        typeof value !== "string" ||
        !value.length
    ) {
        throw new Error("Invalid public VAPID key.");
    }

    const padding = "=".repeat(
        (4 - value.length % 4) % 4
    );

    const base64 = (value + padding)
        .replace(/-/g, "+")
        .replace(/_/g, "/");

    const raw = window.atob(base64);

    return Uint8Array.from(
        raw,
        character => character.charCodeAt(0)
    );
}

function sameKey(current, expected) {
    if (!current) return false;

    const bytes = new Uint8Array(current);

    return (
        bytes.length === expected.length &&
        bytes.every(
            (value, index) =>
                value === expected[index]
        )
    );
}

// =============================================
// GET ACTIVE SERVICE WORKER
// =============================================

async function getPushRegistration() {
    if (!supportsPush()) {
        throw new Error(
            "Background push is not supported in this browser."
        );
    }

    const registration =
        await navigator.serviceWorker.getRegistration();

    if (!registration?.active) {
        throw new Error(
            "Service worker is not active. Refresh SmartStock and try again."
        );
    }

    return registration;
}

// =============================================
// FOREGROUND DESKTOP NOTIFICATION
// =============================================

async function showDesktopNotification(
    count,
    test = false
) {
    if (
        !("Notification" in window) ||
        Notification.permission !== "granted"
    ) {
        return false;
    }

    const options = {
        body: test
            ? "SmartStock desktop notification test."
            : `You have ${count} new business alerts.`,

        tag: "smartstock-foreground-alert",

        data: {
            url: "/app/notifications"
        }
    };

    try {
        if ("serviceWorker" in navigator) {

            const registration =
                await navigator.serviceWorker.getRegistration();

            if (registration?.active) {

                await registration.showNotification(
                    "SmartStock",
                    options
                );

                return true;
            }
        }

        const notification = new Notification(
            "SmartStock",
            options
        );

        notification.onclick = () => {
            window.focus();
            notification.close();
        };

        return true;

    } catch {
        return false;
    }
}

// =============================================
// WORKSPACE-WIDE NOTIFICATION PROVIDER
// =============================================

export function NotificationProvider({
    children
}) {
    const { data } = useStore();

    const shopId = data.shops.some(
        shop => shop.id === data.shop
    ) ? data.shop : "";

    const scope =
        `smartstock.notifications.${data.user?.id}.${shopId}`;

    const readKey = `${scope}.read`;

    const desktopKey = `${scope}.desktop`;

    const pushKey = `${scope}.push`;

    const [notifications, setNotifications] =
        useState([]);

    const [readIds, setReadIds] =
        useState(() => {
            const saved = readStorage(readKey, []);

            return Array.isArray(saved)
                ? saved
                : [];
        });

    const [desktopEnabled, setDesktopEnabled] =
        useState(() =>
            Boolean(readStorage(desktopKey, false)) &&
            "Notification" in window &&
            Notification.permission === "granted"
        );

    const [pushEndpoint, setPushEndpoint] =
        useState(() => {
            const saved = readStorage(pushKey, "");

            return typeof saved === "string"
                ? saved
                : "";
        });

    const [pushEnabled, setPushEnabled] =
        useState(false);

    const [pushBusy, setPushBusy] =
        useState(false);

    const [pushMessage, setPushMessage] =
        useState("");

    const [permissionMessage, setPermissionMessage] =
        useState("");

    const [loading, setLoading] =
        useState(Boolean(shopId));

    const [error, setError] = useState("");

    const [lastUpdated, setLastUpdated] =
        useState(null);

    const active = useRef(false);

    const sequence = useRef(0);

    const previousIds = useRef(null);

    const refreshing = useRef(false);

    const pushLock = useRef(false);

    const desktopPreference =
        useRef(desktopEnabled);

    const backgroundPreference =
        useRef(false);

    // =========================================
    // REFRESH ACTUAL BUSINESS ALERTS
    // =========================================

    const refresh = useCallback(async () => {

        if (!shopId) {
            setLoading(false);
            return;
        }

        if (refreshing.current) return;

        refreshing.current = true;

        const request = ++sequence.current;
        const token = getToken();

        setLoading(true);
        setError("");

        try {
            const client = shopApi(shopId);

            const [products, reminders] =
                await Promise.all([
                    client.getProducts(),
                    client.getRecords("reminder")
                ]);

            if (
                !Array.isArray(products) ||
                !Array.isArray(reminders)
            ) {
                throw new Error(
                    "Invalid notification response."
                );
            }

            if (
                !active.current ||
                request !== sequence.current ||
                token !== getToken()
            ) {
                return;
            }

            const priority = {
                critical: 0,
                warning: 1,
                info: 2
            };

            const next = [
                ...inventoryNotifications(products),

                ...reminderNotifications(reminders)

            ].sort(
                (a, b) =>
                    priority[a.severity] -
                    priority[b.severity]
            );

            const currentIds = new Set(
                next.map(item => item.id)
            );

            const newItems =
                previousIds.current
                    ? next.filter(
                        item =>
                            !previousIds.current.has(item.id)
                    )
                    : [];

            previousIds.current = currentIds;

            setNotifications(next);

            setReadIds(previous =>
                previous.filter(
                    item => currentIds.has(item)
                )
            );

            setLastUpdated(new Date());

            // Avoid duplicate foreground and
            // background notifications.

            if (
                desktopPreference.current &&
                !backgroundPreference.current &&
                newItems.length
            ) {
                void showDesktopNotification(
                    newItems.length
                );
            }

        } catch (err) {

            if (
                active.current &&
                request === sequence.current
            ) {
                setError(err.message);
            }

        } finally {

            if (request === sequence.current) {
                refreshing.current = false;

                if (active.current) {
                    setLoading(false);
                }
            }
        }
    }, [shopId]);

    // =========================================
    // AUTOMATIC WORKSPACE MONITORING
    // =========================================

    useEffect(() => {
        active.current = true;

        refresh();

        const timer = setInterval(
            refresh,
            REFRESH_INTERVAL
        );

        function onVisibilityChange() {
            if (
                document.visibilityState === "visible"
            ) {
                refresh();
            }
        }

        document.addEventListener(
            "visibilitychange",
            onVisibilityChange
        );

        return () => {

            active.current = false;

            sequence.current += 1;

            refreshing.current = false;

            clearInterval(timer);

            document.removeEventListener(
                "visibilitychange",
                onVisibilityChange
            );
        };

    }, [refresh]);

    // =========================================
    // SAVE LOCAL PREFERENCES
    // =========================================

    useEffect(() => {
        writeStorage(readKey, readIds);
    }, [readKey, readIds]);

    useEffect(() => {

        desktopPreference.current =
            desktopEnabled;

        writeStorage(
            desktopKey,
            desktopEnabled
        );

    }, [desktopKey, desktopEnabled]);

    // =========================================
    // RESTORE BROWSER SUBSCRIPTION STATUS
    // =========================================

    useEffect(() => {

        let cancelled = false;

        async function restore() {

            if (
                !shopId ||
                !pushEndpoint ||
                !supportsPush() ||
                Notification.permission !== "granted"
            ) {
                backgroundPreference.current = false;

                setPushEnabled(false);

                return;
            }

            try {

                const registration =
                    await getPushRegistration();

                const subscription =
                    await registration.pushManager
                        .getSubscription();

                if (
                    cancelled ||
                    !active.current ||
                    pushLock.current
                ) {
                    return;
                }

                const enabled =
                    subscription?.endpoint === pushEndpoint;

                backgroundPreference.current =
                    enabled;

                setPushEnabled(enabled);

            } catch {

                if (
                    !cancelled &&
                    active.current &&
                    !pushLock.current
                ) {
                    backgroundPreference.current = false;

                    setPushEnabled(false);
                }
            }
        }

        void restore();

        return () => {
            cancelled = true;
        };

    }, [shopId, pushEndpoint]);

    // =========================================
    // ENABLE BACKGROUND PUSH
    // =========================================

    async function enablePush() {

        if (!shopId || pushLock.current) return;

        setPushMessage("");

        if (!supportsPush()) {

            setPushMessage(
                "Background push requires a supported browser and HTTPS or localhost."
            );

            return;
        }

        pushLock.current = true;

        setPushBusy(true);

        const token = getToken();

        try {

            // Request permission from a user action.

            const permission =
                await Notification.requestPermission();

            if (permission !== "granted") {
                throw new Error(
                    "Notification permission was not granted."
                );
            }

            const client = pushApi(shopId);

            const config = await client.config();

            if (
                !config?.enabled ||
                !config.publicKey
            ) {
                throw new Error(
                    "Backend Web Push configuration is unavailable."
                );
            }

            const applicationServerKey =
                decodeVapidKey(config.publicKey);

            const registration =
                await getPushRegistration();

            if (
                !active.current ||
                token !== getToken()
            ) {
                return;
            }

            let subscription =
                await registration.pushManager
                    .getSubscription();

            // Existing browser subscriptions can
            // be shared by multiple shop settings.
            // Never silently delete them.

            if (
                subscription &&
                !sameKey(
                    subscription.options.applicationServerKey,
                    applicationServerKey
                )
            ) {
                throw new Error(
                    "This browser has a subscription using an older VAPID key. Reset that browser subscription before enabling push."
                );
            }

            if (!subscription) {

                subscription =
                    await registration.pushManager.subscribe({

                        userVisibleOnly: true,

                        applicationServerKey

                    });
            }

            if (
                !active.current ||
                token !== getToken()
            ) {
                return;
            }

            const response = await client.subscribe(
                subscription.toJSON()
            );

            if (
                !response?.success ||
                !response.enabled
            ) {
                throw new Error(
                    "Server subscription confirmation failed."
                );
            }

            writeStorage(
                pushKey,
                subscription.endpoint
            );

            if (!active.current) return;

            setPushEndpoint(
                subscription.endpoint
            );

            backgroundPreference.current = true;

            setPushEnabled(true);

            // Avoid duplicate desktop alerts.

            desktopPreference.current = false;

            setDesktopEnabled(false);

            setPushMessage(
                "Background push subscription registered successfully. Send a test notification to verify delivery."
            );

        } catch (err) {

            if (active.current) {
                setPushMessage(
                    err.message || "Unable to enable push."
                );
            }

        } finally {

            pushLock.current = false;

            if (active.current) {
                setPushBusy(false);
            }
        }
    }

    // =========================================
    // DISABLE BACKGROUND PUSH FOR THIS SHOP
    // =========================================

    async function disablePush() {

        if (
            !shopId ||
            !pushEndpoint ||
            pushLock.current
        ) {
            return;
        }

        pushLock.current = true;

        setPushBusy(true);
        setPushMessage("");

        try {

            const result =
                await pushApi(shopId).unsubscribe(
                    pushEndpoint
                );

            if (!result?.success) {
                throw new Error(
                    "Server could not disable notifications."
                );
            }

            writeStorage(pushKey, "");

            if (!active.current) return;

            backgroundPreference.current = false;

            setPushEnabled(false);

            setPushEndpoint("");

            setPushMessage(
                "Background push disabled for this shop."
            );

            // Do not unsubscribe the entire browser,
            // because another shop may still use it.

        } catch (err) {

            if (active.current) {
                setPushMessage(err.message);
            }

        } finally {

            pushLock.current = false;

            if (active.current) {
                setPushBusy(false);
            }
        }
    }

    // =========================================
    // TEST ACTUAL SERVER-GENERATED PUSH
    // =========================================

    async function testPush() {

        if (
            !pushEnabled ||
            !pushEndpoint ||
            pushLock.current
        ) {
            return;
        }

        pushLock.current = true;

        setPushBusy(true);
        setPushMessage("");

        try {

            const registration =
                await getPushRegistration();

            const subscription =
                await registration.pushManager
                    .getSubscription();

            if (
                !subscription ||
                subscription.endpoint !== pushEndpoint
            ) {
                throw new Error(
                    "Browser subscription is missing. Enable push again."
                );
            }

            if (
                !active.current ||
                !getToken()
            ) {
                return;
            }

            const result = await pushApi(shopId).test(
                subscription.endpoint
            );

            if (!result?.success) {
                throw new Error(
                    "Test push request failed."
                );
            }

            if (active.current) {
                setPushMessage(
                    "Test push accepted by the push service. Check your device notifications."
                );
            }

        } catch (err) {

            if (active.current) {

                if ([404, 410].includes(err.status)) {

                    backgroundPreference.current = false;

                    setPushEnabled(false);
                }

                setPushMessage(
                    err.message || "Push test failed."
                );
            }

        } finally {

            pushLock.current = false;

            if (active.current) {
                setPushBusy(false);
            }
        }
    }

    // =========================================
    // FOREGROUND DESKTOP PERMISSION
    // =========================================

    async function enableDesktop() {

        setPermissionMessage("");

        if (
            !window.isSecureContext ||
            !("Notification" in window)
        ) {
            setPermissionMessage(
                "Desktop notifications are not supported."
            );

            return;
        }

        if (backgroundPreference.current) {

            setPermissionMessage(
                "Background push is already enabled for this shop."
            );

            return;
        }

        try {

            const permission =
                await Notification.requestPermission();

            if (permission !== "granted") {

                setPermissionMessage(
                    "Allow notifications in your browser site settings."
                );

                return;
            }

            if (!active.current) return;

            desktopPreference.current = true;

            setDesktopEnabled(true);

            setPermissionMessage(
                "Foreground desktop notifications enabled."
            );

        } catch {

            setPermissionMessage(
                "Unable to enable desktop notifications."
            );
        }
    }

    function disableDesktop() {

        desktopPreference.current = false;

        setDesktopEnabled(false);

        setPermissionMessage(
            "Foreground desktop notifications disabled."
        );
    }

    async function testDesktop() {

        if (!desktopEnabled) return;

        const delivered =
            await showDesktopNotification(1, true);

        if (!active.current) return;

        setPermissionMessage(
            delivered
                ? "Test notification submitted to your browser."
                : "Unable to display a desktop notification."
        );
    }

    // =========================================
    // READ AND UNREAD MANAGEMENT
    // =========================================

    function markRead(id) {

        setReadIds(previous =>
            previous.includes(id)
                ? previous
                : [...previous, id]
        );
    }

    function markUnread(id) {

        setReadIds(previous =>
            previous.filter(item => item !== id)
        );
    }

    function markAllRead() {

        setReadIds(
            notifications.map(item => item.id)
        );
    }

    const unreadCount = notifications.filter(
        item => !readIds.includes(item.id)
    ).length;

    const criticalCount = notifications.filter(
        item => item.severity === "critical"
    ).length;

    // =========================================
    // PROVIDER CONTEXT
    // =========================================

    return (
        <NotificationContext.Provider
            value={{

                notifications,

                readIds,

                unreadCount,

                criticalCount,

                loading,

                error,

                lastUpdated,

                refresh,

                markRead,

                markUnread,

                markAllRead,

                desktopEnabled,

                permissionMessage,

                enableDesktop,

                disableDesktop,

                testDesktop,

                pushEnabled,

                pushEndpoint,

                pushBusy,

                pushMessage,

                enablePush,

                disablePush,

                testPush,

                pushSupported: supportsPush()

            }}
        >
            {children}
        </NotificationContext.Provider>
    );
}

// =============================================
// NOTIFICATION HOOK
// =============================================

export function useNotifications() {

    const context = useContext(
        NotificationContext
    );

    if (!context) {

        throw new Error(
            "NotificationProvider is missing."
        );
    }

    return context;
}

// =============================================
// METRIC CARD
// =============================================

function NotificationMetric({
    title,
    value,
    icon: Icon
}) {
    return (
        <Card title={title}>

            <div className="line">

                <Icon size={24} />

                <h2>{value}</h2>

            </div>

        </Card>
    );
}

// =============================================
// INDIVIDUAL NOTIFICATION
// =============================================

function NotificationItem({
    item,
    read,
    onRead,
    onUnread
}) {
    const Icon =
        item.severity === "critical"
            ? AlertTriangle
            : item.category === "Stock"
                ? Package
                : Clock;

    return (
        <section
            className="card"
            style={{

                borderLeft:
                    `3px solid ${colors[item.severity]}`,

                opacity: read ? 0.72 : 1

            }}
        >

            <div className="line">

                <Icon
                    size={22}
                    color={colors[item.severity]}
                />

                <strong>{item.title}</strong>

                <Status
                    value={
                        item.severity === "critical"
                            ? "Critical"
                            : item.severity === "warning"
                                ? "Warning"
                                : "Information"
                    }
                />

            </div>

            <small>
                {item.category}
                {" · "}
                {read ? "Read" : "Unread"}
            </small>

            <p>{item.message}</p>

            <div className="toolbar">

                <Link
                    className="button"
                    to={item.path}
                    onClick={onRead}
                >
                    View details
                </Link>

                <button
                    type="button"
                    onClick={read ? onUnread : onRead}
                >
                    {read
                        ? "Mark unread"
                        : "Mark as read"}
                </button>

            </div>

        </section>
    );
}

// =============================================
// BACKGROUND PUSH SETTINGS
// =============================================

function BackgroundPushSettings({ state }) {

    return (
        <Card title="Background push notifications">

            <div className="line">

                <Smartphone
                    size={26}
                    color="#10B981"
                />

                <Status
                    value={
                        !state.pushSupported
                            ? "Unsupported"
                            : state.pushEnabled
                                ? "Registered locally"
                                : "Disabled"
                    }
                />

            </div>

            <p>
                Register this browser to receive
                important SmartStock alerts through
                background Web Push.
            </p>

            <div className="toolbar">

                <button
                    type="button"
                    disabled={
                        state.pushBusy ||
                        !state.pushSupported
                    }
                    onClick={
                        state.pushEnabled
                            ? state.disablePush
                            : state.enablePush
                    }
                >

                    {state.pushEnabled
                        ? <BellOff size={18} />
                        : <BellRing size={18} />}

                    {" "}

                    {state.pushBusy
                        ? "Processing..."
                        : state.pushEnabled
                            ? "Disable background push"
                            : "Enable background push"}

                </button>

                {state.pushEnabled && (

                    <button
                        type="button"
                        disabled={state.pushBusy}
                        onClick={state.testPush}
                    >
                        Send test push
                    </button>

                )}

                {!state.pushEnabled &&
                    state.pushEndpoint && (

                        <button
                            type="button"
                            disabled={state.pushBusy}
                            onClick={state.disablePush}
                        >
                            Remove saved shop subscription
                        </button>

                    )}

            </div>

            {state.pushMessage && (

                <p role="status">
                    {state.pushMessage}
                </p>

            )}

            <div className="line">

                <ShieldCheck size={18} />

                <small>
                    Notification messages do not
                    expose private business details
                    on your lock screen.
                </small>

            </div>

            <p className="local-note">
                Background delivery requires a running
                backend notification scheduler.
                Use the test button to verify your device.
                Disable push before signing out
                on a shared device.
            </p>

        </Card>
    );
}

// =============================================
// FOREGROUND NOTIFICATION SETTINGS
// =============================================

function DesktopSettings({ state }) {

    return (
        <Card title="Desktop notifications">

            <div className="line">

                {state.desktopEnabled
                    ? <BellRing size={24} />
                    : <BellOff size={24} />}

                <Status
                    value={
                        state.desktopEnabled
                            ? "Enabled"
                            : "Disabled"
                    }
                />

            </div>

            <p>
                Receive desktop alerts while
                SmartStock is running.
            </p>

            <div className="toolbar">

                <button
                    type="button"
                    disabled={
                        state.pushEnabled &&
                        !state.desktopEnabled
                    }
                    onClick={
                        state.desktopEnabled
                            ? state.disableDesktop
                            : state.enableDesktop
                    }
                >
                    {state.desktopEnabled
                        ? "Disable desktop alerts"
                        : "Enable desktop alerts"}
                </button>

                {state.desktopEnabled && (

                    <button
                        type="button"
                        onClick={state.testDesktop}
                    >
                        Test desktop alert
                    </button>

                )}

            </div>

            {state.permissionMessage && (

                <p role="status">
                    {state.permissionMessage}
                </p>

            )}

            {state.pushEnabled && (

                <small>
                    Foreground alerts are suppressed
                    to avoid duplicate background alerts.
                </small>

            )}

        </Card>
    );
}

// =============================================
// NOTIFICATION CENTRE PAGE
// =============================================

export function Notifications() {

    const state = useNotifications();

    const [filter, setFilter] = useState("all");

    const [search, setSearch] = useState("");

    const ready = Boolean(state.lastUpdated);

    const filtered = state.notifications.filter(
        item => {

            const read =
                state.readIds.includes(item.id);

            const matchesFilter =

                filter === "all" ||

                (
                    filter === "unread" &&
                    !read
                ) ||

                (
                    filter === "critical" &&
                    item.severity === "critical"
                ) ||

                (
                    filter === "stock" &&
                    item.category === "Stock"
                ) ||

                (
                    filter === "expiry" &&
                    item.category === "Expiry"
                );

            const matchesSearch = [
                item.title,
                item.message,
                item.category
            ].join(" ")
                .toLowerCase()
                .includes(
                    search.trim().toLowerCase()
                );

            return matchesFilter && matchesSearch;
        }
    );

    return (
        <Page
            title="Notification centre"
            subtitle="Manage real-time business alerts, stock warnings and background push notifications."
            action={

                <button
                    type="button"
                    disabled={state.loading}
                    onClick={state.refresh}
                >
                    <RefreshCw size={16} />

                    {" "}Refresh

                </button>
            }
        >

            {state.error && (

                <p role="alert">

                    Unable to refresh notifications:

                    {" "}{state.error}

                    {ready &&
                        " Showing previously loaded alerts."}

                </p>
            )}

            {state.loading && !ready && (

                <p role="status">

                    Loading notifications...

                </p>

            )}

            {/* NOTIFICATION OVERVIEW */}

            <div className="grid three">

                <NotificationMetric
                    title="Active notifications"
                    value={
                        ready
                            ? state.notifications.length
                            : "—"
                    }
                    icon={Bell}
                />

                <NotificationMetric
                    title="Unread notifications"
                    value={
                        ready
                            ? state.unreadCount
                            : "—"
                    }
                    icon={BellRing}
                />

                <NotificationMetric
                    title="Critical alerts"
                    value={
                        ready
                            ? state.criticalCount
                            : "—"
                    }
                    icon={AlertTriangle}
                />

            </div>

            {/* NOTIFICATION SETTINGS */}

            <div className="grid two">

                <BackgroundPushSettings
                    state={state}
                />

                <DesktopSettings
                    state={state}
                />

            </div>

            {/* SEARCH AND FILTERS */}

            <div className="toolbar">

                <Search size={18} />

                <input
                    aria-label="Search notifications"
                    placeholder="Search notifications..."
                    value={search}
                    onChange={event =>
                        setSearch(event.target.value)
                    }
                />

                <select
                    aria-label="Notification filter"
                    value={filter}
                    onChange={event =>
                        setFilter(event.target.value)
                    }
                >

                    <option value="all">
                        All notifications
                    </option>

                    <option value="unread">
                        Unread
                    </option>

                    <option value="critical">
                        Critical
                    </option>

                    <option value="stock">
                        Stock alerts
                    </option>

                    <option value="expiry">
                        Expiry alerts
                    </option>

                </select>

                <button
                    type="button"
                    disabled={!state.unreadCount}
                    onClick={state.markAllRead}
                >
                    <CheckCircle2 size={16} />

                    {" "}Mark all as read
                </button>

            </div>

            {/* NOTIFICATION FEED */}

            <Card title="Activity feed">

                {ready && filtered.length === 0 && (

                    <Empty
                        text="No matching active notifications."
                    />

                )}

                {ready && filtered.map(item => (

                    <NotificationItem

                        key={item.id}

                        item={item}

                        read={
                            state.readIds.includes(item.id)
                        }

                        onRead={() =>
                            state.markRead(item.id)
                        }

                        onUnread={() =>
                            state.markUnread(item.id)
                        }

                    />

                ))}

            </Card>

            <p className="local-note">

                Automatic refresh every 30 seconds
                while SmartStock is running.

                {state.lastUpdated && (

                    <>
                        {" "}Last synchronized: {

                            state.lastUpdated.toLocaleTimeString(
                                "en-IN"
                            )

                        }.
                    </>

                )}

            </p>

        </Page>
    );
}

export default Notifications;
