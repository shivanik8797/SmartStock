
import React, {
    useEffect,
    useRef,
    useState,
    useCallback
} from "react";

import {
    IndianRupee,
    Wallet,
    Users,
    Receipt,
    RefreshCw,
    TrendingUp,
    TrendingDown,
    ShoppingCart,
    ArrowDownLeft,
    AlertTriangle
} from "lucide-react";

import { Link } from "react-router-dom";

import {
    Page,
    Card,
    Empty,
    Status,
    Table
} from "../components.jsx";

import {
    api,
    getToken,
    useStore
} from "../services.jsx";

// =============================================
// CURRENCY AND DATE HELPERS
// =============================================

const currency = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR"
});

function money(value) {
    return currency.format(Number(value ?? 0) / 100);
}

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
        ? "—"
        : date.toLocaleString("en-IN", {
            dateStyle: "medium",
            timeStyle: "short"
        });
}

function paymentLabel(method) {
    return {
        cash: "Cash",
        upi: "UPI",
        credit: "Credit / Khata",
        mixed: "Mixed"
    }[method] || method || "—";
}

function transactionLabel(type) {
    return {
        sale: "Sale",
        purchase: "Purchase",
        expense: "Expense",
        payment: "Khata collection",
        return: "Refund"
    }[type] || type;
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

function sum(items, selector) {
    return items.reduce(
        (total, item) => total + selector(item),
        0
    );
}

// =============================================
// TRANSACTION AMOUNT HELPERS
// =============================================

function signedAmount(transaction) {
    if (Number.isSafeInteger(transaction.netAmount)) {
        return transaction.netAmount;
    }

    const amount = Number(transaction.amount || 0);

    return [
        "purchase",
        "expense",
        "return"
    ].includes(transaction.type)
        ? -Math.abs(amount)
        : amount;
}

// =============================================
// LEDGER API
// =============================================

function ledgerApi(shopId) {
    const base =
        `/shops/${encodeURIComponent(shopId)}`;

    return {

        getKhata() {
            return api(`${base}/khata`);
        },

        getTransactions() {
            return api(`${base}/transactions`);
        },

        collectPayment(saleId, payload) {
            return api(
                `${base}/sales/${encodeURIComponent(saleId)}/payments`,
                {
                    method: "POST",
                    body: JSON.stringify(payload)
                }
            );
        }

    };
}

// =============================================
// LIVE DATA HOOK
// =============================================

function useLedgerData(shopId, module) {
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [updatedAt, setUpdatedAt] = useState(null);

    const active = useRef(false);
    const sequence = useRef(0);

    const refresh = useCallback(async () => {
        const request = ++sequence.current;
        const token = getToken();

        setLoading(true);
        setError("");

        try {
            const client = ledgerApi(shopId);

            const response = module === "khata"
                ? await client.getKhata()
                : await client.getTransactions();

            if (
                !response ||
                typeof response !== "object"
            ) {
                throw new Error("Invalid ledger response.");
            }

            if (
                module === "khata" &&
                (
                    !Array.isArray(response.customers) ||
                    !Array.isArray(response.invoices) ||
                    !Array.isArray(response.recentPayments)
                )
            ) {
                throw new Error("Invalid Khata response.");
            }

            if (
                module === "transactions" &&
                !Array.isArray(response.transactions)
            ) {
                throw new Error(
                    "Invalid transaction response."
                );
            }

            if (
                active.current &&
                request === sequence.current &&
                token === getToken()
            ) {
                setResult(response);
                setUpdatedAt(new Date());
            }

        } catch (err) {
            if (
                active.current &&
                request === sequence.current
            ) {
                setResult(null);

                setError(
                    err.message ||
                    "Unable to load ledger data."
                );
            }

        } finally {
            if (
                active.current &&
                request === sequence.current
            ) {
                setLoading(false);
            }
        }

    }, [shopId, module]);

    useEffect(() => {
        active.current = true;

        setResult(null);

        if (shopId) {
            refresh();
        }

        return () => {
            active.current = false;
            sequence.current += 1;
        };

    }, [shopId, refresh]);

    return {
        result,
        loading,
        error,
        updatedAt,
        refresh
    };
}

// =============================================
// REUSABLE METRIC CARD
// =============================================

function Metric({
    title,
    value,
    description,
    icon: Icon,
    color
}) {
    return (
        <Card title={title}>

            <div className="line">

                <Icon size={24} color={color} />

                <h2 style={color ? { color } : undefined}>
                    {value}
                </h2>

            </div>

            <small>{description}</small>

        </Card>
    );
}

// =============================================
// CUSTOMER BALANCES
// =============================================

function CustomerBalances({
    customers,
    selectedCustomer,
    onSelect,
    disabled
}) {
    const [search, setSearch] = useState("");

    const filtered = customers.filter(customer =>
        String(customer.customerName || "")
            .toLowerCase()
            .includes(search.toLowerCase().trim())
    );

    return (
        <Card title="Customer outstanding balances">

            <div className="toolbar">

                <input
                    type="search"
                    placeholder="Search customers..."
                    value={search}
                    onChange={event =>
                        setSearch(event.target.value)
                    }
                    disabled={disabled}
                />

                <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onSelect("")}
                >
                    All customers
                </button>

            </div>

            {!filtered.length ? (
                <Empty text="No matching outstanding customer balances." />
            ) : (
                <Table headers={[
                    "Customer",
                    "Invoices",
                    "Paid",
                    "Outstanding",
                    "Action"
                ]}>

                    {filtered.map(customer => (
                        <tr key={customer.customerId}>

                            <td>
                                <strong>
                                    {customer.customerName}
                                </strong>
                            </td>

                            <td>
                                {customer.invoiceCount}
                            </td>

                            <td>
                                {money(customer.paid)}
                            </td>

                            <td style={{
                                color: "#F59E0B",
                                fontWeight: 600
                            }}>
                                {money(customer.outstanding)}
                            </td>

                            <td>
                                <button
                                    type="button"
                                    disabled={disabled}
                                    onClick={() =>
                                        onSelect(
                                            customer.customerId
                                        )
                                    }
                                >
                                    {selectedCustomer ===
                                        customer.customerId
                                        ? "Selected"
                                        : "View invoices"}
                                </button>
                            </td>

                        </tr>
                    ))}

                </Table>
            )}

        </Card>
    );
}

// =============================================
// OUTSTANDING INVOICES
// =============================================

function OutstandingInvoices({
    invoices,
    customerId,
    onSelect,
    disabled
}) {
    const filtered = customerId
        ? invoices.filter(
            invoice => invoice.customerId === customerId
        )
        : invoices;

    return (
        <Card title="Outstanding invoices">

            {!filtered.length ? (
                <Empty text="No outstanding invoices found." />
            ) : (
                <Table headers={[
                    "Invoice",
                    "Customer",
                    "Total",
                    "Paid",
                    "Due",
                    "Action"
                ]}>

                    {filtered.map(invoice => (
                        <tr key={invoice.id}>

                            <td>
                                {invoice.id.slice(0, 8)}
                                <small style={{
                                    display: "block"
                                }}>
                                    {formatDate(invoice.createdAt)}
                                </small>
                            </td>

                            <td>{invoice.customerName}</td>

                            <td>{money(invoice.total)}</td>

                            <td>{money(invoice.paid)}</td>

                            <td style={{
                                color: "#F59E0B",
                                fontWeight: 600
                            }}>
                                {money(invoice.outstanding)}
                            </td>

                            <td>
                                <button
                                    type="button"
                                    disabled={disabled}
                                    onClick={() =>
                                        onSelect(invoice)
                                    }
                                >
                                    Collect payment
                                </button>
                            </td>

                        </tr>
                    ))}

                </Table>
            )}

        </Card>
    );
}

// =============================================
// RECENT CUSTOMER PAYMENTS
// =============================================

function RecentPayments({ payments }) {
    return (
        <Card title="Recent Khata collections">

            {!payments.length ? (
                <Empty text="No customer payments recorded." />
            ) : (
                <Table headers={[
                    "Customer",
                    "Invoice",
                    "Date",
                    "Method",
                    "Collected"
                ]}>

                    {payments.map(payment => (
                        <tr key={payment.id}>

                            <td>{payment.name}</td>

                            <td>
                                {payment.details?.saleId
                                    ?.slice(0, 8) || "—"}
                            </td>

                            <td>
                                {formatDate(payment.createdAt)}
                            </td>

                            <td>
                                {paymentLabel(
                                    payment.details?.method
                                )}
                            </td>

                            <td style={{
                                color: "#10B981"
                            }}>
                                +{money(payment.amount)}
                            </td>

                        </tr>
                    ))}

                </Table>
            )}

            <Link
                to="/app/transactions"
                className="button"
            >
                View transaction history
            </Link>

        </Card>
    );
}

// =============================================
// KHATA PAYMENT WORKSPACE
// =============================================

function KhataWorkspace({ shopId, userId }) {
    const state = useLedgerData(shopId, "khata");

    const storageKey =
        `smartstock.payment.${userId}.${shopId}`;

    const [selectedCustomer, setSelectedCustomer] =
        useState("");

    const [selectedInvoice, setSelectedInvoice] =
        useState(null);

    const [amount, setAmount] =
        useState("");

    const [method, setMethod] =
        useState("cash");

    const [confirmed, setConfirmed] =
        useState(false);

    const [submitting, setSubmitting] =
        useState(false);

    const [paymentError, setPaymentError] =
        useState("");

    const [success, setSuccess] =
        useState("");

    const [pending, setPending] =
        useState(() => readPending(storageKey));

    const submitLock = useRef(false);

    const customers = state.result?.customers || [];
    const invoices = state.result?.invoices || [];
    const payments = state.result?.recentPayments || [];

    const ready =
        !state.loading && Boolean(state.result);

    const locked =
        submitting || Boolean(pending);

    function selectInvoice(invoice) {
        if (locked) return;

        setSelectedInvoice(invoice);

        setAmount(
            (invoice.outstanding / 100).toFixed(2)
        );

        setMethod("cash");
        setConfirmed(false);
        setPaymentError("");
        setSuccess("");
    }

    function closePayment() {
        if (locked) return;

        setSelectedInvoice(null);
        setAmount("");
        setConfirmed(false);
        setPaymentError("");
    }

    function clearCompletedPayment() {
        sessionStorage.removeItem(storageKey);

        setPending(null);
        setSelectedInvoice(null);
        setAmount("");
        setConfirmed(false);
    }

    // =========================================
    // EXECUTE EXISTING OR NEW PAYMENT
    // =========================================

    async function executePayment(request) {
        if (submitLock.current) return;

        submitLock.current = true;

        setSubmitting(true);
        setPaymentError("");
        setSuccess("");

        try {
            const result =
                await ledgerApi(shopId).collectPayment(
                    request.saleId,
                    request.payload
                );

            if (
                !result?.payment ||
                result.payment.id !==
                    request.payload.requestId
            ) {
                throw new Error(
                    "Payment result could not be verified."
                );
            }

            clearCompletedPayment();

            setSuccess(
                result.duplicate
                    ? "Existing payment verified. No duplicate payment created."
                    : `Payment recorded successfully: ${
                        money(result.payment.amount)
                    }`
            );

            await state.refresh();

        } catch (err) {
            setPaymentError(
                `${err.message || "Payment verification failed."} ` +
                "Do not collect the money again. " +
                "Retry the same saved request."
            );

        } finally {
            submitLock.current = false;
            setSubmitting(false);
        }
    }

    // =========================================
    // CREATE PAYMENT REQUEST
    // =========================================

    async function submitPayment(event) {
        event.preventDefault();

        if (
            locked ||
            submitLock.current ||
            !selectedInvoice
        ) return;

        setPaymentError("");

        const normalized = amount.trim();

        if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
            setPaymentError(
                "Enter a valid amount with up to two decimal places."
            );

            return;
        }

        const paymentAmount =
            Math.round(Number(normalized) * 100);

        if (
            !Number.isSafeInteger(paymentAmount) ||
            paymentAmount <= 0 ||
            paymentAmount > 100000000
        ) {
            setPaymentError("Invalid payment amount.");
            return;
        }

        const currentInvoice = invoices.find(
            invoice => invoice.id === selectedInvoice.id
        );

        if (
            !currentInvoice ||
            paymentAmount > currentInvoice.outstanding
        ) {
            setPaymentError(
                "Payment exceeds the current outstanding balance. Refresh the ledger."
            );

            return;
        }

        if (!confirmed) {
            setPaymentError(
                "Confirm that the manual payment was received."
            );

            return;
        }

        const savedRequest = {
            saleId: selectedInvoice.id,

            payload: {
                requestId: crypto.randomUUID(),
                amount: paymentAmount,
                method
            }
        };

        try {
            sessionStorage.setItem(
                storageKey,
                JSON.stringify(savedRequest)
            );
        } catch {
            setPaymentError(
                "Unable to save the payment request safely. Payment was not submitted."
            );

            return;
        }

        setPending(savedRequest);

        await executePayment(savedRequest);
    }

    // =========================================
    // VERIFY PENDING PAYMENT
    // =========================================

    function verifyPending() {
        if (!pending) return;

        const existing = payments.find(payment =>
            payment.id === pending.payload.requestId &&
            payment.details?.saleId === pending.saleId &&
            payment.amount === pending.payload.amount &&
            payment.details?.method === pending.payload.method
        );

        if (!existing) {
            setPaymentError(
                "Payment is not visible in the loaded history. " +
                "This does not prove failure. Retry the same saved request."
            );

            return;
        }

        clearCompletedPayment();
        setPaymentError("");

        setSuccess(
            `Existing payment verified: ${money(existing.amount)}`
        );
    }

    return (
        <Page
            title="Customer Khata"
            subtitle="Track outstanding invoices and record customer payments."
            action={
                <button
                    type="button"
                    disabled={state.loading || submitting}
                    onClick={state.refresh}
                >
                    <RefreshCw size={16} />
                    {" "}Refresh ledger
                </button>
            }
        >

            {state.error && (
                <p role="alert" style={{ color: "#EF4444" }}>
                    {state.error}
                </p>
            )}

            {paymentError && (
                <Card title="Payment notice">

                    <p role="alert" style={{
                        color: "#EF4444"
                    }}>
                        {paymentError}
                    </p>

                </Card>
            )}

            {success && (
                <p role="status" style={{
                    color: "#10B981"
                }}>
                    {success}
                </p>
            )}

            {pending && (
                <Card title="Pending payment request">

                    <p style={{ color: "#F59E0B" }}>
                        An earlier payment request needs
                        verification. Do not collect the
                        same payment again.
                    </p>

                    <p>
                        Amount:{" "}
                        <strong>
                            {money(pending.payload.amount)}
                        </strong>
                    </p>

                    <small>
                        Request ID: {pending.payload.requestId}
                    </small>

                    <div className="toolbar">

                        <button
                            type="button"
                            disabled={submitting}
                            onClick={() =>
                                executePayment(pending)
                            }
                        >
                            {submitting
                                ? "Verifying..."
                                : "Retry same request"}
                        </button>

                        <button
                            type="button"
                            disabled={submitting || state.loading}
                            onClick={verifyPending}
                        >
                            Verify in history
                        </button>

                    </div>

                </Card>
            )}

            <div className="grid three">

                <Metric
                    title="Total outstanding"
                    value={
                        ready
                            ? money(
                                state.result.totalOutstanding
                            )
                            : "—"
                    }
                    description="Remaining customer dues"
                    icon={Wallet}
                    color="#F59E0B"
                />

                <Metric
                    title="Customers with dues"
                    value={
                        ready
                            ? state.result.customerCount
                            : "—"
                    }
                    description="Customers with unpaid balances"
                    icon={Users}
                />

                <Metric
                    title="Outstanding invoices"
                    value={
                        ready
                            ? state.result.unpaidInvoiceCount
                            : "—"
                    }
                    description="Invoices awaiting payment"
                    icon={Receipt}
                />

            </div>

            {state.loading && (
                <p role="status">Loading customer ledger...</p>
            )}

            {ready && (
                <>

                    <CustomerBalances
                        customers={customers}
                        selectedCustomer={selectedCustomer}
                        disabled={locked}
                        onSelect={setSelectedCustomer}
                    />

                    <OutstandingInvoices
                        invoices={invoices}
                        customerId={selectedCustomer}
                        disabled={locked}
                        onSelect={selectInvoice}
                    />

                    {selectedInvoice && !pending && (
                        <Card title="Record customer payment">

                            <form onSubmit={submitPayment}>

                                <div className="grid two">

                                    <div>

                                        <small>Customer</small>

                                        <h3>
                                            {selectedInvoice.customerName}
                                        </h3>

                                    </div>

                                    <div>

                                        <small>Outstanding balance</small>

                                        <h3 style={{
                                            color: "#F59E0B"
                                        }}>
                                            {money(
                                                selectedInvoice.outstanding
                                            )}
                                        </h3>

                                    </div>

                                </div>

                                <label>
                                    Amount received (₹)

                                    <input
                                        type="number"
                                        min="0.01"
                                        max={
                                            selectedInvoice.outstanding / 100
                                        }
                                        step="0.01"
                                        value={amount}
                                        required
                                        disabled={locked}
                                        onChange={event => {
                                            setAmount(
                                                event.target.value
                                            );

                                            setConfirmed(false);
                                        }}
                                    />
                                </label>

                                <label>
                                    Payment method

                                    <select
                                        value={method}
                                        disabled={locked}
                                        onChange={event => {
                                            setMethod(
                                                event.target.value
                                            );

                                            setConfirmed(false);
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

                                <p className="local-note">
                                    SmartStock records manually
                                    received payments. It does
                                    not initiate a UPI transfer.
                                </p>

                                <label style={{
                                    display: "flex",
                                    gap: 10,
                                    alignItems: "center",
                                    margin: "16px 0"
                                }}>

                                    <input
                                        type="checkbox"
                                        checked={confirmed}
                                        disabled={locked}
                                        onChange={event =>
                                            setConfirmed(
                                                event.target.checked
                                            )
                                        }
                                    />

                                    I confirm that the payment
                                    has been received.

                                </label>

                                <div className="toolbar">

                                    <button
                                        type="submit"
                                        disabled={
                                            locked || !confirmed
                                        }
                                    >
                                        {submitting
                                            ? "Recording..."
                                            : "Record payment"}
                                    </button>

                                    <button
                                        type="button"
                                        disabled={locked}
                                        onClick={closePayment}
                                    >
                                        Cancel
                                    </button>

                                </div>

                            </form>

                        </Card>
                    )}

                    <RecentPayments payments={payments} />

                </>
            )}

            {state.updatedAt && ready && (
                <small>
                    Last synchronized:{" "}
                    {formatDate(state.updatedAt)}
                </small>
            )}

        </Page>
    );
}

// =============================================
// TRANSACTION FILTERS
// =============================================

const transactionFilters = [
    { value: "all", label: "All transactions" },
    { value: "sale", label: "Sales" },
    { value: "purchase", label: "Purchases" },
    { value: "expense", label: "Expenses" },
    { value: "payment", label: "Khata collections" },
    { value: "return", label: "Refunds" }
];

// =============================================
// TRANSACTION SUMMARY
// =============================================

function TransactionSummary({ transactions }) {

    function totalFor(type) {
        return sum(
            transactions.filter(
                transaction => transaction.type === type
            ),
            transaction =>
                Math.abs(Number(transaction.amount || 0))
        );
    }

    const sales = totalFor("sale");

    const purchases = totalFor("purchase");

    const expenses = totalFor("expense");

    const collections = totalFor("payment");

    const refunds = totalFor("return");

    const netSales = sales - refunds;

    return (
        <>

            <div className="grid three">

                <Metric
                    title="Gross sales"
                    value={money(sales)}
                    description="Original sales invoice value"
                    icon={IndianRupee}
                />

                <Metric
                    title="Total refunds"
                    value={money(refunds)}
                    description="Recorded return payments"
                    icon={ArrowDownLeft}
                    color="#EF4444"
                />

                <Metric
                    title="Net sales"
                    value={money(netSales)}
                    description="Gross sales minus recorded refunds"
                    icon={TrendingUp}
                    color={
                        netSales < 0
                            ? "#EF4444"
                            : "#10B981"
                    }
                />

                <Metric
                    title="Purchases"
                    value={money(purchases)}
                    description="Recorded stock purchases"
                    icon={ShoppingCart}
                />

                <Metric
                    title="Expenses"
                    value={money(expenses)}
                    description="Recorded operating expenses"
                    icon={TrendingDown}
                />

                <Metric
                    title="Khata collections"
                    value={money(collections)}
                    description="Later payments against credit invoices"
                    icon={Wallet}
                    color="#10B981"
                />

            </div>

            <Card title="Transaction reporting">

                <div className="line">

                    <AlertTriangle
                        size={20}
                        color="#F59E0B"
                    />

                    <strong>
                        Invoice values and payment collections
                        are different financial measures.
                    </strong>

                </div>

                <p className="local-note">
                    Sales represent original invoice totals,
                    including credit sales. Khata collections
                    are later payments against those invoices.
                    They are not additional sales revenue.
                </p>

                <p className="local-note">
                    These summaries describe loaded transaction
                    records, not complete cash flow or lifetime
                    business profit.
                </p>

            </Card>

        </>
    );
}

// =============================================
// TRANSACTION HISTORY WORKSPACE
// =============================================

function TransactionsWorkspace({ shopId }) {
    const state = useLedgerData(
        shopId,
        "transactions"
    );

    const [filter, setFilter] = useState("all");
    const [search, setSearch] = useState("");
    const [method, setMethod] = useState("all");

    const transactions =
        state.result?.transactions || [];

    const limit =
        state.result?.limit ?? 200;

    const ready =
        !state.loading &&
        Boolean(state.result);

    const filtered = transactions.filter(transaction => {
        if (
            filter !== "all" &&
            transaction.type !== filter
        ) {
            return false;
        }

        if (
            method !== "all" &&
            transaction.method !== method
        ) {
            return false;
        }

        const searchable = [
            transaction.id,
            transaction.reference,
            transaction.name,
            transaction.type,
            transactionLabel(transaction.type),
            transaction.method,
            transaction.customerId
        ].join(" ").toLowerCase();

        return searchable.includes(
            search.toLowerCase().trim()
        );
    });

    const filteredRefunds = sum(
        filtered.filter(
            item => item.type === "return"
        ),
        item => Math.abs(Number(item.amount || 0))
    );

    return (
        <Page
            title="Transaction history"
            subtitle="Monitor sales, purchases, expenses, collections and refunds."
            action={
                <button
                    type="button"
                    disabled={state.loading}
                    onClick={state.refresh}
                >
                    <RefreshCw size={16} />
                    {" "}Refresh transactions
                </button>
            }
        >

            {state.error && (
                <p role="alert" style={{
                    color: "#EF4444"
                }}>
                    {state.error}
                </p>
            )}

            {state.loading && (
                <p role="status">
                    Loading transaction history...
                </p>
            )}

            {ready && (
                <>

                    <TransactionSummary
                        transactions={transactions}
                    />

                    <Card title="Business transactions">

                        <div className="toolbar">

                            <input
                                type="search"
                                placeholder="Search transactions..."
                                value={search}
                                onChange={event =>
                                    setSearch(event.target.value)
                                }
                            />

                            <select
                                aria-label="Transaction type"
                                value={filter}
                                onChange={event =>
                                    setFilter(event.target.value)
                                }
                            >

                                {transactionFilters.map(item => (
                                    <option
                                        key={item.value}
                                        value={item.value}
                                    >
                                        {item.label}
                                    </option>
                                ))}

                            </select>

                            <select
                                aria-label="Payment method"
                                value={method}
                                onChange={event =>
                                    setMethod(event.target.value)
                                }
                            >
                                <option value="all">
                                    All payment methods
                                </option>

                                <option value="cash">
                                    Cash
                                </option>

                                <option value="upi">
                                    UPI
                                </option>

                                <option value="credit">
                                    Credit / Khata
                                </option>

                                <option value="mixed">
                                    Mixed
                                </option>

                            </select>

                            <button
                                type="button"
                                onClick={() => {
                                    setSearch("");
                                    setFilter("all");
                                    setMethod("all");
                                }}
                            >
                                Clear filters
                            </button>

                        </div>

                        <div className="line">

                            <small>
                                Showing {filtered.length} of{" "}
                                {transactions.length} transactions
                            </small>

                            {filter === "return" && (
                                <strong style={{
                                    color: "#EF4444"
                                }}>
                                    Refunds: {money(filteredRefunds)}
                                </strong>
                            )}

                        </div>

                        {!filtered.length ? (

                            <Empty text="No matching transactions found." />

                        ) : (

                            <Table headers={[
                                "Reference",
                                "Date",
                                "Type",
                                "Description",
                                "Payment method",
                                "Amount"
                            ]}>

                                {filtered.map(transaction => {

                                    const amount =
                                        signedAmount(transaction);

                                    const isOutflow =
                                        amount < 0 ||
                                        transaction.type === "return";

                                    return (
                                        <tr key={
                                            `${transaction.type}:${transaction.id}`
                                        }>

                                            <td>

                                                <strong>
                                                    {transaction.id.slice(0, 8)}
                                                </strong>

                                                {transaction.reference && (
                                                    <small style={{
                                                        display: "block"
                                                    }}>
                                                        Invoice:{" "}
                                                        {transaction.reference.slice(0, 8)}
                                                    </small>
                                                )}

                                            </td>

                                            <td>
                                                {formatDate(
                                                    transaction.createdAt
                                                )}
                                            </td>

                                            <td>

                                                {transaction.type === "return" ? (
                                                    <span style={{
                                                        color: "#EF4444",
                                                        fontWeight: 600
                                                    }}>
                                                        Refund
                                                    </span>
                                                ) : (
                                                    <Status
                                                        value={
                                                            transactionLabel(
                                                                transaction.type
                                                            )
                                                        }
                                                    />
                                                )}

                                            </td>

                                            <td>
                                                {transaction.name || "—"}
                                            </td>

                                            <td>
                                                {paymentLabel(
                                                    transaction.method
                                                )}
                                            </td>

                                            <td style={{
                                                color: isOutflow
                                                    ? "#EF4444"
                                                    : "#10B981",
                                                fontWeight: 600,
                                                whiteSpace: "nowrap"
                                            }}>

                                                {amount < 0
                                                    ? `−${money(Math.abs(amount))}`
                                                    : money(amount)}

                                            </td>

                                        </tr>
                                    );
                                })}

                            </Table>

                        )}

                        <p className="local-note">
                            Showing up to {limit} latest
                            transactions. Summary values refer
                            to loaded records before filtering.
                        </p>

                        {transactions.length >= limit && (
                            <p style={{ color: "#F59E0B" }}>
                                Transaction history limit
                                reached. Older transactions
                                may not be included.
                            </p>
                        )}

                    </Card>

                </>
            )}

            <div className="toolbar">

                <Link
                    to="/app/khata"
                    className="button"
                >
                    Customer Khata
                </Link>

                <Link
                    to="/app/returns"
                    className="button"
                >
                    Returns and refunds
                </Link>

                <Link
                    to="/app/analytics"
                    className="button"
                >
                    Open analytics
                </Link>

            </div>

            {state.updatedAt && ready && (
                <small>
                    Last synchronized:{" "}
                    {formatDate(state.updatedAt)}
                </small>
            )}

        </Page>
    );
}

// =============================================
// EXPORTED KHATA PAGE
// =============================================

export function Khata() {
    const { data } = useStore();

    if (!data.shop || !data.user?.id) {
        return (
            <Page title="Customer Khata">

                <Empty text="Select an active shop first." />

            </Page>
        );
    }

    return (
        <KhataWorkspace
            key={`${data.user.id}:${data.shop}`}
            shopId={data.shop}
            userId={data.user.id}
        />
    );
}

// =============================================
// EXPORTED TRANSACTIONS PAGE
// =============================================

export function Transactions() {
    const { data } = useStore();

    if (!data.shop || !data.user?.id) {
        return (
            <Page title="Transaction history">

                <Empty text="Select an active shop first." />

            </Page>
        );
    }

    return (
        <TransactionsWorkspace
            key={`${data.user.id}:${data.shop}`}
            shopId={data.shop}
        />
    );
}
