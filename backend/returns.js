
import { z } from "zod";
import { fail } from "./auth.js";
import { moveStock } from "./services.js";

// ==========================================
// VALIDATION
// ==========================================

const id = z.string().uuid();

const previewSchema = z.object({
    items: z.array(
        z.object({
            lineIndex: z.number().int().min(0),
            quantity: z.number().int().min(1).max(100000)
        })
    ).min(1).max(100)
});

const refundSchema = previewSchema.extend({
    requestId: id,

    expectedRefundAmount: z.number()
        .int()
        .min(0)
        .max(Number.MAX_SAFE_INTEGER),

    reason: z.string().trim().min(3).max(200),

    method: z.enum(["cash", "upi"]),

    restock: z.boolean()
});

// ==========================================
// NORMALIZE RETURN ITEMS
// ==========================================

function normalizeItems(items) {
    const grouped = new Map();

    for (const item of items) {
        grouped.set(
            item.lineIndex,
            (grouped.get(item.lineIndex) ?? 0)
                + item.quantity
        );
    }

    return [...grouped.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([lineIndex, quantity]) => ({
            lineIndex,
            quantity
        }));
}

// ==========================================
// ORIGINAL SALE
// ==========================================

async function getSale(db, shopId, saleId) {
    const sale = await db.sale.findFirst({
        where: {
            id: saleId,
            shopId
        }
    });

    if (!sale) {
        throw fail(404, "Sale not found");
    }

    if (
        !Array.isArray(sale.lines) ||
        !Number.isSafeInteger(sale.total) ||
        !Number.isSafeInteger(sale.paid) ||
        sale.total < 0 ||
        sale.paid < 0 ||
        sale.paid > sale.total
    ) {
        throw fail(409, "Invalid invoice data");
    }

    return sale;
}

// ==========================================
// PREVIOUS RETURNS
// ==========================================

async function getPreviousReturns(db, shopId, saleId) {
    return db.record.findMany({
        where: {
            shopId,
            kind: "return",
            details: {
                path: ["saleId"],
                equals: saleId
            }
        },
        orderBy: {
            createdAt: "desc"
        }
    });
}

// ==========================================
// RETURN ELIGIBILITY
// ==========================================

async function getReturnable(db, shopId, saleId) {
    const sale = await getSale(
        db,
        shopId,
        saleId
    );

    const previous = await getPreviousReturns(
        db,
        shopId,
        saleId
    );

    const returned = new Map();

    let alreadyRefunded = 0;

    for (const record of previous) {
        if (
            !Number.isSafeInteger(record.amount) ||
            record.amount < 0 ||
            !Array.isArray(record.details?.lines)
        ) {
            throw fail(409, "Invalid return history");
        }

        alreadyRefunded += record.amount;

        for (const line of record.details.lines) {
            if (
                !Number.isSafeInteger(line.lineIndex) ||
                line.lineIndex < 0 ||
                line.lineIndex >= sale.lines.length ||
                !Number.isSafeInteger(line.quantity) ||
                line.quantity <= 0
            ) {
                throw fail(409, "Invalid returned item");
            }

            returned.set(
                line.lineIndex,

                (returned.get(line.lineIndex) ?? 0)
                    + line.quantity
            );
        }
    }

    const lines = sale.lines.map((line, index) => {
        const quantity = Number(line.quantity);
        const amount = Number(line.amount);

        const returnedQuantity =
            returned.get(index) ?? 0;

        if (
            !Number.isSafeInteger(quantity) ||
            quantity <= 0 ||
            !Number.isSafeInteger(amount) ||
            amount < 0 ||
            !Number.isSafeInteger(returnedQuantity) ||
            returnedQuantity > quantity
        ) {
            throw fail(
                409,
                "Invalid sale or return history"
            );
        }

        return {
            lineIndex: index,

            productId: line.productId,

            name: line.name,

            soldQuantity: quantity,

            returnedQuantity,

            returnableQuantity:
                quantity - returnedQuantity,

            originalAmount: amount
        };
    });

    const invoiceAmount = lines.reduce(
        (sum, line) => sum + line.originalAmount,
        0
    );

    if (
        invoiceAmount !== sale.total ||
        alreadyRefunded > sale.paid
    ) {
        throw fail(
            409,
            "Invoice totals require reconciliation"
        );
    }

    const fullyPaid = sale.paid === sale.total;

    return {
        saleId: sale.id,

        customerId: sale.customerId,

        createdAt: sale.createdAt,

        total: sale.total,

        paid: sale.paid,

        fullyPaid,

        alreadyRefunded,

        refundableBalance:
            sale.paid - alreadyRefunded,

        eligible:
            fullyPaid &&
            lines.some(
                line => line.returnableQuantity > 0
            ),

        lines
    };
}

// ==========================================
// REFUND CALCULATION
// ==========================================

function calculateRefund(invoice, items) {

    if (!invoice.fullyPaid) {
        throw fail(
            409,
            "Credit invoice returns require ledger reconciliation"
        );
    }

    const normalized = normalizeItems(items);

    const lines = [];

    for (const item of normalized) {

        const original = invoice.lines.find(
            line => line.lineIndex === item.lineIndex
        );

        if (!original) {
            throw fail(400, "Invalid invoice line");
        }

        if (
            item.quantity >
            original.returnableQuantity
        ) {
            throw fail(
                409,
                `Return quantity exceeds available quantity for ${original.name}`
            );
        }

        const before = Math.round(
            original.originalAmount *
            original.returnedQuantity /
            original.soldQuantity
        );

        const after = Math.round(
            original.originalAmount *
            (
                original.returnedQuantity +
                item.quantity
            ) /
            original.soldQuantity
        );

        lines.push({
            lineIndex: item.lineIndex,

            productId: original.productId,

            name: original.name,

            quantity: item.quantity,

            refundAmount: after - before
        });
    }

    const refundAmount = lines.reduce(
        (sum, line) => sum + line.refundAmount,
        0
    );

    if (
        !Number.isSafeInteger(refundAmount) ||
        refundAmount < 0
    ) {
        throw fail(
            409,
            "Invalid calculated refund amount"
        );
    }

    if (refundAmount > invoice.refundableBalance) {
        throw fail(
            409,
            "Refund exceeds available paid balance"
        );
    }

    return {
        saleId: invoice.saleId,

        lines,

        refundAmount,

        currency: "INR",

        monetaryUnit: "paise",

        previewOnly: true
    };
}

// ==========================================
// DUPLICATE REQUEST PROTECTION
// ==========================================

function sameRequest(record, saleId, input) {
    const details = record.details ?? {};

    if (
        record.amount !== input.expectedRefundAmount ||
        details.saleId !== saleId ||
        details.reason !== input.reason ||
        details.method !== input.method ||
        details.restock !== input.restock ||
        !Array.isArray(details.lines)
    ) {
        return false;
    }

    const previousItems = normalizeItems(
        details.lines
    );

    const requestedItems = normalizeItems(
        input.items
    );

    return JSON.stringify(previousItems) ===
        JSON.stringify(requestedItems);
}

async function existingRefund(
    db,
    shopId,
    saleId,
    input
) {
    const record = await db.record.findFirst({
        where: {
            id: input.requestId,
            shopId,
            kind: "return"
        }
    });

    if (!record) {
        return null;
    }

    if (!sameRequest(record, saleId, input)) {
        throw fail(
            409,
            "Request ID was already used for a different refund"
        );
    }

    return {
        success: true,

        duplicate: true,

        refund: record
    };
}

// ==========================================
// ATOMIC REFUND TRANSACTION
// ==========================================

async function executeRefund(
    db,
    shopId,
    saleId,
    input
) {

    for (let attempt = 0; attempt < 3; attempt++) {

        try {

            return await db.$transaction(
                async tx => {

                    const existing =
                        await existingRefund(
                            tx,
                            shopId,
                            saleId,
                            input
                        );

                    if (existing) {
                        return existing;
                    }

                    // Recalculate inside transaction.

                    const invoice =
                        await getReturnable(
                            tx,
                            shopId,
                            saleId
                        );

                    const preview =
                        calculateRefund(
                            invoice,
                            input.items
                        );

                    // ==================================
                    // CONFIRMED REFUND AMOUNT PROTECTION
                    // ==================================

                    if (
                        preview.refundAmount !==
                        input.expectedRefundAmount
                    ) {
                        throw fail(
                            409,
                            "Refund amount has changed. " +
                            "Reconcile the payment before continuing."
                        );
                    }

                    // ==================================
                    // CREATE REFUND RECORD
                    // ==================================

                    const refund =
                        await tx.record.create({
                            data: {
                                id: input.requestId,

                                shopId,

                                kind: "return",

                                name: `Return ${saleId.slice(0, 8)}`,

                                amount:
                                    preview.refundAmount,

                                details: {
                                    saleId,

                                    customerId:
                                        invoice.customerId ??
                                        null,

                                    reason: input.reason,

                                    method: input.method,

                                    restock: input.restock,

                                    lines: preview.lines,

                                    paymentMode:
                                        "manual",

                                    currency: "INR",

                                    monetaryUnit:
                                        "paise"
                                }
                            }
                        });

                    // ==================================
                    // RESTORE SELLABLE INVENTORY
                    // ==================================

                    if (input.restock) {

                        const stock = new Map();

                        for (const line of preview.lines) {

                            stock.set(
                                line.productId,

                                (stock.get(
                                    line.productId
                                ) ?? 0)
                                    + line.quantity
                            );
                        }

                        const entries = [...stock.entries()]
                            .sort((a, b) =>
                                a[0].localeCompare(b[0])
                            );

                        for (
                            const [productId, quantity]
                            of entries
                        ) {

                            await moveStock(
                                tx,

                                shopId,

                                productId,

                                quantity,

                                "return",

                                refund.id
                            );
                        }
                    }

                    return {
                        success: true,

                        duplicate: false,

                        refund
                    };

                },
                {
                    isolationLevel: "Serializable"
                }
            );

        } catch (error) {

            // Duplicate request recovery.

            if (error.code === "P2002") {

                const existing =
                    await existingRefund(
                        db,
                        shopId,
                        saleId,
                        input
                    );

                if (existing) {
                    return existing;
                }

                throw fail(
                    409,
                    "Refund request conflicts with an existing record"
                );
            }

            // Concurrent transaction recovery.

            if (error.code === "P2034") {

                if (attempt < 2) {
                    continue;
                }

                throw fail(
                    409,
                    "Concurrent refund detected. Retry using the same request ID."
                );
            }

            throw error;
        }
    }
}

// ==========================================
// REGISTER RETURN ROUTES
// ==========================================

export function registerReturnRoutes(shop, db) {

    // RETURN HISTORY

    shop.get("/returns", async (req, res) => {

        const records =
            await db.record.findMany({
                where: {
                    shopId: req.shopId,

                    kind: "return"
                },

                orderBy: {
                    createdAt: "desc"
                },

                take: 500
            });

        res.json(records);
    });

    // CHECK RETURN ELIGIBILITY

    shop.get(
        "/sales/:saleId/returnable",

        async (req, res) => {

            const saleId = id.parse(
                req.params.saleId
            );

            const result =
                await getReturnable(
                    db,
                    req.shopId,
                    saleId
                );

            res.json(result);
        }
    );

    // REFUND PREVIEW

    shop.post(
        "/sales/:saleId/return-preview",

        async (req, res) => {

            const saleId = id.parse(
                req.params.saleId
            );

            const input = previewSchema.parse(
                req.body
            );

            const invoice =
                await getReturnable(
                    db,
                    req.shopId,
                    saleId
                );

            res.json(
                calculateRefund(
                    invoice,
                    input.items
                )
            );
        }
    );

    // EXECUTE REFUND

    shop.post(
        "/sales/:saleId/returns",

        async (req, res) => {

            const saleId = id.parse(
                req.params.saleId
            );

            const input = refundSchema.parse(
                req.body
            );

            const result =
                await executeRefund(
                    db,
                    req.shopId,
                    saleId,
                    input
                );

            res.status(
                result.duplicate ? 200 : 201
            ).json(result);
        }
    );
}
