
import { Router } from "express";
import { z } from "zod";

import {
    authenticate,
    authRoutes,
    shopAccess,
    fail
} from "./auth.js";

import {
    checkout,
    moveStock,
    stockAlerts
} from "./services.js";

import { registerPushRoutes } from "./pushRoutes.js";
import { registerReturnRoutes } from "./returns.js";

// =============================================
// COMMON VALIDATION
// =============================================

const text = z.string().trim().min(1).max(200);

const money = z.number()
    .int()
    .min(0)
    .max(100000000);

const qty = z.number()
    .int()
    .min(1)
    .max(100000);

const id = z.string().uuid();

// =============================================
// PRODUCT VALIDATION
// =============================================

const product = z.object({
    name: text,
    sku: text,

    barcode: text.nullable().optional(),

    category: z.string()
        .max(200)
        .default(""),

    price: money,
    cost: money,

    reorder: qty.default(5),

    taxBps: z.number()
        .int()
        .min(0)
        .max(10000)
        .default(0),

    expiry: z.coerce.date()
        .nullable()
        .optional(),

    attributes: z.record(
        z.unknown()
    ).default({})
});

// =============================================
// BUSINESS RECORD VALIDATION
// =============================================

const record = z.object({
    name: text,

    details: z.record(
        z.unknown()
    ).default({}),

    amount: money.default(0),

    dueAt: z.coerce.date()
        .nullable()
        .optional()
});

// =============================================
// KHATA PAYMENT VALIDATION
// =============================================

const creditPaymentSchema = z.object({
    requestId: id,

    amount: z.number()
        .int()
        .min(1)
        .max(100000000),

    method: z.enum([
        "cash",
        "upi"
    ])
});

// =============================================
// DUPLICATE PAYMENT VERIFICATION
// =============================================

function verifyPaymentRequest(
    payment,
    shopId,
    saleId,
    input
) {
    if (
        payment.shopId !== shopId ||
        payment.kind !== "payment" ||
        payment.amount !== input.amount ||
        payment.details?.saleId !== saleId ||
        payment.details?.method !== input.method
    ) {
        throw fail(
            409,
            "Payment request ID has already been used"
        );
    }
}

// =============================================
// MAIN APPLICATION ROUTER
// =============================================

export function routes(db) {

    const router = Router();

    // =========================================
    // AUTHENTICATION
    // =========================================

    authRoutes(router, db);

    router.use(authenticate);

    // =========================================
    // GET USER SHOPS
    // =========================================

    router.get("/shops", async (req, res) => {

        const shops = await db.shop.findMany({
            where: {
                ownerId: req.userId
            }
        });

        res.json(shops);
    });

    // =========================================
    // CREATE SHOP
    // =========================================

    router.post("/shops", async (req, res) => {

        const input = z.object({
            name: text,
            type: text
        }).parse(req.body);

        const shop = await db.shop.create({
            data: {
                ...input,
                ownerId: req.userId
            }
        });

        res.status(201).json(shop);
    });

    // =========================================
    // SHOP AUTHORIZATION
    // =========================================

    const shop = Router({
        mergeParams: true
    });

    router.use(
        "/shops/:shopId",
        shopAccess(db),
        shop
    );

    // =========================================
    // GET PRODUCTS
    // =========================================

    shop.get("/products", async (req, res) => {

        const products = await db.product.findMany({
            where: {
                shopId: req.shopId,
                active: true
            },

            orderBy: {
                name: "asc"
            }
        });

        res.json(products);
    });

    // =========================================
    // CREATE PRODUCT
    // =========================================

    shop.post("/products", async (req, res) => {

        const {
            quantity,
            ...data
        } = product.extend({

            quantity: z.number()
                .int()
                .min(0)
                .max(100000)
                .default(0)

        }).parse(req.body);

        const result = await db.$transaction(
            async tx => {

                const created =
                    await tx.product.create({
                        data: {
                            ...data,
                            shopId: req.shopId
                        }
                    });

                if (quantity > 0) {
                    await moveStock(
                        tx,
                        req.shopId,
                        created.id,
                        quantity,
                        "opening"
                    );
                }

                return tx.product.findUnique({
                    where: {
                        id: created.id
                    }
                });
            }
        );

        res.status(201).json(result);
    });

    // =========================================
    // UPDATE PRODUCT
    // =========================================

    shop.patch("/products/:id", async (req, res) => {

        const productId = id.parse(req.params.id);

        const input = product
            .partial()
            .parse(req.body);

        const result = await db.product.updateMany({
            where: {
                id: productId,
                shopId: req.shopId,
                active: true
            },

            data: input
        });

        if (!result.count) {
            throw fail(
                404,
                "Product not found"
            );
        }

        const updated = await db.product.findUnique({
            where: {
                id: productId
            }
        });

        res.json(updated);
    });

    // =========================================
    // ARCHIVE PRODUCT
    // =========================================

    shop.delete("/products/:id", async (req, res) => {

        const productId = id.parse(req.params.id);

        const result = await db.product.updateMany({
            where: {
                id: productId,
                shopId: req.shopId,
                active: true,
                quantity: 0
            },

            data: {
                active: false
            }
        });

        if (!result.count) {
            throw fail(
                409,
                "Product missing or stock remains"
            );
        }

        res.sendStatus(204);
    });

    // =========================================
    // STOCK ADJUSTMENT
    // =========================================

    shop.post("/stock/adjust", async (req, res) => {

        const input = z.object({
            productId: id,

            delta: z.number()
                .int()
                .min(-100000)
                .max(100000)
                .refine(value => value !== 0),

            reason: text

        }).parse(req.body);

        const result = await db.$transaction(
            tx => moveStock(
                tx,
                req.shopId,
                input.productId,
                input.delta,
                input.reason
            )
        );

        res.status(201).json(result);
    });

    // =========================================
    // PURCHASE MANAGEMENT
    // =========================================

    shop.post("/purchases", async (req, res) => {

        const input = z.object({
            productId: id,
            quantity: qty,
            unitCost: money,
            supplier: text

        }).parse(req.body);

        const amount =
            input.quantity * input.unitCost;

        if (amount > 2147483647) {
            throw fail(
                400,
                "Purchase amount too large"
            );
        }

        const result = await db.$transaction(
            async tx => {

                const purchase =
                    await tx.record.create({
                        data: {
                            shopId: req.shopId,
                            kind: "purchase",
                            name: input.supplier,
                            amount,
                            details: input
                        }
                    });

                await moveStock(
                    tx,
                    req.shopId,
                    input.productId,
                    input.quantity,
                    "purchase",
                    purchase.id
                );

                return purchase;
            }
        );

        res.status(201).json(result);
    });

    // =========================================
    // STOCK MOVEMENT HISTORY
    // =========================================

    shop.get("/movements", async (req, res) => {

        const movements =
            await db.movement.findMany({
                where: {
                    shopId: req.shopId
                },

                orderBy: {
                    createdAt: "desc"
                },

                take: 500
            });

        res.json(movements);
    });

    // =========================================
    // UNIVERSAL POS CHECKOUT
    // =========================================

    shop.post("/sales", async (req, res) => {

        const input = z.object({
            requestId: id,

            items: z.array(
                z.object({
                    productId: id,
                    quantity: qty
                })
            ).min(1).max(100),

            paid: money,

            method: z.enum([
                "cash",
                "upi",
                "credit",
                "mixed"
            ]),

            customerId: id.optional()

        }).parse(req.body);

        const sale = await checkout(
            db,
            req.shopId,
            input
        );

        res.status(201).json(sale);
    });

    // =========================================
    // SALES AND INVOICE HISTORY
    // =========================================

    shop.get("/sales", async (req, res) => {

        const sales = await db.sale.findMany({
            where: {
                shopId: req.shopId
            },

            orderBy: {
                createdAt: "desc"
            },

            take: 500
        });

        res.json(sales);
    });

    // =========================================
    // BUSINESS RECORD TYPES
    // =========================================

    const writableKinds = z.enum([
        "customer",
        "supplier",
        "expense",
        "reminder"
    ]);

    const readableKinds = z.enum([
        "customer",
        "supplier",
        "expense",
        "reminder",
        "purchase",
        "payment",
        "return"
    ]);

    // =========================================
    // GET BUSINESS RECORDS
    // =========================================

    shop.get("/records/:kind", async (req, res) => {

        const kind = readableKinds.parse(
            req.params.kind
        );

        const records = await db.record.findMany({
            where: {
                shopId: req.shopId,
                kind
            },

            orderBy: {
                createdAt: "desc"
            }
        });

        res.json(records);
    });

    // =========================================
    // CREATE BUSINESS RECORD
    // =========================================

    shop.post("/records/:kind", async (req, res) => {

        const kind = writableKinds.parse(
            req.params.kind
        );

        const input = record.parse(req.body);

        const result = await db.record.create({
            data: {
                ...input,
                kind,
                shopId: req.shopId
            }
        });

        res.status(201).json(result);
    });

    // =========================================
    // AUTOMATIC STOCK ALERTS
    // =========================================

    shop.get("/alerts", async (req, res) => {

        const products = await db.product.findMany({
            where: {
                shopId: req.shopId,
                active: true
            }
        });

        res.json(
            stockAlerts(products)
        );
    });

    // =========================================
    // BUSINESS DASHBOARD
    // UPDATED WITH REFUND RECONCILIATION
    // =========================================

    shop.get("/dashboard", async (req, res) => {

        const where = {
            shopId: req.shopId
        };

        const [
            products,
            sales,
            expenses,
            refunds
        ] = await db.$transaction(
            [
                db.product.findMany({
                    where: {
                        ...where,
                        active: true
                    }
                }),

                db.sale.aggregate({
                    where,

                    _sum: {
                        total: true,
                        paid: true,
                        cost: true
                    },

                    _count: true
                }),

                db.record.aggregate({
                    where: {
                        ...where,
                        kind: "expense"
                    },

                    _sum: {
                        amount: true
                    }
                }),

                db.record.aggregate({
                    where: {
                        ...where,
                        kind: "return"
                    },

                    _sum: {
                        amount: true
                    },

                    _count: true
                })
            ],
            {
                isolationLevel: "RepeatableRead"
            }
        );

        const grossRevenue =
            sales._sum.total ?? 0;

        const totalPaid =
            sales._sum.paid ?? 0;

        const totalRefunds =
            refunds._sum.amount ?? 0;

        const netRevenue =
            grossRevenue - totalRefunds;

        const netCollected =
            totalPaid - totalRefunds;

        const totalExpenses =
            expenses._sum.amount ?? 0;

        const recordedCost =
            sales._sum.cost ?? 0;

        const outstanding =
            grossRevenue - totalPaid;

        const stockValue = products.reduce(
            (sum, product) =>
                sum + product.quantity * product.cost,
            0
        );

        res.json({

            // INVENTORY

            products: products.length,

            stockValue,

            // REVENUE

            grossRevenueIncludingTax:
                grossRevenue,

            revenueIncludingTax:
                netRevenue,

            netRevenueIncludingTax:
                netRevenue,

            // PAYMENTS

            totalPaid,

            netCollected,

            outstanding,

            // ORIGINAL COST AND EXPENSES

            recordedCost,

            expenses:
                totalExpenses,

            // RETURN INTELLIGENCE

            totalRefunds,

            refundCount:
                refunds._count,

            profitReconciliationRequired:
                refunds._count > 0,

            // SALES

            salesCount:
                sales._count,

            // STOCK ALERTS

            alerts:
                stockAlerts(products)
        });
    });

    // =========================================
    // KHATA AND CUSTOMER CREDIT LEDGER
    // =========================================

    shop.get("/khata", async (req, res) => {

        const shopId = req.shopId;

        const [
            customers,
            outstandingSales,
            payments
        ] = await Promise.all([

            db.record.findMany({
                where: {
                    shopId,
                    kind: "customer"
                },

                select: {
                    id: true,
                    name: true
                }
            }),

            db.sale.findMany({
                where: {
                    shopId,

                    paid: {
                        lt: db.sale.fields.total
                    }
                },

                orderBy: {
                    createdAt: "desc"
                }
            }),

            db.record.findMany({
                where: {
                    shopId,
                    kind: "payment"
                },

                orderBy: {
                    createdAt: "desc"
                },

                take: 100
            })
        ]);

        const customerMap = new Map(
            customers.map(customer => [
                customer.id,
                customer.name
            ])
        );

        const invoices = outstandingSales.map(
            sale => ({
                ...sale,

                customerName:
                    customerMap.get(sale.customerId) ||
                    "Unknown customer",

                outstanding:
                    sale.total - sale.paid
            })
        );

        const balances = new Map();

        for (const invoice of invoices) {

            const key = invoice.customerId;

            const existing = balances.get(key) || {
                customerId: key,

                customerName:
                    invoice.customerName,

                total: 0,
                paid: 0,
                outstanding: 0,
                invoiceCount: 0
            };

            existing.total += invoice.total;

            existing.paid += invoice.paid;

            existing.outstanding +=
                invoice.outstanding;

            existing.invoiceCount += 1;

            balances.set(key, existing);
        }

        const customerBalances = [
            ...balances.values()
        ].sort(
            (a, b) =>
                b.outstanding - a.outstanding
        );

        res.json({
            totalOutstanding: invoices.reduce(
                (total, invoice) =>
                    total + invoice.outstanding,
                0
            ),

            customerCount:
                customerBalances.length,

            unpaidInvoiceCount:
                invoices.length,

            customers:
                customerBalances,

            invoices,

            recentPayments:
                payments
        });
    });

    // =========================================
    // COLLECT OUTSTANDING PAYMENTS
    // =========================================

    shop.post(
        "/sales/:id/payments",

        async (req, res) => {

            const shopId = req.shopId;

            const saleId = id.parse(
                req.params.id
            );

            const input =
                creditPaymentSchema.parse(
                    req.body
                );

            try {

                const result =
                    await db.$transaction(
                        async tx => {

                            // Prevent duplicate collection.

                            const existingPayment =
                                await tx.record.findUnique({
                                    where: {
                                        id: input.requestId
                                    }
                                });

                            if (existingPayment) {

                                verifyPaymentRequest(
                                    existingPayment,
                                    shopId,
                                    saleId,
                                    input
                                );

                                const sale =
                                    await tx.sale.findFirst({
                                        where: {
                                            id: saleId,
                                            shopId
                                        }
                                    });

                                if (!sale) {
                                    throw fail(
                                        404,
                                        "Invoice not found"
                                    );
                                }

                                return {
                                    sale,

                                    payment:
                                        existingPayment,

                                    duplicate: true
                                };
                            }

                            // Verify invoice.

                            const sale =
                                await tx.sale.findFirst({
                                    where: {
                                        id: saleId,
                                        shopId
                                    }
                                });

                            if (!sale) {
                                throw fail(
                                    404,
                                    "Invoice not found"
                                );
                            }

                            if (!sale.customerId) {
                                throw fail(
                                    400,
                                    "Invoice has no linked customer"
                                );
                            }

                            const outstanding =
                                sale.total - sale.paid;

                            if (outstanding <= 0) {
                                throw fail(
                                    409,
                                    "Invoice is already fully paid"
                                );
                            }

                            if (
                                input.amount > outstanding
                            ) {
                                throw fail(
                                    400,
                                    "Payment exceeds outstanding balance"
                                );
                            }

                            // Verify customer.

                            const customer =
                                await tx.record.findFirst({
                                    where: {
                                        id: sale.customerId,
                                        shopId,
                                        kind: "customer"
                                    }
                                });

                            if (!customer) {
                                throw fail(
                                    404,
                                    "Linked customer not found"
                                );
                            }

                            // Create payment audit record.

                            const payment =
                                await tx.record.create({
                                    data: {
                                        id: input.requestId,

                                        shopId,

                                        kind: "payment",

                                        name: customer.name,

                                        amount: input.amount,

                                        details: {
                                            saleId: sale.id,

                                            customerId:
                                                customer.id,

                                            method:
                                                input.method
                                        }
                                    }
                                });

                            // Prevent concurrent overpayment.

                            const updated =
                                await tx.sale.updateMany({
                                    where: {
                                        id: sale.id,

                                        shopId,

                                        paid: {
                                            lte:
                                                sale.total -
                                                input.amount
                                        }
                                    },

                                    data: {
                                        paid: {
                                            increment:
                                                input.amount
                                        }
                                    }
                                });

                            if (updated.count !== 1) {
                                throw fail(
                                    409,
                                    "Invoice balance changed. Refresh and retry."
                                );
                            }

                            const updatedSale =
                                await tx.sale.findUnique({
                                    where: {
                                        id: sale.id
                                    }
                                });

                            return {
                                sale: updatedSale,
                                payment,
                                duplicate: false
                            };
                        }
                    );

                res.status(
                    result.duplicate ? 200 : 201
                ).json(result);

            } catch (error) {

                // Recover duplicate concurrent requests.

                if (error.code === "P2002") {

                    const existingPayment =
                        await db.record.findUnique({
                            where: {
                                id: input.requestId
                            }
                        });

                    if (existingPayment) {

                        verifyPaymentRequest(
                            existingPayment,
                            shopId,
                            saleId,
                            input
                        );

                        const sale =
                            await db.sale.findFirst({
                                where: {
                                    id: saleId,
                                    shopId
                                }
                            });

                        if (!sale) {
                            throw fail(
                                404,
                                "Invoice not found"
                            );
                        }

                        return res.status(200).json({
                            sale,

                            payment:
                                existingPayment,

                            duplicate: true
                        });
                    }
                }

                throw error;
            }
        }
    );

    // =========================================
    // COMBINED TRANSACTION HISTORY
    // UPDATED WITH RETURNS AND REFUNDS
    // =========================================

    shop.get("/transactions", async (req, res) => {

        const shopId = req.shopId;

        const [
            sales,
            records
        ] = await Promise.all([

            db.sale.findMany({
                where: {
                    shopId
                },

                orderBy: {
                    createdAt: "desc"
                },

                take: 200
            }),

            db.record.findMany({
                where: {
                    shopId,

                    kind: {
                        in: [
                            "purchase",
                            "expense",
                            "payment",
                            "return"
                        ]
                    }
                },

                orderBy: {
                    createdAt: "desc"
                },

                take: 200
            })
        ]);

        const saleTransactions = sales.map(
            sale => ({
                id: sale.id,

                type: "sale",

                name: "Sales invoice",

                amount: sale.total,

                method: sale.method,

                customerId: sale.customerId,

                createdAt: sale.createdAt
            })
        );

        const businessTransactions = records.map(
            record => ({

                id: record.id,

                type: record.kind,

                name: record.name,

                amount: record.amount,

                netAmount: [
                    "purchase",
                    "expense",
                    "return"
                ].includes(record.kind)
                    ? -record.amount
                    : record.amount,

                method:
                    record.details?.method || null,

                reference:
                    record.details?.saleId || null,

                customerId:
                    record.details?.customerId || null,

                createdAt:
                    record.createdAt
            })
        );

        const transactions = [
            ...saleTransactions,
            ...businessTransactions
        ].sort(
            (a, b) =>
                new Date(b.createdAt) -
                new Date(a.createdAt)
        ).slice(0, 200);

        res.json({
            transactions,
            limit: 200
        });
    });

    // =========================================
    // BACKGROUND WEB PUSH NOTIFICATIONS
    // =========================================

    registerPushRoutes(shop, db);

    // =========================================
    // RETURNS AND REFUNDS
    // =========================================

    registerReturnRoutes(shop, db);

    // =========================================
    // RETURN APPLICATION ROUTER
    // =========================================

    return router;
}
