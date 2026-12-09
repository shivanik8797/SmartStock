
import React, {
    useEffect,
    useRef,
    useState
} from "react";

import {
    Card,
    Empty,
    Field,
    Page,
    Status,
    Table
} from "../components.jsx";

import { money } from "../domain.js";
import { shopApi, useStore } from "../services.jsx";

// =========================================
// INITIAL FORM CONFIGURATION
// =========================================

const emptyProduct = {
    name: "",
    sku: "",
    barcode: "",
    category: "",
    price: "",
    cost: "",
    quantity: "0",
    reorder: "5",
    tax: "0",
    expiry: "",
    unit: "",
    batch: "",
    variant: "",
    serial: "",
    warranty: ""
};

const emptyAdjustment = {
    productId: "",
    delta: "",
    reason: ""
};

const emptyPurchase = {
    productId: "",
    quantity: "1",
    unitCost: "",
    supplier: ""
};

const attributeFields = [
    "unit",
    "batch",
    "variant",
    "serial",
    "warranty"
];

const labels = {
    name: "Product name",
    sku: "SKU",
    barcode: "Barcode",
    category: "Category",
    price: "Selling price (₹)",
    cost: "Cost price (₹)",
    quantity: "Opening stock",
    reorder: "Reorder threshold",
    tax: "GST / Tax (%)",
    expiry: "Expiry date",
    unit: "Unit",
    batch: "Batch number",
    variant: "Product variant",
    serial: "Serial number",
    warranty: "Warranty"
};

const stockFilters = [
    "All",
    "Healthy",
    "Low stock",
    "Critical",
    "Out of stock"
];

// =========================================
// STOCK AND MONEY UTILITIES
// =========================================

function stockStatus(product) {
    if (product.quantity === 0) {
        return "Out of stock";
    }

    if (
        product.quantity <=
        Math.min(5, product.reorder)
    ) {
        return "Critical";
    }

    if (product.quantity <= product.reorder) {
        return "Low stock";
    }

    return "Healthy";
}

function toPaise(value, label) {
    if (!/^\d+(?:\.\d{1,2})?$/.test(String(value))) {
        throw new Error(
            `${label} must be a valid non-negative amount.`
        );
    }

    const amount = Math.round(Number(value) * 100);

    if (
        !Number.isSafeInteger(amount) ||
        amount > 100000000
    ) {
        throw new Error(`${label} is out of range.`);
    }

    return amount;
}

function validateQuantity(value, minimum = 0) {
    const quantity = Number(value);

    if (
        String(value).trim() === "" ||
        !Number.isInteger(quantity) ||
        quantity < minimum ||
        quantity > 100000
    ) {
        throw new Error(
            `Quantity must be between ${minimum} and 100,000.`
        );
    }

    return quantity;
}

// =========================================
// PREPARE PRODUCT API PAYLOAD
// =========================================

function prepareProduct(form, existingProduct) {
    const attributes = {
        ...(existingProduct?.attributes || {})
    };

    for (const key of attributeFields) {
        if (form[key].trim()) {
            attributes[key] = form[key].trim();
        } else {
            delete attributes[key];
        }
    }

    const product = {
        name: form.name.trim(),
        sku: form.sku.trim(),
        barcode: form.barcode.trim() || null,
        category: form.category.trim(),

        price: toPaise(form.price, "Selling price"),
        cost: toPaise(form.cost, "Cost price"),

        reorder: validateQuantity(form.reorder, 1),

        taxBps: toPaise(form.tax, "Tax"),

        expiry: form.expiry
            ? `${form.expiry}T00:00:00.000Z`
            : null,

        attributes
    };

    if (!product.name || !product.sku) {
        throw new Error(
            "Product name and SKU are required."
        );
    }

    if (product.taxBps > 10000) {
        throw new Error("Tax cannot exceed 100%.");
    }

    if (!existingProduct) {
        product.quantity = validateQuantity(
            form.quantity
        );
    }

    return product;
}

// =========================================
// INVENTORY DATA HOOK
// =========================================

function useInventory(shopId, purchases = false) {
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const active = useRef(false);
    const locked = useRef(false);
    const sequence = useRef(0);

    async function refresh() {
        const request = ++sequence.current;

        setLoading(true);
        setError("");

        try {
            const client = shopApi(shopId);

            const [products, history] = await Promise.all([
                client.getProducts(),

                purchases
                    ? client.getRecords("purchase")
                    : client.getMovements()
            ]);

            if (
                active.current &&
                request === sequence.current
            ) {
                setResult({
                    products,
                    history
                });
            }
        } catch (err) {
            if (
                active.current &&
                request === sequence.current
            ) {
                setResult(null);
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

        refresh();

        return () => {
            active.current = false;
            sequence.current += 1;
        };
    }, [shopId, purchases]);

    async function mutate(
        action,
        successMessage,
        onSuccess
    ) {
        if (locked.current || loading) {
            return;
        }

        locked.current = true;

        setBusy(true);
        setError("");
        setNotice("");

        try {
            const client = shopApi(shopId);

            await action(client);

            if (!active.current) {
                return;
            }

            onSuccess?.();

            setNotice(successMessage);

            await refresh();
        } catch (err) {
            if (active.current) {
                setError(
                    `${err.message}. Refresh and check your records before retrying.`
                );
            }
        } finally {
            locked.current = false;

            if (active.current) {
                setBusy(false);
            }
        }
    }

    return {
        result,
        loading,
        busy,
        error,
        notice,
        setError,
        refresh,
        mutate
    };
}

// =========================================
// REQUEST FEEDBACK COMPONENT
// =========================================

function Feedback({ state }) {
    return (
        <>
            {state.error && (
                <p role="alert">
                    {state.error}
                </p>
            )}

            {state.notice && (
                <p role="status">
                    {state.notice}
                </p>
            )}

            {state.loading && (
                <p role="status">
                    Loading inventory records...
                </p>
            )}

            <button
                type="button"
                disabled={state.loading || state.busy}
                onClick={state.refresh}
            >
                Refresh records
            </button>
        </>
    );
}

// =========================================
// INVENTORY MANAGEMENT PAGE
// =========================================

export function Inventory() {
    const { data } = useStore();

    const state = useInventory(data.shop);

    const [form, setForm] = useState(emptyProduct);
    const [editing, setEditing] = useState(null);

    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("All");
    const [gridView, setGridView] = useState(false);

    const [adjustment, setAdjustment] = useState(
        emptyAdjustment
    );

    const products = state.result?.products || [];

    const movements = state.result?.history || [];

    const disabled =
        state.loading ||
        state.busy ||
        !state.result;

    // Product filtering

    const filteredProducts = products.filter(product => {
        const searchableText = [
            product.name,
            product.sku,
            product.barcode || "",
            product.category || ""
        ].join(" ").toLowerCase();

        const matchesSearch = searchableText.includes(
            search.toLowerCase()
        );

        const matchesStatus =
            filter === "All" ||
            stockStatus(product) === filter;

        return matchesSearch && matchesStatus;
    });

    function updateField(key, value) {
        setForm(previous => ({
            ...previous,
            [key]: value
        }));
    }

    function resetForm() {
        setForm({ ...emptyProduct });
        setEditing(null);
    }

    // Edit existing product

    function editProduct(product) {
        setEditing(product);

        setForm({
            ...emptyProduct,

            ...Object.fromEntries(
                attributeFields.map(key => [
                    key,
                    String(product.attributes?.[key] ?? "")
                ])
            ),

            name: product.name,
            sku: product.sku,
            barcode: product.barcode || "",
            category: product.category || "",

            price: String(product.price / 100),
            cost: String(product.cost / 100),

            quantity: String(product.quantity),
            reorder: String(product.reorder),

            tax: String(product.taxBps / 100),

            expiry: product.expiry?.slice(0, 10) || ""
        });
    }

    // Create or update product

    function submitProduct(event) {
        event.preventDefault();

        try {
            const payload = prepareProduct(
                form,
                editing
            );

            state.mutate(
                client => editing
                    ? client.updateProduct(
                        editing.id,
                        payload
                    )
                    : client.createProduct(payload),

                editing
                    ? "Product updated successfully."
                    : "Product created successfully.",

                resetForm
            );
        } catch (err) {
            state.setError(err.message);
        }
    }

    // Archive product

    function archiveProduct(product) {
        if (product.quantity !== 0) {
            state.setError(
                "Only products with zero stock can be archived."
            );

            return;
        }

        const confirmed = window.confirm(
            `Archive ${product.name}? Its historical transactions will be retained.`
        );

        if (!confirmed) {
            return;
        }

        state.mutate(
            client => client.deleteProduct(product.id),

            "Product archived successfully.",

            () => {
                if (editing?.id === product.id) {
                    resetForm();
                }
            }
        );
    }

    // Adjust existing stock

    function adjustStock(event) {
        event.preventDefault();

        const delta = Number(adjustment.delta);

        if (
            !adjustment.productId ||
            !Number.isInteger(delta) ||
            delta === 0 ||
            Math.abs(delta) > 100000 ||
            !adjustment.reason.trim()
        ) {
            state.setError(
                "Select a product, enter a valid quantity change and provide a reason."
            );

            return;
        }

        state.mutate(
            client => client.adjustStock({
                productId: adjustment.productId,
                delta,
                reason: adjustment.reason.trim()
            }),

            "Stock adjustment recorded.",

            () => setAdjustment({
                ...emptyAdjustment
            })
        );
    }

    function productActions(product) {
        return (
            <>
                <button
                    type="button"
                    disabled={disabled}
                    onClick={() => editProduct(product)}
                >
                    Edit
                </button>

                {" "}

                <button
                    type="button"
                    disabled={
                        disabled ||
                        product.quantity !== 0
                    }
                    onClick={() => archiveProduct(product)}
                >
                    Archive
                </button>
            </>
        );
    }

    // =====================================
    // INVENTORY PAGE UI
    // =====================================

    return (
        <Page
            title="Inventory"
            subtitle="Manage your products, stock levels and pricing."
        >
            <Feedback state={state} />

            <div className="grid three">
                <Card title="Total products">
                    <h2>
                        {state.result ? products.length : "—"}
                    </h2>
                </Card>

                <Card title="Low and critical stock">
                    <h2>
                        {state.result
                            ? products.filter(product =>
                                ["Low stock", "Critical"].includes(
                                    stockStatus(product)
                                )
                            ).length
                            : "—"}
                    </h2>
                </Card>

                <Card title="Out of stock">
                    <h2>
                        {state.result
                            ? products.filter(
                                product => product.quantity === 0
                            ).length
                            : "—"}
                    </h2>
                </Card>
            </div>

            {/* Product form */}

            <Card
                title={
                    editing
                        ? "Edit product"
                        : "Add new product"
                }
            >
                <form
                    className="form-grid"
                    onSubmit={submitProduct}
                >
                    {Object.keys(emptyProduct)
                        .filter(key =>
                            !editing || key !== "quantity"
                        )
                        .map(key => {
                            const numeric = [
                                "price",
                                "cost",
                                "quantity",
                                "reorder",
                                "tax"
                            ].includes(key);

                            const wholeNumber = [
                                "quantity",
                                "reorder"
                            ].includes(key);

                            const required = [
                                "name",
                                "sku",
                                "price",
                                "cost",
                                "quantity",
                                "reorder",
                                "tax"
                            ].includes(key);

                            return (
                                <Field
                                    key={key}
                                    label={labels[key]}
                                    required={required}
                                    disabled={disabled}
                                    type={
                                        numeric
                                            ? "number"
                                            : key === "expiry"
                                                ? "date"
                                                : "text"
                                    }
                                    min={
                                        numeric
                                            ? key === "reorder"
                                                ? 1
                                                : 0
                                            : undefined
                                    }
                                    max={
                                        key === "tax"
                                            ? 100
                                            : wholeNumber
                                                ? 100000
                                                : undefined
                                    }
                                    step={
                                        numeric
                                            ? wholeNumber
                                                ? "1"
                                                : "0.01"
                                            : undefined
                                    }
                                    value={form[key]}
                                    onChange={event =>
                                        updateField(
                                            key,
                                            event.target.value
                                        )
                                    }
                                />
                            );
                        })}

                    <button
                        type="submit"
                        disabled={disabled}
                    >
                        {state.busy
                            ? "Saving..."
                            : editing
                                ? "Save changes"
                                : "Add product"}
                    </button>

                    {editing && (
                        <button
                            type="button"
                            disabled={state.busy}
                            onClick={resetForm}
                        >
                            Cancel
                        </button>
                    )}
                </form>
            </Card>

            {/* Search and filters */}

            <div className="toolbar">
                <input
                    aria-label="Search products"
                    placeholder="Search name, SKU or barcode..."
                    value={search}
                    onChange={event =>
                        setSearch(event.target.value)
                    }
                />

                <select
                    aria-label="Filter stock status"
                    value={filter}
                    onChange={event =>
                        setFilter(event.target.value)
                    }
                >
                    {stockFilters.map(status => (
                        <option key={status}>
                            {status}
                        </option>
                    ))}
                </select>

                <button
                    type="button"
                    onClick={() =>
                        setGridView(previous => !previous)
                    }
                >
                    {gridView
                        ? "Table view"
                        : "Grid view"}
                </button>
            </div>

            {/* Product grid and table */}

            {state.result && (
                filteredProducts.length === 0 ? (
                    <Empty
                        text="No matching products found."
                    />
                ) : gridView ? (
                    <div className="grid three">
                        {filteredProducts.map(product => (
                            <Card
                                key={product.id}
                                title={product.name}
                            >
                                <Status
                                    value={stockStatus(product)}
                                />

                                <p>SKU: {product.sku}</p>

                                <p>
                                    Category: {
                                        product.category || "Uncategorized"
                                    }
                                </p>

                                <h2>
                                    {money(product.price / 100)}
                                </h2>

                                <p>
                                    Available: {product.quantity}
                                </p>

                                {productActions(product)}
                            </Card>
                        ))}
                    </div>
                ) : (
                    <Table
                        headers={[
                            "Product",
                            "SKU",
                            "Category",
                            "Quantity",
                            "Price",
                            "Status",
                            "Actions"
                        ]}
                    >
                        {filteredProducts.map(product => (
                            <tr key={product.id}>
                                <td>{product.name}</td>
                                <td>{product.sku}</td>
                                <td>{product.category || "—"}</td>
                                <td>{product.quantity}</td>

                                <td>
                                    {money(product.price / 100)}
                                </td>

                                <td>
                                    <Status
                                        value={stockStatus(product)}
                                    />
                                </td>

                                <td>
                                    {productActions(product)}
                                </td>
                            </tr>
                        ))}
                    </Table>
                )
            )}

            {/* Stock adjustment */}

            <Card title="Stock adjustment">
                <form
                    className="form-grid"
                    onSubmit={adjustStock}
                >
                    <label>
                        Product

                        <select
                            required
                            disabled={disabled}
                            value={adjustment.productId}
                            onChange={event =>
                                setAdjustment(previous => ({
                                    ...previous,
                                    productId: event.target.value
                                }))
                            }
                        >
                            <option value="">
                                Select product
                            </option>

                            {products.map(product => (
                                <option
                                    key={product.id}
                                    value={product.id}
                                >
                                    {product.name}
                                    {" "}
                                    ({product.quantity} available)
                                </option>
                            ))}
                        </select>
                    </label>

                    <Field
                        label="Quantity change (+ or −)"
                        type="number"
                        step="1"
                        required
                        disabled={disabled}
                        value={adjustment.delta}
                        onChange={event =>
                            setAdjustment(previous => ({
                                ...previous,
                                delta: event.target.value
                            }))
                        }
                    />

                    <Field
                        label="Reason for adjustment"
                        required
                        disabled={disabled}
                        value={adjustment.reason}
                        onChange={event =>
                            setAdjustment(previous => ({
                                ...previous,
                                reason: event.target.value
                            }))
                        }
                    />

                    <button
                        disabled={
                            disabled ||
                            products.length === 0
                        }
                    >
                        Record adjustment
                    </button>
                </form>
            </Card>

            {/* Stock movement history */}

            <Card title="Recent stock movements">
                {state.result && (
                    movements.length === 0 ? (
                        <Empty
                            text="No stock movements recorded."
                        />
                    ) : (
                        <Table
                            headers={[
                                "Date",
                                "Product",
                                "Quantity change",
                                "Reason"
                            ]}
                        >
                            {movements.map(movement => (
                                <tr key={movement.id}>
                                    <td>
                                        {new Date(
                                            movement.createdAt
                                        ).toLocaleString()}
                                    </td>

                                    <td>
                                        {products.find(product =>
                                            product.id === movement.productId
                                        )?.name || movement.productId}
                                    </td>

                                    <td>
                                        {movement.delta > 0 ? "+" : ""}
                                        {movement.delta}
                                    </td>

                                    <td>
                                        {movement.reason}
                                    </td>
                                </tr>
                            ))}
                        </Table>
                    )
                )}
            </Card>
        </Page>
    );
}

// =========================================
// PURCHASE MANAGEMENT PAGE
// =========================================

export function Purchases() {
    const { data } = useStore();

    const state = useInventory(data.shop, true);

    const [form, setForm] = useState(emptyPurchase);

    const products = state.result?.products || [];

    const history = [
        ...(state.result?.history || [])
    ].sort(
        (a, b) =>
            new Date(b.createdAt) -
            new Date(a.createdAt)
    );

    const disabled =
        state.loading ||
        state.busy ||
        !state.result;

    function updateField(key, value) {
        setForm(previous => ({
            ...previous,
            [key]: value
        }));
    }

    function selectProduct(productId) {
        const product = products.find(
            item => item.id === productId
        );

        setForm(previous => ({
            ...previous,

            productId,

            unitCost: product
                ? String(product.cost / 100)
                : ""
        }));
    }

    function submitPurchase(event) {
        event.preventDefault();

        try {
            if (
                !form.productId ||
                !form.supplier.trim()
            ) {
                throw new Error(
                    "Select a product and enter the supplier name."
                );
            }

            const quantity = validateQuantity(
                form.quantity,
                1
            );

            const unitCost = toPaise(
                form.unitCost,
                "Unit cost"
            );

            if (quantity * unitCost > 2147483647) {
                throw new Error(
                    "Purchase amount exceeds the supported limit."
                );
            }

            state.mutate(
                client => client.createPurchase({
                    productId: form.productId,
                    quantity,
                    unitCost,
                    supplier: form.supplier.trim()
                }),

                "Purchase recorded and stock replenished.",

                () => setForm({
                    ...emptyPurchase
                })
            );
        } catch (err) {
            state.setError(err.message);
        }
    }

    const purchaseAmount =
        Number(form.quantity || 0) *
        Number(form.unitCost || 0);

    return (
        <Page
            title="Purchases"
            subtitle="Record supplier deliveries and replenish your stock."
        >
            <Feedback state={state} />

            <Card title="Record purchase">
                <form
                    className="form-grid"
                    onSubmit={submitPurchase}
                >
                    <label>
                        Select product

                        <select
                            required
                            disabled={disabled}
                            value={form.productId}
                            onChange={event =>
                                selectProduct(event.target.value)
                            }
                        >
                            <option value="">
                                Choose product
                            </option>

                            {products.map(product => (
                                <option
                                    key={product.id}
                                    value={product.id}
                                >
                                    {product.name}
                                </option>
                            ))}
                        </select>
                    </label>

                    <Field
                        label="Purchase quantity"
                        type="number"
                        required
                        min="1"
                        max="100000"
                        step="1"
                        disabled={disabled}
                        value={form.quantity}
                        onChange={event =>
                            updateField(
                                "quantity",
                                event.target.value
                            )
                        }
                    />

                    <Field
                        label="Unit cost (₹)"
                        type="number"
                        required
                        min="0"
                        step="0.01"
                        disabled={disabled}
                        value={form.unitCost}
                        onChange={event =>
                            updateField(
                                "unitCost",
                                event.target.value
                            )
                        }
                    />

                    <Field
                        label="Supplier name"
                        required
                        disabled={disabled}
                        value={form.supplier}
                        onChange={event =>
                            updateField(
                                "supplier",
                                event.target.value
                            )
                        }
                    />

                    <div>
                        <p>Estimated purchase amount</p>

                        <h2>
                            {money(purchaseAmount)}
                        </h2>
                    </div>

                    <button
                        type="submit"
                        disabled={
                            disabled ||
                            products.length === 0
                        }
                    >
                        {state.busy
                            ? "Recording purchase..."
                            : "Receive stock"}
                    </button>
                </form>
            </Card>

            {/* Purchase history */}

            <Card title="Purchase history">
                {state.result && (
                    history.length === 0 ? (
                        <Empty
                            text="No purchases recorded yet."
                        />
                    ) : (
                        <Table
                            headers={[
                                "Date",
                                "Product",
                                "Supplier",
                                "Quantity",
                                "Amount"
                            ]}
                        >
                            {history.map(record => (
                                <tr key={record.id}>
                                    <td>
                                        {new Date(
                                            record.createdAt
                                        ).toLocaleString()}
                                    </td>

                                    <td>
                                        {products.find(product =>
                                            product.id === record.details?.productId
                                        )?.name || record.details?.productId}
                                    </td>

                                    <td>
                                        {record.name}
                                    </td>

                                    <td>
                                        {record.details?.quantity}
                                    </td>

                                    <td>
                                        {money(record.amount / 100)}
                                    </td>
                                </tr>
                            ))}
                        </Table>
                    )
                )}
            </Card>
        </Page>
    );
}
