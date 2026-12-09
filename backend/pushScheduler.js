
import {
    configurePush,
    buildPushAlerts,
    sendPushNotification
} from "./push.js";

// =============================================
// SCHEDULER CONFIGURATION
// =============================================

const CHECK_INTERVAL = 60 * 1000;
const INITIAL_DELAY = 5000;
const BATCH_SIZE = 20;

// =============================================
// HELPERS
// =============================================

function previousAlertIds(subscription) {
    return Array.isArray(subscription.lastAlertIds)
        ? subscription.lastAlertIds.filter(
            id => typeof id === "string"
        )
        : [];
}

function sameIds(first, second) {
    return (
        first.length === second.length &&
        first.every((id, index) => id === second[index])
    );
}

async function updateSubscription(db, subscription, data) {
    return db.pushSubscription.updateMany({
        where: {
            id: subscription.id,
            enabled: true,
            updatedAt: subscription.updatedAt
        },
        data
    });
}

// =============================================
// LOAD SHOP ALERTS
// =============================================

async function loadShopAlerts(db, shopId) {
    const [products, reminders] = await Promise.all([
        db.product.findMany({
            where: {
                shopId,
                active: true
            },
            select: {
                id: true,
                name: true,
                quantity: true,
                reorder: true,
                expiry: true,
                active: true
            }
        }),

        db.record.findMany({
            where: {
                shopId,
                kind: "reminder",
                dueAt: {
                    not: null
                }
            },
            select: {
                id: true,
                name: true,
                dueAt: true,
                details: true
            }
        })
    ]);

    return buildPushAlerts(products, reminders);
}

// =============================================
// PROCESS INDIVIDUAL SUBSCRIPTION
// =============================================

async function processSubscription(
    db,
    subscription,
    alerts
) {
    // Disable subscriptions that have expired.

    if (
        subscription.expirationTime &&
        subscription.expirationTime <= new Date()
    ) {
        await updateSubscription(db, subscription, {
            enabled: false
        });

        return;
    }

    const currentIds = [
        ...new Set(alerts.map(alert => alert.id))
    ].sort();

    const previousIds = [
        ...new Set(previousAlertIds(subscription))
    ].sort();

    const previousSet = new Set(previousIds);

    // Identify alerts that have not been sent.

    const newIds = currentIds.filter(
        id => !previousSet.has(id)
    );

    // Remove resolved alerts from the saved state.

    const retainedIds = currentIds.filter(
        id => previousSet.has(id)
    );

    if (newIds.length === 0) {
        if (!sameIds(previousIds, currentIds)) {
            await updateSubscription(db, subscription, {
                lastAlertIds: currentIds
            });
        }

        return;
    }

    // Confirm subscription was not changed or disabled
    // while alerts were being calculated.

    const currentSubscription =
        await db.pushSubscription.findFirst({
            where: {
                id: subscription.id,
                enabled: true,
                updatedAt: subscription.updatedAt
            }
        });

    if (!currentSubscription) return;

    // Send one generic notification for new alerts.
    // Do not expose private business details.

    const result = await sendPushNotification(
        {
            endpoint: subscription.endpoint,
            keys: {
                p256dh: subscription.p256dh,
                auth: subscription.auth
            }
        },
        "business-alert"
    );

    // Disable expired browser subscriptions.

    if (result.expired) {
        await updateSubscription(db, subscription, {
            enabled: false
        });

        return;
    }

    // Failed alerts remain eligible for retry.

    if (!result.success) {
        if (!sameIds(previousIds, retainedIds)) {
            await updateSubscription(db, subscription, {
                lastAlertIds: retainedIds
            });
        }

        console.warn(
            "[SmartStock Push] Delivery failed:",
            result.statusCode || "Unknown"
        );

        return;
    }

    // Store delivered alert IDs.

    const updated = await updateSubscription(
        db,
        subscription,
        {
            lastAlertIds: currentIds,
            lastSentAt: new Date()
        }
    );

    if (updated.count === 1) {
        console.log(
            "[SmartStock Push] Business alert accepted"
        );
    }
}

// =============================================
// START AUTOMATIC NOTIFICATION SCHEDULER
// =============================================

export function startPushScheduler(db) {
    const enabled =
        process.env.PUSH_SCHEDULER_ENABLED === "true";

    if (!enabled) {
        console.log(
            "[SmartStock Push] Scheduler disabled"
        );

        return {
            async stop() {}
        };
    }

    try {
        if (!configurePush()) {
            console.warn(
                "[SmartStock Push] VAPID configuration missing"
            );

            return {
                async stop() {}
            };
        }
    } catch {
        console.warn(
            "[SmartStock Push] Invalid VAPID configuration"
        );

        return {
            async stop() {}
        };
    }

    let stopped = false;
    let timer = null;
    let cursor = null;
    let inFlight = null;

    // =========================================
    // PROCESS A LIMITED BATCH
    // =========================================

    async function runCycle() {
        const where = {
            enabled: true,

            ...(cursor
                ? {
                    id: {
                        gt: cursor
                    }
                }
                : {})
        };

        const subscriptions =
            await db.pushSubscription.findMany({
                where,

                orderBy: {
                    id: "asc"
                },

                take: BATCH_SIZE
            });

        if (subscriptions.length === 0) {
            cursor = null;
            return;
        }

        // Reuse shop alert calculations when several
        // devices belong to the same shop.

        const shopCache = new Map();

        for (const subscription of subscriptions) {
            if (stopped) break;

            try {
                if (!shopCache.has(subscription.shopId)) {
                    shopCache.set(
                        subscription.shopId,
                        loadShopAlerts(
                            db,
                            subscription.shopId
                        )
                    );
                }

                const alerts = await shopCache.get(
                    subscription.shopId
                );

                if (stopped) break;

                await processSubscription(
                    db,
                    subscription,
                    alerts
                );

            } catch (error) {
                console.error(
                    "[SmartStock Push] Subscription processing failed:",
                    error.code ||
                    error.name ||
                    "UnknownError"
                );
            }

            cursor = subscription.id;
        }

        if (subscriptions.length < BATCH_SIZE) {
            cursor = null;
        }
    }

    // =========================================
    // PREVENT OVERLAPPING SCHEDULER RUNS
    // =========================================

    function schedule(delay) {
        if (stopped) return;

        timer = setTimeout(() => {
            inFlight = runCycle()
                .catch(error => {
                    console.error(
                        "[SmartStock Push] Scheduler error:",
                        error.code ||
                        error.name ||
                        "UnknownError"
                    );
                })
                .finally(() => {
                    inFlight = null;

                    if (!stopped) {
                        schedule(CHECK_INTERVAL);
                    }
                });
        }, delay);

        timer.unref?.();
    }

    schedule(INITIAL_DELAY);

    console.log(
        "[SmartStock Push] Automatic scheduler started"
    );

    // =========================================
    // GRACEFUL SHUTDOWN
    // =========================================

    return {
        async stop() {
            stopped = true;

            if (timer) {
                clearTimeout(timer);
                timer = null;
            }

            if (inFlight) {
                await inFlight;
            }
        }
    };
}
