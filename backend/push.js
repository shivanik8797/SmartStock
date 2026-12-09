import * as webPushModule from "web-push";

const webpush = webPushModule.default ?? webPushModule;
// =============================================
// VAPID CONFIGURATION
// =============================================

export function configurePush() {
    const publicKey = process.env.VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    const subject = process.env.VAPID_SUBJECT;

    if (!publicKey || !privateKey || !subject) {
        return false;
    }

    webpush.setVapidDetails(
        subject,
        publicKey,
        privateKey
    );

    return true;
}

export function getVapidPublicKey() {
    if (!configurePush()) {
        return null;
    }

    return process.env.VAPID_PUBLIC_KEY;
}

// =============================================
// DATE UTILITIES
// =============================================

function dateKey(date = new Date()) {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(date);

    const get = type =>
        parts.find(part => part.type === type)?.value;

    return `${get("year")}-${get("month")}-${get("day")}`;
}

function storedDate(value) {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    return date.toISOString().slice(0, 10);
}

// =============================================
// GENERATE AUTOMATIC BUSINESS ALERTS
// =============================================

export function buildPushAlerts(
    products = [],
    reminders = []
) {
    const alerts = [];

    const today = dateKey();

    const future = new Date();

    future.setUTCDate(
        future.getUTCDate() + 7
    );

    const expiryLimit = dateKey(future);

    for (const product of products) {

        if (product.active === false) {
            continue;
        }

        // Out-of-stock alert

        if (product.quantity === 0) {
            alerts.push({
                id: `out:${product.id}`,
                type: "out-of-stock",
                severity: "critical",
                title: `${product.name} is out of stock`
            });
        }

        // Low-stock alert

        else if (
            product.quantity > 0 &&
            product.quantity <= product.reorder
        ) {
            alerts.push({
                id: `low:${product.id}`,
                type: "low-stock",
                severity: "warning",
                title: `${product.name} is running low`
            });
        }

        // Product expiry alerts

        const expiry = storedDate(product.expiry);

        if (!expiry || product.quantity <= 0) {
            continue;
        }

        if (expiry < today) {
            alerts.push({
                id: `expired:${product.id}:${expiry}`,
                type: "expired",
                severity: "critical",
                title: `${product.name} has expired`
            });
        }

        else if (expiry <= expiryLimit) {
            alerts.push({
                id: `expiry:${product.id}:${expiry}`,
                type: "expiring",
                severity: "warning",
                title: `${product.name} is nearing expiry`
            });
        }
    }

    // Scheduled business reminders

    for (const reminder of reminders) {

        const dueDate = storedDate(reminder.dueAt);

        if (
            !dueDate ||
            dueDate > today ||
            reminder.details?.completed === true
        ) {
            continue;
        }

        const overdue = dueDate < today;

        alerts.push({
            id:
                `reminder:${reminder.id}:${dueDate}:` +
                `${overdue ? "overdue" : "today"}`,

            type:
                overdue
                    ? "overdue-reminder"
                    : "scheduled-reminder",

            severity:
                overdue
                    ? "warning"
                    : "info",

            title: reminder.name
        });
    }

    return alerts;
}

// =============================================
// SUBSCRIPTION VALIDATION
// =============================================

export function validateSubscription(subscription) {

    if (
        !subscription ||
        typeof subscription.endpoint !== "string" ||
        subscription.endpoint.length > 4096 ||
        typeof subscription.keys?.p256dh !== "string" ||
        typeof subscription.keys?.auth !== "string"
    ) {
        return false;
    }

    try {
        const url = new URL(subscription.endpoint);

        // Only trusted HTTPS push services.

        if (
            url.protocol !== "https:" ||
            url.username ||
            url.password ||
            url.port ||
            url.hash
        ) {
            return false;
        }

        const host = url.hostname.toLowerCase();

        const trustedHosts = [
            "fcm.googleapis.com",
            "updates.push.services.mozilla.com",
            "web.push.apple.com"
        ];

        const trusted =
            trustedHosts.includes(host) ||
            host.endsWith(".push.apple.com") ||
            host.endsWith(".notify.windows.com");

        if (!trusted) return false;

        const keyPattern = /^[A-Za-z0-9_-]+$/;

        if (
            !keyPattern.test(subscription.keys.p256dh) ||
            !keyPattern.test(subscription.keys.auth)
        ) {
            return false;
        }

        const publicKey = Buffer.from(
            subscription.keys.p256dh,
            "base64url"
        );

        const authKey = Buffer.from(
            subscription.keys.auth,
            "base64url"
        );

        return (
            publicKey.length === 65 &&
            publicKey[0] === 4 &&
            authKey.length === 16
        );

    } catch {
        return false;
    }
}

// =============================================
// SEND BACKGROUND PUSH NOTIFICATION
// =============================================

export async function sendPushNotification(
    subscription,
    type = "business-alert"
) {

    if (!validateSubscription(subscription)) {
        return {
            success: false,
            reason: "Invalid or unsupported subscription"
        };
    }

    try {
        if (!configurePush()) {
            return {
                success: false,
                reason: "Push configuration is missing"
            };
        }

        // Keep lock-screen notifications private.
        // Do not include customer or financial data.

        const payload = JSON.stringify({
            type: type === "test"
                ? "test"
                : "business-alert"
        });

        const response =
            await webpush.sendNotification(
                subscription,
                payload,
                {
                    TTL: 300,
                    urgency: "normal",
                    timeout: 10000
                }
            );

        return {
            success: true,
            statusCode: response.statusCode
        };

    } catch (error) {

        // Expired subscriptions should be removed
        // by the database integration layer.

        if (
            error.statusCode === 404 ||
            error.statusCode === 410
        ) {
            return {
                success: false,
                expired: true,
                statusCode: error.statusCode
            };
        }

        return {
            success: false,
            expired: false,
            statusCode: error.statusCode || null,
            reason: "Push delivery failed"
        };
    }
}
