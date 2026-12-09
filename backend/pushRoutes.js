
import { z } from "zod";
import rateLimit from "express-rate-limit";
import * as webPushModule from "web-push";

import { configurePush } from "./push.js";
import { fail } from "./auth.js";

const webpush =
    webPushModule.default ?? webPushModule;

// =============================================
// VALIDATE PUSH PROVIDER ENDPOINT
// =============================================

function validEndpoint(value) {
    try {
        const url = new URL(value);

        if (
            url.protocol !== "https:" ||
            url.username ||
            url.password ||
            url.port
        ) {
            return false;
        }

        const host = url.hostname.toLowerCase();

        return (
            host === "fcm.googleapis.com" ||
            host === "updates.push.services.mozilla.com" ||
            host.endsWith(".push.services.mozilla.com") ||
            host === "web.push.apple.com" ||
            host.endsWith(".push.apple.com") ||
            host.endsWith(".notify.windows.com")
        );

    } catch {
        return false;
    }
}

const endpointSchema = z.string()
    .url()
    .max(4096)
    .refine(validEndpoint, {
        message: "Unsupported push service endpoint"
    });

// =============================================
// SUBSCRIPTION VALIDATION
// =============================================

const subscriptionSchema = z.object({
    endpoint: endpointSchema,

    keys: z.object({
        p256dh: z.string()
            .regex(/^[A-Za-z0-9_-]+$/)
            .refine(value =>
                Buffer.from(
                    value,
                    "base64url"
                ).length === 65
            ),

        auth: z.string()
            .regex(/^[A-Za-z0-9_-]+$/)
            .refine(value =>
                Buffer.from(
                    value,
                    "base64url"
                ).length === 16
            )
    })
});

const endpointBody = z.object({
    endpoint: endpointSchema
});

// =============================================
// REGISTER PUSH API ROUTES
// =============================================

export function registerPushRoutes(shop, db) {

    shop.use(
        "/push",
        rateLimit({
            windowMs: 60000,
            limit: 30,
            standardHeaders: true,
            legacyHeaders: false,
            message: {
                error: "Too many push requests"
            }
        })
    );

    // =========================================
    // PUBLIC VAPID CONFIGURATION
    // =========================================

    shop.get("/push/config", async (req, res) => {
        const configured = await configurePush();

        res.json({
            enabled: Boolean(configured),

            publicKey: configured
                ? process.env.VAPID_PUBLIC_KEY
                : null
        });
    });

    // =========================================
    // REGISTER BROWSER SUBSCRIPTION
    // =========================================

    shop.post("/push/subscribe", async (req, res) => {

        const configured = await configurePush();

        if (!configured) {
            return res.status(503).json({
                error: "Push notifications are not configured"
            });
        }

        const input =
            subscriptionSchema.parse(req.body);

        const shopId = req.shopId;

        const subscription =
            await db.$transaction(
                async tx => {

                    const existing =
                        await tx.pushSubscription.findFirst({
                            where: {
                                shopId,
                                endpoint: input.endpoint
                            }
                        });

                    if (existing) {
                        return tx.pushSubscription.update({
                            where: {
                                id: existing.id
                            },

                            data: {
                                p256dh: input.keys.p256dh,
                                auth: input.keys.auth,
                                enabled: true
                            }
                        });
                    }

                    return tx.pushSubscription.create({
                        data: {
                            shopId,

                            endpoint: input.endpoint,

                            p256dh: input.keys.p256dh,

                            auth: input.keys.auth,

                            enabled: true,

                            lastAlertIds: []
                        }
                    });
                },
                {
                    isolationLevel: "Serializable"
                }
            ).catch(error => {
                if (
                    error.code === "P2002" ||
                    error.code === "P2034"
                ) {
                    throw fail(
                        409,
                        "Subscription changed. Please retry."
                    );
                }

                throw error;
            });

        res.status(200).json({
            success: true,

            subscriptionId: subscription.id,

            enabled: subscription.enabled
        });
    });

    // =========================================
    // DISABLE PUSH SUBSCRIPTION
    // =========================================

    shop.post("/push/unsubscribe", async (req, res) => {

        const input =
            endpointBody.parse(req.body);

        await db.pushSubscription.updateMany({
            where: {
                shopId: req.shopId,

                endpoint: input.endpoint
            },

            data: {
                enabled: false
            }
        });

        res.json({
            success: true,
            enabled: false
        });
    });

    // =========================================
    // TEST PUSH NOTIFICATION
    // =========================================

    shop.post(
        "/push/test",

        rateLimit({
            windowMs: 60000,
            limit: 3,
            standardHeaders: true,
            legacyHeaders: false,
            message: {
                error: "Too many test notifications"
            }
        }),

        async (req, res) => {

            const configured =
                await configurePush();

            if (!configured) {
                return res.status(503).json({
                    error: "Push notifications are not configured"
                });
            }

            const input =
                endpointBody.parse(req.body);

            const subscription =
                await db.pushSubscription.findFirst({
                    where: {
                        shopId: req.shopId,

                        endpoint: input.endpoint,

                        enabled: true
                    }
                });

            if (!subscription) {
                throw fail(
                    404,
                    "Active subscription not found"
                );
            }

            const browserSubscription = {
                endpoint: subscription.endpoint,

                keys: {
                    p256dh: subscription.p256dh,

                    auth: subscription.auth
                }
            };

            const payload = JSON.stringify({
                type: "test"
            });

            try {
                await webpush.sendNotification(
                    browserSubscription,
                    payload,
                    {
                        TTL: 60,
                        timeout: 10000
                    }
                );

                res.json({
                    success: true,

                    message: "Test push accepted by push service"
                });

            } catch (error) {

                if (
                    error.statusCode === 404 ||
                    error.statusCode === 410
                ) {
                    await db.pushSubscription.updateMany({
                        where: {
                            id: subscription.id,

                            shopId: req.shopId
                        },

                        data: {
                            enabled: false
                        }
                    });

                    return res.status(410).json({
                        error: "Subscription expired. Subscribe again."
                    });
                }

                res.status(502).json({
                    success: false,

                    error: "Push delivery failed"
                });
            }
        }
    );
}
