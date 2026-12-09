
import "dotenv/config";

import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

import { PrismaClient } from "@prisma/client";
import { ZodError } from "zod";

import { routes } from "./routes.js";
import { aiRoutes } from "./ai.js";
import { startPushScheduler } from "./pushScheduler.js";

// =============================================
// ENVIRONMENT VALIDATION
// =============================================

if (
    !process.env.DATABASE_URL ||
    !process.env.JWT_SECRET ||
    process.env.JWT_SECRET.length < 32 ||
    process.env.JWT_SECRET.startsWith("CHANGE_ME")
) {
    throw new Error(
        "Configure DATABASE_URL and JWT_SECRET in .env"
    );
}

// =============================================
// INITIALIZE APPLICATION
// =============================================

const db = new PrismaClient();
const app = express();

const PORT = Number(
    process.env.PORT || 5000
);

app.disable("x-powered-by");

// =============================================
// SECURITY MIDDLEWARE
// =============================================

app.use(helmet());

app.use(
    cors({
        origin:
            process.env.CLIENT_ORIGIN ||
            "http://localhost:5173"
    })
);

app.use(
    express.json({
        limit: "256kb"
    })
);

// =============================================
// AUTHENTICATION RATE LIMIT
// =============================================

app.use(
    "/api/auth",

    rateLimit({
        windowMs: 15 * 60 * 1000,

        limit: 30,

        standardHeaders: true,
        legacyHeaders: false,

        message: {
            error: "Too many authentication requests"
        }
    })
);

// =============================================
// SERVER HEALTH CHECK
// =============================================

app.get(
    "/api/health",

    async (req, res, next) => {
        try {
            await db.$queryRaw`SELECT 1`;

            res.json({
                status: "ok"
            });

        } catch (error) {
            next(error);
        }
    }
);

// =============================================
// PYTHON AI INTELLIGENCE ROUTES
// =============================================

app.use(
    "/api",
    aiRoutes(db)
);

// =============================================
// SMARTSTOCK BUSINESS ROUTES
// =============================================

app.use(
    "/api",
    routes(db)
);

// =============================================
// UNKNOWN ROUTE HANDLER
// =============================================

app.use((req, res) => {
    res.status(404).json({
        error: "Route not found"
    });
});

// =============================================
// CENTRAL ERROR HANDLER
// =============================================

app.use((error, req, res, next) => {

    if (res.headersSent) {
        return next(error);
    }

    // Input validation errors.

    if (error instanceof ZodError) {
        return res.status(400).json({
            error: "Invalid input",
            issues: error.issues
        });
    }

    // Duplicate database records.

    if (error.code === "P2002") {
        return res.status(409).json({
            error: "Duplicate record"
        });
    }

    // Database transaction conflict.

    if (error.code === "P2034") {
        return res.status(409).json({
            error:
                "Concurrent update detected. Please retry."
        });
    }

    const status = Number(
        error.status ||
        error.statusCode ||
        500
    );

    if (
        Number.isInteger(status) &&
        status >= 400 &&
        status < 500
    ) {
        return res.status(status).json({
            error:
                error.message ||
                "Request failed"
        });
    }

    // AI and temporary service errors.

    if ([502, 503, 504].includes(status)) {
        const messages = {
            502: "Unable to complete service request",

            503: "Service temporarily unavailable",

            504: "Service request timed out"
        };

        return res.status(status).json({
            error: messages[status]
        });
    }

    // Avoid exposing sensitive configuration.

    console.error(
        "SmartStock server error:",
        error.code ||
        error.name ||
        "UnknownError"
    );

    return res.status(500).json({
        error: "Internal server error"
    });
});

// =============================================
// DATABASE CONNECTION
// =============================================

await db.$connect();

console.log(
    "PostgreSQL database connected"
);

// =============================================
// AUTOMATIC NOTIFICATION SCHEDULER
// =============================================

let pushScheduler = null;

// =============================================
// START SMARTSTOCK SERVER
// =============================================

const server = app.listen(PORT, () => {
    console.log(
        "======================================"
    );

    console.log(
        "SmartStock API ready"
    );

    console.log(
        `Server running on port ${PORT}`
    );

    console.log(
        "AI intelligence routes connected"
    );

    pushScheduler = startPushScheduler(db);

    console.log(
        "======================================"
    );
});

// =============================================
// GRACEFUL SERVER SHUTDOWN
// =============================================

let shuttingDown = false;

function shutdown(signal) {
    if (shuttingDown) return;

    shuttingDown = true;

    console.log(
        `Received ${signal}. Closing server...`
    );

    const timeout = setTimeout(() => {
        process.exit(1);
    }, 15000);

    timeout.unref();

    const schedulerStop =
        pushScheduler?.stop() ||
        Promise.resolve();

    server.close(async () => {
        try {
            await schedulerStop;

            await db.$disconnect();

            clearTimeout(timeout);

            process.exit(0);

        } catch {
            process.exit(1);
        }
    });
}

process.on(
    "SIGINT",
    () => shutdown("SIGINT")
);

process.on(
    "SIGTERM",
    () => shutdown("SIGTERM")
);
