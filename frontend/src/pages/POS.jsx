
import React, {
    useEffect,
    useRef,
    useState
} from "react";

import {
    Search,
    ShoppingCart,
    Plus,
    Minus,
    Trash2,
    Receipt,
    Printer,
    RefreshCw
} from "lucide-react";

import {
    Card,
    Empty,
    Field,
    Page,
    Status,
    Table
} from "../components.jsx";

import { money } from "../domain.js";

import {
    shopApi,
    useStore
} from "../services.jsx";

// =========================================
// CURRENCY AND PAYMENT UTILITIES
// =========================================

const formatMoney = amount =>
    money(amount / 100);

const paymentMethods = [
    ["cash", "Cash"],
    ["upi", "UPI"],
    ["credit", "Credit / Khata"],
    ["mixed", "Mixed payment"]
];

function paymentLabel(method) {
    return paymentMethods.find(
        item => item[0] === method
    )?.[1] || method;
}

function calculateLine(product, quantity) {
    const subtotal = product.price * quantity;

    const tax = Math.round(
        subtotal * product.taxBps / 10000
    );

    return {
        productId: product.id,
        name: product.name,
        price: product.price,
        quantity,
        subtotal,
        tax,
        taxBps: product.taxBps,
        amount: subtotal + tax
    };
}

function toPaise(value) {
    if (!/^\d+(?:\.\d{1,2})?$/.test(String(value))) {
        throw new Error(
            "Enter a valid payment amount."
        );
    }

    const amount = Math.round(Number(value) * 100);

    if (
        !Number.isSafeInteger(amount) ||
        amount > 100000000
    ) {
        throw new Error(
            "Payment amount exceeds the supported limit."
        );
    }

    return amount;
}

// =========================================
// RECEIPT COMPONENT
// =========================================

function SaleReceipt({ sale, shop, onClose }) {
    if (!sale) return null;

    const subtotal = sale.lines.reduce(
        (sum, line) =>
            sum + line.price * line.quantity,
        0
    );

    const tax = sale.total - subtotal;

    const outstanding =
        sale.total - sale.paid;

    return (
        <div className="print-area">
            <Card title={shop?.name || "SmartStock"}>

                <div className="line">
                    <Receipt size={24} />

                    <h3>Sales receipt</h3>
                </div>

                <p>Reference: {sale.id}</p>

                <p>
                    Date: {
                        new Date(
                            sale.createdAt
                        ).toLocaleString("en-IN")
                    }
                </p>

                <p>
                    Payment: {
                        paymentLabel(sale.method)
                    }
                </p>

                <Table
                    headers={[
                        "Product",
                        "Quantity",
                        "Unit price",
                        "GST / Tax",
                        "Amount"
                    ]}
                >
                    {sale.lines.map((line, index) => (
                        <tr key={index}>
                            <td>{line.name}</td>

                            <td>{line.quantity}</td>

                            <td>
                                {formatMoney(line.price)}
                            </td>

                            <td>
                                {line.taxBps / 100}%
                            </td>

                            <td>
                                {formatMoney(line.amount)}
                            </td>
                        </tr>
                    ))}
                </Table>

                <div className="line">
                    <span>Subtotal</span>

                    <strong>
                        {formatMoney(subtotal)}
                    </strong>
                </div>

                <div className="line">
                    <span>Tax</span>

                    <strong>
                        {formatMoney(tax)}
                    </strong>
                </div>

                <div className="line">
                    <span>Total</span>

                    <h2>
                        {formatMoney(sale.total)}
                    </h2>
                </div>

                <div className="line">
                    <span>Amount paid</span>

                    <strong>
                        {formatMoney(sale.paid)}
                    </strong>
                </div>

                <div className="line">
                    <span>Outstanding balance</span>

                    <strong>
                        {formatMoney(outstanding)}
                    </strong>
                </div>

                <Status
                    value={
                        outstanding === 0
                            ? "Paid"
                            : sale.paid === 0
                                ? "Unpaid"
                                : "Partially paid"
                    }
                />

                <p>Thank you for your purchase.</p>

                <button
                    type="button"
                    onClick={() => window.print()}
                >
                    <Printer size={18} />

                    {" "}Print / Save PDF
                </button>

                <button
                    type="button"
                    onClick={onClose}
                >
                    Close receipt
                </button>
            </Card>
        </div>
    );
}

// =========================================
// UNIVERSAL POS PAGE
// =========================================

export function POS() {
    const { data } = useStore();

    const shopId = data.shop;

    const activeShop = data.shops.find(
        shop => shop.id === shopId
    );

    // Preserve a checkout request across page refreshes.
    // Retrying the same request ID prevents duplicate sales.

    const pendingKey =
        `smartstock.checkout.${data.user?.id}.${shopId}`;

    const [pending, setPending] = useState(() => {
        try {
            return JSON.parse(
                sessionStorage.getItem(pendingKey) ||
                "null"
            );
        } catch {
            return null;
        }
    });

    const [products, setProducts] = useState([]);
    const [customers, setCustomers] = useState([]);

    const [cart, setCart] = useState({});
    const [query, setQuery] = useState("");

    const [method, setMethod] = useState("cash");

    const [customerId, setCustomerId] = useState("");
    const [paidAmount, setPaidAmount] = useState("");

    const [loading, setLoading] = useState(true);
    const [ready, setReady] = useState(false);
    const [busy, setBusy] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [receipt, setReceipt] = useState(null);

    const active = useRef(false);
    const locked = useRef(false);
    const sequence = useRef(0);

    // =====================================
    // LOAD PRODUCTS AND CUSTOMERS
    // =====================================

    async function loadWorkspace() {
        const request = ++sequence.current;

        setLoading(true);
        setReady(false);
        setError("");

        try {
            const client = shopApi(shopId);

            const [productList, customerList] =
                await Promise.all([
                    client.getProducts(),
                    client.getRecords("customer")
                ]);

            if (
                !Array.isArray(productList) ||
                !Array.isArray(customerList)
            ) {
                throw new Error(
                    "Invalid workspace response."
                );
            }

            if (
                active.current &&
                request === sequence.current
            ) {
                setProducts(productList);
                setCustomers(customerList);
                setReady(true);
            }
        } catch (err) {
            if (
                active.current &&
                request === sequence.current
            ) {
                setError(err.message);
            }
        } finally {
            if (
                active.current &&
                request === sequence.current
            ) {
                setLoading(false);
            }
        }
    }

    useEffect(() => {
        active.current = true;

        loadWorkspace();

        return () => {
            active.current = false;
            sequence.current += 1;
        };
    }, [shopId]);

    // =====================================
    // PRODUCT SEARCH
    // =====================================

    const filteredProducts = products.filter(product => {
        const text = [
            product.name,
            product.sku,
            product.barcode || "",
            product.category || ""
        ].join(" ").toLowerCase();

        return text.includes(
            query.trim().toLowerCase()
        );
    });

    const cartDisabled =
        busy || loading || !ready || Boolean(pending);

    // =====================================
    // CART MANAGEMENT
    // =====================================

    function addProduct(product) {
        if (cartDisabled) return;

        setCart(previous => {
            const quantity = previous[product.id] || 0;

            if (
                quantity >= product.quantity ||
                quantity >= 100000
            ) {
                return previous;
            }

            if (
                !quantity &&
                Object.keys(previous).length >= 100
            ) {
                return previous;
            }

            return {
                ...previous,
                [product.id]: quantity + 1
            };
        });

        setError("");
    }

    function updateQuantity(productId, quantity) {
        if (cartDisabled) return;

        const product = products.find(
            item => item.id === productId
        );

        if (
            !product ||
            !Number.isInteger(quantity) ||
            quantity < 0 ||
            quantity > product.quantity ||
            quantity > 100000
        ) {
            return;
        }

        setCart(previous => {
            const updated = { ...previous };

            if (quantity === 0) {
                delete updated[productId];
            } else {
                updated[productId] = quantity;
            }

            return updated;
        });
    }

    function removeProduct(productId) {
        if (cartDisabled) return;

        setCart(previous => {
            const updated = { ...previous };

            delete updated[productId];

            return updated;
        });
    }

    // Barcode scanners operating as keyboards
    // can submit their barcode using Enter.

    function handleBarcode(event) {
        event.preventDefault();

        if (cartDisabled || !query.trim()) {
            return;
        }

        const code = query.trim();

        const product = products.find(item =>
            item.barcode === code ||
            item.sku === code
        );

        if (!product) {
            setError(
                "No matching SKU or barcode found."
            );

            return;
        }

        if (
            product.quantity <=
            (cart[product.id] || 0)
        ) {
            setError(
                "Insufficient stock."
            );

            return;
        }

        addProduct(product);

        setQuery("");
    }

    // =====================================
    // BILL CALCULATIONS
    // =====================================

    const lines = products
        .filter(product => cart[product.id] > 0)
        .map(product =>
            calculateLine(
                product,
                cart[product.id]
            )
        );

    const subtotal = lines.reduce(
        (sum, line) => sum + line.subtotal,
        0
    );

    const tax = lines.reduce(
        (sum, line) => sum + line.tax,
        0
    );

    const total = subtotal + tax;

    const itemCount = lines.reduce(
        (sum, line) => sum + line.quantity,
        0
    );

    const estimatedPaid =
        method === "credit"
            ? 0
            : method === "mixed"
                ? Math.round(
                    Number(paidAmount || 0) * 100
                )
                : total;

    // =====================================
    // SUBMIT ACTUAL CHECKOUT
    // =====================================

    async function submitCheckout(payload) {
        if (locked.current) return;

        locked.current = true;

        setBusy(true);
        setError("");
        setSuccess("");

        const retrying = Boolean(pending);

        try {
            sessionStorage.setItem(
                pendingKey,
                JSON.stringify(payload)
            );

            setPending(payload);

            // The backend calculates final prices,
            // verifies stock and records the transaction.

            const sale = await shopApi(
                shopId
            ).createSale(payload);

            if (
                !sale?.id ||
                !Array.isArray(sale.lines)
            ) {
                throw new Error(
                    "Checkout response could not be verified."
                );
            }

            sessionStorage.removeItem(pendingKey);

            if (!active.current) return;

            setPending(null);
            setCart({});
            setPaidAmount("");
            setCustomerId("");
            setMethod("cash");

            setReceipt(sale);

            setSuccess(
                "Sale completed. Inventory updated successfully."
            );

            await loadWorkspace();

        } catch (err) {
            if (!active.current) return;

            // A confirmed rejection of the first attempt
            // permits correction and a new checkout.

            if (
                !retrying &&
                [400, 404, 409].includes(err.status)
            ) {
                sessionStorage.removeItem(pendingKey);

                setPending(null);

                setError(
                    `${err.message}. Refresh stock and correct the bill.`
                );

                await loadWorkspace();

                if (active.current) {
                    setError(err.message);
                }
            } else {
                setError(
                    `${err.message}. Retry the saved checkout instead of creating another bill.`
                );
            }
        } finally {
            locked.current = false;

            if (active.current) {
                setBusy(false);
            }
        }
    }

    function checkout(event) {
        event.preventDefault();

        if (cartDisabled || locked.current) {
            return;
        }

        try {
            if (!lines.length) {
                throw new Error(
                    "Add products to the cart."
                );
            }

            if (
                lines.length !== Object.keys(cart).length
            ) {
                throw new Error(
                    "A cart product is no longer available."
                );
            }

            for (const line of lines) {
                const product = products.find(
                    item => item.id === line.productId
                );

                if (
                    !product ||
                    line.quantity > product.quantity
                ) {
                    throw new Error(
                        `Insufficient stock: ${line.name}`
                    );
                }
            }

            if (total > 2147483647) {
                throw new Error(
                    "Bill exceeds the supported amount."
                );
            }

            let paid = total;

            if (method === "credit") {
                paid = 0;
            }

            if (method === "mixed") {
                paid = toPaise(paidAmount);
            }

            if (paid > total || paid > 100000000) {
                throw new Error(
                    "Invalid payment amount."
                );
            }

            if (paid < total && !customerId) {
                throw new Error(
                    "Select a customer for credit or partial payment."
                );
            }

            const payload = {
                requestId: crypto.randomUUID(),

                items: lines.map(line => ({
                    productId: line.productId,
                    quantity: line.quantity
                })),

                paid,
                method,

                ...(customerId
                    ? { customerId }
                    : {})
            };

            submitCheckout(payload);

        } catch (err) {
            setError(err.message);
        }
    }

    // =====================================
    // POS USER INTERFACE
    // =====================================

    return (
        <Page
            title="Universal POS"
            subtitle="Create sales, record payments and manage stock in real time."
            action={
                <button
                    type="button"
                    disabled={busy || loading}
                    onClick={loadWorkspace}
                >
                    <RefreshCw size={16} />

                    {" "}Refresh stock
                </button>
            }
        >
            {error && (
                <p role="alert">{error}</p>
            )}

            {success && (
                <p role="status">{success}</p>
            )}

            {loading && (
                <p role="status">
                    Loading products...
                </p>
            )}

            {pending && (
                <Card title="Unconfirmed checkout">
                    <p>
                        A checkout request is awaiting
                        confirmation. Retry the same request
                        to prevent a duplicate sale.
                    </p>

                    <p>
                        Reference: {pending.requestId}
                    </p>

                    <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                            submitCheckout(pending)
                        }
                    >
                        {busy
                            ? "Processing..."
                            : "Retry saved checkout"}
                    </button>
                </Card>
            )}

            <div className="grid two">

                {/* PRODUCT SELECTION */}

                <Card title="Select products">
                    <form
                        className="toolbar"
                        onSubmit={handleBarcode}
                    >
                        <Search size={20} />

                        <input
                            aria-label="Product search"
                            placeholder="Search or scan barcode..."
                            disabled={cartDisabled}
                            value={query}
                            onChange={event =>
                                setQuery(event.target.value)
                            }
                        />
                    </form>

                    {ready &&
                        filteredProducts.length === 0 && (
                            <Empty
                                text="No matching products. Add products to your inventory first."
                            />
                        )}

                    {ready && filteredProducts.map(product => (
                        <div
                            className="line"
                            key={product.id}
                        >
                            <div>
                                <strong>
                                    {product.name}
                                </strong>

                                <small>
                                    SKU: {product.sku}
                                </small>

                                <p>
                                    {
                                        formatMoney(
                                            product.price
                                        )
                                    }
                                    {" · "}
                                    {product.quantity}
                                    {" available"}
                                </p>

                                {product.quantity === 0 && (
                                    <Status value="Out of stock" />
                                )}
                            </div>

                            <button
                                type="button"
                                disabled={
                                    cartDisabled ||
                                    (cart[product.id] || 0) >=
                                        product.quantity
                                }
                                onClick={() =>
                                    addProduct(product)
                                }
                            >
                                <Plus size={18} />

                                {" "}Add
                            </button>
                        </div>
                    ))}
                </Card>

                {/* SHOPPING CART */}

                <Card title="Current bill">
                    <div className="line">
                        <ShoppingCart size={22} />

                        <strong>
                            {itemCount} items
                        </strong>
                    </div>

                    {!lines.length && (
                        <Empty text="Your cart is empty." />
                    )}

                    {lines.map(line => (
                        <div
                            className="line"
                            key={line.productId}
                        >
                            <div>
                                <strong>
                                    {line.name}
                                </strong>

                                <small>
                                    {formatMoney(line.price)}
                                    {" · "}
                                    Tax {line.taxBps / 100}%
                                </small>
                            </div>

                            <button
                                type="button"
                                disabled={cartDisabled}
                                aria-label={`Decrease ${line.name}`}
                                onClick={() =>
                                    updateQuantity(
                                        line.productId,
                                        line.quantity - 1
                                    )
                                }
                            >
                                <Minus size={16} />
                            </button>

                            <span>
                                {line.quantity}
                            </span>

                            <button
                                type="button"
                                disabled={
                                    cartDisabled ||
                                    line.quantity >=
                                        (
                                            products.find(
                                                item =>
                                                    item.id ===
                                                    line.productId
                                            )?.quantity || 0
                                        )
                                }
                                aria-label={`Increase ${line.name}`}
                                onClick={() =>
                                    updateQuantity(
                                        line.productId,
                                        line.quantity + 1
                                    )
                                }
                            >
                                <Plus size={16} />
                            </button>

                            <strong>
                                {formatMoney(line.amount)}
                            </strong>

                            <button
                                type="button"
                                className="icon"
                                disabled={cartDisabled}
                                aria-label={`Remove ${line.name}`}
                                onClick={() =>
                                    removeProduct(
                                        line.productId
                                    )
                                }
                            >
                                <Trash2 size={18} />
                            </button>
                        </div>
                    ))}

                    {/* BILL SUMMARY */}

                    <div className="line">
                        <span>Subtotal</span>

                        <strong>
                            {formatMoney(subtotal)}
                        </strong>
                    </div>

                    <div className="line">
                        <span>GST / Tax</span>

                        <strong>
                            {formatMoney(tax)}
                        </strong>
                    </div>

                    <div className="line">
                        <span>Estimated total</span>

                        <h2>
                            {formatMoney(total)}
                        </h2>
                    </div>

                    {/* PAYMENT FORM */}

                    <form onSubmit={checkout}>
                        <label>
                            Customer

                            <select
                                disabled={cartDisabled}
                                value={customerId}
                                onChange={event =>
                                    setCustomerId(
                                        event.target.value
                                    )
                                }
                            >
                                <option value="">
                                    Walk-in customer
                                </option>

                                {customers.map(customer => (
                                    <option
                                        key={customer.id}
                                        value={customer.id}
                                    >
                                        {customer.name}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label>
                            Payment method

                            <select
                                disabled={cartDisabled}
                                value={method}
                                onChange={event =>
                                    setMethod(
                                        event.target.value
                                    )
                                }
                            >
                                {paymentMethods.map(
                                    ([value, label]) => (
                                        <option
                                            key={value}
                                            value={value}
                                        >
                                            {label}
                                        </option>
                                    )
                                )}
                            </select>
                        </label>

                        {method === "mixed" && (
                            <Field
                                label="Amount received (₹)"
                                type="number"
                                min="0"
                                max={total / 100}
                                step="0.01"
                                required
                                disabled={cartDisabled}
                                value={paidAmount}
                                onChange={event =>
                                    setPaidAmount(
                                        event.target.value
                                    )
                                }
                            />
                        )}

                        <div className="line">
                            <span>Amount paid</span>

                            <strong>
                                {formatMoney(estimatedPaid)}
                            </strong>
                        </div>

                        <div className="line">
                            <span>Outstanding balance</span>

                            <strong>
                                {formatMoney(
                                    Math.max(
                                        0,
                                        total - estimatedPaid
                                    )
                                )}
                            </strong>
                        </div>

                        {estimatedPaid < total &&
                            !customerId && (
                                <p role="alert">
                                    A customer record is
                                    required for credit sales.
                                </p>
                            )}

                        <p>
                            Record only payments actually
                            received from the customer.
                        </p>

                        <button
                            type="submit"
                            disabled={
                                cartDisabled ||
                                !lines.length ||
                                (
                                    estimatedPaid < total &&
                                    !customerId
                                )
                            }
                        >
                            {busy
                                ? "Processing sale..."
                                : "Complete sale"}
                        </button>

                        <button
                            type="button"
                            disabled={cartDisabled}
                            onClick={() => {
                                setCart({});
                                setError("");
                            }}
                        >
                            Clear cart
                        </button>
                    </form>
                </Card>
            </div>

            {/* SUCCESSFUL SALE RECEIPT */}

            {receipt && (
                <SaleReceipt
                    sale={receipt}
                    shop={activeShop}
                    onClose={() => setReceipt(null)}
                />
            )}
        </Page>
    );
}

// =========================================
// BILLING AND INVOICE HISTORY
// =========================================

export function Billing() {
    const { data } = useStore();

    const shopId = data.shop;

    const activeShop = data.shops.find(
        shop => shop.id === shopId
    );

    const [sales, setSales] = useState([]);

    const [selected, setSelected] = useState(null);

    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState("all");

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const active = useRef(false);
    const sequence = useRef(0);

    // =====================================
    // LOAD REAL SALES HISTORY
    // =====================================

    async function loadSales() {
        const request = ++sequence.current;

        setLoading(true);
        setError("");
        setSelected(null);

        try {
            const result = await shopApi(
                shopId
            ).getSales();

            if (!Array.isArray(result)) {
                throw new Error(
                    "Invalid sales response."
                );
            }

            if (
                active.current &&
                request === sequence.current
            ) {
                setSales(result);
            }
        } catch (err) {
            if (
                active.current &&
                request === sequence.current
            ) {
                setError(err.message);
                setSales([]);
            }
        } finally {
            if (
                active.current &&
                request === sequence.current
            ) {
                setLoading(false);
            }
        }
    }

    useEffect(() => {
        active.current = true;

        loadSales();

        return () => {
            active.current = false;
            sequence.current += 1;
        };
    }, [shopId]);

    // =====================================
    // INVOICE FILTERING
    // =====================================

    const filteredSales = sales.filter(sale => {
        const matchesSearch = [
            sale.id,
            sale.requestId,
            ...sale.lines.map(line => line.name)
        ].join(" ").toLowerCase().includes(
            query.trim().toLowerCase()
        );

        const matchesStatus =
            filter === "all" ||
            (
                filter === "paid" &&
                sale.paid === sale.total
            ) ||
            (
                filter === "unpaid" &&
                sale.paid < sale.total
            );

        return matchesSearch && matchesStatus;
    });

    const revenue = sales.reduce(
        (sum, sale) => sum + sale.total,
        0
    );

    const outstanding = sales.reduce(
        (sum, sale) =>
            sum + sale.total - sale.paid,
        0
    );

    // =====================================
    // BILLING USER INTERFACE
    // =====================================

    return (
        <Page
            title="Invoices"
            subtitle="View completed sales, payments and printable receipts."
            action={
                <button
                    type="button"
                    disabled={loading}
                    onClick={loadSales}
                >
                    <RefreshCw size={16} />

                    {" "}Refresh
                </button>
            }
        >
            {error && (
                <p role="alert">{error}</p>
            )}

            {loading && (
                <p role="status">
                    Loading sales history...
                </p>
            )}

            <div className="grid three">
                <Card title="Recent invoices">
                    <h2>
                        {loading || error
                            ? "—"
                            : sales.length}
                    </h2>
                </Card>

                <Card title="Recent sales value">
                    <h2>
                        {loading || error
                            ? "—"
                            : formatMoney(revenue)}
                    </h2>
                </Card>

                <Card title="Recent outstanding balance">
                    <h2>
                        {loading || error
                            ? "—"
                            : formatMoney(outstanding)}
                    </h2>
                </Card>
            </div>

            <div className="toolbar">
                <input
                    aria-label="Search invoices"
                    placeholder="Search reference or product..."
                    value={query}
                    onChange={event =>
                        setQuery(event.target.value)
                    }
                />

                <select
                    aria-label="Payment status"
                    value={filter}
                    onChange={event =>
                        setFilter(event.target.value)
                    }
                >
                    <option value="all">
                        All invoices
                    </option>

                    <option value="paid">
                        Paid
                    </option>

                    <option value="unpaid">
                        Outstanding
                    </option>
                </select>
            </div>

            <Card title="Sales history">
                <small>
                    Showing up to 500 recent transactions.
                </small>

                {!loading && !error && (
                    filteredSales.length === 0 ? (
                        <Empty
                            text="No matching invoices found."
                        />
                    ) : (
                        <Table
                            headers={[
                                "Reference",
                                "Date",
                                "Payment",
                                "Total",
                                "Paid",
                                "Status",
                                "Action"
                            ]}
                        >
                            {filteredSales.map(sale => (
                                <tr key={sale.id}>
                                    <td>
                                        {sale.id.slice(0, 8)}
                                    </td>

                                    <td>
                                        {
                                            new Date(
                                                sale.createdAt
                                            ).toLocaleString(
                                                "en-IN"
                                            )
                                        }
                                    </td>

                                    <td>
                                        {
                                            paymentLabel(
                                                sale.method
                                            )
                                        }
                                    </td>

                                    <td>
                                        {
                                            formatMoney(
                                                sale.total
                                            )
                                        }
                                    </td>

                                    <td>
                                        {
                                            formatMoney(
                                                sale.paid
                                            )
                                        }
                                    </td>

                                    <td>
                                        <Status
                                            value={
                                                sale.paid ===
                                                    sale.total
                                                    ? "Paid"
                                                    : sale.paid === 0
                                                        ? "Unpaid"
                                                        : "Partially paid"
                                            }
                                        />
                                    </td>

                                    <td>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setSelected(sale)
                                            }
                                        >
                                            <Receipt size={16} />

                                            {" "}View
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </Table>
                    )
                )}
            </Card>

            {selected && (
                <SaleReceipt
                    sale={selected}
                    shop={activeShop}
                    onClose={() => setSelected(null)}
                />
            )}
        </Page>
    );
}
