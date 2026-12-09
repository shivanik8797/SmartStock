
import React, {
    useCallback,
    useEffect,
    useRef,
    useState
} from "react";

import {
    Package,
    Search,
    Plus,
    Pencil,
    Trash2,
    RefreshCw,
    LayoutGrid,
    List,
    IndianRupee
} from "lucide-react";

import { Link } from "react-router-dom";

import {
    Page,
    Card,
    Field,
    Empty,
    Table,
    Status
} from "../components.jsx";

import {
    shopApi,
    useStore
} from "../services.jsx";

// =========================================
// PRODUCT CONFIGURATION
// =========================================

const initialForm = {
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

const currency = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR"
});

function money(value) {
    return currency.format(Number(value || 0) / 100);
}

// =========================================
// PRODUCTS WORKSPACE
// =========================================

function ProductsWorkspace() {
    const { data } = useStore();

    const shopId = data.shop;

    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [search, setSearch] = useState("");
    const [category, setCategory] = useState("");
    const [view, setView] = useState("grid");

    const [showForm, setShowForm] = useState(false);
    const [editing, setEditing] = useState(null);

    const [form, setForm] = useState({
        ...initialForm
    });

    const active = useRef(false);
    const sequence = useRef(0);
    const locked = useRef(false);

    // =====================================
    // LOAD PRODUCTS
    // =====================================

    const refresh = useCallback(async () => {
        const request = ++sequence.current;

        setLoading(true);
        setError("");

        try {
            const result = await shopApi(
                shopId
            ).getProducts();

            if (!Array.isArray(result)) {
                throw new Error(
                    "Invalid product response."
                );
            }

            if (
                active.current &&
                request === sequence.current
            ) {
                setProducts(result);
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
    }, [shopId]);

    useEffect(() => {
        active.current = true;

        refresh();

        return () => {
            active.current = false;
            sequence.current += 1;
        };
    }, [refresh]);

    // =====================================
    // PRODUCT FILTERING
    // =====================================

    const categories = [
        ...new Set(
            products
                .map(product => product.category)
                .filter(Boolean)
        )
    ].sort();

    const filtered = products.filter(product => {

        const matchesSearch = [
            product.name,
            product.sku,
            product.barcode,
            product.category
        ].filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(
                search.trim().toLowerCase()
            );

        const matchesCategory =
            !category ||
            product.category === category;

        return matchesSearch && matchesCategory;
    });

    // =====================================
    // FORM MANAGEMENT
    // =====================================

    function update(key, value) {
        setForm(previous => ({
            ...previous,
            [key]: value
        }));
    }

    function openCreate() {
        setEditing(null);
        setForm({ ...initialForm });
        setShowForm(true);
        setError("");
        setSuccess("");
    }

    function openEdit(product) {
        setEditing(product);

        setForm({
            name: product.name,
            sku: product.sku,
            barcode: product.barcode || "",
            category: product.category || "",

            price: String(product.price / 100),
            cost: String(product.cost / 100),

            quantity: String(product.quantity),
            reorder: String(product.reorder),

            tax: String(
                (product.taxBps || 0) / 100
            ),

            expiry:
                product.expiry?.slice(0, 10) || "",

            unit:
                product.attributes?.unit || "",

            batch:
                product.attributes?.batch || "",

            variant:
                product.attributes?.variant || "",

            serial:
                product.attributes?.serial || "",

            warranty:
                product.attributes?.warranty || ""
        });

        setShowForm(true);
        setError("");
        setSuccess("");
    }

    function closeForm() {
        setShowForm(false);
        setEditing(null);
        setForm({ ...initialForm });
    }

    // =====================================
    // SAVE PRODUCT
    // =====================================

    async function saveProduct(event) {
        event.preventDefault();

        if (locked.current) return;

        setError("");
        setSuccess("");

        const price = Math.round(
            Number(form.price) * 100
        );

        const cost = Math.round(
            Number(form.cost) * 100
        );

        const quantity = Number(form.quantity);
        const reorder = Number(form.reorder);

        const taxBps = Math.round(
            Number(form.tax) * 100
        );

        if (!form.name.trim() || !form.sku.trim()) {
            setError(
                "Product name and SKU are required."
            );
            return;
        }

        if (
            !form.price.trim() ||
            !form.cost.trim() ||
            !Number.isSafeInteger(price) ||
            !Number.isSafeInteger(cost) ||
            price < 0 ||
            cost < 0 ||
            price > 100000000 ||
            cost > 100000000
        ) {
            setError(
                "Enter valid selling and cost prices."
            );
            return;
        }

        if (
            !Number.isInteger(quantity) ||
            quantity < 0 ||
            quantity > 100000 ||
            !Number.isInteger(reorder) ||
            reorder < 1 ||
            reorder > 100000
        ) {
            setError(
                "Enter valid stock and reorder quantities."
            );
            return;
        }

        if (
            !Number.isInteger(taxBps) ||
            taxBps < 0 ||
            taxBps > 10000
        ) {
            setError(
                "GST must be between 0% and 100%."
            );
            return;
        }

        const payload = {
            name: form.name.trim(),

            sku: form.sku.trim(),

            barcode:
                form.barcode.trim() || null,

            category: form.category.trim(),

            price,

            cost,

            reorder,

            taxBps,

            expiry: form.expiry
                ? `${form.expiry}T00:00:00.000Z`
                : null,

            attributes: {
                ...(editing?.attributes || {}),
                unit: form.unit.trim(),
                batch: form.batch.trim(),
                variant: form.variant.trim(),
                serial: form.serial.trim(),
                warranty: form.warranty.trim()
            }
        };

        locked.current = true;
        setBusy(true);

        try {
            const client = shopApi(shopId);

            if (editing) {
                await client.updateProduct(
                    editing.id,
                    payload
                );
            } else {
                await client.createProduct({
                    ...payload,
                    quantity
                });
            }

            if (!active.current) return;

            setSuccess(
                editing
                    ? "Product updated successfully."
                    : "Product created successfully."
            );

            closeForm();

            await refresh();

        } catch (err) {
            if (active.current) {
                setError(
                    `${err.message}. Refresh records before retrying.`
                );
            }

        } finally {
            locked.current = false;

            if (active.current) {
                setBusy(false);
            }
        }
    }

    // =====================================
    // ARCHIVE PRODUCT
    // =====================================

    async function archiveProduct(product) {
        if (locked.current) return;

        if (product.quantity !== 0) {
            setError(
                "Products with remaining stock cannot be archived."
            );
            return;
        }

        if (!window.confirm(
            `Archive ${product.name}?`
        )) {
            return;
        }

        locked.current = true;
        setBusy(true);
        setError("");
        setSuccess("");

        try {
            await shopApi(shopId).deleteProduct(
                product.id
            );

            if (!active.current) return;

            if (editing?.id === product.id) {
                closeForm();
            }

            setSuccess(
                "Product archived successfully."
            );

            await refresh();

        } catch (err) {
            if (active.current) {
                setError(err.message);
            }
        } finally {
            locked.current = false;

            if (active.current) {
                setBusy(false);
            }
        }
    }

    // =====================================
    // PRODUCT ACTION BUTTONS
    // =====================================

    function productActions(product) {
        return (
            <div className="toolbar">

                <button
                    type="button"
                    disabled={busy || loading}
                    onClick={() => openEdit(product)}
                >
                    <Pencil size={16} />

                    {" "}Edit
                </button>

                <button
                    type="button"
                    disabled={
                        busy ||
                        loading ||
                        product.quantity !== 0
                    }
                    title={
                        product.quantity !== 0
                            ? "Stock must be zero before archiving"
                            : "Archive product"
                    }
                    onClick={() =>
                        archiveProduct(product)
                    }
                >
                    <Trash2 size={16} />
                </button>

            </div>
        );
    }

    // =====================================
    // FORM FIELD HELPER
    // =====================================

    function field(label, key, options = {}) {
        return (
            <Field
                label={label}
                {...options}
                disabled={busy}
                value={form[key]}
                onChange={event =>
                    update(key, event.target.value)
                }
            />
        );
    }

    // =====================================
    // PRODUCTS USER INTERFACE
    // =====================================

    return (
        <Page
            title="Products"
            subtitle="Manage your product catalogue, pricing, categories and product information."
            action={
                <button
                    type="button"
                    disabled={busy || loading}
                    onClick={openCreate}
                >
                    <Plus size={18} />

                    {" "}Add product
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
                    Loading product catalogue...
                </p>
            )}

            {/* PRODUCT OVERVIEW */}

            <div className="grid three">

                <Card title="Total products">
                    <Package size={24} />
                    <h2>
                        {loading ? "—" : products.length}
                    </h2>
                </Card>

                <Card title="Categories">
                    <LayoutGrid size={24} />
                    <h2>
                        {loading ? "—" : categories.length}
                    </h2>
                </Card>

                <Card title="Average selling price">
                    <IndianRupee size={24} />

                    <h2>
                        {loading
                            ? "—"
                            : money(
                                products.length
                                    ? products.reduce(
                                        (total, product) =>
                                            total + product.price,
                                        0
                                    ) / products.length
                                    : 0
                            )}
                    </h2>
                </Card>

            </div>

            {/* PRODUCT FORM */}

            {showForm && (
                <Card title={
                    editing
                        ? "Edit product"
                        : "Create new product"
                }>

                    <form
                        className="form-grid"
                        onSubmit={saveProduct}
                    >

                        {field(
                            "Product name",
                            "name",
                            {
                                required: true,
                                maxLength: 200
                            }
                        )}

                        {field(
                            "SKU",
                            "sku",
                            {
                                required: true,
                                maxLength: 200
                            }
                        )}

                        {field(
                            "Barcode",
                            "barcode",
                            { maxLength: 200 }
                        )}

                        {field(
                            "Category",
                            "category",
                            { maxLength: 200 }
                        )}

                        {field(
                            "Selling price (₹)",
                            "price",
                            {
                                type: "number",
                                min: 0,
                                step: "0.01",
                                required: true
                            }
                        )}

                        {field(
                            "Cost price (₹)",
                            "cost",
                            {
                                type: "number",
                                min: 0,
                                step: "0.01",
                                required: true
                            }
                        )}

                        {!editing && field(
                            "Opening stock",
                            "quantity",
                            {
                                type: "number",
                                min: 0,
                                max: 100000,
                                step: 1
                            }
                        )}

                        {field(
                            "Reorder threshold",
                            "reorder",
                            {
                                type: "number",
                                min: 1,
                                max: 100000,
                                step: 1
                            }
                        )}

                        {field(
                            "GST / Tax (%)",
                            "tax",
                            {
                                type: "number",
                                min: 0,
                                max: 100,
                                step: "0.01"
                            }
                        )}

                        {field(
                            "Expiry date",
                            "expiry",
                            { type: "date" }
                        )}

                        {field("Unit", "unit")}

                        {field("Batch number", "batch")}

                        {field("Product variant", "variant")}

                        {field("Serial number", "serial")}

                        {field("Warranty", "warranty")}

                        <button
                            type="submit"
                            disabled={busy}
                        >
                            {busy
                                ? "Saving..."
                                : editing
                                    ? "Save changes"
                                    : "Create product"}
                        </button>

                        <button
                            type="button"
                            disabled={busy}
                            onClick={closeForm}
                        >
                            Cancel
                        </button>

                    </form>

                    {editing && (
                        <p className="local-note">
                            Use Inventory to adjust the
                            current stock quantity.
                        </p>
                    )}

                </Card>
            )}

            {/* SEARCH AND FILTERS */}

            <div className="toolbar">

                <Search size={18} />

                <input
                    aria-label="Search products"
                    placeholder="Search products, SKU or barcode..."
                    value={search}
                    onChange={event =>
                        setSearch(event.target.value)
                    }
                />

                <select
                    aria-label="Product category"
                    value={category}
                    onChange={event =>
                        setCategory(event.target.value)
                    }
                >
                    <option value="">
                        All categories
                    </option>

                    {categories.map(item => (
                        <option
                            key={item}
                            value={item}
                        >
                            {item}
                        </option>
                    ))}
                </select>

                <button
                    type="button"
                    aria-label="Grid view"
                    aria-pressed={view === "grid"}
                    onClick={() => setView("grid")}
                >
                    <LayoutGrid size={18} />
                </button>

                <button
                    type="button"
                    aria-label="Table view"
                    aria-pressed={view === "table"}
                    onClick={() => setView("table")}
                >
                    <List size={18} />
                </button>

                <button
                    type="button"
                    disabled={busy || loading}
                    onClick={refresh}
                >
                    <RefreshCw size={18} />
                </button>

            </div>

            {/* EMPTY STATE */}

            {!loading && !filtered.length && (
                <Card title="Product catalogue">

                    <Empty text={
                        products.length
                            ? "No matching products found."
                            : "No products yet. Add your first product."
                    } />

                </Card>
            )}

            {/* PRODUCT GRID */}

            {!loading &&
                filtered.length > 0 &&
                view === "grid" && (

                    <div className="grid three">

                        {filtered.map(product => (
                            <Card
                                key={product.id}
                                title={product.name}
                            >

                                <div style={{
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    minHeight: 90,
                                    borderRadius: 10,
                                    background:
                                        "rgba(16,185,129,0.08)"
                                }}>
                                    <Package
                                        size={40}
                                        color="#10B981"
                                    />
                                </div>

                                <p>
                                    {product.category ||
                                        "Uncategorized"}
                                </p>

                                <h2>
                                    {money(product.price)}
                                </h2>

                                <p>
                                    Cost: {money(product.cost)}
                                </p>

                                <p>SKU: {product.sku}</p>

                                <p>
                                    Barcode: {
                                        product.barcode || "—"
                                    }
                                </p>

                                <p>
                                    GST: {
                                        product.taxBps / 100
                                    }%
                                </p>

                                <Status value="Active" />

                                {productActions(product)}

                            </Card>
                        ))}

                    </div>
                )}

            {/* PRODUCT TABLE */}

            {!loading &&
                filtered.length > 0 &&
                view === "table" && (

                    <Card title="Product catalogue">

                        <Table
                            headers={[
                                "Product",
                                "SKU",
                                "Category",
                                "Selling price",
                                "Cost price",
                                "GST",
                                "Actions"
                            ]}
                        >

                            {filtered.map(product => (
                                <tr key={product.id}>

                                    <td>{product.name}</td>

                                    <td>{product.sku}</td>

                                    <td>
                                        {product.category || "—"}
                                    </td>

                                    <td>
                                        {money(product.price)}
                                    </td>

                                    <td>
                                        {money(product.cost)}
                                    </td>

                                    <td>
                                        {product.taxBps / 100}%
                                    </td>

                                    <td>
                                        {productActions(product)}
                                    </td>

                                </tr>
                            ))}

                        </Table>

                    </Card>
                )}

            <div className="toolbar">

                <Link
                    to="/app/inventory"
                    className="button"
                >
                    Manage inventory and stock
                </Link>

            </div>

        </Page>
    );
}

// =========================================
// PRODUCTS PAGE EXPORT
// =========================================

export function Products() {
    const { data } = useStore();

    if (!data.shop) {
        return (
            <Page title="Products">
                <Empty text="Select a shop first." />
            </Page>
        );
    }

    return (
        <ProductsWorkspace
            key={`${data.user?.id}:${data.shop}`}
        />
    );
}

export default Products;
