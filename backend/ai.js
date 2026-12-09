
import { Router } from "express";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

import {
    authenticate,
    shopAccess,
    fail
} from "./auth.js";

// =============================================
// PYTHON ENGINE CONFIGURATION
// =============================================

const ENGINE_PATH = fileURLToPath(
    new URL("../ai-engine/engine.py", import.meta.url)
);

const PYTHON_COMMAND =
    process.env.PYTHON_COMMAND ||
    (process.platform === "win32" ? "python" : "python3");

const TIMEOUT = 30000;

const MAX_PRODUCTS = 2000;

const MAX_SALES = 10000;

const MAX_BYTES = 16 * 1024 * 1024;

const MAX_CONCURRENT = 2;

let running = 0;

// =============================================
// EXECUTE PYTHON ENGINE
// =============================================

function runPython(payload) {

    return new Promise((resolve, reject) => {

        const input = JSON.stringify(payload);

        if (Buffer.byteLength(input) > MAX_BYTES) {

            reject(
                fail(413, "Analysis dataset is too large")
            );

            return;
        }

        const child = spawn(
            PYTHON_COMMAND,
            [ENGINE_PATH],
            {
                shell: false,

                windowsHide: true,

                stdio: [
                    "pipe",
                    "pipe",
                    "pipe"
                ]
            }
        );

        const chunks = [];

        let outputSize = 0;

        let completed = false;

        function finish(error, result) {

            if (completed) return;

            completed = true;

            clearTimeout(timer);

            if (error) {

                reject(error);

            } else {

                resolve(result);
            }
        }

        const timer = setTimeout(() => {

            child.kill();

            finish(
                fail(
                    504,
                    "AI analysis timed out"
                )
            );

        }, TIMEOUT);

        // =====================================
        // READ PYTHON OUTPUT
        // =====================================

        child.stdout.on("data", chunk => {

            outputSize += chunk.length;

            if (outputSize > MAX_BYTES) {

                child.kill();

                finish(
                    fail(
                        502,
                        "AI response is too large"
                    )
                );

                return;
            }

            chunks.push(chunk);

        });

        // Drain diagnostic output without exposing
        // business data or internal paths.

        child.stderr.resume();

        // =====================================
        // HANDLE PYTHON ERRORS
        // =====================================

        child.on("error", () => {

            finish(
                fail(
                    503,
                    "Python AI engine is unavailable"
                )
            );

        });

        child.stdin.on("error", () => {

            child.kill();

            finish(
                fail(
                    502,
                    "Unable to send data to AI engine"
                )
            );

        });

        // =====================================
        // PARSE ENGINE RESPONSE
        // =====================================

        child.on("close", code => {

            if (completed) return;

            try {

                const result = JSON.parse(
                    Buffer.concat(chunks)
                        .toString("utf8")
                );

                if (
                    code !== 0 ||
                    result.success !== true
                ) {

                    throw new Error(
                        "AI analysis failed"
                    );
                }

                finish(null, result);

            } catch {

                finish(
                    fail(
                        502,
                        "Unable to complete AI analysis"
                    )
                );

            }

        });

        child.stdin.end(input);

    });
}

// =============================================
// INDIAN BUSINESS DATE WINDOW
// =============================================

function getHistoryWindow() {

    const offset = 330 * 60 * 1000;

    const localNow = new Date(
        Date.now() + offset
    );

    localNow.setUTCHours(0, 0, 0, 0);

    const end = new Date(
        localNow.getTime() - offset
    );

    const start = new Date(
        end.getTime() -
        28 * 24 * 60 * 60 * 1000
    );

    return {
        start,
        end
    };
}

// =============================================
// FETCH REAL BUSINESS DATA
// =============================================

async function getBusinessData(db, shopId) {

    const { start, end } =
        getHistoryWindow();

    const [
        shop,
        products,
        sales,
        firstMovements
    ] = await Promise.all([

        // Shop history.

        db.shop.findUnique({

            where: {
                id: shopId
            },

            select: {
                createdAt: true
            }

        }),

        // Active product inventory.

        db.product.findMany({

            where: {
                shopId,
                active: true
            },

            select: {

                id: true,

                name: true,

                category: true,

                quantity: true,

                reorder: true,

                price: true,

                cost: true,

                expiry: true,

                active: true

            },

            orderBy: {
                id: "asc"
            },

            take: MAX_PRODUCTS + 1

        }),

        // Complete sales from the previous
        // 28 completed business days.

        db.sale.findMany({

            where: {

                shopId,

                createdAt: {
                    gte: start,
                    lt: end
                }

            },

            select: {

                lines: true,

                createdAt: true

            },

            orderBy: {
                createdAt: "asc"
            },

            take: MAX_SALES + 1

        }),

        // Earliest recorded inventory activity.

        db.movement.groupBy({

            by: ["productId"],

            where: {
                shopId
            },

            _min: {
                createdAt: true
            }

        })

    ]);

    if (!shop) {

        throw fail(
            404,
            "Shop not found"
        );

    }

    if (
        products.length > MAX_PRODUCTS ||
        sales.length > MAX_SALES
    ) {

        throw fail(
            422,
            "Business dataset exceeds the current AI analysis limit"
        );

    }

    const movementDates = new Map(

        firstMovements.map(item => [

            item.productId,

            item._min.createdAt

        ])

    );

    // Use earliest recorded inventory activity
    // as a conservative history starting point.

    const preparedProducts = products.map(
        product => ({

            ...product,

            createdAt:
                movementDates.get(product.id) ||
                new Date()

        })
    );

    return {

        shopCreatedAt: shop.createdAt,

        historyComplete: true,

        products: preparedProducts,

        sales

    };
}

// =============================================
// SMARTSTOCK BUSINESS INTELLIGENCE
// =============================================

export async function analyseShop(db, shopId) {

    if (running >= MAX_CONCURRENT) {

        throw fail(
            503,
            "AI engine is busy. Please try again."
        );

    }

    running += 1;

    try {

        const payload = await getBusinessData(
            db,
            shopId
        );

        const result = await runPython(payload);

        return {

            ...result,

            limitations: [

                ...(result.limitations || []),

                "Product history starts from its earliest recorded inventory movement.",

                "Products without inventory activity are excluded from demand forecasting.",

                "Today's incomplete sales are excluded from forecasts."

            ]

        };

    } finally {

        running -= 1;

    }
}

// =============================================
// AI API ROUTES
// =============================================

export function aiRoutes(db) {

    const router = Router();

    // =========================================
    // COMPLETE BUSINESS INSIGHTS
    // =========================================

    router.get(

        "/shops/:shopId/ai/insights",

        authenticate,

        shopAccess(db),

        async (req, res, next) => {

            try {

                const result = await analyseShop(
                    db,
                    req.shopId
                );

                res.set(
                    "Cache-Control",
                    "no-store"
                );

                res.json(result);

            } catch (error) {

                next(error);

            }

        }

    );

    return router;
}
