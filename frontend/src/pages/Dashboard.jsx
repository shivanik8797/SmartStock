
import React, {
    useEffect,
    useMemo,
    useRef,
    useState
} from "react";

import {
    IndianRupee,
    Package,
    Wallet,
    TrendingUp,
    ShoppingCart,
    Receipt,
    AlertTriangle,
    RefreshCw,
    ArrowUpRight,
    CalendarDays,
    BarChart3,
    Boxes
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
    shopApi,
    getToken,
    useStore
} from "../services.jsx";

// =============================================
// CURRENCY AND DATE UTILITIES
// =============================================

const currency = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR"
});

const compactCurrency = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    notation: "compact",
    maximumFractionDigits: 1
});

function money(amount) {
    return currency.format(Number(amount ?? 0) / 100);
}

function compactMoney(amount) {
    return compactCurrency.format(Number(amount ?? 0) / 100);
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

function dayKey(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");
}

function sum(items, selector) {
    return items.reduce(
        (total, item) => total + selector(item),
        0
    );
}

function paymentLabel(method) {
    return {
        cash: "Cash",
        upi: "UPI",
        credit: "Credit / Khata",
        mixed: "Mixed"
    }[method] || method || "Unknown";
}

function filterByPeriod(items, days) {
    const start = new Date();

    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - days + 1);

    const end = new Date();

    return items.filter(item => {
        const date = new Date(item.createdAt);
        return date >= start && date <= end;
    });
}

// =============================================
// DASHBOARD DATA HOOK
// =============================================

function useDashboardData(shopId) {
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [updatedAt, setUpdatedAt] = useState(null);

    const active = useRef(false);
    const sequence = useRef(0);

    async function refresh() {
        const request = ++sequence.current;
        const token = getToken();

        setLoading(true);
        setError("");

        try {
            const client = shopApi(shopId);

            const [
                dashboard,
                products,
                sales,
                refunds
            ] = await Promise.all([
                client.getDashboard(),
                client.getProducts(),
                client.getSales(),
                client.getRecords("return")
            ]);

            if (
                !dashboard ||
                !Array.isArray(products) ||
                !Array.isArray(sales) ||
                !Array.isArray(refunds)
            ) {
                throw new Error(
                    "Invalid dashboard response."
                );
            }

            if (
                !Number.isSafeInteger(
                    dashboard.totalRefunds
                ) ||
                !Number.isSafeInteger(
                    dashboard.grossRevenueIncludingTax
                ) ||
                !Number.isSafeInteger(
                    dashboard.netRevenueIncludingTax
                )
            ) {
                throw new Error(
                    "Refund reporting API is not updated. Check backend routes.js."
                );
            }

            if (
                active.current &&
                request === sequence.current &&
                token === getToken()
            ) {
                setResult({
                    dashboard,
                    products,
                    sales,
                    refunds
                });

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
                    "Unable to load business data."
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
    }

    useEffect(() => {
        active.current = true;
        setResult(null);

        refresh();

        return () => {
            active.current = false;
            sequence.current += 1;
        };

    }, [shopId]);

    return {
        result,
        loading,
        error,
        updatedAt,
        refresh
    };
}

// =============================================
// REUSABLE KPI CARD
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
// CREATE SALES AND REFUND TIME SERIES
// =============================================

function buildSalesSeries(sales, refunds, days) {
    const buckets = [];

    for (let index = days - 1; index >= 0; index--) {
        const date = new Date();

        date.setDate(date.getDate() - index);

        buckets.push({
            key: dayKey(date),

            label: date.toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short"
            }),

            gross: 0,
            refunds: 0,
            total: 0,
            count: 0
        });
    }

    const bucketMap = new Map(
        buckets.map(bucket => [
            bucket.key,
            bucket
        ])
    );

    for (const sale of sales) {
        const bucket = bucketMap.get(
            dayKey(sale.createdAt)
        );

        if (!bucket) continue;

        bucket.gross += Number(sale.total || 0);
        bucket.count += 1;
    }

    for (const refund of refunds) {
        const bucket = bucketMap.get(
            dayKey(refund.createdAt)
        );

        if (!bucket) continue;

        bucket.refunds += Number(refund.amount || 0);
    }

    for (const bucket of buckets) {
        bucket.total = bucket.gross - bucket.refunds;
    }

    return buckets;
}

// =============================================
// INTERACTIVE FINANCIAL CHART
// =============================================

function SalesChart({
    sales,
    refunds,
    initialDays = 7,
    controlledDays
}) {
    const [localDays, setLocalDays] =
        useState(initialDays);

    const [selected, setSelected] =
        useState(null);

    const [mode, setMode] =
        useState("revenue");

    const days = controlledDays ?? localDays;

    const series = useMemo(
        () => buildSalesSeries(
            sales,
            refunds,
            days
        ),
        [sales, refunds, days]
    );

    const chartValues = series.map(item => {
        if (mode === "gross") return item.gross;
        if (mode === "refunds") return item.refunds;
        if (mode === "count") return item.count;

        return item.total;
    });

    const maxValue = Math.max(...chartValues, 0);
    const minValue = Math.min(...chartValues, 0);

    const upper = Math.max(
        maxValue,
        minValue === 0 ? 1 : 0
    );

    const range = upper - minValue || 1;

    const width = 720;
    const height = 280;

    const paddingLeft = 82;
    const paddingRight = 18;
    const paddingTop = 22;
    const paddingBottom = 44;

    const plotWidth =
        width - paddingLeft - paddingRight;

    const plotHeight =
        height - paddingTop - paddingBottom;

    const step = plotWidth / series.length;

    const barWidth = Math.min(step * 0.65, 38);

    const yFor = value =>
        paddingTop +
        ((upper - value) / range) * plotHeight;

    const zeroY = yFor(0);

    const activeIndex =
        selected !== null &&
        selected < series.length
            ? selected
            : series.length - 1;

    const activeDay = series[activeIndex];

    const totalGross = sum(
        series,
        item => item.gross
    );

    const totalRefunds = sum(
        series,
        item => item.refunds
    );

    const total = totalGross - totalRefunds;

    const count = sum(
        series,
        item => item.count
    );

    const labelInterval = Math.max(
        1,
        Math.ceil(days / 12)
    );

    return (
        <Card title="Sales performance">

            <div className="toolbar">

                {controlledDays === undefined && (
                    <select
                        aria-label="Chart date range"
                        value={days}
                        onChange={event => {
                            setLocalDays(
                                Number(event.target.value)
                            );

                            setSelected(null);
                        }}
                    >
                        <option value={7}>Last 7 days</option>
                        <option value={14}>Last 14 days</option>
                        <option value={30}>Last 30 days</option>
                        <option value={90}>Last 90 days</option>
                    </select>
                )}

                <select
                    aria-label="Chart metric"
                    value={mode}
                    onChange={event =>
                        setMode(event.target.value)
                    }
                >
                    <option value="revenue">Net sales</option>
                    <option value="gross">Gross sales</option>
                    <option value="refunds">Refunds</option>
                    <option value="count">Invoice count</option>
                </select>

            </div>

            <div className="grid two">

                <div>
                    <small>Gross sales</small>
                    <h2>{money(totalGross)}</h2>
                </div>

                <div>
                    <small>Refunds</small>
                    <h2 style={{ color: "#EF4444" }}>
                        {money(totalRefunds)}
                    </h2>
                </div>

                <div>
                    <small>Net sales</small>
                    <h2 style={{
                        color: total < 0
                            ? "#EF4444"
                            : "#10B981"
                    }}>
                        {money(total)}
                    </h2>
                </div>

                <div>
                    <small>Invoices</small>
                    <h2>{count}</h2>
                </div>

            </div>

            <div style={{
                width: "100%",
                overflowX: "auto"
            }}>

                <svg
                    viewBox={`0 0 ${width} ${height}`}
                    style={{
                        width: "100%",
                        minWidth: 360,
                        display: "block"
                    }}
                    role="group"
                    aria-label="Interactive daily financial chart"
                >

                    {[0, 0.25, 0.5, 0.75, 1].map(
                        fraction => {
                            const value =
                                minValue + range * fraction;

                            const y = yFor(value);

                            return (
                                <g key={fraction}>
                                    <line
                                        x1={paddingLeft}
                                        x2={width - paddingRight}
                                        y1={y}
                                        y2={y}
                                        stroke="currentColor"
                                        opacity="0.12"
                                        strokeDasharray="4 4"
                                    />

                                    <text
                                        x={paddingLeft - 10}
                                        y={y + 4}
                                        textAnchor="end"
                                        fill="currentColor"
                                        opacity="0.7"
                                        fontSize="10"
                                    >
                                        {mode === "count"
                                            ? Number(value.toFixed(1))
                                            : compactMoney(value)}
                                    </text>
                                </g>
                            );
                        }
                    )}

                    <line
                        x1={paddingLeft}
                        x2={width - paddingRight}
                        y1={zeroY}
                        y2={zeroY}
                        stroke="currentColor"
                        opacity="0.35"
                    />

                    {series.map((item, index) => {
                        const value = chartValues[index];

                        const x =
                            paddingLeft +
                            index * step +
                            (step - barWidth) / 2;

                        const valueY = yFor(value);

                        const y = Math.min(
                            valueY,
                            zeroY
                        );

                        const barHeight = Math.abs(
                            valueY - zeroY
                        );

                        const highlighted =
                            index === activeIndex;

                        const color =
                            mode === "refunds" || value < 0
                                ? "#EF4444"
                                : highlighted
                                    ? "#059669"
                                    : "#10B981";

                        return (
                            <g
                                key={item.key}
                                role="button"
                                tabIndex={0}
                                aria-label={
                                    `${item.label}: ${
                                        mode === "count"
                                            ? `${item.count} invoices`
                                            : money(value)
                                    }`
                                }
                                onMouseEnter={() =>
                                    setSelected(index)
                                }
                                onFocus={() =>
                                    setSelected(index)
                                }
                                onClick={() =>
                                    setSelected(index)
                                }
                                onKeyDown={event => {
                                    if (
                                        event.key === "Enter" ||
                                        event.key === " "
                                    ) {
                                        event.preventDefault();
                                        setSelected(index);
                                    }
                                }}
                                style={{ cursor: "pointer" }}
                            >

                                <rect
                                    x={x}
                                    y={paddingTop}
                                    width={barWidth}
                                    height={plotHeight}
                                    rx="4"
                                    fill="currentColor"
                                    opacity="0.04"
                                />

                                <rect
                                    x={x}
                                    y={y}
                                    width={barWidth}
                                    height={barHeight}
                                    rx="3"
                                    fill={color}
                                    opacity={
                                        highlighted ? 1 : 0.7
                                    }
                                />

                                {(
                                    index % labelInterval === 0 ||
                                    index === series.length - 1
                                ) && (
                                    <text
                                        x={x + barWidth / 2}
                                        y={height - 16}
                                        textAnchor="middle"
                                        fill="currentColor"
                                        fontSize="10"
                                        opacity="0.7"
                                    >
                                        {item.label}
                                    </text>
                                )}

                                <title>
                                    {item.label}: {
                                        mode === "count"
                                            ? item.count
                                            : money(value)
                                    }
                                </title>

                            </g>
                        );
                    })}

                </svg>

            </div>

            {activeDay && (
                <div className="grid two">

                    <div>
                        <small>Selected date</small>
                        <h3>{activeDay.label}</h3>
                    </div>

                    <div>
                        <small>Gross sales</small>
                        <strong>{money(activeDay.gross)}</strong>
                    </div>

                    <div>
                        <small>Refunds</small>
                        <strong style={{ color: "#EF4444" }}>
                            {money(activeDay.refunds)}
                        </strong>
                    </div>

                    <div>
                        <small>Net sales</small>
                        <strong>{money(activeDay.total)}</strong>
                    </div>

                    <div>
                        <small>Invoices</small>
                        <strong>{activeDay.count}</strong>
                    </div>

                </div>
            )}

            {!count && !totalRefunds && (
                <p className="local-note">
                    No recorded sales or refunds in
                    the selected period.
                </p>
            )}

            <p className="local-note">
                Refunds are recognized on the date they
                are recorded. Net sales may be negative
                on days when refunds exceed new sales.
                Sales history is limited to the latest
                500 invoices.
            </p>

            {sales.length >= 500 && (
                <p style={{ color: "#F59E0B" }}>
                    Sales history limit reached.
                    Period totals may be incomplete.
                </p>
            )}

        </Card>
    );
}

// =============================================
// REFUND FINANCIAL OVERVIEW
// =============================================

function RefundOverview({ dashboard }) {
    const gross = Number(
        dashboard.grossRevenueIncludingTax
    );

    const refunds = Number(
        dashboard.totalRefunds
    );

    const net = Number(
        dashboard.netRevenueIncludingTax
    );

    const rate = gross > 0
        ? refunds / gross * 100
        : null;

    const visualRate = Math.max(
        0,
        Math.min(100, rate ?? 0)
    );

    return (
        <Card title="Revenue reconciliation">

            <div className="grid two">

                <div>
                    <small>Gross sales including tax</small>
                    <h2>{money(gross)}</h2>
                </div>

                <div>
                    <small>Total recorded refunds</small>
                    <h2 style={{ color: "#EF4444" }}>
                        {money(refunds)}
                    </h2>
                </div>

                <div>
                    <small>Net sales including tax</small>
                    <h2 style={{
                        color: net < 0
                            ? "#EF4444"
                            : "#10B981"
                    }}>
                        {money(net)}
                    </h2>
                </div>

                <div>
                    <small>Refund rate by value</small>
                    <h2>
                        {rate === null
                            ? "—"
                            : `${rate.toFixed(2)}%`}
                    </h2>
                </div>

            </div>

            {gross > 0 && (
                <div style={{
                    display: "flex",
                    height: 14,
                    borderRadius: 8,
                    overflow: "hidden",
                    background: "rgba(127,127,127,0.14)",
                    margin: "20px 0"
                }}>

                    <div style={{
                        width: `${100 - visualRate}%`,
                        background: "#10B981"
                    }} />

                    <div style={{
                        width: `${visualRate}%`,
                        background: "#EF4444"
                    }} />

                </div>
            )}

            <div className="line">
                <small>Net sales</small>
                <small>Refunds</small>
            </div>

            <p>
                Recorded return transactions:{" "}
                <strong>{dashboard.refundCount ?? "—"}</strong>
            </p>

            {dashboard.profitReconciliationRequired && (
                <p style={{ color: "#F59E0B" }}>
                    Historical product costs require
                    reconciliation before refund-adjusted
                    profit can be calculated accurately.
                </p>
            )}

            <Link
                to="/app/returns"
                className="button"
            >
                Manage returns and refunds
            </Link>

        </Card>
    );
}

// =============================================
// INVENTORY INTELLIGENCE
// =============================================

function InventoryIntelligence({ products }) {
    const outOfStock = products.filter(
        item => item.quantity === 0
    );

    const lowStock = products.filter(
        item =>
            item.quantity > 0 &&
            item.quantity <= item.reorder
    );

    const healthy =
        products.length -
        outOfStock.length -
        lowStock.length;

    const total = products.length;

    const groups = [
        {
            name: "Healthy stock",
            count: healthy,
            color: "#10B981"
        },
        {
            name: "Low stock",
            count: lowStock.length,
            color: "#F59E0B"
        },
        {
            name: "Out of stock",
            count: outOfStock.length,
            color: "#EF4444"
        }
    ];

    const circumference = 2 * Math.PI * 55;

    let offset = 0;

    return (
        <Card title="Inventory health">

            <div style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-evenly",
                flexWrap: "wrap",
                gap: "20px"
            }}>

                <svg
                    viewBox="0 0 150 150"
                    width="170"
                    height="170"
                    role="img"
                    aria-label={
                        `${healthy} healthy products, ` +
                        `${lowStock.length} low stock, ` +
                        `${outOfStock.length} out of stock`
                    }
                >

                    <circle
                        cx="75"
                        cy="75"
                        r="55"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="16"
                        opacity="0.08"
                    />

                    {total > 0 && groups.map(group => {
                        const length =
                            group.count /
                            total *
                            circumference;

                        const currentOffset = offset;

                        offset += length;

                        if (!length) return null;

                        return (
                            <circle
                                key={group.name}
                                cx="75"
                                cy="75"
                                r="55"
                                fill="none"
                                stroke={group.color}
                                strokeWidth="16"
                                strokeDasharray={
                                    `${length} ${circumference}`
                                }
                                strokeDashoffset={-currentOffset}
                                transform="rotate(-90 75 75)"
                            >
                                <title>
                                    {group.name}: {group.count}
                                </title>
                            </circle>
                        );
                    })}

                    <text
                        x="75"
                        y="74"
                        textAnchor="middle"
                        fontSize="26"
                        fontWeight="bold"
                        fill="currentColor"
                    >
                        {total}
                    </text>

                    <text
                        x="75"
                        y="93"
                        textAnchor="middle"
                        fontSize="10"
                        fill="currentColor"
                        opacity="0.65"
                    >
                        Products
                    </text>

                </svg>

                <div>

                    {groups.map(group => (
                        <div
                            className="line"
                            key={group.name}
                        >
                            <span style={{
                                width: 10,
                                height: 10,
                                borderRadius: "50%",
                                background: group.color,
                                display: "inline-block"
                            }} />

                            <span>{group.name}</span>

                            <strong>{group.count}</strong>
                        </div>
                    ))}

                </div>

            </div>

            <Link
                to="/app/inventory"
                className="button"
            >
                Manage inventory
            </Link>

        </Card>
    );
}

// =============================================
// STOCK REPLENISHMENT ALERTS
// =============================================

function StockAlerts({ products }) {
    const alerts = products
        .filter(item =>
            item.quantity <= item.reorder ||
            item.quantity === 0
        )
        .sort((a, b) => a.quantity - b.quantity);

    return (
        <Card title="Stock attention required">

            {!alerts.length ? (
                <Empty text={
                    products.length
                        ? "No low-stock or out-of-stock products."
                        : "Add inventory to start monitoring stock."
                } />
            ) : (
                <>

                    <div className="line">
                        <AlertTriangle
                            size={22}
                            color="#F59E0B"
                        />

                        <strong>
                            {alerts.length} products require attention
                        </strong>
                    </div>

                    <Table headers={[
                        "Product",
                        "Stock",
                        "Reorder level",
                        "Status"
                    ]}>

                        {alerts.slice(0, 8).map(product => (
                            <tr key={product.id}>
                                <td>{product.name}</td>
                                <td>{product.quantity}</td>
                                <td>{product.reorder}</td>

                                <td>
                                    <Status value={
                                        product.quantity === 0
                                            ? "Out of stock"
                                            : "Low stock"
                                    } />
                                </td>
                            </tr>
                        ))}

                    </Table>

                    <Link
                        to="/app/purchases"
                        className="button"
                    >
                        Replenish stock
                    </Link>

                </>
            )}

        </Card>
    );
}

// =============================================
// RECENT INVOICES WITH REFUND STATUS
// =============================================

function RecentSales({ sales, refunds }) {
    const recent = [...sales]
        .sort(
            (a, b) =>
                new Date(b.createdAt) -
                new Date(a.createdAt)
        )
        .slice(0, 6);

    const refundMap = new Map();

    for (const refund of refunds) {
        const saleId = refund.details?.saleId;

        if (!saleId) continue;

        refundMap.set(
            saleId,
            (refundMap.get(saleId) ?? 0) +
            Number(refund.amount || 0)
        );
    }

    return (
        <Card title="Recent invoices">

            {!recent.length ? (
                <Empty text="No sales recorded yet." />
            ) : (
                <Table headers={[
                    "Invoice",
                    "Date",
                    "Original total",
                    "Refunded",
                    "Status"
                ]}>

                    {recent.map(sale => {
                        const refunded =
                            refundMap.get(sale.id) ?? 0;

                        const status =
                            sale.paid === sale.total
                                ? "Paid"
                                : sale.paid === 0
                                    ? "Unpaid"
                                    : "Partially paid";

                        return (
                            <tr key={sale.id}>

                                <td>{sale.id.slice(0, 8)}</td>

                                <td>
                                    {formatDate(sale.createdAt)}
                                </td>

                                <td>{money(sale.total)}</td>

                                <td style={{
                                    color: refunded > 0
                                        ? "#EF4444"
                                        : undefined
                                }}>
                                    {money(refunded)}
                                </td>

                                <td>
                                    <Status value={status} />

                                    {refunded > 0 && (
                                        <small style={{
                                            display: "block",
                                            color: "#EF4444"
                                        }}>
                                            {refunded >= sale.total
                                                ? "Fully refunded"
                                                : "Partially refunded"}
                                        </small>
                                    )}
                                </td>

                            </tr>
                        );
                    })}

                </Table>
            )}

            <Link
                to="/app/billing"
                className="button"
            >
                View all invoices
            </Link>

        </Card>
    );
}

// =============================================
// RECENT REFUND RECORDS
// =============================================

function RecentRefunds({ refunds }) {
    const recent = [...refunds]
        .sort(
            (a, b) =>
                new Date(b.createdAt) -
                new Date(a.createdAt)
        )
        .slice(0, 6);

    return (
        <Card title="Recent refunds">

            {!recent.length ? (
                <Empty text="No refund records yet." />
            ) : (
                <Table headers={[
                    "Reference",
                    "Date",
                    "Method",
                    "Refund",
                    "Stock"
                ]}>

                    {recent.map(refund => (
                        <tr key={refund.id}>

                            <td>
                                {refund.id.slice(0, 8)}
                            </td>

                            <td>
                                {formatDate(refund.createdAt)}
                            </td>

                            <td>
                                {paymentLabel(
                                    refund.details?.method
                                )}
                            </td>

                            <td style={{ color: "#EF4444" }}>
                                −{money(refund.amount)}
                            </td>

                            <td>
                                {refund.details?.restock
                                    ? "Restored"
                                    : "Not restored"}
                            </td>

                        </tr>
                    ))}

                </Table>
            )}

            <Link
                to="/app/returns"
                className="button"
            >
                View refund history
            </Link>

        </Card>
    );
}

// =============================================
// QUICK ACTIONS
// =============================================

function QuickActions() {
    const actions = [
        {
            path: "pos",
            title: "Create sale",
            description: "Open universal POS",
            icon: ShoppingCart
        },
        {
            path: "inventory",
            title: "Add product",
            description: "Manage your stock",
            icon: Package
        },
        {
            path: "purchases",
            title: "Record purchase",
            description: "Replenish inventory",
            icon: Boxes
        },
        {
            path: "khata",
            title: "Collect payment",
            description: "Customer credit ledger",
            icon: Wallet
        },
        {
            path: "returns",
            title: "Record refund",
            description: "Manage product returns",
            icon: Receipt
        }
    ];

    return (
        <Card title="Quick actions">

            <div className="grid two">

                {actions.map(action => {
                    const Icon = action.icon;

                    return (
                        <Link
                            key={action.path}
                            to={`/app/${action.path}`}
                            className="card"
                            style={{
                                textDecoration: "none",
                                color: "inherit"
                            }}
                        >

                            <div className="line">
                                <Icon size={24} />
                                <ArrowUpRight size={16} />
                            </div>

                            <h3>{action.title}</h3>

                            <small>{action.description}</small>

                        </Link>
                    );
                })}

            </div>

        </Card>
    );
}

// =============================================
// DASHBOARD WORKSPACE
// =============================================

function DashboardWorkspace() {
    const { data } = useStore();

    const state = useDashboardData(data.shop);

    const activeShop = data.shops.find(
        shop => shop.id === data.shop
    );

    const dashboard = state.result?.dashboard;

    const products = state.result?.products || [];

    const sales = state.result?.sales || [];

    const refunds = state.result?.refunds || [];

    const ready =
        !state.loading &&
        Boolean(state.result);

    return (
        <Page
            title="Business overview"
            subtitle={
                `${activeShop?.name || "Your shop"} · ` +
                "Live business intelligence"
            }
            action={
                <button
                    type="button"
                    disabled={state.loading}
                    onClick={state.refresh}
                >
                    <RefreshCw size={16} />
                    {" "}Refresh dashboard
                </button>
            }
        >

            <Card title={
                `Welcome, ${data.user?.name || "Owner"}`
            }>

                <p>
                    Monitor inventory, sales, refunds and
                    customer payments from one workspace.
                </p>

                <small>
                    {new Date().toLocaleDateString(
                        "en-IN",
                        {
                            weekday: "long",
                            day: "numeric",
                            month: "long",
                            year: "numeric"
                        }
                    )}
                </small>

                {ready && state.updatedAt && (
                    <p>
                        Last synchronized: {
                            state.updatedAt.toLocaleTimeString(
                                "en-IN"
                            )
                        }
                    </p>
                )}

            </Card>

            {state.error && (
                <p role="alert" style={{ color: "#EF4444" }}>
                    {state.error}
                </p>
            )}

            {state.loading && (
                <p role="status">
                    Loading live business statistics...
                </p>
            )}

            {/* ALL-TIME BUSINESS METRICS */}

            <div className="grid three">

                <Metric
                    title="Gross sales"
                    value={
                        ready
                            ? money(
                                dashboard.grossRevenueIncludingTax
                            )
                            : "—"
                    }
                    description="All-time invoice value including tax"
                    icon={IndianRupee}
                />

                <Metric
                    title="Total refunds"
                    value={
                        ready
                            ? money(dashboard.totalRefunds)
                            : "—"
                    }
                    description="All recorded refunds"
                    icon={Receipt}
                    color="#EF4444"
                />

                <Metric
                    title="Net sales"
                    value={
                        ready
                            ? money(
                                dashboard.netRevenueIncludingTax
                            )
                            : "—"
                    }
                    description="Gross sales minus refunds, including tax"
                    icon={TrendingUp}
                    color="#10B981"
                />

                <Metric
                    title="Net collected"
                    value={
                        ready
                            ? money(dashboard.netCollected)
                            : "—"
                    }
                    description="Recorded invoice payments minus refunds"
                    icon={Wallet}
                />

                <Metric
                    title="Inventory value"
                    value={
                        ready
                            ? money(dashboard.stockValue)
                            : "—"
                    }
                    description="Current stock at recorded cost"
                    icon={Package}
                />

                <Metric
                    title="Outstanding payments"
                    value={
                        ready
                            ? money(dashboard.outstanding)
                            : "—"
                    }
                    description="Uncollected customer balances"
                    icon={Wallet}
                />

                <Metric
                    title="Total invoices"
                    value={
                        ready
                            ? dashboard.salesCount
                            : "—"
                    }
                    description="All recorded sales"
                    icon={Receipt}
                />

                <Metric
                    title="Active products"
                    value={
                        ready
                            ? dashboard.products
                            : "—"
                    }
                    description="Products in your inventory"
                    icon={Boxes}
                />

                <Metric
                    title="Recorded expenses"
                    value={
                        ready
                            ? money(dashboard.expenses)
                            : "—"
                    }
                    description="All-time recorded business expenses"
                    icon={TrendingUp}
                />

            </div>

            {ready && (
                <>

                    <div className="grid two">

                        <SalesChart
                            sales={sales}
                            refunds={refunds}
                        />

                        <RefundOverview
                            dashboard={dashboard}
                        />

                    </div>

                    <div className="grid two">

                        <InventoryIntelligence
                            products={products}
                        />

                        <StockAlerts
                            products={products}
                        />

                    </div>

                    <QuickActions />

                    <div className="grid two">

                        <RecentSales
                            sales={sales}
                            refunds={refunds}
                        />

                        <RecentRefunds
                            refunds={refunds}
                        />

                    </div>

                </>
            )}

            {!ready && <QuickActions />}

            <div className="toolbar">

                <Link
                    to="/app/analytics"
                    className="button"
                >
                    <BarChart3 size={18} />
                    {" "}Open advanced analytics
                </Link>

                <Link
                    to="/app/transactions"
                    className="button"
                >
                    View transaction history
                </Link>

                <Link
                    to="/app/returns"
                    className="button"
                >
                    Returns and refunds
                </Link>

            </div>

        </Page>
    );
}

export function Dashboard() {
    const { data } = useStore();

    if (!data.shop) {
        return (
            <Page title="Business overview">
                <Empty text="Select a shop first." />
            </Page>
        );
    }

    return (
        <DashboardWorkspace
            key={`${data.user?.id}:${data.shop}`}
        />
    );
}

// =============================================
// TOP-SELLING PRODUCT ANALYTICS
// =============================================

function TopProducts({ sales }) {
    const productMap = new Map();

    for (const sale of sales) {
        if (!Array.isArray(sale.lines)) continue;

        for (const line of sale.lines) {
            const key = line.productId || line.name;

            if (!key) continue;

            const item = productMap.get(key) || {
                name: line.name || "Product",
                quantity: 0
            };

            item.quantity += Number(line.quantity || 0);

            productMap.set(key, item);
        }
    }

    const products = [...productMap.values()]
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 10);

    const maxQuantity = Math.max(
        ...products.map(item => item.quantity),
        1
    );

    return (
        <Card title="Top-selling products">

            {!products.length ? (
                <Empty text="No product sales available." />
            ) : (
                products.map((product, index) => (
                    <div
                        key={`${product.name}:${index}`}
                        style={{ marginBottom: "18px" }}
                    >

                        <div className="line">

                            <strong>
                                {index + 1}. {product.name}
                            </strong>

                            <span>{product.quantity} units</span>

                        </div>

                        <div style={{
                            height: 8,
                            borderRadius: 8,
                            overflow: "hidden",
                            background: "rgba(127,127,127,0.14)"
                        }}>

                            <div style={{
                                height: "100%",
                                width: `${
                                    product.quantity /
                                    maxQuantity *
                                    100
                                }%`,
                                borderRadius: 8,
                                background: "#10B981",
                                transition: "width 300ms ease"
                            }} />

                        </div>

                    </div>
                ))
            )}

            <small>
                Ranked by gross quantity sold in the
                selected period. Returns are shown
                separately in refund analytics.
            </small>

        </Card>
    );
}

// =============================================
// PAYMENT METHOD ANALYTICS
// =============================================

function PaymentAnalytics({ sales }) {
    const methods = [
        "cash",
        "upi",
        "credit",
        "mixed"
    ];

    const groups = methods.map(method => {
        const matching = sales.filter(
            sale => sale.method === method
        );

        return {
            method,
            count: matching.length,
            amount: sum(
                matching,
                sale => Number(sale.total || 0)
            )
        };
    });

    const total = sum(
        groups,
        item => item.amount
    );

    return (
        <Card title="Checkout payment methods">

            {!sales.length ? (
                <Empty text="No payment method data available." />
            ) : (
                groups.map(group => {
                    const percentage = total > 0
                        ? group.amount / total * 100
                        : 0;

                    return (
                        <div
                            key={group.method}
                            style={{ marginBottom: "20px" }}
                        >

                            <div className="line">

                                <strong>
                                    {paymentLabel(group.method)}
                                </strong>

                                <span>{money(group.amount)}</span>

                            </div>

                            <div style={{
                                height: 8,
                                overflow: "hidden",
                                borderRadius: 8,
                                background: "rgba(127,127,127,0.14)"
                            }}>

                                <div style={{
                                    width: `${percentage}%`,
                                    height: "100%",
                                    background: "#10B981",
                                    borderRadius: 8
                                }} />

                            </div>

                            <small>
                                {group.count} invoices
                                {" · "}
                                {percentage.toFixed(1)}%
                            </small>

                        </div>
                    );
                })
            )}

            <p className="local-note">
                Shows gross invoice values grouped by
                original checkout method, not actual
                cash or UPI receipts. Later Khata
                collections and refunds are separate.
            </p>

        </Card>
    );
}

// =============================================
// REFUND METHOD ANALYTICS
// =============================================

function RefundAnalytics({ refunds }) {
    const groups = ["cash", "upi"].map(method => {
        const records = refunds.filter(
            item => item.details?.method === method
        );

        return {
            method,
            count: records.length,
            amount: sum(
                records,
                item => Number(item.amount || 0)
            )
        };
    });

    const total = sum(
        refunds,
        item => Number(item.amount || 0)
    );

    const returnedUnits = sum(
        refunds,
        item => sum(
            Array.isArray(item.details?.lines)
                ? item.details.lines
                : [],
            line => Number(line.quantity || 0)
        )
    );

    const restoredUnits = sum(
        refunds.filter(item => item.details?.restock),
        item => sum(
            Array.isArray(item.details?.lines)
                ? item.details.lines
                : [],
            line => Number(line.quantity || 0)
        )
    );

    return (
        <Card title="Refund analytics">

            <div className="grid two">

                <div>
                    <small>Total refunds</small>
                    <h2 style={{ color: "#EF4444" }}>
                        {money(total)}
                    </h2>
                </div>

                <div>
                    <small>Return transactions</small>
                    <h2>{refunds.length}</h2>
                </div>

                <div>
                    <small>Returned units</small>
                    <h2>{returnedUnits}</h2>
                </div>

                <div>
                    <small>Restored units</small>
                    <h2 style={{ color: "#10B981" }}>
                        {restoredUnits}
                    </h2>
                </div>

            </div>

            {!refunds.length ? (
                <Empty text="No refunds recorded in this period." />
            ) : (
                groups.map(group => {
                    const percentage = total > 0
                        ? group.amount / total * 100
                        : 0;

                    return (
                        <div
                            key={group.method}
                            style={{ marginTop: "18px" }}
                        >

                            <div className="line">
                                <strong>
                                    {paymentLabel(group.method)}
                                </strong>

                                <span>
                                    {money(group.amount)}
                                </span>
                            </div>

                            <div style={{
                                height: 8,
                                borderRadius: 8,
                                overflow: "hidden",
                                background: "rgba(127,127,127,0.14)"
                            }}>

                                <div style={{
                                    height: "100%",
                                    width: `${percentage}%`,
                                    background: "#EF4444"
                                }} />

                            </div>

                            <small>
                                {group.count} refunds
                                {" · "}
                                {percentage.toFixed(1)}%
                            </small>

                        </div>
                    );
                })
            )}

            <p className="local-note">
                Includes refunds recorded in the
                selected period, regardless of the
                original invoice date.
            </p>

        </Card>
    );
}

// =============================================
// INVENTORY CATEGORY ANALYTICS
// =============================================

function CategoryAnalytics({ products }) {
    const categoryMap = new Map();

    for (const product of products) {
        const name =
            product.category || "Uncategorized";

        const existing = categoryMap.get(name) || {
            name,
            products: 0,
            quantity: 0,
            value: 0
        };

        existing.products += 1;

        existing.quantity += Number(
            product.quantity || 0
        );

        existing.value +=
            Number(product.quantity || 0) *
            Number(product.cost || 0);

        categoryMap.set(name, existing);
    }

    const categories = [...categoryMap.values()]
        .sort((a, b) => b.value - a.value);

    return (
        <Card title="Inventory by category">

            {!categories.length ? (
                <Empty text="No inventory categories available." />
            ) : (
                <Table headers={[
                    "Category",
                    "Products",
                    "Stock units",
                    "Stock value"
                ]}>

                    {categories.map(category => (
                        <tr key={category.name}>
                            <td>{category.name}</td>
                            <td>{category.products}</td>
                            <td>{category.quantity}</td>
                            <td>{money(category.value)}</td>
                        </tr>
                    ))}

                </Table>
            )}

        </Card>
    );
}

// =============================================
// ADVANCED ANALYTICS WORKSPACE
// =============================================

function AnalyticsWorkspace() {
    const { data } = useStore();

    const state = useDashboardData(data.shop);

    const [days, setDays] = useState(30);

    const sales = state.result?.sales || [];

    const products = state.result?.products || [];

    const refunds = state.result?.refunds || [];

    const ready =
        !state.loading &&
        Boolean(state.result);

    const filteredSales = useMemo(
        () => filterByPeriod(sales, days),
        [sales, days]
    );

    const filteredRefunds = useMemo(
        () => filterByPeriod(refunds, days),
        [refunds, days]
    );

    const grossRevenue = sum(
        filteredSales,
        sale => Number(sale.total || 0)
    );

    const totalRefunds = sum(
        filteredRefunds,
        refund => Number(refund.amount || 0)
    );

    const netRevenue =
        grossRevenue - totalRefunds;

    const paid = sum(
        filteredSales,
        sale => Number(sale.paid || 0)
    );

    const outstanding =
        grossRevenue - paid;

    const averageInvoice = filteredSales.length
        ? grossRevenue / filteredSales.length
        : 0;

    const itemsSold = sum(
        filteredSales,
        sale => Array.isArray(sale.lines)
            ? sum(
                sale.lines,
                line => Number(line.quantity || 0)
            )
            : 0
    );

    const returnedUnits = sum(
        filteredRefunds,
        refund => sum(
            Array.isArray(refund.details?.lines)
                ? refund.details.lines
                : [],
            line => Number(line.quantity || 0)
        )
    );

    return (
        <Page
            title="Advanced analytics"
            subtitle="Explore sales patterns, refunds, product performance and inventory distribution."
            action={
                <button
                    type="button"
                    disabled={state.loading}
                    onClick={state.refresh}
                >
                    <RefreshCw size={16} />
                    {" "}Refresh
                </button>
            }
        >

            {state.error && (
                <p role="alert" style={{ color: "#EF4444" }}>
                    {state.error}
                </p>
            )}

            {state.loading && (
                <p role="status">
                    Loading analytics...
                </p>
            )}

            <div className="toolbar">

                <label>
                    Analytics period

                    <select
                        value={days}
                        onChange={event =>
                            setDays(Number(event.target.value))
                        }
                    >
                        <option value={7}>Last 7 days</option>
                        <option value={14}>Last 14 days</option>
                        <option value={30}>Last 30 days</option>
                        <option value={90}>Last 90 days</option>
                    </select>

                </label>

            </div>

            <p className="local-note">
                Period analytics use up to 500 latest
                invoices and recorded refunds. Inventory
                metrics show current stock, not
                historical stock snapshots.
            </p>

            {sales.length >= 500 && (
                <p style={{ color: "#F59E0B" }}>
                    Invoice history limit reached.
                    Sales and net revenue totals for
                    the selected period may be incomplete.
                </p>
            )}

            <div className="grid three">

                <Metric
                    title="Gross sales"
                    value={
                        ready
                            ? money(grossRevenue)
                            : "—"
                    }
                    description="Invoice value in selected period"
                    icon={IndianRupee}
                />

                <Metric
                    title="Total refunds"
                    value={
                        ready
                            ? money(totalRefunds)
                            : "—"
                    }
                    description="Refunds recorded in selected period"
                    icon={Receipt}
                    color="#EF4444"
                />

                <Metric
                    title="Net sales"
                    value={
                        ready
                            ? money(netRevenue)
                            : "—"
                    }
                    description="Gross sales minus recorded refunds"
                    icon={TrendingUp}
                    color={
                        netRevenue < 0
                            ? "#EF4444"
                            : "#10B981"
                    }
                />

                <Metric
                    title="Paid against invoices"
                    value={ready ? money(paid) : "—"}
                    description="Current paid balance of selected invoices"
                    icon={Wallet}
                />

                <Metric
                    title="Outstanding balance"
                    value={
                        ready
                            ? money(outstanding)
                            : "—"
                    }
                    description="Remaining dues on selected invoices"
                    icon={AlertTriangle}
                />

                <Metric
                    title="Invoices"
                    value={
                        ready
                            ? filteredSales.length
                            : "—"
                    }
                    description="Selected period"
                    icon={Receipt}
                />

                <Metric
                    title="Average invoice"
                    value={
                        ready
                            ? money(averageInvoice)
                            : "—"
                    }
                    description="Average original invoice value"
                    icon={TrendingUp}
                />

                <Metric
                    title="Units sold"
                    value={ready ? itemsSold : "—"}
                    description="Gross units from invoice lines"
                    icon={Package}
                />

                <Metric
                    title="Returned units"
                    value={ready ? returnedUnits : "—"}
                    description="Units returned in selected period"
                    icon={Boxes}
                    color="#EF4444"
                />

            </div>

            {ready && (
                <>

                    <SalesChart
                        key={days}
                        sales={sales}
                        refunds={refunds}
                        controlledDays={days}
                    />

                    <div className="grid two">

                        <TopProducts
                            sales={filteredSales}
                        />

                        <PaymentAnalytics
                            sales={filteredSales}
                        />

                    </div>

                    <div className="grid two">

                        <RefundAnalytics
                            refunds={filteredRefunds}
                        />

                        <InventoryIntelligence
                            products={products}
                        />

                    </div>

                    <CategoryAnalytics
                        products={products}
                    />

                    {state.result.dashboard
                        .profitReconciliationRequired && (
                        <Card title="Profit reporting notice">

                            <p style={{ color: "#F59E0B" }}>
                                Refund-adjusted profit is not
                                displayed because exact historical
                                product cost reversal requires
                                further reconciliation.
                            </p>

                            <p>
                                Net sales shown above include
                                tax and should not be treated
                                as net profit.
                            </p>

                        </Card>
                    )}

                </>
            )}

            <div className="toolbar">

                <Link
                    to="/app/dashboard"
                    className="button"
                >
                    Back to overview
                </Link>

                <Link
                    to="/app/transactions"
                    className="button"
                >
                    Transaction history
                </Link>

                <Link
                    to="/app/returns"
                    className="button"
                >
                    Refund history
                </Link>

            </div>

        </Page>
    );
}

export function Analytics() {
    const { data } = useStore();

    if (!data.shop) {
        return (
            <Page title="Advanced analytics">
                <Empty text="Select a shop first." />
            </Page>
        );
    }

    return (
        <AnalyticsWorkspace
            key={`${data.user?.id}:${data.shop}`}
        />
    );
}

// =============================================
// SMART CALENDAR COMPATIBILITY EXPORT
// =============================================

export function Calendar() {
    return (
        <Page
            title="Smart Calendar"
            subtitle="Manage business events and automatic reminders."
        >
            <Card title="Smart business calendar">

                <CalendarDays size={36} />

                <Link
                    to="/app/calendar"
                    className="button"
                >
                    Open Smart Calendar
                </Link>

            </Card>
        </Page>
    );
}
