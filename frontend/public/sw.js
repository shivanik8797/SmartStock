
// =============================================
// SMARTSTOCK SERVICE WORKER
// =============================================

self.addEventListener("install", event => {
    event.waitUntil(self.skipWaiting());
});

// =============================================
// ACTIVATE AND REMOVE OLD CACHE
// =============================================

self.addEventListener("activate", event => {
    event.waitUntil(
        (async () => {
            const keys = await caches.keys();

            await Promise.all(
                keys
                    .filter(key =>
                        key.startsWith("smartstock-shell-")
                    )
                    .map(key => caches.delete(key))
            );

            await self.clients.claim();
        })()
    );
});

// =============================================
// BACKGROUND PUSH NOTIFICATIONS
// =============================================

self.addEventListener("push", event => {
    let payload = {};

    try {
        payload = event.data?.json() || {};
    } catch {
        payload = {};
    }

    const isTest = payload.type === "test";

    event.waitUntil(
        self.registration.showNotification(
            "SmartStock",
            {
                body: isTest
                    ? "SmartStock background push is working."
                    : "You have new business alerts. Open SmartStock to review them.",

                icon: "/icons/stock.svg",
                badge: "/icons/stock.svg",

                tag: isTest
                    ? "smartstock-test"
                    : "smartstock-business-alert",

                data: {
                    url: "/app/notifications"
                }
            }
        )
    );
});

// =============================================
// OPEN NOTIFICATION CENTER
// =============================================

self.addEventListener("notificationclick", event => {
    event.notification.close();

    const target = new URL(
        "/app/notifications",
        self.location.origin
    ).href;

    event.waitUntil(
        (async () => {
            const windows = await self.clients.matchAll({
                type: "window",
                includeUncontrolled: true
            });

            for (const client of windows) {
                if (
                    new URL(client.url).origin !==
                    self.location.origin
                ) continue;

                try {
                    if ("navigate" in client) {
                        const updated =
                            await client.navigate(target);

                        if (updated) {
                            await updated.focus();
                            return;
                        }
                    }
                } catch {
                    // Fall back to opening a new window.
                }
            }

            await self.clients.openWindow(target);
        })()
    );
});
