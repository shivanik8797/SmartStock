
import { useEffect, useRef, useState } from "react";

import {
    Page,
    Card,
    Empty
} from "../components.jsx";

import {
    apiClient,
    useStore
} from "../services.jsx";

// =============================================
// STYLES
// =============================================

const grid = {
    display: "grid",
    gridTemplateColumns:
        "repeat(auto-fit, minmax(min(100%, 300px), 1fr))",
    gap: "16px"
};

const stack = {
    display: "grid",
    gap: "16px"
};

const fieldStyle = {
    width: "100%",
    boxSizing: "border-box",
    padding: "12px",
    borderRadius: "8px",
    border: "1px solid rgba(128,128,128,0.35)",
    background: "transparent",
    color: "inherit"
};

const panelStyle = {
    padding: "16px",
    border: "1px solid rgba(128,128,128,0.25)",
    borderRadius: "12px"
};

const rowStyle = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: "12px"
};

const buttonStyle = {
    padding: "11px 18px",
    border: "none",
    borderRadius: "8px",
    background: "#059669",
    color: "#FFFFFF",
    fontWeight: 600,
    cursor: "pointer"
};

// =============================================
// HELPERS
// =============================================

function formatMoney(value) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR"
    }).format(Number(value ?? 0) / 100);
}

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
        ? "—"
        : date.toLocaleString("en-IN");
}

function errorMessage(error) {
    return error?.message ||
        "Something went wrong. Please try again.";
}

function validRefundAmount(value) {
    return (
        Number.isSafeInteger(value) &&
        value >= 0
    );
}

function readPending(key) {
    try {
        const saved = sessionStorage.getItem(key);

        return saved
            ? JSON.parse(saved)
            : null;

    } catch {
        return null;
    }
}

// =============================================
// SUMMARY CARDS
// =============================================

function ReturnSummary({ history, sales }) {
    const refunds = history.reduce(
        (sum, item) => sum + Number(item.amount ?? 0),
        0
    );

    const returnedUnits = history.reduce(
        (sum, item) =>
            sum + (item.details?.lines ?? []).reduce(
                (total, line) =>
                    total + Number(line.quantity ?? 0),
                0
            ),
        0
    );

    const restoredUnits = history.reduce(
        (sum, item) => {
            if (!item.details?.restock) {
                return sum;
            }

            return sum +
                (item.details?.lines ?? []).reduce(
                    (total, line) =>
                        total + Number(line.quantity ?? 0),
                    0
                );
        },
        0
    );

    return (
        <div style={grid}>
            <Card title="Recorded Refunds">
                <h2 style={{ color: "#EF4444" }}>
                    {formatMoney(refunds)}
                </h2>
                <small>Loaded return history</small>
            </Card>

            <Card title="Return Transactions">
                <h2>{history.length}</h2>
                <small>Recorded return requests</small>
            </Card>

            <Card title="Returned Units">
                <h2>{returnedUnits}</h2>
                <small>Sellable and damaged items</small>
            </Card>

            <Card title="Stock Restored">
                <h2 style={{ color: "#10B981" }}>
                    {restoredUnits}
                </h2>
                <small>Units returned to inventory</small>
            </Card>

            <Card title="Recent Sales Invoices">
                <h2>{sales.length}</h2>
                <small>Loaded invoice history</small>
            </Card>
        </div>
    );
}

// =============================================
// INVOICE SELECTOR
// =============================================

function InvoiceSelector({
    sales,
    selectedSale,
    onSelect,
    disabled
}) {
    const [search, setSearch] = useState("");

    const filtered = sales.filter(sale => {
        const searchable = [
            sale.id,
            sale.method,
            sale.customerId,
            ...(sale.lines ?? []).map(
                line => line.name
            )
        ].join(" ").toLowerCase();

        return searchable.includes(
            search.toLowerCase().trim()
        );
    });

    return (
        <Card title="Select Original Invoice">
            <input
                type="search"
                placeholder="Search invoice or product..."
                value={search}
                onChange={event =>
                    setSearch(event.target.value)
                }
                style={fieldStyle}
                disabled={disabled}
            />

            <div
                style={{
                    ...stack,
                    marginTop: "16px",
                    maxHeight: "520px",
                    overflowY: "auto"
                }}
            >
                {!filtered.length ? (
                    <Empty text="No matching sales invoices found." />
                ) : filtered.map(sale => {
                    const fullyPaid =
                        sale.paid === sale.total;

                    const selected =
                        selectedSale === sale.id;

                    return (
                        <button
                            key={sale.id}
                            type="button"
                            disabled={disabled}
                            onClick={() =>
                                onSelect(sale.id)
                            }
                            style={{
                                ...panelStyle,
                                background: selected
                                    ? "rgba(16,185,129,0.10)"
                                    : "transparent",
                                borderColor: selected
                                    ? "#10B981"
                                    : "rgba(128,128,128,0.25)",
                                color: "inherit",
                                textAlign: "left",
                                cursor: "pointer"
                            }}
                        >
                            <div style={rowStyle}>
                                <strong>
                                    #{sale.id.slice(0, 8)}
                                </strong>

                                <strong>
                                    {formatMoney(sale.total)}
                                </strong>
                            </div>

                            <p style={{ opacity: 0.7 }}>
                                {formatDate(sale.createdAt)}
                            </p>

                            <div style={rowStyle}>
                                <small>
                                    {(sale.lines ?? []).length}
                                    {" "}line items
                                </small>

                                <small
                                    style={{
                                        color: fullyPaid
                                            ? "#10B981"
                                            : "#F59E0B"
                                    }}
                                >
                                    {fullyPaid
                                        ? "Fully paid"
                                        : "Outstanding balance"}
                                </small>
                            </div>
                        </button>
                    );
                })}
            </div>
        </Card>
    );
}

// =============================================
// RETURN HISTORY
// =============================================

function ReturnHistory({ history }) {
    const [search, setSearch] = useState("");

    const filtered = history.filter(item => {
        const searchable = [
            item.id,
            item.name,
            item.details?.saleId,
            item.details?.reason,
            item.details?.method,
            ...(item.details?.lines ?? []).map(
                line => line.name
            )
        ].join(" ").toLowerCase();

        return searchable.includes(
            search.toLowerCase().trim()
        );
    });

    return (
        <Card title="Return & Refund History">
            <input
                type="search"
                placeholder="Search refund history..."
                value={search}
                onChange={event =>
                    setSearch(event.target.value)
                }
                style={fieldStyle}
            />

            <div
                style={{
                    ...stack,
                    marginTop: "16px"
                }}
            >
                {!filtered.length ? (
                    <Empty text="No matching return records." />
                ) : filtered.map(item => (
                    <article
                        key={item.id}
                        style={panelStyle}
                    >
                        <div style={rowStyle}>
                            <div>
                                <strong>
                                    Refund #{item.id.slice(0, 8)}
                                </strong>

                                <p style={{ opacity: 0.7 }}>
                                    {formatDate(item.createdAt)}
                                </p>
                            </div>

                            <strong
                                style={{ color: "#EF4444" }}
                            >
                                −{formatMoney(item.amount)}
                            </strong>
                        </div>

                        <div style={grid}>
                            <div>
                                <small>Original invoice</small>

                                <p>
                                    {item.details?.saleId
                                        ?.slice(0, 8) ?? "—"}
                                </p>
                            </div>

                            <div>
                                <small>Refund method</small>

                                <p>
                                    {String(
                                        item.details?.method ?? "—"
                                    ).toUpperCase()}
                                </p>
                            </div>

                            <div>
                                <small>Inventory status</small>

                                <p
                                    style={{
                                        color: item.details?.restock
                                            ? "#10B981"
                                            : "#F59E0B"
                                    }}
                                >
                                    {item.details?.restock
                                        ? "Stock restored"
                                        : "Not restocked"}
                                </p>
                            </div>
                        </div>

                        <p>
                            <strong>Reason: </strong>
                            {item.details?.reason ?? "—"}
                        </p>

                        <div style={stack}>
                            {(item.details?.lines ?? []).map(
                                (line, index) => (
                                    <div
                                        key={index}
                                        style={rowStyle}
                                    >
                                        <span>
                                            {line.name}
                                            {" × "}
                                            {line.quantity}
                                        </span>

                                        <strong>
                                            {formatMoney(
                                                line.refundAmount
                                            )}
                                        </strong>
                                    </div>
                                )
                            )}
                        </div>
                    </article>
                ))}
            </div>
        </Card>
    );
}

// =============================================
// RETURNS WORKSPACE
// =============================================

function ReturnsWorkspace({ shopId, userId }) {
    const base = `/shops/${shopId}`;

    const pendingKey =
        `smartstock.refund.pending.${userId}.${shopId}`;

    const submissionLock = useRef(false);

    const [sales, setSales] = useState([]);
    const [history, setHistory] = useState([]);

    const [selectedSale, setSelectedSale] =
        useState("");

    const [invoice, setInvoice] =
        useState(null);

    const [quantities, setQuantities] =
        useState({});

    const [reason, setReason] =
        useState("");

    const [method, setMethod] =
        useState("cash");

    const [restock, setRestock] =
        useState(false);

    const [preview, setPreview] =
        useState(null);

    const [paymentConfirmed, setPaymentConfirmed] =
        useState(false);

    const [pending, setPending] =
        useState(() => readPending(pendingKey));

    const [loading, setLoading] =
        useState(true);

    const [invoiceLoading, setInvoiceLoading] =
        useState(false);

    const [previewLoading, setPreviewLoading] =
        useState(false);

    const [submitting, setSubmitting] =
        useState(false);

    const [refreshKey, setRefreshKey] =
        useState(0);

    const [error, setError] =
        useState("");

    const [invoiceError, setInvoiceError] =
        useState("");

    const [formError, setFormError] =
        useState("");

    const [success, setSuccess] =
        useState("");

    // =========================================
    // LOAD SALES AND RETURN HISTORY
    // =========================================

    useEffect(() => {
        let cancelled = false;

        async function loadData() {
            setLoading(true);
            setError("");

            try {
                const [salesData, returnsData] =
                    await Promise.all([
                        apiClient.get(
                            `${base}/sales`
                        ),

                        apiClient.get(
                            `${base}/returns`
                        )
                    ]);

                if (cancelled) return;

                setSales(
                    Array.isArray(salesData)
                        ? salesData
                        : []
                );

                setHistory(
                    Array.isArray(returnsData)
                        ? returnsData
                        : []
                );

            } catch (err) {
                if (!cancelled) {
                    setError(errorMessage(err));
                }

            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        loadData();

        return () => {
            cancelled = true;
        };

    }, [base, refreshKey]);

    // =========================================
    // LOAD RETURNABLE INVOICE
    // =========================================

    useEffect(() => {
        let cancelled = false;

        setInvoice(null);
        setInvoiceError("");
        setPreview(null);
        setQuantities({});
        setPaymentConfirmed(false);

        if (!selectedSale) {
            setInvoiceLoading(false);
            return;
        }

        async function loadInvoice() {
            setInvoiceLoading(true);

            try {
                const result = await apiClient.get(
                    `${base}/sales/${selectedSale}/returnable`
                );

                if (!cancelled) {
                    setInvoice(result);
                }

            } catch (err) {
                if (!cancelled) {
                    setInvoiceError(
                        errorMessage(err)
                    );
                }

            } finally {
                if (!cancelled) {
                    setInvoiceLoading(false);
                }
            }
        }

        loadInvoice();

        return () => {
            cancelled = true;
        };

    }, [base, selectedSale, refreshKey]);

    // =========================================
    // FORM HELPERS
    // =========================================

    const busy =
        loading ||
        invoiceLoading ||
        previewLoading ||
        submitting;

    const locked =
        busy || Boolean(pending);

    const selectedItems = Object.entries(quantities)
        .filter(([, quantity]) =>
            Number(quantity) > 0
        )
        .map(([lineIndex, quantity]) => ({
            lineIndex: Number(lineIndex),
            quantity: Number(quantity)
        }))
        .sort(
            (a, b) =>
                a.lineIndex - b.lineIndex
        );

    const legacyPending = Boolean(
        pending &&
        !validRefundAmount(
            pending.payload?.expectedRefundAmount
        )
    );

    function invalidatePreview() {
        setPreview(null);
        setPaymentConfirmed(false);
        setFormError("");
    }

    function selectInvoice(saleId) {
        if (locked) return;

        setInvoice(null);
        setSelectedSale(saleId);
        setReason("");
        setRestock(false);
        setMethod("cash");
        setSuccess("");

        invalidatePreview();
    }

    function updateQuantity(line, value) {
        const number = Math.floor(
            Number(value) || 0
        );

        const quantity = Math.min(
            line.returnableQuantity,
            Math.max(0, number)
        );

        setQuantities(previous => ({
            ...previous,
            [line.lineIndex]: quantity
        }));

        invalidatePreview();
    }

    function selectAll() {
        if (!invoice || locked) return;

        const values = {};

        for (const line of invoice.lines ?? []) {
            values[line.lineIndex] =
                line.returnableQuantity;
        }

        setQuantities(values);
        invalidatePreview();
    }

    function clearSelection() {
        setQuantities({});
        invalidatePreview();
    }

    function refresh() {
        if (busy) return;

        setRefreshKey(value => value + 1);
    }

    // =========================================
    // CALCULATE REFUND PREVIEW
    // =========================================

    async function calculatePreview() {
        if (locked || !selectedSale) return;

        if (!selectedItems.length) {
            setFormError(
                "Select at least one item to return."
            );

            return;
        }

        setPreviewLoading(true);
        setFormError("");
        setSuccess("");
        setPreview(null);
        setPaymentConfirmed(false);

        try {
            const result = await apiClient.post(
                `${base}/sales/${selectedSale}/return-preview`,
                {
                    items: selectedItems
                }
            );

            if (
                !result ||
                result.saleId !== selectedSale ||
                !validRefundAmount(
                    result.refundAmount
                )
            ) {
                throw new Error(
                    "Unexpected refund preview response."
                );
            }

            setPreview(result);

        } catch (err) {
            setFormError(
                errorMessage(err)
            );

        } finally {
            setPreviewLoading(false);
        }
    }

    // =========================================
    // EXECUTE OR RETRY REFUND
    // =========================================

    async function executeRefund(attempt) {
        if (submissionLock.current) return;

        if (
            !validRefundAmount(
                attempt.payload?.expectedRefundAmount
            )
        ) {
            setFormError(
                "This earlier request has no confirmed amount. " +
                "Verify its history and reconcile the payment " +
                "before taking further action."
            );

            return;
        }

        submissionLock.current = true;

        setSubmitting(true);
        setFormError("");
        setSuccess("");

        try {
            const result = await apiClient.post(
                `${base}/sales/${attempt.saleId}/returns`,
                attempt.payload
            );

            if (
                !result?.success ||
                result.refund?.id !==
                    attempt.payload.requestId ||
                result.refund?.details?.saleId !==
                    attempt.saleId
            ) {
                throw new Error(
                    "Refund result could not be verified."
                );
            }

            // =====================================
            // CONFIRMED AMOUNT VERIFICATION
            // =====================================

            if (
                result.refund.amount !==
                attempt.payload.expectedRefundAmount
            ) {
                throw new Error(
                    "Recorded refund amount differs from " +
                    "the confirmed amount. Manual reconciliation " +
                    "is required."
                );
            }

            sessionStorage.removeItem(
                pendingKey
            );

            setPending(null);

            setSuccess(
                result.duplicate
                    ? "Existing refund verified. No duplicate record created."
                    : `Refund recorded successfully: ${
                        formatMoney(result.refund.amount)
                    }`
            );

            setPreview(null);
            setQuantities({});
            setPaymentConfirmed(false);
            setReason("");
            setRestock(false);
            setSelectedSale("");

            setRefreshKey(
                value => value + 1
            );

        } catch (err) {
            // Never issue a second payment after
            // an uncertain server response.

            setFormError(
                `${errorMessage(err)} ` +
                "The request is retained. " +
                "Do not issue another payment. " +
                "Retry the same request or verify its history. " +
                "If a conflict persists, reconcile the payment manually."
            );

        } finally {
            submissionLock.current = false;
            setSubmitting(false);
        }
    }

    // =========================================
    // SUBMIT NEW REFUND
    // =========================================

    async function submitRefund() {
        if (
            locked ||
            submissionLock.current
        ) {
            return;
        }

        // Recover any stored attempt before allowing
        // a new refund request.

        const storedAttempt =
            readPending(pendingKey);

        if (storedAttempt) {
            setPending(storedAttempt);

            setFormError(
                "An earlier request requires verification first."
            );

            return;
        }

        if (!preview || !invoice?.eligible) {
            setFormError(
                "Calculate a valid refund preview first."
            );

            return;
        }

        if (
            preview.saleId !== selectedSale ||
            !validRefundAmount(
                preview.refundAmount
            )
        ) {
            setFormError(
                "Refund preview is invalid. Calculate it again."
            );

            return;
        }

        if (reason.trim().length < 3) {
            setFormError(
                "Enter a valid return reason."
            );

            return;
        }

        if (!paymentConfirmed) {
            setFormError(
                "Confirm the manual refund payment first."
            );

            return;
        }

        const attempt = {
            saleId: selectedSale,

            payload: {
                requestId: crypto.randomUUID(),

                // Exact amount confirmed by the user.
                // Monetary values are stored in paise.

                expectedRefundAmount:
                    preview.refundAmount,

                items: selectedItems,

                reason: reason.trim(),

                method,

                restock
            }
        };

        try {
            // Persist before sending the request.
            // Retries must reuse the same request ID.

            sessionStorage.setItem(
                pendingKey,
                JSON.stringify(attempt)
            );

        } catch {
            setFormError(
                "Unable to retain the request safely. " +
                "Refund was not submitted."
            );

            return;
        }

        setPending(attempt);

        await executeRefund(attempt);
    }

    // =========================================
    // RECOVER PENDING REFUND FROM HISTORY
    // =========================================

    function verifyPendingHistory() {
        if (
            !pending ||
            submissionLock.current
        ) {
            return;
        }

        const existing = history.find(
            item =>
                item.id ===
                    pending.payload.requestId &&
                item.details?.saleId ===
                    pending.saleId
        );

        if (!existing) {
            setFormError(
                "The request was not found in the loaded history. " +
                "This does not prove that it failed. " +
                "Refresh or retry using the same request."
            );

            return;
        }

        const expectedAmount =
            pending.payload.expectedRefundAmount;

        if (!validRefundAmount(expectedAmount)) {
            setFormError(
                "An earlier refund record was found for " +
                formatMoney(existing.amount) +
                ". Its confirmed amount was not retained. " +
                "Reconcile the payment manually before clearing it."
            );

            return;
        }

        if (existing.amount !== expectedAmount) {
            setFormError(
                "Refund history amount differs from the " +
                "confirmed amount. Reconcile the payment manually."
            );

            return;
        }

        sessionStorage.removeItem(
            pendingKey
        );

        setPending(null);
        setPreview(null);
        setQuantities({});
        setSelectedSale("");
        setReason("");
        setRestock(false);
        setPaymentConfirmed(false);
        setFormError("");

        setSuccess(
            "Existing refund verified in return history: " +
            formatMoney(existing.amount)
        );
    }

    // =========================================
    // WORKSPACE UI
    // =========================================

    return (
        <Page
            title="Returns & Refunds"
            subtitle="Manage product returns, refund records and inventory restoration."
            action={
                <button
                    type="button"
                    disabled={busy}
                    onClick={refresh}
                    style={buttonStyle}
                >
                    {loading
                        ? "Refreshing..."
                        : "Refresh"}
                </button>
            }
        >
            <div style={stack}>

                {/* DATA LOADING ERROR */}

                {error && (
                    <Card title="Unable to load data">
                        <p style={{ color: "#EF4444" }}>
                            {error}
                        </p>

                        <button
                            type="button"
                            onClick={refresh}
                            disabled={busy}
                            style={buttonStyle}
                        >
                            Try again
                        </button>
                    </Card>
                )}

                {/* SUCCESS MESSAGE */}

                {success && (
                    <div
                        role="status"
                        style={{
                            ...panelStyle,
                            color: "#10B981",
                            background:
                                "rgba(16,185,129,0.08)"
                        }}
                    >
                        {success}
                    </div>
                )}

                {/* FORM ERROR */}

                {formError && (
                    <div
                        role="alert"
                        style={{
                            ...panelStyle,
                            color: "#EF4444"
                        }}
                    >
                        {formError}
                    </div>
                )}

                {/* PENDING REQUEST RECOVERY */}

                {pending && (
                    <Card title="Pending Refund Request">

                        <p style={{ color: "#F59E0B" }}>
                            An earlier refund request still
                            needs verification. Do not issue
                            a second cash or UPI payment.
                        </p>

                        <p>
                            Request ID:{" "}
                            {pending.payload.requestId}
                        </p>

                        {!legacyPending ? (
                            <p>
                                Confirmed amount:{" "}
                                <strong>
                                    {formatMoney(
                                        pending.payload.expectedRefundAmount
                                    )}
                                </strong>
                            </p>
                        ) : (
                            <p style={{ color: "#F59E0B" }}>
                                This request was created before
                                confirmed amount protection was
                                introduced. Manual reconciliation
                                is required.
                            </p>
                        )}

                        <div style={rowStyle}>
                            <button
                                type="button"
                                disabled={
                                    busy ||
                                    legacyPending
                                }
                                onClick={() =>
                                    executeRefund(pending)
                                }
                                style={buttonStyle}
                            >
                                {submitting
                                    ? "Verifying..."
                                    : "Retry Same Request"}
                            </button>

                            <button
                                type="button"
                                disabled={busy}
                                onClick={
                                    verifyPendingHistory
                                }
                                style={buttonStyle}
                            >
                                Verify in History
                            </button>
                        </div>
                    </Card>
                )}

                {/* MAIN WORKSPACE */}

                {loading ? (
                    <Card title="Loading returns">
                        <p>Fetching business records...</p>
                    </Card>

                ) : !error && (
                    <>
                        <ReturnSummary
                            history={history}
                            sales={sales}
                        />

                        <div style={grid}>

                            {/* ORIGINAL INVOICE */}

                            <InvoiceSelector
                                sales={sales}
                                selectedSale={selectedSale}
                                onSelect={selectInvoice}
                                disabled={locked}
                            />

                            {/* CREATE RETURN */}

                            <Card title="Create Return">

                                {!selectedSale ? (
                                    <Empty text="Select an invoice to begin a product return." />

                                ) : invoiceLoading ? (
                                    <p>Loading invoice...</p>

                                ) : invoiceError ? (
                                    <p
                                        style={{
                                            color: "#EF4444"
                                        }}
                                    >
                                        {invoiceError}
                                    </p>

                                ) : invoice && (
                                    <div style={stack}>

                                        {/* INVOICE TOTALS */}

                                        <div style={panelStyle}>
                                            <div style={rowStyle}>
                                                <span>
                                                    Original total
                                                </span>

                                                <strong>
                                                    {formatMoney(
                                                        invoice.total
                                                    )}
                                                </strong>
                                            </div>

                                            <div style={rowStyle}>
                                                <span>
                                                    Already refunded
                                                </span>

                                                <strong>
                                                    {formatMoney(
                                                        invoice.alreadyRefunded
                                                    )}
                                                </strong>
                                            </div>

                                            <div style={rowStyle}>
                                                <span>
                                                    Refundable balance
                                                </span>

                                                <strong
                                                    style={{
                                                        color: "#10B981"
                                                    }}
                                                >
                                                    {formatMoney(
                                                        invoice.refundableBalance
                                                    )}
                                                </strong>
                                            </div>
                                        </div>

                                        {/* ELIGIBILITY CHECK */}

                                        {!invoice.fullyPaid ? (
                                            <p
                                                style={{
                                                    color: "#F59E0B"
                                                }}
                                            >
                                                This invoice has an
                                                outstanding balance.
                                                Returns are currently
                                                supported only for
                                                fully paid invoices.
                                            </p>

                                        ) : !invoice.eligible ? (
                                            <Empty text="No returnable items remain on this invoice." />

                                        ) : (
                                            <>
                                                {/* RETURN ITEMS */}

                                                <div style={rowStyle}>
                                                    <strong>
                                                        Return Items
                                                    </strong>

                                                    <div style={rowStyle}>
                                                        <button
                                                            type="button"
                                                            onClick={selectAll}
                                                            disabled={locked}
                                                            style={buttonStyle}
                                                        >
                                                            Return All
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={clearSelection}
                                                            disabled={locked}
                                                        >
                                                            Clear
                                                        </button>
                                                    </div>
                                                </div>

                                                {(invoice.lines ?? []).map(
                                                    line => (
                                                        <div
                                                            key={line.lineIndex}
                                                            style={panelStyle}
                                                        >
                                                            <div style={rowStyle}>
                                                                <strong>
                                                                    {line.name}
                                                                </strong>

                                                                <strong>
                                                                    {formatMoney(
                                                                        line.originalAmount
                                                                    )}
                                                                </strong>
                                                            </div>

                                                            <p
                                                                style={{
                                                                    opacity: 0.7,
                                                                    fontSize: "13px"
                                                                }}
                                                            >
                                                                Sold: {line.soldQuantity}
                                                                {" · "}
                                                                Returned: {line.returnedQuantity}
                                                                {" · "}
                                                                Available: {line.returnableQuantity}
                                                            </p>

                                                            <label>
                                                                Return quantity

                                                                <input
                                                                    type="number"
                                                                    min="0"
                                                                    step="1"
                                                                    max={
                                                                        line.returnableQuantity
                                                                    }
                                                                    value={
                                                                        quantities[
                                                                            line.lineIndex
                                                                        ] ?? 0
                                                                    }
                                                                    onChange={event =>
                                                                        updateQuantity(
                                                                            line,
                                                                            event.target.value
                                                                        )
                                                                    }
                                                                    disabled={
                                                                        locked ||
                                                                        line.returnableQuantity === 0
                                                                    }
                                                                    style={{
                                                                        ...fieldStyle,
                                                                        marginTop: "8px"
                                                                    }}
                                                                />
                                                            </label>
                                                        </div>
                                                    )
                                                )}

                                                {/* REFUND REASON */}

                                                <label>
                                                    Return reason

                                                    <textarea
                                                        rows={3}
                                                        maxLength={200}
                                                        placeholder="Enter the reason for return..."
                                                        value={reason}
                                                        disabled={locked}
                                                        onChange={event => {
                                                            setReason(
                                                                event.target.value
                                                            );

                                                            setPaymentConfirmed(
                                                                false
                                                            );
                                                        }}
                                                        style={{
                                                            ...fieldStyle,
                                                            marginTop: "8px",
                                                            resize: "vertical"
                                                        }}
                                                    />
                                                </label>

                                                {/* REFUND METHOD */}

                                                <label>
                                                    Refund method

                                                    <select
                                                        value={method}
                                                        disabled={locked}
                                                        onChange={event => {
                                                            setMethod(
                                                                event.target.value
                                                            );

                                                            setPaymentConfirmed(
                                                                false
                                                            );
                                                        }}
                                                        style={{
                                                            ...fieldStyle,
                                                            marginTop: "8px"
                                                        }}
                                                    >
                                                        <option value="cash">
                                                            Cash
                                                        </option>

                                                        <option value="upi">
                                                            UPI
                                                        </option>
                                                    </select>
                                                </label>

                                                {/* STOCK RESTORATION */}

                                                <label
                                                    style={{
                                                        ...panelStyle,
                                                        display: "flex",
                                                        alignItems: "flex-start",
                                                        gap: "12px"
                                                    }}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={restock}
                                                        disabled={locked}
                                                        onChange={event => {
                                                            setRestock(
                                                                event.target.checked
                                                            );

                                                            setPaymentConfirmed(
                                                                false
                                                            );
                                                        }}
                                                    />

                                                    <div>
                                                        <strong>
                                                            Restore to inventory
                                                        </strong>

                                                        <p
                                                            style={{
                                                                opacity: 0.7
                                                            }}
                                                        >
                                                            Enable only if all
                                                            selected items can
                                                            safely be resold.
                                                        </p>
                                                    </div>
                                                </label>

                                                {/* PREVIEW ACTION */}

                                                <button
                                                    type="button"
                                                    disabled={
                                                        locked ||
                                                        !selectedItems.length
                                                    }
                                                    onClick={
                                                        calculatePreview
                                                    }
                                                    style={{
                                                        ...buttonStyle,
                                                        opacity:
                                                            locked ||
                                                            !selectedItems.length
                                                                ? 0.5
                                                                : 1
                                                    }}
                                                >
                                                    {previewLoading
                                                        ? "Calculating..."
                                                        : "Calculate Refund"}
                                                </button>

                                                {/* REFUND PREVIEW */}

                                                {preview && (
                                                    <div
                                                        style={{
                                                            ...panelStyle,
                                                            borderColor: "#10B981",
                                                            background:
                                                                "rgba(16,185,129,0.06)"
                                                        }}
                                                    >
                                                        <h3>
                                                            Refund Summary
                                                        </h3>

                                                        {(preview.lines ?? []).map(
                                                            line => (
                                                                <div
                                                                    key={
                                                                        line.lineIndex
                                                                    }
                                                                    style={rowStyle}
                                                                >
                                                                    <span>
                                                                        {line.name}
                                                                        {" × "}
                                                                        {line.quantity}
                                                                    </span>

                                                                    <strong>
                                                                        {formatMoney(
                                                                            line.refundAmount
                                                                        )}
                                                                    </strong>
                                                                </div>
                                                            )
                                                        )}

                                                        <hr />

                                                        <small>
                                                            Total refund amount
                                                        </small>

                                                        <h1
                                                            style={{
                                                                color: "#10B981"
                                                            }}
                                                        >
                                                            {formatMoney(
                                                                preview.refundAmount
                                                            )}
                                                        </h1>

                                                        <p>
                                                            Method:{" "}
                                                            {method.toUpperCase()}
                                                        </p>

                                                        <p>
                                                            Inventory:{" "}
                                                            {restock
                                                                ? "Restore items"
                                                                : "Do not restore"}
                                                        </p>

                                                        {/* AMOUNT PROTECTION */}

                                                        <div
                                                            style={{
                                                                ...panelStyle,
                                                                color: "#10B981",
                                                                background:
                                                                    "rgba(16,185,129,0.08)",
                                                                fontSize: "13px"
                                                            }}
                                                        >
                                                            <strong>
                                                                Refund amount verification
                                                            </strong>

                                                            <p>
                                                                The server must verify
                                                                the exact confirmed
                                                                refund amount before
                                                                recording the return.
                                                                Changed amounts will
                                                                be rejected.
                                                            </p>
                                                        </div>

                                                        {/* PAYMENT DISCLAIMER */}

                                                        <p
                                                            style={{
                                                                color: "#F59E0B",
                                                                fontSize: "13px"
                                                            }}
                                                        >
                                                            SmartStock records
                                                            refunds but does not
                                                            transfer money through
                                                            UPI or a payment gateway.
                                                            The preview does not
                                                            reserve the refund amount.
                                                            If recording fails after
                                                            manual payment, reconcile
                                                            the payment before
                                                            taking further action.
                                                        </p>

                                                        {/* MANUAL PAYMENT CONFIRMATION */}

                                                        <label
                                                            style={{
                                                                display: "flex",
                                                                gap: "10px",
                                                                alignItems: "flex-start",
                                                                margin: "16px 0"
                                                            }}
                                                        >
                                                            <input
                                                                type="checkbox"
                                                                checked={
                                                                    paymentConfirmed
                                                                }
                                                                disabled={locked}
                                                                onChange={event =>
                                                                    setPaymentConfirmed(
                                                                        event.target.checked
                                                                    )
                                                                }
                                                            />

                                                            <span>
                                                                I confirm that the
                                                                exact manual refund
                                                                amount of{" "}

                                                                <strong>
                                                                    {formatMoney(
                                                                        preview.refundAmount
                                                                    )}
                                                                </strong>

                                                                {" "}has been settled,
                                                                or no payment is due
                                                                for a zero-value refund.
                                                            </span>
                                                        </label>

                                                        {/* FINAL SUBMISSION */}

                                                        <button
                                                            type="button"
                                                            disabled={
                                                                locked ||
                                                                !paymentConfirmed ||
                                                                reason.trim().length < 3
                                                            }
                                                            onClick={
                                                                submitRefund
                                                            }
                                                            style={{
                                                                ...buttonStyle,
                                                                width: "100%",
                                                                opacity:
                                                                    locked ||
                                                                    !paymentConfirmed ||
                                                                    reason.trim().length < 3
                                                                        ? 0.5
                                                                        : 1
                                                            }}
                                                        >
                                                            {submitting
                                                                ? "Recording Refund..."
                                                                : "Record Refund"}
                                                        </button>
                                                    </div>
                                                )}
                                            </>
                                        )}
                                    </div>
                                )}
                            </Card>
                        </div>

                        {/* RETURN HISTORY */}

                        <ReturnHistory history={history} />
                    </>
                )}
            </div>
        </Page>
    );
}

// =============================================
// EXPORTED RETURNS PAGE
// =============================================

export function Returns() {
    const { data } = useStore();

    const shopId = data?.shop;
    const userId = data?.user?.id;

    if (!shopId || !userId) {
        return (
            <Page
                title="Returns & Refunds"
                subtitle="Manage product returns and refunds."
            >
                <Card title="Select a shop">
                    <Empty text="Select an active shop to continue." />
                </Card>
            </Page>
        );
    }

    return (
        <ReturnsWorkspace
            key={`${userId}:${shopId}`}
            shopId={shopId}
            userId={userId}
        />
    );
}

export default Returns;
