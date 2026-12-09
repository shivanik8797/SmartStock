
import React, {
    useEffect,
    useRef,
    useState
} from "react";

import {
    Store,
    Plus,
    CheckCircle2,
    RefreshCw,
    Search,
    Users,
    Truck,
    Wallet
} from "lucide-react";

import {
    Card,
    Empty,
    Field,
    Page,
    Status,
    Table
} from "../components.jsx";

import {
    getToken,
    shopApi,
    shopService,
    useStore
} from "../services.jsx";

// =========================================
// SHOP TYPES
// =========================================

const shopTypes = [
    "Grocery",
    "Clothing",
    "Electronics",
    "Pharmacy",
    "Hardware",
    "Cosmetics",
    "Wholesale",
    "Stationery",
    "General retail",
    "Other"
];

// =========================================
// BUSINESS RECORD CONFIGURATION
// =========================================

const recordTypes = {
    customers: {
        apiKind: "customer",
        singular: "Customer",
        icon: Users
    },

    suppliers: {
        apiKind: "supplier",
        singular: "Supplier",
        icon: Truck
    },

    expenses: {
        apiKind: "expense",
        singular: "Expense",
        icon: Wallet
    }
};

const expenseCategories = [
    "Rent",
    "Electricity",
    "Transport",
    "Salaries",
    "Maintenance",
    "Packaging",
    "Marketing",
    "Internet",
    "Other"
];

const initialRecord = {
    name: "",
    phone: "",
    email: "",
    address: "",
    category: "Other",
    amount: "",
    notes: ""
};

// =========================================
// CURRENCY UTILITIES
// =========================================

const currency = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR"
});

function formatMoney(paise) {
    return currency.format(
        Number(paise) / 100
    );
}

function toPaise(value) {
    if (!/^\d+(?:\.\d{1,2})?$/.test(String(value))) {
        throw new Error(
            "Enter a valid expense amount."
        );
    }

    const amount = Math.round(
        Number(value) * 100
    );

    if (
        !Number.isSafeInteger(amount) ||
        amount <= 0 ||
        amount > 100000000
    ) {
        throw new Error(
            "Expense amount is outside the supported range."
        );
    }

    return amount;
}

// =========================================
// SHOP MANAGEMENT PAGE
// =========================================

export function Shops() {
    const { data, setData } = useStore();

    const [name, setName] = useState("");
    const [type, setType] = useState("Grocery");

    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const locked = useRef(false);

    // Refresh shops from backend

    async function refreshShops() {
        if (locked.current) return;

        locked.current = true;

        setBusy(true);
        setError("");
        setSuccess("");

        const token = getToken();

        try {
            const shops = await shopService.getAll();

            if (token !== getToken()) return;

            if (!Array.isArray(shops)) {
                throw new Error(
                    "Invalid shop response."
                );
            }

            setData(previous => ({
                ...previous,

                shops,

                shop: shops.some(
                    item => item.id === previous.shop
                )
                    ? previous.shop
                    : shops[0]?.id || ""
            }));

            setSuccess(
                "Shop records refreshed."
            );

        } catch (err) {
            setError(err.message);

        } finally {
            locked.current = false;
            setBusy(false);
        }
    }

    // Create shop

    async function createShop(event) {
        event.preventDefault();

        if (locked.current) return;

        setError("");
        setSuccess("");

        if (!name.trim()) {
            setError(
                "Please enter your shop name."
            );

            return;
        }

        if (name.trim().length > 200) {
            setError(
                "Shop name cannot exceed 200 characters."
            );

            return;
        }

        locked.current = true;

        setBusy(true);

        const token = getToken();

        try {
            const shop = await shopService.create({
                name: name.trim(),
                type
            });

            if (token !== getToken()) return;

            if (!shop?.id) {
                throw new Error(
                    "Invalid shop creation response."
                );
            }

            setData(previous => ({
                ...previous,

                shops: [
                    ...previous.shops.filter(
                        item => item.id !== shop.id
                    ),

                    shop
                ],

                shop: shop.id
            }));

            setName("");

            setSuccess(
                "Shop created successfully."
            );

        } catch (err) {
            setError(
                `${err.message}. Refresh the shop list before retrying.`
            );

        } finally {
            locked.current = false;
            setBusy(false);
        }
    }

    // Switch shop

    function switchShop(shopId) {
        if (
            busy ||
            !data.shops.some(shop => shop.id === shopId)
        ) {
            return;
        }

        setData(previous => ({
            ...previous,
            shop: shopId
        }));

        setError("");

        setSuccess(
            "Active workspace changed."
        );
    }

    return (
        <Page
            title="Shops"
            subtitle="Manage your independent business workspaces."
            action={
                <button
                    type="button"
                    disabled={busy}
                    onClick={refreshShops}
                >
                    <RefreshCw size={16} />
                    {" "}Refresh
                </button>
            }
        >
            {error && (
                <p role="alert">{error}</p>
            )}

            {success && (
                <p role="status">{success}</p>
            )}

            <div className="grid three">

                <Card title="Total shops">
                    <Store size={24} />
                    <h2>{data.shops.length}</h2>
                </Card>

                <Card title="Active workspace">
                    <h2>
                        {data.shops.find(
                            shop => shop.id === data.shop
                        )?.name || "Not selected"}
                    </h2>
                </Card>

                <Card title="Account">
                    <h2>
                        {data.user?.name || "—"}
                    </h2>

                    <small>
                        {data.user?.email}
                    </small>
                </Card>

            </div>

            {/* Create shop */}

            <Card
                title={
                    data.shops.length
                        ? "Create another shop"
                        : "Create your first shop"
                }
            >
                <p>
                    Each shop maintains independent
                    inventory, sales and business records.
                </p>

                <form
                    className="form-grid"
                    onSubmit={createShop}
                >
                    <Field
                        label="Shop name"
                        placeholder="Enter shop name"
                        required
                        maxLength={200}
                        disabled={busy}
                        value={name}
                        onChange={event =>
                            setName(event.target.value)
                        }
                    />

                    <label>
                        Shop type

                        <select
                            value={type}
                            disabled={busy}
                            onChange={event =>
                                setType(event.target.value)
                            }
                        >
                            {shopTypes.map(item => (
                                <option
                                    key={item}
                                    value={item}
                                >
                                    {item}
                                </option>
                            ))}
                        </select>
                    </label>

                    <button
                        type="submit"
                        disabled={busy}
                    >
                        <Plus size={18} />

                        {" "}

                        {busy
                            ? "Processing..."
                            : "Create shop"}
                    </button>
                </form>
            </Card>

            {/* Shop directory */}

            {data.shops.length === 0 ? (
                <Empty
                    text="Create your first shop to get started."
                />
            ) : (
                <div className="grid three">
                    {data.shops.map(shop => {
                        const active =
                            data.shop === shop.id;

                        return (
                            <Card
                                key={shop.id}
                                title={shop.name}
                            >
                                <Store size={28} />

                                <p>{shop.type}</p>

                                <Status
                                    value={
                                        active
                                            ? "Active"
                                            : "Available"
                                    }
                                />

                                {shop.createdAt && (
                                    <p>
                                        Created: {
                                            new Date(
                                                shop.createdAt
                                            ).toLocaleDateString(
                                                "en-IN"
                                            )
                                        }
                                    </p>
                                )}

                                <button
                                    type="button"
                                    disabled={busy || active}
                                    onClick={() =>
                                        switchShop(shop.id)
                                    }
                                >
                                    {active ? (
                                        <>
                                            <CheckCircle2
                                                size={16}
                                            />

                                            {" "}Active shop
                                        </>
                                    ) : (
                                        "Switch workspace"
                                    )}
                                </button>
                            </Card>
                        );
                    })}
                </div>
            )}
        </Page>
    );
}

// =========================================
// BUSINESS RECORD DATA HOOK
// =========================================

function useBusinessRecords(shopId, apiKind) {
    const [records, setRecords] = useState([]);

    const [loading, setLoading] = useState(true);
    const [ready, setReady] = useState(false);
    const [busy, setBusy] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const active = useRef(false);
    const locked = useRef(false);
    const sequence = useRef(0);

    // Retrieve actual records

    async function refresh() {
        const request = ++sequence.current;
        const token = getToken();

        setLoading(true);
        setReady(false);
        setError("");

        try {
            const result = await shopApi(
                shopId
            ).getRecords(apiKind);

            if (!Array.isArray(result)) {
                throw new Error(
                    "Invalid business record response."
                );
            }

            if (
                active.current &&
                request === sequence.current &&
                token === getToken()
            ) {
                setRecords(
                    [...result].sort(
                        (a, b) =>
                            new Date(b.createdAt) -
                            new Date(a.createdAt)
                    )
                );

                setReady(true);
            }

        } catch (err) {
            if (
                active.current &&
                request === sequence.current
            ) {
                setRecords([]);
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

    // Load records when workspace opens

    useEffect(() => {
        active.current = true;

        refresh();

        return () => {
            active.current = false;
            sequence.current += 1;
        };
    }, [shopId, apiKind]);

    // Save real business record

    async function createRecord(payload, onSuccess) {
        if (
            locked.current ||
            loading ||
            !ready
        ) {
            return;
        }

        locked.current = true;

        setBusy(true);
        setError("");
        setSuccess("");

        const token = getToken();

        try {
            const result = await shopApi(
                shopId
            ).createRecord(apiKind, payload);

            if (
                !active.current ||
                token !== getToken()
            ) {
                return;
            }

            if (!result?.id) {
                throw new Error(
                    "Unable to verify the saved record."
                );
            }

            onSuccess?.();

            setSuccess(
                "Record saved successfully."
            );

            await refresh();

        } catch (err) {
            if (active.current) {
                setError(
                    `${err.message}. Check your records before retrying.`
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
        records,
        loading,
        ready,
        busy,
        error,
        success,
        setError,
        refresh,
        createRecord
    };
}

// =========================================
// RECORD PAYLOAD VALIDATION
// =========================================

function prepareRecord(form, expense) {
    const name = form.name.trim();

    if (!name || name.length > 200) {
        throw new Error(
            "Enter a valid name or reference."
        );
    }

    if (expense) {
        return {
            name,

            amount: toPaise(form.amount),

            details: {
                category: form.category,
                notes: form.notes.trim()
            }
        };
    }

    const email = form.email.trim();

    if (
        email &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
        throw new Error(
            "Enter a valid email address."
        );
    }

    return {
        name,

        details: {
            phone: form.phone.trim(),
            email,
            address: form.address.trim(),
            notes: form.notes.trim()
        }
    };
}

// =========================================
// CUSTOMER, SUPPLIER AND EXPENSE MODULE
// =========================================

function BusinessRecords({
    config,
    title,
    description
}) {
    const { data } = useStore();

    const state = useBusinessRecords(
        data.shop,
        config.apiKind
    );

    const [form, setForm] = useState({
        ...initialRecord
    });

    const [search, setSearch] = useState("");

    const expense =
        config.apiKind === "expense";

    const Icon = config.icon;

    const disabled =
        state.loading ||
        state.busy ||
        !state.ready;

    function updateField(key, value) {
        setForm(previous => ({
            ...previous,
            [key]: value
        }));
    }

    function submitRecord(event) {
        event.preventDefault();

        try {
            const payload = prepareRecord(
                form,
                expense
            );

            state.createRecord(
                payload,

                () => setForm({
                    ...initialRecord
                })
            );

        } catch (err) {
            state.setError(err.message);
        }
    }

    // Filter actual records

    const filteredRecords = state.records.filter(
        record => {
            const searchable = [
                record.name,
                record.details?.phone,
                record.details?.email,
                record.details?.address,
                record.details?.category,
                record.details?.notes
            ].filter(Boolean)
                .join(" ")
                .toLowerCase();

            return searchable.includes(
                search.trim().toLowerCase()
            );
        }
    );

    // Expense statistics

    const totalExpenses = state.records.reduce(
        (total, record) =>
            total + Number(record.amount || 0),
        0
    );

    const filteredExpenses = filteredRecords.reduce(
        (total, record) =>
            total + Number(record.amount || 0),
        0
    );

    return (
        <Page
            title={title}
            subtitle={description}
            action={
                <button
                    type="button"
                    disabled={
                        state.loading ||
                        state.busy
                    }
                    onClick={state.refresh}
                >
                    <RefreshCw size={16} />

                    {" "}Refresh
                </button>
            }
        >
            {/* Feedback */}

            {state.error && (
                <p role="alert">
                    {state.error}
                </p>
            )}

            {state.success && (
                <p role="status">
                    {state.success}
                </p>
            )}

            {state.loading && (
                <p role="status">
                    Loading business records...
                </p>
            )}

            {/* Overview */}

            <div className="grid three">

                <Card title={`Total ${title.toLowerCase()}`}>
                    <Icon size={24} />

                    <h2>
                        {state.ready
                            ? state.records.length
                            : "—"}
                    </h2>
                </Card>

                <Card title="Matching records">
                    <h2>
                        {state.ready
                            ? filteredRecords.length
                            : "—"}
                    </h2>
                </Card>

                {expense ? (
                    <Card title="Total recorded expenses">
                        <h2>
                            {state.ready
                                ? formatMoney(totalExpenses)
                                : "—"}
                        </h2>
                    </Card>
                ) : (
                    <Card title="Active workspace">
                        <h2>
                            {data.shops.find(
                                shop => shop.id === data.shop
                            )?.name || "—"}
                        </h2>
                    </Card>
                )}

            </div>

            {/* Record creation form */}

            <Card title={`Add ${config.singular.toLowerCase()}`}>
                <form
                    className="form-grid"
                    onSubmit={submitRecord}
                >
                    <Field
                        label={
                            expense
                                ? "Expense name / Reference"
                                : `${config.singular} name`
                        }
                        required
                        maxLength={200}
                        disabled={disabled}
                        value={form.name}
                        onChange={event =>
                            updateField(
                                "name",
                                event.target.value
                            )
                        }
                    />

                    {/* Expense-specific fields */}

                    {expense ? (
                        <>
                            <label>
                                Expense category

                                <select
                                    disabled={disabled}
                                    value={form.category}
                                    onChange={event =>
                                        updateField(
                                            "category",
                                            event.target.value
                                        )
                                    }
                                >
                                    {expenseCategories.map(
                                        category => (
                                            <option
                                                key={category}
                                                value={category}
                                            >
                                                {category}
                                            </option>
                                        )
                                    )}
                                </select>
                            </label>

                            <Field
                                label="Expense amount (₹)"
                                type="number"
                                min="0.01"
                                max="1000000"
                                step="0.01"
                                required
                                disabled={disabled}
                                value={form.amount}
                                onChange={event =>
                                    updateField(
                                        "amount",
                                        event.target.value
                                    )
                                }
                            />
                        </>
                    ) : (
                        <>
                            {/* Contact-specific fields */}

                            <Field
                                label="Phone number"
                                type="tel"
                                maxLength={30}
                                disabled={disabled}
                                value={form.phone}
                                onChange={event =>
                                    updateField(
                                        "phone",
                                        event.target.value
                                    )
                                }
                            />

                            <Field
                                label="Email address"
                                type="email"
                                maxLength={254}
                                disabled={disabled}
                                value={form.email}
                                onChange={event =>
                                    updateField(
                                        "email",
                                        event.target.value
                                    )
                                }
                            />

                            <Field
                                label="Address"
                                maxLength={500}
                                disabled={disabled}
                                value={form.address}
                                onChange={event =>
                                    updateField(
                                        "address",
                                        event.target.value
                                    )
                                }
                            />
                        </>
                    )}

                    <Field
                        label="Additional notes"
                        maxLength={1000}
                        disabled={disabled}
                        value={form.notes}
                        onChange={event =>
                            updateField(
                                "notes",
                                event.target.value
                            )
                        }
                    />

                    <button
                        type="submit"
                        disabled={disabled}
                    >
                        <Plus size={18} />

                        {" "}

                        {state.busy
                            ? "Saving..."
                            : `Add ${config.singular.toLowerCase()}`}
                    </button>
                </form>
            </Card>

            {/* Search */}

            <div className="toolbar">
                <Search size={18} />

                <input
                    aria-label={`Search ${title.toLowerCase()}`}
                    placeholder={`Search ${title.toLowerCase()}...`}
                    value={search}
                    onChange={event =>
                        setSearch(event.target.value)
                    }
                />
            </div>

            {/* Record history */}

            <Card title={`${title} directory`}>

                {expense && state.ready && (
                    <p>
                        Matching expenses: {
                            formatMoney(filteredExpenses)
                        }
                    </p>
                )}

                {state.ready && (
                    filteredRecords.length === 0 ? (
                        <Empty
                            text={`No matching ${title.toLowerCase()} found.`}
                        />
                    ) : (
                        <Table
                            headers={
                                expense
                                    ? [
                                        "Date recorded",
                                        "Expense",
                                        "Category",
                                        "Amount",
                                        "Notes"
                                    ]
                                    : [
                                        "Name",
                                        "Phone",
                                        "Email",
                                        "Address",
                                        "Notes"
                                    ]
                            }
                        >
                            {filteredRecords.map(record => (
                                <tr key={record.id}>

                                    {expense ? (
                                        <>
                                            <td>
                                                {
                                                    new Date(
                                                        record.createdAt
                                                    ).toLocaleDateString(
                                                        "en-IN"
                                                    )
                                                }
                                            </td>

                                            <td>{record.name}</td>

                                            <td>
                                                {
                                                    record.details?.category ||
                                                    "Other"
                                                }
                                            </td>

                                            <td>
                                                {
                                                    formatMoney(record.amount)
                                                }
                                            </td>

                                            <td>
                                                {
                                                    record.details?.notes ||
                                                    "—"
                                                }
                                            </td>
                                        </>
                                    ) : (
                                        <>
                                            <td>{record.name}</td>

                                            <td>
                                                {
                                                    record.details?.phone ||
                                                    "—"
                                                }
                                            </td>

                                            <td>
                                                {
                                                    record.details?.email ||
                                                    "—"
                                                }
                                            </td>

                                            <td>
                                                {
                                                    record.details?.address ||
                                                    "—"
                                                }
                                            </td>

                                            <td>
                                                {
                                                    record.details?.notes ||
                                                    "—"
                                                }
                                            </td>
                                        </>
                                    )}

                                </tr>
                            ))}
                        </Table>
                    )
                )}
            </Card>

            <p className="local-note">
                Records are stored in PostgreSQL.
                Editing and deletion will be enabled
                when their backend endpoints are available.
            </p>
        </Page>
    );
}

// =========================================
// BUSINESS RECORD ROUTER
// =========================================

export function Records({
    kind,
    title,
    description
}) {
    const { data } = useStore();

    const config = recordTypes[kind];

    if (!config) {
        return (
            <Page
                title={title}
                subtitle={description}
            >
                <Card title={title}>
                    <Empty
                        text="This module requires additional backend integration."
                    />

                    <p>
                        No local or fabricated records
                        will be created.
                    </p>
                </Card>
            </Page>
        );
    }

    return (
        <BusinessRecords
            key={`${data.shop}:${config.apiKind}`}
            config={config}
            title={title}
            description={description}
        />
    );
}

// =========================================
// SETTINGS PAGE
// =========================================

export function Settings() {
    const { data, setData } = useStore();

    return (
        <Page
            title="Settings"
            subtitle="Manage account and workspace preferences."
        >
            <Card title="Account">

                <p>
                    Name: {data.user?.name || "—"}
                </p>

                <p>
                    Email: {data.user?.email || "—"}
                </p>

            </Card>

            <Card title="Appearance">
                <label>
                    Workspace theme

                    <select
                        value={data.theme}
                        onChange={event =>
                            setData(previous => ({
                                ...previous,
                                theme: event.target.value
                            }))
                        }
                    >
                        <option value="dark">
                            Emerald dark
                        </option>

                        <option value="light">
                            Emerald light
                        </option>
                    </select>
                </label>
            </Card>

            <Card title="Active workspace">
                <p>
                    {
                        data.shops.find(
                            shop => shop.id === data.shop
                        )?.name || "No shop selected"
                    }
                </p>
            </Card>

            <Card title="Database and security">
                <p>
                    Integrated business records
                    are stored in PostgreSQL.
                </p>

                <p>
                    Account editing, password reset
                    and database export require
                    additional integration.
                </p>
            </Card>
        </Page>
    );
}

// =========================================
// NOTIFICATIONS PAGE
// =========================================

export function Notifications() {
    return (
        <Page
            title="Notifications"
            subtitle="Manage stock alerts and business reminders."
        >
            <Card title="Stock notifications">
                <Empty
                    text="Use the header stock copilot to view current inventory alerts."
                />
            </Card>

            <Card title="Push notifications">
                <p>
                    Browser push notifications and
                    the dedicated notification centre
                    will be connected in a later phase.
                </p>
            </Card>
        </Page>
    );
}
